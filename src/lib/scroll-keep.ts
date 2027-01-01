// lib/scroll-keep -- a scrolled box hidden by `display: none` and shown again comes back where it
// was scrolled. ONE helper for every bookmarks layout and view switch (bookmarks-pane.ts
// `_wvBmpScrollSync` calls it; bm-layouts.ts, left-tabs.ts, feeds-tab.ts reach it through there).
//
// WHY (MJT 2026-12-05, trial1205.1, Tabs layout, My Library tab: after Bookmarks -> Collections
// "the collections pane is not coming back", blank but for the sticky "Group Libraries" row;
// measured read-only: the table body at scrollTop 0 / scrollHeight 2224, its windowed list
// (`tree._jsWindow`) at scrollOffset 1350, 37 rows rendered from 1350 on, none in view):
// - `display: none` drops a box's scroll frame and scrollTop reads 0 when it is shown again;
//   no `scroll` event fires for either change.
// - Zotero's windowed list keeps its own `scrollOffset` and renders from it
//   (windowed-list.js `render` -> `_getRangeToRender` -> `getFirstVisibleRow`, lines 130-152 and
//   235-239). Its scroll handler is the only reader of the body's scrollTop besides `update()`
//   (lines 294-315, 180), so nothing ever brings the two together again: the ResizeObserver of
//   the shown table (virtualized-table.jsx componentDidMount, lines 1191-1192) calls `rerender`
//   (lines 1487-1492), which renders the rows at 1350 while the body shows 0..h.
// - Zotero's own way to put both in one place is `WindowedList.scrollTo(offset)` (lines
//   193-201): it clamps the offset to the list's height, sets `scrollOffset` AND the body's
//   scrollTop, and renders. It is what the table's own Page Up / Page Down call (lines 677,
//   686), present on Zotero 10 and 11 (feature-tested here: no mirror of 10).
// - Weavero's own scrolled lists (the bookmarks list, `.wv-bmp-list`) have no offset of their
//   own: their last scrollTop while shown is kept here (`wvScrollKeepWire`) and put back.
// Why not hide by `visibility` instead (layout kept, scroll kept): the hidden tree would still
// take its height in the column, under the Bookmarks list that takes its place -- every layout's
// geometry would change; this keeps `display: none` and repairs the scroll at the show.
//
// Guard: test/bm-layout-scroll.spec.js.

/** Zotero's windowed list (components/windowed-list.js), as this file reads it. */
interface WvJsWindow {
    scrollOffset?: unknown;
    targetElement?: Element | null;
    scrollTo?: (offset: number) => void;
}

/** Zotero's virtualized table (components/virtualized-table.jsx): a collection tree's `tree`. */
export interface WvVTable {
    _jsWindow?: WvJsWindow | null;
    invalidate?: () => void;
}

/** A box is laid out (not under `display: none`, connected): it has a height to scroll in. */
function wvLaidOut(el: Element | null | undefined): el is Element {
    return !!el && el.isConnected && el.clientHeight > 0;
}

/** A virtualized table's body back on the offset its windowed list renders from, when they
 *  differ by more than a pixel and the body is laid out (a hidden one waits for its show).
 *  True when it scrolled. Zotero's own `scrollTo` (see the head of the file), then the table's
 *  `invalidate` (its widths and sticky header, virtualized-table.jsx lines 1476-1481). */
export function wvVtScrollSync(tree: WvVTable | null | undefined): boolean {
    try {
        const jw = tree ? tree._jsWindow : null;
        if (!jw || typeof jw.scrollTo !== "function") return false;
        const body = jw.targetElement;
        if (!wvLaidOut(body)) return false;
        const want = typeof jw.scrollOffset === "number" && Number.isFinite(jw.scrollOffset) ? jw.scrollOffset : 0;
        if (Math.abs(body.scrollTop - want) <= 1) return false;
        jw.scrollTo(want);
        try { if (tree && typeof tree.invalidate === "function") tree.invalidate(); } catch (e) {}
        return true;
    }
    catch (e) { return false; }
}

/** The list told where its body is scrolled NOW, before it is drawn again or its box is put elsewhere in the page. It hears
 *  of a scroll at the next frame only (its `scroll` listener), and a redraw that writes `scrollOffset` back to the body, for
 *  a box that lost its scroll, took a scroll of that very frame away (found by reading, 31 Dec 2026). A body at 0 is left
 *  alone: a box hidden or put in again reads 0 too, and nothing tells it from one scrolled to its top.
 *  Guards: people-works-scroll, people-gtable, people-table-scroll and libover-papers (specs). */
export function wvVtScrollTake(tree: WvVTable | null | undefined): void {
    try {
        const jw = tree ? tree._jsWindow : null, body = jw && jw.targetElement;
        if (!jw || typeof jw.scrollTo !== "function" || !wvLaidOut(body)) return;
        const at = body.scrollTop;
        if (at > 0 && Math.abs(at - (Number(jw.scrollOffset) || 0)) > 0.5) jw.scrollTo(at);
    }
    catch (e) {}   // ignored: a list being taken down; the redraw goes on
}

/** Each kept box's last scrollTop while it was laid out. */
const WV_SCROLL_KEPT: WeakMap<Element, number> = new WeakMap();
/** The boxes whose scroll listener is on (a listener on a box Weavero built: it goes with it). */
const WV_SCROLL_WIRED: WeakSet<Element> = new WeakSet();

/** `el`'s scrollTop kept while it is laid out (a box Weavero builds: the listener goes with it). */
export function wvScrollKeepWire(el: Element | null | undefined): void {
    try {
        if (!el || WV_SCROLL_WIRED.has(el)) return;
        WV_SCROLL_WIRED.add(el);
        el.addEventListener("scroll", () => {
            try { if (wvLaidOut(el)) WV_SCROLL_KEPT.set(el, el.scrollTop); } catch (e) {}
        }, { passive: true });
    }
    catch (e) {}
}

/** `el` back on its kept scrollTop, when it is laid out and away from it by more than a pixel.
 *  True when it scrolled. */
export function wvScrollKeepRestore(el: Element | null | undefined): boolean {
    try {
        if (!wvLaidOut(el)) return false;
        const want = WV_SCROLL_KEPT.get(el);
        if (want === undefined || Math.abs(el.scrollTop - want) <= 1) return false;
        el.scrollTop = want;
        return true;
    }
    catch (e) { return false; }
}

/** The kept scrollTop of `el` (the suite reads it), or null. */
export function wvScrollKept(el: Element | null | undefined): number | null {
    const v = el ? WV_SCROLL_KEPT.get(el) : undefined;
    return v === undefined ? null : v;
}
