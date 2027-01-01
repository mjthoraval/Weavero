// Duplicate Items with a filter on: what a click or an arrow key selects. A click selects the whole set; Zotero finds the others
// of the set by their numbers in the whole list (`_rowMap`), which name other papers among the rows shown: those were selected with
// it, for Merge Items or Move to Trash to take. An arrow key, by the same numbers, left a set for the wrong row, and in Zotero 9
// for the set of another row (2027-01-01). Here by the rows as they are shown; one that the filter hides is not selected.
// `getRow` and the numbers selected always speak of the same rows, the filter's numbers on, off or out of date.
// After a merge Zotero selects the next set of the whole list, and after a deletion, in any list, its next row, hidden papers too: those are taken out (`hiddenOut`).
// Guards: test/filter-duplicates.spec.js, test/filter-after-merge.spec.js, test/filter-delete-twice.spec.js, test/filter-delete-then.spec.js,
// test/unit/filter-set.unit.ts.

import { wvLivePlugin } from "./live";
import { wvUnwrap, wvWrap } from "./wrap";

interface View { ids?: (number | undefined)[]; keepRowsLen?: number }
/** `_wvShownLast`: what the filter last showed (filter.ts), its numbers on or off for the moment; none when it is taken off. `_wvGone`: the same when Zotero
 *  began to tell its list of a removal, until it is done. */
interface Rows { _rows?: ArrayLike<unknown>; _wvFilterView?: View | null; _wvShownLast?: View | null; _wvGone?: View; getRow(i: number): { ref?: { id?: number } } | undefined; getRowCount(): number }
interface Source { isDuplicates(): boolean; ref?: { getSetItemsByItemID?: (id: number) => number[] } | null }
/** Zotero's list of items. In Zotero 9 it holds its rows itself, and one source. */
export interface WvSetList {
    rowProvider?: Rows | null;
    collectionTreeRow?: Source | null;
    collectionTreeRows?: Source[];
    /** Zotero's own mark: the next change of the selection comes from a click. */
    duplicateMouseSelection?: boolean;
    selection?: { selected: Set<number>; focused: number; select(i: number): void } | null;
    tree?: { invalidateRow(i: number): void; rowIsVisible(i: number): boolean } | null;
    ensureRowIsVisible(i: number): void;
    selectItems(ids: number[], noRecurse?: boolean, noScroll?: boolean): Promise<unknown>;
}
type Key = Pick<KeyboardEvent, "key" | "altKey" | "ctrlKey" | "metaKey" | "shiftKey">;
const LAYER = "filterSet";

/** The rows of a list of duplicates that a filter narrows; else null, and all is Zotero's own. */
function narrowed(list: WvSetList): Rows | null {
    const rp = list.rowProvider || list as unknown as Rows, source = (list.collectionTreeRows || [list.collectionTreeRow])[0];
    return rp._wvFilterView && source && source.isDuplicates() ? rp : null;
}

/** The set the row `i` is of: each paper of it that is shown, and its row. */
function setAt(list: WvSetList, rp: Rows, i: number): Map<number, number> {
    const at = new Map<number, number>(), of = (list.collectionTreeRows || [list.collectionTreeRow])[0]?.ref, id = rp.getRow(i)?.ref?.id;
    const ids = new Set(id !== undefined && of && of.getSetItemsByItemID ? of.getSetItemsByItemID(id) : []);
    for (let k = 0, n = rp.getRowCount(); k < n && ids.size; k++) {
        const one = rp.getRow(k)?.ref?.id;
        if (one !== undefined && ids.delete(one)) at.set(one, k);
    }
    return at;
}

/** The filter's numbers are out of date: a set was merged, and Zotero has selected the next one of the whole list, with
 *  "Merge Items" ready for it, until the filter's next pass (0.35 s, or seconds in a big library); or a paper was deleted, and it has selected
 *  the next row, for a second Delete to take. What the filter did not show is not selected, but for a paper just made: it is shown whatever the filter. */
function hiddenOut(list: WvSetList, rp: Rows, selected: Set<number>, v: View | null | undefined): void {
    const now = rp._wvFilterView, rows = rp._rows;
    if (!v || !v.ids || !rows || (now && rows.length === now.keepRowsLen)) return;
    const shown = new Set(v.ids), made = (wvLivePlugin() as { _wvRecentlyAddedItemIDs?: { has(id: unknown): boolean } } | null)?._wvRecentlyAddedItemIDs;
    for (const i of selected) {
        const id = rp.getRow(i)?.ref?.id;
        if (shown.has(id) || (made && made.has(id))) continue;
        selected.delete(i);
        if (list.tree) list.tree.invalidateRow(i);
    }
}

/** Zotero 9, a list of duplicates a row has just left: it asks for the next set by `selectItems`, as anybody does (filter-own-select.ts knows
 *  Zotero 10 and 11's by another way). A paper of it may be hidden, or be the one merged: no reason to take the filter off. */
export function wvSetOwn(list: WvSetList): boolean {
    const rp = list.rowProvider ? null : narrowed(list), v = rp && rp._wvFilterView;
    return !!rp && !!v && !!rp._rows && rp._rows.length !== v.keepRowsLen;
}

/** The selection has just changed, and Zotero does not know it yet: after a click, the others of the set are selected here. */
export function wvSetChosen(list: WvSetList): void {
    const rp = narrowed(list), sel = list.selection, all = list.rowProvider || list as unknown as Rows;
    if (sel && !rp && all._wvShownLast) hiddenOut(list, all, sel.selected, all._wvGone);   // not when a hidden one is asked for: the filter is taken off for it
    if (!rp || !sel) return;
    // A right click, or a drag, leaves the mark on and selects nothing: what is selected next may be Zotero's own, and several rows. The mark goes
    // off in any case, as at the end of Zotero's own handler: of two rows with one taken out below, Zotero would add the set again.
    const clicked = !!list.duplicateMouseSelection && sel.selected.size === 1;
    list.duplicateMouseSelection = false;
    if (clicked) for (const i of setAt(list, rp, sel.focused).values()) {
        sel.selected.add(i);
        if (list.tree) list.tree.invalidateRow(i);
    }
    hiddenOut(list, rp, sel.selected, rp._wvFilterView);   // by a click too: just after a merge its set was read in the whole list
}

/** An arrow key: what Zotero's `handleKeyDown` is to answer (false: the key is done), or null when the key is Zotero's own to take. */
export function wvSetKey(list: WvSetList, e: Key): boolean | null {
    const rp = narrowed(list), sel = list.selection, step = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
    if (!rp || !sel || !step || e.ctrlKey || e.metaKey || e.shiftKey) return null;
    let to = sel.focused + step;
    const old = !list.rowProvider;   // Zotero 9: each key goes to a whole set, but with Alt
    if (old && e.altKey) return null;
    if (!old && (sel.selected.size < 2 || !sel.selected.has(to))) return true;   // one row on, as in any list
    while (sel.selected.has(to)) to += step;
    if (to < 0 || to >= rp.getRowCount()) return !old;
    if (old) {
        sel.focused = to;
        list.selectItems([...setAt(list, rp, to).keys()], false, true).then(() => { if (list.tree && !list.tree.rowIsVisible(to)) list.ensureRowIsVisible(to); })
            .catch((err: unknown) => Zotero.logError(err as Error));
    }
    else {
        sel.select(to);
        list.ensureRowIsVisible(to);
    }
    return false;
}

const REMOVAL = new Set<unknown>(["trash", "delete", "remove", "removeDuplicatesMaster"]);
/** The keys of this list, and what it is told. The list holds the function for its keys it was last drawn with: to be drawn once more after this. */
export function wvSetWatch(list: WvSetList, tag: string): void {
    wvWrap(list, "handleKeyDown", LAYER, tag, (orig: (e: Key) => unknown) => function (this: unknown, e: Key) {
        const done = (Zotero as unknown as { locked?: boolean }).locked ? null : wvSetKey(list, e);
        return done === null ? orig.call(this, e) : done;
    });
    wvWrap(list, "notify", LAYER, tag, (orig: (...args: unknown[]) => Promise<unknown>) => function (this: unknown, ...args: unknown[]) {
        const rp = list.rowProvider || list as unknown as Rows, v = rp._wvShownLast;
        if (!v || !REMOVAL.has(args[0])) return orig.apply(this, args);
        const gone = rp._wvGone = { ...v };
        return Promise.resolve(orig.apply(this, args)).finally(() => { if (rp._wvGone === gone) delete rp._wvGone; });
    });
}

export function wvSetUnwatch(list: WvSetList): void {
    wvUnwrap(list, "handleKeyDown", LAYER);
    wvUnwrap(list, "notify", LAYER);
}
