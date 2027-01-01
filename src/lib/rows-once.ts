// Zotero takes each row out of the items list once. When a paper is erased for good (by a sync, say) while its files are
// open in the list, the notice names the paper and its files: every open row is listed under the paper, then again for
// itself (collectionViewItemTree.jsx, `notify`), and `_removeRows` takes a row out for each number it is given: the next
// papers left the list with it, one or two of them (Zotero 10.0.12 and 11.0.1, without Weavero too, 2026-12-31;
// work/zotero-upstream-bugs.md 105). They came back with another collection. Guard: test/rows-once.spec.js.

import { wvUnwrap, wvWrap } from "./wrap";

interface RowsOf { rowProvider?: object | null }
interface Rows { _rows: { level?: number; ref?: { id: number; deleted?: boolean } }[]; viewMode?: string }
const LAYER = "rowsOnce";

/** Of the rows `at` that Zotero is about to take out, those that go. For a file put in the Trash, or erased, while its
 *  annotations are open it lists every row down to the next paper (`getLevel(row) > 0`): the paper's other files, which stay
 *  (Zotero 10.0.12 and 11.0.1, without Weavero too, 2026-12-31; same entry). */
function going(rp: Rows, at: Set<number>): number[] {
    const level = (i: number) => rp._rows[i]?.level || 0;
    const gone = (i: number) => { const x = rp._rows[i]?.ref; return !!x && (!Zotero.Items.exists(x.id) || (!!x.deleted && rp.viewMode !== "trash")); };
    const goes = (i: number): boolean => {
        if (!level(i) || gone(i)) return true;
        let up = i - 1;
        while (level(up) >= level(i)) up--;
        if (at.has(up)) return goes(up);   // with what holds it
        for (let k = i - 1; level(k); k--) if (at.has(k) && gone(k)) return false;
        return true;
    };
    return [...at].filter(goes);
}

export function wvRowsOnceWatch(view: RowsOf, tag: string): void {
    const rp = view.rowProvider as { _removeRows?: unknown } | null | undefined;
    if (!rp || typeof rp._removeRows !== "function") return;   // Zotero 9 keeps no such list
    wvWrap(rp, "_removeRows", LAYER, tag, (orig: (rows: number[]) => unknown) => function (this: Rows, rows: number[]) {
        return orig.call(this, going(this, new Set(rows)));
    });
}

export function wvRowsOnceUnwatch(view: RowsOf): void {
    if (view.rowProvider) wvUnwrap(view.rowProvider, "_removeRows", LAYER);
}
