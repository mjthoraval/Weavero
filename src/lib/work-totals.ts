// How often a paper is cited in all, by OpenAlex's count (`cited_by_count`): a size of the dots and an order of the list in the
// Connections window (MJT 2026-12-26 15:11, "Do you have enough data in Weavero to show the total number of citations also as an option
// of circle size?"). Asked for by modules/work-totals.ts, 100 papers in one list request, kept 30 days as the citing papers' answers are.
//
// The list request (help.openalex.org, read 2026-12-26; each point tried by hand that day): `|` between 100 values at most, a page of
// 100 at most, one credit ($0.0001) whatever the number of works; an address over 8,190 bytes is refused, and so is a comma in a value
// that is not quoted. 600 papers: 6 requests, $0.0006. Pure: no state, no network of its own.

import { wvCoDoi, wvCoWorkId } from "./cited-online";
import { WV_CK_DAYS, WV_CK_NONE_DAYS } from "./cited-keep";
import { WV_PP_API } from "./people-sources";
import { wvRefCleanDOI } from "./ref-match";

/** `n`: so often cited; -1: OpenAlex does not have the paper. `day`: when OpenAlex said so (YYYY-MM-DD). */
export interface WvWtKnown { n: number; day: string }
/** A paper is asked for by its DOI (bare, lower-case) or by OpenAlex's own id ("W123"). */
const isId = (key: string): boolean => /^W\d+$/.test(key);

/** Papers in one request; the longest address, under OpenAlex's own limit. */
export const WV_WT_MOST = 100;
const URL_MOST = 8000;
/** Pages of one answer, at most. */
const PAGES = 3;
/** Papers kept, the newest answers. */
const KEPT_MOST = 20000;
const V = 1, DAY = 86400000;

export const wvWtUrl = (keys: string[]): string => (isId(keys[0]) ? WV_PP_API.openalexTotalsById(keys) : WV_PP_API.openalexTotals(keys));

/** The requests for `keys`, at the address `url` makes: each paper once, DOIs and ids apart. */
export function wvWtGroups(keys: Iterable<string>, url: (keys: string[]) => string = wvWtUrl): string[][] {
    const out: string[][] = [], all = Array.from(new Set(keys));
    for (const l of [all.filter((k) => !isId(k)), all.filter(isId)]) {
        let g: string[] = [], long = 0;
        for (const k of l) {
            const add = url([k]).length;
            if (g.length && (g.length === WV_WT_MOST || long + add > URL_MOST)) { out.push(g); g = []; }
            // The first brings the address itself; each other one its own part and the "|".
            long = g.length ? long + add - url([isId(k) ? "W1" : "1"]).length + 3 : add;
            g.push(k);
        }
        if (g.length) out.push(g);
    }
    return out;
}

/** The whole answer to `url`, when more works have the DOIs asked for than one page holds (two records may have one DOI): the next pages
 *  as well, PAGES at most, while `on`. */
export async function wvWtPages(ask: (url: string) => Promise<unknown>, url: string, on: () => boolean): Promise<unknown> {
    const first = await ask(url), at = listOf(first);
    if (!at) return first;
    const all = at.slice(), count = countOf(first);
    for (let page = 2; page <= PAGES && all.length < count && on(); page++) {
        const l = listOf(await ask(url + "&page=" + page));
        if (!l || !l.length) break;
        all.push(...l);
    }
    return { meta: { count }, results: all };
}
const listOf = (json: unknown): unknown[] | null => { const l = json ? (json as { results?: unknown }).results : null; return Array.isArray(l) ? l as unknown[] : null; };
const countOf = (json: unknown): number => Number((json as { meta?: { count?: unknown } | null }).meta?.count) || 0;
/** Works are missing from the answer: a paper it lacks may be among them. */
export const wvWtCut = (json: unknown): boolean => countOf(json) > (listOf(json) || []).length;

/** What the list `json` says of each of `keys`: -1 for one OpenAlex does not have; nothing for one that a cut answer lacks. Null when it is
 *  no list. */
export function wvWtRead(json: unknown, keys: string[]): Map<string, number> | null {
    const l = json ? (json as { results?: unknown }).results : null, out: Map<string, number> = new Map(keys.map((k) => [k, -1]));
    if (!Array.isArray(l)) return null;
    for (const w of l as Array<{ doi?: unknown; cited_by_count?: unknown } | null>) {
        const n = w && w.cited_by_count;
        if (typeof n !== "number" || !(n >= 0)) continue;
        // Two works may have one DOI: the one cited most is the paper, the other a stray record of it.
        for (const k of [wvCoWorkId(w), wvCoDoi(w!.doi)]) { const was = out.get(k); if (was !== undefined && n > was) out.set(k, n); }
    }
    if (wvWtCut(json)) for (const [k, n] of out) if (n < 0) out.delete(k);
    return out;
}

export function wvWtFresh(k: WvWtKnown, now: number): boolean {
    const age = now - Date.parse(k.day);
    return age > -2 * DAY && age < (k.n < 0 ? WV_CK_NONE_DAYS : WV_CK_DAYS) * DAY + DAY / 2;
}
export function wvWtNewer(a: WvWtKnown | undefined, b: WvWtKnown | undefined): WvWtKnown | undefined {
    if (!a || !b) return a || b;
    return a.day === b.day ? (a.n >= b.n ? a : b) : a.day > b.day ? a : b;
}

/** The document kept, and read back. */
export function wvWtDoc(all: Map<string, WvWtKnown>, most = KEPT_MOST): object {
    const l = Array.from(all, ([k, v]) => [k, v.n, v.day] as [string, number, string]);
    return { v: V, works: l.length > most ? l.sort((a, b) => (a[2] < b[2] ? 1 : a[2] > b[2] ? -1 : 0)).slice(0, most) : l };
}
export function wvWtReadDoc(doc: unknown): Map<string, WvWtKnown> {
    const d = doc as { v?: unknown; works?: unknown } | null, out: Map<string, WvWtKnown> = new Map();
    for (const e of d && d.v === V && Array.isArray(d.works) ? d.works as unknown[] : []) {
        const [k, n, day] = Array.isArray(e) ? e as unknown[] : [];
        if (typeof k === "string" && k && Number.isInteger(n) && (n as number) >= -1 && typeof day === "string" && /^\d{4}-\d\d-\d\d$/.test(day)) out.set(k, { n: n as number, day });
    }
    return out;
}

/** The DOI a link leads to ("https://doi.org/10.1017%2Fjfm.2014.1"); "" when it is another address. */
export function wvWtLinkDoi(url: string): string {
    const at = /^https?:\/\/(?:dx\.)?doi\.org\/(.+)$/i.exec(url);
    return at ? wvRefCleanDOI(at[1].replace(/(?:%[0-7][0-9a-f])+/gi, (x) => decodeURIComponent(x))) : "";
}

/** A dot's radius (px), `top` having the largest (lib/conn-scale.ts). The numbers go from 0 to tens of thousands: so many times more is
 *  one step more. Not known: the size of "All the same". */
export function wvWtRadius(n: number, top: number): number { return n < 0 ? 4 : 2.4 + 7.1 * Math.min(1, Math.log(1 + n) / Math.log(1 + Math.max(1, top))); }

/** The day `day` as printed on the day `today`: without the year of today. */
export function wvWtDay(day: string, today: string, locale: string): string {
    const t = Date.parse(day);
    if (!Number.isFinite(t)) return day;
    return new Intl.DateTimeFormat(locale || undefined, { day: "numeric", month: "short", ...(day.slice(0, 4) === today.slice(0, 4) ? {} : { year: "numeric" as const }), timeZone: "UTC" }).format(t);
}
