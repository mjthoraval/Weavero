// One redraw of the items list for one rebuild of its rows. Zotero's public refresh and its answer to an edit both end a
// rebuild (`_refresh`) by an update of the whole list, which draws every row in view (collectionViewItemTree.js `refresh`
// and `notify`, itemTree.js handleRowModelUpdate; Zotero 10.0 and 11, 2026-12-31). Ours, at the end of the rebuild, drew
// them just before: ~40 ms a search for nothing. It is made only when no such update came: a rebuild asked for by itself.
// Guard: test/search-rows-same.spec.js.

import { wvHandSeen, wvOpens, wvPageShort, wvRowDrawn, wvWheelSeen } from "../lib/filter-view";
import type { WvLender, WvViewHost } from "../lib/filter-view";
import { wvListen, wvUnlisten } from "../lib/listen";
import { wvLivePlugin } from "../lib/live";
import { wvTimeout } from "../lib/timers";
import { wvUnwrap, wvWrap } from "../lib/wrap";

interface RowsView { rowProvider?: WvViewHost | null; domEl?: unknown; _renderItem?: unknown; forceUpdate?: (done?: () => void) => void; tree?: { invalidate?: () => void; _jsWindow?: { getLastVisibleRow?: () => number } | null } | null; handleRowModelUpdate?: unknown; handleActivate?: unknown; props?: { onActivate?(e: unknown, items: unknown[]): unknown } | null }
/** How many times Zotero has redrawn a whole list since it is watched. */
const DRAWN: WeakMap<object, number> = new WeakMap();
const LAYER = "redraw";
/** What a user does in the list, heard before Zotero (filter-view.ts, `wvHandSeen`). */
const HANDS = ["mousedown", "mouseup", "contextmenu", "keydown"];
/** The list holds the function it was last given for its rows (itemTree.jsx, `render`): it takes the one of now.
 *  When the columns changed since it was last drawn, Zotero makes them anew then, without the first one's minimum: given
 *  again in the same update, by the plugin of now, if there is one (guard: test/items-header-contain.spec.js). */
const again = (view: RowsView) => { try { if (view.tree && view.forceUpdate) view.forceUpdate(() => { const P = wvLivePlugin(); if (P) P._wvPatchFirstColumnMinWidth(view); }); } catch (e) { Zotero.logError(e as Error); } };

/** The filter's translation, for one key pressed while it is off (filter-view.ts, `lend`). */
const lender = (view: RowsView): WvLender | undefined => {
    const P = wvLivePlugin(), rp = view.rowProvider;
    return P && rp ? { on: () => { P._wvFilterPatchInstall(rp, view); }, off: () => { P._wvFilterPatchRemove(rp, view); }, back: (Zotero as unknown as { arrowPreviousKey: string }).arrowPreviousKey } : undefined;
};

export function wvRedrawWatch(view: RowsView, tag: string): void {
    if (typeof view.handleRowModelUpdate !== "function") return;
    if (!DRAWN.has(view)) DRAWN.set(view, 0);
    wvWrap(view, "handleRowModelUpdate", LAYER, tag, (orig: (...args: unknown[]) => unknown) => function (this: unknown, ...args: unknown[]) {
        const o = args[1] as { loading?: boolean; message?: unknown } | null | undefined;
        // With a message ("Loading", an error) the list is hidden, and not drawn.
        if (args[0] === true && !(o && (o.loading || o.message))) DRAWN.set(view, (DRAWN.get(view) || 0) + 1);
        return orig.apply(this, args);
    });
    for (const type of HANDS) wvListen(view.domEl, "filterHand:" + type, type, (e: Event) => {
        const rp = view.rowProvider;
        if (!rp) return;
        wvHandSeen(rp, e, type === "keydown" ? lender(view) : undefined);
        if ((e as KeyboardEvent).key === "PageDown" && type === "keydown") wvPageShort(rp, view.tree && view.tree._jsWindow);
    }, true, tag);
    wvListen(view.domEl, "filterWheel", "wheel", (e: WheelEvent) => wvWheelSeen(view.rowProvider, e), { capture: true, passive: true }, tag);
    // Before the wrap of the drawn rows, whose redraw hands both to the list.
    wvWrap(view, "handleActivate", LAYER, tag, (orig: (...args: unknown[]) => unknown) => function (this: unknown, ...args: unknown[]) {
        const at = args[1] as number[] | undefined, e = args[0] as Event | undefined, rp = view.rowProvider;
        const item = rp && e && at && at.length === 1 ? wvOpens(rp, e.type, at[0] as number) : undefined;
        if (item === undefined || !view.props || !view.props.onActivate) return orig.apply(this, args);
        return item ? view.props.onActivate(e, [item]) : undefined;
    });
    if (wvWrap(view, "_renderItem", LAYER, tag, (orig: (...args: unknown[]) => unknown) => function (this: unknown, ...args: unknown[]) {
        const row = orig.apply(this, args);
        if (row && view.rowProvider) wvRowDrawn(view.rowProvider, row as object, args[0] as number);
        return row;
    })) again(view);
}

export function wvRedrawUnwatch(view: RowsView): void {
    wvUnwrap(view, "handleRowModelUpdate", LAYER);
    wvUnwrap(view, "handleActivate", LAYER);
    DRAWN.delete(view);
    for (const type of HANDS) wvUnlisten(view.domEl, "filterHand:" + type);
    wvUnlisten(view.domEl, "filterWheel");
    if (wvUnwrap(view, "_renderItem", LAYER)) again(view);
    const rp = view.rowProvider;
    if (rp) { delete rp._wvHand; delete rp._wvPress; delete rp._wvLent; delete rp._wvWas; delete rp._wvWaits; delete rp._wvOver; delete rp._wvOwn; delete rp._wvFiltered; }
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
