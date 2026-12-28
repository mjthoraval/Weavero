// NASA ADS's answers kept on the disk, as OpenAlex's are (cited-keep.ts): 30 days, 7 when nothing cites the paper or it has no list
// (ads150, 2026-12-26); how long is one constant, WV_AD_KEEP_DAYS. Apart from every other answer, in
// <data dir>/weavero/cited-by/ads/ -- a cache, in no backup --, so that they can go alone: with WV_AD_KEEP_DAYS at 0 nothing is
// written, and what is there is removed when Zotero starts (modules/ads.ts wvAdBoot). Pure. `days`: that constant, another in the tests.

import { WV_AD_KEEP_DAYS, wvAdBibcode } from "./ads";
import type { WvCoWork } from "./cited-online";
import { WV_CK_AUTHORS, WV_CK_NONE_DAYS, wvCkTidy } from "./cited-keep";
import { wvOlDoc, wvOlReadDoc, wvOlWhole } from "./online-lists";
import type { WvOlKept } from "./online-lists";

const V = 1, DAY = 86400000;
/** An answer about the papers citing one: ADS's count (-1: it does not have the paper), and its list when that adds some. `at`: ms. */
export interface WvAkCiting { at: number; day: string; cited: number; works: WvCoWork[] }

/** Is an answer of `at` still to be used at `now`? `none`: it had nothing to give. */
export function wvAkFresh(at: number, none: boolean, now: number, days = WV_AD_KEEP_DAYS): boolean {
    return at > 0 && at <= now + DAY && now - at < (none ? Math.min(WV_CK_NONE_DAYS, days) : days) * DAY;
}
export function wvAkDoc(doi: string, a: WvAkCiting): object {
    return { v: V, doi, at: a.at, day: a.day, cited: a.cited, works: a.works.map((w) => ({ id: w.id, doi: w.doi, title: w.title, year: w.year, authors: w.authors.slice(0, WV_CK_AUTHORS), pub: w.pub })) };
}
/** The answer in `doc` for `doi`; null for another paper's, one too old, or a file that is not one. */
export function wvAkRead(doc: unknown, doi: string, now: number, days = WV_AD_KEEP_DAYS): WvAkCiting | null {
    const d = doc as Record<string, unknown> | null, str = (x: unknown): string => (typeof x === "string" ? x : "");
    if (!d || d.v !== V || d.doi !== doi || typeof d.at !== "number" || typeof d.cited !== "number" || !Array.isArray(d.works) || !/^\d{4}-\d\d-\d\d$/.test(str(d.day))) return null;
    const works = (d.works as Array<Record<string, unknown> | null>).map((w) => ({ id: str(w?.id), doi: str(w?.doi), title: str(w?.title), year: str(w?.year), authors: (Array.isArray(w?.authors) ? w!.authors as unknown[] : []).map(str), pub: str(w?.pub) }));
    if (works.some((w) => !wvAdBibcode(w.id) || !w.title) || !wvAkFresh(d.at, d.cited <= 0, now, days)) return null;
    return { at: d.at, day: str(d.day), cited: d.cited, works };
}

/** Is a reference list of `day` still to be used? */
export const wvAkListFresh = (p: { day: string; refs: string[] }, now: number, days = WV_AD_KEEP_DAYS): boolean => wvAkFresh(Date.parse(p.day), !p.refs.length, now, days);
/** The reference lists: those whose works are all named, in the form of OpenAlex's. */
export function wvAkListsDoc(all: WvOlKept): object { return wvOlDoc({ papers: new Map(Array.from(all.papers).filter(([, p]) => wvOlWhole(all, p))), works: all.works }); }
export function wvAkListsRead(doc: unknown, now: number, days = WV_AD_KEEP_DAYS): WvOlKept {
    const all = wvOlReadDoc(doc);
    return { papers: new Map(Array.from(all.papers).filter(([, p]) => wvOlWhole(all, p) && wvAkListFresh(p, now, days))), works: all.works };
}

/** Which of the folder's `files` to remove: those past their time, then the oldest beyond the limits of OpenAlex's folder. */
export function wvAkTidy(files: Array<{ name: string; size: number; at: number }>, now: number, days = WV_AD_KEEP_DAYS): string[] {
    const old = files.filter((f) => now - f.at >= days * DAY).map((f) => f.name);
    return old.concat(wvCkTidy(files.filter((f) => !old.includes(f.name)), now, undefined, undefined, true));
}
