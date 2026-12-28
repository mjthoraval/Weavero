// What lib/saved-windows.ts asks Zotero about the documents of a saved window.
// Guard: test/saved-window-docs.spec.js.
import { wvLoadLibraries } from "../lib/load-items";
import { wvStr } from "../lib/l10n";
import { wvSavedIsDoc, wvSavedRest, wvSavedTitles, wvSavedToAsk, type WvSavedEntry, type WvSavedLook, type WvSavedDocTab } from "../lib/saved-windows";
import { wvTabsMenuItemOf } from "../lib/tabs-rows";
import { wvNdLibKey, wvNdLibraryIDOf } from "./nondup";

/** An item's library and key by its number: registered at the start, before its library loads (dataObjects.js). */
function refOf(id: number): { libraryID: number; key: string } | null {
    return (Zotero.Items.getLibraryAndKeyFromID(id) as { libraryID: number; key: string } | false) || null;
}

export function wvSavedLook(): WvSavedLook {
    return {
        keyOf: (id) => {
            const r = refOf(id);
            return r && { lib: wvNdLibKey(r.libraryID), key: r.key };
        },
        idOf: (lib, key) => {
            const libraryID = wvNdLibraryIDOf(lib);
            return (libraryID && Zotero.Items.getIDFromLibraryAndKey(libraryID, key)) || null;
        },
        titles: (id) => {
            const item = wvTabsMenuItemOf(id);
            if (!item) return null;
            if (item === "unloaded") return item;
            // An empty note's tab has a title of Weavero's.
            if (item.isNote()) return wvSavedTitles({ own: item.getNoteTitle() || wvStr("weavero-note-tab-fallback-title") });
            const parent = item.parentItem;
            return wvSavedTitles({
                own: item.getDisplayTitle(),
                file: item.isAttachment() ? String(item.attachmentFilename || "") : "",
                parent: parent ? { title: parent.getDisplayTitle(), creator: String(parent.getField("firstCreator") || ""), year: String(parent.getField("year") || "") } : null,
            });
        },
        vague: (id) => {
            const item = wvTabsMenuItemOf(id);
            if (!item || item === "unloaded") return "";
            if (item.isNote()) return item.getNoteTitle() ? "" : wvStr("weavero-note-tab-fallback-title");
            return item.isAttachment() && item.parentItem ? item.getDisplayTitle() : "";
        },
    };
}

/** Loads the libraries of the tabs stored without a key: their titles are what they are checked by. */
export async function wvSavedLoad(tabs: readonly WvSavedDocTab[]): Promise<void> {
    const ids = new Set<number>();
    for (const t of tabs) {
        if (!wvSavedIsDoc(t) || t.key) continue;
        const id = Number(t.itemID != null ? t.itemID : t.data && t.data.itemID), r = wvTabsMenuItemOf(id) === "unloaded" ? refOf(id) : null;
        if (r) ids.add(r.libraryID);
    }
    if (ids.size) await wvLoadLibraries([...ids]);
}

/** Whether the document, or the paper a PDF is of, was saved on this computer since `at`. */
async function savedSince(itemID: number, at: number): Promise<boolean> {
    const it = Zotero.Items.get(itemID) as unknown as Zotero.Item | false, paper = (it && it.isAttachment() && it.parentItemID) || itemID;
    const last = await Zotero.DB.valueQueryAsync("SELECT MAX(clientDateModified) FROM items WHERE itemID IN (?, ?)", [itemID, paper]) as string | false | null;
    return !!last && last >= Zotero.Date.dateToSQL(new Date(at), true);
}

/** Gives their keys to the tabs of `all`, the saved windows, whose title changed since (lib/saved-windows.ts wvSavedRest).
 *  Zotero numbers a new item from the highest number there is at its start (id.js), so an erased item's number can come
 *  again. Not when an item of that number or above was here before the window was saved and still is: then the highest was
 *  never below it. `clientDateModified` is this computer's own time of the last save (dataObject.js), of every one: a title that
 *  changed here since the window was saved is of a document, or of a PDF's paper, saved here since; without that the tab is
 *  another computer's. True when `all` changed: a key, or a window that was asked. */
export async function wvSavedKeyRest(all: readonly WvSavedEntry[], look: WvSavedLook): Promise<boolean> {
    const top = new Map<number, number>(), asked = all.filter((e) => wvSavedToAsk(e, look));
    for (const { tab, itemID, at } of wvSavedRest(all, look)) {
        let n = top.get(at);
        if (n === undefined) {
            n = Number(await Zotero.DB.valueQueryAsync("SELECT MAX(itemID) FROM items WHERE clientDateModified < ?", [Zotero.Date.dateToSQL(new Date(at), true)])) || 0;
            top.set(at, n);
        }
        const k = itemID <= n && await savedSince(itemID, at) ? look.keyOf(itemID) : null;
        if (!k || !k.lib) continue;
        tab.lib = k.lib;
        tab.key = k.key;
    }
    for (const e of asked) e.renamesAsked = true;
    return asked.length > 0;
}
