// What a drop on the reader's bookmarks holds when it comes from Zotero's lists: papers, collections, saved searches, a
// library. Each comes with a text too, Quick Copy's, which is not what was dragged.

import { wvStr } from "./l10n";

/** What Zotero's own drags hold (and Weavero's, of a library's row): ids, comma-separated. */
export const WV_ZOTERO_DRAGS = ["zotero/item", "zotero/collection", "zotero/search", "weavero/library"];

/** The drop, as read at once from the drag. */
export interface WvBmDrop { txt?: string; zot?: Record<string, string> }
/** A dropped thing as the bookmark it becomes. */
export interface WvBmDropRec { type: string; label: string; libraryID: number; itemKey?: string; collectionKey?: string; rowID?: string }

/** The ids a drag holds, by kind. */
export function wvBmDropIDs(dt: DataTransfer): Record<string, string> {
    const zot: Record<string, string> = {};
    for (const k of WV_ZOTERO_DRAGS) { try { zot[k] = dt.getData(k) || ""; } catch (_) {} }   // ignored: the drag holds none of that kind
    return zot;
}

/** The dropped things as bookmark records; `annLabel` names an annotation. */
export function wvBmDropped(drop: WvBmDrop | null, annLabel: (it: Zotero.Item) => string): WvBmDropRec[] {
    const out: WvBmDropRec[] = [], zot = (drop && drop.zot) || {};
    const each = (kind: string, f: (id: number) => WvBmDropRec | null | false | undefined) => {
        for (const x of String(zot[kind] || "").split(",")) {
            const id = parseInt(x, 10);
            if (isNaN(id)) continue;
            try { const r = f(id); if (r) out.push(r); } catch (e) { Zotero.logError(e as Error); }
        }
    };
    each("zotero/item", (id) => { const it = Zotero.Items.get(id); return it && { type: "item", libraryID: it.libraryID, itemKey: it.key, label: (it.isAnnotation() ? annLabel(it) : it.getDisplayTitle()) || it.key }; });
    each("zotero/collection", (id) => { const c = Zotero.Collections.get(id); return c && { type: "collection", libraryID: c.libraryID, collectionKey: c.key, label: c.name || c.key }; });
    each("zotero/search", (id) => { const s = Zotero.Searches.get(id); return s && { type: "treerow", rowID: "S" + id, libraryID: s.libraryID, label: s.name || "S" + id }; });
    each("weavero/library", (id) => { const l = Zotero.Libraries.get(id); return l && { type: "library", libraryID: id, label: l.name || wvStr("weavero-bm-library-fallback", { id: String(id) }) }; });
    return out;
}

/** The text a drop holds, "" for the ids Weavero's own bookmark rows carry. */
export function wvBmDropText(drop: WvBmDrop | null): string {
    const t = String((drop && drop.txt) || "").trim();
    return t.startsWith("wvbm:") || /^wv-[A-Za-z0-9]{8}$/.test(t) ? "" : t;
}
