// What Zotero.Weavero.api getReferences and getCitedBy answer about papers (docs/plugin-api.md, "References and citing papers";
// the Weavero master, 2026-12-27): a work is described the same in both, flat, whatever told of it, and what is not known is null,
// never a guess. Pure: modules/plugin-api-refs.ts brings what Weavero keeps. The form stays for years: a field may be added, none
// may change.

import type { WvCoWork } from "./cited-online";
import { wvCoMerge, wvCoSplit } from "./cited-online";
import { wvRefDOIs, wvRefVolPages, wvRefYears } from "./ref-match";
import type { WvCbWork } from "./ref-citedby";
import type { WvRoRef } from "./ref-online";
import { wvRefWebFirstAuthor, wvRefWebTitle } from "./ref-web";

/** Rows of one answer by default, and at most (plugin-api.ts WV_API_LIST_DEFAULT, WV_API_LIST_MAX). */
const DEFAULT = 200, MOST = 1000;

/** A work, in both answers. `authors`: first names before the last name where they are known. `ids`: its numbers at other services. */
export interface WvArWork {
    title: string | null; year: number | null; authors: string[]; authorsComplete: boolean;
    journal: string | null; volume: string | null; pages: string | null; doi: string | null; ids: Record<string, string>;
}
export type WvArMatch = "sure" | "unsure" | "book" | null;

const text = (x: unknown): string | null => (typeof x === "string" && x.trim() ? x.trim() : null);
/** A year of four digits, as a number; "2015a" too. */
const yearOf = (x: unknown): number | null => { const m = /^\s*(\d{4})(?!\d)/.exec(typeof x === "string" || typeof x === "number" ? String(x) : ""); return m ? Number(m[1]) : null; };

export function wvArWork(o: { title?: unknown; year?: unknown; authors?: string[]; authorsComplete?: boolean; journal?: unknown; volume?: unknown; pages?: unknown; doi?: unknown; ids?: Record<string, string> }): WvArWork {
    const authors = (o.authors || []).filter((a) => !!text(a));
    return {
        title: text(o.title), year: yearOf(o.year), authors, authorsComplete: !!o.authorsComplete && authors.length > 0,
        journal: text(o.journal), volume: text(o.volume), pages: text(o.pages), doi: text(o.doi), ids: o.ids || {},
    };
}

/** A reference as its text says: a year, a DOI, a volume with its page only when the text has one of them alone. The journal is not read. */
export function wvArOfPrinted(entry: string): WvArWork {
    const plain = entry.replace(/\b(?:doi:\s*|https?:\/\/\S*?)?10\.\d{4,9}\/\S+/gi, " ");
    const years = wvRefYears(entry), dois = wvRefDOIs(entry), vps = wvRefVolPages(plain);
    const inBrackets = Array.from(entry.matchAll(/\((\d{4})[a-z]?\)/g), (m) => m[1]).filter((y) => years.includes(y));
    const first = wvRefWebFirstAuthor(entry);
    let volume = "", pages = "";
    if (vps.length === 1) {
        const [v, p] = vps[0].split("|");
        // The key has small letters, and the first page alone: as printed ("A24", "31-50").
        const at = new RegExp("(?<!\\d)" + v + "(?!\\d).*?(?<![\\p{L}\\p{N}])(" + p + "(?![\\p{L}\\p{N}])(?:\\s?[-–]\\s?[A-Za-z]?\\d+(?!\\d))?)", "isu").exec(plain);
        // A double volume whole ("12-13, 45"): the key has its second number alone.
        const two = new RegExp("(?<!\\d)(\\d{1,4}\\s?[-–]\\s?" + v + ")(?:\\s*\\([^()]{1,12}\\))?\\s*[,:]\\s*(?:pp?\\.\\s*)?" + p + "(?![\\p{L}\\p{N}])", "iu").exec(plain);
        volume = (two ? two[1] : v).replace(/\s?[-–]\s?/, "-");
        pages = (at ? at[1] : "").replace(/\s?[-–]\s?/, "-");
        // "pp. 31-50, 2012": the year after the pages is no page.
        if (years.length === 1 && p === years[0]) volume = pages = "";
    }
    return wvArWork({
        title: wvRefWebTitle(entry), year: years.length === 1 ? years[0] : inBrackets.length === 1 ? inBrackets[0] : "",
        authors: first ? [first] : [], volume: pages ? volume : "", pages, doi: dois.length === 1 ? dois[0] : "",
    });
}

/** The names of a paper's own record, one by one; else the publisher's text as given, one entry and never said to be all: "Adams, John" and
 *  "Adams, Brown" look alike. */
function crossrefNames(r: WvRoRef): { authors: string[]; all: boolean } {
    const names = r.names || [], authors = names.filter((n) => !/^et al\.?$/i.test(n));
    return authors.length ? { authors, all: authors.length === names.length } : { authors: r.author ? [r.author] : [], all: false };
}

/** A reference of Crossref's list: its fields, or its text when it is given as printed. A DOI that Crossref found and nothing confirms is not told. */
export function wvArOfCrossref(r: WvRoRef): WvArWork {
    const own = crossrefNames(r), read = r.raw ? wvArOfPrinted(r.raw) : null, doi = r.guess ? "" : r.doi;
    return wvArWork({
        title: r.title || read?.title, year: r.year || read?.year, authors: own.authors.length ? own.authors : read?.authors, authorsComplete: own.all,
        journal: r.journal, volume: r.volume || read?.volume, pages: r.page || read?.pages, doi: doi || read?.doi,
    });
}

/** A work of OpenAlex's. `most`: how many authors were kept of it at most -- with that many there may be others. */
export function wvArOfCited(w: WvCoWork, most = 50): WvArWork {
    return wvArWork({
        title: w.title, year: w.year, authors: w.authors.slice(), authorsComplete: w.authors.length < most, journal: w.pub, volume: w.volume, pages: w.pages, doi: w.doi,
        ids: /^W\d+$/.test(w.id) ? { openalex: w.id } : {},
    });
}

/** `{item, limit?, offset?}` read off a caller's object; null for bad arguments. */
export function wvArArgs(args: unknown): { item: { groupID: number | null; key: string }; limit: number; offset: number } | null {
    try {
        if (!args || typeof args !== "object") return null;
        const { item, limit, offset } = args as { item?: { groupID?: unknown; key?: unknown }; limit?: unknown; offset?: unknown };
        if (!item || typeof item !== "object") return null;
        const { groupID, key } = item, whole = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x);
        if (typeof key !== "string" || !key || (groupID != null && !(whole(groupID) && groupID > 0))) return null;
        if (limit != null && !(whole(limit) && limit >= 1 && limit <= MOST)) return null;
        if (offset != null && !(whole(offset) && offset >= 0)) return null;
        return { item: { groupID: groupID == null ? null : groupID as number, key }, limit: limit == null ? DEFAULT : limit as number, offset: offset == null ? 0 : offset as number };
    }
    catch (e) { return null; }
}

/** The rows `offset`.. of `all`, `limit` at most; `total` is of the whole list. */
export function wvArPage<T>(all: T[], limit: number, offset: number): { total: number; truncated: boolean; rows: T[] } {
    return { total: all.length, truncated: offset + limit < all.length, rows: all.slice(offset, offset + limit) };
}

/** A time (ms), or a day alone ("2026-12-15", its midnight UTC), as a full ISO time; null for none. */
export function wvArIso(t: number | string | null | undefined): string | null {
    const ms = typeof t === "string" ? (/^\d{4}-\d\d-\d\d$/.test(t) ? Date.parse(t) : NaN) : Number(t);
    return ms > 0 && ms < 8.64e15 ? new Date(ms).toISOString() : null;
}

/** When the file a PDF's list was read from was made (ms), by its stamp (cited-by.ts _wvCbStamp, "sdt:<size>:<ms>"); 0 for none. */
export function wvArStampTime(s: string): number {
    const m = /^(?:sdt|ft):\d+:(\d+)/.exec(s);
    return m ? Number(m[1]) : 0;
}

/** What a reference is in the libraries: the items it names, every one it may be when it is not sure which. */
export function wvArMatch(hit: { ids: number[]; amb?: number[]; book?: boolean } | null | undefined): { match: WvArMatch; ids: number[] } {
    if (!hit) return { match: null, ids: [] };
    if (hit.amb) return { match: "unsure", ids: Array.from(new Set([...hit.ids, ...hit.amb])) };
    return { match: hit.book ? "book" : "sure", ids: hit.ids.slice() };
}

/** Which lines of a list are references: a DOI line split off its own (`split`) is one only when it names an item (`best`) that no
 *  neighbour names already. The References section's rule (refs.ts _wvRefsRowsSet). */
export function wvArShown(split: boolean[], best: Array<number | null>): boolean[] {
    return split.map((s, i) => !s || (best[i] != null && best[i] !== best[i - 1] && best[i] !== best[i + 1]));
}

/** A citing paper: who told of it, its items, the PDF of the libraries that cites (0: none), and the service's record of it. */
export interface WvArCiting { from: string[]; ids: number[]; att: number; co: WvCoWork | null }

/** The papers citing one, a row each, newest first: `yours` (the PDFs of the libraries say so) with those of a `service`, whose items
 *  are `hits`. As the Citing Papers section joins them. */
export function wvArCiting(yours: WvCbWork[], online: WvCoWork[], hits: Map<string, { ids: number[]; amb?: number[] }>, service: string): WvArCiting[] {
    const byItem = new Map<number, WvCbWork>(), told = new Map<WvCbWork, WvCoWork>();
    for (const w of yours) for (const id of w.ids) byItem.set(id, w);
    for (const co of online) for (const id of hits.get(co.id)?.ids || []) { const w = byItem.get(id); if (w) { if (!told.has(w)) told.set(w, co); break; } }
    const parts = wvCoSplit(online, hits, byItem);
    return wvCoMerge(wvCoMerge(yours as Array<WvCbWork | typeof parts.only[0]>, parts.yours), parts.only).map((r) => {
        if ("co" in r) return { from: [service], ids: r.hit && !r.hit.amb ? r.hit.ids.slice() : [], att: 0, co: r.co };
        const co = told.get(r) || null;
        return { from: co ? ["pdf", service] : ["pdf"], ids: r.ids.slice(), att: r.att, co };
    });
}
