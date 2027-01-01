// What the Researchers page's left pane has chosen, and what a click makes of it (MJT 2026-12-30: "A new click adds an entry. I would
// expect switching rather than adding, with adding done by Ctrl+click"). Pure; drawn by modules/people-table.ts, applied by
// modules/people-leftpick.ts, tested by test/unit/people-leftpick.unit.ts.
import { wvPpFilterClick, wvPpFilterValueState, wvPpHasNotes, type WvPpFilters, type WvPpInfo } from "./people-list";
import type { WvPpRecord } from "./people-record";

/** The fields under Browse by. Their values are the list's own filters, which the funnel shows too. */
export const WV_PP_BROWSE = ["institution", "country", "position"] as const;
export type WvPpBrowse = typeof WV_PP_BROWSE[number];
const VIEWS = ["followed", "check"] as const, FIXES = ["conflict", "noOrcid", "notes"] as const;
/** The entries that choose researchers: of the first group, then of Fix and manage. */
export type WvPpEntry = typeof VIEWS[number] | typeof FIXES[number];
/** The entries that are a screen of their own, never beside another. */
export type WvPpScreen = "queue" | "dupes";
export interface WvPpPick { view: "table" | WvPpScreen; entries: WvPpEntry[]; ff: WvPpFilters }
export type WvPpPicked = { entry: "all" | WvPpEntry | WvPpScreen } | { field: WvPpBrowse; value: string };
/** `only`: a plain click. `add`: with Ctrl (Cmd on a Mac), added or taken away. `out`: with Alt, a value left out. */
export type WvPpPickHow = "only" | "add" | "out";

const some = (x: unknown): string[] => (Array.isArray(x) ? x : []);
/** How many values under Browse by are chosen or left out. */
export const wvPpBrowseCount = (ff: WvPpFilters): number => WV_PP_BROWSE.reduce((n, k) => n + some(ff[k]).length + some(ff.not && ff.not[k]).length, 0);
/** The filters without those under Browse by: the funnel's others stay. A copy. */
export function wvPpBrowseBare(ff: WvPpFilters): WvPpFilters {
    const f: WvPpFilters = { ...ff }, not = { ...ff.not };
    for (const k of WV_PP_BROWSE) { delete f[k]; delete not[k]; }
    if (Object.keys(not).length) f.not = not; else delete f.not;
    return f;
}

/** The pane's choice after a click on `on`. `away`: the list is not on screen (a researcher's page is), so a click on the only chosen
 *  one shows the list with it instead of taking it off. */
export function wvPpPickNext(now: WvPpPick, on: WvPpPicked, how: WvPpPickHow, away: boolean): WvPpPick {
    const bare = wvPpBrowseBare(now.ff), n = wvPpBrowseCount(now.ff), none: WvPpPick = { view: "table", entries: [], ff: bare };
    if ("field" in on) {
        if (how !== "only") return { view: "table", entries: now.view === "table" ? now.entries : [], ff: wvPpFilterClick(now.ff, on.field, on.value, how === "out") };
        if (!away && !now.entries.length && n === 1 && wvPpFilterValueState(now.ff, on.field, on.value) === "in") return none;
        return { ...none, ff: wvPpFilterClick(bare, on.field, on.value, false) };
    }
    const e = on.entry;
    if (e === "all") return none;
    if (e === "queue" || e === "dupes") return { ...none, view: e };   // a screen, no filter: a second click stays on it
    const entries = now.view === "table" ? now.entries : [], has = entries.includes(e);
    if (how === "add") return { view: "table", entries: has ? entries.filter((x) => x !== e) : [...entries, e], ff: now.ff };
    return !away && has && entries.length === 1 && !n ? none : { ...none, entries: [e] };
}

const holds: Record<WvPpEntry, (r: WvPpRecord, i: WvPpInfo | undefined) => boolean> = {
    followed: (r) => !!r.followed, check: (r) => !!r.check, notes: (r) => wvPpHasNotes(r),
    conflict: (_r, i) => !!i && i.conflict, noOrcid: (_r, i) => !!i && !i.orcid,
};
/** Researcher `r` is in the chosen entries: in either of one group, in both groups when both have one -- the rule of every filter here. */
export const wvPpPickHolds = (entries: readonly WvPpEntry[], r: WvPpRecord, i: WvPpInfo | undefined): boolean =>
    [VIEWS, FIXES].every((g) => { const mine = entries.filter((e) => (g as readonly string[]).includes(e)); return !mine.length || mine.some((e) => holds[e](r, i)); });
