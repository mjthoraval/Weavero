// One redraw of the items list for one rebuild of its rows. Zotero's public refresh and its answer to an edit both end a
// rebuild (`_refresh`) by an update of the whole list, which draws every row in view (collectionViewItemTree.js `refresh`
// and `notify`, itemTree.js handleRowModelUpdate; Zotero 10.0 and 11, 2026-12-31). Ours, at the end of the rebuild, drew
// them just before: ~40 ms a search for nothing. It is made only when no such update came: a rebuild asked for by itself.
// Guard: test/search-rows-same.spec.js.

import { wvHandSeen, wvRowDrawn } from "../lib/filter-view";
import type { WvViewHost } from "../lib/filter-view";
import { wvListen, wvUnlisten } from "../lib/listen";
import { wvLivePlugin } from "../lib/live";
import { wvTimeout } from "../lib/timers";
import { wvUnwrap, wvWrap } from "../lib/wrap";

interface RowsView { rowProvider?: WvViewHost | null; domEl?: unknown; _renderItem?: unknown; forceUpdate?: (done?: () => void) => void; tree?: { invalidate?: () => void } | null; handleRowModelUpdate?: unknown }
/** How many times Zotero has redrawn a whole list since it is watched. */
const DRAWN: WeakMap<object, number> = new WeakMap();
const LAYER = "redraw";
/** What a user does in the list, heard before Zotero (filter-view.ts, `wvHandSeen`). */
const HANDS = ["mousedown", "mouseup", "contextmenu", "keydown"];
/** The list holds the function it was last given for its rows (itemTree.jsx, `render`): it takes the one of now.
 *  When the columns changed since it was last drawn, Zotero makes them anew then, without the first one's minimum: given
 *  again in the same update, by the plugin of now, if there is one (guard: test/items-header-contain.spec.js). */
const again = (view: RowsView) => { try { if (view.tree && view.forceUpdate) view.forceUpdate(() => { const P = wvLivePlugin(); if (P) P._wvPatchFirstColumnMinWidth(view); }); } catch (e) { Zotero.logError(e as Error); } };

export function wvRedrawWatch(view: RowsView, tag: string): void {
    if (typeof view.handleRowModelUpdate !== "function") return;
    if (!DRAWN.has(view)) DRAWN.set(view, 0);
    wvWrap(view, "handleRowModelUpdate", LAYER, tag, (orig: (...args: unknown[]) => unknown) => function (this: unknown, ...args: unknown[]) {
        const o = args[1] as { loading?: boolean; message?: unknown } | null | undefined;
        // With a message ("Loading", an error) the list is hidden, and not drawn.
        if (args[0] === true && !(o && (o.loading || o.message))) DRAWN.set(view, (DRAWN.get(view) || 0) + 1);
        return orig.apply(this, args);
    });
    for (const type of HANDS) wvListen(view.domEl, "filterHand:" + type, type, (e: Event) => { if (view.rowProvider) wvHandSeen(view.rowProvider, e); }, true, tag);
    if (wvWrap(view, "_renderItem", LAYER, tag, (orig: (...args: unknown[]) => unknown) => function (this: unknown, ...args: unknown[]) {
        const row = orig.apply(this, args);
        if (row && view.rowProvider) wvRowDrawn(view.rowProvider, row as object, args[0] as number);
        return row;
    })) again(view);
}

export function wvRedrawUnwatch(view: RowsView): void {
    wvUnwrap(view, "handleRowModelUpdate", LAYER);
    DRAWN.delete(view);
    for (const type of HANDS) wvUnlisten(view.domEl, "filterHand:" + type);
    if (wvUnwrap(view, "_renderItem", LAYER)) again(view);
    const rp = view.rowProvider;
    if (rp) { delete rp._wvHand; delete rp._wvPress; delete rp._wvWaits; delete rp._wvOver; delete rp._wvFiltered; }
}

/** `view`'s rows were just rebuilt: drawn by us if Zotero has not done it by the next turn. */
export function wvRedrawUnlessDrawn(view: RowsView): void {
    const at = DRAWN.get(view);
    const draw = () => { if (view.tree && view.tree.invalidate) view.tree.invalidate(); };
    if (at === undefined) return draw();   // not watched (yet): as before
    wvTimeout(() => {
        try { if (DRAWN.get(view) === at) draw(); }
        catch (e) { Zotero.logError(e as Error); }
    }, 0);
}
