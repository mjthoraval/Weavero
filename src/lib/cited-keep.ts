// Citing Papers' answers of OpenAlex, kept on disk (netset141; MJT 2026-12-23 06:34, "Automatic, kept 30 days": an
// answer is kept 30 days and shows its date, "Ask Again" renews it). Until then every restart asked again for every
// paper looked at. Pure: the files are read and written by modules/cited-by.ts (_wvCbKeptLook, _wvCbKeep), one a paper,
// under <data dir>/weavero/cited-by/online/ -- a cache (lib/backup.ts): in no backup, gone with Remove Built Data.

import { wvCoWhere } from "./cited-online";
import type { WvCoWork } from "./cited-online";
import { wvSiDoc, wvSiRead } from "./similar";
import type { WvSiKept } from "./similar";

/** An answer is kept this many days, from the day its first page was asked. */
export const WV_CK_DAYS = 30;
/** One with no citing paper (none listed, or a paper OpenAlex does not have): its section can be hidden, with nothing
 *  to press, so it is asked again sooner. */
export const WV_CK_NONE_DAYS = 7;
/** The folder holds at most this, the oldest answers removed first. Only a set of papers comes near it, asked for by a press: a set is
 *  asked for no more papers than this (WV_CK_MAX_FILES), else its own first answers would go for its last ones. */
export const WV_CK_MAX_FILES = 20000;
export const WV_CK_MAX_BYTES = 200 * 1024 * 1024;
const V = 1;
const DAY = 86400000;

/** What is kept of an answer: the online part's state (modules/cited-by.ts WvCbOnline) without what belongs to the
 *  session -- which of the works are yours is looked up again. `at`: when its first page was asked (ms). */
export interface WvCkAnswer {
    doi: string; at: number; date: string; wid: string; cited: number; citedDate: string;
    count: number; read: number; listed: number; pages: number; next: string; capped: boolean; unknown: boolean;
    works: WvCoWork[];
    /** The papers OpenAlex finds similar to it; absent: never asked (an answer kept before 1.4.0). */
    sim?: WvSiKept;
}

/** Two passes of FNV-1a over `s`, 16 hexadecimal digits. */
function hash(s: string): string {
    let out = "";
    for (const seed of [0x811c9dc5, 0x01000193]) {
        let h = seed;
        for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
        out += h.toString(16).padStart(8, "0");
    }
    return out;
}

/** The file of `doi`'s answer: a DOI holds characters no file name may. The DOI is in the file too (wvCkRead). */
export function wvCkFile(doi: string): string {
    return hash(String(doi || "").toLowerCase()) + ".jsonlz4";
}

/** Until when the answer is kept (ms). */
export function wvCkUntil(a: { at: number; unknown: boolean; count: number }): number { return a.at + (a.unknown || !a.count ? WV_CK_NONE_DAYS : WV_CK_DAYS) * DAY; }

/** Is the answer of `at` still to be used at `now`? One of the future (the computer's clock was wrong) is not. */
export function wvCkFresh(a: { at: number; unknown: boolean; count: number }, now: number): boolean {
    if (!(a.at > 0) || a.at > now + DAY) return false;
    return now < wvCkUntil(a);
}

/** Authors kept of a work: a row names three, the relevance looks for all of them among yours (relsort141; four until
 *  then). A collaboration's thousands are not. */
export const WV_CK_AUTHORS = 50;

/** The document to write. The abstracts are not in it, only what each gave to the relevance (`rel`, WvCoWork). An older
 *  Weavero reads it as before: it takes the fields it knows, and prints three authors of however many. */
export function wvCkDoc(a: WvCkAnswer): object {
    return {
        v: V, doi: a.doi, at: a.at, date: a.date, wid: a.wid, cited: a.cited, citedDate: a.citedDate, count: a.count, read: a.read,
        listed: a.listed, pages: a.pages, next: a.next, capped: a.capped, unknown: a.unknown,
        works: a.works.map((w) => ({ id: w.id, doi: w.doi, title: w.title, year: w.year, authors: w.authors.slice(0, WV_CK_AUTHORS), pub: w.pub, ...wvCoWhere(w), ...(w.rel === undefined ? {} : { rel: w.rel }), ...(w.total === undefined ? {} : { total: w.total }) })),
        ...(a.sim ? { sim: wvSiDoc(a.sim) } : {}),
    };
}

/** The answer in `doc` for `doi` at `now`; null for another paper's, one too old, or a file that is not one. `old`: one too
 *  old too -- OpenAlex is turned off (MJT 2026-12-23 06:36, "Kept and marked"), so no newer one can take its place. */
export function wvCkRead(doc: unknown, doi: string, now: number, old = false): WvCkAnswer | null {
    const d = doc as Record<string, unknown> | null;
    if (!d || typeof d !== "object" || d.v !== V || d.doi !== doi || !Array.isArray(d.works)) return null;
    const num = (k: string, none: number) => typeof d[k] === "number" && Number.isFinite(d[k]) ? d[k] as number : none;
    const text = (u: unknown) => typeof u === "string" ? u : "";
    const works: WvCoWork[] = [];
    for (const u of d.works as unknown[]) {
        const w = u as Record<string, unknown> | null;
        if (!w || !/^W\d+$/.test(text(w.id)) || !text(w.title)) return null;
        const work: WvCoWork = { id: text(w.id), doi: text(w.doi), title: text(w.title), year: text(w.year), authors: (Array.isArray(w.authors) ? w.authors : []).filter((x) => typeof x === "string") as string[], pub: text(w.pub), ...wvCoWhere(w) };
        const rel = w.rel;
        if (rel === null) work.rel = null;
        else if (typeof rel === "number" && rel >= 0) work.rel = rel;
        if (typeof w.total === "number" && w.total >= 0) work.total = w.total;
        works.push(work);
    }
    const a: WvCkAnswer = {
        doi, at: num("at", 0), date: text(d.date), wid: text(d.wid), cited: num("cited", -1), citedDate: text(d.citedDate), count: num("count", 0), read: num("read", 0),
        listed: num("listed", 0), pages: num("pages", 0), next: text(d.next), capped: d.capped === true, unknown: d.unknown === true, works,
    };
    const sim = wvSiRead(d.sim);
    if (sim) a.sim = sim;
    if (!/^\d{4}-\d\d-\d\d$/.test(a.date) || (!a.unknown && !/^W\d+$/.test(a.wid))) return null;
    return old || wvCkFresh(a, now) ? a : null;
}

/** Which of the folder's `files` to remove at `now`: those last written more than WV_CK_DAYS ago, then the oldest until the
 *  rest is within both limits. `old`: none for its age (wvCkRead). */
export function wvCkTidy(files: Array<{ name: string; size: number; at: number }>, now: number, maxFiles = WV_CK_MAX_FILES, maxBytes = WV_CK_MAX_BYTES, old = false): string[] {
    const out: string[] = [];
    let n = 0, bytes = 0;
    for (const f of files.slice().sort((a, b) => b.at - a.at)) {
        if ((old || now - f.at < WV_CK_DAYS * DAY) && n < maxFiles && bytes + f.size <= maxBytes) { n++; bytes += f.size; }
        else out.push(f.name);
    }
    return out;
}
