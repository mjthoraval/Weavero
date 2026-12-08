// The order of the items in Zotero's merge pane (modules/merge-order.ts): pure
// helpers, no Zotero (test/unit/merge-order.unit.ts).
//
// Zotero lists the items to merge by Date Added, OLDEST first, and makes the
// first one the master item (duplicatesMergePane.js setItems: a stable sort on
// the `dateAdded` strings, "YYYY-MM-DD HH:MM:SS" UTC, compared as strings;
// Zotero 9.0.6, 10.0.9 and main of 2026-12-02 alike). MJT asks for the newest
// first (forums.zotero.org/discussion/111331, 2024-01-30; zotero/zotero#3884,
// open). WV-TEMP-3884.

export interface WvMergeItemLike { dateAdded?: string | null }

const dateOf = (it: WvMergeItemLike | null | undefined): string => {
    const d = it && it.dateAdded;
    return typeof d === "string" ? d : "";
};

/** Zotero's own order is oldest first: the first item's Date Added is EARLIER
 *  than the last one's. False when every item has the same date (nothing to turn
 *  round) and when a Zotero already lists the newest first (zotero#3884 done
 *  upstream: never turned back). */
export function wvMergeNativeOldestFirst(items: readonly WvMergeItemLike[] | null | undefined): boolean {
    if (!items || items.length < 2) return false;
    return dateOf(items[0]) < dateOf(items[items.length - 1]);
}

/** `items` (Zotero's order) with the most recently added first. Items added at
 *  the same second keep Zotero's order among themselves (its sort is stable:
 *  the order they were selected in), so the master among them is the one Zotero
 *  would have picked. A new array; `items` is not touched. */
export function wvMergeNewestFirst<T extends WvMergeItemLike>(items: readonly T[]): T[] {
    return items
        .map((it, i) => ({ it, i, d: dateOf(it) }))
        .sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : a.i - b.i))
        .map((r) => r.it);
}

/** The order the pane should show: the newest first when `newest` and Zotero's
 *  own order is oldest first; otherwise Zotero's order as it is. */
export function wvMergeWantedOrder<T extends WvMergeItemLike>(native: readonly T[], newest: boolean): T[] {
    return newest && wvMergeNativeOldestFirst(native) ? wvMergeNewestFirst(native) : native.slice();
}

/** Same members in the same order (identity). */
export function wvMergeSameOrder(a: readonly unknown[] | null | undefined, b: readonly unknown[] | null | undefined): boolean {
    if (!a || !b || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
}

/** Same members, whatever the order (identity): the pane still holds the items
 *  whose order was recorded. */
export function wvMergeSameMembers(a: readonly unknown[] | null | undefined, b: readonly unknown[] | null | undefined): boolean {
    if (!a || !b || a.length !== b.length) return false;
    const s = new Set(a);
    for (const x of b) if (!s.has(x)) return false;
    return true;
}
