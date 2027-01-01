// Every request to Crossref takes its turn here (addsure149; the master, 2026-12-26 14:03: adding a paper must not fail because
// Crossref is slow or says "wait"). Weavero's own requests come through lib/net-gate.ts; Zotero's lookup of a DOI, which Add uses
// and which asks Crossref by way of doi.org, holds a turn while it asks (modules/add-crossref.ts).
//
// What Crossref says (www.crossref.org/documentation/retrieve-metadata/rest-api/access-and-authentication/, read 2026-12-26), for
// a client that does not identify itself: 1 request at a time; 1 search or list a second; 5 records of one DOI a second. For one
// that gives an address -- the user's own, when they typed one in Settings (lib/crossref-mail.ts; crossmail150), with Weavero's
// requests, never with Zotero's lookup (`plain`) -- 3 at a time, 3 searches and 10 records a second. After a 429, wait and ask at a lower rate. It says nothing of Retry-After, which is
// respected when it comes.
// Measured the same day (135 requests): of 115 answers 20 took more than 5 s, the slowest 10.3 s; 9 were refused, each in 0.08 s.
//
// Pure: the clock is given (test/unit/crossref-gate.unit.ts).

import { wvCoHttpStatus, wvCoWhy } from "./cited-online";
import { WV_HOLD_MOST_MS, wvRetryAfterMs } from "./host-hold";

/** From the start of one request to the start of the next: a search or a list; the record of one DOI. */
const PLAIN_MS: Record<WvCrKind, number> = { list: 1000, one: 200 }, NAMED_MS: Record<WvCrKind, number> = { list: 334, one: 100 };
/** At a time, with an address: the page says so of searches and of records each; here of all together. */
const AT_ONCE = 3;
/** An answer is waited for this long: three times the slowest measured, and Zotero's own limit. */
export const WV_CR_ANSWER_MS = 30000;
/** From then on the user is told that Crossref is slow. */
export const WV_CR_SLOW_MS = 5000;
/** Before the second and the third try, when a refusal does not say how long. */
const PAUSES: readonly number[] = [5000, 15000];
/** A refusal that asks for longer is not waited for: the user is told until when. */
export const WV_CR_LONGEST_MS = 60000;
/** No turn is held longer, whatever became of its request. */
const TURN_MS = 120000;
/** After this many papers in a row that used up their tries, the rest of a batch is not asked. */
const GROUP_BAD = 2;

export interface WvCrClock { now(): number; /** `fn` after `ms`; the function that stops it. */ after(ms: number, fn: () => void): () => void }
export type WvCrKind = "one" | "list";
/** `off`: nobody wants it any more. `front`: before those who wait. `patience`: gives up when its turn has not come by then. `plain`: Zotero's own
 *  request, which names nobody. */
export interface WvCrTurn { off?: () => boolean; front?: boolean; patience?: number; plain?: boolean }
export interface WvCrGate {
    /** One's turn; the function that gives it back. Rejects when it is given up, or when Crossref asked for a long wait. */
    take(kind: WvCrKind, o?: WvCrTurn): Promise<() => void>;
    /** Nothing is asked for `ms`, a day at the most. */
    hold(ms: number): void;
    /** Until when nothing is asked, 0 when nothing stands in the way. */
    held(): number;
    /** Is a request under way, or somebody waiting? */
    busy(): boolean;
    /** Look again at who still wants a turn. */
    poke(): void;
    /** Forget a refusal's wait, and what answers said (the suite). */
    clear(): void;
    /** What the answer to a request of `kind` said of its limits; `names`: it gave an address. */
    limits(kind: WvCrKind, names: boolean, l: WvCrLimits): void;
}

/** The record of one DOI, or a search or list. */
export const wvCrKind = (url: string): WvCrKind => (/^https:\/\/api\.crossref\.org\/(?:v1\/)?works\/[^?#]/i.test(url) ? "one" : "list");

/** A DOI registered at DataCite, not at Crossref: arXiv's and Zenodo's, the two that are common. */
export const wvCrDatacite = (doi: string): boolean => /^10\.(48550|5281)\//i.test(doi);

const heldError = (until: number): Error => Object.assign(new Error("Crossref asked to wait"), { status: 429, until });

/** What an answer says of its limits: at least `gap` ms between two starts, at most `at` at a time; null: not said. */
export interface WvCrLimits { gap: number | null; at: number | null }
/** Read from the answer's headers (the page above: X-Rate-Limit-Limit, X-Rate-Limit-Interval such as "1s", X-Concurrency-Limit). */
export function wvCrLimits(header: (name: string) => string | null): WvCrLimits {
    const read = (name: string, re: RegExp): number => {
        let h: string | null = null;
        try { h = header(name); } catch (e) { h = null; }
        const m = re.exec(String(h ?? "").trim());
        return m && Number(m[1]) > 0 ? Number(m[1]) : 0;
    };
    const n = read("x-rate-limit-limit", /^(\d{1,6})$/), s = read("x-rate-limit-interval", /^(\d{1,4})\s*s?$/i), at = read("x-concurrency-limit", /^(\d{1,4})$/);
    return { gap: n && s ? Math.min(WV_CR_LONGEST_MS, Math.ceil(s * 1000 / n)) : null, at: at || null };
}

/** `named`: do Weavero's requests say whom to write to now (lib/crossref-mail.ts)? Looked at as each one starts. */
export function wvCrGate(clock: WvCrClock, named: () => boolean = () => false): WvCrGate {
    interface Waiter { kind: WvCrKind; plain: boolean; off: () => boolean; ok(end: () => void): void; no(e: Error): void; stop?: () => void }
    interface Mark { at: number; ms: number }
    let queue: Waiter[] = [], stopTimer: (() => void) | null = null;
    /** Under way: those that name nobody, and the others by kind. */
    const open = { plain: 0, one: 0, list: 0 };
    // Each a moment and how long it was set for: a clock set back costs that long at most. Those that name nobody share one.
    const next: Record<"plain" | WvCrKind, Mark> = { plain: { at: 0, ms: 0 }, one: { at: 0, ms: 0 }, list: { at: 0, ms: 0 } }, hold: Mark = { at: 0, ms: 0 };
    const said = new Map<string, WvCrLimits>();
    const left = (w: Mark): number => {
        const t = clock.now();
        if (w.at - t > w.ms) w.at = t + w.ms;
        return Math.max(0, w.at - t);
    };
    const out = (w: Waiter, e: Error) => { queue = queue.filter((x) => x !== w); w.stop?.(); w.no(e); };
    const start = (w: Waiter, of: "plain" | WvCrKind) => {
        queue = queue.filter((x) => x !== w);
        w.stop?.();
        open[of]++;
        // The page's limits; what an answer said since can only slow it down.
        const ms = Math.max((of === "plain" ? PLAIN_MS : NAMED_MS)[w.kind], said.get(of === "plain" ? "plain " + w.kind : of)?.gap || 0);
        next[of].at = clock.now() + ms;
        next[of].ms = ms;
        let over = false, stop: (() => void) | null = null;
        const end = () => { if (over) return; over = true; stop?.(); open[of]--; pump(); };
        stop = clock.after(TURN_MS, end);
        w.ok(end);
    };
    const pump = () => {
        for (const w of queue.slice()) if (w.off()) out(w, new Error("given up"));
        if (left(hold) > WV_CR_LONGEST_MS) for (const w of queue.slice()) out(w, heldError(hold.at));
        stopTimer?.();
        stopTimer = null;
        // A clock set back is seen here for every mark at once, else it would cost one wait after the other.
        for (const m of [next.plain, next.one, next.list]) left(m);
        let wait = left(hold);
        if (!wait) {
            const names = named();
            wait = Infinity;
            // First come first sent, but one that must wait for its kind's turn keeps no other from its own.
            for (const w of queue.slice()) {
                const of = w.plain || !names ? "plain" : w.kind;
                const room = of === "plain" ? open.plain < 1 : open[of] < Math.min(AT_ONCE, said.get(of)?.at || AT_ONCE);
                if (!room || open.plain + open.one + open.list >= AT_ONCE) continue;
                const ms = left(next[of]);
                if (ms) wait = Math.min(wait, ms);
                else start(w, of);
            }
        }
        if (queue.length && wait < Infinity) stopTimer = clock.after(wait, pump);
    };
    return {
        take: (kind, o = {}) => new Promise((ok, no) => {
            const w: Waiter = { kind, plain: !!o.plain, off: () => !!(o.off && o.off()), ok, no };
            if (o.front) queue.unshift(w); else queue.push(w);
            if (o.patience !== undefined) w.stop = clock.after(o.patience, () => out(w, left(hold) ? heldError(hold.at) : new Error("Crossref's turn timed out")));
            pump();
        }),
        hold: (wait) => { const ms = Math.min(WV_HOLD_MOST_MS, wait); if (ms > left(hold)) { hold.at = clock.now() + ms; hold.ms = ms; } pump(); },
        held: () => (left(hold) ? hold.at : 0),
        busy: () => open.plain + open.one + open.list > 0 || queue.length > 0,
        poke: pump,
        clear: () => { hold.at = 0; hold.ms = 0; said.clear(); pump(); },
        limits: (kind, names, l) => { said.set(names ? kind : "plain " + kind, l); },
    };
}

/** What an error says: refused (429, or a fault of the server's), with the wait it asks for; silent (no answer in time); failed,
 *  which another try does not mend (not found, blocked, no connection). `until`: the gate's own, a long wait still standing. */
export interface WvCrSaid { why: "refused" | "silent" | "failed"; after: number | null; until?: number }
export function wvCrSaid(e: unknown, now: number): WvCrSaid {
    const o = (e && typeof e === "object" ? e : {}) as { until?: number; xmlhttp?: { getResponseHeader?(h: string): string | null } | null };
    if (o.until) return { why: "refused", after: null, until: o.until };
    const status = wvCoHttpStatus(e);
    if (status === 429 || status >= 500) {
        let h: string | null = null;
        try { h = o.xmlhttp?.getResponseHeader?.("Retry-After") ?? null; } catch (x) { h = null; }
        return { why: "refused", after: wvRetryAfterMs(h, now) };
    }
    const w = wvCoWhy(e);
    return { why: w.kind === "timeout" || w.text === "timeout" ? "silent" : "failed", after: null };
}

/** How long nobody is asked after what `s` says, in ms, 0 when it is no refusal. Held BEFORE the turn is given back: the next in line is
 *  sent at once otherwise, and wvCrTry's own wait comes after that. */
export const wvCrHoldMs = (s: WvCrSaid | null | undefined): number => (!s || s.why !== "refused" || s.until ? 0 : s.after === null ? PAUSES[0] : Math.max(1000, s.after));

/** Where an ask is: in the queue, asked, asked for more than 5 s, or waiting for its next try. */
export type WvCrState = { at: "turn" | "asked" | "slow" } | { at: "wait"; why: "refused" | "silent"; until: number };
/** The papers of one batch: how many in a row used up their tries, and why the last one did. */
export interface WvCrGroup { bad: number; last?: WvCrFailed }
/** `until`: Crossref asked to wait until then (0: it did not say). `rest`: not asked, two papers before it got no answer.
 *  `early`: not asked, Zotero has not finished starting. */
export interface WvCrFailed { ok: false; why: "refused" | "silent" | "failed" | "cancelled"; until: number; e: unknown; rest?: boolean; early?: boolean }
export type WvCrResult<T> = { ok: true; value: T } | WvCrFailed;

/** `run` tried up to `tries` times: it takes its own turn with what it is given (`off`, `front`) and says when it is `sent`. */
export async function wvCrTry<T>(gate: WvCrGate, clock: WvCrClock, o: {
    /** `silent`: after so many without any answer it ends too. */
    tries: number; silent?: number; run(t: { off: () => boolean; front: boolean; sent: () => void }): Promise<T>;
    off?: () => boolean; on?: (s: WvCrState | null) => void; group?: WvCrGroup; said?(e: unknown, now: number): WvCrSaid;
    /** What it gave counts, though it was cancelled meanwhile: a paper that is saved. */
    keep?: boolean;
}): Promise<WvCrResult<T>> {
    const cancelled = () => !!(o.off && o.off()), shut = () => !!o.group && o.group.bad >= GROUP_BAD;
    let quiet: (() => void) | null = null;
    const say = (s: WvCrState | null) => { quiet?.(); quiet = null; o.on?.(s); };
    const failed = (why: WvCrFailed["why"], until: number, e: unknown): WvCrFailed => {
        say(null);
        return { ok: false, why, until, e };
    };
    for (let i = 1; ; i++) {
        try {
            if (i === 1 && gate.busy()) say({ at: "turn" });
            const value = await o.run({
                off: () => cancelled() || shut(), front: i > 1,
                sent: () => { say({ at: "asked" }); quiet = clock.after(WV_CR_SLOW_MS, () => { quiet = null; o.on?.({ at: "slow" }); }); },
            });
            if (cancelled() && !o.keep) return failed("cancelled", 0, null);
            if (o.group) o.group.bad = 0;
            say(null);
            return { ok: true, value };
        }
        catch (e) {
            if (cancelled()) return failed("cancelled", 0, e);
            if (shut() && o.group && o.group.last) return { ...failed(o.group.last.why, o.group.last.until, e), rest: true };
            const s = (o.said || wvCrSaid)(e, clock.now());
            if (s.until) return failed("refused", s.until, e);
            const last = i >= (s.why === "silent" && o.silent ? o.silent : o.tries), pause = s.after === null ? PAUSES[Math.min(i, PAUSES.length) - 1] : Math.max(1000, s.after);
            // The papers after this one wait too.
            if (s.why === "refused" || (s.why === "silent" && !last)) gate.hold(pause);
            if (s.why === "failed" || last || pause > WV_CR_LONGEST_MS) {
                const f = failed(s.why, pause > WV_CR_LONGEST_MS ? clock.now() + pause : 0, e);
                if (o.group && s.why !== "failed") { o.group.bad++; o.group.last = f; if (shut()) gate.poke(); }
                return f;
            }
            say({ at: "wait", why: s.why, until: clock.now() + pause });
        }
    }
}
