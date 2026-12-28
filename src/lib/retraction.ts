// Is a paper retracted? (retract146; MJT 2026-12-26 06:18: "Mark retracted papers in the References and Citing Papers
// lists. Zotero flags retracted papers only in your library.") The answer is Zotero's: its list, made from Retraction
// Watch's, holds the first characters of the hash of each retracted paper's DOI, and of its PMID. A paper whose
// characters are not in it is not retracted, without asking anyone; for the others Zotero's server is sent those
// characters alone, and the answer is compared here with the whole DOI. "Only show the data that you are sure of": the
// exact DOI or PMID, never a title. Pure: modules/retraction.ts gives it Zotero's list and its request.

import { wvPvBare, wvPvIsPreprint } from "./pubver";

/** A paper by its identifiers. */
export interface WvRtPaper { doi?: string | null; pmid?: string | null }
/** A retraction as the source gives it: its day ("" unknown), its notice's page ("" none), retracted and replaced. */
export interface WvRtSaid { date: string; url: string; replaced: boolean }
/** A row of Zotero's answer (xpcom/retractions.js): `doi` the hash of the paper's DOI. */
export interface WvRtRow { doi?: string; pmid?: number | string; date?: string | null; retractionDOI?: string; retractionPMID?: number | string; reasons?: string[] }
type Kind = "d" | "p";
export interface WvRtDeps {
    /** Zotero's list as it is now (its ETag); null: its setting is off, or it has none yet. */
    list(): string | null;
    /** What an answer's row names the paper by. */
    key(kind: Kind, value: string): string;
    /** What is sent for it when the list has it, else "". */
    prefix(kind: Kind, value: string): string;
    ask(prefixes: string[]): Promise<WvRtRow[]>;
    now(): number;
    /** Runs `fn` after what runs now: the rows of a list asked one by one are one request. */
    soon(fn: () => void): void;
    /** A request got no answer: the next can go in `ms`. */
    failed?(ms: number): void;
    /** What a `then` threw: its list is gone, and the others are told all the same. */
    threw?(e: unknown): void;
}
export interface WvRtBook {
    /** What is known now: the retraction, null not retracted, undefined not known. */
    get(p: WvRtPaper): WvRtSaid | null | undefined;
    /** Asks what is not known of these; `then` once, when one of them is retracted. */
    want(ps: WvRtPaper[], then?: () => void): void;
}

/** Prefixes in one request. */
const PER_ASK = 300;
/** After a request that failed: a minute, twice as long each time, half an hour at the most. */
const HOLD_MS = 60000, HOLD_MOST_MS = 1800000;

/** A row's date, notice and kind. `ownPmid`: the paper's: Zotero's record keeps it where the notice has none. */
export function wvRtSaidOf(row: WvRtRow, ownPmid: string): WvRtSaid {
    const day = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(row.date || ""));
    const doi = String(row.retractionDOI || "").trim(), pmid = String(row.retractionPMID || "").trim();
    return {
        date: day && Number(day[1]) && Number(day[2]) && Number(day[3]) ? day[0] : "",
        url: /^10\.\d+\//.test(doi) ? "https://doi.org/" + encodeURI(doi).replace(/[?#]/g, encodeURIComponent)
            : /^\d+$/.test(pmid) && pmid !== ownPmid ? "https://pubmed.ncbi.nlm.nih.gov/" + pmid + "/" : "",
        replaced: (row.reasons || []).includes("Retract and Replace"),
    };
}

/** The PMID a reference prints, when it prints one alone. */
export function wvRtPmid(text: string): string {
    const all = Array.from(new Set(Array.from(String(text || "").matchAll(/\bPMID\s*:?\s*(\d{1,8})\b/gi), (m) => m[1])));
    return all.length === 1 ? all[0] : "";
}

/** When to look again for a list that is not there yet: in a second, then twice as long each time, a minute at the most. One
 *  look serves every row that asks before it: null for those, and they count for nothing. `left`: in how many ms the look
 *  that waits comes, null for none; one further away than the try (after a request that failed) does not serve it.
 *  `reset`: the list is there; true when it had been looked for. */
export function wvRtRetry(): { next(left: number | null): number | null; reset(): boolean } {
    let tries = 0;
    return {
        next: (left) => {
            const ms = Math.min(60000, 1000 * 2 ** tries);
            if (left !== null && left <= ms) return null;
            tries++;
            return ms;
        },
        reset: () => { const looked = tries > 0; tries = 0; return looked; },
    };
}

/** The one look that waits, `run`: the nearer of those asked for, never two at once. A later one to `keep`
 *  is set again once the nearer ran: after a request that failed, nothing else asks its server again. (2026-12-27: a look a
 *  minute away kept one a second away from being set, and a mark came a minute late.) */
export function wvRtLook(deps: { now(): number; set(fn: () => void, ms: number): unknown; clear(timer: unknown): void }, run: () => void): { soon(ms: number, keep?: boolean): void; left(): number | null; stop(): void } {
    let timer: unknown = null, at = 0, last = 0, stopped = false;
    const soon = (ms: number, keep?: boolean): void => {
        if (stopped) return;
        const due = deps.now() + ms;
        if (keep) last = Math.max(last, due);
        if (timer !== null) {
            if (at <= due) return;
            deps.clear(timer);
        }
        at = due;
        timer = deps.set(fire, ms);
    };
    const fire = (): void => {
        timer = null;
        const rest = last > at ? last - deps.now() : 0;
        if (rest <= 0) last = 0;
        try { run(); }
        finally { if (rest > 0) soon(rest, true); }
    };
    return {
        soon,
        left: () => (timer === null ? null : Math.max(0, at - deps.now())),
        stop: () => { stopped = true; if (timer !== null) deps.clear(timer); timer = null; },
    };
}

/** An item of yours: does Zotero mark it (`bad`), and by which identifiers it goes. */
export interface WvRtItem extends WvRtPaper { bad: boolean }

/** Which of your items `its`, matched to the paper `p`, speaks for it: the index of the one Zotero marks; null, the paper is
 *  not retracted; undefined, they say nothing of it, and its own DOI is to be asked. A preprint and its published version
 *  are two papers here: one can be retracted and the other sound, and a match by the title can give either (review147c,
 *  2026-12-26). `preprint`: for a reference that prints no identifier, whether it cites a preprint; not given, no
 *  reference is meant but the first item itself. */
export function wvRtOfItems(p: WvRtPaper, its: readonly WvRtItem[], preprint?: boolean): number | null | undefined {
    const bare = (d: string | null | undefined) => wvPvBare(String(d || "").toLowerCase());
    const first = its[0] as WvRtItem | undefined, none = !p.doi && !p.pmid;
    if (!first) return undefined;
    if (none && (preprint !== undefined || (!first.doi && !first.pmid))) {
        const at = its.findIndex((x) => x.bad && wvPvIsPreprint(bare(x.doi)) === !!preprint);
        return at < 0 ? null : at;
    }
    const doi = bare(none ? first.doi : p.doi), pmid = String((none ? first.pmid : p.pmid) || "");
    const same = (x: WvRtItem) => (!!doi && bare(x.doi) === doi) || (!!pmid && String(x.pmid || "") === pmid && (!doi || !x.doi));
    // A DOI cut at a line's end is the beginning of the item's; never inside a number or a word: "….1" is not "….12".
    const cut = (x: WvRtItem) => { const own = bare(x.doi); return !!doi && own.startsWith(doi) && !/^[a-z\d]{2}/.test(own.slice(doi.length - 1)); };
    const at = its.findIndex((x) => x.bad && (same(x) || cut(x)));
    return at >= 0 ? at : its.some(same) || none ? null : undefined;
}

const idsOf = (p: WvRtPaper): Array<[Kind, string]> => {
    const out: Array<[Kind, string]> = [];
    if (p.doi) out.push(["d", wvPvBare(p.doi.toLowerCase())]);
    if (p.pmid) out.push(["p", p.pmid]);
    return out;
};

export function wvRtBook(deps: WvRtDeps): WvRtBook {
    let list: string | null = null;
    let hold = 0, until = 0, waits = false;
    /** The request on its way, and those after it: one at a time, so that who asks meanwhile for the same paper is told too. */
    let last: Promise<void> = Promise.resolve();
    /** By kind and value: the answer, "" while it is asked; none: not known. */
    const known = new Map<string, WvRtSaid | null | "">();
    let queue: Array<{ ids: Array<[Kind, string]>; tell?: () => void }> = [];

    /** The list Zotero has now; another one than before: what was answered goes, and its server, which gave it, is back. */
    const current = (): string | null => {
        const now = deps.list();
        if (now !== list) { list = now; known.clear(); hold = until = 0; }
        return now;
    };
    const one = ([kind, value]: [Kind, string]): WvRtSaid | null | undefined => {
        const id = kind + value;
        let k = known.get(id);
        if (k === undefined && !deps.prefix(kind, value)) known.set(id, k = null);
        return k === "" ? undefined : k;
    };
    const get = (p: WvRtPaper): WvRtSaid | null | undefined => {
        if (current() === null) return undefined;
        const all = idsOf(p).map(one);
        return all.find((x) => !!x) || (all.length && all.every((x) => x === null) ? null : undefined);
    };
    const ask = async (ids: Map<string, [Kind, string]>, prefixes: string[], of: string) => {
        try {
            const rows = await deps.ask(prefixes);
            if (list !== of) return;
            const said = new Map<string, WvRtRow>();
            for (const r of rows) { if (r.doi) said.set("d" + r.doi, r); if (r.pmid) said.set("p" + r.pmid, r); }
            for (const [id, [kind, value]] of ids) {
                const r = said.get(kind + deps.key(kind, value));
                known.set(id, r ? wvRtSaidOf(r, kind === "p" ? value : String(r.pmid || "")) : null);
            }
            hold = 0;
        }
        catch (e) {
            // No answer is not "not retracted": forgotten, and asked again later.
            for (const id of ids.keys()) if (known.get(id) === "") known.delete(id);
            hold = Math.min(HOLD_MOST_MS, hold ? hold * 2 : HOLD_MS);
            until = deps.now() + hold;
            if (deps.failed) deps.failed(hold);
        }
    };
    const threw = (e: unknown) => { if (deps.threw) deps.threw(e); };
    const flush = async () => {
        waits = false;
        const asked = queue;
        queue = [];
        const of = current();
        if (of === null || deps.now() < until) return;
        const parts: Array<{ ids: Map<string, [Kind, string]>; prefixes: Set<string> }> = [];
        for (const q of asked) {
            for (const [kind, value] of q.ids) {
                if (known.get(kind + value) !== undefined) continue;
                let part = parts[parts.length - 1];
                if (!part || part.prefixes.size >= PER_ASK) parts.push(part = { ids: new Map(), prefixes: new Set() });
                part.ids.set(kind + value, [kind, value]);
                part.prefixes.add(deps.prefix(kind, value));
                known.set(kind + value, "");
            }
        }
        for (const p of parts) await ask(p.ids, Array.from(p.prefixes), of);
        for (const q of asked) {
            if (!q.tell || !q.ids.some((x) => !!one(x))) continue;
            try { q.tell(); } catch (e) { threw(e); }
        }
    };
    const want = (ps: WvRtPaper[], then?: () => void) => {
        if (current() === null) return;
        const ids = ps.flatMap(idsOf).filter((x) => one(x) === undefined);
        if (!ids.length) return;
        queue.push({ ids, tell: then });
        if (waits) return;
        waits = true;
        // Never left rejected: nothing would be asked any more until Weavero starts again (review147c, 2026-12-26).
        deps.soon(() => { last = last.then(flush).catch(threw); });
    };
    return { get, want };
}
