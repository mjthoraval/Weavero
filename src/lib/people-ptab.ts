// The two tab rows of a researcher's page: which tab shows, and where the arrow keys go. Pure: no Zotero, no DOM
// (modules/people-ptabs.ts draws them).
//   - The bottom pane's: Publications and Academic Family Tree (treetab140; MJT 2026-12-22 12:43: "I think that the family
//     tree would fit as a tab of the bottom pane, with option also to open in a new window"; 12:44: "Publication stays the
//     default"); after them Grants (grantstab141; MJT 2026-12-23 21:52: "Grants look interesting, but do not fit in the top
//     left pane. Move them to a new tab in the bottom pane"), which has no window of its own. Before the Grants, on trial:
//     Connections, the map of their people (peoplemap150; MJT 2026-12-26).
//   - The upper right column's: Overview and Notes (notetop140; MJT 2026-12-22 15:51, on the notes as a third tab of the
//     bottom pane: "Looks like a lot of empty space is wasted", 16:07: "Make a tab in the top right pane, so that I can
//     switch compared to the currently displayed information there"); after them Sources disagree (srcdis140; MJT
//     2026-12-22 16:43: "Or even better, in a tab on the right pane?", "So that it is shown only when the number on the tab
//     says that something need to be checked."), there while there is something to decide.

export type WvPpPtab = "works" | "tree" | "map" | "grants";
export type WvPpUtab = "overview" | "notes" | "disagree";

/** The tabs of each row in their order. */
export const WV_PP_PTABS: readonly WvPpPtab[] = ["works", "tree", "map", "grants"];
export const WV_PP_UTABS: readonly WvPpUtab[] = ["overview", "notes", "disagree"];

/** The bottom row's tabs: Connections only while it is on (`map`). */
export const wvPpPtabsOf = (map: boolean): WvPpPtab[] => WV_PP_PTABS.filter((t) => t !== "map" || map);

/** The upper row's tabs on one researcher's page: Sources disagree only when it holds something. */
export const wvPpUtabsOf = (disagree: boolean): WvPpUtab[] => WV_PP_UTABS.filter((t) => t !== "disagree" || disagree);

/** What the user chose in the bottom row, kept from one researcher to the next until the People tab closes (null: nothing
 *  chosen). */
export interface WvPpPtabChoice { tab: WvPpPtab | null }

/** The same in the upper row; `once`, the tab one researcher was opened on (Notes, from a match in their note; Sources
 *  disagree, from a fact to decide), for that page alone. */
export interface WvPpUtabChoice { tab: WvPpUtab | null; once?: { rec: string; tab: WvPpUtab } | null }

/** Which of the bottom row's tabs are in a window of their own now; the Grants have none. */
export interface WvPpPtabAway { works: boolean; tree: boolean; map?: boolean }

/** The bottom tab a page shows: the one the user chose; else Publications -- the Family Tree while the Publications are in
 *  their own window and the tree is not. A tab that is not in the row (`tabs`) counts for nothing. */
export function wvPpPtabShown(choice: WvPpPtabChoice | null | undefined, away: WvPpPtabAway, tabs: readonly WvPpPtab[] = WV_PP_PTABS): WvPpPtab {
    if (choice && choice.tab && tabs.includes(choice.tab)) return choice.tab;
    return away.works && !away.tree ? "tree" : "works";
}

/** The upper tab researcher `rec`'s page shows: the one this page was opened on; else the one the user chose; else the
 *  Overview. One that is not in the row (`tabs`; Sources disagree, with nothing to decide) counts for nothing. */
export function wvPpUtabShown(choice: WvPpUtabChoice | null | undefined, rec: string, tabs: readonly WvPpUtab[]): WvPpUtab {
    const once = choice && choice.once && choice.once.rec === rec ? choice.once.tab : null;
    return [once, choice && choice.tab].find((t): t is WvPpUtab => !!t && tabs.includes(t)) || "overview";
}

/** The first line of a note with something on it, for the tab's tooltip; "" for an empty note. */
export function wvPpNoteFirstLine(text: string, max = 200): string {
    const line = String(text || "").split(/\r?\n/).map((s) => s.replace(/\s+/g, " ").trim()).find((s) => s) || "";
    const chars = Array.from(line);
    return chars.length > max ? chars.slice(0, max - 1).join("").trimEnd() + "\u2026" : line;
}

/** The tab of the row `tabs` the key `key` moves the focus to from `at`; null for a key the tabs do not take, or at the
 *  end. */
export function wvPpTabKey<T extends string>(tabs: readonly T[], key: string, at: T, rtl: boolean): T | null {
    if (key === "Home") return tabs[0];
    if (key === "End") return tabs[tabs.length - 1];
    if (key !== "ArrowLeft" && key !== "ArrowRight") return null;
    return tabs[tabs.indexOf(at) + ((key === "ArrowRight") !== rtl ? 1 : -1)] || null;
}
