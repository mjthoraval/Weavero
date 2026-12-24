// Documents Zotero knows but has not loaded yet: a group library's items until something waits for that
// library. Zotero.Items.get and getByLibraryAndKey THROW for them (UnloadedDataException,
// xpcom/data/dataObjects.js `get`) and answer false for a deleted one; code that catches the throw and
// goes on takes "not loaded yet" for "gone". Guard: test/saved-group-unloaded.spec.js.

export interface WvItemKey { libraryID?: number; itemKey?: string }

/** The libraries to load before these documents can be read; [] when all can be, or are gone. */
export function wvLibrariesToLoad(keys: WvItemKey[]): number[] {
    const out = new Set<number>();
    for (const k of keys) {
        if (!k || !k.libraryID || !k.itemKey) continue;
        try { Zotero.Items.getByLibraryAndKey(k.libraryID, k.itemKey); }
        catch (e) { out.add(k.libraryID); }
    }
    return [...out];
}

/** Load them, as Zotero does before it opens one of their documents (Library.waitForDataLoad: a read).
 *  False when one does not load. */
export async function wvLoadLibraries(ids: number[]): Promise<boolean> {
    try {
        for (const id of ids) {
            const lib = Zotero.Libraries.get(id);
            if (lib) await lib.waitForDataLoad("item");
        }
        return true;
    }
    catch (e) {
        Zotero.debug("[Weavero] a library did not load: " + (e instanceof Error ? e.message : "?"));
        return false;
    }
}

/** What a tab's record needs of its item: the item, or only its library and key
 *  while its library is not loaded. Zotero loads a group library when it is first
 *  shown and `Zotero.Items.get` THROWS for its items until then, while ids and keys
 *  are registered at startup (dataObjects.js): read through `get` alone, such a tab
 *  was left out of the session, and a switch then closed it (review 2026-12-23).
 *  Null for an item that is gone. Guards: test/session-switch-overlap.spec.js,
 *  test/saved-group-unloaded.spec.js (a group's members). */
export interface WvTabItemRef { libraryID: number; key: string; isNote?: () => boolean; getAttachmentLastPageIndex?: () => unknown }
export function wvTabItemRef(itemID: unknown): WvTabItemRef | null {
    const id = itemID as number;
    try {
        const item = Zotero.Items.get(id) as WvTabItemRef | false;
        return item && item.key ? item : null;
    }
    catch (e) {
        const lk = Zotero.Items.getLibraryAndKeyFromID(id) as WvTabItemRef | false;
        return lk && lk.key ? { libraryID: lk.libraryID, key: lk.key } : null;
    }
}
