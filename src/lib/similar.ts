// The papers OpenAlex finds similar to one: its `related_works`, "up to 10 works closest in meaning to this one: the nearest
// neighbours of its title, abstract and venue" (help.openalex.org/data/works/attributes/, read 2026-12-26), shown in the
// Connections window (MJT 2026-12-26, "Ok" to "Similar Papers"). Asked for by modules/connections-similar.ts, kept in the file
// of the citing papers' answer (lib/cited-keep.ts), for as long. No state here, and no network of its own: whoever asks gives
// the getter (`get`: the plugin's _wvCbOaGet, which holds OpenAlex's limits), after looking whether OpenAlex is turned on.
//
// An estimate, never mixed with a citation. OpenAlex gives no score. Its order is not used: checked on 5 public papers on
// 2026-12-26 against the ranks of its own search by meaning, it was not nearest first (rank correlations -0.02 to 0.89).
// Works of its extra low-quality set ("xpac") are listed in `related_works` but not given by the list request (6 of 48).

import { wvCoPage, wvCoWhere, wvCoWorkId } from "./cited-online";
import type { WvCoWork } from "./cited-online";
import { WV_PP_API } from "./people-sources";

/** What OpenAlex answered: the ids, then the works; `works` null: not asked for yet. */
export interface WvSiKept { ids: string[]; works: WvCoWork[] | null }

/** One list request takes this many ids. */
const MOST = 100;
/** Authors kept of a work, as the citing ones (lib/cited-keep.ts). */
const AUTHORS = 50;

/** The ids in the record `json` of a work (works/doi:...). */
export function wvSiIds(json: unknown): string[] {
    const own = wvCoWorkId(json), l = json ? (json as { related_works?: unknown }).related_works : null, out: Set<string> = new Set();
    for (const u of Array.isArray(l) ? l : []) { const id = wvCoWorkId({ id: u }); if (id && id !== own) out.add(id); }
    return Array.from(out).slice(0, MOST);
}

/** The works of the list `json` that were asked for (`ids`), without the retracted ones; null when it is no list. */
export function wvSiWorks(json: unknown, ids: string[]): WvCoWork[] | null {
    const page = wvCoPage(json);
    if (!page) return null;
    const gone = new Set((json as { results: Array<{ is_retracted?: unknown } | null> }).results.filter((r) => r && r.is_retracted === true).map((r) => wvCoWorkId(r)));
    const want = new Set(ids), out: WvCoWork[] = [];
    for (const { rel: _rel, ...w } of page.works) if (want.delete(w.id) && !gone.has(w.id)) out.push(w);
    return out;
}

/** OpenAlex's answer (JSON) to an address; it throws when there is none. */
export type WvSiGet = (url: string) => Promise<unknown>;
/** The ids of the works similar to the one of `doi`: one request, a single work's. [] when it has none; throws when the answer is no work. */
export async function wvSiAskIds(get: WvSiGet, doi: string): Promise<string[]> {
    const json = await get(WV_PP_API.openalexWorkId(doi));
    if (!wvCoWorkId(json)) throw new Error("not a work");
    return wvSiIds(json);
}
/** The works `ids`, however many: one list request for each 100, one after the other. Those OpenAlex does not give, and the
 *  retracted ones, are missing. Throws at the first request without an answer. */
export async function wvSiAskWorks(get: WvSiGet, ids: string[]): Promise<WvCoWork[]> {
    const all = Array.from(new Set(ids)), out: WvCoWork[] = [];
    for (let i = 0; i < all.length; i += MOST) {
        const part = all.slice(i, i + MOST), works = wvSiWorks(await get(WV_PP_API.openalexWorksById(part)), part);
        if (!works) throw new Error("not a list");
        out.push(...works);
    }
    return out;
}

/** What is still to be asked of OpenAlex: a kept answer older than this feature has no ids. */
export function wvSiAsk(k: WvSiKept | undefined): "ids" | "works" | "" { return !k ? "ids" : k.ids.length && !k.works ? "works" : ""; }

/** As written in the kept file, and read back; undefined for what is none. */
export function wvSiDoc(k: WvSiKept): object {
    return { ids: k.ids, works: k.works && k.works.map((w) => ({ id: w.id, doi: w.doi, title: w.title, year: w.year, authors: w.authors.slice(0, AUTHORS), pub: w.pub, ...wvCoWhere(w), ...(w.abs ? { abs: w.abs } : {}) })) };
}
export function wvSiRead(doc: unknown): WvSiKept | undefined {
    const d = doc as { ids?: unknown; works?: unknown } | null | undefined, text = (u: unknown): string => (typeof u === "string" ? u : "");
    if (!d || !Array.isArray(d.ids) || !d.ids.every((x) => /^W\d+$/.test(text(x)))) return undefined;
    const ids = d.ids as string[], works: WvCoWork[] = [];
    if (!Array.isArray(d.works)) return { ids, works: null };
    for (const u of d.works as Array<Record<string, unknown> | null>) {
        if (!u || !/^W\d+$/.test(text(u.id)) || !text(u.title)) return { ids, works: null };
        const abs = text(u.abs);
        works.push({ id: text(u.id), doi: text(u.doi), title: text(u.title), year: text(u.year), authors: (Array.isArray(u.authors) ? u.authors : []).filter((x) => typeof x === "string") as string[], pub: text(u.pub), ...wvCoWhere(u), ...(abs ? { abs } : {}) });
    }
    return { ids, works };
}

/** Newest first, those of one year by their title. */
export function wvSiNewest(works: WvCoWork[], locale: string): WvCoWork[] {
    const by = new Intl.Collator(locale, { numeric: true, sensitivity: "base" });
    return works.slice().sort((a, b) => (Number(b.year) || 0) - (Number(a.year) || 0) || by.compare(a.title, b.title) || (a.id < b.id ? -1 : 1));
}

/** Each work in one part: one that cites the paper or is cited by it is a citation first (`cited`), then those in the
 *  user's libraries (`mine`), then the others. */
export function wvSiSplit(works: WvCoWork[], mine: (w: WvCoWork) => boolean, cited: (w: WvCoWork) => boolean): { others: WvCoWork[]; mine: WvCoWork[]; cited: WvCoWork[] } {
    const out: { others: WvCoWork[]; mine: WvCoWork[]; cited: WvCoWork[] } = { others: [], mine: [], cited: [] };
    for (const w of works) (cited(w) ? out.cited : mine(w) ? out.mine : out.others).push(w);
    return out;
}
