// The choices of the map of researchers (people-map.ts), one state for a main window's page and the map's window of its own: from whom one
// looks (the starts, lib/people-starts.ts), and what is chosen, looked for and open there.
import { wvLtHistGo, wvLtHistNew } from "../lib/people-tree";
import type { WvLtHistory } from "../lib/people-tree";
import { wvPsHist, wvPsIsOne, wvPsRead, wvPsWhole } from "../lib/people-starts";
import { WV_PM_STEP, wvPmHasLib } from "./people-map-several";

type Recs = { _wvPeopleGetRec(id: string): unknown };

/** `hist`: the starts (lib/people-starts.ts); `page`: the researcher whose page was open last; `years`: the last so many, 0 all; `kind`:
 *  which people; `most`: how many of them, 0 on the map of several or of all for as many as at first; `own`: the researcher the window stays on
 *  though the page is not on them, the other seeds being gone; `extra`: people put on the map by a search; `adding`: a researcher is looked for; `parts`: the
 *  rows shown under each heading opened by hand, 0 folded; `found`: rows shown of a list that was cut; `grp`: the group chosen, `sel` is it
 *  or somebody of it. While it is there it is a filter, as a topic on the papers' map (connections-topic.ts). */
export interface WvPmState { hist: WvLtHistory; page: string; years: number; kind: "" | "kept" | "ring"; most: number; own: string; sel: string; grp: string; q: string; extra: string[]; left: boolean; adding: boolean; parts: Record<string, number>; found: number }
export const states = new WeakMap<Window, WvPmState>();
/** What another start leaves of the choices: the years and the kind. */
export const fresh = (key: string): Pick<WvPmState, "most" | "own" | "sel" | "grp" | "q" | "extra" | "left" | "adding" | "parts" | "found"> => ({ most: wvPsIsOne(key) ? WV_PM_STEP : 0, own: "", sel: "", grp: "", q: "", extra: [], left: false, adding: false, parts: {}, found: WV_PM_STEP });
/** The state of main window `win`, made with the start `key`. */
export function stateOf(win: Window, key: string): WvPmState {
    let st = states.get(win);
    if (!st) states.set(win, st = { hist: wvLtHistNew(key), page: "", years: 0, kind: "", ...fresh(key) });
    return st;
}
export const keyNow = (st: WvPmState): string => st.hist.list[st.hist.at] || "";

/** Who a researcher was merged into. */
const merged: Map<string, string> = new Map();
/** `id` becomes one with `to`; "": it did not. Before the record goes. */
export const wvPmMerged = (id: string, to: string): void => { merged.set(id, to); };
/** The starts as the researchers and the libraries are now. In the window of its own (`away`) the map goes on without those who are gone:
 *  the seeds left, one alone too, else the whole library. `page`: the researcher whose page is open. */
export function keep(st: WvPmState, P: Recs, away: boolean, page: string): void {
    const there = (id: string): boolean => !!P._wvPeopleGetRec(id), asNow = (id: string): string => { for (let n = 0; id && n < 9 && !there(id); n++) id = merged.get(id) || ""; return id; };
    if (st.hist.list.every((k) => { const s = wvPsRead(k); return s.whole ? !s.lib || wvPmHasLib(s.lib) : s.seeds.every(there); })) return;
    const was = keyNow(st);
    const now = wvPsRead(was), none = away && !now.whole && !now.seeds.some(asNow), hist = wvPsHist(st.hist, asNow, wvPmHasLib);
    // Not whoever the map was on before: that is what Back is for.
    st.hist = !hist ? wvLtHistNew(away ? wvPsWhole() : page) : none ? wvLtHistGo(hist, wvPsWhole()) : hist;
    const key = keyNow(st);
    if (key === was) return;
    Object.assign(st, fresh(key));
    if (away && wvPsIsOne(key) && key !== page) Object.assign(st, { own: key, most: 0, page });
}
/** The start the map is on, once it has followed the page: the page's own map does, and so does a window's on one researcher; on several, or
 *  on a library, the window stays. */
export function follow(st: WvPmState, P: Recs, away: boolean, page: string): string {
    keep(st, P, away, page);
    const key = keyNow(st), other = page !== st.page;
    // Another start: what was chosen of the one before is over, not the years nor the kind.
    if (page && key !== page && (st.own && away ? other : wvPsIsOne(key) || (!away && other))) { st.hist = wvLtHistGo(st.hist, page); Object.assign(st, fresh(page)); }
    else if (st.own && (!away || page === key)) Object.assign(st, fresh(key));
    st.page = page;
    return keyNow(st);
}
