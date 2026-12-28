// The two sources asked last when the user looks one researcher up online (rhead142; MJT 2026-12-25 19:21: "I am confused why
// most sources are gathered from the look up online button at the top right, while the Semantic Scholar and Google Scholar get
// their own button on the left?"): what that click may send to each. Both refuse easily, so they are asked on that click alone:
// never for several researchers at once, never in the background, never when a researcher is added.

import { WvPpRecord, wvPpScholarOf } from "./people-record";
import { WvPpWork, wvPpScholarLinks, wvPpWorkIsDoiOnly } from "./people-sources";

/** They are named and asked in this order, after the sources of every look-up (lib/people-srcstat.ts WV_PS_LOOKUP). */
export const WV_PP_LOOK_TWO = ["scholar", "s2"] as const;

/** Google Scholar's profile pages read for one click, at most, in all: the check of the profiles a look-up found (Wikidata can
 *  hold several; people-scholar.ts), then the figures of theirs. */
export const WV_PP_SCHOLAR_PAGES = 2;

/** The Google Scholar profile whose first page the click reads: theirs (given, confirmed or sure), its source on, and not
 *  read already in this click (`read`: the profiles whose page was, by the check of new ones). "" for none. */
export function wvPpLookScholar(rec: WvPpRecord, on: boolean, read: ReadonlySet<string>): string {
    const user = on ? wvPpScholarOf(rec) : "";
    return user && !wvPpScholarLinks(rec).length && !read.has(user) && read.size < WV_PP_SCHOLAR_PAGES ? user : "";
}

/** Whether Semantic Scholar is asked: its source on, and a publication with a DOI to find them by (`works`: the cache's). */
export const wvPpLookS2 = (works: readonly WvPpWork[] | null | undefined, on: boolean): boolean => on && (works || []).some((w) => !!w && !!w.doi && !wvPpWorkIsDoiOnly(w));

/** What came of the last try, for a tooltip: nothing when it answered. */
export interface WvPpLastTry { date: string; why: string }
/** What Google Scholar said last; while it is asked again (`busy`), `last` is what it had said, still in the tooltip. */
export interface WvPpGsStatus { busy: boolean; msg: string; date?: string; last?: WvPpGsStatus }
export function wvPpLastTry(st: { busy?: boolean; msg?: string; date?: string } | null | undefined, more = ""): WvPpLastTry | null {
    return st && !st.busy && st.msg && st.date ? { date: st.date, why: [st.msg, more].filter(Boolean).join(" ") } : null;
}
