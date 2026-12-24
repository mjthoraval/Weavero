// Module: bm-layout-tabs -- bookmarks layout "Tabs" (plan section B.2): the column's views as tabs
// at the top of the collections column; the Bookmarks tab shows the list in the tree's place.
//
// THE LAYOUT IS LEFTTABS (merge of branch `lefttabs`, 1.3.0-lefttabs.5, into `bmlayouts`, MJT's
// brief 2026-12-05: "the tabs layout IS lefttabs.5"). A thin adapter over left-tabs.ts, whose
// functions draw the strip and the two rows (`_wvLtEnsure`, `_wvLtTools`, `_wvLtSearchBox`,
// `_wvLtSearch`, `_wvLtRemoveCol`): row 1 the pane toggle and the view switch at its end; row 2
// the active tab's tools -- "+", New Folder and Sort at its start, the magnifier and the funnel at
// its end -- and the search row under the toolbar, in the list host. The strip's sheet is
// left-tabs.ts's own (`wv-lt-style`); this layout's `css` hides every view's Bookmarks button
// (dropdownButton "hidden"; Zotero 11 suffixes each view's id).
//
// The views: [Collections][Bookmarks], [Feeds] while its option is on (TRIAL, feeds-tab.ts). The
// active one is the column's ONE key (bookmarks-pane.ts _wvLtTabOf: `by.tabs.tab` for the
// window's own library view, the session's choice for its other library tabs), written by
// bookmarks-pane.ts _wvBmpSetTab, which the strip's buttons call.
//
// Guard: test/left-tabs.spec.js, test/left-tabs-rows.spec.js, test/feeds-tab.spec.js,
// test/bookmarks-pane.spec.js (all run with this layout), test/bookmarks-layouts.spec.js (the
// contract).

import type { WvBmLayout, WvBmLayoutState } from "./bm-layouts";

/** The slice as kept: the active view of the window's own library view, absent for Collections. */
function tabsNorm(raw: unknown): WvBmLayoutState | null {
    const t = raw && typeof raw === "object" ? (raw as WvBmLayoutState).tab : undefined;
    return t === "bookmarks" || t === "feeds" ? { tab: t } : null;
}

export const bmLayoutTabs: WvBmLayout = {
    id: "tabs",
    built: true,
    rowsIn: "host",
    dropdownButton: "hidden",
    viewSwitch: "strip",
    // left-tabs.ts hid the Bookmarks button by its id, the first library view's only; since every
    // view has its own (suffixed id, bookmarks.ts), every column on this layout hides its own.
    css: '[data-wv-bm-layout="tabs"] .wv-bm-tb-button { display: none !important; }',
    // Row 2 of the collections toolbar (left-tabs.ts `.wv-lt-bmtools`, `.wv-lt-bmsearch`): "+"
    // back (1.3.0-lefttabs.3: the reader tab's sections have it), an empty field closes on blur,
    // the funnel right of the magnifier. The empty list says the reader tab's hint (no
    // emptyL10n: lefttabs.3).
    toolsOpts: { blurClose: true, funnelAfter: true },
    norm: tabsNorm,
    mount(p, ctx) {
        // The list host right above the tree (shown in its place in the Bookmarks tab); with Bookmarks
        // locked, a part of the tree's container (left-tabs-lock.ts).
        return p._wvLtkMount(ctx.win, ctx.colPane) || p._wvBmpEnsure(ctx.win, ctx.colPane);
    },
    apply(p, ctx) {
        // The column's own library view (TRIAL, per library tab, 1.3.0-lefttabs.5).
        const tab = p._wvLtTabOf(ctx.win, ctx.colPane);
        p._wvLtEnsure(ctx.win, ctx.colPane, tab);
        p._wvBmpSetMode(ctx.win, ctx.colPane, tab === "bookmarks" ? "only" : tab === "feeds" ? "feeds" : "coll");
        p._wvLtkApply(ctx.win, ctx.colPane);
    },
    unmount(p, _win, colPane) {
        // The column's strip, tool boxes, line break, New Feed button and keyboard listener
        // (left-tabs.ts; idempotent). The sheet goes with the last strip (bm-layouts.ts).
        p._wvLtkUnmount(colPane);
        p._wvLtRemoveCol(colPane);
    },
    // Bookmarks locked: its tools in its part's header (left-tabs-lock.ts).
    toolsBox: (p, colPane) => p._wvLtkToolsBox(colPane) || p._wvLtTools(colPane),
    row2Box: (p, colPane) => {
        const host = p._wvBmpHostOf(colPane);
        return host ? host.querySelector(":scope > .wv-bmp-tools") : null;
    },
    searchBox: (p, colPane) => p._wvLtkSearchBox(colPane) || p._wvLtSearchBox(colPane),
    focusSearch: (p, win, colPane) => p._wvLtSearch(win, colPane),
};
