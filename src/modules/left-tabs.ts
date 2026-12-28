// Module: left-tabs -- the collections column's tabs (MJT 2026-11-29, plan
// work/bookmarks-tabs-plan-2026-11-29.md, approved: "the left pane as tabs").
//
// Collections and Bookmarks, two toggle buttons in the collections toolbar, right after
// Weavero's Toggle Collections Pane button (pane.ts), drawn as the reader sidebar's view
// buttons (reader src/common/components/sidebar/sidebar.js, _toolbar.scss: icon only, the
// active one pressed, the view's name as tooltip) with Zotero's own toolbarbutton states
// (scss/components/_toolbarbutton.scss: `[selected]` takes the pressed fill); while the main
// tabs' Firefox-style ring is on (weavero.selectedTabRing), the main tabs' pill and ring instead
// (LT_CSS's end; MJT 2026-12-06, the Tabs layout the default). The Researchers
// button (people-toolbar.ts) is NOT in the toolbar while the tabs are there: it opens a MAIN tab
// (people.ts), not a view of the column, and beside the tabs it read as one of them (MJT
// 2026-12-05 on 1.3.0-lefttabs.1: "the Researchers button does not belong here. It has a
// different effect compared to the bookmark tab"). The Researchers tab stays reachable from
// File -> Researchers and its pinned tab; where the button goes while the tabs are there is a
// TRIAL setting (people-toolbar.ts PLACES); without the tabs it is back in its place.
//
// - Two rows since 1.3.0-lefttabs.3 (TRIAL, bookmarks layouts; LT_CSS's head). Since
//   1.3.0-lefttabs.5 (MJT 2026-12-05: "Put the tabs switch to the top right, and the search and
//   filter on the next line, as they belong to the tab"): row 1 the pane toggle at its start and
//   the view switch at its end; row 2 the active tab's own tools, its search and filter at its end.
// - The Collections tab: Zotero's pane as it is (the search and its field, the tree) with
//   Weavero's collections funnel (coll-funnel.ts) right of the magnifier; Zotero's New Collection,
//   magnifier and search field drawn on row 2 by CSS `order`, never moved.
// - The Bookmarks tab: bookmarks-pane.ts's list in the tree's place. Zotero's New Collection,
//   spacer and search wrapper and the collections funnel are hidden; "+", New Folder and Sort
//   (`.wv-lt-bmtools`) at row 2's start, the bookmarks' magnifier and funnel (`.wv-lt-bmsearch`)
//   at its end, all drawn by bookmarks.ts _bmRenderTools; the search row opens under the
//   toolbar, in the pane. Hidden by CSS, never moved: Zotero's elements stay where its code looks
//   for them.
// - Weavero's Bookmarks dropdown button (bookmarks.ts) is hidden in the tabs layout (its list is
//   the Bookmarks tab there: bm-layout-tabs.ts's sheet); the element stays, with its drag source
//   and menus. In the other layouts' [Collections][Feeds] strip it stays, on row 2 after New
//   Collection.
// - The active tab is the column's one key (bookmarks-pane.ts _wvLtTabOf: `by.tabs.tab`, saved
//   with the window and its session). A drop of Zotero objects on the Bookmarks tab bookmarks
//   them, as on the dropdown button and the reader's Bookmarks tab.
// - Keyboard: the strip is one group: Zotero.arrowNextKey / arrowPreviousKey (right-to-left
//   aware) and Home / End move among its buttons, Enter or Space selects a tab; from the last,
//   the next arrow goes on to the active tab's first tool, and the previous arrow from that tool
//   comes back. Tab and Shift+Tab leave as from New Collection (libraryView.js
//   setUpKeyboardNavigation: the search, then the sync button).
// - Narrow panes: the start gap (8 px) gives way down to 2 px, the buttons from 28 to 24 px, so that
//   Zotero's magnifier keeps its place at the row's end (design skill 3.2).
// - SINCE THE MERGE INTO `bmlayouts` (2026-12-05) the strip is the bookmarks layouts' (bm-layouts.ts):
//   the tabs layout draws it (bm-layout-tabs.ts, [Collections][Bookmarks]([Feeds])); every other
//   layout gets the [Collections][Feeds] strip from the registry while the Feeds option is on
//   (bm-layouts.ts _wvBmLayoutStripFor; question 2 of work/feeds-tab-2026-12-05.md). Each
//   column's strip goes with its layout (`_wvLtRemoveCol`); the
//   sheet goes with the window's last strip (`_wvLtRemove`). The Bookmarks tab's rules (`ONLY`)
//   are the tabs layout's alone.
// - TRIAL (feeds tab, 1.3.0-lefttabs.4; feeds-tab.ts, work/feeds-tab-2026-12-05.md): the strip
//   lists the column's VIEWS (bookmarks-pane.ts _wvLtViews) -- [Collections], [Bookmarks] while
//   its tab is on, [Feeds] while its tab is on -- and shows with two of them or more. The Feeds
//   tab: Zotero's tree, filtered (feeds-tab.ts), Zotero's magnifier on row 1 (it filters the feed
//   names), a New Feed menu button on row 2 in New Collection's place (Zotero's hidden by CSS,
//   never moved), the collections funnel hidden. The [Feeds] button carries the unread count and
//   an error dot, real children of the button (`.wv-ft-badge`, `.wv-ft-errdot`, feeds-tab.ts
//   _wvFtDecorate; lefttabs.4's ::after / ::before on the XUL button were unproven to paint).
// - TRIAL (per library tab, 1.3.0-lefttabs.5; MJT 2026-12-05): a strip's click or key acts on
//   its own library view only (bookmarks-pane.ts _wvBmpSetTab with the button).
//
// Mixed onto WeaveroPlugin.prototype from src/index.ts via defineProperties.
// Guard: test/left-tabs.spec.js; the two rows: test/left-tabs-rows.spec.js (written UNRUN for
// 1.3.0-lefttabs.5); the strip in the other layouts: test/feeds-tab.spec.js "every layout"
// (written UNRUN for 1.3.0-bml.2).

import { wvLivePlugin } from "../lib/live";
import { wvViewEls } from "../lib/windows";
import { wvInjectStyle, wvRemoveStyle } from "../lib/style";
import { wvHtmlEl, wvSetBoolAttr, wvPopupHost } from "../lib/dom";
import { wvMenuItem } from "../lib/menu";
import { wvLtOrderMove, wvLtOrderParse, wvLtOrderPlace, wvLtOrderString, wvLtOrderIsDefault } from "../lib/left-tab-order";
import type { WvLtOrderTab } from "../lib/left-tab-order";
import { wvStr } from "../lib/l10n";
import { wvListen, wvUnlisten } from "../lib/listen";
import { wvRow2SearchCss } from "../lib/row2-search-css";
import { wvTabSessionErrText } from "../lib/tab-session";
import { wvAccelAny } from "../lib/keys";
import { WV_AMBER_THEMED, wvRibbonSvg } from "./constants";
import type { WvLtTab } from "./bookmarks-pane";
import { LTK_CSS } from "./left-tabs-lock";
import { WV_HOME_ICON_16 } from "../lib/home-icon";
import { LJ_CSS, LJ_BOX_CLS, wvLjBuild, wvLjSectionOf } from "./left-jumps";
import type { WvLjCv, WvLjSection } from "./left-jumps";
import { LP_CSS } from "./left-pins";

declare const Zotero: {
    debug(s: string): void; getString(k: string): string; arrowNextKey: string; arrowPreviousKey: string;
    Prefs: { get(k: string): unknown; set(k: string, v: string | boolean): void; clear(k: string): void };
    Libraries: { userLibraryID: number };
};

/** A view's collection tree, as Home uses it (collectionTree.jsx selectLibrary; its table's
 *  scrollToRow). */
interface WvLtCv { selectLibrary?(id: number): unknown; tree?: { scrollToRow?(i: number): void } }

/** ZoteroPane, as the New Feed menu calls it. */
interface WvLtPane { newFeedFromURL?(): unknown; importFeedsFromOPML?(): unknown }

/** A main window, as this module reads it. */
interface WvLtWin { document: Document; ZoteroPane?: WvLtPane }

/** A XUL menupopup, as the strip's menu uses it. */
interface WvLtPopup extends Element {
    openPopupAtScreen(x: number, y: number, isContextMenu: boolean): void;
    openPopup(anchor: Element, position: string, x: number, y: number, isContextMenu: boolean, attributesOverride: boolean): void;
}

/** The plugin, as this module calls it (bookmarks-pane.ts, bookmarks.ts, and its own). */
interface WvLtHost {
    _wvWireTag(): string;
    _wvBmpOn(): boolean;
    _wvLtViews(): WvLtTab[];
    _wvBmpSetTab(win: WvLtWin, tab: WvLtTab, node?: unknown): void;
    _wvBmpFs(win: WvLtWin): { searchOpen: boolean };
    _wvBmpRender(win: WvLtWin, force?: boolean, forceTools?: boolean): void;
    _bmDropAdd(items: string, collections: string, searches: string, libraries: string): unknown;
    _wvLtBuild(win: WvLtWin, sfx: string, tag: string, views: WvLtTab[]): Element;
    _wvLtNewFeed(win: WvLtWin, bar: Element, sfx: string, tag: string, on: boolean): void;
    _wvLtWireDrop(b: Element): void;
    _wvLtTools(colPane: Element): Element | null;
    _wvLtSearchBox(colPane: Element): Element | null;
    _wvLtFirstTool(colPane: Element): HTMLElement | null;
    _wvLtKey(win: WvLtWin, strip: Element, e: KeyboardEvent): void;
    _wvLtEnterKey(colPane: Element, e: KeyboardEvent): void;
    _wvLtSearch(win: WvLtWin, colPane: Element): boolean;
    _wvLtDropStrip(bar: Element, strip: Element): void;
    _wvPpTbWire(win: WvLtWin): void;
    _wvSgOn(): boolean;
    _wvSgTbOn(): boolean;
    _wvFtDecorate?(win: WvLtWin): void;
    _wvFdMenuFill?(doc: Document, pop: Element): void;
    _wvLtMoveTab(win: WvLtWin, tab: string, delta: -1 | 1): void;
    _wvLtResetOrder(): void;
    _wvLtMenu(win: WvLtWin): WvLtPopup | null;
    _wvLtMenuOpen(win: WvLtWin, b: Element, e: MouseEvent): void;
    _wvLtMenuFill(win: WvLtWin, pop: Element): void;
    _wvLtDragOver(win: WvLtWin, strip: Element, e: DragEvent): void;
    _wvLtDrop(win: WvLtWin, strip: Element, e: DragEvent): void;
    _wvLtkMenuEntries(win: WvLtWin, pop: Element, view: string): void;
    _wvLtkSecMenuEntries(win: WvLtWin, pop: Element): void;
    _wvBmLayoutRow1Btn(): boolean;
    _wvPeopleOn(): boolean;
    _wvLtkRemoveWin(win: WvLtWin): void;
    _wvLtBarBuild(win: WvLtWin, colPane: Element, sfx: string, tag: string): Element;
    _wvLtHomeSync(lbar: Element): void;
    _wvLtGoHome(win: WvLtWin, colPane: Element, node: Element): void;
    _wvBmpTreeOf(win: WvLtWin, node: Element): WvLtCv | null;
    _wvLjSync(lbar: Element, cv: WvLjCv | null): void;
    _wvLjMenuEntries(win: WvLtWin, pop: Element, colPane: Element | null, section: WvLjSection | null): boolean;
    _wvTbPinSync(win: WvLtWin, lbar: Element): void;
    _wvTbPinDragOver(ev: DragEvent): boolean;
    _wvTbPinDrop(ev: DragEvent): Promise<void>;
    _wvTbPinMenu(win: WvLtWin, pin: Element, ev: MouseEvent): void;
    _wvTbPinRestoreDefaults(): Promise<boolean>;
    _wvTbPinDefaultsIn(): boolean;
    _wvBmToolbarHidden(): boolean;
}

/** The left-pane tabs' order (plan work/left-tabs-lock-plan-2026-12-06.md, step 2; MJT approved
 *  2026-12-06): one pref for every window, "" = the default (lib/left-tab-order.ts). */
const LT_ORDER_PREF = "weavero.leftTabs.order";
/** A strip button's drag (a reorder): its own type, beside the Bookmarks tab's item drop. */
const LT_DRAG = "weavero/left-tab";
const LT_MENU_ID = "wv-lt-menu";
/** Row 1's Home button shown (off by default; the bar's menu writes it). */
const LT_HOME_PREF = "weavero.leftBar.home";
/** The Feeds tab shown (feeds-tab.ts's pref; the bar's menu writes it, MJT 2026-12-06 Q4). */
const LT_FEEDS_PREF = "weavero.leftTabFeeds";
/** Layout D's Bookmarks Toolbar shown (prefs-table.ts `bmToolbar.shown`, citetab.10). */
const LT_TOOLBAR_SHOWN_PREF = "weavero.bmToolbar.shown";
/** The tab a strip drag carries, per window: content reads no drag data during a dragover
 *  (bookmarks-pane.ts WV_BMP_DRAG, the same reason). */
const LT_DRAGGING: WeakMap<object, string> = new WeakMap();
/** The tab the strip's menu was opened on, per window. */
const LT_MENU_TAB: WeakMap<object, string> = new WeakMap();
/** Layout D (left-jumps.ts): the jump the bar's menu was opened on, and the column, per window. */
const LT_MENU_JUMP: WeakMap<object, { section: WvLjSection | null; colPane: Element | null }> = new WeakMap();

/** Row 1's bar out of `colPane`: the pane toggle (pane.ts's element) goes back to the head of
 *  Zotero's collections toolbar first, where pane.ts keeps it without the bar. */
function ltBarDrop(colPane: Element, lbar: Element) {
    try {
        const toggle = lbar.querySelector(":scope > #" + TOGGLE_ID);
        const zbar = colPane.querySelector(COLL_BAR);
        if (toggle && zbar) { zbar.insertBefore(toggle, zbar.firstChild); (toggle as HTMLElement).style.marginInlineEnd = "8px"; }
        // The Bookmarks button of the layout "Button and Section" back after New Collection
        // (bookmarks.ts _setupBookmarksToolbarButton's place).
        if (zbar) for (const b of Array.from(lbar.querySelectorAll(":scope > .wv-bm-tb-button"))) ltBmBtnHome(zbar, b);
        lbar.remove();
    } catch (e) {}
    try { colPane.removeAttribute("data-wv-lt-bar"); } catch (e) {}
}

/** A Bookmarks button back in Zotero's collections toolbar, after New Collection. */
function ltBmBtnHome(zbar: Element, b: Element) {
    try {
        b.classList.remove("wv-bm-tb-row1");
        const add = zbar.querySelector(":scope > :is(#zotero-tb-collection-add, .zotero-tb-collection-add)");
        if (add) { if (add.nextElementSibling !== b) add.after(b); }
        else if (b.parentNode !== zbar) zbar.appendChild(b);
    } catch (e) {}
}

function ltOrderWrite(full: WvLtOrderTab[] | null) {
    if (!full) return;
    try {
        const s = wvLtOrderString(full);
        if (s) Zotero.Prefs.set(LT_ORDER_PREF, s);
        else Zotero.Prefs.clear(LT_ORDER_PREF);
    } catch (e) { Zotero.debug("[Weavero] left tabs: order write err: " + wvTabSessionErrText(e)); }
}

function ltOrderFull(): WvLtOrderTab[] {
    try { return wvLtOrderParse(Zotero.Prefs.get(LT_ORDER_PREF)); } catch (e) { return wvLtOrderParse(""); }
}

function ltRtl(el: Element): boolean {
    try { const w = el.ownerDocument && el.ownerDocument.defaultView; return !!w && w.getComputedStyle(el).direction === "rtl"; } catch (e) { return false; }
}

/** Where a drop at `x` goes: before the strip's n-th tab (n = the count: at the end), by the tabs'
 *  midpoints in reading order. */
function ltDropIndex(strip: Element, x: number): number {
    const rtl = ltRtl(strip);
    let n = 0;
    for (const b of ltButtons(strip)) {
        const r = b.getBoundingClientRect();
        const mid = (r.left + r.right) / 2;
        if (rtl ? x < mid : x > mid) n++;
    }
    return n;
}

const LT_STYLE_ID = "wv-lt-style";
const LT_KBD_KEY = "ltKbd";
const TOGGLE_ID = "wv-tb-toggle-collections-pane";
const PP_BTN_ID = "wv-pp-tb-button";
/** The Researchers button's own pref (people-toolbar.ts PREF), on by default (prefs-table.ts). */
const PP_TB_PREF = "weavero.peopleToolbarButton";
const BM_BTN_ID = "wv-bookmarks-toolbar-button";
/** TRIAL (feeds tab, 1.3.0-lefttabs.4): the Feeds tab's New Feed menu button (row 2). */
const FT_NEW_CLS = "wv-ft-newfeed";
const COLL_BAR = "[id^='zotero-collections-toolbar']";
// Zotero's New Collection and search toggle: by class on Zotero 11 (every library view), by id
// only on Zotero 10 (one pane, no class: the tools stayed drawn there in the Bookmarks tab, and
// a keyboard step found no New Collection, 1.3.0-lefttabs on 10.0.8).
const Z_NEW_COLL = "#zotero-tb-collection-add, .zotero-tb-collection-add";
const Z_COLL_MAG = "#zotero-tb-collections-search, .zotero-tb-collections-search";
/** The Collections tab's picture: Zotero's 20-px open folder (the toolbar's size; its closed
 *  folder exists at 16 px only). */
const LT_ICON_COLL = "chrome://zotero/skin/20/universal/folder-open.svg";
/** The Bookmarks tab's: Weavero's ribbon (constants.ts wvRibbonSvg; the reader's Bookmarks tab
 *  and the toolbar's Bookmarks button draw the same), its bottom half amber through
 *  `context-stroke` (the rules below set the stroke). LT_ICON_BM_16: the 16-px drawing, for the
 *  16-px head of a locked part. */
const LT_ICON_BM = "data:image/svg+xml," + encodeURIComponent(wvRibbonSvg(20, "context-fill", "context-stroke"));
const LT_ICON_BM_16 = "data:image/svg+xml," + encodeURIComponent(wvRibbonSvg(16, "context-fill", "context-stroke"));
/** The Feeds tab's: the Feeds row's own drawing in the collection tree, orange (light #FF794C,
 *  dark #ff794cd9), as Zotero themes it there (scss/components/_collection-tree.scss, svgicon():
 *  `collection-tree/16/{light|dark}/feed-library.svg`; MJT 2026-12-06, "Use the same color as in
 *  the collections pane itself"). Zotero draws it at 16 px only: shown at 16 in the 20-px box
 *  (design skill 2.3). The collections' blue stays out: it is My Library's only (MJT 2026-12-06). */
const LT_ICON_FEEDS = "chrome://zotero/skin/collection-tree/16/light/feed-library.svg";
const LT_ICON_FEEDS_DARK = "chrome://zotero/skin/collection-tree/16/dark/feed-library.svg";
/** The New Feed button's: Zotero's 20-px plus. */
const LT_ICON_PLUS = "chrome://zotero/skin/20/universal/plus.svg";
/** A failing feed's mark on the Feeds tab: Zotero's own feed-error drawing, per theme (the
 *  collection tree's, collectionTree.jsx `-error`; Zotero has no feed-library-error). */
const LT_ICON_FEED_ERR_LIGHT = "chrome://zotero/skin/collection-tree/16/light/feed-error.svg";
const LT_ICON_FEED_ERR_DARK = "chrome://zotero/skin/collection-tree/16/dark/feed-error.svg";
/** Home (optional, off by default): Firefox's home glyph (lib/home-icon.ts, MPL 2.0); Zotero has none. */
const LT_ICON_HOME = WV_HOME_ICON_16;

// Zotero's collections toolbar rule, `:is(#zotero-collections-toolbar, ...) toolbarbutton`, is
// 1,0,1; the strip's are 2,1,1. In the Bookmarks tab Zotero's own elements go with `!important`
// and a `:not(#wv-none)` (3,2,1): the search line of constants.ts makes the search wrapper
// `display: contents !important` at 2,1,1.
// The Bookmarks tab: the tabs layout's column.
const ONLY = '#zotero-collections-pane[data-wv-bm-layout="tabs"][data-wv-bmp-mode="only"]';
const FEEDS = '#zotero-collections-pane[data-wv-bmp-mode="feeds"]';
// TWO ROWS BY ROLE (MJT 2026-12-06, the header redesign, work/left-pane-header-design-2026-12-06.md:
// Q1 "Two rows by role", Q2 "After the toggle"). Row 1 is Weavero's own bar, `toolbar.wv-lt-bar`,
// inserted in the column right before Zotero's `#zotero-toolbar-collection-tree` (libraryView.js:
// the toolbar is the column's own child, so nothing of Zotero's moves): [Toggle Collections Pane]
// [Home, when shown] | [the tabs]. Nothing on it changes with the tab but the selected fill. Row 2 is
// Zotero's own toolbar, back to its one 41-px row (no wrap, no line break, no height of ours):
// the CURRENT tab's tools, its search at its end -- Zotero's New Collection ... [magnifier]
// [funnel], or the bookmarks' "+", New Folder, Sort ... [magnifier][funnel], or New Feed ...
// [magnifier]. `order` only sorts row 2's items inside that row (Zotero's elements are hidden by
// CSS where a tab does not use them, never moved). A part locked at the top (left-tabs-lock.ts) sits
// between the bar and Zotero's toolbar, so that row 2 is always right above the list it acts on.
// The bar's geometry is the stacked side navigation's (_itemPaneSidenav.scss: 4-px block padding)
// and Zotero's toolbar's (_toolbar.scss: 8-px sides, 28 x 28 buttons, `padding: 0 4px`): those
// rules key on Zotero's toolbar ids and classes, so the bar copies the values. 4 + 28 + 4 + the
// 1-px pane divider = 37 px; header 37 + 41 = 78 px (74 with the wrapped toolbar of
// 1.3.0-tablock.1). The buttons hide their empty label box, as Zotero's icon-only clicky buttons
// do (_clicky.scss): with it a 20-px icon sat 3 px off centre, a 16-px one 5 px (measured on
// 1.3.0-tablock.1, the design's P2). The selected tab is Zotero's own `[selected]` fill
// (_toolbarbutton.scss), never the main tabs' ring (MJT's latest word, 2026-12-06).
// Narrowest pane (Zotero's 200 px, a 184-px content box; computed in the design, §2.2): toggle +
// divider + 3 tabs = 121 px, with Home 149; 5 tabs fit down to the buttons' 24-px floor.
const LTB = "#zotero-collections-pane[data-wv-lt-bar]";
/** The Bookmarks button's ▾ on Zotero 11: Zotero draws its chevron as a background there, and the button's bookmark, a
 *  list-style-image, is inherited and drawn over it. Zotero 10's chevron IS the ▾'s own list-style-image: left alone. */
const LT_DROP_CSS_Z11 = `
.wv-lt-bar > toolbarbutton.wv-bm-tb-button.wv-bm-tb-row1 > .toolbarbutton-menu-dropmarker { list-style-image: none; }
`;
const LT_CSS = `
/* No height of its own: the bar carries Zotero's \`toolbar\` class (_wvLtBarBuild), whose rule gives every
   Zotero toolbar \`height: $height-toolbar !important\` (41 px, scss/components/_toolbar.scss:3-9), so row 1
   ends on the items pane's toolbar's line: 6 + 28 + 6 + the 1-px divider line, the buttons centred. It
   pinned 37 px until 1.3.0-citetab.6 (MJT 2026-12-07: "The height of the 2 toolbars is different, making
   it feel strange"). Guard: left-tabs-rows.spec.js "row 1 and the items pane's toolbar end on one line". */
#zotero-collections-pane > toolbar.wv-lt-bar { display: flex; flex: none; align-items: center; box-sizing: border-box;
    background: var(--material-sidepane); border-bottom: var(--material-panedivider); }
/* !important: the bar keeps Zotero's \`zotero-toolbar\` (its look: no native appearance, the window-drag
   value of Zotero's toolbars, their opacity in an inactive window, _toolbar.scss), and overlay.css gives
   that class \`display: inherit !important\`, which beat a plain \`display: none\` here: collapsed, the bar
   stayed drawn over the parked toggle and New Item and took their clicks (MJT 2026-12-06, citetab.1).
   Guard: collections-pane-toggle.spec.js "in the Tabs layout, collapsed". */
#zotero-collections-pane[collapsed] > toolbar.wv-lt-bar { display: none !important; }
.wv-lt-bar toolbarbutton { flex: none; width: 28px; height: 28px; padding: 0 4px; margin: 0 !important; justify-content: center;
    -moz-window-dragging: no-drag; -moz-context-properties: fill, fill-opacity, stroke, stroke-opacity; fill: currentColor; stroke: currentColor; }
.wv-lt-bar toolbarbutton > .toolbarbutton-text { display: none; }
.wv-lt-bar > .wv-lt-div { flex: none; width: 1px; height: 20px; margin-inline: 4px; background: var(--fill-quinary); }
.wv-lt-bar > toolbarbutton.wv-lt-home { list-style-image: url("${LT_ICON_HOME}"); }
.wv-lt-bar > toolbarbutton.wv-lt-home > .toolbarbutton-icon { width: 16px; height: 16px; }
.wv-lt-bar > toolbarbutton.wv-lt-home[hidden] { display: none; }
.wv-lt-bar[data-wv-lt-single] > :is(.wv-lt-div, .wv-lt-strip) { display: none; }
/* The Bookmarks menu button at row 1's end (layout "Button and Section", bm-layout-button.ts):
   Zotero's menu button box, 40 px (_toolbar.scss [type="menu"]), its 20-px icon then the 8-px ▾
   (_toolbarbutton.scss .toolbarbutton-menu-dropmarker), pushed to the end by its auto start
   margin; after the Researchers button, that one takes the auto margin. Open: Zotero's
   [open="true"] fill. */
.wv-lt-bar > toolbarbutton.wv-bm-tb-button.wv-bm-tb-row1 { width: 40px; min-width: 40px; max-width: 40px; gap: 4px;
    margin-inline-start: auto !important; }
.wv-lt-bar > #${PP_BTN_ID} ~ toolbarbutton.wv-bm-tb-button.wv-bm-tb-row1 { margin-inline-start: 0 !important; }
.wv-lt-bar > toolbarbutton.wv-bm-tb-button.wv-bm-tb-row1[open="true"] { background-color: var(--fill-quarternary); }
.wv-lt-bar > toolbarbutton.wv-bm-tb-button.wv-bm-tb-row1 > .toolbarbutton-menu-dropmarker { display: flex !important; flex: none; }
.wv-lt-strip { display: flex; flex: 0 1 auto; min-width: 0; height: 28px; align-items: center; position: relative; }
.wv-lt-bar .wv-lt-strip > toolbarbutton.wv-lt-btn { flex: 0 1 28px; width: auto; min-width: 24px; max-width: 28px; }
.wv-lt-strip > toolbarbutton.wv-lt-tab-collections { list-style-image: url("${LT_ICON_COLL}"); }
.wv-lt-strip > toolbarbutton.wv-lt-tab-bookmarks { list-style-image: url("${LT_ICON_BM}"); stroke: ${WV_AMBER_THEMED}; }
.wv-lt-strip > toolbarbutton.wv-lt-drop { outline: 2px solid var(--color-accent); outline-offset: -2px; }
/* The [Feeds] tab (MJT 2026-12-06, Q3 "Error icon only"): Zotero's 16-px feed-library drawing at 16
   px; no count, no dot (the count is in its tooltip, feeds-tab.ts); a failing feed turns it into
   Zotero's feed-error icon (collectionTree.jsx swaps a failing feed's icon to its -error twin;
   Zotero has no feed-library-error). */
.wv-lt-strip > toolbarbutton.wv-lt-tab-feeds { list-style-image: url("${LT_ICON_FEEDS}"); }
.wv-lt-strip > toolbarbutton.wv-lt-tab-feeds > .toolbarbutton-icon { width: 16px; height: 16px; }
/* Dark: the Feeds row's own dark drawing (devline 2026-12-06, LT_ICON_FEEDS_DARK; the error rule below wins). */
@media (prefers-color-scheme: dark) {
  .wv-lt-strip > toolbarbutton.wv-lt-tab-feeds { list-style-image: url("${LT_ICON_FEEDS_DARK}"); }
}
.wv-lt-strip > toolbarbutton.wv-lt-tab-feeds[data-wv-ft-error] { list-style-image: url("${LT_ICON_FEED_ERR_LIGHT}"); }
@media (prefers-color-scheme: dark) {
  .wv-lt-strip > toolbarbutton.wv-lt-tab-feeds[data-wv-ft-error] { list-style-image: url("${LT_ICON_FEED_ERR_DARK}"); }
}
/* The order (plan left-tabs-lock, step 2): the drop mark of a strip drag, Zotero's side navigation
   indicator (_itemPaneSidenav.scss .drop-indicator: 2 px, the accent, a button's 28 px); the menu's
   Move Tab Left / Right with Zotero's reorder-up icon turned (Zotero has no left / right arrow). */
.wv-lt-strip > .wv-lt-dropmark { position: absolute; top: 0; width: 2px; height: 28px; border-radius: 1px;
    background-color: var(--color-accent); pointer-events: none; z-index: 2; }
.wv-lt-strip > .wv-lt-dropmark[hidden] { display: none; }
#${LT_MENU_ID} > .wv-lt-mi-rot-l :is(.menu-icon, .menu-iconic-icon) { transform: rotate(-90deg); }
#${LT_MENU_ID} > .wv-lt-mi-rot-r :is(.menu-icon, .menu-iconic-icon) { transform: rotate(90deg); }
.wv-lt-bmtools, .wv-lt-bmtools *, .wv-lt-bmsearch, .wv-lt-bmsearch * { -moz-window-dragging: no-drag; }
${LTB}[collapsed] :is(.wv-lt-bmtools, .wv-lt-bmsearch) { visibility: hidden; }
/* Row 2, Zotero's toolbar in its one row: the current tab's tools at its start, its search at its
   end -- the magnifier, the funnel right of it (MJT 2026-12-05: "The Weavero design puts the funnel
   on the right side of the search icon"), shown in every state; the magnifier's auto start margin
   takes the room (Zotero's spacer hidden, never moved). Zotero hides the magnifier while its field
   is open and the field shrinks with the pane (libraryView.js), so the open field stays in the row. */
${LTB} #zotero-collections-toolbar > :is(${Z_NEW_COLL}):not(#wv-none) { order: 4 !important; }
${LTB} #zotero-collections-toolbar > :is(#${BM_BTN_ID}, .wv-bm-tb-button) { order: 4 !important; }
/* The OPEN collections search stays in row 2's one line (design file, Collections row: "It fits in
   the one row"; MJT on 1.3.0-tablock.2, 2026-12-06: the field took the row's start and the funnel
   wrapped to a line of its own). constants.ts's older rules give the open field a line of its own
   (wrap, height auto, the field 100% wide, 6-px insets); here they are undone: no wrap, Zotero's
   41 px, and [New Collection] ... [field][magnifier][funnel ▾] -- the field opens right before the
   magnifier, as in Zotero's own row (libraryView.js: the wrapper holds the magnifier then the
   field), up to Zotero's 180 px; the magnifier and the funnel keep their places (design s.3.1: the
   magnifier never moves; MJT 2026-12-05: the funnel right of the magnifier). In a short row the
   field gives way first (min-width 0): 237 - 3 x 28 = 153 px at a 253-px pane, 100 px at the
   narrowest (184-px content box). */
${wvRow2SearchCss(LTB, LTB + ':not([data-wv-bm-layout="tabs"][data-wv-bmp-mode="only"]):not([data-wv-bmp-mode="feeds"])')}
/* The Bookmarks tab: "+", New Folder and Sort at row 2's start, the magnifier and the funnel at its
   end; Zotero's tools hidden. The tools' box grows from a 28-px basis. The boxes are divs whose
   display rules are !important: the open collections search makes the toolbar's divs "display:
   contents !important" (constants.ts, 2,1,1). */
#zotero-collections-toolbar > div.wv-lt-bmtools.wv-lt-bmtools:not(#wv-none),
#zotero-collections-toolbar > div.wv-lt-bmsearch.wv-lt-bmsearch:not(#wv-none) { display: none !important; }
${ONLY} #zotero-collections-toolbar > div.wv-lt-bmtools.wv-lt-bmtools:not(#wv-none) {
    display: flex !important; order: 4 !important; flex: 1 1 28px; min-width: 0; align-items: center; }
${ONLY} #zotero-collections-toolbar > div.wv-lt-bmsearch.wv-lt-bmsearch:not(#wv-none) {
    display: flex !important; order: 5 !important; flex: 0 1 auto; min-width: 0; align-items: center; margin-inline-start: auto; }
${ONLY} #zotero-collections-toolbar > :is(${Z_NEW_COLL}, spacer, div:has(> :is(${Z_COLL_MAG})), .wv-cf-tb-button):not(#wv-none) {
    display: none !important; }
:is(.wv-lt-bmtools, .wv-lt-bmsearch) > .wv-bm-actions { display: flex; flex: 1 1 auto; min-width: 0; align-items: center; gap: 0; padding: 0; }
:is(.wv-lt-bmtools, .wv-lt-bmsearch) .wv-bm-iconbtn:not(.wv-bm-lib-sortbtn, .wv-bm-funnelbtn) { flex: none; }
/* Sort gives way first in a short row 2 (its label, then its picture); the funnel at row 2's end
   next (its arrow clipped first, as the collections funnel: coll-funnel.ts CF_CSS). */
.wv-lt-bmtools .wv-bm-iconbtn.wv-bm-lib-sortbtn { flex: 0 1 auto; min-width: 0; padding-inline: 0; }
.wv-lt-bmtools .wv-bm-lib-sortbtn > img { flex: none; margin-inline: 4px; }
.wv-lt-bmtools .wv-bm-lib-sortbtn.wv-active > img { margin-inline-end: 0; }
.wv-lt-bmtools .wv-bm-lib-sortbtn.wv-active > :last-child { margin-inline-end: 5px; }
.wv-lt-bmsearch .wv-bm-iconbtn.wv-bm-funnelbtn { flex: 0 1 28px; width: 28px; min-width: 20px; max-width: 28px; overflow: hidden; }
/* The Feeds tab's row 2: the New Feed menu button in New Collection's place; Zotero's New
   Collection and the collections funnel hidden (never moved). */
#zotero-collections-toolbar > toolbarbutton.${FT_NEW_CLS}.${FT_NEW_CLS}:not(#wv-none) { display: none !important; }
${FEEDS} #zotero-collections-toolbar > toolbarbutton.${FT_NEW_CLS}.${FT_NEW_CLS}:not(#wv-none) {
    display: flex !important; order: 4 !important; list-style-image: url("${LT_ICON_PLUS}");
    -moz-context-properties: fill, fill-opacity, stroke, stroke-opacity; fill: currentColor; stroke: currentColor; -moz-window-dragging: no-drag; }
${FEEDS} #zotero-collections-toolbar > :is(${Z_NEW_COLL}, .wv-cf-tb-button):not(#wv-none) { display: none !important; }
/* The Feeds tab with no feed ("No feeds yet"): feeds-tab.ts's own sheet. */
/* A locked view's part (left-tabs-lock.ts): its header shows the view's strip icon. The icon's own rule there passes the
   stroke (-moz-context-properties; it outranks this one, and without the stroke the ribbon's amber half was black). */
#zotero-collections-pane .wv-bmpane > .wv-ltk-head > image.wv-ltk-icon { list-style-image: url("${LT_ICON_BM_16}"); stroke: ${WV_AMBER_THEMED}; }
${LTK_CSS}
${LJ_CSS}
${LP_CSS}
`;

const live = (): WvLtHost | null => wvLivePlugin();

/** `colPane` on the tabs layout's Bookmarks tab. */
function ltOnBookmarks(colPane: Element): boolean {
    return colPane.getAttribute("data-wv-bmp-mode") === "only" && colPane.getAttribute("data-wv-bm-layout") === "tabs";
}

/** The toolbar buttons of a strip (its tabs). */
function ltButtons(strip: Element): HTMLElement[] {
    return (Array.from(strip.children) as HTMLElement[]).filter((c) => c.localName === "toolbarbutton");
}

/** Zotero's own name of the Feeds row ("Feeds"), the Feeds tab's name. */
function ltFeedsName(): string {
    try { return Zotero.getString("pane.collections.feedLibraries"); } catch (e) { return ""; }
}

/** The label of one of Zotero's own menu entries in `doc` (its File menu), or "". */
function ltZoteroLabel(doc: Document, id: string): string {
    try { const el = doc.getElementById(id); return el ? String(el.getAttribute("label") || "") : ""; } catch (e) { return ""; }
}

class _LeftTabsMixin {
    /** `colPane`'s strip and its Bookmarks tools box in the collections toolbar, in their
     *  place, `tab` pressed; the Researchers button out of the toolbar. A strip of another
     *  instance (its `data-wv-tag`) is built again. Returns the tools box, or null. */
    _wvLtEnsure(this: WvLtHost, win: WvLtWin, colPane: Element, tab: WvLtTab): Element | null {
        try {
            const doc = win.document;
            const bar = colPane.querySelector(COLL_BAR);
            if (!bar) return null;
            wvInjectStyle(doc, LT_STYLE_ID, LT_CSS + (((Zotero as unknown as { platformMajorVersion?: number }).platformMajorVersion || 0) >= 153 ? LT_DROP_CSS_Z11 : ""));
            const tag = this._wvWireTag();
            const sfx = String(colPane.id || "").slice("zotero-collections-pane".length);
            // The views of the strip (TRIAL, feeds tab, 1.3.0-lefttabs.4): another set, a new strip.
            const views = this._wvLtViews();
            const vkey = views.join(",");
            // Row 1, Weavero's bar (LT_CSS's head): [toggle][Home] | [the tabs], right before
            // Zotero's toolbar, a child of the column. Cached by class, rebuilt when another
            // instance's (data-wv-tag).
            const ztb = bar.parentElement;
            if (!ztb || ztb.parentElement !== colPane) return null;
            let lbar = colPane.querySelector(":scope > .wv-lt-bar");
            if (lbar && lbar.getAttribute("data-wv-tag") !== tag) { ltBarDrop(colPane, lbar); lbar = null; }
            if (!lbar) lbar = this._wvLtBarBuild(win, colPane, sfx, tag);
            // Before the parts locked at the top too (left-tabs-lock.ts puts them between this bar and
            // Zotero's toolbar; design file s.2.1, "Row 1 stays one bar, at the top"): a bar placed
            // only "right before Zotero's toolbar" went under such a part, and the lock's mount then
            // put the part back before Zotero's toolbar -- the part first, row 1 under it (tl5,
            // left-tabs-lock.spec.js, 2026-12-06).
            const firstTop = colPane.querySelector(":scope > .wv-bmpane.wv-ltk-top");
            const before = firstTop && firstTop.compareDocumentPosition(ztb) & 4 /* FOLLOWING */ ? firstTop : ztb;
            if (lbar.nextElementSibling !== before) colPane.insertBefore(lbar, before);
            if (!colPane.hasAttribute("data-wv-lt-bar")) colPane.setAttribute("data-wv-lt-bar", "true");
            // The pane toggle (pane.ts) leads the bar while the pane is open; pane.ts puts it on
            // the items toolbar while collapsed and back here after (its `home`).
            const toggle = colPane.querySelector("#" + TOGGLE_ID);
            if (toggle && !colPane.hasAttribute("collapsed")) {
                if (lbar.firstElementChild !== toggle) lbar.insertBefore(toggle, lbar.firstElementChild);
                const ts = (toggle as HTMLElement).style;
                if (ts.marginInlineEnd !== "0px") ts.marginInlineEnd = "0px";
            }
            this._wvLtHomeSync(lbar);
            let strip = lbar.querySelector(":scope > .wv-lt-strip");
            if (strip && (strip.getAttribute("data-wv-tag") !== tag || strip.getAttribute("data-wv-views") !== vkey)) { this._wvLtDropStrip(lbar, strip); strip = null; }
            let built = false;
            if (!strip) { strip = this._wvLtBuild(win, sfx, tag, views); built = true; }
            // Right after the divider, never "last": the Researchers button can end the row
            // (people-toolbar.ts, "pane-end"; MJT 2026-12-06, "Empty end of row 1").
            const ldiv = lbar.querySelector(":scope > .wv-lt-div");
            if (ldiv ? strip.previousElementSibling !== ldiv : lbar.lastElementChild !== strip) {
                if (ldiv) ldiv.after(strip);
                else lbar.appendChild(strip);
            }
            // One view only (the layout "Button and Section" with the Feeds view off; Q5 "Row 1
            // stays"): no switch -- the strip and its divider hidden by LT_CSS.
            wvSetBoolAttr(lbar, "data-wv-lt-single", views.length < 2);
            // Layout D (MJT 2026-12-07, DEC-21; left-jumps.ts): with no switch on the row 1 of the
            // layout "Button and Section", the section jumps right after the divider, the divider
            // shown again and Home gone (LJ_CSS). Q5 (a): only where row 1 is.
            const jumpsOn = views.length < 2 && this._wvBmLayoutRow1Btn();
            let jbox = lbar.querySelector(":scope > ." + LJ_BOX_CLS);
            if (jbox && jbox.getAttribute("data-wv-tag") !== tag) { jbox.remove(); jbox = null; }
            if (jumpsOn) {
                if (!jbox) jbox = wvLjBuild(win, colPane, sfx, tag);
                // After the (hidden) strip, which keeps its place right after the divider.
                if (jbox.previousElementSibling !== strip) strip.after(jbox);
                this._wvLjSync(lbar, this._wvBmpTreeOf(win, colPane) as WvLjCv | null);
            }
            else if (jbox) jbox.remove();
            wvSetBoolAttr(lbar, "data-wv-lt-jumps", jumpsOn);
            // The jumps' box holds the Bookmarks Toolbar's pins, the defaults among them (left-pins.ts).
            if (jumpsOn) this._wvTbPinSync(win, lbar);
            // The layout's Bookmarks button at row 1's end (bm-layout-button.ts; Q1 "Researchers,
            // then Bookmarks": the Researchers button goes before it, people-toolbar.ts); any other
            // layout, back in Zotero's toolbar.
            const bmBtn = colPane.querySelector("[id='" + BM_BTN_ID + sfx + "']");
            if (bmBtn) {
                if (this._wvBmLayoutRow1Btn()) {
                    if (lbar.lastElementChild !== bmBtn) lbar.appendChild(bmBtn);
                    if (!bmBtn.classList.contains("wv-bm-tb-row1")) bmBtn.classList.add("wv-bm-tb-row1");
                }
                else if (bmBtn.parentNode === lbar) ltBmBtnHome(bar, bmBtn);
            }
            // Row 2: the Bookmarks tab's tools box at its start, its search box at its end (LT_CSS
            // shows them in that tab only). Cached by class, rebuilt when another instance's.
            let tools = bar.querySelector(":scope > .wv-lt-bmtools");
            if (tools && tools.getAttribute("data-wv-tag") !== tag) { tools.remove(); tools = null; }
            if (!tools) {
                const t: HTMLElement = wvHtmlEl(doc, "div", "wv-lt-bmtools");
                t.id = "wv-lt-bmtools" + sfx;
                t.setAttribute("data-wv-tag", tag);
                tools = t;
            }
            if (bar.firstElementChild !== tools) bar.insertBefore(tools, bar.firstElementChild);
            let sbox = bar.querySelector(":scope > .wv-lt-bmsearch");
            if (sbox && sbox.getAttribute("data-wv-tag") !== tag) { sbox.remove(); sbox = null; }
            if (!sbox) {
                const s: HTMLElement = wvHtmlEl(doc, "div", "wv-lt-bmsearch");
                s.id = "wv-lt-bmsearch" + sfx;
                s.setAttribute("data-wv-tag", tag);
                sbox = s;
            }
            if (bar.lastElementChild !== sbox) bar.appendChild(sbox);
            this._wvLtNewFeed(win, bar, sfx, tag, views.includes("feeds"));
            // The Researchers button never in the strip (see the head of the file): a new strip
            // has people-toolbar.ts place it again, at row 1's end.
            if (built || strip.querySelector("#" + PP_BTN_ID)) { try { const p = live(); if (p) p._wvPpTbWire(win); } catch (e) {} }
            // A strip built again (a new order) gets the Feeds tab's count and error dot back.
            if (built && views.includes("feeds")) { try { const p = live(); if (p && typeof p._wvFtDecorate === "function") p._wvFtDecorate(win); } catch (e) {} }
            for (const b of Array.from(strip.querySelectorAll(":scope > .wv-lt-tab"))) {
                const on = b.getAttribute("data-wv-lt-tab") === tab;
                if (b.hasAttribute("selected") !== on) wvSetBoolAttr(b, "selected", on);
                const aria = on ? "true" : "false";
                if (b.getAttribute("aria-selected") !== aria) b.setAttribute("aria-selected", aria);
            }
            // Into the group from the active tab's first tool (Zotero's own map gives New
            // Collection's previous arrow nothing to do). On the view's toolbar, which outlives
            // an instance: wvListen, replaced by the next instance, removed by _wvLtRemove.
            const tb = bar.parentNode;
            if (tb) {
                wvListen(tb, LT_KBD_KEY, "keydown", (e: KeyboardEvent) => {
                    try { const p = live(); if (p) p._wvLtEnterKey(colPane, e); } catch (err) {}
                }, true, tag);
            }
            return tools;
        } catch (e) { Zotero.debug("[Weavero] left tabs: ensure err: " + wvTabSessionErrText(e)); return null; }
    }

    /** Row 1's bar for `colPane`: [Home][divider], the strip and the toggle go in by _wvLtEnsure.
     *  A right-click anywhere on it opens the bar's menu (the tab under the pointer, if any, gets
     *  its lock and move entries). Listeners on its own elements only, which go with it. */
    _wvLtBarBuild(this: WvLtHost, win: WvLtWin, colPane: Element, sfx: string, tag: string): Element {
        const doc = win.document;
        const lbar = doc.createXULElement("toolbar");
        lbar.id = "wv-lt-bar" + sfx;
        // Zotero's `toolbar` too: its height, margin and padding (LT_CSS's head; MJT 2026-12-07).
        lbar.className = "zotero-toolbar toolbar wv-lt-bar";
        lbar.setAttribute("role", "toolbar");
        lbar.setAttribute("data-wv-tag", tag);
        const home = doc.createXULElement("toolbarbutton");
        home.id = "wv-lt-home" + sfx;
        home.className = "zotero-tb-button wv-lt-home";
        home.setAttribute("tabindex", "-1");
        const name = wvStr("weavero-lt-home");
        home.setAttribute("tooltiptext", name);
        home.setAttribute("aria-label", name);
        home.addEventListener("command", () => {
            try { const p = live(); if (p) p._wvLtGoHome(win, colPane, home); } catch (e) {}
        });
        lbar.appendChild(home);
        const div = wvHtmlEl(doc, "div", "wv-lt-div", undefined, lbar);
        div.setAttribute("aria-hidden", "true");
        lbar.addEventListener("contextmenu", (ev: Event) => {
            try {
                const t = ev.target as Element | null;
                const p = live();
                if (!p) return;
                // A pin is a bookmark: its own menu (left-pins.ts), the defaults' included.
                const pin = t && typeof t.closest === "function" ? t.closest(".wv-lt-pin") : null;
                if (pin) { p._wvTbPinMenu(win, pin, ev as MouseEvent); return; }
                const b = t && typeof t.closest === "function" ? t.closest(".wv-lt-tab, .wv-lt-jump") : null;
                p._wvLtMenuOpen(win, b || lbar, ev as MouseEvent);
            } catch (e) {}
        });
        // A drop on row 1 pins, or moves a pin before the one it lands on (left-pins.ts checks the row and
        // the data).
        lbar.addEventListener("dragover", (ev: Event) => {
            try { const p = live(); if (p) p._wvTbPinDragOver(ev as DragEvent); } catch (e) {}
        });
        lbar.addEventListener("drop", (ev: Event) => {
            try {
                const p = live();
                if (!p || !p._wvTbPinDragOver(ev as DragEvent)) return;
                ev.stopPropagation();
                p._wvTbPinDrop(ev as DragEvent).catch(() => {});
            } catch (e) {}
        });
        return lbar;
    }

    /** Home shown or not (`weavero.leftBar.home`, off by default; the bar's menu writes it). */
    _wvLtHomeSync(lbar: Element) {
        try {
            const home = lbar.querySelector(":scope > .wv-lt-home");
            if (!home) return;
            let on = false;
            try { on = Zotero.Prefs.get(LT_HOME_PREF) === true; } catch (e) {}
            if (home.hasAttribute("hidden") === on) wvSetBoolAttr(home, "hidden", !on);
        } catch (e) {}
    }

    /** Home: this library view's Collections tab, My Library selected, the tree at its top (the
     *  design's §2.4; Zotero's collectionTree.jsx selectLibrary). It writes no library data. */
    _wvLtGoHome(this: WvLtHost, win: WvLtWin, colPane: Element, node: Element) {
        try {
            this._wvBmpSetTab(win, "collections", node);
            const cv = this._wvBmpTreeOf(win, colPane);
            if (!cv || typeof cv.selectLibrary !== "function") return;
            Promise.resolve(cv.selectLibrary(Zotero.Libraries.userLibraryID)).then(() => {
                try { if (cv.tree && typeof cv.tree.scrollToRow === "function") cv.tree.scrollToRow(0); } catch (e) {}
            }).catch(() => {});
        } catch (e) { Zotero.debug("[Weavero] left tabs: home err: " + wvTabSessionErrText(e)); }
    }

    /** A strip: [Collections][Bookmarks][Feeds], the views that are on. Listeners on
     *  its own elements only, which go with it. */
    _wvLtBuild(this: WvLtHost, win: WvLtWin, sfx: string, tag: string, views: WvLtTab[]): Element {
        const doc = win.document;
        const strip = doc.createXULElement("hbox");
        strip.id = "wv-lt-strip" + sfx;
        strip.className = "wv-lt-strip";
        strip.setAttribute("align", "center");
        strip.setAttribute("role", "tablist");
        strip.setAttribute("data-wv-tag", tag);
        strip.setAttribute("data-wv-views", views.join(","));
        strip.setAttribute("data-wv-n", String(views.length));
        for (const tab of views) {
            const b = doc.createXULElement("toolbarbutton");
            b.id = "wv-lt-tab-" + tab + sfx;
            b.className = "zotero-tb-button wv-lt-btn wv-lt-tab wv-lt-tab-" + tab;
            b.setAttribute("tabindex", "-1");
            b.setAttribute("role", "tab");
            b.setAttribute("aria-selected", "false");
            b.setAttribute("data-wv-lt-tab", tab);
            // The Feeds tab's name is Zotero's own ("Feeds", the Feeds row's).
            const name = tab === "bookmarks" ? wvStr("weavero-bm-title") : tab === "feeds" ? ltFeedsName() : wvStr("weavero-lt-tab-collections");
            b.setAttribute("tooltiptext", name);
            b.setAttribute("aria-label", name);
            b.addEventListener("command", () => {
                // The strip's own library view (TRIAL, per library tab, 1.3.0-lefttabs.5).
                try { const p = live(); if (p) p._wvBmpSetTab(win, tab, b); } catch (e) {}
            });
            if (tab === "bookmarks") this._wvLtWireDrop(b);
            // The order (plan left-tabs-lock, step 2): a right-click opens Move Tab Left / Right /
            // Reset Tab Order (itemPaneSidenav.js handleButtonContextMenu); a drag along the strip
            // reorders (its handleButtonDragStart: the button's own type).
            b.setAttribute("draggable", "true");
            // (The right-click: the bar's listener, which finds the tab under the pointer.)
            b.addEventListener("dragstart", (ev: Event) => {
                try {
                    const dt = (ev as DragEvent).dataTransfer;
                    LT_DRAGGING.set(win, tab);
                    if (dt) { dt.setData(LT_DRAG, tab); dt.effectAllowed = "move"; }
                } catch (e) {}
            });
            b.addEventListener("dragend", () => {
                LT_DRAGGING.delete(win);
                try { const m = strip.querySelector(":scope > .wv-lt-dropmark"); if (m) wvSetBoolAttr(m, "hidden", true); } catch (e) {}
            });
            strip.appendChild(b);
        }
        strip.addEventListener("dragover", (ev: Event) => {
            try { const p = live(); if (p) p._wvLtDragOver(win, strip, ev as DragEvent); } catch (e) {}
        });
        strip.addEventListener("drop", (ev: Event) => {
            try { const p = live(); if (p) p._wvLtDrop(win, strip, ev as DragEvent); } catch (e) {}
        });
        strip.addEventListener("dragleave", (ev: Event) => {
            // Only when the pointer leaves the strip, not when it crosses from one button to the next.
            const rel = (ev as DragEvent).relatedTarget as Node | null;
            if (rel && strip.contains(rel)) return;
            try { const m = strip.querySelector(":scope > .wv-lt-dropmark"); if (m) wvSetBoolAttr(m, "hidden", true); } catch (e) {}
        });
        // No end gap: the last tab is the strip's end, on the toolbar's content edge (LT_CSS, "row
        // 1's edges"; MJT 2026-12-05, "better aligned to the top right").
        strip.addEventListener("keydown", (e: Event) => {
            try { const p = live(); if (p) p._wvLtKey(win, strip, e as KeyboardEvent); } catch (err) {}
        });
        return strip;
    }

    /** The Feeds tab's New Feed menu button on `bar` (row 2, shown by the sheet in the Feeds tab
     *  only), or none when `on` is false. Its menu is Zotero's File > New Feed: the labels read
     *  from Zotero's own entries at each opening (`#menu_feedAddMenu`, `#menu_feedAddFromURL`,
     *  `#menu_feedAddFromOPML`, zoteroPane.xhtml), the commands Zotero's (newFeedFromURL,
     *  importFeedsFromOPML). Cached by class, rebuilt when another instance's. TRIAL (feeds tab,
     *  1.3.0-lefttabs.4). */
    _wvLtNewFeed(this: WvLtHost, win: WvLtWin, bar: Element, sfx: string, tag: string, on: boolean) {
        try {
            let btn = bar.querySelector(":scope > ." + FT_NEW_CLS);
            if (btn && (!on || btn.getAttribute("data-wv-tag") !== tag)) { btn.remove(); btn = null; }
            if (!on) return;
            const doc = win.document;
            if (!btn) {
                const b = doc.createXULElement("toolbarbutton");
                b.id = "wv-ft-newfeed" + sfx;
                b.className = "zotero-tb-button " + FT_NEW_CLS;
                b.setAttribute("type", "menu");
                b.setAttribute("data-wv-tag", tag);
                const name = ltZoteroLabel(doc, "menu_feedAddMenu");
                if (name) { b.setAttribute("tooltiptext", name); b.setAttribute("aria-label", name); }
                const pop = doc.createXULElement("menupopup");
                pop.id = "wv-ft-newfeed-menu" + sfx;
                pop.addEventListener("popupshowing", (ev: Event) => {
                    if (ev.target !== pop) return;
                    try {
                        while (pop.firstChild) pop.firstChild.remove();
                        const entry = (zid: string, run: () => void) => {
                            const label = ltZoteroLabel(doc, zid);
                            if (!label) return;
                            const mi = doc.createXULElement("menuitem");
                            mi.id = "wv-ft-" + zid + sfx;
                            mi.setAttribute("label", label);
                            mi.addEventListener("command", () => { try { run(); } catch (e) {} });
                            pop.appendChild(mi);
                        };
                        entry("menu_feedAddFromURL", () => { const zp = win.ZoteroPane; if (zp && typeof zp.newFeedFromURL === "function") zp.newFeedFromURL(); });
                        entry("menu_feedAddFromOPML", () => { const zp = win.ZoteroPane; if (zp && typeof zp.importFeedsFromOPML === "function") zp.importFeedsFromOPML(); });
                    } catch (e) {}
                });
                b.appendChild(pop);
                btn = b;
            }
            // In the DOM after the Bookmarks tools (the sheet's `order` places it on row 2).
            const tools = bar.querySelector(":scope > .wv-lt-bmtools");
            if (tools && btn.previousElementSibling !== tools) tools.after(btn);
            else if (!tools && btn.parentNode !== bar) bar.appendChild(btn);
        } catch (e) { Zotero.debug("[Weavero] left tabs: new feed err: " + wvTabSessionErrText(e)); }
    }

    /** The Bookmarks tab takes Zotero objects dropped on it: bookmarked (bookmarks.ts
     *  _bmDropAdd), as on the dropdown button. */
    _wvLtWireDrop(b: Element) {
        const has = (dt: DataTransfer | null) => {
            try {
                const t = Array.from((dt && dt.types) || []).map(String);
                return t.includes("zotero/item") || t.includes("zotero/collection") || t.includes("zotero/search") || t.includes("weavero/library");
            } catch (e) { return false; }
        };
        b.addEventListener("dragover", (ev: Event) => {
            const e = ev as DragEvent;
            if (!e.dataTransfer || !has(e.dataTransfer)) return;
            e.preventDefault();
            try { e.dataTransfer.dropEffect = "copy"; } catch (err) {}
            b.classList.add("wv-lt-drop");
        });
        b.addEventListener("dragleave", () => { b.classList.remove("wv-lt-drop"); });
        b.addEventListener("drop", (ev: Event) => {
            const e = ev as DragEvent, dt = e.dataTransfer;
            b.classList.remove("wv-lt-drop");
            if (!dt || !has(dt)) return;
            e.preventDefault();
            // Read now: a drop's data is gone after an await.
            const get = (t: string) => { try { return dt.getData(t) || ""; } catch (err) { return ""; } };
            const p = live();
            if (p) p._bmDropAdd(get("zotero/item"), get("zotero/collection"), get("zotero/search"), get("weavero/library"));
        });
    }

    // ---- the order (plan work/left-tabs-lock-plan-2026-12-06.md, step 2) ----

    /** `tab` one step along the strip (-1: towards its start). The pref's observer
     *  (bookmarks-pane.ts) rebuilds every window's strip. */
    _wvLtMoveTab(this: WvLtHost, _win: WvLtWin, tab: string, delta: -1 | 1) {
        ltOrderWrite(wvLtOrderMove(ltOrderFull(), this._wvLtViews(), tab, delta));
    }

    _wvLtResetOrder() {
        try { Zotero.Prefs.clear(LT_ORDER_PREF); } catch (e) {}
    }

    /** The window's strip menu (one for every strip of the window, in its popup host), built
     *  again when another instance's; its entries are made at each opening (_wvLtMenuFill). */
    _wvLtMenu(this: WvLtHost, win: WvLtWin): WvLtPopup | null {
        try {
            const doc = win.document;
            const tag = this._wvWireTag();
            let pop = doc.getElementById(LT_MENU_ID) as unknown as WvLtPopup | null;
            if (pop && pop.getAttribute("data-wv-tag") !== tag) { pop.remove(); pop = null; }
            if (!pop) {
                const p = doc.createXULElement("menupopup") as unknown as WvLtPopup;
                p.id = LT_MENU_ID;
                p.setAttribute("data-wv-tag", tag);
                p.addEventListener("popupshowing", (ev: Event) => {
                    if (ev.target !== p) return;
                    try { const lp = live(); if (lp) lp._wvLtMenuFill(win, p); } catch (e) {}
                });
                p.addEventListener("popuphidden", (ev: Event) => { if (ev.target === p) { LT_MENU_TAB.delete(win); LT_MENU_JUMP.delete(win); } });
                wvPopupHost(doc).appendChild(p);
                pop = p;
            }
            return pop;
        } catch (e) { Zotero.debug("[Weavero] left tabs: menu err: " + wvTabSessionErrText(e)); return null; }
    }

    /** A right-click on a strip button (or the menu key on it): its menu. */
    _wvLtMenuOpen(this: WvLtHost, win: WvLtWin, b: Element, e: MouseEvent) {
        const tab = b.getAttribute("data-wv-lt-tab") || "";
        e.preventDefault();
        e.stopPropagation();
        const pop = this._wvLtMenu(win);
        if (!pop) return;
        LT_MENU_TAB.set(win, tab);
        const lbar = b.closest(".wv-lt-bar");
        // Row 1 with the jumps, or -- the Bookmarks Toolbar hidden -- the row left, Zotero's collections toolbar
        // (bm-layouts.ts; MJT 2026-12-07 ~17:4x-17:5x, "Row 1's menu (Recommended)"): the same menu for both.
        let hiddenCol: Element | null = null;
        if (!lbar) {
            try { if (this._wvBmToolbarHidden()) hiddenCol = b.closest("[id^='zotero-collections-pane']"); } catch (e) {}
        }
        LT_MENU_JUMP.set(win, {
            section: wvLjSectionOf(b),
            colPane: lbar && lbar.hasAttribute("data-wv-lt-jumps") ? lbar.parentElement : hiddenCol,
        });
        if (e.screenX || e.screenY) pop.openPopupAtScreen(e.screenX, e.screenY, true);
        else pop.openPopup(b, "after_start", 0, 0, true, false);
    }

    /** The entries for the tab the menu was opened on: Move Tab Left / Move Tab Right / Reset Tab
     *  Order, each hidden where it does nothing (Zotero's side navigation menu,
     *  itemPaneSidenav.js handleButtonContextMenu). "Left" is the screen's: towards the strip's
     *  end in a right-to-left locale. The Lock entries come first (plan step 3, left-tabs-lock.ts). */
    _wvLtMenuFill(this: WvLtHost, win: WvLtWin, pop: Element) {
        try {
            const doc = win.document;
            while (pop.firstChild) pop.firstChild.remove();
            const tab = LT_MENU_TAB.get(win) || "";
            const views: string[] = this._wvLtViews();
            const i = views.indexOf(tab);
            const strip = doc.querySelector(".wv-lt-strip");
            const rtl = strip ? ltRtl(strip) : false;
            const leftD: -1 | 1 = rtl ? 1 : -1;
            const rightD: -1 | 1 = rtl ? -1 : 1;
            const canMove = (d: number) => i >= 0 && i + d >= 0 && i + d < views.length;
            // Layout D: the jump entries at the head (left-jumps.ts; plan §4, one menu for row 1).
            const jm = LT_MENU_JUMP.get(win);
            const jumps = !!(jm && jm.colPane) && this._wvLjMenuEntries(win, pop, jm ? jm.colPane : null, jm ? jm.section : null);
            // The locks first (left-tabs-lock.ts; plan step 3), as the item pane's side navigation menu.
            this._wvLtkMenuEntries(win, pop, tab);
            const entry = (key: string, l10n: string, cls: string, run: () => void, hidden: boolean) => {
                const mi = wvMenuItem(doc, { l10n: { id: l10n }, cls, onCommand: () => run() }, pop);
                mi.id = "wv-lt-mi-" + key;
                wvSetBoolAttr(mi, "hidden", hidden);
            };
            entry("left", "weavero-lt-menu-move-left", "menuitem-iconic zotero-menuitem-reorder-up wv-lt-mi-rot-l",
                () => { const p = live(); if (p) p._wvLtMoveTab(win, tab, leftD); }, !canMove(leftD));
            entry("right", "weavero-lt-menu-move-right", "menuitem-iconic zotero-menuitem-reorder-up wv-lt-mi-rot-r",
                () => { const p = live(); if (p) p._wvLtMoveTab(win, tab, rightD); }, !canMove(rightD));
            entry("reset", "weavero-lt-menu-reset", "menuitem-iconic zotero-menuitem-reorder-reset",
                () => { const p = live(); if (p) p._wvLtResetOrder(); }, !tab || wvLtOrderIsDefault(ltOrderFull()));
            // The Feeds tab: the relevance switches, as on Zotero's Feeds row (feeds.ts; DEC-48 Q5 "S-E", SE1).
            if (tab === "feeds" && typeof this._wvFdMenuFill === "function") {
                try { this._wvFdMenuFill(doc, pop); } catch (e) {}
            }
            // Group 3 (MJT 2026-12-06, Q4 "Menu + a line in Settings"): what the bar shows, as
            // checkboxes named by the item (Zotero's column picker, itemTree.jsx). Collections is
            // never listed (as Zotero's Title column), nor Bookmarks (it follows the layout). The
            // lock and move entries come first: they are about the clicked tab, these about the
            // whole bar (Zotero's side navigation puts Pin, then Move: itemPaneSidenav.js).
            const sep = doc.createXULElement("menuseparator");
            sep.id = "wv-lt-mi-showsep";
            wvSetBoolAttr(sep, "hidden", !tab);
            pop.appendChild(sep);
            const check = (key: string, spec: { l10n?: { id: string }; label?: string }, on: boolean, run: (on: boolean) => void) => {
                const mi = wvMenuItem(doc, Object.assign({ onCommand: () => run(!on) }, spec), pop);
                mi.id = "wv-lt-mi-" + key;
                mi.setAttribute("type", "checkbox");
                wvSetBoolAttr(mi, "checked", on);
            };
            // Not in layout D: Home is the My Library jump's place there, and the Feeds tab is a
            // Settings option only (MJT 2026-12-07, DEC-21: the tabs "only as a Settings option").
            if (!jumps) {
                let homeOn = false;
                try { homeOn = Zotero.Prefs.get(LT_HOME_PREF) === true; } catch (e) {}
                check("show-home", { l10n: { id: "weavero-lt-menu-show-home" } }, homeOn, (on) => { try { Zotero.Prefs.set(LT_HOME_PREF, on); } catch (e) {} });
                let feedsOn = false;
                try { feedsOn = Zotero.Prefs.get(LT_FEEDS_PREF) === true; } catch (e) {}
                // The user's choice, as Settings' box stores it (prefs-table.ts `choice`, branch
                // feedschoice): kept apart, so a restart in another layout keeps it. A plain write
                // of the pref was lost at a restart made where it equals the default.
                check("show-feeds", { label: ltFeedsName() }, feedsOn, (on) => {
                    try {
                        const p = wvLivePlugin() as { _wvPrefChoiceSet?: (k: string, on: boolean) => void } | null;
                        if (p && typeof p._wvPrefChoiceSet === "function") p._wvPrefChoiceSet("leftTabFeeds", on);
                        else Zotero.Prefs.set(LT_FEEDS_PREF, on);
                    }
                    catch (e) {}
                });
            }
            // The layout "Button and Section": its section's locks, this window's (left-tabs-lock.ts; citetab.14,
            // DEC-21 amended 2026-12-07 21:3x: Lock at Top / Lock at Bottom / Unlock replace "Bookmarks Section").
            if (this._wvBmLayoutRow1Btn()) {
                try { this._wvLtkSecMenuEntries(win, pop); } catch (e) {}
            }
            // Layout D: the Bookmarks Toolbar's defaults put back where the user removed them (MJT 2026-12-07
            // ~14:50, Q2), as Firefox's "Restore Default Bookmarks"; the user's pins are left alone.
            if (jumps) {
                const mi = wvMenuItem(doc, { l10n: { id: "weavero-lt-menu-restore-default-bookmarks" },
                    onCommand: () => { const p = live(); if (p) p._wvTbPinRestoreDefaults().catch(() => {}); } }, pop);
                mi.id = "wv-lt-mi-bm-restore-defaults";
                // Greyed out while nothing is missing (MJT 2026-12-07 ~17:35, "Greyed out (Recommended)").
                let allIn = false;
                try { allIn = this._wvTbPinDefaultsIn(); } catch (e) {}
                wvSetBoolAttr(mi, "disabled", allIn);
                // The Bookmarks Toolbar, a check entry (MJT 2026-12-07 ~17:4x-17:5x, "Row 1's menu (Recommended)",
                // Firefox's View > Toolbars): checked on row 1, unchecked on the row left when it is hidden. One
                // setting for every window; off, the v1.2.5 look (bm-layouts.ts), where the Bookmarks button's
                // right-click and the toolbar's empty part open this menu; the Settings checkbox brings it back too.
                // This menu is its only menu entry: the ▾ dropdown carries the bookmarks only (MJT 2026-12-10 17:36).
                let tbOn = true;
                try { tbOn = !this._wvBmToolbarHidden(); } catch (e) {}
                check("bm-toolbar", { l10n: { id: "weavero-lt-menu-bookmarks-toolbar" } }, tbOn,
                    (on) => { try { Zotero.Prefs.set(LT_TOOLBAR_SHOWN_PREF, on); } catch (e) {} });
            }
            // The Researchers button, a check entry next to "Bookmarks Toolbar" (MJT 2026-12-07 ~17:5x, "I want to put
            // the researchers icon here. With option to hide it also." -- "Row 1 end, trial ends (Recommended)"): its
            // own pref, every window, live (people.ts); only while the Researchers feature is on.
            let ppFeature = false;
            try { ppFeature = this._wvPeopleOn(); } catch (e) {}
            if (ppFeature) {
                let ppOn = false;
                try { ppOn = Zotero.Prefs.get(PP_TB_PREF) !== false; } catch (e) {}
                check("researchers-button", { l10n: { id: "weavero-lt-menu-researchers-button" } }, ppOn,
                    (on) => { try { Zotero.Prefs.set(PP_TB_PREF, on); } catch (e) {} });
            }
            // The Suggested button, the same (suggested-toolbar.ts, 2026-12-26).
            if (this._wvSgOn()) check("suggested-button", { l10n: { id: "weavero-lt-menu-suggested-button" } }, this._wvSgTbOn(), (on) => { Zotero.Prefs.set("weavero.suggestedToolbarButton", on); });
        } catch (e) { Zotero.debug("[Weavero] left tabs: menu fill err: " + wvTabSessionErrText(e)); }
    }

    /** A strip tab dragged over the strip: the drop mark at the place it would go (Zotero's side
     *  navigation's 2-px accent indicator, _itemPaneSidenav.scss .drop-indicator); none, and no
     *  drop, on its own place. Anything else (Zotero objects for the Bookmarks tab) is not ours. */
    _wvLtDragOver(this: WvLtHost, win: WvLtWin, strip: Element, e: DragEvent) {
        const tab = LT_DRAGGING.get(win);
        if (!tab) return;
        const types = Array.from((e.dataTransfer && e.dataTransfer.types) || []).map(String);
        if (types.some((t) => t.indexOf("zotero/") === 0)) return;
        e.preventDefault();
        e.stopPropagation();
        const btns = ltButtons(strip);
        const idx = ltDropIndex(strip, e.clientX);
        const own = btns.findIndex((b) => b.getAttribute("data-wv-lt-tab") === tab);
        let mark = strip.querySelector(":scope > .wv-lt-dropmark") as HTMLElement | null;
        if (own < 0 || idx === own || idx === own + 1) {
            try { if (e.dataTransfer) e.dataTransfer.dropEffect = "none"; } catch (err) {}
            if (mark) wvSetBoolAttr(mark, "hidden", true);
            return;
        }
        try { if (e.dataTransfer) e.dataTransfer.dropEffect = "move"; } catch (err) {}
        if (!mark) { mark = wvHtmlEl(win.document, "div", "wv-lt-dropmark", undefined, strip) as HTMLElement; mark.setAttribute("aria-hidden", "true"); }
        const rtl = ltRtl(strip);
        const sr = strip.getBoundingClientRect();
        const at = idx < btns.length ? btns[idx].getBoundingClientRect() : btns[btns.length - 1].getBoundingClientRect();
        const edge = idx < btns.length ? (rtl ? at.right : at.left) : (rtl ? at.left : at.right);
        mark.style.left = Math.round(edge - sr.left - 1) + "px";
        wvSetBoolAttr(mark, "hidden", false);
    }

    _wvLtDrop(this: WvLtHost, win: WvLtWin, strip: Element, e: DragEvent) {
        const tab = LT_DRAGGING.get(win);
        const mark = strip.querySelector(":scope > .wv-lt-dropmark");
        if (mark) wvSetBoolAttr(mark, "hidden", true);
        if (!tab) return;
        const types = Array.from((e.dataTransfer && e.dataTransfer.types) || []).map(String);
        if (types.some((t) => t.indexOf("zotero/") === 0)) return;
        e.preventDefault();
        e.stopPropagation();
        LT_DRAGGING.delete(win);
        const views = ltButtons(strip).map((b) => String(b.getAttribute("data-wv-lt-tab") || ""));
        ltOrderWrite(wvLtOrderPlace(ltOrderFull(), views, tab, ltDropIndex(strip, e.clientX)));
    }

    /** The Bookmarks tools box of `colPane`'s toolbar ("+", New Folder, Sort: row 2), or null. */
    _wvLtTools(colPane: Element): Element | null {
        try { return colPane.querySelector(COLL_BAR + " > .wv-lt-bmtools"); } catch (e) { return null; }
    }

    /** The Bookmarks tab's search box of `colPane`'s toolbar (the magnifier and the funnel, at
     *  row 1's end), or null. TRIAL (bookmarks layouts, 1.3.0-lefttabs.3). */
    _wvLtSearchBox(colPane: Element): Element | null {
        try { return colPane.querySelector(COLL_BAR + " > .wv-lt-bmsearch"); } catch (e) { return null; }
    }

    /** The first tool of the active tab: Zotero's New Collection, or the Bookmarks tools' first. */
    _wvLtFirstTool(this: WvLtHost, colPane: Element): HTMLElement | null {
        try {
            if (ltOnBookmarks(colPane)) {
                const t = this._wvLtTools(colPane);
                return t ? t.querySelector<HTMLElement>("button") : null;
            }
            if (colPane.getAttribute("data-wv-bmp-mode") === "feeds") return colPane.querySelector<HTMLElement>(COLL_BAR + " > ." + FT_NEW_CLS);
            return colPane.querySelector<HTMLElement>(COLL_BAR + " > :is(" + Z_NEW_COLL + ")");
        } catch (e) { return null; }
    }

    /** A key on the strip (see the head of the file). */
    _wvLtKey(this: WvLtHost, win: WvLtWin, strip: Element, e: KeyboardEvent) {
        const btns = ltButtons(strip);
        const i = btns.indexOf(e.target as HTMLElement);
        if (i < 0 || e.altKey || wvAccelAny(e)) return;
        const colPane = strip.closest("[id^='zotero-collections-pane']");
        const go = (el: HTMLElement | null) => { e.preventDefault(); e.stopPropagation(); try { if (el) el.focus(); } catch (err) {} };
        if (e.key === Zotero.arrowNextKey) {
            if (i < btns.length - 1) go(btns[i + 1]);
            else go(colPane ? this._wvLtFirstTool(colPane) : null);
        }
        else if (e.key === Zotero.arrowPreviousKey) go(i > 0 ? btns[i - 1] : null);
        else if (e.key === "Home") go(btns[0]);
        else if (e.key === "End") go(btns[btns.length - 1]);
        else if ((e.key === "Enter" || e.key === " ") && btns[i].classList.contains("wv-lt-tab")) {
            e.preventDefault(); e.stopPropagation();
            // N-way (TRIAL, feeds tab, 1.3.0-lefttabs.4): the button's view, checked by _wvBmpSetTab.
            this._wvBmpSetTab(win, (btns[i].getAttribute("data-wv-lt-tab") || "collections") as WvLtTab, btns[i]);
        }
        else if (e.key === "Tab" && !e.shiftKey) {
            // As from New Collection: the active tab's search (Zotero's, or the bookmarks').
            e.preventDefault(); e.stopPropagation();
            if (colPane && ltOnBookmarks(colPane)) this._wvLtSearch(win, colPane);
            else {
                const s = colPane ? colPane.querySelector<HTMLElement>(COLL_BAR + " :is(" + Z_COLL_MAG + ")") : null;
                try { if (s) s.click(); } catch (err) {}
            }
        }
        else if (e.key === "Tab" && e.shiftKey) go(win.document.getElementById("zotero-tb-sync"));
    }

    /** The previous arrow on the active tab's first tool: the strip's active tab. */
    _wvLtEnterKey(this: WvLtHost, colPane: Element, e: KeyboardEvent) {
        if (e.key !== Zotero.arrowPreviousKey || e.altKey || wvAccelAny(e) || e.shiftKey) return;
        const first = this._wvLtFirstTool(colPane);
        if (!first || e.target !== first) return;
        const sel = colPane.querySelector<HTMLElement>(".wv-lt-strip > .wv-lt-tab[selected]");
        if (!sel) return;
        e.preventDefault();
        e.stopPropagation();
        try { sel.focus(); } catch (err) {}
    }

    /** Ctrl/Cmd+F in the Bookmarks tab (pane.ts), Tab from the strip: the bookmarks search
     *  row opened (or kept) and its field focused. True when done. */
    _wvLtSearch(this: WvLtHost, win: WvLtWin, colPane: Element): boolean {
        try {
            if (!this._wvBmpOn() || !ltOnBookmarks(colPane)) return false;
            const fs = this._wvBmpFs(win);
            if (!fs.searchOpen) { fs.searchOpen = true; this._wvBmpRender(win, false, true); }
            const f = colPane.querySelector<HTMLInputElement>(":scope > .wv-bmpane > .wv-bmp-tools .wv-bm-search-input");
            if (!f) return false;
            f.focus();
            try { f.select(); } catch (e) {}
            return true;
        } catch (e) { Zotero.debug("[Weavero] left tabs: search err: " + wvTabSessionErrText(e)); return false; }
    }

    /** A strip out of `bar`. (The Researchers button comes back without the tabs through
     *  bookmarks-pane.ts `_wvBmpWire`, which wires it again after taking the tabs away.) */
    _wvLtDropStrip(_bar: Element, strip: Element) {
        try { strip.remove(); } catch (e) {}
    }

    /** `colPane` without its strip: the strip, the tool boxes, the line break, the New Feed button,
     *  the keyboard listener on its toolbar (a layout's unmount, bm-layouts.ts: the other
     *  columns of the window keep theirs). The sheet stays (`_wvLtRemove`). */
    _wvLtRemoveCol(colPane: Element) {
        try {
            const bar = colPane.querySelector(COLL_BAR);
            if (!bar) return;
            for (const t of Array.from(bar.querySelectorAll(":scope > :is(.wv-lt-bmtools, .wv-lt-bmsearch, ." + FT_NEW_CLS + ")"))) { try { t.remove(); } catch (e) {} }
            for (const lb of Array.from(colPane.querySelectorAll(":scope > .wv-lt-bar"))) ltBarDrop(colPane, lb);
            try { if (bar.parentNode) wvUnlisten(bar.parentNode, LT_KBD_KEY); } catch (e) {}
        } catch (e) { Zotero.debug("[Weavero] left tabs: remove col err: " + wvTabSessionErrText(e)); }
    }

    /** `win` without the tabs: every view's strip and tools box, the keyboard listener, the
     *  sheet. */
    _wvLtRemove(this: WvLtHost, win: WvLtWin) {
        try {
            const doc = win && win.document;
            if (!doc) return;
            const bars: Element[] = wvViewEls(doc, "zotero-collections-toolbar");
            for (const bar of bars) {
                if (!bar) continue;
                for (const t of Array.from(bar.querySelectorAll(":scope > :is(.wv-lt-bmtools, .wv-lt-bmsearch, ." + FT_NEW_CLS + ")"))) { try { t.remove(); } catch (e) {} }
                const colPane = bar.closest("[id^='zotero-collections-pane']");
                if (colPane) for (const lb of Array.from(colPane.querySelectorAll(":scope > .wv-lt-bar"))) ltBarDrop(colPane, lb);
                try { if (bar.parentNode) wvUnlisten(bar.parentNode, LT_KBD_KEY); } catch (e) {}
            }
            // A view the list no longer reaches (a closed library tab's).
            for (const lb of Array.from(doc.querySelectorAll(".wv-lt-bar"))) { const c = lb.parentElement; if (c) ltBarDrop(c, lb); else lb.remove(); }
            for (const el of Array.from(doc.querySelectorAll(".wv-lt-strip, .wv-lt-bmtools, .wv-lt-bmsearch, ." + FT_NEW_CLS))) { try { el.remove(); } catch (e) {} }
            try { const m = doc.getElementById(LT_MENU_ID); if (m) m.remove(); } catch (e) {}
            try { this._wvLtkRemoveWin(win); } catch (e) {}
            wvRemoveStyle(doc, LT_STYLE_ID);
        } catch (e) { Zotero.debug("[Weavero] left tabs: remove err: " + wvTabSessionErrText(e)); }
    }
}

const _ltDescriptors = Object.getOwnPropertyDescriptors(_LeftTabsMixin.prototype);
delete (_ltDescriptors as { constructor?: unknown }).constructor;
export const leftTabsMethods = _ltDescriptors;
