// The item behind a List all Tabs row, and the row of a tab whose library is
// not loaded yet (issue #78 plan F3 / F4, 2026-12-11).
//
// Zotero.Items.get THROWS for an id Zotero knows but has not loaded
// (UnloadedDataException, xpcom/data/dataObjects.js `get`: a group library's
// items until that library loads) and answers false for an id it does not know
// (a deleted item). Every section of the List all Tabs read its records inside
// ONE try: an unloaded item dropped every row after it -- other windows,
// sessions, saved windows -- and a saved tab group dropped the member.
// Guard: test/tabs-menu-unloaded.spec.js.

import { wvIsLibraryTabID } from "./windows";

/** The few members of Zotero_Tabs and its tabs this file reads. */
interface WvZtLike { _isLibraryTab?: (t: WvTabLike) => boolean }
interface WvTabLike { id: string; data?: { itemID?: number | string } }

/** A tab Zotero's List all tabs cannot draw: not a library tab, and no item
 *  Zotero can read the type icon of (tabsMenuPanel.js refreshList calls
 *  Zotero.Items.get(tab.data.itemID).getItemTypeIconName). Weavero's
 *  Researchers tab is one (it has no item); so is a tab whose item went away,
 *  and one whose library is not loaded yet: Items.get THROWS there, and Zotero's
 *  own pass would throw at the same call and end the list at that tab -- such a
 *  tab is drawn by Weavero as an itemless row (issue #78 plan F8, 2026-12-11;
 *  until then the catch answered false and handed it to Zotero's pass).
 *  Guard: test/tabs-menu-unloaded.spec.js. */
export function wvTabsMenuItemless(ZT: WvZtLike | null | undefined, t: WvTabLike | null | undefined): boolean {
    if (!t) return false;
    try {
        const lib = ZT && typeof ZT._isLibraryTab === "function" ? ZT._isLibraryTab(t) : wvIsLibraryTabID(t.id);
        if (lib) return false;
    } catch (e) { return false; }
    try {
        const id = t.data && t.data.itemID != null ? Number(t.data.itemID) : null;
        const it = id != null ? Zotero.Items.get(id) : null;
        return !(it && typeof it.getItemTypeIconName === "function");
    } catch (e) { return true; }
}

/** A tab whose item is not loaded, as a row descriptor. */
export interface WvTabsMenuUnloadedRow {
    item: null;
    unloaded: true;
    title: string;
    libraryID: number | null;
    itemID: number;
}

/** The item; "unloaded" when its library is not loaded yet; null when it is
 *  gone or there is no id. */
export function wvTabsMenuItemOf(id: unknown): Zotero.Item | "unloaded" | null {
    if (typeof id !== "number" && typeof id !== "string") return null;
    if (id === "") return null;
    try { return Zotero.Items.get(Number(id)) || null; }
    catch (e) { return "unloaded"; }
}

/** The row descriptor of a tab whose item is not loaded: drawn from its stored
 *  title, with the record's library and item id (stamped by _wvTabsMenuTabRow
 *  as data-wv-library / data-wv-itemid, so the funnel and the search treat it
 *  as a row of its library). Ids and keys are registered at startup
 *  (dataObjects.js), so the library is known before the load. */
export function wvTabsMenuUnloadedRow(id: unknown, title: unknown): WvTabsMenuUnloadedRow {
    const itemID = Number(id);
    let libraryID: number | null = null;
    try {
        const lk = Zotero.Items.getLibraryAndKeyFromID(itemID);
        if (lk && lk.libraryID != null) libraryID = lk.libraryID;
    } catch (e) {}
    return { item: null, unloaded: true, title: typeof title === "string" ? title : "", libraryID, itemID };
}

/** An attachment's file name. Zotero reads a linked file's with PathUtils.filename (item.js attachmentFilename), which throws on a
 *  path written on another system (C:\... on Linux or macOS, /... on Windows): then the path's last part. */
export function wvTabsFileName(item: { attachmentFilename?: string; attachmentPath?: string | false }): string {
    try { return item.attachmentFilename || ""; }
    catch (e) { return (item.attachmentPath || "").split(/[/\\]/).pop() || ""; }
}
