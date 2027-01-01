// The rows of an items list whose numbers in some custom columns are no longer those
// drawn, and only these, drawn again. Zotero keeps each row's values (itemTree
// `_rowCache`) until the row's own item changes, so a value counted elsewhere needs both:
// the row forgotten, and the row painted (MJT 2026-10-26, "4 Backlinks in the section, but
// 0 in the column"). Throwing the whole list away for it made a
// start paint every row on screen twice (start trace, 2026-12-29).

/** More rows kept than this (a letter typed in a large library): the whole list, as cheap. */
const MOST_ROWS = 2000;

export interface WvRowsView {
    _rowCache?: Record<string, Record<string, unknown>>;
    getRowIndexByID?(id: string | number): number | false;
    getRow?(index: number): { id: string | number; ref: object } | undefined;
    invalidateRowCache?(ids: Array<string | number>): void;
    tree?: { invalidateRow?(index: number): void };
}

/** Draw again the rows of `view` whose value under one of `keys` is not `now(item, key)`.
 *  How many there were; -1 when this cannot tell, and the whole list is the caller's. */
export function wvRowsRefresh(view: WvRowsView, keys: string[], now: (item: object, key: string) => unknown): number {
    const kept = view._rowCache, tree = view.tree;
    if (!kept || !tree || typeof tree.invalidateRow !== "function" || typeof view.invalidateRowCache !== "function"
        || typeof view.getRowIndexByID !== "function" || typeof view.getRow !== "function") return -1;
    const ids = Object.keys(kept);
    if (ids.length > MOST_ROWS) return -1;
    const gone: string[] = [], draw: number[] = [];
    for (const id of ids) {
        const index = view.getRowIndexByID(id), row = index === false ? undefined : view.getRow(index);
        // Kept for a row that is not listed now: forgotten, nothing to draw.
        if (!row || index === false) { gone.push(id); continue; }
        if (keys.every((k) => kept[id][k] === now(row.ref, k))) continue;
        gone.push(id);
        draw.push(index);
    }
    if (gone.length) view.invalidateRowCache(gone);
    for (const i of draw) tree.invalidateRow(i);
    return draw.length;
}
