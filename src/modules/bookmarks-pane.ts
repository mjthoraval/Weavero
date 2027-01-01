// Module: bookmarks-pane -- the bookmarks list of the collections column, SHARED by every bookmarks
// layout (bm-layouts.ts, a trial switched in Settings, MJT 2026-12-05: the tabs' Bookmarks tab, the
// other layouts' hosts). The layout builds its own parts (a header, a
// splitter, a strip...) and asks here for the list host (`_wvBmpEnsure`), the column's mode
// (`_wvBmpSetMode`) and its slice of the window's state (`_wvBmpLayoutState`); this file draws the
// rows, the tools where the layout says (its toolsBox / row2Box), the marks and "Now showing".
//
// MJT 2026-11-27 ("All ok. You can go."; work/collections-organization-2026-11-27.md,
// recommendation 2): the bookmarks (bookmarks.ts, ONE tree in <data dir>/weavero/bookmarks.json)
// shown where they are used, in the collections column. Until the left-pane tabs (MJT
// 2026-11-29, work/bookmarks-tabs-plan-2026-11-29.md, approved) a pane of its own above the
// tree, with a splitter, a fold twisty and a "Bookmarks only" switch; now the view of the
// column's Bookmarks tab (left-tabs.ts: the tab strip in the collections toolbar), at the
// column's full height in place of the tree, the Tag Selector kept under it.
//
// - Tools: the dropdown's (bookmarks.ts _bmRenderTools) on the collections toolbar while the tab
//   is active. TRIAL (bookmarks layouts, 1.3.0-lefttabs.3; MJT 2026-12-05, the tab-specific
//   icons "a new line below the tabs switching line"; since 1.3.0-lefttabs.5 the search on row 2,
//   MJT 2026-12-05: "the search and filter on the next line, as they belong to the tab"): "+",
//   New Folder and Sort at row 2's start (left-tabs.ts `.wv-lt-bmtools`), the magnifier and the
//   funnel at its end (`.wv-lt-bmsearch`), the view switch alone on row 1 with the pane toggle;
//   the search row (the field) at the top of the pane, under the toolbar.
//   The "+" is back (the reader tab's sections have it; lefttabs.1-2 left it to the context menus).
// - Rows: one section, as the reader Bookmarks tab's Library segment (its heading, its hint when
//   empty, its rows' look: reader-panels.ts RP_BM_*_CSS); the store's tree in its own order,
//   folders opening in place; each row the dropdown's icon, label and tooltip (bookmarks.ts
//   _bmRowParts / _bmFolderParts). A click goes where the dropdown's goes (_bmActivateBookmark),
//   in the pane's own window; a right-click opens the dropdown's menus.
// - "Current" (TRIAL, 1.3.0-lefttabs.3; MJT 2026-12-05: "The display of the currently used
//   collection or library should be more clearly separated from the bookmarks"): above the
//   list, its own block -- a section label, the location's line drawn plain, a 1-px rule --
//   then the list's section labelled "Bookmarks"; a bookmark of that location keeps an accent
//   bar, never the block's look.
// - Drag and drop: a bookmark moves before / after / into a folder (_bmMove); items dropped on a
//   collection's bookmark go into that collection through Zotero's own drop
//   (collectionTree.jsx dropOnTreeRow, Zotero 11; on Zotero 10, which has no such entry point,
//   the same-library add its onDrop makes); collections, saved searches and libraries dropped
//   anywhere in the pane, and items dropped on its empty part, are bookmarked, as on the
//   toolbar button (_bmDropAdd).
// - Per WINDOW, every library view of a window showing the window's state: the folders open
//   (`open`, shared by every layout) and each layout's own slice (`by.<id>`: the tabs'
//   active view, the tree's closed heading...). `win._wvBmp`, a JSON string (a later
//   instance reads it after a reload; a string cannot turn into a dead object under zotero#6080),
//   saved with the window's session record and window state (`bmPane`, beside `hiddenColl` /
//   `sfOpen`). A state saved before the layouts reads its flat keys into them: lefttabs'
//   `tab` (or a lone `only`) as the active view; devline's `folded` / `h` went with the layout
//   "As in v1.3.0-beta.2" (archived 2026-12-06).
// - The column's VIEWS (_wvLtViews): Collections, Bookmarks in the layouts that switch to it (the
//   tabs' strip), Feeds while its option is on (TRIAL, feeds-tab.ts). ONE active-view key for
//   every layout, `by.tabs.tab` ("bookmarks" / "feeds", absent: Collections; MJT's merge brief
//   2026-12-05; the feeds note: "the same active-view key"): a layout without the view reads it
//   as Collections.
// - Per LIBRARY TAB (TRIAL, 1.3.0-lefttabs.5; MJT 2026-12-05, question 1 of
//   work/feeds-tab-2026-12-05.md: "Per library tab", not the note's recommendation): on Zotero 11
//   each library tab (each <library-view>) keeps its own Collections / Bookmarks / Feeds choice.
//   The window's own view -- Zotero 10's one pane, Zotero 11's library tab "zotero-pane", the
//   id a restart gives the window's first library tab (tabs.js restoreState.library) -- keeps
//   the window's `by.tabs.tab` above, saved and restored as before. Every other library tab gets
//   a random id at each start (tabs.js add: 'tab-' + randomString), so its choice lives in
//   `win._wvBmpViews` (a JSON string, { tabID: tab }) for the session only, never saved; after
//   a restart it starts on Collections (_wvLtViewKey).
// - Off (the layout shows no list -- v125 -- or the library bookmarks off) and no Feeds view: nothing in the DOM. Teardown: every layout's parts
//   (bm-layouts.ts `_wvBmLayoutRemoveWin`), the strip, the hosts, the column's mode attribute,
//   the sheets, the watches.
//
// Mixed onto WeaveroPlugin.prototype from src/index.ts via defineProperties.
// Guard: test/bookmarks-pane.spec.js, test/bookmarks-layouts.spec.js, test/bm-window-scope.spec.js.

import { wvLivePlugin } from "../lib/live";
import { wvOnRealHover } from "../lib/hover";
import { wvMainWins, wvViewEls } from "../lib/windows";
import { wvStageNativeUndo } from "./undo";
import { wvInjectStyle, wvRemoveStyle } from "../lib/style";
import { wvHtmlEl, winOf } from "../lib/dom";
import { wvSvgEl } from "../lib/svg";
import { wvStr } from "../lib/l10n";
import { wvTimeout } from "../lib/timers";
import { wvLinkClassRules } from "../lib/links";
import { wvOutsideClick } from "../lib/dismiss";
import { wvTabSessionErrText } from "../lib/tab-session";
import { wvVtScrollSync, wvScrollKeepWire, wvScrollKeepRestore } from "../lib/scroll-keep";
import type { WvVTable } from "../lib/scroll-keep";
import { wvLtOrderApply, wvLtOrderParse } from "../lib/left-tab-order";
import { wvLtLockActive } from "../lib/left-tab-lock";
import { BM_STYLE_ID, WvBmSurface } from "./bookmarks";
import { RP_BM_ROW_CSS, RP_BM_SECTION_CSS, RP_BM_CHEV_CSS } from "./reader-panels";
import { WV_BM_LAYOUTS, WV_BM_LAYOUT_IDS } from "./bm-layouts";
import type { WvBmLayoutId, WvBmLayoutState, WvBmWin } from "./bm-layouts";

declare const Zotero: any;

/** TRIAL (feeds tab, 1.3.0-lefttabs.4): the Feeds view's switch (feeds-tab.ts). */
const FT_PREF = "leftTabFeeds";
const FT_CHOICE = "leftTabFeedsChoice";
/** The left-pane tabs' order (left-tabs.ts; plan left-tabs-lock 2026-12-06, step 2). */
const LT_ORDER_PREF = "weavero.leftTabs.order";
const BMP_STYLE_ID = "wv-bmpane-style";
/** A bookmark row's drag: its id. */
const BMP_DRAG = "weavero/bookmark";
const BMP_COLL_PANE = "zotero-collections-pane";
const BMP_TREE_BOX = ":scope > [id^='zotero-collections-tree-container']";

/** The collections column's tabs (left-tabs.ts). "feeds": TRIAL (feeds tab, 1.3.0-lefttabs.4;
 *  feeds-tab.ts). A build without it reads "feeds" as "collections" (the parser below). */
export type WvLtTab = "collections" | "bookmarks" | "feeds";

/** One window's state; absent = the defaults (every folder closed, each layout's own defaults). */
interface WvBmpState { open: string[]; by: Partial<Record<WvBmLayoutId, WvBmLayoutState>> }

/** A layout's slice as kept: its own reader (bad values out), only what differs from its
 *  defaults; null for nothing to keep. */
function bmpNormSlice(id: WvBmLayoutId, raw: unknown): WvBmLayoutState | null {
    const L = WV_BM_LAYOUTS[id];
    if (!L || raw === null || typeof raw !== "object" || Array.isArray(raw)) return null;
    const n = L.norm ? L.norm(raw) : (raw as WvBmLayoutState);
    return n && Object.keys(n).length ? n : null;
}

/** The bookmark being dragged inside a pane, per window (a drag's own types cannot be read
 *  during dragover from content; chrome can, but a drag from the pane says it here too). */
const WV_BMP_DRAG: WeakMap<any, string> = new WeakMap();
/** What a list last drew (the store, the open folders, the theme): a redraw that would draw
 *  the same is skipped. */
const WV_BMP_SIG: WeakMap<any, string> = new WeakMap();
/** The theme watch per window (the rows' collection icons are themed files). */
const WV_BMP_MQ: WeakMap<any, { mq: any; fn: any }> = new WeakMap();
/** The tools' filter state per window: the search text, the search row open, the chip bag.
 *  Transient, as the dropdown's (not saved with the window). */
const WV_BMP_FS: WeakMap<any, { text: string; searchOpen: boolean; chips: any }> = new WeakMap();
/** What a tools box last drew (sort, search open, theme), keyed by its search row's box. */
const WV_BMP_TSIG: WeakMap<any, string> = new WeakMap();
/** The select listener on each collections tree (what the centre shows: the rows marked). */
const WV_BMP_SEL: WeakMap<any, any> = new WeakMap();
/** A scroll sync is due in the window's next frame (`_wvBmpScrollSync`). */
const WV_BMP_SCROLL_DUE: WeakSet<object> = new WeakSet();

// The rows and the section: the reader Bookmarks tab's own rules (reader-panels.ts RP_BM_ROW_CSS,
// RP_BM_SECTION_CSS, RP_BM_CHEV_CSS), scoped to the pane, in front of the pane's rules below
// (bmpReaderCss). TRIAL (bookmarks layouts, 1.3.0-lefttabs.3; MJT 2026-12-05: "The bookmarks in
// the library tab should feel similar design logic as the bookmarks tab for the reader"): until
// lefttabs.2 the rows took Zotero's collection-tree geometry. The reader's indent (8 px + 14 px
// a level, its `paddingLeft`, here on the inline start); the twisty keeps Zotero's chevron, the
// reader's drawing, in the reader's box (`wv-bm-reader-chev`: 16 px, 4 px in, .6 opacity).
const BMP_CSS = `
.wv-bmpane { flex: 1 1 auto; min-height: 0; overflow: clip; }
.wv-bmp-twisty { flex: none; width: 16px; height: 16px; padding: 4px; box-sizing: border-box;
    background: url("chrome://zotero/skin/8/universal/chevron-8.svg") content-box no-repeat;
    -moz-context-properties: fill, fill-opacity; fill: currentColor;
    transform: rotate(-90deg); transition: transform 0.125s ease; }
.wv-bmp-twisty.open { transform: rotate(0deg); }
.wv-bmp-twisty:not(.open):-moz-locale-dir(rtl) { transform: rotate(90deg); }
.wv-bmp-spacer { flex: none; width: 16px; }
.wv-bmp-list { flex: 1 1 0; min-height: 0; overflow-x: hidden; overflow-y: auto; padding: 4px;
    scrollbar-color: var(--color-scrollbar) var(--color-scrollbar-background); }
.wv-bmpane .wv-bmp-row.wv-bm-reader-row { box-sizing: border-box; cursor: default;
    padding-inline: calc(8px + var(--wv-bmp-level, 0) * 14px) 8px; }
.wv-bmp-row .wv-bmp-icon { flex: none; width: 16px; height: 16px; }
.wv-bmp-row .wv-bm-label { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wv-bmp-row .wv-bm-sublabel { opacity: .55; font-style: italic; }
${wvLinkClassRules(".wv-bmp-row .wv-bm-label").join("\n")}
.wv-bmp-row.wv-bmp-dragging { opacity: .4; }
/* A CLOSED folder holding what the centre shows: the current row's bar (below), weaker; open, the bar is on the bookmark's
   own row. No dot: an accent dot means "a filter is on" (design skill 2.6; the maintainer, 2026-12-25: "Why this blue
   dot?"). Before the drop marks, at their weight: they win on a row dragged over. */
.wv-bmp-row.wv-bmp-holds { box-shadow: inset 2px 0 0 0 color-mix(in srgb, var(--color-accent) 45%, transparent); }
.wv-bmp-row.wv-bmp-holds:where(:-moz-locale-dir(rtl)) { box-shadow: inset -2px 0 0 0 color-mix(in srgb, var(--color-accent) 45%, transparent); }
.wv-bmp-row.wv-bmp-drop-before { box-shadow: inset 0 2px 0 0 var(--color-accent); }
.wv-bmp-row.wv-bmp-drop-after { box-shadow: inset 0 -2px 0 0 var(--color-accent); }
.wv-bmp-row.wv-bmp-drop-on { color: var(--material-background); background: var(--fill-secondary); }
.wv-bmp-list.wv-bmp-drop-on { box-shadow: inset 0 0 0 2px var(--color-accent); border-radius: 5px; }
.wv-bmp-row.wv-bmp-missing { opacity: .55; }
.wv-bmp-row.wv-bmp-missing .wv-bm-label { text-decoration: line-through; text-decoration-color: rgba(224,72,59,.55); }
.wv-bmp-row .wv-bm-missing-badge { flex: none; margin-inline-start: 4px; color: #e0483b; font-size: 11px; line-height: 1; }
@keyframes wv-bmp-pulse { 0%, 100% { background: transparent; } 30% { background: rgba(224,72,59,.30); } }
.wv-bmp-row.wv-bmp-flash { animation: wv-bmp-pulse .6s ease; }
/* Row 2 under the collections toolbar: the search row of the tools (bookmarks.ts
   _bmRenderTools draws it here, row 1 in the toolbar: left-tabs.ts), [field][funnel], the
   funnel at the field's end as in Zotero's Tag Selector (_tagSelector.scss).
   PROVISIONAL (open point 3 of the plan's "Open since 2 Dec" list, MJT has not answered):
   sides of 8 px, the collections toolbar's, so the funnel ends under the magnifier's column,
   and a 4-px gap, the Tag Selector's. */
.wv-bmp-tools { flex: none; }
.wv-bmpane > .wv-bmp-tools .wv-bm-search { display: flex; align-items: center; gap: 4px; padding: 0 8px 4px; }
/* A bookmark of what the centre shows: "you are here", an accent bar at its inline start --
   never the grey the "Current" block had in lefttabs.2, which made the two read as one row
   twice (MJT 2026-12-05: "The display of the currently used collection or library should be
   more clearly separated from the bookmarks"). TRIAL (bookmarks layouts, 1.3.0-lefttabs.3). */
.wv-bmpane .wv-bmp-row.wv-bmp-current { box-shadow: inset 2px 0 0 0 var(--color-accent); }
.wv-bmpane .wv-bmp-row.wv-bmp-current:-moz-locale-dir(rtl) { box-shadow: inset -2px 0 0 0 var(--color-accent); }
/* "Current", in the Bookmarks tab: what the centre shows, the tree being hidden. Its own
   block -- a section label as the reader tab's, the line drawn plain (no row look), a
   1-px rule (Zotero's --material-border-quinary, _notesList.scss) -- then the "Bookmarks"
   section. Insets: the list's 4 px + the rows' 8 px, so the label and the icon line up with
   the rows'. TRIAL (bookmarks layouts, 1.3.0-lefttabs.3). */
.wv-bmpane > .wv-bmp-now-head.wv-bm-reader-grouphead { display: none; margin-inline: 4px; }
[data-wv-bmp-mode="only"] > .wv-bmpane > .wv-bmp-now-head[data-wv-shown="true"] { display: flex; }
.wv-bmp-now { display: none; flex: none; align-items: center; gap: 4px; box-sizing: border-box; min-width: 0;
    margin: 0 4px 2px; padding: 2px 4px 6px 8px; line-height: 1.3333333333333333; cursor: default;
    border-bottom: var(--material-border-quinary, 1px solid var(--fill-quinary)); }
[data-wv-bmp-mode="only"] > .wv-bmpane > .wv-bmp-now[data-wv-shown="true"] { display: flex; }
.wv-bmp-now .wv-bmp-icon { flex: none; width: 16px; height: 16px; }
.wv-bmp-now .wv-bmp-now-name { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wv-bmp-now .wv-bm-sublabel { opacity: .55; font-style: italic; }
.wv-bmp-now .wv-bmp-now-add { flex: none; display: flex; align-items: center; justify-content: center; width: 20px; height: 20px;
    padding: 0; margin: 0; border: none; border-radius: 4px; background: transparent; color: var(--fill-secondary); }
.wv-bmp-now .wv-bmp-now-add:hover { background: var(--fill-quinary); color: var(--fill-primary); }
.wv-bmp-now .wv-bmp-now-add[hidden] { display: none; }
.wv-bmp-now .wv-bmp-now-add img { width: 16px; height: 16px; -moz-context-properties: fill; fill: currentColor; }
/* The column's tab (left-tabs.ts): "only" the Bookmarks tab, its pane in the tree's place;
   "coll" the Collections tab, the tree and no pane. */
[data-wv-bmp-mode="only"] > [id^="zotero-collections-tree-container"] { display: none !important; }
[data-wv-bmp-mode="coll"] > .wv-bmpane, [data-wv-bmp-mode="feeds"] > .wv-bmpane { display: none !important; }
`;

/** The reader Bookmarks tab's row, section and chevron rules, each selector scoped to the pane
 *  (the main window's other `.wv-bm-reader-*` users -- the hover card -- keep theirs). Built at
 *  the call, not at import (the reader module's arrays). TRIAL (bookmarks layouts,
 *  1.3.0-lefttabs.3). */
function bmpReaderCss(): string {
    const scope = (rule: string): string => {
        const i = rule.indexOf("{");
        if (i < 0) return "";
        return rule.slice(0, i).split(",").map((s) => ".wv-bmpane " + s.trim()).join(", ") + rule.slice(i);
    };
    return [...RP_BM_ROW_CSS, ...RP_BM_SECTION_CSS, ...RP_BM_CHEV_CSS].map(scope).join("\n");
}

class _BookmarksPaneMixin {
    [k: string]: any;

    // ---- on / off ----

    /** A list in the column: the library bookmarks on and the shown layout drawing one
     *  (bm-layouts.ts `rowsIn`). */
    _wvBmpOn(): boolean {
        try {
            if (!this._wvBmLayoutOn()) return false;
            return this._wvBmLayout().rowsIn !== "none";
        }
        catch (e) { return false; }
    }

    /** The column's views, in the switch's order: Collections, then Bookmarks while the shown
     *  layout switches to it (bm-layouts.ts `viewSwitch`: the tabs' strip) and has its
     *  list, then Feeds while its option is on. TRIAL (feeds tab, 1.3.0-lefttabs.4; question 2 of
     *  the note, its recommendation: a [Collections][Feeds] strip also without the Bookmarks
     *  tab -- the layouts whose bookmarks live elsewhere, bm-layouts.ts _wvBmLayoutApply). */
    _wvLtViews(): WvLtTab[] {
        const out: WvLtTab[] = ["collections"];
        try { if (this._wvBmpOn() && this._wvBmLayout().viewSwitch) out.push("bookmarks"); } catch (e) {}
        try { if (typeof this._wvFtOn === "function" && this._wvFtOn()) out.push("feeds"); } catch (e) {}
        // In the strip's order (`weavero.leftTabs.order`, one for every window; plan left-tabs-lock
        // 2026-12-06, step 2; lib/left-tab-order.ts). The strip's `data-wv-views` carries it, so a
        // change rebuilds every strip (left-tabs.ts _wvLtEnsure).
        try { return wvLtOrderApply(wvLtOrderParse(Zotero.Prefs.get(LT_ORDER_PREF)), out); } catch (e) { return out; }
    }

    /** The column has a view switch: two views or more. */
    _wvLtOn(): boolean {
        return this._wvLtViews().length > 1;
    }

    /** The tab of the library view that holds `node` (none given: the window's active view) as
     *  it acts: its chosen tab when that view is on, else Collections. TRIAL (per library tab,
     *  1.3.0-lefttabs.5): the window's own view reads the window's state (`by.tabs.tab`), every
     *  other library tab its own entry (see the head of the file). */
    _wvLtTabOf(win: unknown, node?: unknown): WvLtTab {
        const key = this._wvLtViewKey(node !== undefined ? node : this._wvLtActiveView(win));
        const t = key ? (this._wvLtViewTabs(win)[key] || "collections") : this._wvLtWinTab(win);
        const views = this._wvLtViews();
        const on = views.includes(t) ? t : "collections";
        // Never a locked view (plan left-tabs-lock, step 3): the first unlocked one in the strip's order.
        try { return wvLtLockActive(views, this._wvLtkLocks(), on) as WvLtTab; } catch (e) { return on; }
    }

    /** The window's own view's chosen tab, as saved (`by.tabs.tab`; absent: Collections), before
     *  the views that are on decide (_wvLtTabOf). */
    _wvLtWinTab(win: unknown): WvLtTab {
        const t = this._wvBmpLayoutState(win as WvBmWin, "tabs").tab;
        return t === "bookmarks" || t === "feeds" ? t : "collections";
    }

    /** The key of the library view that holds `node`: its library tab's id (libraryView.js
     *  `tabID`, the id of its tab-content), or "" for the window's own view -- no library-view
     *  (Zotero 10's one pane) or the library tab "zotero-pane" (the legacy id, the window's
     *  first library tab after a restart: tabs.js restoreState.library). TRIAL (per library tab,
     *  1.3.0-lefttabs.5). */
    _wvLtViewKey(node: unknown): string {
        try {
            const el = node as { closest?: (sel: string) => Element | null } | null;
            const view = el && typeof el.closest === "function" ? el.closest("library-view") as (Element & { tabID?: unknown }) | null : null;
            const id = view ? view.tabID : undefined;
            return typeof id === "string" && id && id !== "zotero-pane" ? id : "";
        } catch (e) { return ""; }
    }

    /** `win`'s active library view (Zotero 11: ZoteroPane.libraryView), else null (Zotero 10). */
    _wvLtActiveView(win: unknown): unknown {
        try {
            const zp = win ? (win as { ZoteroPane?: { libraryView?: unknown } }).ZoteroPane : null;
            return (zp && zp.libraryView) || null;
        } catch (e) { return null; }
    }

    /** The other library tabs' choices, { tabID: tab }: `win._wvBmpViews`, a JSON string (a
     *  reload keeps it), never saved. TRIAL (per library tab, 1.3.0-lefttabs.5). */
    _wvLtViewTabs(win: unknown): Record<string, WvLtTab> {
        const out: Record<string, WvLtTab> = {};
        try {
            const raw = win && (win as { _wvBmpViews?: unknown })._wvBmpViews;
            const d: unknown = typeof raw === "string" && raw ? JSON.parse(raw) : null;
            if (d && typeof d === "object") {
                for (const [k, v] of Object.entries(d as Record<string, unknown>)) {
                    if (v === "bookmarks" || v === "feeds") out[k] = v;
                }
            }
        } catch (e) {}
        return out;
    }

    _wvLtSetViewTab(win: { _wvBmpViews?: string }, key: string, tab: WvLtTab) {
        const m = this._wvLtViewTabs(win);
        if (tab === "collections") delete m[key];
        else m[key] = tab;
        try {
            if (Object.keys(m).length) win._wvBmpViews = JSON.stringify(m);
            else if (win._wvBmpViews !== undefined) delete win._wvBmpViews;
        } catch (e) {}
    }

    // ---- the window's state ----

    _wvBmpState(win: any): WvBmpState {
        const st: WvBmpState = { open: [], by: {} };
        try {
            const raw = win && win._wvBmp;
            const d = typeof raw === "string" && raw ? JSON.parse(raw) : null;
            if (d && typeof d === "object") {
                st.open = Array.isArray(d.open) ? d.open.filter((x: any) => typeof x === "string") : [];
                let by = d.by && typeof d.by === "object" && !Array.isArray(d.by) ? Object.assign({}, d.by) : null;
                if (!by) {
                    // A state saved before the layouts: lefttabs' tab -- "bookmarks", "feeds"
                    // (lefttabs.4+), or a lone `only`, the builds before the tabs -- is the
                    // column's active view. Devline's flat pane state (`folded`, `h`) was the
                    // layout archived on 2026-12-06 ("As in v1.3.0-beta.2"): dropped.
                    by = {};
                    if (d.tab === "bookmarks" || d.tab === "feeds") by.tabs = { tab: d.tab };
                    else if (d.tab === undefined && d.only === true) by.tabs = { tab: "bookmarks" };
                }
                for (const id of WV_BM_LAYOUT_IDS) {
                    const n = bmpNormSlice(id, by[id]);
                    if (n) st.by[id] = n;
                }
            }
        } catch (e) {}
        return st;
    }

    /** The state as saved: only what differs from the defaults; undefined for none. */
    _wvBmpCompact(st: WvBmpState): any {
        const out: any = {};
        if (st.open.length) out.open = Array.from(new Set(st.open));
        const by: Partial<Record<WvBmLayoutId, WvBmLayoutState>> = {};
        for (const id of WV_BM_LAYOUT_IDS) {
            const n = bmpNormSlice(id, st.by[id]);
            if (n) by[id] = n;
        }
        if (Object.keys(by).length) out.by = by;
        return Object.keys(out).length ? out : undefined;
    }

    /** Layout `id`'s slice of `win`'s state (a copy; {} at its defaults). */
    _wvBmpLayoutState(win: WvBmWin, id: WvBmLayoutId): WvBmLayoutState {
        try {
            const sl = this._wvBmpState(win).by[id];
            return sl ? JSON.parse(JSON.stringify(sl)) : {};
        } catch (e) { return {}; }
    }

    /** Layout `id`'s slice of `win`'s state replaced (normalized by the layout), applied, saved. */
    _wvBmpSetLayoutState(win: WvBmWin, id: WvBmLayoutId, slice: WvBmLayoutState) {
        const st = this._wvBmpState(win);
        const n = bmpNormSlice(id, slice);
        if (n) st.by[id] = n;
        else delete st.by[id];
        this._wvBmpSetState(win, st);
    }

    _wvBmpSetState(win: any, st: WvBmpState, opts?: { save?: boolean }) {
        if (!win || win.closed) return;
        const c = this._wvBmpCompact(st);
        try {
            if (c) win._wvBmp = JSON.stringify(c);
            else if (win._wvBmp !== undefined) delete win._wvBmp;
        } catch (e) {}
        this._wvBmpApplyWin(win);
        // Saved with the window (the store's debounced save: windows.json, or the window's
        // own settings on a Zotero with its own windows).
        if (!opts || opts.save !== false) { try { this._wvWindowStoreSaveDebounced(); } catch (e) {} }
    }

    /** For the window's saved state and session record: undefined at the defaults. */
    _wvBmpCapture(win: any): any {
        try { return this._wvBmpCompact(this._wvBmpState(win)); } catch (e) { return undefined; }
    }

    /** A saved state back on window `win` (null: the defaults). No save: the restore is what
     *  is saved. */
    _wvBmpRestore(win: any, data: any) {
        try {
            if (!win || win.closed) return;
            let raw = "";
            try { raw = data && typeof data === "object" ? JSON.stringify(data) : ""; } catch (e) {}
            try {
                if (raw) win._wvBmp = raw;
                else if (win._wvBmp !== undefined) delete win._wvBmp;
            } catch (e) {}
            // Normalized through the reader, so a bad value goes.
            this._wvBmpSetState(win, this._wvBmpState(win), { save: false });
        } catch (e) { Zotero.debug("[Weavero] bookmarks pane: restore err: " + e); }
    }

    /** The collections column of the library view that holds `node` (none given: the window's
     *  active view) on view `tab`: the tabs' strip, the [Collections][Feeds] strip of
     *  the other layouts. TRIAL (per library tab, 1.3.0-lefttabs.5): until lefttabs.4 every
     *  library view of the window. The window's own view writes `by.tabs.tab` (see the head of
     *  the file). The funnel's side popup of the Bookmarks view goes with its view. */
    _wvBmpSetTab(win: any, tab: WvLtTab, node?: unknown) {
        // A locked view is already in view: its part flashes (left-tabs-lock.ts), nothing switches.
        try { if (this._wvLtkLocks()[tab]) { this._wvLtkFlash(win, node); return; } } catch (e) {}
        const want: WvLtTab = this._wvLtViews().includes(tab) ? tab : "collections";
        if (want !== "bookmarks") { try { this._bmCloseLibChipPopup(win, "pane"); } catch (e) {} }
        const key = this._wvLtViewKey(node !== undefined ? node : this._wvLtActiveView(win));
        if (key) {
            // Another library tab's choice: the session only (see the head of the file).
            if ((this._wvLtViewTabs(win)[key] || "collections") !== want) this._wvLtSetViewTab(win, key, want);
            this._wvBmpApplyWin(win);
            return;
        }
        if (this._wvLtWinTab(win) === want) { this._wvBmpApplyWin(win); return; }
        this._wvBmpSetLayoutState(win, "tabs", want === "collections" ? {} : { tab: want });
    }

    _wvBmpSetFolderOpen(win: any, id: string, open?: boolean) {
        const st = this._wvBmpState(win);
        const has = st.open.includes(id);
        const want = open === undefined ? !has : !!open;
        if (want === has) return;
        st.open = want ? st.open.concat([id]) : st.open.filter((x) => x !== id);
        this._wvBmpSetState(win, st);
    }

    // ---- where ----

    /** The tree container of a collections pane (its id carries a library tab's suffix). */
    _wvBmpTreeBox(colPane: any): any {
        try { return colPane.querySelector(BMP_TREE_BOX); } catch (e) { return null; }
    }

    /** The list host in `colPane`, wherever the layout put it (a child of the column or deeper). */
    _wvBmpHostOf(colPane: Element | null): Element | null {
        try { return colPane ? colPane.querySelector(".wv-bmpane") : null; } catch (e) { return null; }
    }

    /** `colPane`'s mode, which the shared sheet and the layouts' sheets key on ("only": the list
     *  in the tree's place; "coll": the tree, no list; "feeds": the tree on the Feeds view, no
     *  list; a layout may add its own, as the dock's "open" / "folded"); null takes it away. The
     *  tree back from display:none measures again. While the column is on the Feeds view (TRIAL,
     *  feeds tab) a layout's own mode reads as "feeds" (bm-layouts.ts _wvBmLayoutOnFeeds). */
    _wvBmpSetMode(win: WvBmWin, colPane: Element, mode: string | null) {
        try {
            if (mode && mode !== "feeds") { try { if (this._wvBmLayoutOnFeeds(win, colPane)) mode = "feeds"; } catch (e) {} }
            const cur = colPane.getAttribute("data-wv-bmp-mode");
            if (cur === mode) return;
            if (mode) colPane.setAttribute("data-wv-bmp-mode", mode);
            else colPane.removeAttribute("data-wv-bmp-mode");
            if (cur === "only" && mode !== "only") {
                const cv = this._wvBmpTreeOf(win, colPane);
                try { win.requestAnimationFrame(() => { try { if (cv && cv.tree) cv.tree.invalidate(); } catch (e) {} }); } catch (e) {}
            }
            // Any mode may show the tree or the list again (the tree hidden by "only" or by the
            // Feeds view's empty state, the list by "coll" / "feeds" / a layout's own modes).
            this._wvBmpScrollSync(win);
        } catch (e) {}
    }

    /** In `win`'s next frame, every column's collection tree and bookmarks list back where it
     *  was scrolled, if a `display: none` took its scroll away (lib/scroll-keep.ts: the tree's
     *  body back on its windowed list's offset, Zotero's own `scrollTo`; the list on its kept
     *  scrollTop). Due at every view switch and mode change (`_wvBmpSetMode`, `_wvBmpApplyWin`),
     *  at the Feeds view's empty state and after its trees are rebuilt (feeds-tab.ts
     *  `_wvFtDecorate`, `_wvFtSyncNow`): the rows may change while the tree is hidden. In a frame,
     *  not at the call: the column's other writes of the pass are done, the layout is read once,
     *  before the paint (no blank frame) and after the frame's scroll events.
     *  MJT 2026-12-05 (trial1205.1, Tabs layout): after Bookmarks -> Collections the tree was
     *  blank, its body at scrollTop 0 while its windowed list rendered at 1350. Guard:
     *  test/bm-layout-scroll.spec.js. */
    _wvBmpScrollSync(win: WvBmWin | null) {
        try {
            if (!win || win.closed || WV_BMP_SCROLL_DUE.has(win)) return;
            WV_BMP_SCROLL_DUE.add(win);
            win.requestAnimationFrame(() => {
                WV_BMP_SCROLL_DUE.delete(win);
                try {
                    const p = wvLivePlugin() as { _wvBmpScrollSyncNow(w: WvBmWin): number } | null;
                    if (p && !win.closed) p._wvBmpScrollSyncNow(win);
                } catch (e) {}
            });
        } catch (e) { if (win) WV_BMP_SCROLL_DUE.delete(win); }
    }

    /** `_wvBmpScrollSync`'s work, at once (the suite calls it too). Reads first: a column whose
     *  tree and list are in place costs a layout read each, no write. */
    _wvBmpScrollSyncNow(win: WvBmWin | null): number {
        let n = 0;
        try {
            if (!win || win.closed || !win.document) return 0;
            for (const colPane of wvViewEls(win.document, BMP_COLL_PANE) as Element[]) {
                try {
                    const cv = this._wvBmpTreeOf(win, colPane);
                    if (cv && wvVtScrollSync(cv.tree as WvVTable)) n++;
                } catch (e) {}
                for (const list of Array.from(colPane.querySelectorAll(".wv-bmpane .wv-bmp-list"))) {
                    if (wvScrollKeepRestore(list)) n++;
                }
            }
        } catch (e) { Zotero.debug("[Weavero] bookmarks pane: scroll sync err: " + wvTabSessionErrText(e)); }
        return n;
    }

    /** The tools' search row opened (or kept) in `colPane` and its field focused (Ctrl/Cmd+F,
     *  a layout's focusSearch). True when done. */
    _wvBmpFocusSearch(win: WvBmWin, colPane: Element): boolean {
        try {
            if (!this._wvBmpOn()) return false;
            const fs = this._wvBmpFs(win);
            if (!fs.searchOpen) { fs.searchOpen = true; this._wvBmpRender(win, false, true); }
            const L = this._wvBmLayout();
            const box: Element | null = L.row2Box(this, colPane) || L.toolsBox(this, colPane);
            const f = box ? box.querySelector<HTMLInputElement>(".wv-bm-search-input") : null;
            if (!f) return false;
            f.focus();
            try { f.select(); } catch (e) {}
            return true;
        } catch (e) { return false; }
    }

    /** The collections tree of the library view that holds `node` (each library tab its own
     *  on a Zotero with its own windows), else the window's. */
    _wvBmpTreeOf(win: any, node: any): any {
        try {
            const view = node && node.closest ? node.closest("library-view") : null;
            if (view && view.collectionsView) return view.collectionsView;
        } catch (e) {}
        return (win && win.ZoteroPane && win.ZoteroPane.collectionsView) || null;
    }

    // ---- building ----

    /** The list part of the wiring-table entry "bookmarks-layout" (bm-layouts.ts
     *  _wvBmLayoutWire, perView): the sheet, the layout on each library view of `win`, the
     *  store, the watches. No list: everything of it out of `win`. */
    _wvBmpWire(win: any) {
        try {
            if (!win || win.closed || !win.document) return;
            // Wiring again after a teardown on this instance: the Feeds tab follows its setting
            // again (feeds-tab.ts _wvFtRevive) BEFORE the check below reads it, or a window on its
            // Feeds view would be put back on Collections.
            try { if (typeof this._wvFtRevive === "function") this._wvFtRevive(); } catch (e) {}
            // TRIAL (feeds tab, 1.3.0-lefttabs.4): the Feeds tab turned off while the window is
            // on it -- the window back on Collections (a shutdown keeps it: the next build reads it).
            try {
                if (!this._wvLtViews().includes("feeds")) {
                    if (this._wvLtWinTab(win) === "feeds") this._wvBmpSetLayoutState(win, "tabs", {});
                    // The other library tabs too (per library tab, 1.3.0-lefttabs.5).
                    for (const [k, v] of Object.entries(this._wvLtViewTabs(win))) if (v === "feeds") this._wvLtSetViewTab(win, k, "collections");
                }
            } catch (e) {}
            if (!this._wvBmpOn() && !this._wvFtOn()) {
                this._wvBmpRemoveWin(win);
                this._wvBmpWatch();
                // The Researchers button, kept out of the toolbar while the tabs were there
                // (left-tabs.ts), back in its place.
                try { this._wvPpTbWire(win); } catch (e) {}
                // The Feeds tab's rule off: every tree it filtered rebuilt (feeds-tab.ts).
                try { this._wvFtSync(win); } catch (e) {}
                return;
            }
            this._wvBmpWatch();
            // TRIAL (feeds tab, 1.3.0-lefttabs.4): the Feeds view without a list -- v125, the
            // library bookmarks off: the column's views, no list.
            if (!this._wvBmpOn()) {
                this._wvBmpDropPanes(win);
                this._wvBmpApplyWin(win);
                return;
            }
            wvInjectStyle(win.document, BMP_STYLE_ID, bmpReaderCss() + "\n" + BMP_CSS);
            this._wvBmpWatchTheme(win);
            this._wvBmpApplyWin(win);
            if (!this._bmDoc) {
                Promise.resolve(this._bmInit()).then(() => {
                    const p: any = wvLivePlugin();
                    if (p && !win.closed) p._wvBmpRender(win, true);
                }).catch(() => {});
            }
            if (!this._wvBmpPreloaded) {
                this._wvBmpPreloaded = true;
                Promise.resolve(this._bmInit()).then(() => this._bmPreloadTargets()).then(() => {
                    const p: any = wvLivePlugin();
                    if (p) p._wvBmpRefreshAll(true);
                }).catch(() => {});
            }
        } catch (e) { Zotero.debug("[Weavero] _wvBmpWire err: " + e); }
    }

    /** Every library view of `win` on the shown layout (bm-layouts.ts _wvBmLayoutApply: a
     *  switch unmounts the old one, mounts and applies the new one), then its rows. */
    _wvBmpApplyWin(win: any) {
        if (!win || win.closed) return;
        const bmp = this._wvBmpOn();
        if (!bmp && !this._wvFtOn()) return;
        if (bmp) this._wvBmpWatchTrees(win);
        // The layout, the column's view switch and its mode, per library view (each its own
        // view: TRIAL, per library tab, 1.3.0-lefttabs.5).
        this._wvBmLayoutApply(win);
        if (bmp) this._wvBmpRender(win);
        // The trees under each view's rule, the Feeds view's marks (feeds-tab.ts).
        try { this._wvFtSync(win); } catch (e) {}
        // The tree and the list shown again where they were scrolled (a view switch: the
        // registry, the tabs' strip, the collections funnel's Show only).
        this._wvBmpScrollSync(win);
    }

    /** The Bookmarks pane out of `win` while the column keeps its tabs ([Collections][Feeds]):
     *  the panes, their sheet, the watches. TRIAL (feeds tab, 1.3.0-lefttabs.4). */
    _wvBmpDropPanes(win: Window) {
        try {
            const doc = win.document;
            try { this._wvReaderHideBmHoverCard(doc); } catch (e) {}
            for (const el of Array.from(doc.querySelectorAll(".wv-bmpane, .wv-bmpane-splitter")) as Element[]) { try { el.remove(); } catch (e) {} }
            wvRemoveStyle(doc, BMP_STYLE_ID);
            try { this._bmCloseLibChipPopup(win, "pane"); } catch (e) {}
            this._wvBmpUnwatchTrees(win);
            const h = WV_BMP_MQ.get(win);
            if (h) { try { h.mq.removeEventListener("change", h.fn); } catch (e) {} WV_BMP_MQ.delete(win); }
        } catch (e) { Zotero.debug("[Weavero] bookmarks pane: drop panes err: " + wvTabSessionErrText(e)); }
    }

    /** `colPane`'s list host, for a layout's mount: inserted before `before` in `parent`
     *  (default: right above the tree, in the column); a host another instance built is
     *  replaced. Returns the host, null when the column has no tree. */
    _wvBmpEnsure(win: WvBmWin, colPane: Element, before?: Element | null, parent?: Element | null): Element | null {
        const tb = this._wvBmpTreeBox(colPane);
        if (!tb) return null;
        const tag = this._wvWireTag();
        let pane: any = this._wvBmpHostOf(colPane);
        if (pane && pane.getAttribute("data-wv-tag") !== tag) {
            try { pane.remove(); } catch (e) {}
            pane = null;
        }
        const sfx = String(colPane.id || "").slice(BMP_COLL_PANE.length);
        // The sheets BEFORE the pane goes in: it is drawn by them and hidden by them (BMP_CSS: a
        // column on its Collections view hides it). Every mount comes here, and some come before
        // the wiring entry injects them -- the window's saved state put back at a start or a
        // reload (_wvBmpRestore -> _wvBmpApplyWin -> the layout's mount): the pane's "Current"
        // head, My Library and the bookmark titles were drawn as plain large text above the tree
        // until the sheet came (MJT on 1.3.0-tablock.2, 2026-12-06, "The UI still gets messy
        // during loading"). Guard: test/zz-bmpane-styled-first.spec.js.
        this._wvBmpEnsureSheets(win.document);
        if (!pane) {
            pane = this._wvBmpBuild(win, sfx);
            pane.setAttribute("data-wv-tag", tag);
        }
        const box = parent || colPane;
        const ref = before || (box === colPane ? tb : null);
        if (pane.parentNode !== box || (ref ? pane.nextElementSibling !== ref : box.lastElementChild !== pane)) {
            box.insertBefore(pane, ref);
        }
        return pane;
    }

    /** The pane's sheet and the dropdown's (its tools and rows use both) in `doc`, when either
     *  is missing. Cheap when they are there. */
    _wvBmpEnsureSheets(doc: Document) {
        try {
            if (!doc.getElementById(BMP_STYLE_ID)) wvInjectStyle(doc, BMP_STYLE_ID, bmpReaderCss() + "\n" + BMP_CSS);
            if (!doc.getElementById(BM_STYLE_ID)) this._bmEnsurePopupStyles(doc);
        } catch (e) { Zotero.debug("[Weavero] bookmarks pane: sheets err: " + wvTabSessionErrText(e)); }
    }

    /** A pane: the tools' search row, the "Now showing" line and the list. Listeners on its
     *  own elements only, which go with it. */
    _wvBmpBuild(win: any, sfx: string): any {
        const doc = win.document;
        const pane = doc.createXULElement("vbox");
        pane.id = "wv-bmpane" + sfx;
        pane.className = "wv-bmpane";
        // Row 2 of the tools (the search row, drawn by _wvBmpRender), right under the toolbar.
        wvHtmlEl(doc, "div", "wv-bmp-tools", undefined, pane);
        // "Current": what the centre shows, the tree being hidden -- its section label, then
        // its line. A click on the line gives the column its tree back (the Collections tab)
        // with that row in view; its + bookmarks it.
        const nowHead = wvHtmlEl(doc, "div", "wv-bmp-now-head wv-bm-reader-grouphead", undefined, pane);
        wvHtmlEl(doc, "span", "wv-bm-gh-title", wvStr("weavero-bmpane-current"), nowHead);
        const now = wvHtmlEl(doc, "div", "wv-bmp-now", undefined, pane);
        now.addEventListener("click", (e: any) => {
            try {
                if (e.button !== 0) return;
                const p: any = wvLivePlugin();
                if (p) p._wvBmpNowClick(win, now);
            } catch (err) {}
        });
        const list = wvHtmlEl(doc, "div", "wv-bmp-list", undefined, pane);
        // Its scroll kept while shown, put back after a view or mode hid it (_wvBmpScrollSync).
        wvScrollKeepWire(list);
        // One listener per kind on the list; the row from the event's target.
        const rowOf = (e: any) => { try { return e.target && e.target.closest ? e.target.closest(".wv-bmp-row") : null; } catch (err) { return null; } };
        list.addEventListener("click", (e: any) => {
            try { const p: any = wvLivePlugin(); if (p && e.button === 0) p._wvBmpRowClick(win, rowOf(e), e); } catch (err) {}
        });
        // The middle button: a tab in the background (open-where.ts), as in the dropdown; its
        // press starts no autoscroll.
        list.addEventListener("mousedown", (e: any) => { if (e.button === 1) e.preventDefault(); });
        list.addEventListener("auxclick", (e: any) => {
            try {
                if (e.button !== 1) return;
                const row = rowOf(e);
                if (!row || row.classList.contains("wv-bmp-folder")) return;
                e.preventDefault(); e.stopPropagation();
                const p: any = wvLivePlugin();
                if (p) p._wvBmpRowClick(win, row, e);
            } catch (err) {}
        });
        list.addEventListener("contextmenu", (e: any) => {
            try {
                e.preventDefault(); e.stopPropagation();
                const p: any = wvLivePlugin();
                if (!p) return;
                try { p._wvReaderHideBmHoverCard(doc); } catch (err) {}
                const row = rowOf(e);
                const bm = row ? p._wvBmpEntryOf(row) : null;
                if (!bm) p._bmEmptyContextMenu(win, e.screenX, e.screenY);
                else if (bm.type === "folder") p._bmFolderContextMenu(win, bm, e.screenX, e.screenY);
                else p._bmRowContextMenu(win, bm, e.screenX, e.screenY);
            } catch (err) {}
        });
        list.addEventListener("dragstart", (e: any) => {
            try {
                const row = rowOf(e);
                const id = row && row.getAttribute("data-wv-bm-id");
                if (!id) return;
                e.dataTransfer.setData(BMP_DRAG, id);
                e.dataTransfer.setData("text/plain", id);
                e.dataTransfer.effectAllowed = "move";
                WV_BMP_DRAG.set(win, id);
                row.classList.add("wv-bmp-dragging");
                const p: any = wvLivePlugin();
                if (p) { try { p._wvReaderHideBmHoverCard(doc); } catch (err) {} }
            } catch (err) {}
        });
        list.addEventListener("dragend", () => {
            WV_BMP_DRAG.delete(win);
            try { for (const r of list.querySelectorAll(".wv-bmp-dragging")) r.classList.remove("wv-bmp-dragging"); } catch (err) {}
            try { const p: any = wvLivePlugin(); if (p) p._wvBmpClearDrop(list); } catch (err) {}
        });
        list.addEventListener("dragover", (e: any) => {
            try { const p: any = wvLivePlugin(); if (p) p._wvBmpDragOver(rowOf(e), e, list); } catch (err) {}
        });
        list.addEventListener("dragleave", (e: any) => {
            try {
                if (e.relatedTarget && list.contains(e.relatedTarget)) return;
                const p: any = wvLivePlugin();
                if (p) p._wvBmpClearDrop(list);
            } catch (err) {}
        });
        list.addEventListener("drop", (e: any) => {
            try { const p: any = wvLivePlugin(); if (p) p._wvBmpDrop(rowOf(e), e, list); } catch (err) {}
        });
        return pane;
    }

    // ---- rows ----

    /** Redraw every pane of `win` (`force`: even when the store and the open folders are the
     *  same -- a target deleted, a library loaded). */
    _wvBmpRender(win: any, force?: boolean, forceTools?: boolean) {
        try {
            if (!win || win.closed || !this._wvBmpOn()) return;
            const doc = win.document;
            // The tools' and the side popup's sheet is the dropdown's (bookmarks.ts
            // BM_POPUP_CSS). Its toolbar button's teardown leaves it while a pane or the tabs'
            // tool boxes are there (bookmarks.ts _teardownBookmarksToolbarButton: until
            // 1.3.0-lefttabs.3 every rebuild of the button took it away under the tools, drawn
            // unstyled until this render); this re-inject stays as a fallback.
            if (!doc.getElementById(BM_STYLE_ID)) this._bmEnsurePopupStyles(doc);
            const st = this._wvBmpState(win);
            const fs = this._wvBmpFs(win);
            let dark = false;
            try { dark = !!this._bmIsDark(win); } catch (e) {}
            const sortMode = this._wvReaderBmSortMode("library");
            const sortDir = this._wvReaderBmSortDir("library");
            const chips = (() => {
                try { return fs.chips ? JSON.stringify(Object.keys(fs.chips).sort().map((k) => [k, Array.from(fs.chips[k] || []).sort()])) : ""; }
                catch (e) { return String(Math.random()); }
            })();
            const L = this._wvBmLayout();
            const nodes = this._bmRootArray();
            const sig = JSON.stringify(nodes) + "|" + st.open.slice().sort().join(",") + "|" + (dark ? "d" : "l")
                + "|" + sortMode + sortDir + "|" + fs.text + "|" + chips + "|" + this._wvSessBmSigNow();
            for (const colPane of wvViewEls(doc, BMP_COLL_PANE)) {
                const pane = this._wvBmpHostOf(colPane);
                // The tools (bookmarks.ts _bmRenderTools, the dropdown's) where the layout puts
                // them: row 1 in its toolsBox (tabs: the collections toolbar's row 2, left-tabs.ts `.wv-lt-bmtools`), the magnifier and
                // the funnel in its searchBox when it has one (tabs: row 2's end,
                // `.wv-lt-bmsearch`, TRIAL 1.3.0-lefttabs.5), the search row in its row2Box (none:
                // under row 1); redrawn when what they DRAW changes: the sort, the search row,
                // the theme -- not while typing in the search, which keeps its caret, and not for
                // a chip or the chip popup: those are marks, set in place (_bmSyncToolMarks), so
                // a tool pressed while the popup closes is still the node its click lands on.
                const bar = L.toolsBox(this, colPane);
                const row2 = L.row2Box(this, colPane);
                const sbox = L.searchBox ? L.searchBox(this, colPane) : null;
                if (bar) {
                    const sf = this._wvBmpSurface(win, pane || colPane, bar, row2, sbox);
                    const key = row2 || bar;
                    const tsig = sortMode + sortDir + "|" + (fs.searchOpen || fs.text ? 1 : 0) + "|" + (dark ? "d" : "l");
                    if (forceTools || WV_BMP_TSIG.get(key) !== tsig || !bar.firstChild || (sbox && !sbox.firstChild)) {
                        WV_BMP_TSIG.set(key, tsig);
                        const caret = this._bmSearchCaret(key);
                        while (bar.firstChild) bar.firstChild.remove();
                        if (row2) { while (row2.firstChild) row2.firstChild.remove(); }
                        if (sbox) { while (sbox.firstChild) sbox.firstChild.remove(); }
                        this._bmRenderTools(doc, win, sf, bar, caret, Object.assign({}, L.toolsOpts || {}, row2 ? { row2 } : {}, sbox ? { searchHost: sbox } : {}));
                    }
                    else this._bmSyncToolMarks(sf);
                }
                if (!pane) continue;
                const list = pane.querySelector(":scope > .wv-bmp-list");
                if (!list) continue;
                if (!force && WV_BMP_SIG.get(list) === sig) continue;
                // What the list shows: the dropdown's view (bookmarks.ts _bmListView) --
                // the tree in the display sort, or the bookmarks a search or chips match.
                const v = this._bmListView(fs);
                // The store not read yet: nothing drawn, and no signature kept, so that the next
                // render draws (the store's own end calls one: bookmarks.ts _bmInit). It said "No
                // bookmarks yet" for a moment after each install (MJT 2026-12-05). Blank, not
                // "Loading...": a new string for a moment's state.
                if (v.kind === "loading") {
                    WV_BMP_SIG.delete(list);
                    while (list.firstChild) list.firstChild.remove();
                    continue;
                }
                WV_BMP_SIG.set(list, sig);
                const scroll = list.scrollTop;
                try { this._wvReaderHideBmHoverCard(doc); } catch (e) {}
                while (list.firstChild) list.firstChild.remove();
                // One section, as the reader Bookmarks tab's Library segment draws the library's
                // bookmarks (reader-panels.ts _wvReaderRenderLibraryInto): its heading line --
                // the label only, its tools being on the toolbar's row 2 -- then the muted hint
                // when it is empty or nothing matches, else the rows. Its label "Bookmarks" (the
                // tab's name), not the reader's "Global": under "Current" it names the list.
                // TRIAL (bookmarks layouts, 1.3.0-lefttabs.3).
                const sec = wvHtmlEl(doc, "div", "wv-bmp-section wv-bm-reader-group wv-bm-grp-library", undefined, list);
                const head = wvHtmlEl(doc, "div", "wv-bm-reader-grouphead", undefined, sec);
                wvHtmlEl(doc, "span", "wv-bm-gh-title", wvStr("weavero-bm-title"), head);
                if (v.kind === "empty") {
                    // The layout's own text, else the reader tab's hint for its Library segment
                    // (TRIAL, 1.3.0-lefttabs.3: the tabs layout's).
                    const emptyText = L.emptyL10n ? wvStr(L.emptyL10n) : wvStr("weavero-bm-empty-section", { section: "library" });
                    wvHtmlEl(doc, "div", "wv-bmp-empty wv-bm-reader-empty-section", emptyText, sec);
                    continue;
                }
                if (v.kind === "none") {
                    wvHtmlEl(doc, "div", "wv-bmp-empty wv-bmp-none wv-bm-reader-empty-section", v.message, sec);
                    continue;
                }
                if (v.kind === "flat") {
                    for (const bm of v.nodes) this._wvBmpRow(doc, win, sec, bm, 0, false);
                }
                else {
                    // The tree: folders open in place (a sorted view has none left).
                    const open = new Set(st.open);
                    const walk = (arr: any[], level: number) => {
                        for (const bm of arr || []) {
                            if (!bm) continue;
                            const isOpen = bm.type === "folder" && open.has(bm.id);
                            this._wvBmpRow(doc, win, sec, bm, level, isOpen);
                            if (isOpen) walk(bm.children || [], level + 1);
                        }
                    };
                    walk(v.nodes, 0);
                }
                list.scrollTop = scroll;
            }
            // A layout whose rows live in Zotero's tree draws them itself (no host to fill).
            if (L.rowsIn === "tree" && L.refresh) { try { L.refresh(this, win); } catch (e) {} }
            this._wvBmpMark(win);
        } catch (e) { Zotero.debug("[Weavero] _wvBmpRender err: " + e); }
    }

    /** The window's tools filter state (one object per window, mutated in place). */
    _wvBmpFs(win: any): { text: string; searchOpen: boolean; chips: any } {
        let fs = WV_BMP_FS.get(win);
        if (!fs) { fs = { text: "", searchOpen: false, chips: null }; WV_BMP_FS.set(win, fs); }
        return fs;
    }

    /** A layout's list as a surface of the dropdown's tools (bookmarks.ts WvBmSurface): its
     *  window's filter state, its window's lists redrawn, the side popup beside `pane` (the
     *  host, else the column) and dismissed by a click outside (the dropdown's goes with the
     *  dropdown). `bar`: row 1 of the tools (the layout's toolsBox); `row2`: its search row's
     *  box (row2Box), null when it is drawn in `bar`; `sbox`: the magnifier and the funnel's
     *  own box (searchBox: the tabs' `.wv-lt-bmsearch`, left-tabs.ts), null when they are in
     *  `bar`. */
    _wvBmpSurface(win: any, pane: any, bar: any, row2?: Element | null, sbox?: Element | null): WvBmSurface {
        const fs = this._wvBmpFs(win);
        const FUNNEL = ".wv-bm-iconbtn:has(.wv-bm-funnel-chev)";
        const sb: Element = sbox || bar;
        // The funnel drawn now: beside the magnifier (its own box, or row 1), else at the
        // search row's end.
        const funnel = () => sb.querySelector(FUNNEL) || bar.querySelector(FUNNEL) || (row2 ? row2.querySelector(FUNNEL) : null);
        return {
            kind: "pane",
            win,
            fs,
            render: () => { const p: any = wvLivePlugin(); if (p) p._wvBmpRender(win, false, true); },
            refresh: () => { const p: any = wvLivePlugin(); if (p) p._wvBmpRender(win); },
            side: () => pane,
            tools: () => sb,
            funnel,
            onChipOpen: (panel: any, btn: any) => {
                wvOutsideClick({
                    panel, owner: this,
                    isOpen: () => { try { return panel.isConnected && (panel.state === "open" || panel.state === "showing"); } catch (e) { return false; } },
                    // The funnel as drawn NOW (the tools may have been drawn again since: a sort,
                    // the theme), and the search field it ends: a text typed while choosing chips.
                    keep: () => [btn, funnel(), (row2 || bar).querySelector(".wv-bm-search-field")],
                    onOutside: () => {
                        const p: any = wvLivePlugin();
                        if (!p) return;
                        p._bmCloseLibChipPopup(win, "pane");
                        // The marks only (every pane of the window), never the tools drawn again:
                        // this runs at the mousedown of a press that may be on a tool, whose
                        // click must still find its node (lib/dismiss.ts calls it in capture).
                        p._wvBmpRender(win);
                    },
                });
            },
        };
    }

    /** One row: a folder (twisty, the dropdown's folder icon and name) or a bookmark (the
     *  dropdown's icon, label, tooltip and missing mark: bookmarks.ts _bmRowParts). */
    _wvBmpRow(doc: any, win: any, list: any, bm: any, level: number, isOpen: boolean) {
        const isFolder = bm.type === "folder";
        // The reader Bookmarks tab's row classes (its look, bmpReaderCss) beside the pane's own
        // (its behaviour). TRIAL (bookmarks layouts, 1.3.0-lefttabs.3).
        const row = wvHtmlEl(doc, "div", "wv-bmp-row wv-bm-reader-row" + (isFolder ? " wv-bmp-folder wv-bm-reader-folder" : ""));
        row.setAttribute("data-wv-bm-id", String(bm.id));
        row.setAttribute("data-wv-level", String(level));
        row.setAttribute("draggable", "true");
        row.style.setProperty("--wv-bmp-level", String(level));
        if (isFolder) {
            wvHtmlEl(doc, "span", "wv-bmp-twisty wv-bm-reader-chev" + (isOpen ? " open" : ""), undefined, row);
            row.setAttribute("aria-expanded", isOpen ? "true" : "false");
            const parts = this._bmFolderParts(doc, bm);
            parts.icon.classList.add("wv-bmp-icon", "wv-bm-reader-ic");
            parts.label.classList.add("wv-bm-reader-label");
            row.appendChild(parts.icon);
            row.appendChild(parts.label);
        }
        else {
            wvHtmlEl(doc, "span", "wv-bmp-spacer wv-bm-reader-chev wv-bm-reader-chev-spacer", undefined, row);
            const parts = this._bmRowParts(doc, win, bm);
            parts.icon.classList.add("wv-bmp-icon", "wv-bm-reader-ic");
            parts.label.classList.add("wv-bm-reader-label");
            row.appendChild(parts.icon);
            row.appendChild(parts.label);
            if (parts.badge) row.appendChild(parts.badge);
            if (parts.missing) row.classList.add("wv-bmp-missing");
            // The rich hover card, as in the dropdown (it floats beside the row in a panel
            // of its own: reader-panels.ts _wvReaderShowBmHoverCard).
            // MJT 2026-12-07 "Only on a real mouse move": armed by the first real move, not by an enter (lib/hover.ts).
            wvOnRealHover(row, () => {
                try { if (this._wvBmHoverHideTimer) { win.clearTimeout(this._wvBmHoverHideTimer); this._wvBmHoverHideTimer = null; } } catch (e) {}
                try { if (this._wvBmHoverTimer) win.clearTimeout(this._wvBmHoverTimer); } catch (e) {}
                this._wvBmHoverTimer = win.setTimeout(() => {
                    this._wvBmHoverTimer = null;
                    try { const p: any = wvLivePlugin(); if (p && row.isConnected && !WV_BMP_DRAG.has(win)) p._wvReaderShowBmHoverCard(null, doc, row, bm); } catch (e) {}
                }, 450);
            });
            row.addEventListener("mouseleave", () => {
                try { if (this._wvBmHoverTimer) { win.clearTimeout(this._wvBmHoverTimer); this._wvBmHoverTimer = null; } } catch (e) {}
                try { const p: any = wvLivePlugin(); if (p) p._wvReaderScheduleHideBmHoverCard(doc); } catch (e) {}
            });
        }
        list.appendChild(row);
        return row;
    }

    /** The store's entry a row stands for (the live one: a row can outlive a move). */
    _wvBmpEntryOf(row: any): any {
        try {
            const id = row && row.getAttribute("data-wv-bm-id");
            const loc = id ? this._bmLocate(id) : null;
            return loc ? loc.entry : null;
        } catch (e) { return null; }
    }

    /** A click on a row: a folder opens or closes in place; a bookmark goes where the
     *  dropdown's click goes, in this window; an orphan flashes. */
    _wvBmpRowClick(win: any, row: any, e: any) {
        try {
            if (!row) return;
            const bm = this._wvBmpEntryOf(row);
            if (!bm) return;
            if (bm.type === "folder") { this._wvBmpSetFolderOpen(win, bm.id); return; }
            if (row.classList.contains("wv-bmp-missing")) { this._bmFlashMissingRow(row, "wv-bmp-flash"); return; }
            try { this._wvReaderHideBmHoverCard(win.document); } catch (err) {}
            this._bmActivateBookmark(bm, e, win);
        } catch (err) { Zotero.debug("[Weavero] bookmarks pane: click err: " + err); }
    }

    // ---- what the centre shows (MJT 2026-11-27, "Highlight + top line") ----

    /** The collections-tree row the items list of `colPane`'s library view shows:
     *  getCollectionTreeRows()[0] (the singular getter throws on Zotero 11 betas), the view's
     *  own on a Zotero with library tabs; else the tree's focused row. */
    _wvBmpShownRow(win: any, colPane: any): any {
        try {
            const view = colPane && colPane.closest ? colPane.closest("library-view") : null;
            const host = (view && typeof view.getCollectionTreeRows === "function") ? view : (win && win.ZoteroPane);
            const rows = host && typeof host.getCollectionTreeRows === "function" ? host.getCollectionTreeRows() : null;
            if (rows && rows[0]) return rows[0];
        } catch (e) {}
        try { const cv = this._wvBmpTreeOf(win, colPane); return cv ? cv.getRow(cv.selection.focused) || null : null; }
        catch (e) { return null; }
    }

    /** Bookmark `bm` points at tree row `row` (a collection, a library / group / feed, a row of
     *  its own: a saved search, Unfiled, Duplicates, the Feeds row...). */
    _wvBmpPointsAt(bm: any, row: any): boolean {
        try {
            if (!bm || !row) return false;
            if (bm.type === "collection") return row.isCollection() && row.ref.libraryID === bm.libraryID && row.ref.key === bm.collectionKey;
            if (bm.type === "library") return !!this._bmTreeRowIsLibrary(row) && !!row.ref && row.ref.libraryID === bm.libraryID;
            if (bm.type === "treerow") return String(row.id) === String(bm.rowID);
        } catch (e) {}
        return false;
    }

    /** Every pane of `win`: the rows pointing at what its view shows take the "you are here"
     *  bar (each of them, a target bookmarked twice too), a CLOSED folder holding one a weaker bar and a tooltip naming it;
     *  and, in Bookmarks only, the "Current" block. Classes only, no redraw: it runs on
     *  every selection change of the trees (_wvBmpWatchTrees). */
    _wvBmpMark(win: any) {
        try {
            if (!win || win.closed || !this._wvBmpOn()) return;
            const doc = win.document;
            for (const colPane of wvViewEls(doc, BMP_COLL_PANE)) {
                const pane = this._wvBmpHostOf(colPane);
                if (!pane) continue;
                const shown = this._wvBmpShownRow(win, colPane);
                for (const r of Array.from(pane.querySelectorAll(":scope > .wv-bmp-list > .wv-bmp-section > .wv-bmp-row")) as any[]) {
                    const bm = this._wvBmpEntryOf(r);
                    let cur = false, held: { label?: string; collectionKey?: string } | null = null;
                    // A session bookmark points at the ACTIVE session, whatever the tree
                    // shows (session-bookmarks.ts): tested before, and without, a shown row.
                    const at = (c: { type?: string }) => c.type === "session" ? this._wvSessBmState(c) === "current"
                        : (!!shown && this._wvBmpPointsAt(c, shown));
                    if (bm) {
                        if (bm.type === "folder") held = r.getAttribute("aria-expanded") !== "true" && this._bmFlatten(bm.children || []).find(at) || null;
                        else cur = at(bm);
                    }
                    if (r.classList.contains("wv-bmp-current") !== cur) r.classList.toggle("wv-bmp-current", cur);
                    if (!bm || bm.type !== "folder") continue;
                    if (r.classList.contains("wv-bmp-holds") !== !!held) r.classList.toggle("wv-bmp-holds", !!held);
                    // The row's tooltip says why; the name's own (bookmarks.ts _bmFolderParts) would hide it over the name.
                    const label = r.querySelector(":scope > .wv-bm-label");
                    if (held) {
                        r.setAttribute("title", wvStr("weavero-bmpane-folder-holds", { name: this._bmShownLabel(held) || held.label || held.collectionKey || "" }));
                        if (label) label.removeAttribute("title");
                    }
                    else if (r.hasAttribute("title")) {
                        r.removeAttribute("title");
                        if (label) label.setAttribute("title", label.textContent);
                    }
                }
                this._wvBmpNowLine(win, pane, shown);
            }
        } catch (e) { Zotero.debug("[Weavero] _wvBmpMark err: " + e); }
    }

    /** What the "Current" line says of tree row `row`: its icon (the one its bookmark would
     *  have), its name, where it is (its library, then a sub-collection's parents, Library ›
     *  Parent: the muted part), its full path (the tooltip's), and whether a bookmark points
     *  at it. Null for a row no bookmark can point at. */
    _wvBmpDescribe(win: any, row: any): { key: string; name: string; where: string; full: string; icon: string; bookmarked: boolean } | null {
        try {
            const bm = this._wvBmpRecordFor(row);
            if (!bm) return null;
            const name = String(typeof row.getName === "function" ? row.getName() : "");
            const parents: string[] = [];
            if (row.isCollection()) {
                let p: any = row.ref.parentID ? Zotero.Collections.get(row.ref.parentID) : null, g = 0;
                while (p && g++ < 64) { parents.unshift(String(p.name)); p = p.parentID ? Zotero.Collections.get(p.parentID) : null; }
            }
            let lib = "";
            if (bm.type !== "library" && row.ref && row.ref.libraryID > 0) {
                try { lib = String(Zotero.Libraries.get(row.ref.libraryID).name || ""); } catch (e) {}
            }
            const where = [lib, ...parents].filter(Boolean).join(" › ");
            const full = [...parents, name].join(" › ");
            const icon = this._bmIconInfo(bm, win).image;
            const bookmarked = this._bmFlatten().some((b: any) => this._wvBmpPointsAt(b, row));
            return { key: String(row.id), name, where, full, icon, bookmarked };
        } catch (e) { return null; }
    }

    /** The record a bookmark of tree row `row` holds (bookmarks.ts _bmBookmarkTreeRow makes it). */
    _wvBmpRecordFor(row: any): any {
        try {
            if (!row || !row.id) return null;
            if (row.isCollection()) return { type: "collection", libraryID: row.ref.libraryID, collectionKey: row.ref.key };
            if (this._bmTreeRowIsLibrary(row)) return { type: "library", libraryID: row.ref.libraryID };
            if (this._bmTreeRowIsSpecial(row) || (typeof row.isFeeds === "function" && row.isFeeds())) {
                return { type: "treerow", rowID: String(row.id), libraryID: row.ref ? row.ref.libraryID : null };
            }
        } catch (e) {}
        return null;
    }

    /** `pane`'s "Current" block (shown in Bookmarks only, by the sheet): its label, then
     *  `shown`'s icon, name and where it is ("— in My Library › Parent", the rows' suffix), its
     *  + while no bookmark points at it. Rebuilt only when what it says changes. */
    _wvBmpNowLine(win: any, pane: any, shown: any) {
        const line = pane.querySelector(":scope > .wv-bmp-now");
        if (!line) return;
        const doc = win.document;
        const d = shown ? this._wvBmpDescribe(win, shown) : null;
        const head = pane.querySelector(":scope > .wv-bmp-now-head");
        if (head && head.getAttribute("data-wv-shown") !== (d ? "true" : "false")) head.setAttribute("data-wv-shown", d ? "true" : "false");
        let dark = false;
        try { dark = !!this._bmIsDark(win); } catch (e) {}
        const key = d ? [d.key, d.full, d.where, d.bookmarked ? 1 : 0, dark ? "d" : "l"].join("|") : "";
        if (line.getAttribute("data-wv-key") === key && line.hasAttribute("data-wv-shown")) return;
        line.setAttribute("data-wv-key", key);
        line.setAttribute("data-wv-shown", d ? "true" : "false");
        while (line.firstChild) line.firstChild.remove();
        if (!d) { line.removeAttribute("title"); line.removeAttribute("data-wv-row"); return; }
        line.setAttribute("data-wv-row", d.key);
        line.setAttribute("title", wvStr("weavero-bmpane-now-tip", { name: d.full }));
        const icon = wvHtmlEl(doc, "img", "wv-bmp-icon", undefined, line);
        icon.setAttribute("src", d.icon);
        icon.setAttribute("width", "16");
        icon.setAttribute("height", "16");
        const name = wvHtmlEl(doc, "span", "wv-bmp-now-name", d.name, line);
        if (d.where) wvHtmlEl(doc, "span", "wv-bm-sublabel", wvStr("weavero-bm-sublabel-in", { title: d.where }), name);
        const add = wvHtmlEl(doc, "button", "wv-bmp-now-add", undefined, line);
        add.setAttribute("type", "button");
        add.setAttribute("title", wvStr("weavero-bmpane-now-add"));
        add.setAttribute("aria-label", wvStr("weavero-bmpane-now-add"));
        add.hidden = d.bookmarked;
        // The dropdown's "+" (bookmarks.ts BM_MENU_ADD_ICON's drawing).
        const svg = wvSvgEl(doc, "svg", { viewBox: "0 0 16 16", width: 16, height: 16 }, add);
        wvSvgEl(doc, "path", { d: "M7 7V2h2v5h5v2H9v5H7V9H2V7z", fill: "currentColor" }, svg);
        add.addEventListener("click", (e: any) => {
            try {
                e.stopPropagation();
                const p: any = wvLivePlugin();
                if (p) p._wvBmpNowAdd(win, line);
            } catch (err) {}
        });
    }

    /** A click on the "Now showing" line: the layout's "only" off (the tabs' Collections tab),
     *  the tree with that row in view (placed as a bookmark's click places it,
     *  _bmPlaceCollectionRow). */
    _wvBmpNowClick(win: any, line: any) {
        try {
            const id = line.getAttribute("data-wv-row");
            // TRIAL (feeds tab, 1.3.0-lefttabs.4): the view that holds the row (a feed, the Feeds
            // row: Feeds).
            let tab: WvLtTab = "collections";
            try { if (id && typeof this._wvFtTabForRowID === "function" && this._wvFtOn()) tab = this._wvFtTabForRowID(id); } catch (e) {}
            // The line's own library view on that view (TRIAL, per library tab,
            // 1.3.0-lefttabs.5), when the column switches views.
            if (this._wvLtOn()) this._wvBmpSetTab(win, tab, line);
            if (!id) return;
            const zp = win.ZoteroPane;
            win.requestAnimationFrame(() => {
                try { const p: any = wvLivePlugin(); if (p) p._bmPlaceCollectionRow(zp, id); } catch (e) {}
            });
        } catch (e) { Zotero.debug("[Weavero] bookmarks pane: now-line click err: " + e); }
    }

    /** The "Now showing" line's +: what the line names bookmarked (bookmarks.ts
     *  _bmBookmarkTreeRow, the collections menu's Bookmark Collection path). */
    async _wvBmpNowAdd(win: any, line: any) {
        try {
            const col = line.closest ? line.closest("[id^='" + BMP_COLL_PANE + "']") : null;
            const row = col ? this._wvBmpShownRow(win, col) : null;
            if (!row || String(row.id) !== line.getAttribute("data-wv-row")) return false;
            return await this._bmBookmarkTreeRow(row);
        } catch (e) { Zotero.debug("[Weavero] bookmarks pane: now-line add err: " + e); return false; }
    }

    /** Each collections tree of `win` tells the panes when its selection changes (Zotero's own
     *  select binding, libraryTree.js createEventBinding): the marks follow, and row 1's jumps
     *  learn the row last viewed in its section (left-jumps.ts _wvLjNote). Given back by
     *  _wvBmpUnwatchTrees. */
    _wvBmpWatchTrees(win: any) {
        try {
            for (const colPane of wvViewEls(win.document, BMP_COLL_PANE)) {
                const cv = this._wvBmpTreeOf(win, colPane);
                if (!cv || WV_BMP_SEL.has(cv) || !cv.onSelect || typeof cv.onSelect.addListener !== "function") continue;
                const fn = () => {
                    try { const p: any = wvLivePlugin(); if (p) { p._wvBmpMark(win); p._wvLjNote(cv); } } catch (e) {}
                };
                cv.onSelect.addListener(fn);
                WV_BMP_SEL.set(cv, fn);
            }
        } catch (e) {}
    }

    _wvBmpUnwatchTrees(win: any) {
        try {
            const trees: any[] = [];
            try { if (win.ZoteroPane && win.ZoteroPane.collectionsView) trees.push(win.ZoteroPane.collectionsView); } catch (e) {}
            try { for (const v of (win.ZoteroPane && win.ZoteroPane.libraryViews) || []) if (v && v.collectionsView) trees.push(v.collectionsView); } catch (e) {}
            for (const cv of trees) {
                const fn = WV_BMP_SEL.get(cv);
                if (!fn) continue;
                try { cv.onSelect.removeListener(fn); } catch (e) {}
                WV_BMP_SEL.delete(cv);
            }
        } catch (e) {}
    }

    // ---- drag and drop ----

    _wvBmpClearDrop(list: any) {
        try {
            if (!list) return;
            list.classList.remove("wv-bmp-drop-on");
            for (const r of list.querySelectorAll(".wv-bmp-drop-before, .wv-bmp-drop-after, .wv-bmp-drop-on")) {
                r.classList.remove("wv-bmp-drop-before", "wv-bmp-drop-after", "wv-bmp-drop-on");
            }
        } catch (e) {}
    }

    _wvBmpTypes(dt: any): string[] {
        try { return Array.from((dt && dt.types) || []).map(String); } catch (e) { return []; }
    }

    /** Where on `row` a bookmark drag lands: before / after it, or into a folder (its
     *  middle half), as the dropdown's rows (bookmarks.ts _bmAttachDragHandlers). */
    _wvBmpDropMode(row: any, e: any): string {
        try {
            const r = row.getBoundingClientRect();
            const y = e.clientY - r.top;
            if (row.classList.contains("wv-bmp-folder")) {
                if (y < r.height * 0.25) return "before";
                if (y > r.height * 0.75) return "after";
                return "into";
            }
            return y > r.height / 2 ? "after" : "before";
        } catch (e2) { return "after"; }
    }

    /** The collection a row's bookmark points to, when it is one that exists. */
    _wvBmpCollectionOf(row: any): any {
        try {
            const bm = row ? this._wvBmpEntryOf(row) : null;
            if (!bm || bm.type !== "collection") return null;
            return Zotero.Collections.getByLibraryAndKey(bm.libraryID, bm.collectionKey) || null;
        } catch (e) { return null; }
    }

    /** Zotero's drop effect for items onto a collection row (collectionTree.jsx onDragOver):
     *  none into the collection they come from, a copy from anything but a collection or from
     *  another library, a move with Shift (Cmd on macOS), never a move of a selection spanning
     *  libraries. */
    _wvBmpItemEffect(e: any, treeRow: any): string {
        try {
            const dt = e.dataTransfer;
            const DD: any = Zotero.DragDrop;
            const src = DD && typeof DD.getDragSource === "function" ? DD.getDragSource(dt) : null;
            if (src) {
                if (src.id === treeRow.id) return "none";
                if (!src.isCollection()) return "copy";
                if (src.ref.libraryID !== treeRow.ref.libraryID) return "copy";
            }
            const move = Zotero.isMac ? !!e.metaKey : !!e.shiftKey;
            const data = DD.getDataFromDataTransfer(dt);
            const items = Zotero.Items.get((data && data.data) || []);
            if (new Set(items.map((i: any) => i.libraryID)).size > 1) return move ? "none" : "copy";
            return move ? "move" : "copy";
        } catch (err) { return "copy"; }
    }

    /** Whether the dragged items can go into `col`: Zotero's own check where it has one that
     *  takes a row outside the tree (canDropOnTreeRow, Zotero 11); on Zotero 10, top-level items
     *  of the collection's own library, the library editable (what the fallback drop adds).
     *  Zotero's check reads `Zotero.DragDrop.currentDragSource.isTrash()` unguarded: items
     *  dragged from the items list carry their row (itemTree onDragStart); a drag without
     *  one throws there and is refused (the catch). */
    _wvBmpCanDropItems(cv: any, treeRow: any, dt: any): boolean {
        try {
            if (cv && typeof cv.canDropOnTreeRow === "function" && typeof cv.dropOnTreeRow === "function") return !!cv.canDropOnTreeRow(treeRow, 0, dt);
            const lib = Zotero.Libraries.get(treeRow.ref.libraryID);
            if (!lib || !lib.editable) return false;
            const data = Zotero.DragDrop.getDataFromDataTransfer(dt);
            const items = Zotero.Items.get((data && data.data) || []);
            return items.length > 0 && items.some((i: any) => i.libraryID === treeRow.ref.libraryID && i.isTopLevelItem() && !treeRow.ref.hasItem(i.id));
        } catch (e) { return false; }
    }

    /** dragover on the list (`row`: the row under the pointer, null on the empty part). True
     *  when the pane takes the drag. */
    _wvBmpDragOver(row: any, e: any, list?: any): boolean {
        try {
            const dt = e.dataTransfer;
            const types = this._wvBmpTypes(dt);
            list = list || (row && row.closest ? row.closest(".wv-bmp-list") : null);
            // The list's own window, never the newest one: no list, no drop (bookmarks-layouts
            // plan 2026-12-05, shared defect (d); design skill 3.4).
            const win = winOf(row || list);
            if (!win) return false;
            this._wvBmpClearDrop(list);
            // A bookmark of this pane: before / after / into -- in the manual order only, as
            // in the dropdown (a sorted view's places would be a lie).
            if (types.includes(BMP_DRAG)) {
                if (this._wvReaderBmSortMode("library") !== "manual") return false;
                const id = WV_BMP_DRAG.get(win) || "";
                let mode = "end";
                if (row) {
                    if (row.getAttribute("data-wv-bm-id") === id) return false;
                    mode = this._wvBmpDropMode(row, e);
                    const dragged = id ? this._bmLocate(id) : null;
                    const target = this._wvBmpEntryOf(row);
                    if (dragged && target && dragged.entry.type === "folder" && this._bmIsDescendant(target.id, dragged.entry)) return false;
                    row.classList.add(mode === "before" ? "wv-bmp-drop-before" : mode === "after" ? "wv-bmp-drop-after" : "wv-bmp-drop-on");
                }
                else if (list) list.classList.add("wv-bmp-drop-on");
                e.preventDefault();
                try { dt.dropEffect = "move"; } catch (err) {}
                return true;
            }
            // Items over a collection's bookmark: into that collection.
            const col = row ? this._wvBmpCollectionOf(row) : null;
            if (types.includes("zotero/item") && col) {
                const cv = this._wvBmpTreeOf(win, row);
                const treeRow = new Zotero.CollectionTreeRow(cv, "collection", col, 0);
                let effect = this._wvBmpCanDropItems(cv, treeRow, dt) ? this._wvBmpItemEffect(e, treeRow) : "none";
                if (cv && typeof cv.setDropEffect === "function") cv.setDropEffect(e, effect);
                else { try { dt.dropEffect = effect; } catch (err) {} }
                if (effect === "none") return false;
                e.preventDefault();
                row.classList.add("wv-bmp-drop-on");
                return true;
            }
            // Zotero objects: bookmarked, as on the toolbar button -- items only on the empty
            // part (on another bookmark they would look filed into it).
            const bookmarkable = types.includes("zotero/collection") || types.includes("zotero/search") || types.includes("weavero/library")
                || (types.includes("zotero/item") && !row);
            if (bookmarkable) {
                e.preventDefault();
                try { dt.dropEffect = "copy"; } catch (err) {}
                if (list) list.classList.add("wv-bmp-drop-on");
                return true;
            }
            return false;
        } catch (err) { return false; }
    }

    /** drop on the list. Resolves true when the pane took it. */
    async _wvBmpDrop(row: any, e: any, list?: any): Promise<boolean> {
        try {
            const dt = e.dataTransfer;
            const types = this._wvBmpTypes(dt);
            list = list || (row && row.closest ? row.closest(".wv-bmp-list") : null);
            const win = winOf(row || list);
            if (!win) return false;
            this._wvBmpClearDrop(list);
            if (types.includes(BMP_DRAG)) {
                if (this._wvReaderBmSortMode("library") !== "manual") return false;
                e.preventDefault();
                let id = "";
                try { id = dt.getData(BMP_DRAG) || dt.getData("text/plain") || ""; } catch (err) {}
                id = id || WV_BMP_DRAG.get(win) || "";
                WV_BMP_DRAG.delete(win);
                if (!id) return false;
                const targetId = row ? row.getAttribute("data-wv-bm-id") : null;
                if (targetId === id) return false;
                const mode = row ? this._wvBmpDropMode(row, e) : "after";
                await this._bmMove(id, targetId, mode);
                if (mode === "into" && targetId) this._wvBmpSetFolderOpen(win, targetId, true);
                this._wvBmpRender(win);
                return true;
            }
            const col = row ? this._wvBmpCollectionOf(row) : null;
            if (types.includes("zotero/item") && col) {
                const cv = this._wvBmpTreeOf(win, row);
                const treeRow = new Zotero.CollectionTreeRow(cv, "collection", col, 0);
                const effect = this._wvBmpItemEffect(e, treeRow);
                try { Zotero.DragDrop.currentDropEffect = null; } catch (err) {}
                if (effect === "none" || !this._wvBmpCanDropItems(cv, treeRow, dt)) return false;
                e.preventDefault();
                if (cv && typeof cv.dropOnTreeRow === "function") {
                    if (typeof cv.canDropOnTreeRowAsync === "function" && !(await cv.canDropOnTreeRowAsync(treeRow, 0, dt))) return false;
                    await cv.dropOnTreeRow(e, treeRow, effect);
                    return true;
                }
                return await this._wvBmpAddItemsZ10(col, dt, effect);
            }
            const bookmarkable = types.includes("zotero/collection") || types.includes("zotero/search") || types.includes("weavero/library")
                || (types.includes("zotero/item") && !row);
            if (bookmarkable) {
                e.preventDefault();
                // Read now: a drop's data is gone after an await.
                const get = (t: string) => { try { return types.includes(t) ? (dt.getData(t) || "") : ""; } catch (err) { return ""; } };
                await this._bmDropAdd(get("zotero/item"), get("zotero/collection"), get("zotero/search"), get("weavero/library"));
                return true;
            }
            return false;
        } catch (err) { Zotero.debug("[Weavero] bookmarks pane: drop err: " + err); return false; }
    }

    /** Zotero 10 has no drop onto a row outside the tree: the same-library top-level items go
     *  into the collection as its onDrop adds them (a move takes them out of the collection they
     *  were dragged from, in the same transaction). */
    async _wvBmpAddItemsZ10(col: any, dt: any, effect: string): Promise<boolean> {
        const data = Zotero.DragDrop.getDataFromDataTransfer(dt);
        const src: any = Zotero.DragDrop.getDragSource ? Zotero.DragDrop.getDragSource(dt) : null;
        const items = Zotero.Items.get((data && data.data) || []).filter((i: any) => i.libraryID === col.libraryID && i.isTopLevelItem());
        if (!items.length) return false;
        const ids = items.map((i: any) => i.id);
        await Zotero.DB.executeTransaction(async () => {
            const c = await Zotero.Collections.getAsync(col.id);
            await c.addItems(ids);
            const moved = effect === "move" && src && typeof src.isCollection === "function" && src.isCollection() && src.ref.id !== col.id;
            if (moved) await src.ref.removeItems(ids);
            wvStageNativeUndo(moved ? "undo-action-move-to-collection" : "undo-action-add-to-collection", { count: ids.length });   // as its onDrop
        });
        return true;
    }

    // ---- redraws, watches ----

    /** Every window's panes redrawn once for a burst (a store write, a target deleted). */
    _wvBmpRefreshAll(force?: boolean) {
        if (force) this._wvBmpRefreshForce = true;
        if (this._wvBmpRefreshPending) return;
        this._wvBmpRefreshPending = true;
        wvTimeout(() => {
            const p: any = wvLivePlugin();
            if (!p) return;
            p._wvBmpRefreshPending = false;
            const f = !!p._wvBmpRefreshForce;
            p._wvBmpRefreshForce = false;
            for (const w of wvMainWins()) { try { p._wvBmpRender(w, f); } catch (e) {} }
        }, 30);
    }

    /** bookmarks.ts _bmPersist: the store changed. */
    _wvBmpStoreChanged() {
        try { if (this._wvBmpOn()) this._wvBmpRefreshAll(); } catch (e) {}
    }

    /** The settings and Zotero's deletions, watched once per instance (given back in
     *  _wvBmpTeardown). */
    _wvBmpWatch() {
        if (this._wvBmpWatching) return;
        this._wvBmpWatching = true;
        try {
            // The layout itself (bm-layouts.ts: a live switch in every window), its gate, the
            // Feeds view (TRIAL, feeds tab), the library bookmarks.
            // The two that change the layout SHOWN register the defaults that follow it first
            // (prefs-table.ts `layoutDef`: the Feeds tab off by default in v125, MJT 2026-12-06),
            // so the wiring below reads the new one. So does the Feeds tab's choice made in
            // Settings (prefs-table.ts `choice`), changed by a reset or a restore of the settings.
            // bmToolbar.shown: layout D's row 1 hidden shows v1.2.5's layout (bm-layouts.ts _wvBmLayout, citetab.10).
            this._wvBmpPrefObs = ["bookmarksLayout", "bmToolbar.shown", FT_PREF, FT_CHOICE, "leftTabs.order", "leftTabLock", "leftTabLock.heights", "leftBar.home", "bookmarksLayouts", "enableLibraryBookmarks", "enableBookmarks"].map((n) =>
                Zotero.Prefs.registerObserver("weavero." + n, () => {
                    const p: any = wvLivePlugin();
                    if (!p) return;
                    if (n === "bookmarksLayout" || n === "bmToolbar.shown" || n === "bookmarksLayouts" || n === FT_CHOICE) { try { p._wvPrefLayoutDefaultsSync(); } catch (e) {} }
                    p._wvBmLayoutWireAll();
                }));
        } catch (e) { this._wvBmpPrefObs = []; }
        try {
            // A target deleted, trashed or restored: its row's missing mark.
            this._wvBmpNotifierID = Zotero.Notifier.registerObserver({
                notify: (event: string, type: string) => {
                    try {
                        const p: any = wvLivePlugin();
                        // Row 1's pins show a collection's or a saved search's live name and letter (left-pins.ts), Bookmarks tab or not.
                        if (p && event === "modify" && (type === "collection" || type === "search")) p._wvTbPinRefreshAll();
                        if (!p || !p._wvBmpOn()) return;
                        if (type === "item" && event === "modify") return;
                        p._wvBmpRefreshAll(true);
                    } catch (e) {}
                },
            }, ["collection", "search", "item", "group", "feed"], "wvBookmarksPane");
        } catch (e) { this._wvBmpNotifierID = null; }
        // TRIAL (feeds tab, 1.3.0-lefttabs.4): the [Feeds] button's count (feeds-tab.ts).
        try { this._wvFtWatch(); } catch (e) {}
    }

    _wvBmpWatchTheme(win: any) {
        try {
            if (WV_BMP_MQ.has(win) || !win.matchMedia) return;
            const mq = win.matchMedia("(prefers-color-scheme: dark)");
            const fn = () => { try { const p: any = wvLivePlugin(); if (p) p._wvBmpRender(win); } catch (e) {} };
            mq.addEventListener("change", fn);
            WV_BMP_MQ.set(win, { mq, fn });
        } catch (e) {}
    }

    // ---- teardown ----

    /** Everything of the list out of `win`: every layout's parts (bm-layouts.ts
     *  _wvBmLayoutRemoveWin: each layout's unmount, the hosts, the modes, the layouts' sheets),
     *  anything an older build left, the sheets, the theme watch. The window's state stays (a
     *  string on the window). */
    _wvBmpRemoveWin(win: any) {
        try {
            const doc = win && win.document;
            if (!doc) return;
            try { this._wvReaderHideBmHoverCard(doc); } catch (e) {}
            try { this._wvBmLayoutRemoveWin(win); } catch (e) {}
            for (const el of Array.from(doc.querySelectorAll(".wv-bmpane, .wv-bmpane-splitter")) as any[]) { try { el.remove(); } catch (e) {} }
            for (const colPane of wvViewEls(doc, BMP_COLL_PANE)) {
                try { this._wvBmpSetMode(win, colPane, null); } catch (e) {}
            }
            // A column the view list no longer reaches (a closed library tab's, an older build's).
            for (const el of Array.from(doc.querySelectorAll("[data-wv-bmp-mode]")) as any[]) { try { el.removeAttribute("data-wv-bmp-mode"); } catch (e) {} }
            wvRemoveStyle(doc, BMP_STYLE_ID);
            // The funnel's side popup, if the pane's; the dropdown's sheet, unless the
            // dropdown is open (it puts it back at every opening).
            try { this._bmCloseLibChipPopup(win, "pane"); } catch (e) {}
            if (!doc.getElementById("wv-bookmarks-popup")) wvRemoveStyle(doc, BM_STYLE_ID);
            this._wvBmpUnwatchTrees(win);
            const h = WV_BMP_MQ.get(win);
            if (h) { try { h.mq.removeEventListener("change", h.fn); } catch (e) {} WV_BMP_MQ.delete(win); }
            WV_BMP_DRAG.delete(win);
            WV_BMP_FS.delete(win);
        } catch (e) { Zotero.debug("[Weavero] _wvBmpRemoveWin err: " + e); }
    }

    /** destroy(): every window's panes out, the watches given back. */
    _wvBmpTeardown() {
        // TRIAL (feeds tab, 1.3.0-lefttabs.4): the Feeds tab's rule off and its trees rebuilt
        // first, while the hidden collections' layer is still there (feeds-tab.ts).
        try { this._wvFtTeardown(); } catch (e) {}
        try {
            for (const id of (this._wvBmpPrefObs || [])) { try { Zotero.Prefs.unregisterObserver(id); } catch (e) {} }
            this._wvBmpPrefObs = [];
            if (this._wvBmpNotifierID) { try { Zotero.Notifier.unregisterObserver(this._wvBmpNotifierID); } catch (e) {} }
            this._wvBmpNotifierID = null;
            this._wvBmpWatching = false;
            this._wvBmpPreloaded = false;
            for (const w of wvMainWins()) this._wvBmpRemoveWin(w);
        } catch (e) { Zotero.debug("[Weavero] _wvBmpTeardown err: " + e); }
    }
}

const _bmpDescriptors = Object.getOwnPropertyDescriptors(_BookmarksPaneMixin.prototype);
delete (_bmpDescriptors as any).constructor;
export const bookmarksPaneMethods = _bmpDescriptors;
