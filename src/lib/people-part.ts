// Researchers: the two other lists a look-up reads in part (awardscut141; the Weavero master, 2026-12-23 12:51: they "say on the
// page when they are cut, in the same words and with the same button where more can be read"):
//
//   - the grants OpenAlex says a person holds, the latest first, 200 a page: by their profiles, and by their ORCID iD;
//   - the publications Europe PMC has with their ORCID iD, the newest first, 1,000 a request.
//
// As the publications of OpenAlex (people-rest.ts), each says how far back it was read. The reading: modules/people-rest.ts.
// Knows no Zotero.

import { WvPpEpmcWork, wvPpEpmcKeep, wvPpEpmcWorks } from "./people-epmc";
import type { WvPpCut } from "./people-rest";

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === "object" ? v as Raw : {});
const list = (v: unknown): Raw[] => (Array.isArray(v) ? v.filter((x): x is Raw => !!x && typeof x === "object") : []);
const num = (v: unknown): number => { const n = Number(v); return n > 0 ? n : 0; };

// ---- the grants ------------------------------------------------------------------

export const WV_PP_AWARDS_PAGE = 200;
/** As many grants as Weavero reads of one person: five requests. */
export const WV_PP_AWARDS_MAX = 1000;

/** What the cache keeps of the reading: `read` grants of `total` (0: OpenAlex did not say, and gave a full page), back to the year `from` (0: none has a year), asked by the
 *  profiles `oa` and the iD `orcid`. */
export interface WvPpAwards { date: string; oa: string[]; orcid: string; read: number; total: number; from: number }

/** The pages of one question as one answer, each grant once; null when none came. `whole`: there is no other page; an answer
 *  without its count (`meta.count` 0 then) is the last one when it is not a full page. */
export function wvPpAwardsJoin(pages: readonly unknown[]): { meta: { count: number }; results: Raw[]; read: number; whole: boolean } | null {
    const got = pages.filter((p) => Array.isArray(obj(p).results));
    if (!got.length) return null;
    const by = new Map<string, Raw>();
    let read = 0;
    for (const p of got) for (const a of list(obj(p).results)) { read++; const id = typeof a.id === "string" && a.id ? a.id : "#" + read; if (!by.has(id)) by.set(id, a); }
    const count = Math.max(...got.map((p) => num(obj(obj(p).meta).count)));
    const whole = count ? read >= count : list(obj(got[got.length - 1]).results).length < WV_PP_AWARDS_PAGE;
    return { meta: { count: count || whole ? Math.max(count, by.size) : 0 }, results: [...by.values()], read, whole };
}

/** Each question asked (null: not asked) was answered with all its grants, on its first page: one in none of them is held by
 *  nobody asked about. A full page without its count, or an answer that is no list, does not say so. */
export const wvPpAwardsWhole = (answers: readonly unknown[]): boolean => answers.every((a) => { const j = a ? wvPpAwardsJoin([a]) : null; return !a || !!(j && j.whole); });

/** How far the two answers go: of two questions, whose grants are partly the same, the one with more left to read. */
export function wvPpAwardsRead(answers: ReadonlyArray<{ meta: { count: number }; results: Raw[]; read: number; whole: boolean } | null>, by: { date: string; oa: string[]; orcid: string }): WvPpAwards | null {
    let out: WvPpAwards | null = null, most = 0;
    for (const a of answers) {
        if (!a) continue;
        // A list that changed between two pages gives one twice and misses another: all its pages read, it is read.
        const total = a.meta.count, read = a.whole ? total : a.results.length;
        const years = a.results.map((x) => num(x.start_year)).filter(Boolean);
        const now: WvPpAwards = { ...by, read, total, from: years.length ? Math.min(...years) : 0 };
        // How many it did not give: a full page without its count may hide any number; no grant at all hides none.
        const left = a.whole ? 0 : total ? total - read : Infinity;
        if (!out || left > most || (left === most && total > out.total)) { out = now; most = left; }
    }
    return out;
}

/** `now` after `was`: what was read further before is still in the record (its lines stay), when the same was asked. */
export function wvPpAwardsNext(was: WvPpAwards | null | undefined, now: WvPpAwards): WvPpAwards {
    if (!was || (now.total && now.read >= now.total) || was.orcid !== now.orcid || was.oa.join() !== now.oa.join() || was.read <= now.read) return now;
    if (was.total && was.read >= was.total) return { ...now, read: now.total || was.read, total: now.total || was.total };
    return { ...now, read: now.total ? Math.min(was.read, now.total) : was.read, from: was.from };
}

/** The grants were read in part, by what is still the record's (`ids`: its profiles and iDs). */
export function wvPpAwardsCut(a: WvPpAwards | null | undefined, ids: { openalex: readonly string[]; orcid: readonly string[] }): WvPpCut | null {
    if (!a || (a.total ? a.total <= a.read : !a.read) || !Array.isArray(a.oa)) return null;
    if (a.oa.some((x) => !ids.openalex.includes(x)) || (!a.oa.length && !ids.orcid.includes(a.orcid))) return null;
    return { read: a.read, total: a.total, from: a.from, max: a.read >= WV_PP_AWARDS_MAX };
}

// ---- Europe PMC's publications -----------------------------------------------------

export const WV_PP_EPMC_PAGE = 1000;
/** As many as OpenAlex's (WV_PP_WORKS_MAX): five requests. */
export const WV_PP_EPMC_MAX = 5000;

/** `total`: how many it has; `from`: the year it was read back to while some are left, 0 when it was read whole. A list of before does
 *  not say: nothing is said of it until the next look-up. */
export interface WvPpEpmcList { date?: string; by?: string; works?: WvPpEpmcWork[]; total?: number; from?: number }

const at = (w: WvPpEpmcWork) => w.src + "/" + w.id;
const keysOf = (w: WvPpEpmcWork) => [at(w), ...(w.doi ? ["d" + w.doi] : []), ...(w.pmid ? ["p" + w.pmid] : [])];
/** The year an answer goes back to: of its last works, the latest one. Its order follows the day a work first came out, and `year`
 *  is the volume's, so that the two can be a year apart, and one old volume put online lately stands among the new ones. */
const LAST = 20;
const reached = (ws: readonly WvPpEpmcWork[]): number => Math.max(0, ...ws.filter((w) => w.year).slice(-LAST).map((w) => w.year || 0));
/** The years to ask the rest of a list for: one more than it says, for the same reason; what is had already is dropped. */
export const wvPpEpmcUpto = (from: number): number => from + 1;
/** `ws` then those of `more` that are none of them. */
function plus(ws: readonly WvPpEpmcWork[], more: readonly WvPpEpmcWork[]): WvPpEpmcWork[] {
    const had = new Set(ws.flatMap(keysOf));
    return [...ws, ...more.filter((w) => { const k = keysOf(w); if (k.some((x) => had.has(x))) return false; for (const x of k) had.add(x); return true; })];
}
const answer = (json: unknown) => {
    const works = wvPpEpmcWorks(json), n = list(obj(obj(json).resultList).result).length, count = Math.max(n, num(obj(json).hitCount));
    return works && { works, n, count };
};

/** What a look-up keeps of its first answer `json`, with the older ones of the list of before (`was`) when it was asked by the
 *  same iD: they are known, not read again. null: not an answer. */
export function wvPpEpmcFirst(json: unknown, was: WvPpEpmcList | null | undefined, by: { date: string; by: string }): Required<WvPpEpmcList> | null {
    const a = answer(json);
    if (!a) return null;
    const prev = was && Array.isArray(was.works) ? was.works : [], now = wvPpEpmcKeep(a.works, prev);
    const from = reached(now);
    if (a.count <= a.n || !from) return { ...by, works: now, total: a.count, from: 0 };
    const old = was && was.by === by.by && was.total ? prev.filter((w) => w.year && w.year <= wvPpEpmcUpto(from)) : [];
    const works = plus(now, old);
    return { ...by, works, total: a.count, from: !old.length ? from : was!.from ? Math.min(was!.from, from) : 0 };
}

/** The list with one more answer: the works of the years up to wvPpEpmcUpto(`from`), the newest first. null: not an answer. */
export function wvPpEpmcMore(cur: WvPpEpmcList, json: unknown): WvPpEpmcList | null {
    const a = answer(json);
    if (!a) return null;
    const works = plus(cur.works || [], a.works), from = a.count <= a.n ? 0 : Math.min(reached(a.works) || Infinity, cur.from || Infinity);
    return { ...cur, works, from };
}

export function wvPpEpmcCut(e: WvPpEpmcList | null | undefined): WvPpCut | null {
    const read = e && Array.isArray(e.works) ? e.works.length : 0;
    return e && e.from && e.total && e.total > read ? { read, total: e.total, from: e.from, max: read >= WV_PP_EPMC_MAX } : null;
}
