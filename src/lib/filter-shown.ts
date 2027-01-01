// The item a click means, in a list a filter narrows: the one its row SHOWS. Zotero selects by the row's number alone. While a
// search is looked up, and for a third of a second after it, the filter's numbers are off and the list on the screen is still
// the filter's: the number clicked was another paper's, and Delete took that one (1.3.16, Zotero 11.0 and 10.0, 2026-12-31).
// So each row says what it shows, noted as Zotero draws it, and what a click selects is compared with it. The same item:
// nothing is touched. Another one: the item shown is selected, or nothing when it is not in the list any more.
// Guards: test/filter-click-shown.spec.js, test/unit/filter-shown.unit.ts.

import { wvListen, wvUnlisten } from "./listen";
import { wvLivePlugin } from "./live";
import { wvUnwrap, wvWrap } from "./wrap";

type Hand = Pick<Event, "eventPhase" | "type" | "target"> & { detail?: number };
/** The row pressed: its number, and the item it showed then (null: a row of no item; undefined: drawn before anyone took note). */
interface Press { row: object; n: number; item: object | null | undefined }
interface View { keep?: number[]; keepRowsLen: number; ids?: (number | undefined)[] }
/** Zotero's row provider (Zotero 10 and later); in Zotero 9 the list itself. */
interface Rows {
    _rows: ArrayLike<unknown>;
    /** The filter's numbers; none while they are off, out of date when the count is not the list's. */
    _wvFilterView?: View | null;
    _wvKeepRowsLen?: number;
    /** Zotero 9: how many deletions are under way. */
    _wvDeleting?: number;
    _wvFilterSelfCall?: boolean;
    /** A filter narrows this list, its numbers on or off for the moment (filter.ts). */
    _wvFiltered?: boolean;
    _wvHand?: Hand | null;
    _wvPress?: Press | null;
    getRow(i: number): { ref?: object } | undefined;
    getRowCount(): number;
}
export interface WvShownView {
    rowProvider?: Rows | null;
    domEl?: unknown;
    _renderItem?: unknown;
    _cachedSelection?: object[];
    _restoreSelection?: unknown;
    deleteSelection?: unknown;
    getSelectedObjects?: unknown;
    /** Zotero 9: of the list itself. */
    isContainerOpen?(i: number): boolean;
    _refreshPromise?: unknown;
    selection?: { selected: Set<number>; focused: number; pivot: number; clearSelection?(): void } | null;
    tree?: { invalidate?(): void } | null;
    forceUpdate?(done?: () => void): void;
}

const LAYER = "shown", HANDS = ["mousedown", "mouseup", "contextmenu", "keydown"];
/** What each row on the screen shows. Zotero uses the same element again for another item. */
const SHOWS: WeakMap<object, object | null> = new WeakMap();
/** The list keeps the function it was last given for its rows (itemTree.jsx, `render`): it takes the one of now.
 *  When the columns changed since it was last drawn, Zotero makes them anew then, without the first one's minimum: given
 *  again in the same update, by the plugin of now, if there is one (guard: test/items-header-contain.spec.js). */
const again = (view: WvShownView) => { if (view.tree && view.forceUpdate) view.forceUpdate(() => { const P = wvLivePlugin(); if (P) P._wvPatchFirstColumnMinWidth(view); }); };

/** A click or a key in the list, before Zotero hears of it. A press is read once, as it begins: Zotero 10 selects when the
 *  button goes down, may draw the row again, and selects once more when it is up. The second press of a double click means
 *  the item of the first one: the list may have changed under the pointer. */
function handSeen(rp: Rows, e: Hand): void {
    const at = e.target as { closest?(what: string): { id: string } | null } | null;
    const row = e.type !== "keydown" && at && at.closest ? at.closest(".row") : null, was = rp._wvPress;
    rp._wvHand = e;
    if (!row) { rp._wvPress = null; return; }
    const n = Number(row.id.replace(/^.*-row-/, ""));
    if (was && (e.detail || 0) > 1) rp._wvPress = { row, n, item: was.item };
    else if (e.type === "mousedown" || !was || was.row !== row) rp._wvPress = { row, n, item: SHOWS.get(row) };
}

/** Rows that only changed places (a title edited): their count is the same, so the view looks right while its numbers are the old order's. The same
 *  papers, where they are now. */
export function wvShownMoved(rp: { _rows: ArrayLike<unknown>; _wvFilterView?: View | null }): void {
    const v = rp._wvFilterView, ids = v && v.ids, at = (i: number) => (rp._rows[i] as { ref?: { id?: number } } | undefined)?.ref?.id;
    if (!v || !v.keep || !ids || rp._rows.length !== v.keepRowsLen || !v.keep.some((r, i) => at(r) !== ids[i])) return;
    const kept = new Set(ids), keep = Array.from(rp._rows, (_row, i) => i).filter((i) => at(i) !== undefined && kept.has(at(i)));
    rp._wvFilterView = { keep, keepRowsLen: v.keepRowsLen, ids: keep.map(at) };
}

interface Kept { treeViewID: number | string; parentItemID?: number | false }
/** Zotero puts the selection back by `_rowMap`, the whole list's numbers. With the filter's numbers on, another paper stands
 *  there: the one clicked while a search was looked up was selected, then another one (2027-01-01). So `_rowMap` answers the
 *  rows shown meanwhile, and what is not shown is not selected: nor the file of a closed paper, which a toggle gives to its
 *  paper right after (filter.ts, `selRestore`). With the filter's numbers off: Zotero's own way.
 *  Zotero 9 puts it back at each refresh of the paper selected, each change of another, and where a paper is opened or closed: then with `false`
 *  after the items, and the file of a paper closed gives its place to its paper. Guard: test/filter-refresh-selected.spec.js. */
function putBack(view: WvShownView, native: (was: Kept[] | null, ...rest: unknown[]) => unknown, was: Kept[] | null, rest: unknown[]): unknown {
    const rp = view.rowProvider || view as unknown as Rows, closed = !view.rowProvider && rest[0] === false;
    if (!view.rowProvider && !rp._wvFilterSelfCall) wvShownMoved(rp);
    const v = rp._wvFilterView, items = was || (view._cachedSelection || []) as Kept[];
    if (!v || rp._wvFilterSelfCall || rp._rows.length !== v.keepRowsLen || !items.length) return native(was, ...rest);
    const want = new Set(items.map((o) => o.treeViewID)), at: Record<string, number> = {};
    if (closed) for (const o of items) if (o.parentItemID) want.add(o.parentItemID);
    for (let i = 0, n = rp.getRowCount(); i < n && want.size; i++) {
        const o = rp.getRow(i)?.ref as Kept | undefined;
        if (o && want.delete(o.treeViewID)) at[o.treeViewID] = i;
    }
    if (!was) view._cachedSelection = [];
    const there = items.filter((o) => !want.has(o.treeViewID) || (closed && !!o.parentItemID && !want.has(o.parentItemID))), own = Object.getOwnPropertyDescriptor(view, "_rowMap");
    if (!there.length) { if (view.selection && view.selection.clearSelection) view.selection.clearSelection(); return undefined; }
    Object.defineProperty(view, "_rowMap", { configurable: true, enumerable: true, writable: true, value: at });
    try { return native(there, ...rest); }   // Zotero's does not wait (Zotero 9's: not for what is in the list)
    finally { if (own) Object.defineProperty(view, "_rowMap", own); else delete (view as { _rowMap?: unknown })._rowMap; }
}

/** Zotero 9, Move to Trash and Remove from Collection: it first closes each open paper selected, and takes the rows of its files out of the whole
 *  list by the paper's number among the rows shown. Another paper went, or none (2027-01-01). So the whole list's numbers throughout, and the
 *  tree's observer, which hears each closing, puts the filter's on again only after. Zotero waits between two closings for a refresh under way,
 *  and a timed pass could come there: it is waited for before. The view stays, out of date: what Zotero selects next is judged by it (filter-set.ts). */
async function deleted(view: WvShownView, native: () => unknown): Promise<unknown> {
    const P = wvLivePlugin(), rp = view as unknown as Rows, sel = view.selection;
    if (!P || !rp._wvFiltered || !sel || !sel.selected.size) return native();
    if (Array.from(sel.selected).some((i) => view.isContainerOpen?.(i))) for (let p: unknown; p !== view._refreshPromise;) { p = view._refreshPromise; await p; }   // one may begin as another ends
    const win = P._wvWinOfRowProvider(view), hold = (until: number) => P._wvWithFilterWin(win, () => { P._suppressTreeObserverUntil = until; });
    hold(Date.now() + 60000);
    P._wvSelectionOffFilter(rp, view);
    if (rp._wvFilterView) rp._wvFilterView = { ...rp._wvFilterView, keepRowsLen: -1 };
    rp._wvKeepRowsLen = -1;
    rp._wvDeleting = (rp._wvDeleting || 0) + 1;
    try { return await native(); }
    finally {   // a second Delete may have come before the first was over: the last one gives the filter back. Asked for here: nothing may have been deleted
        if (!--rp._wvDeleting) { delete rp._wvDeleting; hold(0); P._wvScheduleReapplyAfterDataChange(win); }
    }
}

export function wvShownWatch(view: WvShownView, tag: string): void {
    if (typeof view._restoreSelection === "function") wvWrap(view, "_restoreSelection", LAYER, tag, (orig: (...args: unknown[]) => unknown) => function (this: unknown, was?: Kept[] | null, ...rest: unknown[]) {
        return putBack(view, (...args) => orig.apply(this, args), was || null, rest);
    });
    // Zotero 9 notes what is selected as it opens or closes a paper, inside our own call: by the whole list's numbers, other papers.
    if (!view.rowProvider && typeof view.getSelectedObjects === "function") wvWrap(view, "getSelectedObjects", LAYER, tag, (orig: (...args: unknown[]) => unknown) => function (this: unknown, ...args: unknown[]) {
        const rp = view as unknown as Rows, v = rp._wvFilterView, inside = !!rp._wvFilterSelfCall && !!v && rp._rows.length === v.keepRowsLen;
        if (!inside) return orig.apply(this, args);
        rp._wvFilterSelfCall = false;
        try { return orig.apply(this, args); }
        finally { rp._wvFilterSelfCall = true; }
    });
    if (!view.rowProvider && typeof view.deleteSelection === "function") wvWrap(view, "deleteSelection", LAYER, tag, (orig: (...args: unknown[]) => unknown) => function (this: unknown, ...args: unknown[]) {
        return deleted(view, () => orig.apply(this, args));
    });
    if (!view.rowProvider || typeof view._renderItem !== "function") return;   // Zotero 9: its clicks as before
    for (const type of HANDS) wvListen(view.domEl, "filterShown:" + type, type, (e: Event) => { if (view.rowProvider) handSeen(view.rowProvider, e); }, true, tag);
    if (wvWrap(view, "_renderItem", LAYER, tag, (orig: (...args: unknown[]) => unknown) => function (this: unknown, ...args: unknown[]) {
        const row = orig.apply(this, args), r = row && view.rowProvider ? view.rowProvider.getRow(args[0] as number) : null;
        if (row) SHOWS.set(row as object, (r && r.ref) || null);
        return row;
    })) again(view);
}

export function wvShownUnwatch(view: WvShownView): void {
    for (const type of HANDS) wvUnlisten(view.domEl, "filterShown:" + type);
    wvUnwrap(view, "_restoreSelection", LAYER);
    wvUnwrap(view, "deleteSelection", LAYER);
    wvUnwrap(view, "getSelectedObjects", LAYER);
    if (wvUnwrap(view, "_renderItem", LAYER)) again(view);
    const rp = view.rowProvider || view as unknown as Rows;
    delete rp._wvHand; delete rp._wvPress; delete rp._wvFiltered;
}

/** The selection has just changed. True when a click or a key did it with a filter on, and it is then the user's choice, set
 *  right if the row clicked showed another item. */
export function wvShownChosen(view: WvShownView): boolean {
    const rp = view.rowProvider, sel = view.selection;
    if (!rp || !rp._wvFiltered || rp._wvFilterSelfCall || !rp._wvHand || !rp._wvHand.eventPhase || !sel || !sel.selected) return false;
    const on = !!rp._wvFilterView && rp._rows.length === rp._wvFilterView.keepRowsLen, press = rp._wvPress;
    const at = (i: number) => rp.getRow(i)?.ref;
    // Zotero moves the focus to the row clicked, also when Ctrl takes it out of the selection. Elsewhere: not this click's work.
    if (press && sel.focused === press.n && sel.selected.size) {
        const item = press.item, alone = sel.selected.size === 1 && sel.selected.has(press.n);
        // Several rows (Ctrl, Shift, Duplicate Items) are right only by the filter's own numbers.
        if (!(item === undefined ? on : at(press.n) === item && (on || alone))) {
            let to = -1;
            if (item && alone) for (let i = 0, n = rp.getRowCount(); i < n && to < 0; i++) if (at(i) === item) to = i;
            sel.selected = new Set(to < 0 ? [] : [to]);
            if (to >= 0) sel.focused = sel.pivot = to;
            if (on && view.tree && view.tree.invalidate) view.tree.invalidate();   // the screen was behind
        }
    }
    // Zotero notes what is selected as a search or a change begins, and puts it back once its rows are made: over this choice.
    const note = view._cachedSelection;
    if (note && (note.length || !on)) view._cachedSelection = Array.from(sel.selected, at).filter((o): o is object => !!o);
    return true;
}
