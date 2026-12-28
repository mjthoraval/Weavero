// The reference lists of the user's own papers that Weavero cannot read, from OpenAlex, for the Connections window's map (MJT 2026-12-26,
// on papers without a PDF drawn too far: "I actually do not have the data from the pdf file of these papers. Can I get the data from
// online?"). Asked for and kept by modules/online-lists.ts.
//
// OpenAlex gives a list as its own ids (`referenced_works`), 100 papers in one request; what the works are is asked by 100 ids a request.
// Measured 2026-12-26 on 100 random articles and 100 of fluid mechanics journals, their DOIs drawn by Crossref: 66 and 90 have a list
// (Crossref: 48 and 88), of 1,998 and 3,493 references in all, so 20 and 35 more requests; 93 % and 99 % of the works have a DOI. Pure:
// no state, no network.

import { wvCoDoi, wvCoPage, wvCoWorkId } from "./cited-online";
import type { WvCoWork } from "./cited-online";
import { WV_CK_DAYS, WV_CK_NONE_DAYS } from "./cited-keep";
import { wvRefCompact } from "./ref-match";
import type { WvRefIndex } from "./ref-match";
import { wvWtCut } from "./work-totals";

/** What OpenAlex said of a paper's references: its ids of them, none when it has no list or not the paper; `day`: when (YYYY-MM-DD). */
export interface WvOlPaper { day: string; refs: string[] }
/** Papers by DOI, and the works they cite by OpenAlex's id; null: OpenAlex no longer has that work. */
export interface WvOlKept { papers: Map<string, WvOlPaper>; works: Map<string, WvCoWork | null> }

/** Works in one request. */
export const WV_OL_GROUP = 100;
/** Papers kept, the newest answers; authors kept of a work, as many as its line prints. */
const KEPT_MOST = 2000, AUTHORS = 3;
const V = 1, DAY = 86400000;

export const wvOlNone = (): WvOlKept => ({ papers: new Map(), works: new Map() });
/** Is the answer still to be used, or asked for again? The citing papers' own rule. */
export function wvOlFresh(p: WvOlPaper, now: number): boolean {
    const age = now - Date.parse(p.day);
    return age > -2 * DAY && age < (p.refs.length ? WV_CK_DAYS : WV_CK_NONE_DAYS) * DAY + DAY / 2;
}

/** The lists in the answer `json` for the papers `dois`: none for one OpenAlex does not have; one that a cut answer lacks is left out. Null
 *  when it is no list. */
export function wvOlReadLists(json: unknown, dois: string[]): Map<string, string[]> | null {
    const l = json ? (json as { results?: unknown }).results : null, out: Map<string, string[]> = new Map(dois.map((d) => [d, []])), seen: Set<string> = new Set();
    if (!Array.isArray(l)) return null;
    for (const w of l as Array<{ doi?: unknown; referenced_works?: unknown } | null>) {
        const doi = w ? wvCoDoi(w.doi) : "", was = out.get(doi);
        if (!was || !Array.isArray(w!.referenced_works)) continue;
        seen.add(doi);
        const refs = Array.from(new Set((w!.referenced_works as unknown[]).map((id) => wvCoWorkId({ id })).filter((id) => !!id)));
        // Two works may have one DOI: the paper is the one with the list.
        if (refs.length > was.length) out.set(doi, refs);
    }
    if (wvWtCut(json)) for (const d of dois) if (!seen.has(d)) out.delete(d);
    return out;
}
/** What the works `ids` are, by the answer `json`; null for one it lacks. Null when it is no list. */
export function wvOlReadWorks(json: unknown, ids: string[]): Map<string, WvCoWork | null> | null {
    const page = wvCoPage(json), out: Map<string, WvCoWork | null> = new Map(ids.map((id) => [id, null]));
    if (!page) return null;
    for (const w of page.works) if (out.has(w.id)) out.set(w.id, { ...w, authors: w.authors.slice(0, AUTHORS) });
    return out;
}

/** Is every work of the list known? Until then the paper is not drawn as if it cited fewer. */
export const wvOlWhole = (all: WvOlKept, p: WvOlPaper): boolean => p.refs.every((id) => all.works.has(id));
/** The next works to ask about, for the papers `dois` in this order. */
export function wvOlNext(all: WvOlKept, dois: string[], most = WV_OL_GROUP): string[] {
    const out: Set<string> = new Set();
    for (const d of dois) for (const id of all.papers.get(d)?.refs || []) {
        if (out.size >= most) return Array.from(out);
        if (!all.works.has(id)) out.add(id);
    }
    return Array.from(out);
}

/** The document kept, and read back: the works that no paper kept cites are left out. */
export function wvOlDoc(all: WvOlKept, most = KEPT_MOST): object {
    const papers = Array.from(all.papers).sort((a, b) => (a[1].day < b[1].day ? 1 : a[1].day > b[1].day ? -1 : 0)).slice(0, most), on = new Set(papers.flatMap(([, p]) => p.refs));
    return { v: V, papers: papers.map(([d, p]) => [d, p.day, p.refs]), works: Array.from(all.works).filter(([id]) => on.has(id)).map(([id, w]) => (w ? [id, w.doi, w.year, w.authors, w.title] : [id])) };
}
export function wvOlReadDoc(doc: unknown): WvOlKept {
    const d = doc as { v?: unknown; papers?: unknown; works?: unknown } | null, out = wvOlNone(), str = (x: unknown): string => (typeof x === "string" ? x : "");
    if (!d || d.v !== V || !Array.isArray(d.papers) || !Array.isArray(d.works)) return out;
    for (const e of d.papers as unknown[]) {
        const [doi, day, refs] = Array.isArray(e) ? e as unknown[] : [];
        if (str(doi) && /^\d{4}-\d\d-\d\d$/.test(str(day)) && Array.isArray(refs)) out.papers.set(str(doi), { day: str(day), refs: (refs as unknown[]).map(str).filter((s) => !!s) });
    }
    for (const e of d.works as unknown[]) {
        const [id, doi, year, authors, title] = Array.isArray(e) ? e as unknown[] : [];
        if (str(id)) out.works.set(str(id), str(title) ? { id: str(id), doi: str(doi), year: str(year), authors: Array.isArray(authors) ? (authors as unknown[]).map(str) : [], title: str(title), pub: "" } : null);
    }
    return out;
}

/** Of a paper's lists (`atts`: a PDF's above zero, one got online below) the one that counts: its PDFs', else the one clicked for, else
 *  OpenAlex's. Two copies of a paper may have a DOI, and so a list, each. */
export function wvOlOne(atts: number[], clicked: (att: number) => boolean): number[] {
    const pdf = atts.filter((a) => a > 0);
    return pdf.length ? pdf : atts.length > 1 ? [atts.find(clicked) ?? atts[0]] : atts;
}

/** The items a reference is by its title, when a DOI cannot say it: the same title, its first author named (the whole name: no Li in
 *  Williams), the years a year apart at most. None when both have a DOI (its own is looked for by the DOI), or when it is too short to be sure. */
export function wvOlByTitle(rix: WvRefIndex, r: { doi: string; title: string; author: string; year: string }): number[] {
    const ct = wvRefCompact(r.title), who = r.author.split(/[\s,.]+/).map(wvRefCompact).filter((w) => !!w);
    if (ct.length < 10 || !who.length) return [];
    // "van der Berg" is one name of three words.
    const named = (first: string): boolean => who.some((_w, i) => { let s = ""; for (let k = i; k < who.length && s.length < first.length; k++) s += who[k]; return s === first; });
    return Array.from(rix.byTitle.get(ct) || []).filter((id) => {
        const it = rix.items.get(id);
        return !!it && !(r.doi && it.dois.length) && !!it.first && named(it.first) && (!r.year || !it.year || Math.abs(Number(r.year) - Number(it.year)) <= 1);
    });
}
