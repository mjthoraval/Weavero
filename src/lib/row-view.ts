// Which list a drawn row belongs to (modules/pane.ts, modules/filter.ts).

import { winOf } from "./dom";
import { wvLibraryViews, wvMainWins } from "./windows";

/** An items view, as far as a drawn row is looked up in it. */
export interface WvRowView {
    id?: string;
    getRow(index: number): { ref?: Zotero.Item } | null;
    rowProvider?: { _rows?: Array<{ type?: string }> };
    tree?: { invalidate(): void };
    _getColumns?(): Array<{ dataKey?: string; hidden?: boolean }>;
}

/** The items view whose tree holds `row`: of the row's own window and, where a window has several library
 *  tabs, of the tab the row stands in (a row's id is `<the tree's id>-row-<index>`). Null in a window without
 *  a library. Guard: test/row-own-window.spec.js. */
export function wvItemsViewOfRow(row: Element | null | undefined): WvRowView | null {
    const at = row && row.id ? row.id.lastIndexOf("-row-") : -1;
    if (!row || at < 0) return null;
    const win = winOf(row) as { ZoteroPane?: { itemsView?: WvRowView } } | null;
    const views = wvLibraryViews(win);
    if (!views.length) return (win && win.ZoteroPane && win.ZoteroPane.itemsView) || null;
    const tree = row.id.slice(0, at);
    for (const v of views) if (v && v.itemsView && v.itemsView.id === tree) return v.itemsView;
    return null;
}

/** For drawn rows: which of the columns whose key holds one of `keys` the row's own list shows (each list read
 *  once; all of them where a list tells no columns). Guard: test/row-own-window.spec.js. */
export function wvShownColumnsOfRow(keys: string[]): (row: Element) => boolean[] {
    const known = new Map<WvRowView | null, boolean[]>();
    return (row) => {
        const view = wvItemsViewOfRow(row);
        let shown = known.get(view);
        if (!shown) {
            const cols = view && typeof view._getColumns === "function" ? view._getColumns() : null;
            shown = keys.map((k) => !cols || cols.some((c) => !!c && !c.hidden && String(c.dataKey).includes(k)));
            known.set(view, shown);
        }
        return shown;
    };
}

/** Calls `fn` with each main window's document: what a pass given no document of its own goes over
 *  (until 2026-12-27 the front window's alone: a switch left the others as they were). */
export function wvEachMainDoc(fn: (doc: Document) => void): void {
    for (const w of wvMainWins()) if (w.document) fn(w.document);
}

/** Takes the Related icon off an annotation row (on the row, or in `cell`). */
export function wvDropRelIcon(row: Element, cell: Element): void {
    row.querySelector(".wv-tree-rel-icon")?.remove();
    cell.removeAttribute("data-has-relations");
}
