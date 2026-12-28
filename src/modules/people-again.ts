// Module: Researchers -- the People tab after an update or a reload of Weavero in the same run of Zotero: the page's upper tab,
// and the place in a researcher's note (people-notes.ts _wvPpNoteSpotBack). A start of Zotero opens the Overview, as before.
import { WV_PP_UTABS, WvPpUtab, WvPpUtabChoice } from "../lib/people-ptab";
import { wvPpRunOf } from "./people-notewin";

/** The plugin's fields read and written here. */
interface AgainHost { _wvPpNoteSpots?: unknown; _wvPpNoteSpotsBack?: unknown }

/** The run of Zotero and the notes' places, written at Weavero's stop. */
export const wvPpAgainRun = (P: AgainHost) => ({ run: wvPpRunOf(), spots: P._wvPpNoteSpots });

/** The page's upper tab in this window, for the instance that follows. */
export const wvPpAgainUtab = (P: unknown, win: Window) => ({ u: (P as { _wvPeopleUtabOf(w: Window): WvPpUtab })._wvPeopleUtabOf(win) });

/** What was written, read by the next instance: kept in the same run of Zotero only. Gives `recs` back. */
export function wvPpAgainRead<T extends { u?: unknown }>(P: AgainHost, doc: { run?: unknown; spots?: unknown } | null | undefined, recs: T[]): T[] {
    const same = !!doc && doc.run === wvPpRunOf();
    P._wvPpNoteSpotsBack = same && doc.spots && typeof doc.spots === "object" ? doc.spots : null;
    if (!same) for (const x of recs) delete x.u;
    return recs;
}

/** The page opened on that upper tab. */
export function wvPpAgainOpen(v: { utab?: WvPpUtabChoice | null }, utab: WvPpUtab | undefined): void {
    if (utab && WV_PP_UTABS.includes(utab)) v.utab = { tab: utab };
}
