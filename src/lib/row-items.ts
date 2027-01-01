// lib/row-items -- what a row of the collections pane holds, known before Zotero asks its database (MJT 2026-12-29
// 09:39: "There is a time delay between the time the focus moves in the collections pane ... to the time the center
// pane is updated. Make this faster and less confusing").
//
// Zotero finds the items of ANY row by a search of the whole library (collectionTreeRow.js getSearchResults): a
// collection of one paper costs nearly as much as My Library. Two shortcuts, both ending in the row's own cache of that
// search (`_cachedResults`), so all that follows is Zotero's own code, the Tag Selector's queries included:
//
// - a plain collection: its members are in memory (collection.js getChildItems), their children too. The answer is the
//   search's, id for id (test/row-items.spec.js compares the two); on any doubt -- a filter on, data not loaded, a
//   throw -- null, and Zotero searches;
// - a big list, for the sort that follows: Zotero sorts all the papers of My Library anew at each visit. Given them in the
//   order they had at the last one (wvRowOrderKeep), it does the same sort and gets the same answer with far fewer
//   comparisons, as they are in order already; a changed title or another column only costs what it did before.
//
// Where they are used: filter.ts _patchOneCtrGetItems (the row's getItems).

import { wvTabSessionErrText } from "./tab-session";

interface WvRiItem {
    id: number;
    deleted?: boolean;
    parentItemID?: number | false;
    isAttachment(): boolean;
    isFileAttachment(): boolean;
    isNote(): boolean;
    getAttachments(trashed?: boolean): number[];
    getNotes(trashed?: boolean): number[];
    getAnnotations(trashed: boolean, asIDs: boolean): number[];
}
interface WvRiColl {
    getChildItems(asIDs: boolean, trashed: boolean): WvRiItem[];
    getChildCollections(asIDs: boolean, trashed: boolean): WvRiColl[];
}
/** A row of the collections pane (Zotero.CollectionTreeRow), as this reads it. */
export interface WvRiRow {
    /** "L1", "C23": the same for each object Zotero makes for the row. */
    id?: string;
    type?: string;
    ref?: unknown;
    searchText?: string;
    tags?: { size?: number; length?: number } | null;
    advancedSearch?: unknown;
    _cachedResults?: number[] | null;
    getSearchResults?(asTempTable: boolean): Promise<number[]>;
}

declare const Zotero: {
    debug(s: string): void;
    Prefs: { get(k: string): unknown };
    Items: { get(id: number): WvRiItem | false | undefined };
    Libraries: { get(id: number): { getDataLoaded(type: string): boolean } | false };
};

/** No quick search, tag or advanced search on the row: it shows all it holds. */
export function wvRowPlain(row: WvRiRow): boolean {
    return !row.searchText && !row.advancedSearch && !(row.tags && (row.tags.size || row.tags.length));
}

/** The ids Zotero's search gives for these collections (one, or with all those under it): their items not in the trash,
 *  and of each its attachments, its notes and its files' annotations (search.js search(), `_scopeIncludeChildren`), none
 *  in the trash. Pure but for the items themselves. */
export function wvCollIDs(colls: WvRiColl[], itemOf: (id: number) => WvRiItem | false | undefined): number[] {
    const ids = new Set<number>();
    const add = (list: number[]) => { for (const id of list) ids.add(id); };
    for (const c of colls) {
        for (const it of c.getChildItems(false, false)) {
            if (it.parentItemID || ids.has(it.id)) continue;
            ids.add(it.id);
            if (it.isAttachment()) { if (it.isFileAttachment()) add(it.getAnnotations(false, true)); continue; }
            // A note's too: the pictures in it.
            const files = it.getAttachments(false);
            add(files);
            for (const id of files) {
                const f = itemOf(id);
                if (!f) throw new Error("attachment " + id + " not loaded");
                if (f.isFileAttachment()) add(f.getAnnotations(false, true));
            }
            if (!it.isNote()) add(it.getNotes(false));
        }
    }
    return [...ids].sort((a, b) => a - b);
}

/** A plain collection's items from memory, as its search gives them; null: ask the search. */
export function wvRowFromMemory(row: WvRiRow): number[] | null {
    try {
        if (row.type !== "collection" || !row.ref || !wvRowPlain(row)) return null;
        const c = row.ref as WvRiColl & { libraryID: number }, lib = Zotero.Libraries.get(c.libraryID);
        if (!lib || !lib.getDataLoaded("item")) return null;
        const all: WvRiColl[] = [c];
        if (Zotero.Prefs.get("recursiveCollections")) for (let i = 0; i < all.length; i++) all.push(...all[i].getChildCollections(false, false));
        return wvCollIDs(all, (id) => Zotero.Items.get(id));
    } catch (e) { Zotero.debug("[Weavero] row items: from memory err: " + wvTabSessionErrText(e)); return null; }
}

/** The papers of a list in the order last shown, by the row's id: Zotero makes new row objects each time it builds the
 *  tree again (an item put in the trash, a feed or a group added). Only of lists whose sort is felt, so a few. */
const ORDER: Map<string, number[]> = new Map();
const ORDER_FROM = 1000;

/** `rows`, as `row`'s list shows them now, remembered for its next visit. */
export function wvRowOrderKeep(row: WvRiRow, rows: { level?: number; ref?: { id?: unknown } | null }[] | null | undefined): void {
    if (!row.id || !rows || rows.length < ORDER_FROM || !wvRowPlain(row)) return;
    const ids: number[] = [];
    for (const r of rows) if (r && !r.level && r.ref && typeof r.ref.id === "number") ids.push(r.ref.id);
    ORDER.set(row.id, ids);
}

/** `ids`, those of `order` first and in its order, then the others as they come. Pure. */
export function wvInOrder(ids: number[], order: number[]): number[] {
    const left = new Set(ids), out: number[] = [];
    for (const id of order) if (left.delete(id)) out.push(id);
    for (const id of left) out.push(id);
    return out;
}

/** Before Zotero asks `row` for its items: what is known already goes into the row's own cache of its search. */
export async function wvRowFill(row: WvRiRow): Promise<void> {
    if (row._cachedResults) return;
    const order = row.id ? ORDER.get(row.id) : undefined;
    let ids = wvRowFromMemory(row);
    // Not known: Zotero's own search, asked for here to hand its answer on in order.
    if (!ids && order && wvRowPlain(row) && row.getSearchResults) {
        try { ids = await row.getSearchResults(false); }
        catch (e) { return; }   // ignored: Zotero logs it, and its own call right after shows it in the list
        // A quick search or a tag came meanwhile: this answer is not that one's.
        if (!wvRowPlain(row)) return;
    }
    if (ids) row._cachedResults = order ? wvInOrder(ids, order) : ids;
}
