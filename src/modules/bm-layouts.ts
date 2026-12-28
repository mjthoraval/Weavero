// Module: bm-layouts -- the bookmarks layouts of the library window's left pane, switched live in
// Settings (MJT 2026-12-05: "make different solutions in parallel, switchable in the settings, so
// that I can decide which one is best"; plan work/bookmarks-layouts-plan-2026-12-05.md, APPROVED
// 08:35 with SEVEN entries). A TRIAL: once MJT picks one, the others go (the plan's "Cleanup").
// MJT 2026-12-06 archived three (Side Rail, "As in v1.3.0-beta.2", On Demand; local tag
// archive/bm-layouts-all7-2026-12-06 keeps them): four remain for a few more improvements.
//
// - The registry: WV_BM_LAYOUTS, one entry per layout, each in its own file
//   (bm-layout-<id>.ts). An entry is the WvBmLayout contract below; a layout not built yet is a
//   stub (`built: false`) and the registry shows its `fallback` instead, with a log line.
// - The pref `extensions.zotero.weavero.bookmarksLayout` (prefs-table.ts WV_PREF_VALUES), one for
//   every window; an unknown or removed id reads as the default, `tabs` (MJT 2026-12-06: "Tabs is
//   the one I like most. Make it the new default").
// - Only under the library bookmarks (enableBookmarks + enableLibraryBookmarks): with either off
//   no layout mounts, and the Bookmarks button goes too (bookmarks.ts). With the Extras master
//   (bookmarksLayouts since the G5 Settings, enableVisualExtras before) off, the v1.2.5 layout is shown whatever the choice (`_wvBmLayout`).
// - The shared parts every layout calls (one copy): the list host and its rows, clicks, menus,
//   drag and drop, hover card, marks and "Now showing" line (bookmarks-pane.ts `_wvBmp*`); the
//   tools, the chip popup and the menus (bookmarks.ts `_bmRenderTools` & co.).
// - Per column (each library view's `#zotero-collections-pane`): `data-wv-bm-layout` names the
//   layout mounted there. A switch unmounts the old one (every layout's unmount, each removing
//   only its own nodes, attributes and sheet), drops the shared list host, mounts the new one.
// - Window state: one JSON string per window (bookmarks-pane.ts `win._wvBmp`), each layout its
//   own slice `by.<id>` (`_wvBmpLayoutState` / `_wvBmpSetLayoutState`); the open folders and the
//   tools' filter are shared, so a switch keeps them.
//
// Mixed onto WeaveroPlugin.prototype from src/index.ts via defineProperties.
// Guard: test/bookmarks-layouts.spec.js (the contract, every layout).

import { wvMainWins, wvViewEls } from "../lib/windows";
import { wvInjectStyle, wvRemoveStyle } from "../lib/style";
import { wvTabSessionErrText } from "../lib/tab-session";
import { wvListen } from "../lib/listen";
import { wvLivePlugin } from "../lib/live";
import { winOf } from "../lib/dom";
import { bmLayoutV125 } from "./bm-layout-v125";
import { bmLayoutTabs } from "./bm-layout-tabs";
import { bmLayoutTree } from "./bm-layout-tree";
import { bmLayoutDock } from "./bm-layout-dock";
import { bmLayoutButton } from "./bm-layout-button";

declare const Zotero: { debug(s: string): void; Prefs: { get(k: string): unknown } };

/** The layouts, in the Settings menu's order (the default first). "button" (Button and Section,
 *  MJT 2026-12-07, plan work/bookmarks-button-section-plan-2026-12-07.md, DEC-21: "New layout is
 *  the default") replaces "tabs" and absorbs "dock" in the menu; those two stay registered for
 *  now, out of the menu, reachable by the pref alone (a way back while MJT tries the new one; their
 *  removal is the plan's cleanup step). A user value "tabs" / "dock" is cleared once
 *  (bm-section.ts _wvBmSecMigrate), so it reads the default. */
export type WvBmLayoutId = "button" | "v125" | "tabs" | "tree" | "dock";
export const WV_BM_LAYOUT_IDS: readonly WvBmLayoutId[] = ["button", "v125", "tree", "tabs", "dock"];
export const WV_BM_LAYOUT_DEFAULT: WvBmLayoutId = "button";
/** The pref, under `extensions.zotero.weavero.`. */
export const WV_BM_LAYOUT_PREF = "bookmarksLayout";
/** On each column: the layout mounted there. */
export const WV_BM_LAYOUT_ATTR = "data-wv-bm-layout";
/** On each column while layout D's Bookmarks Toolbar is hidden (the v1.2.5 look shown for it): the search end of
 *  the row keeps D's row 2 (bm-layout-v125.ts css), and a right-click on the row's empty part opens row 1's menu. */
export const WV_BM_TB_HIDDEN_ATTR = "data-wv-bm-tb-hidden";
/** A layout's own sheet: `wv-bml-<id>-style`. */
export const wvBmLayoutSheetId = (id: WvBmLayoutId): string => "wv-bml-" + id + "-style";

/** The column's views (bookmarks-pane.ts WvLtTab): the switch's buttons. */
export type WvBmView = "collections" | "bookmarks" | "feeds";

/** A main window, as the layouts read it. */
export interface WvBmWin {
    document: Document;
    closed?: boolean;
    requestAnimationFrame(cb: () => void): number;
}

/** One layout's slice of a window's state (`by.<id>`): a small JSON-able object. */
export type WvBmLayoutState = Record<string, unknown>;

/** The options of the shared tools (bookmarks.ts _bmRenderTools) a layout draws with. */
export interface WvBmToolsOpts { noAdd?: boolean; blurClose?: boolean; funnelAfter?: boolean; searchHost?: Element | null }

/** What mount / apply are given. */
export interface WvBmLayoutCtx {
    win: WvBmWin;
    /** The column: a library view's `#zotero-collections-pane` (its id suffixed on Zotero 11). */
    colPane: Element;
    /** The view's id suffix ("" for the window's first view). */
    sfx: string;
    /** The instance's wire tag: stamp what you build with it (`data-wv-tag`). */
    tag: string;
    /** This layout's slice of the window's state (a copy: write it back with
     *  `p._wvBmpSetLayoutState(win, id, st)`). */
    st: WvBmLayoutState;
}

/** The plugin, as the layouts call it: the shared list (bookmarks-pane.ts), the shared tools
 *  and menus (bookmarks.ts), the registry (this file), left-tabs.ts for `tabs`. */
export interface WvBmHost {
    _wvWireTag(): string;
    _wvPref(k: string): boolean;
    // the shared list host (bookmarks-pane.ts)
    _wvBmpEnsure(win: WvBmWin, colPane: Element, before?: Element | null, parent?: Element | null): Element | null;
    _wvBmpHostOf(colPane: Element): Element | null;
    _wvBmpTreeBox(colPane: Element): Element | null;
    _wvBmpTreeOf(win: WvBmWin, node: Element): { tree?: { invalidate(): void } } | null;
    _wvBmpRender(win: WvBmWin, force?: boolean, forceTools?: boolean): void;
    _wvBmpFocusSearch(win: WvBmWin, colPane: Element): boolean;
    _wvBmpSetMode(win: WvBmWin, colPane: Element, mode: string | null): void;
    _wvBmpLayoutState(win: WvBmWin, id: WvBmLayoutId): WvBmLayoutState;
    _wvBmpSetLayoutState(win: WvBmWin, id: WvBmLayoutId, st: WvBmLayoutState): void;
    _wvBmpSetTab(win: WvBmWin, tab: WvBmView, node?: unknown): void;
    /** The window's tools filter state (one object per window, mutated in place). */
    _wvBmpFs(win: WvBmWin): { text: string; searchOpen: boolean; chips: unknown };
    // the list's popups (bookmarks.ts the chip popup, reader-panels.ts the hover card)
    _bmCloseLibChipPopup(win: WvBmWin, kind?: string): void;
    _wvReaderHideBmHoverCard(doc: Document): void;
    // the shared tools and menus (bookmarks.ts)
    _bmEmptyContextMenu(win: WvBmWin, x: number, y: number): void;
    _openBookmarksPopup(btn: Element): void;
    _bmDropAdd(items: string, collections: string, searches: string, libraries: string): unknown;
    // the column's active view (bookmarks-pane.ts: the one of the library view holding a node)
    // and the strip (left-tabs.ts)
    _wvLtTabOf(win: WvBmWin, node?: unknown): WvBmView;
    _wvLtEnsure(win: WvBmWin, colPane: Element, tab: WvBmView): Element | null;
    _wvLtRemoveCol(colPane: Element): void;
    _wvLtTools(colPane: Element): Element | null;
    _wvLtSearchBox(colPane: Element): Element | null;
    _wvLtSearch(win: WvBmWin, colPane: Element): boolean;
    // left-tabs-lock.ts (the tabs layout's locked part)
    _wvLtkMount(win: WvBmWin, colPane: Element): Element | null;
    _wvLtkApply(win: WvBmWin, colPane: Element): void;
    _wvLtkUnmount(colPane: Element): void;
    _wvLtkToolsBox(colPane: Element): Element | null;
    _wvLtkSearchBox(colPane: Element): Element | null;
    _wvLtRemove(win: WvBmWin): void;
    // the registry
    _wvBmLayoutId(): WvBmLayoutId;
    _wvBmLayout(): WvBmLayout;
    _wvBmLayoutOn(): boolean;
}

/** THE CONTRACT every layout implements (plan section C, "The registry"). Every function takes
 *  the live plugin `p` first: a layout keeps no state of its own (a reload replaces the module;
 *  a listener on a node the layout built resolves `wvLivePlugin()` at event time). */
export interface WvBmLayout {
    id: WvBmLayoutId;
    /** false: a stub, not built yet -- the registry mounts `fallback` instead and logs it. */
    built: boolean;
    fallback?: WvBmLayoutId;
    /** Where the rows live: "host", the shared list host (`.wv-bmpane`, bookmarks-pane.ts);
     *  "tree", rows of Zotero's collection tree (no host: `refresh` draws them); "none", no list
     *  in the pane (the dropdown only). */
    rowsIn: "host" | "tree" | "none";
    /** The Bookmarks button in the collections toolbar (bookmarks.ts): "popup", the dropdown;
     *  "hidden", kept in the DOM (its menus and drag source) and hidden by the layout's CSS;
     *  false, no button (its menus and drag source stay). */
    dropdownButton: "popup" | "hidden" | "row1" | false;
    /** Row 1 (left-tabs.ts `.wv-lt-bar`) whatever the views: the pane toggle, the view switch when
     *  there are two views or more, the Bookmarks button at its end (dropdownButton "row1"). */
    row1?: boolean;
    /** Its own sheet (id `wv-bml-<id>-style`, injected while it is the layout, removed after).
     *  Key every rule on `[data-wv-bm-layout="<id>"]` (the column) or on the layout's own
     *  classes: the shared sheet (bookmarks-pane.ts BMP_CSS) stays for every layout. */
    css?: string;
    /** The list's empty text (a Fluent id; default: the reader Bookmarks tab's hint for its
     *  Library segment, "weavero-bm-empty-section"). */
    emptyL10n?: string;
    /** Its state slice as read back (bad values out); null for none. */
    norm?(raw: unknown): WvBmLayoutState | null;
    /** Build or reuse its nodes in `ctx.colPane` (idempotent; a node of another instance -- its
     *  `data-wv-tag` -- built again). Returns the list host (`p._wvBmpEnsure(...)`), or null. */
    mount(p: WvBmHost, ctx: WvBmLayoutCtx): Element | null;
    /** The window's state onto its nodes (twisties, modes, heights). */
    apply(p: WvBmHost, ctx: WvBmLayoutCtx): void;
    /** Remove ONLY its own nodes, attributes, listeners and layers from `colPane` (idempotent;
     *  the registry calls every layout's on a switch and at teardown). The shared host, the mode
     *  attribute and its sheet are the registry's. */
    unmount(p: WvBmHost, win: WvBmWin, colPane: Element): void;
    /** Where row 1 of the tools goes (null: no tools). */
    toolsBox(p: WvBmHost, colPane: Element): Element | null;
    /** Where the search row goes (null: under row 1, in the same box). */
    row2Box(p: WvBmHost, colPane: Element): Element | null;
    /** Where the magnifier and the funnel go, apart from row 1 (tabs: row 2's end of the
     *  collections toolbar); absent or null: in row 1. */
    searchBox?(p: WvBmHost, colPane: Element): Element | null;
    /** The tools' options (bookmarks.ts _bmRenderTools); default none (the dropdown's tools). */
    toolsOpts?: WvBmToolsOpts;
    /** The column's view switch -- [Collections][Bookmarks], and [Feeds] while its option is on
     *  (bookmarks-pane.ts _wvLtViews): "strip", the tabs' strip in the collections toolbar
     *  (left-tabs.ts), drawn by the layout's apply. Absent: no Bookmarks view; with the Feeds
     *  option on the registry puts a [Collections][Feeds] strip in the toolbar (TRIAL, merge of
     *  lefttabs 2026-12-05). The active view is ONE key for every layout (`by.tabs.tab`,
     *  bookmarks-pane.ts _wvLtTabOf). */
    viewSwitch?: "strip";
    /** At the window's teardown (the library bookmarks off, disable), after every column's
     *  unmount: what the layout put on the window itself, given back whatever the columns say
     *  (the tree's class layers). */
    teardownWin?(p: WvBmHost, win: WvBmWin): void;
    /** rowsIn "tree": redraw its rows (there is no host to render into). */
    refresh?(p: WvBmHost, win: WvBmWin): void;
    /** Ctrl/Cmd+F in the column (pane.ts): true when the layout took it. */
    focusSearch?(p: WvBmHost, win: WvBmWin, colPane: Element): boolean;
}

/** THE REGISTRY: one line per layout (its file exports the object). */
export const WV_BM_LAYOUTS: Record<WvBmLayoutId, WvBmLayout> = {
    button: bmLayoutButton,
    v125: bmLayoutV125,
    tabs: bmLayoutTabs,
    tree: bmLayoutTree,
    dock: bmLayoutDock,
};

const COLL_PANE = "zotero-collections-pane";
/** What each window was last wired with: the layout ("off" without the library bookmarks), its
 *  Bookmarks button following a change, and whether a strip was there (the Researchers button,
 *  people-toolbar.ts, keeps out of the toolbar while one is). */
const WV_BML_LAST: WeakMap<object, { id: string; strip: boolean }> = new WeakMap();
/** The mode the column takes on the Feeds view (bookmarks-pane.ts BMP_CSS, left-tabs.ts LT_CSS,
 *  feeds-tab.ts FT_CSS key on it). */
const MODE_FEEDS = "feeds";
/** Stubs already logged by this instance (one line each). */
const WV_BML_LOGGED: Set<string> = new Set();

/** The plugin as the registry's own methods see it. */
type WvBmSelf = WvBmHost & {
    _getEnableLibraryBookmarks(): boolean;
    _wvBmpOn(): boolean;
    _wvFtOn(): boolean;
    _wvLtOn(): boolean;
    _wvLtRemove(win: WvBmWin): void;
    _wvBmpWire(win: WvBmWin): void;
    _wvBmpRemoveWin(win: WvBmWin): void;
    _setupBookmarksToolbarButton(win: WvBmWin): void;
    _wvPpTbWire(win: WvBmWin): void;
    _wvBmSecMigrate(): void;
    // this file's own, called from one another
    _wvBmLayoutWire(win: WvBmWin): void;
    _wvBmLayoutUnmountCol(win: WvBmWin, colPane: Element): void;
    _wvBmLayoutDropHost(win: WvBmWin, colPane: Element): void;
    _wvBmLayoutHasStrip(): boolean;
    _wvBmLayoutStripFor(win: WvBmWin, colPane: Element): void;
    _wvBmLayoutNeedsSheet(doc: Document): boolean;
    _wvBmToolbarShownPref(): boolean;
    _wvBmToolbarHidden(): boolean;
    _wvLtMenuOpen(win: WvBmWin, b: Element, e: MouseEvent): void;
    _wvBmLayoutMarks(win: WvBmWin): void;
};

/** The Bookmarks Toolbar hidden: a right-click on the empty part of Zotero's collections toolbar -- Zotero has no menu
 *  there (libraryView.js) -- opens row 1's menu (left-tabs.ts _wvLtMenuOpen; MJT 2026-12-07 ~17:4x-17:5x, "I would
 *  expect a context menu here for the Bookmarks Toolbar option, and other options if relevant." -- "Row 1's menu
 *  (Recommended)"), and so does a right-click on the Bookmarks button. On another button, a field or a strip:
 *  theirs. Resolves the live plugin at event time. */
function bmTbHiddenContext(ev: Event): void {
    try {
        const p = wvLivePlugin() as unknown as WvBmSelf | null;
        if (!p || !p._wvBmToolbarHidden()) return;
        const bar = ev.currentTarget as Element | null;
        const t = ev.target as Element | null;
        if (!bar) return;
        // The Bookmarks button is the exception: its right-click is row 1's menu, as on row 1 -- the one menu
        // for the section's locks and the Bookmarks Toolbar check, which its dropdown no longer repeats
        // (MJT 2026-12-10 17:36, "You are duplicating the menu options").
        const onBm = !!(t && typeof t.closest === "function" && t.closest(".wv-bm-tb-button"));
        if (!onBm && t && t !== bar && typeof t.closest === "function" && t.closest("toolbarbutton, button, input, search-textbox, [id^='zotero-collections-search'], .wv-lt-strip")) return;
        const win = winOf(bar) as unknown as WvBmWin | null;
        if (!win) return;
        p._wvLtMenuOpen(win, bar, ev as MouseEvent);
    }
    catch (e) {}
}

class _BmLayoutsMixin {
    /** The layout chosen in Settings (an unknown or removed id: the default). */
    _wvBmLayoutId(): WvBmLayoutId {
        try {
            const raw = Zotero.Prefs.get("weavero." + WV_BM_LAYOUT_PREF);
            const v = typeof raw === "string" ? raw : "";
            return (WV_BM_LAYOUT_IDS as readonly string[]).includes(v) ? v as WvBmLayoutId : WV_BM_LAYOUT_DEFAULT;
        }
        catch (e) { return WV_BM_LAYOUT_DEFAULT; }
    }

    /** The layout that is SHOWN: the chosen one, or, for a stub, its fallback (logged once).
     *  With the layouts' switch (bookmarksLayouts; the Extras master before G5) off, the v1.2.5 one whatever the choice: the
     *  setting sits in the Extras section, and before Tabs became the default the default's list
     *  (classic, collectionsBookmarksPane `masters: [VE]`) went with that master -- a user with
     *  Extras off saw the Bookmarks button only (review of the layouts archive, 2026-12-06). The
     *  switch applies live (bookmarks-pane.ts _wvBmpWatch observes the master). */
    _wvBmLayout(this: WvBmSelf): WvBmLayout {
        let extras = true;
        try { extras = !!this._wvPref("bookmarksLayouts"); } catch (e) {}
        if (!extras) return WV_BM_LAYOUTS.v125;
        let L = WV_BM_LAYOUTS[this._wvBmLayoutId()] || WV_BM_LAYOUTS[WV_BM_LAYOUT_DEFAULT];
        for (let g = 0; !L.built && g < 4; g++) {
            const to = WV_BM_LAYOUTS[L.fallback || WV_BM_LAYOUT_DEFAULT];
            if (!WV_BML_LOGGED.has(L.id)) {
                WV_BML_LOGGED.add(L.id);
                Zotero.debug("[Weavero] bookmarks layout \"" + L.id + "\" is not built yet: showing \"" + to.id + "\"");
            }
            L = to;
        }
        // Layout D with its Bookmarks Toolbar hidden: the v1.2.5 look, no row 1 (MJT 2026-12-07, "Menu + Settings";
        // the pins stay in the store). The choice in Settings is left alone.
        if (L.id === "button" && !this._wvBmToolbarShownPref()) return WV_BM_LAYOUTS.v125;
        return L;
    }

    /** The one setting `bmToolbar.shown` (prefs-table.ts), every window's. */
    _wvBmToolbarShownPref(this: WvBmSelf): boolean {
        try { return !!this._wvPref("bmToolbar.shown"); } catch (e) { return true; }
    }

    /** Row 1 is gone because its Bookmarks Toolbar is hidden -- not because another layout was chosen, nor the
     *  Extras or the library bookmarks off: where "Show Bookmarks Toolbar" (the ▾ dropdown) brings it back. */
    _wvBmToolbarHidden(this: WvBmSelf): boolean {
        try {
            if (!this._wvBmLayoutOn() || !this._wvPref("bookmarksLayouts")) return false;
            const chosen = WV_BM_LAYOUTS[this._wvBmLayoutId()];
            return !!chosen && !!chosen.built && chosen.id === "button" && !this._wvBmToolbarShownPref();
        }
        catch (e) { return false; }
    }

    /** The shown layout puts its Bookmarks button at row 1's end (left-tabs.ts _wvLtEnsure). */
    _wvBmLayoutRow1Btn(this: WvBmSelf): boolean {
        try { return this._wvBmLayoutOn() && this._wvBmLayout().dropdownButton === "row1"; } catch (e) { return false; }
    }

    /** Any layout at all: the library bookmarks on. */
    _wvBmLayoutOn(this: WvBmSelf): boolean {
        try { return !!this._getEnableLibraryBookmarks(); } catch (e) { return false; }
    }

    /** The layout mounted now, or null (the library bookmarks off). people-toolbar.ts reads it. */
    _wvBmLayoutActive(this: WvBmSelf): WvBmLayoutId | null {
        return this._wvBmLayoutOn() ? this._wvBmLayout().id : null;
    }

    /** Wiring-table entry "bookmarks-layout" (views, perView), and every change of the setting:
     *  the layout on each column of `win`, the shared list (bookmarks-pane.ts _wvBmpWire); on a
     *  change of layout, the Bookmarks button and the Researchers button placed again. */
    _wvBmLayoutWire(this: WvBmSelf, win: WvBmWin) {
        try {
            if (!win || win.closed || !win.document) return;
            // Once per profile, before the layout is read (bm-section.ts).
            try { this._wvBmSecMigrate(); } catch (e) {}
            const id = this._wvBmLayoutOn() ? this._wvBmLayout().id : "off";
            this._wvBmpWire(win);
            // The shown layout's sheet and the hidden toolbar's marks: _wvBmpWire reaches _wvBmLayoutApply only where
            // a list or the Feeds view is on, and the toolbar hidden shows v1.2.5's, which has neither (citetab.13:
            // the funnel stayed put away there, the row menu unwired).
            this._wvBmLayoutMarks(win);
            const strip = this._wvBmLayoutHasStrip();
            const last = WV_BML_LAST.get(win);
            if (!last || last.id !== id || last.strip !== strip) {
                WV_BML_LAST.set(win, { id, strip });
                if (!last || last.id !== id) {
                    try { if (id !== "off") this._setupBookmarksToolbarButton(win); } catch (e) {}
                    // The tools drawn again after the button's setup: a setup that finds no button
                    // (tree, dock had none) runs the button's teardown, which took the tools' sheet
                    // from under the tools _wvBmpWire had just drawn (review of bml.1, should-fix 1;
                    // the teardown asks _wvBmLayoutNeedsSheet now, this render puts back what an
                    // older teardown took).
                    try { this._wvBmpRender(win, false, true); } catch (e) {}
                }
                try { this._wvPpTbWire(win); } catch (e) {}
            }
        }
        catch (e) { Zotero.debug("[Weavero] bookmarks layout: wire err: " + wvTabSessionErrText(e)); }
    }

    /** Every main window (the setting changed). */
    _wvBmLayoutWireAll(this: WvBmSelf) {
        for (const w of wvMainWins()) { try { this._wvBmLayoutWire(w); } catch (e) {} }
    }

    /** `win`'s marks of the shown layout, whatever path shows it (_wvBmLayoutWire, _wvBmLayoutApply): the layout's
     *  own sheet (the others' removed); per column, `data-wv-bm-tb-hidden` while the Bookmarks Toolbar is hidden
     *  (bm-layout-v125.ts: D's row-2 search end, MJT 2026-12-07 ~17:4x) and the right-click on the empty part of
     *  Zotero's collections toolbar (row 1's menu there, ~17:4x-17:5x). Idempotent. */
    _wvBmLayoutMarks(this: WvBmSelf, win: WvBmWin) {
        try {
            if (!win || win.closed || !win.document) return;
            const doc = win.document;
            const L = this._wvBmLayoutOn() ? this._wvBmLayout() : null;
            let tbHidden = false;
            try { tbHidden = this._wvBmToolbarHidden(); } catch (e) {}
            // The v1.2.5 layout's sheet is the hidden toolbar's only: v1.2.5 chosen in Settings leaves nothing of
            // any layout (test/bookmarks-layouts.spec.js (3)).
            const sheet = !!L && !!L.css && (L.id !== "v125" || tbHidden);
            if (sheet && L && L.css) wvInjectStyle(doc, wvBmLayoutSheetId(L.id), L.css);
            for (const id of WV_BM_LAYOUT_IDS) if (!sheet || !L || id !== L.id) wvRemoveStyle(doc, wvBmLayoutSheetId(id));
            const tag = this._wvWireTag();
            for (const colPane of wvViewEls(doc, COLL_PANE) as Element[]) {
                try {
                    if (tbHidden) colPane.setAttribute(WV_BM_TB_HIDDEN_ATTR, "true");
                    else colPane.removeAttribute(WV_BM_TB_HIDDEN_ATTR);
                    const zbar = colPane.querySelector("[id^='zotero-collections-toolbar']");
                    if (zbar) wvListen(zbar, "bml:tb-hidden-ctx", "contextmenu", bmTbHiddenContext, false, tag);
                }
                catch (e) { Zotero.debug("[Weavero] bookmarks layout: marks err: " + wvTabSessionErrText(e)); }
            }
        }
        catch (e) { Zotero.debug("[Weavero] bookmarks layout: marks err: " + wvTabSessionErrText(e)); }
    }

    /** `win`'s columns on the shown layout (bookmarks-pane.ts _wvBmpApplyWin calls it before its
     *  render): a column on another layout -- its attribute -- loses it first (every layout's
     *  unmount, the shared host, the mode); then mount and apply. */
    _wvBmLayoutApply(this: WvBmSelf, win: WvBmWin) {
        if (!win || win.closed || !win.document) return;
        const doc = win.document;
        const L = this._wvBmLayoutOn() ? this._wvBmLayout() : null;
        const want = !!L && L.rowsIn !== "none";
        this._wvBmLayoutMarks(win);
        const tag = this._wvWireTag();
        for (const colPane of wvViewEls(doc, COLL_PANE) as Element[]) {
            try {
                const cur = colPane.getAttribute(WV_BM_LAYOUT_ATTR);
                if (cur && (!L || cur !== L.id)) this._wvBmLayoutUnmountCol(win, colPane);
                if (!L || !want) {
                    if (L) {
                        L.unmount(this, win, colPane);
                        this._wvBmLayoutDropHost(win, colPane);
                        colPane.setAttribute(WV_BM_LAYOUT_ATTR, L.id);
                    }
                    // No list (v125, the library bookmarks off): the column's views are
                    // Collections and Feeds at most.
                    this._wvBmLayoutStripFor(win, colPane);
                    continue;
                }
                const sfx = String(colPane.id || "").slice(COLL_PANE.length);
                const ctx: WvBmLayoutCtx = { win, colPane, sfx, tag, st: this._wvBmpLayoutState(win, L.id) };
                // On the Feeds view the column's mode first: the layout's apply reads it (the
                // tree's block), and a mode of its own set there reads as "feeds"
                // (bookmarks-pane.ts _wvBmpSetMode).
                if (!L.viewSwitch && this._wvFtOn() && this._wvLtTabOf(win, colPane) === MODE_FEEDS) this._wvBmpSetMode(win, colPane, MODE_FEEDS);
                L.mount(this, ctx);
                if (colPane.getAttribute(WV_BM_LAYOUT_ATTR) !== L.id) colPane.setAttribute(WV_BM_LAYOUT_ATTR, L.id);
                L.apply(this, ctx);
                if (!L.viewSwitch) this._wvBmLayoutStripFor(win, colPane);
            }
            catch (e) { Zotero.debug("[Weavero] bookmarks layout: apply err: " + wvTabSessionErrText(e)); }
        }
        // No strip anywhere: the strip's sheet and anything a closed view left (left-tabs.ts).
        if (!this._wvBmLayoutHasStrip()) { try { this._wvLtRemove(win); } catch (e) {} }
    }

    /** The view switch of a column whose layout does not draw the strip (or with no list in
     *  it): with the Feeds option on, the [Collections][Feeds] strip (left-tabs.ts)
     *  and the column's mode on the Feeds view; else none, and a "feeds" mode left from the
     *  Feeds view taken away. TRIAL (merge of lefttabs, 2026-12-05; question 2 of
     *  work/feeds-tab-2026-12-05.md, its recommendation: the strip in every layout). */
    _wvBmLayoutStripFor(this: WvBmSelf, win: WvBmWin, colPane: Element) {
        try {
            const ft = this._wvFtOn();
            const onFeeds = ft && this._wvLtTabOf(win, colPane) === MODE_FEEDS;
            const L = this._wvBmLayoutOn() ? this._wvBmLayout() : null;
            if (ft || (L && L.row1)) this._wvLtEnsure(win, colPane, onFeeds ? MODE_FEEDS : "collections");
            else this._wvLtRemoveCol(colPane);
            const mode = colPane.getAttribute("data-wv-bmp-mode");
            if (onFeeds) { if (mode !== MODE_FEEDS) this._wvBmpSetMode(win, colPane, MODE_FEEDS); }
            else if (mode === MODE_FEEDS) this._wvBmpSetMode(win, colPane, null);
        }
        catch (e) { Zotero.debug("[Weavero] bookmarks layout: strip err: " + wvTabSessionErrText(e)); }
    }

    /** A strip of views is in the collections toolbar (the tabs layout's, or the
     *  [Collections][Feeds] one of the others): people-toolbar.ts keeps the Researchers button
     *  out of it then. */
    _wvBmLayoutHasStrip(this: WvBmSelf): boolean {
        try {
            const L = this._wvBmLayoutOn() ? this._wvBmLayout() : null;
            if (L && L.viewSwitch === "strip" && this._wvBmpOn()) return true;
            if (L && L.row1) return true;
            return this._wvFtOn();
        }
        catch (e) { return false; }
    }

    /** The tools' sheet (bookmarks.ts BM_STYLE_ID, the dropdown's) is still used in `doc`: a
     *  column whose layout draws tools now (its toolsBox, row2Box or searchBox, asked of the
     *  layout each column says), or anything of a list host or tool box left. bookmarks.ts
     *  _teardownBookmarksToolbarButton keeps the sheet then (review of bml.1, should-fix 1: a live
     *  switch from tree or dock took it from under the new layout's tools). */
    _wvBmLayoutNeedsSheet(this: WvBmSelf, doc: Document): boolean {
        try {
            // The list host alone by presence. The left tabs' boxes (left-tabs.ts `.wv-lt-bmtools`,
            // `.wv-lt-bmsearch`) are built with row 1 in EVERY layout, empty where the layout draws no
            // tools: they count only through the layout that uses them (tabs: toolsBox / searchBox
            // below). Counted by presence, the tree layout kept the sheet for good (bm-layout-sheet
            // "no layout drawing tools", red alone since the left tabs went to every layout; probed
            // 2026-12-08).
            if (doc.querySelector(".wv-bmpane")) return true;
            for (const col of Array.from(doc.querySelectorAll("[" + WV_BM_LAYOUT_ATTR + "]"))) {
                const L = WV_BM_LAYOUTS[col.getAttribute(WV_BM_LAYOUT_ATTR) as WvBmLayoutId];
                if (!L) continue;
                try {
                    if (L.toolsBox(this, col) || L.row2Box(this, col) || (L.searchBox && L.searchBox(this, col))) return true;
                } catch (e) {}
            }
        } catch (e) {}
        return false;
    }

    /** Whether the column is on the Feeds view, so that `mode` reads as "feeds"
     *  (bookmarks-pane.ts _wvBmpSetMode). */
    _wvBmLayoutOnFeeds(this: WvBmSelf, win: WvBmWin, colPane: Element): boolean {
        try {
            if (!this._wvFtOn()) return false;
            return this._wvLtTabOf(win, colPane) === MODE_FEEDS;
        }
        catch (e) { return false; }
    }

    /** `colPane` without any layout: the popups of the list closed, every layout's unmount, the
     *  shared host, the mode, the attribute. */
    _wvBmLayoutUnmountCol(this: WvBmSelf, win: WvBmWin, colPane: Element) {
        try { this._bmCloseLibChipPopup(win, "pane"); } catch (e) {}
        try { this._wvReaderHideBmHoverCard(win.document); } catch (e) {}
        for (const id of WV_BM_LAYOUT_IDS) {
            try { WV_BM_LAYOUTS[id].unmount(this, win, colPane); }
            catch (e) { Zotero.debug("[Weavero] bookmarks layout: " + id + " unmount err: " + wvTabSessionErrText(e)); }
        }
        this._wvBmLayoutDropHost(win, colPane);
        colPane.removeAttribute(WV_BM_LAYOUT_ATTR);
    }

    /** The shared list host out of `colPane`, and the column's mode (the tree measured again if
     *  it was hidden). */
    _wvBmLayoutDropHost(this: WvBmSelf, win: WvBmWin, colPane: Element) {
        for (const el of Array.from(colPane.querySelectorAll(".wv-bmpane"))) { try { el.remove(); } catch (e) {} }
        try { this._wvBmpSetMode(win, colPane, null); } catch (e) {}
    }

    /** Every layout off `win` (bookmarks-pane.ts _wvBmpRemoveWin: the setting off, disable). */
    _wvBmLayoutRemoveWin(this: WvBmSelf, win: WvBmWin) {
        try {
            const doc = win && win.document;
            if (!doc) return;
            const cols = wvViewEls(doc, COLL_PANE) as Element[];
            // A column the view list no longer reaches (a closed library tab's) loses its attribute
            // FIRST: a layout's unmount reads the others' (the tree keeps its class layers while
            // another column says "tree"), and a stray one kept them on Zotero's CollectionTree
            // after a disable (review of bml.1, should-fix 2).
            for (const el of Array.from(doc.querySelectorAll("[" + WV_BM_LAYOUT_ATTR + "]"))) {
                if (cols.includes(el)) continue;
                try { el.removeAttribute(WV_BM_LAYOUT_ATTR); } catch (e) {}
            }
            for (const colPane of cols) this._wvBmLayoutUnmountCol(win, colPane);
            // What a layout put on the window itself, given back whatever the columns say.
            for (const id of WV_BM_LAYOUT_IDS) {
                const L = WV_BM_LAYOUTS[id];
                if (!L.teardownWin) continue;
                try { L.teardownWin(this, win); }
                catch (e) { Zotero.debug("[Weavero] bookmarks layout: " + id + " teardown err: " + wvTabSessionErrText(e)); }
            }
            for (const el of Array.from(doc.querySelectorAll("[" + WV_BM_LAYOUT_ATTR + "], [" + WV_BM_TB_HIDDEN_ATTR + "]"))) {
                try { el.removeAttribute(WV_BM_LAYOUT_ATTR); el.removeAttribute(WV_BM_TB_HIDDEN_ATTR); } catch (e) {}
            }
            for (const id of WV_BM_LAYOUT_IDS) wvRemoveStyle(doc, wvBmLayoutSheetId(id));
            // The view switch's strips (any layout's), their sheet and keyboard listeners
            // (left-tabs.ts).
            try { this._wvLtRemove(win); } catch (e) {}
        }
        catch (e) { Zotero.debug("[Weavero] bookmarks layout: remove err: " + wvTabSessionErrText(e)); }
    }

    /** Ctrl/Cmd+F in `colPane` (pane.ts): the layout's search, when it takes it. */
    _wvBmLayoutFocusSearch(this: WvBmSelf, win: WvBmWin, colPane: Element): boolean {
        try {
            if (!this._wvBmpOn()) return false;
            const L = this._wvBmLayout();
            return !!(L.focusSearch && L.focusSearch(this, win, colPane));
        }
        catch (e) { return false; }
    }
}

const _bmlDescriptors = Object.getOwnPropertyDescriptors(_BmLayoutsMixin.prototype);
delete (_bmlDescriptors as { constructor?: unknown }).constructor;
export const bmLayoutsMethods = _bmlDescriptors;
