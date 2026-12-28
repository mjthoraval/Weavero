// pane-reader.ts -- the reader an item pane stands beside: a tab's, or that of a reader window of Zotero 10, whose pane
// Weavero puts there with a made-up tab id (reader.ts _ensureReaderWindowItemPane).

export const WV_READER_PANE_TAB = "wv-reader-item-pane";

type Pane = Element & { tabID?: string };
type Reader = { itemID?: number; _window?: Window };

/** The reader beside the pane `det` that shows `item`; null: none, as in the library. */
export function wvPaneReader(det: Element | null, item: { id: number } | null, doc: Document): unknown {
    const id = det && ((det as Pane).tabID || (det as HTMLElement).dataset?.tabId);
    if (!id) return null;
    if (id !== WV_READER_PANE_TAB) return Zotero.Reader.getByTabID(id) || null;
    // The window can hold several documents: the one of the item.
    return (Zotero.Reader._readers as unknown as Reader[]).find((r) => {
        try { return r._window === doc.defaultView && !!item && (r.itemID === item.id || (Zotero.Items.get(r.itemID!) as Zotero.Item).parentItemID === item.id); } catch (e) { return false; }
    }) || null;
}
