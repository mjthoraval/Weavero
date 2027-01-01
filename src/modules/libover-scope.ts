// Module: what the Library Overview tab (libover.ts) counts: all the libraries, one, or a collection of one. Its name, whether it is still
// there, the libraries to read for it, and the one a row of the left pane makes.
//
// Zotero's own objects are asked, never its items: libraries and collections are there from the start, a group's items only once it is opened.

import { wvStr } from "../lib/l10n";
import type { WvLoScope } from "../lib/libover-types";
import { wvSgBaseOfRows } from "./suggested-base";
import type { WvSgColl, WvSgTreeRow } from "./suggested-base";

type Lib = { libraryID: number; name: string; libraryType: string };
type Pane = { getSelectedLibraryIDs?(): number[] };

const libOf = (id: number): Lib | null => { const l = Zotero.Libraries.get(id) as unknown as Lib | false; return l && (l.libraryType === "user" || l.libraryType === "group") ? l : null; };
/** The collection of `s`; null when it is gone, or in the trash: Zotero still gives that one. */
export function wvLoCollOf(s: WvLoScope): WvSgColl | null {
    const c = s.lib && s.coll && libOf(s.lib) ? Zotero.Collections.getByLibraryAndKey(s.lib, s.coll) as unknown as (WvSgColl & { deleted?: boolean }) | false : false;
    return c && !c.deleted ? c : null;
}

/** The user's own library and the groups, as the left pane has them; never a feed. */
export const wvLoLibraries = (): number[] => (Zotero.Libraries.getAll() as unknown as Lib[]).map((l) => l.libraryID).filter((id) => !!libOf(id));
/** Those `s` is counted from. */
export const wvLoLibsOf = (s: WvLoScope): number[] => (s.lib ? (libOf(s.lib) ? [s.lib] : []) : wvLoLibraries());

export const wvLoScopeThere = (s: WvLoScope): boolean => (s.lib ? !!libOf(s.lib) && (!s.coll || !!wvLoCollOf(s)) : true);
/** Its name, on the button and in a tooltip. */
export function wvLoScopeName(s: WvLoScope): string {
    if (!s.lib) return wvStr("weavero-lo-all-libs", null, null);
    return (s.coll ? wvLoCollOf(s) : libOf(s.lib))?.name || wvStr("weavero-lo-gone", null, null);
}
export const wvLoSameScope = (a: WvLoScope, b: WvLoScope): boolean => a.lib === b.lib && (a.coll || "") === (b.coll || "") && (!a.coll || !!a.sub === !!b.sub);

/** Does the items list show what is in the collections inside a collection (View > Show Items from Subcollections)? */
const subToo = (): boolean => !!Zotero.Prefs.get("recursiveCollections");
export const wvLoScopeOfColl = (lib: number, coll: string): WvLoScope => ({ lib, coll, sub: subToo() });
/** What the rows selected in the left pane make: one library or one collection; null for anything else. */
export function wvLoScopeOfRows(rows: WvSgTreeRow[]): WvLoScope | null {
    const b = rows.length === 1 ? wvSgBaseOfRows(rows) : null;
    if (!b || !libOf(b.lib)) return null;
    return b.kind === "library" ? { lib: b.lib } : b.kind === "collection" && b.key ? wvLoScopeOfColl(b.lib, b.key) : null;
}
/** The library selected in the left pane of `win`, or the one of what is selected there; the user's own where that is a feed or nothing. */
export function wvLoLibOfPane(win: Window): number {
    const zp = (win as unknown as { ZoteroPane?: Pane }).ZoteroPane;
    let ids: number[] = [];
    try { ids = (zp && zp.getSelectedLibraryIDs && zp.getSelectedLibraryIDs()) || []; }
    catch (e) { Zotero.logError(e as Error); }
    return ids.find((id) => !!libOf(id)) || Zotero.Libraries.userLibraryID;
}
