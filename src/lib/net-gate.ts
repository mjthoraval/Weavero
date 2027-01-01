// The one gate every request of Weavero passes (netset141; MJT 2026-12-23 06:35-06:37): a service turned off in Settings >
// Weavero > Literature > Data Sources is not asked, by any path; one that asks for a pause between two requests gets it,
// whoever asks; every request is counted for the day. A host lib/net-sources.ts does not know is refused, so a new service
// cannot be asked without its line there; test/unit/net-sources.unit.ts fails when a request is sent from another file.
// What a service answers, its refusals and the user's keys are the callers' (modules/people.ts).

import { WV_NET_IDS, WV_NET_SOURCES, wvNetMoved, wvNetName, wvNetOf, wvNetTally, wvNetToday } from "./net-sources";
import { wvCrGate, wvCrHoldMs, wvCrKind, wvCrLimits, wvCrSaid } from "./crossref-gate";
import { WV_CR_MAIL_PREF, wvCrAgent, wvCrMailClean } from "./crossref-mail";
import { wvS2Queue } from "./s2-key";
import { wvClearTimeout, wvSleep, wvTimeout } from "./timers";

declare const Zotero: {
    HTTP: { request(method: string, url: string, options?: object): Promise<XMLHttpRequest> };
    Prefs: { get(k: string): unknown; set(k: string, v: unknown): unknown };
};

/** The day's count: this computer's own, in no backup ("_", lib/backup.ts wvBkPrefExcluded). */
export const WV_NET_TODAY_PREF = "weavero._sourcesToday";
/** Where a service's tick is kept: on unless it is false (modules/prefs-table.ts). */
export const wvNetPref = (id: string): string => "weavero.sources." + id;

/** Is service `id` asked? One without a tick always is. */
export function wvNetOn(id: string): boolean {
    if (!(WV_NET_IDS as readonly string[]).includes(id)) return true;
    try { return Zotero.Prefs.get(wvNetPref(id)) !== false; } catch (e) { return true; }
}

/** The services turned off. */
export const wvNetOffIds = (): string[] => WV_NET_IDS.filter((id) => !wvNetOn(id));

/** The id of the service `url` asks that is turned off, else "". */
export function wvNetOffUrl(url: string): string { const id = wvNetOf(url); return id && !wvNetOn(id) ? id : ""; }

/** A request the gate stopped because the user turned its service off: which one, else "". */
export const wvNetOffOf = (e: unknown): string => String((e && typeof e === "object" && (e as { wvOff?: string }).wvOff) || "");
const refuse = (id: string) => { if (!wvNetOn(id)) throw Object.assign(new Error(wvNetName(id) + " is off in Settings"), { wvOff: id }); };

/** How many requests each service got today. */
export function wvNetCounts(): Record<string, number> {
    try { return wvNetToday(Zotero.Prefs.get(WV_NET_TODAY_PREF), new Date()); } catch (e) { return {}; }
}

/** The user's address for Crossref, "" for none. */
export function wvCrMail(): string { try { return wvCrMailClean(Zotero.Prefs.get(WV_CR_MAIL_PREF)); } catch (e) { return ""; } }
const zoteroAgent = (): string => String(Components.classes["@mozilla.org/network/protocol;1?name=http"].getService(Components.interfaces.nsIHttpProtocolHandler).userAgent);

/** Crossref's turns, one request at a time without an address (lib/crossref-gate.ts): Weavero's own requests take theirs in wvNetRequest, Zotero's
 *  lookups for Add in modules/add-crossref.ts. */
export const wvCrClock = { now: () => Date.now(), after: (ms: number, fn: () => void) => { const t = wvTimeout(fn, ms); return () => wvClearTimeout(t); } };
export const wvCrossref = wvCrGate(wvCrClock, () => !!wvCrMail());
/** The turns of Zotero's lookups for Add, by who is asked first: what one refuses keeps no other waiting (addpaper374, 2026-12-31).
 *  DataCite's: three at a time, as a batch asks. */
export const wvLookups = { crossref: wvCrossref, datacite: wvCrGate(wvCrClock, () => true), arxiv: wvCrGate(wvCrClock) };

/** `off()` says that nobody wants the answer any more, and a request still waiting for its turn is then not sent; `on()` is told
 *  when the turn has come. Crossref's: `front`, before the others; `patience`, given up when its turn has not come by then (ms). */
export interface WvNetTurn { off?: () => boolean; on?: () => void; front?: boolean; patience?: number }

const queues = new Map<string, (pause: () => number | null) => Promise<boolean>>();

const send = (method: string, url: string, options: object): Promise<XMLHttpRequest> => {
    return Zotero.HTTP.request(method, url, options);
};

/** The request to doi.org of Zotero's own lookup, as Zotero sends it, but once: no try again by itself after a refusal, on Zotero 10 and 11
 *  (lib/crossref-lookup.ts). Not one of Weavero's services: no tick, no count, no address of the user's; its turn is the lookup's. `to`:
 *  told each host the answer leads on to, from this request alone. */
export async function wvNetLookup(url: string, headers: object, to: (host: string) => void): Promise<string> {
    const xhr = await send("GET", url, {
        headers, responseType: "text", errorDelayMax: 0, noRetryOnThrottle: true,
        notificationCallbacks: {
            asyncOnChannelRedirect(_from: unknown, next: { URI: { asciiHost: string } }, _flags: number, go: { onRedirectVerifyCallback(r: number): void }) {
                to(next.URI.asciiHost);
                go.onRedirectVerifyCallback(0);   // NS_OK: followed, as without this
            },
        },
    });
    return String(xhr.response ?? "");
}

/** A request to Crossref, in its turn: with the user's address when there is one, which goes to Crossref's own host alone, not where
 *  a redirect would take it; and what the answer says of its limits, for the next ones. */
async function sendCrossref(method: string, url: string, options: object): Promise<XMLHttpRequest> {
    // A name of its own in the whole bundle: the plugin directory's checker follows an address by the bare name of the function it is
    // given to, and took the calls of another module's `ask` for calls of this one.
    const wvCrSend = async (at: string): Promise<XMLHttpRequest> => {
        const agent = wvCrAgent(at, zoteroAgent, wvCrMail());
        const read = (x: unknown) => {
            const a = x as { getResponseHeader?(n: string): string | null } | null;
            if (a && typeof a.getResponseHeader === "function") wvCrossref.limits(wvCrKind(at), !!agent, wvCrLimits((n) => a.getResponseHeader?.(n) ?? null));
        };
        try {
            const xhr = await send(method, at, agent ? { ...options, followRedirects: false, headers: { ...(options as { headers?: object }).headers, "User-Agent": agent } } : options);
            read(xhr);
            return xhr;
        }
        catch (e) { read((e as { xmlhttp?: unknown } | null)?.xmlhttp); throw e; }
    };
    const away = (x: { status: number } | null) => !!x && x.status >= 300 && x.status < 400;
    let xhr = await wvCrSend(url);
    const to = away(xhr) ? wvNetMoved(url, xhr.getResponseHeader("Location")) : "";
    if (to) xhr = await wvCrSend(to);
    // A redirect not followed has no answer: a failure, not an empty one.
    if (away(xhr)) throw Object.assign(new Error("HTTP " + xhr.status), { status: xhr.status });
    return xhr;
}

/** Zotero.HTTP.request, through the gate. `other`: the two kinds of request that go to no service of the table: a feed's
 *  picture, on its publisher's own server (its switch is the feeds' own), and Weavero's update file on GitHub. */
export async function wvNetRequest(method: "GET" | "POST", url: string, options: object, other?: "picture" | "update", turn?: WvNetTurn): Promise<XMLHttpRequest> {
    const id = wvNetOf(url);
    if (!id && !other) throw new Error("not one of Weavero's services: " + url.split(/[?#]/)[0]);
    const off = () => !!(turn && turn.off && turn.off());
    let end: (() => void) | null = null;
    if (id) {
        refuse(id);
        // Few at a time there (lib/crossref-gate.ts): the turn lasts until the answer. A refusal is the caller's (lib/crossref-gate.ts wvCrTry), not Zotero's.
        if (id === "crossref") {
            const back = await wvCrossref.take(wvCrKind(url), { off, front: turn?.front, patience: turn?.patience });
            // Given up at its time limit: the turn too, though Zotero never says so.
            const limit = (options as { timeout?: number }).timeout, stop = limit ? wvCrClock.after(limit + 500, back) : null;
            end = () => { stop?.(); back(); };
            options = { ...options, noRetryOnThrottle: true };
        }
        const gap = WV_NET_SOURCES[id].gap;
        if (gap && !end) {
            let take = queues.get(id);
            if (!take) queues.set(id, take = wvS2Queue(() => Date.now(), wvSleep, gap));
            // Turned off, or not wanted any more, while it waits for its turn: no turn is taken.
            await take(() => (wvNetOn(id) && !off() ? 0 : null));
            refuse(id);
        }
        if (off()) { end?.(); throw new Error("given up"); }
        try { Zotero.Prefs.set(WV_NET_TODAY_PREF, wvNetTally(Zotero.Prefs.get(WV_NET_TODAY_PREF), id, new Date())); } catch (e) {}
    }
    try {
        if (turn && turn.on) turn.on();
        return await (id === "crossref" ? sendCrossref : send)(method, url, options);
    }
    catch (e) {
        // Before the turn is given back.
        const ms = id === "crossref" ? wvCrHoldMs(wvCrSaid(e, Date.now())) : 0;
        if (ms) wvCrossref.hold(ms);
        throw e;
    }
    finally { end?.(); }
}

/** A GET given up `ms` after its turn has come: the wait behind the requests before it is not counted (refsonline141d: each of
 *  several lookups has its whole time). `turn`: wvNetRequest's. */
export async function wvNetWithin(ms: number, url: string, options: object, turn: WvNetTurn = {}): Promise<XMLHttpRequest> {
    let t: unknown = null;
    try {
        return await new Promise<XMLHttpRequest>((ok, no) => {
            const on = () => { t = wvTimeout(() => no(new Error("timeout")), ms); turn.on?.(); };
            wvNetRequest("GET", url, options, undefined, { ...turn, on }).then(ok, no);
        });
    }
    finally { wvClearTimeout(t); }
}
