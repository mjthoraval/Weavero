// Module: tabs-menu (the "List all tabs" dropdown chevron at the
// right of the tab strip) plus the tab-bar decoration overlays.
//
// - Library grouping: re-orders rows by library, adds dim section
//   headers above each group, hides rows whose library is filtered
//   out (per-library tickbox).
// - File-type filter popup: funnel button + per-attachment-kind
//   tristate toggles, mirrored on the items-tree filter pane.
// - Settings popup: gear button with "Sort Tabs by Library" + "Show
//   Annotations Count" toggles.
// - Tab-bar decoration: group-library glyph + tinted background +
//   custom tooltip on tabs whose item lives in a non-User library.
// - Annotation-count badge: matches the item-pane attachment-row
//   layout (12×12 themed icon + count).
//
// Mixed onto WeaveroPlugin.prototype from src/index.ts via
// defineProperties (see modules/annotation.ts for the pattern).

import { wvDoiUrl } from "../lib/text";
import { winOf, wvSetBoolAttr, wvHtmlEl, wvIsHiddenOrCollapsed, wvTouch, wvInPopup } from "../lib/dom";
import { wvLivePlugin } from "../lib/live";
import { wvFoldForSearch } from "../lib/fold";
import { wvOpenedInstance } from "../lib/compat";
import { wvInjectStyle, wvRemoveStyle, wvTagPaint } from "../lib/style";
import { wvOutsideClick, wvDismissOff } from "../lib/dismiss";
import { wvAltPress, wvPopupEscape, wvPopupEscapeOff } from "../lib/popup-keys";
import { wvTriMap, wvTriSets } from "../lib/tri-state";
import { wvWrap, wvUnwrap } from "../lib/wrap";
import { wvClosedPop, wvClosedStamp, wvClosedOursFirst } from "../lib/closed-order";
import { wvListen, wvListener, wvUnlisten } from "../lib/listen";
import { wvStoreWrite, wvStoreRead, wvStoreRemove } from "../lib/store";
import type { WvStoreReadResult } from "../lib/store";
import type { WvWindowStoreHold } from "../lib/windows";
import { wvClosedBack, wvMainPartFrom, wvStoreEntryItems } from "../lib/closed-windows";
import { WvUnsaved, wvStoreSave, wvUnsavedAfter, wvUnsavedNotice, wvUnsavedOver, wvUnsavedPref, wvUnsavedRefused } from "../lib/unsaved";
import { wvTimeout, wvSleep } from "../lib/timers";
import { wvTabItemRef } from "../lib/load-items";
import { wvSavedDocs, wvSavedEntryKey, wvSavedIsDoc, wvSavedOrder, wvSavedResolve, wvSavedTabKeyed, wvSavedWindowShownIn, type WvSavedDocTab } from "../lib/saved-windows";
import { wvSavedKeyRest, wvSavedLoad, wvSavedLook } from "./saved-look";
import { wvMenuItem, wvMMRegister, wvMMUnregister } from "../lib/menu";
import { wvCloseLeaves, wvCloseQuits, wvFirstDocTab, wvFirstMovableIndex, wvIsFixedLibraryTab, wvIsLibraryTabID, wvLastMainWindow, wvLibraryTabPinned, wvMainWins, wvNativeWindows, wvSelectLibraryTab, wvStoredFromSaved, wvTabsToCome, wvWindowArgs, wvWindowPutAway, wvWinType, wvZoteroPinsLibraryTabs, wvZoteroPinsTabs } from "../lib/windows";
import { wvTabCame } from "../lib/tab-place";
import { wvActedEnd, wvActedIn, wvActedWatch, type WvActed } from "../lib/user-acted";
import { wvStartRepairBegin, type WvStartRepair } from "../lib/start-repair";
import { wvTabSessionHooksOn, wvRestoreBegin, wvRestoreEnd, wvZoteroSession, wvBootPaneStates, wvMissingSavedTabs, wvStoppedRestoreGap, wvTabSessionRestored, wvTabSessionListRan, wvTabSessionListWent, wvOtherPluginRestores, wvTabContentType, wvOnlyTabType, wvTabSessionErrText, wvMayBeFirstWindow, wvSavedTabGone, WvBootPaneState, WvSavedTab, WvRepairTabs } from "../lib/tab-session";
import { wvAccel } from "../lib/keys";
import { WV_BL_PLUGIN_ID } from "./backlinks";
import { wvSvgEl } from "../lib/svg";
import { wvIsWebURL } from "../lib/links";
import { WV_GROUPLIB_BADGE_SVG } from "../lib/library-badge";
import { wvTabsFileName, wvTabsMenuItemOf, wvTabsMenuUnloadedRow, wvTabsMenuItemless } from "../lib/tabs-rows";
import { wvTmParse, wvTmMatch, wvTmBoldRanges, wvTmMakeFields, WvTmIndex, wvTmRunPass, wvTmTagNames } from "../lib/tabs-match";
import type { WvTmQuery, WvTmResult, WvTmFolds, WvTmFields, WvTmFieldsInput, WvTmWhy } from "../lib/tabs-match";
import { wvTtActive, wvTtPasses, wvTtCollect, wvTtCompare, wvTtShown, WV_TT_FIELD_FROM } from "../lib/tabs-tags";
import type { WvTtFilter, WvTtTab, WvTtChip } from "../lib/tabs-tags";
import { WV_FUNNEL_DATA_URI } from "./constants";
import { wvAttachmentFileKind } from "./filter";
import { wvRcOnStackPush, wvRcOnStackTaken } from "./recently-closed";
import { wvL10n, wvStr, wvDataLabel } from "../lib/l10n";
import { wvPaneOwnUnwire, wvPaneOwnWire } from "../lib/pane-own";
import { wvOpenSplitAfter } from "../lib/split-open";
import { WV_LOAD_LOOK_MS, wvIfLoadBreaks, wvLoadsUnwire, wvLoadsWire, wvReaderCloseUnwire, wvReaderGone, wvReaderMoved, wvReaderOpened, wvTabLoad } from "../lib/tab-load";

/** Where the record of a window that closes goes (_wvWindowRecordKept). */
interface WvWindowRecordStore {
    /** The notice's name and title (lib/unsaved.ts). */
    store: string; titleID: string;
    list(): object[];
    write(): Promise<WvUnsaved>;
    /** The write was refused and the record is out of the list again. */
    undone(): void;
}
/** A saved main window, as Save and Close stores it (_wvSaveAndCloseWindow) and
 *  Recently Closed keeps a Zotero 10 managed window. */
interface WvSavedMainEntry {
    tabs?: unknown;
    geom?: unknown;
    wvMainState?: unknown;
    glyph?: number | null;
    name?: string;
    named?: boolean;
}

/** An entry of Weavero's closed stack (_wvClosedPush): a reader window (reader.ts)
 *  or a group (tab-groups.ts). */
interface WvClosedStackEntry {
    kind?: string;
    /** `missing`: could not come back into the window before it was closed (reader.ts). */
    tabs?: Array<{ itemID?: number; isNote?: boolean; grp?: string | null; missing?: boolean }>;
    groupIds?: string[];
    groupID?: string;
    name?: string;
    color?: string;
    members?: Array<{ libraryID: number; itemKey: string }>;
    /** A group that was all of a reader window, and that window's name (lib/group-close.ts). */
    ownWindow?: { name: string };
    /** A main window (Zotero 10): its entry in Recently Closed, and how many documents it had. */
    rcId?: string; count?: number;
    /** Its place in the stack (_wvClosedPush). */
    seq?: number;
}

/** When each window's place last changed (ms), for the taskbar badge's drag
 *  test (_wvOvDragLive). Keyed by window, so a closed one is not kept. */
const wvOvMoveSeen = new WeakMap<any, number>();

/** The three entries both tab menus add for the clicked tab's item -- "View
 *  Online", "Show File" / "Show in Finder", "Open in External Viewer" --
 *  the main window's as MenuManager entries (`_wvTabMenuManagerEntries`),
 *  the reader window's as XUL items (its popup builder); one list since
 *  2026-10-21 (survey 2026-10-06 §4, main / reader twins). `marker` is the
 *  attribute the main window's repositioner finds an entry by. Everything
 *  is read at show time for the item under the pointer. */
export interface WvTabMenuEntry {
    key: string;
    marker: string;
    /** The entry's weavero.ftl message (+ args). */
    l10n: (p: any) => { id: string, args?: any };
    /** The icon URL for `item` (null = the entry's default). */
    icon: (p: any, item: any) => string | null;
    visible: (p: any, item: any) => boolean;
    run: (p: any, item: any) => void | Promise<void>;
}

export const WV_TAB_MENU_ENTRIES: WvTabMenuEntry[] = [
    {
        key: "viewOnline", marker: "data-wv-tab-viewonline",
        l10n: () => ({ id: "weavero-menu-tab-view-online" }),
        // The items-list menu's glyphs (scss/components/_menu: view-online ->
        // globe, show-file -> folder-open).
        icon: () => "chrome://zotero/skin/16/universal/globe.svg",
        visible: (p, item) => !!(item && p._wvViewOnlineURL(item)),
        run: (p, item) => {
            const url = item && p._wvViewOnlineURL(item);
            const mw: any = Zotero.getMainWindow();
            if (url && mw && mw.ZoteroPane) { mw.ZoteroPane.loadURI(url); try { mw.focus(); } catch (e) {} }
        },
    },
    {
        key: "showFile", marker: "data-wv-tab-showfile",
        l10n: () => ({ id: "weavero-menu-tab-show-file", args: { platform: (Zotero as any).isMac ? "mac" : "other" } }),
        icon: () => "chrome://zotero/skin/16/universal/folder-open.svg",
        visible: (p, item) => { const att = item && p._wvTabItemParts(item).att; return !!(att && att.isFileAttachment && att.isFileAttachment()); },
        run: async (p, item) => {
            const att = item && p._wvTabItemParts(item).att;
            const mw: any = Zotero.getMainWindow();
            if (att && mw && mw.ZoteroPane) await mw.ZoteroPane.showAttachmentInFilesystem(att.id);
        },
    },
    {
        key: "externalViewer", marker: "data-wv-tab-external",
        l10n: () => ({ id: "weavero-menu-open-external-viewer" }),
        // The attachment-type glyph Zotero's "Open PDF in New Tab" would target
        // (same order as getBestAttachments), so the entry reads as "file of
        // type X"; the entry's default (the Weavero link icon) without one.
        icon: (p, item) => { const att = item && p._wvGetBestAttachmentSync(item); return (att && p._wvAttachmentIconURL(att)) || null; },
        visible: (p, item) => !!(p._getEnableOpenExternalViewer() && item && p._wvGetBestAttachmentSync(item)),
        // Zotero.launchFile, the API Open PDF uses: it hands off to the OS app
        // unconditionally (viewAttachment(..., true) honours the
        // fileHandler.<kind> prefs and can keep the file inside a Zotero tab).
        // Never a program, a file not here fetched or said: the items list's
        // opener (pane.ts; guard test/open-guard.spec.js).
        run: async (p, item) => { if (item) await p._wvOpenItemsExternal([item]); },
    },
];

/** A window as the restore/quit trace names it: its kind and its window id,
 *  never its title -- a reader window's title is the item's. */
function wvTraceWin(w: any): string {
    try {
        const de = w && w.document && w.document.documentElement;
        const kind = (de && de.getAttribute("windowtype")) || "window";
        let id: any = "?";
        try { id = w.docShell.outerWindowID; } catch (e) {}
        return kind + "#" + id;
    } catch (e) { return "window"; }
}

// Zotero_Tabs is the per-window globals — it's declared as `any`
// rather than imported from zotero-types because zotero-types
// doesn't ship a typing for the runtime per-window global yet.
declare const Zotero_Tabs: any;

/** The parts of Zotero's <item-details> (itemDetails.js) and of a plugin's section in it
 *  (itemPaneSectionElementBase.mjs) that _wvWireOwedSections reads. */
interface WvItemDetails extends HTMLElement {
    skipRender?: boolean;
    _pendingRender?: boolean;
    _handleTabSelect?(...a: unknown[]): unknown;
    isPaneVisible?(paneID: string): boolean;
}
interface WvItemSection extends HTMLElement {
    skipRender?: boolean;
    _syncRenderPending?: boolean;
    _asyncRenderPending?: boolean;
    render?(): unknown;
    asyncRender?(): Promise<unknown> | undefined;
}

// Single source of truth for the anchor-window marker (solid Material anchor,
// 24-unit grid). Used BOTH as an inline <svg> in the List-all-tabs Window header
// and as a CSS mask on the anchor window's library tab — edit here only.
const WV_ANCHOR_VIEWBOX = "0 0 24 24";
const WV_ANCHOR_PATH = "M17 15l1.55 1.55c-.96 1.69-3.33 3.04-5.55 3.37V11h3V9h-3V7.82C14.16 7.4 15 6.3 15 5c0-1.65-1.35-3-3-3S9 3.35 9 5c0 1.3.84 2.4 2 2.82V9H8v2h3v8.92c-2.22-.33-4.59-1.68-5.55-3.37L7 15l-4-3v3c0 3.88 4.92 7 9 7s9-3.12 9-7v-3l-4 3zM12 4c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1z";

// Window-type glyphs for the OS window title. Taskbar hover previews,
// Task View (Win+Tab) and Alt-Tab all render `document.title` as the
// caption, so a 2-char prefix is the one per-window mark that's legible
// there (an in-window pill scales down to invisible in a ~250px live
// thumbnail — tested 2026-07-11). Shape FAMILY = window kind (anchor
// mark / square = main, circle = reader); the fill variant tells
// same-kind windows apart. MONOCHROME BMP Geometric Shapes only: the
// taskbar preview caption is drawn by the legacy GDI text renderer,
// which has no colour-emoji support — coloured squares (U+1F7E6…) have
// no monochrome fallback and render as tofu boxes there (tested
// 2026-07-11). The informative selected-tab part of the title is kept.
const WV_TITLE_GLYPH_ANCHOR = "⚓";
const WV_TITLE_GLYPHS_MAIN = [
    "■", "□", "▣", "▤", "▥", "▦",       // U+25A0/25A1/25A3/25A4/25A5/25A6
];
const WV_TITLE_GLYPHS_READER = [
    "●", "○", "◉", "◐", "◑", "◒",       // U+25CF/25CB/25C9/25D0/25D1/25D2
];
const WV_TITLE_GLYPH_STRIP_RE = new RegExp("^(?:"
    + [WV_TITLE_GLYPH_ANCHOR, ...WV_TITLE_GLYPHS_MAIN, ...WV_TITLE_GLYPHS_READER].join("|")
    + ")\\s+");

// Per-window badge colours — Zotero's tag-swatch palette, matching the
// composited taskbar icons in icons/win/ (regenerate those with
// work/make-win-icons.py when changing this). Indexed by the SHARED
// colour pool (_wvTitleGlyphIdx), so a window's taskbar badge and its
// in-window title-bar dot always agree.
const WV_WIN_BADGE_COLORS = [
    "#2EA8E5", "#5FB236", "#A28AE5", "#F19837", "#E56EEE", "#FF6666",
];

// Group-library badge glyph (`WV_GROUPLIB_BADGE_SVG`) — a symmetric, bold
// 3-column temple in Zotero's group teal, lib/library-badge.ts. Shared by the
// List-all-tabs dropdown badge (`_wvGroupLibBadgeSvg`), the tab-strip overlay
// (`_decorateTabBar`) and the references' marks (refs.ts), so they stay
// identical — edit there only.

/** A tab as the List all Tabs search reads it (Zotero_Tabs._tabs entries). */
interface WvTmTabLike {
    id?: string | number;
    type?: string;
    title?: string;
    data?: { itemID?: number | string };
}

/** One refresh of the List all Tabs search (issue #78 A, plan H1-H3): the
 *  query, one matcher result and the drawn title per tab id. */
interface WvTmSearch {
    q: WvTmQuery;
    results: Map<string, WvTmResult>;
    titles: Map<string, string>;
    folds: WvTmFolds;
}

/** At most this many "why" labels on a row, then "+N" (Q3, decided 19:59). */
const WV_TM_WHY_SHOWN = 2;
/** Stored sessions drawn per slice of the records pass (plan §15 measure 4). */
const WV_TM_RECORDS_CHUNK = 4;
/** The longest an idle slice waits for idle time before it runs anyway. */
const WV_TM_IDLE_TIMEOUT_MS = 50;

/** The funnel's choices as last written to every main window (_wvTabsFunnelApply). */
let TABS_FUNNEL_SIG: string | null = null;

/** A button of List All Tabs that opens a popup; `_wvKbOpen`: its last click came from the keyboard. */
type WvTabsOf = { Zotero_Tabs?: { _tabs: Array<{ id: string }> } };
type WvTmBtn = HTMLButtonElement & { _wvKbOpen?: boolean };

/** The id of the tab an element of the bar stands for: a tab, or the icon of a pinned one. */
const wvTabIdOf = (el: Element): string | null => el.getAttribute("data-id") || el.getAttribute("data-tab-id");

class _TabsMixin {
    /** The rows of the tabs Zotero's list left out (wvTabsMenuItemless), in
     *  Zotero's row shape (tabsMenuPanel.js refreshList), each at its place in
     *  the bar's order, the title filter applied as Zotero applies it: the icon
     *  the tab bar shows (`data.icon`, the Researchers' person; else a
     *  document), the title, the close button where the tab can be closed;
     *  Zotero's own handlers (they read the row's data-tab-id). With text
     *  typed, the List all Tabs search decides (`search`, plan H3: the row
     *  text, and the item's fields when the item is only not loaded yet). */
    _wvTabsMenuItemlessRows(panel: any, tabs: any[], search?: WvTmSearch | null, keyRow?: string) {
        try {
            if (!panel || !tabs || !tabs.length || !panel.visible) return;
            const list = panel._tabsList || panel.querySelector("#zotero-tabs-menu-list");
            const win = winOf(panel);
            const ZT: any = win && win.Zotero_Tabs;
            const doc = panel.ownerDocument;
            if (!list || !ZT) return;
            // Folded as Zotero folds its own rows' titles (lib/fold.ts):
            // from zotero f56e4691 (#6116, after 11.0-beta.10) `_filterText` is
            // normalizeForSearch's, and a lower-cased title missed "seance" for
            // "Séance" while Zotero's own row stayed (forum 135166, 2026-12-12).
            // Guard: test/tabs-menu-fold.spec.js.
            const filter = wvFoldForSearch(String(panel._filterText || ""));
            for (const t of tabs) {
                const title = String(t.title || "");
                if (search) {
                    const res = search.results.get(String(t.id));
                    if (res && !res.ok) continue;
                }
                else if (filter && !wvFoldForSearch(title).includes(filter)) continue;
                if (list.querySelector('.row[data-tab-id="' + t.id + '"]')) continue;
                const row = doc.createElement("div");
                row.className = "row";
                row.id = "zotero-tabs-menu-row-" + t.id;
                row.dataset.tabId = t.id;
                row.setAttribute("role", "option");
                row.setAttribute("data-wv-itemless", "true");
                if (t.id === ZT.selectedID) row.classList.add("selected");
                const name = doc.createElement("div");
                name.setAttribute("flex", "1");
                name.setAttribute("class", "zotero-tabs-menu-entry title");
                name.setAttribute("tabindex", "-1");
                name.setAttribute("aria-label", title);
                name.setAttribute("title", title);
                const ic = doc.createElement("span");
                ic.className = "icon icon-css tab-icon icon-item-type";
                ic.setAttribute("data-item-type", String((t.data && t.data.icon) || "document"));
                name.appendChild(ic);
                let lab: any = null;
                // Zotero's createLabel(title) bolds what its own `_filterText`
                // matches (accent-blind from f56e4691 on).
                try { if (typeof panel.createLabel === "function") lab = panel.createLabel(title); } catch (e) {}
                name.appendChild(lab || doc.createTextNode(title));
                if (typeof panel._handleTitleClick === "function") name.addEventListener("click", panel._handleTitleClick);
                const close = doc.createElement("div");
                close.className = "zotero-tabs-menu-entry close";
                const x = doc.createElement("span");
                x.setAttribute("class", "icon icon-css icon-x-8 icon-16");
                close.setAttribute("role", "button");
                close.setAttribute("tabindex", "-1");
                close.appendChild(x);
                if (typeof panel._handleCloseClick === "function") close.addEventListener("click", panel._handleCloseClick);
                if (t.closable === false || t.pinned) close.hidden = true;
                row.appendChild(name);
                row.appendChild(close);
                // Before the row of the next tab of the bar that has one.
                let before: any = null;
                const i0 = ZT._tabs.indexOf(t);
                for (let i = i0 + 1; i0 >= 0 && i < ZT._tabs.length && !before; i++) before = list.querySelector('.row[data-tab-id="' + ZT._tabs[i].id + '"]');
                list.insertBefore(row, before);
            }
            this._wvTabsMenuNumberRows(panel, list, ZT.selectedID, keyRow);
            // Zotero's "No matching tabs" row stays here: the post-pass may still
            // hide every row drawn above (_wvTmDropEmptyRow).
        } catch (e) { Zotero.debug("[Weavero] tabs menu itemless rows err: " + e); }
    }

    /** Zotero's arrow keys walk the rows by their `index`, and Enter in the search field opens the selected row
     *  (tabsMenuPanel.js moveSelection, _handleKeydown): the rows drawn after its pass had none, so the keys went
     *  past them, and Enter did nothing when the search found no other. All rows are numbered again, in the order of
     *  the bar; the selected one is the row the keys were on (`keyRow`), else the tab on screen's, else the one
     *  Zotero chose, else the first.
     *  Guard: test/tabs-menu-itemless-keys.spec.js. */
    _wvTabsMenuNumberRows(panel: { _selectedIndex: number | null; _selectRow?: (i: number) => void }, list: Element, onScreen: string, keyRow?: string) {
        const rows = Array.from(list.querySelectorAll<HTMLElement>(".row[data-tab-id]"));
        if (!rows.length || typeof panel._selectRow !== "function") return;
        rows.forEach((r, i) => r.setAttribute("index", String(i)));
        const was = rows.filter((r) => r.classList.contains("selected"));
        const at = rows.indexOf(rows.find((r) => r.dataset.tabId === keyRow) || was.find((r) => r.dataset.tabId === onScreen) || was[0] || rows[0]);
        for (const r of was) r.classList.remove("selected");
        for (const x of list.querySelectorAll('.close[tabindex="0"]')) x.setAttribute("tabindex", "-1");
        panel._selectedIndex = null;
        panel._selectRow(at);
    }

    /** Zotero's pass, finding none of ITS tabs, drew "No matching tabs"
     *  (tabsMenuPanel.js refreshList: #zotero-tabs-menu-row-empty, then
     *  return) and pointed the filter's aria-activedescendant at it: while a
     *  row of ours (a tab without an item) is SHOWN, that row goes, and the
     *  pointer with it. Nothing else of Zotero's reads it (its keyboard walk
     *  takes `[index]` rows only). Called at the end of the row filters'
     *  post-pass, once the funnel and the tag chips have hidden what they
     *  hide: removed before it, the list could end with no row at all and no
     *  "No matching tabs" (master review 2026-12-12 06:48; mergeb's review of
     *  tabfold 07:43). Guard: test/tabs-menu-fold.spec.js. */
    _wvTmDropEmptyRow(panel, list: Element) {
        try {
            const empty = list.querySelector("#zotero-tabs-menu-row-empty");
            if (!empty) return;
            const ours = Array.from(list.querySelectorAll(".row[data-wv-itemless]"));
            let shown = false;
            for (const r of ours) {
                if (!r.classList.contains("wv-tabs-menu-row-hidden") && !(r as HTMLElement).hidden) {
                    shown = true;
                    break;
                }
            }
            if (!shown) return;
            empty.remove();
            const input = panel._filterInput || panel.querySelector("#zotero-tabs-menu-filter");
            if (input && input.getAttribute("aria-activedescendant") === "zotero-tabs-menu-row-empty") input.removeAttribute("aria-activedescendant");
        } catch (e) { Zotero.debug("[Weavero] tabs menu empty row err: " + (e as Error).message); }
    }

    /** The query's `whole` by the running Zotero's own rule (branch tabfold,
     *  2026-12-12). From zotero f56e4691 (#6116, after 11.0-beta.10) the List
     *  all Tabs panel keeps `_filterText` as normalizeForSearch(value) and
     *  bolds with `_getMatchRanges` (tabsMenuPanel.js createLabel): the raw
     *  title lower-cased no longer holds it, so "–" hid "1–2" that Zotero's
     *  rule keeps, and "café soc" was bolded in two pieces. Feature-tested on
     *  `_getMatchRanges`, never by version; only while the panel's
     *  `_filterText` is the query (the reader window's list has neither: the
     *  older rule stays). Guard: test/tabs-menu-fold.spec.js.
     *  Zotero's test, exactly: `_getMatchRanges` folds the title ONE CODE
     *  POINT at a time, so a formatting tag stays ("/" is in
     *  "<i>Drosophila</i>") and a final Σ folds to σ; a whole-title fold
     *  (wvFoldForSearch) as a pre-test hid the first row and bolded
     *  "ΟΔΥΣΣΕΥΣ n" in two pieces (mergeb's review of tabfold, 2026-12-12).
     *  Its text, cached per title for the panel's opening (`folds.byChar`),
     *  when Zotero's normalizeForSearch is there; else `_getMatchRanges`. */
    _wvTmZoteroWhole(panel, q: WvTmQuery, folds?: WvTmFolds): WvTmQuery {
        if (!panel || typeof panel._getMatchRanges !== "function" || typeof panel._filterText !== "string" || !q.raw || panel._filterText !== q.raw) return q;
        const ZUI = (Zotero.Utilities as unknown as { Internal?: { normalizeForSearch?: (s: string) => string } }).Internal;
        const nfs = ZUI && ZUI.normalizeForSearch;
        const norm = typeof nfs === "function" ? (c: string) => String(nfs.call(ZUI, c)) : null;
        q.wholeIn = (t: string) => {
            const f = panel._filterText;
            if (f !== q.raw) return t.toLowerCase().includes(q.rawLower);
            if (!f || !t) return false;
            if (norm && folds) return folds.byChar(t, norm).includes(f);
            const ranges = panel._getMatchRanges(t);
            return Array.isArray(ranges) && ranges.length > 0;
        };
        return q;
    }

    /** The List all Tabs search (issue #78 A, plan H1): with text typed, every
     *  tab of the window against the matcher -- the title as drawn, the item's
     *  tags, creators, year and titles -- one result per tab id. Null when
     *  nothing is typed or the panel lacks what the swap needs (Zotero's
     *  `_filterText` string): Zotero's own filter runs then. */
    _wvTmPanelSearch(panel, tabs: unknown[]): WvTmSearch | null {
        const text = panel && panel._filterText;
        if (typeof text !== "string" || !text || !Array.isArray(tabs)) return null;
        const index: WvTmIndex = this._wvTmPanelIndex(panel);
        const q = this._wvTmZoteroWhole(panel, wvTmParse(text), index.folds);
        const results = new Map<string, WvTmResult>();
        const titles = new Map<string, string>();
        for (const t of tabs as WvTmTabLike[]) {
            if (!t || t.id == null) continue;
            const id = String(t.id);
            const title = typeof t.title === "string" ? t.title : "";
            const itemID = Number(t.data && t.data.itemID);
            // A library tab and a tab without an item (the Researchers tab)
            // have the row text alone; an item not loaded reads null (kept).
            const noItem = wvIsLibraryTabID(id) || t.type === "library" || !(itemID > 0);
            results.set(id, wvTmMatch(title, noItem ? undefined : index.get(itemID), q, index.folds));
            titles.set(id, title);
        }
        this._wvTmLoadPending(panel, index);
        return { q, results, titles, folds: index.folds };
    }

    /** The panel's item index, one per opening (plan §1.4): built at the first
     *  search, dropped at the panel's hide -- Zotero clears its `_filterText`
     *  there (tabsMenuPanel.js:451-453) -- and when the tag selector's Show
     *  Automatic changes (Q16: automatic tags follow it; read at each refresh,
     *  no pref observer to give back). */
    _wvTmPanelIndex(panel): WvTmIndex {
        const auto = Zotero.Prefs.get("tagSelector.showAutomatic") !== false;
        const had = panel._wvTmIndex;
        if (had instanceof WvTmIndex && panel._wvTmIndexAuto === auto) return had;
        const ix = new WvTmIndex((itemID: number) => {
            const lp = wvLivePlugin();
            return lp ? lp._wvTmReadFields(itemID, auto) : null;
        });
        panel._wvTmIndex = ix;
        panel._wvTmIndexAuto = auto;
        // Per opening, taken off at the hide (src-ts-core.md: a popup's
        // per-open listeners). Zotero's own hiding handler guards on
        // `originalTarget !== this` (tabsMenuPanel.js:449): a submenu or group
        // menu inside the panel bubbles its hiding here (menu-bubble-guard).
        wvListen(panel, "lazy:tabsMenu:tmIndex", "popuphiding", (ev) => {
            if (!ev || ev.target !== panel) return;
            const lp = wvLivePlugin();
            if (lp) lp._wvTmPanelDrop(panel);
            else wvUnlisten(panel, "lazy:tabsMenu:tmIndex");
        }, false, this._wvWireTag());
        return ix;
    }

    /** The tabs' tags read once, for one pass over the tab bar while no list is open: kept nowhere. */
    _wvTmLooseIndex(): WvTmIndex {
        const auto = Zotero.Prefs.get("tagSelector.showAutomatic") !== false;
        return new WvTmIndex((itemID: number) => this._wvTmReadFields(itemID, auto));
    }

    /** Give back what the search left on the panel: the index (plugin-realm
     *  closures, dead objects under zotero#6080 if left), its marks and its
     *  hide listener. Also from the wrapper's peel (destroy, re-wire). */
    _wvTmPanelDrop(panel) {
        if (!panel) return;
        // A records pass under way stops at its next slice.
        panel._wvTmGen = (panel._wvTmGen || 0) + 1;
        try { delete panel._wvTmIndex; } catch (e) {}
        try { delete panel._wvTmIndexAuto; } catch (e) {}
        try { delete panel._wvTmLoading; } catch (e) {}
        try { wvUnlisten(panel, "lazy:tabsMenu:tmIndex"); } catch (e) {}
    }

    /** What one item gives the search (plan §1.4 `read`): the parent's display
     *  title and the item's own (every attachment, F23), creators, Zotero's
     *  firstCreator, year and tags of the parent (or of the item itself when
     *  it is a regular item), the item's own tags; a child note takes its
     *  parent's as a PDF does (Q5). The file name only to cut a Filename-format
     *  row's extension (Q20). Null when the item or its parent is not loaded
     *  (Zotero.Items.get throws, dataObjects.js) or is gone. */
    _wvTmReadFields(itemID: number, auto: boolean): WvTmFields | null {
        const got = wvTabsMenuItemOf(itemID);
        if (!got || got === "unloaded") return null;
        const item = got;
        let parent: Zotero.Item | null = null;
        if (item.parentID) {
            const p = wvTabsMenuItemOf(item.parentID);
            if (p === "unloaded") return null;
            parent = p || null;
        }
        const tagsOf = (it: Zotero.Item, from: "own" | "parent") => it.getTags()
            .filter((t) => auto || t.type !== 1)
            .map((t) => ({ name: String(t.tag), from }));
        const src = parent || (item.isRegularItem() ? item : null);
        const inp: WvTmFieldsInput = { itemTitles: [], tags: tagsOf(item, "own") };
        if (parent) {
            inp.itemTitles!.push(parent.getDisplayTitle());
            inp.tags!.push(...tagsOf(parent, "parent"));
        }
        inp.itemTitles!.push(item.getDisplayTitle());
        if (item.isAttachment()) inp.fileName = wvTabsFileName(item);
        if (src) {
            inp.creators = src.getCreators();
            // Unformatted: without the bidi isolates (tabs' titles drop them on Windows, item.js getTabTitle).
            inp.firstCreator = String(src.getField("firstCreator", true) || "");
            inp.year = String(src.getField("year") || "");
            inp.formatTitle = src.getDisplayTitle();
        }
        return wvTmMakeFields(inp);
    }

    /** Items the index read as not loaded (a restored tab of a group library
     *  not loaded yet, plan §1.4 F2): their libraries load in the background,
     *  once per library per opening, never on a keystroke's path; then their
     *  entries are dropped and the list refreshed once if still open. */
    _wvTmLoadPending(panel, index: WvTmIndex) {
        // Never in a keystroke's call stack (plan §1.4, §15 measure 5): a load
        // with nothing loading reads a whole library (library.js waitForDataLoad).
        try {
            const w = winOf(panel);
            if (!w || !index.pending().length) return;
            const run = () => {
                const lp = wvLivePlugin();
                if (lp && panel._wvTmIndex === index) lp._wvTmLoadPendingNow(panel, index);
            };
            if (typeof w.requestIdleCallback === "function") w.requestIdleCallback(run, { timeout: WV_TM_IDLE_TIMEOUT_MS });
            else w.setTimeout(run, 0);
        }
        catch (e) { Zotero.debug("[Weavero] tabs search pending err: " + (e as Error).message); }
    }

    _wvTmLoadPendingNow(panel, index: WvTmIndex) {
        try {
            const ids = index.pending();
            if (!ids.length) return;
            const loading: Set<number> = panel._wvTmLoading || (panel._wvTmLoading = new Set<number>());
            for (const id of ids) {
                let libID = 0;
                try {
                    const lk = Zotero.Items.getLibraryAndKeyFromID(id);
                    libID = lk ? Number(lk.libraryID) : 0;
                }
                catch (e) {}
                if (!libID || loading.has(libID)) continue;
                const lib = Zotero.Libraries.get(libID);
                if (!lib || typeof lib.waitForDataLoad !== "function") continue;
                loading.add(libID);
                lib.waitForDataLoad("item").then(() => {
                    // The same opening only: a hide dropped the index.
                    if (panel._wvTmIndex !== index) return;
                    index.dropWhere((iid, f) => {
                        if (f !== null) return false;
                        try {
                            const lk = Zotero.Items.getLibraryAndKeyFromID(iid);
                            return !!lk && Number(lk.libraryID) === libID;
                        }
                        catch (e) { return false; }
                    });
                    if (panel.visible && typeof panel.refreshList === "function") panel.refreshList();
                    // The reader list has no refreshList: its own render (review
                    // 2026-12-12, nit: its pending rows stayed pending).
                    else if (panel.state === "open" && typeof panel.refreshList !== "function") {
                        const lp = wvLivePlugin();
                        const pw = winOf(panel);
                        if (lp && pw && typeof lp._wvWTRenderTabListPanel === "function") {
                            // The arrow keys' highlight (data-selected) is kept on
                            // the same row across the re-render (re-review
                            // 2026-12-12, nit).
                            const sel = panel.querySelector('.row[data-selected="true"]') as Element | null;
                            const attr = sel ? (["data-tab-id", "data-wv-itemid"].find((a) => sel.hasAttribute(a)) || null) : null;
                            const val = sel && attr ? sel.getAttribute(attr) : null;
                            // An item shows in several rows (its live tabs, its
                            // records in stored sessions): the same occurrence in
                            // list order, not the first (round 2 N4).
                            const sameOf = (a: string, v: string) => [...panel.querySelectorAll(".row")].filter((r) => r.getAttribute(a) === v);
                            const occ = sel && attr && val != null ? sameOf(attr, val).indexOf(sel) : -1;
                            lp._wvWTRenderTabListPanel(pw);
                            if (attr && val != null) {
                                const twins = sameOf(attr, val);
                                const again = twins[occ >= 0 && occ < twins.length ? occ : 0];
                                if (again) {
                                    for (const x of panel.querySelectorAll(".row[data-selected]")) x.removeAttribute("data-selected");
                                    again.setAttribute("data-selected", "true");
                                }
                            }
                        }
                    }
                }, (e) => Zotero.debug("[Weavero] tabs search library load err: " + e));
            }
        }
        catch (e) { Zotero.debug("[Weavero] tabs search pending err: " + (e as Error).message); }
    }

    /** Zotero's rows after its pass (plan H2): the title's bold -- Zotero's
     *  own `createLabel` when the whole typed text is in it (it bolded nothing
     *  during the swapped pass), else the query's words found in it -- then,
     *  after the label, what kept the row and is not in its text
     *  (`span.wv-tabs-menu-why`: Q3 option 1, 2 labels then "+N", all of
     *  them in the tooltip). Every `.row[data-tab-id]` of the current window,
     *  the itemless rows included; the tab icon and `.close` untouched. */
    _wvTmDecorateRows(panel, search: WvTmSearch) {
        try {
            const list = panel._tabsList || panel.querySelector("#zotero-tabs-menu-list");
            if (!list) return;
            for (const row of list.querySelectorAll(".row[data-tab-id]")) {
                const id = String(row.dataset.tabId);
                const res = search.results.get(id);
                const name = row.querySelector(":scope > .title");
                if (!res || !res.ok || !name) continue;
                this._wvTmLabelRow(panel, name, search.titles.get(id) || "", res, search.folds);
            }
        }
        catch (e) { Zotero.debug("[Weavero] tabs search rows err: " + (e as Error).message); }
    }

    /** One row's label and why span (H2; H5 reuses it for Weavero's rows). */
    _wvTmLabelRow(panel, name, title: string, res: WvTmResult, folds: WvTmFolds) {
        const doc = name.ownerDocument;
        const old = name.querySelector(":scope > label");
        let lab: HTMLElement | null = null;
        if (res.whole && typeof panel.createLabel === "function") {
            try { lab = panel.createLabel(title); } catch (e) {}
        }
        if (!lab) {
            lab = doc.createElement("label") as HTMLElement;
            let at = 0;
            for (const [a, b] of wvTmBoldRanges(title, res.titleWords, folds)) {
                if (a > at) lab.appendChild(doc.createTextNode(title.slice(at, a)));
                const bold = doc.createElement("b");
                bold.textContent = title.slice(a, b);
                lab.appendChild(bold);
                at = b;
            }
            if (at < title.length) lab.appendChild(doc.createTextNode(title.slice(at)));
        }
        if (old) old.replaceWith(lab);
        else name.appendChild(lab);
        for (const w of name.querySelectorAll(":scope > .wv-tabs-menu-why")) w.remove();
        name.setAttribute("title", title);
        if (!res.why.length) return;
        const why = wvHtmlEl(doc, "span", "wv-tabs-menu-why");
        why.setAttribute("aria-hidden", "true");
        res.why.slice(0, WV_TM_WHY_SHOWN).forEach((w: WvTmWhy) => {
            const e = wvHtmlEl(doc, "span", "wv-tabs-menu-why-entry", undefined, why);
            e.dataset.kind = w.kind;
            if (w.kind === "tag") wvHtmlEl(doc, "span", "wv-tabs-menu-why-icon", undefined, e);
            wvHtmlEl(doc, "span", "wv-tabs-menu-why-text", w.text, e);
        });
        if (res.why.length > WV_TM_WHY_SHOWN) {
            wvHtmlEl(doc, "span", "wv-tabs-menu-why-more", wvStr("weavero-tabs-why-more", { count: res.why.length - WV_TM_WHY_SHOWN }), why);
        }
        lab.after(why);
        const listed = res.why.map((w: WvTmWhy) => this._wvTmWhyText(w)).join(wvStr("weavero-tabs-why-separator"));
        name.setAttribute("title", title + "\n" + wvStr("weavero-tabs-why-listed-for", { labels: listed }));
    }

    /** Whether a filter is on in a tab list (the interface with W2's bulk move,
     *  master 23:15): text typed in it, or any funnel choice. `listRoot`: the
     *  List all Tabs list or the reader window's tab list (plan H6). */
    _wvTmFilterOn(listRoot): boolean {
        try {
            const panel = listRoot && listRoot.closest ? listRoot.closest("#zotero-tabs-menu-panel, #wv-window-tablist-panel") : null;
            if (this._wvTmTypedText(panel) !== "") return true;
            return !!this._wvTabsFilterAnyActive();
        }
        catch (e) { return false; }
    }

    /** The text typed in a tab list's search: Zotero's `_filterText` in the
     *  main window's List all Tabs (the box's text lower-cased up to
     *  11.0-beta.10 and on Zotero 10; normalizeForSearch's output from zotero
     *  f56e4691, #6116: accents and formatting tags gone), the reader window's
     *  "Search Tabs" box (its panel state) there (plan H6: one matcher for
     *  both lists). A query of spaces only is no query. */
    _wvTmTypedText(panel): string {
        if (!panel) return "";
        if (typeof panel._filterText === "string") return panel._filterText;
        if (panel.id !== "wv-window-tablist-panel" || !this._wvWTPanelState) return "";
        const ps = this._wvWTPanelState(winOf(panel));
        const s = ps && typeof ps.search === "string" ? ps.search : "";
        return s.trim() ? s : "";
    }

    /** The rows of a tab list that stand for a LIVE tab and are shown (W2's
     *  bulk move, master 23:15): the current window's (`data-tab-id`) and the
     *  other windows' (their drag source); never a row hidden by a filter
     *  (`wv-tabs-menu-row-hidden`, `wv-tgrow-hidden`, `hidden`) or under a
     *  collapsed window, never a stored session's or saved window's row (no
     *  live tab). */
    _wvTmShownRows(listRoot): Array<{ row: Element; tabId: string; win: Window }> {
        const out: Array<{ row: Element; tabId: string; win: Window }> = [];
        try {
            if (!listRoot || !listRoot.querySelectorAll) return out;
            const here = winOf(listRoot);
            for (const row of listRoot.querySelectorAll(".row")) {
                const cl = row.classList;
                if (cl.contains("wv-tabs-menu-row-hidden") || cl.contains("wv-tgrow-hidden") || row.hidden) continue;
                const scope = row.parentElement && row.parentElement.closest(".wv-winscope");
                if (scope && scope.classList.contains("wv-win-collapsed") && scope.firstElementChild !== row) continue;
                let tabId = "";
                let win: Window | null = null;
                if (row._wvSrcWin && row._wvSrcTabId != null) {
                    win = row._wvSrcWin;
                    tabId = String(row._wvSrcTabId);
                }
                else if (row.dataset && row.dataset.tabId && listRoot.id === "zotero-tabs-menu-list") {
                    win = here;
                    tabId = String(row.dataset.tabId);
                }
                if (!win || win.closed || !tabId) continue;
                out.push({ row, tabId, win });
            }
        }
        catch (e) { Zotero.debug("[Weavero] tabs shown rows err: " + (e as Error).message); }
        return out;
    }

    /** One "why" label as the tooltip names it. */
    _wvTmWhyText(w: WvTmWhy): string {
        if (w.kind === "tag") {
            const id = w.from === "parent" ? "weavero-tabs-why-tag-parent" : w.from === "both" ? "weavero-tabs-why-tag-both" : "weavero-tabs-why-tag";
            return wvStr(id, { name: w.text });
        }
        if (w.kind === "creator") return wvStr("weavero-tabs-why-creator", { name: w.text });
        if (w.kind === "year") return wvStr("weavero-tabs-why-year", { year: w.text });
        return wvStr("weavero-tabs-why-title", { text: w.text });
    }

    [k: string]: any;
    /** Patch the "List all tabs" panel (the dropdown reachable from
     *  the chevron at the right of the tab bar) so its rows are
     *  grouped by library when more than one library has tabs open.
     *  Each group gets a small dimmed header above its first row;
     *  group order is User Library → group libraries alphabetically.
     *  Single-library cases are left alone.
     *
     *  Implementation: monkey-patch the panel instance's `refreshList`
     *  method. After the upstream method finishes laying out rows,
     *  we read each row's `data-tab-id`, look up its library, and
     *  reorder the DOM in-place. */
    _setupTabsMenuLibrarySort(win) {
        if (!win) return;
        // Structural tab-bar wiring (pins, groups, drag/drop, multi-select,
        // the mutation observer) first and UNGATED: it once lived inside the
        // glyph decoration, so turning the cosmetic "Group-library glyph" off
        // silently disabled pinned tabs, tab-bar drops, group DnD and
        // Ctrl/Shift+click (survey 2026-10-06 #15). Guard: test/survey-fixes-d.spec.js.
        try { this._setupTabBarWiring(win); }
        catch (e) { Zotero.debug("[Weavero] tab-bar wiring err: " + e); }
        // Tab-bar decoration (group-library tints + tooltip): the glyph
        // pref's own surface, independent of the popup patch — set up
        // before the user opens the popup once.
        // Pref gate (Visual extras → Group-library glyph).
        if (this._getEnableGroupLibraryGlyph()) {
            try { this._setupTabBarLibraryDecoration(win); }
            catch (e) { Zotero.debug("[Weavero] tab-bar deco err: " + e); }
        } else {
            try { this._teardownTabBarLibraryDecoration(win); } catch (e) {}
        }
        // File-type filter button on the tabs-menu search row.
        // Set up here so the button is in place the first time the
        // panel opens.
        // Pref gate (Filters group → Tabs file-type filter).
        if (this._getEnableTabsFileTypeFilter()) {
            try { this._setupTabsMenuFileTypeFilter(win); }
            catch (e) { Zotero.debug("[Weavero] file-type filter err: " + e); }
        }
        // NOT gated by the per-library filter: this refreshList patch hosts
        // EVERY Weavero section of the menu -- tab sessions, other windows,
        // tab groups, saved windows, the funnel's row filters -- and only the
        // library GROUPING inside it is that option's (checked in the patch).
        // With "Tabs menu per-library filter" off the main window's menu lost
        // Tab Sessions, Tab Groups and the other windows altogether, the
        // reader window's kept them (prefs.4, MJT 2026-10-17).
        const doc = win.document;
        const panel = doc && doc.getElementById("zotero-tabs-menu-panel");
        if (!panel) {
            // tabs-menu-panel is a custom element that may not be
            // upgraded yet on first window load — retry once.
            win.setTimeout(() => this._setupTabsMenuLibrarySort(win), 1000);
            return;
        }
        // SELF-HEAL: if a previous teardown left the native list DETACHED
        // (a wrapper removal once took `_tabsList` with it), re-attach it —
        // otherwise every refresh renders into a dead node and the popup
        // shows empty forever, plugin on or off.
        try {
            const lst: any = (panel as any)._tabsList;
            if (lst && !lst.isConnected) {
                const home = panel.querySelector("#zotero-tabs-menu-wrapper") || panel;
                home.appendChild(lst);
            }
        } catch (e) {}
        // Peel any wrapper a Weavero instance left (this one, a reload's
        // predecessor, a boolean-era build) before wrapping: Zotero's
        // refreshList is a PROTOTYPE method (tabsMenuPanel.js), so the give-back
        // is `delete`. The old give-back assigned a bound copy back as an own
        // property: a function of Weavero's global left in a slot Zotero calls
        // after a disable (src-ts.md, wire stamps; issue #78 plan H11).
        // Guard: test/wire-stamps.spec.js "the List all Tabs wrapper".
        this._wvTabsMenuRefreshPeel(panel);
        panel._wvLibrarySortInstalled = this._wvWireTag();
        // Always apply the wider-panel class once Weavero is active
        // on the panel, regardless of grouping / filter state — the
        // gear and funnel buttons flanking the search input need the
        // extra horizontal room either way, and a constant width
        // avoids a UI jump when the user toggles "Sort by Library".
        panel.classList.add("wv-tabs-menu-wide");
        const native = panel.refreshList;
        if (typeof native !== "function") return;
        const orig = (opts) => native.call(panel, opts);
        const self = this;
        panel.refreshList = function (opts) {
            // Tabs Zotero's list cannot draw -- a non-library tab whose item it
            // cannot read; Weavero's Researchers tab has none -- are left out of
            // Zotero's pass and drawn after it (_wvTabsMenuItemlessRows).
            // tabsMenuPanel.js refreshList reads every such tab's
            // Zotero.Items.get(tab.data.itemID).getItemTypeIconName(): it threw
            // there and the list ended at that tab (MJT 2026-11-25, "The list all
            // tabs is broken": the Researchers tab pinned right after My Library
            // left My Library alone). The swap lasts the synchronous call only;
            // the rows' `index` counts Zotero's filtered list, as its own title
            // filter does.
            const ZT: any = win.Zotero_Tabs;
            const all: any[] = ZT && Array.isArray(ZT._tabs) ? ZT._tabs : [];
            const itemless = all.filter((t: any) => wvTabsMenuItemless(ZT, t));
            // The List all Tabs search (issue #78 A, plan H1): with text typed,
            // Zotero's pass is handed exactly the tabs the matcher keeps and an
            // empty filter, so it draws them with its own indexes 0..n-1, its
            // "N of M" (the row's l10n args), selection, keyboard and empty
            // row; both are put back in the same finally. Its bold and the
            // labels follow (_wvTmDecorateRows).
            // A new list: a records pass of the previous one stops (plan §15 measure 4).
            panel._wvTmGen = (panel._wvTmGen || 0) + 1;
            // The clear button follows the field at each drawing, the opening's included:
            // Zotero empties the field as the menu closes, without an `input` event
            // (tabsMenuPanel.js _handleHiding), and the x stayed on it.
            // Guard: test/tabs-menu-clear-x.spec.js.
            try {
                const field = panel.querySelector("#zotero-tabs-menu-filter");
                if (field && field._wvClearInputListener) field._wvClearInputListener();
            } catch (e) {}
            let search: WvTmSearch | null = null;
            // The funnel's choices leave Zotero's pass too (plan H1): Zotero's
            // arrows skip only rows with the `hidden` ATTRIBUTE
            // (tabsMenuPanel.js), and the funnel hid native rows by class, so
            // the keys landed on rows the funnel had hidden.
            let funnel: ((t: WvTmTabLike) => boolean) | null = null;
            const lpS = wvLivePlugin();
            try {
                if (lpS && lpS._wvTmPanelSearch && Array.isArray(ZT && ZT._tabs)) search = lpS._wvTmPanelSearch(panel, all);
            } catch (e) { search = null; }
            try {
                if (lpS && lpS._wvTabsFunnelPassesTab && lpS._wvTabsFilterAnyActive()) {
                    const ix: WvTmIndex | null = wvTtActive(lpS._tabsMenuTagFilter) ? lpS._wvTmPanelIndex(panel) : null;
                    funnel = (t) => {
                        try { return lpS._wvTabsFunnelPassesTab(t, ix); }
                        catch (e) { return true; }
                    };
                }
            } catch (e) { funnel = null; }
            const drawn = all.filter((t: any) => itemless.indexOf(t) < 0
                && (!search || !!(search.results.get(String(t.id)) || { ok: true }).ok)
                && (!funnel || funnel(t)));
            const swapTabs = drawn.length !== all.length;
            const typed = panel._filterText;
            if (swapTabs) ZT._tabs = drawn;
            if (search) panel._filterText = "";
            // The row the keys were on: Zotero keeps it when it draws the list again (tabsMenuPanel.js refreshList), of its own rows.
            const keyRow = opts && opts.ignorePreviousSelection ? "" : panel._tabsList?.querySelector(".row.selected")?.dataset.tabId;
            try { orig(opts); }
            finally {
                if (swapTabs) ZT._tabs = all;
                if (search) panel._filterText = typed;
            }
            try {
                const lp0 = Zotero.Weavero && Zotero.Weavero.plugin;
                if (itemless.length && lp0 && lp0._wvTabsMenuItemlessRows) lp0._wvTabsMenuItemlessRows(panel, itemless, search, keyRow);
                if (search && lp0 && lp0._wvTmDecorateRows) lp0._wvTmDecorateRows(panel, search);
            } catch (e) {}
            try { self._groupTabsMenuByLibrary(panel); }
            catch (e) {
                Zotero.debug("[Weavero] tabs-menu library sort err: " + e);
            }
            // The tab bar and the funnel's marks, whatever the grouping drew: it
            // returns before its end when the funnel leaves no tab, and in a
            // window with one library and no Library tab (Zotero 11).
            try { if (lpS && lpS._wvTabsFunnelApply) lpS._wvTabsFunnelApply(win, panel); }
            catch (e) { Zotero.debug("[Weavero] tab bar filter err: " + (e as Error).message); }
            // "Tab Groups" footer (focus / reopen saved groups) — resolve the
            // LIVE plugin so reloads pick up new code without re-patching.
            try {
                const lp = Zotero.Weavero && Zotero.Weavero.plugin;
                if (lp && lp._wvTabSessionCurrentHeader) lp._wvTabSessionCurrentHeader(panel);
                if (lp && lp._wvTabsMenuWrapCurrentWindow) lp._wvTabsMenuWrapCurrentWindow(panel);
                if (lp && lp._wvTabsMenuOtherWindows) lp._wvTabsMenuOtherWindows(panel);
                if (lp && lp._wvTabsMenuGroupsSection) lp._wvTabsMenuGroupsSection(panel);
                if (lp && lp._wvTabsMenuWrapCurrentSession) lp._wvTabsMenuWrapCurrentSession(panel);
                if (lp && lp._wvTabSessionsMenuSection) lp._wvTabSessionsMenuSection(panel);
                if (lp && lp._wvSavedWindowsMenuSection) lp._wvSavedWindowsMenuSection(panel);
                // Recently Closed, right above Saved Windows (recently-closed.ts).
                if (lp && lp._wvRecentlyClosedMenuSection) lp._wvRecentlyClosedMenuSection(panel);
                // Filter EVERY window's rows now that all sections exist (the
                // per-branch filter only saw the current window's native rows).
                if (lp && lp._wvApplyTabsMenuRowFilters) lp._wvApplyTabsMenuRowFilters(panel);
                // The bulk move's row (W2's, issue #78): last, once every row
                // is drawn, labelled and filtered (interface of 23:15).
                // W2 bulk move, archived 2026-12-12; hook kept for a restart.
                try {
                    const lst = panel._tabsList || panel.querySelector("#zotero-tabs-menu-list");
                    if (lp && lst) lp._wvTabsMenuMoveFilteredRow?.(lst);
                } catch (e) {}
                if (lp && lp._wvWireTabsMenuRowDnD) lp._wvWireTabsMenuRowDnD(panel);
                if (lp && lp._wvEnsureTabsMenuTooltip) lp._wvEnsureTabsMenuTooltip(panel);
                // Defer the height-fit until after the popup is positioned.
                const w = winOf(panel);
                if (w) w.setTimeout(() => { try { const l2 = Zotero.Weavero && Zotero.Weavero.plugin; if (l2 && l2._wvTabsMenuFitListHeight) l2._wvTabsMenuFitListHeight(panel); } catch (e) {} }, 0);
            } catch (e) {}
        };
        // Once the panel is positioned on screen, cap the list to the space that
        // actually remains below it so a long list scrolls instead of running off
        // the bottom of the screen (the static CSS cap can't know the anchor).
        // Keyed (lib/listen.ts; wiring slice 3): a boolean stamp kept the
        // first build's handler on the panel until a restart.
        wvListen(panel, "tabsMenu:fitHeight", "popupshown", () => {
            try {
                const lp = Zotero.Weavero && Zotero.Weavero.plugin;
                if (lp && lp._wvTabsMenuFitListHeight) lp._wvTabsMenuFitListHeight(panel);
            } catch (e) {}
        }, false, (this as any)._wvWireTag());
        // The panel may already have content from an earlier open
        // before the patch landed — refresh it now so the header
        // structure is in place even without a popupshowing event.
        try {
            if (panel.visible) panel.refreshList();
        } catch (e) {}
    }

    /** Give the List all Tabs panel its native refreshList back: the wrapper
     *  is an own property over Zotero's prototype method, so `delete` (never a
     *  saved copy assigned back). Only a panel Weavero stamped is peeled -- a
     *  boolean-era build's stamp and its `_wvOrigRefreshList` included. */
    _wvTabsMenuRefreshPeel(panel) {
        // A build before 1.4.0 gave the native back as `refreshList.bind(panel)`
        // assigned to the panel, stamp removed: that own "bound refreshList" is
        // an earlier Weavero's too, and goes the same way.
        let leftover = false;
        try {
            const own = Object.getOwnPropertyDescriptor(panel, "refreshList");
            leftover = !!(own && typeof own.value === "function" && own.value.name === "bound refreshList");
        } catch (e) {}
        if (!panel || (!panel._wvLibrarySortInstalled && !leftover)) return;
        try {
            if (Object.prototype.hasOwnProperty.call(panel, "refreshList")) delete panel.refreshList;
        } catch (e) {}
        // The search's index and its hide listener (issue #78, plan §1.4 K1).
        this._wvTmPanelDrop(panel);
        try { delete panel._wvOrigRefreshList; } catch (e) {}
        try { delete panel._wvLibrarySortInstalled; } catch (e) {}
    }

    _teardownTabsMenuLibrarySort(win) {
        if (!win) return;
        const doc = win.document;
        // Always strip the tab-bar filter stylesheet first, regardless
        // of panel state — the rule is global to the window and would
        // outlive plugin disable if we only cleaned it up alongside
        // the panel patch.
        try {
            const tabBarStyle = doc
                && doc.getElementById("wv-tab-bar-filter-style");
            if (tabBarStyle) tabBarStyle.remove();
            delete win._wvTabBarHiddenIDs;
            TABS_FUNNEL_SIG = null;   // the next list drawn writes every window's bar again
        } catch (e) {}
        // Tear down the structural wiring (observer, pins) and the
        // group-library tints + tooltip — both global to the window, both
        // need cleaning regardless of popup state.
        try { this._teardownTabBarWiring(win); } catch (e) {}
        try { this._teardownTabBarLibraryDecoration(win); } catch (e) {}
        // Drop the file-type filter button + popup from the panel
        // and clear any open-popup outside-click listener.
        try {
            const p = doc && doc.getElementById("zotero-tabs-menu-panel");
            if (p) {
                const ftBtn = p.querySelector("#wv-tabs-menu-filetype-btn");
                if (ftBtn) ftBtn.remove();
                const ftPopup = p.querySelector(
                    "#wv-tabs-menu-filetype-popup");
                if (ftPopup) ftPopup.remove();
                const gearBtn = p.querySelector(
                    "#wv-tabs-menu-settings-btn");
                if (gearBtn) gearBtn.remove();
                const gearPopup = p.querySelector(
                    "#wv-tabs-menu-settings-popup");
                if (gearPopup) gearPopup.remove();
                delete p._wvFileTypeFilterInstalled;
                delete p._wvRowDnDWiredBy;
                // The filter field's clear button, and its `input` listener on
                // Zotero's own field: only the next instance's setup took that
                // off, so after a disable every keystroke in the tabs menu's
                // filter called the old instance -- under zotero#6080 a dead
                // object (2026-11-22). Guard: test/zzz-disable-leftovers.spec.js.
                const clearBtn = p.querySelector("#wv-tabs-menu-clear-btn");
                if (clearBtn) clearBtn.remove();
                p.classList.remove("wv-tabs-filter-hastext");
                const input: any = p.querySelector("#zotero-tabs-menu-filter");
                if (input) {
                    const h = input._wvClearInputListener;
                    try { delete input._wvClearInputListener; } catch (_) {}
                    if (h) { try { input.removeEventListener("input", h); } catch (_) {} }
                }
                // The list's re-fit observer (the same story), and the height it
                // kept: Zotero's own list stayed as tall as the last one drawn
                // (review 2026-12-27; guard tabs-menu-funnel-focus.spec.js).
                const list: HTMLElement | null = p._tabsList || p.querySelector("#zotero-tabs-menu-list");
                this._wvTabsMenuFitObsOff(list);
                if (list) for (const s of ["height", "overflow-y", "padding-inline-end"]) list.style.removeProperty(s);
            }
            wvDismissOff(this, "_wvFileTypeOutsideClose");
            wvDismissOff(this, "_wvSettingsOutsideClose");
        } catch (e) {}
        // Drop the filter-active marker class on the tabs-menu
        // button so its CSS reverts to the default appearance.
        try {
            const menuBtn = doc
                && doc.getElementById("zotero-tb-tabs-menu");
            if (menuBtn) {
                menuBtn.classList.remove("wv-tabs-menu-filter-active");
            }
        } catch (e) {}
        const panel = doc && doc.getElementById("zotero-tabs-menu-panel");
        if (!panel || !panel._wvLibrarySortInstalled) return;
        this._wvTabsMenuRefreshPeel(panel);
        // Strip any existing headers and re-run the upstream refresh
        // so the panel returns to its native flat layout immediately
        // — otherwise our injected headers and reordered rows linger
        // until the user opens, closes, and reopens the panel.
        try {
            const list = panel._tabsList
                || panel.querySelector("#zotero-tabs-menu-list");
            if (list) {
                for (const h of list.querySelectorAll(
                    ".wv-tabs-menu-library-header, .wv-tgmenu-header, .wv-tgmenu-row")) h.remove();
                // The other windows' tabs (_wvTabsMenuTabRow): in a closed menu they stayed, wired to the Weavero that is
                // gone (safe140, 2026-12-22). Zotero's own rows have a tab's id.
                for (const r of list.querySelectorAll(".row[data-wv-library], .row[data-wv-home], .row[data-wv-itemless]")) if (!r.hasAttribute("data-tab-id")) r.remove();
            }
            panel.classList.remove("wv-tabs-menu-grouped");
            panel.classList.remove("wv-tabs-menu-wide");
            if (panel.visible && typeof panel.refreshList === "function") {
                panel.refreshList();
            }
        } catch (e) {}
    }

    /** Reorder the rendered rows under #zotero-tabs-menu-list into
     *  per-library groups, inserting a header before each group.
     *  The library tab stays at the top, ungrouped — it can navigate
     *  between libraries on its own, so binding it to one section
     *  would be misleading. (Zotero 9/10: the window's one fixed
     *  library tab. Zotero 11: a window can have none or several, and
     *  only the last one's row is kept -- a known gap, work/TODO.md
     *  2026-11-25.) Headers carry the
     *  same colour-themed library icon used by Zotero's collection
     *  tree (`icon-library` / `icon-library-group` / `icon-feed`). */
    _groupTabsMenuByLibrary(panel) {
        if ((this as any)._wvDestroyed) return;   // stale wrapper from a dead instance — never decorate
        if (!panel) return;
        const tabsList = panel._tabsList
            || panel.querySelector("#zotero-tabs-menu-list");
        if (!tabsList) return;
        const win = winOf(panel);
        const doc = panel.ownerDocument;
        const Zotero_Tabs = win && win.Zotero_Tabs;
        if (!Zotero_Tabs || !Array.isArray(Zotero_Tabs._tabs)) return;

        // Drop any prior headers from a previous invocation. The
        // upstream `refreshList` calls `replaceChildren()` first so
        // they're already gone — but defensively handle the case
        // where another tool injected its own headers.
        for (const h of tabsList.querySelectorAll(
            ".wv-tabs-menu-library-header")) h.remove();

        const allRows = [...tabsList.querySelectorAll(".row[data-tab-id]")];
        // With a library choice on, the headers are drawn even when Zotero's
        // pass drew no tab (a search leaving the Library tab out, every library
        // excluded): their ticks undo the choice (round-2 review S4, 2026-12-12;
        // guard tabs-menu-funnel-focus.spec.js).
        const lfAny = !!(this._tabsMenuLibraryFilter && this._tabsMenuLibraryFilter.size);
        if (!allRows.length && !lfAny) return;

        // Decorate every row with the optional annotation count
        // before any grouping/visibility logic runs. The decoration
        // is idempotent — calling it on a row that already has a
        // count badge will replace the badge.
        if (this._tabsMenuShowAnnotationCount) {
            for (const row of allRows) {
                this._addAnnotationCountToRow(row);
            }
        }
        // Pin glyph on rows whose tab is pinned (independent of group/
        // ungrouped layout, so apply unconditionally up-front).
        try {
            for (const row of allRows) {
                this._decoratePinIconOnTabsMenuRow(row);
                // Group-library badge on the item icon — only meaningful when the
                // library headers are gone (Sort-by-Library off); self-clears otherwise.
                this._wvDecorateGroupLibBadge(row, win);
            }
        } catch (e) {}

        // If "Sort by Library" is off, or the library headers are switched off in
        // Settings (its option is asked here, after the marks above, which are no
        // part of it: review 2026-12-27), the user wants the upstream flat list. Apply only the file-type filter (per-row) and
        // leave sorting / headers alone.
        if (this._tabsMenuGroupByLibrary === false || !this._getEnableTabsLibraryFilter()) {
            panel.classList.remove("wv-tabs-menu-grouped");
            // Per-row: file-type filter AND the funnel's library filter (each row is
            // stamped with `data-wv-library`), so the user can filter My Library vs
            // group libraries without switching to the library-sorted view.
            const lf = this._tabsMenuLibraryFilter;
            const lfAnyInc = !!(lf && [...lf.values()].includes("include"));
            const libVisible = (libID: any) => {
                if (!lf || lf.size === 0) return true;
                const v = lf.get(libID);
                if (v === "exclude") return false;
                if (lfAnyInc) return v === "include";
                return true;
            };
            // Filter EVERY tab row in the popup — the current window's native rows
            // (have `data-tab-id`) AND the other-window / session rows built by
            // _wvTabsMenuTabRow (have `data-wv-library`/`data-wv-itemtype` but no
            // Zotero_Tabs id). So the filter spans all windows, not just this one.
            const filterRows = [...tabsList.querySelectorAll(".row[data-tab-id], .row[data-wv-library]")] as any[];
            for (const row of filterRows) {
                // Stamp native current-window rows (built by Zotero, not us) so the
                // per-row checks below work uniformly.
                if (!(row.getAttribute && row.getAttribute("data-wv-itemtype"))) {
                    try {
                        const tab = Zotero_Tabs._tabs.find((t: any) => t.id === row.dataset.tabId);
                        const iid = tab && tab.data && tab.data.itemID;
                        const it: any = iid && Zotero.Items.get(iid);
                        if (it) {
                            if (it.libraryID != null && !row.getAttribute("data-wv-library")) row.setAttribute("data-wv-library", String(it.libraryID));
                            if (it.getItemTypeIconName) row.setAttribute("data-wv-itemtype", it.getItemTypeIconName(true));
                            row.setAttribute("data-wv-itemid", String(it.id));
                        }
                    } catch (e) {}
                }
                const passesFt = this._wvRowPassesFileTypes(row);
                const libRaw = row.getAttribute && row.getAttribute("data-wv-library");
                const passesLib = (libRaw == null) ? true : libVisible(Number(libRaw));
                if (passesFt && passesLib) row.classList.remove("wv-tabs-menu-row-hidden");
                else row.classList.add("wv-tabs-menu-row-hidden");
            }
            return;
        }

        // Library tab is special — it doesn't have a single library
        // (it's the meta-tab that switches between them). Pull it
        // aside; the rest get grouped by their item's libraryID.
        let libraryPaneRow = null;
        const dataRows: HTMLElement[] = [];
        for (const row of allRows) {
            if (wvIsLibraryTabID(row.dataset.tabId)) libraryPaneRow = row;
            else dataRows.push(row);
        }

        const libraryForTab = (tabId) => {
            const tab = Zotero_Tabs._tabs.find(t => t.id === tabId);
            const itemID = tab && tab.data && tab.data.itemID;
            if (itemID == null) return null;
            try {
                const item = Zotero.Items.get(itemID);
                return item ? item.libraryID : null;
            } catch (e) { return null; }
        };

        const groupByLib = new Map();
        const orderedLibs: Array<number | string> = [];
        for (const row of dataRows) {
            let libID: number | string | null = libraryForTab(row.dataset.tabId);
            if (libID == null) libID = "__unknown__";
            if (!groupByLib.has(libID)) {
                groupByLib.set(libID, []);
                orderedLibs.push(libID);
            }
            groupByLib.get(libID).push(row);
        }
        // A library keeps its header and tick when the funnel leaves all its
        // tabs out of Zotero's list (plan H1): the one with a choice on, so the
        // tick undoes it, and, while any library is included, every library of
        // the window's open tabs, so a second one can be included from its tick
        // (re-review 2026-12-12 and round 2 S1; guard
        // tabs-menu-funnel-focus.spec.js). Its library read without loading
        // the item (getLibraryAndKeyFromID).
        const lfNow: Map<number, string> | undefined = this._tabsMenuLibraryFilter;
        const lfInc = !!lfNow && [...lfNow.values()].includes("include");
        if (lfNow && lfNow.size) {
            for (const t of Zotero_Tabs._tabs) {
                if (!t || wvIsLibraryTabID(String(t.id))) continue;
                const iid = t.data && t.data.itemID;
                if (iid == null) continue;
                let lid: number | null = null;
                try {
                    const lk = Zotero.Items.getLibraryAndKeyFromID(iid);
                    lid = lk ? Number(lk.libraryID) : null;
                }
                catch (e) {}
                if (lid == null || (!lfInc && !lfNow.has(lid)) || groupByLib.has(lid)) continue;
                groupByLib.set(lid, []);
                orderedLibs.push(lid);
            }
        }

        // Skip rendering of headers when there's nothing to group:
        // - no data rows at all
        // - exactly one library AND no Library tab (single-section,
        //   header would be redundant)
        if (orderedLibs.length === 0) return;

        // Sort: user library first, then group / feed libraries
        // alphabetically. Unknown bucket lands at the end.
        const userLibID = (Zotero.Libraries && Zotero.Libraries.userLibraryID);
        const libInfo = (id) => {
            if (id === "__unknown__") {
                return {
                    name: wvStr("weavero-tabs-library-other"),
                    iconClass: "icon-library",
                    sortKey: "z9_other",
                };
            }
            try {
                const lib = Zotero.Libraries.get(id);
                const name = (lib && lib.name) || wvStr("weavero-tabs-library-fallback", { id: String(id) });
                let iconClass = "icon-library";
                if (lib && lib.libraryType === "group") {
                    iconClass = "icon-library-group";
                }
                else if (lib && lib.libraryType === "feed") {
                    iconClass = "icon-feed";
                }
                if (id === userLibID) {
                    return { name, iconClass, sortKey: "0_" + name };
                }
                return {
                    name, iconClass,
                    sortKey: "5_" + name.toLocaleLowerCase(),
                };
            } catch (e) {
                return {
                    name: wvStr("weavero-tabs-library-fallback", { id: String(id) }),
                    iconClass: "icon-library",
                    sortKey: "9_" + id,
                };
            }
        };
        const ordered = orderedLibs
            .map(id => ({ id, ...libInfo(id) }))
            .sort((a, b) => a.sortKey.localeCompare(b.sortKey));

        // Skip headers entirely if there's only one library group
        // AND no Library tab — the existing render is already
        // correct, no value in adding a single redundant header. Unless a
        // library choice is on: its tick is the way back (round 2 S4).
        if (ordered.length === 1 && !libraryPaneRow && !lfAny) {
            panel.classList.remove("wv-tabs-menu-grouped");
            return;
        }

        // Marker class on the panel drives the row-indent + wider
        // panel rules. Kept in sync here so removing groupings
        // (e.g. closing a group's last tab) drops the indent and
        // restores the default width on the next refresh.
        panel.classList.add("wv-tabs-menu-grouped");

        // Per-library filter state — keyed by libraryID, value is
        // "include" | "exclude" | undefined. `include` narrows the
        // visible rows to libraries flagged include; `exclude`
        // hides that library's rows. Lives on the Weavero instance
        // so it survives panel close/reopen but resets across
        // plugin reloads (good enough for an MVP).
        if (!this._tabsMenuLibraryFilter) {
            this._tabsMenuLibraryFilter = new Map();
        }
        const filterState = this._tabsMenuLibraryFilter;
        const anyIncluded = [...filterState.values()].includes("include");
        const isLibVisible = (libID) => {
            // "Other": tabs of no library, which no library choice hides (_wvTabsFunnelPassesTab).
            if (libID === "__unknown__") return true;
            const v = filterState.get(libID);
            if (v === "exclude") return false;
            if (anyIncluded) return v === "include";
            return true;
        };

        // Wipe and re-attach in the desired order. Zotero's empty row ("No
        // tabs": its pass drew no tab, and its field's aria-activedescendant
        // names it; tabsMenuPanel.js refreshList) goes back FIRST, before the
        // headers a library choice keeps, where Zotero draws it: after the
        // last header it read as that library's own empty group (round-3
        // check R1 and round-4 K1, 2026-12-12; guard
        // tabs-menu-funnel-focus.spec.js).
        const emptyRow = tabsList.querySelector("#zotero-tabs-menu-row-empty");
        tabsList.replaceChildren();
        if (libraryPaneRow) tabsList.appendChild(libraryPaneRow);
        if (emptyRow) tabsList.appendChild(emptyRow);
        const tickTip = wvStr("weavero-tabs-library-tick");
        for (const grp of ordered) {
            const header = doc.createElement("div");
            header.className = "wv-tabs-menu-library-header";
            header.setAttribute("role", "presentation");
            // Its library, for the search's "k of n" (_wvTmScopes).
            header.setAttribute("data-wv-lib", String(grp.id));

            // Themed library icon (same CSS class chain Zotero uses
            // in the collection tree — `.icon.icon-css.icon-library`
            // etc.) so the icon picks up the correct colour for each
            // library type without us having to ship a sprite.
            const icon = doc.createElement("span");
            icon.className = "icon icon-css " + grp.iconClass;
            header.appendChild(icon);

            const label = doc.createElement("span");
            label.className = "wv-tabs-menu-library-name";
            label.textContent = grp.name;
            header.appendChild(label);

            // Count badge — number of tabs in this library group.
            // Sits between the label and the tickbox so the eye lands
            // on the count immediately after the library name.
            const count = doc.createElement("span");
            count.className = "wv-tabs-menu-library-count";
            count.textContent = String(groupByLib.get(grp.id).length);
            header.appendChild(count);

            // Tickbox at the right end of the header, "Other" has none (no library
            // to choose: its tick changed nothing but its own rows, review
            // 2026-12-27; guard tabs-menu-funnel-focus.spec.js) — tri-state
            // include / exclude / off, same gesture as the items-
            // tree filter chips: click toggles include, Alt+click
            // toggles exclude. Pointer-events on the tickbox alone
            // (header itself stays click-through) so the surrounding
            // header doesn't capture stray clicks.
            const tick = grp.id === "__unknown__" ? null : doc.createElement("button");
            const cur = filterState.get(grp.id);
            // Kept by _wvTmScopes, rows or none, while its choice is on or
            // any library is included (the group added above).
            if (cur || anyIncluded) header.setAttribute("data-wv-lib-kept", "true");
            if (tick) {
                tick.type = "button";
                tick.className = "wv-tabs-menu-library-tick";
                if (cur === "include") tick.dataset.selected = "true";
                else if (cur === "exclude") tick.dataset.excluded = "true";
                tick.title = tickTip;
                tick.addEventListener("click", (e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    wvTriMap(filterState, grp.id, e.altKey);
                    // Zotero's pass again: the funnel's choices decide which
                    // native tabs it draws (plan H1), so a regroup of the
                    // rows already there could not bring back a tab a looser
                    // choice now passes (review 2026-12-12, blocker).
                    this._wvTabsMenuFunnelChanged(panel);
                });
                header.appendChild(tick);
            }

            tabsList.appendChild(header);

            // Honour the library filter AND the per-tab file-type
            // filter — hide rows whose library is excluded (or not
            // in the include set when any include exists), AND any
            // row whose tab fails the active file-type filter.
            // The headers of the libraries Zotero's pass drew, of the
            // libraries with a choice on, and (while one is included) of
            // every library of the window's open tabs stay, so their ticks
            // can flip the state at will.
            const libShows = isLibVisible(grp.id);
            for (const row of groupByLib.get(grp.id)) {
                const fileTypeOk = this._tabPassesFileTypeFilter(
                    win, row.dataset.tabId);
                const visible = libShows && fileTypeOk;
                if (visible) row.classList.remove("wv-tabs-menu-row-hidden");
                else row.classList.add("wv-tabs-menu-row-hidden");
                tabsList.appendChild(row);
            }
        }
    }

    /** What a funnel choice changes outside the list, after every draw of it:
     *  the window's tab bar (while "Also Filter the Tab Bar" is ticked, issue
     *  #78 Q9), the funnel button's dot, and the List all Tabs button's mark (a
     *  standard toolbarbutton, not React's: the class stays). Never from inside
     *  the grouping: its early returns left the bar on the previous choice, so
     *  a Clear under a typed search kept tabs hidden (review 2026-12-18; guard
     *  tabs-bar-filter-follows.spec.js). The choices are every window's: when
     *  they changed since the last draw, each main window's bar and marks
     *  follow at once -- a Clear in one window (a reader window's list too)
     *  left another's tabs hidden until its own list was opened. The tags are
     *  read from the list just drawn, never from a closed one. */
    _wvTabsFunnelApply(win, panel) {
        if ((this as unknown as { _wvDestroyed?: boolean })._wvDestroyed || !win || !panel) return;
        const draw = (w: typeof win, p: Element | null) => {
            this._applyTabBarFilter(w, panel);
            try { this._refreshFileTypeFilterButtonState(p); } catch (e) {}
            const menuBtn = w.document.getElementById("zotero-tb-tabs-menu");
            if (menuBtn) menuBtn.classList.toggle("wv-tabs-menu-filter-active", this._wvTabsFilterAnyActive());
        };
        draw(win, panel);
        const sig = this._wvTabsFunnelSig();
        if (sig === TABS_FUNNEL_SIG) return;
        TABS_FUNNEL_SIG = sig;
        for (const w of wvMainWins()) {
            if (w === win) continue;
            try { draw(w, w.document.getElementById("zotero-tabs-menu-panel")); }
            catch (e) { Zotero.debug("[Weavero] tab bar filter err: " + (e as Error).message); }
        }
    }

    /** The funnel's choices and its tab bar box, as one text to compare. */
    _wvTabsFunnelSig(): string {
        const set = (s?: { include: Set<string>; exclude: Set<string> }) => (s ? [[...s.include].sort(), [...s.exclude].sort()] : [[], []]);
        const lf: Map<number, string> | undefined = this._tabsMenuLibraryFilter;
        return JSON.stringify([this._wvTabsFilterTabBarOn(), set(this._tabsMenuFileTypeFilter), lf ? [...lf].sort((a, b) => a[0] - b[0]) : [], set(this._tabsMenuTagFilter)]);
    }

    /** Every choice of the funnel off. */
    _wvTabsFunnelClear() {
        for (const s of [this._tabsMenuFileTypeFilter, this._tabsMenuTagFilter]) {
            if (!s) continue;
            s.include.clear();
            s.exclude.clear();
        }
        if (this._tabsMenuLibraryFilter) this._tabsMenuLibraryFilter.clear();
    }

    /** A funnel choice changed while the List all Tabs panel is open (the
     *  funnel popup: file types, libraries, tags, Clear; a library header's
     *  tick): run Zotero's pass again through the panel's `refreshList`, as the
     *  gear does. Since plan H1 the funnel decides which native tabs Zotero
     *  draws at all (the refreshList wrapper's `drawn`), so a regroup of the
     *  rows already there left a tab a looser choice passes out of the list --
     *  after a Clear the window still listed only the tabs the old choice
     *  kept, with no filter mark -- and a tighter choice only hid rows by
     *  class, which Zotero's arrow keys still reached (review 2026-12-12,
     *  blocker; guard tabs-menu-funnel-drawn.spec.js). A panel without the
     *  wrapper (none today) keeps the regroup. */
    _wvTabsMenuFunnelChanged(panel) {
        if (!panel) return;
        if (typeof panel.refreshList === "function") {
            // Zotero's pass ends in _selectRow -> resetFocus(), which puts the
            // focus in its search field (tabsMenuPanel.js refreshList /
            // _selectRow / resetFocus): after a chip toggled by Space or Enter,
            // or Enter in the tag field, the arrows then moved the tab selection
            // and Enter switched tabs. The funnel's focus is kept across the
            // redraw, the element itself or its redrawn twin (re-review
            // 2026-12-12; guard tabs-menu-funnel-focus.spec.js). The popup's
            // redraw has already put a control toggled from the keyboard back
            // under the focus (data-wv-fkey, _wvTabsFilterPopupToggle), every
            // kind of control (round 2 S3).
            const doc = panel.ownerDocument;
            const had: HTMLElement | null = doc && (doc.activeElement as HTMLElement | null);
            const popup: Element | null = had && typeof had.closest === "function" ? had.closest("#wv-tabs-menu-filetype-popup") : null;
            const fkey = popup && had ? had.getAttribute("data-wv-fkey") : null;
            const tag = popup && had && had.dataset ? had.dataset.tag : undefined;
            const wasField = !!(popup && had && had.closest(".wv-tabs-tag-field"));
            try { panel.refreshList(); }
            catch (e) {
                Zotero.debug("[Weavero] tabs-menu funnel refresh err: " + (e as Error).message);
                this._wvRegroupTabsMenu(panel);
            }
            let back: HTMLElement | null = null;
            if (popup && popup.isConnected && had) {
                back = had.isConnected ? had : null;
                if (!back && fkey) back = [...popup.querySelectorAll<HTMLElement>("[data-wv-fkey]")].find((b) => b.getAttribute("data-wv-fkey") === fkey) || null;
                if (!back && tag != null) back = [...popup.querySelectorAll<HTMLElement>(".wv-tabs-tag-chip")].find((b) => b.dataset.tag === tag) || null;
                if (!back && wasField) back = popup.querySelector<HTMLElement>(".wv-tabs-tag-field input");
                if (back && doc.activeElement !== back) {
                    // Zotero's field, losing the focus, takes it back on the next
                    // tick (_handleFilterBlur): the guard stops that one blur.
                    this._wvTabsTagFieldGuard(panel);
                    back.focus();
                }
            }
            if (!back) {
                // Nothing of the funnel to keep (a mouse click, a header tick, the
                // popup closed by its Clear): the focus is Zotero's field's. When
                // Zotero's pass drew no row, refreshList returns before
                // resetFocus(), and the control that held the focus was removed by
                // the redraw: nothing would hold it (round 2 S2, 2026-12-12).
                const ae = doc.activeElement as Element | null;
                const lost = !ae || ae === panel || !panel.contains(ae);
                const field = panel._filterInput as HTMLElement | undefined;
                if (lost && panel.state === "open" && field && typeof field.focus === "function") {
                    try { field.focus(); }
                    catch (e) {}
                }
            }
            return;
        }
        this._wvRegroupTabsMenu(panel);
    }

    /** Re-apply BOTH passes the open tabs-menu needs: the per-library grouping
     *  AND the tab-group sections. `_groupTabsMenuByLibrary` replaceChildren()s
     *  the list, so any interactive caller (filter ticks, file-type popup) MUST
     *  re-run the group sections afterwards too — otherwise the group headers /
     *  footer vanish on the first filter toggle and never come back (even on
     *  unfilter). Mirrors the refreshList wrapper's post-orig() sequence. */
    _wvRegroupTabsMenu(panel) {
        if (panel) panel._wvTmGen = (panel._wvTmGen || 0) + 1;
        try { this._groupTabsMenuByLibrary(panel); }
        catch (e) { Zotero.debug("[Weavero] tabs-menu library sort err: " + e); }
        try { this._wvTabsFunnelApply(winOf(panel), panel); } catch (e) {}
        try {
            const lp = Zotero.Weavero && Zotero.Weavero.plugin;
            if (lp && lp._wvTabSessionCurrentHeader) lp._wvTabSessionCurrentHeader(panel);
            if (lp && lp._wvTabsMenuWrapCurrentWindow) lp._wvTabsMenuWrapCurrentWindow(panel);
            if (lp && lp._wvTabsMenuOtherWindows) lp._wvTabsMenuOtherWindows(panel);
            if (lp && lp._wvTabsMenuGroupsSection) lp._wvTabsMenuGroupsSection(panel);
            if (lp && lp._wvTabsMenuWrapCurrentSession) lp._wvTabsMenuWrapCurrentSession(panel);
            if (lp && lp._wvTabSessionsMenuSection) lp._wvTabSessionsMenuSection(panel);
            // Keep every refresh path section-complete: this one lacked the
            // saved-windows section, so a refresh through here dropped parked
            // windows from the popup until the next full rebuild (2026-07-27).
            if (lp && lp._wvSavedWindowsMenuSection) lp._wvSavedWindowsMenuSection(panel);
            if (lp && lp._wvRecentlyClosedMenuSection) lp._wvRecentlyClosedMenuSection(panel);
            if (lp && lp._wvApplyTabsMenuRowFilters) lp._wvApplyTabsMenuRowFilters(panel);
            if (lp && lp._wvWireTabsMenuRowDnD) lp._wvWireTabsMenuRowDnD(panel);
                if (lp && lp._wvEnsureTabsMenuTooltip) lp._wvEnsureTabsMenuTooltip(panel);
            const w = winOf(panel);
            if (w) w.setTimeout(() => { try { const l2 = Zotero.Weavero && Zotero.Weavero.plugin; if (l2 && l2._wvTabsMenuFitListHeight) l2._wvTabsMenuFitListHeight(panel); } catch (e) {} }, 0);
        } catch (e) {}
    }

    /** Apply the funnel's file-type + library filters to EVERY tab row in the
     *  popup — current window, other windows, sessions — and hide any window
     *  scope that ends up fully filtered out. Must run AFTER all sections are
     *  built: the per-branch filter in _groupTabsMenuByLibrary only sees the
     *  current window's native rows, because the other-window / session rows
     *  are appended later by _wvTabsMenuOtherWindows / the session sections.
     *  Without this pass the filter would silently skip every other window. */
    _wvApplyTabsMenuRowFilters(panel: any) {
        try {
            // Main panel → #zotero-tabs-menu-list; reader-window clone → #wv-wtl-list.
            const tabsList = panel._tabsList
                || panel.querySelector("#zotero-tabs-menu-list")
                || panel.querySelector("#wv-wtl-list");
            if (!tabsList) return;
            const lf = this._tabsMenuLibraryFilter;
            const lfAnyInc = !!(lf && [...lf.values()].includes("include"));
            const libVisible = (libID: any) => {
                if (!lf || lf.size === 0) return true;
                const v = lf.get(libID);
                if (v === "exclude") return false;
                if (lfAnyInc) return v === "include";
                return true;
            };
            // Native current-window rows have `data-tab-id`; the other-window /
            // session rows built by _wvTabsMenuTabRow carry `data-wv-library` +
            // `data-wv-itemtype` but no current-window tab id; a window's
            // library row there carries `data-wv-home`, its Researchers tab `data-wv-itemless`.
            const rows = [...tabsList.querySelectorAll(".row[data-tab-id], .row[data-wv-library], .row[data-wv-home], .row[data-wv-itemless]")] as any[];
            // The PANEL's window's tabs: the bare `Zotero_Tabs` global does not
            // exist in the plugin sandbox, so this threw (swallowed) on every
            // native row, which was then never stamped and always passed the
            // filter -- in Sort-by-library mode the post-pass un-hid the rows
            // the grouping pass had just hidden (survey 2026-10-06).
            const pw: any = winOf(panel);
            const ZT: any = pw && pw.Zotero_Tabs;
            // One map, not a search of the tabs per row (plan §15, measure 8).
            const byId = new Map<string, WvTmTabLike>();
            try { for (const t of (ZT && Array.isArray(ZT._tabs) ? ZT._tabs : [])) byId.set(String(t.id), t); } catch (e) {}
            // The typed text (issue #78 A, plan H4): Zotero's pass has already
            // matched the current window's rows; every row Weavero draws (other
            // windows, sessions, saved windows and groups) is matched here, on
            // its title as drawn and its item's data. The reader window's list
            // (plan H6) has no pass of Zotero's: every row is matched here.
            const typed = this._wvTmTypedText(panel);
            const zoteroMatched = typeof panel._filterText === "string";
            // The tag chips (issue #78 C) read the rows' items through the same index.
            const tagOn = wvTtActive(this._tabsMenuTagFilter);
            const index: WvTmIndex | null = (typed || tagOn) ? this._wvTmPanelIndex(panel) : null;
            const q: WvTmQuery | null = typed ? this._wvTmZoteroWhole(panel, wvTmParse(typed), index ? index.folds : undefined) : null;
            for (const row of rows) {
                const native = row.hasAttribute("data-tab-id");
                // Stamp native current-window rows so the per-row checks work
                // uniformly (other-window rows are already stamped at build time).
                // The flat list's pass (_groupTabsMenuByLibrary) gives them the type but not
                // the id, which the tags read: without it every one was hidden.
                if (native && !(row.getAttribute("data-wv-itemtype") && row.getAttribute("data-wv-itemid"))) {
                    try {
                        const tab = byId.get(String(row.dataset.tabId));
                        const iid = tab && tab.data && tab.data.itemID;
                        if (iid && !row.getAttribute("data-wv-itemid")) row.setAttribute("data-wv-itemid", String(iid));
                        const it: any = iid && Zotero.Items.get(iid);
                        if (it) {
                            if (it.libraryID != null && !row.getAttribute("data-wv-library")) row.setAttribute("data-wv-library", String(it.libraryID));
                            if (it.getItemTypeIconName) row.setAttribute("data-wv-itemtype", it.getItemTypeIconName(true));
                        }
                    } catch (e) {}
                }
                const passesFt = row.hasAttribute("data-wv-home") || this._wvRowPassesFileTypes(row);
                const libRaw = row.getAttribute && row.getAttribute("data-wv-library");
                const passesLib = (libRaw == null) ? true : libVisible(Number(libRaw));
                const passesTag = !tagOn || this._rowPassesTagFilter(row, index);
                let passesQ = true;
                if (q && index && !(native && zoteroMatched)) passesQ = this._wvTmMatchRow(panel, row, q, index);
                if (passesFt && passesLib && passesTag && passesQ) row.classList.remove("wv-tabs-menu-row-hidden");
                else row.classList.add("wv-tabs-menu-row-hidden");
            }
            if (index) this._wvTmLoadPending(panel, index);
            // After every row is filtered, before the scopes count them.
            this._wvTmDropEmptyRow(panel, tabsList);
            // Scopes (plan H8, H9; Q1, Q2 and the funnel-only rule, option 1
            // each): under ANY filter a collapsed scope holding a match is drawn
            // open, its count reads "k of n", and a scope left with no match is
            // hidden. This retires the rule that kept every scope visible.
            this._wvTmScopes(tabsList, panel, q !== null || !!this._wvTabsFilterAnyActive(), byId);
        } catch (e) { Zotero.debug("[Weavero] _wvApplyTabsMenuRowFilters err: " + e); }
    }

    /** The records pass (plan §15 measure 4): under a filter, the stored
     *  sessions' bodies are drawn at idle, after the live rows, a few per slice
     *  (requestIdleCallback in the panel's window, else a 0-ms timer). Every
     *  rebuild of the list moves `panel._wvTmGen` (the wrapper,
     *  _wvRegroupTabsMenu, _wvTmPanelDrop): a stale pass stops at its next
     *  slice, as it does once the panel is closed or the plugin gone. When the
     *  pass ends the filter pass runs again over the whole list (match, labels,
     *  scopes, counts), then the bulk move's row and the height fit. */
    _wvTmRecordsPass(panel, pending: Array<{ box: HTMLElement; sess: unknown }>) {
        try {
            const w = winOf(panel);
            if (!w || !pending.length) return;
            // A list drawn before its panel opens (the reader list: rendered, then
            // openPopup) would stop the pass at its first slice and leave every
            // stored session hidden as pending: start it at the panel's
            // popupshown instead, unless the list was rebuilt meanwhile (review
            // 2026-12-12; guard tabs-records-pass-open.spec.js).
            if (panel.state === "closed") {
                const g0 = panel._wvTmGen || 0;
                const lp0 = wvLivePlugin();
                if (!lp0) return;
                wvListen(panel, "lazy:tm-records-shown", "popupshown", (ev: Event) => {
                    if (ev.target !== panel) return;
                    wvUnlisten(panel, "lazy:tm-records-shown");
                    const lp = wvLivePlugin();
                    if (lp && (panel._wvTmGen || 0) === g0) lp._wvTmRecordsPass(panel, pending);
                }, false, lp0._wvWireTag());
                return;
            }
            const gen = () => (panel.state === "open" || panel.state === "showing") && wvLivePlugin() ? (panel._wvTmGen || 0) : -1;
            wvTmRunPass({
                items: pending,
                chunk: WV_TM_RECORDS_CHUNK,
                gen,
                schedule: (fn: () => void) => {
                    if (typeof w.requestIdleCallback === "function") w.requestIdleCallback(fn, { timeout: WV_TM_IDLE_TIMEOUT_MS });
                    else w.setTimeout(fn, 0);
                },
                each: ({ box, sess }) => {
                    if (!box.isConnected || box.getAttribute("data-wv-records") !== "pending") return;
                    const lp = wvLivePlugin();
                    if (!lp) return;
                    const doc = box.ownerDocument;
                    const body = doc.createElement("div");
                    body.className = "wv-sess-body";
                    lp._wvTabSessionRenderTabRows(doc, body, sess, panel);
                    box.appendChild(body);
                    box.removeAttribute("data-wv-records");
                },
                done: (finished: boolean) => {
                    if (!finished) return;
                    const lp = wvLivePlugin();
                    if (!lp || (panel.state !== "open" && panel.state !== "showing")) return;
                    try {
                        lp._wvApplyTabsMenuRowFilters(panel);
                        const lst = panel._tabsList || panel.querySelector("#zotero-tabs-menu-list") || panel.querySelector("#wv-wtl-list");
                        // W2 bulk move, archived 2026-12-12; hook kept for a restart.
                        if (lst) lp._wvTabsMenuMoveFilteredRow?.(lst);
                        if (lp._wvWireTabsMenuRowDnD) lp._wvWireTabsMenuRowDnD(panel);
                        if (lp._wvTabsMenuFitListHeight) lp._wvTabsMenuFitListHeight(panel);
                    }
                    catch (e) { Zotero.debug("[Weavero] tabs records pass end err: " + (e as Error).message); }
                },
            });
        }
        catch (e) { Zotero.debug("[Weavero] tabs records pass err: " + (e as Error).message); }
    }

    /** One row Weavero drew, matched against the typed text (plan H4, H5): its
     *  title as drawn and its item's data (`data-wv-itemid`); a library row on
     *  its title alone (Q7). An item not loaded yet is kept and marked
     *  `data-wv-hay="pending"` (F4); its library's load refreshes the list. */
    _wvTmMatchRow(panel, row, q: WvTmQuery, index: WvTmIndex): boolean {
        try {
            const name = row.querySelector(":scope > .title");
            const lab = name && name.querySelector(":scope > label");
            const title = lab ? String(lab.textContent || "") : "";
            const iid = Number(row.getAttribute("data-wv-itemid"));
            const fields = (row.hasAttribute("data-wv-home") || !(iid > 0)) ? undefined : index.get(iid);
            const res = wvTmMatch(title, fields, q, index.folds);
            if (res.unknown) row.setAttribute("data-wv-hay", "pending");
            else row.removeAttribute("data-wv-hay");
            if (res.ok && name) this._wvTmLabelRow(panel, name, title, res, index.folds);
            return res.ok;
        }
        catch (e) {
            Zotero.debug("[Weavero] tabs search row err: " + (e as Error).message);
            return true;
        }
    }

    /** The scopes of a filtered list (plan H8, H9). Under any filter: a window,
     *  saved window, saved group, live group or session that holds a shown row
     *  is drawn open for the filter only (the stored collapse state is never
     *  written; it closes again when the filter is cleared, since every filter
     *  change rebuilds the list), its count reads "k of n", and one with no
     *  shown row is hidden. n: the rows the scope draws (a session's records
     *  that can be drawn, deleted ones dropped: Q21), the current window's
     *  tabs from Zotero's list (its pass drew only the matching ones). The
     *  current window stays while nothing matches anywhere: it holds
     *  Zotero's empty row. */
    _wvTmScopes(list, _panel, filterOn: boolean, byId: Map<string, WvTmTabLike>) {
        if (!filterOn || !list) return;
        try {
            // Zotero's "No tabs" row (`#zotero-tabs-menu-row-empty`, class `row`)
            // is no match: counted as one, the current window read "1 of N" and
            // was never hidden while matches stood elsewhere (review 2026-12-12;
            // guard tabs-menu-scope-search.spec.js).
            const shown = (r: Element) => r.id !== "zotero-tabs-menu-row-empty"
                && !r.classList.contains("wv-tabs-menu-row-hidden") && !(r as HTMLElement).hidden;
            const counted = (r: Element) => r.id !== "zotero-tabs-menu-row-empty" && !r.hasAttribute("data-wv-home")
                && !(r.hasAttribute("data-tab-id") && wvIsLibraryTabID(String(r.getAttribute("data-tab-id"))));
            const setCount = (hdr: Element | null, k: number, n: number) => {
                const c = hdr && hdr.querySelector(":scope > .wv-tabs-menu-library-count, :scope > .wv-tgrow-count, :scope > .wv-sessmenu-count");
                if (c) c.textContent = wvStr("weavero-tabs-count-filtered", { shown: k, total: n });
            };
            const open = (scope: Element, twisty: Element | null) => {
                scope.setAttribute("data-wv-filter-open", "true");
                if (twisty) twisty.textContent = "▾";
            };
            // The current window's totals (Zotero drew only its matching rows):
            // its tabs, and per library the bucket _groupTabsMenuByLibrary uses.
            const libOf = (t: WvTmTabLike) => {
                const iid = t && t.data && t.data.itemID;
                if (iid == null) return "__unknown__";
                try {
                    const it = Zotero.Items.get(iid);
                    return it ? String(it.libraryID) : "__unknown__";
                }
                catch (e) { return "__unknown__"; }
            };
            const curTotal = new Map<string, number>();
            let curAll = 0;
            for (const t of byId.values()) {
                if (wvIsLibraryTabID(String(t.id))) continue;
                curAll++;
                const l = libOf(t);
                curTotal.set(l, (curTotal.get(l) || 0) + 1);
            }
            // Library sub-headers: the rows after each, up to the next header.
            for (const hdr of list.querySelectorAll(".wv-tabs-menu-library-header:not(.wv-curwin-header)")) {
                if (hdr.parentElement && hdr.parentElement.firstElementChild === hdr && hdr.parentElement.classList.contains("wv-winscope")) continue;
                const rows: Element[] = [];
                for (let s = hdr.nextElementSibling; s && !s.classList.contains("wv-tabs-menu-library-header"); s = s.nextElementSibling) {
                    if (s.classList.contains("row") && counted(s)) rows.push(s);
                }
                const k = rows.filter(shown).length;
                const inCurrent = !!hdr.closest(".wv-winscope-current");
                const n = inCurrent && hdr.hasAttribute("data-wv-lib") ? (curTotal.get(String(hdr.getAttribute("data-wv-lib"))) || rows.length) : rows.length;
                setCount(hdr, k, n);
                // A kept library header stays (its tick undoes or adds the
                // choice; re-review 2026-12-12, round 2 S1/S4).
                hdr.classList.toggle("wv-tabs-menu-scope-hidden", k === 0 && !hdr.hasAttribute("data-wv-lib-kept"));
            }
            // Live groups (tab-groups.ts _wvTabsMenuNestGroupRows): the members follow their header.
            for (const hdr of list.querySelectorAll(".wv-tgrow-header")) {
                const members: Element[] = [];
                for (let s = hdr.nextElementSibling; s && s.classList.contains("wv-tgrow-member"); s = s.nextElementSibling) members.push(s);
                const k = members.filter(shown).length;
                // In the current window Zotero drew only the matching tabs, so the
                // members alone read "k of k": n is the group's open tabs in this
                // window, in the members' library section (review 2026-12-12;
                // guard tabs-menu-scope-twisty.spec.js). Other lists draw every row.
                let n = members.length;
                const t0 = members.length ? byId.get(String(members[0].getAttribute("data-tab-id"))) : undefined;
                const gid = (hdr as HTMLElement & { _wvGroupId?: string })._wvGroupId;
                if (t0 && gid) {
                    const lib0 = libOf(t0);
                    let total = 0;
                    for (const t of byId.values()) {
                        if ((t as { _wvGroupExcluded?: boolean })._wvGroupExcluded) continue;
                        if (this._wvTabGroupStamp(t) === gid && libOf(t) === lib0) total++;
                    }
                    if (total >= members.length) n = total;
                }
                setCount(hdr, k, n);
                hdr.classList.toggle("wv-tabs-menu-scope-hidden", k === 0);
                if (k && members.some((m) => m.classList.contains("wv-tgrow-hidden"))) {
                    for (const m of members) m.classList.remove("wv-tgrow-hidden");
                    open(hdr, hdr.querySelector(".wv-tgrow-twisty"));
                }
            }
            // Window scopes (live, saved, a session's windows, saved groups), innermost first.
            const scopes = [...list.querySelectorAll(".wv-winscope")].reverse();
            let anyShown = false;
            let current: Element | null = null;
            // "Search Saved Windows and Groups" unticked (MJT 2026-12-12 03:14 /
            // 03:15): under a filter the saved windows and the saved tab groups
            // (both scopes carry .wv-savedwin-scope) go whole -- rows, boxes and
            // their two section headers -- so nothing reads them as matches.
            // Independent of "Search All Sessions" (decision (a), 03:12).
            const searchSaved = this._wvTabsSearchSavedOn();
            if (!searchSaved) {
                for (const h of list.querySelectorAll(".wv-savedwin-sechdr, .wv-tgmenu-header")) h.classList.add("wv-tabs-menu-scope-hidden");
            }
            for (const scope of scopes) {
                if (!searchSaved && scope.classList.contains("wv-savedwin-scope")) {
                    scope.classList.add("wv-tabs-menu-scope-hidden");
                    for (const r of scope.querySelectorAll(".row")) r.classList.add("wv-tabs-menu-row-hidden");
                    continue;
                }
                const own = [...scope.querySelectorAll(".row")].filter((r) => r.closest(".wv-winscope") === scope);
                const rows = own.filter(counted);
                const k = rows.filter(shown).length;
                const isCurrent = scope.classList.contains("wv-winscope-current");
                const hdr = scope.firstElementChild && scope.firstElementChild.classList.contains("wv-tabs-menu-library-header") ? scope.firstElementChild : null;
                setCount(hdr, k, isCurrent && byId.size ? curAll : rows.length);
                if (isCurrent) current = scope;
                // Its library row, kept by its title (Q7), keeps the scope too; the count leaves it out.
                if (!own.some(shown)) {
                    if (!isCurrent) scope.classList.add("wv-tabs-menu-scope-hidden");
                    continue;
                }
                if (!scope.closest(".wv-sessmenu-scope")) anyShown = true;
                if (scope.classList.contains("wv-win-collapsed")) {
                    scope.classList.remove("wv-win-collapsed");
                    open(scope, hdr && hdr.querySelector(":scope > .wv-win-twisty"));
                }
            }
            // Stored sessions (plan H7): their bodies are drawn for the filter
            // (_wvTabSessionsMenuSection); one with no shown row is hidden.
            const allSessions = this._wvTabsSearchAllSessionsOn();
            for (const box of list.querySelectorAll(".wv-sessmenu-scope")) {
                // "Search All Sessions" unticked: the filter covers the current
                // session only, so a stored session goes whole -- its rows too,
                // even one the user opened by its twisty, so that nothing reads
                // them as matches (the counts, the bulk move's shown rows).
                if (!allSessions) {
                    box.classList.add("wv-tabs-menu-scope-hidden");
                    for (const r of box.querySelectorAll(".row")) r.classList.add("wv-tabs-menu-row-hidden");
                    continue;
                }
                // Its records not drawn yet (the idle pass): hidden until they are, then matched.
                if (box.getAttribute("data-wv-records") === "pending") {
                    box.classList.add("wv-tabs-menu-scope-hidden");
                    continue;
                }
                const all = [...box.querySelectorAll(".row")];
                const rows = all.filter(counted);
                setCount(box.querySelector(":scope > .wv-sessmenu-row"), rows.filter(shown).length, rows.length);
                const any = all.some(shown);
                box.classList.toggle("wv-tabs-menu-scope-hidden", !any);
                if (any) anyShown = true;
            }
            if (current && anyShown && ![...current.querySelectorAll(".row")].some(shown)
                && !current.querySelector("[data-wv-lib-kept]")) current.classList.add("wv-tabs-menu-scope-hidden");
        }
        catch (e) { Zotero.debug("[Weavero] tabs search scopes err: " + (e as Error).message); }
    }

    // ---- Popup row drag-and-drop (move a tab to a group / another window) ----
    // Dragging a row in the "List all Tabs" popup onto a window scope moves that
    // tab to the window; onto a group (a grouped tab row or the bottom Tab Groups
    // row) joins the tab to the group. The actual move reuses the menu-based
    // universal mover `_wvMoveTabToTarget`, so every source/target combo (main↔
    // main, main↔reader, reader↔reader, +group) is handled in one place.

    /** Live tab object for (win, tabId) — main window via Zotero_Tabs, reader
     *  window via its `_wvWT.tabs`. */
    _wvTabObjInWin(win: any, tabId: any, isReader: boolean) {
        try {
            if (!win || tabId == null) return null;
            if (isReader) return (((win as any)._wvWT && (win as any)._wvWT.tabs) || []).find((t: any) => t.id === tabId) || null;
            const Z = (win as any).Zotero_Tabs;
            return (Z && Z._tabs) ? (Z._tabs.find((t: any) => t.id === tabId) || null) : null;
        } catch (e) { return null; }
    }

    /** Resolve what a popup drop at `el` means: a group join, or a loose move to a
     *  window. Returns `{ container, target }` (container = element to highlight,
     *  target = the `_wvMoveTabToTarget` descriptor) or null when not droppable. */
    _wvResolvePopupDropTarget(panel: any, el: any, _drag: any) {
        try {
            if (!el || !el.closest) return null;
            const panelWin = winOf(panel);
            // 1) Bottom "Tab Groups" saved-group row → join that group.
            const grpRow = el.closest(".wv-tgmenu-row");
            if (grpRow && (grpRow as any)._wvGroupId) {
                return { container: grpRow, target: { groupId: (grpRow as any)._wvGroupId } };
            }
            // 1b) An inline group HEADER in a window section (the only visible
            // handle of a COLLAPSED group) → join that group, appended after
            // its last member (Firefox: dropping on a group label adds to the
            // group). Without this, headers fell through to the window-scope
            // case and the drop was a silent loose move.
            const tgHdr = el.closest(".wv-tgrow-header");
            if (tgHdr && (tgHdr as any)._wvGroupId) {
                return { container: tgHdr, target: { groupId: (tgHdr as any)._wvGroupId } };
            }
            // 2) A tab row → its window; if the row's tab is itself grouped, joining
            //    that group reads more naturally than a loose move next to it.
            const tabRow = el.closest(".row");
            if (tabRow && tabRow.getAttribute && tabRow.getAttribute("draggable") === "true") {
                const win = (tabRow as any)._wvSrcWin || panelWin;
                const isReader = !!(tabRow as any)._wvSrcIsReader;
                const tid = (tabRow as any)._wvSrcTabId || (tabRow.dataset && tabRow.dataset.tabId);
                let gid: any = null;
                try { const t = this._wvTabObjInWin(win, tid, isReader); if (t) gid = (this as any)._wvTabGroupStamp(t); } catch (e) {}
                return gid
                    ? { container: tabRow, target: { win, isReader, groupId: gid } }
                    : { container: tabRow, target: { win, isReader } };
            }
            // 3) A window scope (header / library row / empty area) → move to it.
            const scope = el.closest(".wv-winscope");
            if (scope) {
                // A saved or closed window and a stored session have no window here: no place to drop a tab, as for
                // a group. It went to the front of this list's own window (2026-12-31).
                const win = (scope as any)._wvWin;
                if (!win) return null;
                const isReader = !!(scope as any)._wvIsReader;
                return { container: scope, target: { win, isReader } };
            }
            return null;
        } catch (e) { return null; }
    }

    /** Compute the precise drop insertion within a window scope for cursor Y.
     *  Returns `{ beforeRow, anchorTabId }` — `anchorTabId` is the target window's
     *  tab to insert AFTER (null = at the very front). `opts.excludeTabId` skips
     *  the dragged tab's own row; `opts.excludeGroupId` skips the dragged group's
     *  own member rows (can't position relative to itself). */
    _wvPopupDropPosition(scope: any, clientY: number, opts?: any) {
        try {
            const win = (scope as any)._wvWin;
            const isReader = !!(scope as any)._wvIsReader;
            const exclTab = opts && opts.excludeTabId;
            const exclGrp = opts && opts.excludeGroupId;
            const tidOf = (r: any) => (r as any)._wvSrcTabId || (r.dataset && r.dataset.tabId);
            const rows = ([...scope.querySelectorAll(".row")] as any[]).filter((r: any) => {
                if (r.classList.contains("wv-tabsmenu-ghost")) return false;
                if (r.classList.contains("wv-tabs-menu-row-hidden")) return false;
                const tid = tidOf(r);
                if (!tid || wvIsFixedLibraryTab(tid)) return false;
                if (exclTab != null && tid === exclTab) return false;
                if (exclGrp && win) {
                    try { const t = this._wvTabObjInWin(win, tid, isReader); if (t && (this as any)._wvTabGroupStamp(t) === exclGrp) return false; } catch (e) {}
                }
                return true;
            });
            let beforeRow: any = null;
            for (const r of rows) {
                const rect = r.getBoundingClientRect();
                if (rect.height && clientY < rect.top + rect.height / 2) { beforeRow = r; break; }
            }
            // GROUP DRAG: a group can't nest inside another group, so snap the
            // drop position OUT of any group the cursor is over — to that
            // group's start (upper half) or past its end (lower half).
            let anchorRowOverride: any;   // set by the snap (null = very front)
            if ((opts && opts.snapOutOfGroups) && win) {
                try {
                    const groupOf = (r: any) => { const t = r && this._wvTabObjInWin(win, tidOf(r), isReader); return (t && (this as any)._wvTabGroupStamp(t)) || null; };
                    const overRow = beforeRow || (rows.length ? rows[rows.length - 1] : null);
                    const og = overRow && groupOf(overRow);
                    if (og && og !== exclGrp) {
                        const members = rows.filter((r: any) => groupOf(r) === og);
                        const firstM = members[0], lastM = members[members.length - 1];
                        const fr = firstM.getBoundingClientRect(), lr = lastM.getBoundingClientRect();
                        const groupMid = (fr.top + lr.bottom) / 2;
                        if (clientY < groupMid) {
                            // Before the whole group. The GHOST must render above
                            // the group's HEADER — anchoring it to the first
                            // member draws it BELOW the header, i.e. visually
                            // INSIDE the group (a group can't nest there).
                            const fi = rows.indexOf(firstM);
                            anchorRowOverride = fi > 0 ? rows[fi - 1] : null;
                            let hdr: any = firstM.previousElementSibling;
                            while (hdr && hdr.classList && (hdr.classList.contains("wv-tabsmenu-ghost") || hdr.classList.contains("wv-tgrow-hidden"))) hdr = hdr.previousElementSibling;
                            beforeRow = (hdr && hdr.classList && hdr.classList.contains("wv-tgrow-header")) ? hdr : firstM;
                        }
                        else { const li = rows.indexOf(lastM); beforeRow = (li + 1 < rows.length) ? rows[li + 1] : null; }   // after it
                    }
                } catch (e) {}
            }
            let anchorTabId: any = null;
            let prevRow: any = null;
            if (anchorRowOverride !== undefined) {
                // Snap placed the ghost on a HEADER (not in `rows`) — the
                // generic index math below can't anchor it.
                prevRow = anchorRowOverride;
                anchorTabId = anchorRowOverride ? tidOf(anchorRowOverride) : null;
            } else if (beforeRow) {
                const idx = rows.indexOf(beforeRow);
                prevRow = idx > 0 ? rows[idx - 1] : null;
                anchorTabId = prevRow ? tidOf(prevRow) : null;
            } else {
                prevRow = rows.length ? rows[rows.length - 1] : null;
                anchorTabId = prevRow ? tidOf(prevRow) : null;
            }
            // slotGroupId: the group the INSERTION SLOT itself sits in. The
            // dragover's hit-test resolver can't see this (over the gap/ghost
            // the cursor hits the winscope background, not a member row), which
            // made an in-group slot read as a LOOSE drop: wrong ghost indent
            // AND a wrong drop (loose move instead of a group join). WYSIWYG
            // rule: the ghost is inserted before `beforeRow`, so it renders
            // inside a group's block exactly when `beforeRow` is one of its
            // members. Drop membership must match what the preview shows.
            //
            // BOUNDARY disambiguation: "loose right before the group" and "into
            // the group at slot 0" are the SAME index among tab rows — the
            // group HEADER between them is the visual boundary. Cursor above
            // the header's midline → loose (ghost renders ABOVE the header);
            // below → first in-group slot (ghost below the header, indented).
            let slotGroupId: any = null;
            if (win && beforeRow) {
                try {
                    const stampOf = (r: any) => { const t2 = r && this._wvTabObjInWin(win, tidOf(r), isReader); return (t2 && (this as any)._wvTabGroupStamp(t2)) || null; };
                    const g1 = stampOf(beforeRow);
                    if (g1 && g1 !== exclGrp) {
                        slotGroupId = g1;
                        if (stampOf(prevRow) !== g1) {
                            // beforeRow is the group's FIRST member → the header
                            // sits directly above it (skip ghost/hidden rows).
                            let hdr: any = beforeRow.previousElementSibling;
                            while (hdr && (hdr.classList.contains("wv-tabsmenu-ghost") || hdr.classList.contains("wv-tgrow-hidden"))) hdr = hdr.previousElementSibling;
                            if (hdr && hdr.classList && hdr.classList.contains("wv-tgrow-header")) {
                                const hr = hdr.getBoundingClientRect();
                                if (hr.height && clientY < hr.top + hr.height / 2) {
                                    slotGroupId = null;
                                    beforeRow = hdr;   // ghost above the header = loose
                                }
                            }
                        }
                    }
                } catch (e) {}
            }
            // COLLAPSED-GROUP boundary. A collapsed group's member rows are
            // hidden, so "before the group" and "after the group" collapse to
            // ONE slot among visible rows — the ghost always landed below the
            // header and the drop anchor always pointed above the group:
            // there was NO way to drop just before a collapsed group.
            // Disambiguate by cursor Y against each collapsed header in the
            // gap: above its midline → slot BEFORE that group (ghost above
            // the header, anchor unchanged); below every midline → slot
            // AFTER the last collapsed group (anchor = its last member, so
            // the drop index lands past the hidden members). Skipped for
            // in-group slots (slotGroupId set) and for group drags.
            try {
                if (win && !slotGroupId && !(opts && opts.snapOutOfGroups)) {
                    // Collect the header chain sitting directly above the slot.
                    // NOTE: hidden (collapsed) member rows are still IN the
                    // `rows` array (only their zero height skips them in the Y
                    // loop), so `prevRow` here is typically the group's LAST
                    // HIDDEN MEMBER — terminate on the first VISIBLE non-header
                    // row instead of on prevRow.
                    const hdrs: any[] = [];
                    let n: any = beforeRow ? beforeRow.previousElementSibling
                        : (scope.lastElementChild || null);
                    while (n) {
                        const cl = n.classList;
                        if (cl && cl.contains("wv-tgrow-header") && (n as any)._wvGroupId) hdrs.unshift(n);
                        else if (cl && (cl.contains("wv-tabsmenu-ghost") || cl.contains("wv-tgrow-hidden"))) { /* skip */ }
                        else break;
                        n = n.previousElementSibling;
                    }
                    const groupsAll = hdrs.length ? this._tabGroupsGet() : [];
                    const collapsedHdrs = hdrs.filter((h: any) => {
                        const g = groupsAll.find((x: any) => x.id === (h as any)._wvGroupId);
                        return g && g.collapsed;
                    });
                    if (collapsedHdrs.length) {
                        const lastMemberTid = (h: any) => {
                            const gid = (h as any)._wvGroupId;
                            let tid: any = null;
                            try {
                                if (isReader) { for (const t of ((win._wvWT && win._wvWT.tabs) || [])) { if (t.wvGroupId === gid) tid = t.id; } }
                                else { for (const t of win.Zotero_Tabs._tabs) { if ((this as any)._wvTabGroupStamp(t) === gid) tid = t.id; } }
                            } catch (e) {}
                            return tid;
                        };
                        let placedBefore: any = null, idx = -1;
                        for (let i = 0; i < collapsedHdrs.length; i++) {
                            const r = collapsedHdrs[i].getBoundingClientRect();
                            if (r.height && clientY < r.top + r.height / 2) { placedBefore = collapsedHdrs[i]; idx = i; break; }
                        }
                        if (placedBefore) {
                            beforeRow = placedBefore;   // ghost ABOVE this collapsed header
                            if (idx > 0) { const t = lastMemberTid(collapsedHdrs[idx - 1]); if (t != null) anchorTabId = t; }
                            else {
                                // BEFORE the first collapsed group: the native
                                // anchor is the group's last HIDDEN member (see
                                // the rows note above) — re-anchor to the first
                                // VISIBLE row above the header chain, so the
                                // drop index lands BEFORE the group's members.
                                let v: any = placedBefore.previousElementSibling;
                                while (v && v.classList && (v.classList.contains("wv-tgrow-hidden") || v.classList.contains("wv-tabsmenu-ghost") || v.classList.contains("wv-tgrow-header"))) v = v.previousElementSibling;
                                anchorTabId = (v && ((v as any)._wvSrcTabId || (v.dataset && v.dataset.tabId))) || null;
                                if (wvIsFixedLibraryTab(anchorTabId)) anchorTabId = null;
                            }
                        } else {
                            // Below every collapsed header → after the LAST group.
                            const t = lastMemberTid(collapsedHdrs[collapsedHdrs.length - 1]);
                            if (t != null) anchorTabId = t;
                        }
                    }
                }
            } catch (e) {}
            return { beforeRow, anchorTabId, slotGroupId };
        } catch (e) { return { beforeRow: null, anchorTabId: null, slotGroupId: null }; }
    }

    /** A tab-bar X coordinate (in `win`'s viewport) that lands a drop right AFTER
     *  `anchorTabId` — fed to the clientX-based group movers. null anchor → a
     *  coordinate before the first tab (front). Returns null if it can't resolve
     *  (caller then appends). */
    _wvBarClientXForAnchor(win: any, anchorTabId: any, isReader: boolean): number | null {
        try {
            const doc = win && win.document;
            if (!doc) return null;
            const sel = isReader ? ".wv-window-tabstrip .wv-window-tab[data-wv-tab-id]" : "#tab-bar-container .tab[data-id]";
            if (anchorTabId == null) {
                const first = doc.querySelector(sel);
                if (first) { const r = first.getBoundingClientRect(); return r.left - 6; }
                return null;
            }
            const one = isReader
                ? doc.querySelector('.wv-window-tabstrip .wv-window-tab[data-wv-tab-id="' + anchorTabId + '"]')
                : doc.querySelector('#tab-bar-container .tab[data-id="' + anchorTabId + '"]');
            if (one) { const r = one.getBoundingClientRect(); return r.left + r.width * 0.75; }   // past midpoint → after anchor
            return null;
        } catch (e) { return null; }
    }

    /** Wire row drag-and-drop on the tabs-menu list once (event-delegated, so it
     *  survives the list being rebuilt each refresh). */
    _wvWireTabsMenuRowDnD(panel: any) {
        try {
            if (!panel) return;
            // Instance-token guard, NOT a boolean: the main window's tabs-menu
            // panel is a PERSISTENT XUL element, so a boolean flag survived a
            // plugin reload and blocked re-wiring — leaving the panel with the
            // OLD instance's listeners (stale logic; every popup-DnD fix was
            // inert after a hot reload). Re-wire when a new instance takes over;
            // the old listeners self-disable via the `self !== livePlugin()`
            // check at the top of each handler below.
            // The instance's wire tag, never the instance itself: Zotero's panel kept
            // every reloaded-away one alive (as the list did, _wvTabsMenuFitListHeight).
            const wiredBy = this._wvWireTag();
            if (panel._wvRowDnDWiredBy === wiredBy) return;
            panel._wvRowDnDWiredBy = wiredBy;
            // Keyed (lib/listen.ts): a reload replaces the previous instance's
            // five listeners instead of leaving them on the persistent list
            // (the reload audit found them, merged suite 2026-10-21).
            const on = wvListener(wiredBy);
            // Main panel → #zotero-tabs-menu-list; reader-window clone → #wv-wtl-list.
            const list = panel._tabsList || panel.querySelector("#zotero-tabs-menu-list")
                || panel.querySelector("#wv-wtl-list");
            if (!list) return;
            const self = this;
            // Stale when a newer instance re-wired the panel OR no live plugin
            // remains -- the `|| self` fallback kept a dead instance's drag
            // state answering after a disable (survey 2026-10-06 §3.2).
            const isStale = () => panel._wvRowDnDWiredBy !== wiredBy || !wvLivePlugin();
            const doc = list.ownerDocument;
            const panelWin = winOf(panel);
            const livePlugin = (): any => wvLivePlugin();
            // Clear ONLY the drop-into outline classes — keep the ghost so
            // dragover can REUSE + reposition it (removing + recreating it every
            // dragover event was the flicker source).
            const clearDropInto = () => {
                try { for (const e of list.querySelectorAll(".wv-tabsmenu-drop-into")) e.classList.remove("wv-tabsmenu-drop-into"); } catch (er) {}
            };
            const clearGhost = () => {
                try { for (const g of list.querySelectorAll(".wv-tabsmenu-ghost")) g.remove(); } catch (er) {}
                // Ghost gone → the original row is the only copy again; unhide it.
                try { for (const r of list.querySelectorAll(".wv-tabsmenu-row-drag-hidden")) r.classList.remove("wv-tabsmenu-row-drag-hidden"); } catch (er) {}
            };
            // Full clear (outline + ghost) — for drop / dragend / dragleave.
            const clearHighlight = () => { clearDropInto(); clearGhost(); };
            // A preview of what's being dragged, appended at the END of the target
            // window's scope (where the move lands). For a tab: its icon + title.
            // For a group: its colour chip + name. Clearer than outlining an
            // unrelated existing row.
            const showGhostAt = (scope: any, beforeRow: any, info: any) => {
                try {
                    let ghost: any = list.querySelector(".wv-tabsmenu-ghost");
                    if (!ghost) {
                        if (info.isGroup) {
                            // Mirror the inline group header so the preview chip/name
                            // line up with the tab icons (a bare .row chip sat too far
                            // left). The header's padding is tuned to the icon offset.
                            ghost = doc.createElement("div");
                            ghost.className = "wv-tgrow-header wv-tabsmenu-ghost";
                            const chip = doc.createElement("span");
                            chip.className = "wv-tgrow-chip";
                            if (info.color) chip.style.background = info.color;
                            ghost.appendChild(chip);
                            const name = doc.createElement("span");
                            name.textContent = (info.title || "") + (info.count ? ("  (" + info.count + ")") : "");
                            ghost.appendChild(name);
                        } else {
                            ghost = doc.createElement("div");
                            // `wv-tgrow-member` gives the group-member indent so the
                            // preview lines up inside the group it will join.
                            ghost.className = "row wv-tabsmenu-ghost" + (info.inGroup ? " wv-tgrow-member" : "");
                            const title = doc.createElement("div");
                            title.className = "zotero-tabs-menu-entry title";
                            title.setAttribute("flex", "1");
                            const icon = doc.createElement("span");
                            icon.className = "icon icon-css tab-icon icon-item-type";
                            if (info.itemType) icon.setAttribute("data-item-type", info.itemType);
                            title.appendChild(icon);
                            const label = doc.createElement("label");
                            label.textContent = info.title || "";
                            title.appendChild(label);
                            ghost.appendChild(title);
                        }
                    }
                    // Keep the group-member indent in sync as the cursor moves
                    // in/out of a group (the ghost is reused across dragovers).
                    if (!info.isGroup) { try { ghost.classList.toggle("wv-tgrow-member", !!info.inGroup); } catch (er) {} }
                    // Insert at the precise drop slot (before `beforeRow`), else end.
                    if (beforeRow && beforeRow.parentNode) {
                        if (ghost.nextSibling !== beforeRow || ghost.parentNode !== beforeRow.parentNode) beforeRow.parentNode.insertBefore(ghost, beforeRow);
                    } else if (ghost.parentNode !== scope || ghost.nextSibling) {
                        scope.appendChild(ghost);
                    }
                    // While the ghost preview is showing, hide the original
                    // dragged row so the tab appears exactly once (it MOVES to
                    // the ghost's slot rather than showing dimmed + previewed).
                    // TAB drags only — a GROUP drag keeps its block EXPANDED
                    // and dimmed (hiding it re-flowed the list under the
                    // pointer and downward group moves kept missing).
                    try {
                        if (!livePlugin()._wvPopupGroupDrag) {
                            for (const r of list.querySelectorAll(".wv-tabsmenu-row-dragging:not(.wv-tabsmenu-row-drag-hidden)")) r.classList.add("wv-tabsmenu-row-drag-hidden");
                        }
                    } catch (er) {}
                } catch (er) {}
            };
            const clearDragging = () => {
                try { for (const r of list.querySelectorAll(".wv-tabsmenu-row-dragging")) r.classList.remove("wv-tabsmenu-row-dragging"); } catch (er) {}
            };

            on(list, "lazy:tabsmenu-rowdnd:dragstart", "dragstart", (e: any) => {
                try {
                    if (isStale()) return;
                    // Group source first — the bottom "Tab Groups" row or an inline
                    // group header. Dragging it moves the WHOLE group to a window.
                    const grpSrc = e.target && e.target.closest && e.target.closest(".wv-tgmenu-row[draggable='true'], .wv-tgrow-header[draggable='true']");
                    if (grpSrc && (grpSrc as any)._wvGroupId) {
                        const lp = livePlugin();
                        const gid = (grpSrc as any)._wvGroupId;
                        let name = "", color = "", homeWin = null;
                        try {
                            const g = lp._tabGroupsGet().find((x: any) => x.id === gid);
                            if (g) { name = g.name || ""; color = lp._tabGroupColorHex(g.color); }
                            homeWin = lp._wvTabGroupHomeWin(gid);
                        } catch (er) {}
                        let count = 0;
                        try { count = lp._wvTabGroupOpenCount(gid) || 0; } catch (er2) {}
                        lp._wvPopupGroupDrag = { groupId: gid, name, color, homeWin, count };
                        try { e.dataTransfer.setData("application/x-weavero-popup-group-move", "1"); e.dataTransfer.effectAllowed = "move"; } catch (er) {}
                        grpSrc.classList.add("wv-tabsmenu-row-dragging");
                        return;
                    }
                    const row = e.target && e.target.closest && e.target.closest(".row[draggable='true']");
                    if (!row) return;
                    // Weavero rows carry _wvSrcWin; native current-window rows carry
                    // only data-tab-id (their source is the panel's own window).
                    let srcWin = (row as any)._wvSrcWin, tabId = (row as any)._wvSrcTabId, isReader = !!(row as any)._wvSrcIsReader;
                    // A "native row" = the main popup's OWN current-window tab
                    // (only data-tab-id, no _wvSrcWin). Zotero's per-row drag
                    // handles its same-window reorder; every OTHER row (reader
                    // clone, other-window) is Weavero-built with no native
                    // handler, so Weavero must handle its same-window reorder too.
                    let nativeRow = false;
                    if (!srcWin) {
                        const tid = row.dataset && row.dataset.tabId;
                        if (!tid || wvIsFixedLibraryTab(tid)) return;
                        srcWin = panelWin; tabId = tid; isReader = false;
                        nativeRow = true;
                    }
                    if (!srcWin || tabId == null) return;
                    // Capture the moving tab's title + icon for the drag preview ghost.
                    let title = "", itemType = "";
                    try {
                        const t = self._wvTabObjInWin(srcWin, tabId, isReader);
                        if (t) {
                            title = t.title || "";
                            const iid = isReader ? t.itemID : (t.data && t.data.itemID);
                            const it: any = iid && Zotero.Items.get(iid);
                            if (it && it.getItemTypeIconName) itemType = it.getItemTypeIconName(true);
                        }
                    } catch (er) {}
                    if (!title) { try { const lbl = row.querySelector("label"); if (lbl) title = lbl.textContent || ""; } catch (er) {} }
                    if (!itemType) { try { const ic = row.querySelector(".icon-item-type"); if (ic) itemType = ic.getAttribute("data-item-type") || ""; } catch (er) {} }
                    livePlugin()._wvPopupRowDrag = { srcWin, tabId, isReader, title, itemType, nativeRow };
                    livePlugin()._wvPopupOverRes = null; livePlugin()._wvPopupOverY = null;
                    livePlugin()._wvDnDLastSwitchY = null; livePlugin()._wvDnDLastOverSig = null;
                    try { e.dataTransfer.setData("application/x-weavero-popup-tab-move", "1"); e.dataTransfer.effectAllowed = "move"; } catch (er) {}
                    row.classList.add("wv-tabsmenu-row-dragging");
                    // Weavero now handles ALL popup row drags (ghost preview +
                    // Zotero_Tabs.move on drop). Suppress Zotero's per-row native
                    // drag machinery — this capture-phase listener runs before
                    // the row's own listeners, so stopPropagation keeps native's
                    // dragstart from initialising (no live-row placeholder).
                    e.stopPropagation();
                } catch (er) {}
            }, true);

            // Intercept ALL popup tab-row drags: group joins, cross-window
            // moves, and same-window reorders — including native rows. Zotero's
            // per-row native drag (tabsMenuPanel.js) has no separate indicator
            // (it drags the live row itself as the placeholder), so leaving it
            // in charge shows no ghost preview; Weavero suppresses it entirely
            // (capture-phase stopPropagation) and reorders via Zotero_Tabs.move
            // on drop, so the dashed ghost + hidden original are consistent
            // across every drag.
            const shouldIntercept = (res: any, _drag: any) =>
                !!(res && res.target);

            on(list, "lazy:tabsmenu-rowdnd:dragover", "dragover", (e: any) => {
                try {
                    if (isStale()) return;
                    // Group drag → drop onto ANY window's scope to move/reorder the
                    // group there, at the precise slot under the cursor.
                    const gdrag = livePlugin()._wvPopupGroupDrag;
                    if (gdrag) {
                        clearHighlight();
                        const scope = e.target && e.target.closest && e.target.closest(".wv-winscope");
                        if (scope && (scope as any)._wvWin) {
                            e.preventDefault();
                            try { e.dataTransfer.dropEffect = "move"; } catch (er) {}
                            const pos = self._wvPopupDropPosition(scope, e.clientY, { excludeGroupId: gdrag.groupId, snapOutOfGroups: true });
                            showGhostAt(scope, pos.beforeRow, { isGroup: true, color: gdrag.color, title: gdrag.name, count: gdrag.count });
                            // The group stays EXPANDED and visibly dimmed at the
                            // source while the counted ghost marks the target.
                            // (Hiding the block was tried first — Firefox-style —
                            // but the list re-flowed under the pointer on every
                            // hide/unhide and downward aims kept resolving into
                            // the group's own vacated span: "can't move down".
                            // Stable geometry keeps aim == result.)
                            // clearDragging() removes the dim on drop/dragend.
                            try {
                                for (const hdr of list.querySelectorAll(".wv-tgrow-header")) {
                                    if ((hdr as any)._wvGroupId !== gdrag.groupId) continue;
                                    if (!hdr.classList.contains("wv-tabsmenu-row-dragging")) hdr.classList.add("wv-tabsmenu-row-dragging");
                                    let n = hdr.nextElementSibling;
                                    while (n && n.classList && (n.classList.contains("wv-tgrow-member") || n.classList.contains("wv-tabsmenu-ghost"))) {
                                        if (n.classList.contains("wv-tgrow-member") && !n.classList.contains("wv-tabsmenu-row-dragging")) n.classList.add("wv-tabsmenu-row-dragging");
                                        n = n.nextElementSibling;
                                    }
                                }
                            } catch (er) {}
                            // No scope outline (same- or cross-window) — the
                            // group ghost alone marks the drop.
                        }
                        return;
                    }
                    const drag = livePlugin()._wvPopupRowDrag;
                    if (!drag) return;
                    // Our drag → native's per-row dragover must never run (its
                    // placeholder was never initialised, and its live-row
                    // reordering would fight the ghost preview).
                    e.stopPropagation();
                    // IGNORE dragovers over the DRAGGED ROW itself. Inserting the
                    // ghost pushes rows down so the dragged row (which follows the
                    // cursor) slides under it; that reads as "uninterceptable",
                    // clears the ghost, layout shifts back, the member re-appears,
                    // the ghost is recreated — a flicker oscillation. Keeping the
                    // ghost + state unchanged over our own row breaks the loop.
                    try {
                        const overRow = e.target && e.target.closest && e.target.closest(".row");
                        if (overRow) {
                            const overTid = (overRow as any)._wvSrcTabId || (overRow.dataset && overRow.dataset.tabId);
                            if (overTid && overTid === drag.tabId) { e.preventDefault(); try { e.dataTransfer.dropEffect = "move"; } catch (er) {} return; }
                            if (overRow.classList && overRow.classList.contains("wv-tabsmenu-row-dragging")) { e.preventDefault(); try { e.dataTransfer.dropEffect = "move"; } catch (er) {} return; }
                        }
                    } catch (er) {}
                    const res = self._wvResolvePopupDropTarget(panel, e.target, drag);
                    // TARGET-SWITCH HYSTERESIS: honor a CHANGE of resolved target
                    // only when the pointer actually moved. At the boundary
                    // between tab rows and the Tab Groups section the ghost's
                    // gap pushes a group row under the STATIONARY cursor, the
                    // group branch clears the ghost, the layout snaps back, the
                    // tab row returns, the ghost re-opens — an oscillation the
                    // other guards can't see because BOTH targets intercept.
                    try {
                        const sig = res && res.target
                            ? (res.target.groupId || "") + "|" + (res.target.win === drag.srcWin ? "same" : "other") + "|" + (res.target.isReader ? "R" : "M") + "|" + (res.target.win ? "w" : "g")
                            : "null";
                        if (sig !== self._wvDnDLastOverSig) {
                            if (self._wvDnDLastSwitchY != null && self._wvPopupOverRes
                                    && Math.abs(e.clientY - self._wvDnDLastSwitchY) < 18) {
                                // Layout-induced flap, not user movement — keep the
                                // current visual state + remembered drop target.
                                e.preventDefault();
                                try { e.dataTransfer.dropEffect = "move"; } catch (er) {}
                                return;
                            }
                            self._wvDnDLastSwitchY = e.clientY;
                            self._wvDnDLastOverSig = sig;
                        }
                    } catch (er) {}
                    clearDropInto();   // outline classes only — keep ghost (anti-flicker)
                    if (!res || !shouldIntercept(res, drag) || !res.container) {
                        // GAP OSCILLATION guard: showing the ghost opens a gap the
                        // cursor falls into (resolving to the empty scope, not a
                        // row) — but the cursor didn't actually MOVE, the layout
                        // shifted under it. If the pointer Y is ~unchanged from the
                        // last interceptable hover, keep the ghost (a stationary
                        // pointer must not flicker it away). Only a real vertical
                        // move to a non-droppable area clears it.
                        if (self._wvPopupOverY != null && Math.abs(e.clientY - self._wvPopupOverY) < 18) {
                            e.preventDefault();
                            try { e.dataTransfer.dropEffect = "move"; } catch (er) {}
                            return;   // keep ghost + remembered target
                        }
                        clearGhost();
                        self._wvPopupOverRes = null; self._wvPopupOverY = null;
                        return;
                    }
                    // Remember the last INTERCEPTABLE hover — the drop's own
                    // e.target is unreliable (the dragged row follows the cursor
                    // and is what's under the pointer at release), so the drop
                    // handler falls back to this.
                    self._wvPopupOverRes = res; self._wvPopupOverY = e.clientY;
                    e.preventDefault();
                    try { e.dataTransfer.dropEffect = "move"; } catch (er) {}
                    if (res.target.win) {
                        // Cross-window move: preview the moving tab at the precise
                        // slot under the cursor (main targets); reader targets append.
                        const scope = (res.container.closest && res.container.closest(".wv-winscope")) || res.container;
                        const posInfo = self._wvPopupDropPosition(scope, e.clientY, { excludeTabId: drag.tabId });
                        // The hit-test resolver misses a slot INSIDE a group when
                        // the cursor is over the gap/ghost (it hits the winscope
                        // background) — the slot's own neighbours are the truth.
                        // Upgrading res.target (the remembered drop target) makes
                        // the drop a group join at that slot, not a loose move.
                        if (!res.target.groupId && posInfo.slotGroupId) res.target.groupId = posInfo.slotGroupId;
                        showGhostAt(scope, posInfo.beforeRow, { itemType: drag.itemType, title: drag.title, inGroup: !!res.target.groupId });
                        // No scope outline for window targets (same- OR cross-
                        // window) — framing a whole window is loud noise; the
                        // ghost alone marks the drop. The drop-into highlight
                        // remains only on group rows/headers (join targets).
                    } else {
                        clearGhost();
                        // Pure group join (a Tab Groups row, including a closed group)
                        // — highlight the group it will join.
                        res.container.classList.add("wv-tabsmenu-drop-into");
                    }
                } catch (er) {}
            }, true);

            on(list, "lazy:tabsmenu-rowdnd:drop", "drop", (e: any) => {
                try {
                    if (isStale()) return;
                    const lp = livePlugin();
                    // Group drag → move/reorder the whole group at the dropped slot.
                    const gdrag = lp._wvPopupGroupDrag;
                    if (gdrag) {
                        lp._wvPopupGroupDrag = null;
                        const scope = e.target && e.target.closest && e.target.closest(".wv-winscope");
                        if (!scope || !(scope as any)._wvWin) { clearHighlight(); clearDragging(); return; }
                        e.preventDefault(); e.stopPropagation();
                        const tgtWin = (scope as any)._wvWin;
                        const isReaderTgt = !!(scope as any)._wvIsReader;
                        // Compute the slot BEFORE clearing the ghost: clearGhost
                        // also UNHIDES the travelling group's source block, which
                        // re-expands the list — the drop Y (aimed at the collapsed
                        // layout the user saw) then lands back inside the group's
                        // old span and the move resolves to a no-op ("the group
                        // can't be moved down").
                        const pos = self._wvPopupDropPosition(scope, e.clientY, { excludeGroupId: gdrag.groupId, snapOutOfGroups: true });
                        const clientX = self._wvBarClientXForAnchor(tgtWin, pos.anchorTabId, isReaderTgt);
                        clearHighlight(); clearDragging();
                        // noFocus: a popup move rearranges windows in the
                        // BACKGROUND — stay on the current window's selected
                        // tab, don't surface the moved group.
                        Promise.resolve(lp._wvMoveGroupToWindowAt(gdrag.groupId, tgtWin, isReaderTgt, clientX, { noFocus: true })).then(() => {
                            try { if (typeof panel.refreshList === "function") panel.refreshList(); else lp._wvRegroupTabsMenu(panel); } catch (er) {}
                        }).catch(() => {});
                        return;
                    }
                    const drag = lp._wvPopupRowDrag;
                    clearHighlight(); clearDragging();
                    if (!drag) return;
                    // Ours → never let native's per-row drop run (its
                    // Zotero_Tabs.move would double-apply or fight ours).
                    e.stopPropagation();
                    let res = self._wvResolvePopupDropTarget(panel, e.target, drag);
                    // The drop's e.target is the element under the pointer at
                    // RELEASE — the dragged row itself follows the cursor and is
                    // usually what's there, giving a groupless, uninterceptable
                    // result. Fall back to the last INTERCEPTABLE dragover
                    // target (what the user hovered + saw highlighted), when the
                    // release was within ~1 row of it.
                    if (!shouldIntercept(res, drag) && self._wvPopupOverRes
                            && self._wvPopupOverY != null
                            && Math.abs(e.clientY - self._wvPopupOverY) < 30) {
                        res = self._wvPopupOverRes;
                    }
                    self._wvPopupOverRes = null; self._wvPopupOverY = null;
                    self._wvDnDLastSwitchY = null; self._wvDnDLastOverSig = null;
                    if (!res || !shouldIntercept(res, drag)) return;   // no resolvable target — drop is a no-op
                    e.preventDefault(); e.stopPropagation();
                    lp._wvPopupRowDrag = null;
                    const target: any = res.target;
                    // Popup moves happen in the BACKGROUND: keep the current
                    // window's selection/focus, don't surface the moved tab.
                    target.noFocus = true;
                    // Precise insertion index — for a loose move AND a group
                    // join (the group branch clamps it into the group's run, so
                    // the tab lands at the exact slot the user aimed at).
                    if (target.win) {
                        try {
                            // Scope from the RESOLVED container (which may be the
                            // remembered hover target — the release often lands on
                            // the dragged row, whose closest scope would be wrong).
                            let scope = (res && res.container && res.container.closest && res.container.closest(".wv-winscope"))
                                || (e.target && e.target.closest && e.target.closest(".wv-winscope"));
                            if (scope) {
                                const pos = self._wvPopupDropPosition(scope, e.clientY, { excludeTabId: drag.tabId });
                                // Slot strictly inside a group → the drop is a group
                                // join at that slot (see the dragover twin of this).
                                if (!target.groupId && pos.slotGroupId) target.groupId = pos.slotGroupId;
                                if (target.isReader) {
                                    const st: any = target.win._wvWT;
                                    if (st && st.tabs) {
                                        if (pos.anchorTabId == null) target.index = 0;
                                        else { const ai = st.tabs.findIndex((t: any) => String(t.id) === String(pos.anchorTabId)); if (ai >= 0) target.index = ai + 1; }
                                    }
                                } else {
                                    const Z: any = target.win.Zotero_Tabs;
                                    if (Z && Z._tabs) {
                                        if (pos.anchorTabId == null) target.index = wvFirstMovableIndex(Z);   // front: a library tab holds it only on an older Zotero
                                        else { const ai = Z._tabs.findIndex((t: any) => t && t.id === pos.anchorTabId); if (ai >= 0) target.index = ai + 1; }
                                    }
                                }
                            }
                        } catch (er) {}
                    }
                    Promise.resolve(lp._wvMoveTabToTarget(drag.srcWin, drag.tabId, target)).then(() => {
                        // A loose drop can land between a group's members and split
                        // its run — re-cluster so the group stays contiguous.
                        try { if (target.win && !target.groupId && !target.isReader && lp._wvTabGroupStabilize) lp._wvTabGroupStabilize(target.win); } catch (er) {}
                        try { if (typeof panel.refreshList === "function") panel.refreshList(); else lp._wvRegroupTabsMenu(panel); } catch (er) {}
                    }).catch(() => {});
                } catch (er) {}
            }, true);

            on(list, "lazy:tabsmenu-rowdnd:dragend", "dragend", () => {
                try { if (isStale()) return; const lp = livePlugin(); lp._wvPopupRowDrag = null; lp._wvPopupGroupDrag = null; clearHighlight(); clearDragging(); } catch (er) {}
            }, true);
            on(list, "lazy:tabsmenu-rowdnd:dragleave", "dragleave", (e: any) => {
                try { if (isStale()) return; if (!list.contains(e.relatedTarget)) clearHighlight(); } catch (er) {}
            }, true);
        } catch (e) { Zotero.debug("[Weavero] _wvWireTabsMenuRowDnD err: " + e); }
    }

    // ---- All-windows tab list ----------------------------------------------
    // The native "List all tabs" panel shows ONLY the current window's tabs.
    // Below them we append a section per OTHER window (other main windows + all
    // reader windows), so every window's tabs are visible, current window on top.
    // Clicking a row focuses that window and selects the tab.

    /** Display title for a tab's item — parent paper title reads better than an
     *  attachment's "Full Text PDF" name. */
    _wvTabsMenuItemTitle(item: any) {
        try {
            if (item.parentItem && item.parentItem.getDisplayTitle) return item.parentItem.getDisplayTitle();
            if (item.getDisplayTitle) return item.getDisplayTitle();
        } catch (e) {}
        return "";
    }

    /** Build the list of OTHER windows and their tab rows. */
    _wvTabsMenuOtherWindowSections(curWin: any) {
        const sections: any[] = [];
        try {
            const liveStamp = (it: any, title: any) => ({
                item: it, title: (title || this._wvTabsMenuItemTitle(it)) || "",
            });
            // Other main windows (current window stays at the top, native).
            for (const w of Zotero.getMainWindows()) {
                if (w === curWin) continue;
                const Z: any = (w as any).Zotero_Tabs;
                if (!Z || !Array.isArray(Z._tabs)) continue;
                const tabs: any[] = [];
                for (const t of Z._tabs) {
                    if (!t || wvIsLibraryTabID(t.id) || t.type === "library") continue;
                    const base = t.type.replace(/-(unloaded|reloaded|loading)$/, "");
                    if (base !== "reader" && base !== "note") {
                        // A tab with no item (Researchers): listed in its own window
                        // (_wvTabsMenuItemlessRows), left out here until G-20261220-9. No
                        // drag identity: such a tab stays in its window.
                        // Guard: test/tabs-menu-other-window-itemless.spec.js.
                        if (t.data && t.data.itemID != null) continue;
                        const iw = w, iZ = Z, iid = t.id;
                        tabs.push({
                            item: null, itemless: true, title: t.title || "", iconType: (t.data && t.data.icon) || "document",
                            onClick: () => { try { iw.focus(); iZ.select(iid); } catch (e) {} },
                        });
                        continue;
                    }
                    const item = wvTabsMenuItemOf(t.data && t.data.itemID);
                    if (!item) continue;
                    const tabId = t.id, tw = w, tZ = Z;
                    const r = (item === "unloaded" ? wvTabsMenuUnloadedRow(t.data.itemID, t.title) : liveStamp(item, t.title)) as any;
                    // Drag-source identity (popup row → move/group). Window objects
                    // can't be data attrs, so they ride on the section/row object.
                    r.win = w; r.tabId = t.id; r.itemID = t.data && t.data.itemID; r.isReader = false;
                    r.onClick = () => { try { tw.focus(); tZ.select(tabId); } catch (e) {} };
                    tabs.push(r);
                }
                // The window's Library (home) tab — shown first, like the current
                // window's native list (was previously skipped for other windows).
                let libraryTab: any = null;
                try {
                    const lt = Z._tabs.find((t: any) => t && (wvIsLibraryTabID(t.id) || t.type === "library"));
                    if (lt) {
                        const tw = w;
                        libraryTab = {
                            title: lt.title || Zotero.getString("pane.collections.library"),
                            iconFullClass: ((this._wvAnchorLibIconClass(w) || "icon icon-css icon-library") + " tab-icon").replace(/\s+/g, " ").trim(),
                            onClick: () => { try { tw.focus(); wvSelectLibraryTab(tw); } catch (e) {} },
                        };
                    }
                } catch (e) {}
                // Show the anchor mark only when it's ALSO shown in the window
                // itself — >1 window of any kind (matches _wvAnchorDecorVisible).
                const wIsAnchor = this._wvAnchorLook(w) === "anchor";
                if (tabs.length) sections.push({ label: this._wvWindowName(w), win: w, libraryTab, tabs, kind: "main", iconType: wIsAnchor ? "anchor" : "main", anchorIconClass: wIsAnchor ? this._wvAnchorLibIconClass(w) : "" });
            }
            // Reader windows.
            const en = Services.wm.getEnumerator("zotero:reader");
            let rn = 0;
            while (en.hasMoreElements()) {
                const w: any = en.getNext();
                rn++;
                const st = w._wvWT;
                // The window's currently-open tab, so we can highlight it in the
                // list — but only for the window you're viewing from (curWin), the
                // same as the main window, which marks ONLY the current window's tab.
                const activeId = st && st.activeId;
                const tabs: any[] = [];
                if (st && Array.isArray(st.tabs)) {
                    for (const t of st.tabs) {
                        const item = wvTabsMenuItemOf(t.itemID);
                        if (!item) continue;
                        const tabId = t.id, rw = w;
                        // Use the reader tab's OWN header title (citation-style, e.g.
                        // "Azam et al. - 2026 - …") so the popup matches the tab header
                        // and the main-window rows — not the parent doc title.
                        const r = (item === "unloaded" ? wvTabsMenuUnloadedRow(t.itemID, t.title) : liveStamp(item, t.title)) as any;
                        r.win = w; r.tabId = t.id; r.itemID = t.itemID; r.isReader = true;
                        r.selected = (w === curWin && t.id === activeId);
                        r.onClick = () => {
                            try {
                                rw.focus();
                                const lp: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                                if (lp && lp._wvWTSwitch) lp._wvWTSwitch(rw, tabId, { fetch: true });
                            } catch (e) {}
                        };
                        tabs.push(r);
                    }
                } else {
                    const readers = (Zotero.Reader && Zotero.Reader._readers) || [];
                    for (const rd of readers) {
                        if (!rd || rd._window !== w) continue;
                        const iid = rd.itemID || (rd._item && rd._item.id);
                        const item = wvTabsMenuItemOf(iid);
                        if (!item) continue;
                        const rw = w;
                        const r = (item === "unloaded" ? wvTabsMenuUnloadedRow(iid, "") : liveStamp(item, null)) as any;
                        r.onClick = () => { try { rw.focus(); } catch (e) {} };
                        tabs.push(r);
                    }
                }
                if (tabs.length) { const base = rn > 1 ? wvStr("weavero-window-reader-default-name-numbered", { number: rn }) : wvStr("weavero-window-reader-default-name"); sections.push({ label: this._wvWindowCustomTitle(w) || base, win: w, tabs, kind: "reader" }); }
            }
        } catch (e) { Zotero.debug("[Weavero] _wvTabsMenuOtherWindowSections err: " + e); }
        // The window you're viewing from leads the list. For a MAIN window the
        // current window is already pinned to the top natively (its tabs are the
        // panel's own list); it's skipped above, so this is a no-op there. For a
        // READER window there's no native list, so its section would otherwise sit
        // after every main window — pull it to the front.
        try {
            const ci = sections.findIndex((s: any) => s.win && s.win === curWin);
            if (ci > 0) { const [cur] = sections.splice(ci, 1); sections.unshift(cur); }
        } catch (e) {}
        return sections;
    }

    /** Render the other-windows sections into the tabs-menu list. */
    _wvTabsMenuOtherWindows(panel: any) {
        try {
            const doc = panel.ownerDocument;
            const win = doc.defaultView;
            // Main panel → #zotero-tabs-menu-list; reader-window clone → #wv-wtl-list.
            const list = panel._tabsList || panel.querySelector("#zotero-tabs-menu-list") || panel.querySelector("#wv-wtl-list");
            if (!list) return;
            for (const el of list.querySelectorAll(".wv-otherwin-scope")) el.remove();
            const sections = this._wvTabsMenuOtherWindowSections(win);
            if (!sections.length) return;
            this._wvTabsMenuRenderSections(doc, list, panel, sections,
                { header: "wv-otherwin-header", row: "wv-otherwin-row", lib: "wv-otherwin-libhdr", scope: "wv-otherwin-scope" }, "live");
        } catch (e) { Zotero.debug("[Weavero] _wvTabsMenuOtherWindows err: " + e); }
    }

    /** Cap the tabs-menu list to the space remaining below it on screen, so a long
     *  list scrolls (overflow-y:auto) instead of pushing the panel off the bottom.
     *  Computed from the list's live top after the panel is positioned. */
    _wvTabsMenuFitListHeight(panel: any, attempt?: number, cut?: number, cuts = 0) {
        try {
            const win = winOf(panel);
            const list = panel._tabsList || panel.querySelector("#zotero-tabs-menu-list") || panel.querySelector("#wv-wtl-list");
            if (!win || !list) return;
            const top = list.getBoundingClientRect().top;
            // The popup may not be positioned yet (top still at its pre-anchor spot);
            // retry next frame until it lands below the toolbar.
            if (top < 20 && (attempt || 0) < 12) {
                win.requestAnimationFrame(() => this._wvTabsMenuFitListHeight(panel, (attempt || 0) + 1));
                return;
            }
            let avail = Math.max(200, Math.floor(win.innerHeight - top - 18));
            // Near the screen's edge Zotero limits the panel's own height
            // (tabsMenuPanel.js _handleShowing, an inline max-height): what goes
            // past it is clipped.
            const limit = parseFloat(panel.style && panel.style.maxHeight);
            if (limit > 0) avail = Math.max(100, Math.min(avail, Math.floor(panel.getBoundingClientRect().top + limit - top - 18)));
            if (cut) avail = Math.min(avail, cut);
            // The rows' scroll: without its height the list is as tall as its
            // content, which puts the scroll back to 0.
            const at = list.scrollTop;
            // Reset the height first so scrollHeight reflects the ACTUAL content.
            // A previously-set (larger) height makes scrollHeight report that height
            // when the content no longer overflows, so the list would never shrink
            // when content shrinks (e.g. after disabling sessions) — leaving empty
            // space at the bottom. Measure + re-set happen in the same frame, so
            // there's no visible flicker.
            list.style.removeProperty("height");
            // The current-session box scrolls its windows inside `.wv-sess-body`,
            // whose stylesheet cap is a blind `max-height: 55vh` — the popup
            // stopped well short of the screen bottom while the session content
            // scrolled internally. Give the body the exact space the list has
            // left after the non-session content (headers, Sessions footer), so
            // the popup grows to the available height before any inner scroll.
            try {
                const body = list.querySelector(".wv-sess-body");
                if (body) {
                    const otherH = list.scrollHeight - (body as any).clientHeight;
                    const bodyAvail = Math.max(120, avail - otherH);
                    (body as any).style.setProperty("max-height", bodyAvail + "px", "important");
                }
            } catch (e) {}
            const content = list.scrollHeight;
            // Never shorter than the funnel's or the gear's popup open over the
            // rows: the panel clips it (_wvTabsMenuPopNeed).
            let h = Math.max(Math.min(content, avail), this._wvTabsMenuPopNeed(panel, top, avail));
            // The list is a XUL vbox — CSS max-height is ignored, but an explicit
            // height is honoured. Set it so the list caps to the on-screen space and
            // its (non-shrinking) children overflow → it scrolls. Use min(content,…)
            // so a short list doesn't leave empty space below.
            list.style.setProperty("height", h + "px", "important");
            list.style.setProperty("overflow-y", "auto", "important");
            // What the list holds may be a fraction of a px more than this whole number, by the font: it then scrolled by
            // 1 px. One px less for the session's box where that scrolls, else one more for the list. Not where the list
            // did not get its height: that is the cut below.
            if (content <= avail && list.scrollTopMax > 0 && list.getBoundingClientRect().height > h - 0.5) {
                const box = list.querySelector(".wv-sess-body");
                if (box && box.scrollTopMax > 0) box.style.setProperty("max-height", (parseFloat(box.style.maxHeight) - 1) + "px", "important");
                else list.style.setProperty("height", ++h + "px", "important");
            }
            // The list's own scrollbar (no session box to scroll) lies over the rows' x: the same 10 px at their end as in that
            // box (sessions.ts). Guard: test/tabs-menu-session-bar.spec.js "sessions off".
            if (content > h && !list.querySelector(".wv-sess-body")) list.style.setProperty("padding-inline-end", "10px", "important");
            else list.style.removeProperty("padding-inline-end");
            if (at && list.scrollTop !== at) list.scrollTop = at;
            // Gecko keeps a panel on the available screen (nsMenuPopupFrame.cpp, GetConstraintRect): in a window that reaches
            // below it the panel is cut, and the list, lower than asked, scrolled around the session's own scrollbar. Where
            // the cut falls differs by platform, so the height the list really got is measured once laid out, and fitted to.
            // The rest of the panel then takes back what it had given up, and the list is cut again, by less each time (4 px
            // on Windows, a second scrollbar): measured again after each fit, four at most, each lower than the one before.
            if (cuts < 4) win.requestAnimationFrame(() => win.requestAnimationFrame(() => {
                const got = panel.state === "open" ? Math.floor(list.getBoundingClientRect().height + 0.02) : 0;
                if (got >= 200 && got < h && list.style.height === h + "px") this._wvTabsMenuFitListHeight(panel, attempt, got, cuts + 1);
            }));
            // Sections are appended ASYNCHRONOUSLY after the first fit (other
            // windows, groups nesting, sessions), growing the content past the
            // measured snapshot — the list then scrolled inside a stale short
            // height, wasting the space below the popup. Re-fit on any child
            // change (debounced to one per frame). Skipped mid-drag: the ghost
            // preview inserts/removes rows every dragover and a refit there
            // would re-introduce the height-jump flicker.
            // The instance's wire tag, never the instance itself: Zotero's list
            // element held the plugin object and kept every reloaded-away
            // instance alive. The observer is disconnected by destroy
            // (_wvTabsMenuFitObsOff): left on Zotero's list it re-ran the old
            // instance on every row change after a disable -- under zotero#6080
            // a dead object (2026-11-22).
            const fitTag = (this as any)._wvWireTag();
            if ((list as any)._wvFitObsBy !== fitTag) {
                this._wvTabsMenuFitObsOff(list);
                (list as any)._wvFitObsBy = fitTag;
                const obs = new win.MutationObserver(() => {
                    try {
                        const lp: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                        if (!lp || lp._wvPopupRowDrag || lp._wvPopupGroupDrag) return;
                        if ((list as any)._wvFitPending) return;
                        (list as any)._wvFitPending = true;
                        win.requestAnimationFrame(() => {
                            (list as any)._wvFitPending = false;
                            try { lp._wvTabsMenuFitListHeight && lp._wvTabsMenuFitListHeight(panel); } catch (e) {}
                        });
                    } catch (e) {}
                });
                obs.observe(list, { childList: true, subtree: true });
                (list as any)._wvFitObs = obs;
            }
        } catch (e) { Zotero.debug("[Weavero] _wvTabsMenuFitListHeight err: " + e); }
    }

    /** How tall the list must be, from its top, for the popup open in its
     *  panel to be whole (0 with none). The funnel's and the gear's popups
     *  lie INSIDE the panel, which clips them: with a tag chosen few rows
     *  stayed, the menu got short, and the tags -- the chosen one, the way to
     *  take it off -- were cut away (MJT 2026-12-22 22:28). A popup taller
     *  than the room scrolls inside. Guard: test/tabs-menu-popup-fit.spec.js. */
    _wvTabsMenuPopNeed(panel: HTMLElement, top: number, avail: number): number {
        let need = 0;
        for (const pop of panel.querySelectorAll<HTMLElement>("#wv-tabs-menu-filetype-popup, #wv-tabs-menu-settings-popup, #wv-wtl-filetype-popup, #wv-wtl-settings-popup")) {
            const room = Math.floor(top + avail - pop.getBoundingClientRect().top);
            const edges = pop.offsetHeight - pop.clientHeight;
            const cs = winOf(pop)?.getComputedStyle(pop);
            const pad = cs ? parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) : 0;
            const at = pop.scrollTop;
            // scrollHeight: the content's own height, whatever the limit now on.
            if (pop.scrollHeight + edges > room) {
                pop.style.maxHeight = Math.max(60, room - edges - pad) + "px";
                // `scroll`, not `auto`: the bar's width is then part of the popup's.
                pop.style.overflow = "hidden scroll";
            }
            else {
                pop.style.removeProperty("max-height");
                pop.style.removeProperty("overflow");
            }
            if (at && pop.scrollTop !== at) pop.scrollTop = at;
            need = Math.max(need, Math.ceil(pop.getBoundingClientRect().bottom - top));
        }
        return Math.min(need, avail);
    }

    /** Fit the menu to a popup just opened in it, and again each time the
     *  popup's size changes (more tags, the tag field) or it goes, by whatever
     *  way: a ResizeObserver hears both. It holds the nodes only, never the
     *  instance (_wvTabsMenuFitListHeight's note). */
    _wvTabsMenuPopWatch(popup: HTMLElement, host: Element, anchor: Element) {
        const panel = host.closest("#zotero-tabs-menu-panel, #wv-window-tablist-panel") as (Element & { state?: string }) | null;
        const win = winOf(popup) as (Window & typeof globalThis) | null;
        if (!panel || !win) return;
        // 3 px under its button as drawn, its near edge 1 px past the button's: the sheet's offsets count on Linux's
        // panel. On macOS they left 10 px; on Windows the popup lay 1 px over its button and 5 px aside (GitHub's
        // machines, 2026-12-24). Guard: test/tabs-menu-popups.spec.js.
        if (panel.id === "zotero-tabs-menu-panel") {
            try {
                const cs = win.getComputedStyle(popup), b = anchor.getBoundingClientRect(), p = popup.getBoundingClientRect();
                const move = (side: "top" | "left" | "right", by: number, least: number) => {
                    const at = parseFloat(cs[side]);
                    if (Number.isFinite(at) && Math.abs(by) > least && Math.abs(by) < 40) popup.style[side] = (at + by) + "px";
                };
                const left = b.left - 1 - p.left, right = p.right - b.right - 1;
                move("top", b.bottom + 3 - p.top, 0.5);
                if (Math.abs(left) <= Math.abs(right)) move("left", left, 1);
                else move("right", right, 1);
            }
            catch (e) { Zotero.debug("[Weavero] tabs menu, popup place err: " + (e as Error).message); }
        }
        const fit = () => {
            try {
                if (panel.state !== "open" && panel.state !== "showing") return;
                const lp = Zotero.Weavero && Zotero.Weavero.plugin;
                if (lp && lp._wvTabsMenuFitListHeight) lp._wvTabsMenuFitListHeight(panel);
            }
            catch (e) { Zotero.debug("[Weavero] tabs menu, popup fit err: " + (e as Error).message); }
        };
        fit();
        // The panel around it would close on its Escape (lib/popup-keys.ts); off again below, whatever closes the popup.
        wvPopupEscape(win, popup, anchor, String(this._wvWireTag()));
        const ro = new win.ResizeObserver(() => {
            if (!popup.isConnected) { ro.disconnect(); wvPopupEscapeOff(win, popup); }
            fit();
        });
        ro.observe(popup);
    }

    /** The tabs list's re-fit observer off (_wvTabsMenuFitListHeight). */
    _wvTabsMenuFitObsOff(list: any) {
        if (!list) return;
        try {
            const o = list._wvFitObs;
            try { delete list._wvFitObs; delete list._wvFitObsBy; delete list._wvFitPending; } catch (e) {}
            if (o) o.disconnect();
        } catch (e) {}
    }

    /** Overlay a small group-library badge on a tab row's item icon when the tab's
     *  item lives in a group library AND the list has no library headers (so the lost library
     *  grouping is still hinted). Idempotent; removes the badge when not applicable. */
    _wvDecorateGroupLibBadge(row: any, win: any) {
        try {
            const prev = row.querySelector(".wv-grouplib-badge");
            if (prev) prev.remove();
            if (this._tabsMenuGroupByLibrary !== false && this._getEnableTabsLibraryFilter()) return;   // only without the library headers
            const tabId = row.dataset && row.dataset.tabId;
            if (!tabId || wvIsLibraryTabID(tabId)) return;
            const Zotero_Tabs = win && win.Zotero_Tabs;
            const tab = Zotero_Tabs && Zotero_Tabs._tabs.find((t: any) => t.id === tabId);
            const itemID = tab && tab.data && tab.data.itemID;
            if (itemID == null) return;
            const item = Zotero.Items.get(itemID);
            if (!item) return;
            let isGroup = false;
            try { const lib = Zotero.Libraries.get(item.libraryID); isGroup = !!(lib && lib.libraryType === "group"); } catch (e) {}
            if (!isGroup) return;
            const icon = row.querySelector(".icon-item-type") || row.querySelector(".tab-icon");
            if (!icon) return;
            icon.style.position = "relative";
            icon.appendChild(this._wvGroupLibBadgeSvg(row.ownerDocument));
        } catch (e) {}
    }

    /** A small, symmetric, bold temple glyph for the group-library badge — Zotero's
     *  stock icon has 1px columns that blur when scaled down to badge size, so we
     *  draw a 3-column version centred on x8. Rendered as a background-image on a
     *  span (an absolutely-positioned <svg> collapses against the 0×0 icon span). */
    _wvGroupLibBadgeSvg(doc: any) {
        const span = doc.createElement("span");
        span.className = "wv-grouplib-badge";
        span.style.backgroundImage = "url(\"data:image/svg+xml," + encodeURIComponent(WV_GROUPLIB_BADGE_SVG) + "\")";
        return span;
    }

    _wvTabsMenuIsWindowCollapsed(key: string) {
        return !!(this._wvTabsMenuCollapsedWindows && this._wvTabsMenuCollapsedWindows.has(key));
    }

    _wvTabsMenuToggleWindowCollapse(key: string) {
        if (!this._wvTabsMenuCollapsedWindows) this._wvTabsMenuCollapsedWindows = new Set();
        const s = this._wvTabsMenuCollapsedWindows;
        if (s.has(key)) s.delete(key); else s.add(key);
    }

    // ---- Window names (stable default + configurable per-window title) ----------
    // Default name is "Window N" by the window's STABLE index in
    // Zotero.getMainWindows() (creation order, oldest-first) — so a window keeps the
    // same number no matter which window you view the tabs list from. A custom title
    // overrides it. The custom title is part of the WINDOW'S OWN saved state
    // (MJT 2026-10-05, after the hidden-collections sets moved there): field
    // `title` of wvMainState / the session window record, `anchorTitle` in
    // the window store for the first window -- so it follows the window
    // through restarts, Save & Close / Reopen and tab sessions. It used to be
    // persisted by POSITION (pref weavero.windowTitles, written 2026-06-27,
    // the day before the stable window id existed): closing Window 2 handed
    // its title to Window 3. That pref is now read only by the one-time
    // migration (_wvMigrateIndexTitles).

    _wvWindowTitlesGet() {
        try { return JSON.parse(String(Zotero.Prefs.get("weavero.windowTitles", true) || "{}")) || {}; }
        catch (e) { return {}; }
    }
    _wvWindowIndex(win: any) {
        try { return Zotero.getMainWindows().indexOf(win); } catch (e) { return -1; }
    }
    /** A window's custom title, or null. Until the one-time migration has
     *  run, a window without one still falls back to the legacy by-position
     *  pref (so titles show from the first frame after the upgrade). */
    _wvWindowCustomTitle(win: any) {
        if (!win) return null;
        if (win._wvWindowTitle != null) return win._wvWindowTitle || null;   // "" = cleared
        if (Zotero.Prefs.get("weavero.windowTitlesMigrated", true)) return null;
        const idx = this._wvWindowIndex(win);
        if (idx < 0) return null;
        const t = this._wvWindowTitlesGet()[String(idx)];
        return t || null;
    }

    /** One-time: copy the legacy by-position titles onto the open main
     *  windows (by their position NOW -- the one the pref was written for,
     *  once the startup restore has rebuilt the windows), save them into the
     *  windows' state, clear the pref. */
    _wvMigrateIndexTitles() {
        try {
            if (Zotero.Prefs.get("weavero.windowTitlesMigrated", true)) return;
            const map = this._wvWindowTitlesGet();
            const mains = Zotero.getMainWindows() || [];
            for (let i = 0; i < mains.length; i++) {
                const w: any = mains[i];
                if (w._wvWindowTitle == null && map[String(i)]) w._wvWindowTitle = map[String(i)];
            }
            Zotero.Prefs.set("weavero.windowTitlesMigrated", true, true);
            try { Zotero.Prefs.clear("weavero.windowTitles", true); } catch (e) {}
            try { this._wvWindowStoreSaveDebounced(); } catch (e) {}
        } catch (e) { Zotero.debug("[Weavero] _wvMigrateIndexTitles err: " + e); }
    }
    _wvWindowSetCustomTitle(win: any, title: any) {
        if (!win) return;
        win._wvWindowTitle = title || "";
        // The open Collections and Libraries Managers carry the window's name in their title.
        try { (this as any)._wvHidMgrRefreshTitles(); } catch (e) {}
        // Window-name-in-title modes: re-compose the OS title with the
        // new name immediately (wires the shadow if the mode just made
        // it necessary; re-applies via doc.title = doc.title otherwise).
        try {
            if (this._getWindowTitleNameMode() !== "off"
                || this._getEnableWindowTitleGlyphs()) {
                this._wvWireTitleGlyph(win);
            }
        } catch (e) {}
        // Reader windows persist nothing (no window index) but their mark
        // tooltip must refresh with the new session-scoped name.
        try {
            if ((win as any)._wvWT) {
                this._wvUpdateWindowBadgeDot(win, !!(this as any)._wvPref("windowIdentity"), true);
            }
        } catch (e) {}
        // Saved with the window's own state (the window store / sessions
        // capture `title`), not by position.
        try { this._wvWindowStoreSaveDebounced(); } catch (e) {}
        // Keep the title-bar mark's hover tooltip in sync with the new name.
        try { this._wvUpdateMainWindowIndicator(win); } catch (e) {}
    }
    /** Display name for a main window: custom title, else stable "Window N". */
    _wvWindowName(win: any) {
        const custom = this._wvWindowCustomTitle(win);
        if (custom) return custom;
        const idx = this._wvWindowIndex(win);
        return wvStr("weavero-window-default-name", { number: idx >= 0 ? idx + 1 : "?" });
    }
    /** The anchor is the single OLDEST main window (creation order — index 0 of
     *  `Zotero.getMainWindows()`). Defining it by position rather than by the
     *  `_wvManagedWindow` flag guarantees EXACTLY ONE anchor: a second main window
     *  opened natively (or programmatically, e.g. during session recovery) doesn't
     *  carry the managed flag, so the old `!_wvManagedWindow` test wrongly marked
     *  every such window an anchor. */
    _wvIsAnchorWindow(win: any) {
        try {
            const mains = Zotero.getMainWindows();
            return !!(win && mains.length && mains[0] === win);
        } catch (e) { return false; }
    }
    /** THE anchor window by the same rule (the oldest main window), or null
     *  with none open. The restore steps used to look it up as "the main
     *  window without the managed tag" (`find(w => !w._wvManagedWindow)`,
     *  nine copies) -- a second definition that found NO anchor once the
     *  first window was gone and a managed one remained, and a different
     *  window from `_wvIsAnchorWindow` when a second window was opened
     *  natively (survey 2026-10-06 §4 #8). One definition now. */
    _wvAnchorWindow(): any {
        try {
            const mains = wvMainWins();
            return mains.length ? mains[0] : null;
        } catch (e) { return null; }
    }
    /** Anchor decorations (⚓ icon/overlay/title glyph/mark) show only
     *  when MORE THAN ONE window exists — mains AND reader windows
     *  counted (user rule 2026-07-15): a lone window has no "which one
     *  is the main one?" ambiguity to resolve. */
    _wvAnchorDecorVisible(): boolean {
        try {
            let n = (Zotero.getMainWindows() || []).length;
            if (n > 1) return true;
            const en = Services.wm.getEnumerator("zotero:reader");
            while (en.hasMoreElements()) { en.getNext(); if (++n > 1) return true; }
            return false;
        } catch (e) { return true; }
    }
    /** How a window's identity is drawn when it is the anchor (the oldest
     *  main window): "anchor" = the ⚓ (an older Zotero, 2+ windows); "none"
     *  = no mark (a lone window has nothing to be told apart from, MJT
     *  2026-09-29); "" = a colour like any window. On a Zotero with its own
     *  windows no window is special (Zotero.getMainWindow is the most recent
     *  one with a library), so the oldest takes a colour too (MJT 2026-11-10:
     *  "drop the ⚓"). Drawing only: the restore steps still use the anchor
     *  as "the oldest window" (_wvAnchorWindow, _wvIsAnchorWindow). */
    _wvAnchorLook(win: any): "anchor" | "none" | "" {
        if (!this._wvIsAnchorWindow(win)) return "";
        if (!this._wvAnchorDecorVisible()) return "none";
        return wvNativeWindows() ? "" : "anchor";
    }
    /** Right-side window-identity glyph for a XUL menuitem window row
     *  (the Move Tab / Move Group / Open-in target lists — user request
     *  2026-07-15): the same colour dot the List-all-tabs window
     *  headers carry (square = main, circle = reader, shared colour
     *  pool), and the ⚓ for the anchor window. Menuitems can't host
     *  child elements, so the glyph is a ::after driven by classes +
     *  a per-item CSS variable (same technique as the column-picker
     *  logo mark). */
    _wvDecorateWindowTargetMenuitem(doc: any, mi: any, targetWin: any, isReader: boolean) {
        try {
            this._wvEnsureMvWinGlyphStyles(doc);
            // The anchor window never carries a colour: ⚓ when there is more
            // than one window, NOTHING when it is alone -- the same rule as its
            // taskbar icon, title glyph and badge (a lone window has nothing
            // to be told apart from). Falling through to the colour branch
            // painted pool colour 0 (blue) on "Window 1" in a one-window
            // session (MJT 2026-09-29).
            const look = isReader ? "" : this._wvAnchorLook(targetWin);
            if (look) {
                if (look === "anchor") mi.classList.add("wv-mvwin-anchor");
                return;
            }
            const color = WV_WIN_BADGE_COLORS[
                this._wvTitleGlyphIdx(targetWin, isReader) % WV_WIN_BADGE_COLORS.length];
            mi.classList.add(isReader ? "wv-mvwin-reader" : "wv-mvwin-main");
            mi.style.setProperty("--wv-win-color", color);
        } catch (e) {}
    }

    _wvEnsureMvWinGlyphStyles(doc: any) {
        try {
            const style = wvHtmlEl(doc, "style");
            style.id = "wv-mvwin-glyph-styles";
            const anchorSvg = encodeURIComponent(
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + WV_ANCHOR_VIEWBOX + '">'
                + '<path fill="black" d="' + WV_ANCHOR_PATH + '"/></svg>');
            // The ::after rides the LABEL element, not the menuitem box —
            // on the menuitem it landed after the flexible spacer, flushed
            // to the popup's right edge; on the label it hugs the name,
            // matching the List-all-tabs headers (user report 2026-07-16).
            // Both label classes covered (menu-iconic-text on iconic rows,
            // menu-text otherwise). The colour var inherits from the item.
            const LBL = "menuitem.wv-mvwin-main > .menu-iconic-text, menuitem.wv-mvwin-main > .menu-text";
            const LBLR = "menuitem.wv-mvwin-reader > .menu-iconic-text, menuitem.wv-mvwin-reader > .menu-text";
            const LBLA = "menuitem.wv-mvwin-anchor > .menu-iconic-text, menuitem.wv-mvwin-anchor > .menu-text";
            const withAfter = (sel: string) => sel.split(", ").map(s => s + "::after").join(", ");
            style.textContent = [
                // Same 9px dot as .wv-winhdr-color-dot in the tabs menu.
                LBL.split(", ").concat(LBLR.split(", ")).map(s => s + "::after").join(", ") + " {",
                "  content: ''; display: inline-block;",
                "  width: 9px; height: 9px; margin-inline-start: 7px;",
                // vertical-align is INERT here — Zotero's menu labels lay
                // their children out by flex, so the earlier -1px tweak never
                // moved anything and the dot rode 3.5px high (probe-measured,
                // user report 2026-07-17). position/top does apply: 4.5px
                // puts the dot centre exactly +1px below the label centre,
                // the same offset the List-all-tabs .wv-winhdr-color-dot
                // reference sits at (probed side by side).
                "  position: relative; top: 4.5px;",
                "  background-color: var(--wv-win-color);",
                "}",
                withAfter(LBL) + " { border-radius: 2px; }",
                withAfter(LBLR) + " { border-radius: 50%; }",
                withAfter(LBLA) + " {",
                "  content: ''; display: inline-block;",
                "  width: 11px; height: 11px; margin-inline-start: 7px;",
                "  position: relative; top: 4.5px;",   // same flex-label geometry as the dots above
                "  background-color: currentColor;",
                "  mask: url(\"data:image/svg+xml," + anchorSvg + "\") center/contain no-repeat;",
                "}",
            ].join("\n");
            // Replaced when its text differs (src-ts.md sheet replace), never with the
            // same text: this runs for every window entry of a menu, and each swap
            // restyles the whole window (2026-11-21).
            const old = doc.getElementById("wv-mvwin-glyph-styles");
            if (old && old.textContent === style.textContent) return;
            wvRemoveStyle(doc, "wv-mvwin-glyph-styles");
            (doc.head || doc.documentElement).appendChild(style);
        } catch (e) {}
    }

    /** The window's DEFAULT (un-renamed) display name — "Window N" for
     *  mains, "Reader window" / "Reader window N" for readers (the same
     *  numbering the tabs-menu window sections use). */
    _wvWindowDefaultName(win: any): string {
        try {
            const t = wvWinType(win);
            if (t === "zotero:reader") {
                let rn = 0, i = 0;
                const en = Services.wm.getEnumerator("zotero:reader");
                while (en.hasMoreElements()) { i++; if (en.getNext() === win) rn = i; }
                return rn > 1 ? wvStr("weavero-window-reader-default-name-numbered", { number: rn }) : wvStr("weavero-window-reader-default-name");
            }
            const idx = this._wvWindowIndex(win);
            return wvStr("weavero-window-default-name", { number: idx >= 0 ? idx + 1 : "?" });
        } catch (e) { return wvStr("weavero-window-default-name", { number: "?" }); }
    }

    // (_wvWindowRenamePrompt was removed 2026-07-16: the "Manage
    //  Window" editor panel (_wvShowWindowEditor) replaced it as the
    //  single rename surface — name field + one-click default reset.)

    /** The shared window actions — Convert, Save and Close, and the
     *  colour swatch row — appended to both the title-bar mark menu
     *  and the tabs-menu window-header menu (user request 2026-07-15:
     *  same options in both places). `panel` non-null refreshes the
     *  tabs menu after a recolour. */
    /** Window right-click editor — the window twin of the tab-group
     *  chip editor's "Manage Tab Group" panel (user request
     *  2026-07-15): title, labelled name field pre-filled with the
     *  CURRENT effective name (Enter/change applies; the ↺ button
     *  resets to the default in one click), the colour swatches, then
     *  menu-style action rows (Convert / Save and Close / Move Window
     *  to ▸). Serves BOTH entry points: the title-bar identity mark
     *  and the tabs-menu window header. Gates: the last main window
     *  offers neither Convert nor Save and Close nor Move (Zotero
     *  must keep one main window); the anchor gets no swatches (its
     *  mark is the ⚓). */
    _wvShowWindowEditor(targetWin: any, isReader: boolean, menuWin: any, panel: any, e: any) {
        try {
            const doc = menuWin.document;
            const edPanel = (this as any)._wvTabGroupEnsurePanel(menuWin, "wv-window-editor");
            // Draggable by its title/info lines — the WINDOW card only
            // (user decision 2026-07-16; the strip-opened group editor
            // stays put). Idempotent across opens.
            try { (this as any)._wvMakePanelDraggable(menuWin, edPanel); } catch (er) {}
            const body = edPanel.querySelector(".wv-tg-panel-body");
            while (body.firstChild) body.removeChild(body.firstChild);
            const live = () => (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
            // No colour for a window drawn without one (the ⚓, or a lone window).
            const isAnchor = !isReader && this._wvAnchorLook(targetWin) !== "";
            const lastMain = !isReader && wvLastMainWindow(targetWin);
            const refreshPanel = () => {
                try {
                    const p: any = live();
                    if (!p) return;
                    if (panel && typeof panel.refreshList === "function") panel.refreshList();
                    else if (panel) p._wvRegroupTabsMenu(panel);
                    p._wvTabsMenuRefreshOpenPanel();
                } catch (er) {}
            };

            const title = wvHtmlEl(doc, "div");
            title.className = "wv-tg-title";
            title.textContent = wvStr("weavero-window-editor-title");
            body.appendChild(title);

            // Context line: kind, status, tab count, owning session (user
            // request 2026-07-16). The card only opens on LIVE windows —
            // saved ones are managed from their box's context menu — so
            // the status always reads Active; live windows belong to the
            // active session.
            try {
                let count = 0;
                if (isReader) {
                    const st: any = (targetWin as any)._wvWT;
                    count = ((st && st.tabs) || []).filter((t: any) => t && t.itemID != null).length;
                } else {
                    const Z: any = targetWin.Zotero_Tabs;
                    count = ((Z && Z._tabs) || []).filter((t: any) => t && t.type !== "library").length;
                }
                const activeId = (this as any)._wvTabSessionGetActiveId
                    ? (this as any)._wvTabSessionGetActiveId() : null;
                const sess = activeId
                    ? ((this as any)._wvTabSessionNamedList() || []).find((s: any) => s.id === activeId)
                    : null;
                const info = wvHtmlEl(doc, "div");
                info.className = "wv-tg-info";
                const kind = isReader ? "reader" : (this._wvAnchorLook(targetWin) === "anchor" ? "anchor" : "main");
                info.textContent = wvStr("weavero-window-editor-kind", { kind })
                    + " · " + wvStr("weavero-window-editor-active")
                    + " · " + wvStr("weavero-tabs-tab-count", { count })
                    + (sess ? " · " + (sess.name || wvStr("weavero-session-unnamed")) : "");
                body.appendChild(info);
            } catch (er) {}

            // Name — current effective name, never empty; ↺ = default.
            const defName = this._wvWindowDefaultName(targetWin);
            wvHtmlEl(doc, "div", "wv-tg-label", wvStr("weavero-window-editor-name"), body);
            const nameRow = wvHtmlEl(doc, "div", "wv-tg-row");
            const input: any = wvHtmlEl(doc, "input");
            input.className = "wv-tg-name-input";
            input.value = this._wvWindowCustomTitle(targetWin) || defName;
            input.setAttribute("placeholder", defName);
            const applyName = () => {
                try {
                    const p: any = live();
                    if (!p) return;
                    const v = String(input.value || "").trim();
                    p._wvWindowSetCustomTitle(targetWin, (!v || v === defName) ? null : v);
                    refreshPanel();
                } catch (er) {}
            };
            input.addEventListener("change", applyName);
            input.addEventListener("keydown", (ev: any) => {
                if (ev.key === "Enter") {
                    ev.preventDefault();
                    applyName();
                    try { edPanel.hidePopup(); } catch (er) {}
                }
            });
            nameRow.appendChild(input);
            const reset: any = wvHtmlEl(doc, "button", "wv-tg-btn", "↺");
            reset.setAttribute("title", wvStr("weavero-window-editor-reset", { name: defName }));
            reset.addEventListener("click", () => {
                try {
                    const p: any = live();
                    if (p) p._wvWindowSetCustomTitle(targetWin, null);
                    input.value = defName;
                    refreshPanel();
                } catch (er) {}
            });
            nameRow.appendChild(reset);
            body.appendChild(nameRow);

            // Colour swatches — swatch shape mirrors the window's mark
            // (circle = reader, square = main). Not for the anchor.
            if (!isAnchor) {
                const wrap = wvHtmlEl(doc, "div", "wv-tg-swatches");
                const curIdx = (targetWin as any)._wvTitleGlyphIdx != null
                    ? ((targetWin as any)._wvTitleGlyphIdx % WV_WIN_BADGE_COLORS.length) : -1;
                for (let i = 0; i < WV_WIN_BADGE_COLORS.length; i++) {
                    const sw: any = wvHtmlEl(doc, "div", "wv-tg-swatch" + (i === curIdx ? " wv-selected" : ""));
                    sw.style.background = WV_WIN_BADGE_COLORS[i];
                    sw.style.borderRadius = isReader ? "50%" : "3px";
                    const idx = i;
                    sw.addEventListener("click", (ev: any) => {
                        try {
                            ev.stopPropagation();
                            const p: any = live();
                            if (!p) return;
                            p._wvWindowSetColour(targetWin, idx, isReader);
                            for (const x of wrap.querySelectorAll(".wv-tg-swatch")) x.classList.remove("wv-selected");
                            sw.classList.add("wv-selected");
                            refreshPanel();
                        } catch (e2) {}
                    });
                    wrap.appendChild(sw);
                }
                body.appendChild(wrap);
            }

            const mkSep = () => {
                wvHtmlEl(doc, "div", "wv-tg-sep", undefined, body);
            };
            const mkItem = (label: string, fn: (p: any) => void) => {
                const row = wvHtmlEl(doc, "div", "wv-tg-menuitem", label);
                row.addEventListener("click", () => {
                    try { edPanel.hidePopup(); } catch (er) {}
                    try { const p: any = live(); if (p) fn(p); } catch (er) {}
                });
                body.appendChild(row);
            };

            if (!lastMain) {
                mkSep();
                if (!wvNativeWindows()) mkItem(wvStr("weavero-menu-window-convert", { to: isReader ? "main" : "reader" }), (p: any) => {
                    if (isReader) p._wvConvertReaderWindowToMain(targetWin);
                    else p._wvConvertMainWindowToReader(targetWin);
                });
                mkItem(wvStr("weavero-menu-window-save-close"), (p: any) => p._wvSaveAndCloseWindow(targetWin, isReader));
                // Move Window to ▸ — flyout with the OTHER sessions, the
                // same pattern (and native hover timing) as the group
                // editor's "Move group to ▸".
                try {
                    // The session menus' one list (sessions.ts _wvTabSessionMenuTargets):
                    // the List All Tabs sort, without the current session and the auto
                    // slot (MJT 2026-12-06: "All lists follow your sort").
                    const others = this._wvTabSessionMenuTargets ? this._wvTabSessionMenuTargets() : [];
                    if (others.length) {
                        const mvRow = wvHtmlEl(doc, "div", "wv-tg-menuitem");
                        (mvRow as any).style.display = "flex";
                        (mvRow as any).style.justifyContent = "space-between";
                        (mvRow as any).style.alignItems = "center";
                        const mvLabel = wvHtmlEl(doc, "span", undefined, wvStr("weavero-menu-window-move-to"));
                        const mvArrow = wvHtmlEl(doc, "span", undefined, "▸");
                        (mvArrow as any).style.opacity = "0.6";
                        mvRow.appendChild(mvLabel);
                        mvRow.appendChild(mvArrow);
                        let mvPop: any = doc.getElementById("wv-winedit-move-targets");
                        if (mvPop) mvPop.remove();
                        mvPop = doc.createXULElement("menupopup");
                        mvPop.id = "wv-winedit-move-targets";
                        for (const s of others) {
                            const mi: any = doc.createXULElement("menuitem");
                            if (s.name) wvDataLabel(mi, s.name);
                            else wvL10n(mi, "weavero-menu-session-unnamed");
                            const sid = s.id;
                            mi.addEventListener("command", () => {
                                try { edPanel.hidePopup(); } catch (er) {}
                                try { const p: any = live(); if (p) p._wvMoveWindowToSession(targetWin, isReader, sid); } catch (er) {}
                            });
                            mvPop.appendChild(mi);
                        }
                        (doc.querySelector("popupset") || doc.documentElement).appendChild(mvPop);
                        const openFlyout = () => { try { mvPop.openPopup(mvRow, "end_before", 0, 0, false, false); } catch (er) {} };
                        mvRow.addEventListener("click", openFlyout);
                        mvRow.addEventListener("mouseenter", openFlyout);
                        let flyTimer: any = null;
                        const cancelFly = () => { if (flyTimer) { try { menuWin.clearTimeout(flyTimer); } catch (er) {} flyTimer = null; } };
                        body.addEventListener("mouseover", (ev: any) => {
                            try {
                                const row = ev.target && ev.target.closest && ev.target.closest(".wv-tg-menuitem");
                                if (!row) return;
                                if (row === mvRow) { cancelFly(); return; }
                                if ((mvPop.state === "open" || mvPop.state === "showing") && !flyTimer) {
                                    const p: any = live();
                                    const delayMs = (p && p._wvSubmenuDelay) ? p._wvSubmenuDelay() : 300;
                                    flyTimer = menuWin.setTimeout(() => {
                                        flyTimer = null;
                                        try { if (mvPop.state === "open" || mvPop.state === "showing") mvPop.hidePopup(); } catch (er) {}
                                    }, delayMs);
                                }
                            } catch (er) {}
                        });
                        mvPop.addEventListener("mouseover", () => { try { cancelFly(); } catch (er) {} }, true);
                        edPanel.addEventListener("popuphidden", () => { try { cancelFly(); mvPop.hidePopup(); } catch (er) {} }, { once: true });
                        body.appendChild(mvRow);
                    }
                } catch (er) {}
            }

            // isContextMenu=TRUE: the editor is opened from a REAL
            // right-click, and without the flag the pending mouseup
            // dismissed the panel the instant it opened (user report
            // 2026-07-16 — synthetic test events carry no mouseup, so
            // the regression was invisible to the automated checks;
            // the old context menupopups passed true here too).
            // SAME vertical landing as the Manage Tab Group card (user
            // report 2026-07-16, second round): that card anchors to a
            // chip INSIDE the tab strip, so "after_start" clears the
            // strip — but the window mark lives in the TITLE BAR, so a
            // plain below-the-anchor drop still covered the strip's
            // buttons. Compute the extra offset down to the strip's
            // bottom edge so both cards open at the same height.
            const anchorEl = (e && e.target && e.target.ownerDocument === doc) ? e.target : null;
            if (anchorEl) {
                let dy = 6;
                try {
                    const strip = doc.getElementById("tab-bar-container");
                    if (strip) {
                        const ar = anchorEl.getBoundingClientRect();
                        const sr = strip.getBoundingClientRect();
                        if (sr.bottom > ar.bottom) dy = Math.round(sr.bottom - ar.bottom) + 4;
                    }
                } catch (er) {}
                edPanel.openPopup(anchorEl, "after_start", 0, dy, true, false);
            }
            else edPanel.openPopupAtScreen(e.screenX, e.screenY + 24, true);
            edPanel.addEventListener("popupshown", () => {
                try { input.focus(); input.select(); } catch (er) {}
            }, { once: true });
        } catch (e2) { Zotero.debug("[Weavero] _wvShowWindowEditor err: " + e2); }
    }

    /** Right-click context menu for a window header in the tabs dropdown:
     *  a "Rename Window…" item (and "Reset to Default Name" when a custom title
     *  is set), so the rename isn't a surprise direct prompt. Mirrors the
     *  tab-group context menu (`_wvTabsMenuGroupContext`) so the two feel the same. */
    /** Prompt-style rename dialog WITH colour swatches (user request
     *  2026-07-16) — the List-all-tabs rename surface for groups and
     *  windows. Services.prompt can't host swatches, so this is a
     *  small CENTERED panel styled like the native prompt: title, name
     *  field, swatch row, OK/Cancel. Callers must close the tabs-menu
     *  panel first (panel-over-panel rollup kills XUL panels under
     *  real clicks). Colour is applied only on OK.
     *  opts: { title, name, placeholder?, swatches: [{hex, selected,
     *  radius}], onAccept({ name, swatchIndex|null }) }. */
    _wvShowRenameDialog(win: any, opts: any) {
        try {
            const doc = win.document;
            const panel = (this as any)._wvTabGroupEnsurePanel(win, "wv-rename-dialog");
            const body = panel.querySelector(".wv-tg-panel-body");
            while (body.firstChild) body.removeChild(body.firstChild);
            const title = wvHtmlEl(doc, "div");
            title.className = "wv-tg-title";
            title.textContent = opts.title || wvStr("weavero-window-rename-default-title");
            body.appendChild(title);
            const input: any = wvHtmlEl(doc, "input");
            input.className = "wv-tg-name-input";
            input.value = opts.name || "";
            if (opts.placeholder) input.setAttribute("placeholder", opts.placeholder);
            (input as any).style.margin = "6px 0";
            body.appendChild(input);
            let chosen: any = null;
            if (opts.swatches && opts.swatches.length) {
                const row = wvHtmlEl(doc, "div", "wv-tg-swatches");
                (row as any).style.margin = "2px 0 6px";
                opts.swatches.forEach((s: any, i: number) => {
                    const sw: any = wvHtmlEl(doc, "div", "wv-tg-swatch" + (s.selected ? " wv-selected" : ""));
                    sw.style.background = s.hex;
                    if (s.radius) sw.style.borderRadius = s.radius;
                    sw.addEventListener("click", () => {
                        try {
                            for (const x of row.querySelectorAll(".wv-tg-swatch")) x.classList.remove("wv-selected");
                            sw.classList.add("wv-selected");
                            chosen = i;
                        } catch (e) {}
                    });
                    row.appendChild(sw);
                });
                body.appendChild(row);
            }
            const btnRow = wvHtmlEl(doc, "div", "wv-tg-btnrow");
            const mkBtn = (label: string, fn: () => void) => {
                const b: any = wvHtmlEl(doc, "button", "wv-tg-btn", label);
                b.addEventListener("click", fn);
                btnRow.appendChild(b);
            };
            const submit = () => {
                try { panel.hidePopup(); } catch (e) {}
                try { opts.onAccept && opts.onAccept({ name: String(input.value || "").trim(), swatchIndex: chosen }); } catch (e) {}
            };
            mkBtn(wvStr("weavero-window-rename-ok"), submit);
            mkBtn(wvStr("weavero-common-cancel"), () => { try { panel.hidePopup(); } catch (e) {} });
            body.appendChild(btnRow);
            input.addEventListener("keydown", (ev: any) => {
                if (ev.key === "Enter") { ev.preventDefault(); submit(); }
                else if (ev.key === "Escape") { ev.preventDefault(); try { panel.hidePopup(); } catch (e) {} }
            });
            panel.addEventListener("popupshown", () => {
                try { input.focus(); input.select(); } catch (e) {}
            }, { once: true });
            // Centered like a prompt window.
            const px = win.screenX + Math.max(60, (win.outerWidth - 340) / 2);
            const py = win.screenY + Math.max(80, win.outerHeight / 4);
            panel.openPopupAtScreen(px, py, false);
        } catch (e) { Zotero.debug("[Weavero] _wvShowRenameDialog err: " + e); }
    }

    /** Simple rename for a window from the List-all-tabs context menu —
     *  prompt-style with colour swatches (user requests 2026-07-16).
     *  The Manage Window card stays exclusive to the title-bar glyph
     *  right-click. Submitting the default name (or blank) clears the
     *  custom title so the default numbering keeps tracking. */
    _wvWindowPromptRename(parentWin: any, targetWin: any, panel: any) {
        try {
            try { if (panel && panel.hidePopup) panel.hidePopup(); } catch (e) {}
            const defName = this._wvWindowDefaultName(targetWin);
            const wt = wvWinType(targetWin);
            const isReader = wt === "zotero:reader";
            // No colour for a window drawn without one (the ⚓, or a lone window).
            const isAnchor = !isReader && this._wvAnchorLook(targetWin) !== "";
            const curIdx = (targetWin as any)._wvTitleGlyphIdx != null
                ? ((targetWin as any)._wvTitleGlyphIdx % WV_WIN_BADGE_COLORS.length) : -1;
            const live = () => (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
            this._wvShowRenameDialog(parentWin, {
                title: wvStr("weavero-window-rename-title"),
                name: this._wvWindowCustomTitle(targetWin) || defName,
                placeholder: defName,
                // No swatches for the anchor — its mark is the ⚓.
                swatches: isAnchor ? [] : WV_WIN_BADGE_COLORS.map((hex: string, i: number) => ({
                    hex, selected: i === curIdx, radius: isReader ? "50%" : "3px",
                })),
                onAccept: ({ name, swatchIndex }: any) => {
                    try {
                        const p: any = live();
                        if (!p) return;
                        p._wvWindowSetCustomTitle(targetWin, (!name || name === defName) ? null : name);
                        if (swatchIndex != null && swatchIndex !== curIdx) {
                            p._wvWindowSetColour(targetWin, swatchIndex, isReader);
                        }
                        p._wvTabsMenuRefreshOpenPanel();
                    } catch (e) {}
                },
            });
        } catch (e) { Zotero.debug("[Weavero] _wvWindowPromptRename err: " + e); }
    }

    /** Window right-click INSIDE List all tabs — a plain MENUPOPUP, the
     *  tab-group convention (user decision 2026-07-16): menupopups are
     *  native context menus with rollup exemptions, so they open fine
     *  over the tabs panel, where the Manage Window CARD (a XUL panel)
     *  could not — real right-clicks killed it via mouseup dismissal
     *  and then chain rollup, both invisible to synthetic tests.
     *  "Rename Window…" opens the same simple modal prompt as the
     *  tab-group / session renames here; the Manage Window card stays
     *  on the title-bar glyph right-click. */
    _wvWindowHeaderContext(targetWin: any, panel: any, e: any) {
        try {
            const menuWin = winOf(panel) || targetWin;
            const doc = menuWin.document;
            const wt = wvWinType(targetWin);
            const isReader = wt === "zotero:reader";
            // No colour for a window drawn without one (the ⚓, or a lone window).
            const isAnchor = !isReader && this._wvAnchorLook(targetWin) !== "";
            const lastMain = !isReader && wvLastMainWindow(targetWin);
            const live = () => (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
            const sx = e.screenX, sy = e.screenY;
            let pop: any = doc.getElementById("wv-winhdr-context");
            if (pop) pop.remove();                       // rebuild fresh each time
            pop = doc.createXULElement("menupopup");
            pop.id = "wv-winhdr-context";
            const mk = (l10nID: string, args: any, fn: (p: any) => void) => {
                wvMenuItem(doc, { l10n: { id: l10nID, args }, onCommand: (ev: any) => {
                    ev.stopPropagation();
                    const p: any = live();
                    if (p) fn(p);
                } }, pop);
            };
            // Simple modal prompt, NOT the Manage Window card — matching
            // the tab-group and session rename prompts in this menu (user
            // decision 2026-07-16; the card stays on the title-bar glyph
            // right-click only).
            mk("weavero-menu-window-rename", null, (p: any) => p._wvWindowPromptRename(menuWin, targetWin, panel));
            if (!lastMain) {
                pop.appendChild(doc.createXULElement("menuseparator"));
                if (!wvNativeWindows()) mk("weavero-menu-window-convert", { to: isReader ? "main" : "reader" }, (p: any) => {
                    if (isReader) p._wvConvertReaderWindowToMain(targetWin);
                    else p._wvConvertMainWindowToReader(targetWin);
                });
                mk("weavero-menu-window-save-close", null, (p: any) => p._wvSaveAndCloseWindow(targetWin, isReader));
                try {
                    // The same list as the card's Move Window to above.
                    const others = this._wvTabSessionMenuTargets ? this._wvTabSessionMenuTargets() : [];
                    if (others.length) {
                        const mv: any = doc.createXULElement("menu");
                        wvL10n(mv, "weavero-menu-window-move-to");
                        const mvPop: any = doc.createXULElement("menupopup");
                        for (const s of others) {
                            const mi: any = doc.createXULElement("menuitem");
                            if (s.name) wvDataLabel(mi, s.name);
                            else wvL10n(mi, "weavero-menu-session-unnamed");
                            const sid = s.id;
                            mi.addEventListener("command", () => {
                                try { const p: any = live(); if (p) p._wvMoveWindowToSession(targetWin, isReader, sid); } catch (er) {}
                            });
                            mvPop.appendChild(mi);
                        }
                        mv.appendChild(mvPop);
                        pop.appendChild(mv);
                    }
                } catch (er) {}
            }
            // Colour swatches inline (menupopups host the HTML row fine —
            // the pre-card menu did). Not for the anchor (its mark is ⚓).
            if (!isAnchor) {
                pop.appendChild(doc.createXULElement("menuseparator"));
                try { this._ensureTabGroupStyles(doc); } catch (er) {}
                const wrap = wvHtmlEl(doc, "div", "wv-tg-swatches");
                (wrap as any).style.cssText = "padding: 6px 10px;";
                const curIdx = (targetWin as any)._wvTitleGlyphIdx != null
                    ? ((targetWin as any)._wvTitleGlyphIdx % WV_WIN_BADGE_COLORS.length) : -1;
                for (let i = 0; i < WV_WIN_BADGE_COLORS.length; i++) {
                    const sw: any = wvHtmlEl(doc, "div", "wv-tg-swatch" + (i === curIdx ? " wv-selected" : ""));
                    sw.style.background = WV_WIN_BADGE_COLORS[i];
                    sw.style.borderRadius = isReader ? "50%" : "3px";
                    const idx = i;
                    sw.addEventListener("click", (ev: any) => {
                        try {
                            ev.stopPropagation();
                            const p: any = live();
                            if (!p) return;
                            p._wvWindowSetColour(targetWin, idx, isReader);
                            try {
                                if (panel && typeof panel.refreshList === "function") panel.refreshList();
                                else if (panel) p._wvRegroupTabsMenu(panel);
                            } catch (e2) {}
                            try { pop.hidePopup(); } catch (e2) {}
                        } catch (e2) {}
                    });
                    wrap.appendChild(sw);
                }
                pop.appendChild(wrap);
            }
            (doc.querySelector("popupset") || doc.documentElement).appendChild(pop);
            pop.openPopupAtScreen(sx, sy, true);
        } catch (er) { Zotero.debug("[Weavero] _wvWindowHeaderContext err: " + er); }
    }

    /** Toggle for the window-type title glyphs (default OFF — the user
     *  found the prefix stole space from the already-short preview
     *  captions; per-window taskbar ICONS are the default cue instead.
     *  The glyphs remain as an opt-in, e.g. for non-Windows platforms
     *  where the icon route doesn't exist). */
    _getEnableWindowTitleGlyphs() {
        return (this as any)._wvPref("windowTitleGlyphs");
    }

    /** The window-type glyph for a window ("" when the feature is off or
     *  the window kind is unknown). Anchor main → anchor mark; other
     *  mains → coloured square; reader windows → coloured book. Kind is
     *  re-derived on every call, so a window that changes role (e.g. the
     *  anchor closing promotes another main) self-corrects on its next
     *  title write. */
    _wvWindowTitleGlyph(win: any): string {
        try {
            if (!this._getEnableWindowTitleGlyphs()) return "";
            const wt = wvWinType(win);
            if (wt === "zotero:reader") {
                return WV_TITLE_GLYPHS_READER[
                    this._wvTitleGlyphIdx(win, true) % WV_TITLE_GLYPHS_READER.length];
            }
            const mains = Zotero.getMainWindows() || [];
            if (win && mains.includes(win)) {
                const look = this._wvAnchorLook(win);
                if (look) return look === "anchor" ? WV_TITLE_GLYPH_ANCHOR : "";
                return WV_TITLE_GLYPHS_MAIN[
                    this._wvTitleGlyphIdx(win, false) % WV_TITLE_GLYPHS_MAIN.length];
            }
        } catch (e) {}
        return "";
    }

    /** Session-stable colour index from a pool SHARED by all badged
     *  windows (non-anchor mains AND reader windows): the badge shape
     *  already encodes the kind, so sharing the pool means no two
     *  windows carry the same colour — main №2 is blue, reader №1
     *  green, the next window purple, … (user request 2026-07-13). */
    /** Stamp a STORED window-colour index onto a (re)opened window —
     *  UNLESS another open window already uses it. Restoring a saved
     *  glyph verbatim created duplicate colours (two blue windows,
     *  user report 2026-07-15); on collision the stamp is skipped and
     *  the lazy allocator (_wvTitleGlyphIdx) hands the window the
     *  first FREE colour instead. `ignoreWin` = a window about to
     *  close (conversion source) whose colour is legitimately being
     *  carried over. Manual swatch picks stay verbatim — duplicating
     *  a colour on purpose is the user's call. */
    _wvStampGlyphIdx(win: any, idx: any, ignoreWin?: any) {
        try {
            if (win == null || idx == null) return;
            const used = new Set();
            for (const w of (Zotero.getMainWindows() || [])) {
                if (w !== win && w !== ignoreWin && (w as any)._wvTitleGlyphIdx != null) {
                    used.add((w as any)._wvTitleGlyphIdx);
                }
            }
            const en = Services.wm.getEnumerator("zotero:reader");
            while (en.hasMoreElements()) {
                const w: any = en.getNext();
                if (w !== win && w !== ignoreWin && w && w._wvTitleGlyphIdx != null) {
                    used.add(w._wvTitleGlyphIdx);
                }
            }
            if (!used.has(idx)) { (win as any)._wvTitleGlyphIdx = idx; delete (win as any)._wvGlyphLazy; }
            // else: leave unstamped — the allocator assigns a free colour.
        } catch (e) {}
    }

    /** A colour picked by hand: verbatim (duplicating a colour on purpose is
     *  the user's call), on every surface that shows it, and on a Zotero with
     *  its own windows into the window's saved state at once (window-state.ts). */
    _wvWindowSetColour(win: any, idx: number, isReader: boolean) {
        win._wvTitleGlyphIdx = idx;
        delete win._wvGlyphLazy;
        win._wvGlyphPicked = true;
        (this as any)._wvCarryGlyphRefresh(win, isReader);
        if (!isReader && wvNativeWindows()) {
            try { (this as any)._wvWinStateSave(win); } catch (e) {}
        }
        // An older Zotero: into windows.json, not only at quit.
        else { try { this._wvWindowStoreSaveDebounced(); } catch (e) {} }
    }

    /** A window's colour as its saved records carry it (its window state, the
     *  restart store, tab sessions): `{ glyph, glyphPicked }`, empty when it
     *  has none. */
    _wvGlyphFields(w: any): any {
        const out: any = {};
        if (w && Number.isInteger(w._wvTitleGlyphIdx)) {
            out.glyph = w._wvTitleGlyphIdx;
            if (w._wvGlyphPicked) out.glyphPicked = true;
        }
        return out;
    }

    /** A colour a window saved, back on it (window-state.ts, zotero#6035).
     *  Zotero reopens its windows in its own order, the one in front at quit
     *  last, so a window back before this one may have drawn this colour from
     *  the pool: it gives the colour up and draws again. A colour shared
     *  with a window that picked it by hand comes back shared, whichever of
     *  the two Zotero reopens first (dev.4's restart check: the second lost
     *  it). A colour another window got back as its own, not picked, stays
     *  where it is, and this window keeps the one it has: a closed window
     *  reopened after its colour went to a new one. `picked`: this window's
     *  colour was picked by hand, and comes back as chosen (restart checks
     *  2026-11-07: every colour shuffled at each restart, a picked one
     *  lost). Guard: test/window-colours.spec.js. */
    _wvGlyphRestore(w: any, idx: any, picked?: boolean) {
        try {
            if (!w || !Number.isInteger(idx) || idx < 0) return;
            if (w._wvTitleGlyphIdx === idx) {
                delete w._wvGlyphLazy;
                if (picked) w._wvGlyphPicked = true;
                return;
            }
            const holders: any[] = [];
            for (const x of (Zotero.getMainWindows() || [])) {
                if (x !== w && (x as any)._wvTitleGlyphIdx === idx) holders.push(x);
            }
            const en = Services.wm.getEnumerator("zotero:reader");
            while (en.hasMoreElements()) {
                const x: any = en.getNext();
                if (x && x !== w && x._wvTitleGlyphIdx === idx) holders.push(x);
            }
            const drawn = holders.filter((x: any) => x._wvGlyphLazy === idx);
            const own = holders.filter((x: any) => x._wvGlyphLazy !== idx);
            if (!picked && own.some((x: any) => !x._wvGlyphPicked)) return;
            w._wvTitleGlyphIdx = idx;
            delete w._wvGlyphLazy;
            if (picked) w._wvGlyphPicked = true;
            const refresh = (x: any) => {
                try { (this as any)._wvCarryGlyphRefresh(x, wvWinType(x) === "zotero:reader"); } catch (e) {}
            };
            refresh(w);
            for (const x of drawn) {
                delete x._wvTitleGlyphIdx;
                delete x._wvGlyphLazy;
                this._wvTitleGlyphIdx(x);
                refresh(x);
            }
        } catch (e) { Zotero.debug("[Weavero] _wvGlyphRestore err: " + e); }
    }

    /** `_wvGlyphLazy` holds the index the pool handed out, so a saved colour
     *  can tell a drawn one from a chosen one (_wvGlyphRestore). */
    _wvTitleGlyphIdx(win: any, _isReader?: boolean): number {
        if (win._wvTitleGlyphIdx != null) return win._wvTitleGlyphIdx;
        const used = new Set();
        try {
            for (const w of (Zotero.getMainWindows() || [])) {
                if (w !== win && (w as any)._wvTitleGlyphIdx != null) used.add((w as any)._wvTitleGlyphIdx);
            }
            const en = Services.wm.getEnumerator("zotero:reader");
            while (en.hasMoreElements()) {
                const w: any = en.getNext();
                if (w !== win && w && w._wvTitleGlyphIdx != null) used.add(w._wvTitleGlyphIdx);
            }
        } catch (e) {}
        let i = 0;
        while (used.has(i)) i++;
        win._wvTitleGlyphIdx = i;
        win._wvGlyphLazy = i;
        return i;
    }

    _wvStripTitleGlyph(s: any): string {
        let out = String(s == null ? "" : s);
        while (WV_TITLE_GLYPH_STRIP_RE.test(out)) out = out.replace(WV_TITLE_GLYPH_STRIP_RE, "");
        return out;
    }

    /** A display label with the window's glyph prepended — reused by the
     *  tabs-menu window headers and the move-target menus so the
     *  colour ↔ window association matches the OS captions. */
    _wvGlyphLabel(win: any, name: string): string {
        try {
            const g = this._wvWindowTitleGlyph(win);
            return g ? g + " " + name : name;
        } catch (e) { return name; }
    }

    /** Window-name-in-title mode (user request 2026-07-16, Chrome's
     *  "Name window…" parallel): "off" (default — current design),
     *  "prefix" ("Name — <native title>", Firefox-extension style),
     *  "replace" ("Name" only, Chrome style). Only windows with a
     *  CUSTOM name are affected in any mode. */
    _getWindowTitleNameMode(): string {
        try {
            if (!(this as any)._wvPref("windowIdentity")) return "off";
            const v = String(Zotero.Prefs.get("weavero.windowTitleNameMode") || "off");
            return (v === "prefix" || v === "replace") ? v : "off";
        } catch (e) { return "off"; }
    }

    _wvGlyphizeTitle(win: any, v: any): string {
        let base = this._wvStripTitleGlyph(v);
        try {
            // Undo a previous NAME decoration: our own re-apply
            // (`doc.title = doc.title`) feeds the composed title back in.
            // The composed string is remembered per window, and the
            // native base alongside it — so "replace" mode can recover a
            // base the visible title no longer contains, and "prefix"
            // never stacks.
            if ((win as any)._wvComposedTitle != null && base === (win as any)._wvComposedTitle
                && (win as any)._wvNativeTitleBase != null) {
                base = (win as any)._wvNativeTitleBase;
            }
            (win as any)._wvNativeTitleBase = base;
            let out = base;
            const mode = this._getWindowTitleNameMode();
            if (mode !== "off") {
                const name = this._wvWindowCustomTitle(win);
                if (name) out = mode === "replace" ? name : (name + " — " + base);
            }
            const g = this._wvWindowTitleGlyph(win);
            const composed = g ? g + " " + out : out;
            // Remember WITHOUT the glyph — the feed-back value has the
            // glyph stripped by _wvStripTitleGlyph before we compare.
            (win as any)._wvComposedTitle = out;
            return composed;
        } catch (e) { return base; }
    }

    /** Shadow this document's `title` prototype accessor with an own
     *  property so EVERY title write (tab switch, reader navigation)
     *  re-applies the glyph — there is no <title> node to observe in
     *  these windows (verified live 2026-07-11). Reload-safe: the setter
     *  resolves the live plugin at write time. Teardown deletes the
     *  shadow so the prototype accessor shows through. */
    _wvWireTitleGlyph(win: any) {
        try {
            if (!win || !win.document || win.closed) return;
            const doc: any = win.document;
            if (!doc._wvTitleGlyphWired) {
                const desc = Object.getOwnPropertyDescriptor(win.Document.prototype, "title");
                if (!desc || !desc.get || !desc.set) return;
                Object.defineProperty(doc, "title", {
                    configurable: true,
                    get() { return desc.get ? desc.get.call(this) : undefined; },
                    set(v: any) {
                        let out = String(v == null ? "" : v);
                        try {
                            const live: any = (Zotero as any).Weavero
                                && (Zotero as any).Weavero.plugin;
                            if (live && !live._wvDestroyed) out = live._wvGlyphizeTitle(win, out);
                        } catch (e) {}
                        if (desc.set) desc.set.call(this, out);
                    },
                });
                doc._wvTitleGlyphWired = true;
            }
            // Re-apply on the current title (covers wire-after-open and
            // kind changes).
            try { doc.title = doc.title; } catch (e) {}
        } catch (e) { Zotero.debug("[Weavero] _wvWireTitleGlyph err: " + e); }
    }

    _wvUnwireTitleGlyph(win: any) {
        try {
            const doc: any = win && win.document;
            if (!doc || !doc._wvTitleGlyphWired) return;
            const cur = doc.title;
            delete doc.title;
            delete doc._wvTitleGlyphWired;
            // Restore the NATIVE title: strip the glyph, and if the rest
            // is our name decoration, fall back to the cached base (in
            // "replace" mode the visible title has no base left at all).
            let restored = this._wvStripTitleGlyph(cur);
            try {
                if ((win as any)._wvComposedTitle != null
                    && restored === (win as any)._wvComposedTitle
                    && (win as any)._wvNativeTitleBase != null) {
                    restored = (win as any)._wvNativeTitleBase;
                }
                delete (win as any)._wvComposedTitle;
                delete (win as any)._wvNativeTitleBase;
            } catch (e) {}
            try { doc.title = restored; } catch (e) {}
        } catch (e) {}
    }

    /** Apply or strip the glyph on every open window — init, pref
     *  toggle, and teardown all funnel through here. The title shadow
     *  also serves the window-NAME-in-title modes, so it stays wired
     *  when either feature is active. */
    _wvRefreshTitleGlyphs(forceOff?: boolean) {
        try {
            for (const w of (Zotero.getMainWindows() || [])) this._wvApplyTitleGlyph(w, forceOff);
            const en = Services.wm.getEnumerator("zotero:reader");
            while (en.hasMoreElements()) this._wvApplyTitleGlyph(en.getNext(), forceOff);
        } catch (e) {}
    }

    /** One window's title shadow, by the rule above: wired while the glyphs
     *  or a window-name mode need it, else removed. The window-open paths
     *  (main-window wiring table, a reader window's identity) used to wire
     *  it unconditionally -- a no-op shadow with both features off -- while
     *  init skipped it, so a window's title wiring depended on how it had
     *  been opened (wiring slice 2, 2026-10-12). */
    _wvApplyTitleGlyph(win: any, forceOff?: boolean) {
        try {
            const on = !forceOff && (this._getEnableWindowTitleGlyphs()
                || this._getWindowTitleNameMode() !== "off");
            if (on) this._wvWireTitleGlyph(win); else this._wvUnwireTitleGlyph(win);
        } catch (e) {}
    }

    /** Toggle for the per-window taskbar icons (Windows only; default on). */
    _getEnableWindowIcons() {
        return (this as any)._wvPref("windowIcons");
    }

    /** Gecko's Windows taskbar service (nsIWinTaskbar, widget/nsIWinTaskbar.idl):
     *  per-window AppUserModelIDs, taskbar buttons and their overlay badges,
     *  with no native code of Weavero's own -- loading native code made the
     *  Zotero Plugins Atlas grade Weavero "Use with care" (2026-11-27). Present on
     *  Zotero 9-11 (Firefox 128, 140, 153: the same members). Null off
     *  Windows, or when the shell's taskbar list cannot be created
     *  (`available` false: a replacement shell). A method, so a spec can
     *  stand in for the service where the runner shows no taskbar. */
    _wvWinTaskbar(): any {
        try {
            if (!Zotero.isWin) return null;
            const svc: any = Cc["@mozilla.org/windows-taskbar;1"].getService((Ci as any).nsIWinTaskbar);
            return svc && svc.available ? svc : null;
        } catch (e) { return null; }
    }

    /** Gecko's nsIWindowsUIUtils (widget/nsIWindowsUIUtils.idl): a window's
     *  own small and large icons. Null off Windows. A method for the specs. */
    _wvWinUIUtils(): any {
        try {
            if (!Zotero.isWin) return null;
            const svc: any = Cc["@mozilla.org/windows-ui-utils;1"].getService((Ci as any).nsIWindowsUIUtils);
            return svc && typeof svc.setWindowIcon === "function" ? svc : null;
        } catch (e) { return null; }
    }

    /** A window's taskbar preview (nsITaskbarWindowPreview), which also is its
     *  overlay-icon controller. Gecko makes ONE per window and keeps it only
     *  WEAKLY (nsWindow::mTaskbarPreview), and the preview's destructor removes
     *  the window's taskbar button when the window is still open
     *  (TaskbarWindowPreview: SetVisible(false) -> Disable() -> DeleteTab). So
     *  it lives as long as its window: anchored ON the window (`_wvOvTaskbar`),
     *  which XPConnect gives its own reflector -- never in a plugin field or a
     *  module map, which a reload or a disable would drop -- and never removed
     *  by Weavero, destroy() included. The first one made for a window clears
     *  that window's overlay and re-adds its button (Gecko's own setup).
     *  `make` false: only the one this window already has (no first one made
     *  for a clear). */
    _wvTaskbarPreview(win: any, make = true): any {
        try {
            if (!Zotero.isWin || !win || win.closed) return null;
            if (!make && !(win as any)._wvOvTaskbar) return null;
            const tb = this._wvWinTaskbar();
            if (!tb || typeof tb.getTaskbarWindowPreview !== "function") return null;
            const p = tb.getTaskbarWindowPreview(win.docShell);
            if (p) (win as any)._wvOvTaskbar = p;
            return p || null;
        } catch (e) {
            Zotero.debug("[Weavero] _wvTaskbarPreview err: " + e);
            return null;
        }
    }

    /** One of the bundled per-window icons (icons/win/<name>.ico in the XPI)
     *  as an image Gecko can hand to Windows (imgIContainer), decoded once per
     *  instance. Gecko makes each HICON from it at the system's small / large
     *  icon size (nsWindowGfx::CreateIcon), so no extracted file is needed:
     *  the copies older versions extracted to <data dir>/weavero/win-icons/
     *  for LoadImageW are no longer read.
     *  The image is decoded in full before it is handed out: the overlay
     *  controller first asks it whether it is animated
     *  (TaskbarWindowPreview::SetOverlayIcon), and an image answers that only
     *  once a full decode has completed (RasterImage::GetAnimated:
     *  NS_ERROR_NOT_AVAILABLE before; that completion is posted to the main
     *  thread, FLAG_ASYNC_NOTIFY). Every overlay set failed that way on Zotero
     *  10 and 11 (win-taskbar.spec.js, 2026-11-27). imgITools.encodeImage
     *  takes a frame with a synchronous decode; the wait lets its completion
     *  land (bounded). */
    async _wvWinIconImage(name: string): Promise<any> {
        try {
            const cache: Map<string, any> = (this as any)._wvWinIconImages
                || ((this as any)._wvWinIconImages = new Map());
            const had = cache.get(name);
            if (had) return had;
            const resp = await fetch((this as any)._rootURI + "icons/win/" + name + ".ico");
            const buf = await resp.arrayBuffer();
            const tools: any = Cc["@mozilla.org/image/tools;1"].getService((Ci as any).imgITools);
            const img = tools.decodeImageFromArrayBuffer(buf, "image/vnd.microsoft.icon");
            if (!img) return null;
            const decoded = () => { try { return typeof img.animated === "boolean"; } catch (e) { return false; } };
            if (!decoded()) {
                try { tools.encodeImage(img, "image/png", ""); } catch (e) {}
                for (let i = 0; i < 25 && !decoded(); i++) await wvSleep(i < 5 ? 0 : 20);
                if (!decoded()) Zotero.debug("[Weavero] _wvWinIconImage: " + name + " not decoded yet");
            }
            cache.set(name, img);
            return img;
        } catch (e) {
            Zotero.debug("[Weavero] _wvWinIconImage err: " + e);
            return null;
        }
    }

    /** Chrome-profile-style per-window taskbar icon: composite badges on
     *  Zotero's real icon artwork (square badge = main window, round
     *  badge = reader window, colour = which window; the anchor main
     *  keeps the native unbadged icon). Set as the window's own icons
     *  (WM_SETICON, through Gecko's nsIWindowsUIUtils.setWindowIcon) — the
     *  same mechanism Chrome uses for profile windows — so the taskbar
     *  preview captions, Task View and Alt-Tab distinguish windows
     *  without touching the title text. Runtime-only state: re-applied
     *  on every startup / window open by the callers. */
    async _wvApplyWindowIcon(win: any) {
        try {
            if (!win || win.closed || !this._getEnableWindowIcons()) return;
            const wt = wvWinType(win);
            const isReader = wt === "zotero:reader";
            const mains = Zotero.getMainWindows() || [];
            if (!isReader && !mains.includes(win)) return;
            // Anchor main gets the anchor-marked icon (title-bar anchor
            // glyph + colour, on the native artwork); other mains a
            // square badge, readers a round badge. A LONE window shows
            // no anchor decoration at all (native icon restored).
            const look = isReader ? "" : this._wvAnchorLook(win);
            const isAnchor = look === "anchor";
            if (look === "none") {
                if (win._wvWinIconName) {
                    try { this._wvRestoreWindowIcon(win); } catch (e) {}
                    win._wvWinIconName = null;
                }
                return;
            }
            const name = isAnchor
                ? "anchor"
                : (isReader ? "reader-" : "main-")
                    + ((this._wvTitleGlyphIdx(win, isReader) % 6) + 1);
            if (win._wvWinIconName === name) return;   // already applied
            const img = await this._wvWinIconImage(name);
            if (!img || win.closed) return;
            const set = this._wvSetWindowIconImage(win, img);
            if (set) win._wvWinIconName = name;
        } catch (e) { Zotero.debug("[Weavero] _wvApplyWindowIcon err: " + e); }
    }

    /** Set `img` (an imgIContainer, _wvWinIconImage) as the window's small
     *  and large icons. Gecko makes both at the system's icon sizes and
     *  frees the icons they replace (nsWindow::SetSmallIcon / SetBigIcon):
     *  a recolour leaks nothing (each leaked two HICONs before 2026-10-06). */
    _wvSetWindowIconImage(win: any, img: any): boolean {
        try {
            if (!win || win.closed || !img) return false;
            const ui = this._wvWinUIUtils();
            if (!ui) return false;
            ui.setWindowIcon(win, img, img);
            return true;
        } catch (e) {
            Zotero.debug("[Weavero] _wvSetWindowIconImage err: " + e);
            return false;
        }
    }

    /** Give the window Zotero's own icon back (teardown / anchor promotion):
     *  the executable's IDI_APPICON (resource 1), which Gecko sets on every
     *  window it creates on Firefox 140 and later (nsWindow::Create); on 128
     *  the window showed its class icon, the executable's resource 32512 --
     *  the same picture in Zotero's zotero.exe (both groups compared,
     *  10.0.6 and 11.0 beta, 2026-11-27). Gecko frees Weavero's icons as it
     *  replaces them. `_wvPrevWinIcons` is the mark a build before 2026-11-27
     *  left (the original handles, for its own restore): a window updated
     *  from one gets Zotero's icon back the same way. */
    _wvRestoreWindowIcon(win: any) {
        try {
            if (!win || win.closed || !(win._wvWinIconName || win._wvPrevWinIcons)) return;
            const ui = this._wvWinUIUtils();
            if (!ui) return;
            let exe = "";
            try { exe = Services.dirsvc.get("XREExeF", Ci.nsIFile).path; } catch (e) {}
            if (exe && typeof ui.setWindowIconFromExe === "function") ui.setWindowIconFromExe(win, exe, 1);
            else ui.setWindowIconNoData(win);   // the executable's resource 32512
            delete win._wvPrevWinIcons;
            delete win._wvWinIconName;
        } catch (e) { Zotero.debug("[Weavero] _wvRestoreWindowIcon err: " + e); }
    }

    /** Toggle: one taskbar button PER WINDOW (its badge icon, on the
     *  monitor where the window lives) instead of one grouped button.
     *  Default OFF — grouping preserved (user request 2026-07-13).
     *  Split windows leave the group's preview flyout by design. */
    _getEnableSeparateTaskbarButtons() {
        return (this as any)._wvPref("separateTaskbarButtons");
    }

    /** Set (aumid string) or clear (null) a window's AppUserModelID, the
     *  id Windows groups taskbar buttons by: Gecko's
     *  nsIWinTaskbar.setGroupIdForWindow, which writes the window's shell
     *  property store (WinTaskbar.cpp SetWindowAppUserModelProp). Clearing
     *  sets the app's own id, `defaultGroupId`: Gecko refuses an empty one,
     *  and since Firefox 140 every window Gecko creates carries that id
     *  explicitly (nsWindow::Create); on 128 a window has none and groups
     *  under the process's id, which Gecko registered as the same
     *  (RegisterAppUserModelID) -- one group either way. The shell moves a
     *  live window's button only when the button is added again
     *  (_wvRefreshTaskbarButton). Verified live 2026-07-13 (spike on
     *  window 2). */
    _wvSetWindowAUMID(win: any, aumid: string | null): boolean {
        try {
            if (!Zotero.isWin || !win || win.closed) return false;
            const tb = this._wvWinTaskbar();
            if (!tb || typeof tb.setGroupIdForWindow !== "function") return false;
            const id = aumid || String(tb.defaultGroupId || "");
            if (!id) return false;
            tb.setGroupIdForWindow(win, id);
            return true;
        } catch (e) {
            Zotero.debug("[Weavero] _wvSetWindowAUMID err: " + e);
            return false;
        }
    }

    /** Taskbar identity: NATIVE for everyone (windows always merge and
     *  their buttons migrate between monitors natively/instantly) unless
     *  the separate-buttons pref puts each non-anchor window on its own
     *  AUMID. The per-monitor AUMID experiment is RETIRED (2026-07-13):
     *  identical window-level AUMIDs applied at different times are not
     *  reliably merged by the shell (two buttons persisted even after
     *  re-registering both members), and the churn broke more than the
     *  per-monitor badge isolation bought. */
    _wvApplyWindowTaskbarIdentity(win: any) {
        try {
            if (!Zotero.isWin || !win || win.closed) return;
            const wt = wvWinType(win);
            const isReader = wt === "zotero:reader";
            const isMain = !isReader && (Zotero.getMainWindows() || []).includes(win);
            if (!isReader && !isMain) return;
            const isAnchor = isMain && this._wvIsAnchorWindow(win);
            let aumid: string | null = null;
            if (this._getEnableSeparateTaskbarButtons() && !isAnchor) {
                aumid = "Weavero." + (isReader ? "Reader." : "Main.") + this._wvTitleGlyphIdx(win, isReader);
            }
            let changed = false;
            if (aumid) {
                if ((win as any)._wvAumid !== aumid && this._wvSetWindowAUMID(win, aumid)) {
                    (win as any)._wvAumid = aumid;
                    changed = true;
                }
            } else if ((win as any)._wvAumid) {
                if (this._wvSetWindowAUMID(win, null)) { delete (win as any)._wvAumid; changed = true; }
            }
            if (changed) {
                try { this._wvRefreshTaskbarButton(win); } catch (e) {}
                try {
                    // Fresh (re-registered) button — no overlay, and the
                    // ledger's image for this monitor is void.
                    delete (win as any)._wvOverlayName;
                    const mt: any = (this as any)._wvOvMonTop;
                    if (mt) delete mt[this._wvOvScreenKeyOf(win)];
                    this._wvOvSetBadge(win, "identity-change");
                } catch (e) {}
            }
        } catch (e) {}
    }

    /** Re-register a window's taskbar BUTTON (ITaskbarList::DeleteTab +
     *  AddTab): the shell only re-evaluates a live window's group
     *  (AUMID) when its button is re-added — setting the property alone
     *  left the old button in the old group ("still switches the
     *  taskbar icon on monitor 2", 2026-07-13); Gecko's
     *  setGroupIdForWindow only writes the property too. Gecko's window
     *  preview does both calls: `visible` false is DeleteTab, true is
     *  AddTab (TaskbarWindowPreview::Disable / Enable; "when made
     *  invisible, the window disappears from the list of windows in the
     *  taskbar", nsITaskbarWindowPreview.idl). Doesn't touch window
     *  visibility. The button comes back fresh, so re-assert the
     *  overlay afterwards. */
    _wvRefreshTaskbarButton(win: any): boolean {
        try {
            if (!Zotero.isWin || !win || win.closed) return false;
            const p = this._wvTaskbarPreview(win);
            if (!p) return false;
            p.visible = false;
            p.visible = true;
            return true;
        } catch (e) { return false; }
    }

    /** Give this window its badge overlay (colour square / circle; the
     *  ⚓ disc for the anchor). `force` re-sets even when unchanged: the
     *  group button displays the overlay of the last window TO SET one
     *  (not the last active — corrected 2026-07-13), so focus-following
     *  works by re-asserting on every activation. */
    /** Set (image) or clear (null) a window's TASKBAR OVERLAY badge —
     *  ITaskbarList3::SetOverlayIcon, through Gecko (_wvSetTaskbarOverlay).
     *  Immediate, shell-managed; the group button shows the overlay of the
     *  last window to SET one. */
    /** Re-apply taskbar identity to every open main + reader window. */
    _wvRefreshWindowTaskbarIdentities() {
        try {
            if (!Zotero.isWin) return;
            for (const w of (Zotero.getMainWindows() || [])) this._wvApplyWindowTaskbarIdentity(w);
            const en = Services.wm.getEnumerator("zotero:reader");
            while (en.hasMoreElements()) this._wvApplyWindowTaskbarIdentity(en.getNext());
        } catch (e) {}
    }

    /** Badge icon base name for a window: "anchor", "main-N", or "reader-N". */
    _wvBadgeIconNameFor(win: any): string | null {
        try {
            const wt = wvWinType(win);
            const isReader = wt === "zotero:reader";
            const isMain = !isReader && (Zotero.getMainWindows() || []).includes(win);
            if (!isReader && !isMain) return null;
            const look = isMain ? this._wvAnchorLook(win) : "";
            // Lone window → no badge (matches the icon/mark rule).
            if (look) return look === "anchor" ? "anchor" : null;
            const idx = this._wvTitleGlyphIdx(win, isReader);
            return (isReader ? "reader-" : "main-") + ((idx % 6) + 1);
        } catch (e) { return null; }
    }

    /** Set (`img`, an imgIContainer from _wvWinIconImage) or clear (null)
     *  a window's taskbar overlay request: Gecko's overlay-icon controller
     *  (nsITaskbarOverlayIconController.setOverlayIcon -> ITaskbarList3::
     *  SetOverlayIcon, made at the system's small-icon size). ONLY through
     *  _wvOvSetBadge's ledger and its clear paths (AGENTS.md invariant).
     *  A clear on a window that never had a request is a no-op: it does not
     *  make the window's first preview (_wvTaskbarPreview). */
    _wvSetTaskbarOverlay(win: any, img: any, desc?: string): boolean {
        try {
            if (!Zotero.isWin || !win || win.closed) return false;
            const p = this._wvTaskbarPreview(win, !!img);
            if (!p) return !img;
            p.QueryInterface((Ci as any).nsITaskbarOverlayIconController)
                .setOverlayIcon(img || null, desc || "");
            return true;
        } catch (e) {
            Zotero.debug("[Weavero] _wvSetTaskbarOverlay err: " + e);
            return false;
        }
    }

    // (_wvApplyTaskbarOverlay was removed 2026-07-15: zero callers left, and
    //  keeping a badge writer that bypasses the _wvOvSetBadge poison-ledger
    //  gate invites regressions — see "Subsystem invariants" in
    //  ../.claude/project.md. ALL badge writes go through _wvOvSetBadge.)

    /** A window drag in progress, as the badge machinery needs to know it:
     *  the window's place changed within the last `ms` (one sample of the
     *  move handler, _wvWireOverlayFocusFollow, records each change with
     *  _wvOvNoteMove). Until 2026-11-27 this asked Windows whether the left
     *  mouse button was down (user32 GetAsyncKeyState, a native call); a
     *  window is dragged by its title bar, where the OS takes the press and
     *  no DOM event fires (src-ts-core.md, WINDOW DRAG AREAS), so the drag's
     *  own trace is the window moving. A drag held still for longer than
     *  `ms` reads as ended: its repair lands then, and the next move starts
     *  the cycle again. */
    _wvOvDragLive(win: any, ms = 300): boolean {
        try {
            const t = wvOvMoveSeen.get(win);
            return t != null && Date.now() - t < ms;
        } catch (e) { return false; }
    }

    /** Record that `win`'s place changed just now (see _wvOvDragLive). Kept
     *  in a module map, not on the window: transient, per instance. */
    _wvOvNoteMove(win: any) {
        try { if (win) wvOvMoveSeen.set(win, Date.now()); } catch (e) {}
    }

    // NOTE (v0.15.8-dev.57 post-mortem): do NOT detect drag-end with a
    // native WinEventHook (SetWinEventHook EVENT_SYSTEM_MOVESIZEEND +
    // a native callback). It CRASHED the process on the first real
    // drag: WINEVENT_OUTOFCONTEXT delivers whenever THIS thread pumps
    // messages, and the badge machinery then pumped inside native
    // calls (COM SetOverlayIcon → SendMessage), so the closure could
    // re-enter SpiderMonkey mid-call. The drag-aware fast poll in
    // _wvWireOverlayFocusFollow's moveHandler replaces it.

    /** Always-on ring buffer tracing the badge machinery (activations,
     *  move detection, repair passes, every SetOverlayIcon). Read it
     *  with `Zotero.Weavero.plugin._wvOvLogBuf`. Bounded at 400. */
    _wvOvLog(ev: string, data?: any) {
        try {
            const buf: any[] = (this as any)._wvOvLogBuf || ((this as any)._wvOvLogBuf = []);
            buf.push({ t: new Date().toISOString().slice(11, 23), ev, ...(data || {}) });
            if (buf.length > 400) buf.splice(0, buf.length - 400);
        } catch (e) {}
    }

    /** Bump `win` to the top of the focus order and route through the
     *  poison-ledger badge setter. Focus re-asserts FORCE (doctrine:
     *  re-assert on every activation): the shell can silently repaint a
     *  button after a cross-monitor button migration, leaving the ledger
     *  stale — the skip then blocked self-healing forever (left button
     *  showed the right monitor's square, 2026-07-14). Debounced per
     *  monitor so boot-burst activations stay cheap. */
    _wvOvFocusBump(win: any) {
        try {
            if (!Zotero.isWin || !win || win.closed) return;
            (win as any)._wvOvFocusSeq = this._wvOvMaxSeq() + 1;
            const mon = this._wvOvScreenKeyOf(win) || "";
            const lf: any = (this as any)._wvOvLastFocusForce
                || ((this as any)._wvOvLastFocusForce = {});
            const now = Date.now();
            const force = !lf[mon] || (now - lf[mon]) > 750;
            if (force) lf[mon] = now;
            this._wvOvSetBadge(win, "focus", 0, force);
        } catch (e) {}
    }

    /** FIRST-badge settle gate. During session restore a window is
     *  often CREATED on one monitor (inheriting the opener's) and then
     *  MOVED to its saved position — badging it before that move is
     *  residency-with-badge poisoning, self-inflicted at every boot
     *  (observed 2026-07-14: fresh reboot, two green circles). A
     *  window's first badge of the session waits until its geometry
     *  has been stable for two consecutive 1s samples with no drag
     *  under way (_wvOvDragLive); after that the flag sticks and moves
     *  are the move-repair path's business. Returns true when settled. */
    _wvOvEnsureSettled(win: any, reason: string): boolean {
        try {
            if ((win as any)._wvOvSettled) return true;
            if ((win as any)._wvOvSettleTimer) return false; // checker already running
            const posOf = () => {
                try {
                    return win.screenX + "," + win.screenY + ","
                        + win.outerWidth + "x" + win.outerHeight
                        + "@" + this._wvOvScreenKeyOf(win);
                } catch (e) { return ""; }
            };
            let last = posOf();
            let tries = 0;
            let stable = 0;
            this._wvOvLog("settle-wait", { win: this._wvBadgeIconNameFor(win), reason });
            const stop = () => {
                try { win.clearInterval((win as any)._wvOvSettleTimer); } catch (e) {}
                delete (win as any)._wvOvSettleTimer;
            };
            (win as any)._wvOvSettleTimer = win.setInterval(() => {
                try {
                    tries++;
                    const lp: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                    if (!lp || lp._wvDestroyed || win.closed) { stop(); return; }
                    let cur = "";
                    try {
                        cur = win.screenX + "," + win.screenY + ","
                            + win.outerWidth + "x" + win.outerHeight
                            + "@" + lp._wvOvScreenKeyOf(win);
                    } catch (e) {}
                    // Two consecutive stable samples (>=3s after the
                    // first badge attempt): outlasts both session-
                    // restore repositioning AND the shell's initial
                    // homing of a fresh button onto its taskbar (an
                    // early set can register against the wrong
                    // taskbar's transient button — boot log
                    // 2026-07-14 13:49).
                    stable = (cur === last && !lp._wvOvDragLive(win, 1000)) ? stable + 1 : 0;
                    if (stable >= 2 || tries > 20) {
                        stop();
                        (win as any)._wvOvSettled = true;
                        lp._wvOvLog("settled", { win: lp._wvBadgeIconNameFor(win), tries });
                        lp._wvOvSetBadge(win, reason + ":settled");
                    } else {
                        last = cur;
                    }
                } catch (e) {}
            }, 1000);
            return false;
        } catch (e) { return true; }
    }

    /** Most-recently-focused live window on monitor `monKey`. */
    _wvOvTopWindowOn(monKey: string): any {
        const cands = this._wvOvLiveWindows()
            .filter((w: any) => this._wvOvScreenKeyOf(w) === monKey);
        if (!cands.length) return null;
        return cands.reduce((a: any, b: any) =>
            ((b._wvOvFocusSeq || 0) > (a._wvOvFocusSeq || 0) ? b : a));
    }

    /** Low-level: paint badge image `name` through window `setter`'s
     *  overlay request. The IMAGE and the SETTER are decoupled —
     *  SetOverlayIcon takes any icon, so a monitor's badge can be
     *  issued through whichever resident window won't leak. */
    async _wvOvApplyImageAs(setter: any, name: string, desc: string): Promise<boolean> {
        try {
            if (!Zotero.isWin || !this._getEnableWindowIcons() || !setter || setter.closed) return false;
            const img = await this._wvWinIconImage(name);
            if (!img || setter.closed) return false;
            const ok = this._wvSetTaskbarOverlay(setter, img, desc);
            if (ok) (setter as any)._wvOverlayName = name;
            this._wvOvLog("set", {
                via: this._wvBadgeIconNameFor(setter), img: name,
                mon: this._wvOvScreenKeyOf(setter), ok,
            });
            return ok;
        } catch (e) { return false; }
    }

    /** THE badge setter — every overlay change goes through here.
     *  `win` names the target MONITOR (usually its top window or the
     *  one that just moved there). The badge IMAGE is always the
     *  monitor's top window's; the SETTER is the resident window with
     *  the fewest foreign poisons (a set from window w repaints every
     *  button in w's poison list — the Win11 sticky-association bug,
     *  crbug 40816037-alike, measured live 2026-07-14). Decoupling
     *  image from setter makes even MUTUALLY-poisoned layouts
     *  convergent whenever any resident of a monitor is clean.
     *  Ledger: `this._wvOvMonTop` = the image each button shows; a
     *  matching image SKIPS the set (no set → no leak, no flash).
     *  Poison list and residency live on the windows (survive plugin
     *  reloads); real sets predict their leaks and CHASE each leaked
     *  monitor, depth-capped. */
    /** Record that `w`'s overlay requests will also repaint monitor
     *  `btn`'s button. Sources: residency-with-badge departures AND
     *  BIRTH monitor — a window created on one monitor and moved to
     *  another (session restore creates windows on the OPENER's
     *  monitor) keeps a shell association with its birth button even
     *  if it never held a badge there (boot log 2026-07-14 14:42:
     *  reader born on M3, badge-less move to M2, its later set still
     *  painted M3). */
    _wvOvNotePoison(w: any, btn: string, why: string) {
        try {
            if (!w || !btn) return;
            const po: string[] = (w as any)._wvOvPoison || ((w as any)._wvOvPoison = []);
            if (!po.includes(btn)) {
                po.push(btn);
                this._wvOvLog("poison", { win: this._wvBadgeIconNameFor(w), btn, why });
            }
        } catch (e) {}
    }

    async _wvOvSetBadge(win: any, reason: string, depth?: number, force?: boolean) {
        try {
            if (!Zotero.isWin || !win || win.closed) return;
            if (!this._wvOvEnsureSettled(win, reason)) return; // first badge waits for a stable position
            const d = depth || 0;
            const mon = this._wvOvScreenKeyOf(win);
            if (!mon) return;
            const tops: any = (this as any)._wvOvMonTop || ((this as any)._wvOvMonTop = {});
            // Birth-monitor poison for the argument window.
            const birth = (win as any)._wvOvBirthMon;
            if (birth && birth !== mon) this._wvOvNotePoison(win, birth, "birth");
            // Monitor-change bookkeeping for the ARGUMENT window (the
            // mover): record poison, void both ledger entries, chase
            // the vacated button (it keeps showing the mover's image).
            const resid = (win as any)._wvOvResidMon;
            if (resid && resid !== mon) {
                this._wvOvNotePoison(win, resid, "residency");
                delete tops[mon];
                delete tops[resid];
                (win as any)._wvOvResidMon = mon;
                const vt = this._wvOvTopWindowOn(resid);
                if (vt && vt !== win && d < 3) {
                    this._wvOvLog("chase-vacated", { mon: resid, win: this._wvBadgeIconNameFor(vt) });
                    vt.setTimeout(() => {
                        try {
                            const lp: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                            if (!lp || lp._wvDestroyed || vt.closed) return;
                            lp._wvOvSetBadge(vt, "chase-vacated", d + 1);
                        } catch (e) {}
                    }, 120);
                }
                // ARRIVAL GUARD: the mover's button migrates to the new
                // taskbar asynchronously and the fresh button can repaint
                // with the group's latest overlay AFTER our arrival set
                // (left button showed the right monitor's square,
                // 2026-07-14). One delayed forced re-assert of the new
                // monitor cleans it, mirroring first-set-guard.
                if (d < 3) {
                    win.setTimeout(() => {
                        try {
                            const lp: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                            if (!lp || lp._wvDestroyed || win.closed) return;
                            const t = lp._wvOvTopWindowOn(mon) || win;
                            lp._wvOvLog("arrival-guard", { mon, win: lp._wvBadgeIconNameFor(t) });
                            lp._wvOvSetBadge(t, "arrival-guard", d + 1, true);
                        } catch (e) {}
                    }, 1500);
                }
            }
            // IMAGE = the monitor's top window's badge.
            const top = this._wvOvTopWindowOn(mon) || win;
            const base = this._wvBadgeIconNameFor(top);
            if (!base) {
                // The monitor's top window names NO badge — e.g. the anchor
                // once it's the LONE window (anchor decor hidden with ≤1
                // window). Clear its stale overlay and re-derive the icon
                // and in-window mark; without this the ⚓ lingered on the
                // taskbar after the last other window closed (user report
                // 2026-07-15). Runs on the survivor's close-repair pass
                // and on its next focus bump.
                try {
                    if ((top as any)._wvOverlayName) {
                        this._wvSetTaskbarOverlay(top, null);
                        delete (top as any)._wvOverlayName;
                        delete tops[mon];
                        this._wvOvLog("clear-no-badge", { reason });
                    }
                } catch (e) {}
                try { this._wvApplyWindowIcon(top); } catch (e) {}
                try { this._wvUpdateMainWindowIndicator(top); } catch (e) {}
                return;
            }
            const name = "ov-" + base;
            if (tops[mon] === name && !force) {
                this._wvOvLog("skip", { img: name, mon, reason });
                return;
            }
            // SETTER = settled resident with the fewest FOREIGN poisons
            // (entries for monitors other than this one); prefer the
            // top window on ties.
            const residents = this._wvOvLiveWindows()
                .filter((w: any) => this._wvOvScreenKeyOf(w) === mon && (w._wvOvSettled || w === win));
            // Birth-monitor poison must be on the books BEFORE setter
            // selection ranks candidates by foreign poison.
            for (const w of residents) {
                const b = (w as any)._wvOvBirthMon;
                if (b && b !== mon) this._wvOvNotePoison(w, b, "birth");
            }
            const foreign = (w: any) =>
                ((w._wvOvPoison || []) as string[]).filter(M => M !== mon).length;
            const setter = residents.sort((a: any, b: any) =>
                (foreign(a) - foreign(b)) || ((a === top ? 0 : 1) - (b === top ? 0 : 1)))[0] || top;
            // Ledger BEFORE the async set: queued events entering here
            // during the await must see the claim and skip (boot burst,
            // 2026-07-14: 4 sets in 6ms slipped through).
            tops[mon] = name;
            (setter as any)._wvOvResidMon = mon;
            const desc = base === "anchor" ? wvStr("weavero-window-anchor-name", { name: this._wvWindowName(top) })
                : (base.startsWith("reader") ? wvStr("weavero-window-reader-default-name") : this._wvWindowName(top));
            await this._wvOvApplyImageAs(setter, name, desc);
            // First set of the session from a NON-primary monitor: the
            // shell may have registered the request against the primary
            // taskbar's transient button while the fresh button was
            // still homing (boot artifact, invisible to the ledger).
            // One forced re-assert of the primary monitor cleans it.
            if (!(setter as any)._wvOvFirstSetDone) {
                (setter as any)._wvOvFirstSetDone = true;
                if (mon !== "0,0" && d < 2) {
                    const pt = this._wvOvTopWindowOn("0,0");
                    if (pt && pt !== setter) {
                        this._wvOvLog("first-set-guard", { via: this._wvBadgeIconNameFor(setter) });
                        pt.setTimeout(() => {
                            try {
                                const lp: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                                if (!lp || lp._wvDestroyed || pt.closed) return;
                                lp._wvOvSetBadge(pt, "first-set-guard", d + 1, true);
                            } catch (e) {}
                        }, 1500);
                    }
                }
            }
            // Predicted leaks: the SETTER's poisons got repainted.
            const po: string[] = (setter as any)._wvOvPoison || [];
            for (const M of po) {
                if (M === mon) continue;
                tops[M] = name;
                if (d >= 3) { this._wvOvLog("chase-capped", { mon: M }); continue; }
                const t = this._wvOvTopWindowOn(M);
                if (!t) continue;
                // MUTUAL-POISON degradation: if every settled resident
                // of the leaked monitor is itself poisoned toward other
                // monitors, its corrective set would leak right back —
                // the cascade cannot converge and whoever sets last
                // wins ALL buttons. Don't chase: accept that both
                // buttons follow the focused window (coherent global
                // badge) until a clean setter exists again (typically
                // after the next reboot, with formation now gated).
                const mResidents = this._wvOvLiveWindows()
                    .filter((w: any) => this._wvOvScreenKeyOf(w) === M);
                const mBestForeign = mResidents.length
                    ? Math.min(...mResidents.map((w: any) =>
                        ((w._wvOvPoison || []) as string[]).filter(x => x !== M).length))
                    : 0;
                if (mBestForeign > 0) {
                    this._wvOvLog("mutual-degrade", { mon: M, img: name });
                    continue;
                }
                this._wvOvLog("chase", { mon: M, depth: d + 1 });
                t.setTimeout(() => {
                    try {
                        const lp: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                        if (!lp || lp._wvDestroyed || t.closed) return;
                        lp._wvOvSetBadge(t, "chase", d + 1);
                    } catch (e) {}
                }, 120);
            }
        } catch (e) {}
    }

    _wvOvLiveWindows(): any[] {
        const wins: any[] = [...(Zotero.getMainWindows() || [])];
        const en = Services.wm.getEnumerator("zotero:reader");
        while (en.hasMoreElements()) wins.push(en.getNext());
        return wins.filter(w => w && !w.closed);
    }

    _wvOvMaxSeq(): number {
        // Counter lives on the windows, not the plugin instance, so
        // the ordering survives plugin reloads.
        return this._wvOvLiveWindows().reduce(
            (m: number, w: any) => Math.max(m, w._wvOvFocusSeq || 0), 0);
    }

    _wvOvScreenKeyOf(win: any): string {
        try { return win.screen ? (win.screen.left + "," + win.screen.top) : ""; }
        catch (e) { return ""; }
    }

    /** Repair pass: re-assert the badge of the GLOBALLY most-recently-
     *  focused window — one single set. The badge model is deliberately
     *  GLOBAL (every Zotero button shows the focused window's badge):
     *  per-monitor badges are unachievable on the Win11 XAML taskbar,
     *  whose per-button overlay bookkeeping develops STICKY cross-
     *  button associations after windows migrate between monitors — a
     *  sticky window's set repaints a foreign monitor's button, and
     *  neither overlay clearing, ITaskbarList re-registration, nor a
     *  minimize/restore cycle purges it (all measured live 2026-07-14
     *  via scripted taskbar screen captures; same disease as the
     *  Chromium "two profile badges" bug, crbug 40816037). Which
     *  window is sticky changes over time and is unqueryable, so any
     *  per-monitor correction scheme ping-pongs. One set per event =
     *  no bursts, no chase, no flashing, no split-brain. */
    async _wvOvMaintainBadges(reason: string) {
        try {
            if (!Zotero.isWin || (this as any)._wvOvMaintainBusy) return;
            (this as any)._wvOvMaintainBusy = true;
            try {
                const live = this._wvOvLiveWindows();
                if (!live.length) return;
                const top = live.reduce((a: any, b: any) =>
                    ((b._wvOvFocusSeq || 0) > (a._wvOvFocusSeq || 0) ? b : a));
                if (top.closed) return;
                this._wvOvLog("maintain", { reason, top: this._wvBadgeIconNameFor(top) });
                await this._wvOvSetBadge(top, "maintain:" + reason);
            } finally { (this as any)._wvOvMaintainBusy = false; }
        } catch (e) {
            try { (this as any)._wvOvMaintainBusy = false; } catch (e2) {}
            this._wvOvLog("maintain-err", { err: String(e) });
        }
    }

    /** Focus-following: on activation, re-home this window's taskbar
     *  identity and focus-bump its badge (single set — see
     *  _wvOvFocusBump). Moves: a drag-drop never fires activate (the
     *  window is already focused, and re-clicking it won't fire one
     *  either), and Gecko has NO window-move event — resize/
     *  sizemodechange fire only on size/state changes, so a drag
     *  between SAME-RESOLUTION monitors emits nothing. A 1s position
     *  poll is the detector (pure JS compare per tick); any position
     *  change marks the window dirty and the per-monitor repair pass
     *  (_wvOvMaintainBadges) runs once the window has stopped moving. */
    _wvWireOverlayFocusFollow(win: any) {
        try {
            // v16: poison-ledger badge management (_wvOvSetBadge). Move
            // detector samples FULL geometry; on first detection during
            // a DRAG the window's overlay request is cleared (carrying
            // a request across monitors is how sticky associations
            // form); the ledger-driven repair runs on the first tick
            // after the window stopped moving (_wvOvDragLive; v16, was
            // the mouse button, a native call); window close repairs
            // its monitor. Everything logs to _wvOvLogBuf.
            const VER = 16;
            // Poll presence is part of the wired-ness check: a clear
            // pass kills the interval, so version alone would wrongly
            // early-return and leave the window without its move poll.
            if (!Zotero.isWin || !win) return;
            if (((win as any)._wvOvFollowWired || 0) >= VER && (win as any)._wvOvPollId) return;
            (win as any)._wvOvFollowWired = VER;
            // Birth monitor: where the window first appeared. Session
            // restore creates windows on the OPENER's monitor before
            // moving them home — the shell keeps a button association
            // with the birth monitor (see _wvOvNotePoison).
            if (!(win as any)._wvOvBirthMon) {
                (win as any)._wvOvBirthMon = this._wvOvScreenKeyOf(win);
            }
            try {
                const prev = (win as any)._wvOvMoveHandler;
                if (prev) {
                    win.removeEventListener("sizemodechange", prev);
                    win.removeEventListener("resize", prev);
                    delete (win as any)._wvOvMoveHandler;
                }
            } catch (e) {}
            try {
                const prevAct = (win as any)._wvOvActivateHandler;
                if (prevAct) {
                    win.removeEventListener("activate", prevAct);
                    delete (win as any)._wvOvActivateHandler;
                }
            } catch (e) {}
            const handler = () => {
                try {
                    const lp: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                    if (!lp || lp._wvDestroyed) return;
                    lp._wvOvLog("activate", { win: lp._wvBadgeIconNameFor(win), mon: lp._wvOvScreenKeyOf(win) });
                    try { lp._wvApplyWindowTaskbarIdentity(win); } catch (e) {}
                    lp._wvOvFocusBump(win);
                } catch (e) {}
            };
            win.addEventListener("activate", handler);
            (win as any)._wvOvActivateHandler = handler;
            // FULL position key — origin, size, and monitor. Any change
            // between samples means the window went somewhere, even if
            // it came back (round-trip drags end key-identical only
            // when NO sample landed mid-drag AND the drop restored the
            // exact geometry; the unmaximize/remaximize sizemodechange
            // events sample mid-drag, closing that hole for snapped/
            // maximized windows).
            const posKey = () => {
                try {
                    return win.screenX + "," + win.screenY + ","
                        + win.outerWidth + "x" + win.outerHeight
                        + "@" + (win.screen ? win.screen.left + "," + win.screen.top : "");
                } catch (e) { return ""; }
            };
            (win as any)._wvOvPosKey = posKey();
            const moveHandler = () => {
                try {
                    if (!win || win.closed) return;
                    const lp: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                    if (!lp || lp._wvDestroyed) return;
                    const key = posKey();
                    if (key !== (win as any)._wvOvPosKey) {
                        (win as any)._wvOvPosKey = key;
                        lp._wvOvNoteMove(win);
                        if (!(win as any)._wvOvMoveDirty) {
                            (win as any)._wvOvMoveDirty = true;
                            lp._wvOvLog("move-detected", { win: lp._wvBadgeIconNameFor(win), pos: key });
                            // A window DRAGGED across monitors while
                            // holding an overlay request is how the
                            // shell's sticky cross-button associations
                            // form (the migrating button stamps foreign
                            // taskbars). Drop the request for the
                            // duration of the drag; the repair at the
                            // drop re-asserts it. The clear pops that
                            // button to an unknown previous image —
                            // invalidate the ledger entry so the repair
                            // isn't skipped. A move with the user at the
                            // controls (input within the last second) is
                            // taken for a drag; a restore placing its
                            // windows is not (the old test, the mouse
                            // button, read the same for both).
                            if (lp._wvUserRecentlyActive(1000) && (win as any)._wvOverlayName) {
                                try {
                                    lp._wvSetTaskbarOverlay(win, null);
                                    delete (win as any)._wvOverlayName;
                                    const mt = lp._wvOvMonTop;
                                    if (mt) delete mt[lp._wvOvScreenKeyOf(win)];
                                    lp._wvOvLog("clear-for-drag", { win: lp._wvBadgeIconNameFor(win) });
                                } catch (e) {}
                            }
                        }
                    }
                    if (!(win as any)._wvOvMoveDirty) return;
                    if (lp._wvOvDragLive(win)) {
                        if (!(win as any)._wvOvDeferLogged) {
                            (win as any)._wvOvDeferLogged = true;
                            lp._wvOvLog("repair-deferred", { win: lp._wvBadgeIconNameFor(win), why: "moving" });
                        }
                        // Drag-aware fast poll: while the drag is live,
                        // re-check every 120ms so the repair lands right
                        // after the drop (the window still for 300 ms)
                        // instead of up to a full 1s poll tick later.
                        // Pure JS on purpose — see the WinEventHook
                        // post-mortem note above.
                        if (!(win as any)._wvOvFastTick) {
                            (win as any)._wvOvFastTick = true;
                            win.setTimeout(() => {
                                try {
                                    delete (win as any)._wvOvFastTick;
                                    moveHandler();
                                } catch (e) {}
                            }, 120);
                        }
                        return; // still dragging — repair at the drop
                    }
                    (win as any)._wvOvMoveDirty = false;
                    delete (win as any)._wvOvDeferLogged;
                    lp._wvOvLog("repair-trigger", { win: lp._wvBadgeIconNameFor(win), pos: key });
                    lp._wvOvSetBadge(win, "move-repair");
                } catch (e) {}
            };
            win.addEventListener("sizemodechange", moveHandler);
            win.addEventListener("resize", moveHandler);
            (win as any)._wvOvMoveHandler = moveHandler;
            try {
                if ((win as any)._wvOvPollId) win.clearInterval((win as any)._wvOvPollId);
            } catch (e) {}
            (win as any)._wvOvPollId = win.setInterval(moveHandler, 1000);
            // Closing a window whose badge tops its monitor's button
            // must hand the badge to the next window there. Keyed (lib/
            // listen.ts; wiring slice 3): a boolean stamp kept the first
            // build's handler on every window until a restart.
            {
                wvListen(win, "ovFollow:unload", "unload", () => {
                    try {
                        const lp: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                        if (!lp || lp._wvDestroyed) return;
                        let mon = "";
                        try { mon = lp._wvOvScreenKeyOf(win); } catch (e) {}
                        const mt = lp._wvOvMonTop;
                        if (mt && mon) delete mt[mon];
                        lp._wvOvLog("window-closed", { win: lp._wvBadgeIconNameFor(win), mon });
                        const other = lp._wvOvLiveWindows().find((x: any) => x !== win);
                        if (other && mon) other.setTimeout(() => {
                            try {
                                const lp2: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                                if (!lp2 || lp2._wvDestroyed) return;
                                const t = lp2._wvOvTopWindowOn(mon);
                                if (t) lp2._wvOvSetBadge(t, "close-repair");
                            } catch (e) {}
                        }, 700);
                    } catch (e) {}
                }, false, (this as any)._wvWireTag());
            }
        } catch (e) {}
    }

    _wvRefreshTaskbarOverlays(clear?: boolean) {
        try {
            if (!Zotero.isWin) return;
            const each = (w: any) => {
                try {
                    if (clear) {
                        try {
                            if ((w as any)._wvOvPollId) { w.clearInterval((w as any)._wvOvPollId); delete (w as any)._wvOvPollId; }
                        } catch (e) {}
                        // The move / activate listeners of _wvWireOverlayFocusFollow:
                        // only the next wiring took them off, so after a disable every
                        // resize, size-mode change and activation of the window
                        // called the old instance -- under zotero#6080 a dead object
                        // (2026-11-22). Guard: test/zzz-disable-leftovers.spec.js.
                        try {
                            const mh = (w as any)._wvOvMoveHandler;
                            delete (w as any)._wvOvMoveHandler;
                            if (mh) { w.removeEventListener("sizemodechange", mh); w.removeEventListener("resize", mh); }
                        } catch (e) {}
                        try {
                            const ah = (w as any)._wvOvActivateHandler;
                            delete (w as any)._wvOvActivateHandler;
                            if (ah) w.removeEventListener("activate", ah);
                        } catch (e) {}
                        delete (w as any)._wvOvFollowWired;
                        this._wvSetTaskbarOverlay(w, null); delete (w as any)._wvOverlayName;
                    }
                    else { this._wvWireOverlayFocusFollow(w); }
                } catch (e) {}
            };
            for (const w of (Zotero.getMainWindows() || [])) each(w);
            const en = Services.wm.getEnumerator("zotero:reader");
            while (en.hasMoreElements()) each(en.getNext());
            if (clear) (this as any)._wvOvMonTop = {};
            // One repair instead of a per-window burst — bursts of
            // SetOverlayIcon land in random shell order.
            else this._wvOvMaintainBadges("refresh");
        } catch (e) {}
    }

    /** Apply or restore per-window icons on every open window. */
    _wvRefreshWindowIcons(forceOff?: boolean) {
        try {
            if (!Zotero.isWin) return;
            const on = !forceOff && this._getEnableWindowIcons();
            const each = (w: any) => {
                try { if (on) this._wvApplyWindowIcon(w); else this._wvRestoreWindowIcon(w); } catch (e) {}
            };
            for (const w of (Zotero.getMainWindows() || [])) each(w);
            const en = Services.wm.getEnumerator("zotero:reader");
            while (en.hasMoreElements()) each(en.getNext());
        } catch (e) {}
    }

    /** A window-section header (label + count), styled like the library headers.
     *  Shared by the all-windows list AND the expanded-session view. */
    _wvTabsMenuWindowHeader(doc: any, label: string, count: number, marker: string, iconType?: string, _anchorIconClass?: string, collapseKey?: string, panel?: any, winRef?: any) {
        const header = doc.createElement("div");
        header.className = "wv-tabs-menu-library-header " + (marker || "");
        header.setAttribute("role", "presentation");
        // Left glyph: a plain window frame for any window (main, reader, anchor —
        // the first tab makes the kind obvious); a Zotero icon class for library
        // sub-headers; "none" for sections that aren't windows at all
        // (saved tab groups — their colour dot is the whole identity).
        if (iconType === "none") {
            // no glyph
        } else if (iconType === "anchor" || iconType === "main" || iconType === "reader" || iconType === "window") {
            const ic = doc.createElement("span");
            // Main / anchor windows get the blue-tab variant; reader windows keep the
            // plain frame (a main window has tabs — same cue as the menu icons).
            ic.className = "wv-winicon" + (iconType === "reader" ? "" : " wv-winicon-main");
            header.appendChild(ic);
        } else if (iconType) {
            const ic = doc.createElement("span");
            ic.className = "icon icon-css " + iconType;   // Zotero library/group/feed icon
            header.appendChild(ic);
        }
        const lbl = doc.createElement("span");
        lbl.className = "wv-tabs-menu-library-name";
        // Window headers carry the same glyph as the OS caption so the
        // colour ↔ window association holds across surfaces.
        lbl.textContent = winRef ? this._wvGlyphLabel(winRef, label) : label;
        header.appendChild(lbl);
        // The window's badge COLOUR dot on the RIGHT of the name — the same
        // position as the anchor's ⚓ mark below (user request 2026-07-13):
        // square = main, circle = reader, colour from the shared pool that
        // also drives the taskbar icon and title-bar dot.
        // ...except for the anchor window: ⚓ (iconType "anchor") with 2+
        // windows, no dot at all when alone -- the rule its taskbar icon,
        // title glyph and the Open-in / Move menus follow (2026-09-29).
        if (winRef && iconType !== "anchor"
            && (iconType === "main" || iconType === "reader" || iconType === "window")
            && !(iconType !== "reader" && this._wvAnchorLook(winRef) !== "")) {
            try {
                const isReader = iconType === "reader";
                const color = WV_WIN_BADGE_COLORS[
                    this._wvTitleGlyphIdx(winRef, isReader) % WV_WIN_BADGE_COLORS.length];
                const dot = doc.createElement("span");
                dot.className = "wv-winhdr-color-dot";
                dot.style.cssText = "display:inline-block;width:9px;height:9px;"
                    + "flex:0 0 auto;margin-inline-start:4px;align-self:center;"
                    + "background-color:" + color + ";"
                    + "border-radius:" + (isReader ? "50%" : "2px") + ";";
                header.appendChild(dot);
            } catch (e) {}
        }
        // Anchor (primary) window: mark it on the RIGHT of the name with an anchor
        // glyph.
        if (iconType === "anchor") {
            const svg = wvSvgEl(doc, "svg", { viewBox: WV_ANCHOR_VIEWBOX, class: "wv-anchor-mark" });
            // Shared solid Material anchor (see WV_ANCHOR_PATH); colour from CSS.
            wvSvgEl(doc, "path", { fill: "currentColor", d: WV_ANCHOR_PATH }, svg);
            header.appendChild(svg);
        }
        const cnt = doc.createElement("span");
        cnt.className = "wv-tabs-menu-library-count";
        cnt.textContent = String(count);
        header.appendChild(cnt);
        // Collapsible window: a twisty at the far RIGHT (same as tab-group headers);
        // clicking anywhere on the header toggles the window's tabs.
        if (collapseKey != null) {
            const collapsed = this._wvTabsMenuIsWindowCollapsed(collapseKey);
            const tw = doc.createElement("span");
            tw.className = "wv-win-twisty";
            tw.textContent = collapsed ? "▸" : "▾";   // ▸ / ▾
            header.appendChild(tw);
            header.style.cursor = "pointer";
            // The native .wv-tabs-menu-library-header is pointer-events:none, so real
            // clicks fall through (synthetic dispatch ignores it — that's why tests
            // lied). Re-enable hit-testing so the header actually toggles.
            header.style.setProperty("pointer-events", "auto", "important");
            header.addEventListener("click", (e: any) => {
                e.stopPropagation();
                const p: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                if (!p) return;
                // A window the filter drew open (_wvTmScopes: stored collapsed,
                // `data-wv-filter-open`) folds on screen only: the stored state is
                // collapsed already, and writing it the other way moved nothing on
                // screen (review 2026-12-12; guard tabs-menu-scope-twisty.spec.js).
                const scope0 = header.closest(".wv-winscope");
                const screenOnly = !!(scope0 && scope0.getAttribute("data-wv-filter-open") === "true");
                if (!screenOnly) p._wvTabsMenuToggleWindowCollapse(collapseKey);
                const collapsed = screenOnly ? !scope0.classList.contains("wv-win-collapsed") : p._wvTabsMenuIsWindowCollapsed(collapseKey);
                // Toggle the collapse class on the window wrapper IN PLACE (the CSS
                // `.wv-winscope.wv-win-collapsed > :not(:first-child)` hides the rows)
                // rather than a full panel.refreshList() rebuild — a rebuild recreates
                // every scroll container and so loses the session box's internal scroll
                // position, jumping it to the top. In-place toggle keeps all scrolls.
                const winWrap = header.closest(".wv-winscope");
                if (winWrap) {
                    // Keep the CLICKED header visually fixed so collapsing doesn't
                    // shift the scroll: find the nearest scrollable ancestor (the
                    // session box `.wv-sess-body` or the list itself) and adjust its
                    // scrollTop by the header's on-screen movement after the rows
                    // hide/show.
                    let sc: any = winWrap.parentElement;
                    try {
                        const view = doc.defaultView;
                        while (sc) {
                            const cs = view.getComputedStyle(sc);
                            if (/(auto|scroll)/.test(cs.overflowY) && sc.scrollHeight > sc.clientHeight) break;
                            sc = sc.parentElement;
                        }
                    } catch (er) { sc = null; }
                    const beforeTop = header.getBoundingClientRect().top;
                    winWrap.classList.toggle("wv-win-collapsed", collapsed);
                    try { tw.textContent = collapsed ? "▸" : "▾"; } catch (er) {}
                    // Re-anchor the header to its pre-collapse screen position. Apply
                    // now AND on the next frame — the height-fit/reflow pass runs async
                    // and would otherwise drift the header after this handler returns.
                    if (sc) {
                        const reanchor = () => { try { sc.scrollTop += header.getBoundingClientRect().top - beforeTop; } catch (er) {} };
                        reanchor();
                        try { const v = doc.defaultView; if (v && v.requestAnimationFrame) v.requestAnimationFrame(reanchor); } catch (er) {}
                    }
                } else {
                    // No wrapper found (unexpected) → fall back to the full rebuild.
                    try { if (typeof panel.refreshList === "function") panel.refreshList(); else p._wvRegroupTabsMenu(panel); }
                    catch (er) { try { p._wvRegroupTabsMenu(panel); } catch (e2) {} }
                }
            });
        }
        // Right-click a window header → context menu with a Rename option. Reader
        // windows are included too (session-level title via the per-window cache;
        // they aren't index-keyed so it doesn't persist across restart, which
        // matches reader windows being session-ephemeral).
        if (winRef && (iconType === "anchor" || iconType === "main" || iconType === "reader")) {
            header.style.setProperty("pointer-events", "auto", "important");
            header.addEventListener("contextmenu", (e: any) => {
                e.preventDefault(); e.stopPropagation();
                const p: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                if (p) p._wvWindowHeaderContext(winRef, panel, e);
            });
        }
        return header;
    }

    /** The icon class of a main window's library tab (reflects its selected
     *  library — icon-library / icon-library-group / icon-feed / a collection).
     *  Stripped of tab-only classes so it can be reused as a plain icon. */
    _wvAnchorLibIconClass(win: any) {
        try {
            const d = win && win.document;
            const lt = d && d.querySelector('.tab[data-id="zotero-pane"] .tab-icon');
            if (lt) return String(lt.className).replace(/\b(tab-icon|selected)\b/g, "").replace(/\s+/g, " ").trim();
        } catch (e) {}
        return "";
    }

    /** One native-styled tab row. `tb` = { item, title, onClick }; `marker` is a
     *  cleanup class. Shared by the all-windows list AND the expanded-session
     *  view so both share the same design. */
    _wvTabsMenuTabRow(doc: any, tb: any, panel: any, marker: string) {
        const row = doc.createElement("div");
        row.className = "row " + (marker || "") + (tb.selected ? " selected" : "");
        row.style.cursor = "pointer";
        // Stamp the row's library + item type so the funnel filters can hide/show it
        // across ALL windows (these Weavero rows have no Zotero_Tabs id to look up).
        try { if (tb.item && tb.item.libraryID != null) row.setAttribute("data-wv-library", String(tb.item.libraryID)); } catch (e) {}
        try { if (tb.item && tb.item.getItemTypeIconName) row.setAttribute("data-wv-itemtype", tb.item.getItemTypeIconName(true)); } catch (e) {}
        // The row's item, for the tab tooltip's item-type icon (_populateTabTooltip).
        try { if (tb.item && tb.item.id != null) row.setAttribute("data-wv-itemid", String(tb.item.id)); } catch (e) {}
        // A tab whose library is not loaded yet (wvTabsMenuUnloadedRow): the
        // record's library and item id, so it is filtered as a row of its library.
        if (!tb.item && tb.unloaded) {
            row.setAttribute("data-wv-unloaded", "true");
            if (tb.libraryID != null) row.setAttribute("data-wv-library", String(tb.libraryID));
            if (tb.itemID != null) row.setAttribute("data-wv-itemid", String(tb.itemID));
        }
        // A window's library (home) row: the search reads its title alone (Q7).
        if (!tb.item && !tb.unloaded && tb.iconFullClass) row.setAttribute("data-wv-home", "true");
        // A tab with no item (Researchers): the filters and the keys find it by this (safe140, 2026-12-22).
        if (tb.itemless) row.setAttribute("data-wv-itemless", "true");
        // A saved tab whose document is not found: said in its title, nothing to open.
        if (tb.missing) { row.setAttribute("data-wv-missing", "true"); row.style.cursor = "default"; }
        // Full title as a tooltip so an ellipsised row reveals its full name on
        // hover — same as the tab header.
        try { if (tb.title) row.setAttribute("title", tb.title); } catch (e) {}
        // Drag-source identity: a row that maps to a real tab (not a library home
        // row) becomes draggable so it can be moved to a group / another window.
        try {
            if (tb.win && tb.tabId != null) {
                (row as any)._wvSrcWin = tb.win;
                (row as any)._wvSrcTabId = tb.tabId;
                (row as any)._wvSrcIsReader = !!tb.isReader;
                if (tb.itemID != null) (row as any)._wvSrcItemID = tb.itemID;
                row.setAttribute("draggable", "true");
            }
        } catch (e) {}
        const title = doc.createElement("div");
        title.setAttribute("flex", "1");
        title.className = "zotero-tabs-menu-entry title";
        const span = doc.createElement("span");
        if (tb.iconFullClass) {
            span.className = tb.iconFullClass;   // a library-tab row (no item) — its own icon
        } else {
            span.className = "icon icon-css tab-icon icon-item-type";
            // Not loaded: the document icon, as Weavero's itemless rows.
            try { span.setAttribute("data-item-type", tb.item ? tb.item.getItemTypeIconName(true) : (tb.iconType || "document")); } catch (e) {}
        }
        title.appendChild(span);
        // Group-library badge when Sort-by-Library is off (no library headers to
        // group these rows) — matches the native current-window rows.
        try {
            if (this._tabsMenuGroupByLibrary === false && tb.item) {
                const lib = Zotero.Libraries.get(tb.item.libraryID);
                if (lib && lib.libraryType === "group") {
                    span.style.position = "relative";
                    span.appendChild(this._wvGroupLibBadgeSvg(doc));
                }
            }
        } catch (e) {}
        const label = doc.createElement("label");
        label.textContent = tb.title || "";
        title.appendChild(label);
        row.appendChild(title);
        // Optional ✕ — rows that can be REMOVED (saved-window tabs) get
        // the same hover close affordance as live rows (user request
        // 2026-07-16). The handler does the removal; the row's own click
        // (open) is suppressed.
        if (typeof tb.onClose === "function") {
            const x = doc.createElement("div");
            x.className = "wv-row-close";
            x.textContent = "✕";
            x.setAttribute("title", wvStr("weavero-savedwin-remove-tab"));
            x.addEventListener("click", (ev: any) => {
                try { ev.stopPropagation(); ev.preventDefault(); tb.onClose(); } catch (er) {}
            });
            row.appendChild(x);
        }
        row.addEventListener("click", (e: any) => {
            try {
                e.stopPropagation();
                if (tb.missing) return;
                try { panel.hidePopup(); } catch (er) {}
                if (typeof tb.onClick === "function") tb.onClick();
            } catch (er) {}
        });
        return row;
    }

    /** Annotation-count badge for an item (null when 0), same look as the
     *  native rows' badge. */
    _wvTabsMenuAnnotationBadge(doc: any, item: any) {
        try {
            if (!item || typeof item.getAnnotations !== "function") return null;
            const n = (item.getAnnotations() || []).length;
            if (!n) return null;
            const badge = wvHtmlEl(doc, "span", "wv-tabs-menu-anncount");
            badge.title = wvStr("weavero-tabs-annotation-count", { count: n });
            wvHtmlEl(doc, "span", "wv-tabs-menu-anncount-icon", undefined, badge);
            wvHtmlEl(doc, "span", "wv-tabs-menu-anncount-label", String(n), badge);
            return badge;
        } catch (e) { return null; }
    }

    /** Render window sections (label + tabs[{item,title,onClick}]) into the list,
     *  honouring the tabs-menu settings: "Sort by Library" → library sub-headers
     *  nested inside each window; "Show annotation count" → per-row badge.
     *  Shared by the all-windows list AND the expanded-session view, so both look
     *  identical. `marker` = { header, row, lib } cleanup classes. */
    _wvTabsMenuRenderSections(doc: any, container: any, panel: any, sections: any[], marker: any, keyPrefix?: string) {
        try { (this as any)._wvEnsureTabSessionStyles(doc); } catch (e) {}   // rail + indent CSS
        const sortByLib = this._tabsMenuGroupByLibrary !== false;
        const showAnn = !!this._tabsMenuShowAnnotationCount;
        const addRow = (parent: any, tb: any) => {
            const row = this._wvTabsMenuTabRow(doc, tb, panel, marker.row);
            if (showAnn) {
                try {
                    const badge = this._wvTabsMenuAnnotationBadge(doc, tb.item);
                    if (badge) row.appendChild(badge);
                } catch (e) {}
            }
            parent.appendChild(row);
        };
        for (const sec of sections) {
            // Each window's content goes in a `.wv-winscope` wrapper → its left
            // rail spans the whole window. No window icon (the rail + label say it).
            const winWrap = doc.createElement("div");
            winWrap.className = "wv-winscope " + (marker.scope || "");
            // Drop-target identity: the window this scope represents.
            (winWrap as any)._wvWin = sec.win;
            (winWrap as any)._wvIsReader = (sec.kind === "reader");
            const collapseKey = keyPrefix ? (keyPrefix + "|" + sec.label) : undefined;
            if (collapseKey && this._wvTabsMenuIsWindowCollapsed(collapseKey)) winWrap.classList.add("wv-win-collapsed");
            winWrap.appendChild(this._wvTabsMenuWindowHeader(doc, sec.label, sec.tabs.length, marker.header, sec.iconType || (sec.kind === "reader" ? "reader" : "main"), sec.anchorIconClass, collapseKey, panel, sec.win));
            // The window's Library (home) tab, shown first — matches the current
            // window's native list, which always leads with "My Library".
            if (sec.libraryTab) { try { addRow(winWrap, sec.libraryTab); } catch (e) {} }
            if (sortByLib) {
                const byLib = new Map<any, any[]>();
                for (const tb of sec.tabs) {
                    // A tab with no item is in no library: under the window's Library row.
                    if (tb.itemless) { addRow(winWrap, tb); continue; }
                    // A not-loaded tab files under its record's library (F4), not "Unnamed library".
                    const lid = (tb.item && tb.item.libraryID != null) ? tb.item.libraryID : (tb.libraryID != null ? tb.libraryID : 0);
                    if (!byLib.has(lid)) byLib.set(lid, []);
                    byLib.get(lid)!.push(tb);
                }
                for (const [lid, tabs] of byLib) {
                    let libName = wvStr("weavero-tabs-library-unnamed"), iconClass = "icon-library";
                    try {
                        const lib = Zotero.Libraries.get(lid);
                        if (lib && lib.name) libName = lib.name;
                        if (lib && lib.libraryType === "group") iconClass = "icon-library-group";
                        else if (lib && lib.libraryType === "feed") iconClass = "icon-feed";
                    } catch (e) {}
                    const libHdr = this._wvTabsMenuWindowHeader(doc, libName, tabs.length, marker.lib, iconClass);
                    libHdr.classList.add("wv-tabsmenu-sublib");
                    winWrap.appendChild(libHdr);
                    for (const tb of tabs) addRow(winWrap, tb);
                }
            } else {
                for (const tb of sec.tabs) addRow(winWrap, tb);
            }
            container.appendChild(winWrap);
        }
    }

    /** Wrap the current window's native content (library headers + tab rows) in a
     *  window scope rail, so the current window reads as one scoped window like
     *  the others. Run after groupByLibrary + the current-session banner. */
    _wvTabsMenuWrapCurrentWindow(panel: any) {
        try {
            const doc = panel.ownerDocument;
            const list = panel._tabsList || panel.querySelector("#zotero-tabs-menu-list");
            if (!list) return;
            let wrap: any = list.querySelector(".wv-winscope-current");
            if (wrap) {
                // Already wrapped this pass — but _groupTabsMenuByLibrary strips
                // every `.wv-tabs-menu-library-header`, and the current-window header
                // shares that class, so a regroup (e.g. applying a filter, which
                // doesn't clear the list) leaves the scope WITHOUT its header.
                // Rebuild just the header in that case; if it's still there, done.
                if (wrap.querySelector(".wv-curwin-header")) return;
            } else {
                // Everything that isn't the banner or an existing scope wrapper is
                // the native current-window content.
                const nodes = [...list.children].filter((n: any) =>
                    !n.classList.contains("wv-cursess-header")
                    && !n.classList.contains("wv-winscope")
                    && !n.classList.contains("wv-sessscope"));
                if (!nodes.length) return;
                wrap = doc.createElement("div");
                wrap.className = "wv-winscope wv-winscope-current";
                list.insertBefore(wrap, nodes[0]);
                for (const n of nodes) wrap.appendChild(n);
                // Drop-target identity.
                (wrap as any)._wvWin = doc.defaultView;
                (wrap as any)._wvIsReader = false;
            }
            // Make the native current-window rows draggable (the library home row is
            // structural — leave it out). Idempotent, so safe on an existing scope.
            try {
                for (const r of wrap.querySelectorAll(".row[data-tab-id]")) {
                    if ((r as any).dataset && wvIsLibraryTabID((r as any).dataset.tabId)) continue;
                    (r as any).setAttribute("draggable", "true");
                }
            } catch (e) {}
            // (Re)build the header at the top of the scope. Label the current window
            // by its STABLE name (custom title, else "Window N" by creation order) —
            // consistent no matter which window the tabs list is opened from.
            // Real tabs only, like every other window's header: the Library row
            // was counted here, so the current window read one higher than the
            // same window seen from another one (survey 2026-10-06).
            const count = [...wrap.querySelectorAll(".row[data-tab-id]")]
                .filter((r: any) => !(r.dataset && wvIsLibraryTabID(r.dataset.tabId))).length;
            const w: any = doc.defaultView;
            // Anchor mark under the same rule as the taskbar / title and the
            // all-windows list (reader windows count too) -- one main window
            // plus a reader window had neither dot nor anchor here
            // (pre-release review 2026-10-05).
            const isAnchor = this._wvAnchorLook(w) === "anchor";
            const collapseKey = "live|current";
            if (this._wvTabsMenuIsWindowCollapsed(collapseKey)) wrap.classList.add("wv-win-collapsed");
            const hdr = this._wvTabsMenuWindowHeader(doc, this._wvWindowName(w), count, "wv-curwin-header", isAnchor ? "anchor" : "main", "", collapseKey, panel, w);
            wrap.insertBefore(hdr, wrap.firstChild);
        } catch (e) { Zotero.debug("[Weavero] _wvTabsMenuWrapCurrentWindow err: " + e); }
    }

    /** Wrap the WHOLE current-session region — the banner, the current window,
     *  the other windows, and the tab-groups section — in one session scope, so
     *  the current session reads as a single tinted block (like an expanded saved
     *  session). All of that belongs to the current session. Runs AFTER the
     *  tab-groups section and BEFORE the saved-sessions list, which stays outside
     *  the scope. Idempotent within a pass; the list is rebuilt each refresh. */
    _wvTabsMenuWrapCurrentSession(panel: any) {
        try {
            const doc = panel.ownerDocument;
            // Main panel → #zotero-tabs-menu-list; reader-window clone → #wv-wtl-list.
            const list = panel._tabsList || panel.querySelector("#zotero-tabs-menu-list") || panel.querySelector("#wv-wtl-list");
            if (!list) return;
            // Sessions off → no session box at all, so the window boxes fill the
            // popup's full height (matches the gated banner/list above & below).
            if (!this._wvGetEnableTabSessions()) return;
            if (list.querySelector(".wv-cursess-scope")) return;   // already wrapped this pass
            const nodes = [...list.children];
            if (!nodes.length) return;
            const wrap = doc.createElement("div");
            wrap.className = "wv-sessscope wv-cursess-scope";
            list.insertBefore(wrap, nodes[0]);
            // The "Current session" banner is the box's title bar (direct child,
            // top); the windows + tab-groups go in the body below — same structure
            // as a saved-session box, so the two read consistently.
            const body = doc.createElement("div");
            body.className = "wv-sess-body";
            for (const n of nodes) {
                if (n.classList && n.classList.contains("wv-cursess-header")) wrap.appendChild(n);
                else body.appendChild(n);
            }
            wrap.appendChild(body);
        } catch (e) { Zotero.debug("[Weavero] _wvTabsMenuWrapCurrentSession err: " + e); }
    }

    /** Is "Also Filter the Tab Bar" ticked (issue #78 Q9: the List all Tabs
     *  gear's checkbox, `weavero.tabsMenuFilterTabBar`, unticked by default,
     *  MJT 2026-12-11 20:42 "Stays closer to Zotero native")? */
    _wvTabsFilterTabBarOn(): boolean {
        if (this._tabsMenuFilterTabBar === undefined) {
            const v = Zotero.Prefs.get("weavero.tabsMenuFilterTabBar");
            this._tabsMenuFilterTabBar = (typeof v === "boolean") ? v : false;
        }
        return this._tabsMenuFilterTabBar === true;
    }

    /** Is "Search All Sessions" ticked (issue #78, MJT 2026-12-11 22:36, ticked
     *  by default 22:38: the gear's checkbox, `weavero.tabsMenuSearchAllSessions`)?
     *  Ticked, the typed search and the funnel's choices cover every stored
     *  session (plan H7, Q2 option 1); unticked, the current session only --
     *  its live windows and tabs, the saved windows and groups (they are not
     *  sessions: a plan choice). */
    _wvTabsSearchAllSessionsOn(): boolean {
        if (this._tabsMenuSearchAllSessions === undefined) {
            const v = Zotero.Prefs.get("weavero.tabsMenuSearchAllSessions");
            this._tabsMenuSearchAllSessions = (typeof v === "boolean") ? v : true;
        }
        return this._tabsMenuSearchAllSessions !== false;
    }

    /** Is "Search Saved Windows and Groups" ticked (issue #78, MJT 2026-12-12
     *  03:14 "Add an option to include or exclude the saved saved tabs", 03:15
     *  "One box for both": the gear's checkbox, `weavero.tabsMenuSearchSaved`,
     *  ticked by default)? Unticked, under a filter the saved windows and the
     *  saved tab groups are neither drawn nor matched (_wvTmScopes); with no
     *  filter the list is unchanged. */
    _wvTabsSearchSavedOn(): boolean {
        if (this._tabsMenuSearchSaved === undefined) {
            const v = Zotero.Prefs.get("weavero.tabsMenuSearchSaved");
            this._tabsMenuSearchSaved = (typeof v === "boolean") ? v : true;
        }
        return this._tabsMenuSearchSaved !== false;
    }

    /** Does a live tab pass the funnel's choices -- file type, library, tags?
     *  The list's own row rules, so Zotero's drawn list leaves out exactly the
     *  tabs whose rows the list hides (the tab bar adds the old file-type rule
     *  on top, `_applyTabBarFilter`): a library tab always
     *  passes; a tab without a kind (no item, an item not loaded) passes the
     *  file type and the library, as its row does; a tab without an item
     *  carries no tag (Q17); an item the index has not read yet is kept (F4).
     *  `index`: the panel's, needed only while a tag is chosen. */
    _wvTabsFunnelPassesTab(tab: WvTmTabLike, index: WvTmIndex | null): boolean {
        if (!tab || wvIsLibraryTabID(String(tab.id))) return true;
        const itemID = Number(tab.data && tab.data.itemID);
        let libID: number | null = null;
        let item: Zotero.Item | false = false;
        if (itemID > 0) {
            try {
                item = Zotero.Items.get(itemID);
                if (item) libID = item.libraryID;
            }
            catch (e) {}
        }
        if (libID != null && !this._wvTabsLibVisible(libID)) return false;
        if (this._wvTabItemPassesFileTypes(item) === false) return false;
        const tf: WvTtFilter | undefined = this._tabsMenuTagFilter;
        if (wvTtActive(tf)) {
            if (!(itemID > 0)) return wvTtPasses(null, tf);
            if (index) {
                const fields = index.get(itemID);
                return wvTtPasses(fields ? new Set(wvTmTagNames(fields)) : undefined, tf);
            }
        }
        return true;
    }

    /** Build (or update) a stylesheet that hides from the main window's tab
     *  bar the tabs the funnel's choices leave out -- file type, library and
     *  tags, in the flat and the grouped list alike (issue #78 Q9 option 4,
     *  MJT 2026-12-11 20:37) -- only while "Also Filter the Tab Bar" is
     *  ticked; unticked, the funnel filters the list only, as Zotero's, and
     *  the sheet goes. The typed search never touches the bar. Persists
     *  across React re-renders since it's CSS, not a DOM attribute. Library
     *  tabs (`wvIsLibraryTabID`: Zotero 9/10's fixed one, any of Zotero 11's)
     *  are never hidden -- a library tab switches between libraries in the
     *  first place. Under a file-type choice the bar keeps its old rule: a
     *  tab without a kind -- the Researchers tab, an item not loaded -- is
     *  hidden (`_tabPassesFileTypeFilter`; MJT 2026-12-12 03:13, "Hide them
     *  (old rule)"), while the list keeps its row. Under the tags alone an
     *  item not read yet is kept (F4). */
    _applyTabBarFilter(win, panel?: Element | null) {
        if (!win) return;
        const doc = win.document;
        if (!doc) return;
        const Zotero_Tabs = win.Zotero_Tabs;
        if (!Zotero_Tabs || !Array.isArray(Zotero_Tabs._tabs)) return;

        const hiddenIds: string[] = [];
        if (this._wvTabsFilterTabBarOn() && this._wvTabsFilterAnyActive()) {
            const index: WvTmIndex | null = wvTtActive(this._tabsMenuTagFilter) ? (panel ? this._wvTmPanelIndex(panel) : this._wvTmLooseIndex()) : null;
            for (const tab of Zotero_Tabs._tabs) {
                if (!tab || wvIsLibraryTabID(tab.id)) continue;
                if (!this._wvTabsFunnelPassesTab(tab, index) || !this._tabPassesFileTypeFilter(win, tab.id)) hiddenIds.push(tab.id);
            }
        }

        // What the tabs selected together never hold (tab-groups.ts _wvTabSelSync).
        win._wvTabBarHiddenIDs = new Set(hiddenIds);
        if (hiddenIds.length) this._wvTabMultiSelSync(win);

        let style = doc.getElementById("wv-tab-bar-filter-style");
        if (!hiddenIds.length) {
            if (style) style.remove();
            return;
        }
        if (!style) {
            style = wvHtmlEl(doc, "style");
            style.id = "wv-tab-bar-filter-style";
            (doc.head || doc.documentElement).appendChild(style);
        }
        // CSS.escape ensures arbitrary tab ids embed safely in the
        // selector. `display: none` removes the slot too so the
        // remaining tabs reflow flush — no gap left behind.
        const sel = hiddenIds
            .map(id => `#tab-bar-container .tab[data-id="${
                win.CSS && win.CSS.escape ? win.CSS.escape(id) : id}"]`)
            .join(",\n");
        const css = sel + " { display: none !important; }";
        if (style.textContent !== css) style.textContent = css;
    }

    /** The bar's filter after the bar itself changed: a tab opened while the funnel hides others
     *  takes the choices too, at once -- the sheet names the hidden tabs, and until 2026-12-22 it was
     *  written at a draw of the List all Tabs list only, so a new tab stayed in the bar until then
     *  (guard tabs-bar-filter-follows.spec.js). From the tab bar's observer, before the paint; the
     *  sheet stands in the head, outside what it observes. Nothing to do with no choice on and no
     *  sheet. An open list keeps its own index; a closed one gets none (_wvTmPanelIndex goes with
     *  its hiding). */
    _wvTabBarFilterFollow(win) {
        const doc = win && win.document;
        if (!doc) return;
        if (!(this._wvTabsFilterTabBarOn() && this._wvTabsFilterAnyActive()) && !doc.getElementById("wv-tab-bar-filter-style")) return;
        const panel = doc.getElementById("zotero-tabs-menu-panel");
        this._applyTabBarFilter(win, panel && panel.state === "open" ? panel : null);
    }

    /** Apply a light tint to tabs whose item lives in a group library
     *  (matching the colour of Zotero's `library-group` icon, #59ADC4)
     *  and bind a custom tooltip to those tabs that renders the
     *  library icon + name (Zotero's plain `title` tooltip can't show
     *  an icon). Sets up a MutationObserver so the decoration
     *  survives React re-renders and tab open/close. Background
     *  colour is delivered via a per-window stylesheet keyed by
     *  `data-id` (React would wipe any class we added on the tab
     *  node itself).
     *
     *  IMPORTANT — Mozilla's `tooltip="..."` attribute resolves only
     *  on XUL ancestors; setting it on an HTML `<div>` is silently
     *  ignored, so the window-level `tooltip="html-tooltip"` wins.
     *  We therefore install the attribute on the closest XUL parent
     *  of the tab strip (`#zotero-title-bar`) and let the
     *  popupshowing handler decide per-trigger whether to render
     *  the rich library card or fall back to plain-title behavior. */
    _setupTabBarLibraryDecoration(win) {
        if (!win) return;
        const doc = win.document;
        if (!doc) return;
        const container = doc.getElementById("tab-bar-container");
        if (!container) {
            // Tab bar mounts asynchronously — retry shortly.
            win.setTimeout(
                () => this._setupTabBarLibraryDecoration(win), 1000);
            return;
        }

        // Custom XUL tooltip — populated dynamically each time it
        // shows from the trigger tab. Lives in the popupset so it
        // doesn't get reflowed with the rest of the document.
        if (!doc.getElementById("wv-tab-library-tooltip")) {
            const tooltip = doc.createXULElement("tooltip");
            tooltip.id = "wv-tab-library-tooltip";
            tooltip.addEventListener("popupshowing", (e) => {
                try {
                    const ok = this._populateTabTooltip(win, tooltip);
                    if (!ok) e.preventDefault();
                }
                catch (err) {
                    Zotero.debug("[Weavero] tooltip err: " + err);
                    e.preventDefault();
                }
            });
            let popupset = doc.querySelector("popupset");
            if (!popupset) {
                popupset = doc.createXULElement("popupset");
                doc.documentElement.appendChild(popupset);
            }
            popupset.appendChild(tooltip);
        }
        // Re-route tooltip resolution for the entire tab strip to our
        // custom tooltip. The handler dispatches on the trigger (group
        // library → rich card; everything else → plain title via the
        // `label` attribute, mirroring Zotero's html-tooltip behavior).
        const titleBar = doc.getElementById("zotero-title-bar");
        if (titleBar) {
            titleBar.setAttribute("tooltip", "wv-tab-library-tooltip");
        }
        // Initial tint pass; the wiring's observer (_setupTabBarWiring)
        // keeps it fresh while the glyph pref is on.
        try { this._decorateTabBar(win); } catch (e) {}
    }

    /** Structural tab-bar wiring for one main window: pinned tabs, tab
     *  groups, drops onto the strip, Ctrl/Shift+click multi-select, and the
     *  mutation observer that re-applies pins/groups (and the glyph
     *  decoration while that pref is on) after every React re-render.
     *  Independent of the group-library glyph (survey 2026-10-06 #15; it
     *  used to live inside _setupTabBarLibraryDecoration). Torn down by
     *  _teardownTabBarWiring. */
    _setupTabBarWiring(win) {
        if (!win) return;
        const doc = win.document;
        if (!doc) return;
        const container = doc.getElementById("tab-bar-container");
        if (!container) {
            // Tab bar mounts asynchronously — retry shortly.
            win.setTimeout(() => this._setupTabBarWiring(win), 1000);
            return;
        }

        // Inject the static stylesheet for pinned tabs (icon-only width,
        // hidden title + close). Lives in the chrome window's head so it
        // applies to React-rendered .tab nodes the moment our observer
        // adds the wv-pinned-tab class.
        try { this._ensurePinnedTabStyles(doc); } catch (e) {}
        try { this._ensureTabGroupStyles(doc); } catch (e) {}
        // Wire drag listeners on the tab-bar container so dragging a
        // regular tab into the pinned region pins it (and vice-versa).
        try { this._wireTabBarDrag(win); } catch (e) {}
        // Drop a library item onto the tab bar → open its best attachment.
        try { this._wvWireItemDropOnTabBar(win); } catch (e) {}
        // Tab-group DnD: pointer tracking + group-chip drops.
        try { this._wvWireTabGroupDnD(win); } catch (e) {}
        // Whole-window group-drop acceptance (a chip released over the window
        // BODY still means "move the group here" — see tab-groups.ts).
        try { (this as any)._wvWireTabGroupWindowDnD(win, false); } catch (e) {}
        // Ctrl/Shift+click multi-selection (for group commands on several tabs).
        try { (this as any)._wvWireTabMultiSel(win); } catch (e) {}

        // Initial pass before we attach the observer so the user
        // sees pin state immediately on plugin install / Zotero open.
        try { this._applyPinnedTabs(win); } catch (e) {}
        try { this._applyTabGroups(win); } catch (e) {}

        if (win._wvTabBarDecoMo) {
            try { win._wvTabBarDecoMo.disconnect(); } catch (e) {}
        }
        const mo = new win.MutationObserver((records) => {
            // Ignore batches caused entirely by OUR pinned-mirror container —
            // reacting to our own writes is how the mirror sync once looped
            // the whole observer→apply→mutate cycle forever.
            try {
                if (records && records.length) {
                    let allOurs = true;
                    for (const r of records) {
                        const t: any = r.target;
                        if (!t || !(t.closest ? t.closest("#wv-pinned-mirrors") : null)) { allOurs = false; break; }
                    }
                    if (allOurs) return;
                }
            } catch (e) {}
            // The glyph decoration rides the same observer, under its own pref.
            try { if (this._getEnableGroupLibraryGlyph()) this._decorateTabBar(win); } catch (e) {}
            try { this._applyPinnedTabs(win); } catch (e) {}
            try { this._applyTabGroups(win); } catch (e) {}
            try { this._wvTabBarFilterFollow(win); } catch (e) {}
            // A split's two tabs drawn as a pair (tab-split.ts); its attribute is
            // outside the filter below, so the marking never re-fires this.
            try { (this as any)._wvTabSplitMarkStrip(win); } catch (e) {}
            // Self-heal the Ctrl/Shift+click multi-select wiring: a session
            // switch / window rebuild can drop it (the listeners live on the
            // tab-bar container). Keyed listeners (lib/listen.ts) make this a
            // no-op on a wired container, so re-calling it on every tab-bar
            // mutation is cheap; a rebuilt container gets wired.
            try { (Zotero as any).Weavero.plugin._wvWireTabMultiSel(win); } catch (e) {}
            // Keep the active (tracked) session in sync on tab open/close/reorder/
            // select. Reliable + prompt (the 'tab' Notifier queues add/select, so
            // it's not); debounced in _wvTabSessionTrackingUpdate, and suppressed
            // mid-switch by the _wvTabSessionSwitching guard.
            try { (Zotero as any).Weavero.plugin._wvTabSessionTrackingUpdate(); } catch (e) {}
        });
        mo.observe(container, {
            childList: true,
            subtree: true,
            attributes: true,
            // `data-id` changes when tabs are reordered or replaced.
            // `class` is needed because React rewrites className=cx('tab',
            // {selected, dragging}) on every selection change — that overwrites
            // our `wv-pinned-tab` class, expanding the pinned tab to full
            // width until we re-apply.
            attributeFilter: ["data-id", "class"],
        });
        win._wvTabBarDecoMo = mo;
    }

    // ---- Pinned tabs (Firefox-style icon-only pins, just right of library) -

    /** Read the persisted pin array. Each entry: { libraryID, itemKey }. */
    _pinnedTabsGet() {
        try {
            const raw = Zotero.Prefs.get("weavero.pinnedTabs");
            if (!raw) return [];
            const arr = JSON.parse(String(raw));
            return Array.isArray(arr) ? arr : [];
        } catch (e) { return []; }
    }

    _pinnedTabsSet(arr) {
        wvUnsavedPref(this, "pins", "weavero-unsaved-title-pins", "weavero.pinnedTabs", JSON.stringify(arr || []));
    }

    _pinnedTabsHas(libraryID, itemKey) {
        return this._pinnedTabsGet().some(e => e.libraryID === libraryID && e.itemKey === itemKey);
    }

    _pinnedTabsAdd(libraryID, itemKey) {
        const arr = this._pinnedTabsGet();
        if (arr.some(e => e.libraryID === libraryID && e.itemKey === itemKey)) return;
        arr.push({ libraryID, itemKey });
        this._pinnedTabsSet(arr);
    }

    _pinnedTabsRemove(libraryID, itemKey) {
        const arr = this._pinnedTabsGet().filter(
            e => !(e.libraryID === libraryID && e.itemKey === itemKey));
        this._pinnedTabsSet(arr);
    }

    /** The item tabs whose pin shows their name (MJT 2026-11-21: "Also add a
     *  show name when pinned to any tab: it does not cost much and can give
     *  emphasis when the user wants"), item-keyed as the pins are, in
     *  `weavero.pinnedTabNames` ([{ libraryID, itemKey }]): Zotero saves only
     *  some of a tab's data with the session (tabs.js getState), and the pin
     *  itself may be Zotero's. Kept across an unpin, so a re-pin shows the name
     *  again; the oldest entries go past 200. Library tabs keep their own choice
     *  on the tab (_wvLibTabPinNameSet). */
    _wvPinNamesGet(): any[] {
        try {
            const raw = Zotero.Prefs.get("weavero.pinnedTabNames");
            const arr = raw ? JSON.parse(String(raw)) : [];
            return Array.isArray(arr) ? arr : [];
        } catch (e) { return []; }
    }

    _wvPinNameSet(libraryID: number, itemKey: string, on: boolean) {
        try {
            const arr = this._wvPinNamesGet().filter(
                (e: any) => !(e && e.libraryID === libraryID && e.itemKey === itemKey));
            if (on) arr.push({ libraryID, itemKey });
            while (arr.length > 200) arr.shift();
            wvUnsavedPref(this, "pins", "weavero-unsaved-title-pins", "weavero.pinnedTabNames", JSON.stringify(arr));
        } catch (e) { Zotero.logError(e as Error); }
    }

    /** A library tab's own "Show Tab Name" choice: true, false, or undefined for
     *  none, when the `pinnedLibraryTabName` setting decides. MJT 2026-11-27: on
     *  Zotero 11, with three pinned My Library tabs, the entry on one switched
     *  the setting and so every one of them ("it should act per tab, same as all
     *  the other tabs"). A library tab has no item to key it by (item tabs:
     *  `weavero.pinnedTabNames`) and its id is new at every start but the first
     *  one's ("zotero-pane", tabs.js restoreState.library), so the choice rides
     *  in the tab's own `data`, as Zotero's `data.unpinned` and Weavero's
     *  `data.wvPinned` / `data.wvGroupId` do: Zotero saves a tab's data with the
     *  window (tabs.js getState) and hands it back to the tab it restores, at a
     *  restart and for a closed window reopened; Weavero's named sessions record
     *  it with the window's library tabs (sessions.ts _wvTabSessionLibraryFields).
     *  A move to another window (tabs.js transfer.library: icon, state, unpinned)
     *  does not carry it; a pinned tab cannot move. Guard:
     *  test/pin-name-library-tabs.spec.js. */
    _wvLibTabPinNameOwn(tab: any): boolean | undefined {
        const v = tab && tab.data && tab.data.wvPinName;
        return typeof v === "boolean" ? v : undefined;
    }

    /** Set (true / false) or clear (undefined) library tab `tab`'s own choice;
     *  Zotero's session file is saved again soon, as `Zotero_Tabs.setTabData`
     *  does. */
    _wvLibTabPinNameSet(tab: any, on: boolean | undefined) {
        try {
            if (!tab) return;
            if (typeof on === "boolean") {
                if (!tab.data) tab.data = {};
                if (tab.data.wvPinName === on) return;
                tab.data.wvPinName = on;
            }
            else if (tab.data && "wvPinName" in tab.data) delete tab.data.wvPinName;
            else return;
            try { (Zotero as any).Session.debounceSave(); } catch (e) {}
        } catch (e) { Zotero.debug("[Weavero] _wvLibTabPinNameSet err: " + e); }
    }

    /** Does tab `tab`'s pin show its name? A library tab: its own choice, else
     *  the setting (its default); an item tab: its own choice. */
    _wvTabShowsPinName(tab: any): boolean {
        if (!tab) return false;
        if (wvIsLibraryTabID(tab.id)) {
            const own = this._wvLibTabPinNameOwn(tab);
            return own !== undefined ? own : !!this._wvPref("pinnedLibraryTabName");
        }
        const k = this._tabPinKey(tab);
        return !!k && this._wvPinNamesGet().some((e: any) =>
            e && e.libraryID === k.libraryID && e.itemKey === k.itemKey);
    }

    /** Derive a pin key from a Zotero tab record. Returns `{libraryID,
     *  itemKey}` for tabs bound to a Zotero item (the case we care about —
     *  readers, item info tabs), or null for the library tab / other
     *  non-item-bound tabs. */
    _tabPinKey(tab) {
        if (!tab || !tab.data || !tab.data.itemID) return null;
        try {
            // Its key is known before its library is loaded, when Items.get throws: a
            // group's member would leave the group (review 2026-12-23).
            const it = wvTabItemRef(tab.data.itemID);
            return it ? { libraryID: it.libraryID, itemKey: it.key } : null;
        } catch (e) { return null; }
    }

    /** Tab `tab` is pinned: a library tab by its own flag (a Zotero with its own
     *  windows), else as the last apply published it (the designated pins, one
     *  per pinned item), else by its item key before the first publish. */
    _wvTabIsPinned(win: any, tab: any): boolean {
        if (!tab) return false;
        if (wvLibraryTabPinned(tab)) return true;
        // Where Zotero pins tabs itself, every main-window tab's pin is Zotero's
        // (zotero b08cc35a50: Zotero_Tabs.add sets a boolean `pinned` on each
        // tab record). Weavero's reader-window tabs carry no such field and keep
        // Weavero's own pins below.
        if (typeof tab.pinned === "boolean" && wvZoteroPinsTabs()) return tab.pinned;
        // A library tab pins by its own flag or Zotero's pin only (above): the
        // published set may still list one just unpinned -- a pinned My Library
        // joining a group unpins, and the order pass then kept it first in the
        // group as a "pinned member" (library-tab-zotero-pin.spec.js, 2026-11-10).
        if (String(tab.type || "").startsWith("library")) return false;
        try {
            const set = win && (win as any)._wvPinnedTabIDs;
            if (set instanceof Set) return set.has(tab.id);
            const k = this._tabPinKey(tab);
            return !!(k && this._pinnedTabsHas(k.libraryID, k.itemKey));
        } catch (e) { return false; }
    }

    /** Pin or unpin a library tab (a Zotero with its own windows). Where Zotero
     *  pins library tabs itself, through Zotero (`setPinned`: the end of its
     *  pinned run, unclosable and unmovable until unpinned; MJT 2026-11-10,
     *  "Zotero's own"); else Weavero's flag in `tab.data`, which Zotero saves
     *  with the session. */
    _wvSetLibraryTabPinnedFlag(tab: any, on: boolean) {
        if (!tab || wvIsFixedLibraryTab(tab.id) || !wvIsLibraryTabID(tab.id)) return;
        if (wvZoteroPinsLibraryTabs()) {
            const clearOwn = () => { if (tab.data && "wvPinned" in tab.data) { try { delete tab.data.wvPinned; } catch (e) {} } };
            clearOwn();
            if (!!tab.pinned === !!on) return;
            for (const w of wvMainWins()) {
                const Z: any = w && (w as any).Zotero_Tabs;
                if (Z && Z._tabs && Z._tabs.includes(tab)) { try { Z.setPinned(tab.id, !!on); } catch (e) {} return; }
            }
            return;
        }
        if (on) { if (!tab.data) tab.data = {}; tab.data.wvPinned = true; }
        else if (tab.data) { try { delete tab.data.wvPinned; } catch (e) { tab.data.wvPinned = undefined; } }
    }

    /** Pin Tab / Unpin Tab on a library tab (a Zotero with its own windows,
     *  MJT 2026-11-10: "I just want to be able to pin the My Library tab to first
     *  position if I want to" -- by dragging it there: the pins reorder).
     *  Pinning puts it at the END of the pinned tabs, as an icon like them,
     *  as Firefox's pinTab and Zotero's own setPinned do; unpinning leaves it
     *  to the order pass, which moves it just right of the remaining pins
     *  (Firefox). */
    _wvSetLibraryTabPinned(win: any, tabID: any, on: boolean) {
        try {
            const Z: any = win && win.Zotero_Tabs;
            const tab = Z && Z._tabs.find((t: any) => t && t.id === tabID);
            if (!tab) return;
            this._wvSetLibraryTabPinnedFlag(tab, on);
            // Zotero's own pin places the tab itself (end of its pinned run).
            // Weavero's own: right after the last OTHER pinned tab (MJT
            // 2026-11-11: "In Firefox, pin tab moves it to the end of the
            // pinned tabs. Weavero moves it first." -- first since 2026-11-10).
            // `move` takes the slot in the array before the tab leaves it.
            // Guard: test/library-tab-native.spec.js.
            if (on && !wvZoteroPinsLibraryTabs() && typeof Z.move === "function") {
                let lastPinned = wvFirstMovableIndex(Z) - 1;
                for (let i = 0; i < Z._tabs.length; i++) {
                    const t = Z._tabs[i];
                    if (t && t !== tab && this._wvTabIsPinned(win, t)) lastPinned = i;
                }
                const slot = lastPinned + 1;
                const cur = Z._tabs.indexOf(tab);
                if (cur !== slot) { try { Z.move(tab.id, slot); } catch (e) {} }
            }
            this._applyPinnedTabs(win);
            try { (this as any)._applyTabGroups(win); } catch (e) {}
        } catch (e) { Zotero.debug("[Weavero] _wvSetLibraryTabPinned err: " + e); }
    }

    /** Pin or unpin ANY main-window tab. Where Zotero pins tabs itself
     *  (wvZoteroPinsTabs), through Zotero's own `setPinned`, after dropping any
     *  Weavero record of that pin (the item-keyed store, a library tab's flag) so
     *  the next apply does not hand it back. Elsewhere Weavero's own: a library
     *  tab's flag, an item tab's entry in the item-keyed store (`weavero.pinnedTabs`;
     *  the caller positions it, as _pinTabByCommand does). Returns whether the
     *  tab's pin is now `on`. */
    _wvSetTabPinned(win: any, tab: any, on: boolean): boolean {
        try {
            if (!tab) return false;
            if (wvIsLibraryTabID(tab.id)) {
                if (wvIsFixedLibraryTab(tab.id)) return false;
                this._wvSetLibraryTabPinnedFlag(tab, on);
                return wvLibraryTabPinned(tab) === !!on;
            }
            const k = this._tabPinKey(tab);
            if (wvZoteroPinsTabs()) {
                if (k && this._pinnedTabsHas(k.libraryID, k.itemKey)) this._pinnedTabsRemove(k.libraryID, k.itemKey);
                if (!!tab.pinned === !!on) return true;
                for (const w of [win, ...wvMainWins()]) {
                    const Z: any = w && (w as any).Zotero_Tabs;
                    if (Z && Z._tabs && Z._tabs.includes(tab)) { try { Z.setPinned(tab.id, !!on); } catch (e) {} break; }
                }
                return !!tab.pinned === !!on;
            }
            if (!k) return false;
            if (on) this._pinnedTabsAdd(k.libraryID, k.itemKey);
            else this._pinnedTabsRemove(k.libraryID, k.itemKey);
            return true;
        } catch (e) { Zotero.debug("[Weavero] _wvSetTabPinned err: " + e); return false; }
    }

    /** The pin pass met a tab whose item gives no key (`_tabPinKey`): not known to
     *  Zotero yet, or deleted. Load it, and pass again in the windows that asked
     *  once it is there. A deleted item stays on the list, so it is asked for once:
     *  the pass ran again whatever the load brought, without end for a tab whose
     *  item is gone (review 2026-12-27; guard pin-gone-item.spec.js). */
    _wvPinAskItem(win: Window, iid: number | undefined) {
        if (!iid) return;
        const self = this as unknown as { _wvPinAsked?: Map<number, Set<Window>> };
        const asked = self._wvPinAsked || (self._wvPinAsked = new Map());
        const waiting = asked.get(iid);
        if (waiting) { if (waiting.size) waiting.add(win); return; }
        const wins = new Set<Window>([win]);
        asked.set(iid, wins);
        Zotero.Items.getAsync(iid).then((item) => {
            const again = [...wins];
            wins.clear();
            if (!item) return;
            asked.delete(iid);
            for (const w of again) if (!w.closed) this._applyPinnedTabs(w);
        }).catch((e) => { asked.delete(iid); Zotero.logError(e); });
    }

    /** Reconcile the tab strip with the persisted pin list. THIS RUNS ON
     *  EVERY TAB-BAR MUTATION (the observer above), so it MUST NOT force
     *  positions — Zotero's tab order is the source of truth for ordering
     *  (otherwise a user drag would be reverted on the next render).
     *
     *  Behaviour:
     *    1. Drop pin entries whose underlying item is gone (auto-unpin).
     *    2. Re-sync the pref's order to Zotero's current order of pinned
     *       open tabs, so drag-reorder persists across sessions.
     *    3. Mark each open pinned tab's DOM node with `wv-pinned-tab`;
     *       strip it from anything no longer pinned.
     *  Idempotent: only writes pref / mutates DOM when something actually
     *  changed. Initial PIN POSITIONING (placing a newly-pinned tab last
     *  among pins) is done in the menu's onCommand handler instead — see
     *  `_pinTabByCommand`. */
    _applyPinnedTabs(win) {
        if ((this as any)._wvDestroyed) return;   // plugin torn down — never re-apply
        try {
            if (!win || !win.document) return;
            const doc = win.document;
            const Z_Tabs: any = (win as any).Zotero_Tabs;
            if (!Z_Tabs || !Z_Tabs._tabs) return;
            // Zotero pins any tab itself (b08cc35a50): its pins are the pins.
            if (wvZoteroPinsTabs()) { this._wvApplyZoteroPins(win); return; }
            const pinPref = this._pinnedTabsGet();
            // Library tabs pinned by their own flag (a Zotero with its own
            // windows). Pinned like the rest: ordered among the pins like any,
            // drawn as icons like every pin (MJT 2026-11-10: "The pinned library
            // tab does not have the same size as the others").
            // A library tab pinned with Weavero's own flag (1.0.3 on 11.0-beta.4)
            // where Zotero now pins library tabs itself: hand the pin to Zotero
            // once, so it is Zotero's from then on (and the flag goes).
            if (wvZoteroPinsLibraryTabs()) {
                for (const t of Z_Tabs._tabs.slice()) {
                    if (t && t.data && t.data.wvPinned && wvIsLibraryTabID(t.id)) this._wvSetLibraryTabPinnedFlag(t, true);
                }
            }
            const libPinIDs = new Set<string>();
            for (const t of Z_Tabs._tabs) { if (wvLibraryTabPinned(t)) libPinIDs.add(t.id); }
            if (!pinPref.length && !libPinIDs.size) {
                // Publish the (empty) designated-pin set too: the stabilizer
                // reads it, and a stale set from the last apply kept treating
                // the just-unpinned follower of a two-pin drag as a loose pin,
                // pulling it back into the pin cluster (2026-10-16).
                (win as any)._wvPinnedTabIDs = new Set<string>();
                // Strip any stale class without scanning the rest.
                for (const node of doc.querySelectorAll("#tab-bar-container .tab.wv-pinned-tab")) {
                    node.classList.remove("wv-pinned-tab");
                }
                for (const node of doc.querySelectorAll("#tab-bar-container .tab[data-wv-pin-mirrored]")) {
                    node.removeAttribute("data-wv-pin-mirrored");
                }
                try { const mc = doc.getElementById("wv-pinned-mirrors"); if (mc) mc.remove(); } catch (e) {}
                return;
            }
            const pinKeySet = new Set<string>();
            for (const p of pinPref) pinKeySet.add(p.libraryID + ":" + p.itemKey);

            // Walk Zotero's tabs in order; for each pinned-by-pref tab,
            // record its identity AND its tab.id. The resulting list IS the
            // display order — what we want the pref to reflect.
            const pinnedOpenInOrder: Array<{ libraryID: number, itemKey: string, tabID: string }> = [];
            const pinnedTabIDs = new Set<string>();
            const stickyByTabID = new Map<string, number>();
            // LIVE groups only: a stale stamp (its group deleted or parked while
            // the tab stayed open) must not keep a pin out of the mirror cluster
            // -- it rendered as a lone real tab beside the mirrors (2026-10-15).
            const liveGroupIds: Set<string> | null = (typeof (this as any)._wvTabGroupLiveIds === "function")
                ? (this as any)._wvTabGroupLiveIds() : null;
            const liveStamp = (tab: any) => {
                const s = (this as any)._wvTabGroupStamp(tab);
                return s && liveGroupIds ? (liveGroupIds.has(s) ? s : null) : s;
            };
            for (let i = wvFirstDocTab(Z_Tabs._tabs); i < Z_Tabs._tabs.length; i++) {
                const tab = Z_Tabs._tabs[i];
                if (!tab) continue;
                if (libPinIDs.has(tab.id)) {
                    pinnedTabIDs.add(tab.id);
                    if (!liveStamp(tab)) stickyByTabID.set(tab.id, stickyByTabID.size);
                    continue;
                }
                const k = this._tabPinKey(tab);
                if (!k) {
                    this._wvPinAskItem(win, tab.data && tab.data.itemID);
                    continue;
                }
                const kk = k.libraryID + ":" + k.itemKey;
                if (!pinKeySet.has(kk)) continue;
                // ONE visual pin per pinned ITEM: pins are item-keyed, so with
                // duplicate tabs of the same item open every copy matched —
                // one pin became N pref entries + N icon mirrors that wrapped
                // into a second icon row under the bar (2026-07-04). Only the
                // FIRST (leftmost) copy renders as the pinned icon tab; the
                // other duplicates stay normal tabs.
                if (pinnedOpenInOrder.some(p => p.libraryID + ":" + p.itemKey === kk)) continue;
                pinnedOpenInOrder.push({ libraryID: k.libraryID, itemKey: k.itemKey, tabID: tab.id });
                pinnedTabIDs.add(tab.id);
                // LOOSE pinned (no group stamp) → mirrored into the native
                // .pinned-tabs container (left of the scroll arrows, Firefox
                // layout) so it never scrolls out; grouped pinned tabs scroll
                // with their group. Order = tab order.
                if (!liveStamp(tab)) {
                    stickyByTabID.set(tab.id, stickyByTabID.size);
                }
            }
            // Publish the DESIGNATED pin tabs (one per pinned item) so other
            // surfaces (tabs-menu pin glyphs) can mark only these — the pin
            // store is item-keyed, and key-matching marked every duplicate
            // copy of a pinned item as pinned ("why do I see so many pinned
            // tabs when there are only 2?", 2026-07-04). Pinned library tabs too.
            (win as any)._wvPinnedTabIDs = pinnedTabIDs;

            // Rebuild the pref array: pinned tabs that are OPEN go first
            // (in Zotero's current order — captures drag-reorder), then
            // pinned items with no open tab keep their relative order from
            // the previous pref (won't visibly affect anything until the
            // user re-opens them). Stale pins (item gone) are dropped.
            const openSet = new Set<string>();
            for (const p of pinnedOpenInOrder) openSet.add(p.libraryID + ":" + p.itemKey);
            // itemIDs of ALL open tabs in EVERY main window (the pin store is
            // global, this apply is per-window — pruning against only THIS
            // window's tabs silently forgot pins living in the others). Also
            // catches tabs whose item isn't cached yet on restart.
            const openTabItemIDs = new Set<number>();
            try {
                const allWins = wvMainWins();
                for (const w2 of allWins) {
                    const tabs2 = (w2 as any).Zotero_Tabs && (w2 as any).Zotero_Tabs._tabs;
                    if (!tabs2) continue;
                    for (let i = wvFirstDocTab(tabs2); i < tabs2.length; i++) {
                        const iid = tabs2[i] && tabs2[i].data && tabs2[i].data.itemID;
                        if (iid != null) openTabItemIDs.add(iid);
                    }
                }
            } catch (e) {}
            const quitting = !!(this as any)._wvQuitting;
            // While the startup restore is still in flight, item lookups can
            // miss (group libraries load late) and tabs aren't all back yet —
            // pruning then silently forgets pins (a group-library pin was lost
            // on every restart). Keep everything until the guard lifts.
            // A session switch protects its pins the same way while its tabs come
            // back (sessions.ts _wvTabSessionPinsTake).
            // So are the tabs of windows a start could not read (_wvWindowStoreRead).
            const restoring = !!(this as any)._wvTabGroupRestoreGuard || !!(this as unknown as WvWindowStoreHold)._wvWindowStoreUnread
                || !!(this as any)._wvTabSessionHold;
            const newPref: Array<{ libraryID: number, itemKey: string }> = pinnedOpenInOrder
                .map(p => ({ libraryID: p.libraryID, itemKey: p.itemKey }));
            const carried = new Set<string>();   // belt: a stored dupe never survives a rebuild
            for (const p of pinPref) {
                if (openSet.has(p.libraryID + ":" + p.itemKey)) continue;
                if (carried.has(p.libraryID + ":" + p.itemKey)) continue;
                carried.add(p.libraryID + ":" + p.itemKey);
                // A pin with no MATCHED open tab. DROP it (Zotero-like: a closed
                // pinned tab is forgotten, no ghost entries) UNLESS a tab for the
                // item is still open but its item isn't cached yet (restart), or
                // we're quitting (keep so it restores pinned next launch).
                try {
                    const id = Zotero.Items.getIDFromLibraryAndKey(p.libraryID, p.itemKey);
                    if (!id) { if (restoring) newPref.push(p); continue; }   // unresolvable mid-restore ≠ gone
                    if (quitting || restoring || openTabItemIDs.has(id)) newPref.push(p);
                } catch (e) {}
            }
            // Persist only if the array changed (order or content).
            if (JSON.stringify(newPref) !== JSON.stringify(pinPref)) {
                this._pinnedTabsSet(newPref);
            }

            // Apply / strip the wv-pinned-tab class on DOM nodes. React rewrites
            // className on every selection change (cx('tab', {selected,
            // dragging})), so the MutationObserver fires `class` mutations
            // and this re-adds the class immediately after each clobber.
            const nodes = doc.querySelectorAll("#tab-bar-container .tab[data-id]");
            for (const node of nodes) {
                const id = node.getAttribute("data-id");
                if (pinnedTabIDs.has(id)) {
                    if (!node.classList.contains("wv-pinned-tab")) {
                        node.classList.add("wv-pinned-tab");
                    }
                }
                else if (node.classList.contains("wv-pinned-tab")) {
                    node.classList.remove("wv-pinned-tab");
                }
                // Mirror stamp for loose pinned tabs: hides the real tab in
                // the scroller (the mirror in .pinned-tabs represents it).
                const si = stickyByTabID.get(id as any);
                if (si != null) {
                    if (!node.hasAttribute("data-wv-pin-mirrored")) node.setAttribute("data-wv-pin-mirrored", "1");
                }
                else if (node.hasAttribute("data-wv-pin-mirrored")) {
                    node.removeAttribute("data-wv-pin-mirrored");
                }
            }
            // Render/refresh the mirror buttons in the native .pinned-tabs
            // container (one per loose pinned tab, in tab order).
            try { (this as any)._wvSyncPinnedMirrors(win, [...stickyByTabID.keys()]); } catch (e) {}
            // Enforce the canonical order (loose-pinned tabs cluster at the far
            // left; group/pin-first handled together). _applyTabGroups also does
            // this, but it returns early when there are no groups — so a pin with
            // no groups present would otherwise never re-cluster. Cheap no-op
            // when already ordered; skipped during restore + native drag + a
            // re-entrant stabilize.
            try {
                if (!(this as any)._wvTabGroupRestoreGuard && !(this as any)._wvStabilizing
                        && win._wvTabGroupDragTabID == null) {
                    (this as any)._wvStabilizing = true;
                    try { (this as any)._wvTabGroupStabilize(win); } catch (e) {}
                    (this as any)._wvStabilizing = false;
                }
            } catch (e) {}
        } catch (e) { Zotero.debug("[Weavero] _applyPinnedTabs err: " + e); }
    }

    /** `_applyPinnedTabs` where Zotero pins tabs itself (wvZoteroPinsTabs; zotero
     *  b08cc35a50, the 11.0 beta after beta.4). Zotero's pins ARE the pins: they
     *  sit at the start of Zotero's order, stay in their window and can't be
     *  closed by the user (Zotero blocks them through `tab.pinned`). Weavero
     *  keeps its look -- each pin drawn as an icon in Zotero's pinned row (the
     *  real tab hidden), MJT 2026-11-10 "The pinned library tab does not have the
     *  same size as the others" -- and hands over what it pinned itself:
     *    - a library tab's 1.0.3 flag (`data.wvPinned`) and an open tab of an
     *      item in Weavero's store (`weavero.pinnedTabs`, 1.0.4 and before; also
     *      what a session switch, a stored window or a transfer still records
     *      there) become Zotero's pin, once, and leave Weavero's records;
     *    - a pinned tab in a Weavero tab group leaves the group (Firefox's
     *      pinTab moves the tab out of its group into the pinned container).
     *  Store entries for items not open in this window stay: another main
     *  window, or a Weavero reader window (Weavero's own pins), may hold them.
     *  Runs on every tab-bar mutation: idempotent, writes only on change. */
    _wvApplyZoteroPins(win: any) {
        try {
            const doc = win.document;
            const Z: any = win.Zotero_Tabs;
            for (const t of Z._tabs.slice()) {
                if (t && t.data && t.data.wvPinned && wvIsLibraryTabID(t.id)) this._wvSetLibraryTabPinnedFlag(t, true);
            }
            const pref = this._pinnedTabsGet();
            if (pref.length) {
                const want = new Set<string>(pref.map((p: any) => p.libraryID + ":" + p.itemKey));
                const seen = new Set<string>();
                const handed = new Set<string>();
                for (const t of Z._tabs.slice()) {
                    if (!t || wvIsLibraryTabID(t.id)) continue;
                    const k = this._tabPinKey(t);
                    if (!k) {
                        this._wvPinAskItem(win, t.data && t.data.itemID);
                        continue;
                    }
                    const kk = k.libraryID + ":" + k.itemKey;
                    // One pin per pinned item: the first open copy (as before).
                    if (!want.has(kk) || seen.has(kk)) continue;
                    seen.add(kk);
                    if (!t.pinned) { try { Z.setPinned(t.id, true); } catch (e) {} }
                    if (t.pinned) handed.add(kk);
                }
                if (handed.size) this._pinnedTabsSet(this._pinnedTabsGet().filter((p: any) => !handed.has(p.libraryID + ":" + p.itemKey)));
            }
            const pinnedIDs = new Set<string>();
            const order: string[] = [];
            for (const t of Z._tabs) {
                if (!t || !t.pinned) continue;
                pinnedIDs.add(t.id);
                order.push(t.id);
                let stamp: any = null;
                try { stamp = (this as any)._wvTabGroupStamp(t); } catch (e) {}
                if (stamp) { try { (this as any)._wvTabGroupStampLeave(t, stamp); } catch (e) {} }
            }
            win._wvPinnedTabIDs = pinnedIDs;
            for (const node of doc.querySelectorAll("#tab-bar-container .tab[data-id]")) {
                const id = node.getAttribute("data-id");
                const on = pinnedIDs.has(id);
                if (on !== node.classList.contains("wv-pinned-tab")) node.classList.toggle("wv-pinned-tab", on);
                if (on !== node.hasAttribute("data-wv-pin-mirrored")) {
                    if (on) node.setAttribute("data-wv-pin-mirrored", "1");
                    else node.removeAttribute("data-wv-pin-mirrored");
                }
            }
            if (order.length) {
                try { (this as any)._wvSyncPinnedMirrors(win, order); } catch (e) {}
            }
            else {
                try { const mc = doc.getElementById("wv-pinned-mirrors"); if (mc) mc.remove(); } catch (e) {}
            }
            if (!(this as any)._wvTabGroupRestoreGuard && !(this as any)._wvStabilizing && win._wvTabGroupDragTabID == null) {
                (this as any)._wvStabilizing = true;
                try { (this as any)._wvTabGroupStabilize(win); } catch (e) {}
                (this as any)._wvStabilizing = false;
            }
        } catch (e) { Zotero.debug("[Weavero] _wvApplyZoteroPins err: " + e); }
    }

    /** Render one mirror button per LOOSE pinned tab inside Zotero's native
     *  `.pinned-tabs` container (left of the scroll arrows — Firefox layout),
     *  while `_applyPinnedTabs` hides the real React tab in the scroller.
     *  Mirrors forward click (select), middle-click (close) and contextmenu
     *  (native tab menu) to the real tab, and are the DRAG SOURCE for it
     *  (reorder among the pins / unpin by dragging out, 2026-10-15). Rebuilt
     *  cheaply on every apply (a handful of nodes). */
    _wvSyncPinnedMirrors(win, tabIDs) {
        try {
            const doc = win && win.document;
            if (!doc) return;
            const pinnedC = doc.querySelector("#tab-bar-container .pinned-tabs");
            if (!pinnedC) return;
            // The current beta nests the actual flex ROW as `.pinned-tabs >
            // .tabs` (the library tab lives there); `.pinned-tabs` itself is
            // display:block, so a sibling div WRAPS under the bar (the "PDF
            // icons below the tab bar" bug, 2026-07-04). Mount the mirrors
            // INSIDE the row when it exists; fall back to the container on
            // older layouts where `.pinned-tabs` was the row itself.
            // Mount host: Zotero's `.pinned-tabs` row when it is actually
            // RENDERED, else the visible strip.
            //
            // The row was the right home in July 2026 (it fixed mirrors
            // dropping below the tab bar). Zotero 10.0.1-beta.1 renders it
            // `display: none` and puts the library tab in the main strip
            // instead -- so mirrors mounted there became invisible, and
            // since the real pinned tab is deliberately hidden in favour
            // of its mirror, the pinned tab disappeared from the tab bar
            // altogether (MJT 2026-08-21). Never assume an upstream
            // container is visible: measure it.
            let rowC: any = pinnedC.querySelector(":scope > .tabs") || pinnedC;
            // A Zotero with its own windows has no pinned tab of its own, so
            // its `.pinned-tabs` row stays empty and hidden -- and the mirrors
            // fell into the scrolling strip, right of the scroll-back arrow,
            // scrolling away with the tabs (MJT 2026-11-10: "The arrow should
            // be on the right side of the pinned tabs. See Firefox"). Firefox
            // keeps pinned tabs in their own #pinned-tabs-container before the
            // scrolling box (tabs.mjs): the mirrors live in Zotero's pinned row,
            // which _ensurePinnedTabStyles shows while it holds them. The loose
            // pins lead Zotero's order there (the order pass), so the row
            // matches it.
            const ownRow = wvNativeWindows() && rowC !== pinnedC;
            if (!ownRow) try {
                const vis = (el: any) => {
                    if (!el) return false;
                    const cs = win.getComputedStyle(el);
                    if (cs.display === "none" || cs.visibility === "hidden") return false;
                    const r = el.getBoundingClientRect();
                    return r.width > 0 || r.height > 0;
                };
                if (!vis(pinnedC) || !vis(rowC)) {
                    const strip = doc.querySelector("#tab-bar-container .tabs-wrapper .tabs");
                    if (strip) rowC = strip;
                }
            } catch (e) {}
            let cont = doc.getElementById("wv-pinned-mirrors");
            if (!tabIDs || !tabIDs.length) { if (cont) cont.remove(); return; }
            // In the main strip the mirrors belong just right of the library
            // tab (Firefox's pinned region); in the dedicated row, append.
            const placeCont = (c: any) => {
                const lib = ownRow ? null : rowC.querySelector(':scope > .tab[data-id="zotero-pane"]');
                if (lib && lib.nextSibling) rowC.insertBefore(c, lib.nextSibling);
                else rowC.appendChild(c);
            };
            if (!cont) {
                cont = doc.createElement("div");
                cont.id = "wv-pinned-mirrors";
                placeCont(cont);
            } else if (cont.parentElement !== rowC) {
                placeCont(cont);   // re-home after a layout change
            }
            const Z = win.Zotero_Tabs;
            const want = new Set(tabIDs.map(String));
            // Drop mirrors whose tab is gone / no longer loose-pinned.
            for (const m of [...cont.querySelectorAll(".wv-pinned-mirror")]) {
                if (!want.has(m.getAttribute("data-tab-id"))) m.remove();
            }
            for (const tid of tabIDs) {
                const tab = Z._tabs.find((t) => t.id === tid);
                if (!tab) continue;
                let m = cont.querySelector('.wv-pinned-mirror[data-tab-id="' + tid + '"]');
                if (!m) {
                    m = doc.createElement("div");
                    m.className = "wv-pinned-mirror";
                    m.setAttribute("data-tab-id", tid);
                    // Drag source for the mirrored tab (Firefox: pinned tabs
                    // reorder among themselves; a pin dragged past the region
                    // unpins). The tab-bar drag listeners resolve the mirror to
                    // its tab; tab-groups' gap geometry lifts and slides it.
                    m.setAttribute("draggable", "true");
                    const icon = doc.createElement("span");
                    icon.className = "icon icon-css tab-icon icon-item-type";
                    m.appendChild(icon);
                    // The tab's title, shown only by the UNPIN drag preview
                    // (the icon grows into a full tab while dragged out of
                    // the pinned region).
                    const ttl = doc.createElement("span");
                    ttl.className = "wv-pinned-mirror-title";
                    m.appendChild(ttl);
                    // Select on MOUSE DOWN, as Zotero's tabs do
                    // (tabBar.jsx handleTabMouseDown): a press-and-hold on a
                    // pinned icon left the tab unfocused until release, the
                    // opposite of a normal tab (MJT 2026-10-15). The click
                    // handler below stays as a no-op fallback.
                    m.addEventListener("mousedown", (e) => {
                        try {
                            if (e.button !== 0) return;
                            const lp = Zotero.Weavero && Zotero.Weavero.plugin;
                            if (!lp) return;
                            try { lp._wvTGDbg("mirror mousedown select " + m.getAttribute("data-tab-id")); } catch (eL) {}
                            win.Zotero_Tabs.select(m.getAttribute("data-tab-id"));
                        } catch (er) {}
                    });
                    m.addEventListener("click", (e) => {
                        try {
                            if (e.button !== 0) return;
                            const lp = Zotero.Weavero && Zotero.Weavero.plugin;
                            if (!lp) return;
                            win.Zotero_Tabs.select(m.getAttribute("data-tab-id"));
                        } catch (er) {}
                    });
                    m.addEventListener("auxclick", (e) => {
                        try {
                            if (e.button !== 1) return;
                            const lp = Zotero.Weavero && Zotero.Weavero.plugin;
                            if (!lp) return;
                            // Zotero's own pin (b08cc35a50): the user can't close a
                            // pinned tab (its _isClosable reads `pinned`), while
                            // close() itself would -- follow Zotero.
                            const zt = win.Zotero_Tabs._tabs.find((x: any) => x && x.id === m.getAttribute("data-tab-id"));
                            if (zt && zt.pinned === true && wvZoteroPinsTabs()) return;
                            win.Zotero_Tabs.close(m.getAttribute("data-tab-id"));
                        } catch (er) {}
                    });
                    m.addEventListener("contextmenu", (e) => {
                        try {
                            e.preventDefault(); e.stopPropagation();
                            const lp = Zotero.Weavero && Zotero.Weavero.plugin;
                            if (!lp) return;
                            const ZT = win.Zotero_Tabs;
                            if (typeof ZT._openMenu === "function") ZT._openMenu(e.screenX, e.screenY, m.getAttribute("data-tab-id"));
                        } catch (er) {}
                    });
                    // Attach ONCE at creation (the order pass below only
                    // REPOSITIONS attached nodes — losing this append left
                    // zero mirrors in the DOM). A create-time mutation can't
                    // loop: steady-state passes create nothing.
                    cont.appendChild(m);
                }
                // Keep icon / tooltip / selection in sync on every pass.
                try {
                    const icon = m.querySelector(".tab-icon");
                    if (icon && wvIsLibraryTabID(tid)) {
                        // A pinned library tab (a Zotero with its own windows)
                        // shows its own tab's icon (My Library or a group).
                        const real = doc.querySelector('#tab-bar-container .tab[data-id="' + tid + '"] .tab-icon');
                        const cls = (real && real.className) || "icon icon-css icon-library tab-icon";
                        if (icon.className !== cls) icon.className = cls;
                        if (icon.hasAttribute("data-item-type")) icon.removeAttribute("data-item-type");
                    } else if (icon) {
                        const iid = tab.data && tab.data.itemID;
                        const it: any = iid && Zotero.Items.get(iid);
                        if (it && it.getItemTypeIconName) {
                            const ic = "icon icon-css tab-icon icon-item-type";
                            if (icon.className !== ic) icon.className = ic;
                            const t = it.getItemTypeIconName(true);
                            if (icon.getAttribute("data-item-type") !== t) icon.setAttribute("data-item-type", t);
                        }
                        else {
                            // A tab without an item (Researchers, "wvpeople"): the
                            // icon its own tab shows (tabBar.jsx CSSItemTypeIcon
                            // from `data.icon`), else the mirror kept Zotero's
                            // blank document (MJT 2026-11-25: "Pinning the
                            // Researchers tab shows the wrong icon").
                            const real = doc.querySelector('#tab-bar-container .tab[data-id="' + tid + '"] .tab-icon');
                            const t = (real && real.getAttribute("data-item-type")) || String((tab.data && tab.data.icon) || "");
                            if (t && icon.getAttribute("data-item-type") !== t) icon.setAttribute("data-item-type", t);
                        }
                    }
                } catch (e) {}
                // A locked tab's line after its title (tab-split-dock.ts _wvTabDockTip,
                // which writes the same text on a lock change).
                let tip = tab.title || "";
                try { if (typeof (this as any)._wvTabDockTip === "function") tip = (this as any)._wvTabDockTip(win, tid, tip); } catch (e) {}
                if (m.getAttribute("title") !== tip) m.setAttribute("title", tip);
                m.classList.toggle("selected", Z.selectedID === tid);
                // A mirror kept from an older build (the container survives a
                // plugin reload) gets the drag source too -- check-before-write.
                // Not for a tab Zotero won't move (a library tab it holds pinned).
                const drag = tab.movable === false ? "false" : "true";
                if (m.getAttribute("draggable") !== drag) m.setAttribute("draggable", drag);
                try {
                    let ttl = m.querySelector(".wv-pinned-mirror-title");
                    if (!ttl) { ttl = doc.createElement("span"); ttl.className = "wv-pinned-mirror-title"; m.appendChild(ttl); }
                    if (ttl.textContent !== (tab.title || "")) ttl.textContent = tab.title || "";
                } catch (e) {}
                // A pinned LIBRARY tab shows its name too, as wide as the name
                // needs (the `pinnedLibraryTabName` setting, on by default; MJT
                // 2026-11-21: an icon alone was harder to find than the wide
                // library tab of before). An item tab's pin stays an icon, as
                // Firefox's, unless the user chose its name (_wvTabShowsPinName).
                const named = this._wvTabShowsPinName(tab);
                if (named !== m.hasAttribute("data-wv-named")) {
                    if (named) m.setAttribute("data-wv-named", "1");
                    else m.removeAttribute("data-wv-named");
                }
            }
            // Order pass — REPOSITION ONLY WHEN WRONG. An unconditional
            // appendChild here mutated childList on every call, and the
            // tab-bar MutationObserver re-runs this method on every childList
            // mutation → INFINITE LOOP (fresh Zotero unresponsive at 3.8 GB
            // within a minute, 2026-07-03). Steady state must be zero-mutation.
            let prev: Element | null = null;
            for (const tid of tabIDs) {
                const m = cont.querySelector('.wv-pinned-mirror[data-tab-id="' + tid + '"]');
                if (!m) continue;
                const expectedPrev = prev;
                const actualPrev = (() => { let p = m.previousElementSibling; return p; })();
                if (m.parentNode !== cont || actualPrev !== expectedPrev) {
                    if (expectedPrev) { if (expectedPrev.nextSibling !== m) cont.insertBefore(m, expectedPrev.nextSibling); }
                    else if (cont.firstChild !== m) cont.insertBefore(m, cont.firstChild);
                }
                prev = m;
            }
        } catch (e) { Zotero.debug("[Weavero] _wvSyncPinnedMirrors err: " + e); }
    }

    /** Compat shim: blind Actions & Tags to a PROGRAMMATIC tab close. A&T's
     *  closeTab automation (issue #29, "Add Read When Close Tab") maps the
     *  notifier's close ids through its runtime `data.tabStatus` (tab id →
     *  item id) and tags whatever it finds — it cannot tell a user closing a
     *  document from Weavero re-homing one, because `Zotero_Tabs.close()`
     *  carries no reason channel. Deleting the closing tab's entry from that
     *  map makes A&T's handler skip it (its own path for tabs it never
     *  tracked) while the close EVENT still reaches every other observer —
     *  Zotero.Reader's uninit must see it, so suppressing the event itself
     *  would leak reader instances. `data.tabStatus` is A&T internal, not
     *  API: if a refactor renames it this silently no-ops and the worst case
     *  is the automation tag coming back. Deliberately NOT applied to
     *  "Save and Close group", filing into a parked group, or "Close
     *  Group's tabs" — those are the user deliberately closing/parking
     *  documents, so automation keeps seeing them. (2026-08-04) */
    _wvBlindAutomationTabClose(tabIDs: any) {
        try {
            const at: any = (Zotero as any).ActionsTags;
            const map = at && at.data && at.data.tabStatus;
            if (!map || typeof map.delete !== "function") return;
            for (const id of (Array.isArray(tabIDs) ? tabIDs : [tabIDs])) {
                if (id) { try { map.delete(id); } catch (_) {} }
            }
        } catch (_) {}
    }

    /** Issue #29, Calorion's rule (2026-08-04): automation should fire only
     *  when a document is FULLY closed, not when a view of it goes away —
     *  "if there are multiple tabs open with the same document visible, A&T
     *  should only be notified when the last one is closed".
     *
     *  `_wvBlindAutomationTabClose` already hides Weavero's own programmatic
     *  closes. This covers the other half: a USER closing one of several
     *  views of the same document. Counts views across every main window AND
     *  torn-off reader windows, since those are exactly the extra views
     *  Weavero's multi-window features create — and A&T only tracks one
     *  window, so it cannot make this judgement itself.
     *
     *  INCOMPLETE — do not treat #29 as closed (9 Aug 2026). Tested against
     *  the REAL Actions & Tags 2.5.2 with Calorion's own script:
     *    - tab vs another TAB  → blinds correctly (synthetic check)
     *    - tab vs a torn-off READER WINDOW → FAILS; the item was tagged
     *      while the reader window still showed the document
     *  The reader-window branch below is therefore unverified. Two
     *  untested causes: the survivor scan may not see the torn-off reader,
     *  or A&T may resolve that close by some route other than
     *  `data.tabStatus`, in which case deleting the map entry cannot help.
     *  Status note: work/issue-29-status.md.
     *
     *  Wrapping `Zotero_Tabs.close` (rather than observing the notifier) is
     *  deliberate: the entry must be removed from A&T's map BEFORE the close
     *  notification fires, and observer ordering is not guaranteed. This is a
     *  hot path — every tab close goes through it — so the guard is fully
     *  defensive and the original is always called. */
    _wvBlindNonFinalCloses(win: any, ids: any) {
        try {
            const Z: any = win && win.Zotero_Tabs;
            if (!Z || !Z._tabs) return;
            const raw = (ids == null) ? [Z.selectedID]
                : (Array.isArray(ids) ? ids : [ids]);
            const closing = new Set(raw.filter(Boolean));
            if (!closing.size) return;
            // item behind each CLOSING tab
            const itemOf = new Map();
            for (const t of Z._tabs) {
                if (closing.has(t.id) && t.data && t.data.itemID) {
                    itemOf.set(t.id, t.data.itemID);
                }
            }
            if (!itemOf.size) return;
            // every item still visible SOMEWHERE once these tabs are gone
            const survivors = new Set();
            for (const w of Zotero.getMainWindows()) {
                const ZT: any = w && w.Zotero_Tabs;
                for (const t of (ZT && ZT._tabs) || []) {
                    if (closing.has(t.id)) continue;
                    if (t.data && t.data.itemID) survivors.add(t.data.itemID);
                }
            }
            // Torn-off reader windows are not main windows, so their views
            // are invisible to the loop above. Skip readers belonging to the
            // closing tabs or they would count as their own survivors.
            try {
                for (const r of ((Zotero as any).Reader
                    && (Zotero as any).Reader._readers) || []) {
                    if (!r || !r.itemID) continue;
                    if (r.tabID && closing.has(r.tabID)) continue;
                    survivors.add(r.itemID);
                }
            } catch (e) {}
            for (const [tabID, itemID] of itemOf) {
                if (survivors.has(itemID)) {
                    this._wvBlindAutomationTabClose(tabID);
                }
            }
        } catch (e) {}
    }

    /** Per-window, tag-stamped, reload-proof wrap of `Zotero_Tabs.close`:
     *  the issue #29 last-view guard as its own LAYER ("lastView"). The
     *  restore tracing is another layer on the same member; two independent
     *  own-prop wraps once raced on wiring order and the guard fell out of
     *  the chain (2026-08-09) -- the layered helper rebuilds the chain from
     *  the native on every change, so order no longer matters. */
    _wvWireLastViewCloseGuard(win: any) {
        try {
            const Z: any = win && win.Zotero_Tabs;
            if (!Z || typeof Z.close !== "function") return;
            // Legacy constant-stamped wrap (builds before the helper): peel it.
            if (Z._wvOrigTabsClose) {
                try { Z.close = Z._wvOrigTabsClose; } catch (e) {}
                delete Z._wvOrigTabsClose; delete Z._wvLastViewWired;
            }
            wvWrap(Z, "close", "lastView", (this as any)._wvWireTag(), (orig: any) => function (this: unknown, ids?: any) {
                try {
                    const lp: any = wvLivePlugin();   // never a wire-time closure
                    if (lp) lp._wvBlindNonFinalCloses(win, ids);
                }
                catch (e) {}
                return orig.apply(this, arguments);
            });
        } catch (e) {}
    }

    /** Dispatcher for moving a reader/note tab between main windows. A PDF
     *  reader is moved WITHOUT reloading — its live docshell is swapped into the
     *  target window (Firefox-style; see `_wvSwapMoveToMain`). Notes or any
     *  pre-commit failure fall back to the classic close+reopen. */
    _wvMoveTabBetweenMains(srcWin, targetWin, payload, targetIndex, maxOtherPinned, opts?: any) {
        const isNote = payload && (payload.readerType === "note" || String(payload.tabType || "").indexOf("note") === 0);
        // noFocus (popup-initiated move): skip the no-reload swap — its donor
        // Reader.open routes by the FOCUSED main window, so the swap can't run
        // without surfacing the target. The classic path's noFocus branch adds
        // the tab unloaded/window-explicit instead.
        if (!isNote && payload && typeof payload.itemID === "number" && !(opts && opts.noFocus)) {
            const classic = () => {
                try { this._wvClassicMoveTabBetweenMains(srcWin, targetWin, payload, targetIndex, maxOtherPinned, opts); }
                catch (e) { Zotero.debug("[Weavero] classic move fallback err: " + e); }
            };
            Promise.resolve()
                .then(() => this._wvSwapMoveToMain(srcWin, targetWin, payload, targetIndex, maxOtherPinned))
                .then((ok) => { if (!ok) classic(); })
                .catch((e) => { Zotero.debug("[Weavero] swap-move err, classic fallback: " + e); classic(); });
            return;
        }
        this._wvClassicMoveTabBetweenMains(srcWin, targetWin, payload, targetIndex, maxOtherPinned, opts);
    }

    /** Before closing a source tab during a cross-window move: if it's the source
     *  window's SELECTED tab, move selection off it first. Otherwise Zotero
     *  auto-selects a neighbour on close, and if that neighbour is an UNLOADED
     *  reader it loads — but with the TARGET window focused, the new
     *  ReaderInstance reads getMostRecentWindow() = target and binds
     *  _tabContainer against the wrong window (reader.js:1808/1815), so it
     *  hangs at "Loading…". Firefox's rule is to reveal an ADJACENT tab when
     *  the dragged tab leaves (tabbrowser on_drop/adoptTab), so pick the
     *  nearest LOADED neighbour (next, then previous — loaded tabs can't
     *  trigger the stray cross-window load); the library tab is the fallback,
     *  not the default: Zotero 9/10's fixed, always-loaded 'zotero-pane'. (On
     *  Zotero 11 a window may have no tab of that id, and select() of a
     *  missing id throws, swallowed below -- a known gap, work/TODO.md
     *  2026-11-25.) */
    _wvSafeguardSourceSelectionBeforeClose(srcWin, sourceTabId) {
        try {
            const SZT: any = srcWin && srcWin.Zotero_Tabs;
            if (!SZT || SZT.selectedID !== sourceTabId || typeof SZT.select !== "function") return;
            let pick = "zotero-pane";
            try {
                const tabs: any[] = SZT._tabs || [];
                const idx = tabs.findIndex((t: any) => t && t.id === sourceTabId);
                const loaded = (t: any) => t && t.id !== sourceTabId && typeof t.type === "string"
                    && t.type.indexOf("-unloaded") < 0 && t.type.indexOf("-loading") < 0;
                let cand: any = null;
                for (let i = idx + 1; i < tabs.length && !cand; i++) if (loaded(tabs[i])) cand = tabs[i];
                for (let i = idx - 1; i >= 1 && !cand; i--) if (loaded(tabs[i])) cand = tabs[i];
                if (cand) pick = cand.id;
            } catch (e) {}
            SZT.select(pick);
        } catch (e) {}
    }

    /** Rename a MAIN-window tab's id (Zotero_Tabs) in place, so a moved tab can
     *  keep its ORIGINAL id across a no-reload swap (the swap re-homes onto a
     *  donor with a fresh id; this renames it back once the source id is free).
     *  A tab id lives in: the model `_tabs[].id`, the deck panel element
     *  `<tab-content id=…>` (tabs.js add:652-654), `_selectedID`, `_prevSelectedID`, the reader
     *  instance's `.tabID`, and Weavero's multi-select set. Update all, then
     *  `_update()` to re-render. No-op on a missing tab or an id collision. */
    _wvRenameTab(win, oldId, newId) {
        try {
            if (!win || !newId || oldId === newId) return false;
            const ZT: any = win.Zotero_Tabs;
            if (!ZT || !ZT._tabs) return false;
            const tab = ZT._tabs.find((t: any) => t && t.id === oldId);
            if (!tab) return false;
            if (ZT._tabs.some((t: any) => t && t.id === newId)) return false;   // collision
            try { const c = win.document.getElementById(oldId); if (c) c.id = newId; } catch (e) {}
            // The context pane's item pane for this tab, named by the tab's id
            // (contextPane.js `data-tab-id`), and removed when a tab of that id
            // closes. Left under the old id it was never removed: every move
            // between main windows left one more item pane (with its attachment
            // note editor) in the window (leak probe 2026-11-13, Zotero 10.0.8).
            // Guard: test/move-tab-context-pane.spec.js.
            try {
                for (const el of Array.from(win.document.querySelectorAll("item-details[data-tab-id]")) as any[]) {
                    if (el.dataset.tabId !== oldId) continue;
                    el.dataset.tabId = newId;
                    if (el.id === oldId + "-context") el.id = newId + "-context";
                    try { if (el.tabID === oldId) el.tabID = newId; } catch (e) {}
                }
            } catch (e) {}
            tab.id = newId;
            if (ZT._selectedID === oldId) ZT._selectedID = newId;
            // Zotero goes back to this one when the selected tab closes, and its close() fails on an id that names no tab.
            if (ZT._prevSelectedID === oldId) ZT._prevSelectedID = newId;
            try {
                const R: any = Zotero.Reader;
                for (const r of R._readers || []) if (r && r.tabID === oldId) r.tabID = newId;   // a dead one too (lib/tab-load.ts)
            } catch (e) {}
            try { if (typeof ZT._update === "function") ZT._update(); } catch (e) {}
            try {
                const sel: any = win._wvSelTabIDs;
                if (sel && sel.has && sel.has(oldId)) { sel.delete(oldId); sel.add(newId); }
            } catch (e) {}
            return true;
        } catch (e) { Zotero.debug("[Weavero] _wvRenameTab err: " + e); return false; }
    }

    /** Pre-commit half of the no-reload swap: open a donor reader in the target
     *  window and resolve once its `<browser>` shell is ready. Returns the donor
     *  ReaderInstance, or null (safe to fall back to classic — we only opened a
     *  throwaway donor, which we close). `background` opens it unselected so it
     *  doesn't steal the target's active tab (Firefox adopts non-active tabs
     *  "without switching"). */
    async _wvSwapOpenDonor(targetWin, itemID, background) {
        const Reader: any = Zotero.Reader;
        let donor: any = null;
        const parked = this._wvMoveParkTargetFocus(targetWin);
        try {
            try { if (targetWin.focus) targetWin.focus(); } catch (e) {}
            // Zotero 10's Reader.open has no window option: the donor goes to the
            // main window most recently ACTIVATED (ReaderTab's constructor reads
            // Services.wm.getMostRecentWindow, xpcom/reader.js 10.0.8), and focus()
            // activates later on GTK and macOS, or never (a foreground lock; by
            // every sign GitHub's macOS and Ubuntu runners). A donor opened in the
            // source was swapped into all the same: the tab stayed, its reader
            // re-homed on a window that did not hold it (2026-11-20). Wait for the
            // target, bounded; without it, no swap (the classic move lands it).
            // Guard: test/move-tab-context-pane.spec.js.
            if (!(await this._wvAwaitFrontMain(targetWin, 1000)) || (this as any)._wvDestroyed) {
                this._wvMoveUnparkTargetFocus(targetWin, parked);
                return null;
            }
            donor = wvOpenedInstance(await Reader.open(itemID, null, { openInWindow: false, allowDuplicate: true, openInBackground: background }));
            if (await this._wvSwapWaitShell(donor, targetWin)) return donor;
            this._wvSwapDropDonor(donor, targetWin);
            return null;
        } catch (e) {
            Zotero.debug("[Weavero] _wvSwapOpenDonor err: " + e);
            this._wvSwapDropDonor(donor, targetWin);
            return null;
        }
    }

    /** Before a move brings `targetWin` forward: if the element it would give
     *  the focus back to is in its LIBRARY tab (the quick search, where a
     *  Zotero 9/10 main window starts -- a Zotero 11 window opened for a
     *  document or a note starts on that tab instead -- and where its user
     *  last searched), forget it, so the
     *  window comes forward with nothing focused until the moved tab takes the
     *  focus. Gecko hands an activated window's focus back to that element:
     *  the target's quick search took the focus while the move ran, and on
     *  GNOME stayed visibly focused until the moved tab covered it (W14 Q3,
     *  Zotero 10.0.8, 2026-11-24). Returns that element, for
     *  `_wvMoveUnparkTargetFocus` if the move does not go through.
     *  Guard: test/move-tab-context-pane.spec.js. */
    _wvMoveParkTargetFocus(targetWin: any): any {
        try {
            const Z: any = targetWin && targetWin.Zotero_Tabs;
            if (!Z || Z.selectedID !== "zotero-pane") return null;
            const fm: any = Services.focus;
            const el = fm.getFocusedElementForWindow(targetWin, false, {});
            if (!el) return null;
            fm.clearFocus(targetWin);
            return el;
        } catch (e) { return null; }
    }

    /** Give the target back the element `_wvMoveParkTargetFocus` took, when
     *  the move did not bring it forward. */
    _wvMoveUnparkTargetFocus(targetWin: any, el: any) {
        try {
            if (!el || !targetWin || targetWin.closed || !el.isConnected) return;
            if (Services.focus.getFocusedElementForWindow(targetWin, false, {})) return;
            el.focus();
        } catch (e) {}
    }

    /** True once `w` is the main window Zotero 10's Reader.open and Notes.open
     *  open in (the most recently activated one), waiting up to `ms`, and
     *  asking for it again every 200 ms meanwhile. GNOME (Wayland) ignored the
     *  focus() asked at the drop of a tab dragged to another window: the target
     *  never came to the front within 1 s or 3 s, and every such drag fell back
     *  to the reloading move; asked again 200 ms later, it came in 0.3 s and the
     *  swap went through (Zotero 10.0.8, Ubuntu 26.04 / GNOME 50, 2026-11-24).
     *  Guard: test/move-tab-context-pane.spec.js. */
    async _wvAwaitFrontMain(w: any, ms: number): Promise<boolean> {
        const front = () => { try { return Services.wm.getMostRecentWindow("navigator:browser") === w; } catch (e) { return false; } };
        const t0 = Date.now();
        let asked = t0;
        while (!front()) {
            if (!w || w.closed || Date.now() - t0 >= ms) return false;
            if (Date.now() - asked >= 200) {
                asked = Date.now();
                try { w.focus(); } catch (e) {}
            }
            await wvSleep(50);
        }
        return true;
    }

    /** Close a donor that will not be swapped into, in the window it opened in
     *  (not necessarily the target: see _wvSwapOpenDonor). */
    _wvSwapDropDonor(donor: any, targetWin: any) {
        try {
            if (!donor || !donor.tabID) return;
            const w: any = donor._window || targetWin;
            this._wvBlindAutomationTabClose(donor.tabID);
            w.Zotero_Tabs.close(donor.tabID);
        } catch (e) {}
    }

    /** Poll a freshly-opened donor until its shell (iframe + content window +
     *  tab container) is ready for a docshell swap. Returns false on timeout,
     *  and at once for a donor Zotero opened in another window than the target
     *  (the swap would re-home the reader on a window not holding its tab).
     *  Here and in the two swaps below: the plugin's clock (wvSleep), never a window's own timer, which a swap can stop
     *  (reader.ts _wvWTSwapInReader). */
    async _wvSwapWaitShell(donor, targetWin) {
        for (let i = 0; i < 90; i++) {
            if (donor && donor._window && donor._window !== targetWin) return false;
            if (donor && donor._iframe && donor._iframe.contentWindow && donor.tabID && donor._tabContainer) return true;
            await wvSleep(120);
        }
        return false;
    }

    /** Committed half of the no-reload swap: trade the live source reader's
     *  docshell into the donor's `<browser>` via `swapDocShells` (the same
     *  primitive Firefox's adoptTab uses), RE-HOME the source ReaderInstance
     *  onto the donor's shell (its callbacks read `this._window` /
     *  `this._iframeWindow` dynamically, so updating those fields re-targets
     *  everything — no per-callback surgery), discard the donor instance
     *  (keeping its shell), close the source tab, and position/pin at the drop
     *  slot. Never falls back from here (that would double-move); best-effort on
     *  any post-swap error. Returns true.
     *
     *  Built on the docshell-swap mechanism Firefox uses for cross-window tab
     *  moves (browser/components/tabbrowser/content/tabbrowser.js, AGPL-3.0). */
    async _wvSwapCommitDonor(srcWin, targetWin, S, donor, payload, targetIndex, maxOtherPinned, opts?: any) {
        const Reader: any = Zotero.Reader;
        const itemID = payload && payload.itemID;
        const liveInner = S && S._internalReader;
        const donorTabId = donor.tabID;
        try {
            const oldSIframe = S._iframe;
            S._iframe.swapDocShells(donor._iframe);
            await wvSleep(120);

            // Re-home S onto the donor's shell (target window). Callbacks read
            // this._window / this._iframeWindow dynamically, so updating the
            // fields re-targets them. Content-window listeners (error /
            // customEvent) ride along with the swapped docshell; the window
            // listeners and the element-level contextmenu listener are re-bound
            // explicitly below.
            try { srcWin.removeEventListener("pointerdown", S._handlePointerDown); } catch (e) {}
            try { srcWin.removeEventListener("pointerup", S._handlePointerUp); } catch (e) {}
            try { srcWin.removeEventListener("DOMContentLoaded", S._handleLoad); } catch (e) {}
            S._iframe = donor._iframe;
            S._iframeWindow = donor._iframe.contentWindow;
            S._tabContainer = donor._tabContainer;
            S._popupset = donor._popupset;
            S._window = targetWin;
            S.tabID = donorTabId;
            S._internalReader = liveInner;
            // A Read Aloud guidance panel is a XUL element in the SOURCE
            // window's popupset — it can't survive the re-home, and a stale
            // reference is fatal: uninit() -> _hideReadAloudGuidance() ->
            // guidancePanel.hide() throws ("this.panel is null") AFTER the
            // _isUninitialized flag but BEFORE Reader.notify's splice, leaking
            // the reader (caught by tearoff.spec.js, 2026-07-17).
            try {
                if (S._readAloudGuidancePanel) {
                    try { S._readAloudGuidancePanel.hide(); } catch (e2) {}
                    S._readAloudGuidancePanel = null;
                }
            } catch (e) {}
            try { targetWin.addEventListener("pointerdown", S._handlePointerDown); } catch (e) {}
            try { targetWin.addEventListener("pointerup", S._handlePointerUp); } catch (e) {}
            try { targetWin.addEventListener("DOMContentLoaded", S._handleLoad); } catch (e) {}
            // If S arrives grafted (a torn-off standalone window moving back to a
            // tab), restore its tab-aware prototype methods.
            try { this._wvUngraftWindowGlue(S); } catch (e) {}
            // The title method of a reader window's strip (reader.ts _wvWTOwnTitle) names the
            // window left behind; in a main window its class's own is back.
            try { if (targetWin.Zotero_Tabs) { delete S._setTitleValue; delete S._wvOwnTitle; } } catch (e) {}

            // CLASS ADOPTION (2026-07-17): a re-homed ReaderWindow living in a
            // main tab is invisible to every `instanceof ReaderTab` filter in
            // reader.js — getByTabID, the beta.10 select-notify activity loop,
            // and Reader.open's UNCONDITIONAL openInWindow reuse branch. That
            // mismatch closed a merged-back tab on drag-out: the tear-off
            // wrapper couldn't resolve S, fell back to the native hook's
            // close-then-Reader.open(openInWindow), and open() reused the
            // just-orphaned instance instead of opening a window (item 146
            // incident). The donor IS a real ReaderTab, so adopt its prototype:
            // instance fields carry all live state; content-side callbacks hold
            // function values bound at init, so they keep working. ReaderTab
            // constructor props S never got (_handlePointerDown etc.) stay
            // absent — their addEventListener sites no-op on undefined.
            try {
                if (S.constructor && S.constructor.name !== "ReaderTab"
                        && targetWin.Zotero_Tabs && donor.constructor && donor.constructor.name === "ReaderTab") {
                    Object.setPrototypeOf(S, Object.getPrototypeOf(donor));
                    // Backfill the ReaderTab-only INSTANCE fields the adopted
                    // (ReaderWindow-born) target never got. ReaderInstance wraps
                    // itself in a Proxy whose get/set traps forward MISSING
                    // properties to `_internalReader` — and once the tab's
                    // browser is destroyed that's a dead wrapper, so any such
                    // read/write throws "can't access dead object". Concretely:
                    // ReaderTab.uninit reads `_handleLoad` and writes
                    // `_pointerDownWindow` — the throw aborted uninit AFTER the
                    // _isUninitialized flag, before Reader.notify's splice, and
                    // the reader leaked (caught by tearoff.spec.js, 2026-07-17).
                    // defineProperty bypasses both traps and writes the target.
                    for (const k of ["_handleLoad", "_handlePointerDown", "_handlePointerUp"]) {
                        if (!Object.getOwnPropertyDescriptor(S, k)) {
                            Object.defineProperty(S, k, { value: null, writable: true, configurable: true });
                        }
                    }
                    const defaults: Array<[string, any]> = [["_readAloudPlaying", false], ["_pointerDownWindow", null]];
                    for (const [k, v] of defaults) {
                        if (!Object.getOwnPropertyDescriptor(S, k)) {
                            Object.defineProperty(S, k, { value: v, writable: true, configurable: true });
                        }
                    }
                }
            } catch (e) { Zotero.debug("[Weavero] class adoption err: " + e); }

            // FULLY dispose the donor INSTANCE while keeping its shell (now S's).
            // The critical part is unregistering the donor's pref observers +
            // listeners so they never fire again on the shell S now owns —
            // leaving them registered is what corrupted readers in earlier
            // testing. We deliberately do NOT call donor.close()/uninit()
            // (those close the tab and flush now-stale state).
            try { donor._isUninitialized = true; } catch (e) {}
            try { if (donor._prefObserverIDs) donor._prefObserverIDs.forEach((id: any) => Zotero.Prefs.unregisterObserver(id)); } catch (e) {}
            try { if (donor._customEventHandler && donor._iframeWindow) donor._iframeWindow.removeEventListener("customEvent", donor._customEventHandler); } catch (e) {}
            try { if (donor._iframe && donor._handleReaderTextboxContextMenuOpen) donor._iframe.removeEventListener("contextmenu", donor._handleReaderTextboxContextMenuOpen); } catch (e) {}
            try { targetWin.removeEventListener("pointerdown", donor._handlePointerDown); } catch (e) {}
            try { targetWin.removeEventListener("pointerup", donor._handlePointerUp); } catch (e) {}
            try { targetWin.removeEventListener("DOMContentLoaded", donor._handleLoad); } catch (e) {}
            try { const i = Reader._readers.indexOf(donor); if (i >= 0) Reader._readers.splice(i, 1); } catch (e) {}
            // Ensure the surviving (re-homed) reader is registered. For main→main
            // S was already in _readers, but a re-homed reader-window instance
            // (e.g. a restored ReaderWindow moved to main) may not be — without
            // this it works visually but getByTabID can't find it, so closing it
            // leaks and a later move reloads instead of swapping.
            try { if (!(S as any)._isUninitialized && !Reader._readers.includes(S)) Reader._readers.push(S); } catch (e) {}   // corpse guard: never re-add a disposed reader
            // beta.10 deactivates the docShells of unselected reader tabs, and
            // its select-notify loop only recomputes `instanceof ReaderTab`
            // readers. The donor was opened in the BACKGROUND, so its shell
            // starts INACTIVE — and a re-homed ReaderWindow instance is
            // invisible to the loop, so nothing would ever activate it: the
            // merged tab rendered frozen/blank (2026-07-16 incident, item 146).
            // Assert active now; a ReaderTab S is re-computed natively on the
            // next select, a ReaderWindow S stays always-active (pre-beta.10
            // semantics for every tab, so no regression). For a non-ReaderTab S
            // nothing native ever re-computes activity, and a one-shot late
            // writer was observed flipping it back off ~1.5-2s after the move —
            // re-assert on a deferred schedule too.
            try { if (S._iframe) S._iframe.docShellIsActive = true; } catch (e) {}
            try {
                if (S.constructor && S.constructor.name !== "ReaderTab") {
                    const keepActive = () => { try { if (S._iframe) S._iframe.docShellIsActive = true; } catch (e) {} };
                    (targetWin.setTimeout || setTimeout)(keepActive, 800);
                    (targetWin.setTimeout || setTimeout)(keepActive, 2500);
                }
            } catch (e) {}

            // Re-bind S's element-level contextmenu listener onto the new shell.
            // It lives on the <browser> element, so it did NOT ride the docshell
            // swap; the new shell currently carries the donor's (removed above).
            try { if (oldSIframe && S._handleReaderTextboxContextMenuOpen) oldSIframe.removeEventListener("contextmenu", S._handleReaderTextboxContextMenuOpen); } catch (e) {}
            try { if (S._iframe && S._handleReaderTextboxContextMenuOpen) S._iframe.addEventListener("contextmenu", S._handleReaderTextboxContextMenuOpen); } catch (e) {}

            // Detach the source (now holding the donor's throwaway content). A
            // custom `opts.detachSource` handles non-main sources (e.g. a reader
            // window's _wvWT tab, which has no Zotero_Tabs); default = close the
            // source main tab (safeguarding its selection first).
            if (opts && typeof opts.detachSource === "function") {
                try { opts.detachSource(); } catch (e) {}
            } else {
                this._wvSafeguardSourceSelectionBeforeClose(srcWin, payload.sourceTabId);
                try { this._wvBlindAutomationTabClose(payload.sourceTabId); srcWin.Zotero_Tabs.close(payload.sourceTabId); } catch (e) {}
            }
            wvReaderMoved(S, targetWin);
            try { this._wvForgetTabGroupForItem(itemID); } catch (e) {}

            // Position + pin at the drop slot (mirror the classic place()).
            await wvSleep(150);
            const Z: any = targetWin.Zotero_Tabs;
            if (Z && Z._tabs && typeof Z.move === "function") {
                const tab = Z._tabs.find((t: any) => t && t.id === donorTabId);
                if (tab) {
                    const clamped = Math.max(wvFirstMovableIndex(Z), Math.min(targetIndex, Z._tabs.length - 1));
                    Z.move(donorTabId, clamped);
                    const curIdx = Z._tabs.indexOf(tab);
                    if (curIdx <= maxOtherPinned && curIdx > 0) {
                        const item: any = Zotero.Items.get(itemID);
                        if (item) { this._pinnedTabsAdd(item.libraryID, item.key); this._applyPinnedTabs(targetWin); }
                    }
                }
            }

            // Preserve the ORIGINAL tab id across the move: the swap re-homed S
            // onto the donor (donorTabId); the source tab is now closed (its id is
            // free), so rename the donor back to the source's id — the tab keeps
            // its identity through the move. Only carry over a REAL Zotero tab id
            // (`tab-…`); a reader window's synthetic id (`wvwt-native`/`wvwt-N`)
            // isn't a meaningful main-window id (and `wvwt-native` isn't unique),
            // so leave the fresh donor id in that case.
            try {
                if (payload && payload.sourceTabId && payload.sourceTabId !== donorTabId
                        && /^tab-/.test(String(payload.sourceTabId))) {
                    this._wvRenameTab(targetWin, donorTabId, payload.sourceTabId);
                }
            } catch (e) {}

            // The focus into the moved reader. Zotero focuses a reader when its
            // tab is selected (tabs.js refocus hook), and here that reader was
            // the donor, swapped away: the moved one never took the focus and
            // keys did not reach the PDF (W14 Q3, Zotero 10.0.8, 2026-11-24).
            // Zotero_Tabs.refocus is Zotero's own "return focus into the content
            // of the selected tab ... after drag". A tab opened in the background
            // is selected later by its caller, whose select focuses it.
            // Guard: test/move-tab-context-pane.spec.js.
            try {
                const Zt: any = targetWin.Zotero_Tabs;
                if (Zt && Zt.selectedID === S.tabID) {
                    if (typeof Zt.refocus === "function") Zt.refocus(S.tabID);
                    else if (typeof S.focus === "function") S.focus();
                }
            } catch (e) {}
        } catch (e) {
            Zotero.debug("[Weavero] _wvSwapCommitDonor post-commit err: " + e);
        }
        return true;
    }

    /** Undo the window-glue graft applied by `_wvSwapTearOffToWindow`: a torn-off
     *  reader is a `ReaderTab` wearing `ReaderWindow` clothing (instance props
     *  shadowing its prototype). When it later moves back into a tab (main bar or
     *  a reader-window strip), delete those props so the prototype's tab-aware
     *  `_setTitleValue` / `close` take over again. No-op if not grafted. */
    _wvUngraftWindowGlue(S: any) {
        try {
            if (!S || !S._wvGrafted) return;
            try { delete S._setTitleValue; } catch (e) {}
            try { delete S._switchReaderSubtype; } catch (e) {}
            try { delete S.close; } catch (e) {}
            try { delete S._onClose; } catch (e) {}
            S._wvGrafted = false;
            S._wvGraftWin = null;
        } catch (e) { Zotero.debug("[Weavero] _wvUngraftWindowGlue err: " + e); }
    }

    /** No-reload TEAR-OFF: move ONE live reader into a BRAND-NEW standalone
     *  reader window without reloading. Opens a donor `ReaderWindow`, trades the
     *  live source docshell into its `<browser>` via `swapDocShells`, re-homes
     *  the source instance onto the donor window, then GRAFTS the ReaderWindow
     *  window-glue (menus, title, close) onto it.
     *
     *  Why graft: every in-window swap keeps the SAME instance alive and re-homes
     *  it, which works because both ends use the same class. A standalone window
     *  expects a `ReaderWindow`, but the live instance is a `ReaderTab` whose
     *  pdf.js callbacks are bound to it and can't be transplanted — so it must
     *  become the window's reader, with `ReaderWindow`'s window-only glue grafted
     *  on (the same identity-carrying idea as `_wvRenameTab`, across the class
     *  boundary). `opts.detachSource(sourceTabId)` removes the now-empty source
     *  tab (default: close it on the main window). Returns the new standalone
     *  window on success (truthy), or false BEFORE any mutation so the caller can
     *  fall back to the classic (reload) tear-off.
     *
     *  Built on the docshell-swap mechanism Firefox uses for cross-window tab
     *  moves (browser/components/tabbrowser/content/tabbrowser.js, AGPL-3.0). */
    async _wvSwapTearOffToWindow(srcWin: any, S: any, itemID: any, opts?: any) {
        if (wvNativeWindows()) return false;
        const Reader: any = Zotero.Reader;
        if (!S || !S._iframe || typeof S._iframe.swapDocShells !== "function" || !S._internalReader) return false;
        if (itemID == null) return false;
        // The re-homed ReaderTab is about to live in a Zotero_Tabs-less window;
        // make sure the prototype safety wrappers are in place first.
        try { (this as any)._wvEnsureReaderTabWindowSafety(); } catch (e) {}
        // Zotero 10 has one reader window for a document, whatever `allowDuplicate` says: the donor was the window the user
        // had it in, whose page went for the tab's (2026-12-26). The caller's classic way gives that window, as it is.
        // Guard: test/reader-window-saved-tabs.spec.js.
        if (this._wvReaderWindowOwn(itemID)) return false;
        let donor: any = null;
        const watch = this._wvReaderWindowOpenWatched(itemID);
        try { donor = wvOpenedInstance(await watch.opening); }
        catch (e) { Zotero.debug("[Weavero] tear-off donor open err: " + e); }
        if (!donor) { watch.stop(); return false; }
        // Wait for the donor WINDOW shell (its DOMContentLoaded sets these async).
        let ready = false;
        for (let i = 0; i < 90 && !watch.asked(); i++) {
            if (donor._window && donor._iframe && donor._iframe.contentWindow && donor._popupset) { ready = true; break; }
            await wvSleep(120);
        }
        watch.stop();
        if (watch.asked()) return false;   // the user's window too now: neither closed nor used
        if (!ready) { try { if (donor.close) donor.close(); } catch (e) {} return false; }

        const liveInner = S._internalReader;
        const oldSIframe = S._iframe;
        const oldSWin = S._window;
        const donorWin = donor._window;
        const sourceTabId = S.tabID;
        try {
            S._iframe.swapDocShells(donor._iframe);
            await wvSleep(120);

            // S was a tab: drop its main-window listeners. A reader window has no
            // Zotero_Tabs, so its pointer handlers would throw — don't re-add.
            try { oldSWin.removeEventListener("pointerdown", S._handlePointerDown); } catch (e) {}
            try { oldSWin.removeEventListener("pointerup", S._handlePointerUp); } catch (e) {}
            try { oldSWin.removeEventListener("DOMContentLoaded", S._handleLoad); } catch (e) {}

            // Re-home S onto the donor window's shell.
            S._iframe = donor._iframe;
            S._iframeWindow = donor._iframe.contentWindow;
            S._popupset = donor._popupset;
            S._window = donorWin;
            S._internalReader = liveInner;

            // GRAFT ReaderWindow window-glue. The window's menu/close globals were
            // bound to the donor (a ReaderWindow); rebind them to its prototype
            // methods bound to S, which carries the base fields they read
            // (_item / _type / _internalReader / _window). `close` is a custom,
            // failure-tolerant version of ReaderWindow.close so a throwing uninit
            // can't strand the window open.
            const RW = Object.getPrototypeOf(donor);   // ReaderWindow.prototype
            try { donorWin.reader = S; } catch (e) {}
            try { donorWin.onFileMenuOpen = RW._onFileMenuOpen.bind(S); } catch (e) {}
            try { donorWin.onEditMenuOpen = RW._onEditMenuOpen.bind(S); } catch (e) {}
            try { donorWin.onGoMenuOpen = RW._onGoMenuOpen.bind(S); } catch (e) {}
            try { donorWin.onViewMenuOpen = RW._onViewMenuOpen.bind(S); } catch (e) {}
            try { donorWin.onWindowMenuOpen = RW._onWindowMenuOpen.bind(S); } catch (e) {}
            S._wvGrafted = true;
            S._wvGraftWin = donorWin;
            try { S._setTitleValue = RW._setTitleValue.bind(S); } catch (e) {}
            try { S._switchReaderSubtype = RW._switchReaderSubtype.bind(S); } catch (e) {}
            S._onClose = () => {
                try { const i = Reader._readers.indexOf(S); if (i >= 0) Reader._readers.splice(i, 1); } catch (e) {}
                try { Zotero.Session.debounceSave(); } catch (e) {}
            };
            S.close = () => {
                try { S.uninit(); } catch (e) { Zotero.debug("[Weavero] tear-off S.uninit err: " + e); }
                try { if (S._window && S._window.close) S._window.close(); } catch (e) {}
                try { S._onClose(); } catch (e) {}
            };
            try { S._setTitleValue(S._title); } catch (e) {}
            try { S._switchReaderSubtype(S._type); } catch (e) {}

            // The element-level contextmenu listener lives on the <browser> and so
            // did NOT ride the docshell swap — re-bind it onto the new shell.
            try { if (oldSIframe && S._handleReaderTextboxContextMenuOpen) oldSIframe.removeEventListener("contextmenu", S._handleReaderTextboxContextMenuOpen); } catch (e) {}
            try { if (S._iframe && S._handleReaderTextboxContextMenuOpen) S._iframe.addEventListener("contextmenu", S._handleReaderTextboxContextMenuOpen); } catch (e) {}

            // Dispose the donor INSTANCE while keeping its window + shell (now S's):
            // unregister its observers/listeners and drop it from _readers, but do
            // NOT call donor.close()/uninit() (those close the window / touch the
            // shared iframe). Its throwaway content was swapped into the source tab
            // and dies with it.
            try { donor._isUninitialized = true; } catch (e) {}
            try { if (donor._prefObserverIDs) donor._prefObserverIDs.forEach((id: any) => Zotero.Prefs.unregisterObserver(id)); } catch (e) {}
            try { const i = Reader._readers.indexOf(donor); if (i >= 0) Reader._readers.splice(i, 1); } catch (e) {}
            try { if (!(S as any)._isUninitialized && !Reader._readers.includes(S)) Reader._readers.push(S); } catch (e) {}   // corpse guard: never re-add a disposed reader

            // If Weavero already wired the donor window's multi-tab strip, point
            // its native-tab entry at S (it was captured as the donor). If not yet
            // wired, _wvWTEnsureNativeTab will later find S via _wvWTFindNativeReader.
            try {
                const st = donorWin._wvWT;
                if (st && st.tabs) {
                    const nat = st.tabs.find((t: any) => t && t.native);
                    if (nat) { nat.reader = S; nat.itemID = itemID; nat.type = S._type || nat.type; }
                }
            } catch (e) {}

            // Wire the reader-window chrome (Firefox-style tab strip + window
            // controls + item pane + the _wvWT model). Weavero normally does this
            // from the reader's `renderToolbar` event, which fires when content
            // LOADS — but our swap moves ALREADY-rendered content in, so that event
            // never fires for this window. Wire it explicitly so the torn-off
            // window matches a normally-opened reader window. Re-run on a short
            // delay so any late DOM settling is picked up.
            const wireChrome = () => {
                try { (this as any)._ensureReaderWindowTabStrip(S); } catch (e) {}
                try { (this as any)._ensureReaderWindowItemPane(S); } catch (e) {}
                try { (this as any)._wvWTRenderStrip(donorWin); } catch (e) {}
            };
            try { wireChrome(); } catch (e) {}
            try { (donorWin.setTimeout || setTimeout)(wireChrome, 150); } catch (e) {}

            // S is no longer the SOURCE tab: clear its tabID so getByTabID / a
            // stray async tab-close notify can't match (and uninit) it while the
            // source tab closes.
            try { S.tabID = null; } catch (e) {}

            // Remove the now-empty source tab WITHOUT disposing S, then carry the
            // source tab's REAL id onto the new window's native tab so the tab
            // keeps its identity through the tear-off (Firefox-style). Do the
            // rename only AFTER the source close notify is delivered — otherwise
            // getByTabID(sourceTabId) would match the re-homed reader and uninit
            // it (the same async-notify race as the mount path). A synthetic
            // reader-window id (`wvwt-native`) carries nothing, so skip it.
            const realId = /^tab-/.test(String(sourceTabId));
            if (opts && typeof opts.detachSource === "function") {
                try { opts.detachSource(sourceTabId); } catch (e) {}
                // A _wvWT detach doesn't go through Zotero_Tabs/notify → no race.
                if (realId) { try { (this as any)._wvWTRenameTab(donorWin, "wvwt-native", sourceTabId); } catch (e) {} }
            } else {
                try { await (this as any)._wvCloseMainTabAndAwait(srcWin, sourceTabId); } catch (e) {}
                if (realId) { try { (this as any)._wvWTRenameTab(donorWin, "wvwt-native", sourceTabId); } catch (e) {} }
            }
            try { this._wvForgetTabGroupForItem(itemID); } catch (e) {}
            try { donorWin.focus(); } catch (e) {}
            // A tab-select notify that fired mid-move already recomputed S's
            // docShell activity against the new (non-main) window and turned it
            // OFF (beta.10 throttles inactive shells -- frozen reader). Re-assert;
            // the _wvEnsureReaderTabWindowSafety wrapper keeps it on from here.
            // The deferred re-assert covers late notifies still in flight from
            // the source-tab close (observed live: active flipped back to false
            // within 800ms of the sync assert).
            try { if (S._iframe) S._iframe.docShellIsActive = true; } catch (e) {}
            try {
                (donorWin.setTimeout || setTimeout)(() => {
                    try { if (S._iframe) S._iframe.docShellIsActive = true; } catch (e) {}
                }, 700);
            } catch (e) {}
        } catch (e) {
            Zotero.debug("[Weavero] _wvSwapTearOffToWindow commit err: " + e);
        }
        // Return the new standalone window (truthy = success; callers that only
        // need a boolean still work). Multi-tab tear-off mounts the rest into it.
        return donorWin;
    }

    /** Move ONE live PDF reader to another main window WITHOUT reloading, à la
     *  Firefox. Resolves the live source reader, opens a donor in the target
     *  window, then commits the docshell swap. Returns true on success, false
     *  (only before any mutation) to fall back to the classic move.
     *  `opts.background` opens the donor unselected. (Multi-select uses
     *  _wvMoveSelectionBetweenMains, which opens every donor up front so the tabs
     *  appear together, then commits.) */
    async _wvSwapMoveToMain(srcWin, targetWin, payload, targetIndex, maxOtherPinned, opts?: any) {
        const itemID = payload && typeof payload.itemID === "number" ? payload.itemID : null;
        if (itemID == null || !srcWin || !targetWin) return false;
        const background = !!(opts && opts.background);
        const Reader: any = Zotero.Reader;
        // Resolve the live, swappable source reader.
        let S: any = null;
        try { if (typeof Reader.getByTabID === "function") S = Reader.getByTabID(payload.sourceTabId); } catch (e) {}
        if (!S) S = (Reader._readers || []).find((r: any) => r && r.tabID === payload.sourceTabId && !wvReaderGone(r));
        if (!S || !S._iframe || typeof S._iframe.swapDocShells !== "function" || !S._internalReader) return false;
        const donor = await this._wvSwapOpenDonor(targetWin, itemID, background);
        if (!donor) return false;
        return this._wvSwapCommitDonor(srcWin, targetWin, S, donor, payload, targetIndex, maxOtherPinned);
    }

    /** Move a reader/note tab from one MAIN window's strip to another:
     *  close it in the source window (flushing its state), then reopen it in
     *  the target window at the drop slot, auto-pinning if it landed in the
     *  pinned region. `Zotero.Reader.open` has no window param — it opens in
     *  the most-recently-active main window (reader.js:2731) — so we focus the
     *  target first; notes go through that window's own `ZoteroPane.openNote`.
     *  Mirrors the reader-merge drop's place-and-pin poll. */
    _wvClassicMoveTabBetweenMains(srcWin, targetWin, payload, targetIndex, maxOtherPinned, opts?: any) {
        try {
            const itemID = payload && typeof payload.itemID === "number" ? payload.itemID : null;
            if (itemID == null || !targetWin) return;
            const noFocus = !!(opts && opts.noFocus);
            const had = new Set<string>(((targetWin as WvTabsOf).Zotero_Tabs?._tabs || []).map((t) => t.id));
            const isNote = payload.readerType === "note" || String(payload.tabType || "").indexOf("note") === 0;
            // Leaving the window leaves the group (don't carry it to the target).
            try { (this as any)._wvForgetTabGroupForItem(itemID); } catch (e) {}
            // 1) Close the source tab in its own window (flushes its state).
            this._wvSafeguardSourceSelectionBeforeClose(srcWin, payload.sourceTabId);
            try {
                const srcTabs: any = srcWin && (srcWin as any).Zotero_Tabs;
                if (srcTabs && payload.sourceTabId && typeof srcTabs.close === "function") {
                    this._wvBlindAutomationTabClose(payload.sourceTabId);
                    srcTabs.close(payload.sourceTabId);
                }
            } catch (e) {}
            // 2) Focus the target so getMainWindow() resolves to it, then open.
            // (noFocus skips this — its open route below is window-explicit.)
            try { if (!noFocus && targetWin.focus) targetWin.focus(); } catch (e) {}
            const Z_Tabs: any = (targetWin as any).Zotero_Tabs;
            const place = () => {
                const startTs = Date.now();
                const poll = () => {
                    try {
                        if (!Z_Tabs || !Z_Tabs._tabs) return;
                        const late = Date.now() - startTs >= 2000;
                        const tab = wvTabCame<any>(Z_Tabs._tabs, had, itemID, late);
                        if (!tab) {
                            if (!late) targetWin.setTimeout(poll, 80);
                            return;
                        }
                        // Preserve the source tab's id across the (reload) move — only a
                        // real `tab-…` id (the source's synthetic ids aren't meaningful).
                        try {
                            const sid = payload && payload.sourceTabId;
                            if (sid && sid !== tab.id && /^tab-/.test(String(sid))) this._wvRenameTab(targetWin, tab.id, sid);
                        } catch (e) {}
                        // Position the new tab at the drop slot.
                        try {
                            if (typeof Z_Tabs.move === "function") {
                                const clamped = Math.max(wvFirstMovableIndex(Z_Tabs), Math.min(targetIndex, Z_Tabs._tabs.length - 1));
                                Z_Tabs.move(tab.id, clamped);
                            }
                        } catch (e) {}
                        // Auto-pin if dropped inside the pinned region.
                        const curIdx = Z_Tabs._tabs.indexOf(tab);
                        if (curIdx <= maxOtherPinned && curIdx > 0) {
                            try {
                                const item: any = Zotero.Items.get(itemID);
                                if (item) {
                                    this._pinnedTabsAdd(item.libraryID, item.key);
                                    this._applyPinnedTabs(targetWin);
                                }
                            } catch (e) {}
                        }
                    } catch (e) {}
                };
                targetWin.setTimeout(poll, 200);
            };
            const open = () => {
                try {
                    // A target still not in front (focus() activates later on
                    // GTK and macOS, or never -- see _wvSwapOpenDonor) would get
                    // nothing from Reader.open / Notes.open on Zotero 10: they
                    // open in the window in front, which reopened the tab in
                    // the SOURCE (2026-11-20). It lands window-explicitly, as a
                    // popup move does. Guard: test/move-tab-context-pane.spec.js.
                    let front = true;
                    try { front = Services.wm.getMostRecentWindow("navigator:browser") === targetWin; } catch (e) {}
                    if (noFocus || !front) {
                        // Background arrival (popup move): a window-explicit
                        // UNLOADED add — no Reader.open (routes by focus +
                        // selects the new tab). Loads lazily when the user
                        // selects it; the current window keeps focus and
                        // selection. The add is synchronous, so rename/position/
                        // pin the EXACT returned tab here — the generic place()
                        // poll matches by itemID and can grab a pre-existing
                        // duplicate of the same item instead.
                        const r = Z_Tabs.add({
                            type: isNote ? "note-unloaded" : "reader-unloaded",
                            data: { itemID },
                            select: false,
                            preventJumpback: true,
                        });
                        if (r && r.id) {
                            let nid = r.id;
                            try {
                                const sid = payload && payload.sourceTabId;
                                if (sid && sid !== nid && /^tab-/.test(String(sid)) && this._wvRenameTab(targetWin, nid, sid)) nid = sid;
                            } catch (e) {}
                            try {
                                if (typeof Z_Tabs.move === "function") {
                                    const clamped = Math.max(wvFirstMovableIndex(Z_Tabs), Math.min(targetIndex, Z_Tabs._tabs.length - 1));
                                    Z_Tabs.move(nid, clamped);
                                }
                            } catch (e) {}
                            try {
                                const tab = Z_Tabs._tabs.find((t: any) => t && t.id === nid);
                                const curIdx = tab ? Z_Tabs._tabs.indexOf(tab) : -1;
                                if (curIdx <= maxOtherPinned && curIdx > 0) {
                                    const item: any = Zotero.Items.get(itemID);
                                    if (item) { this._pinnedTabsAdd(item.libraryID, item.key); this._applyPinnedTabs(targetWin); }
                                }
                            } catch (e) {}
                        }
                        return;
                    } else if (isNote) {
                        const ZP: any = (targetWin as any).ZoteroPane;
                        if (ZP && typeof ZP.openNote === "function") ZP.openNote(itemID, { openInWindow: false });
                        else if (ZP && typeof ZP.viewNote === "function") ZP.viewNote(itemID);
                    } else {
                        try { if (targetWin.focus) targetWin.focus(); } catch (e) {}
                        (Zotero.Reader as any).open(itemID, null, { openInWindow: false, allowDuplicate: true });
                    }
                } catch (e) { Zotero.debug("[Weavero] _wvMoveTabBetweenMains open err: " + e); }
                place();
            };
            // Defer the open a tick so the source tab's final state write lands
            // before the new tab reads it back (mirrors _moveReaderToTab's 120ms).
            const st = (targetWin && targetWin.setTimeout) ? targetWin.setTimeout.bind(targetWin) : setTimeout;
            st(open, 140);
        } catch (e) {
            Zotero.debug("[Weavero] _wvMoveTabBetweenMains err: " + e);
        }
    }

    /** Multi-select main→main: move EVERY selected source tab to the target main
     *  window, landing them contiguously from the drop slot (Firefox-style).
     *  With the no-reload swap on it runs in three phases, all hidden so nothing
     *  half-loaded ever flashes: PHASE 1 opens every donor in the BACKGROUND (the
     *  target's current active tab keeps showing); PHASE 2 commits the docshell
     *  swaps sequentially behind the scenes and closes the sources; PHASE 3
     *  reveals — selects the DRAGGED tab (now holding live content) and restores
     *  the multi-selection on the moved tabs. Mirrors Firefox's <tabs> drop
     *  handler, which selects the dragged tab and re-ranges the selection
     *  (addRangeToMultiSelectedTabs). */
    async _wvMoveSelectionBetweenMains(srcWin, targetWin, ids, targetIndex, maxOtherPinned, draggedId?: any) {
        try {
            const ZT: any = srcWin && (srcWin as any).Zotero_Tabs;
            if (!ZT || !ZT._tabs || !targetWin || !ids || !ids.length) return;
            const payloads: any[] = [];
            for (const id of ids) {
                const t = ZT._tabs.find((x: any) => x && x.id === id);
                const iid = t && t.data && t.data.itemID;
                // Prefix match: main-window note tabs can be note-unloaded /
                // note-loading — strict === "note" routed unloaded notes down
                // the READER path (wedged at "Loading…"; same family as the
                // group-migrate note-type bug).
                if (iid != null) payloads.push({ itemID: iid, sourceTabId: id, tabType: t.type || "", readerType: String(t.type || "").indexOf("note") === 0 ? "note" : "" });
            }
            if (!payloads.length) return;
            // On a DRAG-DROP, Firefox makes the *dragged* tab the destination's
            // active tab — `adoptTab(tab, {selectTab: tab == draggedTab})` in the
            // <tabs> drop handler (tabs.js). (That's distinct from the context-menu
            // "Move to New Window" command, replaceTabsWithWindow, which keeps the
            // source's active tab.) So swap the dragged tab foreground and adopt
            // the rest in the background "without switching". Fall back to the
            // source-active tab, then the first, if no dragged id was passed.
            let activeId: any = draggedId;
            if (!payloads.some((p) => p.sourceTabId === activeId)) {
                try { activeId = ZT.selectedID; } catch (e) { activeId = null; }
            }
            if (!payloads.some((p) => p.sourceTabId === activeId)) activeId = payloads[0].sourceTabId;
            try { if (srcWin._wvSelTabIDs && srcWin._wvSelTabIDs.clear) srcWin._wvSelTabIDs.clear(); this._wvTabMultiSelSync(srcWin); } catch (e) {}

            // Assign each tab its drop-slot index in source order.
            const baseIdx = (typeof targetIndex === "number") ? targetIndex : 1;
            // Each one placed among the pins and pinned moves their end by one.
            payloads.forEach((p: any, i: number) => { p._idx = baseIdx + i; p._maxPinned = maxOtherPinned + i; });

            const Reader: any = Zotero.Reader;
            const resolveSrc = (tabId: any) => {
                let S: any = null;
                try { if (typeof Reader.getByTabID === "function") S = Reader.getByTabID(tabId); } catch (e) {}
                if (!S) S = (Reader._readers || []).find((r: any) => r && r.tabID === tabId && !wvReaderGone(r));
                return (S && S._iframe && typeof S._iframe.swapDocShells === "function" && S._internalReader) ? S : null;
            };

            // Partition into no-reload-swappable jobs vs. classic (notes or no
            // live source) which go through close+reopen.
            const swapJobs: any[] = [];
            const classicPls: any[] = [];
            for (const pl of payloads) {
                const isNote = pl.readerType === "note" || String(pl.tabType || "").indexOf("note") === 0;
                const S = !isNote ? resolveSrc(pl.sourceTabId) : null;
                if (S) swapJobs.push({ pl, S }); else classicPls.push(pl);
            }

            const newSelIds: any[] = [];   // new tab ids to re-multi-select in the target
            let activeNewId: any = null;   // new id of the dragged tab → becomes active

            // PHASE 1 — open every donor in the BACKGROUND so the target's current
            // active tab keeps showing: no half-loaded reader ever flashes (that
            // was the flicker). Each Reader.open creates its tab element this task
            // turn and only then loads async (reader.js: `await waitForDataLoad`
            // then `new ReaderTab`), so firing them all without awaiting between
            // makes them appear in one paint. Then wait for each shell.
            if (swapJobs.length) {
                // The donors open in the window in front (see _wvSwapOpenDonor):
                // wait for the target, bounded. A donor elsewhere is refused by
                // _wvSwapWaitShell, dropped in its own window, and its tab goes
                // the classic way. The target's library focus is set aside
                // first, as for one tab (_wvMoveParkTargetFocus): its library
                // tab stays selected until every swap is committed.
                const parked = this._wvMoveParkTargetFocus(targetWin);
                try { if (targetWin.focus) targetWin.focus(); } catch (e) {}
                if (!(await this._wvAwaitFrontMain(targetWin, 1000))) this._wvMoveUnparkTargetFocus(targetWin, parked);
                for (const job of swapJobs) {
                    try { if (targetWin.focus) targetWin.focus(); } catch (e) {}
                    try { job.donorPromise = Reader.open(job.pl.itemID, null, { openInWindow: false, allowDuplicate: true, openInBackground: true }); }
                    catch (e) { job.donorPromise = Promise.resolve(null); }
                }
                for (const job of swapJobs) {
                    try { job.donor = wvOpenedInstance(await job.donorPromise); } catch (e) { job.donor = null; }
                    job.ready = job.donor ? await this._wvSwapWaitShell(job.donor, targetWin) : false;
                    if (job.donor && !job.ready) this._wvSwapDropDonor(job.donor, targetWin);
                }
                // PHASE 2 — commit the swaps SEQUENTIALLY (concurrent docshell
                // surgery corrupts readers) while every tab stays HIDDEN: swap the
                // live content in, close each source, slide to the drop slot. The
                // target's pre-existing active tab is still what's on screen, so
                // none of this is visible — no flicker. Commit in source order.
                for (const job of swapJobs) {
                    if (job.ready && job.donor) {
                        try {
                            await this._wvSwapCommitDonor(srcWin, targetWin, job.S, job.donor, job.pl, job.pl._idx, job.pl._maxPinned);
                            // The id the tab has now: the commit gives it its
                            // original id back (_wvRenameTab), and the donor's
                            // names no tab -- with it the dragged tab was never
                            // selected and the moved tabs not multi-selected
                            // (2026-11-24). Guard: test/move-tab-context-pane.spec.js.
                            newSelIds.push(job.S.tabID);
                            if (job.pl.sourceTabId === activeId) activeNewId = job.S.tabID;
                        } catch (e) {}
                    } else {
                        try { this._wvClassicMoveTabBetweenMains(srcWin, targetWin, job.pl, job.pl._idx, job.pl._maxPinned); } catch (e) {}
                    }
                }
            }

            // Classic moves (notes / swap-off / no live source).
            for (const pl of classicPls) {
                try { this._wvClassicMoveTabBetweenMains(srcWin, targetWin, pl, pl._idx, pl._maxPinned); } catch (e) {}
            }

            // PHASE 3 — reveal. Select the dragged tab (now holding its live
            // content → one clean switch, no flash) and RESTORE the multi-selection
            // on the moved tabs, mirroring Firefox's drop handler, which both
            // selects the dragged tab and re-ranges the selection
            // (addRangeToMultiSelectedTabs).
            try {
                const ZTt: any = targetWin.Zotero_Tabs;
                if (activeNewId && ZTt && typeof ZTt.select === "function") ZTt.select(activeNewId);
                if (newSelIds.length > 1) {
                    if (!targetWin._wvSelTabIDs) targetWin._wvSelTabIDs = new Set();
                    targetWin._wvSelTabIDs.clear();
                    for (const nid of newSelIds) targetWin._wvSelTabIDs.add(nid);
                    this._wvTabMultiSelSync(targetWin);
                }
            } catch (e) {}
        } catch (e) { Zotero.debug("[Weavero] _wvMoveSelectionBetweenMains err: " + e); }
    }

    /** Wire dragstart / dragend on the tab-bar container so dragging a
     *  regular tab INTO the pinned region pins it, and dragging a pinned
     *  tab OUT of the pinned region unpins it.
     *
     *  "Pinned region" = slots [1, maxOtherPinned] where maxOtherPinned
     *  is the highest index among currently-pinned tabs OTHER than the
     *  dragged one. Equivalent rule: a regular tab is being pinned if its
     *  final index ≤ maxOtherPinned; a pinned tab is being unpinned if
     *  its final index > maxOtherPinned. Drag-reorders that stay within
     *  the same region take no action (the existing _applyPinnedTabs
     *  sync to Zotero's order handles that).
     *
     *  We use dragend (not dragover/Z_Tabs.move) so the decision runs
     *  once on the final position — Zotero fires many move() calls during
     *  a drag for live preview. */
    /** Wrap a main window's `moveToNewWindow` reader hook so the tab context
     *  menu's "Move to New Window" goes through the no-reload tear-off (single
     *  tab) or multi-tab tear-off (when the target is part of a multi-selection),
     *  falling back to the original (reload) hook for notes / non-swappable /
     *  failure. The wrapper delegates to the LIVE plugin, so it stays correct
     *  across hot-reloads; idempotent per window's hook table. */
    _wvWrapMoveToNewWindowHook(win: any) {
        try {
            // Zotero moves the live reader itself there, and this route closed
            // the tab for a reader window that no longer exists: the document
            // was lost, no window, no error (zotero#6035, 2026-11-06).
            if (wvNativeWindows()) return;
            const ZT: any = win && (win as any).Zotero_Tabs;
            const hooks: any = ZT && ZT.tabHooks && ZT.tabHooks.moveToNewWindow;
            if (!hooks || hooks._wvWrapped) return;
            const origReader = hooks.reader;
            if (typeof origReader !== "function") return;
            hooks._wvOrigReader = origReader;
            hooks.reader = async (tab: any, tabIndex: any) => {
                try {
                    const lp: any = (Zotero as any).Weavero?.plugin;
                    if (lp && tab && tab.id) {
                        // Multi-select aware: if the target is one of several
                        // selected tabs, tear them ALL out together (like the drag).
                        const targets = lp._wvTabMultiSelTargets ? lp._wvTabMultiSelTargets(win, tab.id) : [tab.id];
                        if (targets && targets.length > 1 && lp._wvMainTearOffTabs) {
                            lp._wvMainTearOffTabs(win, targets);
                            return;
                        }
                        const Reader: any = Zotero.Reader;
                        let S: any = null;
                        try { if (Reader.getByTabID) S = Reader.getByTabID(tab.id); } catch (e) {}
                        const iid = tab.data && tab.data.itemID;
                        if (lp._wvSwapTearOffToWindow && S && S._iframe
                                && typeof S._iframe.swapDocShells === "function" && S._internalReader && iid != null) {
                            const newWin = await lp._wvSwapTearOffToWindow(win, S, iid);
                            if (newWin) return;       // no-reload succeeded
                        }
                    }
                } catch (e) { Zotero.debug("[Weavero] moveToNewWindow wrap err: " + e); }
                return origReader(tab, tabIndex);     // classic fallback
            };
            hooks._wvWrapped = true;
        } catch (e) { Zotero.debug("[Weavero] _wvWrapMoveToNewWindowHook err: " + e); }
    }

    /** Zotero 9/10: give the window's tab hook and context pane their own
     *  functions back (destroy). Both stayed Weavero's after a disable until
     *  1.0.5-dev.7 (alignment review 2026-11-11; zzz-disable-leftovers.spec.js
     *  sweeps them on a Zotero without its own windows). */
    _wvUnwrapMoveToNewWindowHook(win: any) {
        try {
            const hooks: any = win && win.Zotero_Tabs && win.Zotero_Tabs.tabHooks && win.Zotero_Tabs.tabHooks.moveToNewWindow;
            if (hooks && hooks._wvOrigReader) hooks.reader = hooks._wvOrigReader;
            if (hooks) { delete hooks._wvOrigReader; delete hooks._wvWrapped; }
        } catch (e) {}
    }

    _wvUnguardContextPaneCrossWindow(win: any) {
        try {
            const cp: any = win && win.document && win.document.getElementById("zotero-context-pane-inner");
            if (!cp) return;
            wvUnwrap(cp, "_handleTabSelect", "crossWindowGuard");
            delete cp._wvCrossWindowGuarded;   // the stamp before wvWrap
        } catch (e) {}
    }

    _wireTabBarDrag(win) {
        try {
            if (!win || !win.document) return;
            // Make the tab context menu's "Move to New Window" no-reload too (it
            // calls the moveToNewWindow hook directly, bypassing the dragend path).
            try { this._wvWrapMoveToNewWindowHook(win); } catch (e) {}
            const doc = win.document;
            const container = doc.getElementById("tab-bar-container");
            if (!container) return;
            const self = this;
            // Keyed, instance-tagged listeners (lib/listen.ts): a reload replaces
            // the previous instance's six handlers instead of keeping them (the
            // boolean `_wvPinDragWired` stamp made the new instance skip, so the
            // old build's drag code ran until a restart; wiring slice 3).
            const on = wvListener((this as any)._wvWireTag());
            on(container, "tabBarDrag:dragstart", "dragstart", (e: any) => {
                try {
                    const tabNode = e.target && e.target.closest && e.target.closest(".tab[data-id]");
                    let tabID = tabNode ? tabNode.getAttribute("data-id") : null;
                    if (!tabID) {
                        // A loose pin is dragged by its MIRROR (the real tab is hidden).
                        const m = e.target && e.target.closest && e.target.closest(".wv-pinned-mirror[data-tab-id]");
                        if (m) tabID = m.getAttribute("data-tab-id");
                    }
                    if (!tabID || wvIsLibraryTabID(tabID)) return;
                    // The arrow for the whole tab drag, as Firefox sets it
                    // (drag-and-drop.js: `dt.mozCursor = "default"`). Windows
                    // otherwise draws its no-entry sign over the page, where a
                    // release tears the tab off into its own window (MJT
                    // 2026-10-19). A Windows-only property, ignored elsewhere.
                    try { if (e.dataTransfer) e.dataTransfer.mozCursor = "default"; } catch (_) {}
                    const Z_Tabs: any = (win as any).Zotero_Tabs;
                    if (!Z_Tabs) return;
                    const zotTab = Z_Tabs._tabs.find((t: any) => t && t.id === tabID);
                    if (!zotTab) return;
                    // What an earlier drag or move left: a tab closed by its drop ends in no
                    // dragend here, and a tear-off of several tabs asks to skip the next one
                    // after its own (reader.ts _wvMainTearOffTabs). This tab then stayed put.
                    for (const p of [self, wvLivePlugin()] as ({ _wvSuppressNextTearOff?: boolean; _wvTabDrag?: unknown; _wvPageTabDrag?: unknown } | null)[]) if (p) { p._wvSuppressNextTearOff = false; p._wvTabDrag = p._wvPageTabDrag = null; }
                    const k = self._tabPinKey(zotTab);
                    if (!k) { self._wvPtDragStart(win, zotTab, e); return; }
                    self._wvTabDrag = {
                        tabID,
                        libraryID: k.libraryID,
                        itemKey: k.itemKey,
                        // Captured so a standalone reader window can mount this
                        // tab when it's dropped on its strip (increment 3a), and
                        // render a faithful drop-preview ghost (title + icon).
                        itemID: (zotTab.data && zotTab.data.itemID) || null,
                        tabType: zotTab.type || null,
                        title: zotTab.title || "",
                        readerType: (() => {
                            try {
                                const iid = zotTab.data && zotTab.data.itemID;
                                const it: any = iid && Zotero.Items.get(iid);
                                return (it && it.attachmentReaderType) || "";
                            } catch (e) { return ""; }
                        })(),
                        // Zotero's own pin where Zotero pins any tab (b08cc35a50),
                        // else Weavero's item-keyed store.
                        wasPinned: (typeof zotTab.pinned === "boolean" && wvZoteroPinsTabs()) ? zotTab.pinned : self._pinnedTabsHas(k.libraryID, k.itemKey),
                        initialIndex: Z_Tabs._tabs.indexOf(zotTab),
                    };
                    // Cross-main-window move: stamp the drag so ANOTHER main
                    // window's strip can absorb it. The merge ghost reads
                    // `_wvMergeDragInfo`; the drop reads the MIME payload +
                    // `_wvMainTabDragSourceWin` (to close the source tab).
                    // Same-window drags carry it too, but dragover/drop ignore
                    // it when source === target, so native reorder/pin is
                    // untouched.
                    try {
                        const isNote = String(zotTab.type || "").indexOf("note") === 0;
                        const mergeRt = isNote ? "note" : (self._wvTabDrag.readerType || "");
                        // Zotero's tab bars take a tab from another window
                        // themselves ("zotero/tab", zotero#6035).
                        if (e.dataTransfer && !wvNativeWindows()) {
                            e.dataTransfer.setData("application/x-weavero-tab-move", JSON.stringify({
                                itemID: self._wvTabDrag.itemID,
                                readerType: mergeRt,
                                tabType: zotTab.type || "",
                                sourceTabId: tabID,
                            }));
                        }
                        // Set on the LIVE plugin (not the closure `self`):
                        // after a reload the old listeners keep firing with a
                        // stale `self`, but every window reads the single live
                        // Zotero.Weavero.plugin — so the source-window ref and
                        // ghost info must live there to be seen cross-window.
                        // The LIVE plugin only (never a `|| self` fallback: a dead
                        // instance's fields are read by nobody).
                        const lp: any = wvLivePlugin();
                        if (lp) {
                            if (!wvNativeWindows()) lp._wvMainTabDragSourceWin = win;
                            // Mirror _wvTabDrag onto the LIVE plugin too: a reader
                            // window's drop reads `Zotero.Weavero.plugin._wvTabDrag`
                            // (mainTabDrag()), but after a hot-reload this dragstart's
                            // `self` is the OLD instance, so a self-only write left the
                            // live plugin's _wvTabDrag null → main→reader drops were
                            // misrouted to the reader↔reader path (Base mount, source
                            // not closed → tear-off into a new window).
                            lp._wvTabDrag = self._wvTabDrag;
                            if (!wvNativeWindows()) lp._wvMergeDragInfo = {
                                itemID: self._wvTabDrag.itemID,
                                title: self._wvTabDrag.title || "",
                                readerType: mergeRt,
                            };
                        }
                    } catch (er3) {}
                    // No OS drag image is built here any more. A multi-drag
                    // used to stack CLONES of every selected tab inside
                    // #tab-bar-container for setDragImage -- an image the
                    // tab-groups dragstart (one listener later) replaced with a
                    // 1px canvas, since the sliding gap lifts the real tab. The
                    // clones were not free: the tab-bar observer ran every
                    // apply over duplicate .tab nodes in the microtask between
                    // the two listeners, 42 ms of the ~300 ms MJT felt before
                    // the tabs started moving (ring, 2026-10-16).
                    //
                    // Reader scroll locks + reader-window overlays go OFF the
                    // dragstart's critical path: 36 ms synchronously on six
                    // PDF readers (the same ring). The OS autoscroll they
                    // prevent needs the pointer to dwell at a reader's edge,
                    // so an idle slot within 300 ms is early enough; dragend
                    // cancels a slot that has not run.
                    try {
                        try { if (win._wvReaderLockIdle && win.cancelIdleCallback) win.cancelIdleCallback(win._wvReaderLockIdle); } catch (eI) {}
                        if (typeof win.requestIdleCallback === "function") {
                            win._wvReaderLockIdle = win.requestIdleCallback(() => {
                                win._wvReaderLockIdle = null;
                                const t0 = Date.now();
                                try { (self as any)._wvShowReaderDragOverlays(); } catch (e2) {}
                                try { (self as any)._wvTGDbg("reader locks (idle) " + (Date.now() - t0) + "ms"); } catch (e3) {}
                            }, { timeout: 300 });
                        } else {
                            (self as any)._wvShowReaderDragOverlays();
                        }
                    } catch (er2) {}
                } catch (er) {}
            }, true);
            // The pin/unpin verdict the drop WOULD commit, for the live preview:
            // from the slot the sliding gap previews (tab-groups.ts
            // _wvComputeDrop, stored on win._wvGapResult with the pinned
            // region's end), the same rule _wvCommitGapDrop applies. Never from
            // the tab's live index: the gap drag leaves the tab array untouched
            // until the commit, so the index is the pre-drag one (it previewed
            // "unpin" for the last pin wherever it hovered, 2026-10-15). This
            // listener runs before tab-groups' for the same dragover, so it
            // reads the previous event's slot -- one event's lag.
            // Returns "pin" | "unpin" | "".
            const computePreview = (drag: any) => {
                try {
                    const res = (win as any)._wvGapResult;
                    if (!drag || !res || typeof res.slot !== "number") return "";
                    const regionEnd = typeof res.firstNonPinnedZIdx === "number" ? res.firstNonPinnedZIdx : 1;
                    // Pins in a row of their own: the row under the cursor decides.
                    const pinHere = res.rows ? !!res.inPins : res.slot < regionEnd;
                    const unpinHere = res.rows ? !res.inPins : res.slot > regionEnd;
                    if (!drag.wasPinned && pinHere) return "pin";
                    if (drag.wasPinned && !res.joinGroupId && unpinHere) return "unpin";
                    return "";
                } catch (er) { return ""; }
            };
            // Drop-position helpers (shared by the cross-main branch): the
            // Z_Tabs index a drop at clientX targets, and the rightmost OTHER
            // currently-pinned slot (≤ it → land in the pinned region → pin).
            // `icons`: among the pinned icons too; not for a page tab, which is never pinned.
            const dropTargetIndex = (clientX: number, icons = true): number => {
                const at = self._wvTabIndexFromX(win, clientX, icons);
                return at === null ? win.Zotero_Tabs._tabs.length : at;
            };
            const rightmostOtherPinned = () => {
                const Z_Tabs: any = (win as any).Zotero_Tabs;
                let maxOtherPinned = 0;
                try {
                    for (let i = wvFirstDocTab(Z_Tabs._tabs); i < Z_Tabs._tabs.length; i++) {
                        const t = Z_Tabs._tabs[i];
                        const k = self._tabPinKey(t);
                        if (!k) continue;
                        if ((win as any)._wvPinnedTabIDs instanceof Set ? (win as any)._wvPinnedTabIDs.has(t.id) : self._pinnedTabsHas(k.libraryID, k.itemKey)) maxOtherPinned = i;
                    }
                } catch (er) {}
                return maxOtherPinned;
            };
            // Live preview during drag: as the dragged tab crosses into /
            // out of the pinned region (each Z_Tabs.move reflows the DOM),
            // toggle the data-wv-pin-preview attribute on its tab node.
            // CSS does the rest (icon-only collapse with accent outline /
            // full-width with dashed outline).
            on(container, "tabBarDrag:dragover", "dragover", (e: any) => {
                try {
                    // Cross-window merge: a drag carrying our reader-merge
                    // MIME (set on the .wv-window-tab in a standalone reader)
                    // must preventDefault so the drop event fires here. The
                    // types check is needed in BOTH dragover AND drop —
                    // browsers won't let us getData() in dragover, only test
                    // membership via .types.
                    try {
                        const types = e.dataTransfer && e.dataTransfer.types;
                        const arr = types ? (Array.from(types) as string[]) : [];
                        const liveP: any = (Zotero as any).Weavero?.plugin;
                        const isReaderMerge = arr.indexOf("application/x-weavero-reader-merge") >= 0;
                        // Cross-main move: a tab dragged from ANOTHER main
                        // window's strip (source !== this window). Same-window
                        // drags carry the MIME too, but are left to the native
                        // reorder/pin path below.
                        const isCrossMain = arr.indexOf("application/x-weavero-tab-move") >= 0
                            && liveP && liveP._wvMainTabDragSourceWin
                            && liveP._wvMainTabDragSourceWin !== win;
                        if (isReaderMerge || isCrossMain) {
                            e.preventDefault();
                            e.dataTransfer.dropEffect = "move";
                            // Render a ghost tab at the drop position — same
                            // blue outline + sizing as the pin/unpin preview
                            // (icon-only inside the pinned region, full width
                            // otherwise). Lives inside the regular .tabs
                            // container; pushed aside as the cursor moves.
                            const regulars: any = doc.querySelector(
                                "#tab-bar-container .tabs-wrapper .tabs");
                            if (!regulars) return;
                            // Find ghost (create if first time). Populate
                            // its contents to mirror what a real merged tab
                            // would look like: the item's type icon on the
                            // left and the tab's title text. Payload sits on
                            // `_wvMergeDragInfo` (set by reader dragstart;
                            // dragover can't getData() the MIME).
                            let ghost: any = doc.querySelector("#tab-bar-container .wv-merge-ghost");
                            // Read mergeInfo from the LIVE plugin instance via
                            // Zotero.Weavero.plugin — not via the captured `self`
                            // closure. Plugin reload swaps the WeaveroPlugin
                            // instance; until 2026-10-12 the dragover handler
                            // stayed wired to the container (boolean guard, now
                            // a keyed wvListen) and so `self` would point at the OLD,
                            // destroyed instance whose `_wvMergeDragInfo` is
                            // null. Symptom: every cross-window drag falls into
                            // the default `attachmentPDF` icon branch.
                            const livePlugin: any = (Zotero as any).Weavero?.plugin;
                            const info: any = (livePlugin && livePlugin._wvMergeDragInfo) || {};
                            if (!ghost) {
                                ghost = wvHtmlEl(doc, "div");
                                ghost.className = "tab wv-merge-ghost";
                                wvHtmlEl(doc, "span", "icon icon-css tab-icon icon-item-type", undefined, ghost);
                                wvHtmlEl(doc, "div", "tab-name", undefined, ghost);
                            }
                            // Refresh icon + title each pass — info is set
                            // once at dragstart, but we keep it cheap and
                            // idempotent in case of edge cases.
                            const iconNode = ghost.querySelector(".tab-icon");
                            const nameNode = ghost.querySelector(".tab-name");
                            if (iconNode) {
                                // Map readerType ("pdf" / "epub" / "snapshot" /
                                // "note") to the data-item-type Zotero uses
                                // for tab icons. The real attribute values
                                // are camelCase (attachmentPDF / attachmentEPUB
                                // / attachmentSnapshot / note) — kebab-case
                                // won't match Zotero's CSS rule.
                                const rt = String(info.readerType || "").toLowerCase();
                                let itemType = rt === "note" ? "note"
                                    : rt === "epub" ? "attachmentEPUB"
                                    : rt === "snapshot" ? "attachmentSnapshot"
                                    : "attachmentPDF";
                                // Derive from the ITEM when possible — a payload
                                // with a blank/odd readerType otherwise defaults
                                // every ghost to a PDF icon (a dragged NOTE tab
                                // showed a PDF ghost).
                                try {
                                    if (info.itemID != null) {
                                        const it: any = Zotero.Items.get(info.itemID);
                                        const n = it && it.getItemTypeIconName && it.getItemTypeIconName(true);
                                        if (n) itemType = n;
                                    }
                                    else if (info.icon) itemType = info.icon;   // a page tab
                                } catch (er4) {}
                                iconNode.setAttribute("data-item-type", itemType);
                            }
                            if (nameNode) nameNode.textContent = info.title || "";
                            // It goes before `before`, a tab or the icon of a pinned one, or at the
                            // end; with the pins' look when the drop would pin it.
                            const page = info.itemID == null && !!info.icon;
                            const slot = self._wvTabSlotAtX(win, e.clientX, !page);
                            const before: any = slot.els[slot.i] || null;
                            const wouldPin = !page && dropTargetIndex(e.clientX) <= rightmostOtherPinned();
                            ghost.classList.toggle("wv-merge-ghost-pin", wouldPin);
                            ghost.classList.toggle("wv-merge-ghost-regular", !wouldPin);
                            // The stack a same-window multi-drag shows on the held
                            // tab (one card for two travelling tabs, two for more),
                            // from the SOURCE window's selection: a reader strip
                            // (_wvMergeDragSourceWin + the payload's sourceTabId) or
                            // another main window (_wvMainTabDragSourceWin + the
                            // dragged tab). MJT 2026-10-16: the cross-window preview
                            // showed "only one ring compared to 2 for same window".
                            try {
                                let n = 1;
                                const srcR: any = livePlugin && livePlugin._wvMergeDragSourceWin;
                                const srcM: any = livePlugin && livePlugin._wvMainTabDragSourceWin;
                                if (srcR && srcR !== win && info.sourceTabId != null && typeof livePlugin._wvWTMultiSelTargets === "function") {
                                    n = (livePlugin._wvWTMultiSelTargets(srcR, info.sourceTabId) || []).length || 1;
                                } else if (srcM && srcM !== win && typeof livePlugin._wvTabMultiSelTargets === "function") {
                                    const dId = livePlugin._wvTabDrag && livePlugin._wvTabDrag.tabID;
                                    if (dId) n = (livePlugin._wvTabMultiSelTargets(srcM, dId) || []).length || 1;
                                }
                                const want = n >= 3 ? "big" : n === 2 ? "small" : null;
                                if (want) { if (ghost.getAttribute("data-wv-stack") !== want) ghost.setAttribute("data-wv-stack", want); }
                                else ghost.removeAttribute("data-wv-stack");
                            } catch (erS) {}
                            // Position the ghost.
                            const row: any = before ? before.parentNode : regulars;
                            if (ghost.parentNode !== row || ghost.nextSibling !== before) row.insertBefore(ghost, before);
                            return;   // skip pin-preview logic for cross-window drag
                        }
                    } catch (er2) {}
                    const drag = self._wvTabDrag;
                    if (!drag) return;
                    // The preview goes on the element being DRAGGED: the real
                    // tab, or its mirror when the tab is hidden behind one (a
                    // loose pin) -- the attribute on the hidden tab showed
                    // nothing, so a pin dragged out never grew into a tab and
                    // (MJT 2026-10-15) "the preview should expand".
                    let target: any = doc.querySelector('#tab-bar-container .tab[data-id="' + drag.tabID + '"]');
                    if (!target || target.getBoundingClientRect().width < 1) {
                        target = doc.querySelector('#wv-pinned-mirrors .wv-pinned-mirror[data-tab-id="' + drag.tabID + '"]') || target;
                    }
                    if (!target) return;
                    const verdict = computePreview(drag);
                    const cur = target.getAttribute("data-wv-pin-preview") || "";
                    if (verdict === cur) return;
                    // Each preview change goes to the drag ring (Zotero._wvGroupDnDLog):
                    // MJT's "a pin dragged past a normal tab stays an icon" (2026-11-11)
                    // did not reproduce in the runner, so a real drag records its why.
                    try {
                        const g = (win as any)._wvGapResult;
                        (self as any)._wvTGDbg("pin-preview " + (cur || "-") + "->" + (verdict || "-") + " tab=" + drag.tabID
                            + " wasPinned=" + !!drag.wasPinned + " el=" + (target.classList.contains("wv-pinned-mirror") ? "mirror" : "tab")
                            + (g ? " slot=" + g.slot + " end=" + g.firstNonPinnedZIdx + " rows=" + !!g.rows + " inPins=" + !!g.inPins + " join=" + (g.joinGroupId || "-") : " gap=none"));
                    } catch (eT) {}
                    // The UNPIN preview takes the width a normal tab has in this
                    // strip right now (tabs shrink as the bar fills), so it shows
                    // what the drop gives -- not its own title-driven width (a
                    // long title grew to 200px + paddings beside 120px tabs, MJT
                    // 2026-10-16).
                    if (verdict) target.setAttribute("data-wv-pin-preview", verdict);
                    else target.removeAttribute("data-wv-pin-preview");
                    if (verdict === "unpin") {
                        try {
                            // The strip is a flex row: widening the preview shrinks
                            // the other tabs (the chip and gaps make a closed
                            // formula fragile), so settle on the FIXED POINT where
                            // the preview and its neighbours come out equal: a few
                            // damped steps, each a forced layout, once per entry
                            // into the unpin preview.
                            // A pin in Zotero's own pinned row (a Zotero with its
                            // own windows) grows there: the row gives the growth
                            // back (tab-groups.ts _wvPinRowHold) BEFORE each
                            // measure, or the strip's tabs are read squeezed and
                            // the preview settles narrower than they are (132 vs
                            // 167 px, pinned-drag.spec.js, 2026-11-10).
                            const hold = () => { try { (self as any)._wvPinRowHold((win as any)._wvDragGeom); } catch (eH) {} };
                            hold();
                            // The reference tabs: the scrolling strip's unpinned ones.
                            // Not `:first-child` -- that was an older Zotero's fixed
                            // library tab; with its own windows the strip's first
                            // child is a tab like any other, and Zotero's pinned row
                            // (`.pinned-tabs > .tabs`) also matched `.tabs > .tab`.
                            const strip = doc.querySelector("#tab-bar-container .tabs-wrapper .tabs") || doc.querySelector("#tab-bar-container .tabs");
                            const regs = Array.from(strip ? strip.querySelectorAll(":scope > .tab:not(.wv-pinned-tab)") : [])
                                .filter((t: any) => t !== target && !t.hasAttribute("data-wv-pin-preview") && !wvIsFixedLibraryTab(t.getAttribute("data-id"))
                                    && t.getBoundingClientRect().width > 1) as any[];
                            try { (self as any)._wvTGDbg("pin-preview unpin refs=" + regs.length); } catch (eT) {}
                            const avg = () => regs.reduce((s: number, t: any) => s + t.getBoundingClientRect().width, 0) / regs.length;
                            if (regs.length) {
                                let W = avg();
                                for (let i = 0; i < 5; i++) {
                                    target.style.setProperty("--wv-unpin-w", Math.round(W) + "px");
                                    hold();
                                    wvTouch(target.offsetWidth);
                                    const now = avg();
                                    if (Math.abs(now - W) <= 1) break;
                                    W = (W + now) / 2;
                                }
                            } else {
                                target.style.removeProperty("--wv-unpin-w");
                            }
                        } catch (erW) {}
                    } else {
                        try { target.style.removeProperty("--wv-unpin-w"); } catch (erW) {}
                    }
                } catch (er) {}
            }, true);
            const clearMergeMarkers = () => {
                try {
                    container.removeAttribute("data-wv-merge-target");   // legacy
                    for (const n of doc.querySelectorAll(".tab[data-wv-merge-drop]")) {
                        n.removeAttribute("data-wv-merge-drop");
                    }
                    for (const g of doc.querySelectorAll(".wv-merge-ghost")) g.remove();
                } catch (er) {}
            };
            on(container, "tabBarDrag:drop", "drop", (e: any) => {
                try {
                    // Measured while the preview stands: without it the bar closes up, and the same X was one tab further (2026-12-27).
                    const at = dropTargetIndex(e.clientX), atPage = dropTargetIndex(e.clientX, false);
                    clearMergeMarkers();
                    const types = e.dataTransfer && e.dataTransfer.types;
                    const arr = types ? (Array.from(types) as string[]) : [];
                    // Cross-main-window move: a reader/note tab dragged from
                    // ANOTHER main window's strip. Close it in its own window
                    // and reopen it here at the drop slot. Same-window drags
                    // (source === this window) fall through to native reorder.
                    if (arr.indexOf("application/x-weavero-tab-move") >= 0) {
                        const live: any = (Zotero as any).Weavero?.plugin;
                        const srcWin = live && live._wvMainTabDragSourceWin;
                        if (live && srcWin && srcWin !== win) {
                            e.preventDefault();
                            e.stopPropagation();
                            // Mark so the source window's dragend skips its
                            // tear-off path (drop fires before dragend).
                            live._wvSuppressNextTearOff = true;
                            let payload: any = null;
                            try { payload = JSON.parse(e.dataTransfer.getData("application/x-weavero-tab-move")); }
                            catch (er) {}
                            if (payload && payload.page) {
                                const to = Math.max(atPage, rightmostOtherPinned() + 1);
                                // The source window's dragend first: its tab must still be there to hear it.
                                win.setTimeout(() => { wvLivePlugin()?._wvPtMove(srcWin, payload.sourceTabId, win, to); }, 0);
                            }
                            else if (payload && payload.itemID != null
                                    && typeof live._wvMoveTabBetweenMains === "function") {
                                const targetIndex = at, maxOtherPinned = rightmostOtherPinned();
                                // Multi-select: move the whole selection together.
                                const ids = (live._wvTabMultiSelTargets && payload.sourceTabId != null)
                                    ? live._wvTabMultiSelTargets(srcWin, payload.sourceTabId) : null;
                                if (ids && ids.length > 1 && typeof live._wvMoveSelectionBetweenMains === "function") {
                                    try { live._wvMoveSelectionBetweenMains(srcWin, win, ids, targetIndex, maxOtherPinned, payload.sourceTabId); }
                                    catch (er) {}
                                } else {
                                    try { live._wvMoveTabBetweenMains(srcWin, win, payload, targetIndex, maxOtherPinned); }
                                    catch (er) {}
                                }
                            }
                            return;
                        }
                    }
                    if (arr.indexOf("application/x-weavero-reader-merge") < 0) return;
                    e.preventDefault();
                    e.stopPropagation();
                    const raw = e.dataTransfer.getData("application/x-weavero-reader-merge");
                    const data = raw ? JSON.parse(raw) : null;
                    const itemID = data && typeof data.itemID === "number" ? data.itemID : null;
                    if (itemID == null) return;

                    // Compute the drop position → tab index by finding which
                    // existing-tab gap the cursor's clientX falls into (the same
                    // midpoint algorithm Zotero's handleTabBarDragOver uses), plus
                    // the rightmost OTHER pinned slot (drop ≤ it → auto-pin).
                    // Computed BEFORE any mover so BOTH the multi-tab and native
                    // paths can reposition (previously the multi-tab path returned
                    // early and the tab always landed at the end).
                    const Z_Tabs: any = (win as any).Zotero_Tabs;
                    const targetIndex = at, maxOtherPinned = rightmostOtherPinned();

                    // The movers create the new tab behind a deferred setTimeout
                    // (they let the closing reader flush state first), so poll for
                    // it, move it to the target slot, and auto-pin if dropped in
                    // the pinned region.
                    const startTs = Date.now(), had = new Set<string>((win as WvTabsOf).Zotero_Tabs!._tabs.map((t) => t.id));
                    const positionNewTab = () => {
                        try {
                            const item = Zotero.Items.get(itemID);
                            if (!item) return;
                            const late = Date.now() - startTs >= 2000;
                            const tab = wvTabCame<any>(Z_Tabs._tabs, had, itemID, late);
                            if (!tab) {
                                if (!late) win.setTimeout(positionNewTab, 80);
                                return;
                            }
                            try {
                                if (typeof Z_Tabs.move === "function") {
                                    const clamped = Math.max(wvFirstMovableIndex(Z_Tabs), Math.min(targetIndex, Z_Tabs._tabs.length - 1));
                                    Z_Tabs.move(tab.id, clamped);
                                }
                            } catch (er) {}
                            const curIdx = Z_Tabs._tabs.indexOf(tab);
                            if (curIdx <= maxOtherPinned && curIdx > 0) {
                                try {
                                    self._pinnedTabsAdd(item.libraryID, item.key);
                                    self._applyPinnedTabs(win);
                                } catch (er) {}
                            }
                        } catch (er) {}
                    };

                    // Mounted (multi-tab) reader-window tab → route through
                    // _wvWTMoveTabToMain so only THAT tab is closed (not the whole
                    // window), THEN position it like the native path.
                    if (data && data.multiTab && data.sourceTabId != null) {
                        const live: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                        const srcWin = live && live._wvMergeDragSourceWin;
                        if (live && srcWin && typeof live._wvWTMoveTabToMain === "function") {
                            // Multi-select: move every selected reader tab into this
                            // main window together (Firefox-style); else just the one.
                            const ids = (live._wvWTMultiSelTargets)
                                ? live._wvWTMultiSelTargets(srcWin, data.sourceTabId) : [data.sourceTabId];
                            if (ids && ids.length > 1 && typeof live._wvWTMoveSelectionToMain === "function") {
                                try { live._wvWTMoveSelectionToMain(srcWin, ids, win, data.sourceTabId, { targetIndex, maxOtherPinned }); } catch (er) {}
                                return;
                            }
                            // Pass THIS window: the movers default to the anchor
                            // main window, so a drop on a secondary main window
                            // used to land the tab in the wrong window. And pass
                            // the DROP SLOT: the mover's swap-commit runs its own
                            // deferred positioning (~150ms after detach) with
                            // whatever index it holds -- defaulting to END, it
                            // overwrote positionNewTab's earlier correct move and
                            // the tab always landed at the end (2026-07-21).
                            try { live._wvWTMoveTabToMain(srcWin, data.sourceTabId, win, { targetIndex, maxOtherPinned }); } catch (er) {}
                            win.setTimeout(positionNewTab, 200);
                            return;
                        }
                    }
                    // Native single-tab reader / note → its dedicated mover, then
                    // the same reposition. readerType "note" → _moveNoteToTab.
                    const kind = data && data.readerType === "note" ? "note" : "reader";
                    const mover = kind === "note"
                        ? (self as any)._moveNoteToTab?.bind(self)
                        : (self as any)._moveReaderToTab?.bind(self);
                    if (typeof mover !== "function") return;
                    try { mover(itemID, win); } catch (er) {}
                    win.setTimeout(positionNewTab, 200);
                } catch (er) {}
            }, true);
            // Clear merge-drop markers whenever the drag leaves the container
            // or ends entirely (drop / cancel). dragleave fires on EVERY
            // child crossing, so guard with relatedTarget.
            on(container, "tabBarDrag:dragleave", "dragleave", (e: any) => {
                try {
                    if (e.relatedTarget && container.contains(e.relatedTarget)) return;
                    clearMergeMarkers();
                } catch (er) {}
            }, true);
            on(container, "tabBarDrag:dragend", "dragend", () => {
                clearMergeMarkers();
                // A lock slot that has not run yet is dropped (nothing to restore).
                try { if (win._wvReaderLockIdle && win.cancelIdleCallback) { win.cancelIdleCallback(win._wvReaderLockIdle); win._wvReaderLockIdle = null; } } catch (er0) {}
                try { (self as any)._wvHideReaderDragOverlays(); } catch (er) {}
                // Also clear any reader-window drop ghost a main→reader drag left.
                try { (self as any)._wvWTHideAllDropIndicators(); } catch (er) {}
            }, true);
            on(container, "tabBarDrag:dragend2", "dragend", (e: any) => {
                try {
                    // Strip any preview attrs from every tab (defensive — only
                    // the dragged tab should have one, but in case of a stray).
                    for (const n of doc.querySelectorAll(".tab[data-wv-pin-preview], .wv-pinned-mirror[data-wv-pin-preview]")) {
                        n.removeAttribute("data-wv-pin-preview");
                        try { (n as any).style.removeProperty("--wv-unpin-w"); } catch (erW) {}
                    }
                    // Cross-main cleanup (runs on the SOURCE window's dragend).
                    // Clear the shared drag state; if a cross-main drop already
                    // handled this tab (it set the suppress flag and closed the
                    // source tab), skip the tear-off/pin path below.
                    const liveEnd: any = (Zotero as any).Weavero?.plugin;
                    const suppress = !!(liveEnd && liveEnd._wvSuppressNextTearOff);
                    // Read the drag BEFORE clearing the mirrors. On a fresh restart
                    // `self` IS the live plugin, so nulling `liveEnd._wvTabDrag`
                    // below would ALSO null `self._wvTabDrag`, and the tear-off/pin
                    // path would then see no drag — every dragend bailed and tabs
                    // never tore out. (On a hot-reload `self` is the old instance,
                    // so it survived; that's why this only bit after a restart.)
                    const drag = self._wvTabDrag || (liveEnd && (liveEnd._wvTabDrag || liveEnd._wvPageTabDrag));
                    if (liveEnd) {
                        liveEnd._wvSuppressNextTearOff = false;
                        liveEnd._wvMainTabDragSourceWin = null;
                        liveEnd._wvMergeDragInfo = null;
                        liveEnd._wvTabDrag = null;   // mirror cleared (see dragstart)
                        liveEnd._wvPageTabDrag = null;
                    }
                    self._wvTabDrag = null;
                    if (!drag || suppress) return;
                    // Esc: nothing moves. Gecko sends dragend for a cancel too, wherever the pointer is, and over the page
                    // that read as a tear-off (2026-12-27). The order is put back by tab-groups.ts `_wvTabGroupDnDDragEnd`.
                    if (e.dataTransfer && e.dataTransfer.mozUserCancelled) return;
                    const Z_Tabs: any = (win as any).Zotero_Tabs;
                    if (!Z_Tabs) return;
                    const tab = Z_Tabs._tabs.find((t: any) => t && t.id === drag.tabID);
                    if (!tab) return;

                    // TEAR-OFF: if the drop coordinates land OUTSIDE the tab
                    // strip's bounding rect (the user dragged the tab into the
                    // content area or off-screen entirely), use Zotero's
                    // moveToNewWindow hook for the tab's content type. That
                    // hook (defined in tabs.js for `reader` and `note`)
                    // closes the tab and reopens it as a standalone window —
                    // the canonical Zotero tear-off path. Drop position is
                    // detected via the dragend event's clientX/Y compared
                    // against the title-bar container's rect; clientX === 0
                    // && clientY === 0 means "dropped off-window", which we
                    // also treat as tear-off.
                    try {
                        const strip = doc.getElementById("zotero-title-bar");
                        const rect = strip && strip.getBoundingClientRect();
                        // dragend reports (0,0) BOTH for off-window drops AND
                        // for in-window drops nothing accepted (e.g. the empty
                        // title-bar area right of the last tab) — so on (0,0),
                        // fall back to the pointer position tracked during
                        // dragover. Only a genuinely unknown position (no
                        // tracked point either) still reads as off-window.
                        let cx = e.clientX, cy = e.clientY;
                        if (cx === 0 && cy === 0
                                && typeof (win as any)._wvTabDragLastX === "number"
                                && typeof (win as any)._wvTabDragLastY === "number") {
                            cx = (win as any)._wvTabDragLastX;
                            cy = (win as any)._wvTabDragLastY;
                        }
                        const offWindow = (cx === 0 && cy === 0);
                        const outsideStrip = rect && (cx < rect.left || cx > rect.right
                            || cy < rect.top || cy > rect.bottom);
                        // Dropped INSIDE the strip but right of the last tab →
                        // "move to the end", not a tear-off.
                        if (!offWindow && !outsideStrip) {
                            try {
                                const tabEls = doc.querySelectorAll("#tab-bar-container .tab[data-id]");
                                const lastEl: any = tabEls[tabEls.length - 1];
                                const lr = lastEl && lastEl.getBoundingClientRect();
                                if (lr && cx > lr.right && typeof Z_Tabs.move === "function") {
                                    Z_Tabs.move(tab.id, Z_Tabs._tabs.length - 1);
                                }
                            } catch (er) {}
                        }
                        // On a Zotero with its own windows its tab bar's own
                        // dragend tears the tab off (tabBar.jsx handleDragEnd).
                        if ((offWindow || outsideStrip) && !wvNativeWindows()) {
                            // Multi-select tear-out: if several tabs are selected
                            // (and the dragged one is part of the set), tear them ALL
                            // out into one new reader window (Firefox-style). Else
                            // fall through to Zotero's native single-tab
                            // moveToNewWindow hook (preserves the tab's reader state).
                            try {
                                const lp: any = wvLivePlugin();
                                const targets = (lp && lp._wvTabMultiSelTargets && !drag.page)
                                    ? lp._wvTabMultiSelTargets(win, tab.id) : [tab.id];
                                if (lp && targets && targets.length > 1) {
                                    lp._wvMainTearOffTabs(win, targets);
                                    return;
                                }
                            } catch (er) {}
                            // No-reload tear-off: if the tab has a live, swappable
                            // reader, move it into a NEW standalone reader window via
                            // a docshell swap (preserves scroll/zoom/selection). Fall
                            // back to the classic moveToNewWindow hook (reload) for
                            // notes / unloaded tabs / on failure (returns false only
                            // before any mutation, so the tab is intact to fall back).
                            try {
                                const lp: any = wvLivePlugin();
                                const Rdr: any = Zotero.Reader;
                                let liveS: any = null;
                                try { if (Rdr && Rdr.getByTabID) liveS = Rdr.getByTabID(tab.id); } catch (er) {}
                                const iid = tab.data && tab.data.itemID;
                                if (liveS && liveS._iframe && typeof liveS._iframe.swapDocShells === "function"
                                        && liveS._internalReader && iid != null && lp && lp._wvSwapTearOffToWindow) {
                                    lp._wvSwapTearOffToWindow(win, liveS, iid).then((ok: any) => {
                                        if (ok) return;
                                        try {
                                            const ct = Z_Tabs.parseTabType ? Z_Tabs.parseTabType(tab.type).tabContentType : null;
                                            if (ct && Z_Tabs._hasHook && Z_Tabs._hasHook(ct, "moveToNewWindow")) {
                                                const h = Z_Tabs._getHook(ct, "moveToNewWindow");
                                                if (h) Promise.resolve(h(tab, Z_Tabs._tabs.indexOf(tab))).catch((e2: any) => Zotero.debug("[Weavero] tear-off err: " + e2));
                                            }
                                        } catch (e2) {}
                                    }).catch((er: any) => Zotero.debug("[Weavero] no-reload tear-off err: " + er));
                                    return;
                                }
                            } catch (er) {}
                            const tabContentType = Z_Tabs.parseTabType
                                ? Z_Tabs.parseTabType(tab.type).tabContentType
                                : null;
                            if (tabContentType
                                && typeof Z_Tabs._hasHook === "function"
                                && Z_Tabs._hasHook(tabContentType, "moveToNewWindow")) {
                                const hook = Z_Tabs._getHook(tabContentType, "moveToNewWindow");
                                if (hook) {
                                    Promise.resolve(hook(tab, Z_Tabs._tabs.indexOf(tab)))
                                        .catch(er => Zotero.debug("[Weavero] tear-off err: " + er));
                                    return;
                                }
                            }
                        }
                    } catch (er) {}
                    // Pin/unpin and tab-group membership are committed from the
                    // previewed drop slot by tab-groups.ts's own container
                    // dragend (_wvCommitGapDrop) -- one owner. A drag that ends
                    // here without a drop changes nothing (Firefox).
                } catch (er) {}
            }, true);
        } catch (e) { Zotero.debug("[Weavero] _wireTabBarDrag err: " + e); }
    }

    /** Viewport X where the drop indicator / new tab will land for a drop at
     *  `clientX` — the LEFT edge of the tab the item inserts before, or the RIGHT
     *  edge of the last tab when appending. Null if there are no tabs. */
    _wvTabDropIndicatorX(win: any, clientX: number): number | null {
        try {
            const { els, i } = this._wvTabSlotAtX(win, clientX);
            if (!els.length) return null;
            return i < els.length ? els[i].getBoundingClientRect().left : els[i - 1].getBoundingClientRect().right;
        } catch (e) { return null; }
    }

    /** Get-or-create the Firefox-style drop indicator (a thin vertical blue bar
     *  with a round cap on top) for `win`. position:fixed so it's placed by
     *  viewport coords; pointer-events:none so it never eats the drop. Appended
     *  inside the HTML `#tab-bar-container` (the XUL window root gives an HTML div
     *  layout but never paints it); the container is static + untransformed +
     *  overflow:visible, so the fixed bar paints at the right viewport spot and
     *  the round cap isn't clipped. */
    _wvTabDropIndicator(win: any): any {
        try {
            const ind = (win as any)._wvTabDropInd;
            if (ind && ind.isConnected) return ind;
            const doc = win.document;
            const host = doc.getElementById("tab-bar-container");
            if (!host) return null;
            const blue = (this._detectUIDark && this._detectUIDark()) ? "#5b9bf8" : "#4072e5";
            const bar = wvHtmlEl(doc, "div");
            bar.style.cssText = "position:fixed;width:3px;background:" + blue
                + ";pointer-events:none;z-index:2147483647;border-radius:1.5px;margin:0;padding:0;display:none;";
            const dot = wvHtmlEl(doc, "div");
            dot.style.cssText = "position:absolute;left:50%;top:-3px;transform:translateX(-50%);"
                + "width:9px;height:9px;border-radius:50%;background:" + blue + ";";
            bar.appendChild(dot);
            host.appendChild(bar);
            (win as any)._wvTabDropInd = bar;
            return bar;
        } catch (e) { return null; }
    }

    _wvShowTabDropIndicator(win: any, clientX: number) {
        try {
            const barEl = win.document.getElementById("tab-bar-container");
            const x = this._wvTabDropIndicatorX(win, clientX);
            if (!barEl || x == null) { this._wvHideTabDropIndicator(win); return; }
            const ind = this._wvTabDropIndicator(win);
            if (!ind) return;
            const r = barEl.getBoundingClientRect();
            // Inset the bar from the top of the tab strip so the round cap (which
            // sits just above the bar) is FULLY visible — the strip touches the
            // window's top edge, so a full-height bar would clip the cap. Firefox
            // does the same (its toolbar has room above the tabs for the cap).
            const TOP = 7, BOT = 5;
            ind.style.left = (x - 1.5) + "px";
            ind.style.top = (r.top + TOP) + "px";
            ind.style.height = Math.max(8, r.height - TOP - BOT) + "px";
            ind.style.display = "block";
        } catch (e) {}
    }

    _wvHideTabDropIndicator(win: any) {
        try { const ind = (win as any)._wvTabDropInd; if (ind) ind.style.display = "none"; } catch (e) {}
    }

    /** Drop a library item (or a multi-selection) onto the main-window tab bar
     *  → open each item's best attachment in a new reader tab at the drop
     *  position. Mirrors double-click / the items-menu "Open … in". Items with
     *  no openable attachment are skipped. We only act on `zotero/item` drags and
     *  leave `zotero/tab` (reorder) drags to Zotero. Wired once/window.
     *  Zotero 9/10 have no such drop: the drag over the bar, its line and the drop are
     *  all Weavero's. Zotero 11 has it (tabs.js `_onOpenDrop`, tabBar.jsx) and does
     *  more: an item with nothing to open is shown in its library, an annotation opens
     *  its file there, a tab held under the pointer comes to the front. There Weavero
     *  takes a drop INSIDE a tab group alone, which joins the group; the drag over the
     *  bar and every other drop are Zotero's. Guard: test/tab-bar-item-drop.spec.js. */
    _wvWireItemDropOnTabBar(win: any) {
        try {
            const doc = win && win.document;
            if (!doc) return;
            const bar = doc.getElementById("tab-bar-container") || doc.getElementById("zotero-title-bar");
            if (!bar) return;
            const isItemDrag = (e: any) => {
                try {
                    const t = e.dataTransfer && e.dataTransfer.types;
                    if (!t) return false;
                    const has = (k: string) => (t.includes ? t.includes(k) : Array.prototype.indexOf.call(t, k) >= 0);
                    return has("zotero/item") && !has("zotero/tab");
                } catch (er) { return false; }
            };
            const zoteroOpens = typeof (win.Zotero_Tabs && win.Zotero_Tabs._onOpenDrop) === "function";
            const onDragOver = (e: any) => {
                if (zoteroOpens || !isItemDrag(e)) return;
                e.preventDefault();
                try { e.dataTransfer.dropEffect = "copy"; } catch (er) {}
                e.stopPropagation();
                // Firefox-style: show a vertical blue bar where the tab will land.
                try { this._wvShowTabDropIndicator(win, e.clientX); } catch (er) {}
            };
            const onDragLeave = (e: any) => {
                // Hide only when the cursor actually leaves the bar (dragleave also
                // fires crossing child boundaries; dragover re-shows it otherwise).
                try {
                    const r = bar.getBoundingClientRect();
                    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) {
                        this._wvHideTabDropIndicator(win);
                    }
                } catch (er) {}
            };
            const onDrop = (e: any) => {
                try { this._wvHideTabDropIndicator(win); } catch (er) {}
                if (!isItemDrag(e)) return;
                if (zoteroOpens && !this._wvGroupIdAtTabBarX(win, e.clientX)) return;
                e.preventDefault();
                e.stopPropagation();
                // Zotero's bar never hears of this drop: told that the drag left, it takes its
                // line away and forgets the tab held under the pointer.
                if (zoteroOpens) {
                    const strip = bar.querySelector(".tabs-wrapper .tabs");
                    if (strip) strip.dispatchEvent(new win.DragEvent("dragleave", { bubbles: true }));
                }
                let ids: any[] = [];
                try {
                    const dd = (Zotero as any).DragDrop.getDataFromDataTransfer(e.dataTransfer);
                    if (dd && dd.dataType === "zotero/item") ids = dd.data || [];
                } catch (er) {}
                if (ids.length) this._wvOpenItemsFromTabBarDrop(win, ids, e.clientX);
            };
            // Keyed, instance-tagged (lib/listen.ts; wiring slice 3).
            const on = wvListener((this as any)._wvWireTag());
            on(bar, "itemDrop:dragover", "dragover", onDragOver, true);
            on(bar, "itemDrop:dragleave", "dragleave", onDragLeave, true);
            on(bar, "itemDrop:drop", "drop", onDrop, true);
            (win as any)._wvItemDropOff = () => {
                try {
                    for (const k of ["itemDrop:dragover", "itemDrop:dragleave", "itemDrop:drop"]) wvUnlisten(bar, k);
                    const ind = (win as any)._wvTabDropInd;
                    if (ind && ind.remove) { try { ind.remove(); } catch (e2) {} }
                    (win as any)._wvTabDropInd = null;
                } catch (er) {}
            };
        } catch (e) { Zotero.debug("[Weavero] _wvWireItemDropOnTabBar err: " + e); }
    }

    /** Open each dropped item at the drop position. Notes / attachment-less items
     *  are skipped. Each tab is added as `reader-unloaded`/`note-unloaded` — the
     *  same INSTANT, synchronous path Zotero's own session restore uses (~3ms vs.
     *  the reader-render delay of Reader.open) — straight at the target slot, then
     *  the last one is selected so it loads lazily. */
    async _wvOpenItemsFromTabBarDrop(win: any, itemIDs: any[], clientX: number) {
        try {
            try { if (win.focus) win.focus(); } catch (e) {}
            const ZT: any = win.Zotero_Tabs;
            if (!ZT || typeof ZT.add !== "function") return;
            const baseIndex = this._wvTabIndexFromX(win, clientX);
            if (baseIndex == null) return;
            // Dropping INTO a tab group → the new tab(s) join that group. Detected
            // from the drop position (cursor over a grouped tab); the tab is added at
            // the drop slot, INSIDE the group's contiguous run, then stamped.
            const dropGroupId = (this._wvGroupIdAtTabBarX ? this._wvGroupIdAtTabBarX(win, clientX) : null);
            let placed = 0, lastId: any = null, didGroup = false;
            for (const id of itemIDs) {
                const it = Zotero.Items.get(id);
                if (!it) continue;
                // Resolve the openable: the note itself, or the item's best reader-able
                // attachment. Dedup within THIS window (select the existing tab).
                let openItemID: any = null, type: any = null;
                if (it.isNote && it.isNote()) { openItemID = it.id; type = "note-unloaded"; }
                else {
                    const att = this._wvGetBestAttachmentSync(it);
                    if (!att) continue;
                    openItemID = att.id; type = "reader-unloaded";
                }
                const ex = (ZT._tabs || []).find((t: any) => t && t.data && t.data.itemID === openItemID);
                if (ex) { try { ZT.select(ex.id); } catch (e) {} continue; }
                // Correct citation-style title up front so the tab shows the RIGHT
                // title immediately (no placeholder flicker). getTabTitle() is ~1ms
                // for an item that's loaded — which a dragged item is.
                let title = "";
                try { const x: any = Zotero.Items.get(openItemID); title = (await x.getTabTitle()) || ""; } catch (e) {}
                if (!title) { try { const x: any = Zotero.Items.get(openItemID); title = (x.getNoteTitle && x.getNoteTitle()) || (x.getDisplayTitle && x.getDisplayTitle()) || ""; } catch (e) {} }
                try {
                    const res = ZT.add({ type, title, index: baseIndex + placed, data: { itemID: openItemID }, select: false });
                    placed++;
                    if (res && res.id) {
                        lastId = res.id;
                        // Stamp into the dropped-on group (no reposition → keep the
                        // drop slot; the tab is already contiguous with the group).
                        if (dropGroupId) {
                            try {
                                const tab = (ZT._tabs || []).find((t: any) => t.id === res.id);
                                if (tab) {
                                    this._wvTabGroupSetStamp(tab, dropGroupId);
                                    const key = this._tabPinKey(tab);
                                    if (key) this._tabGroupAddKey(dropGroupId, key);
                                    didGroup = true;
                                }
                            } catch (e) {}
                        }
                    }
                } catch (e) { Zotero.debug("[Weavero] tab-bar drop add err: " + e); }
            }
            if (didGroup) { try { this._wvTabGroupApplyEverywhere(); } catch (e) {} }
            // All tabs are added instantly (unloaded). DEFER selecting the last one
            // to the next tick so the tabs PAINT first (instant), then it loads —
            // like pressing Enter on the item: very fast tab + load after. The other
            // dropped tabs stay unloaded (no render cost) until clicked.
            if (lastId) {
                const id = lastId;
                try { (win.setTimeout || setTimeout)(() => { try { ZT.select(id); } catch (e) {} }, 0); } catch (e) {}
            }
        } catch (e) { Zotero.debug("[Weavero] _wvOpenItemsFromTabBarDrop err: " + e); }
    }

    /** The place of a drop at X among the tabs SEEN: it goes before `els[i]`, after the last at `els.length`. Never before a
     *  tab that keeps the start of the bar (`wvFirstMovableIndex`: Zotero 9/10's fixed library tab, Zotero 11's pinned tabs).
     *  `icons`: before the icon of a pinned tab too, for a tab of another window, which is pinned there. */
    _wvTabSlotAtX(win: any, clientX: number, icons = false): { els: any[]; i: number } {
        const els = this._wvVisibleTabEls(win, icons), tabs: any[] = win.Zotero_Tabs._tabs, first = wvFirstMovableIndex(win.Zotero_Tabs);
        const i = els.findIndex((el: any) => {
            const r = el.getBoundingClientRect();
            return clientX < r.left + r.width / 2 && tabs.findIndex((t: any) => t && t.id === wvTabIdOf(el)) >= first;
        });
        return { els, i: i < 0 ? els.length : i };
    }

    /** The index in `Zotero_Tabs._tabs` of a drop at X; end of the strip past the last tab. Not the place among the tabs seen:
     *  a tab pinned behind its icon and those of a collapsed group count here too (they were forgotten, and the drop landed
     *  that many tabs too far left, 2026-12-27). */
    _wvTabIndexFromX(win: any, clientX: number, icons = false): number | null {
        try {
            const tabs: any[] = win.Zotero_Tabs._tabs, { els, i } = this._wvTabSlotAtX(win, clientX, icons);
            if (i >= els.length) return tabs.length;
            return tabs.findIndex((t: any) => t && t.id === wvTabIdOf(els[i]));
        } catch (e) { return null; }
    }

    /** The visible tab elements in DOM order, EXCLUDING zero-width placeholders
     *  (the tab bar can hold a hidden duplicate `zotero-pane` element, which would
     *  otherwise offset the DOM index from the logical Zotero_Tabs index by one).
     *  `icons`: with the icons of the pinned tabs, which lead the bar. */
    _wvVisibleTabEls(win: any, icons = false): any[] {
        try {
            return Array.prototype.slice.call(
                win.document.querySelectorAll("#tab-bar-container .tab[data-id]" + (icons ? ", #tab-bar-container .wv-pinned-mirror[data-tab-id]" : "")))
                .filter((el: any) => { try { return el.getBoundingClientRect().width > 0; } catch (e) { return false; } });
        } catch (e) { return []; }
    }

    /** The tab-group id at a drop X on the main-window tab bar, or null. A grouped
     *  tab carries `data-wv-group`; we use the group of the tab the cursor is over,
     *  or — when between tabs — the group shared by both sides. */
    _wvGroupIdAtTabBarX(win: any, clientX: number): string | null {
        try {
            const { els, i } = this._wvTabSlotAtX(win, clientX);
            for (const el of els) {
                const r = el.getBoundingClientRect();
                if (clientX >= r.left && clientX <= r.right) return el.getAttribute("data-wv-group") || null;
            }
            const a = els[i - 1], b = els[i];
            const ga = a && a.getAttribute && a.getAttribute("data-wv-group");
            const gb = b && b.getAttribute && b.getAttribute("data-wv-group");
            if (ga && ga === gb) return ga;
            return null;
        } catch (e) { return null; }
    }

    /** Append a tab to the pinned list AND move its DOM node to the slot
     *  just after the last currently-pinned tab — i.e. Firefox behaviour:
     *  newly-pinned tabs sit at the right end of the pinned group. The
     *  next observer-driven `_applyPinnedTabs` will sync the pref order
     *  to match this new position. */
    _pinTabByCommand(win, item) {
        try {
            const Z_Tabs: any = (win as any).Zotero_Tabs;
            if (!Z_Tabs || !Z_Tabs._tabs) return;
            this._pinnedTabsAdd(item.libraryID, item.key);
            // Find the tab matching this item.
            const tab = Z_Tabs._tabs.find((t: any) => {
                if (!t || !t.data || !t.data.itemID) return false;
                try {
                    const it = Zotero.Items.get(t.data.itemID);
                    return it && it.libraryID === item.libraryID && it.key === item.key;
                } catch (e) { return false; }
            });
            if (!tab || typeof Z_Tabs.move !== "function") return;
            // Find the highest index occupied by a currently-pinned tab
            // OTHER than the one we just added — that's where we want to
            // land just after.
            // Start just before the first index that takes part: an older
            // Zotero's fixed library tab sits at 0; on a Zotero with its own
            // windows a fresh pin with no other pin lands at the far left.
            let lastOtherPinnedIdx = wvFirstDocTab(Z_Tabs._tabs) - 1;
            for (let i = wvFirstDocTab(Z_Tabs._tabs); i < Z_Tabs._tabs.length; i++) {
                const t = Z_Tabs._tabs[i];
                if (!t || t.id === tab.id) continue;
                if (this._wvTabIsPinned(win, t)) lastOtherPinnedIdx = i;
            }
            const targetSlot = lastOtherPinnedIdx + 1;
            const curIdx = Z_Tabs._tabs.indexOf(tab);
            if (curIdx !== targetSlot) { try { Z_Tabs.move(tab.id, targetSlot); } catch (e) {} }
        } catch (e) { Zotero.debug("[Weavero] _pinTabByCommand err: " + e); }
    }

    /** One-time CSS for pinned tabs. Icon-only width matches Firefox's
     *  pinned-tab convention (~36 px); tab name + close button hide. */
    _ensurePinnedTabStyles(doc) {
        try {
            if (!doc) return;
            // Always replaced (src-ts.md sheet replace): a version constant
            // only worked while someone remembered to bump it.
            wvRemoveStyle(doc, "wv-pinned-tab-style");
            const style = wvHtmlEl(doc, "style");
            style.id = "wv-pinned-tab-style";
            // Bump specificity above .tab.selected (which Zotero uses to
            // size the active tab) by chaining the pinned class with .tab
            // AND #tab-bar-container — the selected rule then loses on
            // specificity, and our width holds whether selected or not.
            //
            // Drag-preview attribute `data-wv-pin-preview="pin"|"unpin"`
            // is set on the dragged tab during dragover when its position
            // crosses into / out of the pinned region. Pin-preview applies
            // the same icon-only collapse + an accent border so the user
            // sees "will be pinned"; unpin-preview forces full width back
            // + a dashed border so the user sees "will be unpinned".
            // Attributes (not classes) so React doesn't manage them on its
            // re-renders.
            style.textContent = [
                "#tab-bar-container .tab.wv-pinned-tab,",
                "#tab-bar-container .tab.wv-pinned-tab.selected,",
                "#tab-bar-container .tab[data-wv-pin-preview='pin'],",
                "#tab-bar-container .tab[data-wv-pin-preview='pin'].selected {",
                "  max-width: 36px !important;",
                "  min-width: 36px !important;",
                "  width: 36px !important;",
                "  padding-inline-start: 8px !important;",
                "  padding-inline-end: 8px !important;",
                "  flex: 0 0 36px !important;",
                "}",
                "#tab-bar-container .tab.wv-pinned-tab .tab-name,",
                "#tab-bar-container .tab.wv-pinned-tab.selected .tab-name,",
                "#tab-bar-container .tab[data-wv-pin-preview='pin'] .tab-name,",
                "#tab-bar-container .tab[data-wv-pin-preview='pin'].selected .tab-name {",
                "  display: none !important;",
                "}",
                "#tab-bar-container .tab.wv-pinned-tab .tab-close,",
                "#tab-bar-container .tab.wv-pinned-tab.selected .tab-close,",
                "#tab-bar-container .tab[data-wv-pin-preview='pin'] .tab-close,",
                "#tab-bar-container .tab[data-wv-pin-preview='pin'].selected .tab-close {",
                "  display: none !important;",
                "}",
                // "will be pinned" — accent outline + faint accent tint.
                "#tab-bar-container .tab[data-wv-pin-preview='pin'] {",
                "  outline: 2px solid var(--color-accent, #4072e5) !important;",
                "  outline-offset: -2px !important;",
                "  background: rgba(64, 114, 229, 0.12) !important;",
                "}",
                // "will be unpinned" — force full width back AND a dashed
                // border so the user can tell apart "merely being moved
                // within pinned region" from "leaving the pinned region".
                // The selectors are chained with .wv-pinned-tab AND .selected
                // so their specificity beats the pin-icon-only rule above
                // (which uses .tab.wv-pinned-tab.selected = 1,3,0 — we
                // need 1,4,0 here to win).
                "#tab-bar-container .tab[data-wv-pin-preview='unpin'],",
                "#tab-bar-container .tab.wv-pinned-tab[data-wv-pin-preview='unpin'],",
                "#tab-bar-container .tab.wv-pinned-tab[data-wv-pin-preview='unpin'].selected {",
                // --wv-unpin-w = the width of a normal tab in the strip right now
                // (set by the dragover); the range is the fallback.
                "  max-width: var(--wv-unpin-w, 200px) !important;",
                "  min-width: var(--wv-unpin-w, 100px) !important;",
                "  width: var(--wv-unpin-w, auto) !important;",
                "  flex: 0 0 var(--wv-unpin-w, auto) !important;",
                "  padding-inline-start: 12px !important;",
                "  padding-inline-end: 12px !important;",
                "  outline: 2px solid var(--color-accent, #4072e5) !important;",
                "  outline-offset: -2px !important;",
                "  background: rgba(64, 114, 229, 0.12) !important;",
                "}",
                "#tab-bar-container .tab[data-wv-pin-preview='unpin'] .tab-name,",
                "#tab-bar-container .tab.wv-pinned-tab[data-wv-pin-preview='unpin'] .tab-name,",
                "#tab-bar-container .tab.wv-pinned-tab[data-wv-pin-preview='unpin'].selected .tab-name {",
                "  display: block !important;",
                "}",
                "#tab-bar-container .tab[data-wv-pin-preview='unpin'] .tab-close,",
                "#tab-bar-container .tab.wv-pinned-tab[data-wv-pin-preview='unpin'] .tab-close,",
                "#tab-bar-container .tab.wv-pinned-tab[data-wv-pin-preview='unpin'].selected .tab-close {",
                "  display: flex !important;",
                "}",
                // A pinned MIRROR dragged out of the pinned region grows into
                // a full tab (icon + title, the unpin outline) so the user
                // sees what the drop gives; its title span is hidden
                // otherwise. The nova sheet (tab-groups.ts) widens the same
                // way with its own paddings.
                "#tab-bar-container .wv-pinned-mirror .wv-pinned-mirror-title { display: none; }",
                // A pinned library tab with its name (pinnedLibraryTabName,
                // _wvSyncPinnedMirrors): icon + title, as wide as the title
                // needs up to a normal tab's 200px, the icon and title where a
                // tab has them (6px in, the title 5.5px after the icon, measured
                // on 11.0-beta.4). Before the unpin rules, which win when both
                // apply (a named mirror dragged out).
                "#tab-bar-container .wv-pinned-mirror[data-wv-named] {",
                "  width: auto; max-width: 200px; flex: none;",
                "  justify-content: flex-start; gap: 5.5px;",
                "  padding-inline-start: 6px; padding-inline-end: 12px;",
                "}",
                "#tab-bar-container .wv-pinned-mirror[data-wv-named] .wv-pinned-mirror-title {",
                "  display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; min-width: 0;",
                "}",
                // Width = a normal tab's current width (--wv-unpin-w from the
                // dragover); the tint is !important because the design sheet's
                // mirror rules (higher specificity) otherwise leave the
                // expanded icon untinted -- a bare outline read as a different,
                // harsher blue (MJT 2026-10-16).
                "#tab-bar-container .wv-pinned-mirror[data-wv-pin-preview='unpin'] {",
                "  width: var(--wv-unpin-w, auto) !important; min-width: var(--wv-unpin-w, 100px) !important;",
                "  max-width: var(--wv-unpin-w, 200px) !important; flex: 0 0 var(--wv-unpin-w, auto) !important;",
                "  box-sizing: border-box !important;",
                "  justify-content: flex-start; gap: 4px;",
                "  padding-inline-start: 8px; padding-inline-end: 12px;",
                "  outline: 2px solid var(--color-accent, #4072e5) !important; outline-offset: -2px !important;",
                "  background: rgba(64, 114, 229, 0.12) !important;",
                "}",
                "#tab-bar-container .wv-pinned-mirror[data-wv-pin-preview='unpin'] .wv-pinned-mirror-title {",
                "  display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; min-width: 0;",
                "}",
                // Cross-window merge ghost — a placeholder tab at the drop
                // position, styled exactly like the pin/unpin preview
                // (solid blue accent outline). Width matches what the
                // merged tab WILL be: 36 px icon-only when landing inside
                // the pinned region, normal flex-grow tab width otherwise.
                "#tab-bar-container .wv-merge-ghost {",
                "  outline: 2px solid var(--color-accent, #4072e5) !important;",
                "  outline-offset: -2px !important;",
                // Weavero's own look (the design setting off). With the
                // Firefox-style design on, the ring sheet (tab-groups.ts,
                // inserted after this one) overrides the corners to the 24px
                // pill, the pin variant to 28px, and (MJT 2026-10-16, "drop
                // the blue in all drag cases") the blue to the selected fill
                // with Firefox's focus-colour outline -- gated there, so this
                // base look is untouched (MJT 2026-10-15: "the blue square").
                "  border-radius: 4px !important;",
                "  pointer-events: none !important;",
                "  align-self: stretch !important;",   /* flex parent stretches us vertically */
                "  background: rgba(64, 114, 229, 0.12) !important;",
                "  box-sizing: border-box !important;",
                "}",
                "#tab-bar-container .wv-merge-ghost.wv-merge-ghost-pin {",
                "  max-width: 36px !important;",
                "  min-width: 36px !important;",
                "  width: 36px !important;",
                "  flex: 0 0 36px !important;",
                "}",
                "#tab-bar-container .wv-merge-ghost.wv-merge-ghost-regular {",
                "  min-width: 100px !important;",
                "  max-width: 200px !important;",
                "  flex: 1 1 auto !important;",
                "}",
                // LOOSE pinned tabs (not in a group) render as MIRROR buttons
                // inside Zotero's native `.pinned-tabs` container — LEFT of the
                // scroll arrows, exactly like Firefox — while the real React
                // tab stays hidden in the scroller (reparenting a React-managed
                // node is not survivable; a lightweight mirror is). The mirror
                // forwards click / middle-click / contextmenu to the real tab.
                "#tab-bar-container .tabs .tab[data-wv-pin-mirrored] {",
                "  display: none !important;",
                "}",
                "#wv-pinned-mirrors {",
                "  display: flex;",
                "  align-items: stretch;",
                "}",
                // Zotero shows its pinned row only while it holds a pinned tab
                // of its own and the bar scrolls (_tabBar.scss); on a Zotero with
                // its own windows the row holds Weavero's pins instead
                // (_wvSyncPinnedMirrors), left of the scroll-back arrow.
                "#tab-bar-container .pinned-tabs:has(> .tabs > #wv-pinned-mirrors) {",
                "  display: block !important;",
                "}",
                // A tab's height (Zotero's `.tab`, _tabBar.scss). In the strip
                // a mirror stretched to the tabs beside it; in Zotero's pinned
                // row it has none beside it and shrank to its 16px icon, drawn
                // 6px above the tabs' middle (MJT 2026-11-10: "Wrong position
                // of the pinned tabs").
                "#tab-bar-container .wv-pinned-mirror {",
                "  height: 28px;",
                "  box-sizing: border-box;",
                "  width: 36px;",
                "  display: flex;",
                "  align-items: center;",
                "  justify-content: center;",
                "  border-radius: 6px;",
                "  cursor: default;",
                // The tab bar doubles as the window-drag region — without
                // no-drag the OS eats real clicks on the mirror.
                "  -moz-window-dragging: no-drag;",
                "}",
                // Zotero sizes a tab's icon inside `.tab` only; an item-type
                // icon brings its own size, a library icon does not (a pinned
                // My Library's mirror drew a 0x0 icon, 2026-11-10).
                "#tab-bar-container .wv-pinned-mirror .tab-icon {",
                "  width: 16px; height: 16px; flex: none;",
                "}",
                "#tab-bar-container .wv-pinned-mirror:hover {",
                "  background-color: var(--fill-quinary);",
                "}",
                "#tab-bar-container .wv-pinned-mirror.selected {",
                "  background: var(--material-button);",
                "  box-shadow: 0px 0px 0px 0.5px rgba(0, 0, 0, 0.05), 0px 0.5px 2.5px 0px rgba(0, 0, 0, 0.30);",
                "}",
            ].join("\n");
            (doc.head || doc.documentElement).appendChild(style);
        } catch (e) { Zotero.debug("[Weavero] _ensurePinnedTabStyles err: " + e); }
    }

    /** The tabs a Pin/Unpin command should act on: the multi-selection when
     *  the context tab is part of one, else just that tab. Returns
     *  `{ libraryID, itemKey, item }` per tab, library tab excluded
     *  (MJT 2026-08-20: the entry read "Pin Tab" beside "Close 2 Tabs" and
     *  "Duplicate 2 Tabs" -- and it really did act on one tab only, so the
     *  plural label had to come with plural behaviour). */
    _wvPinTargetsFor(win: any, tabID: any): any[] {
        const out: any[] = [];
        try {
            const Z: any = win && win.Zotero_Tabs;
            // Item tabs only (a library tab's pin is its own flag:
            // _wvPinLibTargetsFor); a library context tab of a Zotero with its
            // own windows still brings the selected item tabs along.
            if (!Z || !tabID || wvIsFixedLibraryTab(tabID)) return out;
            let ids: any[] = [tabID];
            try {
                const tg = this._wvTabMultiSelTargets && this._wvTabMultiSelTargets(win, tabID);
                if (tg && tg.length) ids = tg;
            } catch (e) {}
            for (const id of ids) {
                if (!id || wvIsLibraryTabID(id)) continue;
                const tab = Z._tabs.find((x: any) => x && x.id === id);
                const k = tab ? this._tabPinKey(tab) : null;
                if (!k) continue;
                let item: any = null;
                try { item = Zotero.Items.get(tab.data.itemID); } catch (e) {}
                if (!item) continue;
                if (out.some((o: any) => o.libraryID === k.libraryID && o.itemKey === k.itemKey)) continue;
                out.push({ libraryID: k.libraryID, itemKey: k.itemKey, item });
            }
        } catch (e) {}
        return out;
    }

    /** The library tabs a Pin/Unpin command acts on (a Zotero with its own
     *  windows): among the multi-selection when the context tab is part of one,
     *  else the context tab itself when it is a library tab. None on an older
     *  Zotero, whose library tab is fixed. */
    _wvPinLibTargetsFor(win: any, tabID: any): string[] {
        try {
            if (!win || !tabID || !wvNativeWindows()) return [];
            let ids: any[] = [tabID];
            try {
                const tg = this._wvTabMultiSelTargets && this._wvTabMultiSelTargets(win, tabID);
                if (tg && tg.length) ids = tg;
            } catch (e) {}
            return ids.filter((id: any) => id && wvIsLibraryTabID(id));
        } catch (e) { return []; }
    }

    /** Library tab `tabID` of `win` carries the pin flag. */
    _wvLibTabPinnedByID(win: any, tabID: any): boolean {
        try {
            const t = win && win.Zotero_Tabs && win.Zotero_Tabs._tabs.find((x: any) => x && x.id === tabID);
            return wvLibraryTabPinned(t);
        } catch (e) { return false; }
    }

    /** Register the Pin/Unpin entry via Zotero's MenuManager plugin API
     *  (`target: "main/tab"`) — same mechanism the Copy As
     *  entries use. Appending to the popup AFTER Zotero's _openMenu opens
     *  it doesn't show the new items (the popup is already shown by
     *  popup.openPopupAtScreen), so MenuManager — which is invoked by
     *  `Zotero.MenuManager.updateMenuPopup(popup, "main/tab", ...)` BEFORE
     *  the popup opens — is the only path that actually works. */
    _registerPinTabMenu() {
        try {
            if (!((Zotero as any).MenuManager
                && typeof (Zotero as any).MenuManager.registerMenu === "function")) return;
            this._unregisterPinTabMenu();
            const self = this;
            const id = wvMMRegister((Zotero as any).MenuManager, {
                menuID: "weavero-tab-pin",
                pluginID: "weavero@mjthoraval",
                target: "main/tab",
                menus: [{
                    menuType: "menuitem",
                    onShowing: (_ev, ctx) => {
                        try {
                            // An older Zotero's fixed library tab can't be
                            // pinned; on a Zotero with its own windows a library
                            // tab pins like any tab (MJT 2026-11-10).
                            if (wvIsFixedLibraryTab(ctx.tabID)) { ctx.setVisible(false); return; }
                            const winPin: any = ctx.menuElem.ownerDocument
                                && ctx.menuElem.ownerDocument.defaultView;
                            const libIDs = self._wvPinLibTargetsFor(winPin, ctx.tabID);
                            const item = ctx.items && ctx.items[0];
                            if (!libIDs.length && (!item || !item.libraryID || !item.key)) { ctx.setVisible(false); return; }
                            const tgts = self._wvPinTargetsFor(winPin, ctx.tabID);
                            // Where Zotero pins library tabs itself, its own Pin
                            // Tab / Unpin Tab serves library tabs alone: two
                            // entries read two states (MJT 2026-11-10, "Zotero's
                            // own"). A selection with item tabs keeps Weavero's
                            // entry, which pins its library tabs through Zotero.
                            // Hidden only: the rest of this handler (Group Tabs,
                            // the multi-tab menus) still runs.
                            // Since zotero b08cc35a50 Zotero pins ANY tab: its own
                            // entry serves every tab, and a multi-selection gets it
                            // relabelled below (_wvMakePinTabMenuMulti).
                            const zoteroLibOnly = wvZoteroPinsTabs()
                                || (wvZoteroPinsLibraryTabs() && libIDs.length > 0 && !tgts.length);
                            ctx.setVisible(!zoteroLibOnly);
                            if (!zoteroLibOnly) {
                                const nPin = (tgts.length + libIDs.length) || 1;
                                // Mixed selection pins: only an all-pinned selection
                                // offers Unpin (Firefox's rule).
                                const pinned = (tgts.length || libIDs.length)
                                    ? tgts.every((t: any) => self._pinnedTabsHas(t.libraryID, t.itemKey))
                                        && libIDs.every((id: any) => self._wvLibTabPinnedByID(winPin, id))
                                    : self._pinnedTabsHas(item.libraryID, item.key);
                                wvL10n(ctx.menuElem, "weavero-menu-tab-pin", { action: pinned ? "unpin" : "pin", count: nPin });
                                ctx.menuElem.setAttribute("data-wv-key", "pin");
                            }
                            // MenuManager appends custom items AFTER all built-ins
                            // (Show in Library / Move Tab / Duplicate Tab / Close /
                            // Close Other Tabs / Reopen Closed Tab). The user wants
                            // Pin Tab right after Duplicate Tab — locate it by its
                            // key (Zotero's label, or Weavero's relabel marker) and
                            // reposition our menuitem there. (Falls through
                            // gracefully if Duplicate Tab isn't in this popup, e.g.
                            // for tab types that don't expose a `duplicate` hook.)
                            try {
                                const popup = ctx.menuElem.parentNode;
                                if (!popup) return;
                                const dup = self._wvTabMenuFind(popup, "duplicate", "menuitem");
                                if (dup && dup.nextSibling !== ctx.menuElem) {
                                    popup.insertBefore(ctx.menuElem, dup.nextSibling);
                                }
                                // Multi-select: relabel the native "Move Tab" submenu
                                // to "Move Tabs" and make Move to Start/End act on the
                                // whole selection. Folded into this (proven-firing)
                                // onShowing — the standalone hidden-item registration
                                // never relabeled reliably.
                                try {
                                    const win2: any = ctx.menuElem.ownerDocument && ctx.menuElem.ownerDocument.defaultView;
                                    const tabID2 = ctx.tabID;
                                    if (win2 && tabID2 && !wvIsFixedLibraryTab(tabID2) && self._wvTabMultiSelTargets) {
                                        const tg = self._wvTabMultiSelTargets(win2, tabID2);
                                        // "Group Tabs" -- for ANY selection, single tab
                                        // included, so it is injected outside the
                                        // multi-select branch below.
                                        try { self._wvInjectGroupTabsMenuItem(win2, popup, (tg && tg.length ? tg : [tabID2])); } catch (e) {}
                                        if (tg && tg.length > 1) {
                                            if (wvZoteroPinsTabs()) self._wvMakePinTabMenuMulti(win2, popup, tg);
                                            self._wvMakeMoveTabMenuMulti(win2, popup, tg);
                                            self._wvMakeCloseTabsMenuMulti(win2, popup, tg);
                                            self._wvMakeDuplicateTabMenuMulti(win2, popup, tg);
                                            self._wvMakeShowInLibraryMenuMulti(win2, popup, tg);
                                        }
                                    }
                                } catch (e) {}
                            } catch (e) {}
                        } catch (e) {
                            try { ctx.setVisible(false); } catch (e2) {}
                        }
                    },
                    onCommand: (_ev, ctx) => {
                        try {
                            const winPin: any = ctx.menuElem && ctx.menuElem.ownerDocument
                                && ctx.menuElem.ownerDocument.defaultView;
                            let tgts = self._wvPinTargetsFor(winPin, ctx.tabID);
                            const libIDs = self._wvPinLibTargetsFor(winPin, ctx.tabID);
                            if (!tgts.length && !libIDs.length) {
                                const item0 = ctx.items && ctx.items[0];
                                if (!item0) return;
                                tgts = [{ libraryID: item0.libraryID, itemKey: item0.key, item: item0 }];
                            }
                            // Whole selection, matching the label: unpin only when
                            // every target is pinned, otherwise pin the ones that
                            // are not (already-pinned tabs are left alone).
                            const allPinned = tgts.every((t: any) =>
                                self._pinnedTabsHas(t.libraryID, t.itemKey))
                                && libIDs.every((id: any) => self._wvLibTabPinnedByID(winPin, id));
                            for (const id of libIDs) {
                                if (allPinned || !self._wvLibTabPinnedByID(winPin, id)) self._wvSetLibraryTabPinned(winPin, id, !allPinned);
                            }
                            for (const t of tgts) {
                                if (allPinned) {
                                    self._pinnedTabsRemove(t.libraryID, t.itemKey);
                                }
                                else if (!self._pinnedTabsHas(t.libraryID, t.itemKey)) {
                                    // _pinTabByCommand both adds the pref entry AND
                                    // moves the tab to "last pinned + 1" so a fresh
                                    // pin lands at the right end of the pinned group
                                    // (Firefox behaviour).
                                    try {
                                        for (const w of Zotero.getMainWindows()) self._pinTabByCommand(w, t.item);
                                    } catch (e) {}
                                }
                            }
                            // Re-apply on all known windows so the class shows up
                            // immediately (the MutationObserver will also pick
                            // this up, but a direct call avoids a brief flash).
                            try {
                                for (const w of Zotero.getMainWindows()) self._applyPinnedTabs(w);
                            } catch (e) {}
                        } catch (e) {
                            Zotero.debug("[Weavero] pin-tab onCommand err: " + e);
                        }
                    },
                }, {
                    // "Show Tab Name" (first "Show Name When Pinned"; MJT 2026-11-21: "should just be
                    // 'Show Tab Name', as the tabs where it is visible are the ones pinned already")
                    // -- on a PINNED tab only, of any kind
                    // (MJT 2026-11-21, after the library-tab-only first version:
                    // "Also add a show name when pinned to any tab ... can give
                    // emphasis when the user wants"; "Show the option to display
                    // the name when pinned only on pinned tabs"). That tab's own
                    // choice, of any kind: an item tab's in `weavero.pinnedTabNames`,
                    // a library tab's on the tab (_wvLibTabPinNameSet), the Settings
                    // option `pinnedLibraryTabName` being only its default (MJT
                    // 2026-11-27: the entry switched that option, so every pinned
                    // library tab at once; "it should act per tab, same as all the
                    // other tabs"). Right after the Pin / Unpin
                    // entry, Zotero's or Weavero's. Runs after the entry above
                    // (same registration), so that one already sits in its place.
                    menuType: "menuitem",
                    l10nID: "weavero-menu-tab-pin-name",
                    onShowing: (_ev, ctx) => {
                        try {
                            const tid = ctx.tabID;
                            const winN: any = ctx.menuElem && ctx.menuElem.ownerDocument && ctx.menuElem.ownerDocument.defaultView;
                            const tab = tid && winN && winN.Zotero_Tabs && winN.Zotero_Tabs._tabs.find((x: any) => x && x.id === tid);
                            if (!tab || wvIsFixedLibraryTab(tid) || !self._wvTabIsPinned(winN, tab)) { ctx.setVisible(false); return; }
                            ctx.setVisible(true);
                            const el = ctx.menuElem;
                            el.setAttribute("type", "checkbox");
                            el.setAttribute("data-wv-key", "pinName");
                            wvSetBoolAttr(el, "checked", self._wvTabShowsPinName(tab));
                            const popup = el.parentNode;
                            if (!popup) return;
                            let pin: any = null;
                            for (const ch of Array.from(popup.children) as any[]) {
                                if (ch === el || ch.localName !== "menuitem" || wvIsHiddenOrCollapsed(ch)) continue;
                                if (self._wvTabMenuItemKey(ch) === "pin") { pin = ch; break; }
                            }
                            if (pin && pin.nextSibling !== el) popup.insertBefore(el, pin.nextSibling);
                        } catch (e) {
                            try { ctx.setVisible(false); } catch (e2) {}
                        }
                    },
                    onCommand: (_ev, ctx) => {
                        try {
                            const tid = ctx.tabID;
                            const winN: any = ctx.menuElem && ctx.menuElem.ownerDocument && ctx.menuElem.ownerDocument.defaultView;
                            const Z: any = winN && winN.Zotero_Tabs;
                            const find = (id: any) => Z && Z._tabs.find((x: any) => x && x.id === id);
                            const tab = find(tid);
                            if (!tab) return;
                            // The whole tab selection, as Pin / Unpin acts: every
                            // selected pinned tab takes the clicked tab's new state.
                            const on = !self._wvTabShowsPinName(tab);
                            let ids: any[] = [tid];
                            try {
                                const tg = self._wvTabMultiSelTargets && self._wvTabMultiSelTargets(winN, tid);
                                if (tg && tg.length > 1 && tg.includes(tid)) ids = tg;
                            } catch (e) {}
                            let lib = false;
                            for (const id of ids) {
                                const t = find(id);
                                if (!t || wvIsFixedLibraryTab(id) || !self._wvTabIsPinned(winN, t)) continue;
                                // A library tab: its own choice, never the setting
                                // (guard: test/pin-name-library-tabs.spec.js).
                                if (wvIsLibraryTabID(id)) { self._wvLibTabPinNameSet(t, on); lib = true; continue; }
                                const k = self._tabPinKey(t);
                                if (k) self._wvPinNameSet(k.libraryID, k.itemKey, on);
                            }
                            for (const w of Zotero.getMainWindows()) self._applyPinnedTabs(w);
                            // The active named session records the window's library
                            // tabs with their data: capture it again (a choice moves
                            // nothing in the tab bar, so its observer does not).
                            if (lib) { try { self._wvTabSessionTrackingUpdate(); } catch (e) {} }
                        } catch (e) { Zotero.debug("[Weavero] pin-name onCommand err: " + e); }
                    },
                }],
            });
            if (id) this._pinTabMenuID = id;
        } catch (e) { Zotero.debug("[Weavero] _registerPinTabMenu err: " + e); }
    }

    _unregisterPinTabMenu() {
        try {
            if (this._pinTabMenuID && (Zotero as any).MenuManager
                && typeof (Zotero as any).MenuManager.unregisterMenu === "function") {
                wvMMUnregister((Zotero as any).MenuManager, this._pinTabMenuID);
            }
        } catch (e) {}
        this._pinTabMenuID = null;
    }

    /** The attachment and the top-level item behind a tab's item: an attachment
     *  tab gives itself and its parent (itself when standalone), a regular item
     *  gives its best attachment, anything else only itself as `top`. */
    _wvTabItemParts(item: any): { att: any; top: any } {
        let att: any = null, top: any = null;
        try {
            if (item.isAttachment && item.isAttachment()) {
                att = item;
                top = item.parentID ? Zotero.Items.get(item.parentID) : item;
            } else if (item.isRegularItem && item.isRegularItem()) {
                top = item;
                att = (this as any)._wvGetBestAttachmentSync(item);
            } else {
                top = item;
            }
        } catch (e) {}
        return { att, top };
    }

    /** The page "View Online" opens for a tab's item: the top-level item's URL,
     *  else its DOI, else the attachment's own URL -- a web page only (an
     *  http(s) address): a URL field holding a file or an application link is
     *  skipped, as Zotero's own View Online skips it. */
    _wvViewOnlineURL(item: any): string | null {
        try {
            const { att, top } = this._wvTabItemParts(item);
            let url = (top && top.getField) ? String(top.getField("url") || "").trim() : "";
            if (!wvIsWebURL(url)) url = "";
            if (!url && top && top.getField) {
                const doi = top.getField("DOI");
                const clean = doi && (Zotero.Utilities as any).cleanDOI
                    ? (Zotero.Utilities as any).cleanDOI(doi) : null;
                if (clean) url = wvDoiUrl(clean);
            }
            if (!url && att && att.getField) {
                const own = String(att.getField("url") || "").trim();
                if (wvIsWebURL(own)) url = own;
            }
            return url || null;
        } catch (e) { return null; }
    }

    /** The tab-menu entry list (for the builders and the guard). */
    _wvTabMenuEntries(): WvTabMenuEntry[] { return WV_TAB_MENU_ENTRIES; }

    /** The three entries as Zotero MenuManager entries for the main window's
     *  tab menu: label, visibility, marker and icon set in onShowing for the
     *  tab's item (`ctx.items[0]`, the attachment the reader opened); the
     *  per-item icon goes through the custom-menu-icon variables MenuManager
     *  reads. */
    _wvTabMenuManagerEntries(): any[] {
        const self: any = this;
        return WV_TAB_MENU_ENTRIES.map((en) => ({
            menuType: "menuitem",
            icon: en.icon(self, null) || self._menuItemIconURLLight,
            darkIcon: en.icon(self, null) || self._menuItemIconURLDark,
            onShowing: (_ev: any, ctx: any) => {
                try {
                    const item = ctx.items && ctx.items[0];
                    if (!en.visible(self, item)) { ctx.setVisible(false); return; }
                    ctx.setVisible(true);
                    const l = en.l10n(self);
                    wvL10n(ctx.menuElem, l.id, l.args);
                    ctx.menuElem.setAttribute(en.marker, "1");   // the repositioner finds it by this
                    const img = en.icon(self, item);
                    if (img) {
                        ctx.menuElem.style.setProperty("--custom-menu-icon-light", "url(" + img + ")");
                        ctx.menuElem.style.setProperty("--custom-menu-icon-dark", "url(" + img + ")");
                    }
                } catch (e) {
                    Zotero.debug("[Weavero] tab-menu " + en.key + " onShowing err: " + e);
                    try { ctx.setVisible(false); } catch (e2) {}
                }
            },
            onCommand: async (_ev: any, ctx: any) => {
                try { await en.run(self, ctx.items && ctx.items[0]); }
                catch (e) { Zotero.debug("[Weavero] tab-menu " + en.key + " onCommand err: " + e); }
            },
        }));
    }

    /** CANONICAL tab context-menu order — the single source of truth for the
     *  rich tab menu, shared by EVERY window's tab context menu:
     *    - the reader-window strip menu builds its items in this order;
     *    - the main-window native menu is reordered to match (its top cluster);
     *    - the note-window menu (a small subset) follows it too.
     *  Edit the order HERE and it changes everywhere — no per-window edits.
     *  Keys map to: native Zotero items (by label) AND Weavero-added items
     *  (by their `data-wv-*` markers / known labels); `_wvTabMenuItemKey`
     *  resolves a popup child to one of these keys. */
    _wvTabMenuOrder(): string[] {
        // Grouped by KIND (user request 2026-09-03, screenshot): item /
        // document actions first (what the tab shows), then tab-management
        // actions (what the tab is), then the close cluster, then copies.
        // Item actions were previously interleaved between Move Tab and
        // Duplicate Tab. The split-view entries (tab-split.ts) follow the group
        // entries, as Firefox keeps them contiguous right after its group
        // entries (tab-context-menu.js MENU_SECTIONS "priority-items"; MJT
        // 2026-11-11: "Open in Split View should be together with the other
        // Open options") -- MenuManager had put them at the end of the menu.
        return [
            "showInLibrary",
            "viewOnline",
            "showFile",
            "externalViewer",
            "openNotes",
            "removeFromGroup",
            "groupTab",
            "splitAdd",
            "splitOpen",
            "splitSeparate",
            "splitReverse",
            // A split whose document follows the library (tab-split-follow.ts).
            "splitFollow",
            "splitKeep",
            // Every tab's "Lock Tab" (tab-split-dock.ts; the key from when it was
            // the library tab's alone), and the locked tab's Collapse / Expand.
            "dockLibrary",
            "dockCollapse",
            "moveTab",
            "duplicate",
            "pin",
            // A library tab's "Show Tab Name" (_registerPinTabMenu).
            "pinName",
            "sep1",
            "close",
            "closeOther",
            "reopen",
            "copySelect",
            "copyOpen",
            "copyAs",
        ];
    }

    /** Resolve a tab context-menu child element to a canonical key from
     *  `_wvTabMenuOrder()`, or null if it isn't one of the ordered items.
     *  Checks Weavero markers first (data-wv-*: Weavero's own entries, and
     *  Zotero's entries Weavero relabels -- Move Tabs, Duplicate N Tabs, Close
     *  N Tabs, Pin N Tabs), then Zotero's own entries by the string Zotero
     *  itself labels them with (tabs.js _openMenu: Zotero.getString; Pin Tab
     *  by its Fluent id), so the SAME mapping works for the native main-window
     *  menu and Weavero's custom reader/note menus, in any language. Until
     *  localisation slice 2 the relabels were matched by their English
     *  ("Move Tabs", /^Close \d+ Tabs$/): test/menus-l10n.spec.js. */
    _wvTabMenuItemKey(el: any): string | null {
        try {
            if (!el || !el.getAttribute) return null;
            const tagged = el.getAttribute("data-wv-key");
            if (tagged) return tagged;                                          // tagged by our builders
            if (el.getAttribute("data-wv-tab-viewonline") === "1") return "viewOnline";
            if (el.getAttribute("data-wv-tab-showfile") === "1") return "showFile";
            if (el.getAttribute("data-wv-tab-external") === "1") return "externalViewer";
            if (el.classList && el.classList.contains("wv-grouptabs")) return "groupTab";
            const l10n = el.getAttribute("data-l10n-id");
            if (l10n === "tabs-pin" || l10n === "tabs-unpin") return "pin";
            const label = el.getAttribute("label") || "";
            if (!label) return null;
            const S = (k: string) => { try { return Zotero.getString(k); } catch (e) { return null; } };
            if (label === S("general.showInLibrary")) return "showInLibrary";
            if (label === S("tabs.move")) return "moveTab";
            if (label === S("tabs.duplicate")) return "duplicate";
            if (label === S("general.close")) return "close";
            if (label === S("tabs.closeOther")) return "closeOther";
            return null;
        } catch (e) { return null; }
    }

    /** The first child of a tab menu `popup` with canonical `key`
     *  (`_wvTabMenuItemKey`), optionally of one element name. */
    _wvTabMenuFind(popup: any, key: string, localName?: string): any {
        try {
            for (const el of Array.from(popup.children) as any[]) {
                if (localName && el.localName !== localName) continue;
                if (this._wvTabMenuItemKey(el) === key) return el;
            }
        } catch (e) {}
        return null;
    }

    /** Make the native tab context menu's "Move Tab" submenu multi-select aware.
     *  When several tabs are selected and the right-clicked tab is one of them,
     *  relabel it "Move Tabs" and make Move to Start / Move to End operate on the
     *  WHOLE selection (Move to New Window is already multi-aware via the wrapped
     *  moveToNewWindow hook). Implemented as a hidden MenuManager item whose
     *  onShowing tweaks the popup the native code just built — fires during
     *  popupshowing, before paint. */
    _registerMoveTabsMenu() {
        try {
            const MM: any = (Zotero as any).MenuManager;
            if (!MM || typeof MM.registerMenu !== "function") return;
            // Re-register cleanly so a reload picks up the latest onShowing (else a
            // stale registration — from before the move-targets injection existed —
            // keeps winning and the targets never appear).
            this._unregisterMoveTabsMenu();
            const self = this;
            const id = wvMMRegister(MM, {
                menuID: "weavero-move-tabs",
                target: "main/tab",
                menus: [{
                    menuType: "menuitem",
                    onShowing: (_ev: any, ctx: any) => {
                        try {
                            ctx.setVisible(false);   // side-effect only — never shown
                            const popup = ctx.menuElem && ctx.menuElem.parentNode;
                            const win: any = ctx.menuElem && ctx.menuElem.ownerDocument && ctx.menuElem.ownerDocument.defaultView;
                            const tabID = ctx.tabID;
                            if (!popup || !win || !tabID || wvIsFixedLibraryTab(tabID)) return;
                            const targets = self._wvTabMultiSelTargets ? self._wvTabMultiSelTargets(win, tabID) : [tabID];
                            if (!targets || targets.length <= 1) return;   // single → leave native
                            self._wvMakeMoveTabMenuMulti(win, popup, targets);
                        } catch (e) {}
                    },
                }],
            });
            if (id) this._moveTabsMenuID = id;
        } catch (e) { Zotero.debug("[Weavero] _registerMoveTabsMenu err: " + e); }
    }

    _unregisterMoveTabsMenu() {
        try {
            if (this._moveTabsMenuID && (Zotero as any).MenuManager
                && typeof (Zotero as any).MenuManager.unregisterMenu === "function") {
                wvMMUnregister((Zotero as any).MenuManager, this._moveTabsMenuID);
            }
        } catch (e) {}
        this._moveTabsMenuID = null;
    }

    /** Relabel the native "Move Tab" submenu to "Move Tabs" and rebind its
     *  Move to Start / Move to End items to move the whole `targets` selection,
     *  and on Zotero 11 Move to New Window (on Zotero 10 the hook does it).
     *  The native items carry single-tab `command` listeners (added via
     *  addEventListener, so not cloneable-away by attribute) — clone each item to
     *  drop them, then attach a multi-select handler. */
    _wvMakeMoveTabMenuMulti(win: any, popup: any, targets: any[]) {
        try {
            const self = this;
            const moveMenu: any = this._wvTabMenuFind(popup, "moveTab", "menu");
            if (!moveMenu) return;
            // Found again by its key, whatever language the relabel reads in.
            moveMenu.setAttribute("data-wv-key", "moveTab");
            wvL10n(moveMenu, "weavero-menu-tab-move-tabs");
            const submenu = moveMenu.querySelector("menupopup");
            if (!submenu) return;
            const startLabel = Zotero.getString("tabs.moveToStart");
            const endLabel = Zotero.getString("tabs.moveToEnd");
            const windowLabel = wvNativeWindows() ? Zotero.getString("tabs.moveToWindow") : null;
            for (const mi of Array.from(submenu.querySelectorAll("menuitem")) as any[]) {
                const lbl = mi.getAttribute && mi.getAttribute("label");
                if (windowLabel && lbl === windowLabel) {
                    // Zotero's entry moves the one tab it was built for.
                    const tabs: Array<{ id: string; pinned?: boolean }> = win.Zotero_Tabs._tabs;
                    const free = tabs.filter((t) => targets.includes(t.id) && !t.pinned).map((t) => t.id);
                    if (free.length < 2) continue;
                    const several = mi.cloneNode(true);
                    // All the tabs of the window: as for its only one, there is nothing to move.
                    wvSetBoolAttr(several, "disabled", free.length === tabs.length);
                    mi.replaceWith(several);
                    several.addEventListener("command", () => {
                        const P = self as unknown as { _wvTabsToNewWindow(from: Window, ids: string[]): Promise<void> };
                        P._wvTabsToNewWindow(win, free).catch((e: unknown) => Zotero.logError(e as Error));
                    });
                    continue;
                }
                if (lbl !== startLabel && lbl !== endLabel) continue;
                const toEnd = (lbl === endLabel);
                const clone = mi.cloneNode(true);      // drops the native command listener
                clone.removeAttribute("disabled");
                mi.replaceWith(clone);
                clone.addEventListener("command", () => {
                    try { self._wvMoveSelectedTabsToEdge(win, targets, toEnd); } catch (e) {}
                });
            }
        } catch (e) { Zotero.debug("[Weavero] _wvMakeMoveTabMenuMulti err: " + e); }
    }

    /** Inject the nested per-window / per-group move targets into the native
     *  "Move Tab" submenu (main-window tab context menu) — the same shared builder
     *  the reader-window menu uses. Cleared + rebuilt each popupshowing (windows /
     *  groups change). Inserted before the native "Move to New Window" (the
     *  submenu's last direct menuitem). `targets` is the right-clicked selection;
     *  a multi-selection moves all together, sequenced so each move settles. */
    /** Top-level "Group Tabs" in the tab context menu, directly above
     *  "Move Tabs" (MJT 2026-08-20). Grouping was reachable only through
     *  Move Tabs > window > New Group -- a same-window action buried in a
     *  move-to-another-window menu, which is why it kept being looked for
     *  at the top level. One click, always a NEW group; adding to an
     *  existing group stays in Move Tabs, and the duplication is
     *  deliberate. Rebuilt on every popupshowing (tagged wv-grouptabs). */
    _wvInjectGroupTabsMenuItem(win: any, popup: any, targets: any[]) {
        try {
            if (this._getEnableTabGroups && !this._getEnableTabGroups()) return;
            const doc = popup.ownerDocument;
            for (const el of Array.from(popup.querySelectorAll(".wv-grouptabs")) as any[]) el.remove();
            // The People tab (people.ts) joins no tab group: a group keeps its
            // members by their items, and the People tab has none.
            const ZG: any = win && win.Zotero_Tabs;
            const ids = (targets || []).filter((t: any) => t && !wvIsFixedLibraryTab(t)
                && !(ZG && ZG._tabs && ZG._tabs.some((x: any) => x && x.id === t && wvOnlyTabType(x.type))));
            if (!ids.length) return;
            // A tab already in a group has nothing to gain here: this entry
            // only ever makes a NEW group, so offering it for grouped tabs
            // would silently pull them out of the group they are in. That
            // is a MOVE, and it stays in Move Tabs (MJT 2026-08-20: "I
            // should not be able to Group Tabs for tabs already in a
            // group"). Hidden when ANY of the selected tabs is grouped, so
            // the entry can never cost an existing membership.
            try {
                const Z: any = win && win.Zotero_Tabs;
                for (const id of ids) {
                    const t = Z && Z._tabs.find((x: any) => x && x.id === id);
                    if (t && this._wvTabGroupStamp && this._wvTabGroupStamp(t)) return;
                }
            } catch (e) {}
            // Anchor on the move menu so the two related actions read as a
            // pair; fall back to the popup's head if it is absent.
            const findMove = () => this._wvTabMenuFind(popup, "moveTab", "menu");
            const mi = doc.createXULElement("menuitem");
            mi.classList.add("wv-grouptabs");
            wvL10n(mi, "weavero-menu-tab-group-tabs", { count: ids.length });
            mi.addEventListener("command", () => {
                try { this._wvGroupTabsIntoNewGroup(win, ids.slice()); } catch (e) {}
            });
            // Before the split-view entries when the menu has them: the canonical
            // order (_wvTabMenuOrder) puts them between the group entries and
            // Move Tab, as Firefox's tab menu does (MJT 2026-11-11).
            const place = () => {
                const sv = popup.querySelector(":scope > [data-wv-key^='split']");
                const mv = findMove();
                const before = (sv && (!mv || (sv.compareDocumentPosition(mv) & 4))) ? sv : mv;
                const next = before && before.parentNode === popup ? before : null;
                // Only when it is elsewhere: an entry taken out and put back after it was chosen, before its command
                // comes (150 ms and more), loses that command (2026-12-25, tabsel-filter-hidden.spec.js).
                if (mi.parentNode !== popup || mi.nextSibling !== next) popup.insertBefore(mi, next);
            };
            place();
            // Re-place on a settle tick: the popup is still being assembled
            // while this runs (other onShowing handlers add and REORDER
            // entries, and the move menu is relabelled "Move Tabs" for a
            // multi-selection), so an insert made now can end up mid-menu
            // -- measured live 2026-08-20, it landed six items down.
            try { win.setTimeout(() => { try { if (mi.parentNode === popup) place(); } catch (e) {} }, 0); } catch (e) {}
        } catch (e) { Zotero.debug("[Weavero] _wvInjectGroupTabsMenuItem err: " + e); }
    }

    _wvInjectMoveTargetsIntoNativeMoveMenu(win: any, popup: any, targets: any[]) {
        try {
            const doc = popup.ownerDocument;
            const moveMenu: any = this._wvTabMenuFind(popup, "moveTab", "menu");
            if (!moveMenu) return;
            const submenu = moveMenu.querySelector("menupopup");
            if (!submenu) return;
            for (const el of Array.from(submenu.querySelectorAll(".wv-mv-target, .wv-mv-extra")) as any[]) el.remove();
            // Insert before "Move to New Window" — the submenu's last direct menuitem.
            const items = Array.from(submenu.children).filter((c: any) => c.tagName === "menuitem");
            const before: any = items.length ? items[items.length - 1] : null;
            const sep = doc.createXULElement("menuseparator");
            sep.classList.add("wv-mv-extra");
            if (before && before.parentNode === submenu) submenu.insertBefore(sep, before);
            else submenu.appendChild(sep);
            // Tabs Zotero won't move (a library tab it holds pinned, movable false)
            // stay where they are: Zotero's own menu offers Move for movable tabs
            // only, and its move to another window recreated the tab there and then
            // failed to close it here -- a pinned My Library in both windows
            // (Zotero main 49b48f5d08, tabs.js moveToWindow).
            const Zm: any = win && (win as any).Zotero_Tabs;
            // Since zotero b08cc35a50 a pinned tab stays movable (among the pins) but
            // never leaves its window (moveToWindow returns null for it).
            const tids = ((targets && targets.length) ? targets.slice() : []).filter((id: any) => {
                const t = Zm && Zm._tabs && Zm._tabs.find((x: any) => x && x.id === id);
                // Nor a page tab, to a group or a reader window: page-tabs.ts below.
                return !(t && (t.movable === false || t.pinned || wvOnlyTabType(t.type)));
            });
            if (!tids.length) { if (!this._wvPtMoveTargets(win, submenu, targets, before)) sep.remove(); return; }
            const onPick = (target: any) => {
                try {
                    // "New Reader/Main Window" move ALL the tabs into one new window.
                    if (target && target.newMainWindow) {
                        try { this._wvMoveTabsToNewMainWindow(win, tids.slice(), !!target.newGroup); } catch (e) {}
                        return;
                    }
                    if (target && target.newReaderWindow) {
                        try { this._wvMoveTabsToNewReaderWindow(win, tids.slice(), !!target.newGroup); } catch (e) {}
                        return;
                    }
                    this._wvMoveTabsInSequence(win, tids, target);
                } catch (e) {}
            };
            this._wvBuildMoveTargetsInto(doc, submenu, win, onPick, before);
            // Our "Move to New Reader Window" replaces the native "Move to New
            // Window" (the `before` item) — hide the native one to avoid duplication.
            // Hide only (no wv-mv-extra tag: that class is removed by the cleanup
            // pass above, which would delete the native item permanently).
            // Not on a Zotero with its own windows: it is the only route there.
            try { if (!wvNativeWindows() && before && before.parentNode === submenu && before.tagName === "menuitem") before.hidden = true; } catch (e) {}
            // "Move to Session ▸" last: this window, the other windows, a new
            // window, another session (sessions.ts, MJT 2026-12-06).
            try { this._wvBuildMoveToSessionMenu(doc, submenu, win, tids, false); } catch (e) {}
        } catch (e) { Zotero.debug("[Weavero] _wvInjectMoveTargetsIntoNativeMoveMenu err: " + e); }
    }

    /** Relabel the native "Close" menuitem to "Close N Tabs" and rebind it to
     *  close the whole `targets` selection (Firefox's "Close N Tabs"). Only the
     *  plain Close item — "Close Other Tabs" has a distinct label. */
    /** Rebind the native "Show in Library" menuitem to select ALL selected
     *  tabs' items in the items list (parents for child attachments, deduped)
     *  — the native handler only selects the context tab's item. Mirrors
     *  _wvMakeCloseTabsMenuMulti (user request 2026-07-13). */
    _wvMakeShowInLibraryMenuMulti(win: any, popup: any, targets: any[]) {
        try {
            const label = Zotero.getString("general.showInLibrary");
            for (const mi of Array.from(popup.querySelectorAll("menuitem")) as any[]) {
                if (!mi.getAttribute || mi.getAttribute("label") !== label) continue;
                const clone = mi.cloneNode(true);   // drops the native single-tab command listener
                mi.replaceWith(clone);
                clone.addEventListener("command", () => {
                    try {
                        const ZT: any = win && (win as any).Zotero_Tabs;
                        const ids: any[] = [];
                        for (const tid of targets) {
                            try {
                                const got = ZT && ZT._getTab ? ZT._getTab(tid) : null;
                                const tab = got && got.tab;
                                let itemID = tab && tab.data && tab.data.itemID;
                                if (itemID == null) continue;
                                const it: any = Zotero.Items.get(itemID);
                                if (it && it.parentItemID) itemID = it.parentItemID;
                                if (!ids.includes(itemID)) ids.push(itemID);
                            } catch (e2) {}
                        }
                        if (ids.length && win.ZoteroPane
                            && typeof win.ZoteroPane.selectItems === "function") {
                            win.ZoteroPane.selectItems(ids);
                        }
                    } catch (e) {}
                });
                break;
            }
        } catch (e) { Zotero.debug("[Weavero] _wvMakeShowInLibraryMenuMulti err: " + e); }
    }

    /** Multi-select: Zotero's own Pin Tab / Unpin Tab (zotero b08cc35a50, any tab)
     *  acts on the right-clicked tab alone. Relabel it "Pin N Tabs" / "Unpin N
     *  Tabs" and make it act on the whole selection, as Weavero does for Close N
     *  Tabs and Firefox does for its Pin Tabs: Unpin only when every selected tab
     *  is pinned, else pin the ones that are not. The clone drops Zotero's
     *  single-tab listener and its Fluent id (Fluent would rewrite the label). */
    _wvMakePinTabMenuMulti(win: any, popup: any, targets: any[]) {
        try {
            const Z: any = win && (win as any).Zotero_Tabs;
            if (!Z || !popup) return;
            const mi = Array.from(popup.querySelectorAll(":scope > menuitem")).find((x: any) => {
                const l10n = x.getAttribute("data-l10n-id");
                return l10n === "tabs-pin" || l10n === "tabs-unpin";
            }) as any;
            if (!mi) return;
            const tabs = targets.map((id: any) => Z._tabs.find((x: any) => x && x.id === id)).filter(Boolean);
            if (tabs.length < 2) return;
            const allPinned = tabs.every((t: any) => t.pinned);
            const clone = mi.cloneNode(true);
            clone.setAttribute("data-wv-key", "pin");
            wvL10n(clone, "weavero-menu-tab-pin", { action: allPinned ? "unpin" : "pin", count: tabs.length });
            mi.replaceWith(clone);
            clone.addEventListener("command", () => {
                try {
                    for (const t of tabs) {
                        if (allPinned || !t.pinned) this._wvSetTabPinned(win, t, !allPinned);
                    }
                    this._applyPinnedTabs(win);
                } catch (e) { Zotero.debug("[Weavero] pin N tabs err: " + e); }
            });
        } catch (e) { Zotero.debug("[Weavero] _wvMakePinTabMenuMulti err: " + e); }
    }

    _wvMakeCloseTabsMenuMulti(win: any, popup: any, targets: any[]) {
        try {
            // Tabs Zotero won't close (a library tab it holds pinned, closable
            // false) stay: Zotero_Tabs.close() checks every id first and throws
            // on the first one, which closed NOTHING (Zotero main 49b48f5d08).
            // Since b08cc35a50 a pinned tab keeps closable TRUE and Zotero refuses
            // only the user's close (`_isClosable` reads `pinned`), while close()
            // itself would close it: leave pinned tabs out explicitly.
            const ZT0: any = win && (win as any).Zotero_Tabs;
            const closable = targets.filter((id: any) => {
                const t = ZT0 && ZT0._tabs && ZT0._tabs.find((x: any) => x && x.id === id);
                return !(t && (t.closable === false || t.pinned));
            });
            if (!closable.length) return;
            const closeLabel = Zotero.getString("general.close");
            for (const mi of Array.from(popup.querySelectorAll("menuitem")) as any[]) {
                if (!mi.getAttribute || mi.getAttribute("label") !== closeLabel) continue;
                const clone = mi.cloneNode(true);   // drops the native single-tab command listener
                clone.setAttribute("data-wv-key", "close");
                wvL10n(clone, "weavero-menu-tab-close", { count: wvCloseLeaves(win, closable).length });
                mi.replaceWith(clone);
                clone.addEventListener("command", () => {
                    try {
                        // All the tabs of the last window: a library tab stays; without one, it is opened first.
                        const ids = wvCloseLeaves(win, closable), quits = wvCloseQuits(win, ids);
                        if (quits) wvSelectLibraryTab(win);
                        win.Zotero_Tabs.close(ids, quits ? { skipWindowClose: true } : {});
                    } catch (e) { Zotero.logError(e as Error); }
                });
                break;   // only the first plain "Close" (not "Close Other Tabs")
            }
        } catch (e) { Zotero.debug("[Weavero] _wvMakeCloseTabsMenuMulti err: " + e); }
    }

    /** True if a tab can be duplicated — i.e. its content type registers a
     *  `duplicate` hook (reader / note tabs do; an older Zotero's fixed library
     *  tab does not; a library tab of a Zotero with its own windows does). */
    _wvTabIsDuplicatable(ZT: any, id: any): boolean {
        try {
            if (!ZT || !id || wvIsFixedLibraryTab(id)) return false;
            const got = ZT._getTab(id);
            const tab = got && got.tab;
            if (!tab) return false;
            const { tabContentType } = ZT.parseTabType(tab.type);
            return typeof ZT._hasHook === "function" && ZT._hasHook(tabContentType, "duplicate");
        } catch (e) { return false; }
    }

    /** Relabel the native "Duplicate tab" menuitem to "Duplicate N Tabs" and
     *  rebind it to duplicate the whole `targets` selection (each via its own
     *  tab-type duplicate hook). Mirrors _wvMakeCloseTabsMenuMulti. No-op when the
     *  selection has ≤1 duplicatable tab (leaves native single-tab behavior). */
    _wvMakeDuplicateTabMenuMulti(win: any, popup: any, targets: any[]) {
        try {
            const ZT: any = win && (win as any).Zotero_Tabs;
            const dupable = (targets || []).filter((id: any) => this._wvTabIsDuplicatable(ZT, id));
            if (dupable.length <= 1) return;
            const dupLabel = Zotero.getString("tabs.duplicate");
            for (const mi of Array.from(popup.querySelectorAll("menuitem")) as any[]) {
                if (!mi.getAttribute || mi.getAttribute("label") !== dupLabel) continue;
                const clone = mi.cloneNode(true);   // drops the native single-tab command listener
                clone.setAttribute("data-wv-key", "duplicate");
                wvL10n(clone, "weavero-menu-tab-duplicate", { count: dupable.length });
                mi.replaceWith(clone);
                clone.addEventListener("command", () => {
                    try { this._wvDuplicateTabs(win, dupable); } catch (e) {}
                });
                break;   // only the one "Duplicate tab" item
            }
        } catch (e) { Zotero.debug("[Weavero] _wvMakeDuplicateTabMenuMulti err: " + e); }
    }

    /** Duplicate each tab in `ids` via its content type's own `duplicate` hook
     *  (the same path the native single-tab item uses). Left-to-right by current
     *  bar position, sequentially, re-reading each tab's index so every duplicate
     *  lands right after its original. */
    async _wvDuplicateTabs(win: any, ids: any[]) {
        try {
            const ZT: any = win && (win as any).Zotero_Tabs;
            if (!ZT) return;
            const ordered = (ids || [])
                .map((id: any) => { const g = ZT._getTab(id); return { id, idx: g ? g.tabIndex : -1 }; })
                .filter((o: any) => o.idx >= 0)
                .sort((a: any, b: any) => a.idx - b.idx)
                .map((o: any) => o.id);
            for (const id of ordered) {
                try {
                    const got = ZT._getTab(id);
                    const tab = got && got.tab;
                    const tabIndex = got && got.tabIndex;
                    if (!tab || wvIsFixedLibraryTab(tab.id)) continue;
                    const { tabContentType } = ZT.parseTabType(tab.type);
                    if (typeof ZT._hasHook !== "function" || !ZT._hasHook(tabContentType, "duplicate")) continue;
                    const hook = ZT._getHook(tabContentType, "duplicate");
                    if (typeof hook === "function") await hook(tab, tabIndex);
                } catch (e) {}
            }
        } catch (e) { Zotero.debug("[Weavero] _wvDuplicateTabs err: " + e); }
    }

    /** Move every tab in `ids` to the start (`wvFirstMovableIndex`: after
     *  Zotero 9/10's fixed library tab, after Zotero 11's pinned tabs) or the
     *  end of the bar, preserving their relative order. Forward order → end and
     *  reverse order → the start each keep the group's internal order intact
     *  given Zotero_Tabs.move's splice-and-reinsert semantics. */
    _wvMoveSelectedTabsToEdge(win: any, ids: any[], toEnd: boolean) {
        try {
            const ZT: any = win && (win as any).Zotero_Tabs;
            if (!ZT || !ZT._tabs || typeof ZT.move !== "function") return;
            // Skip not-found tabs and an older Zotero's fixed library tab; on a
            // Zotero with its own windows a library tab moves with the rest,
            // and the start is the far left.
            const first = wvFirstMovableIndex(ZT);
            const ordered = (ids || [])
                .map((id: any) => ({ id, idx: ZT._tabs.findIndex((t: any) => t && t.id === id) }))
                .filter((o: any) => o.idx >= 0 && !wvIsFixedLibraryTab(o.id))
                .sort((a: any, b: any) => a.idx - b.idx)
                .map((o: any) => o.id);
            if (!ordered.length) return;
            if (toEnd) {
                for (const id of ordered) { try { ZT.move(id, ZT._tabs.length); } catch (e) {} }
            } else {
                for (let i = ordered.length - 1; i >= 0; i--) { try { ZT.move(ordered[i], first); } catch (e) {} }
            }
        } catch (e) { Zotero.debug("[Weavero] _wvMoveSelectedTabsToEdge err: " + e); }
    }

    /** Add a "New Main Window" entry to the tab context menu, gated on the
     *  pref `weavero.newMainWindow` (default OFF — exposed in prefs.html
     *  under "Multiple main windows", flagged experimental). Lets the user
     *  spin up a second *native* main window
     *  via `Zotero.openMainWindow()` to experiment with the multi-main-
     *  window approach (a full library window owns its own Zotero_Tabs /
     *  ZoteroContextPane / ZoteroPane). Zotero 9/10 itself considers >1 main
     *  window unsupported-but-possible, hence the hidden gate (Zotero 11 has
     *  its own windows, zotero#6035). Registered
     *  the same way as the Pin/Unpin entry (`target: "main/tab"`); the
     *  pref is re-read on every `onShowing`, so toggling it takes effect
     *  with no reload. */
    _registerDevNewWindowMenu() {
        try {
            if (!((Zotero as any).MenuManager
                && typeof (Zotero as any).MenuManager.registerMenu === "function")) return;
            this._unregisterDevNewWindowMenu();
            const id = wvMMRegister((Zotero as any).MenuManager, {
                menuID: "weavero-dev-new-window",
                pluginID: "weavero@mjthoraval",
                target: "main/tab",
                menus: [{
                    menuType: "menuitem",
                    l10nID: "weavero-menu-file-new-main-window",
                    onShowing: (_ev, ctx) => {
                        try {
                            let on = false;
                            try { on = (this as any)._getNewMainWindow(); } catch (e) {}
                            // Cascades from the Tabs and Windows section master.
                            try { if (on && !(this as any)._getTabsAndWindowsMaster()) on = false; } catch (e) {}
                            // This is a WINDOW-level action — it does nothing to the
                            // item in a reader/note tab — so only offer it on the
                            // library tab. Offered from EVERY main window (primary
                            // or Weavero-spawned secondary alike).
                            if (!on || !wvIsLibraryTabID(ctx.tabID)) {
                                ctx.setVisible(false); return;
                            }
                            ctx.setVisible(true);
                        } catch (e) {
                            try { ctx.setVisible(false); } catch (e2) {}
                        }
                    },
                    onCommand: () => {
                        try {
                            // Flag the next main window to load as a Weavero-dev
                            // window so onMainWindowLoad gives it a clean, independent
                            // start (library tab only) instead of mirroring the
                            // shared session.
                            const plugin = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                            if (plugin) plugin._wvSpawnMainWindowStart();
                        }
                        catch (e) { Zotero.debug("[Weavero] dev openMainWindow err: " + e); }
                    },
                }],
            });
            if (id) this._devNewWindowMenuID = id;
        } catch (e) { Zotero.debug("[Weavero] _registerDevNewWindowMenu err: " + e); }
    }

    _unregisterDevNewWindowMenu() {
        try {
            if (this._devNewWindowMenuID && (Zotero as any).MenuManager
                && typeof (Zotero as any).MenuManager.unregisterMenu === "function") {
                wvMMUnregister((Zotero as any).MenuManager, this._devNewWindowMenuID);
            }
        } catch (e) {}
        this._devNewWindowMenuID = null;
    }

    /** Main-window tab context-menu item: "Reopen Closed Window / Group". Shown
     *  only when Weavero's closed-stack has a (live) reader-window/group entry —
     *  Zotero's own "Reopen Closed Tab" still covers closed tabs. Same
     *  `target: "main/tab"` mechanism as the Pin and New-Main-Window entries. */
    _registerReopenClosedMenu() {
        try {
            if (!((Zotero as any).MenuManager
                && typeof (Zotero as any).MenuManager.registerMenu === "function")) return;
            this._unregisterReopenClosedMenu();
            const id = wvMMRegister((Zotero as any).MenuManager, {
                menuID: "weavero-reopen-closed",
                pluginID: "weavero@mjthoraval",
                target: "main/tab",
                menus: [{
                    menuType: "menuitem",
                    onShowing: (_ev: any, ctx: any) => {
                        try {
                            const l = this._wvClosedTopL10n();
                            if (!l) { ctx.setVisible(false); return; }
                            ctx.setVisible(true);
                            wvL10n(ctx.menuElem, l.id, l.args);
                        } catch (e) { try { ctx.setVisible(false); } catch (e2) {} }
                    },
                    onCommand: (_ev: any, ctx: any) => {
                        try {
                            const win = ctx && ctx.menuElem && ctx.menuElem.ownerDocument
                                ? ctx.menuElem.ownerDocument.defaultView : Zotero.getMainWindow();
                            this._wvClosedReopenLast(win);
                        } catch (e) { Zotero.debug("[Weavero] reopen-closed cmd err: " + e); }
                    },
                }],
            });
            if (id) this._reopenClosedMenuID = id;
        } catch (e) { Zotero.debug("[Weavero] _registerReopenClosedMenu err: " + e); }
    }

    _unregisterReopenClosedMenu() {
        try {
            if (this._reopenClosedMenuID && (Zotero as any).MenuManager
                && typeof (Zotero as any).MenuManager.unregisterMenu === "function") {
                wvMMUnregister((Zotero as any).MenuManager, this._reopenClosedMenuID);
            }
        } catch (e) {}
        this._reopenClosedMenuID = null;
    }

    /** Keep the invariant "the OLDEST navigator:browser window is the untagged
     *  anchor; younger ones are tagged/managed." Zotero's session restore
     *  always reopens the oldest pane (its window enumerator is creation-order,
     *  oldest-first — verified in Gecko's nsWindowMediator), so the anchor must
     *  stay the oldest. The only event that can break this is the anchor
     *  closing, after which the new oldest is a managed window; promote it by
     *  untagging. Idempotent: a no-op when the oldest is already the anchor
     *  (e.g. a managed window closed). Run deferred, after the closing window
     *  has left the mediator. No relabel/wrap needed — an untagged window is
     *  simply left to Zotero's native restore. */
    _wvNormalizeAnchor() {
        try {
            const en = Services.wm.getEnumerator("navigator:browser");
            const oldest: any = en.hasMoreElements() ? en.getNext() : null;   // first = oldest
            if (oldest && oldest._wvManagedWindow) {
                delete oldest._wvManagedWindow;
                Zotero.debug("[Weavero] promoted new oldest window to anchor");
            }
            // Re-evaluate the main-window dot on all windows: the count just
            // changed, so dropping to a single window hides the dot, and the
            // promoted window (if any) gets re-evaluated as the new anchor.
            try { this._wvUpdateAllMainWindowIndicators(); } catch (e) {}
        } catch (e) { Zotero.debug("[Weavero] _wvNormalizeAnchor err: " + e); }
    }

    /** Initialise a Weavero-dev-spawned main window. A new main window first
     *  mirrors the shared session (`Zotero_Tabs.restoreState` at zoteroPane.js
     *  init, async), so we wait for that to settle (tab count stable), then:
     *   • restore case (group given) → closeAll + restoreState(group.tabs),
     *   • clean case (no group)      → closeAll + focus My Library.
     *  Waiting for the count to stabilise avoids both racing the async native
     *  restore and double-applying our own restore. NOTE: only the TABS are
     *  isolated; Weavero's per-feature state (filters, tabs-menu sort, …) is a
     *  plugin-instance singleton still shared across windows. */
    /** PREVENT the native session mirror in a window Weavero spawns —
     *  the root fix (user question 2026-07-16, after the clear-state
     *  race fused two windows' tabs): every new main window's
     *  ZoteroPane.init unconditionally runs
     *  `Zotero_Tabs.restoreState(state.tabs)` (zoteroPane.js
     *  "Restore pane state"), and `Zotero.openMainWindow()` has no
     *  clean-window option. So the spawned window's `restoreState`
     *  is wrapped (layer "spawn") to SWALLOW every call until `_wvInitDevMainWindow`'s
     *  finish() (`held`), and Zotero's own one after it too: that one comes at the end of
     *  init, behind both trees, while finish() needs only the tab bar. A tree slower than
     *  that let it through, and the first window's tabs came into the new one, then into the
     *  recorded session (GitHub's slow row, 2026-12-25: a session switch writes Zotero's
     *  session, which puts back the panes cleared at the spawn). Known by the list it hands
     *  over, the saved pane's own. Call this the moment the spawned window is claimed
     *  (onMainWindowLoad) -- init's mirror runs later, after Zotero's init promise. The
     *  session-state clear and the settle-wipe stay as backstops. (A third closed, 1.6 s after the init,
     *  every tab not of the window's own list: a document the person had just opened, 2026-12-31.)
     *  Guard: test/session-switch-overlap.spec.js. */
    _wvSuppressNativePaneRestore(win: any) {
        try {
            const Z = win && win.Zotero_Tabs;
            if (!Z || typeof Z.restoreState !== "function" || (win as any)._wvPaneRestoreHeld) return;
            (win as any)._wvPaneRestoreHeld = true;
            const mirror = (tabs: unknown) => {
                try { return ((Zotero.Session.state.windows || []) as Array<{ type?: string; tabs?: unknown }>).some((x) => !!x && x.type === "pane" && !!x.tabs && x.tabs === tabs); }
                catch (e) { return false; }
            };
            wvWrap(Z, "restoreState", "spawn", (this as any)._wvWireTag(), (orig: any) => function (this: any, tabs: unknown) {
                const own = mirror(tabs);
                if (!own && !(win as any)._wvPaneRestoreHeld) return orig.apply(this, arguments);
                try {
                    const lp: any = wvLivePlugin();
                    if (lp && lp._wvTrace) lp._wvTrace("spawn: swallowed native pane mirror");
                } catch (e) {}
                return undefined;
            });
        } catch (e) {}
    }

    /** finish() restores the window's own tabs from here on; Zotero's own call stays swallowed until it can come no
     *  more, then the layer goes. `ZoteroPane.progressWindow` is set behind both trees, in the very run of code that
     *  ends with that call (zoteroPane.js _loadPane, 10.0.11): seen from another task, the call is over. */
    _wvUnsuppressNativePaneRestore(win: any) {
        try { delete (win as any)._wvPaneRestoreHeld; } catch (e) {}
        const off = (left: number): void => {
            try {
                if (!win || win.closed || !win.Zotero_Tabs) return;
                if (win.ZoteroPane && win.ZoteroPane.progressWindow) { wvUnwrap(win.Zotero_Tabs, "restoreState", "spawn"); return; }
                if (left > 0) win.setTimeout(() => off(left - 1), 250);   // 2 minutes; a window that never got there keeps the layer
            } catch (e) { Zotero.logError(e as Error); }
        };
        off(480);
    }

    /** Is a trusted press or key at `t` the user's own select of a row in a new
     *  window's collections column -- one that ends its landing enforcer
     *  (_wvInitDevMainWindow, enforceLib)? The collection tree (its box, where a
     *  press lands even before a second window draws its rows, minus its
     *  scrollbar), a bookmark row of the bookmarks list beside it (not a folder:
     *  it only opens) and its "Current" line. Never the rest of the column -- the
     *  collections toolbar with the left-tab strip and its funnel, New Collection,
     *  the tags splitter, the tag selector -- where a press selects no row: it
     *  stopped the enforcer and Zotero's lastViewedFolder restore won, the new
     *  window showing another window's last collection (review 2026-12-06). */
    _wvDevWinUserSelAt(t: Element | null, type: string): boolean {
        try {
            if (!t || typeof t.closest !== "function") return false;
            const tree = t.closest(":is([id^='zotero-collections-tree'], .zotero-collections-tree):not([id^='zotero-collections-tree-container'])");
            if (tree) {
                if (type === "keydown") return true;
                // A press on the tree's scrollbar targets its native-anonymous parts
                // (src-ts-core.md, "A CLICK-OUTSIDE DISMISSER"); it moves the list, selects nothing.
                return !/^(scrollbar|scrollbarbutton|slider|thumb|scrollcorner)$/.test(String(t.localName || ""));
            }
            if (t.closest(".wv-bmp-now")) return true;
            const bm = t.closest(".wv-bmp-list .wv-bmp-row");
            return !!bm && !bm.classList.contains("wv-bmp-folder");
        }
        catch (e) { return false; }
    }

    _wvInitDevMainWindow(win, group) {
        if (!win) return;
        let lastCount = -1, stableTicks = 0, ticks = 0, done = false;
        const finish = () => {
            if (done) return; done = true;
            try {
                // restoreState works again from here, but for Zotero's own call
                // (_wvSuppressNativePaneRestore): that one may still be to come.
                try { (this as any)._wvUnsuppressNativePaneRestore(win); } catch (e) {}
                // Its own pinned section and open sections (pane.ts
                // _wvWireWindowPanePrefs); one with no saved state starts
                // unpinned (MJT 2026-10-26 intake), whatever Zotero's shared pin.
                try { (this as any)._wvWireWindowPanePrefs(win); } catch (e) {}
                if (!(group && group.wvMainState)) { try { (this as any)._wvPanePrefsApply(win, {}); } catch (e) {} }
                const tabs = win.Zotero_Tabs;
                if (tabs && typeof tabs.closeAll === "function") {
                    try { this._wvBlindAutomationTabClose((tabs._tabs || []).map((t: any) => t.id)); } catch (e) {}
                    try { tabs.closeAll(); } catch (e) {}     // clears native-restored tabs (keeps library)
                }
                if (group && group.tabs && group.tabs.length > 1) {
                    // BACKGROUND window: restore the STRUCTURE only — selecting
                    // the saved tab would start rendering its content right now,
                    // and N restoring windows = N simultaneous loads. Defer the
                    // selection to the window's first activate / the idle loader.
                    // The quit-time FOCUSED window keeps its immediate selection.
                    let restoreTabs = group.tabs;
                    try {
                        const f = (this as any)._wvBootFocusedEntry;
                        const isFocusTarget = !!(f && f.kind === "main-dev"
                            && (f.wvWinId == null || f.wvWinId === win._wvWindowId));
                        const selRec = group.tabs.find((t) => t && t.selected && t.data && t.data.itemID != null);
                        if (!isFocusTarget && selRec) {
                            restoreTabs = group.tabs.map((t) => (t && t.selected) ? { ...t, selected: false } : t);
                            (this as any)._wvDeferSelect(win, selRec.data.itemID, group.tabs.indexOf(selRec));
                            (this as any)._wvTrace("restore: deferred selected-tab load in background window "
                                + ((this as any)._wvWindowName ? (this as any)._wvWindowName(win) : ""));
                        }
                    } catch (e) {}
                    // Strip group stamps whose group is LIVE in ANOTHER open
                    // window. restoreState reapplies tab.data VERBATIM -- so a
                    // stamp captured while a duplicate copy of a member was
                    // (wrongly) grouped in this window resurrects the
                    // cross-window leak on every reopen, bypassing the claim
                    // pass and its home guard entirely (the reopened "Probe
                    // Window" copy of a Notes member came back stamped,
                    // 2026-07-27). A group with NO open home keeps its stamps:
                    // a saved window may legitimately carry a whole parked
                    // group of its own.
                    try {
                        restoreTabs = restoreTabs.map((t: any) => {
                            // ALWAYS clone record + data before restoreState
                            // adopts them as the live tab's `data` -- a record
                            // held by reference (spawn queue, saved-window
                            // entry) must never become (or stay) aliased to a
                            // live tab in ANOTHER window (see the alias-break
                            // note in _wvPatchTabsGetState; belt to that fix).
                            const c: any = t ? { ...t, data: (t.data ? { ...t.data } : t.data) } : t;
                            try {
                                const gid = c && c.data && c.data.wvGroupId;
                                if (gid) {
                                    const hw = (this as any)._wvTabGroupHomeWin(gid);
                                    if (hw && hw !== win) {
                                        delete c.data.wvGroupId;
                                        (this as any)._wvTGDbg("dev-window restore: stripped foreign-home stamp "
                                            + gid + " from a restored tab record");
                                    }
                                }
                            } catch (e2) {}
                            return c;
                        });
                    } catch (e2) {}
                    try { tabs.restoreState(restoreTabs); }    // re-add this dev window's own tabs
                    catch (e) { Zotero.debug("[Weavero] dev restore err: " + e); }
                    // Tabs restored WITHOUT a stamp are explicitly ungrouped: keep them out of
                    // the item-key claim (restoreState adds them asynchronously) (2026-09-16).
                    try {
                        const flag = () => { try { for (const t of (tabs._tabs || [])) if (t && t.data && t.data.itemID != null && !t.data.wvGroupId && !(this as any)._wvTabGroupStamp(t)) t._wvGroupExcluded = true; } catch (e) {} };
                        win.setTimeout(flag, 300); win.setTimeout(flag, 1500);
                    } catch (e) {}
                }
                if (group && group.wvMainState) {
                    // A saved window's library view (collection, columns/sort,
                    // hidden collections, title, Tags choice) -- a window that
                    // held only its library tab too (restart, MJT 2026-10-26),
                    // so it skips the clean path's My Library below. The dev
                    // "New Window" paths leave wvMainState unset.
                    try {
                        const plugin = Zotero.Weavero && Zotero.Weavero.plugin;
                        if (plugin && plugin._wvTabSessionApplyMainState) {
                            plugin._wvTabSessionApplyMainState(win, group.wvMainState);
                        }
                    } catch (e) { Zotero.debug("[Weavero] dev wvMainState err: " + e); }
                } else if (!(group && group.tabs && group.tabs.length > 1)) {
                    // CLEAN window (Ctrl+N / hamburger): land on My Library --
                    // or on the row the opener asked for (`_wvPendingDevWindowSelect`
                    // = {id, libraryID}: "Open in New Window" on a collection,
                    // library or saved search, and Shift+click on one; MJT,
                    // 2026-09-22). One select call is not enough — Zotero's
                    // collections-view init asynchronously restores the GLOBAL
                    // lastViewedFolder pref (the collection some other window
                    // last viewed) and can override us after the fact (user
                    // report 2026-07-16). Re-assert until the selection
                    // verifiably IS the wanted row.
                    const askedRaw = (this as any)._wvPendingDevWindowSelect || null;
                    (this as any)._wvPendingDevWindowSelect = null;
                    const asked = (askedRaw && askedRaw.id) ? askedRaw : null;
                    const wanted = asked ? String(asked.id) : ("L" + Zotero.Libraries.userLibraryID);
                    // The USER's own select ends it: a trusted press or key in this window's
                    // collections column (its tree, the bookmarks beside it) before a pass has
                    // read the wanted row. Until 2026-12-05 the next pass put My Library back
                    // over the user's click, up to ~2.5 s after the window opened (Zotero 10,
                    // found in bm-layout-tree.spec.js's second-window race). Zotero's own
                    // lastViewedFolder select at mount makes no input event, so the enforcer
                    // still wins that race (library-only-window-restart.spec.js). Only a press
                    // that can select a row counts (_wvDevWinUserSelAt): anywhere in the
                    // column, a press on the toolbar or the tag selector let that race be lost.
                    let userSel = false;
                    const UK = "lazy:devInit:userSel:";
                    const onUser = (e: Event) => {
                        try {
                            if (!e.isTrusted) return;
                            const lp = wvLivePlugin() as unknown as { _wvDevWinUserSelAt?(t: Element | null, type: string): boolean } | null;
                            if (lp && lp._wvDevWinUserSelAt && lp._wvDevWinUserSelAt(e.target as Element | null, e.type)) userSel = true;
                        } catch (err) {}
                    };
                    const unhook = () => { for (const ty of ["mousedown", "keydown"]) { try { wvUnlisten(win, UK + ty); } catch (e) {} } };
                    try {
                        const tag = (this as unknown as { _wvWireTag(): string })._wvWireTag();
                        for (const ty of ["mousedown", "keydown"]) wvListen(win, UK + ty, ty, onUser, { capture: true }, tag);
                    } catch (e) {}
                    // The 10 passes count from the tree's mount, not from here: a slow
                    // init (Zotero 10) used them up before the tree existed (review
                    // 2d9d3d7b, 2026-12-05). The wait for the tree is bounded on its own.
                    const enforceLib = (tries: number, waited = 0) => {
                        if (userSel || win.closed) { unhook(); return; }
                        try {
                            const zp0 = win.ZoteroPane;
                            if (!(zp0 && zp0.collectionsView)) {
                                if (waited < 40) { try { win.setTimeout(() => enforceLib(tries, waited + 1), 250); } catch (e) { unhook(); } }
                                else unhook();
                                return;
                            }
                        } catch (e) {}
                        try {
                            const zp = win.ZoteroPane;
                            const cv = zp && zp.collectionsView;
                            if (cv && typeof cv.selectLibrary === "function") {
                                // V10: singular getter throws; the catch was
                                // killing this whole enforcement loop. Plural
                                // first; singular = v9 path (15 Aug 2026).
                                const rows0 = (typeof zp.getCollectionTreeRows === "function")
                                    ? zp.getCollectionTreeRows() : null;
                                const row = (rows0 && rows0[0])
                                    || (!rows0 && zp.getCollectionTreeRow && zp.getCollectionTreeRow());
                                if (row && row.id === wanted) { unhook(); return; }   // settled
                                if (asked && typeof cv.selectByID === "function") {
                                    // A row under a collapsed library has no
                                    // index: open the library first (no-op once open).
                                    const lib = asked.libraryID;
                                    const ready = (lib != null && wanted[0] !== "L" && typeof cv.expandLibrary === "function")
                                        ? Promise.resolve().then(() => cv.expandLibrary(lib)).catch(() => {})
                                        : Promise.resolve();
                                    ready.then(() => cv.selectByID(wanted)).catch(() => {});
                                } else {
                                    cv.selectLibrary(Zotero.Libraries.userLibraryID);
                                }
                            }
                        } catch (e) {}
                        if (tries < 10) { try { win.setTimeout(() => enforceLib(tries + 1, waited), 250); } catch (e) { unhook(); } }
                        else unhook();
                    };
                    enforceLib(0);
                }
            } catch (e) { Zotero.debug("[Weavero] _wvInitDevMainWindow err: " + e); }
            // Signal that the clean start (closeAll + restore/selectLibrary) is done,
            // so a caller opening a tab into this window can wait it out.
            try { win._wvDevInitDone = true; } catch (e) {}
            // At the start its last repair is still to come: what the person does here until then stays.
            if (this._wvAtZoteroStart() && !this._wvManagedReconciled) wvActedWatch(win, this._wvWireTag());
            // The session tracking held its captures until now (_wvDevWindowsPending).
            try { (this as any)._wvTabSessionTrackingUpdate(); } catch (e) {}
        };
        const settle = () => {
            if (done) return;
            ticks++;
            // The React tab bar must be MOUNTED before we touch the tab set:
            // `Zotero_Tabs.add` (inside restoreState) dereferences
            // `_tabBarRef.current` and a too-early call THROWS, aborting the
            // restore mid-list (caught live by the restore tracer: 3 of 5 tabs
            // lost). Poll until it exists — same backstop cap below applies.
            let barReady = false;
            try { barReady = !!(win.Zotero_Tabs && win.Zotero_Tabs._tabBarRef && win.Zotero_Tabs._tabBarRef.current); } catch (e) {}
            let n = -1;
            try { n = win.Zotero_Tabs ? win.Zotero_Tabs.getState().length : -1; } catch (e) {}
            if (barReady) {
                // Dev windows open with a CLEARED session, so there's no native restore
                // to wait for — once only the library tab is present, finish immediately
                // (and restoreState the queued tabs) instead of polling ~550ms.
                if (n === 1) { finish(); return; }
                if (n === lastCount) stableTicks++; else { stableTicks = 0; lastCount = n; }
                // Stable for ~2 ticks → native restore done; cap as a backstop.
                if (stableTicks >= 2) { finish(); return; }
            }
            if (ticks >= 60) { finish(); return; }   // ~5s hard backstop
            try { win.setTimeout(settle, 80); } catch (e) { finish(); }
        };
        try { win.setTimeout(settle, 50); } catch (e) { finish(); }
    }

    // ---- Unified Weavero WINDOW store (Phase 1: dev main windows) ---------
    // One Weavero-owned store + recreation path for non-primary managed
    // *windows* — Weavero reopens them on the next launch. NOT the user-facing
    // "tab sessions" feature (that's modules/sessions.ts, `_wvTabSession*`,
    // file `tab-sessions.json`); this is internal window-restore plumbing.
    // Phase 1 covers dev main windows (spawned via the hidden newMainWindow
    // feature); separate reader windows keep their own persistence
    // (reader-tab-windows.json) until Phase 2 folds them in here.
    // Store: <data dir>/weavero/windows.json, v4 = { windows: [ {kind, tabs} ] }.
    // (Renamed from the legacy `session.json` in v0.14.7 — `_wvWindowStoreRead`
    // still reads the old name so an in-flight restore survives the upgrade.)

    _wvWindowStoreDir() {
        return PathUtils.join(Zotero.DataDirectory.dir, "weavero");
    }

    _wvWindowStorePath() {
        return PathUtils.join(this._wvWindowStoreDir(), "windows.json");
    }

    /** The window store as the last run left it (lib/store.ts wvStoreRead). The legacy
     *  `session.json` (its name before v0.14.7) only when there is no windows.json.
     *  A windows.json that is there and cannot be read (another program holds it), asked for
     *  3 s: its windows did not come back, so nothing is written over it in this run
     *  (_wvWindowStoreWrite) nor recorded in the session (sessions.ts), and the next start opens
     *  them. It was read as "no store": the first save, a second later, replaced it with the
     *  windows there were, and the others were lost (review j7-upgrade 1, 2026-12-24).
     *  After a reload everything it lists is open already (`_wvWindowsKnown`): nothing to hold. Not so after
     *  a disable, which closed the windows (_wvDisableCloseExtraWindows takes the mark off); and a start reads
     *  the file twice: when only the first read worked, the second is answered with what the first one had.
     *  Guard: test/window-store-unread.spec.js. */
    async _wvWindowStoreRead(): Promise<WvStoreReadResult> {
        const h = this as unknown as WvWindowStoreHold, run = Zotero as unknown as { _wvWindowsKnown?: boolean };
        if (h._wvWindowStoreUnread) return { status: "io-error", doc: null };
        h._wvWindowStoreReading = (h._wvWindowStoreReading || 0) + 1;
        try {
            const r = await wvStoreRead(this._wvWindowStorePath(), { retries: 6, retryDelay: 500 });
            if (r.status !== "io-error") run._wvWindowsKnown = true;
            else if (!run._wvWindowsKnown) {
                h._wvWindowStoreUnread = true;
                h._wvWindowStoreUnreadGroups = null;
                wvUnsavedNotice(this, "windows", "weavero-windows-unread");
            }
            if (r.status === "ok") h._wvWindowStoreLast = r.doc;
            else if (r.status === "io-error" && h._wvWindowStoreLast) return { status: "ok", doc: h._wvWindowStoreLast };
            if (r.status !== "missing") return r;
            const old = await wvStoreRead(PathUtils.join(this._wvWindowStoreDir(), "session.json"), { onParseError: "keep" });
            return old.status === "ok" ? old : r;
        }
        finally {
            h._wvWindowStoreReading--;
            // A save asked for meanwhile was put off: a write must not pass the read of what it replaces.
            if (!h._wvWindowStoreReading && h._wvWindowStoreOwed) {
                h._wvWindowStoreOwed = false;
                if (!h._wvWindowStoreUnread && !h._wvDestroyed) this._wvWindowStoreSaveDebounced();
            }
        }
    }

    /** What windows.json held is of another session from now on (a switch, New Session: the session left
     *  keeps what it had of it, sessions.ts _wvTabSessionUnreadKept): a copy of it stays beside it, and the
     *  store is written again. Not copied, it is kept as it is. */
    async _wvWindowStoreUnreadOver(): Promise<void> {
        const h = this as unknown as WvWindowStoreHold & { _bmSetAside(path: string): Promise<boolean>; _wvWindowsTransferMark(): Promise<void> };
        if (!h._wvWindowStoreUnread) return;
        if (wvNativeWindows()) await h._wvWindowsTransferMark();
        else if (!(await h._bmSetAside(this._wvWindowStorePath()))) return;
        h._wvWindowStoreUnread = false;
        wvUnsavedOver(this, "windows");
    }

    /** Multi-main-window fix: `<item-details>` subscribes to the GLOBAL
     *  `tab`/`select` notifier, and `_handleTabSelect` sets
     *  `skipRender = !ids.includes(this.tabID)` — so a tab switch in
     *  ANOTHER main window (whose tab id this window doesn't have)
     *  freezes this window's visible item pane: `skipRender` sticks
     *  true and item clicks stop repainting (observed 2026-07-11:
     *  selecting a reader tab in window 2 froze window 1's library
     *  pane on its last item). Upstream never sees this — core Zotero
     *  has exactly one main window; multiple mains are Weavero's
     *  feature, so the guard is ours to add. Patch the per-window
     *  custom-element prototype (covers the library pane AND every
     *  context-pane instance) to ignore select events that involve
     *  none of THIS window's tabs. Also heals an already-poisoned
     *  visible pane at wire time. Idempotent per window. */
    _wvPatchItemDetailsTabSelect(win: any) {
        try {
            const cls = win && win.customElements && win.customElements.get("item-details");
            const proto = cls && cls.prototype;
            if (proto && typeof proto._handleTabSelect === "function"
                && !proto._wvOrigHandleTabSelect) {
                const orig = proto._handleTabSelect;
                proto._wvOrigHandleTabSelect = orig;
                proto._handleTabSelect = function (tabIDs: any) {
                    try {
                        const Z = win.Zotero_Tabs;
                        if (Z && Array.isArray(tabIDs)
                            && !tabIDs.some((id: any) =>
                                Z._tabs.some((t: any) => t.id === id))) {
                            return;   // another window's tab switch — not ours
                        }
                    } catch (e) {}
                    return orig.apply(this, arguments);
                };
            }
            // Heal: if this window's pane was already poisoned by a
            // foreign select (visible tab selected but skipRender true),
            // re-enable and repaint now.
            try {
                const det = win.ZoteroPane && win.ZoteroPane.itemPane
                    && win.ZoteroPane.itemPane._itemDetails;
                if (det && det.skipRender
                    && win.Zotero_Tabs && win.Zotero_Tabs.selectedID === det.tabID) {
                    det.skipRender = false;
                    det.render();
                }
            } catch (e) {}
        } catch (e) { Zotero.debug("[Weavero] _wvPatchItemDetailsTabSelect err: " + e); }
    }

    /** What Zotero puts aside while a tab is hidden, drawn on the way back. Zotero refuses
     *  to redraw a section whose pane has `skipRender` (its tab is not the selected one):
     *  it marks the SECTION as owing a redraw (itemPaneSectionElementBase.mjs
     *  _forceRenderAll) -- but coming back it looks only at the PANE's own mark
     *  (itemDetails.js _handleTabSelect, 10.0.8 and 11.0-beta.7). A References list that
     *  became the precise one while its PDF was being read kept its old rows and its note
     *  until something else redrew the pane (test/refs-fulltext.spec.js, red on and off
     *  from 2026-12-03). So, after Zotero's own handler: each of Weavero's sections in view
     *  that still owes one. Not when Zotero drew the pane itself, and not out of view:
     *  Zotero leaves those for the scroll that shows them (_handleIntersection). Every
     *  main window, Zotero's own ones too. On Zotero 9/10 the patch above is under this
     *  layer, so it comes off first (the table's undo runs before destroy()'s). */
    _wvWireOwedSections(win: { customElements?: { get(name: string): unknown } } | null) {
        const cls = win && win.customElements && win.customElements.get("item-details");
        const proto = cls ? (cls as { prototype?: WvItemDetails }).prototype : null;
        if (!proto || typeof proto._handleTabSelect !== "function") return;
        wvWrap(proto, "_handleTabSelect", "owedSections", this._wvWireTag(), (orig: (...a: unknown[]) => unknown) => function (this: WvItemDetails, ...args: unknown[]) {
            let wasAway = false;
            try { wasAway = this.skipRender === true && !this._pendingRender; } catch (e) {}
            const r = orig.apply(this, args);
            try {
                const lp = wvLivePlugin();
                if (wasAway && this.skipRender === false && lp) lp._wvOwedSectionsDraw(this);
            } catch (e) {}
            return r;
        });
    }

    /** Draw Weavero's sections of `det` (an <item-details>) that owe a redraw and are in
     *  view. Zotero's own names only where they are there: without them, nothing. */
    _wvOwedSectionsDraw(det: WvItemDetails) {
        const w = winOf(det);
        if (!w) return;
        const prefixes = [WV_BL_PLUGIN_ID + "-", w.CSS.escape(WV_BL_PLUGIN_ID) + "-"];
        for (const el of Array.from(det.querySelectorAll("item-pane-custom-section[data-pane]")) as WvItemSection[]) {
            try {
                const id = String(el.dataset.pane || "");
                if (!prefixes.some((p) => id.startsWith(p))) continue;
                if (el.hidden || el.skipRender || (el._syncRenderPending !== true && el._asyncRenderPending !== true)) continue;
                if (typeof det.isPaneVisible === "function" && !det.isPaneVisible(id)) continue;
                if (typeof el.render === "function") el.render();
                if (typeof el.asyncRender === "function") Promise.resolve(el.asyncRender()).catch(() => {});
            } catch (e) { Zotero.debug("[Weavero] a section's owed redraw: " + wvTabSessionErrText(e)); }
        }
    }

    _wvUnpatchItemDetailsTabSelect(win: any) {
        try {
            const cls = win && win.customElements && win.customElements.get("item-details");
            const proto = cls && cls.prototype;
            if (proto && proto._wvOrigHandleTabSelect) {
                proto._handleTabSelect = proto._wvOrigHandleTabSelect;
                delete proto._wvOrigHandleTabSelect;
            }
        } catch (e) {}
    }

    /** Wrap this window's `Zotero_Tabs.getState` so transient `-loading` tab
     *  types serialize as their BASE type. Zotero flips a lazy tab to
     *  `note-loading` / `reader-loading` while its load hook runs and only
     *  renames it on completion — if the session is captured mid-load (or the
     *  load hook stalls, as a background window's note tab can), the transient
     *  type lands in session.json verbatim, and `restoreState` (which
     *  dispatches on exact type names: library/reader/note) silently DROPS the
     *  tab on the next startup. Observed as a lost selected note tab in the
     *  restart-reliability protocol (work/restart-test/, run 1). Fixes BOTH
     *  Zotero's native session capture (anchor window) and Weavero's own
     *  managed-window capture below, which share getState. Idempotent. */
    _wvPatchTabsGetState(win: any) {
        try {
            const Z = win && win.Zotero_Tabs;
            if (!Z || typeof Z.getState !== "function") return;
            // Legacy constant-stamped wrap (builds before the layered helper):
            // peel it through its stored original. The old flag-guard once
            // left a pre-takeover wrap in place and the quit save recorded a
            // full session; the constant that replaced it needed bumping.
            if (Z._wvGetStateOrig) {
                try { Z.getState = Z._wvGetStateOrig; } catch (e) {}
                delete Z._wvGetStateOrig; delete Z._wvGetStatePatchVer; delete Z._wvGetStateFull;
            }
            // Tag-stamped layer "normalize" (lib/wrap.ts): a reload or upgrade
            // re-wraps from the native. The public getState IS the full,
            // normalized capture -- what Weavero's own store records too.
            wvWrap(Z, "getState", "normalize", (this as any)._wvWireTag(), (orig: any) => function (this: unknown) {
                let state = orig.apply(this, arguments);
                // The People tab (people.ts) is Weavero's to keep: Zotero has no
                // hook for its type, and its restoreState destructures what the
                // no-op hook answers (tabs.js restoreState) -- one such record in
                // its session aborts the restore of every tab after it.
                try { if (Array.isArray(state)) state = state.filter((t: any) => !(t && wvOnlyTabType(t.type))); } catch (e) {}
                try {
                    for (const t of (state || [])) {
                        if (t && typeof t.type === "string" && t.type.endsWith("-loading")) {
                            t.type = t.type.replace(/-loading$/, "");
                        }
                        // ALIAS BREAK (2026-07-27): upstream getState returns each
                        // record's `data` BY REFERENCE to the live tab
                        // (tabs.js: `o.data = tab.data`). A capture held in
                        // memory (saved-window entry, spawn queue) therefore
                        // aliases the live tab -- and restoreState adopts the
                        // same object into the REBUILT tab, so two tabs in
                        // different windows can end up sharing ONE data object.
                        // Observed: a group stamp written to a home-window
                        // member teleported onto its duplicate in a reopened
                        // saved window (three tabs cross-window aliased), which
                        // no claim/rejoin guard could ever fix. Cloning here
                        // severs the class at the source for every consumer.
                        if (t && t.data) t.data = { ...t.data };
                    }
                } catch (e) {}
                return state;
            });
            // The public getState stays FULL (normalized): the anchor's tabs
            // remain in Zotero's session so a Troubleshooting-Mode start (or a
            // Weavero-disabled boot) still restores the main workspace
            // natively. Only the READER-WINDOW half of the restore is taken
            // over (see _wvPatchReaderGetWindowStates) — those are
            // Weavero-only content already.
        } catch (e) { Zotero.debug("[Weavero] _wvPatchTabsGetState err: " + e); }
    }

    /** RESTORE TAKEOVER, reader-window half: at quit, Zotero's session save
     *  records NO reader windows — Weavero reopens them all itself at boot
     *  (in parallel, held behind the focused tab, Firefox-style), so no
     *  window can start rendering before the plugin is even loaded. Their
     *  multi-tab content is Weavero-only anyway, so a Troubleshooting-Mode
     *  boot loses nothing it could have used; the windows return on the next
     *  normal start. Keyed on the quitting flag alone (internal captures use
     *  the direct reader-window enumeration, never this). */
    _wvPatchReaderGetWindowStates() {
        try {
            const R: any = (Zotero as any).Reader;
            if (!R || typeof R.getWindowStates !== "function") return;
            // Tag-stamped re-wrap from the native (a plain guard once left a
            // stale pre-reload wrap installed; the hand-bumped constant that
            // replaced it kept a dead inner wrapper live after destroy, which
            // restored only the outer layer -- survey 2026-10-06). A foreign
            // stamp or saved original is a dead chain: peel both layers.
            const tag = (this as any)._wvWireTag();
            if (R._wvGWSPatchVer === tag) return;
            if (R._wvGWSPatchVer !== undefined || R._wvGWSOrig || R._wvOrigGetWindowStates) this._wvReaderGWSPeel(R);
            const orig = R.getWindowStates;
            R._wvGWSOrig = orig;
            R.getWindowStates = function () {
                try {
                    // Gecko's own shutdown flag — no dependence on observer
                    // ordering (Zotero's quit save can run before ANY of our
                    // quit observers; `quit-application-requested` doesn't even
                    // fire on the restart path).
                    const shuttingDown = (() => { try { return Services.startup.shuttingDown; } catch (e) { return false; } })();
                    const ns: any = (Zotero as any).Weavero;
                    const lp: any = (ns && ns.plugin) || null;
                    const quitting = shuttingDown || (lp && lp._wvQuitting) || (ns && ns._quitting);
                    if (quitting) return [];
                } catch (e) {}
                return orig.apply(this, arguments);
            };
            R._wvGWSPatchVer = tag;
        } catch (e) { Zotero.debug("[Weavero] _wvPatchReaderGetWindowStates err: " + e); }
    }

    /** Sync snapshot of every currently-open dev main window. Stores each
     *  window's full `Zotero_Tabs.getState()` (same shape Zotero's own pane
     *  session uses), so restore round-trips via `Zotero_Tabs.restoreState`.
     *  Cheap + synchronous → safe to call from the quit observer. */
    /** A background main window whose saved selection is still DEFERRED (not
     *  activated since the restore) shows the library tab as selected; a quit
     *  in that state saved the library and the real selection was lost
     *  (2026-09-16, two-quick-restarts leg). Write the deferred item as the
     *  selected tab of a captured state. */
    _wvApplyDeferredSelectionToState(w: any, tabs: any[] | null) {
        try {
            const dsel = w && w._wvDeferredSelectItemID;
            if (!tabs || dsel == null) return tabs;
            // Which copy of a document open twice: by its place first, as _wvDeferSelect.
            const at = w._wvDeferredSelectIndex, is = (t: any) => t && t.data && t.data.itemID === dsel;
            const idx = at != null && is(tabs[at]) ? at : tabs.findIndex(is);
            if (idx >= 0) tabs.forEach((t: any, i: number) => { if (t) t.selected = (i === idx); });
        } catch (e) {}
        return tabs;
    }

    /** A main window's entry: its tabs in full (the "normalize" layer), its place, and its library-view state
     *  (selected collection, columns, sort), which `_wvInitDevMainWindow` applies. A managed window's stable id too: its
     *  items-tree columns are bound to it at the next start. The first window, closed beside another, gets one: without
     *  it the start took its tabs for those of the first managed window (_wvReconcileManagedWindows). */
    _wvWindowStoreMainEntry(w: any, kind: string) {
        let tabs: any[] | null = null, ms: any, wvMainState: any;
        try { tabs = this._wvApplyDeferredSelectionToState(w, w.Zotero_Tabs.getState()); } catch (e) {}
        if (!tabs) return null;
        try {
            ms = (this as any)._wvTabSessionCaptureMainState ? (this as any)._wvTabSessionCaptureMainState(w) : null;
            if (ms && (ms.collection || ms.columnPrefs || ms.hiddenColl || ms.sfOpen || ms.bmPane || ms.collFunnel || ms.title || typeof ms.tagsAuto === "boolean" || ms.pinnedPane || ms.paneOpen || ms.glyph != null || ms.paneSizes)) wvMainState = ms;
        } catch (e) {}
        return { kind, tabs, ...(kind === "main-dev" ? { wvWinId: w._wvWindowId != null ? w._wvWindowId : this._wvNextWindowId() } : {}), geom: (this as any)._wvWindowGeom(w), wvMainState };
    }

    _wvWindowStoreCaptureDevWindows() {
        const groups: any[] = [];
        try {
            // The positional anchor is captured by _wvWindowStoreCaptureAnchor
            // even when it carries _wvManagedWindow (a promoted eldest main)
            // — skip it here so it isn't double-captured as main-dev.
            const anchor: any = (Zotero.getMainWindows() || []).find((x: any) => !wvWindowPutAway(x)) || null;
            const en = Services.wm.getEnumerator("navigator:browser");
            while (en.hasMoreElements()) {
                const w: any = en.getNext();
                if (!w || !w._wvManagedWindow || w === anchor || wvWindowPutAway(w)) continue;
                // Opened by the start, its saved tabs not back in it yet: as it was saved.
                if (w._wvDevComing && !w._wvDevInitDone && this._wvDevWindowsPending()) { groups.push(w._wvDevComing); continue; }
                // A window holding only its library tab is captured too: a
                // restart reopens what was open (MJT 2026-10-26, after one
                // vanished), and its own view state is not nothing.
                const entry = this._wvWindowStoreMainEntry(w, "main-dev");
                if (entry && entry.tabs.length) groups.push(entry);
            }
        } catch (e) { Zotero.debug("[Weavero] _wvWindowStoreCaptureDevWindows err: " + e); }
        return groups;
    }

    /** Issue an atomic write of the store doc (lib/store.ts: snapshot now,
     *  serialised on the path's chain, which survives a reload). */
    _wvWindowStoreWrite(doc) {
        const h = this as unknown as WvWindowStoreHold;
        if (h._wvWindowStoreReading) { h._wvWindowStoreOwed = true; return; }
        if (h._wvWindowStoreUnread) return;   // _wvWindowStoreRead
        // No main window open: the last one closed on a Mac, where Zotero runs on, or at a quit that did not say so. What
        // the file has of it stays, for Zotero opens it again.
        if (!wvMainWins().some((w) => !wvWindowPutAway(w) && !wvTabsToCome(w))) {   // opened again, its tabs still to come: as none
            // As noted at its close (window-closing.ts); not noted (its start was not over), the file has it right.
            const last = h._wvWindowStoreGone || h._wvWindowStoreLast;
            if (!last) return;
            wvMainPartFrom(doc, last);
        }
        else h._wvWindowStoreGone = null;
        h._wvWindowStoreLast = doc;
        try {
            // Not written: said once, while Zotero stays open; a write that lands carries it all and closes the notice.
            this._wvWindowStoreWriteChain = wvStoreWrite(this._wvWindowStorePath(), doc, { report: true }).then((out) => {
                if (out.ok) wvUnsavedOver(this, "windows");
                else if (!(this as unknown as { _wvQuitting?: boolean })._wvQuitting && !Services.startup.shuttingDown) wvUnsavedNotice(this, "windows", "weavero-windows-unsaved");
            });
            return this._wvWindowStoreWriteChain;
        } catch (e) { Zotero.debug("[Weavero] _wvWindowStoreWrite err: " + e); }
    }

    // The saves below capture at once and issue the write; at a quit, Zotero waits
    // for it (lib/store.ts, "THE QUIT WAITS"): it runs after the file's earlier
    // writes, so being issued before the quit is not enough.
    /** Which window has focus — restored at the end of the startup chain so
     *  the user lands where they left off (anchor / managed main / reader). */
    _wvWindowStoreFocusDescriptor() {
        try {
            const fw: any = Services.wm.getMostRecentWindow(null);
            if (!fw) return null;
            // A reader window a session switch is closing: the next start reopened its document (2026-12-23, a real kill).
            if (wvWindowPutAway(fw)) return { kind: "anchor" };
            const type = wvWinType(fw);
            if (type === "zotero:reader") {
                const st = fw._wvWT;
                const nat = st && st.tabs && st.tabs.find((t: any) => t.native && t.itemID != null);
                const first = st && st.tabs && st.tabs.find((t: any) => t.itemID != null);
                const iid = (nat && nat.itemID) != null ? nat.itemID : (first && first.itemID);
                return (iid != null) ? { kind: "reader", itemID: iid } : null;
            }
            if (type === "navigator:browser") {
                // Positional anchor definition (see _wvWindowStoreCaptureAnchor).
                return (this as any)._wvIsAnchorWindow(fw)
                    ? { kind: "anchor" }
                    : (fw._wvManagedWindow
                        ? { kind: "main-dev", wvWinId: (fw._wvWindowId != null ? fw._wvWindowId : null) }
                        : { kind: "anchor" });
            }
            return null;
        } catch (e) { return null; }
    }

    /** The ANCHOR window's full tab set, in Weavero's store too (captured on
     *  every save, crash-fresh like the rest): Zotero's own session keeps the
     *  anchor's tabs as well (the getState wrap keeps it full), and the boot
     *  restore fills only what is missing (_wvRestoreAnchorTabs). */
    _wvWindowStoreCaptureAnchor() {
        try {
            // POSITIONAL, matching _wvIsAnchorWindow: the anchor is
            // getMainWindows()[0], NOT "the untagged window" — after the
            // original startup window converts/closes, the promoted
            // eldest main still carries _wvManagedWindow, and the old
            // untagged-based capture would write NO anchor entry at all
            // (aligned 2026-07-15).
            const w: any = (Zotero.getMainWindows() || []).find((x: any) => !wvWindowPutAway(x));
            if (!w || !w.Zotero_Tabs) return null;
            const entry = this._wvWindowStoreMainEntry(w, "main-anchor");
            return entry && entry.tabs.length > 1 ? entry : null;
        } catch (e) { return null; }
    }

    /** The store document for a list of window entries: THE ONE builder for
     *  every write (the debounced save and the quit flush). The anchor's
     *  hidden collections and custom title ride fields of their own,
     *  OUTSIDE its entry: that entry is skipped when the anchor holds only
     *  the library tab (the common case), and its presence steers the
     *  anchor tab restore (pane.ts, "Hidden collections"). The quit flush
     *  used to build its document by hand without these two fields, so a
     *  clean quit lost both while a crash kept them (survey 2026-10-06). */
    _wvWindowStoreBuildDoc(windows: any[], of?: any) {
        // The window whose entry is the anchor's (_wvWindowStoreCaptureAnchor), not one put away before it.
        // `of`: one that closes, in no list any more.
        const mains: any[] = Zotero.getMainWindows() || [], a0 = of || mains.find((w) => !wvWindowPutAway(w)) || mains[0];
        let anchorHidden: any, anchorTitle: any, anchorTagsAuto: any;
        try { anchorHidden = a0 && (this as any)._wvHidCapture ? (this as any)._wvHidCapture(a0) : undefined; } catch (e) {}
        try { anchorTitle = (a0 && a0._wvWindowTitle) || undefined; } catch (e) {}
        // The anchor's own Tags-column automatic-count choice, same reason
        // (pane.ts _wvTagsAutoFor; undefined = follows Settings).
        try { anchorTagsAuto = a0 && (this as any)._wvTagsAutoCapture ? (this as any)._wvTagsAutoCapture(a0) : undefined; } catch (e) {}
        // And its own pane sizes (window-state.ts _wvPaneSizesApply): Zotero's
        // one saved layout is whichever window closed last.
        let anchorPaneSizes: any;
        try { anchorPaneSizes = (a0 && (this as any)._wvPaneSizesCapture(a0)) || undefined; } catch (e) {}
        // And its geometry: Zotero reopens every main window from ONE saved
        // geometry, the last window closed, and the anchor's entry (which
        // carries its own) is skipped when it holds only its library tab --
        // it came back at another window's place (MJT 2026-11-08, "Fix").
        let anchorGeom: any;
        try { anchorGeom = (a0 && (this as any)._wvWindowGeom(a0)) || undefined; } catch (e) {}
        // And its span across monitors (max-span.ts): the geometry brings the
        // size back, this the restore glyph and the place before the span.
        let anchorSpan: any;
        try { anchorSpan = (a0 && (this as any)._wvMaxSpanCapture(a0)) || undefined; } catch (e) {}
        // And its collections funnel (coll-funnel.ts), as its hidden collections: the entry
        // that would carry it is skipped while the anchor holds only its library tab.
        let anchorCollFunnel: any;
        try { anchorCollFunnel = (a0 && (this as any)._wvCfCapture) ? (this as any)._wvCfCapture(a0) : undefined; } catch (e) {}
        // And its closed saved-search folders and its Bookmarks pane (search-folders.ts,
        // bookmarks-pane.ts), the same way: the store held them only inside that entry, so a
        // restart (Zotero 9 / 10) and the move to Zotero 11's own windows lost them (second
        // review 2026-11-28, L).
        let anchorSfOpen: any, anchorBmPane: any;
        try { anchorSfOpen = (a0 && (this as any)._wvSfCapture) ? (this as any)._wvSfCapture(a0) : undefined; } catch (e) {}
        try { anchorBmPane = (a0 && (this as any)._wvBmpCapture) ? (this as any)._wvBmpCapture(a0) : undefined; } catch (e) {}
        return { version: 4, windows, focused: this._wvWindowStoreFocusDescriptor(), anchorHidden, anchorTitle, anchorTagsAuto, anchorPaneSizes, anchorGeom, anchorSpan, anchorCollFunnel, anchorSfOpen, anchorBmPane };
    }

    /** THE FILE NEVER LOSES A WINDOW NOBODY CLOSED (2026-12-25). An instance writes it only once its start has taken up what
     *  the file held: Zotero closed while Weavero still started left {"windows": []}, for the instance's end saved the
     *  windows, none open any more, not knowing yet that Zotero was quitting (it hears of it from phase 6 on). The windows
     *  still to open are added to what is open (_wvWindowStoreAddUnrestored), and without a main window its own part stays
     *  (_wvWindowStoreWrite). Zotero 11 keeps its windows itself. Guard: test/quit/run.mjs, test/window-store-start.spec.js. */
    _wvWindowStoreTaken(): boolean {
        const h = this as unknown as WvWindowStoreHold;
        return !!(h._wvAnchorTabsRestored && h._wvWindowStoreQueued);
    }

    _wvWindowStoreSaveSync() {
        // windows.json stays as it is on a Zotero with its own windows: it is
        // the way back for what those windows do not do yet (wvNativeWindows).
        // What a change saved there goes with Zotero's saved window instead.
        if (wvNativeWindows()) { (this as any)._wvWinStateSaveAll(); return; }
        // Once quitting, ONLY the quit flush writes (teardown-triggered saves
        // would capture a half-closed world and clobber the final state —
        // Firefox: SessionSaver ignores saves while RunState.isQuitting).
        if (this._wvWindowStoreFrozen || (this as any)._wvQuitting) return;
        // Unified doc: anchor + dev main windows + reader windows in one file,
        // captured together on every save so nothing clobbers anything.
        if (!this._wvWindowStoreTaken()) { (this as unknown as WvWindowStoreHold)._wvWindowStoreOwed = true; return; }
        const anchor = this._wvWindowStoreCaptureAnchor(), live = [
            ...(anchor ? [anchor] : []),
            ...this._wvWindowStoreCaptureDevWindows(),
            ...this._wvWindowStoreCaptureReaderWindows(),
        ];
        if (this._wvWTRestoreActive || (this._wvDevSpawnQueue || []).length) this._wvWindowStoreAddUnrestored(live);
        this._wvWindowStoreWrite(this._wvWindowStoreBuildDoc(live));
    }

    /** Debounced save — coalesces churn (e.g. closing a dev window). */
    _wvWindowStoreSaveDebounced() {
        if (this._wvWindowStoreFrozen || (this as any)._wvQuitting) return;
        try {
            const win: any = Zotero.getMainWindow();
            const setT = wvTimeout;
            const clearT = (win && win.clearTimeout) ? win.clearTimeout.bind(win) : clearTimeout;
            if (this._wvWindowStoreSaveTimer) { try { clearT(this._wvWindowStoreSaveTimer); } catch (e) {} }
            this._wvWindowStoreSaveTimer = setT(() => {
                this._wvWindowStoreSaveTimer = null;
                try { this._wvWindowStoreSaveSync(); } catch (e) {}
            }, 400);
        } catch (e) { try { this._wvWindowStoreSaveSync(); } catch (e2) {} }
    }

    // ---- Saved windows -----------------------------------------------------
    // "Save and Close Window" — the whole-window analog of the tab groups'
    // Save and Close (user request 2026-07-15). A saved window parks its
    // tab set (+ geometry, colour, name) in weavero/saved-windows.json and
    // closes; the Saved Windows section of the tabs menu reopens it.

    _wvSavedWindowsPath() {
        return PathUtils.join(Zotero.DataDirectory.dir, "weavero", "saved-windows.json");
    }

    /** Load saved-windows.json once (cached promise); corrupt → backed up
     *  and started clean; unreadable → kept, store read-only this session
     *  (lib/store.ts) — same contract as tab-sessions.json. Readable, but
     *  with no list of windows in it: copied aside before a write replaces it
     *  (read-only when it cannot be), as the bookmarks and the outlines. */
    _wvSavedWindowsInit() {
        const p: any = this as any;
        if (p._wvSavedWinInitPromise) return p._wvSavedWinInitPromise;
        p._wvSavedWinInitPromise = (async () => {
            const r = await wvStoreRead(this._wvSavedWindowsPath(), { guard: true });
            const doc = r.doc;
            if (r.status === "io-error") p._wvSavedWinReadOnly = true;
            const usable = r.status === "ok" && !!doc && Array.isArray(doc.windows);
            const odd = r.status === "ok" && !usable && await p._bmSetAside(this._wvSavedWindowsPath());
            if (r.status === "ok" && !usable && !odd) p._wvSavedWinReadOnly = true;
            p._wvSavedWinDoc = { version: 1, windows: usable ? doc.windows : [] };
            // Its copy is made: write the usable form, or each start would make another copy.
            if (odd) this._wvSavedWindowsPersist(true);
            return p._wvSavedWinDoc;
        })();
        return p._wvSavedWinInitPromise;
    }

    _wvSavedWindowsList() {
        const p: any = this as any;
        return (p._wvSavedWinDoc && p._wvSavedWinDoc.windows) || [];
    }

    /** `silent`: not the user's own change, a failure is not said. */
    _wvSavedWindowsPersist(silent?: boolean) {
        const p: any = this as any;
        if (!p._wvSavedWinDoc) return Promise.resolve();
        if (p._wvSavedWinReadOnly) {
            Zotero.debug("[Weavero] saved-windows persist skipped: store is read-only (unreadable at load)");
            if (!silent) wvUnsavedNotice(this, "swin", "weavero-unsaved-read", "weavero-savedwin-header");
            return Promise.resolve();
        }
        p._wvSavedWinWriteChain = wvUnsavedAfter(this, "swin", "weavero-savedwin-header", !!silent,
            wvStoreWrite(this._wvSavedWindowsPath(), p._wvSavedWinDoc, { report: true }));
        return p._wvSavedWinWriteChain;
    }

    /** `entry`, the record of `win`, put in the store's list and written; true once it is on disk.
     *  Only then may the window close: closed whatever became of the write, it and its tabs were
     *  gone at the next start (stores review of 2026-12-23). Refused: the record is taken back
     *  and the window says why, each time. Asked again while the write runs (a refused one is
     *  tried for 1.4 s), or while the window closes: one record. After a close that did not
     *  happen (sessions.ts _wvWindowPutAwayClose) the new record takes the first one's place, and
     *  the name the user gave it, while the window holds the same documents. With others in it,
     *  the first is a set of its own and stays (review j6-rest 4, 2026-12-23).
     *  Guard: test/window-save-close-kept.spec.js. */
    async _wvWindowRecordKept(win: { closed: boolean; _wvRecordKept?: boolean; _wvRecordLast?: object }, entry: object, o: WvWindowRecordStore): Promise<boolean> {
        if (win._wvRecordKept) return false;
        win._wvRecordKept = true;
        type Rec = { name?: string; named?: boolean; tabs?: Array<{ itemKey?: string; libraryID?: number; itemID?: number; data?: { itemID?: number } }> };
        const docs = (e: Rec) => (e.tabs || []).map((t) => String(t.itemKey ? t.libraryID + "/" + t.itemKey : t.itemID || (t.data && t.data.itemID) || "")).filter(Boolean).sort().join();
        const last: Rec | undefined = win._wvRecordLast, before = last && docs(last) === docs(entry) ? last : undefined;
        const was = before ? o.list().indexOf(before) : -1;
        if (before && was >= 0 && before.named) Object.assign(entry, { name: before.name, named: true });
        if (was >= 0) o.list()[was] = entry; else o.list().push(entry);
        const why = await o.write();
        if (!why) { win._wvRecordLast = entry; return true; }
        const l = o.list(), at = l.indexOf(entry);
        if (at >= 0) { if (before && was >= 0) l[at] = before; else l.splice(at, 1); }
        delete win._wvRecordKept;
        o.undone();   // another write may have carried the record meanwhile: the file follows the memory
        wvUnsavedRefused(this, o.store, o.titleID, why === "read" ? why : "undone", win.closed ? null : win);
        return false;
    }

    /** Capture + park + close. Guards: the last main window can't close
     *  (Zotero needs one), and a window with nothing but the library tab
     *  has nothing to save. (Moving a window to ANOTHER session is a
     *  different verb: _wvMoveWindowToSession keeps a live window live
     *  in the target; _wvSavedWindowMoveToSession re-files a parked
     *  one — user semantics 2026-07-15.) */
    async _wvSaveAndCloseWindow(win: any, isReader: boolean) {
        try {
            await this._wvSavedWindowsInit();
            let tabs: any[]; let count = 0;
            if (isReader) {
                const st: any = (this as any)._wvWTState(win);
                tabs = ((st && st.tabs) || [])
                    .filter((t: any) => t && t.itemID != null)
                    .map((t: any) => ({ itemID: t.itemID, isNote: t.type === "note", title: t.title || "" }));
                count = tabs.length;
                if (!count) { Services.prompt.alert(win, "Weavero", wvStr("weavero-window-save-no-tabs")); return; }
            } else {
                if (wvLastMainWindow(win)) {
                    Services.prompt.alert(win, "Weavero",
                        wvStr("weavero-window-save-last-main"));
                    return;
                }
                const Z: any = win.Zotero_Tabs;
                tabs = (Z && Z.getState()) || [];
                count = tabs.filter((t: any) => t && t.type !== "library").length;
                if (!count) { Services.prompt.alert(win, "Weavero", wvStr("weavero-window-save-no-documents")); return; }
            }
            const look = this._wvSavedLook();
            tabs = tabs.map((t: WvSavedDocTab) => wvSavedTabKeyed(t, look));   // whose document, on any computer
            // No name prompt (user request 2026-07-15) — the window's
            // existing name carries over; rename beforehand if needed.
            // A default name is stored in the UI language (`named` unset:
            // nothing recognises it by its words).
            const defName = isReader
                ? ((win as any)._wvWindowTitle || wvStr("weavero-savedwin-default-name", { kind: "reader" }))
                : this._wvWindowName(win);
            let wvMainState: any;
            if (!isReader) {
                try {
                    const ms = (this as any)._wvTabSessionCaptureMainState
                        ? (this as any)._wvTabSessionCaptureMainState(win) : null;
                    if (ms && (ms.collection || ms.columnPrefs || ms.hiddenColl || ms.sfOpen || ms.bmPane || ms.collFunnel || ms.title || typeof ms.tagsAuto === "boolean" || ms.pinnedPane || ms.paneOpen || ms.glyph != null || ms.paneSizes)) wvMainState = ms;
                } catch (e) {}
            }
            const entry = {
                id: "swin-" + Date.now().toString(36) + "-" + Math.floor(Math.random() * 1e6).toString(36),
                name: defName,
                kind: isReader ? "reader" : "main",
                tabs, count,
                geom: (this as any)._wvWindowGeom(win),
                glyph: (win as any)._wvTitleGlyphIdx != null ? (win as any)._wvTitleGlyphIdx : null,
                wvMainState,
                // A saved window belongs to the session it was saved from
                // (null = the unnamed/current scope) and renders inside
                // that session's block in the tabs menu.
                sessionId: (this as any)._wvTabSessionGetActiveId
                    ? (this as any)._wvTabSessionGetActiveId() : null,
                savedAt: Date.now(),
            };
            const p: any = this as any;
            const kept = await this._wvWindowRecordKept(win, entry, {
                store: "swin", titleID: "weavero-savedwin-header", list: () => p._wvSavedWinDoc.windows,
                write: () => wvStoreSave(this._wvSavedWindowsPath(), p._wvSavedWinDoc, !!p._wvSavedWinReadOnly),
                undone: () => { this._wvSavedWindowsPersist(true); },
            });
            if (!kept) return;
            wvUnsavedOver(this, "swin");
            // Mark this close as an EXPLICIT park so the closed-in-series
            // buffer skips it: without the flag, a Save-and-Close shortly
            // before quitting matched the quit-teardown heuristic and the
            // quit flush merged the window back into the restore store --
            // it then reopened at boot as a live DUPLICATE of its own
            // parked entry (reported 2026-07-27).
            await (this as any)._wvWindowPutAwayClose(win, { hidden: false });
            // Show the result immediately — an open List-all-tabs panel
            // otherwise sits stale and the save looks like a no-op (user
            // report 2026-07-16). Deferred a beat so the closed window
            // has left the enumerators first.
            try {
                const mw: any = Zotero.getMainWindows()[0];
                if (mw) mw.setTimeout(() => {
                    try {
                        const lp: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                        if (lp) lp._wvTabsMenuRefreshOpenPanel();
                    } catch (e2) {}
                }, 300);
            } catch (e) {}
        } catch (e) { Zotero.debug("[Weavero] _wvSaveAndCloseWindow err: " + e); }
    }

    _wvSavedLook() { return wvSavedLook(); }
    _wvSavedKeyRest(): Promise<boolean> { return wvSavedKeyRest(this._wvSavedWindowsList(), wvSavedLook()); }

    /** Reopen a saved window (and unpark it). Mains ride the managed
     *  spawn queue — the same path that restores dev windows at startup;
     *  readers seed from the first reader tab and lazy-add the rest,
     *  like the fast window conversion. */
    async _wvSavedWindowReopen(id: any) {
        let kept = true;   // still in the list: a window that does not open is said
        const failed = () => { if (kept) Zotero.alert(Zotero.getMainWindow(), "Weavero", wvStr("weavero-savedwin-reopen-failed")); };
        try {
            await this._wvSavedWindowsInit();
            const p: any = this as any;
            const saved = this._wvSavedWindowsList().find((x: any) => x && x.id === id);
            if (!saved) return;
            // Its documents here (lib/saved-windows.ts): what is not found stays saved.
            await wvSavedLoad(saved.tabs || []);
            if (await this._wvSavedKeyRest()) this._wvSavedWindowsPersist(true);
            const { open: entry, left } = wvSavedResolve(saved, this._wvSavedLook());
            if (!entry) {
                Zotero.alert(Zotero.getMainWindow(), "Weavero", wvStr("weavero-savedwin-reopen-gone"));
                return;
            }
            // The parked entry goes ONLY once a window exists for it: deleted
            // up front, a notes-only entry or a failed open destroyed the
            // saved window while the alert implied it was still there (survey
            // 2026-10-06).
            const forget = () => {
                kept = false;
                if (left) {
                    saved.tabs = (saved.tabs as WvSavedDocTab[]).filter((t) => !wvSavedIsDoc(t) || left.includes(t));
                    saved.count = left.length;
                }
                else p._wvSavedWinDoc.windows = this._wvSavedWindowsList().filter((x: any) => x.id !== id);
                this._wvSavedWindowsPersist();
            };
            const sleep = (ms: number) => (Zotero as any).Promise.delay(ms);
            if (wvNativeWindows()) {
                const w: any = await (this as any)._wvOpenStoredWindow(wvStoredFromSaved(entry));
                if (!w) {
                    Services.prompt.alert(Zotero.getMainWindow() as any, "Weavero",
                        wvStr("weavero-savedwin-reopen-gone"));
                    return;
                }
                forget();
                if (entry.glyph != null) {
                    this._wvStampGlyphIdx(w, entry.glyph);   // skip on colour collision
                    await sleep(600);
                    try { (this as any)._wvCarryGlyphRefresh(w, false); } catch (e) {}
                }
                return;
            }
            if (entry.kind === "main") {
                // The spawn call stays in each spawn site, never in a helper:
                // spawn-main-window.spec.js reads every site's own source for it
                // (a helper hid it, 2026-12-20, red on Zotero 10).
                const s = this._wvSpawnMainWindowStart(this._wvSavedMainState(entry));
                if (!s) { failed(); return; }
                forget();
                await this._wvSavedMainDress(s, entry);
                return;
            }
            // Reader window: seed with its first reader tab, the documents that are gone
            // left out above (seeded with an erased one, it never opened: 2026-12-26).
            const there = ((entry.tabs || []) as Array<{ itemID?: number | null; isNote?: boolean; title?: string }>).filter((t) => t.itemID != null);
            const readable = there.filter((t) => !t.isNote);
            // Not a document that has a window of its own: Zotero 10 gives that one back, and the saved
            // window went into it (2026-12-27). Guard: test/saved-window-docs.spec.js.
            const seed = readable.find((t) => !this._wvReaderWindowOwn(Number(t.itemID)));
            if (!seed) {
                Zotero.alert(Zotero.getMainWindow(), "Weavero",
                    wvStr(readable.length ? "weavero-savedwin-reopen-open" : "weavero-savedwin-reopen-notes-only"));
                return;
            }
            const rd: any = await (Zotero.Reader as any).open(seed.itemID, null,
                { openInWindow: true, allowDuplicate: true });
            const t1 = Date.now();
            while (rd && Date.now() - t1 < 8000
                && !(rd._window && rd._iframe && rd._iframe.contentWindow)) { await sleep(120); }
            const newWin: any = rd && rd._window;
            if (!newWin) { failed(); return; }
            forget();
            if (entry.glyph != null) { try { this._wvStampGlyphIdx(newWin, entry.glyph); } catch (e) {} }   // skip on colour collision
            const t2 = Date.now();
            while (!(newWin as any)._wvWT && Date.now() - t2 < 4000) { await sleep(80); }
            for (const m of there) {
                if (m === seed) continue;
                try {
                    if (m.isNote) { await (this as any)._wvWTMountTab(newWin, m.itemID, { allowDuplicate: true, select: false }); }
                    else { (this as any)._wvWTAddLazyReaderTab(newWin, m.itemID, m.title); }
                } catch (e) {}
            }
            // The one it opened with is not always the first: in the order they were saved.
            if (there[0] !== seed && newWin._wvWT) {
                newWin._wvWT.tabs = wvSavedOrder(newWin._wvWT.tabs, there.map((t) => Number(t.itemID)));
                try { this._wvWTRenderStrip(newWin); } catch (e) {}
            }
            try {
                const g = entry.geom;
                // No coordinates = captured while minimized (_wvWindowGeom):
                // leave placement to the window manager, and never resize to
                // an iconic size -- the same floor as _wvApplyWindowGeom.
                if (g && g.st === 1 && g.x != null) { newWin.moveTo(g.x + 40, g.y + 40); await sleep(150); newWin.maximize(); }
                else if (g && g.st === 1) { newWin.maximize(); }
                else if (g && g.x != null) {
                    if (newWin.windowState === 1 && newWin.restore) { newWin.restore(); await sleep(200); }
                    newWin.moveTo(g.x, g.y);
                    if (g.w > 200 && g.h > 150) newWin.resizeTo(g.w, g.h);
                }
            } catch (e) {}
            if (entry.glyph != null) { try { (this as any)._wvCarryGlyphRefresh(newWin, true); } catch (e) {} }
            // Carry a user-chosen name (Rename Saved Window…) onto the window.
            if (entry.named && entry.name) {
                try { (this as any)._wvWindowSetCustomTitle(newWin, entry.name); } catch (e) {}
            }
            try { newWin.focus(); } catch (e) {}
        } catch (e) { Zotero.debug("[Weavero] _wvSavedWindowReopen err: " + e); failed(); }
    }

    /** The spawn state of a Zotero 10 managed main window from a saved-window
     *  entry (Saved Windows, Recently Closed), for _wvSpawnMainWindowStart. */
    _wvSavedMainState(entry: WvSavedMainEntry): { tabs: unknown; geom: unknown; wvMainState: unknown; wvWinId: null } {
        return { tabs: entry.tabs, geom: entry.geom, wvMainState: entry.wvMainState, wvWinId: null };
    }

    /** A saved-window entry's main window, once its spawn `s` is under way
     *  (_wvSpawnMainWindowStart, called by the spawn site itself): its colour and
     *  a user-chosen name. */
    async _wvSavedMainDress(s: NonNullable<ReturnType<_TabsMixin["_wvSpawnMainWindowStart"]>>, entry: WvSavedMainEntry): Promise<void> {
        const sleep = (ms: number) => (Zotero as unknown as { Promise: { delay(ms: number): Promise<void> } }).Promise.delay(ms);
        if (entry.glyph == null && !entry.named) return;
        const newMain: any = await this._wvSpawnMainWindowWait(s, { wait: "managed", timeoutMs: 12000 });
        if (newMain && entry.glyph != null && this._wvAnchorLook(newMain) !== "anchor") {
            this._wvStampGlyphIdx(newMain, entry.glyph);   // skip on colour collision
            await sleep(600);
            try { (this as any)._wvCarryGlyphRefresh(newMain, false); } catch (e) {}
        }
        // A user-chosen name (Rename Saved Window…) carries onto the
        // reopened window as its custom title.
        if (newMain && entry.named && entry.name) {
            try { (this as any)._wvWindowSetCustomTitle(newMain, entry.name); } catch (e) {}
        }
    }

    async _wvSavedWindowDelete(id: any) {
        try {
            await this._wvSavedWindowsInit();
            const p: any = this as any;
            p._wvSavedWinDoc.windows = this._wvSavedWindowsList().filter((x: any) => x.id !== id);
            this._wvSavedWindowsPersist();
        } catch (e) {}
    }

    /** Rename a PARKED saved window (List-all-tabs right-click). Same
     *  prompt-style dialog as live windows, colour swatches included (they
     *  edit the stored glyph). `named: true` marks a user-chosen name so
     *  reopen knows to carry it onto the new window as a custom title —
     *  a name merely inherited at save time stays subject to renumbering. */
    async _wvSavedWindowPromptRename(parentWin: any, id: any) {
        try {
            await this._wvSavedWindowsInit();
            const entry: any = this._wvSavedWindowsList().find((x: any) => x && x.id === id);
            if (!entry || !parentWin) return;
            const isReader = entry.kind === "reader";
            const curIdx = entry.glyph != null ? entry.glyph % WV_WIN_BADGE_COLORS.length : -1;
            const live = () => (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
            this._wvShowRenameDialog(parentWin, {
                title: wvStr("weavero-savedwin-rename-title"),
                name: entry.name || "",
                placeholder: wvStr("weavero-savedwin-default-name", { kind: isReader ? "reader" : "main" }),
                swatches: WV_WIN_BADGE_COLORS.map((hex: string, i: number) => ({
                    hex, selected: i === curIdx, radius: isReader ? "50%" : "3px",
                })),
                onAccept: ({ name, swatchIndex }: any) => {
                    try {
                        const p: any = live();
                        if (!p) return;
                        if (name && name !== entry.name) { entry.name = name; entry.named = true; }
                        if (swatchIndex != null && swatchIndex !== curIdx) entry.glyph = swatchIndex;   // manual pick — verbatim
                        p._wvSavedWindowsPersist();
                        p._wvTabsMenuRefreshOpenPanel();
                    } catch (e) {}
                },
            });
        } catch (e) { Zotero.debug("[Weavero] _wvSavedWindowPromptRename err: " + e); }
    }

    /** Move a LIVE window into another session AS A LIVE WINDOW (user
     *  semantics 2026-07-15: a moved window keeps its state — an active
     *  window stays active in the target, so it opens with the session
     *  on the next switch). Captures the window in session-topology
     *  shape (sessions.ts doc comment), appends it to the target
     *  session's `windows`, then closes the window. Parked windows
     *  move via _wvSavedWindowMoveToSession instead. */
    async _wvMoveWindowToSession(win: any, isReader: boolean, sessionId: any) {
        try {
            await (this as any)._wvTabSessionInit();
            const sess = ((this as any)._wvTabSessionList() || [])
                .find((s: any) => s && s.id === sessionId);
            if (!sess) return;
            let entry: any = null;
            if (isReader) {
                entry = (this as any)._wvTabSessionCaptureReaderWindow(win);
                if (!entry || !entry.tabs.length) {
                    Services.prompt.alert(win, "Weavero", wvStr("weavero-window-move-no-tabs"));
                    return;
                }
            } else {
                if (wvLastMainWindow(win)) {
                    Services.prompt.alert(win, "Weavero",
                        wvStr("weavero-window-move-last-main"));
                    return;
                }
                const Z: any = win.Zotero_Tabs;
                let selID: any = null;
                try { selID = Z.selectedID; } catch (e) {}
                const tabs: any[] = [];
                for (const t of ((Z && Z._tabs) || [])) {
                    const rec = (this as any)._wvTabSessionRecordFromMainTab(t, selID);
                    if (rec) tabs.push(rec);
                }
                if (!tabs.length) {
                    Services.prompt.alert(win, "Weavero", wvStr("weavero-window-move-no-documents"));
                    return;
                }
                let geom: any = null;
                try { geom = (this as any)._wvWindowGeom(win); } catch (e) {}
                entry = { kind: "main", tabs, geom, ...((this as any)._wvTabSessionCaptureMainState(win) || {}), ...(this as any)._wvTabSessionLibraryFields(win) };
            }
            sess.windows = Array.isArray(sess.windows) ? sess.windows : [];
            const modified = sess.modified;
            sess.modified = Date.now();
            const p: any = this;
            const kept = await this._wvWindowRecordKept(win, entry, {
                store: "sessions", titleID: "weavero-backups-store-sessions", list: () => sess.windows,
                write: async () => (p._wvTabSessionReadOnly ? "read" : (await p._wvTabSessionPersistReport()) ? "" : "write"),
                undone: () => { sess.modified = modified; p._wvTabSessionPersist(true); },
            });
            if (!kept) return;
            // The target deleted while the write ran: its delete wrote the store after it, without the window.
            if (!(p._wvTabSessionList() || []).includes(sess)) { delete win._wvRecordKept; return; }
            // The window lives on in its new session.
            await p._wvWindowPutAwayClose(win, { hidden: true });
            this._wvTabsMenuRefreshOpenPanel();
        } catch (e) { Zotero.debug("[Weavero] _wvMoveWindowToSession err: " + e); }
    }

    /** Re-file a PARKED (saved) window under another session — it stays
     *  parked there (state-preserving move, user semantics 2026-07-15).
     *  Works in any direction, including into the active session. */
    async _wvSavedWindowMoveToSession(savedId: any, sessionId: any) {
        try {
            await this._wvSavedWindowsInit();
            const e = this._wvSavedWindowsList().find((x: any) => x && x.id === savedId);
            if (!e) return;
            e.sessionId = sessionId;
            this._wvSavedWindowsPersist();
            this._wvTabsMenuRefreshOpenPanel();
        } catch (e2) {}
    }

    /** The saved windows of session `from` are session `to`'s from now on: it got another id. */
    async _wvSavedWindowsRekey(from: string, to: string): Promise<void> {
        await this._wvSavedWindowsInit();
        const mine = (this._wvSavedWindowsList() as Array<{ sessionId?: string | null }>).filter((e) => e && e.sessionId === from);
        for (const e of mine) e.sessionId = to;
        if (mine.length) await this._wvSavedWindowsPersist(true);
    }

    /** Re-render the List-all-tabs panel wherever it's open — actions
     *  that change the session/saved-window stores (moves between
     *  sessions, etc.) would otherwise leave an open panel stale (user
     *  report 2026-07-15: a moved window seemed to vanish). */
    _wvTabsMenuRefreshOpenPanel() {
        try {
            for (const w of (Zotero.getMainWindows() || [])) {
                try {
                    const panel: any = w.document && w.document.getElementById("zotero-tabs-menu-panel");
                    if (!panel || (panel.state !== "open" && panel.state !== "showing")) continue;
                    if (typeof panel.refreshList === "function") panel.refreshList();
                    else this._wvRegroupTabsMenu(panel);
                } catch (e) {}
            }
        } catch (e) {}
    }

    /** Section descriptors for the saved windows belonging to `sessionId`
     *  (null = the unnamed/current scope; pre-tagging entries, and those of a
     *  session that is not in the list, count as current: lib/saved-windows.ts). Same tab shape the saved-session renderer synthesizes,
     *  so the shared window-box renderer draws saved windows exactly
     *  like the active ones. */
    _wvSavedWindowsSections(sessionId: any) {
        const sections: any[] = [];
        try {
            const P = this as unknown as { _wvGetEnableTabSessions(): boolean; _wvTabSessionList(): Array<{ id: string }>; _wvTabSessionGetActiveId(): string | null };
            const listed = P._wvGetEnableTabSessions() ? P._wvTabSessionList().map((s) => s.id) : [], current = P._wvTabSessionGetActiveId();
            const look = this._wvSavedLook();
            const entries = this._wvSavedWindowsList()
                .filter((e: any) => wvSavedWindowShownIn(e.sessionId, current, listed) === (sessionId || null));
            for (const e of entries) {
                const tabs: any[] = [];
                const docs = wvSavedDocs(e.tabs || [], look);
                for (const [i, r] of (e.tabs || []).entries()) {
                    const isMainRec = e.kind === "main";
                    if (!wvSavedIsDoc(r)) continue;
                    const found = docs[i], item = found && wvTabsMenuItemOf(found.itemID);
                    const iid = found && item ? found.itemID : null;
                    const unloaded = item === "unloaded";
                    const isNote = isMainRec ? String(r.type || "").indexOf("note") === 0 : !!r.isNote;
                    const rec = r;
                    const entryId = e.id;
                    tabs.push({
                        ...(unloaded ? wvTabsMenuUnloadedRow(iid, r.title) : { item: item || null }),
                        // Not found here: a row that says so, and opens nothing.
                        ...(iid == null ? { itemless: true, missing: true } : {}),
                        title: iid == null ? wvStr("weavero-savedwin-tab-gone", { title: r.title || "", named: r.title ? "yes" : "no" })
                            : r.title || (unloaded ? "" : (item as any).getDisplayTitle()),
                        // Additive single-document open, like the session tab
                        // rows — the saved window itself stays parked.
                        onClick: async () => {
                            try {
                                if (iid == null) return;
                                // Known by its number alone while its library was not loaded: checked first.
                                if (found && !found.sure) {
                                    await wvSavedLoad([r]);
                                    await this._wvSavedKeyRest();
                                    if (!wvSavedDocs(e.tabs || [], look)[(e.tabs || []).indexOf(r)]) { Zotero.alert(Zotero.getMainWindow(), "Weavero", wvStr("weavero-savedwin-tab-gone", { title: r.title || "", named: r.title ? "yes" : "no" })); return; }
                                }
                                if (isNote) {
                                    const mw: any = Zotero.getMainWindow();
                                    if (mw && mw.ZoteroPane) mw.ZoteroPane.openNote(iid, { openInWindow: false });
                                } else {
                                    (Zotero.Reader as any).open(iid, null, { openInWindow: false, allowDuplicate: true });
                                }
                            } catch (er) {}
                        },
                        // ✕ removes the tab from the SAVED entry (user request
                        // 2026-07-16) — same affordance as closing a live tab.
                        // Removing the last document tab deletes the whole
                        // saved window (nothing left to reopen).
                        onClose: () => {
                            try {
                                const p0: any = this as any;
                                const entry2 = this._wvSavedWindowsList().find((x: any) => x && x.id === entryId);
                                if (!entry2) return;
                                entry2.tabs = (entry2.tabs || []).filter((r2: any) => r2 !== rec);
                                entry2.count = (entry2.tabs || []).filter((r2: any) =>
                                    entry2.kind === "main" ? (r2 && r2.type !== "library") : true).length;
                                if (!entry2.count) {
                                    p0._wvSavedWinDoc.windows =
                                        this._wvSavedWindowsList().filter((x: any) => x.id !== entryId);
                                }
                                this._wvSavedWindowsPersist();
                                this._wvTabsMenuRefreshOpenPanel();
                            } catch (er) {}
                        },
                    });
                }
                if (!tabs.length) continue;
                let libraryTab: any = null;
                if (e.kind === "main") {
                    libraryTab = {
                        title: Zotero.getString("pane.collections.library"),
                        iconFullClass: "icon icon-css icon-library tab-icon",
                        onClick: () => {
                            try {
                                const mw: any = Zotero.getMainWindows()[0];
                                if (mw) { mw.focus(); wvSelectLibraryTab(mw); }
                            } catch (er) {}
                        },
                    };
                }
                sections.push({
                    label: e.name, libraryTab, tabs,
                    kind: e.kind === "reader" ? "reader" : "main",
                    savedId: e.id,
                });
            }
        } catch (er) {}
        return sections;
    }

    _wvEnsureSavedWindowStyles(doc: any) {
        try {
            const style = wvHtmlEl(doc, "style");
            style.id = "wv-savedwin-styles";
            style.textContent = [
                /* Parked look — present but visibly not live. */
                ".wv-savedwin-scope { opacity: 0.72; }",
                ".wv-savedwin-scope:hover { opacity: 1; }",
                /* Section header separating parked windows from the live
                   ones — IDENTICAL to the Tab Groups header
                   (.wv-tgmenu-header in tab-groups.ts). Change BOTH
                   together. */
                ".wv-savedwin-sechdr {",
                "  margin: 6px 4px 2px; padding: 4px 0 0;",
                "  border-top: 1px solid color-mix(in srgb, currentColor 18%, transparent);",
                "  font-size: 0.85em; font-weight: 600; opacity: 0.65;",
                "  text-align: start;",
                "}",
                /* The header's reopen affordance. */
                ".wv-savedwin-reopen {",
                "  margin-inline-start: 6px; cursor: pointer; opacity: 0.7;",
                "  padding: 0 4px; user-select: none;",
                "}",
                ".wv-savedwin-reopen:hover { opacity: 1; }",
                /* Row ✕ (remove a tab from a saved window) — hover-revealed,
                   like the live rows' close button. */
                ".wv-row-close {",
                "  flex: 0 0 auto; margin-inline-start: 4px; padding: 0 5px;",
                "  opacity: 0; cursor: pointer; user-select: none; font-size: 11px;",
                "}",
                ".row:hover > .wv-row-close { opacity: 0.6; }",
                ".row[data-wv-missing] > .title { opacity: 0.55; }",
                ".wv-row-close:hover { opacity: 1 !important; }",
            ].join("\n");
            // Replaced when its text differs, never with the same text: List all tabs
            // calls this on every refresh (src-ts.md sheet replace; 2026-11-21).
            const old = doc.getElementById("wv-savedwin-styles");
            if (old && old.textContent === style.textContent) return;
            wvRemoveStyle(doc, "wv-savedwin-styles");
            (doc.head || doc.documentElement).appendChild(style);
        } catch (e) {}
    }

    /** Render the saved-window boxes for `sessionId` into `container` —
     *  the shared renderer the live windows use, plus the parked look,
     *  a ↗ reopen button and a Reopen / Delete context menu. */
    _wvSavedWindowsRenderInto(doc: any, container: any, panel: any, sessionId: any, keyPrefix: string) {
        try {
            const sections = this._wvSavedWindowsSections(sessionId);
            if (!sections.length) return;
            this._wvEnsureSavedWindowStyles(doc);
            // A separate, labelled section — parked windows must not read
            // as part of the active-windows list (user request 2026-07-15).
            const sechdr = wvHtmlEl(doc, "div");
            sechdr.className = "wv-savedwin-sechdr";
            sechdr.textContent = wvStr("weavero-savedwin-header");
            container.appendChild(sechdr);
            const already = container.querySelectorAll(".wv-savedwin-scope").length;
            // Collapsed by default (user request 2026-07-15): seed each
            // box's collapse key ONCE per session, so the twisty still
            // expands it and that choice sticks across panel opens.
            const kp = "savedwin|" + keyPrefix + "|" + (sessionId || "cur");
            {
                const p: any = this as any;
                p._wvSavedWinSeeded = p._wvSavedWinSeeded || new Set();
                p._wvTabsMenuCollapsedWindows = p._wvTabsMenuCollapsedWindows || new Set();
                for (const sec of sections) {
                    const key = kp + "|" + sec.label;
                    if (!p._wvSavedWinSeeded.has(key)) {
                        p._wvSavedWinSeeded.add(key);
                        p._wvTabsMenuCollapsedWindows.add(key);
                    }
                }
            }
            this._wvTabsMenuRenderSections(doc, container, panel, sections,
                { header: "wv-savedwin-winhdr", row: "wv-savedwin-tabrow", lib: "wv-savedwin-liblbl", scope: "wv-savedwin-scope" },
                kp);
            const scopes = [...container.querySelectorAll(".wv-savedwin-scope")].slice(already);
            const live = () => (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
            const refresh = () => {
                try {
                    if (typeof (panel as any).refreshList === "function") (panel as any).refreshList();
                    else { const lp: any = live(); if (lp) lp._wvRegroupTabsMenu(panel); }
                } catch (er) {}
            };
            scopes.forEach((scope: any, i: number) => {
                const sec: any = sections[i];
                if (!sec) return;
                const hdr = scope.querySelector(".wv-savedwin-winhdr");
                if (!hdr) return;
                const btn = wvHtmlEl(doc, "span", "wv-savedwin-reopen", "↗");
                btn.setAttribute("title", wvStr("weavero-savedwin-reopen"));
                btn.addEventListener("click", (ev: any) => {
                    try {
                        ev.stopPropagation(); ev.preventDefault();
                        const lp: any = live();
                        if (!lp) return;
                        try { (panel as any).hidePopup && (panel as any).hidePopup(); } catch (er) {}
                        lp._wvSavedWindowReopen(sec.savedId);
                    } catch (er) {}
                });
                hdr.appendChild(btn);
                hdr.addEventListener("contextmenu", (ev: any) => {
                    try {
                        ev.preventDefault(); ev.stopPropagation();
                        const lp: any = live();
                        if (!lp) return;
                        let pop: any = doc.getElementById("wv-savedwin-context");
                        if (pop) pop.remove();
                        pop = doc.createXULElement("menupopup");
                        pop.id = "wv-savedwin-context";
                        const mk = (l10nID: string, fn: any) => { wvMenuItem(doc, { l10n: { id: l10nID }, onCommand: () => fn() }, pop); };
                        mk("weavero-menu-window-rename", () => {
                            try { lp._wvSavedWindowPromptRename(doc.defaultView, sec.savedId); } catch (er2) {}
                        });
                        mk("weavero-menu-window-reopen", () => {
                            try { (panel as any).hidePopup && (panel as any).hidePopup(); } catch (er2) {}
                            lp._wvSavedWindowReopen(sec.savedId);
                        });
                        // Move Window to ▸ — re-file this PARKED window
                        // under another session; it stays parked there
                        // (state-preserving move, user semantics
                        // 2026-07-15). Any direction: other sessions AND
                        // the active one.
                        try {
                            const ownerId = sessionId || null;
                            // In the List All Tabs sort, as every session menu
                            // (MJT 2026-12-06: "All lists follow your sort").
                            const named = lp._wvTabSessionSorted((lp._wvTabSessionNamedList ? lp._wvTabSessionNamedList() : [])
                                .filter((s: any) => s && (s.id || null) !== ownerId));
                            if (named.length) {
                                const mv = doc.createXULElement("menu");
                                wvL10n(mv, "weavero-menu-window-move-to");
                                const mvPop = doc.createXULElement("menupopup");
                                for (const s of named) {
                                    const mi = doc.createXULElement("menuitem");
                                    if (s.name) wvDataLabel(mi, s.name);
                                    else wvL10n(mi, "weavero-menu-session-unnamed");
                                    const sid = s.id;
                                    mi.addEventListener("command", () => {
                                        try { lp._wvSavedWindowMoveToSession(sec.savedId, sid); } catch (er2) {}
                                    });
                                    mvPop.appendChild(mi);
                                }
                                mv.appendChild(mvPop);
                                pop.appendChild(mv);
                            }
                        } catch (er2) {}
                        mk("weavero-menu-window-delete-saved", async () => {
                            await lp._wvSavedWindowDelete(sec.savedId);
                            refresh();
                        });
                        (doc.querySelector("popupset") || doc.documentElement).appendChild(pop);
                        pop.openPopupAtScreen(ev.screenX, ev.screenY, true);
                    } catch (er) {}
                });
            });
        } catch (e) { Zotero.debug("[Weavero] _wvSavedWindowsRenderInto err: " + e); }
    }

    /** Current-session saved windows — rendered INSIDE the current-session
     *  scope, right after the live window boxes, so parked windows read as
     *  part of the session they belong to. Saved windows of OTHER sessions
     *  render inside their session's box (hook in
     *  _wvTabSessionRenderTabRows). */
    _wvSavedWindowsMenuSection(panel: any) {
        try {
            // Normally loaded eagerly at startup; when the FIRST open
            // still catches the store mid-load, re-render this section
            // once the entries land (the panel refresh path is
            // idempotent, and the user sees the section pop in).
            const p0: any = this as any;
            if (!p0._wvSavedWinDoc) {
                this._wvSavedWindowsInit().then(() => {
                    try {
                        if (this._wvSavedWindowsList().length) this._wvSavedWindowsMenuSection(panel);
                    } catch (e) {}
                });
            }
            const doc = panel.ownerDocument;
            const list = panel._tabsList || panel.querySelector("#zotero-tabs-menu-list") || panel.querySelector("#wv-wtl-list");
            if (!list) return;
            for (const el of list.querySelectorAll(".wv-savedwin-holder, .wv-savedwin-header, .wv-savedwin-row")) el.remove();
            const activeId = (this as any)._wvTabSessionGetActiveId
                ? (this as any)._wvTabSessionGetActiveId() : null;
            // One-time adoption: entries saved before session tagging (no
            // sessionId KEY, as opposed to an explicit null) join the
            // session that's active when they're first rendered — else a
            // pre-tagging save would silently vanish while a session is on.
            try {
                let migrated = false;
                const look = this._wvSavedLook();
                for (const e of this._wvSavedWindowsList()) {
                    if (!("sessionId" in e)) { (e as any).sessionId = activeId; migrated = true; }
                    if (wvSavedEntryKey(e, look)) migrated = true;   // stored before the keys (lib/saved-windows.ts)
                }
                if (migrated) this._wvSavedWindowsPersist(true);
                // Those whose document was renamed since are checked in the database: the list is drawn again with them.
                this._wvSavedKeyRest().then((any) => {
                    const lp = wvLivePlugin() as unknown as _TabsMixin | null;
                    if (!any || !lp) return;
                    lp._wvSavedWindowsPersist(true);
                    lp._wvTabsMenuRefreshOpenPanel();
                }).catch((e: unknown) => Zotero.logError(e as Error));
            } catch (e) {}
            const body = list.querySelector(".wv-cursess-scope > .wv-sess-body");
            const container = body || list;
            const holder = doc.createElement("div");
            holder.className = "wv-savedwin-holder";
            // A separate section at the END of the session block — after the
            // active windows and the tab-groups section, never among them.
            container.appendChild(holder);
            this._wvSavedWindowsRenderInto(doc, holder, panel, activeId, "cur");
            if (!holder.children.length) holder.remove();
        } catch (e) { Zotero.debug("[Weavero] _wvSavedWindowsMenuSection err: " + e); }
    }

    /** Read + parse the store; returns the windows array (empty on missing). */
    async _wvWindowStoreLoad() {
        try {
            const doc = (await this._wvWindowStoreRead()).doc;
            if (doc && Array.isArray(doc.windows)) {
                // Stash the focused descriptor here too — this loader can run
                // before the reader restore-map loader that also stashes it,
                // and the dev-window spawn queue sorts by it.
                try { if (doc.focused && !(this as any)._wvBootFocusedEntry) (this as any)._wvBootFocusedEntry = doc.focused; } catch (e) {}
                return doc.windows;
            }
        } catch (e) { /* missing/unreadable → none */ }
        return [];
    }

    /** Recreate previously-open dev main windows from the store, gated by the
     *  prefs (`newMainWindow` on — see prefs.html — AND the still-hidden
     *  `sessionAutoReopen` ≠ false).
     *  Queues the saved groups and spawns windows one at a time, chained off
     *  each window's load (no timing races); Weavero owning the recreation is
     *  what resolves window↔group identity, Firefox-style. */
    async _wvWindowStoreRestoreDevWindows() {
        try {
            if (this._wvWindowStoreDevRestored) return;
            this._wvWindowStoreDevRestored = true;
            // Reload-safe guard: if any managed window is ALREADY open, this is
            // a plugin hot-reload (windows persist), not a cold start — the
            // instance flag above was reset by the reload, so we check the live
            // windows instead. Don't re-spawn windows that are already there.
            try {
                const en = Services.wm.getEnumerator("navigator:browser");
                while (en.hasMoreElements()) { if ((en.getNext() as any)._wvManagedWindow) return; }
            } catch (e) {}
            // Multiple main windows (master + switch): the one gate for a
            // second main window since v0.20.2 (see `_wvMultiMainOn`).
            if (!(this as any)._wvMultiMainOn()) return;
            let auto = true;
            try { const v = Zotero.Prefs.get("weavero.sessionAutoReopen"); auto = (v === undefined) ? true : !!v; } catch (e) {}
            if (!auto) return;
            const groups = (await this._wvWindowStoreLoad())
                .filter((g: any) => g && g.kind === "main-dev" && g.tabs && g.tabs.length);   // library-only too
            if (!groups.length) return;
            // FOCUSED-FIRST: when the quit-time focus was a managed window,
            // spawn that one before its siblings so the user's window is
            // usable while the rest assemble in the background.
            try {
                const f = (this as any)._wvBootFocusedEntry;
                if (f && f.kind === "main-dev" && f.wvWinId != null && groups.length > 1) {
                    groups.sort((a: any, b: any) => ((b.wvWinId === f.wvWinId) ? 1 : 0) - ((a.wvWinId === f.wvWinId) ? 1 : 0));
                }
            } catch (e) {}
            this._wvDevSpawnQueue = groups.slice();
            this._wvSpawnNextDevWindow();
        } catch (e) { Zotero.debug("[Weavero] _wvWindowStoreRestoreDevWindows err: " + e); }
        finally {
            const h = this as unknown as WvWindowStoreHold;
            h._wvWindowStoreQueued = true;
            if (h._wvWindowStoreOwed && !h._wvWindowStoreReading && !h._wvDestroyed) { h._wvWindowStoreOwed = false; this._wvWindowStoreSaveDebounced(); }
        }
    }

    // ---- Disable→enable WINDOW round-trip -----------------------------------
    // On plugin DISABLE/UNINSTALL, extra windows can't be left open safely:
    // secondary main windows don't survive a restart-while-disabled (verified
    // upstream: Session.save captures every pane but the startup restore reads
    // only the FIRST), and reader windows' content is Weavero-only. So disable
    // SAVES everything into the frozen window store, CLOSES every window
    // except the anchor, and writes a marker; the next enable restores them
    // all from the store through the same machinery the startup restore uses.

    _wvDisableCloseMarkerPath() {
        return PathUtils.join(PathUtils.join(Zotero.DataDirectory.dir, "weavero"), "disable-closed.json");
    }

    /** DISABLE path: close every reader window that holds Weavero's tabs and
     *  every managed main window (the untagged anchor and Zotero's own
     *  single-document reader windows stay). Runs AFTER destroy's final store capture +
     *  freeze, so the closes cannot clobber the snapshot. Reader-window closes
     *  park the groups homed there — recorded in the marker so enable un-parks
     *  exactly those (they'll be live again once their windows restore). */
    _wvDisableCloseExtraWindows() {
        try {
            // Which groups are LIVE right now (pre-close)?
            const liveGroups: any[] = [];
            try { for (const g of this._tabGroupsGet()) { if (!(g as any).saved) liveGroups.push(g.id); } } catch (e) {}
            // DEFERRED close: `AddonManager.reload()` (every dev install) fires
            // shutdown with ADDON_DISABLE — indistinguishable from a real user
            // disable at this point. Closing immediately made every reload
            // close + slowly re-restore all extra windows (user-visible churn,
            // windows "appearing very late"). So wait a beat and only close if
            // the plugin did NOT come back — a reload re-attaches
            // Zotero.Weavero.plugin within milliseconds.
            const setT = wvTimeout;
            const markerPath = this._wvDisableCloseMarkerPath();
            setT(() => {
                try {
                    const live: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                    if (live) return;   // reload, not a disable — keep the windows
                    let closedReaders = 0, closedMains = 0;
                    const keptReaders: number[] = [];
                    // Only the reader windows Weavero made what they are: one with a
                    // tab Weavero mounted, or with no Zotero document left (a deck
                    // whose native tab closed, a note deck). A window holding only
                    // Zotero's own document is Zotero's and works without Weavero:
                    // closing it too (until 2026-11-11, MJT's call) lost it for good
                    // when Weavero stayed off. Read from the window, not a plugin
                    // instance: this runs after the instance is gone.
                    // Guard: test/zzz-disable-leftovers.spec.js (Zotero 9/10 cases).
                    const zoterosOwnItem = (w: any): number | null => {
                        try {
                            const tabs: any[] = (w && w._wvWT && w._wvWT.tabs) || [];
                            if (tabs.length) return (tabs.length === 1 && tabs[0].native && tabs[0].itemID != null) ? tabs[0].itemID : null;
                            const r = (((Zotero as any).Reader && (Zotero as any).Reader._readers) || []).find((x: any) => x && x._window === w);
                            return (r && r.itemID != null) ? r.itemID : null;
                        } catch (e) { return null; }
                    };
                    try {
                        const rws: any[] = [];
                        const en = Services.wm.getEnumerator("zotero:reader");
                        while (en.hasMoreElements()) rws.push(en.getNext());
                        for (const w of rws) {
                            const own = zoterosOwnItem(w);
                            if (own != null) { keptReaders.push(own); continue; }
                            try { w.close(); closedReaders++; } catch (e) {}
                        }
                    } catch (e) {}
                    try {
                        const mains = wvMainWins();
                        for (const w of mains) {
                            if (w && (w as any)._wvManagedWindow) { try { w.close(); closedMains++; } catch (e) {} }
                        }
                    } catch (e) {}
                    // Only the file has them now: the next enable must not take them for open ones.
                    if (closedReaders || closedMains) delete (Zotero as unknown as { _wvWindowsKnown?: boolean })._wvWindowsKnown;
                    try {
                        wvStoreWrite(markerPath, { version: 1, closedReaders, closedMains, keptReaders, unpark: liveGroups }, { pretty: null });
                    } catch (e) {}
                    Zotero.debug("[Weavero] disable-close: " + closedReaders + " reader + " + closedMains + " managed main window(s) saved+closed; " + keptReaders.length + " reader window(s) of Zotero's own kept");
                } catch (e) { Zotero.debug("[Weavero] disable-close deferred err: " + e); }
            }, 1500);
        } catch (e) { Zotero.debug("[Weavero] _wvDisableCloseExtraWindows err: " + e); }
    }

    /** ENABLE path: consume the disable-close marker and restore the closed
     *  windows from the (still-frozen-at-disable) store. The restore entry
     *  points carry once-guards, so racing the normal startup restore is a
     *  no-op; a mid-session enable is where this actually fires. */
    async _wvEnableRestoreClosedWindows() {
        try {
            const path = this._wvDisableCloseMarkerPath();
            // Consume-once marker: read, then remove whatever its state.
            const r = await wvStoreRead(path, { onParseError: "keep", retries: 0 });
            if (r.status === "missing" || r.status === "io-error") return;   // no marker → nothing to do
            await wvStoreRemove(path);
            const marker: any = r.doc;
            if (!marker) return;
            // The reader windows the disable LEFT OPEN (Zotero's own): the frozen
            // store still lists them, so the unclaimed-window check would reopen
            // one the user closed while Weavero was off. It skips these.
            try { (this as any)._wvDisableKeptReaderIDs = new Set(marker.keptReaders || []); } catch (e) {}
            // Un-park the groups that the reader-window closes parked at
            // disable-time — their windows are about to come back.
            try {
                const unpark = new Set(marker.unpark || []);
                if (unpark.size) {
                    const groups = this._tabGroupsGet();
                    let dirty = false;
                    for (const g of groups) { if (unpark.has(g.id) && (g as any).saved) { delete (g as any).saved; dirty = true; } }
                    if (dirty) this._tabGroupsSet(groups);
                }
            } catch (e) {}
            const self = this;
            // BACKGROUND assembly, same as the startup restore: re-opened
            // windows go to the z-order bottom and focus snaps back to the
            // window the user is in right now (no restore guard mid-session
            // -> time-based hold). Also: the old fixed 1.5 s pre-restore
            // dead-wait is down to 400 ms - the once-guards on the restore
            // entry points are the real safety, not the delay.
            try {
                let cur: any = null;
                try {
                    const fw: any = Services.focus.activeWindow;
                    const t = wvWinType(fw);
                    if (t === "navigator:browser" || t === "zotero:reader") cur = fw;
                } catch (e) {}
                this._wvBgRestoreStart({ targetWin: cur || Zotero.getMainWindow(), holdMs: 25000 });
            } catch (e) {}
            setTimeout(() => {
                try { (self as any)._wvWindowStoreRestoreDevWindows(); } catch (e) {}
                try { (self as any)._wvWindowStoreRestoreOrphanReaderWindows(); } catch (e) {}
            }, 400);
            Zotero.debug("[Weavero] enable-restore: marker consumed (" + (marker.closedReaders || 0) + " reader / " + (marker.closedMains || 0) + " main to restore)");
        } catch (e) { Zotero.debug("[Weavero] _wvEnableRestoreClosedWindows err: " + e); }
    }

    /** Start a Weavero-managed main window -- the ONE spawn sequence since
     *  2026-10-21 (six hand-written copies before: the empty window, items
     *  opened in a new window, tabs moved to one, a group moved to one, a
     *  saved window reopened, the restore chain; survey 2026-10-06): snapshot
     *  the main windows, queue `state` (what _wvAdoptPendingDevWindow
     *  restores: tabs, geom, wvMainState, wvWinId) when given, raise the
     *  pending flag, drop the session's pane entries (no flash of the
     *  opener's tabs) and open. Returns {before, queued} for
     *  _wvSpawnMainWindowWait, or null when Zotero's open threw -- the flag
     *  lowered and the state unqueued again. Synchronous up to the open, so
     *  a caller can read the flag right after. */
    _wvSpawnMainWindowStart(state?: any, opts?: { restore?: boolean }): { before: Set<any>; queued: any } | null {
        // Never on a Zotero with its own windows: the adoption below waits for
        // a window Zotero then gives no tab of its own, and it stays on
        // "Loading" for good (measured on zotero#6035, 2026-11-06).
        if (wvNativeWindows()) return null;
        const p: any = this;
        const before = new Set<any>(Zotero.getMainWindows() || []);
        let queued: any = null;
        if (state) {
            p._wvDevSpawnQueue = p._wvDevSpawnQueue || [];
            queued = Object.assign({ kind: "main-dev" }, state);
            p._wvDevSpawnQueue.push(queued);
        }
        p._wvPendingDevWindow = true;
        p._wvDevSpawnAt = Date.now();
        try { p._wvClearSessionPaneState(); } catch (e) {}
        // Every spawn but the restore chain's is the user's command. The
        // window is created INSIDE openMainWindow (domwindowopened fires
        // there), so the restart's focus guard reads this flag to tell it
        // from a restore window: it was taken for one and pushed back when
        // opened inside the hold (MJT 2026-10-26: "Window behind: Still not
        // working", an Open in New Window 22.6 s into the boot).
        p._wvUserWindowOpening = !(opts && opts.restore);
        try { (Zotero as any).openMainWindow(); }
        catch (e) {
            p._wvPendingDevWindow = false;
            this._wvSpawnUnqueue(queued);
            Zotero.debug("[Weavero] spawn: openMainWindow threw: " + e);
            return null;
        }
        finally { p._wvUserWindowOpening = false; }
        return { before, queued };
    }

    /** Extra windows Weavero opens (Zotero 9/10) still to come, or not filled yet: what
     *  is open is then only a part of the workspace. For 35 s after the last one was
     *  asked for (the startup's own limit, index.ts): one that never comes must not
     *  hold the sessions for good. */
    _wvDevWindowsPending(): boolean {
        const p: any = this;
        if (!p._wvDevSpawnAt || Date.now() - p._wvDevSpawnAt > 35000) return false;
        if (p._wvPendingDevWindow || (p._wvDevSpawnQueue && p._wvDevSpawnQueue.length)) return true;
        return (Zotero.getMainWindows() || []).some((w: any) => w && !w.closed && w._wvManagedWindow && !w._wvDevInitDone);
    }

    /** Take a queued spawn state back (no-op when it was adopted already). */
    _wvSpawnUnqueue(queued: any) {
        try {
            const q: any[] = (this as any)._wvDevSpawnQueue || [];
            const i = queued ? q.indexOf(queued) : -1;
            if (i !== -1) q.splice(i, 1);
        } catch (e) {}
    }

    /** The window a _wvSpawnMainWindowStart opened, once it is ready as
     *  `wait` says: "init" = the managed init finished (`_wvDevInitDone`,
     *  polled every 50 ms), "managed" = adopted (`_wvManagedWindow`, every
     *  150 ms). Null after `timeoutMs` (7.5 s / 12 s): with `dropOnTimeout`
     *  the queued state is taken back and the flag lowered, so a later window
     *  does not adopt it (a move must not become a close, survey
     *  2026-10-06); without, a late window still adopts. `timerWin` paces
     *  the poll. */
    async _wvSpawnMainWindowWait(s: { before: Set<any>; queued: any } | null, opts: { wait: "init" | "managed"; timeoutMs?: number; timerWin?: any; dropOnTimeout?: boolean }): Promise<any> {
        if (!s) return null;
        const p: any = this;
        const managed = opts.wait === "managed";
        const ready = (w: any) => managed ? !!w._wvManagedWindow : !!(w.Zotero_Tabs && w.Zotero_Tabs._tabs && w._wvDevInitDone);
        const timeout = opts.timeoutMs || (managed ? 12000 : 7500);
        const step = managed ? 150 : 50;
        const tw = (opts.timerWin && opts.timerWin.setTimeout) ? opts.timerWin : null;
        const sleep = (ms: number) => new Promise<void>((r) => (tw ? tw.setTimeout(r, ms) : setTimeout(r, ms)));
        const t0 = Date.now();
        while (Date.now() - t0 < timeout) {
            const w = (Zotero.getMainWindows() || []).find((x: any) => !s.before.has(x) && ready(x));
            if (w) return w;
            await sleep(step);
        }
        Zotero.debug("[Weavero] spawn: the new main window never settled (" + opts.wait + ", " + timeout + " ms)");
        if (opts.dropOnTimeout) { this._wvSpawnUnqueue(s.queued); p._wvPendingDevWindow = false; }
        return null;
    }

    /** Spawn the next queued dev window. Its `onMainWindowLoad` consumes one
     *  queued group and (if more remain) chains the next spawn. */
    _wvSpawnNextDevWindow() {
        try {
            if (!this._wvDevSpawnQueue || !this._wvDevSpawnQueue.length) return;
            try { (this as any)._wvTrace && (this as any)._wvTrace("restore: spawning dev main window (" + this._wvDevSpawnQueue.length + " queued)"); } catch (e) {}
            this._wvSpawnMainWindowStart(undefined, { restore: true });
        } catch (e) { Zotero.debug("[Weavero] _wvSpawnNextDevWindow err: " + e); }
    }

    /** Temporarily drop the saved 'pane' (main-window) entries from
     *  `Zotero.Session.state` so a window we're about to open doesn't restore —
     *  and briefly flash — the original window's tabs before Weavero clears them.
     *  NOT put back afterwards: restoring re-populated the state before the new
     *  window read it (the tab flash again); it self-heals on the next
     *  `Session.save`. Idempotent; 'reader' entries are left intact. */
    _wvClearSessionPaneState() {
        try {
            const full: any = Zotero.Session.state.windows;
            if (!Array.isArray(full)) return;
            const filtered = full.filter((w: any) => w && w.type !== "pane");
            if (filtered.length !== full.length) {
                Zotero.Session.state.windows = filtered;
                Zotero.debug("[Weavero] cleared " + (full.length - filtered.length)
                    + " session pane entr(ies) for clean window open");
            }
        } catch (e) { Zotero.debug("[Weavero] _wvClearSessionPaneState err: " + e); }
    }

    /** Restore/quit breadcrumbs. Every entry goes to Zotero.debug (visible in
     *  Debug Output) AND an in-memory ring buffer; `_wvTraceFlush` persists the
     *  buffer to `<data>/weavero/trace-<tag>.json` (quit-side events would
     *  otherwise be unreadable after the process dies). Timestamps are
     *  relative to the first entry, so startup phases read as offsets. */
    _wvTrace(msg: string) {
        try {
            if (!this._wvTraceLog) { this._wvTraceLog = []; this._wvTraceT0 = Date.now(); }
            const rel = Date.now() - this._wvTraceT0;
            this._wvTraceLog.push({ t: rel, m: msg });
            if (this._wvTraceLog.length > 1500) this._wvTraceLog.splice(0, 500);
            Zotero.debug("[Weavero][trace] +" + rel + "ms " + msg);
        } catch (e) {}
    }

    /** Persist the trace buffer (fire-and-forget; same write mechanism as the
     *  window store, so the quit waits for a quit-time flush, lib/store.ts) --
     *  a diagnostics file, written only with the developer setting
     *  `weavero.devBootTrace` on, as the boot-groups trace is. */
    _wvTraceFlush(tag: string) {
        try {
            if (!this._wvTraceLog || !this._wvTraceLog.length) return;
            let on = false;
            try { on = Zotero.Prefs.get("weavero.devBootTrace") === true; } catch (e) {}
            if (!on) return;
            const path = PathUtils.join(Zotero.DataDirectory.dir, "weavero", "trace-" + tag + ".json");
            wvStoreWrite(path, { t0: this._wvTraceT0, entries: this._wvTraceLog }, { pretty: 1 });
        } catch (e) {}
    }

    /** Stash the PROFILE session.json (what Zotero saved at last quit) before
     *  anything can overwrite it — the raw source for the anchor-window
     *  reconciliation below. Fire-and-forget from init(). */
    _wvStashBootSession() {
        if (this._wvBootSessionPromise) return this._wvBootSessionPromise;
        this._wvBootSessionPromise = (async () => {
            try {
                const path = PathUtils.join((Zotero as any).Profile.dir, "session.json");
                const text: any = await Zotero.File.getContentsAsync(path);
                const doc = JSON.parse(String(text));
                // ALL pane windows' tab lists — the reconcile matches the anchor
                // by content overlap. "First pane entry" is not trustworthy: after
                // a CRASH the file is stale and the pane order can differ from
                // what Zotero restored (observed: the anchor got another window's
                // note tab spliced in at that window's index).
                return (doc.windows || [])
                    .filter((w: any) => w && w.type === "pane" && Array.isArray(w.tabs))
                    .map((w: any) => w.tabs);
            } catch (e) { return null; }
        })();
        return this._wvBootSessionPromise;
    }

    /** Whether the plugin started with Zotero (APP_STARTUP = 1; undefined: an
     *  old bootstrap shim), not at an update, a reload, an install or an enable:
     *  the windows and their tabs are being put back only then. */
    _wvAtZoteroStart(): boolean {
        const why = (this as unknown as { _wvStartupReason?: number })._wvStartupReason;
        return why === undefined || why === 1;
    }

    /** Enforce the anchor's selection from the store's quit capture (the
     *  truth frozen at quit-REQUEST, before teardown churn poisons
     *  session.json's per-tab flags). Called EARLY — right after the boot
     *  store loads — to kill the visible flash of the wrong tab Zotero's
     *  native restore selects, and again from the reconcile as a backstop
     *  (the captured tab may only exist after the repair re-adds it).
     *  At Zotero's start only: at an update of the plugin nothing was
     *  restored, the selected tab is the user's, and the reconcile that ends
     *  the guard never runs -- for 15 s every tab selected by code went back
     *  to the one windows.json named (the library, for a user just come to the
     *  Researchers tab: the file read was older; tabreload141, 2026-12-23). */
    _wvEnforceAnchorSelectionFromStore(tag: string) {
        try {
            if (!this._wvAtZoteroStart()) return;
            // A user gesture disarms ALL enforcement permanently (guard ticks
            // AND the reconcile backstop) -- see _wvBootSelectionGuardStart.
            if ((this as any)._wvBootUserActed) return;
            const doc0: any = (this as any)._wvBootWindowStoreDoc;
            const entry = doc0 && (doc0.windows || []).find((x: any) => x && x.kind === "main-anchor");
            const selSt = entry && (entry.tabs || []).find((t: any) => t && t.selected);
            if (!selSt) return;
            const anchor: any = (this as any)._wvAnchorWindow();
            const Z = anchor && anchor.Zotero_Tabs;
            if (!Z) return;
            let wantID: any = null;
            const sBase = String(selSt.type || "").replace(/-(unloaded|loading)$/, "");
            if (sBase === "library" || wvIsLibraryTabID(selSt.id)) wantID = "zotero-pane";
            else {
                const iid = selSt.data && selSt.data.itemID;
                // By POSITION first (2026-09-16, duplicates matrix): with the same
                // item open twice the first tab of that item is not necessarily
                // the one that was selected.
                const si = (entry.tabs || []).indexOf(selSt);
                const atPos = (si >= 0 && Z._tabs[si] && Z._tabs[si].data && Z._tabs[si].data.itemID === iid) ? Z._tabs[si] : null;
                const t = atPos || (iid != null && Z._tabs.find((x: any) => x.data && x.data.itemID === iid));
                if (t) wantID = t.id;
            }
            if (wantID && Z.selectedID !== wantID) {
                Z.select(wantID);
                (this as any)._wvTrace("anchor selection enforced from the quit capture ("
                    + tag + ", " + (wvIsLibraryTabID(wantID) ? "library" : wantID) + ")");
            }
        } catch (e) {}
    }

    /** Short boot-time selection GUARD: between the store load and the
     *  reconcile, other plugins churn the anchor's tabs — Better Notes
     *  closes every note tab and reopens it through Zotero.Notes.open,
     *  whose reopen SELECTS, flashing a note tab for 1-2 s before the
     *  reconcile corrected it (2026-07-04). Re-assert the captured
     *  selection every 250 ms until the reconcile has run (15 s cap).
     *  A REAL user gesture in the anchor window disarms the guard (and the
     *  reconcile backstop) PERMANENTLY -- the quit capture must never win a
     *  fight against the user (same contract as the bg-restore focus
     *  system: an unmarked activation is a user claim). The original "the
     *  window is the first ~3 s of boot, clicks are vanishingly unlikely"
     *  assumption broke on a big real library, where the reconcile lands
     *  15-30 s in and the guard was yanking a freshly double-clicked
     *  reader tab back to the library (reported 2026-08-05). */
    _wvBootSelectionGuardStart() {
        try {
            // At an update, a reload, an enable: nothing to guard (see above).
            if (!this._wvAtZoteroStart()) return;
            if ((this as any)._wvBootSelGuardOn) return;
            (this as any)._wvBootSelGuardOn = true;
            const w0: any = Zotero.getMainWindow();
            const setT = wvTimeout;
            const anchor: any = (this as any)._wvAnchorWindow() || w0;
            // Until the last repair, not only until the guard ends: that one comes later (lib/user-acted.ts).
            wvActedWatch(anchor, (this as any)._wvWireTag(), () => {
                // Live-resolve: the plugin may have reloaded under this
                // listener; the latch must land on the CURRENT instance.
                const lp: any = wvLivePlugin();
                if (lp) lp._wvBootUserActed = true;
            });
            let ticks = 0;
            const tick = () => {
                ticks++;
                if ((this as any)._wvBootUserActed || (this as any)._wvAnchorReconciled
                        || ticks > 60 || (this as any)._wvDestroyed) {
                    (this as any)._wvBootSelGuardOn = false;
                    return;
                }
                try { this._wvEnforceAnchorSelectionFromStore("guard"); } catch (e) {}
                setT(tick, 250);
            };
            setT(tick, 250);
        } catch (e) {}
    }

    /** THE copy-aware re-add (survey 2026-10-06 §4, three copies merged
     *  2026-10-21): walk a saved tab list against a window's live
     *  `Zotero_Tabs` and put back every reader / note COPY the live list
     *  lacks, as an unloaded tab. COPY-AWARE (2026-09-16): the same item
     *  open twice must come back twice -- `live` counts copies per item,
     *  `liveHasCopy` answers per saved entry (Better Notes closed one of two
     *  copies of a note at startup and an item-level check saw nothing
     *  missing). Insert at the first SAVED position of the item whose live
     *  slot does not hold it: when one of two copies was closed, the
     *  survivor slid into the earlier slot and a re-add at the later saved
     *  index shuffled the order (2026-09-16; the anchor repair alone had
     *  this rule, the managed-window repair and the anchor rebuild re-added
     *  at the saved index -- the same slot unless an item is open twice).
     *  NEVER selects: session.json's per-tab `selected` flag is written by
     *  Zotero's quit save, which can run AFTER the teardown's tab closes
     *  re-selected a neighbour -- honouring it kept booting the anchor onto
     *  a note tab the user wasn't on (2026-07-04); each caller lands the
     *  selection from its own truth. No stamp in the store = explicitly
     *  ungrouped: the tab is kept out of the item-key claim (2026-09-16).
     *  An item that is genuinely gone stays dropped. `onLive(st, i)` runs
     *  for every saved entry a live copy answers (the anchor rebuild
     *  re-stamps those), `onAdded(st, i, at)` after each re-add; `tag` is
     *  the trace prefix. `acted` answers what was open when the person last
     *  acted in the window (lib/user-acted.ts): a copy that was there then is
     *  not put back, they closed it. `owed` loses each entry that is settled, and
     *  nothing more is put back once `over` (lib/start-repair.ts). With `liveOnly`
     *  nothing is put back: only `onLive` runs. Returns the number of tabs put back. */
    async _wvReaddDroppedTabs(Z: any, saved: any[], opts?: { tag?: string; owed?: Set<object>; over?: () => boolean; liveOnly?: boolean; acted?: () => WvActed | null; onLive?: (st: any, i: number) => void; onAdded?: (st: any, i: number, at: number) => void }): Promise<number> {
        const o = opts || {};
        const live = new Map<any, number>();
        for (const t0 of Z._tabs) { const id0 = t0 && t0.data && t0.data.itemID; if (id0 != null) live.set(id0, (live.get(id0) || 0) + 1); }
        const seenCopies = new Map<any, number>();
        const liveHasCopy = (id: any) => { seenCopies.set(id, (seenCopies.get(id) || 0) + 1); return (live.get(id) || 0) >= (seenCopies.get(id) || 0); };
        let added = 0;
        for (let i = 0; i < saved.length; i++) {
            const st = saved[i];
            const iid = st && st.data && st.data.itemID;
            if (iid == null) continue;
            if (liveHasCopy(iid)) {   // per copy, not per item
                if (o.owed) o.owed.delete(st);
                if (o.onLive) { try { o.onLive(st, i); } catch (e) {} }
                continue;
            }
            const base = String(st.type || "").replace(/-(unloaded|loading)$/, "");
            if (o.liveOnly || (base !== "reader" && base !== "note")) continue;
            try {
                await Zotero.Items.getAsync(iid);          // force the item into the cache
                if (o.over && o.over()) break;
                if (!Zotero.Items.exists(iid)) { if (o.owed) o.owed.delete(st); continue; }   // genuinely gone -> stays dropped
                const there = o.acted && o.acted();
                if (there && (there.get(iid) || 0) >= (seenCopies.get(iid) || 0)) { if (o.owed) o.owed.delete(st); continue; }   // closed by the person
                let at = i;
                for (let j = 0; j < saved.length; j++) {
                    const sj = saved[j];
                    if (!(sj && sj.data && sj.data.itemID === iid)) continue;
                    const lt = Z._tabs[j];
                    if (!(lt && lt.data && lt.data.itemID === iid)) { at = j; break; }
                }
                const addedTab: any = Z.add({ type: base + "-unloaded", title: st.title || "", index: Math.min(at, Z._tabs.length), data: st.data, select: false });
                if (o.owed) o.owed.delete(st);   // one that fails before this stays owed
                try { const nt = addedTab && addedTab.id ? Z._tabs.find((x: any) => x.id === addedTab.id) : null; if (nt && !(st.data && st.data.wvGroupId)) nt._wvGroupExcluded = true; } catch (e) {}
                live.set(iid, (live.get(iid) || 0) + 1);
                added++;
                (this as any)._wvTrace((o.tag || "reconcile") + ": re-added dropped " + base + " tab (item " + iid + ") at index " + at);
                if (o.onAdded) { try { o.onAdded(st, i, at); } catch (e) {} }
            } catch (e) {}
        }
        return added;
    }

    /** VERIFY-AND-REPAIR the anchor window's native session restore. Zotero's
     *  `restoreState` (zoteroPane.js, end of makeVisible) runs on the same
     *  `initializationPromise` turn plugin startup awaits — structurally
     *  BEFORE Weavero can harden it — and its loop silently skips any tab
     *  whose item isn't in the memory cache yet (`Zotero.Items.exists` false
     *  during early load; repeatedly dropped a note tab in the restart
     *  protocol). Once startup settles and items are loaded, compare the
     *  anchor's live tabs against the stashed quit-time session and re-add
     *  anything that was dropped, at its saved position, as an unloaded tab. */
    async _wvReconcileAnchorSessionTabs() {
        try {
            // Zotero restores each of its own windows itself (zotero#6035): the anchor
            // reconcile would put another window's tabs in, or open documents twice
            // (measured 2026-11-06). Only the narrow repair of a restore Zotero's loop
            // STOPPED (below) runs there.
            if (wvNativeWindows()) { await this._wvRepairStoppedRestores(); return; }
            if (this._wvAnchorReconciled) return;
            this._wvAnchorReconciled = true;
            const paneLists: any[] = await this._wvStashBootSession();
            if (!paneLists || !paneLists.length) return;
            const anchor: any = (this as any)._wvAnchorWindow();
            if (!anchor || !anchor.Zotero_Tabs) return;
            const Z = anchor.Zotero_Tabs;
            const live = new Set<any>();
            for (const t0 of Z._tabs) { const id0 = t0 && t0.data && t0.data.itemID; if (id0 != null) live.add(id0); }
            // Pick the saved pane list that best OVERLAPS the anchor's live tabs
            // (majority of its items already present). No majority → the file is
            // stale/ambiguous (e.g. after a crash) — repairing would splice
            // another window's tabs in; skip and say so.
            let saved: any[] | null = null, bestFrac = 0;
            for (const list of paneLists) {
                const ids = (list || []).map((st: any) => st && st.data && st.data.itemID).filter((x: any) => x != null);
                if (!ids.length) continue;
                const frac = ids.filter((id: any) => live.has(id)).length / ids.length;
                if (frac > bestFrac) { bestFrac = frac; saved = list; }
            }
            if (!saved || saved.length < 2 || bestFrac < 0.5) {
                (this as any)._wvTrace("reconcile: no saved pane list matches the anchor (best overlap "
                    + Math.round(bestFrac * 100) + "%) — skipping repair");
                return;
            }
            // Selection is enforced below from Weavero's OWN store, captured
            // atomically at quit-request (the re-add never selects).
            const added = await this._wvReaddDroppedTabs(Z, saved, { acted: () => wvActedIn(anchor) });
            // A re-add can put a COPY back before the surviving one: re-assert the
            // captured selection by position now that the list is complete.
            if (added) { try { (this as any)._wvEnforceAnchorSelectionFromStore("post-reconcile"); } catch (e) {} }
            (this as any)._wvTrace(added
                ? ("reconcile: restored " + added + " tab(s) the native anchor restore dropped")
                : "reconcile: anchor matches the saved session");
            // SELECTION truth: the store's quit capture — enforced again here
            // as backstop (the captured tab may be one this repair just
            // re-added; the EARLY call at store-load already killed the
            // visible flash for tabs native restore kept).
            try { this._wvEnforceAnchorSelectionFromStore("reconcile"); } catch (e) {}
        } catch (e) { Zotero.debug("[Weavero] _wvReconcileAnchorSessionTabs err: " + e); }
    }

    /** The saved main-window states as the start found them (lib/tab-session.ts
     *  wvBootPaneStates), for the repair below: Zotero's first save after the start
     *  replaces them with what the windows hold. From init, before anything awaits. */
    _wvSnapshotBootPaneStates() {
        if (this._wvBootPaneStates) return;
        const S = wvZoteroSession();
        this._wvBootPaneStates = wvBootPaneStates(S && S.state ? S.state.windows : null);
    }

    /** STARTUP REPAIR, Zotero 11 (MJT 2026-12-03: 29 tabs lost on 11.0-beta.7). Zotero
     *  restores a window's tabs in one loop that ENDS at a record of a type it has no
     *  hook for (tabs.js restoreState destructures the no-op hook's `undefined`), and
     *  logs the error (zoteroPane.js, "Open the window's tabs"): the People tab in a
     *  session written before Weavero kept it out, or restored before Weavero had put
     *  its hook in (lib/tab-session.ts). Once Zotero is done with a window's saved
     *  state, put back what its loop never reached -- the records of Zotero's own types
     *  after the stopping one that are not there (wvStoppedRestoreGap; a lost document the
     *  user has opened meanwhile stays the one tab it is) -- through
     *  the window's own restoreState hooks, appended in saved order. What MJT did by
     *  hand (`Zotero_Tabs.restoreState(tabs 1..28)`). Boot-only (the reconcile's gate). */
    async _wvRepairStoppedRestores() {
        const snaps: WvBootPaneState[] = Array.isArray(this._wvBootPaneStates) ? this._wvBootPaneStates : [];
        if (!snaps.length) return;
        const wins = wvMainWins();
        // Which saved state each window restores (zoteroPane.js takeWindowState): a
        // window opened for one gets it as its `sessionState` argument; the first window
        // of the start, opened with none of Zotero's arguments, takes the first. More
        // than one such window: no telling which, nothing repaired there.
        const plain = wins.filter((w) => wvMayBeFirstWindow(wvWindowArgs(w)));
        for (const w of wins) {
            try {
                const args = wvWindowArgs(w);
                let ref: unknown = args && args.sessionState ? args.sessionState : null;
                if (!ref && plain.length === 1 && plain[0] === w) ref = snaps[0].ref;
                const snap = ref ? snaps.find((s) => s.ref === ref) : null;
                if (snap) await this._wvRepairStoppedRestore(w, snap);
            } catch (e) { Zotero.debug("[Weavero] _wvRepairStoppedRestores err: " + wvTabSessionErrText(e)); }
        }
    }

    async _wvRepairStoppedRestore(win: { closed?: boolean; Zotero_Tabs?: unknown }, snap: WvBootPaneState) {
        const S = wvZoteroSession();
        const pending = () => {
            try { return !!(S && typeof S.getPendingPaneStates === "function" && S.getPendingPaneStates().includes(snap.ref)); }
            catch (e) { return false; }
        };
        // Zotero is done with the state once its restore's `finally` dropped it from
        // the pending ones (zoteroPane.js). Bounded: 60 s.
        for (let i = 0; i < 240 && pending(); i++) {
            if (win.closed || this._wvDestroyed) return;
            await wvSleep(250);
        }
        if (win.closed || this._wvDestroyed || pending()) return;
        const Z = win.Zotero_Tabs as WvRepairTabs | undefined;
        if (!Z || !Array.isArray(Z._tabs) || typeof Z._getHook !== "function") return;
        const gap = wvStoppedRestoreGap(snap.tabs, Z._tabs, wvTabSessionRestored(win) || wvTabSessionListWent(snap.ref),
            (type) => wvOtherPluginRestores(win, type));
        const name = (() => { try { return String(this._wvWindowName(win)); } catch (e) { return "?"; } })();
        if (!gap) { this._wvTrace("restore repair[" + name + "]: nothing stopped Zotero's restore"); return; }
        const stopRec = snap.tabs[gap.at];
        const stopType = stopRec && typeof stopRec.type === "string" ? stopRec.type : "?";
        const selBefore = Z.selectedID;
        const context = {};
        const itemIDs: unknown[] = [];
        let added = 0, selectID: string | null = null;
        for (const { index, tab } of gap.missing) {
            try {
                // Never selected inside the loop: the selection is settled once, below.
                const rec: WvSavedTab = { ...tab, selected: false };
                const iid = rec.data ? rec.data.itemID : null;
                // The hooks ask Zotero.Items.exists(), false until the item is cached.
                if (typeof iid === "number") { try { await Zotero.Items.getAsync(iid); } catch (e) {} }
                // Still not there? The user may have opened it while the others came back.
                if (win.closed || this._wvDestroyed) return;
                if (!wvMissingSavedTabs(snap.tabs, Z._tabs, gap.at).some((m) => m.index === index)) continue;
                const hook = Z._getHook(wvTabContentType(rec.type), "restoreState");
                const r = await hook(rec, Z._tabs.length, context);
                if (r && r.itemID) itemIDs.push(r.itemID);
                if (r && r.id) {
                    added++;
                    if (rec.pinned && typeof Z.setPinned === "function") { try { Z.setPinned(r.id, true); } catch (e) {} }
                    if (tab.selected) selectID = r.id;
                }
            } catch (e) { this._wvTrace("restore repair[" + name + "]: a tab failed: " + wvTabSessionErrText(e)); }
        }
        // The saved selection, when it was among the tabs put back and the window still
        // shows what Zotero fell back to (its first tab, nothing chosen since).
        try {
            const first = Z._tabs[0];
            if (selectID && Z.selectedID === selBefore && first && first.id === selBefore && typeof Z.select === "function") Z.select(selectID);
        } catch (e) {}
        try {
            const items = await Zotero.Items.getAsync(itemIDs.filter((x) => typeof x === "number") as number[]);
            await Zotero.Items.loadDataTypes(items);
        } catch (e) {}
        const msg = "restore repair[" + name + "]: Zotero's restore stopped at saved tab " + gap.at + " (" + stopType + "); put back "
            + added + " of " + gap.missing.length;
        this._wvTrace(msg);
        Zotero.debug("[Weavero] " + msg);
    }

    /** Hide the title-bar row BEFORE first paint when the compact-title-bar
     *  feature is on — otherwise every restored window flashes the full title
     *  bar/menubar until the (late) compact setup collapses it. Injects only
     *  the hiding CSS + attribute; the full setup (button-box moves, Alt
     *  wiring) still runs later and is idempotent about these. */
    _wvEarlyHideTitleBar(w: any) {
        try {
            // macOS uses the native global menu bar / traffic-light controls,
            // so the compact-title-bar feature is Windows/Linux only —
            // `_applyCompactTitleBar` bails on `isMac`. This early-paint hider
            // must match, or it injects the title-bar-collapse CSS on macOS
            // that the (skipped) full setup never reconciles.
            if ((Zotero as any).isMac) return;
            const doc = w && w.document;
            if (!doc || !doc.documentElement) return;
            const type = wvWinType(doc);
            if (type === "navigator:browser" && (this as any)._getCompactTitleBarMain && (this as any)._getCompactTitleBarMain()) {
                if (!doc.getElementById("wv-early-compact-css")) {
                    const st = wvHtmlEl(doc, "style");
                    st.id = "wv-early-compact-css";
                    st.textContent = "#toolbar-menubar[wv-compact-hidden='true']{height:0!important;min-height:0!important;overflow:hidden!important}"
                        + "#titlebar:has(#toolbar-menubar[wv-compact-hidden='true']){height:0!important;min-height:0!important;overflow:hidden!important;border-width:0!important}";
                    doc.documentElement.appendChild(st);
                }
                const mb = doc.getElementById("toolbar-menubar");
                if (mb) mb.setAttribute("wv-compact-hidden", "true");
                this._wvTrace && this._wvTrace("early: main-window title bar hidden at DOMContentLoaded");
            }
            else if (type === "zotero:reader" && (this as any)._getCompactTitleBarReader && (this as any)._getCompactTitleBarReader()) {
                try { (this as any)._ensureReaderCompactMenubarStyles(doc); } catch (e) {}
                const mb = doc.querySelector("menubar");
                if (mb) mb.setAttribute("wv-compact-hidden", "true");
                this._wvTrace && this._wvTrace("early: reader-window menubar hidden at DOMContentLoaded");
            }
        } catch (e) {}
    }

    /** VERIFY-AND-REPAIR for MANAGED main windows, against the boot-time copy
     *  of windows.json. Runs at guard-lift (late) because other plugins mutate
     *  tabs during window load — observed live: Better Notes'
     *  `updateExistingNoteTabs` closes every note tab to re-open it through
     *  `Zotero.Notes.open`, which targets `Zotero.getMainWindow()` and can
     *  throw for a secondary window → BN swallows the error and the note tab
     *  is simply GONE (run 13 lost a grouped note this way). Group stamps ride
     *  along in tab.data.wvGroupId, so re-adding restores membership too. */
    async _wvReconcileManagedWindows() {
        let repair: WvStartRepair | null = null;
        try {
            if (this._wvManagedReconciled) return;
            this._wvManagedReconciled = true;
            const doc = (this as any)._wvBootWindowStoreDoc;
            const entries = ((doc && doc.windows) || []).filter((g: any) =>
                g && (g.kind === "main-dev" || g.kind === "main-anchor") && Array.isArray(g.tabs));
            const found = (entries as Array<typeof doc>).map((entry) => ({ entry, win: (Zotero.getMainWindows() || []).find((w: any) => (entry.kind === "main-anchor")
                ? (this as any)._wvIsAnchorWindow(w)
                : (w._wvManagedWindow && (entry.wvWinId == null || w._wvWindowId === entry.wvWinId))) as typeof doc }))
                .filter(({ win }) => win && win.Zotero_Tabs);
            // A change of session waits for this one, and records what it still owes (lib/start-repair.ts).
            const mine = repair = this._wvStartRepair = wvStartRepairBegin(found.map(({ entry, win }) => ({ win, saved: entry.tabs, live: win.Zotero_Tabs._tabs, acted: wvActedIn(win) })), this._wvStartRepairMs);
            const owedOf = mine.wins.map((x) => x.owed);
            for (const [n, { entry, win }] of found.entries()) {
                if (win.closed) continue;
                // What the person has done in a window since stays done (lib/user-acted.ts).
                const Z = win.Zotero_Tabs;
                const added = await this._wvReaddDroppedTabs(Z, entry.tabs, { tag: "reconcile (managed window)", acted: () => wvActedIn(win), owed: owedOf[n], over: () => mine.over || !!win.closed });
                if (mine.over) return;
                if (win.closed) continue;
                if (added) {
                    try { (this as any)._wvTabGroupStabilize(win); (this as any)._applyTabGroups(win); } catch (e) {}
                }
                // SELECTION: enforce the store's captured flag AFTER other
                // plugins' window-load churn — Better Notes reopens note tabs
                // through Zotero.Notes.open, and the reopen SELECTS, leaving a
                // background window sitting on a random note tab (2026-07-04).
                // Background semantics preserved: an item selection re-arms
                // the deferred activate-time select behind the library
                // placeholder instead of loading content now.
                try {
                    const acted = wvActedIn(win) || (entry.kind === "main-anchor" && this._wvBootUserActed);
                    const selSt = !acted && (entry.tabs || []).find((t: any) => t && t.selected);
                    if (selSt) {
                        const sBase = String(selSt.type || "").replace(/-(unloaded|loading)$/, "");
                        const wantIID = (sBase === "library") ? null : (selSt.data && selSt.data.itemID);
                        const curSel = Z._tabs.find((x: any) => x.id === Z.selectedID);
                        const curIID = curSel && curSel.data && curSel.data.itemID;
                        if (wantIID == null) {
                            if (!wvIsLibraryTabID(Z.selectedID)) {
                                Z.select("zotero-pane");
                                (this as any)._wvTrace("reconcile: " + entry.kind + " selection enforced (library)");
                            }
                        } else if (curIID !== wantIID) {
                            // The FOCUSED window selects now (its activate event
                            // may never re-fire); background windows defer.
                            let focusedHere = false;
                            try { focusedHere = Services.focus.activeWindow === win; } catch (e) {}
                            const at = entry.tabs.indexOf(selSt), is = (x: any) => x && x.data && x.data.itemID === wantIID;
                            const t2 = is(Z._tabs[at]) ? Z._tabs[at] : Z._tabs.find(is);   // open twice: the copy at its place
                            if (focusedHere && t2) {
                                Z.select(t2.id);
                                (this as any)._wvTrace("reconcile: " + entry.kind + " selection enforced (item " + wantIID + ")");
                            } else {
                                if (!wvIsLibraryTabID(Z.selectedID)) Z.select("zotero-pane");
                                (this as any)._wvDeferSelect(win, wantIID, at);
                                (this as any)._wvTrace("reconcile: " + entry.kind + " selection re-deferred to item " + wantIID);
                            }
                        }
                    }
                } catch (e) {}
            }
        } catch (e) { Zotero.debug("[Weavero] _wvReconcileManagedWindows err: " + e); }
        finally {
            if (repair) repair.running = false;
            for (const w of wvMainWins()) wvActedEnd(w);
        }
    }

    /** RESTORE TAKEOVER, boot half: the anchor's tab set from the store's
     *  `main-anchor` entry. Merge-style (skip itemIDs already live): Zotero
     *  restores the anchor's tabs from its own session too (the getState wrap
     *  keeps it full), so this only fills gaps. The saved selection
     *  loads immediately when the anchor is the quit-time focused window,
     *  else it defers to first activate like any background window. */
    async _wvRestoreAnchorTabs() {
        try {
            // Zotero restored these tabs itself: a second restore opened each
            // document twice (zotero#6035, measured 2026-11-06).
            if (wvNativeWindows()) return;
            if (this._wvAnchorTabsRestored) return;
            this._wvAnchorTabsRestored = true;
            const doc = (this as any)._wvBootWindowStoreDoc;
            const entry = ((doc && doc.windows) || []).find((g: any) => g && g.kind === "main-anchor" && Array.isArray(g.tabs));
            // The anchor's hidden collections (their own store field, saved
            // even when the anchor had only the library tab).
            try {
                const hw: any = (this as any)._wvAnchorWindow();
                if (hw && doc && doc.anchorHidden) (this as any)._wvHidRestore(hw, doc.anchorHidden);
                // Its collections funnel, the same way (coll-funnel.ts).
                if (hw && doc && doc.anchorCollFunnel && (this as any)._wvCfRestore) (this as any)._wvCfRestore(hw, doc.anchorCollFunnel);
                // Its closed saved-search folders and its Bookmarks pane, the same way (second
                // review 2026-11-28, L).
                if (hw && doc && Array.isArray(doc.anchorSfOpen) && doc.anchorSfOpen.length && (this as any)._wvSfRestore) (this as any)._wvSfRestore(hw, doc.anchorSfOpen);
                if (hw && doc && doc.anchorBmPane && typeof doc.anchorBmPane === "object" && (this as any)._wvBmpRestore) (this as any)._wvBmpRestore(hw, doc.anchorBmPane);
                if (hw && doc && doc.anchorTitle && hw._wvWindowTitle == null) this._wvWindowSetCustomTitle(hw, doc.anchorTitle);
                if (hw && doc && typeof doc.anchorTagsAuto === "boolean" && (this as any)._wvTagsAutoSet) (this as any)._wvTagsAutoSet(hw, doc.anchorTagsAuto, { save: false });
                if (hw && doc && doc.anchorPaneSizes) (this as any)._wvPaneSizesApply(hw, doc.anchorPaneSizes);
                // No entry (it holds only its library tab): its geometry from its
                // own field, else Zotero's one saved geometry, the last window
                // closed (2026-11-08). With an entry, the entry's below.
                if (hw && doc && !entry && doc.anchorGeom) (this as any)._wvApplyWindowGeom(hw, doc.anchorGeom);
                // Spanned across monitors at the quit (max-span.ts): spanned again
                // once the geometry above (or the entry's, below) has moved it.
                if (hw && doc && doc.anchorSpan) {
                    const span = doc.anchorSpan;
                    wvTimeout(() => {
                        try { const lp: any = wvLivePlugin(); if (lp && !hw.closed) lp._wvMaxSpanReapply(hw, span); } catch (e) {}
                    }, 1500);
                }
            } catch (e) {}
            if (!entry) return;   // pre-takeover store → Zotero restored natively
            const win: any = (this as any)._wvAnchorWindow();
            if (!win || !win.Zotero_Tabs) return;
            const Z = win.Zotero_Tabs;
            // The anchor's GEOMETRY is Weavero's to restore too (2026-09-16,
            // restart protocol `loadingAtQuit` leg): Zotero sizes every main
            // window from ONE persisted XUL geometry, written by whichever main
            // window closed LAST at quit -- with a managed window open, the
            // anchor came back at the managed window's 1100x750 instead of
            // maximized. Same helper as reader windows (moves in device
            // pixels, then maximizes when the saved state says so).
            try { if (entry.geom) (this as any)._wvApplyWindowGeom(win, entry.geom); } catch (e) {}
            const f = (this as any)._wvBootFocusedEntry;
            const anchorFocused = !f || f.kind === "anchor";   // default to anchor
            let restamped = 0, deferItem: any = null, selectNow: any = null, deferIndex: any = null;
            // Boot stamp map: quit-time (itemID -> groupID) truth for members whose
            // tabs haven't arrived yet -- Zotero's native session restore streams
            // tabs in asynchronously, so a single-shot re-stamp grouped only the
            // members present at that instant and the rest visibly joined seconds
            // later (chip grew 4 -> 6; reported 2026-07-27). _applyTabGroups
            // consumes this map on every tab-arrival mutation, so each member is
            // stamped the moment its tab exists -- no tab ever sits outside its
            // group. Anchor-window only; expires after 2 minutes.
            // Value = { grp, n }: n is how many COPIES of the item were stamped
            // at quit. The consumer re-stamps unstamped copies only up to n, so
            // a deliberate ungrouped duplicate of a member (the same item open
            // twice, one copy in the group) is not pulled into the group on
            // arrival -- the first full restart-protocol run did exactly that
            // (2026-09-16: the duplicate joined RTF-A and the members list
            // gained a second key); the 2026-07-02 claim-pass fix covered the
            // cross-window copy, this map hit the same-window one.
            const bootMap: Map<any, any> = new Map();
            for (const st0 of entry.tabs) {
                try {
                    if (!(st0 && st0.data && st0.data.itemID != null && st0.data.wvGroupId)) continue;
                    const cur = bootMap.get(st0.data.itemID);
                    if (cur && cur.grp === st0.data.wvGroupId) cur.n++;
                    else if (!cur) bootMap.set(st0.data.itemID, { grp: st0.data.wvGroupId, n: 1 });
                } catch (e) {}
            }
            const added = await this._wvReaddDroppedTabs(Z, entry.tabs, {
                tag: "restore", acted: () => wvActedIn(win),
                // At an update, a reload, an enable the window kept its tabs: one missing now was
                // closed by the user since Weavero ended (or while it was off). It came back 1.5 s
                // later, selected, on Zotero 9 and 10 (noteupd147, 2026-12-27; as the two reconciles,
                // 2026-07-03). Guard: test/zz-reload-note-window.spec.js.
                liveOnly: !this._wvAtZoteroStart(),
                // NATIVELY-restored tab: Zotero's restoreState hooks rebuild
                // `data` fresh and DROP the group stamp, so these tabs sat
                // ungrouped until the claim pass after the restore guard
                // lifted (~6s of visibly ungroupless members, reported
                // 2026-07-27). Re-stamp from the quit-time record NOW --
                // truth-based, no claim heuristics -- so groups assemble the
                // moment the strip exists.
                onLive: (st: any) => {
                    const iid = st.data.itemID, gid = st.data.wvGroupId;
                    if (!gid) return;
                    // Count-aware (2026-09-16): when Zotero's own restore
                    // round-trips the stamp, the grouped copy arrives
                    // stamped and the only UNSTAMPED tab of this item is
                    // a deliberate ungrouped duplicate -- the old "first
                    // unstamped copy" search grouped it. Re-stamp only
                    // while fewer live copies carry the group than the
                    // store saved for it.
                    const rec = bootMap.get(iid);
                    const wanted = rec && rec.grp === gid ? rec.n : 1;
                    const have = Z._tabs.filter((x: any) => x.data && x.data.itemID === iid
                        && (this as any)._wvTabGroupStamp(x) === gid).length;
                    // A copy whose stamp names no live group counts as unstamped
                    // (issue #35: Zotero's session can restore an older id).
                    const lt = have < wanted ? Z._tabs.find((x: any) => x.data && x.data.itemID === iid
                        && !(this as any)._wvTabGroupLiveStamp(x)) : null;
                    if (lt) { (this as any)._wvTabGroupSetStamp(lt, gid); restamped++; }
                    // KEEP the entry: stamping this tab is not the end of
                    // the story -- Zotero's native restore REPLACES these
                    // tab objects moments later (boot trace 2026-07-27:
                    // tab count 12->11->12 while stamped fell 6->2, with
                    // ZERO stamp clears), and each replacement arrives
                    // with fresh data and no stamp. The map must stay
                    // armed for the whole restore window so every
                    // replacement is re-stamped on arrival.
                },
                // A re-added tab's entry is KEPT in bootMap too (native restore
                // can still replace it). The saved `selected` flag picks the
                // landing tab: loaded now when the anchor was the quit-time
                // focused window, else deferred to its first activate.
                onAdded: (st: any, i: number) => {
                    if (st.selected) { if (anchorFocused) selectNow = st.data.itemID; else deferItem = st.data.itemID; deferIndex = i; }
                },
            });
            // Publish the map for _applyTabGroups. It stays armed for the WHOLE
            // restore window (not consumed per tab): native restore replaces
            // member tab objects asynchronously, so the same itemID may need
            // re-stamping several times. Explicit user un-grouping purges its
            // entry (see _wvTabGroupSetStamp), so this never fights the user.
            if (bootMap.size) {
                (this as any)._wvBootStampMap = bootMap;
                (this as any)._wvBootStampMapAt = Date.now();
                (this as any)._wvTrace("restore: boot stamp map armed for " + bootMap.size + " member tab(s)");
            }
            if (wvActedIn(win)) selectNow = deferItem = null;   // the person has chosen since
            if (selectNow != null) {
                try {
                    const atIdx = (deferIndex != null && Z._tabs[deferIndex] && Z._tabs[deferIndex].data && Z._tabs[deferIndex].data.itemID === selectNow) ? Z._tabs[deferIndex] : null;
                    const t = atIdx || Z._tabs.find((x: any) => x.data && x.data.itemID === selectNow);
                    if (t) Z.select(t.id);
                } catch (e) {}
            } else if (deferItem != null) {
                try { (this as any)._wvDeferSelect(win, deferItem, deferIndex); } catch (e) {}
            }
            (this as any)._wvTrace("restore: anchor tabs rebuilt from store — " + added + " tab(s)"
                + (restamped ? ", " + restamped + " native tab(s) re-stamped into groups" : "")
                + (selectNow != null ? ", selected loading" : (deferItem != null ? ", selection deferred" : "")));
            try { (this as any)._wvTabGroupStabilize(win); (this as any)._applyTabGroups(win); } catch (e) {}
        } catch (e) { Zotero.debug("[Weavero] _wvRestoreAnchorTabs err: " + e); }
    }

    /** Wire the restore hardening/tracing on main windows as EARLY as their
     *  DOM exists — including the boot-time anchor window, which loads while
     *  plugin startup is still in flight (both `onMainWindowLoad` and the
     *  late init loop can miss it, leaving its native session restore
     *  unhardened). Registered synchronously from init(); the wm listener
     *  covers windows opened later, the immediate sweep covers ones already
     *  open in any load state. Also hides the title bar pre-paint (see above). */
    _wvWireEarlyRestoreTracing() {
        try {
            if (this._wvEarlyRestoreListener) return;
            const self = this;
            // MAIN windows only: a reader window with the item pane carries a
            // minimal `Zotero_Tabs` shim (_ensureReaderWindowItemPane), and
            // the init sweep below wrapped its close/select -- wraps no
            // teardown removes, on a window only init reached (wiring slice
            // 2, 2026-10-12).
            const isMain = (w: any) => { try { return String(w.location && w.location.href).indexOf("zoteroPane.xhtml") !== -1; } catch (e) { return false; } };
            const tryWire = (w: any) => {
                try {
                    if (w && w.Zotero_Tabs && isMain(w)) {
                        // Zotero's restoreState hook for Weavero's tab types, before
                        // the window restores its tabs: an old session file holding a
                        // People tab ended Zotero's loop there (lib/tab-session.ts,
                        // MJT 2026-12-03). Given back by the table's
                        // "tab-session-hooks" undo.
                        try { wvTabSessionHooksOn(w, tag); } catch (e) {}
                        self._wvWireRestoreTracing(w);
                        // The Group Libraries fold's class layer, before the
                        // pane builds its trees (group-fold.ts).
                        if (!self._wvG5Held) try { (self as any)._wvGfWrapWindowClass(w); } catch (e) {}
                    }
                    return !!(w && w.Zotero_Tabs);
                } catch (e) { return false; }
            };
            // Keyed (lib/listen.ts) and self-removing: on a window that is
            // already loaded and has no Zotero_Tabs (the hidden window, a
            // dialog), DOMContentLoaded never fires again, and the plain
            // listener stayed there for the session -- one more per plugin
            // instance (reload audit, wiring slice 3). destroy() now drops it.
            const tag = (self as any)._wvWireTag();
            // These read the switches: not while the Settings migration waits
            // (index.ts init), which runs them after it (_wvG5SweepWindows).
            const bySwitches = (w: Window) => { if (!self._wvG5Held) self._wvEarlyWindowSwitches(w); };
            const wireWhenReady = (w: any) => {
                bySwitches(w);
                if (tryWire(w)) return;
                // Loaded already (and not the initial about:blank a new window
                // arrives holding on FF153): nothing left to wait for.
                try {
                    const d = w.document;
                    if (d && d.readyState !== "loading" && String(d.URL) !== "about:blank") return;
                } catch (e) {}
                const onDCL = () => {
                    wvUnlisten(w, "earlyRestore:DOMContentLoaded");
                    bySwitches(w);
                    try {
                        if (String(w.location && w.location.href).indexOf("zoteroPane.xhtml") !== -1) tryWire(w);
                    } catch (e) {}
                };
                try { wvListen(w, "earlyRestore:DOMContentLoaded", "DOMContentLoaded", onDCL, false, tag); } catch (e) {}
            };
            const en = Services.wm.getEnumerator(null);
            while (en.hasMoreElements()) wireWhenReady(en.getNext());
            const listener: any = {
                onOpenWindow(xul: any) {
                    try { wireWhenReady(xul.docShell.domWindow); } catch (e) {}
                },
                onCloseWindow() {},
            };
            Services.wm.addListener(listener);
            this._wvEarlyRestoreListener = listener;
        } catch (e) { Zotero.debug("[Weavero] _wvWireEarlyRestoreTracing err: " + e); }
    }

    /** The part of the early window hooks that reads the switches. */
    _wvEarlyWindowSwitches(w: Window) {
        try { this._wvEarlyHideTitleBar(w); } catch (e) {}
        try { this._wvAdvSearchWindowOpening(w); } catch (e) {}
        try { this._wvWinStateOpened(w); } catch (e) {}
    }

    /** After the Settings migration: what the early window hooks left out while it waited,
     *  on every open window (index.ts _wvG5Release). */
    _wvG5SweepWindows() {
        try {
            const en = Services.wm.getEnumerator(null);
            while (en.hasMoreElements()) {
                const w = en.getNext() as unknown as Window & { Zotero_Tabs?: object };
                this._wvEarlyWindowSwitches(w);
                try {
                    if (w.Zotero_Tabs && w.location.href.includes("zoteroPane.xhtml")) this._wvGfWrapWindowClass(w);
                } catch (e) {}
            }
        } catch (e) { Zotero.debug("[Weavero] _wvG5SweepWindows err: " + (e instanceof Error ? e.message : String(e as string))); }
    }

    _wvUnwireEarlyRestoreTracing() {
        try {
            if (this._wvEarlyRestoreListener) {
                Services.wm.removeListener(this._wvEarlyRestoreListener);
                this._wvEarlyRestoreListener = null;
            }
        } catch (e) {}
    }

    /** Log-only wraps around this window's `Zotero_Tabs.restoreState` / `close`
     *  — the direct witnesses for restore-time tab loss (what types went IN to
     *  restoreState, which handler dropped what, and who closes tabs during the
     *  first minute). Idempotent per window; negligible steady-state cost. */
    _wvWireRestoreTracing(win: any) {
        try {
            const Z = win && win.Zotero_Tabs;
            if (!Z) return;
            // Layered, tag-stamped wraps (lib/wrap.ts, layer "trace"): a plugin
            // reload REPLACES the previous instance's layer from the native
            // instead of skipping ("already wired") — a skipped rewire once
            // left wrappers whose closures captured a DEAD instance, and their
            // side effects (note re-process, watchdog, title heal) kept firing
            // after plugin disable (observed: note editors re-wired from dead
            // code when a note tab loaded post-disable, 2026-07-03). Wrappers
            // from builds before the helper are peeled through their stored
            // originals first.
            try {
                if (Z._wvOrigRestoreState) { Z.restoreState = Z._wvOrigRestoreState; delete Z._wvOrigRestoreState; }
                if (Z._wvOrigClose) { Z.close = Z._wvOrigClose; delete Z._wvOrigClose; }
                if (Z._wvOrigMarkAsLoaded) { Z.markAsLoaded = Z._wvOrigMarkAsLoaded; delete Z._wvOrigMarkAsLoaded; }
                if (Z._wvOrigSelect) { Z.select = Z._wvOrigSelect; delete Z._wvOrigSelect; }
                delete Z._wvRestoreTraceWired;
            } catch (e) {}
            const tag = (this as any)._wvWireTag();
            // Resolve the LIVE plugin at CALL time — never the wiring-time
            // `this` (stale after every reload; still runs after disable).
            const LP = wvLivePlugin;
            const name = () => { try { const p = LP(); return p ? p._wvWindowName(win) : "?"; } catch (e) { return "?"; } };
            const trace = (m: string) => { try { const p = LP(); if (p) p._wvTrace(m); } catch (e) {} };
            wvWrap(Z, "restoreState", "trace", tag, (orig: any) => {
            const origRestore = orig.bind(Z);
            // Every wrapper here forwards ALL arguments (`...rest`): Zotero 11
            // added `close(ids, { skipHistory })`, and a fixed `origClose(ids)`
            // dropped it -- unload() then left an undo-close entry for a tab
            // that stays open (2026-10-12). Guard: tabs-wrap-args.spec.js.
            return async function (tabs: any, ...rest: any[]) {
                if (!LP()) return origRestore(tabs, ...rest);   // plugin gone — pure native
                // The People tab waits for the end (people.ts _wvPeopleTabsRestoreAll).
                wvRestoreBegin(win);
                try {
                try { trace("restoreState[" + name() + "] IN: " + (tabs || []).map((t: any) => t.type + (t.selected ? "*" : "")).join(",")); } catch (e) {}
                // HARDENED per-tab restore. Upstream's loop awaits each type
                // hook in sequence and a single throw aborts the WHOLE list —
                // every later tab is silently dropped (caught live: a managed
                // window lost 3 of 5 tabs to one early `_tabBarRef` error; a
                // selected note tab, last in the saved order, vanished the same
                // way). Replicate the same loop with per-tab isolation + ONE
                // deferred retry for failures; fall back to the original when
                // the hook API isn't there (older Zotero).
                if (Z.tabHooks && Z.parseTabType && Z._getHook) {
                    const itemIDs: any[] = [];
                    let failed: Array<{ tab: any; i: number }> = [];
                    // What Zotero's own loop does around each hook, kept in this
                    // copy (tabs.js restoreState): one `context` shared by the
                    // tabs, a tab saved as pinned pinned again where Zotero pins
                    // tabs, a tab selected at the end. Without the pin a closed
                    // window reopened through Zotero lost its pins (alignment
                    // review 2026-11-11, reproduced on Zotero main d569d42f5;
                    // guard: zotero-pin-any-tab.spec.js).
                    const context: any = {};
                    const runOne = async (tab: any, i: number) => {
                        const { tabContentType } = Z.parseTabType(tab.type);
                        const hook = Z._getHook(tabContentType, "restoreState");
                        const r = await hook(tab, i, context);
                        if (r && r.itemID) itemIDs.push(r.itemID);
                        if (r && r.id && tab && tab.pinned && typeof Z.setPinned === "function") {
                            try { Z.setPinned(r.id, true); } catch (e) {}
                        }
                        // A tab that CARRIES an item but produced none was silently
                        // skipped by the hook — during early startup that's usually
                        // `Zotero.Items.exists()` returning false because the item
                        // cache hasn't loaded yet (dropped a note tab in runs 1/2/5).
                        // Surface it as a failure so the retry pass force-loads it.
                        const wanted = tab && tab.data && tab.data.itemID;
                        if (wanted && !(r && r.itemID)) throw new Error("item " + wanted + " not available (cache not loaded yet?)");
                    };
                    for (let i = 0; i < (tabs || []).length; i++) {
                        try { await runOne(tabs[i], i); }
                        catch (e) { failed.push({ tab: tabs[i], i }); trace("restoreState[" + name() + "] tab " + i + " (" + (tabs[i] && tabs[i].type) + ") failed: " + e); }
                    }
                    // Every tab had its turn: nothing for the startup repair (_wvRepairStoppedRestore).
                    wvTabSessionListRan(tabs);
                    // A tab whose item is no longer in the library: nothing to wait for (it
                    // held every start and reopened window up 1.5 s). Guard: test/restore-gone-item.spec.js.
                    const gone = await Promise.all(failed.map((f) => wvSavedTabGone(f.tab)));
                    failed = failed.filter((_f, n) => !gone[n]);
                    if (failed.length) {
                        await new Promise((res) => { try { win.setTimeout(res, 1500); } catch (e) { res(null); } });
                        // Retried tabs go back to their SAVED slot, in ascending
                        // order: the index is what the hook adds the tab at, and
                        // `Z._tabs.length` appended every retried tab at the end
                        // of the strip -- exactly the tabs that missed the item
                        // cache lost their position (survey 2026-10-06).
                        failed.sort((a, b) => a.i - b.i);
                        for (const { tab, i } of failed) {
                            try {
                                // Force-load the item into the cache first — the usual
                                // failure is a too-early Zotero.Items.exists() miss.
                                try { if (tab.data && tab.data.itemID) await Zotero.Items.getAsync(tab.data.itemID); } catch (e2) {}
                                await runOne(tab, Math.min(i, Z._tabs.length));
                                trace("restoreState[" + name() + "] retry OK: " + tab.type + " at " + Math.min(i, Z._tabs.length));
                            }
                            catch (e) { trace("restoreState[" + name() + "] retry FAILED (" + tab.type + "): " + e); }
                        }
                    }
                    try {
                        const sel = Z._getTab && Z._getTab(Z._selectedID);
                        if (!(sel && sel.tab) && Z._tabs.length) Z.select(Z._tabs[0].id);
                    } catch (e) {}
                    Z._prevSelectedID = null;
                    try {
                        const items = await Zotero.Items.getAsync(itemIDs.filter((x: any) => x));
                        await Zotero.Items.loadDataTypes(items);
                    } catch (e) {}
                    try { trace("restoreState[" + name() + "] OUT: " + Z._tabs.map((t: any) => t.type).join(",")); } catch (e) {}
                    return;
                }
                let r;
                try { r = await origRestore(tabs, ...rest); }
                catch (e) { trace("restoreState[" + name() + "] THREW: " + e); throw e; }
                try { trace("restoreState[" + name() + "] OUT: " + Z._tabs.map((t: any) => t.type).join(",")); } catch (e) {}
                return r;
                }
                finally { wvRestoreEnd(win); }
            }; });
            const wiredAt = Date.now();
            // Log-only. The issue #29 last-view guard is its own layer on
            // `close` (_wvWireLastViewCloseGuard): two independent own-prop
            // wraps once raced on wiring order and the guard fell OUT of the
            // chain (diagnosed 9 Aug 2026 against the real Actions & Tags), so
            // the guard was folded in here; the layered helper rebuilds the
            // chain from the native on every change, so each feature owns its
            // layer again.
            wvWrap(Z, "close", "trace", tag, (orig: any) => {
            const origClose = orig.bind(Z);
            return function (ids: any, ...rest: any[]) {
                try {
                    if (LP() && Date.now() - wiredAt < 90000) {
                        const stack = String(new Error().stack || "").split("\n").slice(1, 4).join(" <- ");
                        trace("close[" + name() + "]: " + JSON.stringify(ids) + " via " + stack);
                    }
                } catch (e) {}
                return origClose(ids, ...rest);
            }; });
            // Tab CONTENT loads (the slow phase, distinct from structure
            // restore): markAsLoaded fires when a lazy tab's load hook
            // resolves — trace each so the timeline separates "windows +
            // groups present" from "tab content loaded".
            if (typeof Z.markAsLoaded === "function") {
                wvWrap(Z, "markAsLoaded", "trace", tag, (orig: any) => {
                const origMark = orig.bind(Z);
                return function (id: any, ...rest: any[]) {
                    const r = origMark(id, ...rest);
                    if (!LP()) return r;   // plugin gone — no side effects
                    try {
                        const t = Z._tabs.find((x: any) => x.id === id);
                        trace("tab-loaded[" + name() + "]: " + (t ? t.type : id));
                        // Self-heal stale tab titles on load. A tab created with a
                        // wrong explicit title (e.g. an attachment's own "Full Text
                        // PDF") keeps it FOREVER — Zotero's updateTitle only fires
                        // on item-metadata changes, and reader.updateTitle() alone
                        // doesn't repaint the strip label; Zotero_Tabs.rename does.
                        // A NOTE tab finishing its load is exactly when its
                        // editor document exists — sweep the note-link wiring
                        // now (the boot sweep runs before restored editors
                        // exist, and BN's editor rebuild can swap the iframe
                        // at times no MutationObserver batch flags). LP() is
                        // re-resolved INSIDE the timers — the plugin can be
                        // disabled between the load and the sweep.
                        if (t && String(t.type).indexOf("note") === 0) {
                            win.setTimeout(() => { try { const p = LP(); if (p) p._processNoteEditors(win.document); } catch (e) {} }, 400);
                            win.setTimeout(() => { try { const p = LP(); if (p) p._processNoteEditors(win.document); } catch (e) {} }, 2500);
                        }
                        const iid = t && t.data && t.data.itemID;
                        const it: any = iid && Zotero.Items.get(iid);
                        if (it && typeof it.getTabTitle === "function") {
                            it.getTabTitle().then((title: string) => {
                                try {
                                    if (!LP()) return;
                                    const t2 = Z._tabs.find((x: any) => x.id === id);
                                    if (title && t2 && t2.title !== title) {
                                        Z.rename(id, title);
                                        trace("title self-heal[" + name() + "]: " + String(title).slice(0, 50));
                                    }
                                } catch (e) {}
                            }).catch(() => {});
                        }
                    } catch (e) {}
                    return r;
                }; });
            }
            // Stuck-loading WATCHDOG: a load that died leaves its tab at `-loading` for
            // good (e.g. the Notes.open wrong-window bug, patched separately, or any
            // future wedge) -- reset to `-unloaded` and re-drive the select once. One
            // that goes on is left alone, however long it takes (lib/tab-load.ts tells
            // them apart): a load started beside it put two readers in the tab. A reader
            // Zotero has given up goes first. Guard: reader-late-page.spec.js.
            wvLoadsWire(win, tag);
            wvPaneOwnWire(win, tag);
            wvWrap(Z, "select", "trace", tag, (orig: any) => {
            const origSelect = orig.bind(Z);
            const watch = (id: string, begun = false) => {
                try {
                    const now = () => {
                        const x = Z._tabs.find((y: any) => y.id === id);
                        return x && Z.selectedID === id && String(x.type).endsWith("-loading") && !x._wvWatchdogRetried ? x : null;   // one retry only
                    };
                    const look = async () => {
                        try {
                            const t = now();
                            if (!t || !LP()) return;
                            const load = await wvTabLoad(win, t), p = LP();
                            if (!p || now() !== t) return;   // disabled, or loaded, meanwhile
                            if (load.is !== "failed") { win.setTimeout(look, WV_LOAD_LOOK_MS); return; }
                            const reader = load.reader;
                            t._wvWatchdogRetried = true;
                            t.type = String(t.type).replace(/-loading$/, "-unloaded");
                            // A retry can only succeed when THIS window is the most
                            // recent one (ReaderTab resolves its container there);
                            // otherwise show the library tab and re-defer the load
                            // to the window's next activate.
                            const front = (() => { try { return Services.wm.getMostRecentWindow("navigator:browser") === win; } catch (e) { return true; } })();
                            // Not every window has one (a torn-off reader): select throws then.
                            const home = (Z._tabs.find((x: any) => wvIsLibraryTabID(x.id)) || {}).id;
                            if (home) origSelect(home);
                            // Zotero's own unload (tabs.js: the tab closed, and added again under its id): the dead reader goes with it.
                            if (reader && home) {
                                t.type = "reader";
                                Z.unload(id);
                                const again = Z._tabs.find((x: { id: string }) => x.id === id);
                                if (again === t) t.type = "reader-unloaded";
                                else if (again) again._wvWatchdogRetried = true;
                            }
                            if (front) {
                                trace("watchdog[" + name() + "]: tab " + id + " stuck — retrying load");
                                win.setTimeout(() => { try { origSelect(id); } catch (e) {} }, 80);
                            } else {
                                trace("watchdog[" + name() + "]: tab " + id + " stuck in a background window — re-deferring to activate");
                                try { p._wvDeferSelect(win, t.data && t.data.itemID); } catch (e) {}
                            }
                        } catch (e) {}
                    };
                    win.setTimeout(look, WV_LOAD_LOOK_MS);
                    if (begun) wvIfLoadBreaks(win, id, () => !!now(), look);
                } catch (e) {}   // ignored: a window that closes has no timers, and nothing left to load
            };
            // Zotero's start selects this window's tab before Weavero is there, and opens it without Weavero's repairs: a web page left
            // in a split stayed at "Loading..." (lib/split-open.ts). Loaded again as soon as its start has failed.
            if (Z._tabs?.some((x: { id: string; type: string }) => x.id === Z.selectedID && x.type.endsWith("-loading"))) watch(Z.selectedID, true);
            return function (id: any, reopening?: any, opts?: any, ...rest: any[]) {
                const r = origSelect(id, reopening, opts, ...rest);
                if (LP()) watch(id);   // plugin gone — pass through only
                return r;
            }; });
        } catch (e) {}
    }

    /** Restore the native Zotero_Tabs methods this window's tracing wrappers
     *  replaced. Called from destroy() for every main window so a plugin
     *  disable leaves NO Weavero code on the tab-lifecycle hot paths. */
    _wvUnwireRestoreTracing(win: any) {
        try {
            const Z = win && win.Zotero_Tabs;
            if (!Z) return;
            for (const m of ["restoreState", "close", "markAsLoaded", "select"]) wvUnwrap(Z, m, "trace");
            wvUnwrap(Z, "restoreState", "spawn");
            wvLoadsUnwire(win);
            wvPaneOwnUnwire(win);
            delete win._wvPaneRestoreHeld;
            // Legacy keys from builds before the layered helper.
            if (Z._wvOrigRestoreState) { Z.restoreState = Z._wvOrigRestoreState; delete Z._wvOrigRestoreState; }
            if (Z._wvOrigClose) { Z.close = Z._wvOrigClose; delete Z._wvOrigClose; }
            if (Z._wvOrigMarkAsLoaded) { Z.markAsLoaded = Z._wvOrigMarkAsLoaded; delete Z._wvOrigMarkAsLoaded; }
            if (Z._wvOrigSelect) { Z.select = Z._wvOrigSelect; delete Z._wvOrigSelect; }
            delete Z._wvRestoreTraceWired;
        } catch (e) {}
    }

    /** Zotero.Notes.open hardcodes `Zotero.getMainWindow()` (the most recently
     *  focused main window) — with MULTIPLE main windows, loading a note tab
     *  that lives in another window makes `document.getElementById(tabID)`
     *  return null there, the load hook rejects silently, and the tab sticks
     *  at "note-loading" forever (upstream zotero/xpcom/data/notes.js:49; hit
     *  repeatedly in the restart protocol). Wrap: resolve the tab's OWNING
     *  window and point getMainWindow at it for the duration of the call. */
    /** Run `fn` with `Zotero.getMainWindow()` answering `owner` -- the
     *  multi-window patch for Notes.open / Reader.open, whose upstream code
     *  hard-codes the focused window. RE-ENTRANT: the real function is kept
     *  ONCE on the Zotero global and restored only when the outermost call
     *  ends. Each wrapper used to save "the current getMainWindow" and
     *  restore it in its own finally, so two overlapping loads (A then B)
     *  left A's lambda installed for good once A finished first --
     *  Zotero-wide getMainWindow() then returned window A for the session,
     *  even after A closed (survey 2026-10-06). */
    async _wvWithMainWindow(owner: any, fn: () => any) {
        const Z: any = Zotero as any;
        if (!Z._wvGMWStack) { Z._wvGMWStack = []; Z._wvGMWOrig = Z.getMainWindow; }
        const stack: any[] = Z._wvGMWStack;
        const token = { owner };
        stack.push(token);
        // The most recently entered owner answers; when it leaves, the one
        // still loading underneath takes over again. A closed owner never does:
        // a load whose window closes under it may never end, and until it did
        // every caller in the session was handed that dead window (2026-11-07).
        Z.getMainWindow = () => {
            for (let i = stack.length - 1; i >= 0; i--) {
                try { if (!stack[i].owner.closed) return stack[i].owner; } catch (e) {}
            }
            return Z._wvGMWOrig.call(Z);
        };
        try { return await fn(); }
        finally {
            const i = stack.indexOf(token);
            if (i !== -1) stack.splice(i, 1);
            if (!stack.length) {
                Z.getMainWindow = Z._wvGMWOrig;
                delete Z._wvGMWOrig;
                delete Z._wvGMWStack;
            }
        }
    }

    /** Peel one Weavero-wrapped member of a long-lived Zotero singleton
     *  (Zotero.Notes / Zotero.Reader) back to the native function and drop
     *  every stamp on it. Those members are OWN properties of the singletons
     *  (no prototype fallback), so the peel is a restore from the saved
     *  original, not a `delete`. Several layers may be stacked (each saves the
     *  function it wrapped under its own key); the native is the INNERMOST
     *  saved original, so `origKeys` lists keys innermost first. A layer that
     *  keeps its original only in a closure (the startup hold on Reader.open)
     *  comes off with the rest. Used by destroy() and by every foreign-stamp
     *  re-wire. Guard: test/wire-stamps.spec.js. */
    _wvSingletonPeel(host: any, member: string, origKeys: string[], stampKeys: string[]) {
        if (!host) return;
        let native: any = null;
        for (const k of origKeys) { if (typeof host[k] === "function") { native = host[k]; break; } }
        if (native) host[member] = native;
        for (const k of origKeys.concat(stampKeys)) { try { delete host[k]; } catch (_) {} }
    }

    /** Notes.open / Reader.open: multi-window wrapper (`_wvMwOrigOpen`, below,
     *  applied first), the startup hold (closure, Reader only), and the
     *  deck-window / hosted-tab wrapper (`_wvOrigOpen`, index.ts init, on top). */
    _wvOpenPatchPeel(host: any) {
        this._wvSingletonPeel(host, "open", ["_wvMwOrigOpen", "_wvOrigOpen"],
            ["_wvOpenPatched", "_wvOpenPatchedV", "_wvOpenWired", "_wvHoldWrapped"]);
    }

    /** Reader.getWindowStates: quit-time takeover (`_wvGWSOrig`, applied
     *  first) and the dead-reader purge (`_wvOrigGetWindowStates`, index.ts). */
    _wvReaderGWSPeel(R: any) {
        this._wvSingletonPeel(R, "getWindowStates", ["_wvGWSOrig", "_wvOrigGetWindowStates"],
            ["_wvGWSPatchVer", "_wvGWSWired"]);
    }

    /** Reader.getByTabID: the own-prop tabID fallback (reader.ts). */
    _wvReaderLookupPeel(R: any) {
        this._wvSingletonPeel(R, "getByTabID", ["_wvOrigGetByTabID"], ["_wvLookupVer"]);
        if (R === Zotero.Reader) wvReaderCloseUnwire();
    }

    _wvPatchNotesOpenForMultiWindow() {
        // Stamped with _wvWireTag() (build + instance), never a boolean and
        // never a hand-bumped constant (src-ts.md wire-stamp rule): the old
        // `_wvOpenPatched` boolean survived destroy() while the wrapper itself
        // was unpeeled, so after a plugin reload the patch refused to
        // re-install and every wrapper change shipped between reloads silently
        // never activated (2026-07-28); the `WV_OPEN_PATCH_V = 2` constant that
        // replaced it needed remembering on every change (survey 2026-10-06).
        // A foreign stamp is a dead instance's wrapper chain: peel it to the
        // native (both layers) and re-wrap. destroy() peels the same way.
        // Guard: test/wire-stamps.spec.js.
        const tag = (this as any)._wvWireTag();
        // The two hosts are independent: a Notes block already stamped must
        // not skip the Reader block (the guard spec re-runs this per host).
        try {
            const N: any = (Zotero as any).Notes;
            if (!N || typeof N.open !== "function" || N._wvOpenPatchedV === tag) throw null;
            if (N._wvOpenPatchedV !== undefined || N._wvMwOrigOpen || N._wvOrigOpen) this._wvOpenPatchPeel(N);
            const orig = N.open;
            N._wvMwOrigOpen = orig;
            N.open = async function (_itemID: any, _location: any, opts: any) {
                // STALE-INSTANCE GUARD: a freshly-closed note tab's EditorInstance
                // can still be registered when a caller reopens the same item --
                // Better Notes' enable rebuilds every note tab close→reopen, and
                // the editor teardown lags the tab's removal from _tabs. Upstream
                // Notes.open then takes the `editorInstance` branch and calls
                // Zotero_Tabs.select(<dead tabID>), which throws at parseTabType
                // and ABORTS the open -- the note tab is simply lost (BN-compat
                // protocol §4 caught loaded note tabs vanishing on BN enable,
                // 2026-07-28). Unregister any tab-mode instance for this item
                // whose tab no longer exists in ANY main window before
                // delegating. unregisterEditorInstance directly, NOT uninit():
                // uninit touches the closed tab's dead iframe (removeEventListener
                // / saveSync) and throws BEFORE reaching its own unregister call,
                // leaving the instance registered (verified live).
                try {
                    const stale = (N._editorInstances || []).filter((r: any) => {
                        try {
                            if (!r || r.itemID !== _itemID || r.viewMode !== "tab" || !r.tabID) return false;
                            for (const w of Zotero.getMainWindows()) {
                                const Zt = (w as any).Zotero_Tabs;
                                if (Zt && Zt._tabs && Zt._tabs.some((t: any) => t.id === r.tabID)) return false;
                            }
                            return true;
                        } catch (e) { return false; }
                    });
                    for (const r of stale) { try { await N.unregisterEditorInstance(r); } catch (e) {} }
                    // A note window, or a reader window with the note, closed just now: its editor saves, then leaves the list
                    // in a transaction after the window's unload. Found before that, it was focused and no window came
                    // (Zotero 10, 2026-12-29). Its save goes first, so it is waited for, 3 s at most.
                    // Guard: test/note-window-reopen.spec.js.
                    if ((opts && opts.openInWindow) || !Zotero.getMainWindow()) {
                        const leaving = () => ((N._editorInstances || []) as Array<{ itemID?: number; viewMode?: string; _popup?: unknown } | null>)
                            .filter((r) => !!r && r.itemID === _itemID && r.viewMode === "window" && !!r._popup && (winOf(r._popup) || { closed: true }).closed);
                        for (const t0 = Date.now(); leaving().length && Date.now() - t0 < 3000;) await wvSleep(50);
                        for (const r of leaving()) await N.unregisterEditorInstance(r);
                    }
                } catch (e) {}
                let owner: any = null;
                try {
                    const tabID = opts && opts.tabID;
                    if (tabID) {
                        for (const w of Zotero.getMainWindows()) {
                            const Zt = (w as any).Zotero_Tabs;
                            if (Zt && Zt._tabs && Zt._tabs.some((t: any) => t.id === tabID)) { owner = w; break; }
                        }
                    }
                } catch (e) {}
                const zAny: any = Zotero;
                if (!owner || owner === zAny.getMainWindow()) return orig.apply(this, arguments);
                // Zotero's open takes the window itself there (zotero#6035).
                if (wvNativeWindows()) return orig.call(this, _itemID, _location, Object.assign({}, opts, { window: owner }));
                // Temporary, restored when the outermost overlapping load ends
                // (_wvWithMainWindow); other getMainWindow callers in this
                // narrow window get the owning window — harmless for the rare
                // mid-load overlap, and strictly better than a wedged tab.
                const lp: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                const args = arguments;
                if (!lp || !lp._wvWithMainWindow) return orig.apply(this, args);
                return lp._wvWithMainWindow(owner, () => orig.apply(this, args));
            };
            N._wvOpenPatchedV = tag;
        } catch (e) { if (e) Zotero.debug("[Weavero] _wvPatchNotesOpenForMultiWindow err: " + e); }
        // Zotero.Reader.open has the IDENTICAL hardcoded-getMainWindow flaw
        // (xpcom/reader.js): loading a reader tab that lives in a background
        // main window resolves the tab container in the focused window → the
        // load hook dies silently and the tab wedges at "reader-loading"
        // (validated live via the deferred-load idle warmer). Same fix.
        try {
            const R: any = (Zotero as any).Reader;
            if (!R || typeof R.open !== "function" || R._wvOpenPatchedV === tag) return;
            if (R._wvOpenPatchedV !== undefined || R._wvMwOrigOpen || R._wvOrigOpen) this._wvOpenPatchPeel(R);
            const origR: typeof R = wvOpenSplitAfter(R.open);
            R._wvMwOrigOpen = R.open;
            R.open = async function (_itemID: any, _location: any, opts: any) {
                let owner: any = null;
                try {
                    const tabID = opts && opts.tabID;
                    if (tabID) {
                        for (const w of Zotero.getMainWindows()) {
                            const Zt = (w as any).Zotero_Tabs;
                            if (Zt && Zt._tabs && Zt._tabs.some((t: any) => t.id === tabID)) { owner = w; break; }
                        }
                    }
                } catch (e) {}
                const zAny: any = Zotero;
                if (!owner || owner === zAny.getMainWindow()) return wvReaderOpened(origR.apply(this, arguments), _location);
                if (wvNativeWindows()) return wvReaderOpened(origR.call(this, _itemID, _location, Object.assign({}, opts, { window: owner })), _location);
                const lp: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                const args = arguments;
                if (!lp || !lp._wvWithMainWindow) return wvReaderOpened(origR.apply(this, args), _location);
                return wvReaderOpened(lp._wvWithMainWindow(owner, () => origR.apply(this, args)), _location);
            };
            R._wvOpenPatchedV = tag;
        } catch (e) { Zotero.debug("[Weavero] Reader.open multi-window patch err: " + e); }
    }

    /** FOCUSED-TAB-FIRST content loading: a reader WINDOW cannot open without
     *  rendering its native PDF, so every reopening reader window competes
     *  with the focused window's own tab for CPU. Wrap `Zotero.Reader.open`
     *  during startup: `openInWindow` calls (Zotero's own reopen loop AND
     *  Weavero's preemptive one) queue until the focused window's tab has
     *  loaded — except a window the USER was focused in, which opens
     *  immediately. Released by the shepherd (focused tab loaded / nothing to
     *  load), the guard lift, or an 8 s backstop. */
    _wvHoldReaderWindowOpens() {
        try {
            const R: any = (Zotero as any).Reader;
            const tag = (this as any)._wvWireTag();
            if (!R || typeof R.open !== "function" || R._wvHoldWrapped === tag) return;
            // BOOT-ONLY: the hold gives the focused tab a head start over the
            // reader windows Zotero reopens at startup. A hot reload / enable /
            // upgrade restores nothing, and a re-installed hold would queue
            // the user's own "open in new window" for up to 10 s -- which the
            // boolean stamp that survived destroy() used to prevent by
            // accident (survey 2026-10-06; same APP_STARTUP=1 convention as
            // the session repair; undefined = old bootstrap shim). The open
            // peel (_wvOpenPatchPeel) drops the wrapper with the other layers.
            if (!this._wvAtZoteroStart()) return;
            this._wvReaderOpenQueue = [];
            this._wvReaderOpenHold = true;
            const orig = R.open;
            R.open = function (itemID: any, _location: any, opts: any) {
                try {
                    const lp: any = wvLivePlugin();   // gone -> pure native below
                    if (lp && lp._wvReaderOpenHold && opts && opts.openInWindow) {
                        const f = lp._wvBootFocusedEntry;
                        const isFocusedReader = !!(f && f.kind === "reader" && f.itemID === itemID);
                        if (!isFocusedReader) {
                            lp._wvTrace("hold: queued reader-window open for item " + itemID);
                            const args = arguments;
                            const ctx = this;
                            // Cap the hold at 1.5 s FROM THE FIRST QUEUED OPEN:
                            // a short head start for the focused tab, then the
                            // windows come up regardless (the full-load wait
                            // bought ~0.5-1 s but delayed windows by ~2 s).
                            if (!lp._wvReaderOpenCapArmed) {
                                lp._wvReaderOpenCapArmed = true;
                                try {
                                    wvTimeout(
                                        () => { try { lp._wvReleaseReaderOpens("1.5s cap"); } catch (e) {} }, 1500);
                                } catch (e) {}
                            }
                            return new Promise((resolve) => lp._wvReaderOpenQueue.push(() => resolve(orig.apply(ctx, args))));
                        }
                    }
                } catch (e) {}
                return orig.apply(this, arguments);
            };
            R._wvHoldWrapped = tag;
            // Hard backstop from install — the hold must never outlive startup
            // (the 1.5 s cap arms on the first queued open; see the wrap).
            wvTimeout(
                () => { try { this._wvReleaseReaderOpens("timeout backstop"); } catch (e) {} }, 10000);
        } catch (e) { Zotero.debug("[Weavero] _wvHoldReaderWindowOpens err: " + e); }
    }

    _wvReleaseReaderOpens(reason: string) {
        try {
            if (!this._wvReaderOpenHold) return;
            this._wvReaderOpenHold = false;
            const q = this._wvReaderOpenQueue || [];
            this._wvReaderOpenQueue = [];
            if (q.length) this._wvTrace("hold released (" + reason + "): opening " + q.length + " reader window(s)");
            for (const run of q) { try { run(); } catch (e) {} }
        } catch (e) {}
    }

    /** DEFERRED tab activation for BACKGROUND windows: restoring a window's
     *  saved selection immediately starts loading its content (PDF render),
     *  so N windows restore = N simultaneous loads competing with the one the
     *  user is actually looking at. Instead the background window keeps its
     *  library tab; the saved selection fires on the window's first `activate`
     *  (the user looks at it) — or from the post-settle idle loader. */
    _wvDeferSelect(win: any, itemID: any, index?: any) {
        try {
            if (!win || itemID == null) return;
            win._wvDeferredSelectItemID = itemID;
            // Which COPY: with the same item open twice, the first tab of that
            // item is not necessarily the one that was selected. The saved
            // position wins when the tab there still holds the item
            // (2026-09-16, duplicates matrix).
            win._wvDeferredSelectIndex = (typeof index === "number" && index >= 0) ? index : null;
            // Re-arm cleanly: the previous listener was {once} and may have fired.
            if (win._wvDeferredSelectFire) { try { win.removeEventListener("activate", win._wvDeferredSelectFire); } catch (e) {} }
            const self = this;
            const fire = () => {
                try {
                    const iid = win._wvDeferredSelectItemID;
                    if (iid == null) return;
                    win._wvDeferredSelectItemID = null;
                    const Z = win.Zotero_Tabs;
                    const di = win._wvDeferredSelectIndex;
                    const atIndex = (di != null && Z && Z._tabs[di] && Z._tabs[di].data && Z._tabs[di].data.itemID === iid) ? Z._tabs[di] : null;
                    const t = atIndex || (Z && Z._tabs.find((x: any) => x.data && x.data.itemID === iid));
                    if (t && Z.selectedID !== t.id) {
                        Z.select(t.id);
                        self._wvTrace("deferred select: loading " + t.type + " in " + wvTraceWin(win) + (atIndex ? " (by position " + di + ")" : ""));
                    }
                } catch (e) {}
            };
            win._wvDeferredSelectFire = fire;
            win.addEventListener("activate", fire, { once: true });
        } catch (e) {}
    }

    /** Post-settle idle loader — READER windows only. Main-window deferred
     *  selections CANNOT be warmed in the background: Zotero's ReaderTab
     *  constructor resolves its tab container via
     *  `Services.wm.getMostRecentWindow('navigator:browser')` (not even
     *  getMainWindow), so loading a tab in a non-focused main window throws
     *  `_tabContainer is null` and wedges at `reader-loading` (validated
     *  live; upstream-reportable). Those load on the window's first activate
     *  — which is both correct-by-construction and exactly "when the user
     *  looks at it". Reader-window deferred tabs use Weavero's own mount
     *  machinery (window-correct), so warming them here is safe. */
    _wvIdleLoadDeferred() {
        try {
            const targets: any[] = [];
            try {
                const en = Services.wm.getEnumerator("zotero:reader");
                while (en.hasMoreElements()) {
                    const w: any = en.getNext();
                    if (w._wvWTDeferredFire && w._wvWTDeferredActiveId != null) targets.push({ fire: w._wvWTDeferredFire, win: w });
                }
            } catch (e) {}
            if (!targets.length) return;
            this._wvTrace("idle loader: warming " + targets.length + " deferred reader-window tab(s) in the background");
            const setT = wvTimeout;
            let i = 0;
            const next = () => {
                // Each background load can make its reader window steal focus
                // (its init calls _iframeWindow.focus()) — and the warmer can
                // outlive the bg-restore hold, so a late raise STUCK ("a
                // window coming to the front after a long time", 2026-07-04).
                // Extend the hold per load; the per-window activate hooks
                // persist and revive with the flag. Assert the focused window
                // once all warming is done.
                try { (this as any)._wvBgRestoreStart({ holdMs: 20000 }); } catch (e) {}
                if (i >= targets.length) {
                    try { setT(() => { try { (this as any)._wvRestoreFocusedWindow(); } catch (e) {} }, 3000); } catch (e) {}
                    return;
                }
                const t = targets[i++];
                // PER-WINDOW self-raise mark: this load may raise ITS window
                // (reader init calls _iframeWindow.focus()). A global mark
                // covered nearly the whole startup (loads are sequential),
                // so every unevidenced user switch got fought ("I cannot
                // switch window anymore during startup", 2026-07-13).
                try { t.win._wvBgExpectStealUntil = Date.now() + 6000; } catch (e) {}
                try { t.fire(); } catch (e) {}
                setT(next, 2500);
            };
            next();
        } catch (e) {}
    }

    /** FOCUSED-FIRST restore: keep the user's quit-time window on top while
     *  the rest of the workspace assembles in the background. Every window
     *  opened during restore steals OS focus (`openMainWindow`, `Reader.open`
     *  with openInWindow); this shepherd re-asserts the target whenever focus
     *  lands on a DIFFERENT Zotero window — and never pulls focus back from
     *  another application. Polls until the group guard lifts. */
    /** The window the user was in at quit (from the store's `focused`
     *  descriptor) — resolved against the CURRENT window set, so it only
     *  returns once that window has actually been restored. Shared by the
     *  focus shepherd (poll backstop) and the background-restore observer. */
    /** Milliseconds since the OS last saw real user input (mouse/keyboard,
     *  anywhere) — Gecko's user-idle service, cross-platform. Infinity on
     *  failure. */
    _wvUserIdleMs(): number {
        try {
            const svc = Cc["@mozilla.org/widget/useridleservice;1"]
                .getService(Ci.nsIUserIdleService);
            return svc.idleTime;
        } catch (e) { return Infinity; }
    }

    /** True when the OS saw real user input within the last `ms`. */
    _wvUserRecentlyActive(ms: number): boolean {
        return this._wvUserIdleMs() < ms;
    }

    _wvRestoreFindTargetWin() {
        // A window the USER claimed during the restore (click / Alt-Tab /
        // taskbar switch) trumps the quit-time descriptor everywhere —
        // every re-assert funnels through here or checks it explicitly
        // ("that window should become the one always in focus",
        // 2026-07-13).
        try {
            const chosen = (this as any)._wvBgUserChosenWin;
            if (chosen && !chosen.closed) return chosen;
        } catch (e) {}
        const f = (this as any)._wvBootFocusedEntry;
        if (!f || !f.kind) return null;
        try {
            if (f.kind === "anchor") return (this as any)._wvAnchorWindow() || null;
            if (f.kind === "main-dev") return (Zotero.getMainWindows() || []).find((w: any) => w._wvManagedWindow && (f.wvWinId == null || w._wvWindowId === f.wvWinId)) || null;
            if (f.kind === "reader") {
                const en = Services.wm.getEnumerator("zotero:reader");
                while (en.hasMoreElements()) {
                    const w: any = en.getNext();
                    const st = w._wvWT;
                    if (st && st.tabs && st.tabs.some((t: any) => t.itemID === f.itemID)) return w;
                }
            }
        } catch (e) {}
        return null;
    }

    /** BACKGROUND RESTORE (Windows-only): while the startup restore is in
     *  flight, any focus a Zotero window OPENING steals is handed straight
     *  back to the quit-time target window from the new window's own
     *  `activate` event -- event-driven, the 700ms shepherd poll stays only
     *  as a backstop -- so the workspace assembles behind the window the user
     *  is reading ("windows coming back on top several times during
     *  restart", 2026-07-04). Gecko alone, no native call (MJT 2026-12-02,
     *  "Drop the slide only"): until then each new window was also slid under
     *  the target without activation (user32 SetWindowPos), and the user's
     *  switches were read from the OS input state (GetAsyncKeyState,
     *  GetCursorPos, GetSystemMetrics) -- native calls, which the Zotero
     *  Plugins Atlas grades "Loads native code". Without the slide a new window can
     *  show in front for a moment before the target is raised again; the
     *  user's switches are read from Gecko's own events on Zotero's windows
     *  (a press, Alt or the Windows key held), so a switch Gecko sees nothing
     *  of, onto a window still raising itself, is taken back once: a taskbar
     *  click, a press on a reader window's native title bar, Alt+Tab, Win+number
     *  or the Start menu from another application. Hand check:
     *  docs/real-input-testing.md "Tabs and windows". Windows-only as before:
     *  the guard was built and measured there; the shepherd covers the rest.
     *  `opts.anyOs` is for specs only (no caller in src passes it): it starts
     *  the guard off Windows, so the claim plumbing -- Gecko events, nothing
     *  Windows-specific -- runs on the Linux jobs too.
     *  Guards: test/native-calls.spec.js (no native code in the bundle),
     *  test/bg-restore-guard.spec.js. */
    _wvBgRestoreStart(opts?: any) {
        try {
            if (wvNativeWindows()) return;
            // Enable-path reuse: a mid-session plugin enable restores the
            // disable-closed windows with NO startup restore guard held, so
            // the lifetime falls back to a fixed hold; the refocus target is
            // the window the user is in NOW, not the quit-time descriptor.
            // State lives on the INSTANCE so a second call while the observer
            // is already running EXTENDS it (the startup chain's no-opts call
            // races the enable path's opts call — a no-op return left the
            // enable restore unprotected after the first 700ms tick).
            if (opts && opts.holdMs) {
                const until = Date.now() + opts.holdMs;
                if (!((this as any)._wvBgRestoreHoldUntil > until)) (this as any)._wvBgRestoreHoldUntil = until;
            }
            if (opts && opts.targetWin) (this as any)._wvBgRestoreTargetWin = opts.targetWin;
            if ((this as any)._wvBgRestoreOn) return;
            if (Services.appinfo.OS !== "WINNT" && !(opts && opts.anyOs)) return;
            // No startup restore guard (mid-session enable/reload) and no
            // explicit hold → default one. Without it the loop's first 700ms
            // tick tore the observer down before the enable path's window
            // spawns (~1-2s in), whatever the init ordering happened to be.
            if (!(this as any)._wvTabGroupRestoreGuard && !((this as any)._wvBgRestoreHoldUntil > Date.now())) {
                (this as any)._wvBgRestoreHoldUntil = Date.now() + 20000;
            }
            (this as any)._wvBgRestoreOn = true;
            const self = this;
            // Fresh restore cycle → no user claim yet.
            (this as any)._wvBgUserChosenWin = null;
            (this as any)._wvBgPress = null;
            const resolveTarget = () => {
                try {
                    const chosen = (self as any)._wvBgUserChosenWin;
                    if (chosen && !chosen.closed) return chosen;
                } catch (e) {}
                try {
                    const tw = (self as any)._wvBgRestoreTargetWin;
                    if (tw && !tw.closed) return tw;
                } catch (e) {}
                return self._wvRestoreFindTargetWin();
            };
            // The modifier keys the user holds, from Gecko's key events on
            // Zotero's windows (the claim listeners below): Alt+Tab and
            // Win+number start in the window that has the focus, and that is
            // a Zotero window while the restore runs. The release may never
            // reach Zotero (the switch takes the focus first), so a key down
            // counts for KEY_HELD_MS at most and is used up by the switch it
            // explains. Two limits, from Gecko seeing keys only in Zotero's
            // windows: a key pressed in ANOTHER application (Alt+Tab, Win+number
            // or the Start menu from a browser onto a window still raising
            // itself) is never seen, so that switch is taken back once; and a
            // Windows-key chord whose release goes elsewhere (Win+Shift+S, Win+V,
            // Start opened and closed) leaves the key counted, so a window that
            // raises itself within KEY_HELD_MS once Zotero is in front again is
            // taken for the user's pick. Not tightened by forgetting the key when
            // Zotero loses the focus: the Alt+Tab switcher may itself take the
            // foreground while Alt is held, which would lose the real Alt+Tab
            // (unmeasured; hand check docs/real-input-testing.md).
            const KEY_HELD_MS = 8000;
            const keysDown = { alt: 0, os: 0 };
            // "Is this one of ours?" — with a pre-parse grace: at
            // `domwindowopened` (and often at the FIRST activate) the XUL
            // document hasn't parsed yet, so windowtype is empty. During the
            // restore hold, an unidentified window is treated as ours — the
            // only windows opening then ARE the restore's.
            const isZoteroWin = (w: any, allowUnknown?: boolean) => {
                try {
                    const t = wvWinType(w);
                    if (!t) return !!allowUnknown;
                    return t === "navigator:browser" || t === "zotero:reader";
                } catch (e) { return false; }
            };
            // Hook a window the moment it EXISTS: the first activation fires
            // BEFORE `load` completes, so a load-time hook let every new
            // window flash to the front once (the residual "very short jump",
            // caught by the activation trace at +1969ms/+3521ms, 2026-07-04).
            const hook = (w: any) => {
                try {
                    if (w._wvBgHooked) return;
                    w._wvBgHooked = true;
                    // Self-raise mark: a window OPENING during the restore
                    // activates programmatically — its activations within
                    // this grace are ours to fight, without needing the
                    // whole-startup guard that blocked user switches.
                    (w as any)._wvBgOpenGrace = Date.now() + 4000;
                    // CLOAKING RETIRED: Gecko pauses the
                    // compositor for cloaked windows, so reveals could show a
                    // blank white surface; combined with the taskbar-button
                    // and z-order fallout it cost more than the blink it hid —
                    // which the user traced to in-window tab-group churn
                    // anyway (2026-07-04).
                    // NOACTIVATE RETIRED: it also blocked USER clicks — and a
                    // click on the reader's PDF lands inside its iframe, which
                    // the chrome mousedown claim never sees, so the reader
                    // window was unfocusable during startup (2026-07-04).
                    // Windows now activate natively; the activate hook below
                    // tells the user's switches from programmatic raises and
                    // reverts only the latter.
                    // Armed: a restore window, whose own raises are fought. A
                    // marker for specs only: nothing in src reads it.
                    (w as any)._wvBgArmed = true;
                    try { (self as any)._wvTrace("bg-restore: window armed at open"); } catch (e2) {}
                    wireClaim(w);
                } catch (e) {}
            };
            // Positive EVIDENCE that an activation was the user switching
            // windows — "any recent input" (the old detector) is useless at
            // boot: the user JUST launched/clicked something, so every
            // programmatic raise coincides with recent input and got falsely
            // claimed (trace 2026-07-13: claims at +1223ms and +2483ms, the
            // second on a still-loading reader window with an empty title;
            // the re-asserts then dutifully focused the wrong window).
            // Returns a reason string (for the trace) or null. From Gecko's
            // key events only (keysDown above): a press is seen by the claim
            // listeners when it reaches the window -- after its activation, so
            // the claim then takes the window back. Gone with the native calls
            // (2026-12-02): the OS button state at the activation itself, and
            // the cursor on the taskbar (a taskbar click shows nothing to
            // Gecko).
            const userSwitchEvidence = (): string | null => {
                try {
                    const now = Date.now();
                    if (keysDown.alt && now - keysDown.alt < KEY_HELD_MS) { keysDown.alt = 0; return "alt-held"; }   // Alt+Tab
                    if (keysDown.os && now - keysDown.os < KEY_HELD_MS) { keysDown.os = 0; return "win-held"; }     // Win+number
                } catch (e) {}
                return null;
            };
            // A property so a spec can stand in for a key held when the window
            // activated (a spec cannot press a real key).
            (self as any)._wvBgSwitchEvidence = userSwitchEvidence;
            // The click in progress: while its button is down, another window
            // activating cannot be the user's, whatever that window's marks.
            // Both lost clicks on the 10-window restart, 2026-11-05: the click
            // claimed by mousedown, then ~20 ms later a loading window took the
            // claim as mouse-button-held. Ended by the release; capped, because
            // the window that activated can swallow it.
            const BG_PRESS_MS = 1000;
            const BG_PRESS_TYPES = ["pointerdown", "mousedown", "draggableregionleftmousedown"];
            const BG_RELEASE_TYPES = ["pointerup", "mouseup"];
            const pressElsewhere = (w: any) => {
                const press = (self as any)._wvBgPress;
                return !!press && press.win !== w && !press.win.closed && Date.now() < press.until;
            };
            const claim = (w: any, how: string) => {
                (w as any)._wvBgUserClaimed = true;
                (self as any)._wvBgUserChosenWin = w;
                try {
                    (self as any)._wvTrace("bg-restore: user claimed " + wvTraceWin(w) + " (" + how + ") — redirect target");
                } catch (e) {}
            };
            // Claim listeners — wired on windows opened DURING the restore
            // (via hook) AND on every pre-existing window (below): the anchor
            // was never hooked, so switching TO it registered no claim and
            // the final asserts snapped focus away again (2026-07-13).
            // Keyed, instance-tagged, BOOT-ONLY (the "boot:" prefix: a reload
            // does not re-wire them) and removed when the hold ends (tick
            // below) -- until 2026-10-12 they stayed for the whole session and
            // every click on these windows still ran reveal + focus, after a
            // reload through the dead instance's closures (wiring slice 3).
            const claimWins = new Set<any>();
            const tag = (self as any)._wvWireTag();
            const wireClaim = (w: any) => {
                try {
                    claimWins.add(w);
                    // The user clicking the window overrides everything —
                    // PERMANENTLY for this window (the claim flag disarms the
                    // activate hook below; the old {once} listener revealed the
                    // window but the hook then fought the very focus it granted,
                    // so windows were unclickable during the restore, 2026-07-04).
                    // A press arrives AFTER the activation it caused (the
                    // activate hook may already have handed the focus back to
                    // the target): the press takes the window back. Three
                    // events, as no one of them sees every press: `pointerdown`
                    // (a press on a reader's page: the reader cancels it, so no
                    // mousedown follows -- src-ts-core.md, THE READER CANCELS
                    // PRESSES; a content browser's events reach its chrome
                    // window's capture listeners), `mousedown` (chrome), and
                    // the chrome-only `draggableregionleftmousedown` (a press on
                    // a title bar Zotero DRAWS or the tab strip, which the OS
                    // takes: nsWindow.cpp, src-ts-dom.md WINDOW GEOMETRY -- the
                    // main window's, titlebar.js `customtitlebar`; a reader
                    // window's only with Weavero's "Hide title bar", off by
                    // default). A NATIVE title bar (a reader window's by
                    // default) is outside the page: no event at all on Zotero 10
                    // (Firefox 140's WM_NCLBUTTONDOWN fires it only when its own
                    // ClientMarginHitTestPoint answers HTCAPTION, which it does for
                    // a drawn drag area, not for a native caption -- nsWindow.cpp
                    // esr140, read 2026-12-02, unmeasured), so such a
                    // press on a window still raising itself is taken back
                    // once; a second press after its grace, or one inside the
                    // page, sticks.
                    // A press inside an open popup claims, but does not raise
                    // the window: raising one that is not in front closes its
                    // popups on Windows, before the press reaches its target
                    // (the Add popup's tree, 2026-12-26).
                    const press = (how: string, e: Event) => {
                        try {
                            // Set on the LIVE instance (an event in dispatch can outlive us).
                            const lp: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                            if (lp && lp._wvBgRestoreOn) {
                                const first = lp._wvBgUserChosenWin !== w;
                                (w as any)._wvBgUserClaimed = true;
                                lp._wvBgUserChosenWin = w;
                                lp._wvBgPress = { win: w, until: Date.now() + BG_PRESS_MS };
                                if (first) try { lp._wvTrace("bg-restore: user claimed " + wvTraceWin(w) + " (" + how + ") — redirect target"); } catch (e3) {}
                            }
                            if (!wvInPopup(e.target)) w.focus();
                        } catch (e2) {}
                    };
                    const release = () => {
                        try {
                            const lp: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                            if (lp && lp._wvBgPress && lp._wvBgPress.win === w) lp._wvBgPress = null;
                        } catch (e2) {}
                    };
                    for (const type of BG_PRESS_TYPES) wvListen(w, "boot:bgClaim:" + type, type, (e: Event) => press(type, e), { capture: true }, tag);
                    for (const type of BG_RELEASE_TYPES) wvListen(w, "boot:bgClaim:" + type, type, release, { capture: true }, tag);
                    // Alt / the Windows key going down in a Zotero window, for
                    // userSwitchEvidence; its release, when Zotero sees it.
                    // "Meta" is the Windows key on Firefox 118 and later,
                    // "OS" before.
                    const keyOf = (e: KeyboardEvent) => e.key === "Alt" ? "alt" : (e.key === "Meta" || e.key === "OS") ? "os" : null;
                    wvListen(w, "boot:bgClaim:keydown", "keydown", (e: KeyboardEvent) => {
                        try { const k = keyOf(e); if (k) keysDown[k] = Date.now(); } catch (e2) {}
                    }, { capture: true }, tag);
                    wvListen(w, "boot:bgClaim:keyup", "keyup", (e: KeyboardEvent) => {
                        try { const k = keyOf(e); if (k) keysDown[k] = 0; } catch (e2) {}
                    }, { capture: true }, tag);
                    wvListen(w, "boot:bgClaim:activate", "activate", () => {
                        try {
                            // Stale-closure guard: hooks survive plugin reloads
                            // (they're anonymous listeners), and a stuck flag on
                            // a dead instance turned every USER click on these
                            // windows into a "steal" that got pushed back down
                            // ("I cannot access the other windows", 2026-07-04).
                            const liveP = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                            if (liveP !== self) return;
                            if (!(self as any)._wvBgRestoreOn) return;
                            if ((w as any)._wvBgUserClaimed) return;   // the user chose this window
                            const title = wvTraceWin(w);
                            // The intended target activating is neither a claim
                            // nor a steal — it's the restore working.
                            if (w === resolveTarget()) {
                                try { (self as any)._wvTrace("bg-restore: target " + title + " activated (ok)"); } catch (e3) {}
                                return;
                            }
                            const pressed = pressElsewhere(w);
                            const evidence = pressed ? null : (self as any)._wvBgSwitchEvidence();
                            const idle = Math.round(self._wvUserIdleMs());
                            if (evidence) {
                                claim(w, evidence + " idle=" + idle + "ms");
                                return;
                            }
                            // Fight ONLY activations we can attribute to our
                            // own raises — each marked on the specific window:
                            // open grace (a restoring window's first
                            // activations) and the load mark (the warm loader,
                            // _wvBgMarkReaderLoad). Everything
                            // else is the user: Alt+Tab commits on RELEASING
                            // Alt and a taskbar click's button is long up by
                            // activation time, so requiring positive user
                            // evidence blocked real switches ("I cannot switch
                            // window anymore during startup", 2026-07-13).
                            const now = Date.now();
                            const openGrace = now < ((w as any)._wvBgOpenGrace || 0);
                            const loadMark = now < ((w as any)._wvBgExpectStealUntil || 0);
                            if (!openGrace && !loadMark && !pressed) {
                                claim(w, "unmarked activation, idle=" + idle + "ms");
                                return;
                            }
                            if (!isZoteroWin(w, true)) return;
                            const t2 = resolveTarget();
                            if (t2 && t2 !== w) {
                                t2.focus();
                                try {
                                    (self as any)._wvTrace("bg-restore: "
                                        + (wvWinType(w) || "pre-parse")
                                        + " '" + title + "' stole activation (idle=" + idle
                                        + "ms openGrace=" + openGrace + " loadMark=" + loadMark
                                        + " press=" + pressed + ") — refocused the target");
                                } catch (e2) {}
                            }
                        } catch (e) {}
                    }, false, tag);
                } catch (e) {}
            };
            const settle = (w: any) => {
                try {
                    if (!(self as any)._wvBgRestoreOn || !isZoteroWin(w)) return;
                    // Post-load init can still raise the window — refresh its
                    // self-raise grace briefly.
                    try { (w as any)._wvBgOpenGrace = Math.max((w as any)._wvBgOpenGrace || 0, Date.now() + 2500); } catch (e2) {}
                    const target = resolveTarget();
                    if (target === w) return;   // the target itself may restore late
                    if (target && Services.focus.activeWindow === w) { try { target.focus(); } catch (e) {} }
                    hook(w);   // no-op if the open-time hook already landed
                } catch (e) {}
            };
            const obs: any = {
                observe(subject: any, topic: string) {
                    try {
                        if (topic !== "domwindowopened") return;
                        // A window opening once the hold is over is the user's,
                        // whether or not the next check has run yet: end the
                        // guard instead of arming it (the belt to the timer
                        // below, 2026-10-26).
                        if (expired()) { stop(); return; }
                        const w: any = subject;
                        // A window the user asked for (a Weavero spawn not
                        // from the restore chain, opening right now) is their
                        // choice: left in front and made the window later
                        // re-asserts focus -- not armed like the restore's.
                        const lp: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                        if (lp && lp._wvUserWindowOpening) {
                            (w as any)._wvBgUserClaimed = true;
                            (self as any)._wvBgUserChosenWin = w;
                            try { (self as any)._wvTrace("bg-restore: user opened a window — redirect target"); } catch (e2) {}
                            return;
                        }
                        hook(w);                                   // BEFORE first show/activate
                        w.addEventListener("load", () => settle(w), { once: true });
                    } catch (e) {}
                },
            };
            try { Services.ww.registerNotification(obs); } catch (e) {}
            // Claim coverage for PRE-EXISTING windows (the anchor and anything
            // already restored before this start): listeners only -- not
            // armed, they may legitimately be in front.
            try {
                for (const w of (Zotero.getMainWindows() || [])) wireClaim(w);
                const en0 = Services.wm.getEnumerator("zotero:reader");
                while (en0.hasMoreElements()) wireClaim(en0.getNext());
            } catch (e) {}
            // Lifetime mirrors the shepherd: poll the guard, then tear down.
            let ticks = 0, stopped = false;
            // The SANDBOX clock, never a window's: a window's pending timer
            // dies with it, and the teardown chain with it, leaving
            // _wvBgRestoreOn stuck true for the session -- every later window
            // armed at open and pushed back. Re-resolving the host per tick
            // (2b959d36, after "went to the back again, with several
            // flickering", MJT 2026-09-01) still lost the tick already
            // waiting on the window that closed: MJT closed the restored
            // second window 18 s in, the window he had last focused, and his
            // "Open in New Window" opened behind for the rest of the session
            // (2026-10-26, measured: guard on at +206 s, hold expired 158 s).
            const setT = (fn: any, ms: number) => { wvTimeout(fn, ms); };
            const expired = () => {
                const hu = (this as any)._wvBgRestoreHoldUntil || 0;
                const held = (this as any)._wvTabGroupRestoreGuard || (hu && Date.now() < hu);
                return !(held && ticks <= 60);
            };
            const tick = () => {
                if (stopped) return;
                ticks++;
                if (!expired()) { setT(tick, 700); return; }
                stop();
            };
            const stop = () => {
                if (stopped) return;
                stopped = true;
                if ((this as any)._wvBgRestoreStopFn === stop) (this as any)._wvBgRestoreStopFn = null;
                (this as any)._wvBgRestoreOn = false;
                (this as any)._wvBgRestoreHoldUntil = 0;
                (this as any)._wvBgRestoreTargetWin = null;
                (this as any)._wvBgPress = null;
                (this as any)._wvBgSwitchEvidence = null;
                try { Services.ww.unregisterNotification(obs); } catch (e) {}
                for (const w of claimWins) {
                    for (const type of [...BG_PRESS_TYPES, ...BG_RELEASE_TYPES, "keydown", "keyup", "activate"]) {
                        wvUnlisten(w, "boot:bgClaim:" + type);
                    }
                }
                claimWins.clear();
                keysDown.alt = keysDown.os = 0;
            };
            (this as any)._wvBgRestoreStopFn = stop;
            setT(tick, 700);
        } catch (e) {}
    }

    /** End the background-restore guard now (Weavero's shutdown): its
     *  window observer and claim listeners must not outlive the instance --
     *  a stale observer kept arming new windows after a reload. */
    _wvBgRestoreStop() {
        try { const f = (this as any)._wvBgRestoreStopFn; if (typeof f === "function") f(); } catch (e) {}
        (this as any)._wvBgRestoreOn = false;
    }

    /** A window is closing: the background-restore guard lets go of it. The
     *  user's pick (`_wvBgUserChosenWin`) outlives the guard on purpose -- the
     *  restore's last focus calls read it -- and nothing took it back, so a
     *  picked window that later closed stayed in memory with its whole DOM for
     *  the session (leak probe 2026-11-13, Zotero 10.0.8: GC path plugin ->
     *  _wvBgUserChosenWin -> the closed main window). Every reader of these
     *  fields already treats a closed window as none. Called from the main
     *  window teardown and a reader window's unload.
     *  Guard: test/reader-leak.spec.js. */
    _wvBgForgetWindow(win: any) {
        const self: any = this;
        try { if (self._wvBgUserChosenWin === win) self._wvBgUserChosenWin = null; } catch (e) { self._wvBgUserChosenWin = null; }
        try { if (self._wvBgRestoreTargetWin === win) self._wvBgRestoreTargetWin = null; } catch (e) { self._wvBgRestoreTargetWin = null; }
        try { if (self._wvBgPress && self._wvBgPress.win === win) self._wvBgPress = null; } catch (e) { self._wvBgPress = null; }
    }

    /** A reader opening while the guard runs raises its own window once it has
     *  loaded, however long that takes: Zotero's Reader.open calls
     *  reader.focus() unawaited, and focus() waits for the reader. A fixed
     *  grace races that (measured 2026-11-05, 2 main + 2 reader windows: a raise
     *  at +6.9 s was fought, one at +7.4 s was taken for the user, and the
     *  target window was kept 5 times in 15). So the window's self-raise mark
     *  lasts as long as the load: capped for a reader that never finishes, then
     *  a tail for the focus call itself. Per window, as the guard's contract
     *  wants; a click inside the window still claims it, at its press (after
     *  the activation, which may already have been handed back: a short flash),
     *  and Alt or the Windows key going down in a Zotero window claims at the
     *  activation. */
    _wvBgMarkReaderLoad(reader: any) {
        try {
            if (!(this as any)._wvBgRestoreOn) return;
            const w = reader && reader._window;
            if (!w) return;
            const loads: WeakMap<any, { n: number; prior: number }> = (this as any)._wvBgReaderLoads
                || ((this as any)._wvBgReaderLoads = new WeakMap());
            const st = loads.get(w) || { n: 0, prior: w._wvBgExpectStealUntil || 0 };
            st.n++;
            loads.set(w, st);
            w._wvBgExpectStealUntil = Math.max(st.prior, Date.now() + 15000);
            const done = () => {
                try {
                    if (--st.n > 0) return;
                    loads.delete(w);
                    if (!w.closed) w._wvBgExpectStealUntil = Math.max(st.prior, Date.now() + 1500);
                } catch (e) {}
            };
            Promise.resolve(reader._initPromise).then(done, done);
        } catch (e) {}
    }

    _wvFocusShepherdStart() {
        try {
            if (wvNativeWindows()) return;
            if (this._wvFocusShepherdOn) return;
            this._wvFocusShepherdOn = true;
            const self = this;
            const findTarget = () => self._wvRestoreFindTargetWin();
            let ticks = 0;
            const setT = wvTimeout;
            const tick = () => {
                ticks++;
                const done = !(this as any)._wvTabGroupRestoreGuard || ticks > 45;
                try {
                    const target = findTarget();
                    if (target) {
                        // Release the queued reader-window opens as soon as the
                        // focused window's selected tab is LOADED (no `-loading`/
                        // `-unloaded` suffix) or has nothing to load (library tab
                        // or a reader window, whose native is its content).
                        try {
                            if ((this as any)._wvReaderOpenHold) {
                                const Zt = (target as any).Zotero_Tabs;
                                if (!Zt) {
                                    (this as any)._wvReleaseReaderOpens("focused reader window open");
                                } else {
                                    const sel = Zt._tabs.find((t: any) => t.id === Zt.selectedID);
                                    const ty = String((sel && sel.type) || "");
                                    if (ty === "library" || !(ty.endsWith("-loading") || ty.endsWith("-unloaded"))) {
                                        (this as any)._wvReleaseReaderOpens("focused tab " + (ty === "library" ? "is library" : "loaded"));
                                    }
                                }
                            }
                        } catch (e) {}
                        const fw: any = Services.focus.activeWindow;
                        let oursElsewhere = false;
                        try {
                            const t = wvWinType(fw);
                            oursElsewhere = (t === "navigator:browser" || t === "zotero:reader") && fw !== target;
                        } catch (e) {}
                        if (oursElsewhere) {
                            // Recent user input → this is the USER switching
                            // windows, not a load stealing focus: adopt their
                            // pick instead of fighting it. This is also the
                            // macOS path (the Win32 activate hooks never run
                            // there; the shepherd's re-asserts were what made
                            // manual switching impossible during loading).
                            if (self._wvUserRecentlyActive(1500)) {
                                (self as any)._wvBgUserChosenWin = fw;
                                (this as any)._wvTrace("focus-shepherd: user switched to "
                                    + wvTraceWin(fw) + " — adopted as target");
                            } else {
                                target.focus();
                                (this as any)._wvTrace("focus-shepherd: re-asserted the "
                                    + (((self as any)._wvBootFocusedEntry || {}).kind) + " window");
                            }
                        }
                    }
                } catch (e) {}
                if (!done) setT(tick, 700);
                else this._wvFocusShepherdOn = false;
            };
            setT(tick, 700);
        } catch (e) {}
    }

    /** Re-focus the window the user was in at quit (recorded in the store's
     *  `focused` descriptor, stashed by _wvWTLoadRestoreMap). Runs once the
     *  restore chain settles so a late-restoring window can't steal it back. */
    _wvRestoreFocusedWindow() {
        try {
            // A user claim during the restore beats the quit-time descriptor:
            // the final asserts must land on THEIR window, not snap back.
            try {
                const chosen = (this as any)._wvBgUserChosenWin;
                if (chosen && !chosen.closed) {
                    chosen.focus();
                    (this as any)._wvTrace("restore: focused the user-chosen window " + wvTraceWin(chosen));
                    return;
                }
            } catch (e) {}
            // An unclaimed but ACTIVE user beats the quit-time descriptor too:
            // the anchor main window carries no claim hook, so a click on it
            // records nothing -- and the +10s backstop then raised the reader
            // window right over the user's choice ("clicking the main window
            // brings the reader window on the other monitor to front", traced
            // 2026-07-29: 'restore: focused reader window' at t=5s AND t=15s).
            // Recent OS input + a Zotero window that actually HAS focus =
            // the user has chosen; leave focus where they put it.
            try {
                if (this._wvUserRecentlyActive(10000)) {
                    const cur: any = Services.wm.getMostRecentWindow(null);
                    if (cur && cur.document && typeof cur.document.hasFocus === "function"
                            && cur.document.hasFocus()) {
                        (this as any)._wvTrace("restore: focus re-assert skipped -- user active in " + wvTraceWin(cur));
                        return;
                    }
                }
            } catch (e) {}
            const f = (this as any)._wvBootFocusedEntry;
            if (!f || !f.kind) return;
            let target: any = null;
            if (f.kind === "anchor") {
                target = (this as any)._wvAnchorWindow();
            } else if (f.kind === "main-dev") {
                target = (Zotero.getMainWindows() || []).find((w: any) => w._wvManagedWindow
                    && (f.wvWinId == null || w._wvWindowId === f.wvWinId));
            } else if (f.kind === "reader") {
                const en = Services.wm.getEnumerator("zotero:reader");
                while (en.hasMoreElements()) {
                    const w: any = en.getNext();
                    const st = w._wvWT;
                    if (st && st.tabs && st.tabs.some((t: any) => t.itemID === f.itemID)) { target = w; break; }
                }
            }
            if (target) {
                target.focus();
                (this as any)._wvTrace("restore: focused " + f.kind + " window");
            }
        } catch (e) {}
    }

    /** Closed-in-series buffer (Firefox SessionStore's `_shouldRestore` idea):
     *  a window closing may be part of a quit already in progress — unloads can
     *  fire BEFORE `quit-application-granted`, so the `_wvQuitting` flag alone
     *  can't classify the close. Every closing window's store entry is parked
     *  here (with any group ids its close PARKED); the quit flush folds recent
     *  entries back into the OPEN set and un-parks their groups. Mid-session
     *  closes just age out. */
    _wvWindowStoreNoteClosingWindow(entry: any, parkedGroupIds?: any[]) {
        try {
            if (!entry) return;
            if (!this._wvClosedInSeries) this._wvClosedInSeries = [];
            const now = Date.now();
            this._wvClosedInSeries = this._wvClosedInSeries
                .filter((e: any) => now - e.t < 60000)
                .slice(-7);
            this._wvClosedInSeries.push({ t: now, entry, parkedGroupIds: parkedGroupIds || [], had: this._wvWindowClosingHad() });
            this._wvTrace && this._wvTrace("closed-in-series: noted " + entry.kind
                + (parkedGroupIds && parkedGroupIds.length ? " (parked " + parkedGroupIds.join(",") + ")" : ""));
        } catch (e) {}
    }

    /** Zotero keeps ONE `lastViewedFolder` for every main window: each
     *  window's selection writes it (zoteroPane.js onCollectionSelected) and
     *  the main window's collection tree selects it at startup
     *  (collectionTree.jsx makeVisible). With a second window, the row
     *  selected last ANYWHERE became the main window's after a restart (MJT
     *  2026-10-26: a collection opened in a new window from My Library came
     *  back in the main window). At quit, point it at the main window's own
     *  row: Zotero then reopens it there itself, and each other window gets
     *  its own from the store (the adoption, window-wiring.ts). Also what
     *  the connector saves into while no window is open. */
    _wvPinAnchorLastViewed() {
        try {
            const a0: any = (Zotero.getMainWindows() || [])[0];
            const ms = a0 && (this as any)._wvTabSessionCaptureMainState ? (this as any)._wvTabSessionCaptureMainState(a0) : null;
            const id = ms && ms.collection;
            if (!id || Zotero.Prefs.get("lastViewedFolder") === id) return;
            Zotero.Prefs.set("lastViewedFolder", id);
            this._wvTrace && this._wvTrace("quit-flush: lastViewedFolder -> the main window's " + id);
        } catch (e) {}
    }

    /** To `live`, the windows captured, those this start (or a session switch) has not opened yet. */
    _wvWindowStoreAddUnrestored(live: any[]) {
        // RESTORE STILL IN FLIGHT (2026-09-16, restart protocol, two quick
        // restarts): a reader window whose store entry has not been
        // consumed yet has no strip and no tabs to capture -- its window
        // may not even exist -- so the live capture drops it and the quit
        // overwrites the store without it (a 4-tab reader window lost at a
        // quit 8 s after boot; the active session absorbed the loss). Keep
        // the BOOT entry of every unconsumed reader / orphan window and of
        // every managed window still queued to spawn. Same idea as
        // upstream's 2 Sep fix ("don't clear the saved session if startup
        // fails"), one level down: don't drop what has not been restored.
        try {
            const map: any = (this as any)._wvWTRestoreMap || {};
            const pending = new Set(Object.keys(map).map(k => Number(k)));
            // Captured already: the window that starts with the document an entry waits under and has all the entry's
            // others. The first document alone is not enough, two windows can have the same one (2026-12-25).
            const captured = live.filter((en) => en && en.kind !== "main-dev" && en.kind !== "main-anchor").map((en) => wvStoreEntryItems(en));
            const covered = (head: number) => this._wvWTClaimed(head, true) || captured.some((l) => l[0] === head
                && ((map[head].extras || []) as Array<{ itemID: number }>).every((t) => l.includes(t.itemID) || !Zotero.Items.exists(t.itemID)));
            if ((this as any)._wvWTRestoreActive) {
                for (const head of pending) {
                    // Two can have the same first document (reader.ts _wvWTRestoreMapFill).
                    const boot: any[] = (this._wvWTBootOf && this._wvWTBootOf.get(map[head])) || [];
                    if (!boot.length || covered(head)) continue;
                    // Keep the BOOT entry's geometry: an unadopted window that
                    // already exists still has Zotero's persisted size (the
                    // last closed reader window's), not its own -- reading
                    // it live handed R2 R1's 1000x700 (2026-09-16).
                    live.push(...boot);
                    pending.delete(head);
                    this._wvTrace && this._wvTrace("quit-flush: kept unrestored " + boot[0].kind + " entry for item " + head);
                }
            }
            // And those a session switch has asked for: not in the boot store.
            for (const head of pending) {
                if (covered(head) || !Zotero.Items.exists(head)) continue;
                live.push({ kind: "reader", nativeItemID: head, ...map[head] });
            }
            for (const q of ((this as any)._wvDevSpawnQueue || [])) {
                if (!q || q.kind !== "main-dev" || !Array.isArray(q.tabs) || !q.tabs.length) continue;
                const qIds = new Set(wvStoreEntryItems(q));
                // By its window id (a spawned window keeps the queued one): two windows can
                // have a document in common, and the one still waiting was then lost
                // (2026-12-27). By the documents only when one of the two has no id.
                const represented = live.some((en: any) => en.kind === "main-dev"
                    && (q.wvWinId != null && en.wvWinId != null ? en.wvWinId === q.wvWinId
                        : wvStoreEntryItems(en).some((i: any) => qIds.has(i))));
                if (represented) continue;
                live.push(q);
                this._wvTrace && this._wvTrace("quit-flush: kept queued managed window (" + q.tabs.length + " tabs)");
            }
        } catch (e) {}
    }

    /** The authoritative FINAL capture at quit: cancel pending debounced saves,
     *  capture every still-open window, fold in windows closed in the final
     *  series (last 20 s; lib/closed-windows.ts wvClosedBack), un-park the
     *  groups those closes parked, write once — then FREEZE the store so no
     *  teardown-triggered save can clobber the result. */
    _wvWindowStoreQuitFlush() {
        try {
            // First: a quit that did not announce itself comes here only (not File > Quit), and on
            // Zotero 11 the windows that closed were then recorded as the session's (2026-12-23).
            (this as any)._wvQuitting = true;
            // Namespace flag too: unload closures wired before a plugin reload
            // hold the OLD instance, whose field this observer can't reach.
            // `Zotero.Weavero` is rebuilt on every plugin startup, so the flag
            // can't leak into the next session.
            try { if ((Zotero as any).Weavero) (Zotero as any).Weavero._quitting = true; } catch (e) {}
            if (wvNativeWindows()) { (this as any)._wvWinStateSaveAll(); return; }
            try { if (this._wvWindowStoreSaveTimer) { const w = Zotero.getMainWindow(); (w ? w.clearTimeout.bind(w) : clearTimeout)(this._wvWindowStoreSaveTimer); this._wvWindowStoreSaveTimer = null; } } catch (e) {}
            const anchorEntry = this._wvWindowStoreCaptureAnchor();
            const live = [
                ...(anchorEntry ? [anchorEntry] : []),
                ...this._wvWindowStoreCaptureDevWindows(),
                ...(this as any)._wvWindowStoreCaptureReaderWindows(),
            ];
            const unparkIds: string[] = [];
            const comeBack: number[][] = [];
            const mainOpen = wvMainWins().some((w) => !wvWindowPutAway(w)), gone = (this as unknown as WvWindowStoreHold)._wvWindowStoreGone;
            for (const rec of wvClosedBack(this._wvClosedInSeries || [], Date.now(), mainOpen || !gone ? live : [...live, ...(gone.windows || [])], mainOpen)) {
                live.push(rec.entry);
                comeBack.push(wvStoreEntryItems(rec.entry));
                for (const gid of (rec.parkedGroupIds || [])) unparkIds.push(gid);
                this._wvTrace && this._wvTrace("quit-flush: merged closed-in-series " + rec.entry.kind);
            }
            this._wvWindowStoreAddUnrestored(live);
            if (unparkIds.length) {
                // The park was a misclassified quit-teardown close — the window is
                // in the store and restores next launch, so its groups stay LIVE.
                try {
                    const groups = (this as any)._tabGroupsGet();
                    let dirty = false;
                    for (const g of groups) if (unparkIds.includes(g.id) && (g as any).saved) { (g as any).saved = false; dirty = true; }
                    if (dirty) (this as any)._tabGroupsSet(groups);
                    this._wvTrace && this._wvTrace("quit-flush: un-parked " + unparkIds.join(","));
                } catch (e) {}
            }
            if (this._wvWindowStoreTaken()) this._wvWindowStoreWrite(this._wvWindowStoreBuildDoc(live));
            this._wvRcQuitDrop(comeBack);
            this._wvPinAnchorLastViewed();
            this._wvWindowStoreFrozen = true;
            // Namespace copy (stale-closure-proof) of the frozen flag; nothing
            // reads it at present. Zotero's own session save gets no reader
            // windows (_wvPatchReaderGetWindowStates) and the anchor's tabs in
            // full (the getState wrap).
            try { if ((Zotero as any).Weavero) (Zotero as any).Weavero._storeFrozen = true; } catch (e) {}
            this._wvTrace && this._wvTrace("quit-flush: wrote " + live.length + " window entr(ies), store FROZEN");
            try { this._wvTraceFlush && this._wvTraceFlush("quit"); } catch (e) {}
        } catch (e) { Zotero.debug("[Weavero] _wvWindowStoreQuitFlush err: " + e); }
    }

    /** Quit detection, Firefox `RunState` model: `_wvQuitting` flips on the
     *  EARLIEST signal (`quit-application-requested`, before any window closes)
     *  and the final capture runs at `quit-application-granted`. A vetoed quit
     *  (requested but never granted) resets the flag after a grace period. */
    _wvWindowStoreRegisterQuitFlush() {
        try {
            if (this._wvWindowStoreQuitObserver) return;
            const self = this;
            const obs = { observe(_s: any, topic: string) {
                if (topic === "quit-application-requested") {
                    try {
                        (self as any)._wvQuitting = true;
                        try { if ((Zotero as any).Weavero) (Zotero as any).Weavero._quitting = true; } catch (e) {}
                        self._wvTrace && self._wvTrace("quit-application-requested");
                        const w: any = Zotero.getMainWindow();
                        const setT = wvTimeout;
                        if (self._wvQuitResetTimer) { try { ((w && w.clearTimeout) ? w.clearTimeout.bind(w) : clearTimeout)(self._wvQuitResetTimer); } catch (e) {} }
                        self._wvQuitResetTimer = setT(() => {
                            // No grant arrived → the quit was vetoed; resume normal life.
                            // (`shuttingDown`: granted, and slow. Zotero 11 freezes no store.)
                            if (!self._wvWindowStoreFrozen && !Services.startup.shuttingDown) {
                                (self as any)._wvQuitting = false;
                                try { if ((Zotero as any).Weavero) (Zotero as any).Weavero._quitting = false; } catch (e) {}
                                self._wvTrace && self._wvTrace("quit vetoed — _wvQuitting reset");
                            }
                        }, 15000);
                    } catch (e) {}
                    return;
                }
                // quit-application-granted
                try { self._wvWindowStoreQuitFlush(); } catch (e) {}
            } };
            this._wvWindowStoreQuitObserver = obs;
            Services.obs.addObserver(obs, "quit-application-requested", false);
            Services.obs.addObserver(obs, "quit-application-granted", false);
        } catch (e) { Zotero.debug("[Weavero] _wvWindowStoreRegisterQuitFlush err: " + e); }
    }

    _wvWindowStoreUnregisterQuitFlush() {
        try {
            if (this._wvWindowStoreQuitObserver) {
                try { Services.obs.removeObserver(this._wvWindowStoreQuitObserver, "quit-application-requested"); } catch (e) {}
                try { Services.obs.removeObserver(this._wvWindowStoreQuitObserver, "quit-application-granted"); } catch (e) {}
                this._wvWindowStoreQuitObserver = null;
            }
        } catch (e) {}
    }

    // ---- Recently-closed reader windows / groups (Reopen, Ctrl+Shift+T) ------
    // Zotero natively tracks closed MAIN-WINDOW TABS (Zotero_Tabs.undoClose,
    // Ctrl+Shift+T via zoteroPane.js captureKeyDown, "Reopen Closed Tab" menu).
    // Weavero adds the things Zotero misses: closed separate READER WINDOWS and
    // closed GROUPS. A small LIFO stack; Ctrl+Shift+T reopens the last closed, from
    // this stack or, FALLING THROUGH, by Zotero's tab-undo (lib/closed-order.ts).

    _wvClosedPush(entry: any) {
        try {
            if (!entry) return;
            const stack: any[] = ((this as any)._wvClosedStack = (this as any)._wvClosedStack || []);
            wvClosedStamp(this, entry);
            stack.push(entry);
            // The same object goes into Recently Closed (kept on disk): reopened from
            // either place, it leaves the other (recently-closed.ts).
            wvRcOnStackPush(this, entry);
            while (stack.length > 25) { const ev = stack.shift(); this._wvClosedEvict(ev); }
        } catch (e) {}
    }

    /** When a closed-window entry leaves the stack WITHOUT being reopened (capped
     *  off, or pruned as stale), delete the groups its close had PARKED if they're
     *  still parked + unopened — so window-close groups don't pile up in the
     *  saved-groups list forever (Firefox bounds closed windows + cleans up).
     *  Explicitly-saved groups ("Save and close group") are NOT touched. */
    _wvClosedEvict(entry: any) {
        try {
            if (!entry || entry.kind !== "readerWindow" || !entry.groupIds || !entry.groupIds.length) return;
            const groups = (this as any)._tabGroupsGet();
            const keep: any[] = [];
            let dirty = false;
            for (const g of groups) {
                if (entry.groupIds.indexOf(g.id) >= 0 && (g as any).saved
                        && (this as any)._wvTabGroupOpenCount(g.id) === 0) { dirty = true; continue; }
                keep.push(g);
            }
            if (dirty) (this as any)._tabGroupsSet(keep);
        } catch (e) {}
    }

    /** A group was reopened DIRECTLY from the saved-groups list — Firefox then
     *  removes it (and its tabs) from any closed-window entry, so reopening that
     *  window later doesn't DUPLICATE the now-open group. Strip the group's tabs
     *  from each closed-window entry; drop an entry that held only this group. */
    _wvClosedForgetGroup(groupID: any) {
        try { this._wvRcForgetGroup(groupID); } catch (e) {}   // the windows kept on disk
        try {
            const stack: any[] = (this as any)._wvClosedStack;
            if (!Array.isArray(stack) || !groupID) return;
            for (let i = stack.length - 1; i >= 0; i--) {
                const e = stack[i];
                if (!e || e.kind !== "readerWindow" || !e.groupIds || e.groupIds.indexOf(groupID) < 0) continue;
                e.groupIds = e.groupIds.filter((g: any) => g !== groupID);
                e.tabs = (e.tabs || []).filter((t: any) => t.grp !== groupID);
                if (!e.tabs.length) stack.splice(i, 1);   // window held only this group → drop it
            }
        } catch (e) {}
    }

    /** Is a stack entry still reopenable? readerWindow: any item still exists;
     *  group: members still resolve AND it isn't already open. */
    _wvClosedEntryLive(entry: any): boolean {
        try {
            if (!entry) return false;
            if (entry.kind === "mainWindow") return this._wvRcHas(entry.rcId);
            if (entry.kind === "readerWindow") {
                return (entry.tabs || []).some((t: any) => { try { return Zotero.Items.exists(t.itemID); } catch (e) { return false; } });
            }
            if (entry.kind === "group") {
                const g = (this as any)._tabGroupsGet().find((x: any) => x.id === entry.groupID);
                if (g && (this as any)._wvTabGroupOpenCount(entry.groupID) > 0) return false;   // already open
                // By its id, known before the library is loaded: getByLibraryAndKey throws until then, and
                // the group was taken for gone and dropped from the stack (saved-group-unloaded.spec.js).
                return (entry.members || []).some((m: any) => { try { return !!Zotero.Items.getIDFromLibraryAndKey(m.libraryID, m.itemKey); } catch (e) { return false; } });
            }
            return false;
        } catch (e) { return false; }
    }

    /** Top non-stale entry (pruning stale ones in place), without removing it. */
    _wvClosedPeek(): any {
        const stack: any[] = (this as any)._wvClosedStack || [];
        while (stack.length) {
            const top = stack[stack.length - 1];
            if (this._wvClosedEntryLive(top)) return top;
            this._wvClosedEvict(stack.pop());   // prune stale + clean its parked groups
        }
        return null;
    }

    /** Menu label for the top entry, or null if nothing of ours to reopen. */
    /** The reopen entry's weavero.ftl message for the top of the closed
     *  stack, or null when there is nothing of Weavero's to reopen (`win`: or when a tab of its own was closed since). */
    _wvClosedTopL10n(win?: Window): { id: string, args?: any } | null {
        const top = this._wvClosedPeek();
        if (!top || (win && !wvClosedOursFirst(top, win))) return null;
        if (top.kind === "group") return { id: "weavero-menu-tab-reopen-closed-group" };
        if (top.kind === "mainWindow") return { id: "weavero-menu-tab-reopen-closed-window", args: { count: top.count } };
        if (top.kind === "readerWindow") {
            const n = (top.tabs || []).filter((t: any) => { try { return Zotero.Items.exists(t.itemID); } catch (e) { return false; } }).length;
            return { id: "weavero-menu-tab-reopen-closed-window", args: { count: n } };
        }
        return null;
    }

    /** Reopen Weavero's most-recently-closed entry (reader window / group).
     *  Returns true if it handled something (caller then suppresses the native
     *  tab-undo). `win` = where the action was triggered (group reopens there if
     *  it's a reader window, else in the main window). */
    _wvClosedReopenLast(win: any): boolean {
        try {
            const stack: any[] = (this as any)._wvClosedStack || [];
            let top: any = null;
            while (stack.length) { const t = stack[stack.length - 1]; if (this._wvClosedEntryLive(t)) { top = t; break; } this._wvClosedEvict(stack.pop()); }
            if (!top) return false;
            stack.pop();
            const busy = this._wvReopenBusy();
            busy.add(top);
            // The key is taken at once; the entry goes for good only when something came (Recently Closed
            // keeps it until then), else it is back where it was.
            void this._wvClosedReopenEntry(top, win).catch(() => false).then((ok: boolean) => {
                busy.delete(top);
                if (ok) wvRcOnStackTaken(this, top);
                else this._wvClosedPutBack(top);
            });
            return true;
        } catch (e) { Zotero.debug("[Weavero] _wvClosedReopenLast err: " + e); return false; }
    }

    /** Payloads (closed-stack entries, Zotero states, saved windows) being reopened now: asked again
     *  meanwhile, they would open twice. */
    _wvReopenBusy(): Set<unknown> {
        const p = this as { _wvReopenBusySet?: Set<unknown> };
        return p._wvReopenBusySet || (p._wvReopenBusySet = new Set<unknown>());
    }

    /** An entry taken off the stack whose window did not come: back at its place (`seq`). */
    _wvClosedPutBack(entry: WvClosedStackEntry) {
        const p = this as { _wvClosedStack?: WvClosedStackEntry[] };
        const stack = p._wvClosedStack || (p._wvClosedStack = []);
        if (stack.includes(entry)) return;
        const i = stack.findIndex((e) => (e.seq || 0) > (entry.seq || 0));
        stack.splice(i < 0 ? stack.length : i, 0, entry);
    }

    /** Reopen one closed-stack entry (reader window / group), already taken off
     *  the stack: Ctrl+Shift+T's newest, or one picked in Recently Closed. True
     *  once its window is there (a group: one of its tabs). */
    async _wvClosedReopenEntry(top: WvClosedStackEntry | null, win: unknown): Promise<boolean> {
        try {
            if (!top) return false;
            if (top.kind === "mainWindow") return await this._wvRcReopen(top.rcId, win);
            if (top.kind === "readerWindow") {
                const entries = (top.tabs || []).filter((t) => { try { return Zotero.Items.exists(Number(t.itemID)); } catch (e) { return false; } });
                if (!entries.length) return false;
                // Un-park the groups this window's close had saved — reopening the
                // window RESTORES them into it and removes them from the saved list
                // (Firefox consumes the saved group on reopen). The grouping itself
                // is restored from each entry's `grp`. Held as "reopening" meanwhile:
                // with no tab yet, a group is otherwise deleted as empty.
                type G = { id: string; saved?: boolean };
                const setSaved = (ids: string[], on: boolean): string[] => {
                    const groups = this._tabGroupsGet() as G[];
                    const done: string[] = [];
                    for (const g of groups) {
                        if (!ids.includes(g.id) || !!g.saved === on) continue;
                        if (on) g.saved = true; else delete g.saved;
                        done.push(g.id);
                    }
                    if (done.length) this._tabGroupsSet(groups);
                    return done;
                };
                const reopening = this._wvReopeningGroups() as Set<string>;
                const parked = setSaved(top.groupIds || [], false);
                for (const id of parked) reopening.add(id);
                let came: Window | null = null;
                const there = entries.filter((t) => !t.missing);
                try {
                    // Zotero 11 has no reader windows: one closed on Zotero 10 opens as a window of tabs.
                    came = wvNativeWindows()
                        ? await this._wvOpenStoredWindow({ kind: "reader-orphan", activeIndex: 0,
                            tabs: entries.map((t) => ({ itemID: t.itemID, grp: t.grp || null })),
                            wvMainState: top.name ? { title: top.name } : {} })
                        : await this._wvOpenItemsInNewReaderWindow(there.length ? there : entries);
                    if (came && there.length && there.length < entries.length && !wvNativeWindows()) {
                        await this._wvWTMissingBack(came, entries.filter((t) => t.missing)).catch((e: unknown) => { Zotero.logError(e as Error); });   // the window is there
                    }
                }
                finally {
                    for (const id of parked) reopening.delete(id);
                    if (!came) setSaved(parked.filter((id) => this._wvTabGroupOpenCount(id) === 0), true);
                }
                return !!came;
            }
            if (top.kind === "group") {
                let gid = top.groupID;
                // If the group was DELETED (not just parked), recreate its def from
                // the captured snapshot so it can be reopened.
                const g = (this._tabGroupsGet() as Array<{ id: string }>).find((x) => x.id === gid);
                if (!g) {
                    try {
                        const ng = (this as any)._tabGroupCreate(top.name || "", top.color || "blue");
                        gid = ng.id;
                        for (const m of (top.members || [])) (this as any)._tabGroupAddKey(gid, { libraryID: m.libraryID, itemKey: m.itemKey });
                        // Once a document there; two tabs of one are two members (_wvTabGroupLiveMemberKeys).
                        const all = this._tabGroupsGet() as Array<{ id: string; members?: Array<{ libraryID: number; itemKey: string }> }>;
                        for (const x of all) if (x.id === gid) x.members = (top.members || []).map((m) => ({ libraryID: m.libraryID, itemKey: m.itemKey }));
                        this._tabGroupsSet(all);
                    } catch (e) { return false; }
                }
                if (top.ownWindow && gid) {
                    // As its window, the group in it. One made anew is parked first, as the window's opening expects it.
                    const groups = this._tabGroupsGet() as Array<{ id: string; saved?: boolean }>;
                    for (const x of groups) if (x.id === gid) x.saved = true;
                    this._tabGroupsSet(groups);
                    const tabs = (top.members || []).map((m) => ({ itemID: Number(Zotero.Items.getIDFromLibraryAndKey(m.libraryID, m.itemKey)) || 0, grp: gid }));
                    if (await this._wvClosedReopenEntry({ kind: "readerWindow", tabs, groupIds: [gid], name: top.ownWindow.name }, win)) return true;
                }
                else {
                    const target = (this._wvTabGroupIsReaderWin && this._wvTabGroupIsReaderWin(win)) ? win : Zotero.getMainWindow();
                    await this._wvTabGroupOpenInWindow(target, gid);
                    if (this._wvTabGroupOpenCount(gid) > 0) return true;
                }
                // Nothing came (a library that does not load, a window closed meanwhile): the entry
                // stays, and a group made for it goes again -- it had no tab, no chip and no row
                // (review 2026-12-23, j4-tabs 3). Guard: test/saved-group-unloaded.spec.js.
                if (!g) this._tabGroupsSet((this._tabGroupsGet() as Array<{ id: string }>).filter((x) => x.id !== gid));
                return false;
            }
            return false;
        } catch (e) { Zotero.debug("[Weavero] _wvClosedReopenEntry err: " + (e instanceof Error ? e.message : "?")); return false; }
    }

    /** Ctrl/Cmd+Shift+T → reopen last closed. When that is not Weavero's newest entry
     *  (lib/closed-order.ts), the event falls through to Zotero's native tab-undo (main
     *  window). WINDOW-level CAPTURE runs before Zotero's document-level
     *  captureKeyDown (zoteroPane.js), so suppressing it stops the double-handle.
     *  Keyed, instance-tagged (lib/listen.ts): a reload replaces the previous
     *  instance's handler, destroy() removes it (wiring slice 3: a boolean stamp
     *  kept the first build's handler on every window until a restart). */
    _wvWireReopenClosedShortcut(win: any) {
        try {
            if (!win) return;
            const suppress = (e: any) => { e.preventDefault(); try { e.stopImmediatePropagation(); } catch (er) { try { e.stopPropagation(); } catch (er2) {} } };
            const handler = (e: any) => {
                try {
                    // Resolve the LIVE plugin at keydown time (an event already
                    // in dispatch can outlive this instance).
                    const lp: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                    if (!lp || lp._wvDestroyed) return;   // plugin off → native behavior
                    const accel = wvAccel(e);
                    if (!accel || !e.shiftKey || e.altKey) return;
                    if (String(e.key || "").toLowerCase() !== "t") return;
                    // 1) Weavero's closed reader-window / group stack, when its newest was closed last.
                    if (wvClosedOursFirst(lp._wvClosedPeek(), win)) { suppress(e); lp._wvClosedReopenLast(win); return; }
                    // 2) Reader window: its own closed-TAB stack (no native undo here).
                    try {
                        if (lp._wvTabGroupIsReaderWin && lp._wvTabGroupIsReaderWin(win) && win._wvWTClosed && win._wvWTClosed.length) {
                            suppress(e);
                            const last = wvClosedPop(win._wvWTClosed as Array<{ itemID?: number }>, (id) => !!Zotero.Items.exists(id));
                            if (last) lp._wvWTMountTab(win, last.itemID, { allowDuplicate: true, select: true });
                            return;
                        }
                    } catch (er) {}
                    // 3) Main window, a tab or window of Zotero's closed last → fall through to Zotero's
                    //    native captureKeyDown (reopen closed tab). Do nothing here.
                } catch (er) {}
            };
            wvListen(win, "reopenClosedKey", "keydown", handler, true, (this as any)._wvWireTag());
        } catch (e) { Zotero.debug("[Weavero] _wvWireReopenClosedShortcut err: " + e); }
    }

    // ---- Per-window items-tree column isolation (interim) ------------------
    // PROBLEM: Zotero persists items-tree column layout to ONE file
    // (treePrefs.json) keyed by the tree's id ("item-tree-main"), shared by
    // every main window — and the tree RE-READS it on every view/tab switch
    // (`_loadColumnPrefsFromFile` in `setId`). So two windows clobber each
    // other's columns, live.
    //
    // FIX (interim): for MANAGED (non-anchor) windows only, re-point the tree's
    // column file I/O to a per-window key so each window keeps its own layout.
    // The anchor keeps "item-tree-main" (native, works without Weavero). We
    // never touch `this.id` (used elsewhere) — only the two file methods — and
    // writes only set a NEW key (atomic, all other keys preserved), so the
    // primary window's columns can't be affected.
    //
    // ⚠ THE SEAM: when library tabs become first-class tabs (multiple per
    // window), this moves to a per-TAB key in Weavero's own store — change it
    // here. Session-scoped today (runtime seq); not persisted per-window across
    // restarts yet.
    _wvScheduleApplyPerWindowColumns(win) {
        let tries = 0;
        const tick = () => {
            try {
                if (!win || win.closed) return;
                const iv = win.ZoteroPane && win.ZoteroPane.itemsView;
                // Wait until the tree id AND the stable window id are both ready —
                // applying before iv.id exists is what produced the old `null::wvN`
                // garbage keys.
                if (iv && iv.id && win._wvWindowId != null) { this._wvApplyPerWindowColumns(win); return; }
                if (++tries >= 20) return;          // give up after ~6s
                win.setTimeout(tick, 300);
            } catch (e) {}
        };
        try { win.setTimeout(tick, 300); } catch (e) {}
    }

    /** The per-window column store (`weavero/colstore.json`): one cached
     *  document, read once per instance AFTER any write still queued by a
     *  previous instance (the chain lives on the Zotero global so a hot
     *  reload cannot split it), and one atomic serialized writer. */
    _wvColStorePath() {
        return PathUtils.join((Zotero as any).DataDirectory.dir, "weavero", "colstore.json");
    }

    _wvColStoreLoad(): Promise<any> {
        const self: any = this;
        if (self._wvColStoreDocPromise) return self._wvColStoreDocPromise;
        self._wvColStoreDocPromise = (async () => {
            // lib/store.ts: the read waits for the path's pending writes (a
            // previous instance's queued write after a reload), so a fresh
            // instance sees them.
            const r = await wvStoreRead(this._wvColStorePath());
            let doc: any = {};
            if (r.status === "ok" && r.doc && typeof r.doc === "object" && !Array.isArray(r.doc)) doc = r.doc;
            if (r.status === "io-error") self._wvColStoreReadOnly = true;
            self._wvColStoreDoc = doc;
            return doc;
        })();
        return self._wvColStoreDocPromise;
    }

    // Copies in and out: a window's `_columnPrefs` is an object of the
    // window's own scope, and kept in the document it kept the closed window
    // alive (test/reader-leak.spec.js, 2026-11-12). The file holds data only.
    async _wvColStoreGet(key: string) {
        const doc = await this._wvColStoreLoad();
        const v = doc ? doc[key] : undefined;
        return v && typeof v === "object" ? JSON.parse(JSON.stringify(v)) : v;
    }

    async _wvColStoreSet(key: string, prefs: any) {
        const doc = await this._wvColStoreLoad();
        doc[key] = prefs && typeof prefs === "object" ? JSON.parse(JSON.stringify(prefs)) : prefs;
        if ((this as any)._wvColStoreReadOnly) { Zotero.debug("[Weavero] colstore persist skipped: store is read-only (unreadable at load)"); return; }
        return wvStoreWrite(this._wvColStorePath(), doc);
    }

    async _wvApplyPerWindowColumns(win) {
        try {
            if (!win || !win._wvManagedWindow) return;
            const iv: any = win.ZoteroPane && win.ZoteroPane.itemsView;
            if (!iv || iv._wvColIsolated) return;
            if (!iv.props || !iv.props.columnPicker) return;   // no column persistence to isolate
            // A STABLE per-window id (persisted in windows.json) is required so the
            // column key survives restarts. The scheduler waits for both id and
            // _wvWindowId, so bailing here is defensive — and bailing BEFORE setting
            // the guard lets a retry pick it up (this also kills the old `null::wvN`
            // garbage-key bug, where origId was null at apply time).
            if (!iv.id || win._wvWindowId == null) return;
            iv._wvColIsolated = true;                          // guard re-entry across awaits
            // One-time: purge orphaned keys left by the old runtime-seq scheme
            // (::wvN) and the null-id bug, preserving the primary's real key.
            try { await this._wvCleanupTreePrefsGarbage(); } catch (e) {}
            // Let the tree finish its initial (shared-key) load so _columnPrefs
            // holds the columns it's currently showing, before we seed our key.
            try { if (iv._sortContextReadyPromise) await iv._sortContextReadyPromise; } catch (e) {}
            // Per-window column layout lives in Weavero's OWN store keyed by the
            // stable window id — NOT in Zotero's treePrefs.json. Zotero's setId /
            // viewType machinery keeps mangling treePrefs keys (it renames
            // "…::win-1" → "…::win-1-default" early in a restart, then the next
            // load can't find it), which defeated every wrapper that stored there.
            // A separate file is immune. (All views of a window share one entry —
            // per-view columns within a managed window are not preserved; the
            // default library view is what matters here.)
            const colKey = "win-" + win._wvWindowId;
            iv._wvColKey = colKey;
            // ONE in-memory document and ONE serialized atomic writer for the
            // whole store (_wvColStore*): each window used to read-modify-write
            // the file on its own 60 s timer (and force-write at close), so two
            // managed windows closing at quit read the same old file and the
            // last writer dropped the other window's layout; no tmpPath either
            // (survey 2026-10-06).
            iv._loadColumnPrefsFromFile = async function () {
                try {
                    const lp: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                    const prefs = lp ? await lp._wvColStoreGet(colKey) : null;
                    if (prefs && Object.keys(prefs).length) { this._columnPrefs = prefs; return; }
                } catch (e) {}
                // No saved layout yet → keep what native just loaded (the shared
                // layout); the first-time seed persists it under our key.
            };
            iv._writeColumnPrefsToFile = async function (force) {
                const self = this;
                const writeToFile = () => {
                    const lp: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                    return lp ? lp._wvColStoreSet(colKey, self._columnPrefs) : Promise.resolve();
                };
                if (this._wvColWriteTimer) { try { clearTimeout(this._wvColWriteTimer); } catch (e) {} }
                if (force) return writeToFile();
                this._wvColWriteTimer = setTimeout(writeToFile, 60000);
            };
            // SEED vs RESTORE. The native load already filled _columnPrefs from the
            // shared treePrefs key (that's what the tree shows now). If our store
            // has a saved layout, RESTORE it — load + rebuild + repaint. Else SEED
            // (persist the current shared layout under our key) the first time only.
            let hadSaved = false;
            try {
                const saved: any = await this._wvColStoreGet(colKey);
                hadSaved = !!(saved && Object.keys(saved).length);
            } catch (e) {}
            if (hadSaved) {
                try { await iv._loadColumnPrefsFromFile(); } catch (e) {}   // _columnPrefs ← our store
                try {
                    iv._columnsId = null;
                    iv._sortedColumn = null;
                    iv._getColumns();
                    if (typeof iv.forceUpdate === "function") {
                        await new Promise<void>((r) => { try { iv.forceUpdate(() => r()); } catch (e) { r(); } });
                    }
                } catch (e) {}
            } else {
                try { await iv._writeColumnPrefsToFile(true); } catch (e) {}
            }
            Zotero.debug("[Weavero] per-window items-tree columns isolated under " + colKey);
        } catch (e) { Zotero.debug("[Weavero] _wvApplyPerWindowColumns err: " + e); }
    }

    /** Stable, monotonic per-window id (persisted in the `weavero.nextWindowId`
     *  pref). Keys a managed window's items-tree column layout so it survives
     *  restarts. Never reused, so a stale orphaned key can never collide with a
     *  live window. */
    _wvNextWindowId() {
        let n = 1;
        try {
            const v: any = Zotero.Prefs.get("weavero.nextWindowId");
            if (typeof v === "number" && v >= 1) n = v;
            else if (v != null) n = parseInt(String(v), 10) || 1;
        } catch (e) {}
        try { Zotero.Prefs.set("weavero.nextWindowId", n + 1); } catch (e) {}
        return n;
    }

    /** One-time cleanup of orphaned items-tree column keys in treePrefs.json: the
     *  old runtime-seq per-window keys (`…::wvN…`) and the null-id bug keys
     *  (`null::…`). Backs the file up to treePrefs.json.bak first, and never
     *  touches the primary's real key (`item-tree-main-default`), the native
     *  per-view keys, or the new stable `::win-<id>` keys (which can't match the
     *  `::wv\d` pattern). Runs at most once per session. */
    async _wvCleanupTreePrefsGarbage() {
        if (this._wvTreePrefsCleaned) return;
        this._wvTreePrefsCleaned = true;
        try {
            const path = PathUtils.join((Zotero as any).Profile.dir, "treePrefs.json");
            let persist: any;
            try { const t: any = await Zotero.File.getContentsAsync(path); persist = JSON.parse(t); }
            catch (e) { return; }   // missing/unreadable → nothing to clean
            // Sweep: old runtime-seq keys (::wvN), the null-id bug keys (null::),
            // and the transitional ::win-N-<suffix> orphans (a live key is exactly
            // ::win-N with no trailing dash, so it can't match ::win-\d+-).
            const garbage = Object.keys(persist).filter((k) =>
                /::wv\d/.test(k) || /::win-\d+-/.test(k) || k.startsWith("null::"));
            if (!garbage.length) return;
            // No copy, no cleaning: refused, it leaves by the catch below.
            await Zotero.File.putContentsAsync(path + ".bak", JSON.stringify(persist));
            for (const k of garbage) delete persist[k];
            await Zotero.File.putContentsAsync(path, JSON.stringify(persist));
            Zotero.debug("[Weavero] cleaned " + garbage.length + " orphaned treePrefs key(s): " + garbage.join(", "));
        } catch (e) { Zotero.debug("[Weavero] _wvCleanupTreePrefsGarbage err: " + e); }
    }

    // ---- Per-window reader/note sidebar state (consistency plan) ----------
    // Zotero stores the reader/note sidebar (annotation panel) open+width per
    // TAB TYPE in ONE global pref `sidebarState` (tabs.js _loadSidebarState /
    // _saveSidebarState), shared by every window → resizing the sidebar in one
    // window follows in the others. Fix (managed windows only): re-point those
    // two methods to a per-window pref key, seeded once from the global. The
    // anchor keeps the global `sidebarState` (works without Weavero). Lazy-
    // loaded, so wrapping at onMainWindowLoad lands before first use.
    _wvApplyPerWindowSidebar(win) {
        try {
            if (!win || !win._wvManagedWindow) return;
            const tabs: any = win.Zotero_Tabs;
            if (!tabs || tabs._wvSidebarIsolated) return;
            if (typeof tabs._loadSidebarState !== "function" || typeof tabs._saveSidebarState !== "function") return;
            tabs._wvSidebarIsolated = true;
            const key = "sidebarState.wv" + (this._wvSidebarSeq = (this._wvSidebarSeq || 0) + 1);
            tabs._wvSidebarKey = key;
            const self = tabs;
            tabs._loadSidebarState = function () {
                let raw: any = Zotero.Prefs.get(key);
                if (raw == null || raw === "" || raw === "{}") raw = Zotero.Prefs.get("sidebarState") || "{}";  // seed from global once
                let st: any = {};
                try {
                    st = JSON.parse(raw) || {};
                    for (const t in st) { if (typeof st[t].width !== "number" || st[t].width < 100) st[t].width = 300; }
                } catch (e) { st = {}; }
                self._sidebarState = st;
            };
            tabs._saveSidebarState = function () {
                let s: any;
                try { s = JSON.stringify(self._sidebarState); }
                catch (e) { s = JSON.stringify({ reader: { width: 300, open: false }, note: { width: 300, open: false } }); }
                Zotero.Prefs.set(key, s);
            };
            // If the sidebar state was already loaded from the global before we
            // wrapped, persist it under our key so future reads use it.
            if (self._sidebarState) { try { tabs._saveSidebarState(); } catch (e) {} }
        } catch (e) { Zotero.debug("[Weavero] _wvApplyPerWindowSidebar err: " + e); }
    }

    // ---- Per-window pane widths (pane.persist) -----------------------------
    // ZoteroPane.unserializePersist reads the GLOBAL `pane.persist` pref once at
    // pane init; serializePersist OVERWRITES that same global pref with THIS
    // window's DOM widths at window destroy (zoteroPane.js). So closing a
    // managed window clobbers the global with its pane widths and the anchor
    // restores the wrong widths next session — cross-session contamination, not
    // live. Fix (managed windows only): re-point serializePersist to write a
    // per-window key, never the global. The READ stays global by design —
    // managed windows inherit the anchor's widths when they open
    // (unserializePersist runs at pane init, before onMainWindowLoad can wrap
    // it, and the per-window key is fresh each session anyway). The anchor keeps
    // writing the global (works without Weavero). Installed at open, long before
    // the window's eventual destroy.
    _wvApplyPerWindowPanePersist(win) {
        try {
            if (!win || !win._wvManagedWindow) return;
            const zp: any = win.ZoteroPane;
            if (!zp || zp._wvPanePersistIsolated) return;
            if (typeof zp.serializePersist !== "function") return;
            zp._wvPanePersistIsolated = true;
            const key = "pane.persist.wv" + (this._wvPanePersistSeq = (this._wvPanePersistSeq || 0) + 1);
            zp._wvPanePersistKey = key;
            const doc = win.document;
            zp.serializePersist = function () {
                try {
                    const serializedValues: any = {};
                    const persisted = new Set();
                    for (const el of doc.querySelectorAll("[zotero-persist]")) {
                        if (!el.getAttribute) continue;
                        const id = el.getAttribute("id");
                        if (!id) continue;
                        const elValues: any = {};
                        for (const attr of (el.getAttribute("zotero-persist") || "").split(/[\s,]+/)) {
                            if (el.hasAttribute(attr)) { elValues[attr] = el.getAttribute(attr); persisted.add(id); }
                        }
                        serializedValues[id] = elValues;
                    }
                    for (const i in serializedValues) { if (!persisted.has(i)) delete serializedValues[i]; }
                    Zotero.Prefs.set(key, JSON.stringify(serializedValues));   // per-window key, NEVER the global
                } catch (e) { Zotero.debug("[Weavero] serializePersist(wv) err: " + e); }
            };
        } catch (e) { Zotero.debug("[Weavero] _wvApplyPerWindowPanePersist err: " + e); }
    }

    // ---- Context-pane cross-window leak guard ------------------------------
    // Zotero's context-pane element reacts to the GLOBAL 'tab' Notifier and
    // reads the tab TYPE from the event (`extraData[tabID].type`), never
    // checking whether the tab belongs to THIS window. So selecting a reader
    // tab in one window shows the context pane in EVERY window — including ones
    // sitting on their library tab (→ library item pane + reader context pane
    // both visible = "duplicated sidebar"). Fix: wrap `_handleTabSelect` per
    // window to bail when the tab isn't one of this window's own tabs. No-op in
    // single-window (every tab is local), so the anchor is unaffected with
    // Weavero off. Applied to ALL main windows (the anchor leaks too).
    _wvGuardContextPaneCrossWindow(win) {
        if (wvNativeWindows()) return;   // contextPane.js isOwnTabEvent
        try {
            if (!win || !win.document) return;
            const cp: any = win.document.getElementById("zotero-context-pane-inner");
            // Install the guard ONCE per window: ignore tab events for tabs that
            // aren't this window's own (the cross-window leak source).
            // A wvWrap layer since 1.0.5-dev.7, beside the split view's
            // (tab-split.ts): each is given back on its own at destroy.
            if (cp && typeof cp._handleTabSelect === "function") {
                wvWrap(cp, "_handleTabSelect", "crossWindowGuard", (this as any)._wvWireTag(), (origFn: any) => async function (this: any, _action: any, _type: any, ids: any) {
                    try {
                        const tabID = ids && ids[0];
                        // Only react to events about THIS window's CURRENTLY-selected
                        // tab. The old check used _getTab(tabID) ("is the tab local?"),
                        // but the library tab shares the id "zotero-pane" across ALL
                        // windows — so a library-tab select in ANOTHER window passed the
                        // check here and collapsed this window's reader pane. selectedID
                        // is per-window, so this correctly ignores other windows'
                        // selections (e.g. a cross-window reader move closing the source
                        // tab selects that window's library tab → must not collapse the
                        // destination window's pane).
                        if (tabID && win.Zotero_Tabs && win.Zotero_Tabs.selectedID !== tabID) return;
                    } catch (e) {}
                    return origFn.apply(cp, arguments as any);
                });
            }
            // Re-assert (every call): if this window is on its library tab, make
            // sure the context pane is collapsed — clears a stale pane left
            // visible by a leak that happened before the guard was installed
            // (e.g. during startup/restore). Mirrors Zotero's own library
            // handling (collapsed + splitter hidden); deliberately does NOT touch
            // the splitter STATE, so the reader-tab collapse preference is kept.
            try {
                if (win.Zotero_Tabs && win.Zotero_Tabs.selectedType === "library") {
                    const ctxEl = win.document.getElementById("zotero-context-pane");
                    const splitter = win.document.getElementById("zotero-context-splitter");
                    // `collapsed` needs the literal "true" on Zotero 10 (FF140): toggleAttribute's
                    // "" leaves the pane visible (measured 2026-09-23); Zotero 11 matches presence.
                    wvSetBoolAttr(ctxEl, "collapsed", true);
                    wvSetBoolAttr(splitter, "hidden", true);
                }
            } catch (e) {}
        } catch (e) { Zotero.debug("[Weavero] _wvGuardContextPaneCrossWindow err: " + e); }
    }

    /** Stop a new collection from stealing the SELECTION in every window
     *  (user report 2026-07-16). Zotero's collectionTree.notify runs in
     *  EVERY window and, on a single-collection `add`, each one calls
     *  `selectByID("C"+id)` (collectionTree.jsx) — native Zotero only
     *  ever had one window, so this was always correct. With Weavero's
     *  multiple main windows, creating a collection in one jumped the
     *  ANCHOR (and every other) window to it too. Wrap each window's
     *  collectionsView.notify: for a collection `add`, snapshot the
     *  focused row first, and in the window that DIDN'T initiate the
     *  add (i.e. lacks OS focus) restore that row afterwards, so only
     *  the acting window follows the new collection. Idempotent per
     *  window; installs when the view exists. A LAYER of the tree's notify
     *  (lib/wrap.ts, "selectGuard"), over the Group Libraries fold's layer
     *  on the window's CollectionTree class (group-fold.ts), which goes on
     *  first: a layer captures the notify below it once, and one captured
     *  before the class layer would skip it for good (1.2.1-grpfold.1).
     *  Not on a Zotero with its own windows: its notify selects the new row in the
     *  window used last alone, focused or not (collectionTree.jsx, c5b271dd05). This
     *  guard asks for the focus, so with another program in front it kept the new
     *  collection from being selected anywhere (new-collection-select.spec.js). */
    _wvGuardCollectionSelectCrossWindow(win: any) {
        try {
            if (!win || !win.ZoteroPane || wvNativeWindows()) return;
            const cv: any = win.ZoteroPane.collectionsView;
            if (!cv || typeof cv.notify !== "function") return;
            // A build before the layer: its hand-written wrap goes first.
            if (cv._wvOrigNotifyForSelectGuard) {
                const old = cv._wvOrigNotifyForSelectGuard;
                const p = Object.getPrototypeOf(cv);
                if (p && p.notify === old) delete cv.notify;
                else cv.notify = old;
                delete cv._wvOrigNotifyForSelectGuard;
            }
            try { (this as any)._wvGfWrapWindowClass(win); } catch (e) {}
            wvWrap(cv, "notify", "selectGuard", (this as any)._wvWireTag(), (orig: any) => async function (this: any, action: any, type: any, ids: any, extraData: any) {
                try {
                    if (action === "add" && type === "collection"
                        && Array.isArray(ids) && ids.length === 1
                        // Only guard when THIS window isn't the one that
                        // triggered the add — the initiating window has OS
                        // focus (its New Collection dialog just closed onto
                        // it). document.hasFocus() is per-window and true
                        // only there.
                        && !win.document.hasFocus()) {
                        // Suppress the auto-select via the notifier's OWN
                        // mechanism (skipSelect — what native code passes
                        // when it doesn't want the jump) instead of
                        // selecting and restoring: the round-trip reloaded
                        // the items list and flickered (user report
                        // 2026-07-16). CLONE extraData — the object is
                        // shared by every window's observer, so mutating
                        // it would leak the suppression into the acting
                        // window too.
                        const ed: any = Object.assign({}, extraData);
                        ed[ids[0]] = Object.assign({}, ed[ids[0]], { skipSelect: true });
                        const rest = Array.prototype.slice.call(arguments, 4);
                        return await orig.call(this, action, type, ids, ed, ...rest);
                    }
                } catch (e) {}
                return orig.apply(this, arguments);
            });
        } catch (e) { Zotero.debug("[Weavero] _wvGuardCollectionSelectCrossWindow err: " + e); }
    }

    /** Give the window's collectionsView its own notify back (destroy). Left
     *  wrapped until 1.0.5-dev.7: the wrapper names nothing of Weavero's, so
     *  only the sweep's by-global check saw it (zzz-disable-leftovers.spec.js). */
    _wvUnguardCollectionSelectCrossWindow(win: any) {
        try {
            const cv: any = win && win.ZoteroPane && win.ZoteroPane.collectionsView;
            if (!cv) return;
            wvUnwrap(cv, "notify", "selectGuard");
            if (!cv._wvOrigNotifyForSelectGuard) return;
            const orig = cv._wvOrigNotifyForSelectGuard;
            const p = Object.getPrototypeOf(cv);
            if (p && p.notify === orig) delete cv.notify;
            else cv.notify = orig;
            delete cv._wvOrigNotifyForSelectGuard;
        } catch (e) {}
    }

    /** Guard + re-assert the context pane on EVERY open main window. Needed
     *  because the PRIMARY window's `onMainWindowLoad` doesn't fire at startup
     *  (it loads before the plugin), so it would otherwise never get guarded.
     *  Idempotent. */
    _wvGuardAllContextPanes() {
        try {
            const wins = wvMainWins();
            for (const w of wins) {
                try { this._wvGuardContextPaneCrossWindow(w); } catch (e) {}
                try { this._wvGuardCollectionSelectCrossWindow(w); } catch (e) {}
                try { this._wvUpdateMainWindowIndicator(w); } catch (e) {}
                try { this._wvApplyPerWindowSidebar(w); } catch (e) {}       // managed windows only (gated inside)
                try { this._wvApplyPerWindowPanePersist(w); } catch (e) {}   // managed windows only (gated inside)
            }
        } catch (e) {}
    }

    /** Mark the My Library tab of the ANCHOR window (the untagged primary) with
     *  a small accent dot, so the user can tell at a glance which window is the
     *  "main" one. Managed windows get no mark. Done with a window-root class +
     *  a CSS rule targeting the stable `data-id` selector — NOT a class on the
     *  tab element itself, which React re-renders would wipe. */
    _wvUpdateMainWindowIndicator(win) {
        try {
            const d = win && win.document;
            if (!d) return;
            // Class/attribute-only selector (NO `html` element name): the main
            // window's root is XUL <window>, so a type selector like `html` is in
            // the wrong namespace and wouldn't match.
            // ANCHOR icon at the RIGHT end of the library tab (an actual ⚓ —
            // this window is the "anchor" window). `::after` on the flex `.tab`
            // is its last flex item; the name grows (flex:1) and the close
            // button is display:none on the library tab, so this lands at the
            // far right. Drawn as an SVG mask so it tints with the accent color.
            // Same shared solid Material anchor (WV_ANCHOR_PATH) as the dropdown,
            // used as a mask so it tints with the accent colour.
            const anchorSvg = encodeURIComponent(
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + WV_ANCHOR_VIEWBOX + '">'
                + '<path fill="black" d="' + WV_ANCHOR_PATH + '"/>'
                + "</svg>");
            // Preferred spot: the compact title bar's draggable SPACER between
            // the hamburger and the window controls — on the library tab the
            // icon squeezed the tab's own title ("hiding some useful text in
            // the header of the library tab", 2026-07-03). Fallback to the old
            // library-tab position when the compact title bar (and thus the
            // spacer) isn't present.
            const hasSpacer = !!d.querySelector("#zotero-title-bar > .wv-titlebar-spacer");
            const css = hasSpacer
                ? (`.wv-anchor-window #zotero-title-bar > .wv-titlebar-spacer{`
                    + `display:flex;align-items:center;justify-content:center;}`
                    + `.wv-anchor-window #zotero-title-bar > .wv-titlebar-spacer::before{`
                    + `content:"";display:block;width:15px;height:15px;`
                    + `background-color:#3d6fe0;`
                    + `mask:url("data:image/svg+xml,${anchorSvg}") center/contain no-repeat;}`
                    + `.wv-ui-dark.wv-anchor-window #zotero-title-bar > .wv-titlebar-spacer::before{`
                    + `background-color:#9dbcff;}`)
                : (`.wv-anchor-window #tab-bar-container .tab[data-id="zotero-pane"]::after{`
                    + `content:"";display:inline-block;width:15px;height:15px;margin-inline-start:6px;`
                    + `background-color:#3d6fe0;`
                    + `mask:url("data:image/svg+xml,${anchorSvg}") center/contain no-repeat;`
                    + `align-self:center;flex:0 0 auto;}`
                    // Dark UI: the accent blue is too dim against the dark tab bar —
                    // use a bright sky blue instead.
                    + `.wv-ui-dark.wv-anchor-window #tab-bar-container .tab[data-id="zotero-pane"]::after{`
                    + `background-color:#9dbcff;}`);
            wvInjectStyle(d, "wv-anchor-indicator-style", css);   // refreshed when the rule changed
            // Show the mark only when MORE THAN ONE window exists (mains and
            // reader windows both counted — user rule 2026-07-15): a lone
            // window has no "which is the main one?" ambiguity.
            let multi = false;
            try { multi = this._wvAnchorDecorVisible(); } catch (e) {}
            // The ⚓ only where it is still drawn (_wvAnchorLook: an older
            // Zotero); on a Zotero with its own windows the oldest takes a
            // colour dot like the others.
            const isAnchor = this._wvAnchorLook(win) === "anchor";
            d.documentElement.classList.toggle("wv-anchor-window", multi && isAnchor);
            // NON-anchor mains: the same spacer spot shows the window's badge
            // COLOUR as a small square — the in-window twin of the taskbar
            // icon badge (user request 2026-07-13). Must run BEFORE the anchor
            // tooltip below: its show=false cleanup clears the spacer title.
            try { this._wvUpdateWindowBadgeDot(win, multi && !isAnchor, false); } catch (e) {}
            // Hovering the mark position names the window (the mark itself
            // is a ::before, so the tooltip lives on its host spacer).
            // BOTH the tooltip and the Manage Window right-click stay
            // available EVEN when no glyph is shown (user requests
            // 2026-07-16) — a lone window hides the ⚓/dot, but the spot
            // keeps working; only the "(anchor)" suffix is tied to the
            // visible mark. (Runs after _wvUpdateWindowBadgeDot above,
            // whose cleanup clears the spacer title.)
            try {
                const sp = d.querySelector("#zotero-title-bar > .wv-titlebar-spacer");
                if (sp) {
                    const nm = (multi && isAnchor)
                        ? wvStr("weavero-window-anchor-name", { name: this._wvWindowName(win) })
                        : this._wvWindowName(win);
                    sp.setAttribute("title", nm);
                    sp.setAttribute("tooltiptext", nm);
                    this._wvWireWindowNameTooltip(win, sp);
                    this._wvWireWindowMarkContext(win, sp, false);
                }
            } catch (e) {}
        } catch (e) { Zotero.debug("[Weavero] _wvUpdateMainWindowIndicator err: " + e); }
    }

    /** Native tooltips never fire for the title-bar marks: the XUL
     *  tooltip engine only auto-fires on XUL elements, and the spacers
     *  are HTML divs (verified 2026-07-13 — hover events arrive, the
     *  engine's popupshowing never does). Same situation and same fix
     *  as the reader-strip tab tooltips (_ensureReaderWindowTabTooltip):
     *  a per-document XUL <tooltip> opened manually on a ~500ms hover
     *  timer. The label reads the element's `title` attribute AT HOVER
     *  TIME, so window renames stay fresh with no re-wiring. */
    _wvWireWindowNameTooltip(win: any, el: any) {
        try {
            if (!win || !win.document || !el || (el as any)._wvNameTipWired) return;
            (el as any)._wvNameTipWired = true;
            const doc = win.document;
            const TIP_ID = "wv-win-name-tooltip";
            let tip: any = doc.getElementById(TIP_ID);
            if (!tip) {
                tip = doc.createXULElement("tooltip");
                tip.id = TIP_ID;
                (doc.querySelector("popupset") || doc.documentElement).appendChild(tip);
            }
            let timer: any = null;
            const hide = () => {
                try {
                    if (timer) { win.clearTimeout(timer); timer = null; }
                    const t = doc.getElementById(TIP_ID);
                    if (t && typeof t.hidePopup === "function") t.hidePopup();
                } catch (e) {}
            };
            el.addEventListener("mouseenter", (_e: any) => {
                try {
                    if (timer) win.clearTimeout(timer);
                    timer = win.setTimeout(() => {
                        try {
                            const label = el.getAttribute("title") || "";
                            if (!label) return;
                            const t = doc.getElementById(TIP_ID);
                            if (t && typeof t.openPopup === "function") {
                                t.setAttribute("label", label);
                                // Anchor to the mark element (like native tab
                                // tooltips anchor to the tab) — the cursor-
                                // offset variant landed too far down.
                                t.openPopup(el, "after_start", 0, 2, false, false);
                            }
                        } catch (e2) {}
                    }, 500);
                } catch (e2) {}
            });
            el.addEventListener("mouseleave", hide);
            el.addEventListener("mousedown", hide);
        } catch (e) {}
    }

    /** Right-click on a title-bar window mark (anchor ⚓ or colour dot):
     *  context menu with Rename Window… (main windows — reader names are
     *  positional) and a colour picker that overrides the shared-pool
     *  index for THIS window (session-scoped, like the automatic
     *  assignment; user request 2026-07-13). */
    _wvWireWindowMarkContext(win: any, el: any, isReader: boolean) {
        try {
            if (!el || (el as any)._wvMarkCtxWired) return;
            (el as any)._wvMarkCtxWired = true;
            el.addEventListener("contextmenu", (e: any) => {
                try {
                    e.preventDefault(); e.stopPropagation();
                    const p: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                    if (p && !p._wvDestroyed) p._wvWindowMarkContext(win, isReader, e);
                } catch (e2) {}
            });
        } catch (e) {}
    }

    _wvWindowMarkContext(win: any, isReader: boolean, e: any) {
        try {
            // "Manage Window" editor panel — the window twin of the group
            // chip editor (user request 2026-07-15). Name persistence:
            // main-window names persist (window-titles map); reader names
            // are session-scoped (`win._wvWindowTitle`).
            this._wvShowWindowEditor(win, isReader, win, null, e);
        } catch (e2) { Zotero.debug("[Weavero] _wvWindowMarkContext err: " + e2); }
    }

    /** In-window badge dot: a square (main) or circle (reader) in the
     *  window's shared-pool colour, top-right — the spacer of the
     *  compact title bar for main windows (same spot as the anchor
     *  mark), the right end of the tab strip for reader windows.
     *  Mirrors the taskbar icon badge so the association reads the
     *  same on every surface. Pseudo-element via a per-window <style>,
     *  so strip/tab re-renders can't wipe it. */
    _wvUpdateWindowBadgeDot(win: any, show: boolean, isReader: boolean) {
        try {
            const d = win && win.document;
            if (!d) return;
            let st: any = d.getElementById("wv-window-badge-dot-style");
            const spacer = d.querySelector(isReader
                ? ".wv-window-drag-spacer"
                : "#zotero-title-bar > .wv-titlebar-spacer");
            if (!show) {
                if (st) st.textContent = "";
                try { if (spacer) spacer.removeAttribute("title"); } catch (e) {}
                return;
            }
            const color = WV_WIN_BADGE_COLORS[
                this._wvTitleGlyphIdx(win, isReader) % WV_WIN_BADGE_COLORS.length];
            // Hover names the window — same names as the move-target menus.
            try {
                if (spacer) {
                    let name = "";
                    if (isReader) {
                        let n = 0;
                        const en = Services.wm.getEnumerator("zotero:reader");
                        while (en.hasMoreElements()) {
                            const w: any = en.getNext();
                            if (!w || !w._wvWT) continue;
                            n++;
                            if (w === win) break;
                        }
                        name = this._wvWindowCustomTitle(win)
                            || (n > 1 ? wvStr("weavero-window-reader-default-name-numbered", { number: n }) : wvStr("weavero-window-reader-default-name"));
                    } else {
                        name = this._wvWindowName(win);
                    }
                    if (name) {
                        spacer.setAttribute("title", name);
                        spacer.setAttribute("tooltiptext", name);
                        this._wvWireWindowNameTooltip(win, spacer);
                        this._wvWireWindowMarkContext(win, spacer, isReader);
                    }
                }
            } catch (e) {}
            let css = "";
            if (isReader) {
                // The reader window's `.wv-window-drag-spacer` sits between
                // the hamburger and the window controls — the exact analog
                // of the main windows' `.wv-titlebar-spacer` that hosts the
                // anchor mark. Same spot, same treatment.
                // NOTE: no `-moz-window-dragging:no-drag` here — the spacers
                // are the windows' drag handles ("It breaks the drag area to
                // move the window", 2026-07-13). The name tooltip doesn't need
                // it: drag regions eat CLICKS, but hover events still flow, and
                // the tooltip is opened by our own hover listener (the native
                // engine ignores HTML divs regardless).
                css = `.wv-window-tabstrip .wv-window-drag-spacer{`
                    + `display:flex;align-items:center;justify-content:center;}`
                    + `.wv-window-tabstrip .wv-window-drag-spacer::before{`
                    + `content:"";display:block;width:11px;height:11px;`
                    + `border-radius:50%;background-color:${color};}`;
            } else {
                const hasSpacer = !!d.querySelector("#zotero-title-bar > .wv-titlebar-spacer");
                css = hasSpacer
                    ? (`#zotero-title-bar > .wv-titlebar-spacer{`
                        + `display:flex;align-items:center;justify-content:center;}`
                        + `#zotero-title-bar > .wv-titlebar-spacer::before{`
                        + `content:"";display:block;width:11px;height:11px;`
                        + `border-radius:2px;background-color:${color};}`)
                    : (`#tab-bar-container .tab[data-id="zotero-pane"]::after{`
                        + `content:"";display:inline-block;width:11px;height:11px;`
                        + `border-radius:2px;margin-inline-start:6px;`
                        + `background-color:${color};align-self:center;flex:0 0 auto;}`);
            }
            if (!st) {
                st = wvHtmlEl(d, "style");
                st.id = "wv-window-badge-dot-style";
                (d.head || d.documentElement).appendChild(st);
            }
            if (st.textContent !== css) st.textContent = css;
        } catch (e) { Zotero.debug("[Weavero] _wvUpdateWindowBadgeDot err: " + e); }
    }

    /** Re-evaluate the main-window dot on EVERY window. Call whenever the window
     *  count changes (open/close), since going 1→2 windows should reveal the dot
     *  on the anchor and 2→1 should hide it. */
    _wvUpdateAllMainWindowIndicators() {
        try {
            const wins = wvMainWins();
            for (const w of wins) { try { this._wvUpdateMainWindowIndicator(w); } catch (e) {} }
        } catch (e) {}
    }

    /** Re-evaluate the in-window marks when a main or reader window CLOSES,
     *  on every platform. Opening was covered (the "main-window-indicators"
     *  wire; _wvWireReaderWindowIdentity for a reader window), closing was
     *  not: onMainWindowUnload re-evaluates only when managed windows are in
     *  play, and on Windows the taskbar overlay's close-repair pass did it as
     *  a side effect (_wvOvSetBadge, Windows-only). On Linux the ⚓ and its
     *  "(anchor)" tooltip stayed on a lone main window after a reader window
     *  or a natively opened second main window closed (MJT, Ubuntu
     *  2026-10-14). The closing window is still enumerated while the
     *  listeners run (measured on Zotero 11: listed, `closed` already true;
     *  gone one tick later), so the pass is deferred, on the sandbox clock --
     *  a timer on the closing window would die with it. */
    _wvWireWindowCloseIndicators() {
        try {
            this._wvUnwireWindowCloseIndicators();
            const listener: any = {
                onOpenWindow() {},
                onCloseWindow(xul: any) {
                    try {
                        const w: any = xul && xul.docShell && xul.docShell.domWindow;
                        const wt = wvWinType(w);
                        if (wt !== "navigator:browser" && wt !== "zotero:reader") return;
                        wvTimeout(() => {
                            try {
                                const lp: any = wvLivePlugin();
                                if (lp) lp._wvUpdateAllMainWindowIndicators();
                            } catch (e) {}
                        }, 50);
                    } catch (e) {}
                },
            };
            Services.wm.addListener(listener);
            this._wvWindowCloseIndicatorsListener = listener;
        } catch (e) { Zotero.debug("[Weavero] _wvWireWindowCloseIndicators err: " + e); }
    }

    _wvUnwireWindowCloseIndicators() {
        try {
            if (this._wvWindowCloseIndicatorsListener) {
                Services.wm.removeListener(this._wvWindowCloseIndicatorsListener);
                this._wvWindowCloseIndicatorsListener = null;
            }
        } catch (e) {}
    }

    /** Undo _setupTabBarWiring: the observer and the pinned-tab visuals.
     *  Separate from the glyph teardown so that turning the glyph off (or
     *  starting with it off) leaves pins/groups/DnD wired (#15). */
    _teardownTabBarWiring(win) {
        if (!win) return;
        const doc = win.document;
        try {
            if (win._wvTabBarDecoMo) {
                win._wvTabBarDecoMo.disconnect();
                delete win._wvTabBarDecoMo;
            }
        } catch (e) {}
        // Revert pinned-tab visuals so disabling the plugin (or turning the
        // feature off) returns the tabs to normal width/position. The
        // `weavero.pinnedTabs` pref is left untouched, so re-enabling re-pins.
        // (Without this the pin stuck visible after the plugin was disabled.)
        try {
            if (doc) {
                for (const node of doc.querySelectorAll(
                    "#tab-bar-container .tab.wv-pinned-tab")) {
                    node.classList.remove("wv-pinned-tab");
                    try { node.removeAttribute("data-wv-pin-preview"); } catch (e) {}
                    try { node.removeAttribute("data-wv-pin-mirrored"); } catch (e) {}
                }
                // Unhide any mirrored tab that wasn't caught above and drop
                // the mirror container itself.
                for (const node of doc.querySelectorAll("#tab-bar-container .tab[data-wv-pin-mirrored]")) {
                    try { node.removeAttribute("data-wv-pin-mirrored"); } catch (e) {}
                }
                try { const mc = doc.getElementById("wv-pinned-mirrors"); if (mc) mc.remove(); } catch (e) {}
                const pinStyle = doc.getElementById("wv-pinned-tab-style");
                if (pinStyle) pinStyle.remove();
            }
        } catch (e) {}
    }

    /** Undo _setupTabBarLibraryDecoration only: the tint stylesheet and the
     *  library tooltip. The structural wiring stays (see _teardownTabBarWiring). */
    _teardownTabBarLibraryDecoration(win) {
        if (!win) return;
        const doc = win.document;
        try {
            const tintStyle = doc
                && doc.getElementById("wv-tab-bar-tint-style");
            if (tintStyle) tintStyle.remove();
        } catch (e) {}
        // Strip the title-bar tooltip override and the tooltip
        // element itself. Per-tab attributes are no longer used.
        try {
            if (!doc) return;
            const titleBar = doc.getElementById("zotero-title-bar");
            if (titleBar
                && titleBar.getAttribute("tooltip")
                    === "wv-tab-library-tooltip") {
                titleBar.removeAttribute("tooltip");
            }
            // Defensively strip the legacy per-tab attribute in case
            // an older build set it on individual tabs.
            const container = doc.getElementById("tab-bar-container");
            if (container) {
                for (const tab of container.querySelectorAll(
                    ".tab[tooltip=\"wv-tab-library-tooltip\"]")) {
                    tab.removeAttribute("tooltip");
                }
            }
            const tooltip = doc.getElementById("wv-tab-library-tooltip");
            if (tooltip) tooltip.remove();
        } catch (e) {}
    }

    /** Single-pass decoration update: rebuild the tint stylesheet
     *  from the current set of group-library tabs and re-apply the
     *  library-name suffix to each matching tab's tooltip. Idempotent
     *  — safe to call repeatedly. */
    _decorateTabBar(win) {
        if ((this as any)._wvDestroyed) return;   // plugin torn down — never re-apply
        if (!win) return;
        const doc = win.document;
        if (!doc) return;
        const Zotero_Tabs = win.Zotero_Tabs;
        if (!Zotero_Tabs || !Array.isArray(Zotero_Tabs._tabs)) return;
        const container = doc.getElementById("tab-bar-container");
        if (!container) return;

        const userLibID = (Zotero.Libraries
            && Zotero.Libraries.userLibraryID);
        const groupTabs: Array<{ id: string; libName: string }> = [];
        for (const tab of Zotero_Tabs._tabs) {
            if (!tab || wvIsLibraryTabID(tab.id)) continue;
            let libID: number | null = null;
            try {
                const item = Zotero.Items.get(
                    tab.data && tab.data.itemID);
                libID = item ? item.libraryID : null;
            } catch (e) {}
            if (libID == null || libID === userLibID) continue;
            try {
                const lib = Zotero.Libraries.get(libID);
                if (!lib || lib.libraryType !== "group") continue;
                groupTabs.push({ id: tab.id, libName: lib.name });
            } catch (e) {}
        }

        // Tint stylesheet — selector list keyed by data-id so it
        // survives React re-renders. #59ADC4 is the same hex used
        // by chrome/skin/.../collection-tree/16/light/library-group.svg.
        let style = doc.getElementById("wv-tab-bar-tint-style");
        if (!groupTabs.length) {
            if (style) style.remove();
        }
        else {
            if (!style) {
                style = wvHtmlEl(doc, "style");
                style.id = "wv-tab-bar-tint-style";
                (doc.head || doc.documentElement).appendChild(style);
            }
            const escape = (s) => (win.CSS && win.CSS.escape)
                ? win.CSS.escape(s) : s;
            // Overlay the group-library temple badge in the BOTTOM-RIGHT
            // corner of the tab's attachment-file-type icon
            // (PDF/EPUB/snapshot/note/etc.) — the same glyph and corner as
            // the List-all-tabs dropdown badge (`_wvGroupLibBadgeSvg`), so
            // the two UIs read identically. Implemented as an `::after`
            // pseudo-element on `.tab-icon` so the badge overlays without
            // disturbing any layout or React-managed styling. The shared
            // `WV_GROUPLIB_BADGE_SVG` carries a hard-coded #59ADC4 fill —
            // the teal Zotero uses for group libraries throughout the UI —
            // and a thin dark drop-shadow halo lifts it off the icon beneath.
            const badgeUri = "data:image/svg+xml," + encodeURIComponent(WV_GROUPLIB_BADGE_SVG);
            const selIcon = groupTabs
                .map(t => `#tab-bar-container .tab[data-id="${
                    escape(t.id)}"] .tab-icon`)
                .join(",\n");
            const selBadge = groupTabs
                .map(t => `#tab-bar-container .tab[data-id="${
                    escape(t.id)}"] .tab-icon::after`)
                .join(",\n");
            // Written only when it differs: this runs on every tab-bar pass, and
            // any write to a <style> -- even of the same text -- has Gecko parse
            // it again and restyle the whole main window (the tab-group sheet's
            // twin, 2026-11-21).
            const css =
                selIcon + " {\n"
                + "  position: relative;\n"
                + "  overflow: visible;\n"
                + "}\n"
                + selBadge + " {\n"
                + "  content: \"\";\n"
                + "  position: absolute;\n"
                + "  right: -4px;\n"
                + "  bottom: -4px;\n"
                + "  width: 12px;\n"
                + "  height: 12px;\n"
                + "  background-image: url(\"" + badgeUri + "\");\n"
                + "  background-size: contain;\n"
                + "  background-repeat: no-repeat;\n"
                + "  background-position: center;\n"
                // Thin dark halo so the teal temple reads against the
                // file-type icon underneath (matches the dropdown badge).
                + "  filter: drop-shadow(0 0 0.7px #1c1c1e) drop-shadow(0 0 0.7px #1c1c1e);\n"
                + "  pointer-events: none;\n"
                + "}\n";
            if (style.textContent !== css) style.textContent = css;
        }

        // Tooltip resolution is now handled at the title-bar level
        // (set up once in `_setupTabBarLibraryDecoration`) — no
        // per-tab `tooltip="..."` wiring is needed. Mozilla ignores
        // that attribute on HTML elements anyway. The popupshowing
        // handler decides what to render based on the trigger tab.

        // Override the tab-icon `data-item-type` for linked attachments
        // so the tab shows the link-decorated glyph (PDFLink, EPUBLink,
        // etc.) instead of the plain attachment icon Zotero picks via
        // its link-mode-stripped lookup.
        try { this._decorateTabIconsForLinkMode(win); } catch (e) {}
    }

    /** Stamp link-mode-aware `data-item-type` values onto tab-icon
     *  spans for linked attachments (`LINK_MODE_LINKED_FILE`). Zotero
     *  builds tab icons from `getItemTypeIconName(true)` (the
     *  link-mode-stripped form), so a linked PDF tab gets the plain
     *  PDF glyph. Zotero's own SCSS DOES ship link-decorated variants
     *  for `attachmentPDFLink` / `attachmentEPUBLink` etc. — we just
     *  point the existing icon span at them. Idempotent; re-runs every
     *  MutationObserver tick from `_decorateTabBar`. */
    _decorateTabIconsForLinkMode(win: any) {
        if (!win) return;
        const doc = win.document;
        if (!doc) return;
        const Zotero_Tabs: any = win.Zotero_Tabs;
        if (!Zotero_Tabs || !Array.isArray(Zotero_Tabs._tabs)) return;

        const LINKED_FILE = (Zotero as any).Attachments
            && (Zotero as any).Attachments.LINK_MODE_LINKED_FILE;
        if (LINKED_FILE == null) return;
        const bar = doc.getElementById("tab-bar-container");
        if (!bar) return;

        const escape = (s: string) =>
            (win.CSS && win.CSS.escape) ? win.CSS.escape(s) : s;

        for (const tab of Zotero_Tabs._tabs) {
            if (!tab || wvIsLibraryTabID(tab.id)) continue;
            const tabEl = bar.querySelector(
                `.tab[data-id="${escape(tab.id)}"]`);
            if (!tabEl) continue;
            const iconEl = tabEl.querySelector(".tab-icon");
            if (!iconEl) continue;

            let kind: string | null = null;
            try {
                const item = Zotero.Items.get(tab.data && tab.data.itemID);
                if (item && (item as any).isAttachment
                    && (item as any).isAttachment()
                    && (item as any).attachmentLinkMode === LINKED_FILE
                    && typeof (item as any).getItemTypeIconName === "function") {
                    // Pass `false` to keep the LinkMode suffix (PDFLink,
                    // EPUBLink, ImageLink, VideoLink, generic Link).
                    kind = (item as any).getItemTypeIconName(false);
                }
            } catch (_) {}

            if (!kind) {
                // Non-linked tab — only revert if WE were the last to
                // touch it (don't trample Zotero's value).
                if (iconEl.getAttribute("data-wv-linkmode") === "1") {
                    iconEl.removeAttribute("data-wv-linkmode");
                }
                continue;
            }
            if (iconEl.getAttribute("data-item-type") !== kind) {
                iconEl.setAttribute("data-item-type", kind);
            }
            iconEl.setAttribute("data-wv-linkmode", "1");
        }
    }

    /** popupshowing handler for the custom tab tooltip. Mounted on
     *  `#zotero-title-bar` (which intercepts every hover in the tab
     *  strip), so we dispatch on the trigger:
     *    - Group-library tab → rich card (title + library header).
     *    - Anything else → plain-title behavior, mirroring Zotero's
     *      stock html-tooltip (set the `label` attribute and let
     *      the platform render its auto-generated tooltip-label).
     *  Returns true to allow the tooltip; false to suppress entirely. */
    _populateTabTooltip(win, tooltip) {
        const triggerNode = tooltip.triggerNode;
        if (!triggerNode) return false;
        const doc = win.document;

        // Always start from a clean slate — strip prior children AND
        // any previously-set label attribute so the two render modes
        // don't bleed into each other.
        while (tooltip.firstChild) tooltip.removeChild(tooltip.firstChild);
        tooltip.removeAttribute("label");

        const findTitle = () => {
            const tn = triggerNode.closest && triggerNode.closest(
                "div *[title], iframe *[title], browser *[title]");
            return tn ? tn.getAttribute("title") : null;
        };
        // Build the platform's standard `<description class="tooltip-label">`
        // child explicitly. Mozilla's auto-rendering from the `label`
        // attribute does NOT fire when the attribute is set inside
        // popupshowing (the popup paints a 0-px frame instead). Setting
        // both attribute and an explicit child covers every code path.
        // `iconName`: the item type's icon in front of the title (an item's tab).
        const renderPlainLabel = (text, iconName?: string) => {
            tooltip.setAttribute("label", text);
            tooltip.appendChild(this._wvTabTooltipTitleEl(doc, text, iconName || "", "tooltip-label"));
        };

        // "Show in Library" tab-context menuitem trigger: a menuitem
        // we stamped with `data-wv-show-in-library-libid="N"` from the
        // popupshowing repositioner. Resolve the library by id directly
        // (no tab lookup) and render JUST the library header — no
        // separator, no title row — since the menu entry already labels
        // itself "Show in Library". Has to come BEFORE the tab lookup
        // because menuitems don't sit inside `.tab[data-id]`.
        let menuLibIDStr: string | null = null;
        try {
            let n: any = triggerNode;
            while (n) {
                if (n.getAttribute
                        && n.getAttribute("data-wv-show-in-library-libid")) {
                    menuLibIDStr = n.getAttribute("data-wv-show-in-library-libid");
                    break;
                }
                n = n.parentNode;
            }
        } catch (_) {}
        if (menuLibIDStr != null) {
            let mLib: any = null;
            try { mLib = Zotero.Libraries.get(parseInt(menuLibIDStr, 10)); } catch (_) {}
            if (mLib && mLib.libraryType && mLib.libraryType !== "user" && mLib.name) {
                const wrap = doc.createXULElement("vbox");
                wrap.setAttribute("class", "wv-tab-tooltip-wrap");
                const headerRow = doc.createXULElement("hbox");
                headerRow.setAttribute("class", "wv-tab-tooltip-header");
                headerRow.setAttribute("align", "center");
                const iconEl = doc.createXULElement("image");
                iconEl.setAttribute("class", "wv-tab-tooltip-icon");
                const iconName = mLib.libraryType === "feed"
                    ? "feed-library.svg"
                    : "library-group.svg";
                iconEl.setAttribute("src",
                    "chrome://zotero/skin/collection-tree/16/light/" + iconName);
                headerRow.appendChild(iconEl);
                const nameEl = doc.createXULElement("description");
                nameEl.setAttribute("class", "wv-tab-tooltip-libname");
                nameEl.textContent = mLib.name;
                headerRow.appendChild(nameEl);
                wrap.appendChild(headerRow);
                tooltip.appendChild(wrap);
                return true;
            }
        }

        // List-all-tabs popup rows: current-window native rows carry data-tab-id;
        // other-window / session rows carry data-wv-library + a `title` attr. Show
        // the SAME rich card (group-library name + tab title) the tab header uses,
        // else fall back to the plain overflow title.
        const popRow = (triggerNode.closest && triggerNode.closest(".row")) || null;
        if (popRow && !popRow.closest(".tab") && (popRow.getAttribute("data-wv-library") != null || popRow.getAttribute("data-tab-id"))) {
            let pLib: any = null, pTitle: any = null, pItem: any = null;
            // The row's item: a current-window row's tab (Zotero's rows carry
            // data-tab-id; the funnel stamps data-wv-library on them too), else
            // the item Weavero's own rows name (_wvTabsMenuTabRow).
            const tid = popRow.getAttribute("data-tab-id");
            if (tid && !wvIsLibraryTabID(tid)) {
                try {
                    const zt: any = win.Zotero_Tabs;
                    const t = zt && zt._tabs.find((x: any) => x.id === tid);
                    pItem = Zotero.Items.get(t && t.data && t.data.itemID) || null;
                    if (t && popRow.getAttribute("data-wv-library") == null) pTitle = t.title;
                } catch (e) {}
            }
            if (!pItem) {
                const iid = popRow.getAttribute("data-wv-itemid");
                if (iid) { try { pItem = Zotero.Items.get(Number(iid)) || null; } catch (e) {} }
            }
            const wvLib = popRow.getAttribute("data-wv-library");
            if (wvLib != null) {
                try { pLib = Zotero.Libraries.get(Number(wvLib)); } catch (e) {}
            }
            else if (pItem) {
                try { pLib = Zotero.Libraries.get(pItem.libraryID); } catch (e) {}
            }
            if (!pTitle) pTitle = popRow.getAttribute("title")
                || (popRow.querySelector("label") && popRow.querySelector("label").textContent)
                || (popRow.querySelector("[title]") && popRow.querySelector("[title]").getAttribute("title"))
                || null;
            const pIcon = this._wvTabTooltipIconName(pItem);
            if (pLib && pLib.libraryType === "group") {
                (this as any)._wvTabTooltipRichCard(doc, tooltip, pLib, pTitle, pIcon);
                return true;
            }
            if (pTitle) { renderPlainLabel(pTitle, pIcon); return true; }
            return false;
        }

        const tab = (triggerNode.closest && triggerNode.closest(
            ".tab[data-id]")) || null;

        // Non-tab hover or Library tab: fall back to plain-title
        // behavior so we don't suppress the standard tooltips for
        // window-control / non-tab descendants of #zotero-title-bar.
        // A split's side reads Firefox's "{label}, Split view left|right" (tab-split.ts).
        const splitLabel = (id: any, t: string) => {
            try { return (this as any)._wvTabSplitTooltip(win, id, t); } catch (e) { return t; }
        };
        if (!tab || wvIsLibraryTabID(tab.dataset.id)) {
            const t = findTitle();
            if (t) {
                renderPlainLabel(tab ? splitLabel(tab.dataset.id, t) : t);
                return true;
            }
            return false;
        }

        const tabId = tab.dataset.id;
        const Zotero_Tabs = win.Zotero_Tabs;
        const tabData = Zotero_Tabs && Zotero_Tabs._tabs.find(
            t => t.id === tabId);

        let libID = null;
        let tabItem: any = null;
        try {
            tabItem = Zotero.Items.get(
                tabData && tabData.data && tabData.data.itemID) || null;
            libID = tabItem ? tabItem.libraryID : null;
        }
        catch (e) {}
        let lib: ReturnType<typeof Zotero.Libraries.get> | null = null;
        if (libID != null) {
            try { lib = Zotero.Libraries.get(libID); }
            catch (e) {}
        }
        const iconName = this._wvTabTooltipIconName(tabItem);

        // Non-group-library tab: plain-text tooltip = the HOVERED tab's OWN
        // title. tabData.title (Zotero's tab title, which follows Zotero's
        // display settings) MUST come before findTitle(): findTitle() uses
        // .closest(), which walks UP to an ancestor [title] -- that ancestor is
        // the WINDOW/title-bar, whose title is the ACTIVE tab's name. So the old
        // order showed the same wrong (active-tab / window) title for EVERY
        // hovered tab (2026-07-23).
        if (!lib || lib.libraryType !== "group") {
            const t = (tabData && tabData.title)
                || findTitle()
                || null;
            if (t) {
                renderPlainLabel(splitLabel(tabId, t), iconName);
                return true;
            }
            return false;
        }

        // Group library tab — the rich card: library header (group icon +
        // name), separator, then the title with its item-type icon. (Children
        // are already cleared from the early reset above.)
        (this as any)._wvTabTooltipRichCard(doc, tooltip, lib, (tabData && tabData.title) || "", iconName);
        return true;
    }

    /** The item-type icon a tab tooltip shows (MJT 2026-11-24, "Just the icon
     *  of the item type in front"): the icon Zotero's items list draws
     *  (`getItemTypeIconName()`, link mode kept) for the item the tab stands
     *  for -- a reader tab's PARENT item (the Journal Article of its PDF),
     *  else the tab's own item (a standalone attachment; a note, a child note
     *  too). "" when there is no item (a library tab). */
    _wvTabTooltipIconName(item: any): string {
        try {
            if (!item) return "";
            let shown: any = item;
            if (typeof item.isAttachment === "function" && item.isAttachment() && item.parentItemID) {
                const p = Zotero.Items.get(item.parentItemID);
                if (p) shown = p;
            }
            return typeof shown.getItemTypeIconName === "function" ? String(shown.getItemTypeIconName() || "") : "";
        }
        catch (e) { return ""; }
    }

    /** A tab tooltip's title line with the item-type icon in front: Zotero's own
     *  `.icon-css.icon-item-type[data-item-type]` rules draw the icon (light /
     *  dark themed, as the tabs menu's rows), inline at the start of the first
     *  line (`.icon-css` is `vertical-align: middle`); a wrapped title hangs
     *  under its text, not under the icon (`wv-tab-tooltip-typed`, the tooltip
     *  sheets). `cls`: `tooltip-label` (the plain tooltip) or
     *  `wv-tab-tooltip-title` (the library card). */
    _wvTabTooltipTitleEl(doc: any, title: string, iconName: string, cls: string): any {
        const d = doc.createXULElement("description");
        d.setAttribute("class", cls);
        if (iconName) {
            d.classList.add("wv-tab-tooltip-typed");
            const ic = wvHtmlEl(doc, "span", "icon icon-css icon-item-type wv-tab-tooltip-type", undefined, d);
            ic.setAttribute("data-item-type", iconName);
        }
        d.appendChild(doc.createTextNode(title || ""));
        return d;
    }

    /** Build the rich library-card tooltip body (themed group-library icon + name,
     *  and — when given — a separator + the tab title below, its item-type icon
     *  in front). Shared by the tab header, the List-all-tabs popup rows and the
     *  reader window's tab. */
    _wvTabTooltipRichCard(doc: any, tooltip: any, lib: any, title: any, typeIcon?: string) {
        try {
            const wrap = doc.createXULElement("vbox");
            wrap.setAttribute("class", "wv-tab-tooltip-wrap");
            const headerRow = doc.createXULElement("hbox");
            headerRow.setAttribute("class", "wv-tab-tooltip-header");
            headerRow.setAttribute("align", "center");
            const iconEl = doc.createXULElement("image");
            iconEl.setAttribute("class", "wv-tab-tooltip-icon");
            const libIcon = lib.libraryType === "feed" ? "feed-library.svg" : "library-group.svg";
            iconEl.setAttribute("src", "chrome://zotero/skin/collection-tree/16/light/" + libIcon);
            headerRow.appendChild(iconEl);
            const nameEl = doc.createXULElement("description");
            nameEl.setAttribute("class", "wv-tab-tooltip-libname");
            nameEl.textContent = lib.name;
            headerRow.appendChild(nameEl);
            wrap.appendChild(headerRow);
            if (title) {
                const sep = doc.createXULElement("box");
                sep.setAttribute("class", "wv-tab-tooltip-sep");
                wrap.appendChild(sep);
                wrap.appendChild(this._wvTabTooltipTitleEl(doc, title, typeIcon || "", "wv-tab-tooltip-title"));
            }
            tooltip.appendChild(wrap);
        } catch (e) { Zotero.debug("[Weavero] _wvTabTooltipRichCard err: " + e); }
    }

    /** Route the List-all-tabs popup's tooltips through the rich `wv-tab-library-
     *  tooltip` (the panel is a XUL element, so the attribute applies to the HTML
     *  rows). Creates the tooltip element if the tab-bar setup hasn't. Idempotent. */
    _wvEnsureTabsMenuTooltip(panel: any) {
        try {
            if (!panel) return;
            const win = winOf(panel);
            const doc = panel.ownerDocument;
            if (!win || !doc) return;
            if (!doc.getElementById("wv-tab-library-tooltip")) {
                const tooltip = doc.createXULElement("tooltip");
                tooltip.id = "wv-tab-library-tooltip";
                tooltip.addEventListener("popupshowing", (e: any) => {
                    try {
                        const lp: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                        const ok = lp && lp._populateTabTooltip(win, tooltip);
                        if (!ok) e.preventDefault();
                    } catch (err) { Zotero.debug("[Weavero] tooltip err: " + err); e.preventDefault(); }
                });
                let popupset = doc.querySelector("popupset");
                if (!popupset) { popupset = doc.createXULElement("popupset"); doc.documentElement.appendChild(popupset); }
                popupset.appendChild(tooltip);
            }
            // The row container (#zotero-tabs-menu-list) natively carries
            // tooltip="html-tooltip" — closer to the rows than the panel, so it wins
            // resolution and Zotero's plain tooltip fires. Re-point the LIST (and the
            // panel) at our rich tooltip. Done every refresh, since the native list
            // keeps re-asserting html-tooltip.
            const list = panel._tabsList || panel.querySelector("#zotero-tabs-menu-list");
            if (list) list.setAttribute("tooltip", "wv-tab-library-tooltip");
            panel.setAttribute("tooltip", "wv-tab-library-tooltip");
        } catch (e) { Zotero.debug("[Weavero] _wvEnsureTabsMenuTooltip err: " + e); }
    }

    /** Funnel button at the right end of the tabs-menu search row.
     *  Click opens an icon-grid popup of attachment file kinds (PDF,
     *  EPUB, Snapshot, Image, Video, Web Link, Other File). Same
     *  tristate gesture as the items-tree filter — click to include,
     *  Alt+click to exclude. The first call inserts the button and
     *  initialises the per-instance filter state (Set-of-include
     *  + Set-of-exclude). Re-runs are idempotent. */
    _setupTabsMenuFileTypeFilter(win) {
        if (!win) return;
        const doc = win.document;
        if (!doc) return;
        const panel = doc.getElementById("zotero-tabs-menu-panel");
        if (!panel) {
            // tabs-menu-panel is a custom element; if it's not yet
            // upgraded, the wrapper / input children won't exist.
            // Retry shortly.
            win.setTimeout(
                () => this._setupTabsMenuFileTypeFilter(win), 1000);
            return;
        }
        const input = panel.querySelector("#zotero-tabs-menu-filter");
        if (!input) {
            win.setTimeout(
                () => this._setupTabsMenuFileTypeFilter(win), 1000);
            return;
        }
        // Lazily init filter state — survives panel close/reopen
        // but resets on plugin reload (Map / Set are fresh on each
        // class instantiation).
        if (!this._tabsMenuFileTypeFilter) {
            this._tabsMenuFileTypeFilter = {
                include: new Set(),
                exclude: new Set(),
            };
        }
        // Initialise display-settings state on first use of a fresh plugin
        // instance. Pref-backed so the last choice survives restart/reload; both
        // default OFF (plain tab order, no annotation counts) until the user opts
        // in. `weavero.tabsMenuGroupByLibrary` / `weavero.tabsMenuShowAnnotationCount`.
        if (this._tabsMenuGroupByLibrary === undefined) {
            const v = Zotero.Prefs.get("weavero.tabsMenuGroupByLibrary");
            this._tabsMenuGroupByLibrary = (typeof v === "boolean") ? v : false;
        }
        if (this._tabsMenuShowAnnotationCount === undefined) {
            const v = Zotero.Prefs.get("weavero.tabsMenuShowAnnotationCount");
            this._tabsMenuShowAnnotationCount = (typeof v === "boolean") ? v : false;
        }
        // Replace any prior install — picks up code changes after
        // hot-reload without requiring a full window restart.
        let prev = panel.querySelector("#wv-tabs-menu-filetype-btn");
        if (prev) prev.remove();
        let prevPopup = panel.querySelector("#wv-tabs-menu-filetype-popup");
        if (prevPopup) prevPopup.remove();
        let prevGear = panel.querySelector("#wv-tabs-menu-settings-btn");
        if (prevGear) prevGear.remove();
        let prevGearPopup = panel.querySelector("#wv-tabs-menu-settings-popup");
        if (prevGearPopup) prevGearPopup.remove();
        let prevClear = panel.querySelector("#wv-tabs-menu-clear-btn");
        if (prevClear) prevClear.remove();
        const btn: WvTmBtn = wvHtmlEl(doc, "button");
        btn.id = "wv-tabs-menu-filetype-btn";
        btn.type = "button";
        btn.title = wvStr("weavero-tabs-filetype-button");
        // Weavero-identity funnel (Zotero's filter.svg artwork + amber
        // stem, themed via -moz-context-properties — see constants.ts),
        // plus a small dropmarker chevron so the visual matches the
        // items toolbar button shape (icon + ▾).
        btn.style.setProperty("-moz-context-properties",
            "fill, fill-opacity, stroke, stroke-opacity");
        btn.style.fill = "currentColor";
        const ic = wvHtmlEl(doc, "img", "wv-tabs-menu-filetype-icon");
        ic.src = WV_FUNNEL_DATA_URI;
        btn.appendChild(ic);
        // Blue active-filter dot on the funnel — same convention as the library
        // and reader filter buttons (shown via .wv-active, set by
        // _refreshFileTypeFilterButtonState when a file-type filter is set).
        const dot = wvHtmlEl(doc, "span");
        dot.className = "wv-tabs-menu-filetype-dot";
        btn.appendChild(dot);
        // Tiny chevron — matches the look of a XUL toolbarbutton
        // dropmarker (8×8 ▾). Inline SVG so it inherits the same
        // currentColor treatment as the icon. Built with createElementNS
        // (wvSvgEl, lib/svg.ts), not innerHTML: the main window is XHTML, where an
        // innerHTML svg needs its xmlns -- without it the chrome sanitizer
        // flattens the elements and the icon vanishes -- and with it the
        // sanitizer logs "Removed unsafe attribute" (CON-1, 2026-11-25;
        // guard test/tabs-menu-icons.spec.js).
        const chev = wvHtmlEl(doc, "span");
        chev.className = "wv-tabs-menu-filetype-chev";
        const chevSvg = wvSvgEl(doc, "svg", { width: 8, height: 8, viewBox: "0 0 8 8", fill: "currentColor" }, chev);
        wvSvgEl(doc, "path", { d: "M1 2.5h6L4 6z" }, chevSvg);
        btn.appendChild(chev);
        // Before Gecko's default action focuses the button (Windows, Linux):
        // did the open popup hold the focus? Its close puts it back in
        // Zotero's field (_wvTabsFilterPopupToggle, round-4 K2).
        btn.addEventListener("mousedown", () => {
            const pop = panel.querySelector("#wv-tabs-menu-filetype-popup") as (HTMLElement & { _wvPressHeld?: boolean }) | null;
            if (pop) pop._wvPressHeld = pop.contains(doc.activeElement);
        });
        btn.addEventListener("click", (e) => {
            e.stopPropagation();
            e.preventDefault();
            btn._wvKbOpen = e.detail === 0;
            this._toggleTabsMenuFileTypePopup(win, panel, btn);
        });
        this._wvTabsMenuBtnKeys(btn, panel, "#wv-tabs-menu-filetype-popup");
        // Insert AFTER the input so the visual order is
        // [gear] [search field] [funnel].
        input.insertAdjacentElement("afterend", btn);

        // Settings (gear) button on the LEFT of the search input —
        // hosts display-only toggles like "Sort by Library" and
        // "Show Annotations Count" (no filter semantics, hence
        // separate from the funnel).
        const gear: WvTmBtn = wvHtmlEl(doc, "button");
        gear.id = "wv-tabs-menu-settings-btn";
        gear.type = "button";
        gear.title = wvStr("weavero-tabs-settings-button");
        gear.style.setProperty("-moz-context-properties",
            "fill, fill-opacity, stroke, stroke-opacity");
        gear.style.fill = "currentColor";
        const gearIcon = wvHtmlEl(doc, "img", "wv-tabs-menu-settings-icon");
        // Zotero's `cog.svg` is the actual gear/settings icon
        // (universal 20). `options.svg` is three dots ("more
        // actions") — different convention. Scaled to 16 in CSS.
        gearIcon.src = "chrome://zotero/skin/20/universal/cog.svg";
        gear.appendChild(gearIcon);
        gear.addEventListener("click", (e) => {
            e.stopPropagation();
            e.preventDefault();
            gear._wvKbOpen = e.detail === 0;
            this._toggleTabsMenuSettingsPopup(win, panel, gear);
        });
        this._wvTabsMenuBtnKeys(gear, panel, "#wv-tabs-menu-settings-popup");
        // Insert BEFORE the input so the visual order is
        // [gear] [search field] [funnel].
        input.insertAdjacentElement("beforebegin", gear);

        // Clear ("x") button for the filter field (parity with the reader
        // bookmark / native annotation search -- user request 2026-07-22). The
        // native tabs-menu filter is a bare <input> with no clear affordance.
        // Sits just right of the field ([gear] [field] [x] [funnel]); shown only
        // when there's text. Grey-circle-white-x, same as searchfield-cancel.svg.
        const clearBtn = wvHtmlEl(doc, "button") as any;
        clearBtn.id = "wv-tabs-menu-clear-btn";
        clearBtn.type = "button";
        clearBtn.title = wvStr("weavero-tabs-filter-clear");
        clearBtn.setAttribute("aria-label", clearBtn.title);
        // DOM-built SVG (see the chevron above: CON-1).
        const clearSvg = wvSvgEl(doc, "svg", { width: 14, height: 14, viewBox: "0 0 14 14" }, clearBtn);
        wvSvgEl(doc, "circle", { cx: 7, cy: 7, r: 7, fill: "#808080" }, clearSvg);
        wvSvgEl(doc, "line", { x1: 4, y1: 4, x2: 10, y2: 10, "stroke-width": 1.5, stroke: "#fff" }, clearSvg);
        wvSvgEl(doc, "line", { x1: 10, y1: 4, x2: 4, y2: 10, "stroke-width": 1.5, stroke: "#fff" }, clearSvg);
        // Visibility + input-room reserved via a panel class (CSS in constants;
        // the row uses absolute-positioned buttons, not flex).
        const syncClear = () => { panel.classList.toggle("wv-tabs-filter-hastext", !!String(input.value || "")); };
        // Re-add the toggle listener cleanly across hot-reload re-setups (the
        // input is the NATIVE element and persists, so a stale listener would
        // accumulate).
        try { if ((input as any)._wvClearInputListener) input.removeEventListener("input", (input as any)._wvClearInputListener); } catch (_) {}
        (input as any)._wvClearInputListener = syncClear;
        input.addEventListener("input", syncClear);
        clearBtn.addEventListener("click", (e: any) => {
            e.stopPropagation(); e.preventDefault();
            input.value = "";
            // Drive Zotero's own filter off the cleared value, then re-run ours.
            try { input.dispatchEvent(new doc.defaultView.Event("input", { bubbles: true })); } catch (_) {}
            syncClear();
            try { this._wvRegroupTabsMenu(panel); } catch (_) {}
            try { input.focus(); } catch (_) {}
        });
        input.insertAdjacentElement("afterend", clearBtn);
        syncClear();
        // Tab goes from the field to the buttons beside it, and stays there.
        this._wvTabsTagFieldGuard(panel);

        this._refreshFileTypeFilterButtonState(panel);
    }

    /** The keys of the gear or the funnel: Enter and Space open its popup (`sel`), Escape closes it. The panel's own
     *  keydown (tabsMenuPanel.js _handleKeydown) took Enter for the selected tab and closed the list (keyrev141). */
    _wvTabsMenuBtnKeys(b: HTMLElement, panel: Element, sel: string) {
        b.setAttribute("aria-haspopup", "dialog");
        b.setAttribute("aria-expanded", "false");
        b.addEventListener("keydown", (e: KeyboardEvent) => {
            if (e.key === "Enter" || e.key === " ") e.stopPropagation();
            else if (e.key === "Escape" && panel.querySelector(sel)) {
                e.preventDefault();
                e.stopPropagation();
                b.click();
                b.focus();
            }
        });
    }

    /** The tabs-menu FILE-TYPE popup, one builder for the main window's tabs
     *  menu and the reader window's tab list (survey 2026-10-06 §4,
     *  main-window / reader-window twins): the clear bar, the tri-state
     *  tiles (click = include, Alt+click = exclude) for every attachment
     *  file type and Note, and the per-library chips when the rows span two
     *  libraries or more -- all on the plugin-global `_tabsMenuFileTypeFilter`
     *  and `_tabsMenuLibraryFilter`, so both menus stay in lock-step.
     *  `cfg.id` names the popup, `cfg.libraryRoot()` is the element whose rows
     *  carry data-wv-library, `cfg.refresh()` re-renders the surface after a
     *  change, and the dismisser's teardown is stashed on `cfg.holder[cfg.key]`
     *  (see wvDismissOff). */
    _wvTabsFilterPopupToggle(win: any, host: any, anchor: any, cfg: { id: string; libraryRoot: () => any; refresh: () => void; holder: any; key: string }) {
        const doc = win.document;
        if (!this._tabsMenuFileTypeFilter) this._tabsMenuFileTypeFilter = { include: new Set(), exclude: new Set() };
        if (!this._tabsMenuLibraryFilter) this._tabsMenuLibraryFilter = new Map();

        // A close by a press (elsewhere in the panel, or on the funnel's own
        // button) with the focus inside the popup (the blur guard kept it from
        // Zotero's field): the removal would leave it nowhere, so Zotero's
        // field takes it back, as after Escape the anchor does (round-3 check
        // R2, round-4 K2, 2026-12-12; guard tabs-menu-funnel-focus.spec.js).
        // A press on the button moves the focus there BEFORE its click on
        // Windows and Linux (macOS buttons take none), so that close reads
        // what the button's mousedown saw (`_wvPressHeld`).
        const closeFocusBack = (p: HTMLElement, pressHeld: boolean) => {
            const held = pressHeld || p.contains(doc.activeElement);
            p.remove();
            anchor.setAttribute("aria-expanded", "false");
            wvDismissOff(cfg.holder, cfg.key);
            if (!held) return;
            const zp = host && typeof host.closest === "function" ? host.closest("#zotero-tabs-menu-panel") : null;
            const field = zp && zp._filterInput;
            if (field && typeof field.focus === "function") {
                try { field.focus(); }
                catch (e) {}
            }
        };

        const existing = host.querySelector("#" + cfg.id);
        if (existing) {
            closeFocusBack(existing, existing._wvPressHeld === true);
            return;
        }

        const popup: any = wvHtmlEl(doc, "div");
        popup.id = cfg.id;
        popup.setAttribute("role", "dialog");
        popup.setAttribute("aria-label", anchor.title || "");
        // The keyboard inside the funnel (plan §3, K1): the popup lives INSIDE
        // the list's panel, whose keydown (Zotero's tabsMenuPanel.js
        // _handleKeydown; the reader list's own) takes the arrows, Home / End
        // and Enter for the tab selection -- Enter would switch tab and close
        // the panel. No key typed here reaches it. The arrows move between the
        // tag chips (up from the first: the field); Escape closes this popup
        // (the field takes it first while it holds text).
        popup.addEventListener("keydown", (e: KeyboardEvent) => {
            try {
                e.stopPropagation();
                if (wvAltPress(e)) return;
                const t = e.target as HTMLElement | null;
                if (e.key === "Escape") {
                    e.preventDefault();
                    wvDismissOff(cfg.holder, cfg.key);
                    popup.remove();
                    anchor.setAttribute("aria-expanded", "false");
                    try { anchor.focus(); } catch (er) {}
                    return;
                }
                if (!t || !t.classList || !t.classList.contains("wv-tabs-tag-chip")) return;
                const dir = (e.key === "ArrowRight" || e.key === "ArrowDown") ? 1 : (e.key === "ArrowLeft" || e.key === "ArrowUp") ? -1 : 0;
                if (!dir) return;
                e.preventDefault();
                const all = [...popup.querySelectorAll(".wv-tabs-tag-chip")] as HTMLElement[];
                const i = all.indexOf(t) + dir;
                if (i >= 0 && i < all.length) all[i].focus();
                else if (i < 0) {
                    const field = popup.querySelector(".wv-tabs-tag-field input") as HTMLElement | null;
                    if (field) field.focus();
                }
            }
            catch (er) {}
        });
        // Space / Enter on a button is a click with detail 0: such a toggle
        // keeps the keyboard on its control across the redraw (renderButtons'
        // data-wv-fkey); a mouse click leaves the focus to Zotero's field, as
        // before the funnel redrew Zotero's list (round 2 S2/S3, 2026-12-12).
        popup.addEventListener("click", (e: MouseEvent) => {
            try { popup._wvKbAct = e.detail === 0; }
            catch (er) {}
        }, true);

        // Clear every tab filter in one shot -- the file-type include /
        // exclude sets and the per-library states -- a true reset, matching
        // the items-tree filter's "Clear" semantics.
        const clearAll = () => {
            this._wvTabsFunnelClear();
            renderButtons();
            cfg.refresh();
        };

        const renderButtons = () => {
            // The control a keyboard toggle came from, found again by its key
            // once redrawn (the tag chips and the tag field keep theirs in
            // _wvTabsTagBlock).
            const was = doc.activeElement as HTMLElement | null;
            const wasKey = popup._wvKbAct && was && popup.contains(was) ? was.getAttribute("data-wv-fkey") : null;
            popup._wvKbAct = false;
            // Its scroll too (a popup taller than its room, the tags' own box).
            const tagsNow = popup.querySelector(".wv-tabs-menu-tag-row");
            const popAt = popup.scrollTop, tagsAt = tagsNow ? tagsNow.scrollTop : 0;
            while (popup.firstChild) popup.removeChild(popup.firstChild);

            // Top bar -- same layout as the items-tree filter popup:
            // [hint on the left] [Clear text button] [red x Clear-and-Close].
            const topBar: any = wvHtmlEl(doc, "div", "wv-filter-top-bar wv-tabs-menu-filetype-topbar");
            wvHtmlEl(doc, "span", "wv-filter-top-hint", wvStr("weavero-tabs-filter-hint"), topBar);
            const clearTextBtn: any = wvHtmlEl(doc, "button", "wv-filter-clear-btn", wvStr("weavero-tabs-filter-clear-all"), topBar);
            clearTextBtn.type = "button";
            clearTextBtn.setAttribute("data-wv-fkey", "clear");
            clearTextBtn.title = wvStr("weavero-tabs-filter-clear-all", null, "title");
            clearTextBtn.setAttribute("aria-label", wvStr("weavero-tabs-filter-clear-all", null, "aria-label"));
            clearTextBtn.addEventListener("click", (e: any) => { try { e.stopPropagation(); } catch (er) {} clearAll(); });
            const clearBtn: any = wvHtmlEl(doc, "button", "wv-filter-clear-icon", undefined, topBar);
            clearBtn.type = "button";
            clearBtn.title = wvStr("weavero-tabs-filter-clear-close");
            clearBtn.setAttribute("aria-label", clearBtn.title);
            clearBtn.addEventListener("click", (e: any) => {
                try { e.stopPropagation(); } catch (er) {}
                clearAll();
                // Nothing is left to interact with: the popup goes.
                wvDismissOff(cfg.holder, cfg.key);
                popup.remove();
                anchor.setAttribute("aria-expanded", "false");
            });
            // Both controls hidden while nothing filters anything.
            const ft = this._tabsMenuFileTypeFilter, lf = this._tabsMenuLibraryFilter;
            if (!this._wvTabsFilterAnyActive()) {
                clearTextBtn.style.visibility = "hidden";
                clearBtn.style.visibility = "hidden";
            }
            popup.appendChild(topBar);

            const inc = ft.include, exc = ft.exclude;
            // One tri-state toggle for the file kinds and the Note tile.
            const toggle = (val: any, alt: boolean) => {
                wvTriSets(val, inc, exc, alt);
                renderButtons();
                cfg.refresh();
            };
            const makeOpt = (val: any, label: string, opts: any) => {
                const b: any = wvHtmlEl(doc, "button", "wv-filter-opt wv-filter-opt-icon");
                b.type = "button";
                b.setAttribute("data-wv-fkey", "ft:" + String(val));
                b.title = wvStr("weavero-tabs-filetype-option", { type: label });
                if (inc.has(val)) b.dataset.selected = "true";
                if (exc.has(val)) b.dataset.excluded = "true";
                b.setAttribute("aria-pressed", inc.has(val) ? "true" : exc.has(val) ? "mixed" : "false");
                let ic: any;
                if (opts && opts.itemType) {
                    // Zotero's `.icon-item-type[data-item-type=...]` CSS ships
                    // theme-aware image rules, so the icon follows the theme.
                    ic = wvHtmlEl(doc, "span", "icon icon-css icon-item-type");
                    ic.setAttribute("data-item-type", opts.itemType);
                }
                else if (opts && opts.accentColor) {
                    // `wv-filter-svg` enables -moz-context-properties + fill:
                    // currentColor, so a `color: var(--accent-*)` flows into the
                    // SVG and follows the theme.
                    ic = wvHtmlEl(doc, "img", "wv-filter-svg");
                    ic.style.color = opts.accentColor;
                    ic.src = opts.iconSrc;
                }
                else {
                    ic = wvHtmlEl(doc, "img", "wv-attach-icon");
                    ic.src = opts.iconSrc;
                }
                b.appendChild(ic);
                b.addEventListener("click", (e: any) => { try { e.stopPropagation(); } catch (er) {} toggle(val, e.altKey); });
                return b;
            };
            // The file-type tiles + Note in their own row, under the top bar.
            const ftRow: any = wvHtmlEl(doc, "div", "wv-tabs-menu-filetype-row", undefined, popup);
            for (const def of this._ATTACHMENT_FILE_TYPES) {
                // Every tile is Zotero's item-type artwork, drawn by its own
                // `.icon-item-type[data-item-type]` rules (light / dark files).
                // `def.value` already matches Zotero's camelCase type, except
                // the Linked File pseudo-kind, whose `def.itemType` names
                // Zotero's linked-file icon (`attachmentLink`, the page with
                // the chain badge; with `def.value` it drew the generic
                // document, Other File's, 2026-10-23). The library filter's
                // monochrome copy (`def.icon`) drawn here in currentColor
                // painted full white beside the neighbours' 60 % white in
                // dark (MJT 2026-12-11, "Why so bright?").
                // Guard: test/tabs-menu-popups.spec.js.
                ftRow.appendChild(makeOpt(def.value, def.label, { itemType: def.itemType || def.value }));
            }
            // A separator, then the Note tile: notes are a different kind of
            // attachment-level row, grouped apart; `"note"` matches
            // `Zotero.Item.getItemTypeIconName(true)`; --accent-yellow is the
            // item pane's notes colour.
            wvHtmlEl(doc, "div", "wv-tabs-menu-filetype-sep", undefined, ftRow);
            ftRow.appendChild(makeOpt("note", wvStr("weavero-tabs-filetype-note"), { iconSrc: "chrome://zotero/skin/16/universal/note.svg", accentColor: "var(--accent-yellow)" }));

            // Library chips -- one per library the rows span, shown from two on.
            try {
                const libIds = new Set<number>();
                const root = cfg.libraryRoot();
                for (const r of (root ? Array.from(root.querySelectorAll("[data-wv-library]")) : []) as any[]) {
                    const v = r.getAttribute("data-wv-library");
                    if (v != null) libIds.add(Number(v));
                }
                // The funnel leaves a library's tabs out of Zotero's list (plan
                // H1): its chip comes from the window's open tabs and from the
                // choices on, or excluding a library removed its own chip
                // (re-review 2026-12-12; guard tabs-menu-funnel-focus.spec.js).
                try {
                    const zt = (winOf(host) as (Window & { Zotero_Tabs?: { _tabs?: Array<{ id: string; data?: { itemID?: number } }> } }) | null);
                    for (const t of (zt && zt.Zotero_Tabs && zt.Zotero_Tabs._tabs) || []) {
                        const iid = t && t.data && t.data.itemID;
                        if (iid == null || wvIsLibraryTabID(String(t.id))) continue;
                        const lk = Zotero.Items.getLibraryAndKeyFromID(iid);
                        if (lk) libIds.add(Number(lk.libraryID));
                    }
                }
                catch (e) {}
                for (const id of lf.keys()) libIds.add(Number(id));
                if (libIds.size >= 2) {
                    const libToggle = (libID: number, alt: boolean) => {
                        wvTriMap(lf, libID, alt);
                        renderButtons();
                        cfg.refresh();
                    };
                    const libRow: any = wvHtmlEl(doc, "div", "wv-tabs-menu-lib-row");
                    libRow.style.cssText = "display:flex;flex-direction:column;gap:2px;margin-top:6px;padding-top:6px;border-top:1px solid var(--fill-quinary);";
                    const libs = ([...libIds].map((id) => { try { return Zotero.Libraries.get(id); } catch (e) { return null; } }).filter(Boolean)) as any[];
                    libs.sort((a, b) => (a.libraryType === "user" ? -1 : b.libraryType === "user" ? 1 : String(a.name || "").localeCompare(String(b.name || ""))));
                    for (const lib of libs) {
                        const chip: any = wvHtmlEl(doc, "button", "wv-filter-opt wv-tabs-menu-lib-chip");
                        chip.type = "button";
                        chip.setAttribute("data-wv-fkey", "lib:" + String(lib.libraryID));
                        chip.setAttribute("data-wv-lib", String(lib.libraryID));
                        chip.style.cssText = "display:flex;align-items:center;gap:6px;justify-content:flex-start;width:100%;padding:3px 6px;";
                        chip.title = wvStr("weavero-tabs-library-chip", { name: String(lib.name || "") });
                        const cur = lf.get(lib.libraryID);
                        if (cur === "include") chip.dataset.selected = "true";
                        if (cur === "exclude") chip.dataset.excluded = "true";
                        chip.setAttribute("aria-pressed", cur === "include" ? "true" : cur === "exclude" ? "mixed" : "false");
                        const icon: any = wvHtmlEl(doc, "span", "icon icon-css " + (lib.libraryType === "group" ? "icon-library-group" : lib.libraryType === "feed" ? "icon-feed" : "icon-library"), undefined, chip);
                        icon.style.cssText = "width:16px;height:16px;flex:0 0 16px;";
                        const nm: any = wvHtmlEl(doc, "span", undefined, lib.name, chip);
                        nm.style.cssText = "overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;";
                        chip.addEventListener("click", (e: any) => { try { e.stopPropagation(); } catch (er) {} libToggle(lib.libraryID, e.altKey); });
                        libRow.appendChild(chip);
                    }
                    popup.appendChild(libRow);
                }
            } catch (e) { Zotero.debug("[Weavero] tabs-menu library chips err: " + e); }

            // Tag chips (issue #78 C): one per tag the open tabs carry.
            try { this._wvTabsTagBlock(doc, popup, host, () => { renderButtons(); cfg.refresh(); }); }
            catch (e) { Zotero.debug("[Weavero] tabs-menu tag chips err: " + (e as Error).message); }

            if (popAt) popup.scrollTop = popAt;
            if (tagsAt) {
                const tagsNew = popup.querySelector(".wv-tabs-menu-tag-row");
                if (tagsNew) tagsNew.scrollTop = tagsAt;
            }

            // The keyboard back on the control it toggled (or, when that one
            // is hidden now -- Clear with nothing left to clear -- on the first
            // control), unless the tag block already placed it.
            if (wasKey && !popup.contains(doc.activeElement)) {
                const pop = popup as HTMLElement;
                const same = [...pop.querySelectorAll<HTMLElement>("[data-wv-fkey]")]
                    .find((b) => b.getAttribute("data-wv-fkey") === wasKey && b.style.visibility !== "hidden");
                const to = same || pop.querySelector<HTMLElement>(".wv-filter-opt");
                if (to) {
                    try { to.focus(); }
                    catch (e) {}
                }
            }
        };
        renderButtons();
        host.appendChild(popup);
        this._wvTabsMenuPopWatch(popup, host, anchor);

        // Outside-click closer -- the anchor and the popup stay open; anything
        // else dismisses.
        cfg.holder[cfg.key] = wvOutsideClick({ panel: popup, keep: [anchor], owner: this,
            onOutside: () => closeFocusBack(popup, false) });
        anchor.setAttribute("aria-expanded", "true");
        // Opened from the keyboard: its first tile has the focus (the popup is the panel's last child, far from the button; the
        // very first button, Clear, is hidden while nothing filters).
        if (anchor._wvKbOpen) { const b = popup.querySelector(".wv-filter-opt"); if (b) { this._wvTabsTagFieldGuard(host); b.focus(); } }
    }

    /** The tabs-menu SETTINGS popup (the gear), one builder for both
     *  surfaces: checkbox rows for the plugin-global display toggles, each
     *  persisted to its pref (`_tabsMenuGroupByLibrary` ->
     *  `weavero.tabsMenuGroupByLibrary`) and re-rendering the surface
     *  through `cfg.refresh()`. */
    _wvTabsSettingsPopupToggle(win: any, host: any, anchor: any, cfg: { id: string; refresh: () => void; holder: any; key: string; rows?: Array<[string, string, boolean]> }) {
        const doc = win.document;
        const self: any = this;
        // The rows: [field, message, default]. Both surfaces show the display
        // toggles; the main panel adds its own (issue #78 N3: the existing
        // rows first, then the new ones).
        const rows: Array<[string, string, boolean]> = [
            ["_tabsMenuGroupByLibrary", "weavero-tabs-settings-sort-by-library", false],   // "Tabs": the Sessions header has its own sort (MJT 2026-09-29)
            ["_tabsMenuShowAnnotationCount", "weavero-tabs-settings-annotation-count", false],
            // Both lists draw the stored sessions: both gears carry it.
            ["_tabsMenuSearchAllSessions", "weavero-tabs-settings-search-all-sessions", true],
            // Both lists draw the saved windows and groups too (MJT 03:15).
            ["_tabsMenuSearchSaved", "weavero-tabs-settings-search-saved", true],
            ...(cfg.rows || []),
        ];
        // Lazily from the prefs: the in-memory fields reset on a fresh instance.
        for (const [key, , def] of rows) {
            if (self[key] === undefined) {
                const v = Zotero.Prefs.get("weavero." + key.replace(/^_/, ""));
                self[key] = (typeof v === "boolean") ? v : def;
            }
        }

        const existing = host.querySelector("#" + cfg.id);
        // The popup gone, the focus it had goes to `to`, else to Zotero's field, as the funnel's.
        const shut = (p: HTMLElement, to?: HTMLElement | null) => {
            const held = p.contains(doc.activeElement);
            p.remove();
            anchor.setAttribute("aria-expanded", "false");
            wvDismissOff(cfg.holder, cfg.key);
            if (!held && !to) return;
            const zp = host.closest("#zotero-tabs-menu-panel");
            const el = to || (zp && zp._filterInput);
            try { if (el) el.focus(); } catch (e) {}
        };
        if (existing) { shut(existing); return; }

        const popup: any = wvHtmlEl(doc, "div");
        popup.id = cfg.id;

        popup.setAttribute("role", "dialog");
        popup.setAttribute("aria-label", anchor.title || "");
        // Its keys stay in it, as the funnel's: the panel's own took Escape and closed the list with it (keyrev141).
        let byKey = false;
        popup.addEventListener("keydown", (e: KeyboardEvent) => {
            e.stopPropagation();
            byKey = e.key === " ";
            if (e.key !== "Escape") return;
            e.preventDefault();
            shut(popup, anchor);
        });
        popup.addEventListener("mousedown", () => { byKey = false; }, true);

        const makeRow = (key: string, labelText: string) => {
            const row: any = wvHtmlEl(doc, "label", "wv-tabs-menu-settings-row");
            const cb: any = wvHtmlEl(doc, "input", "wv-tabs-menu-settings-cb", undefined, row);
            cb.type = "checkbox";
            cb.checked = !!self[key];
            cb.addEventListener("change", () => {
                self[key] = cb.checked;
                try { Zotero.Prefs.set("weavero." + key.replace(/^_/, ""), cb.checked); } catch (e) {}
                cfg.refresh();
                // Zotero's pass ends with the focus in its field (resetFocus): a choice made from the keyboard keeps it.
                if (byKey && cb.isConnected) { this._wvTabsTagFieldGuard(host); cb.focus(); }
            });
            wvHtmlEl(doc, "span", "wv-tabs-menu-settings-label", labelText, row);
            return row;
        };

        for (const [key, msg] of rows) popup.appendChild(makeRow(key, wvStr(msg)));
        host.appendChild(popup);
        this._wvTabsMenuPopWatch(popup, host, anchor);

        cfg.holder[cfg.key] = wvOutsideClick({ panel: popup, keep: [anchor], owner: this,
            onOutside: () => shut(popup) });
        anchor.setAttribute("aria-expanded", "true");
        if (anchor._wvKbOpen) { this._wvTabsTagFieldGuard(host); popup.querySelector("input").focus(); }
    }

    /** The main window's tabs-menu file-type popup, under the funnel button:
     *  the shared builder on the tabs-menu panel (see _wvTabsFilterPopupToggle). */
    _toggleTabsMenuFileTypePopup(win, panel, anchor) {
        this._wvTabsFilterPopupToggle(win, panel, anchor, {
            id: "wv-tabs-menu-filetype-popup",
            libraryRoot: () => panel,
            refresh: () => { this._refreshFileTypeFilterButtonState(panel); this._wvTabsMenuFunnelChanged(panel); },
            holder: this, key: "_wvFileTypeOutsideClose",
        });
        // The keyboard may move into the funnel from Zotero's field at once
        // (Tab), with or without a tag field: the field's blur would take the
        // focus back on the next tick (round 2 N1, 2026-12-12).
        if (panel && panel.querySelector("#wv-tabs-menu-filetype-popup")) this._wvTabsTagFieldGuard(panel);
    }

    /** The main window's tabs-menu settings popup (the gear): the shared
     *  builder; a change re-runs upstream `refreshList`, so the wrapper
     *  rebuilds the panel from a clean state with the new toggle values. */
    _toggleTabsMenuSettingsPopup(win, panel, anchor) {
        this._wvTabsSettingsPopupToggle(win, panel, anchor, {
            id: "wv-tabs-menu-settings-popup",
            refresh: () => { try { panel.refreshList(); } catch (e) { Zotero.debug("[Weavero] settings refresh err: " + (e as Error).message); } },
            holder: this, key: "_wvSettingsOutsideClose",
            // Main window only: the reader window's strip is Weavero's own and
            // its funnel never hid strip tabs (issue #78 Q9: "the settings
            // opened from the gear button with the list all tabs popup").
            rows: [["_tabsMenuFilterTabBar", "weavero-tabs-settings-filter-tab-bar", false]],
        });
    }

    /** Whether any choice of the tabs funnel filters anything: the file type
     *  or the library (the tags join them, issue #78 C). The ONE test behind
     *  every funnel dot, the toolbar button's mark and the popup's clear bar:
     *  the main funnel's dot read the file type alone while the reader's and
     *  the toolbar button's read both, so a library-only choice lit two of
     *  them (issue #78 plan commit 5). */
    _wvTabsFilterAnyActive(): boolean {
        const f = this._tabsMenuFileTypeFilter;
        const lf = this._tabsMenuLibraryFilter;
        return !!((f && (f.include.size > 0 || f.exclude.size > 0)) || (lf && lf.size > 0) || wvTtActive(this._tabsMenuTagFilter));
    }

    _refreshFileTypeFilterButtonState(panel) {
        if (!panel) return;
        const btn = panel.querySelector("#wv-tabs-menu-filetype-btn");
        if (!btn) return;
        btn.classList.toggle("wv-active", this._wvTabsFilterAnyActive());
    }

    /** Does the item of a tab pass the funnel's file types? The items filter's own test (filter.ts
     *  `_attachmentMatchesFileTypeList`): Linked File is the linked files, with a type beside it those of that type, on
     *  Alt+click as well. Zotero's kind of an item never says "linked", and the tile hid every document (2026-12-27).
     *  Note is a choice of its own beside them. null: not known, no item or one not loaded. */
    _wvTabItemPassesFileTypes(item: Zotero.Item | false | null | undefined): boolean | null {
        const f: { include: Set<string>; exclude: Set<string> } | null | undefined = this._tabsMenuFileTypeFilter;
        if (!f || (!f.include.size && !f.exclude.size)) return true;
        const kind = item ? wvAttachmentFileKind(item) : "";
        if (!kind) return null;
        const among = (l: Set<string>): boolean => (kind === "note" ? l.has("note") : this._attachmentMatchesFileTypeList(item, [...l].filter((v) => v !== "note")));
        return !among(f.exclude) && (!f.include.size || among(f.include));
    }

    /** Predicate: does the tab pass the current file-type filter?
     *  Always returns true when no filter is set, or when the tab
     *  is the meta "Library" tab (`zotero-pane` has no item). A tab
     *  whose item is not known does not. */
    _tabPassesFileTypeFilter(win, tabId) {
        const f = this._tabsMenuFileTypeFilter;
        if (!f || (!f.include.size && !f.exclude.size)) return true;
        if (!tabId || wvIsLibraryTabID(tabId)) return true;
        const Zotero_Tabs = win && win.Zotero_Tabs;
        if (!Zotero_Tabs) return true;
        const tab = Zotero_Tabs._tabs.find(t => t.id === tabId);
        if (!tab) return true;
        let item: Zotero.Item | false = false;
        try { item = Zotero.Items.get(tab.data && tab.data.itemID); }
        catch (e) {}
        return this._wvTabItemPassesFileTypes(item) === true;
    }

    /** The same for a row of the list, ANY window's. A row without a known item (library/meta rows, a tab not loaded yet)
     *  passes, so it is never hidden by a file type. */
    _wvRowPassesFileTypes(row: Element): boolean {
        const id = Number(row.getAttribute("data-wv-itemid"));
        return this._wvTabItemPassesFileTypes(id > 0 && Zotero.Items.get(id)) !== false;
    }

    /** Does a row pass the tag chips (issue #78 C)? Its item's tag names, its
     *  own and its parent's (automatic ones as the tag selector shows them,
     *  Q16), through the panel's index; a row without an item -- a library's
     *  home row, the Researchers tab, an itemless row -- carries no tag (Q17
     *  option 2); an item not loaded yet is kept (F4). */
    _rowPassesTagFilter(row: Element, index: WvTmIndex | null): boolean {
        const f: WvTtFilter | undefined = this._tabsMenuTagFilter;
        if (!wvTtActive(f)) return true;
        const iid = Number(row.getAttribute("data-wv-itemid"));
        if (row.hasAttribute("data-wv-home") || !(iid > 0) || !index) return wvTtPasses(null, f);
        const fields = index.get(iid);
        return wvTtPasses(fields ? new Set(wvTmTagNames(fields)) : undefined, f);
    }

    /** Is a library shown by the funnel's library choice? (The row pass keeps
     *  its own copy of this rule, read once per pass.) */
    _wvTabsLibVisible(libID: number): boolean {
        const lf: Map<number, string> | undefined = this._tabsMenuLibraryFilter;
        if (!lf || lf.size === 0) return true;
        const v = lf.get(libID);
        if (v === "exclude") return false;
        if ([...lf.values()].includes("include")) return v === "include";
        return true;
    }

    /** The open tabs of every window as the tag chips see them (plan §3, K1):
     *  each main window's Zotero_Tabs and each Weavero reader window's tabs,
     *  their items' tag names through the panel's index. Never the list's
     *  rows: a session's rows exist only when drawn, saved windows' would
     *  count, and the search removes rows. Items not loaded give no chip. */
    _wvTabsTagTabs(index: WvTmIndex): Array<WvTtTab & { item: Zotero.Item }> {
        const out: Array<WvTtTab & { item: Zotero.Item }> = [];
        const add = (itemID: unknown) => {
            const iid = Number(itemID);
            if (!(iid > 0)) return;
            const got = wvTabsMenuItemOf(iid);
            if (!got || got === "unloaded") return;
            const fields = index.get(iid);
            if (!fields) return;
            out.push({ libraryID: got.libraryID, names: wvTmTagNames(fields).slice(), item: got });
        };
        try {
            for (const w of Zotero.getMainWindows()) {
                const ZT = (w as unknown as { Zotero_Tabs?: { _tabs?: WvTmTabLike[] } }).Zotero_Tabs;
                for (const t of (ZT && Array.isArray(ZT._tabs) ? ZT._tabs : [])) {
                    if (!t || wvIsLibraryTabID(String(t.id)) || t.type === "library") continue;
                    add(t.data && t.data.itemID);
                }
            }
        }
        catch (e) { Zotero.debug("[Weavero] tag chips, main windows err: " + (e as Error).message); }
        try {
            const en = Services.wm.getEnumerator("zotero:reader");
            while (en.hasMoreElements()) {
                const w = en.getNext() as unknown as { _wvWT?: { tabs?: Array<{ itemID?: unknown }> } };
                for (const t of (w && w._wvWT && Array.isArray(w._wvWT.tabs) ? w._wvWT.tabs : [])) add(t && t.itemID);
            }
        }
        catch (e) { Zotero.debug("[Weavero] tag chips, reader windows err: " + (e as Error).message); }
        return out;
    }

    /** The tag block of the tabs funnel (issue #78 C, plan §3): one chip per
     *  tag NAME the open tabs of every window carry, from one tag on (Q11), in
     *  Zotero's order (coloured by position, then emoji, then the collation;
     *  Zotero.Tags.compareTagsOrder takes one library, so the rule is applied
     *  across them, lib/tabs-tags.ts) with a break after the coloured ones; a
     *  muted count of open tabs (Q10); click includes, Alt+click excludes (Q8,
     *  the tiles' tristate); a picked tag keeps its chip at 0; a chip whose
     *  tabs the other choices all hide is faded. */
    _wvTabsTagBlock(doc: Document, popup: HTMLElement, host: Element, changed: () => void) {
        if (!this._tabsMenuTagFilter) this._tabsMenuTagFilter = { include: new Set<string>(), exclude: new Set<string>() };
        const f: WvTtFilter = this._tabsMenuTagFilter;
        const panel = host.closest("#zotero-tabs-menu-panel, #wv-window-tablist-panel") || host;
        const index: WvTmIndex = this._wvTmPanelIndex(panel);
        const tabs = this._wvTabsTagTabs(index);
        const live = new Set<string>();
        for (const t of tabs) {
            if (this._wvTabItemPassesFileTypes(t.item) === false || !this._wvTabsLibVisible(t.libraryID)) continue;
            for (const n of t.names) live.add(n);
        }
        const userLib = Zotero.Libraries.userLibraryID;
        const libName = (id: number) => {
            try {
                const l = Zotero.Libraries.get(id);
                return l ? String(l.name || "") : "";
            }
            catch (e) { return ""; }
        };
        const others = [...new Set(tabs.map((t) => t.libraryID))].filter((id) => id !== userLib)
            .sort((a, b) => libName(a).localeCompare(libName(b)));
        const rank = new Map<number, number>([[userLib, 0]]);
        others.forEach((id, i) => rank.set(id, i + 1));
        const Z = Zotero as unknown as {
            Tags: { getColor(libraryID: number, name: string): { color: string; position: number } | false };
            Utilities: { Internal: { containsEmoji?(s: string): boolean } };
            getLocaleCollation?(): { compareString(mode: number, a: string, b: string): number };
        };
        const chips = wvTtCollect({
            tabs,
            colorOf: (lib, name) => {
                try {
                    const c = Z.Tags.getColor(lib, name);
                    return c ? { color: String(c.color), position: Number(c.position) } : null;
                }
                catch (e) { return null; }
            },
            libRank: (id) => (rank.has(id) ? rank.get(id) as number : rank.size),
            userLibraryID: userLib,
            emoji: (n) => {
                try { return !!(Z.Utilities.Internal.containsEmoji && Z.Utilities.Internal.containsEmoji(n)); }
                catch (e) { return false; }
            },
            picked: [...f.include, ...f.exclude],
        });
        if (!chips.length) return;
        let coll: { compareString(mode: number, a: string, b: string): number } | null = null;
        try { coll = Z.getLocaleCollation ? Z.getLocaleCollation() : null; } catch (e) {}
        const cmp = (a: string, b: string) => (coll ? coll.compareString(1, a, b) : a.localeCompare(b));
        chips.sort((a, b) => wvTtCompare(a, b, cmp));
        // What outlives a redraw of the popup (every choice redraws it): the
        // typed text, and where the keyboard was.
        const st = popup as HTMLElement & { _wvTtQuery?: string; _wvTtRefocus?: boolean; _wvTtFocusTag?: string };
        const toggle = (name: string, alt: boolean, kb: boolean) => {
            wvTriSets(name, f.include, f.exclude, alt);
            st._wvTtFocusTag = kb ? name : undefined;
            changed();
        };
        const picked = new Set<string>([...f.include, ...f.exclude]);
        const initials = (n: string) => String(this._wvSignificantInitials(n) || "");
        const block = wvHtmlEl(doc, "div", "wv-tabs-menu-tag-block");
        let input: HTMLInputElement | null = null;
        if (chips.length >= WV_TT_FIELD_FROM) {
            // From 11 tags a field (Q11), the items filter's own (lib/style.ts
            // wvFilterSearchWrapRules); Zotero's words for the tag selector's.
            const wrap = wvHtmlEl(doc, "div", "wv-filter-search-wrap wv-tabs-tag-field", undefined, block);
            input = wvHtmlEl(doc, "input", "wv-filter-search-input", undefined, wrap) as HTMLInputElement;
            input.type = "text";
            input.placeholder = wvStr("weavero-tabs-tag-field", null, "placeholder");
            input.setAttribute("aria-label", input.placeholder);
            input.value = st._wvTtQuery || "";
        }
        const row: HTMLElement = wvHtmlEl(doc, "div", "wv-tabs-menu-tag-row", undefined, block);
        let shownNow: WvTtChip[] = chips;
        const drawChips = () => {
            row.replaceChildren();
            const query = st._wvTtQuery || "";
            const shown = wvTtShown(chips, query, picked, initials);
            shownNow = shown.chips;
            let prevColored = false;
            for (const c of shown.chips) {
                // The break after the coloured tags, in Zotero's order only.
                if (!query.trim() && prevColored && c.position === null) wvHtmlEl(doc, "div", "wv-tabs-tag-sep", undefined, row);
                prevColored = c.position !== null;
                const colorLibs = c.colors.map((x) => x.libraryIDs.map(libName).join(", ")).join(" / ");
                row.appendChild(this._wvTabsTagChip(doc, c, f, !live.has(c.name), colorLibs, (alt, kb) => toggle(c.name, alt, kb)));
            }
            if (shown.more) wvHtmlEl(doc, "span", "wv-tabs-tag-more", wvStr("weavero-filter-suggest-more", { count: shown.more }), row);
        };
        drawChips();
        if (input) {
            const field = input;
            field.addEventListener("input", () => {
                st._wvTtQuery = field.value;
                drawChips();
            });
            field.addEventListener("keydown", (e: KeyboardEvent) => {
                if (e.key === "Escape" && field.value) {
                    // The text first, then (a second Escape) the popup.
                    e.preventDefault();
                    e.stopPropagation();
                    field.value = "";
                    st._wvTtQuery = "";
                    drawChips();
                }
                else if (e.key === "Enter") {
                    // The first ranked tag that is not picked yet.
                    e.preventDefault();
                    const first = shownNow.find((c) => !picked.has(c.name));
                    if (!first) return;
                    st._wvTtQuery = "";
                    st._wvTtRefocus = true;
                    toggle(first.name, e.altKey, false);
                }
                else if (e.key === "ArrowDown") {
                    e.preventDefault();
                    const b = row.querySelector<HTMLElement>(".wv-tabs-tag-chip");
                    if (b) b.focus();
                }
            });
            this._wvTabsTagFieldGuard(host);
        }
        popup.appendChild(block);
        if (input && st._wvTtRefocus) {
            st._wvTtRefocus = false;
            input.focus();
        }
        else if (st._wvTtFocusTag) {
            const want = st._wvTtFocusTag;
            st._wvTtFocusTag = undefined;
            const b = [...row.querySelectorAll<HTMLElement>(".wv-tabs-tag-chip")].find((x) => x.dataset.tag === want);
            if (b) b.focus();
        }
    }

    /** Keep the tag field's focus inside Zotero's List all Tabs panel (plan §3,
     *  K1; U15 checked in the mirror, tabsMenuPanel.js 2026-12-12): Zotero's own
     *  field, on its blur, takes the focus back on the next tick unless a row's
     *  `.title` / `.close` holds it (`_handleFilterBlur` -> `resetFocus`). A
     *  capture `blur` on the panel stops that one blur when the focus goes to
     *  the tag field or another control of the funnel popup (installed when
     *  the funnel opens), before Zotero's handler on its field. A move it
     *  swallows that then loses its target (a mouse click whose button the
     *  redraw removes) is caught by _wvTabsMenuFunnelChanged, which gives the
     *  focus back to Zotero's field (round 2 S2). Per panel, through
     *  wvListen (a `lazy:` key: replaced by another instance, removed at
     *  destroy); it acts only on that one move, so it stays between openings. */
    _wvTabsTagFieldGuard(host: Element) {
        const panel = host.closest("#zotero-tabs-menu-panel") as (Element & { _filterInput?: Element; _wvPressed?: boolean }) | null;
        if (!panel) return;
        // The gear, its popup and the funnel keep the focus Tab brings them; one a press brings goes back to the field, as
        // ever: the user goes on typing there.
        const BTNS = "#wv-tabs-menu-filetype-btn, #wv-tabs-menu-clear-btn, #wv-tabs-menu-settings-btn, #wv-tabs-menu-settings-popup";
        wvListen(panel, "lazy:tabsMenu:btnPress", "mousedown", () => {
            panel._wvPressed = true;
            wvTimeout(() => { panel._wvPressed = false; }, 0);
        }, true, this._wvWireTag());
        wvListen(panel, "lazy:tabsMenu:tagFieldBlur", "blur", (ev: FocusEvent) => {
            try {
                const to = ev.relatedTarget as Element | null;
                // The tag field, or any control of the funnel popup (a chip
                // refocused after Zotero's redraw, _wvTabsMenuFunnelChanged).
                if (ev.target === panel._filterInput && to && typeof to.closest === "function"
                    && (to.closest(".wv-tabs-tag-field, #wv-tabs-menu-filetype-popup") || (!panel._wvPressed && to.closest(BTNS)))) ev.stopPropagation();
            }
            catch (e) {}
        }, true, this._wvWireTag());
    }

    /** One tag chip (plan §3): the funnel's own tile (wv-filter-opt) with the
     *  name and a muted count; coloured as Zotero's tag selector colours a tag
     *  (lib/style.ts wvFilterTagRules: the dot, the selected fill); when its
     *  libraries colour it differently, one circle per colour with a "/"
     *  between and a tooltip line naming the libraries in that order (Q18; the
     *  selected fill takes the first colour). */
    _wvTabsTagChip(doc: Document, c: WvTtChip, f: WvTtFilter, faded: boolean, colorLibs: string, toggle: (alt: boolean, kb: boolean) => void): HTMLElement {
        const b = wvHtmlEl(doc, "button", "wv-filter-opt wv-tabs-tag-chip") as HTMLButtonElement;
        b.type = "button";
        b.dataset.tag = c.name;
        const inc = f.include.has(c.name), exc = f.exclude.has(c.name);
        if (inc) b.dataset.selected = "true";
        if (exc) b.dataset.excluded = "true";
        b.setAttribute("aria-pressed", inc ? "true" : exc ? "mixed" : "false");
        if (faded) b.classList.add("wv-tabs-tag-faded");
        if (c.emoji) b.classList.add("wv-filter-tag-emoji");
        const paints = c.colors.map((x) => wvTagPaint(x.color)).filter((x): x is string => !!x);
        if (paints.length) {
            b.classList.add("wv-filter-tag-colored");
            b.style.setProperty("--wv-tag-color", paints[0]);
        }
        if (paints.length > 1 && !c.emoji) {
            b.classList.add("wv-tabs-tag-multi");
            const dots = wvHtmlEl(doc, "span", "wv-tabs-tag-dots", undefined, b);
            paints.forEach((paint, i) => {
                if (i) wvHtmlEl(doc, "span", "wv-tabs-tag-slash", "/", dots);
                const d = wvHtmlEl(doc, "span", "wv-tabs-tag-dot", undefined, dots);
                d.style.setProperty("--wv-dot-color", paint);
            });
        }
        wvHtmlEl(doc, "span", "wv-tabs-tag-name", c.name, b);
        wvHtmlEl(doc, "span", "wv-tabs-tag-count", String(c.count), b);
        let tip = wvStr("weavero-tabs-tag-chip", { tag: c.name, count: c.count });
        if (paints.length > 1) tip += "\n" + wvStr("weavero-tabs-tag-chip-colors", { libraries: colorLibs });
        b.title = tip;
        b.addEventListener("click", (e: MouseEvent) => {
            try { e.stopPropagation(); } catch (er) {}
            // detail 0: Enter or Space on the chip; the redraw focuses it again.
            toggle(e.altKey, e.detail === 0);
        });
        return b;
    }

    /** Append an annotation-count badge to a tabs-menu row, using
     *  the same `annotation-12.svg + count` layout the item-pane
     *  attachment row uses (`elements/attachmentRow.js` +
     *  `scss/elements/_attachmentRow.scss`): a 12×12 universal icon
     *  themed via `-moz-context-properties: fill` and a label, both
     *  coloured with `--fill-secondary`. Only renders a non-zero
     *  count — same hide-when-zero rule as the item pane. */
    /** Append / clear a pin glyph at the END of a tabs-menu row based on
     *  the current pinned-tabs pref. Idempotent: always strips the prior
     *  glyph first so the row matches the latest state. */
    _decoratePinIconOnTabsMenuRow(row) {
        try {
            // Strip any prior icon so toggling pin state doesn't stack.
            const prior = row.querySelector(".wv-tabs-menu-pin-icon");
            if (prior) prior.remove();

            const tabId = row.dataset && row.dataset.tabId;
            if (!tabId || wvIsLibraryTabID(tabId)) return;
            const win = winOf(row);
            const doc = row.ownerDocument;
            const Z_Tabs: any = win && (win as any).Zotero_Tabs;
            if (!Z_Tabs || !Array.isArray(Z_Tabs._tabs)) return;
            const tab = Z_Tabs._tabs.find((t: any) => t && t.id === tabId);
            if (!tab) return;
            const key = this._tabPinKey(tab);
            if (!key) return;
            // Only the DESIGNATED pin tab (one per pinned item) gets the
            // glyph; duplicate copies of a pinned item are normal tabs.
            const des = (win as any)._wvPinnedTabIDs;
            if (des instanceof Set) { if (!des.has(tabId)) return; }
            else if (!this._pinnedTabsHas(key.libraryID, key.itemKey)) return;

            // Inline SVG pushpin — themed via currentColor so it adapts
            // to light / dark mode. Built via createElementNS (SVG namespace)
            // because innerHTML on an HTML span doesn't reliably create
            // SVG-namespaced children in Gecko's chrome context.
            const span = wvHtmlEl(doc, "span", "wv-tabs-menu-pin-icon");
            const svg = wvSvgEl(doc, "svg", { viewBox: "0 0 16 16", width: "12", height: "12", fill: "currentColor" });
            wvSvgEl(doc, "path", { d: "M9.5 0v4l2 2v2H8.7L8 14.5 7.3 8H4.5V6l2-2V0h3z" }, svg);
            span.appendChild(svg);
            // Insert just BEFORE the row's close (×) button so the close
            // stays at the row's right edge on hover — Firefox-style:
            // [icon] [title] ........ [pin] [×]. If the row has no close
            // (e.g. the meta library row), fall back to appending.
            const closeBtn = row.querySelector(".zotero-tabs-menu-entry.close");
            if (closeBtn) row.insertBefore(span, closeBtn);
            else row.appendChild(span);
        } catch (e) { Zotero.debug("[Weavero] _decoratePinIconOnTabsMenuRow err: " + e); }
    }

    _addAnnotationCountToRow(row) {
        try {
            // Strip any prior badge so toggling the setting doesn't
            // stack badges on the same row.
            const prior = row.querySelector(".wv-tabs-menu-anncount");
            if (prior) prior.remove();

            const tabId = row.dataset.tabId;
            if (!tabId || wvIsLibraryTabID(tabId)) return;
            const win = winOf(row);
            const doc = row.ownerDocument;
            const Zotero_Tabs = win && win.Zotero_Tabs;
            const tabData = Zotero_Tabs && Zotero_Tabs._tabs.find(
                t => t.id === tabId);
            if (!tabData) return;
            const item = Zotero.Items.get(
                tabData.data && tabData.data.itemID);
            if (!item || typeof item.getAnnotations !== "function") return;
            const annots = item.getAnnotations() || [];
            const n = annots.length;
            if (!n) return;
            const badge = wvHtmlEl(doc, "span", "wv-tabs-menu-anncount");
            badge.title = wvStr("weavero-tabs-annotation-count", { count: n });
            // Icon: same `annotation-12.svg` the item-pane uses,
            // tinted via context-fill / currentColor.
            wvHtmlEl(doc, "span", "wv-tabs-menu-anncount-icon", undefined, badge);
            wvHtmlEl(doc, "span", "wv-tabs-menu-anncount-label", String(n), badge);

            // Insert just before the row's close button so it sits
            // at the right end of the row, not interrupting the title.
            const closeBtn = row.querySelector(
                ".zotero-tabs-menu-entry.close");
            if (closeBtn) row.insertBefore(badge, closeBtn);
            else row.appendChild(badge);
        }
        catch (e) {
            // Annotation lookup can fail mid-import / mid-delete;
            // swallow and skip the badge.
        }
    }
}

const _tabsDescriptors = Object.getOwnPropertyDescriptors(_TabsMixin.prototype);
delete (_tabsDescriptors as any).constructor;
export const tabsMethods = _tabsDescriptors;
