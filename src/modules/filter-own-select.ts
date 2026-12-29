// Whose selection is it? A hidden paper that is ASKED for (a link, Show in Library, our own clicks) takes the items
// list's filter off (filter.ts, `selectItems`), as Zotero clears its search. Zotero also selects by itself, while it
// brings its list up to date: the paper below the one that went, or the selected paper once it was changed. It knows
// nothing of our filter, so that paper may be hidden, and the filter went off for good when a deletion was slow, or
// came from elsewhere than the Delete key (Zotero 11.0 and 10.0.11, 2026-12-27; guard
// test/filter-removed-selected.spec.js).
//
// Told apart by the call, not by a time: Zotero gives such a paper as `options.selection` to the list's
// handleRowModelUpdate, from one place only (the end of collectionViewItemTree.js notify), and that function hands it
// to selectItems. What is asked for never goes that way. A paper just ADDED does, but it is the user's: left out here,
// it has its own rule (filter-fresh.ts).

import { wvUnwrap, wvWrap } from "../lib/wrap";

interface RowUpdate { selection?: unknown; selectInActiveWindow?: boolean; restoreSelection?: boolean }
/** The updates under way in a list, whose selection was not made yet. */
const UPDATES: WeakMap<object, Set<RowUpdate>> = new WeakMap();
const LAYER = "ownSelect";

/** Zotero's notify gives a new paper with these two; one that went with neither, one that changed with both. */
const added = (o: RowUpdate) => !!o.selectInActiveWindow && !o.restoreSelection;

export function wvOwnSelectWatch(view: object, tag: string): void {
    if (typeof (view as { handleRowModelUpdate?: unknown }).handleRowModelUpdate !== "function") return;
    wvWrap(view, "handleRowModelUpdate", LAYER, tag, (orig: (...args: unknown[]) => Promise<unknown>) => function (this: unknown, ...args: unknown[]) {
        const o = args[1] as RowUpdate | null | undefined;
        if (!o || !o.selection || added(o)) return orig.apply(this, args);
        const set = UPDATES.get(view) || new Set<RowUpdate>();
        UPDATES.set(view, set.add(o));
        const over = () => { set.delete(o); };
        try {
            const done = orig.apply(this, args);
            Promise.resolve(done).then(over, over);
            return done;
        } catch (e) { over(); throw e; }
    });
}

export function wvOwnSelectUnwatch(view: object): void {
    wvUnwrap(view, "handleRowModelUpdate", LAYER);
    UPDATES.delete(view);
}

/** Is this call of `view`'s selectItems the one an update of Zotero's makes? Asked at the call itself; an update makes one. */
export function wvOwnSelect(view: object, ids: unknown): boolean {
    const set = UPDATES.get(view);
    if (set) for (const o of set) {
        if (o.selection === ids || (Array.isArray(ids) && ids.length === 1 && ids[0] === o.selection)) return set.delete(o);
    }
    return false;
}
