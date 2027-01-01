// Module: bookmarks — a dropdown bookmarks affordance with folders.
//
// A bookmark icon at the top of the collections pane (next to "New
// Collection") opens a dropdown listing the user's bookmarks (items,
// annotations, collections) organized into optional folders. The dropdown
// is a XUL <panel> hosting an HTML list (the same "panel + HTML" pattern
// the filter window uses, #wv-filter-popup) — a native <menupopup> can't
// tint icons, host drag-and-drop, or carry per-row right-click menus.
// Rows show the target's real Zotero icon, navigate on click (modifier-
// aware), can be reordered / nested by drag, and have right-click menus.
//
// Storage (per Claude memory project_weavero_bookmarks_storage): one JSON
// document at `<Zotero data dir>/weavero/bookmarks.json`, behind this thin
// store so the backend can later swap for Zotero's managed synced store.
//
// Data shape (v2 — a tree; v1 flat data is forward-compatible):
//   { version: 2, bookmarks: [
//       { id, type: "item",       libraryID, itemKey,       label, created,
//         kind, annType?, annColor? },
//       { id, type: "collection", libraryID, collectionKey, label, created },
//       { id, type: "folder", name, expanded, created, children: [ … ] }
//   ] }   (annotations are items with itemType 'annotation')
//
//   `kind` (2026-09-21): what the item WAS, remembered at bookmark time --
//   "annotation" (with its annType / annColor) or the Zotero itemType --
//   so an orphan (target deleted) still knows its kind. Zotero keeps
//   nothing about a permanently deleted item beyond its key, so this is
//   the only place the answer can live. Stamped on add and backfilled for
//   every record whose target still resolves (`_bmStampItemKinds`).
//
// (An alternative docked-panel "tab" UI is parked at
// work/saved-variants/bookmarks-panel-variant.ts.)
//
// Mixed onto WeaveroPlugin.prototype from src/index.ts via defineProperties.

import { wvAnnotationAuthor } from "../lib/ann-author";
import { wvOlRemoveLifting } from "../lib/outline-lift";
import { wvTopBox } from "../lib/top-box";
import type { WvJrCalls, WvJrTree } from "./jump-room";
import { wvTabSessionErrText } from "../lib/tab-session";
import { URL_GLOBE_SVG, URL_EXTERNAL_SVG, WV_AMBER_THEMED, WV_FUNNEL_STEM_COLOR, wvRibbonSvg } from "./constants";
import { BM_HOVERCARD_CSS, WV_PIN_ICON_URI } from "./reader-panels";
import { wvPopupHost, wvDismissTooltip, wvSetBoolAttr, wvHtmlEl, winOf, wvTouch } from "../lib/dom";
import { wvOnRealHover } from "../lib/hover";
import { WV_ON_ACCENT, WV_ON_ACCENT_HOVER } from "../lib/on-accent";
import { wvDismissOff, wvOutsideClick } from "../lib/dismiss";
import { wvLivePlugin } from "../lib/live";
import { wvOpenedInstance } from "../lib/compat";
import type { WvOpenWindows } from "./open-state";
import { wvStoreWrite, wvStoreRead, wvStoreRetry } from "../lib/store";
import { wvBmGkDecode, wvBmGkEncode, wvBmGkStamp, wvBmGkChanges, type WvBmGkResolver } from "../lib/bm-groupkey";
import { wvBmFollow, wvKeyMoved, WV_ANN_MOVES } from "../lib/bm-moved-key";
import { wvBmSearchLinks } from "../lib/bm-search";
import { wvBmNameUnsure } from "../lib/bm-name";
import { wvNdLibKey, wvNdLibraryIDOf } from "./nondup";
import { wvPrErrText } from "../lib/prefs-reset";
import { wvTimeout } from "../lib/timers";
import { wvMenuItem, wvMenuImage, wvItemIconURL, wvAttIconFix, wvMenuAlign } from "../lib/menu";
import { wvIsLibraryTabID, wvMainWins, wvOpenLibraryView, wvViewEl, wvViewEls } from "../lib/windows";
import { wvAccel } from "../lib/keys";
import { wvSvgEl } from "../lib/svg";
import { wvFunnelHtmlParts, wvFunnelBoxCss } from "../lib/funnel";
import { wvPaneSidePlace } from "../lib/pane-side";
import { wvDataColor, wvSetIconFill } from "../lib/style";
import { wvLinkColor, wvLinkClassRules } from "../lib/links";
import { wvL10n, wvStr, wvZoteroLabel, wvZoteroText } from "../lib/l10n";
import { wvItemsLockedTip, wvItemsSave, wvUnsavedAfter, wvUnsavedNotice } from "../lib/unsaved";
import { wvOutlineBuildFp } from "../lib/outline-build";
import { wvCollMenuRows } from "../lib/coll-menu";
import type { WvMenuRow } from "../lib/coll-menu";
import { wvBmDid, wvBmMoved, type WvBmChange, type WvBmMoves } from "../lib/bm-undo-label";
import type { WvPinHooks } from "./left-pins";
import { wvBmRemap, type WvRemapper, type WvRemapReader } from "./bm-remap";

/** Whether a bookmark's annotation is saved (lib/bm-moved-key.ts). */
const bmItemThere = (lib: number, key: string): boolean => !!Zotero.Items.getByLibraryAndKey(lib, key);

/** A bookmark that may hold a place on a page (_wvBmLand). */
interface BmPlaced { type: string; id?: string; position?: { pageIndex?: number; rects: number[][] } | null }

// Gecko globals — not in the project's TS lib set (cf. tabs.ts).
declare const IOUtils: any;
declare const PathUtils: any;
declare const Services: any;

const BM_BTN_ID = "wv-bookmarks-toolbar-button";
/** Every Bookmarks button of a window: one per library view, the first view's id plain, the
 *  others' suffixed as their view's ids (Zotero 11); the class since 1.3.0-bml. */
const BM_BTN_SEL = ".wv-bm-tb-button, [id^='" + BM_BTN_ID + "']";
/** A collections tree's view, as the library-row drag source reads it. */
interface WvBmTreeView { selectedTreeRow?: { ref?: { libraryID?: number } } | null }
/** One library-row drag source: its tree and listener. */
interface WvBmLibDrag { tree: Element; onDragStart: (e: Event) => void }
/** A collections tree, as the top-scroll reads it (its virtualized table's windowed list). */
interface WvBmRowTree {
    getRowIndexByID?(id: string): number | false | null;
    tree?: { _jsWindow?: { scrollTo?(px: number): void; getRowPosition?: unknown; _getItemPosition?: unknown }; _rowHeight?: number } | null;
}
/** The window whose clock runs the top-scroll's second pass. */
interface WvBmTickWin { closed?: boolean; setTimeout?(f: () => void, ms: number): unknown }
/** Per main window (never one plugin-wide slot: the last window wired took the others' away,
 *  bookmarks-layouts plan 2026-12-05, shared defect (c)): its collections-menu entry's listeners,
 *  its trees' library-row drag sources. Module WeakMaps, so nothing shows on the window. */
const BM_COLL_MENU: WeakMap<object, { menu: Element; onShowing: (ev: Event) => void; onHidden: (ev: Event) => void }> = new WeakMap();
/** The last place asked of each tree (_bmPlaceRowTop). */
const BM_PLACED: WeakMap<object, object> = new WeakMap();
const BM_LIB_DRAG: WeakMap<object, WvBmLibDrag[]> = new WeakMap();
const BM_POPUP_ID = "wv-bookmarks-popup";       // the <panel>
const BM_INNER_ID = "wv-bookmarks-inner";
const BM_CHIP_POPUP_ID = "wv-bookmarks-chip-popup";   // sibling XUL <panel>
const BM_CHIP_INNER_ID = "wv-bookmarks-chip-inner";
/** The chip popup at its widest, for the room check before it opens: its content's max-width 300, the
 *  10-px padding each side, 8 px of panel padding and a 1-px border each side (338), rounded up. */
const BM_CHIP_PANEL_W = 340;
export const BM_STYLE_ID = "wv-bookmarks-style";
const BM_ROW_MENU_ID = "wv-bm-row-menu";

// Annotation-type SVG glyphs — same paths the reader-sidebar chip popup
// uses (kept in sync with RP_ANN_TYPE_SVG in reader-panels.ts).
const BM_ANN_TYPE_SVG: { [k: string]: string } = {
    highlight:
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none">'
        + '<path fill-rule="evenodd" clip-rule="evenodd" d="M2 2H14V14H2V2ZM1 1H2H14H15V2V14V15H14H2H1V14V2V1ZM13 13L8.75 3H7.25L3 13H4.62985L5.90485 10H10.0952L11.3702 13H13ZM8 5.07023L6.32985 9H9.67015L8 5.07023Z" fill="currentColor"/>'
        + '</svg>',
    underline:
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none">'
        + '<path fill-rule="evenodd" clip-rule="evenodd" d="M13 13L8.75 3H7.25L3 13H4.62985L5.90485 10H10.0952L11.3702 13H13ZM8 5.07023L6.32985 9H9.67015L8 5.07023ZM15 15V14H1V15H15Z" fill="currentColor"/>'
        + '</svg>',
    note:
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none">'
        + '<path d="M7.5 14.5H14.5V1.5H1.5V8.5M7.5 14.5L1.5 8.5M7.5 14.5V8.5H1.5" stroke="currentColor"/>'
        + '</svg>',
    text:
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none">'
        + '<path fill-rule="evenodd" clip-rule="evenodd" d="M13 1.5H3V3H7.24997V14H8.74997V3H13V1.5Z" fill="currentColor"/>'
        + '</svg>',
    image:
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none">'
        + '<path fill-rule="evenodd" clip-rule="evenodd" d="M10.0001 1H6.00015V2H10.0001V1ZM12.0001 4H4.00015V12H12.0001V4ZM3.00015 3V13H13.0001V3H3.00015ZM14.0001 14V12H15V15H12V14H14.0001ZM15.0001 6H14.0001V10H15.0001V6ZM1.0001 6H2.0001V10H1.0001V6ZM6.0001 14H10.0001V15H6.0001V14ZM12.0002 2L14.0003 2.00001L14.0002 4H15.0002V1H12.0002V2ZM2.0001 2.00001V4.00001H1.0001L1.0001 1.00001L4.0001 1.00001V2L2.0001 2.00001ZM4 14L2.00015 14L2.00015 12H1L1 15L4 15V14Z" fill="currentColor"/>'
        + '</svg>',
    ink:
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none">'
        + '<path fill-rule="evenodd" clip-rule="evenodd" d="M12.2379 1.96038C7.35382 -0.685304 3.87074 -0.185451 2.14056 1.6023C1.09277 2.68497 0.770104 4.18435 1.20189 5.49993C0.859503 5.9151 0.586015 6.39922 0.406392 6.94321C-0.251619 8.93602 0.392748 11.5506 3.14369 14.3518L3.55138 13.3325C1.22808 10.8298 0.880354 8.69716 1.35597 7.25675C1.44524 6.98637 1.56492 6.73451 1.70984 6.50322C2.01734 6.9348 2.42776 7.31991 2.94254 7.62876C5.08604 8.91477 7.00043 8.47453 7.78686 7.27398C8.17397 6.68302 8.24618 5.93402 7.87663 5.2695C7.51213 4.61407 6.76938 4.12858 5.69987 3.91011C4.4187 3.64842 3.08109 3.95856 2.04205 4.71173C1.9233 3.869 2.19892 2.97994 2.85915 2.29774C4.12914 0.98549 7.04616 0.285329 11.7616 2.83966L12.2379 1.96038ZM3.45701 6.77126C2.98486 6.48799 2.62971 6.12157 2.39003 5.71152C3.22891 4.98627 4.3888 4.66296 5.49973 4.88988C6.38853 5.07143 6.82496 5.43594 7.00268 5.75551C7.17534 6.06599 7.1528 6.41698 6.95036 6.72602C6.55769 7.32546 5.31375 7.88522 3.45701 6.77126ZM13.2929 4C13.6834 3.60948 14.3166 3.60948 14.7071 4L15.5 4.79289C15.8905 5.18342 15.8905 5.81658 15.5 6.20711L7.42612 14.281C7.33036 14.3767 7.21615 14.4521 7.09041 14.5024L4.6857 15.4642L3.60247 15.8975L4.03576 14.8143L4.99765 12.4096C5.04794 12.2839 5.12325 12.1696 5.21902 12.0739L13.2929 4ZM12.5 6.20715L5.92612 12.781L5.39753 14.1025L6.71902 13.5739L13.2929 7.00004L12.5 6.20715ZM13.2071 5.50004L14 6.29293L14.7929 5.5L14 4.70711L13.2071 5.50004Z" fill="currentColor"/>'
        + '</svg>',
};

// annotationType → Zotero skin icon (mirrors the filter pane's mapping).
const BM_ANNOTATION_ICONS: { [k: string]: string } = {
    highlight: "annotate-highlight.svg",
    underline: "annotate-underline.svg",
    note: "annotate-note.svg",
    image: "annotate-area.svg",
    ink: "annotate-ink.svg",
    text: "annotate-text.svg",
};

// Hollow bookmark-ribbon glyph for the toolbar button — themed via
// `context-fill` (the button sets -moz-context-properties + fill:
// currentColor). Sized at 20×20 to match Zotero's own collections-
// toolbar icons (the native "Add Collection" button uses the
// `chrome://zotero/skin/20/…` icon set), so the bookmark icon visually
// matches its toolbar neighbours.
//
// Uses the 20-unit `BOOKMARK_PATH_20` shared with the reader Bookmarks
// tab: at 20px render, 1 SVG unit = 1 device pixel and the outer
// edges (top, sides, bottom corners, V-apex) land on integer pixel
// rows — razor-sharp top stripe, matching the tab.
// Weavero's ribbon (constants.ts wvRibbonSvg): the bottom half amber through `context-stroke`,
// the button's `stroke` (WV_AMBER_THEMED, _bmMakeToolbarButton).
const BOOKMARK_SVG = wvRibbonSvg(20, "context-fill", "context-stroke");

// Neutral-gray fallback for a row whose target can't be resolved.
export const BM_FALLBACK_DATA_URI = "data:image/svg+xml," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16">'
    + '<path fill="#888" d="M4 1.5h8a1 1 0 0 1 1 1V15l-5-3.2L3 15V2.5a1 1 0 0 1 1-1z"/>'
    + '</svg>');

// "Delete Bookmark" icon — red cross. Intentionally OFF-theme: Weavero's
// delete is one-step destructive (no "Bin" intermediate), so a red colour
// call-out signals danger more clearly than Zotero's themed grey icons.
const BM_DELETE_ICON = "data:image/svg+xml," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16">'
    + '<path d="M4 4l8 8M12 4l-8 8" stroke="#e0483b" stroke-width="2" stroke-linecap="round"/>'
    + '</svg>');

// Type-specific row icons for `position` / `page` / `text` bookmarks.
// Mirror the reader's RP_PIN_EMOJI / RP_BM_RIBBON / RP_TEXT_SVG so the
// same bookmark shows the same glyph in both panels. The library popup
// uses <img> for row icons (can't host inline SVG/text), so the emoji
// is wrapped in an SVG <text> element and the others are data: URIs.
// Page + text use context-fill so they inherit the row's text colour
// via the -moz-context-properties: fill set on the <img>.
// The SAME pushpin drawing as the reader (in-document marker, list rows, menus)
// rather than a platform emoji, so one bookmark shows one pin everywhere.
const BM_PIN_ICON = WV_PIN_ICON_URI;
// Page bookmark uses a SOLID-FILLED ribbon (just the outer half of
// BOOKMARK_PATH, no inner cutout) so it visually contrasts with the
// hollow ribbon used elsewhere for "general bookmarks" (e.g. the
// reader-sidebar tab glyph).
const BM_PAGE_ICON = "data:image/svg+xml," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="context-fill">'
    + '<path d="M4 1H12V15L8 12L4 15Z"/></svg>');
const BM_TEXT_ICON = "data:image/svg+xml," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="context-fill">'
    + '<path d="M3 3H10V5H3ZM3 7H13V9H3ZM3 11H10V13H3Z"/></svg>');

// "+" glyph for the context-menu "Add Bookmark…" item. Uses
// `context-fill` so it inherits `var(--fill-secondary)` from Zotero's
// global `menupopup image` CSS — themes identically to Zotero's own
// menu icons (sets `-moz-context-properties: fill` + `fill:` on every
// menuitem image).
const BM_MENU_ADD_ICON = "data:image/svg+xml," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16">'
    + '<path fill="context-fill" d="M7 7V2h2v5h5v2H9v5H7V9H2V7z"/></svg>');
// Hollow bookmark ribbon for the collections-pane right-click "Bookmark
// Collection" menu item — the SAME glyph as the collections-pane toolbar
// button (shared BOOKMARK_PATH), at the menu's native 16×16 slot and themed
// via `context-fill` like Zotero's own menu icons.
// Its bottom half in the baked funnel amber: Zotero's menu CSS passes `fill` only.
const BM_MENU_BOOKMARK_ICON = "data:image/svg+xml," + encodeURIComponent(
    wvRibbonSvg(16, "context-fill", WV_FUNNEL_STEM_COLOR));
// Globe glyph for the "Add Link…" menu item — the same world icon URL
// bookmarks use, redrawn so its strokes pick up `context-fill` (exposed by
// the menupopup CSS via `-moz-context-properties: fill`) and theme like
// Zotero's own menu icons.
const BM_MENU_LINK_ICON = "data:image/svg+xml," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16"'
    + ' fill="none" stroke="context-fill" stroke-width="1">'
    + '<circle cx="8" cy="8" r="6.5"/><line x1="1.5" y1="8" x2="14.5" y2="8"/>'
    + '<ellipse cx="8" cy="8" rx="3" ry="6.5"/></svg>');
// Folder+plus glyph for "New Folder…" / "New Subfolder…" menu items.
// Redrawn at 16-unit to MATCH the menu's icon slot (chrome forces
// `menuitem-iconic` images to 16×16 — so a 20-unit SVG was being
// scaled 20→16 internally, reintroducing the 0.8× anti-aliasing the
// prior fix tried to remove). Every coordinate sits on a `.5` offset
// so stroke-width 1 centers between pixel rows/columns — each
// horizontal/vertical stroke covers exactly one pixel; only the short
// tab slope retains unavoidable 45° anti-aliasing.
// Filled folder + circle-badge "+" — Zotero-style visual concept,
// authored with SVG arc commands and explicit per-corner radii
// rather than borrowing specific bezier control points. Layered:
//   1. Folder outline (filled ring via evenodd): tab on the LEFT
//      (x 0-4, y 0-2), 1-unit rounded corners at top-left, top-
//      right, and bottom-left. The bottom-right is carved along
//      the badge's outer circle (r=4, large-arc-flag=1 so the
//      arc wraps the badge's right-bottom-left side, not the
//      side facing the folder interior).
//   2. Badge ring: outer r=4 minus inner r=3, centred (11.5, 11.5).
//   3. + cross (3-unit cross with 1-unit-thick arms) filled inside
//      the badge's hollow centre.
const BM_MENU_NEWFOLDER_ICON = "data:image/svg+xml," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="none">'
    + '<path fill-rule="evenodd" fill="context-fill" d="'
    + 'M0 1A1 1 0 0 1 1 0H3.586A1 1 0 0 1 4.293 0.293L6 2H13A1 1 0 0 1 14 3V7.76A4.5 4.5 0 0 0 7.03 12H1A1 1 0 0 1 0 11Z'
    + 'M1 1H3.586L5.293 2.707C5.505 2.919 5.7 3 6 3H13V7.26A4.5 4.5 0 0 0 7.03 11H1Z"/>'
    + '<path fill-rule="evenodd" fill="context-fill" d="'
    + 'M11.5 7A4.5 4.5 0 0 1 16 11.5A4.5 4.5 0 0 1 11.5 16A4.5 4.5 0 0 1 7 11.5A4.5 4.5 0 0 1 11.5 7Z'
    + 'M11.5 8A3.5 3.5 0 0 0 8 11.5A3.5 3.5 0 0 0 11.5 15A3.5 3.5 0 0 0 15 11.5A3.5 3.5 0 0 0 11.5 8Z"/>'
    + '<path fill="context-fill" d="M11 9H12V11H14V12H12V14H11V12H9V11H11Z"/>'
    + '</svg>');

// Row folder glyph for bookmark folder rows — same filled-with-evenodd
// design language as the "New folder" action above (rounded corners,
// left-aligned tab, hollow interior) but with no badge. `context-fill`
// themes the silhouette from the host element's CSS.
// viewBox y-min set to -2 (instead of 0) shifts the rendered folder
// down by 2 units so its visual centre aligns with the row's text
// baseline. The path stays unchanged (folder at SVG y=0-12); only the
// viewBox window moves. The new-folder icon doesn't need this — its
// badge already extends to y=16, so it's already vertically centred.
const BM_FOLDER_ICON = "data:image/svg+xml," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 -2 16 16" fill="none">'
    + '<path fill-rule="evenodd" fill="context-fill" d="'
    + 'M0 1A1 1 0 0 1 1 0H3.586A1 1 0 0 1 4.293 0.293L6 2H13A1 1 0 0 1 14 3V11A1 1 0 0 1 13 12H1A1 1 0 0 1 0 11Z'
    + 'M1 1H3.586L5.293 2.707C5.505 2.919 5.7 3 6 3H13V11H1Z"/></svg>');

// "Add Bookmark" + glyph for the popup toolbar — 20-unit native so the
// 2-unit-thick cross arms land on integer pixel boundaries at the
// toolbar's 20px display size (no sub-pixel blur). Themed via
// `context-fill`. Replaces Zotero's chrome://zotero/skin/20/universal/
// plus.svg which was rendering blurry.
const BM_ADD_ICON = "data:image/svg+xml," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20">'
    + '<path fill="context-fill" d="M9 2H11V9H18V11H11V18H9V11H2V9H9Z"/>'
    + '</svg>');

// "New Folder" action icon for the popup toolbar — same Zotero-style
// design as BM_MENU_NEWFOLDER_ICON, but authored natively in a 20-unit
// viewBox so stroke-width=1 lands on a 1-pixel boundary at the
// toolbar's 20px display size (no sub-pixel blur). Themed via
// `context-fill` / `context-stroke` (the toolbar CSS sets both).
const BM_NEW_FOLDER_ICON = "data:image/svg+xml," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="none">'
    + '<path fill-rule="evenodd" fill="context-fill" d="'
    + 'M0 1A1 1 0 0 1 1 0H4.586A1 1 0 0 1 5.293 0.293L8 3H17A1 1 0 0 1 18 4V11.672A4.5 4.5 0 0 0 10.028 15H1A1 1 0 0 1 0 14Z'
    + 'M1 1H4.586L7.293 3.707C7.505 3.919 7.7 4 8 4H17V10.758A4.5 4.5 0 0 0 10.028 14H1Z"/>'
    + '<circle cx="14.5" cy="14.5" r="4" fill="none" stroke="context-stroke" stroke-width="1"/>'
    + '<path fill="context-fill" d="M14 12H15V14H17V15H15V17H14V15H12V14H14Z"/>'
    + '</svg>');

// "Rename…" icon — uses Zotero's native rename.svg (same icon Zotero
// uses for "Rename Collection"). Themes automatically.
const BM_RENAME_ICON = "chrome://zotero/skin/16/universal/rename.svg";
// "Reset to Original Name" icon — Zotero's native reset.svg (curved arrow),
// the same glyph the reader-side menu uses. Themes automatically.
const BM_RESET_ICON = "chrome://zotero/skin/16/universal/reset.svg";

// Bare-class selectors so the same styles apply in the main panel AND in
// flyout sub-panels (each flyout is a separate <panel>, not nested in the
// main one). The wv-bm-* classes are unique to this module.
const BM_POPUP_CSS = [
    "#" + BM_INNER_ID + ",.wv-bm-flyout-inner{position:relative;display:flex;flex-direction:column;min-width:230px;max-width:340px;max-height:460px;padding:4px;}",
    ".wv-bm-flyout-inner{overflow:auto;}",
    "#" + BM_INNER_ID + " .wv-bm-actions{display:flex;align-items:center;gap:2px;padding:2px 4px;}",
    // padding 0: Zotero's Linux skin pads every button 0.3em 1.5em (_button.scss, the fx140 fix),
    // which a 28-px border box cannot hold -- each tool came out 39 px wide there and the
    // Bookmarks tab's row ran past the collections toolbar (1.3.0-lefttabs on Linux, Zotero 10
    // and 11). The tools' own paddings (Sort, the funnel box) come after this rule.
    ".wv-bm-iconbtn{display:flex;align-items:center;justify-content:center;width:28px;height:28px;padding:0;border:none;background:none;cursor:pointer;border-radius:5px;}",
    // The funnel: the left pane's one funnel box (lib/funnel.ts), 2 + 16 + 8 + 2 = 28 px, Zotero's
    // 16-px funnel at 16 px and its 8-px arrow, the accent dot on the icon's top corner while a
    // chip is on (`wv-bm-lib-filter-active`) -- the collections funnel's box and dot place
    // (coll-funnel.ts CF_CSS). Until 1.3.0-dev.118 it was a 38-px box with the funnel stretched
    // to 20 px. The doubled class out-ranks the tools' 20-px image rule below.
    wvFunnelBoxCss(".wv-bm-iconbtn.wv-bm-funnelbtn", ".wv-bm-lib-filter-active"),
    // In the tools' row (search row closed) the funnel is put away unless it is lit or its
    // popup is open (_bmSyncToolMarks). Three classes: over the box rule's display.
    // PROVISIONAL (open point 1 of the bookmarks-tabs plan's "Open since 2 Dec" list, MJT has
    // not answered): lit, it stays on row 1 right BEFORE the magnifier while the field is closed.
    ".wv-bm-iconbtn.wv-bm-funnelbtn.wv-bm-funnel-off{display:none;}",
    // The row's end group: the magnifier, last and never moving (it gives no width up when
    // the row is short), with the lit funnel right before it. The room goes before the group.
    ".wv-bm-actions>.wv-bm-searchbtn{flex:none;margin-inline-start:auto;}",
    ".wv-bm-actions>.wv-bm-funnelbtn{margin-inline-start:auto;}",
    ".wv-bm-actions>.wv-bm-funnelbtn:not(.wv-bm-funnel-off)+.wv-bm-searchbtn{margin-inline-start:0;}",
    // `funnelAfter` (_bmRenderTools): the funnel right of the magnifier, against it.
    ".wv-bm-actions>.wv-bm-searchbtn+.wv-bm-funnelbtn{margin-inline-start:0;}",
    ".wv-bm-iconbtn:hover{background:var(--fill-quinary,rgba(128,128,128,.16));}",
    ".wv-bm-iconbtn.wv-active{background:var(--fill-quarternary,rgba(128,128,128,.24));}",
    // Sort button grows to fit its FIELD + triangle label when a sort is active.
    // In a row too short for it (the narrowest pane, a sort on, the lit funnel) it is the one
    // that gives way, its end first and cut at its own edge -- never drawn over the next tool.
    ".wv-bm-lib-sortbtn{width:auto;min-width:28px;padding:0 5px;gap:3px;justify-content:flex-start;overflow:hidden;}",
    ".wv-bm-sortlabel{font-size:10px;font-weight:600;color:var(--fill-secondary,#666);white-space:nowrap;}",
    // The triangle is a direct asc/desc toggle (separate from the menu-opening
    // rest of the button) -- pad it into a real hit target with its own hover.
    ".wv-bm-sortdir{font-size:9px;color:var(--fill-secondary,#666);padding:4px 4px;margin:-4px -2px;border-radius:3px;cursor:pointer;}",
    ".wv-bm-sortdir:hover{background:var(--fill-quinary,rgba(128,128,128,.16));}",
    // Active state matches the reader's sort buttons: accent-blue icon +
    // label + triangle with a bluish hover, not the generic grey wv-active
    // tint (user asked for the same blue design, 2026-08-04). The
    // `:hover img` rule below needs the extra-specific override or the
    // generic grey-to-primary hover would win on the icon.
    ".wv-bm-lib-sortbtn.wv-active{background:none;}",
    ".wv-bm-lib-sortbtn.wv-active:hover{background:rgba(94,102,210,.18);}",
    ".wv-bm-lib-sortbtn.wv-active img{fill:var(--color-accent,#5e6ad2);stroke:var(--color-accent,#5e6ad2);}",
    ".wv-bm-lib-sortbtn.wv-active:hover img{fill:var(--color-accent,#5e6ad2);stroke:var(--color-accent,#5e6ad2);}",
    ".wv-bm-lib-sortbtn.wv-active .wv-bm-sortlabel,.wv-bm-lib-sortbtn.wv-active .wv-bm-sortdir{color:var(--color-accent,#5e6ad2);}",
    ".wv-bm-lib-sortbtn.wv-active .wv-bm-sortdir:hover{background:rgba(94,102,210,.30);}",
    // The search row: [field][funnel], 4 px apart as Zotero's Tag Selector row
    // (_tagSelector.scss .tag-selector-filter-container), its sides on the tools row's
    // (4 px), so the funnel ends under the magnifier's column. The field takes what the
    // funnel leaves and may get narrower than an input's own width (min-width 0), or the
    // funnel is pushed out of a narrow pane.
    // The input's side margins are 0, as Zotero's own field there (_search.scss `.search input`,
    // margin 6px 0): Gecko gives every HTML input of a chrome window side margins (global-shared.css
    // `html|input { margin: var(--space-xxsmall) var(--space-xsmall) }`: 3.25 px on Zotero 11,
    // 4 px on Zotero 10, measured as the field's offsets), so the field's box started that far
    // into the row and the funnel sat 7.25 to 8 px after it, not 4 (first run of the guard,
    // 2026-12-02). The block margins stay Gecko's: the row keeps its height.
    "#" + BM_INNER_ID + " .wv-bm-search{display:flex;align-items:center;gap:4px;padding:0 4px 4px;}",
    ".wv-bm-search-field{flex:1 1 auto;min-width:0;display:flex;position:relative;}",
    ".wv-bm-search-input{flex:1;min-width:0;margin-inline:0;padding:4px 24px 4px 8px;font-size:13px;border:1px solid rgba(127,127,127,.35);border-radius:4px;background:rgba(127,127,127,.06);color:inherit;}",
    ".wv-bm-search-input:focus{outline:none;border-color:var(--color-accent,#5e6ad2);}",
    // Clear ("x") inside the field, shown only with a query -- same affordance
    // as the reader bookmark / tabs-menu / native annotation search. Placed
    // against the FIELD (its wrapper), which no longer spans the row.
    ".wv-bm-search-clear{position:absolute;right:6px;top:0;bottom:0;width:16px;display:none;align-items:center;justify-content:center;padding:0;border:none;background:transparent;cursor:pointer;opacity:.75;}",
    ".wv-bm-search-clear:hover{opacity:1;}",
    ".wv-bm-search-clear.wv-visible{display:flex;}",
    ".wv-bm-search-clear svg{width:14px;height:14px;display:block;}",
    ".wv-bm-search-empty{padding:10px 12px;opacity:.55;font-style:italic;}",
    // Chip filter SIDE popup — a separate XUL panel anchored to the
    // right edge of the bookmarks popup. Lives in its own <panel> so the
    // bookmark list stays fully visible while filtering.
    // Chip popup container — color/type tiles now use the same
    // `.wv-filter-opt.wv-filter-opt-icon` class as the library
    // filter popup (constants.ts already provides those rules
    // globally in the chrome window). Only popup-specific layout
    // remains here.
    "#" + BM_CHIP_INNER_ID + "{display:flex;flex-direction:column;gap:6px;padding:8px 10px;min-width:220px;max-width:300px;max-height:520px;overflow:auto;font-size:12px;}",
    "#" + BM_CHIP_INNER_ID + " .wv-bm-chip-bar-lib-empty{padding:4px 2px;opacity:.6;font-style:italic;}",
    "#" + BM_CHIP_INNER_ID + " .wv-bm-chip-row{display:flex;flex-wrap:wrap;gap:4px;}",
    "#" + BM_CHIP_INNER_ID + " .wv-bm-chip{display:inline-flex;align-items:center;gap:4px;padding:1px 7px;font-size:11px;line-height:1.4;border:1px solid rgba(127,127,127,.4);border-radius:10px;cursor:pointer;background:rgba(127,127,127,.06);color:inherit;user-select:none;-moz-user-select:none;}",
    "#" + BM_CHIP_INNER_ID + " .wv-bm-chip:hover{background:rgba(127,127,127,.16);}",
    "#" + BM_CHIP_INNER_ID + " .wv-bm-chip.selected{" + WV_ON_ACCENT + "}",
    "#" + BM_CHIP_INNER_ID + " .wv-bm-chip.excluded{background:rgba(220,72,72,0.16);border-color:rgba(220,72,72,0.95);text-decoration:line-through;}",
    "#" + BM_CHIP_INNER_ID + " .wv-bm-chip-tag-dot{width:7px;height:7px;border-radius:50%;display:inline-block;}",
    // Cap the tag row at ~7 chip rows and let it scroll inside the
    // popup. Same idea as the reader filter popup's `.wv-rf-tags-row`
    // — many tags shouldn't push the rest of the chip popup off-screen.
    // `scrollbar-width:thin` removes the legacy up/down arrow buttons
    // at the top and bottom of the scrollbar (Firefox/Gecko native
    // scrollbar style), leaving just a continuous thumb track.
    "#" + BM_CHIP_INNER_ID + " .wv-bm-chip-row.wv-bm-tags-row{max-height:170px;overflow-y:auto;scrollbar-width:thin;align-content:flex-start;padding-right:2px;}",
    // Inline annotation-type SVGs appended via DOMParser don't carry
    // a sizing class — pin them to 16×16 so they fill the icon area.
    "#" + BM_CHIP_INNER_ID + " .wv-filter-opt-icon svg{width:16px;height:16px;display:block;}",
    // 20px icons in 28px buttons, matching the collections toolbar; dimmed
    // like the toolbar icons and brightening on hover. (The funnel's two
    // pictures keep their own sizes, 16 and 8 px: wvFunnelBoxCss above.)
    ".wv-bm-iconbtn img{width:20px;height:20px;-moz-context-properties:fill,stroke;fill:var(--fill-secondary,rgba(127,127,127,.85));stroke:var(--fill-secondary,rgba(127,127,127,.85));}",
    ".wv-bm-iconbtn:hover img{fill:var(--fill-primary,currentColor);stroke:var(--fill-primary,currentColor);}",
    ".wv-bm-iconbtn svg{width:22px;height:22px;color:var(--fill-secondary,rgba(127,127,127,.85));}",
    ".wv-bm-iconbtn:hover svg{color:var(--fill-primary,currentColor);}",
    ".wv-bm-iconbtn.wv-active svg{color:var(--fill-primary,currentColor);}",
    "#" + BM_INNER_ID + " .wv-bm-sep{height:1px;background:var(--fill-quinary,rgba(128,128,128,.22));margin:4px 2px;}",
    ".wv-bm-scroll{overflow:auto;min-height:0;}",
    ".wv-bm-row{display:flex;align-items:center;gap:6px;padding:4px 8px;cursor:pointer;border-radius:4px;}",
    ".wv-bm-row:hover{background:var(--fill-quinary,rgba(128,128,128,.16));}",
    // The dropdown's own entries of the layout "Button and Section" (_bmRenderPopupTop).
    ".wv-bm-row.wv-bm-popup-top .wv-bm-popup-ico{flex:none;width:16px;height:16px;}",
    ".wv-bm-row.wv-bm-popup-top .wv-bm-label{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}",
    ".wv-bm-row.wv-bm-disabled{opacity:.5;cursor:default;}",
    ".wv-bm-row.wv-bm-disabled:hover{background:none;}",
    ".wv-bm-row.wv-bm-dragging{opacity:.4;}",
    ".wv-bm-row.wv-bm-dragover{box-shadow:inset 0 2px 0 0 var(--color-accent,#4072e5);}",
    ".wv-bm-row.wv-bm-dragover-bottom{box-shadow:inset 0 -2px 0 0 var(--color-accent,#4072e5);}",
    ".wv-bm-row.wv-bm-dragover-into{background:var(--fill-quinary,rgba(128,128,128,.16));box-shadow:inset 0 0 0 2px var(--color-accent,#4072e5);}",
    ".wv-bm-arrow{flex:0 0 auto;margin-left:auto;opacity:.55;padding-left:8px;display:flex;align-items:center;}",
    ".wv-bm-arrow svg{width:12px;height:12px;}",
    ".wv-bm-label{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}",
    ".wv-bm-sublabel{opacity:.55;font-style:italic;}",
    // URL-bookmark labels follow the same scheme palette Weavero uses
    // in notes / reader / item pane. Same hex values; self-contained
    // so the dropdown paints correctly without relying on a global
    // link-colour stylesheet.
    ...wvLinkClassRules(".wv-bm-label"),
    ".wv-bm-empty{padding:8px 10px;opacity:.6;font-size:.9em;}",
    // Orphan bookmark (its Zotero target was deleted/purged): dim the row,
    // strike the label, and show a ⚠ badge. Clicking flashes the row (the
    // click feedback for a missing target) instead of silently doing nothing.
    ".wv-bm-row.wv-bm-missing{opacity:.55;}",
    // A session bookmark while tab sessions are off (session-bookmarks.ts).
    ".wv-bm-session-off{opacity:.55;}",
    ".wv-bm-row.wv-bm-missing .wv-bm-label{text-decoration:line-through;text-decoration-color:rgba(224,72,59,.55);}",
    ".wv-bm-missing-badge{flex:0 0 auto;margin-left:4px;color:#e0483b;font-size:11px;line-height:1;cursor:help;}",
    "@keyframes wv-bm-missing-pulse{0%,100%{background:transparent;}30%{background:rgba(224,72,59,.30);}}",
    ".wv-bm-row.wv-bm-flash{animation:wv-bm-missing-pulse .6s ease;}",
    // The folder-flyout hover card lives in its OWN XUL panel (so it floats
    // beside the clipped flyout, not over its rows). Strip the panel's native
    // chrome so only the card's own bordered/shadowed box shows; a small
    // shadow-margin keeps the card's box-shadow from being clipped.
    "#wv-bm-hovercard-panel{appearance:none;background:transparent;border:0;box-shadow:none;--panel-padding:0;--panel-background:transparent;--panel-border-color:transparent;--panel-shadow-margin:6px;-moz-window-shadow:none;}",
].join("");

// Edit-bookmark dialog: title + (for annotation/location bookmarks) the
// comment, edited together. A bare XUL <panel> hosting HTML fields. Kept in
// its own stylesheet (injected by _bmEnsureEditDialogStyles) so it can also
// be hosted in the reader-window bookmark sidebar's document, not just the
// main-window bookmarks popup.
const BM_EDITDLG_CSS = [
    "#wv-bm-editdlg-panel{appearance:none;--panel-padding:0;}",
    // Opaque background: --material-menu is translucent (meant to overlay a
    // panel's own backdrop), so layer it over an opaque --material-sidepane
    // base — same trick the reader's filter/settings popups use — or content
    // shows through the bare appearance:none panel.
    ".wv-bm-editdlg{display:flex;flex-direction:column;gap:6px;padding:14px;min-width:320px;max-width:460px;background-color:var(--material-sidepane,var(--material-background,#fff));background-image:linear-gradient(var(--material-menu),var(--material-menu));color:var(--fill-primary);border:1px solid var(--material-panedivider,rgba(127,127,127,.4));border-radius:8px;box-shadow:0 6px 22px rgba(0,0,0,.28);}",
    // Draggable title bar — grab it to move the dialog (panel.moveTo). Full-bleed
    // to the box edges via negative margins; the rest of the box keeps its pad.
    ".wv-bm-editdlg-header{margin:-14px -14px 6px -14px;padding:8px 14px;font-size:12px;font-weight:600;opacity:.9;cursor:move;-moz-user-select:none;user-select:none;border-bottom:1px solid var(--material-panedivider,rgba(127,127,127,.4));border-radius:8px 8px 0 0;background:var(--fill-quinary,rgba(127,127,127,.06));}",
    ".wv-bm-editdlg-caption{font-size:10px;font-weight:600;opacity:.65;text-transform:uppercase;letter-spacing:.04em;margin-top:2px;}",
    // margin-inline: Zotero's windows give an input one (global-shared.css: 4px on Zotero 10, 3.25px on 11) and a textarea
    // none, so the Title and URL fields stood to the right of the rest.
    ".wv-bm-editdlg-input,.wv-bm-editdlg-textarea{box-sizing:border-box;width:100%;margin-inline:0;font:inherit;font-size:13px;padding:6px 8px;border-radius:5px;border:1px solid var(--material-panedivider,rgba(127,127,127,.4));background:var(--fill-quinary,rgba(127,127,127,.06));color:inherit;}",
    ".wv-bm-editdlg-textarea{resize:vertical;min-height:68px;line-height:1.4;}",
    ".wv-bm-editdlg-input:focus,.wv-bm-editdlg-textarea:focus{outline:none;border-color:var(--color-accent,#4072e5);}",
    // A comment the user cannot edit: Zotero's grey for the words of what is disabled; it can be selected and copied.
    ".wv-bm-editdlg-textarea:read-only{color:var(--fill-secondary,#7f7f7f);}",
    ".wv-bm-editdlg-textarea:read-only:focus{border-color:var(--material-panedivider,rgba(127,127,127,.4));}",
    ".wv-bm-editdlg-buttons{display:flex;justify-content:flex-end;gap:8px;margin-top:8px;}",
    ".wv-bm-editdlg-btn{font:inherit;font-size:12px;padding:5px 14px;border-radius:5px;border:1px solid var(--material-panedivider,rgba(127,127,127,.4));background:var(--fill-quinary,rgba(127,127,127,.08));color:inherit;cursor:pointer;}",
    ".wv-bm-editdlg-btn:hover{background:var(--fill-quarternary,rgba(127,127,127,.16));}",
    ".wv-bm-editdlg-btn-primary{" + WV_ON_ACCENT + "}",
    ".wv-bm-editdlg-btn-primary:hover{" + WV_ON_ACCENT_HOVER + "}",
    // Original-title row under the Title field — shown only when the title
    // differs from the bookmark's auto-generated original (hidden by default).
    // Three stacked lines: caption, the default title itself, the reset
    // action — a single crowded row read as one blur (user, 2026-08-04).
    ".wv-bm-editdlg-origrow{display:none;margin:-1px 0 3px;font-size:11px;}",
    ".wv-bm-editdlg-origcap{opacity:.55;margin-bottom:1px;}",
    ".wv-bm-editdlg-origlabel{opacity:.85;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-bottom:2px;}",
    ".wv-bm-editdlg-resetlink{display:inline-block;font:inherit;font-size:11px;padding:1px 0;border:none;background:none;color:var(--color-accent,#4072e5);cursor:pointer;text-decoration:underline;border-radius:4px;}",
    ".wv-bm-editdlg-resetlink:hover{filter:brightness(1.12);background:var(--fill-quinary,rgba(127,127,127,.1));text-decoration:none;}",
].join("");
const BM_EDITDLG_STYLE_ID = "wv-bm-editdlg-style";

/** Where the bookmarks' tools and list are drawn (bookmarks.ts _bmRenderTools / _bmListView):
 *  the dropdown -- its filter state the plugin's, reset when it closes -- or a collections
 *  column's pane (bookmarks-pane.ts) -- its window's. */
export interface WvBmSurface {
    kind: "popup" | "pane";
    win: any;
    /** The filter state: the search text, whether the search row is open, the chip bag. */
    fs: { text: string; searchOpen: boolean; chips: any };
    /** Redraw the tools and the list (a toggle, a sort). */
    render(): void;
    /** Redraw the list alone (typing in the search keeps its caret). */
    refresh(): void;
    /** The box the funnel's side popup opens beside (at its right edge). */
    side(): any;
    /** The box the tools are drawn in (it stays; its buttons are replaced by a redraw). */
    tools(): Element | null;
    /** The funnel button drawn now, whose marks follow the chips. */
    funnel(): any;
    /** The side popup just opened (a pane dismisses it on an outside click). */
    onChipOpen?(panel: any, anchorBtn: any): void;
}

/** _wvUnsavedNotice's sentence, by store: bookmarks, outlines, the annotations' sort, order, filter and dates. */
const UNSAVED_TEXT = { bm: "weavero-bm-unsaved", ol: "weavero-outline-unsaved", ann: "weavero-ann-order-unsaved" };

class _BookmarksMixin {
    [k: string]: any;

    /** The dropdown's filter state: the plugin fields it always kept. */
    _bmPopupFs(): any {
        const P: any = this;
        return {
            get text() { return P._bmLibFilterText || ""; },
            set text(v: string) { P._bmLibFilterText = v; },
            get searchOpen() { return !!P._bmLibSearchOpen; },
            set searchOpen(v: boolean) { P._bmLibSearchOpen = v; },
            get chips() { return P._bmLibChipStateBag || null; },
            set chips(v: any) { P._bmLibChipStateBag = v; },
        };
    }

    /** The dropdown as a surface (the tools' and the list's, _bmRenderTools). */
    _bmPopupSurface(win: any): WvBmSurface {
        return {
            kind: "popup",
            win,
            fs: this._bmPopupFs(),
            render: () => this._bmRenderPopupList(win),
            refresh: () => this._bmRefreshPopupList(win),
            side: () => win.document.getElementById(BM_POPUP_ID),
            tools: () => win.document.getElementById(BM_INNER_ID),
            funnel: () => { const i = win.document.getElementById(BM_INNER_ID); return i ? i.querySelector(".wv-bm-iconbtn:has(.wv-bm-funnel-chev)") : null; },
        };
    }

    /** The tools' marks, set IN PLACE on the buttons drawn now -- never by drawing the tools
     *  again: a redraw replaces the node under the pointer between its mousedown and its
     *  click, and the click is lost (a press on Sort or the magnifier while the chip popup was
     *  open only closed the popup, until 1.3.0-dev.118). The funnel: `wv-active` (Zotero's
     *  pressed fill) while its popup is OPEN, and only then -- Zotero keeps that fill for
     *  pressed and open (_toolbarbutton.scss `:active`, `[open="true"]`), and "a filter is on"
     *  is the dot's to say, alone, as on the collections funnel (coll-funnel.ts
     *  `.wv-cf-active`): until the review of 2026-12-02 a chip kept the fill on with the popup
     *  closed, and the two lit funnels of the pane showed two states. `wv-bm-lib-filter-active`
     *  while a chip is on (the dot, which stays once the popup is closed), and, in the tools'
     *  row (the search row closed), `wv-bm-funnel-off` unless one of the two holds -- a lit
     *  funnel is never hidden, an unlit one waits at the end of the search field. A class, not
     *  `hidden`: the button's own `display: flex` would out-rank the attribute. The magnifier:
     *  `wv-active` while the search row is open. The funnel's tooltip follows the chips too
     *  (design rule 4.6: the action, and when the control is on, what is on): lit beside a
     *  closed search row the funnel is the only sign that the list is filtered, and its
     *  collections twin names what it filters (weavero-cf-tb-tip). One place for every path
     *  that changes them: a draw of the tools, a chip, the funnel's click, the popup dismissed,
     *  a surface's refresh. */
    _bmSyncToolMarks(sf: WvBmSurface) {
        try {
            const chips = this._bmChipsOnOf(sf.fs), open = this._bmChipOpen(sf);
            const fb = sf.funnel();
            if (fb) {
                fb.classList.toggle("wv-active", open);
                fb.classList.toggle("wv-bm-lib-filter-active", chips);
                const inRow1 = !!(fb.parentNode && fb.parentNode.classList && fb.parentNode.classList.contains("wv-bm-actions"));
                fb.classList.toggle("wv-bm-funnel-off", inRow1 && !fb.classList.contains("wv-bm-funnel-always") && !(open || chips));
                const tip = chips ? wvStr("weavero-bm-filter-tip-on", { parts: this._bmDescribeChips(sf.fs) }) : wvStr("weavero-bm-filter-tip");
                if (fb.getAttribute("title") !== tip) fb.setAttribute("title", tip);
            }
            const box = sf.tools();
            const sb = box ? box.querySelector(".wv-bm-searchbtn") : null;
            if (sb) sb.classList.toggle("wv-active", !!(sf.fs.searchOpen || sf.fs.text));
        } catch (e) {}
    }

    /** What a surface's chips filter, for its funnel's tooltip: one part per row of the chip
     *  popup and direction that has a chip on, in the popup's order of rows (Kind, Place,
     *  colors, annotation types, tags, people), worded as the collections funnel words its
     *  rows (weavero-cf-part, "only A, B" / "hiding C"; coll-funnel.ts _wvCfDescribe). A color
     *  by Zotero's name for it, one outside the palette by its hex code, as its chip. "" with
     *  no chip on. */
    _bmDescribeChips(fs: WvBmSurface["fs"]): string {
        const s = fs && fs.chips;
        if (!s) return "";
        const palette: { value: string; label: string }[] = this._ANNOTATION_COLORS || [];
        const ANN_TYPES = ["highlight", "underline", "note", "text", "image", "ink"];
        const name: { [dim: string]: (v: string) => string } = {
            bmTypes: (v) => wvStr("weavero-bm-filter-kind-name", { kind: v }),
            places: (v) => this._wvBmPlaceName(Number(v)),
            colors: (v) => { const c = palette.find((d) => d.value === v.toLowerCase()); return c ? c.label : v.toUpperCase(); },
            types: (v) => (ANN_TYPES.includes(v) ? wvStr("weavero-filter-ann-type-" + v) : v),
            tags: (v) => v,
            authors: (v) => v,
        };
        const parts: string[] = [];
        for (const dim of ["bmTypes", "places", "colors", "types", "tags", "authors"]) {
            const inc: string[] = this._wvIsSet(s[dim]) ? Array.from(s[dim], String) : [];
            const exc: string[] = Array.from(this._wvBmChipExcl(s, dim), String);
            if (inc.length) parts.push(wvStr("weavero-cf-part", { mode: "only", names: inc.map(name[dim]).join(", ") }, null));
            if (exc.length) parts.push(wvStr("weavero-cf-part", { mode: "hide", names: exc.map(name[dim]).join(", ") }, null));
        }
        return parts.join(" · ");
    }

    /** Where the caret is in the search field of the tools in `box`, when the field has the
     *  focus (null otherwise): taken before a redraw, which puts it back (_bmRenderTools). */
    _bmSearchCaret(box: Element | null): { start: number; end: number } | null {
        try {
            const inp = box && box.querySelector<HTMLInputElement>(".wv-bm-search-input");
            if (!inp || inp.ownerDocument.activeElement !== inp) return null;
            return { start: inp.selectionStart || 0, end: inp.selectionEnd || 0 };
        } catch (e) { return null; }
    }

    /** The funnel's side popup is open for surface `sf`. */
    _bmChipOpen(sf: WvBmSurface): boolean {
        try {
            const p = sf.win.document.getElementById(BM_CHIP_POPUP_ID);
            return !!p && (p.getAttribute("data-wv-surface") || "popup") === sf.kind;
        } catch (e) { return false; }
    }

    // ---- File-backed store ------------------------------------------------

    _bmDir() {
        return PathUtils.join(Zotero.DataDirectory.dir, "weavero");
    }

    _bmFilePath() {
        return PathUtils.join(this._bmDir(), "bookmarks.json");
    }

    _bmNormalize(doc: any) {
        if (!doc || typeof doc !== "object" || Array.isArray(doc)) {
            return { version: 2, bookmarks: [] };
        }
        const fix = (nodes: any[]): any[] => {
            if (!Array.isArray(nodes)) return [];
            for (const n of nodes) {
                if (n && n.type === "folder") {
                    if (!Array.isArray(n.children)) n.children = [];
                    if (typeof n.expanded !== "boolean") n.expanded = true;
                    fix(n.children);
                }
            }
            return nodes;
        };
        const readerBookmarks = (doc.readerBookmarks && typeof doc.readerBookmarks === "object")
            ? doc.readerBookmarks : {};
        // Per-document bookmark SORT seeds ("lib:key" -> {local, global},
        // each "field:dir") -- the normalizer rebuilds the doc wholesale, so
        // an unlisted field would be silently dropped on the next persist.
        const readerBmSort = (doc.readerBmSort && typeof doc.readerBmSort === "object")
            ? doc.readerBmSort : {};
        const out = { version: doc.version || 2, bookmarks: fix(Array.isArray(doc.bookmarks) ? doc.bookmarks : []), readerBookmarks, readerBmSort };
        // The group-ID move's marker (lib/bm-groupkey.ts): kept, as every listed field.
        if (typeof doc.groupKeys === "number") Object.assign(out, { groupKeys: doc.groupKeys });
        return out;
    }

    /** Copy a store aside before anything is written over it: a file that reads
     *  and parses but has no usable list (edited by hand, another tool). Same
     *  name as a corrupt one's, `<file>.corrupt-<time>`, never over an earlier
     *  copy. False when no copy could be made: the store then runs read-only. */
    async _bmSetAside(path: string): Promise<boolean> {
        let copy = "";
        try {
            await wvStoreRetry("copy aside", path, () => {
                copy = path + ".corrupt-" + Date.now();
                return IOUtils.copy(path, copy, { noOverwrite: true });
            });
            Zotero.debug("[Weavero] " + path + " has no usable list: copied to " + copy + ", what it holds is kept");
            return true;
        }
        catch (e) {
            Zotero.debug("[Weavero] " + path + " has no usable list and could not be copied aside (kept; READ-ONLY this session): " + wvPrErrText(e));
            return false;
        }
    }

    /** A user's edit that a read-only store does not write: said once per store
     *  and session, until clicked. Only a debug line said it before, and the
     *  edit was gone at the next start (r3-bookmarks 5). */
    _wvUnsavedNotice(store: "bm" | "ol" | "ann") {
        wvUnsavedNotice(this, store, UNSAVED_TEXT[store]);
    }

    /** This computer's libraries for the group-ID keying (lib/bm-groupkey.ts, DEC-1):
     *  the ONE "u" / "g<groupID>" rule of nondup.ts (wvNdLibKey / wvNdLibraryIDOf). */
    _bmGroupResolver(): WvBmGkResolver {
        return {
            groupOf: (libraryID: number) => {
                const k = wvNdLibKey(libraryID);
                return /^g\d+$/.test(k) ? Number(k.slice(1)) : null;
            },
            libraryOf: (groupID: number) => wvNdLibraryIDOf("g" + groupID) || null,
        };
    }

    /** The bookmarks file read at load, keyed for this computer (lib/bm-groupkey.ts):
     *  a group's records follow its group ID to this computer's library number; a
     *  group absent here keeps its records, pointing nowhere. When the next write
     *  will change more than the local numbers (the one-time move of records made
     *  before, two entries of one document merged), the file as read is
     *  copied aside first: `bookmarks.json.groupid-<time>.bak`, never removed by
     *  Weavero; `arrived` (a group that comes while Zotero runs): one copy a session is enough, or a first sync of many
     *  groups leaves one for each. Answers whether the move should be written now (the copy is made). */
    async _bmGroupKeysLoad(path: string, arrived?: boolean): Promise<boolean> {
        let st: ReturnType<typeof wvBmGkDecode>;
        try { st = wvBmGkDecode(this._bmDoc, this._bmGroupResolver()); }
        catch (e) { Zotero.debug("[Weavero] bookmarks group keys: decode failed (kept as read): " + wvPrErrText(e)); return false; }
        this._bmAttBmSet = null;   // the documents' keys may have changed, whether or not the file is written now
        if (st.stamped || st.relinked || st.absent || st.merged) {
            Zotero.debug("[Weavero] bookmarks group keys: " + st.stamped + " keyed, " + st.relinked + " relinked, "
                + st.absent + " of groups not on this computer (kept), " + st.merged + " merged");
        }
        if (!wvBmGkChanges(st)) return false;
        // At a start, only the local numbers differ (a folder two computers share): no copy, or each change of computer left one.
        if (!arrived && !st.stamped && !st.merged) return true;
        const me = this as unknown as { _bmGkCopied?: Promise<unknown> | null };
        const bak = path + ".groupid-" + Date.now() + ".bak";
        try {
            if (arrived && me._bmGkCopied != null) { await me._bmGkCopied; return true; }
            await (me._bmGkCopied = wvStoreRetry("bookmarks group-ID backup", bak, () => IOUtils.copy(path, bak, { noOverwrite: true })));
            return true;
        }
        catch (e) {
            me._bmGkCopied = null;
            // No copy: the move is not written now. It is additive (every number and key
            // an older Weavero reads stays), so a later write by the user carries it.
            Zotero.debug("[Weavero] bookmarks group keys: backup failed, move not written now: " + wvPrErrText(e));
            return false;
        }
    }

    /** A group added while Zotero runs (a first sync, a group joined): the bookmarks that waited for it find it at once,
     *  not at the next start, and the file follows, copied aside first as at a load. Nothing of the user's: no undo step.
     *  Guard: test/bm-groupid.spec.js. */
    async _bmGroupArrived() {
        if (!this._bmInitPromise) return;   // read later: the load will know the group
        await this._bmInitPromise;
        if (!this._bmDoc) return;
        const moved = this._bmGroupKeysLoad(this._bmFilePath(), true);   // the memory is changed before its first wait
        this._wvBmUndoSilent = (this._wvBmUndoSilent || 0) + 1;
        try { this._wvBmUndoCapture(true); }
        finally { this._wvBmUndoSilent--; }
        if (await moved) await this._bmPersistSilent();
    }

    // ---- Reader (in-document) bookmarks -----------------------------------
    // Per-attachment bookmarks shown in the reader's Bookmarks tab, split into
    // two manually-ordered, foldered sections:
    //   readerBookmarks[<libraryID>:<itemKey>] = { local: Node[], global: Node[] }
    // `local` = "In this document" (positions/selected-text/this-doc
    // annotations); `global` = "Elsewhere in Zotero" (items/collections/…).
    // A Node is a bookmark record or a folder {id, type:"folder", name,
    // expanded, children: Node[]}. Order within a section is the array order
    // (user-draggable); folders may nest. Bookmark records keep their prior
    // shape (location bookmarks: { id, type:"position"|"text", viewType,
    // location, pageLabel, position?, label }; target bookmarks mirror the
    // collections-pane shapes). A legacy flat array is migrated to
    // {local, global} on first access (see _bmReaderDoc).

    _bmReaderKey(libraryID: number, itemKey: string) {
        return libraryID + ":" + itemKey;
    }

    /** Set of "lib:key" attachment keys that currently have reader bookmarks
     *  (local or global). Cached; invalidated in _bmPersist on any change.
     *  Used by the library "Has Bookmarks" filter for O(1) membership tests. */
    _bmAttachmentsWithReaderBookmarks(): Set<string> {
        if (this._bmAttBmSet) return this._bmAttBmSet;
        const set = new Set<string>();
        try {
            const rb = (this._bmDoc && this._bmDoc.readerBookmarks) || {};
            for (const k of Object.keys(rb)) {
                const e = rb[k] || {};
                if ((e.local && e.local.length) || (e.global && e.global.length)) set.add(k);
            }
        } catch (_) {}
        this._bmAttBmSet = set;
        return set;
    }

    /** True if the attachment (libraryID + itemKey) has reader bookmarks.
     *  READ-ONLY; O(1) after the cached set is built. */
    _bmAttachmentHasReaderBookmarks(libraryID: number, itemKey: string): boolean {
        if (!this._bmDoc) { try { this._bmInit(); } catch (_) {} return false; }
        return this._bmAttachmentsWithReaderBookmarks().has(this._bmReaderKey(libraryID, itemKey));
    }

    _bmReaderStore() {
        if (!this._bmDoc) return {};
        if (!this._bmDoc.readerBookmarks || typeof this._bmDoc.readerBookmarks !== "object") {
            this._bmDoc.readerBookmarks = {};
        }
        return this._bmDoc.readerBookmarks;
    }

    // ---- Curated outline store (Phase 3) --------------------------------
    // Per-attachment curated outline, created lazily on the FIRST edit
    // (copy-on-first-edit). Stored in its OWN file, `<data dir>/weavero/
    // outlines.json`, NOT in bookmarks.json -- the outline is a distinct
    // concept and the file self-identifies as Weavero's. File shape:
    //   { producer: "weavero", schemaVersion: 1, outlines: {
    //       "<libraryID:itemKey>": { importedFrom, importedAt, entries: [
    //           { id, title, indentLevel, position?, url?, source:{…frozen} } ]
    //   } } }
    // (Local, not synced -- same as bookmarks/sessions. `_wvOutlineRoot` is the
    //  in-memory copy; missing/unreadable -> fresh.)

    _wvOutlineFilePath() {
        return PathUtils.join(this._bmDir(), "outlines.json");
    }

    /** Load `outlines.json` into `_wvOutlineRoot` once (cached promise), then
     *  migrate any legacy `readerOutlines` that a dev.13 build wrote into
     *  bookmarks.json. */
    _wvOutlineInit() {
        if (this._wvOutlineInitPromise) return this._wvOutlineInitPromise;
        this._wvOutlineInitPromise = (async () => {
            let root: any = null;
            // lib/store.ts: corrupt -> moved aside, fresh; unreadable -> kept,
            // store read-only this session (a persist must never replace it).
            const r = await wvStoreRead(this._wvOutlineFilePath(), { guard: true });
            if (r.status === "io-error") this._wvOutlineReadOnly = true;
            const j = r.doc;
            const usable = !!(j && j.outlines && typeof j.outlines === "object" && !Array.isArray(j.outlines));
            // Readable, but no outlines in it: the file is copied aside before a write replaces it.
            let odd = false;
            if (r.status === "ok" && !usable) {
                odd = await this._bmSetAside(this._wvOutlineFilePath());
                if (!odd) this._wvOutlineReadOnly = true;
            }
            if (r.status === "ok" && j && typeof j === "object" && !Array.isArray(j)) {
                root = { producer: "weavero", schemaVersion: j.schemaVersion || 1, outlines: usable ? j.outlines : {} };
                // Per-document DISPLAY settings (issue #42: page numbers)
                // ride in the same file under their own key, so a view
                // preference never creates a curated doc and survives
                // "Reset to Original", which deletes the doc.
                if (j.settings && typeof j.settings === "object") root.settings = j.settings;
            }
            if (!root) root = { producer: "weavero", schemaVersion: 1, outlines: {} };
            this._wvOutlineRoot = root;
            try { await this._wvOutlineMigrateFromBookmarks(); } catch (_) {}
            // Its copy is made: write the usable form, or each start would make another copy.
            if (odd) { try { this._wvOutlinePersistSilent(); } catch (_) {} }
            // What the first user write diffs against (undo choke point).
            this._wvOlUndoBaseline();
            return this._wvOutlineRoot;
        })();
        return this._wvOutlineInitPromise;
    }

    /** One-time migration: an early Phase-3 build (dev.13) stored curated
     *  outlines under `readerOutlines` in bookmarks.json. Read that raw (the
     *  bookmarks normalizer drops the key on load), move it into outlines.json,
     *  and rewrite bookmarks.json without it. Idempotent. */
    async _wvOutlineMigrateFromBookmarks() {
        let raw: any = null;
        try { const t: any = await Zotero.File.getContentsAsync(this._bmFilePath()); raw = JSON.parse(t); } catch (_) { return; }
        const ro = raw && raw.readerOutlines;
        if (!ro || typeof ro !== "object" || !Object.keys(ro).length) return;
        let migrated = false;
        for (const key of Object.keys(ro)) {
            if (!this._wvOutlineRoot.outlines[key]) { this._wvOutlineRoot.outlines[key] = ro[key]; migrated = true; }
        }
        if (migrated) await this._wvOutlinePersistSilent();   /* load-time migration: never an undo step */
        // Drop readerOutlines from bookmarks.json (the normalizer already omits
        // it in memory; force a rewrite so the on-disk file is clean).
        try {
            await this._bmInit();
            if (this._bmDoc && (this._bmDoc as any).readerOutlines) delete (this._bmDoc as any).readerOutlines;
            await this._bmPersistSilent(); /* load-time migration: never an undo step */
        } catch (_) {}
    }

    /** Atomic, serialized write of the outline root to outlines.json
     *  (lib/store.ts: per-path chain on the Zotero global). The undo choke
     *  point: every write records its step first (`_wvOlUndoCapture`). */
    _wvOutlinePersist() {
        if (!this._wvOutlineRoot) return Promise.resolve();
        try { this._wvOutlinePinEditsCheck(); }
        catch (e) { Zotero.logError(e as Error); }   // the save goes on
        this._wvOlUndoCapture();
        if (this._wvOutlineReadOnly) {
            Zotero.debug("[Weavero] outlines persist skipped: store is read-only (unreadable at load)");
            if (!this._wvOlUndoSilent) this._wvUnsavedNotice("ol");
            return Promise.resolve();
        }
        this._wvOutlineWriteChain = wvUnsavedAfter(this, "ol", "weavero-outline-title", !!this._wvOlUndoSilent,
            wvStoreWrite(this._wvOutlineFilePath(), this._wvOutlineRoot, { report: true }));
        return this._wvOutlineWriteChain;
    }

    // ---- Outline undo: steps recorded at the write choke point ---------------
    // (survey §3.7, 2026-10-17; until then only add and delete recorded, by
    // hand, and Ctrl+Z after a reorder, rename, region edit or revert undid
    // an older, unrelated step.) Every write of outlines.json diffs each
    // document's curated outline against its last persisted state
    // (`_wvOlUndoLast`, JSON per document key) and records ONE step per
    // changed document: record-level changes with anchored positions, the
    // bookmarks' diff over one flat section (`_wvBmUndoDiff`), plus the
    // document itself appearing ("Create Weavero Outline", the empty state's
    // button) or going away ("Delete Weavero Outline"). The copy a first edit
    // makes of the document's own outline is NOT a step of its own (MJT
    // 2026-10-19): it stays pending (`_wvOlUndoCurated`) and the edit's step
    // starts from "no Weavero outline", so one Ctrl+Z goes back to the
    // document's own outline. Automatic writes -- the href repair, the
    // navigation box a click establishes, the load migration -- go through
    // `_wvOutlinePersistSilent` and patch the baseline; per-document display
    // settings live outside the documents and are never a step. A gesture
    // that writes several times runs inside `_wvUndoBatch`.

    /** The persist used by writes that are NOT user actions. `patches`
     *  ([key, entry id, fields]) are applied to the baseline too, so a
     *  gesture whose capture is pending never takes them for its own. */
    _wvOutlinePersistSilent(patches?: Array<[string, string, any]>) {
        for (const [key, id, fields] of (patches || [])) this._wvOlUndoBaselinePatch(key, id, fields);
        this._wvOlUndoSilent = (this._wvOlUndoSilent || 0) + 1;
        try { return this._wvOutlinePersist(); }
        finally { this._wvOlUndoSilent--; }
    }

    /** The document key's undo scope (= `_wvOutlineUndoScope` of its att). */
    _wvOlUndoScopeOf(key: string): string { return "outline:" + key; }

    /** The entries every step of the document's history touches. The step that makes or deletes the document names them all, so
     *  it is not run under another one: the creation undone alone took the entries added since (2026-12-30). */
    _wvOlUndoEntries(key: string): string[] {
        const st = this._wvUndoStacks().get(this._wvOlUndoScopeOf(key)), out: string[] = [];
        for (const s of st ? [...st.undo, ...st.redo] : []) for (const c of s.data?.changes || []) out.push(String(c.id));
        return out;
    }

    _wvOlUndoBaseline(keys?: string[]) {
        const last = this._wvOlUndoLast || (this._wvOlUndoLast = {});
        const store = this._wvOutlineRoot && this._wvOutlineRoot.outlines || {};
        for (const key of (keys || Object.keys(store))) {
            const d = store[key];
            if (d && Array.isArray(d.entries)) last[key] = JSON.stringify(d); else delete last[key];
            if (this._wvOlUndoCurated) delete this._wvOlUndoCurated[key];
        }
    }

    _wvOlUndoBaselinePatch(key: string, id: string, fields: any) {
        try {
            const last = this._wvOlUndoLast;
            if (!last || last[key] == null) return;
            const d = JSON.parse(last[key]);
            const e = (d.entries || []).find((x: any) => x && String(x.id) === String(id));
            if (!e) return;
            Object.assign(e, JSON.parse(JSON.stringify(fields)));
            last[key] = JSON.stringify(d);
        } catch (e) { Zotero.debug("[Weavero] _wvOlUndoBaselinePatch err: " + e); }
    }

    /** A document's fields other than its entries (importedFrom, ...). */
    _wvOlUndoMeta(d: any): any {
        if (!d) return null;
        const m: any = {};
        for (const k of Object.keys(d)) if (k !== "entries") m[k] = d[k];
        return m;
    }

    /** "Add Outline Entry", "Delete 2 Outline Entries", "Rename Outline
     *  Entry", "Move Outline Entry" (a reorder or re-indent), "Edit Outline
     *  Entry" (region, kind, spacing mark); a mix reads "Edit Outline". The
     *  entries a deletion moved up a level are part of the deletion. */
    _wvOlUndoLabel(changes: any[], docBefore: any, docAfter: any): string {
        if (!docBefore && docAfter) return wvStr("weavero-undo-outline-create");
        if (docBefore && !docAfter) return wvStr("weavero-undo-outline-remove");
        let added = 0, removed = 0, renamed = 0, moved = 0, edited = 0, lifted = 0;
        const without = (r: any, drop: string[]) => { const o: any = {}; for (const k of Object.keys(r)) if (!drop.includes(k)) o[k] = r[k]; return JSON.stringify(o); };
        for (const c of changes) {
            if (!c.before) added++;
            else if (!c.after) removed++;
            else if (!c.moved && c.before.title !== c.after.title && without(c.before, ["title"]) === without(c.after, ["title"])) renamed++;
            else if (without(c.before, ["indentLevel"]) === without(c.after, ["indentLevel"])) {
                if (!c.moved && (c.after.indentLevel || 0) < (c.before.indentLevel || 0)) lifted++; else moved++;
            }
            else edited++;
        }
        if (!removed || added || renamed || moved || edited) moved += lifted;
        const kinds = ([["add", added], ["delete", removed], ["rename", renamed], ["move", moved], ["edit", edited]] as Array<[string, number]>).filter(k => k[1] > 0);
        if (kinds.length !== 1) return wvStr("weavero-undo-outline-mixed");
        const [verb, n] = kinds[0];
        return wvStr("weavero-undo-outline-entries", { action: verb, count: n });
    }

    /** Called by `_wvOutlinePersist` before it writes: a step per document
     *  that changed since the last capture. Inside a batch it waits for the
     *  end of the gesture. */
    _wvOlUndoCapture(flush?: boolean) {
        try {
            if (!this._wvOutlineRoot) return;
            if (!this._wvOlUndoLast) { this._wvOlUndoBaseline(); return; }
            if (!flush && typeof this._wvUndoInBatch === "function" && this._wvUndoInBatch()) {
                this._wvUndoOnBatchEnd("outline", () => this._wvOlUndoCapture(true));
                return;
            }
            const silent = (this._wvOlUndoSilent || 0) > 0;
            const store = this._wvOutlineRoot.outlines || {};
            for (const key of new Set<string>([...Object.keys(this._wvOlUndoLast), ...Object.keys(store)])) {
                this._wvOlUndoCaptureKey(key, silent);
            }
        } catch (e) { Zotero.debug("[Weavero] _wvOlUndoCapture err: " + e); }
    }

    _wvOlUndoCaptureKey(key: string, silent?: boolean) {
        const last = this._wvOlUndoLast || (this._wvOlUndoLast = {});
        const store = (this._wvOutlineRoot && this._wvOutlineRoot.outlines) || {};
        const d = store[key];
        const cur = d && Array.isArray(d.entries) ? JSON.stringify(d) : null;
        const prev = last[key] != null ? last[key] : null;
        if (cur === prev) return;
        // A pending copy (see `_wvOutlineEnsureCurated`): its own write, an
        // automatic write on it, or its deletion leaves the baseline at "no
        // Weavero outline"; the first user edit records from there, and is
        // named after what it changed in the copy.
        let copy: any = null;
        const pending = this._wvOlUndoCurated ? this._wvOlUndoCurated[key] : undefined;
        if (pending !== undefined && prev == null) {
            if (cur == null) { delete this._wvOlUndoCurated[key]; return; }
            if (cur === pending) return;
            if (silent) { this._wvOlUndoCurated[key] = cur; return; }
            delete this._wvOlUndoCurated[key];
            copy = JSON.parse(pending);
        }
        if (cur == null) delete last[key]; else last[key] = cur;
        if (silent) return;
        const before = prev != null ? JSON.parse(prev) : null;
        const after = cur != null ? JSON.parse(cur) : null;
        const changes = this._wvBmUndoDiff({ entries: (before && before.entries) || [] }, { entries: (after && after.entries) || [] });
        const docBefore = this._wvOlUndoMeta(before), docAfter = this._wvOlUndoMeta(after);
        if (!changes.length && JSON.stringify(docBefore) === JSON.stringify(docAfter)) return;
        const label = copy
            ? this._wvOlUndoLabel(this._wvBmUndoDiff({ entries: copy.entries || [] }, { entries: (after && after.entries) || [] }),
                this._wvOlUndoMeta(copy), docAfter)
            : this._wvOlUndoLabel(changes, docBefore, docAfter);
        this._wvUndoPush(this._wvOlUndoScopeOf(key), {
            label,
            type: "outline.doc",
            data: { key, docBefore, docAfter, changes },
        });
    }

    /** Put one document back to the `side` ("before" = undo, "after" = redo)
     *  of a step, record by record on the CURRENT outline: entries the other
     *  side added are removed, changed ones get their fields back, the ones
     *  this side has elsewhere (or not at all) are placed after their
     *  anchors, ascending -- so a run of neighbours re-chains on itself. A
     *  document absent on `side` is deleted; one absent now is recreated.
     *  Persists silently and re-baselines. Returns the ids present on `side`. */
    async _wvOlUndoApply(data: any, side: "before" | "after"): Promise<string[]> {
        await this._wvOutlineInit();
        const store = this._wvOutlineStore();
        const key = data.key;
        const changes: any[] = data.changes || [];
        const meta = side === "before" ? data.docBefore : data.docAfter;
        const other = side === "before" ? "after" : "before";
        const posOf = (c: any) => (side === "before" ? c.bpos : c.apos) || { prevId: null, index: 0 };
        const clone = (r: any) => JSON.parse(JSON.stringify(r));
        if (!meta) {
            // Entries this step does not know stay, and the outline with them.
            const own = new Set(changes.filter(c => c[other]).map(c => String(c.id))), d = store[key];
            if (d && Array.isArray(d.entries)) d.entries = d.entries.filter((e: { id?: string | number } | null) => e && !own.has(String(e.id)));
            if (!d || !d.entries?.length) delete store[key];
        }
        else {
            let d = store[key];
            if (!d || !Array.isArray(d.entries)) d = store[key] = Object.assign(clone(meta), { entries: [] });
            else { for (const k of Object.keys(d)) if (k !== "entries") delete d[k]; Object.assign(d, clone(meta)); }
            const arr: any[] = d.entries;
            const idx = (id: any) => arr.findIndex((x: any) => x && String(x.id) === String(id));
            for (const c of changes) if (c[other] && !c[side]) { const i = idx(c.id); if (i >= 0) arr.splice(i, 1); }
            const place: Array<{ node: any; pos: any }> = [];
            for (const c of changes) {
                if (!c[side]) continue;
                const i = idx(c.id);
                if (i < 0) { place.push({ node: clone(c[side]), pos: posOf(c) }); continue; }
                const e = arr[i];
                for (const k of Object.keys(e)) delete e[k];
                Object.assign(e, clone(c[side]));
                if (c.moved) { arr.splice(i, 1); place.push({ node: e, pos: posOf(c) }); }
            }
            place.sort((a, b) => (a.pos.index || 0) - (b.pos.index || 0));
            for (const p of place) {
                let at = 0;
                if (p.pos.prevId != null) { const pi = idx(p.pos.prevId); at = pi >= 0 ? pi + 1 : Math.min(p.pos.index || 0, arr.length); }
                arr.splice(at, 0, p.node);
            }
        }
        await this._wvOutlinePersistSilent();
        this._wvOlUndoBaseline([key]);
        return meta ? changes.filter(c => c[side]).map(c => String(c.id)) : [];
    }

    /** The per-attachment map (sync; {} until `_wvOutlineInit` has loaded). */
    _wvOutlineStore() {
        if (!this._wvOutlineRoot) { try { this._wvOutlineInit(); } catch (_) {} return {}; }
        if (!this._wvOutlineRoot.outlines || typeof this._wvOutlineRoot.outlines !== "object") {
            this._wvOutlineRoot.outlines = {};
        }
        return this._wvOutlineRoot.outlines;
    }

    /** The curated outline doc for an attachment, or null if none yet. */
    _wvOutlineDoc(libraryID: number, itemKey: string): any {
        return this._wvOutlineStore()[this._bmReaderKey(libraryID, itemKey)] || null;
    }

    /** True if the attachment has a curated (Weavero-edited) outline. */
    _wvOutlineHasCurated(libraryID: number, itemKey: string): boolean {
        const d = this._wvOutlineDoc(libraryID, itemKey);
        return !!(d && Array.isArray(d.entries));
    }

    /** Per-document display settings ({ pageNumbers?: boolean }) or null.
     *  Independent of the curated doc: `outlines.json` -> `settings[key]`.
     *  Sync; {} -> null until `_wvOutlineInit` has loaded. */
    _wvOutlineFileSettings(libraryID: number, itemKey: string): any {
        if (!this._wvOutlineRoot) { try { this._wvOutlineInit(); } catch (_) {} return null; }
        const s = this._wvOutlineRoot.settings;
        const v = s && typeof s === "object" ? s[this._bmReaderKey(libraryID, itemKey)] : null;
        return v && typeof v === "object" ? v : null;
    }

    /** Merge `patch` into the document's display settings and persist. A key
     *  set to `undefined` is removed; an emptied record is dropped from the
     *  file, so "use the global setting" leaves no trace. */
    async _wvOutlineSetFileSettings(libraryID: number, itemKey: string, patch: any): Promise<any> {
        await this._wvOutlineInit();
        const root = this._wvOutlineRoot;
        if (!root.settings || typeof root.settings !== "object") root.settings = {};
        const key = this._bmReaderKey(libraryID, itemKey);
        const cur = (root.settings[key] && typeof root.settings[key] === "object") ? root.settings[key] : {};
        for (const k of Object.keys(patch || {})) {
            if (patch[k] === undefined) delete cur[k]; else cur[k] = patch[k];
        }
        if (Object.keys(cur).length) root.settings[key] = cur; else delete root.settings[key];
        if (!Object.keys(root.settings).length) delete root.settings;
        await this._wvOutlinePersist();
        return root.settings ? (root.settings[key] || null) : null;
    }

    /** Snapshot a plain getOutline2 tree into a curated outline
     *  (copy-on-first-edit). Idempotent: returns the existing curated outline
     *  unchanged if one already exists. The tree ({title,url,position,items})
     *  is flattened depth-first into entries carrying `indentLevel`; each keeps
     *  a frozen `source` snapshot for later re-enrichment / re-import.
     *  The copy joins the undo step of the edit that follows it; `ownStep`
     *  (the "Create Weavero Outline" button) records it as a step of its own. */
    async _wvOutlineEnsureCurated(libraryID: number, itemKey: string, importedFrom: string, tree: any[],
            opts?: { ownStep?: boolean }): Promise<any> {
        await this._wvOutlineInit();
        const store = this._wvOutlineStore();
        const key = this._bmReaderKey(libraryID, itemKey);
        if (store[key] && Array.isArray(store[key].entries)) return store[key];
        const entries: any[] = [];
        const walk = (nodes: any[], depth: number) => {
            for (const n of (nodes || [])) {
                const title = String(n.title == null ? "" : n.title);
                entries.push({
                    id: "wvo-" + Zotero.Utilities.randomString(8),
                    title, indentLevel: depth,
                    position: n.position || null,
                    // EPUB TOC entries anchor by href, not position. Dropping it
                    // here left every curated EPUB entry with NO anchor at all, so
                    // clicking one did nothing (2026-08-24). #34 taught the copy
                    // step to carry href; curation is the OTHER path and was missed.
                    href: n.href || null,
                    url: n.url || null,
                    source: { title, position: n.position || null, href: n.href || null,
                              url: n.url || null, origin: importedFrom },
                });
                walk(n.items, depth + 1);
            }
        };
        walk(tree, 0);
        this._wvOlvOpenKept(libraryID, itemKey, entries.map((e: { id: string }) => e.id));
        // The BASE the user's edits start from (MJT 2026-11-24): which source,
        // the extraction code's fingerprint with the structure data's stamp,
        // and the entries as copied (title, level, page, position). Read by
        // the planned "show my edits" / "newer extraction" / merge (plan P5);
        // a doc without it is an older one.
        let stamp = "";
        try {
            const it: any = Zotero.Items.getByLibraryAndKey(libraryID, itemKey);
            const readers: Array<{ itemID?: number; _iframeWindow?: Window; _wvOutlineCache?: { sdtStamp?: string } } | null>
                = (it && (Zotero.Reader as unknown as { _readers?: [] })._readers) || [];
            for (const r of readers) {
                try {
                    if (!r || r.itemID !== it.id || !r._wvOutlineCache) continue;
                    // A dead reader left in the list may keep an older outline: reading its page
                    // throws (reader.ts _wvReaderPaneSync), and the next one is asked.
                    if (r._iframeWindow && !r._iframeWindow.document) continue;
                    const s = r._wvOutlineCache.sdtStamp;
                    if (typeof s === "string") stamp = s.replace(/\|code:[^|]*$/, "");
                    break;
                } catch (_) {}
            }
        } catch (_) {}
        const base = {
            source: importedFrom,
            version: wvOutlineBuildFp() + (stamp ? "|" + stamp : ""),
            tree: entries.map((e: any) => ({ title: e.title, level: e.indentLevel,
                page: e.position && Number.isInteger(e.position.pageIndex) ? e.position.pageIndex : null,
                position: e.position ? JSON.parse(JSON.stringify(e.position)) : null })),
        };
        // `base` before `entries`: an undo recreates a document as its other
        // fields then its entries (_wvOlUndoApply), and the copy must read back
        // the same.
        store[key] = { importedFrom, importedAt: new Date().toISOString(), base, entries };
        if (opts && opts.ownStep) {
            // Inside a gesture (an undo batch) it is recorded now, before the
            // batch's diff, so it stays a step of its own under the gesture's.
            if (this._wvUndoInBatch && this._wvUndoInBatch()) this._wvOlUndoCaptureKey(key);
        }
        else (this._wvOlUndoCurated || (this._wvOlUndoCurated = {}))[key] = JSON.stringify(store[key]);
        await this._wvOutlinePersist();
        return store[key];
    }

    /** Insert a NEW user-created entry into a curated outline at `atIndex`
     *  (clamped; -1/past-end appends). Mints the id; the caller supplies the
     *  working fields plus a frozen `source` (origin "user" -- user-created
     *  entries freeze their creation-time state exactly like imported ones
     *  freeze the import). Returns the stored entry. */
    async _wvOutlineInsertEntry(libraryID: number, itemKey: string, entry: any, atIndex: number): Promise<any> {
        await this._wvOutlineInit();
        const d = this._wvOutlineDoc(libraryID, itemKey);
        if (!d || !Array.isArray(d.entries)) return null;
        const e = Object.assign({ id: "wvo-" + Zotero.Utilities.randomString(8) }, entry);
        let i = Number.isInteger(atIndex) && atIndex >= 0 ? atIndex : d.entries.length;
        i = Math.min(i, d.entries.length);
        d.entries.splice(i, 0, e);
        await this._wvOutlinePersist();
        return e;
    }

    /** Delete a curated outline entry by id. The entries under it stay, one level up, in its place (lib/outline-lift.ts);
     *  `lift` false: taken out alone, as an old undo step wants it. */
    async _wvOutlineDeleteEntry(libraryID: number, itemKey: string, id: string, lift = true) {
        await this._wvOutlineInit();
        const d = this._wvOutlineDoc(libraryID, itemKey);
        if (!d || !Array.isArray(d.entries)) return;
        const i = d.entries.findIndex((e: any) => e.id === id);
        if (i < 0) return;
        if (lift) wvOlRemoveLifting(d.entries, i); else d.entries.splice(i, 1);
        await this._wvOutlinePersist();
    }

    /** Rename a curated outline entry. */
    async _wvOutlineRenameEntry(libraryID: number, itemKey: string, id: string, title: string) {
        await this._wvOutlineInit();
        const d = this._wvOutlineDoc(libraryID, itemKey);
        if (!d || !Array.isArray(d.entries)) return;
        const e = d.entries.find((x: any) => x.id === id);
        if (e) { e.title = String(title == null ? "" : title); await this._wvOutlinePersist(); }
    }

    /** Mark an entry's title spacing as user-confirmed-OK (or clear the flag),
     *  so the "Fix Spacing" affordance stops offering itself for a title the
     *  heuristic flags but the user says is correct. */
    async _wvOutlineSetSpacingOk(libraryID: number, itemKey: string, id: string, val: boolean) {
        await this._wvOutlineInit();
        const d = this._wvOutlineDoc(libraryID, itemKey);
        if (!d || !Array.isArray(d.entries)) return;
        const e = d.entries.find((x: any) => x.id === id);
        if (e) { if (val) e.spacingOk = true; else delete e.spacingOk; await this._wvOutlinePersist(); }
    }

    /** Set (or clear) an entry's content-type `kind` (e.g. "box" for a sidebar).
     *  Title and position are UNTOUCHED -- only the type tag is added, so a box
     *  is stored like any other outline entry but can render distinctly. A falsy
     *  `kind` removes the tag, making it a normal heading again. */
    async _wvOutlineSetEntryKind(libraryID: number, itemKey: string, id: string, kind: string | null) {
        await this._wvOutlineInit();
        const d = this._wvOutlineDoc(libraryID, itemKey);
        if (!d || !Array.isArray(d.entries)) return;
        const e = d.entries.find((x: any) => x.id === id);
        if (e) { if (kind) e.kind = String(kind); else delete e.kind; await this._wvOutlinePersist(); }
    }

    /** Reset an entry's title to its frozen original (`source.title`). */
    async _wvOutlineResetEntryName(libraryID: number, itemKey: string, id: string) {
        await this._wvOutlineInit();
        const d = this._wvOutlineDoc(libraryID, itemKey);
        if (!d || !Array.isArray(d.entries)) return;
        const e = d.entries.find((x: any) => x.id === id);
        if (e && e.source && typeof e.source.title === "string") {
            e.title = e.source.title;
            await this._wvOutlinePersist();
        }
    }

    /** Persist an entry's ESTABLISHED navigation position (`resolvedPosition`).
     *  The embedded outline's own dests are coarse page-top points; the precise
     *  heading box is recovered ONCE (from the frozen original title) and stored
     *  here, so navigation thereafter uses this saved box directly and never
     *  re-searches the PDF -- editing the display title can't move the target.
     *  A recovery that FAILS stores the coarse point itself, which still counts
     *  as established (so it isn't re-searched every click). */
    async _wvOutlineSetEntryPosition(libraryID: number, itemKey: string, id: string, position: any,
            regionTitle?: string, opts?: { auto?: boolean }) {
        await this._wvOutlineInit();
        const d = this._wvOutlineDoc(libraryID, itemKey);
        if (!d || !Array.isArray(d.entries)) return;
        const e = d.entries.find((x: any) => x.id === id);
        if (e) {
            e.resolvedPosition = position;
            // WHICH title this region was detected from. "Re-detect Region from
            // Title" is only offered while the entry's title differs from this,
            // i.e. only when re-detecting could actually land somewhere new --
            // re-running it against the same text would just redo the same work.
            if (regionTitle != null) e.regionTitle = regionTitle;
            // `auto`: the box a click establishes once (navigation), not a
            // user edit -- never an undo step.
            if (opts && opts.auto) {
                const f: any = { resolvedPosition: position };
                if (regionTitle != null) f.regionTitle = regionTitle;
                await this._wvOutlinePersistSilent([[this._bmReaderKey(libraryID, itemKey), String(id), f]]);
            }
            else await this._wvOutlinePersist();
        }
    }

    /** Reset: discard the curated outline for this attachment (fall back to
     *  embedded/extracted). A plain delete -- resetting IS deleting the Weavero
     *  outline. Gated behind a right-click on the Weavero source option + a
     *  confirm, which is the deliberate-action safety (no backup archive). */
    async _wvOutlineRevert(libraryID: number, itemKey: string) {
        await this._wvOutlineInit();
        delete this._wvOutlineStore()[this._bmReaderKey(libraryID, itemKey)];
        await this._wvOutlinePersist();
    }

    /** Which section a record belongs to, by type/identity (no reader needed —
     *  mirrors _wvReaderBookmarkIsLocal but keyed off the attachment). */
    _bmReaderEntrySection(attLibraryID: number, attItemKey: string, rec: any): "local" | "global" {
        return this._bmReaderEntrySectionOrNull(attLibraryID, attItemKey, rec) || "global";
    }

    /** The same, or null when the record's identity cannot be decided: an
     *  item bookmark whose target or attachment does not resolve. A group
     *  library's items are not loaded at Zotero startup (zotero.js: "Load all
     *  library data except for items"), and a lookup then THROWS -- which the
     *  section repair read as "global": at every startup it moved each
     *  annotation bookmark of a group-library PDF out of This Document and
     *  out of its folders, and the next load moved it back to the root
     *  (dev profile, 2026-10-13). Unknown is not elsewhere. */
    _bmReaderEntrySectionOrNull(attLibraryID: number, attItemKey: string, rec: any): "local" | "global" | null {
        try {
            if (!rec) return "global";
            // URL / app-link bookmarks never point INTO the document —
            // always file them under "Elsewhere in Zotero".
            if (rec.type === "url") return "global";
            // `position` (pin: precise spot with rects), `page` (whole-page
            // bookmark, no rects), and `text` (selected text) are in-doc
            // bookmark types — all local by default unless carrying a
            // cross-doc source ref.
            if (rec.type === "position" || rec.type === "page"
                    || rec.type === "text" || rec.type === "folder") {
                // Folders carry their own section via _section; default local.
                if (rec.type === "folder") return rec._section === "global" ? "global" : "local";
                // A location bookmark carrying a source ref to a DIFFERENT
                // attachment (a text selection dragged from another document)
                // is elsewhere, not in this document.
                if (rec.srcItemKey
                    && (rec.srcLibraryID !== attLibraryID || rec.srcItemKey !== attItemKey)) {
                    return "global";
                }
                return "local";
            }
            if (rec.type === "item") {
                if (rec.libraryID === attLibraryID && rec.itemKey === attItemKey) return "local";
                let it: any = null, att: any = null;
                try {
                    it = Zotero.Items.getByLibraryAndKey(rec.libraryID, rec.itemKey);
                    att = Zotero.Items.getByLibraryAndKey(attLibraryID, attItemKey);
                } catch (_) { return null; }   // not loaded yet
                if (!it || !att) return null;   // gone, or not known here
                if (typeof it.isAnnotation === "function" && it.isAnnotation()
                    && it.parentItemID === att.id) return "local";
                return "global";
            }
        } catch (_) { return null; }
        return "global";
    }

    /** The per-attachment store value as { local: Node[], global: Node[] },
     *  migrating a legacy flat array (split by section) on first access. */
    _bmReaderDoc(libraryID: number, itemKey: string): any {
        const store = this._bmReaderStore();
        const key = this._bmReaderKey(libraryID, itemKey);
        let v = store[key];
        if (Array.isArray(v)) {
            const local: any[] = [], global: any[] = [];
            for (const e of v) (this._bmReaderEntrySection(libraryID, itemKey, e) === "local" ? local : global).push(e);
            v = { local, global };
            store[key] = v;
        } else if (!v || typeof v !== "object") {
            v = { local: [], global: [] };
            store[key] = v;
        } else {
            if (!Array.isArray(v.local)) v.local = [];
            if (!Array.isArray(v.global)) v.global = [];
        }
        return v;
    }

    /** Flattened bookmark records (folders excluded) across BOTH sections —
     *  used for counts and identity checks. */
    _bmReaderList(libraryID: number, itemKey: string): any[] {
        const doc = this._bmReaderDoc(libraryID, itemKey);
        const out: any[] = [];
        const walk = (nodes: any[]) => {
            for (const n of nodes) {
                if (n.type === "folder") walk(n.children || []);
                else out.push(n);
            }
        };
        walk(doc.local); walk(doc.global);
        return out;
    }

    /** Add a bookmark to the appropriate section's root. `rec` carries the
     *  type-specific fields (location bookmark or collections-pane-style
     *  target). Firefox-style list semantics: the same target may be
     *  bookmarked multiple times (filed into several folders, kept as
     *  separate copies, etc.). `opts.allowDuplicate` is accepted for
     *  backward compatibility but has no effect — adds always proceed. */
    async _bmReaderAdd(libraryID: number, itemKey: string, rec: any, _opts?: any) {
        await this._bmInit();
        const doc = this._bmReaderDoc(libraryID, itemKey);
        rec = rec || {};
        // Destination section is always derived from the record's
        // identity (`_bmReaderEntrySection`). No caller override:
        // Elsewhere bookmarks are not allowed in the local section, so a
        // wrong-button add (e.g. picking another doc's item from the
        // "This Document" +) still files correctly under Elsewhere.
        const section = this._bmReaderEntrySection(libraryID, itemKey, rec);
        const entry = Object.assign(
            { id: "wv-" + Zotero.Utilities.randomString(8), type: "position", created: new Date().toISOString() },
            rec);
        // Remember the auto-generated label immutably so a later rename (which
        // overwrites `label` for DISPLAY only) never loses the original text.
        // Bookmark-only: lives in our JSON store, never written to the Zotero item.
        if (entry.type !== "folder" && entry.label && entry.originalLabel == null) {
            entry.originalLabel = entry.label;
        }
        // A text-selection bookmark OWNS its selected text in a dedicated
        // field, exactly as an annotation item owns `annotationText` -- so
        // every reader gets it synchronously and it is separate from the
        // display `label` (which a rename overwrites). Weavero maintains it:
        // stamped here at creation, refreshed by Edit Region (the only path
        // that changes the geometry). At creation label == selection, so seed
        // from it. (Design turn 2026-08-04: "why can't the selected text own
        // its text?" -- it can.)
        if (entry.type === "text" && entry.text == null && entry.label) {
            entry.text = entry.label;
        }
        try { this._bmStampItemKind(entry); } catch (_) {}
        doc[section].push(entry);
        await this._bmPersist();
        // First-bookmark-on-empty-doc transition: tell the reader-panels
        // gate to re-evaluate the Bookmarks tab visibility for any open
        // reader on this attachment, so an auto-hidden tab pops back in.
        try { this._wvReaderRefreshBookmarksTabAll(libraryID, itemKey); } catch (_) {}
        return entry;
    }

    _bmRemap(reader: WvRemapReader, am: WvRemapper, on: boolean) { wvBmRemap(reader, am, on); }
    /** Annotation `from` was converted into `to` (reader-panels.ts _wvAnnKeepRelated): its bookmarks, in the library's list
     *  and in every document's, are put on that one once the reader has saved it (a minute: a sync can hold the database).
     *  Nothing of the user's: no undo step. Guard: test/bookmark-converted.spec.js. */
    async _bmAnnMoved(lib: number, from: string, to: string) {
        wvKeyMoved(WV_ANN_MOVES, lib, from, to);
        for (const until = Date.now() + 60000; !bmItemThere(lib, to) && Date.now() < until;) await new Promise((r) => wvTimeout(r, 100));
        await this._bmInit();
        if (!this._bmDoc) return;
        let n = 0;
        for (const key of this._wvBmUndoKeys()) {
            const tree = this._wvBmUndoTree(key) || {};
            const patches = Object.values(tree).flatMap((nodes) => wvBmFollow(WV_ANN_MOVES, nodes, bmItemThere));
            if (patches.length && this._wvUndoInBatch && this._wvUndoInBatch()) this._wvBmUndoBaselinePatch(key, patches);
            n += patches.length;
        }
        if (!n) return;
        await this._bmPersistSilent();
        for (const p of this._wvReaderVisibleBmReaders()) this._wvReaderRenderBmList(p.reader, p.idoc);
    }

    /** Remove a node (bookmark or folder + its contents) from either section. False when it was not there. */
    async _bmReaderRemove(libraryID: number, itemKey: string, id: string): Promise<boolean> {
        await this._bmInit();
        const doc = this._bmReaderDoc(libraryID, itemKey);
        const loc = this._bmLocate(id, doc.local) || this._bmLocate(id, doc.global);
        if (!loc) return false;
        loc.parentArr.splice(loc.index, 1);
        if (!doc.local.length && !doc.global.length) {
            delete this._bmReaderStore()[this._bmReaderKey(libraryID, itemKey)];
        }
        await this._bmPersist();
        // Last-bookmark-removed transition: re-evaluate the auto-hide
        // gate so the tab vanishes when the doc has become empty.
        try { this._wvReaderRefreshBookmarksTabAll(libraryID, itemKey); } catch (_) {}
        return true;
    }

    /** Rename a bookmark (label) or folder (name) anywhere in either tree. For a
     *  bookmark this sets a CUSTOM display name and flags it `renamed` so the
     *  live source sync no longer overwrites `label`. `originalLabel` is left
     *  alone (it keeps tracking the source). Bookmark-record only — the Zotero
     *  item is never touched. */
    async _bmReaderRename(libraryID: number, itemKey: string, id: string, label: string) {
        await this._bmInit();
        if (!label) return;
        const doc = this._bmReaderDoc(libraryID, itemKey);
        const loc = this._bmLocate(id, doc.local) || this._bmLocate(id, doc.global);
        if (!loc) return;
        if (loc.entry.type === "folder") loc.entry.name = label;
        else { loc.entry.label = label; loc.entry.renamed = true; }
        await this._bmPersist();
    }

    /** Full page-bookmark position edit (Edit Position… dialog): page number,
     *  top/bottom anchor, and comment in one write. The auto label ("Page N",
     *  "Page N (bottom)") refreshes only while the user never renamed it. */
    async _bmReaderSetPageDetails(libraryID: number, itemKey: string, id: string,
        d: { pageIndex: number; anchor: string | null; comment?: string }) {
        await this._bmInit();
        const doc = this._bmReaderDoc(libraryID, itemKey);
        const loc = this._bmLocate(id, doc.local) || this._bmLocate(id, doc.global);
        if (!loc || loc.entry.type !== "page") return;
        const e: any = loc.entry;
        const pageLabel = this._wvBmPageLabelFor({ libraryID, itemKey }, d.pageIndex);
        if (Number.isInteger(d.pageIndex) && d.pageIndex >= 0) {
            e.position = Object.assign({}, e.position, { pageIndex: d.pageIndex });
            e.location = Object.assign({}, e.location, { pageIndex: d.pageIndex });
            e.pageLabel = pageLabel;
        }
        if (d.anchor === "bottom") e.anchor = "bottom"; else delete e.anchor;
        if (d.comment !== undefined) {
            if (d.comment) e.comment = d.comment; else delete e.comment;
        }
        // A page bookmark's ORIGINAL name is derived from where it points, so it
        // follows the page even while a custom label is showing -- otherwise
        // "Reset to Original Name" on a moved bookmark restored the old page's
        // name (2026-07-29). The visible label only follows when not renamed.
        const auto = wvStr("weavero-bm-page-name", { page: String(pageLabel), anchor: d.anchor === "bottom" ? "bottom" : "top" });
        e.originalLabel = auto;
        if (!e.renamed) e.label = auto;
        await this._bmPersist();
    }

    /** The live source name for a bookmark's target — annotation text/comment,
     *  item title, collection/library name, or page. Returns null for targets
     *  with no derivable live source (text selections; deleted items). READ-ONLY:
     *  never writes to the item. */
    _bmReaderDeriveSourceLabel(bm: any, opts?: { liveOnly?: boolean }): string | null {
        try {
            if (!bm) return null;
            switch (bm.type) {
                case "item": {
                    const it: any = Zotero.Items.getByLibraryAndKey(bm.libraryID, bm.itemKey);
                    if (!it) return null;
                    if (it.isAnnotation && it.isAnnotation()) return this._wvReaderAnnLabel(it);
                    let title = "";
                    try { title = it.getDisplayTitle ? it.getDisplayTitle() : (it.getField ? it.getField("title") : ""); } catch (_) {}
                    return title ? String(title) : null;
                }
                case "collection": {
                    const c: any = (bm.collectionKey && Zotero.Collections.getByLibraryAndKey)
                        ? Zotero.Collections.getByLibraryAndKey(bm.libraryID, bm.collectionKey) : null;
                    return (c && c.name) ? String(c.name) : null;
                }
                case "library": {
                    const lib: any = Zotero.Libraries.get(bm.libraryID);
                    return (lib && lib.name) ? String(lib.name) : null;
                }
                case "position": {
                    // Use the live-aware page-label resolver so a pin that
                    // changed pages (drag, re-anchor) tracks the current
                    // PDF label table on every re-render, rather than the
                    // stale `bm.pageLabel` captured at create / last-move
                    // time. The resolver falls back to bm.pageLabel when no
                    // open reader matches.
                    const live = this._bmReaderPageLabel(bm, opts);
                    return live ? wvStr("weavero-bm-page-name", { page: String(live), anchor: "top" }) : null;
                }
                case "page": {
                    // Same live resolver as "position" (+ the anchor suffix).
                    // Without this case, sync never re-derived page-bookmark
                    // names, so labels stamped from raw pageIndex+1 stayed
                    // "Page 16" forever while the p.-column showed the printed
                    // "572" (2026-08-04). `_bmReaderSetPageDetails` keeps
                    // maintaining originalLabel on explicit position edits;
                    // this covers every render in between.
                    const live = this._bmReaderPageLabel(bm, opts);
                    return live
                        ? wvStr("weavero-bm-page-name", { page: String(live), anchor: bm.anchor === "bottom" ? "bottom" : "top" })
                        : null;
                }
                case "treerow": {
                    // A saved search by its own id: its row may be folded away.
                    const sid = /^S(\d+)$/.exec(String(bm.rowID || ""));
                    if (sid) { const s = Zotero.Searches.get(Number(sid[1])); return (s && s.name) ? String(s.name) : null; }
                    // Re-derive the live tree-row name (saved-search / special-
                    // view name) from the rowID via the main window's collections
                    // tree, so a renamed treerow can see + reset to its source
                    // name even when no `originalLabel` snapshot was captured.
                    // `_bmReaderOriginalLabel` falls back to the stored snapshot
                    // when the row isn't currently in the tree.
                    try {
                        const w = Zotero.getMainWindow();
                        const cv = w && w.ZoteroPane && w.ZoteroPane.collectionsView;
                        if (cv && bm.rowID != null && typeof cv.getRow === "function") {
                            for (let i = 0; i < cv.rowCount; i++) {
                                const r = cv.getRow(i);
                                if (r && r.id === bm.rowID && typeof r.getName === "function") {
                                    const nm = r.getName();
                                    return nm ? String(nm) : null;
                                }
                            }
                        }
                    } catch (_) {}
                    return null;
                }
                case "session":
                    // The session's live name (session-bookmarks.ts): null while the
                    // session store cannot tell, never a guess.
                    return this._wvSessBmDefaultName(bm);
                case "text":
                    // A text bookmark OWNS its selected text (`bm.text`, kept
                    // current by Edit Region), so THAT is its default name --
                    // no live re-derivation, no stale snapshot. Legacy records
                    // predating the field fall through to the originalLabel
                    // snapshot below.
                    return (bm.text != null && bm.text !== "") ? String(bm.text) : null;
                default:
                    return null;
            }
        } catch (_) { return null; }
    }

    /** Whether the user has given this bookmark a custom name. Uses the explicit
     *  `renamed` flag; falls back (for pre-flag bookmarks) to comparing label vs
     *  originalLabel. */
    _bmReaderIsRenamed(bm: any): boolean {
        if (!bm || bm.type === "folder") return false;
        if (bm.renamed != null) return !!bm.renamed;
        return bm.originalLabel != null && bm.label !== bm.originalLabel;
    }

    /** The name every list shows for `bm` in place of its stored label: a session's, a collection's or a saved
     *  search's live name, until the user renames the bookmark. Null: the stored label (another kind, a target
     *  that is gone). Draw time only, nothing written back. */
    _bmShownLabel(bm: { id?: string; type?: string; label?: string; rowID?: string; created?: string } | null | undefined): string | null {
        const sess = this._wvSessBmShownLabel(bm);
        if (sess != null) return sess;
        if (!bm || !(bm.type === "collection" || (bm.type === "treerow" && /^S\d+$/.test(bm.rowID || ""))) || this._bmReaderIsRenamed(bm) || wvBmNameUnsure(bm)) return null;
        return this._bmReaderDeriveSourceLabel(bm);
    }

    /** The bookmark's ORIGINAL (auto-generated) name — the live source name when
     *  available, else the last stored `originalLabel`. Used for the tooltip on a
     *  renamed bookmark and for "Reset to original name". READ-ONLY. */
    _bmReaderOriginalLabel(bm: any): string | null {
        if (!bm || bm.type === "folder") return null;
        const live = this._bmReaderDeriveSourceLabel(bm);
        if (live) return live;
        return bm.originalLabel != null ? String(bm.originalLabel) : null;
    }

    /** The page label to show for a bookmark: the stored `pageLabel` (position /
     *  text bookmarks capture it at creation), else — for an annotation item
     *  bookmark — the annotation's live page. Empty string when there's no page.
     *  READ-ONLY. */
    _bmReaderPageLabel(bm: any, opts?: { liveOnly?: boolean }): string {
        try {
            if (!bm) return "";
            // ANNOTATION bookmark → `annotationPageLabel` directly (same as
            // upstream's annotations sidebar; never re-derive, so the two
            // listings always agree).
            if (bm.type === "item") {
                let it: any = null;
                try { it = Zotero.Items.getByLibraryAndKey(bm.libraryID, bm.itemKey); } catch (_) {}
                if (it && it.isAnnotation && it.isAnnotation() && it.annotationPageLabel) {
                    return String(it.annotationPageLabel);
                }
            }
            // PIN / TEXT bookmark → match the ANNOTATIONS-SIDEBAR convention,
            // which uses `annotationPageLabel` stored on each annotation:
            //   1. Look up any annotation on the same pageIndex of this
            //      attachment → use its annotationPageLabel (exact agreement
            //      with the neighbouring sidebar row, even when that label
            //      predates the PDF's label table and is index-style).
            //   2. No annotation there → the PDF's printed label. This is
            //      what an annotation CREATED on that page would get right
            //      now: upstream derives a new annotation's pageLabel as
            //      `_pageLabels[pageIndex] || pageIndex + 1` (reader
            //      pdf-view.js ~910). Skipping this step is how a pin on
            //      printed page 573 got named "Page 17" (2026-08-04).
            //   3. Index + 1 — upstream's own last resort.
            if ((bm.type === "position" || bm.type === "page" || bm.type === "text")
                    && bm.position && Number.isInteger(bm.position.pageIndex)) {
                const pageIndex = bm.position.pageIndex;
                // Find this bookmark's owning attachment. LOCAL records carry
                // no libraryID/itemKey — they're identified only by being in a
                // particular attachment's doc.local list. CROSS-DOC ("global")
                // records carry srcLibraryID/srcItemKey.
                const srcLib = bm.srcLibraryID != null ? bm.srcLibraryID : null;
                const srcKey = bm.srcItemKey || null;
                let att: any = null;
                try {
                    if (srcLib != null && srcKey) {
                        const id = Zotero.Items.getIDFromLibraryAndKey(srcLib, srcKey);
                        if (id) att = Zotero.Items.get(id);
                    } else {
                        const readers: any[] = (Zotero as any).Reader && (Zotero as any).Reader._readers || [];
                        for (const r of readers) {
                            let cand: any = null;
                            try { cand = Zotero.Items.get(r.itemID); } catch (_) {}
                            if (!cand) continue;
                            const rdoc = this._bmReaderDoc(cand.libraryID, cand.key);
                            const owns = !!(rdoc && rdoc.local && rdoc.local.some((n: any) => n && n.id === bm.id));
                            if (owns) { att = cand; break; }
                        }
                    }
                } catch (_) {}
                if (att && att.getAnnotations) {
                    try {
                        for (const a of (att.getAnnotations() || [])) {
                            try {
                                const raw = a.annotationPosition;
                                const pos = (typeof raw === "string") ? JSON.parse(raw) : raw;
                                if (pos && pos.pageIndex === pageIndex
                                        && a.annotationPageLabel) {
                                    return String(a.annotationPageLabel);
                                }
                            } catch (__) {}
                        }
                    } catch (_) {}
                }
                // Step 2: the PDF's printed label, read from the live view of
                // an open reader for this attachment (the label table isn't
                // persisted anywhere Weavero can reach without a view).
                try {
                    if (att) {
                        const readers: any[] = (Zotero as any).Reader && (Zotero as any).Reader._readers || [];
                        for (const r of readers) {
                            if (!r || r.itemID !== att.id) continue;
                            // A dead reader of the document left in the list throws, or has no
                            // inner reader (reader.ts _wvReaderPaneSync): the next one is asked.
                            try {
                                const pv = r._internalReader
                                    && (r._internalReader._primaryView || r._internalReader._lastView);
                                const labels = pv && pv._pageLabels;
                                if (Array.isArray(labels) && labels[pageIndex]) {
                                    return String(labels[pageIndex]);
                                }
                            } catch (__) {}
                        }
                    }
                } catch (_) {}
                // Step 3 — with the stored capture-time label preferred over a
                // raw recount when no reader is open to consult. Not for
                // `liveOnly` (the label SYNC, which persists what it derives):
                // without a reader -- or before its page labels arrive -- this
                // fallback wrote the stale capture-time label ("Page 12" over
                // the printed "Page 568"), and the next render with the
                // reader ready wrote it back (dev profile, 2026-10-13).
                if (opts && opts.liveOnly) return "";
                if (bm.pageLabel) return String(bm.pageLabel);
                return String(pageIndex + 1);
            }
            if (bm.pageLabel) return String(bm.pageLabel);
            return "";
        } catch (_) { return ""; }
    }

    /** Page label for a page of an attachment, for NAMING new/updated
     *  page-anchored bookmarks (and the menu rows that offer them): the same
     *  chain as `_bmReaderPageLabel` (same-page annotation label → the PDF's
     *  printed label → index + 1), via a probe record so creation sites can
     *  never drift from what the list will display. `att` needs
     *  `libraryID`/`itemKey`. */
    _wvBmPageLabelFor(att: any, pageIndex: number): string {
        try {
            if (!att || !Number.isInteger(pageIndex) || pageIndex < 0) {
                return String(((pageIndex as any) || 0) + 1);
            }
            const probe: any = { type: "page", position: { pageIndex },
                srcLibraryID: att.libraryID, srcItemKey: att.itemKey };
            return this._bmReaderPageLabel(probe) || String(pageIndex + 1);
        } catch (_) { return String(pageIndex + 1); }
    }

    /** Keep `originalLabel` in sync with the live source for every bookmark of
     *  this attachment, and (when NOT renamed) `label` too, so default names
     *  track edits to the underlying annotation/item/collection/library. The
     *  original data stays current even for renamed bookmarks where it isn't
     *  displayed. Synchronous in-memory update + one debounced persist if
     *  anything changed. Item never modified. */
    _bmReaderSyncLabels(libraryID: number, itemKey: string) {
        try {
            if (!this._bmDoc) return;
            const doc = this._bmReaderDoc(libraryID, itemKey);
            let changed = false;
            const patches: Array<[string, any]> = [];
            const walk = (nodes: any[]) => {
                for (const n of (nodes || [])) {
                    if (!n) continue;
                    if (n.type === "folder") { walk(n.children || []); continue; }
                    const patch: any = {};
                    const renamed = this._bmReaderIsRenamed(n);
                    if (n.renamed == null) { n.renamed = patch.renamed = renamed; changed = true; }   // migrate old records
                    const derived = this._bmReaderDeriveSourceLabel(n, { liveOnly: true });
                    if (derived != null) {                                            // else no live source — keep stored
                        if (n.originalLabel !== derived) { n.originalLabel = patch.originalLabel = derived; changed = true; }
                        if (!renamed && n.label !== derived) { n.label = patch.label = derived; changed = true; }
                    }
                    if (Object.keys(patch).length && n.id != null) patches.push([String(n.id), patch]);
                }
            };
            walk(doc.local); walk(doc.global);
            if (!changed) return;
            // Inside a gesture the capture waits for the gesture's end and
            // diffs against the baseline: put the synced values there too, or
            // they count as the user's (survey §3.7, 2026-10-17).
            if (this._wvUndoInBatch && this._wvUndoInBatch()) {
                this._wvBmUndoBaselinePatch("rb:" + this._bmReaderKey(libraryID, itemKey), patches);
            }
            this._bmPersistSilent();   // automatic, not a user action
        } catch (_) {}
    }

    /** Reset a bookmark's display name back to the original (live source) name
     *  and clear its renamed flag, so it resumes tracking the source. Bookmark-
     *  record only — the Zotero item is untouched. */
    /** Reset a bookmark's label to its DEFAULT name. With `derivedLabel`, the
     *  caller computed the default live (a TEXT bookmark's default is the text
     *  its region CURRENTLY covers — recomputed like an annotation's name, so
     *  after an Edit Region the reset realigns name and region rather than
     *  restoring history; semantics + "Default Name" wording per user,
     *  2026-08-04). Without it: the live source label (annotation/item/…) or
     *  the stored capture-time label. */
    async _bmReaderResetLabel(libraryID: number, itemKey: string, id: string, derivedLabel?: string) {
        await this._bmInit();
        const doc = this._bmReaderDoc(libraryID, itemKey);
        const loc = this._bmLocate(id, doc.local) || this._bmLocate(id, doc.global);
        if (!loc || loc.entry.type === "folder") return;
        const orig = (derivedLabel != null && derivedLabel !== "")
            ? String(derivedLabel) : this._bmReaderOriginalLabel(loc.entry);
        if (!orig) return;
        loc.entry.label = orig;
        loc.entry.originalLabel = orig;
        loc.entry.renamed = false;
        // Drop any region-history stamp from the short-lived
        // restore-the-region experiment (dev.21) — the default-name model
        // makes the region authoritative, so there is nothing to restore.
        if (loc.entry.origPosition) delete loc.entry.origPosition;
        await this._bmPersist();
    }

    /** Sets of the item + collection keys bookmarked for this attachment — for a
     *  cheap test of whether a changed item/collection affects this pane.
     *  READ-ONLY. */
    _bmReaderBookmarkedKeys(libraryID: number, itemKey: string): { items: Set<string>; collections: Set<string> } {
        const out = { items: new Set<string>(), collections: new Set<string>() };
        try {
            if (!this._bmDoc) return out;
            const doc = this._bmReaderDoc(libraryID, itemKey);
            const walk = (nodes: any[]) => {
                for (const n of (nodes || [])) {
                    if (!n) continue;
                    if (n.type === "folder") { walk(n.children || []); continue; }
                    if (n.type === "item" && n.itemKey) out.items.add(n.itemKey);
                    else if (n.type === "collection" && n.collectionKey) out.collections.add(n.collectionKey);
                }
            };
            walk(doc.local); walk(doc.global);
        } catch (_) {}
        return out;
    }

    /** Reorder / nest `draggedId` relative to `targetId` (mode
     *  before|after|into) WITHIN its section. Cross-section moves are refused
     *  (a bookmark's section is intrinsic to its type). A null target drops at
     *  the dragged item's section root. */
    async _bmReaderMove(libraryID: number, itemKey: string, draggedId: string, targetId: string | null, mode: string) {
        await this._bmInit();
        if (draggedId === targetId) return;
        const doc = this._bmReaderDoc(libraryID, itemKey);
        let srcSection: any = null, src: any = null;
        for (const s of ["local", "global"]) { const f = this._bmLocate(draggedId, doc[s]); if (f) { src = f; srcSection = s; break; } }
        if (!src) return;
        if (targetId) {
            let tgtSection: any = null;
            for (const s of ["local", "global"]) { if (this._bmLocate(targetId, doc[s])) { tgtSection = s; break; } }
            if (tgtSection && tgtSection !== srcSection) return;   // no cross-section moves
        }
        if (src.entry.type === "folder" && targetId && this._bmIsDescendant(targetId, src.entry)) return;
        const arr = doc[srcSection];
        const moved = src.parentArr.splice(src.index, 1)[0];
        if ((mode === "into" || mode === "intotop") && targetId) {
            const t = this._bmLocate(targetId, arr);
            if (t && t.entry.type === "folder") {
                t.entry.children = t.entry.children || [];
                // "intotop" inserts as the FIRST child (the slot just below an
                // expanded folder's header); "into" appends to the end.
                if (mode === "intotop") t.entry.children.unshift(moved);
                else t.entry.children.push(moved);
                t.entry.expanded = true;
            }
            else arr.push(moved);
        } else if (targetId) {
            const t = this._bmLocate(targetId, arr);
            if (!t) arr.push(moved);
            else t.parentArr.splice(t.index + (mode === "after" ? 1 : 0), 0, moved);
        } else {
            arr.push(moved);
        }
        await this._bmPersist();
    }

    /** Create a folder at a section's root, or inside `parentId` (a folder in
     *  the same section) for a subfolder; returns its id. */
    async _bmReaderAddFolder(libraryID: number, itemKey: string, section: "local" | "global", name: string, parentId?: string) {
        await this._bmInit();
        const doc = this._bmReaderDoc(libraryID, itemKey);
        const folder = {
            id: "wv-" + Zotero.Utilities.randomString(8), type: "folder",
            name: name || wvStr("weavero-bm-folder-default-name"), expanded: true, _section: section,
            created: new Date().toISOString(), children: [] as any[],
        };
        let arr: any[] = (section === "global" ? doc.global : doc.local);
        if (parentId) {
            const loc = this._bmLocate(parentId, doc.local) || this._bmLocate(parentId, doc.global);
            if (loc && loc.entry.type === "folder") {
                loc.entry.children = loc.entry.children || [];
                loc.entry.expanded = true;
                arr = loc.entry.children;
            }
        }
        arr.push(folder);
        await this._bmPersist();
        return folder.id;
    }

    /** The bookmark `id` whose place a document's reader shows: one of that document's own, or of the library's, or one
     *  kept under "Elsewhere" in another document. */
    _bmReaderFind(libraryID: number, itemKey: string, id: string): { entry: { type?: string } } | null {
        const doc = this._bmReaderDoc(libraryID, itemKey);
        const near = this._bmLocate(id, doc.local) || this._bmLocate(id, doc.global) || this._bmLocate(id);
        if (near) return near;
        for (const kept of Object.values(this._bmReaderStore() as { [key: string]: { local?: unknown, global?: unknown } | unknown[] | null })) {
            for (const list of Array.isArray(kept) ? [kept] : [kept?.local, kept?.global]) {
                const found = Array.isArray(list) ? this._bmLocate(id, list) : null;
                if (found) return found;
            }
        }
        return null;
    }

    /** Merge updates (e.g. a moved `position` + new pageLabel/label) onto a
     *  bookmark, where it is kept. */
    async _bmReaderUpdatePosition(libraryID: number, itemKey: string, id: string, updates: any) {
        await this._bmInit();
        const loc = this._bmReaderFind(libraryID, itemKey, id);
        if (!loc || loc.entry.type === "folder") return;
        Object.assign(loc.entry, updates || {});
        await this._bmPersist();
    }

    async _bmReaderToggleFolder(libraryID: number, itemKey: string, id: string) {
        await this._bmInit();
        const doc = this._bmReaderDoc(libraryID, itemKey);
        const loc = this._bmLocate(id, doc.local) || this._bmLocate(id, doc.global);
        if (!loc || loc.entry.type !== "folder") return;
        loc.entry.expanded = !loc.entry.expanded;
        await this._bmPersistSilent();
    }

    // ---- Bookmark undo: steps recorded at the write choke point ------------
    // Every bookmark write -- some forty call sites across the reader pane,
    // the library popup and the editors -- ends in `_bmPersist()`. Undo is
    // recorded THERE (MJT 2026-10-01, slice 2), by diffing each store
    // against the state it had after the previous persist: the library tree
    // (key "lib") and each document's {local, global} trees (key
    // "rb:<libraryID>:<itemKey>"). A step is record-level data -- for every
    // touched id, the record before and after (own fields, no children) and
    // its anchored position (section, parent, previous sibling) -- so it
    // replays on whatever the tree looks like later, can be run selectively
    // when later steps touched other ids, and survives a plugin reload like
    // the outline's. Automatic writes (label sync, migrations, folder
    // expand / collapse) go through `_bmPersistSilent` and record nothing;
    // `expanded` is view state and never counts as a change. One gesture
    // that writes several times runs inside `_wvUndoBatch`, which defers
    // the capture to the end of the gesture (one step per store, linked);
    // an automatic change in between also patches the pending baseline
    // (`_wvBmUndoBaselinePatch`), or it would count as the user's.

    /** The persist used by writes that are NOT user actions. */
    _bmPersistSilent() {
        this._wvBmUndoSilent = (this._wvBmUndoSilent || 0) + 1;
        try { return this._bmPersist(); }
        finally { this._wvBmUndoSilent--; }
    }

    _wvBmUndoScope(key: string): string {
        return key === "lib" ? "bookmarks:lib" : "bookmarks:" + key.slice(3);
    }

    _wvBmUndoKeys(): string[] {
        const out = ["lib"];
        try {
            const rb = (this._bmDoc && this._bmDoc.readerBookmarks) || {};
            for (const k of Object.keys(rb)) {
                const v = rb[k];
                if (v && typeof v === "object" && !Array.isArray(v)) out.push("rb:" + k);
            }
        } catch (_) {}
        return out;
    }

    /** The LIVE section arrays of a store key, or null when the key holds
     *  nothing (a document whose last bookmark went away). */
    _wvBmUndoTree(key: string, create?: boolean): { [section: string]: any[] } | null {
        if (!this._bmDoc) return null;
        if (key === "lib") return { root: this._bmRootArray() };
        const k = key.slice(3);
        if (create) {
            const i = k.indexOf(":");
            const doc = this._bmReaderDoc(parseInt(k.slice(0, i), 10), k.slice(i + 1));
            return { local: doc.local, global: doc.global };
        }
        const v = this._bmDoc.readerBookmarks && this._bmDoc.readerBookmarks[k];
        if (!v || typeof v !== "object" || Array.isArray(v)) return null;
        return { local: v.local || [], global: v.global || [] };
    }

    /** Remember the current state of every store key (or the given ones) as
     *  the state the next capture diffs against. */
    _wvBmUndoBaseline(keys?: string[]) {
        const last = this._wvBmUndoLast || (this._wvBmUndoLast = {});
        for (const key of (keys || this._wvBmUndoKeys())) {
            const t = this._wvBmUndoTree(key);
            if (t) last[key] = JSON.stringify(t); else delete last[key];
        }
    }

    /** An AUTOMATIC change made while a gesture's capture is pending: apply
     *  it to the baseline as well, so the end-of-gesture diff never sees it.
     *  `patches` = [record id, fields]; a record the baseline does not hold
     *  (added by the gesture itself) is left alone -- its add carries it. */
    _wvBmUndoBaselinePatch(key: string, patches: Array<[string, any]>) {
        try {
            const last = this._wvBmUndoLast;
            if (!last || last[key] == null || !patches.length) return;
            const t = JSON.parse(last[key]);
            const byId = new Map<string, any>();
            const walk = (arr: any[]) => { for (const n of (arr || [])) { if (!n) continue; if (n.id != null) byId.set(String(n.id), n); if (Array.isArray(n.children)) walk(n.children); } };
            for (const s of Object.keys(t)) walk(t[s]);
            let hit = false;
            for (const [id, fields] of patches) { const n = byId.get(id); if (n) { Object.assign(n, fields); hit = true; } }
            if (hit) last[key] = JSON.stringify(t);
        } catch (e) { Zotero.debug("[Weavero] _wvBmUndoBaselinePatch err: " + e); }
    }

    /** Fields Weavero DERIVES and maintains itself (the reading-order key
     *  and its bookkeeping): never part of an undo step -- a change to them
     *  alone is no step, and an undo keeps the live values (they are
     *  recomputed for the restored position anyway). 2026-10-05: the
     *  background sortIndex save after "Add Selected Text to Bookmarks"
     *  showed up as a second step, "Edit Bookmark". */
    _wvBmUndoDerived(k: string): boolean {
        return k === "sortIndex" || k === "sortIndexPos" || k === "sortIndexAlgo" || k === "_sortIndexTried"
            || k === "_wvDomSortTried" || k === "sortIndexDom" || k === "sortIndexAnn" || k === "sortIndexAnnAlgo" || k === "sortIndexAnnFrom";
    }

    /** id -> {rec, pos} for every node of a tree; `rec` = own fields without
     *  children / expanded / derived fields; `pos` = where it sits. */
    _wvBmUndoFlat(sections: { [section: string]: any[] }): Map<string, { rec: any; pos: any }> {
        const out = new Map<string, { rec: any; pos: any }>();
        const walk = (arr: any[], section: string, parentId: string | null, depth: number) => {
            for (let i = 0; i < arr.length; i++) {
                const n = arr[i];
                if (!n || n.id == null) continue;
                const rec: any = {};
                for (const k of Object.keys(n)) if (k !== "children" && k !== "expanded" && !this._wvBmUndoDerived(k)) rec[k] = n[k];
                const prev = i > 0 && arr[i - 1] && arr[i - 1].id != null ? String(arr[i - 1].id) : null;
                out.set(String(n.id), { rec, pos: { section, parentId, prevId: prev, index: i, depth } });
                if (n.type === "folder" && Array.isArray(n.children)) walk(n.children, section, String(n.id), depth + 1);
            }
        };
        for (const s of Object.keys(sections)) walk(sections[s] || [], s, null, 0);
        return out;
    }

    /** Ids of `a` that are NOT in the longest common subsequence of `a` and
     *  `b` -- the ones that moved among their surviving siblings. */
    _wvBmUndoMovedIds(a: string[], b: string[]): Set<string> {
        const n = a.length, m = b.length;
        const L: number[][] = [];
        for (let i = 0; i <= n; i++) { L.push(new Array(m + 1).fill(0)); }
        for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) {
            L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
        }
        const kept = new Set<string>();
        let i = 0, j = 0;
        while (i < n && j < m) {
            if (a[i] === b[j]) { kept.add(a[i]); i++; j++; }
            else if (L[i + 1][j] >= L[i][j + 1]) i++;
            else j++;
        }
        const moved = new Set<string>();
        for (const id of a) if (!kept.has(id)) moved.add(id);
        return moved;
    }

    /** Record-level changes between two states of one store. A node is
     *  "moved" when its section or parent changed, or when its order among
     *  the siblings present on both sides changed (a deleted neighbour does
     *  not move it). */
    _wvBmUndoDiff(before: { [section: string]: any[] }, after: { [section: string]: any[] }): any[] {
        const A = this._wvBmUndoFlat(before), B = this._wvBmUndoFlat(after);
        // Order among common siblings, per parent slot.
        const slot = (p: any) => p.section + "/" + (p.parentId || "");
        const seqA = new Map<string, string[]>(), seqB = new Map<string, string[]>();
        for (const [id, a] of A) if (B.has(id)) { const k = slot(a.pos); (seqA.get(k) || seqA.set(k, []).get(k)!).push(id); }
        for (const [id, b] of B) if (A.has(id)) { const k = slot(b.pos); (seqB.get(k) || seqB.set(k, []).get(k)!).push(id); }
        const moved = new Set<string>();
        for (const [k, a] of seqA) {
            const b = (seqB.get(k) || []).filter(id => slot(A.get(id)!.pos) === k);
            const aa = a.filter(id => slot(B.get(id)!.pos) === k);
            // Unchanged order (nearly every slot of every write): no LCS --
            // its table is O(n*m) and a 2000-row root would cost ~32 MB per
            // keystroke-sized change (pre-release review 2026-10-05).
            if (aa.length === b.length && aa.every((id, i) => id === b[i])) continue;
            for (const id of this._wvBmUndoMovedIds(aa, b)) moved.add(id);
        }
        const changes: any[] = [];
        for (const [id, a] of A) {
            const b = B.get(id);
            if (!b) { changes.push({ id, before: a.rec, bpos: a.pos, after: null, apos: null }); continue; }
            const parentMoved = slot(a.pos) !== slot(b.pos);
            const isMoved = parentMoved || moved.has(id);
            if (isMoved || JSON.stringify(a.rec) !== JSON.stringify(b.rec)) {
                changes.push({ id, before: a.rec, bpos: a.pos, after: b.rec, apos: b.pos, moved: isMoved });
            }
        }
        for (const [id, b] of B) if (!A.has(id)) changes.push({ id, before: null, bpos: null, after: b.rec, apos: b.pos });
        return changes;
    }

    /** "Add Bookmark", "Delete 2 Bookmarks", "Rename Folder", "Move
     *  Bookmark", "Edit Bookmark"; a mix reads "Edit Bookmarks". */
    _wvBmUndoLabel(changes: WvBmChange[], moves?: WvBmMoves | null): string {
        const did = wvBmDid(changes, moves);
        if (!did) return wvStr("weavero-undo-bm-mixed");
        return wvStr(did.folders ? "weavero-undo-bm-folders" : "weavero-undo-bm-bookmarks", { action: did.verb, count: did.count });
    }

    /** Bookmark `id` was moved to the other list, as `copies` there: both halves of this gesture's step say so
     *  ("Delete Bookmark" and "Add Bookmark" until 2026-12-29). Called inside its batch. */
    _wvBmUndoMoved(id: string, copies: string[]) {
        wvBmMoved(this._wvBmUndoMoves || (this._wvBmUndoMoves = new Map()), id, copies);
    }

    /** Called by `_bmPersist` before it writes: diff every store key against
     *  the last persisted state and record a step per changed key. Inside a
     *  batch the capture waits for the end of the gesture. */
    _wvBmUndoCapture(flush?: boolean) {
        try {
            if (!this._bmDoc) return;
            if (!this._wvBmUndoLast) { this._wvBmUndoBaseline(); return; }
            if (!flush && typeof this._wvUndoInBatch === "function" && this._wvUndoInBatch()) {
                this._wvUndoOnBatchEnd("bookmarks", () => this._wvBmUndoCapture(true));
                return;
            }
            const silent = (this._wvBmUndoSilent || 0) > 0;
            const last = this._wvBmUndoLast;
            const keys = new Set<string>([...Object.keys(last), ...this._wvBmUndoKeys()]);
            for (const key of keys) {
                const tree = this._wvBmUndoTree(key);
                const cur = tree ? JSON.stringify(tree) : null;
                const prev = last[key];
                if (cur === prev || (cur == null && prev == null)) continue;
                if (cur == null) delete last[key]; else last[key] = cur;
                if (silent) continue;
                // A document key the baseline never saw was EMPTY (the store
                // drops a document without bookmarks): its first bookmark is
                // a step like any other. The library tree is always there.
                if (prev == null && key === "lib") continue;
                const before = prev != null ? JSON.parse(prev) : { local: [], global: [] };
                const after = cur != null ? JSON.parse(cur) : Object.keys(before).reduce((o: any, s: string) => { o[s] = []; return o; }, {});
                const changes = this._wvBmUndoDiff(before, after);
                if (!changes.length) continue;
                this._wvUndoPush(this._wvBmUndoScope(key), {
                    label: this._wvBmUndoLabel(changes, this._wvBmUndoMoves),
                    type: key === "lib" ? "bookmarks.lib" : "bookmarks.doc",
                    data: { key, changes },
                });
            }
            if (!silent) this._wvBmUndoMoves = null;
        } catch (e) { Zotero.debug("[Weavero] _wvBmUndoCapture err: " + e); }
    }

    /** Put one store back to the `side` ("before" = undo, "after" = redo) of
     *  a step's changes, record by record on the CURRENT tree: nodes the
     *  other side added are removed, nodes it removed are re-inserted at
     *  their anchored positions (parents before children), changed nodes get
     *  their fields back and move if they had moved. Persists silently and
     *  re-baselines the key. Returns the ids present on `side`. */
    async _wvBmUndoApply(key: string, changes: any[], side: "before" | "after"): Promise<string[]> {
        await this._bmInit();
        const other = side === "before" ? "after" : "before";
        const posOf = (c: any) => side === "before" ? c.bpos : c.apos;
        const tree = this._wvBmUndoTree(key, true);
        if (!tree) return [];
        const locate = (id: string) => {
            for (const s of Object.keys(tree)) { const l = this._bmLocate(id, tree[s]); if (l) return l; }
            return null;
        };
        const insertAt = (node: any, pos: any) => {
            let arr: any[] | null = null;
            if (pos && pos.parentId) {
                const pl = locate(String(pos.parentId));
                if (pl && pl.entry.type === "folder") { pl.entry.children = pl.entry.children || []; arr = pl.entry.children; }
            }
            if (!arr) { const s = pos && tree[pos.section] ? pos.section : Object.keys(tree)[0]; arr = tree[s]; }
            let at: number;
            if (pos && pos.prevId) {
                const pi = arr.findIndex((x: any) => x && String(x.id) === String(pos.prevId));
                at = pi >= 0 ? pi + 1 : Math.min(pos.index || 0, arr.length);
            }
            else at = pos && pos.prevId === null && pos.index === 0 ? 0 : Math.min((pos && pos.index) || 0, arr.length);
            arr.splice(at, 0, node);
        };
        // A step holds the library number of its time: a group that arrived or came back since has
        // another one, found by the ID the record carries (lib/bm-groupkey.ts), as at a load.
        const clone = (r: any) => {
            const n = JSON.parse(JSON.stringify(r));
            wvBmGkDecode({ bookmarks: [n] }, this._bmGroupResolver());
            // And the annotation of its time, converted since.
            wvBmFollow(WV_ANN_MOVES, [n], bmItemThere);
            return n;
        };
        // 1. Nodes present on the other side only: remove.
        for (const c of changes) {
            if (c[other] && !c[side]) { const l = locate(String(c.id)); if (l) l.parentArr.splice(l.index, 1); }
        }
        // 2. Nodes present on this side only: re-insert, parents first.
        const ins = changes.filter(c => c[side] && !c[other]).sort((x, y) => (posOf(x).depth - posOf(y).depth) || (posOf(x).index - posOf(y).index));
        for (const c of ins) {
            if (locate(String(c.id))) continue;
            const node = clone(c[side]);
            if (node.type === "folder") { node.children = []; node.expanded = true; }
            insertAt(node, posOf(c));
        }
        // 3. Nodes on both sides: fields back, then the position if it moved.
        for (const c of changes) {
            if (!c[side] || !c[other]) continue;
            const l = locate(String(c.id));
            if (!l) { const node = clone(c[side]); if (node.type === "folder") { node.children = []; node.expanded = true; } insertAt(node, posOf(c)); continue; }
            const e = l.entry;
            for (const k of Object.keys(e)) if (k !== "children" && k !== "expanded" && !this._wvBmUndoDerived(k)) delete e[k];
            Object.assign(e, clone(c[side]));
            if (c.moved) { l.parentArr.splice(l.index, 1); insertAt(e, posOf(c)); }
        }
        // The reader store drops a document whose two sections are empty.
        if (key !== "lib") {
            const k = key.slice(3);
            if (!tree.local.length && !tree.global.length && this._bmDoc.readerBookmarks) delete this._bmDoc.readerBookmarks[k];
        }
        await this._bmPersistSilent();
        this._wvBmUndoBaseline([key]);
        return changes.filter(c => c[side]).map(c => String(c.id));
    }

    /** Load the file into `_bmDoc` once (cached promise). Missing → fresh;
     *  unreadable → backed up to `*.corrupt-<ts>` and start clean. */
    _bmInit() {
        if (this._bmInitPromise) return this._bmInitPromise;
        this._bmInitPromise = (async () => {
            const path = this._bmFilePath();
            // Two different failures, two different answers (survey
            // 2026-10-06): a file that READS but does not PARSE is corrupt --
            // back it up and start clean; a file that cannot be READ (a
            // transient lock, antivirus, sync) is intact -- one catch used to
            // move it aside and the next persist overwrote it with an empty
            // store. Retry the read once; still failing, run READ-ONLY: an
            // empty in-memory store that no persist is allowed to write.
            // (lib/store.ts answers the three cases; a document that parses
            // but does not normalize is treated as corrupt the same way.)
            const r = await wvStoreRead(path, { guard: true });
            let writeGroupMove = false, odd = false;
            if (r.status === "missing") {
                this._bmDoc = { version: 2, bookmarks: [] };
            }
            else if (r.status === "io-error") {
                Zotero.debug("[Weavero] bookmarks.json could not be read (kept; store is READ-ONLY this session): " + r.error);
                this._bmReadOnly = true;
                this._bmDoc = { version: 2, bookmarks: [] };
            }
            else if (r.status === "parse-error") {
                Zotero.debug("[Weavero] bookmarks.json unreadable, backed up to " + r.movedTo + ": " + r.error);
                this._bmDoc = { version: 2, bookmarks: [] };
            }
            else {
                // Readable, but no list of bookmarks in it: taken as empty, the next write
                // replaced it, the document bookmarks it did hold included (r3-bookmarks 6).
                if (!r.doc || !Array.isArray(r.doc.bookmarks)) {
                    odd = await this._bmSetAside(path);
                    if (!odd) this._bmReadOnly = true;
                }
                try {
                    this._bmDoc = this._bmNormalize(r.doc);
                } catch (e) {
                    const bak = path + ".corrupt-" + Date.now();
                    // Not moved, it is still the user's file: nothing is written over it.
                    try { await IOUtils.move(path, bak); } catch (_) { this._bmReadOnly = true; }
                    Zotero.debug("[Weavero] bookmarks.json unreadable, backed up to "
                        + bak + ": " + e);
                    this._bmDoc = { version: 2, bookmarks: [] };
                }
                // Group libraries by group ID (DEC-1): before the other load passes,
                // which look records up by their (now this computer's) numbers.
                if (this._bmDoc && Array.isArray(this._bmDoc.bookmarks)) writeGroupMove = await this._bmGroupKeysLoad(path);
            }
            try { await this._bmMigrateSearchLinks(); } catch (e) {
                Zotero.debug("[Weavero] _bmMigrateSearchLinks err: " + wvPrErrText(e));
            }
            try { this._bmMigratePageTypes(); } catch (e) {
                Zotero.debug("[Weavero] _bmMigratePageTypes err: " + e);
            }
            try { this._bmMigrateSectionPlacement(); } catch (e) {
                Zotero.debug("[Weavero] _bmMigrateSectionPlacement err: " + e);
            }
            try { this._bmStampItemKinds(); } catch (e) {
                Zotero.debug("[Weavero] _bmStampItemKinds err: " + e);
            }
            // The one-time move lands on disk now (the file as read is copied aside first,
            // _bmGroupKeysLoad), not at the next user write. Silent: never an undo step.
            // So does the usable form of an odd file, or each start would copy it again.
            if ((writeGroupMove || odd) && !this._bmReadOnly) {
                try { this._bmPersistSilent(); } catch (_) {}
            }
            // The loaded (migrated) state is what the first user write is
            // diffed against for undo.
            try { this._wvBmUndoBaseline(); } catch (_) {}
            // Now that the bookmarks store is loaded, re-evaluate the
            // Bookmarks tab on every open reader. Two things need
            // catching up:
            //   1. The auto-hide gate ran with `_bmDoc` null at reader-
            //      open time (post-restart race) and skipped its check;
            //      now apply it.
            //   2. `_wvReaderApplyBmTabState` reads the persisted
            //      "tab was active" pref AND now sees an actual stored
            //      bookmark list, so restoring the user's last-active
            //      tab on each attachment is fully accurate from here.
            try {
                if (typeof this._wvReaderRefreshBookmarksTabAll === "function") {
                    this._wvReaderRefreshBookmarksTabAll();
                }
            } catch (e) {
                Zotero.debug("[Weavero] post-init reader refresh err: " + e);
            }
            // Every collections-column pane drawn before the store was read drew nothing
            // (_bmListView "loading"): draw them now, under the liveness gate below.
            const live = (this as any)._wvLive();
            if (live) {
                try { if (typeof this._wvBmpRefreshAll === "function" && this._wvBmpOn()) this._wvBmpRefreshAll(true); } catch (e) {}
            }
            // Same race for the library toolbar button: if
            // autoHideEmptyLibraryBookmarks is on, `_setupBookmarksToolbarButton`
            // ran before `_bmDoc` was loaded and skipped the empty-check,
            // showing the button regardless. Re-run it now that the
            // store is loaded so the auto-hide actually applies.
            // Liveness gate: this continuation runs after the async store
            // read -- a reload mid-read would otherwise have the DEAD
            // instance mounting UI here (issue #27 bug class).
            if (live && this._getAutoHideEmptyLibraryBookmarks()) {
                try {
                    const wins: any = Zotero.getMainWindows && Zotero.getMainWindows();
                    if (wins) for (const w of wins) {
                        try { this._setupBookmarksToolbarButton(w); } catch (_) {}
                    }
                } catch (e) {
                    Zotero.debug("[Weavero] post-init lib-toolbar refresh err: " + e);
                }
            }
            return this._bmDoc;
        })();
        return this._bmInitPromise;
    }

    /** Links to saved searches that "Add Link…" stored as items (lib/bm-search.ts). */
    async _bmMigrateSearchLinks() {
        const n = this._bmDoc ? await wvBmSearchLinks(this._bmDoc, {
            item: (lib, key) => !!Zotero.Items.getIDFromLibraryAndKey(lib, key),
            search: async (lib, key) => {
                const id = Zotero.Searches.getIDFromLibraryAndKey(lib, key), s = id ? await Zotero.Searches.getAsync(id) : null;
                return s ? String(s.name || "") : null;
            },
            link: (lib, key) => "zotero://select/" + this._zoteroLibPrefix(lib) + "/searches/" + key,
        }) : 0;
        if (n) this._bmPersistSilent();   // load-time migration: never an undo step
    }

    /** One-time migration of dev.13–dev.20 page bookmarks. The buggy
     *  thumbnail "Add Bookmark to This Page" entry stored whole-page
     *  records as `type: "position"` with `position.pageIndex` set and
     *  no `position.rects`. With the page/pin split (dev.21), those
     *  rebrand to `type: "page"` so the icon picker (ribbon), navigator
     *  (scroll-to-page, no pin), and dedup all key off the correct type.
     *  Idempotent (no-op once the records are already `"page"`). Skips
     *  any `position` record that has real rects — those are real pins. */
    _bmMigratePageTypes() {
        if (!this._bmDoc || !this._bmDoc.readerBookmarks) return;
        let changed = false;
        const walk = (arr: any[]) => {
            for (const n of (arr || [])) {
                if (!n) continue;
                if (n.type === "folder") { walk(n.children); continue; }
                if (n.type === "position"
                    && n.position
                    && Number.isInteger(n.position.pageIndex)
                    && (!Array.isArray(n.position.rects)
                        || n.position.rects.length === 0)) {
                    n.type = "page";
                    changed = true;
                }
            }
        };
        for (const key of Object.keys(this._bmDoc.readerBookmarks)) {
            const doc = this._bmDoc.readerBookmarks[key];
            if (!doc) continue;
            walk(doc.local);
            walk(doc.global);
        }
        if (changed) {
            try { this._bmPersistSilent(); /* load-time migration: never an undo step */ } catch (_) {}
        }
    }

    /** Repair reader bookmarks that landed in the wrong section due to
     *  an earlier per-section "+" override (now removed): records whose
     *  identity-derived section (`_bmReaderEntrySection`) doesn't match
     *  the array they sit in get extracted (from any depth, including
     *  inside folders) and re-appended at the root of the correct
     *  section. Folders themselves stay in their own section — they're
     *  organizational and have no inherent "local vs global" identity.
     *  Idempotent: a second pass over a clean store does nothing. */
    /** Remember what an item-bookmark's target IS while it still exists:
     *  `kind` = "annotation" (+ annType, annColor) or the Zotero itemType.
     *  Returns true when the record changed. No-op for a target that does
     *  not resolve -- nothing to learn from a key. */
    _bmStampItemKind(entry: any): boolean {
        if (!entry || entry.type !== "item") return false;
        let it: any = null;
        try { it = Zotero.Items.getByLibraryAndKey(entry.libraryID, entry.itemKey); } catch (_) {}
        if (!it) return false;
        let changed = false;
        try {
            if (it.isAnnotation && it.isAnnotation()) {
                const tp = String(it.annotationType || "");
                const col = String(it.annotationColor || "");
                if (entry.kind !== "annotation") { entry.kind = "annotation"; changed = true; }
                if (tp && entry.annType !== tp) { entry.annType = tp; changed = true; }
                if (col && entry.annColor !== col) { entry.annColor = col; changed = true; }
            }
            else {
                const k = String(it.itemType || "item");
                if (entry.kind !== k) { entry.kind = k; changed = true; }
            }
        } catch (_) {}
        return changed;
    }

    /** One pass over every item-bookmark in both stores: stamp the kind
     *  where the target still resolves, persist once if anything changed.
     *  Runs at load, so a record made before `kind` existed learns its kind
     *  before its target can disappear. Already-orphaned records stay as
     *  they are (the category falls back to the label, see
     *  `_wvBmNodeTypeCategory`). */
    _bmStampItemKinds() {
        if (!this._bmDoc) return;
        let changed = false;
        const walk = (nodes: any[]) => {
            for (const n of (nodes || [])) {
                if (!n) continue;
                if (n.type === "folder") { walk(n.children); continue; }
                if (this._bmStampItemKind(n)) changed = true;
            }
        };
        try { walk(this._bmDoc.bookmarks); } catch (_) {}
        try {
            const rs = this._bmDoc.readerBookmarks || {};
            for (const key of Object.keys(rs)) {
                const doc = rs[key];
                if (!doc || typeof doc !== "object") continue;
                if (Array.isArray(doc)) walk(doc);
                else { walk(doc.local); walk(doc.global); }
            }
        } catch (_) {}
        if (changed) { try { this._bmPersistSilent(); /* load-time migration: never an undo step */ } catch (_) {} }
    }

    _bmMigrateSectionPlacement() {
        if (!this._bmDoc || !this._bmDoc.readerBookmarks) return;
        let changed = false;
        for (const key of Object.keys(this._bmDoc.readerBookmarks)) {
            const doc = this._bmDoc.readerBookmarks[key];
            if (!doc || typeof doc !== "object") continue;
            const colon = key.indexOf(":");
            if (colon < 0) continue;
            const libraryID = Number(key.slice(0, colon));
            const itemKey = key.slice(colon + 1);
            if (!Number.isFinite(libraryID) || !itemKey) continue;

            // `moved.local` = records that SHOULD be local but were found
            // in the global tree (will be appended to local root after
            // both sides are filtered). Symmetric for `moved.global`.
            const moved: { local: any[], global: any[] } = { local: [], global: [] };
            const filter = (nodes: any[], wantSection: "local" | "global"): any[] => {
                const kept: any[] = [];
                for (const n of (nodes || [])) {
                    if (!n) continue;
                    if (n.type === "folder") {
                        n.children = filter(n.children || [], wantSection);
                        kept.push(n);
                        continue;
                    }
                    // Undecidable (target not loaded, or gone): stays put.
                    const actual = this._bmReaderEntrySectionOrNull(libraryID, itemKey, n);
                    if (actual && actual !== wantSection) moved[actual].push(n);
                    else kept.push(n);
                }
                return kept;
            };
            const newLocal = filter(Array.isArray(doc.local) ? doc.local : [], "local");
            const newGlobal = filter(Array.isArray(doc.global) ? doc.global : [], "global");
            if (moved.local.length || moved.global.length) {
                for (const n of moved.local) newLocal.push(n);
                for (const n of moved.global) newGlobal.push(n);
                doc.local = newLocal;
                doc.global = newGlobal;
                changed = true;
            }
        }
        if (changed) {
            try { this._bmPersistSilent(); /* load-time migration: never an undo step */ } catch (_) {}
        }
    }

    /** Open the side chip-filter popup (a separate XUL panel) anchored
     *  to the right of the bookmarks popup so the bookmark list stays
     *  fully visible while filtering. The funnel button toggles it. */
    _bmOpenLibChipPopup(win: any, anchorBtn: any, sfIn?: WvBmSurface) {
        const doc: any = win && win.document;
        if (!doc) return;
        const sf = sfIn || this._bmPopupSurface(win);
        // One side popup per document: another surface's goes (the dropdown's and a
        // pane's never show together).
        const cur = doc.getElementById(BM_CHIP_POPUP_ID);
        if (cur && (cur.getAttribute("data-wv-surface") || "popup") === sf.kind) return;
        if (cur) this._bmCloseLibChipPopup(win);
        const bmPanel = sf.side();
        if (!bmPanel) return;
        // Its sheet is the dropdown's (injected when the dropdown opens).
        if (sf.kind !== "popup" && !doc.getElementById(BM_STYLE_ID)) this._bmEnsurePopupStyles(doc);
        const panel = doc.createXULElement("panel");
        panel.id = BM_CHIP_POPUP_ID;
        panel.setAttribute("data-wv-surface", sf.kind);
        panel.setAttribute("animate", "false");
        panel.setAttribute("noautohide", "true");
        panel.setAttribute("consumeoutsideclicks", "false");
        const inner = wvHtmlEl(doc, "div");
        inner.id = BM_CHIP_INNER_ID;
        panel.appendChild(inner);
        const host = wvPopupHost(doc);
        host.appendChild(panel);
        this._bmRenderLibChipBar(doc, win, inner, sf);
        if (sf.onChipOpen) { try { sf.onChipOpen(panel, anchorBtn); } catch (_) {} }
        // Anchor the chip popup to the FUNNEL BUTTON inside the
        // bookmarks popup: its top edge lines up with the funnel
        // icon's top edge (clear visual link between the button
        // and the popup it opens), and its left edge sits just
        // past the bookmarks popup's right edge so the popup
        // appears beside (not over) the bookmark list. Fall back
        // to the bookmarks popup top if the funnel button isn't
        // reachable for some reason.
        // In the left pane (surface "pane"), the funnel is the collections funnel's twin, at the end
        // of its search line: its panel opens where that one's does, beside the pane, outside it, level
        // with the funnel (lib/pane-side.ts; MJT 2026-12-16 22:04, "so that it does not overlap with
        // the pane itself"). Guard: test/bookmarks-pane.spec.js "the chip popup opens beside the pane".
        try {
            if (sf.kind === "pane" && anchorBtn && anchorBtn.isConnected) {
                try { wvDismissTooltip(doc); } catch (_e) {}
                const pane = wvViewEl(doc, "zotero-collections-pane");
                panel.openPopup(anchorBtn, wvPaneSidePlace(win, anchorBtn, pane, panel, BM_CHIP_PANEL_W), 0, 0, false, false);
                return;
            }
            const bmR = bmPanel.getBoundingClientRect();
            const aR = anchorBtn ? anchorBtn.getBoundingClientRect() : null;
            // From the window's page, not its frame: Windows' border is 8 px, and the popup came over the list's edge.
            const x = win.mozInnerScreenX + bmR.right;
            const y = win.mozInnerScreenY + (aR ? aR.top : bmR.top);
            panel.openPopupAtScreen(x, y, false);
        } catch (_) {
            try { wvDismissTooltip(doc); } catch (_e) {}
            try { panel.openPopup(anchorBtn || bmPanel, "end_before", 0, 0, false, false); } catch (__) {}
        }
    }

    /** `kind`: only that surface's side popup ("popup" / "pane"); none: whichever is open. */
    _bmCloseLibChipPopup(win?: any, kind?: string) {
        win = win || Zotero.getMainWindow();
        const doc = win && win.document;
        if (!doc) return;
        const panel = doc.getElementById(BM_CHIP_POPUP_ID);
        if (!panel) return;
        if (kind && (panel.getAttribute("data-wv-surface") || "popup") !== kind) return;
        try { panel.hidePopup(); } catch (_) {}
        try { panel.remove(); } catch (_) {}
    }

    /** Chip-filter state for the library bookmarks toolbar popup —
     *  parallel to `_wvReaderBmChipState` but scoped to the chrome-window
     *  popup. Lazy init; reset via `_bmLibResetChipState` on popup close. */
    _bmLibChipState() {
        return this._bmChipBagOf(this._bmPopupFs());
    }

    /** A surface's chip bag, made on first use (`fs.chips`; null = no chip). */
    _bmChipBagOf(fs: any) {
        if (!fs.chips) {
            fs.chips = {
                colors: new Set<string>(),
                tags: new Set<string>(),
                authors: new Set<string>(),
                types: new Set<string>(),
                // Kind and Place (bmkind, 2026-11-29): the reader popup's
                // dimensions, on every bookmark (`_wvBmKindPlaceOK`).
                bmTypes: new Set<string>(),
                places: new Set<string>(),
                colorsExcl: new Set<string>(),
                tagsExcl: new Set<string>(),
                authorsExcl: new Set<string>(),
                typesExcl: new Set<string>(),
                bmTypesExcl: new Set<string>(),
                placesExcl: new Set<string>(),
            };
        }
        return fs.chips;
    }

    _bmLibResetChipState() {
        this._bmLibChipStateBag = null;
    }

    _bmLibChipsActive(): boolean {
        return this._bmChipsOnOf(this._bmPopupFs());
    }

    /** Any chip on in a surface's filter state. */
    _bmChipsOnOf(fs: any): boolean {
        const s = fs && fs.chips;
        if (!s) return false;
        return (s.colors.size + s.tags.size + s.authors.size + s.types.size + this._wvBmKindPlaceOnCount(s)
            + (this as any)._wvBmChipExcl(s, "colors").size + (this as any)._wvBmChipExcl(s, "tags").size
            + (this as any)._wvBmChipExcl(s, "authors").size + (this as any)._wvBmChipExcl(s, "types").size) > 0;
    }

    /** Walk the library bookmarks tree and collect facet counts for the
     *  chip popup. Mirrors `_wvReaderBmChipFacets` but only over the
     *  library store (no per-attachment doc bookmarks). `bmTypes` (Kind) and
     *  `places` (Place) count EVERY leaf -- a library or collection bookmark
     *  too; the other facets only bookmarked items. */
    _bmLibChipFacets() {
        const colors = new Map<string, number>();
        const tags = new Map<string, { color: string, count: number, position: number }>();
        const authors = new Map<string, number>();
        const types = new Map<string, number>();
        const bmTypes = new Map<string, number>();
        const places = new Map<string, number>();
        try {
            const userLib = (Zotero as any).Libraries && (Zotero as any).Libraries.userLibraryID;
            const collect = (nodes: any[]) => {
                for (const n of (nodes || [])) {
                    if (!n) continue;
                    if (n.type === "folder") { collect(n.children); continue; }
                    this._wvBmCountKindPlace(n, bmTypes, places);
                    if (n.type !== "item") continue;
                    let it: any = null;
                    try { it = Zotero.Items.getByLibraryAndKey(n.libraryID, n.itemKey); } catch (_) {}
                    if (!it) continue;
                    try {
                        if (it.isAnnotation && it.isAnnotation()) {
                            const c = String(it.annotationColor || "");
                            if (c) colors.set(c, (colors.get(c) || 0) + 1);
                            const tp = String(it.annotationType || "");
                            if (tp) types.set(tp, (types.get(tp) || 0) + 1);
                            const isPersonal = (typeof userLib === "number") && (it.libraryID === userLib);
                            if (!isPersonal) {
                                const name = wvAnnotationAuthor(it, true).trim();
                                if (name) authors.set(name, (authors.get(name) || 0) + 1);
                            }
                        }
                    } catch (_) {}
                    try {
                        for (const tag of (it.getTags() || [])) {
                            if (!tag || !tag.tag) continue;
                            let tc = "";
                            let tpos = Number.POSITIVE_INFINITY;
                            try {
                                const ci: any = Zotero.Tags.getColor(it.libraryID, tag.tag);
                                if (ci && ci.color) tc = ci.color;
                                if (ci && Number.isFinite(ci.position)) tpos = ci.position;
                            } catch (_) {}
                            const cur = tags.get(tag.tag) || { color: tc, count: 0, position: tpos };
                            if (tc && !cur.color) cur.color = tc;
                            if (Number.isFinite(tpos) && !Number.isFinite(cur.position)) cur.position = tpos;
                            cur.count++;
                            tags.set(tag.tag, cur);
                        }
                    } catch (_) {}
                }
            };
            collect((this._bmDoc && this._bmDoc.bookmarks) || []);
        } catch (_) {}
        return { colors, tags, authors, types, bmTypes, places };
    }

    /** Render the chip rows (colors / types / tags / authors) into the
     *  given container. Click on a chip toggles its inclusion in the
     *  filter state; the bookmark list re-renders live via
     *  `_bmRefreshPopupList`. Layout mirrors the reader-sidebar chip
     *  popup (`_wvReaderRenderBmChipBar`). */
    _bmRenderLibChipBar(doc: any, win: any, bar: any, sfIn?: WvBmSurface) {
        while (bar.firstChild) bar.firstChild.remove();
        const sf = sfIn || this._bmPopupSurface(win);
        const st = this._bmChipBagOf(sf.fs);
        const facets = this._bmLibChipFacets();
        const TYPE_ORDER = ["highlight", "underline", "note", "text", "image", "ink"];
        // The Kind row shows whenever the list holds a bookmark (a single kind
        // too, as a single colour or tag does), so the message is left for a
        // list of empty folders.
        const anyFacets = facets.bmTypes.size || facets.colors.size || facets.tags.size || facets.authors.size || facets.types.size;
        if (!anyFacets) {
            const empty = wvHtmlEl(doc, "div");
            empty.className = "wv-bm-chip-bar-lib-empty";
            empty.textContent = wvStr("weavero-bm-filter-none");
            bar.appendChild(empty);
            return;
        }
        // `wv-filter-or-group` adds the same subtle grey background tint
        // the library filter popup uses on its OR-group rows (color,
        // type, file-type, etc.) — visually marks each chip row as a
        // "pick any of these" set. CSS rule lives in constants.ts
        // (global in the chrome window).
        const mkRow = () => {
            const r = wvHtmlEl(doc, "div", "wv-bm-chip-row wv-filter-or-group");
            return r;
        };
        const rerender = () => {
            try {
                sf.refresh();
                this._bmRenderLibChipBar(doc, win, bar, sf);
                this._bmSyncToolMarks(sf);
            } catch (_) {}
        };

        // Kind and Place rows first, the reader popup's own drawing
        // (reader-panels.ts `_wvBmRenderKindPlaceRows`): they apply to every
        // bookmark, the rows below to bookmarked items only.
        this._wvBmRenderKindPlaceRows(doc, bar, facets, st, () => mkRow(), rerender);
        // Colors row — same SVG tile (IconColor16 path + black-0.1 stroke
        // ring) the reader chip popup uses, in canonical Zotero palette
        // order with extras alphabetical at the end.
        if (facets.colors.size) {
            const row = mkRow();
            const CANON = ["#ffd400", "#ff6666", "#5fb236", "#2ea8e5",
                "#a28ae5", "#e56eee", "#f19837", "#aaaaaa", "#000000"];
            const rank = (c: string): number => {
                const i = CANON.indexOf(String(c || "").toLowerCase());
                return i < 0 ? CANON.length : i;
            };
            const keys = Array.from(facets.colors.keys()).sort((a, b) => {
                const ra = rank(a), rb = rank(b);
                return ra !== rb ? ra - rb : a.localeCompare(b);
            });
            for (const c of keys) {
                // Black sits apart from the standard 8-colour palette
                // (upstream Zotero treats it as EXTRA_INK_AND_TEXT_COLORS
                // — only valid for ink/text annotations). Push it to the
                // right edge after a thin vertical separator — same
                // pattern the library filter uses in filter.ts.
                if (c === "#000000") {
                    const sep: any = wvHtmlEl(doc, "div", "wv-filter-vertical-separator");
                    sep.style.marginLeft = "auto";
                    row.appendChild(sep);
                }
                // Unified with the library filter popup (popup 1):
                // 26×28 button holding the Zotero-native rounded-square
                // swatch (filter.ts _wvNativeColorSwatch),
                // `data-selected="true"` for the highlight state.
                const btn: any = wvHtmlEl(doc, "button");
                btn.type = "button";
                btn.className = "wv-filter-opt wv-filter-opt-icon";
                btn.setAttribute("title", wvStr("weavero-bm-filter-chip-ann-tip", { name: c, count: facets.colors.get(c) }));
                if (st.colors.has(c)) btn.dataset.selected = "true";
                if ((this as any)._wvBmChipExcl(st, "colors").has(c)) btn.dataset.excluded = "true";
                btn.appendChild((this as any)._wvNativeColorSwatch(doc, c));
                btn.addEventListener("click", (e: any) => { (this as any)._wvBmChipToggle(st, "colors", c, !!e.altKey); rerender(); });
                row.appendChild(btn);
            }
            bar.appendChild(row);
        }
        // Types row — canonical annotation-type ordering. The SVGs are
        // imported via DOMParser because innerHTML doesn't parse inline
        // SVG correctly inside the XUL <panel> context (unlike the
        // reader's HTML iframe, where the same code in
        // `_wvReaderRenderBmChipBar` uses innerHTML directly).
        if (facets.types.size) {
            const row = mkRow();
            const keys = TYPE_ORDER.filter(t => facets.types.has(t));
            for (const tp of keys) {
                // Unified with the library filter popup: 30×28 button
                // containing the 16×16 annotate-* SVG glyph. DOMParser
                // import because innerHTML doesn't parse inline SVG
                // correctly inside the XUL <panel> context.
                const chip: any = wvHtmlEl(doc, "button");
                chip.type = "button";
                chip.className = "wv-filter-opt wv-filter-opt-icon";
                chip.setAttribute("title", wvStr("weavero-bm-filter-type-tip", { type: tp, count: facets.types.get(tp) }));
                if (st.types.has(tp)) chip.dataset.selected = "true";
                if ((this as any)._wvBmChipExcl(st, "types").has(tp)) chip.dataset.excluded = "true";
                const svgStr = BM_ANN_TYPE_SVG[tp];
                if (svgStr) {
                    try {
                        const parsed = new (win as any).DOMParser().parseFromString(svgStr, "image/svg+xml");
                        const svgEl = parsed && parsed.documentElement;
                        if (svgEl) chip.appendChild(doc.importNode(svgEl, true));
                    } catch (_) {}
                }
                chip.addEventListener("click", (e: any) => { (this as any)._wvBmChipToggle(st, "types", tp, !!e.altKey); rerender(); });
                row.appendChild(chip);
            }
            bar.appendChild(row);
        }
        // Tags row — colored tags first (sorted by their library color
        // position), then plain tags alphabetically, ALL on a single
        // wrapping row. Matches the reader filter popup's pattern (the
        // user can scan a flat list of "tags in this library bookmark
        // set" without artificial group splits). Capped via CSS at
        // ~170 px tall with vertical scroll when there are many tags.
        if (facets.tags.size) {
            const allKeys = Array.from(facets.tags.keys());
            const coloured = allKeys.filter(k => !!facets.tags.get(k)!.color).sort((a, b) => {
                const pa = facets.tags.get(a)!.position;
                const pb = facets.tags.get(b)!.position;
                return pa !== pb ? pa - pb : a.localeCompare(b);
            });
            const plain = allKeys.filter(k => !facets.tags.get(k)!.color).sort((a, b) => a.localeCompare(b));
            const keys = [...coloured, ...plain];
            const row = mkRow();
            row.classList.add("wv-bm-tags-row");
            for (const t of keys) {
                const info = facets.tags.get(t)!;
                const chip = wvHtmlEl(doc, "span");
                chip.className = "wv-bm-chip" + (st.tags.has(t) ? " selected" : "")
                    + ((this as any)._wvBmChipExcl(st, "tags").has(t) ? " excluded" : "");
                chip.setAttribute("title", wvStr("weavero-bm-filter-chip-tag-tip", { tag: t, count: info.count }));
                // A synced tag colour: a hex colour, as a colour property.
                const tagColor = wvDataColor(info.color);
                if (tagColor) {
                    const dot = wvHtmlEl(doc, "span");
                    dot.className = "wv-bm-chip-tag-dot";
                    dot.style.backgroundColor = tagColor;
                    chip.appendChild(dot);
                }
                wvHtmlEl(doc, "span", undefined, t, chip);
                chip.addEventListener("click", (e: any) => { (this as any)._wvBmChipToggle(st, "tags", t, !!e.altKey); rerender(); });
                row.appendChild(chip);
            }
            bar.appendChild(row);
        }
        // Authors row — only when >1 (matching the reader's upstream rule).
        if (facets.authors.size > 1) {
            const row = mkRow();
            const keys = Array.from(facets.authors.keys()).sort((a, b) => a.localeCompare(b));
            for (const a of keys) {
                const chip = wvHtmlEl(doc, "span");
                chip.className = "wv-bm-chip" + (st.authors.has(a) ? " selected" : "")
                    + ((this as any)._wvBmChipExcl(st, "authors").has(a) ? " excluded" : "");
                chip.setAttribute("title", wvStr("weavero-bm-filter-chip-ann-tip", { name: a, count: facets.authors.get(a) }));
                chip.textContent = a;
                chip.addEventListener("click", (e: any) => { (this as any)._wvBmChipToggle(st, "authors", a, !!e.altKey); rerender(); });
                row.appendChild(chip);
            }
            bar.appendChild(row);
        }
    }

    /** Root-level entries (folders + bookmarks). */
    _bmGetAll() {
        return (this._bmDoc && Array.isArray(this._bmDoc.bookmarks))
            ? this._bmDoc.bookmarks.slice()
            : [];
    }

    _bmRootArray() {
        return (this._bmDoc && Array.isArray(this._bmDoc.bookmarks))
            ? this._bmDoc.bookmarks : [];
    }

    /** Flattened list of every entry in the tree (folders included). */
    _bmFlatten(nodes?: any[], out?: any[]): any[] {
        const list = nodes || this._bmRootArray();
        out = out || [];
        for (const n of list) {
            out.push(n);
            if (n.type === "folder" && Array.isArray(n.children)) {
                this._bmFlatten(n.children, out);
            }
        }
        return out;
    }

    /** Locate an entry anywhere in the tree → { parentArr, index, entry }. */
    _bmLocate(id: string, nodes?: any[]): any {
        const list = nodes || this._bmRootArray();
        for (let i = 0; i < list.length; i++) {
            if (list[i].id === id) return { parentArr: list, index: i, entry: list[i] };
            if (list[i].type === "folder" && Array.isArray(list[i].children)) {
                const found = this._bmLocate(id, list[i].children);
                if (found) return found;
            }
        }
        return null;
    }

    _bmFindFolder(id: string) {
        const loc = this._bmLocate(id);
        return (loc && loc.entry.type === "folder") ? loc.entry : null;
    }

    /** True if `id` is `folder` itself or anywhere inside it. */
    _bmIsDescendant(id: string, folder: any): boolean {
        if (!folder) return false;
        if (folder.id === id) return true;
        if (!Array.isArray(folder.children)) return false;
        for (const c of folder.children) {
            if (c.id === id) return true;
            if (c.type === "folder" && this._bmIsDescendant(id, c)) return true;
        }
        return false;
    }

    /** Ensure item data for every referenced library is loaded (icons/
     *  labels). First open after a restart may not have group libraries
     *  cached yet, leaving icons blank until the next open. */
    async _bmPreloadTargets() {
        const libIDs = new Set<number>();
        for (const bm of this._bmFlatten()) {
            if (typeof bm.libraryID === "number") libIDs.add(bm.libraryID);
        }
        for (const libID of libIDs) {
            try {
                const lib: any = Zotero.Libraries.get(libID);
                if (lib && typeof lib.waitForDataLoad === "function") {
                    await lib.waitForDataLoad("item");
                }
            } catch (e) {}
        }
    }

    _bmHasCollection(libraryID: number, collectionKey: string) {
        return this._bmFlatten().some((b: any) =>
            b.type === "collection" && b.libraryID === libraryID
            && b.collectionKey === collectionKey);
    }

    _bmHasLibrary(libraryID: number) {
        return this._bmFlatten().some((b: any) =>
            b.type === "library" && b.libraryID === libraryID);
    }

    /** A "treerow" bookmark stores a collections-tree row's selectByID id
     *  (e.g. 'S123' saved search, 'D1' duplicates, 'U1' unfiled, 'T1'
     *  trash, 'P1' my publications). */
    _bmHasTreeRow(rowID: string) {
        return this._bmFlatten().some((b: any) =>
            b.type === "treerow" && b.rowID === rowID);
    }

    /** `again`: a second bookmark of the same row is wanted, as for an item or a collection (dropped at a place). */
    _bmAddTreeRowSync(rowID: string, libraryID: number, label: string, again = false) {
        if (!this._bmDoc || !rowID || (!again && this._bmHasTreeRow(rowID))) return false;
        this._bmDoc.bookmarks.push({
            id: "wv-" + Zotero.Utilities.randomString(8),
            type: "treerow",
            rowID,
            libraryID,
            label: label || rowID,
            // treerow has no live source to re-derive its name from (unlike
            // item/collection/library), so snapshot the tree-row name immutably
            // — this is what "Reset to Original Name" restores to after a rename.
            originalLabel: label || rowID,
            created: new Date().toISOString(),
        });
        return true;
    }

    /** Atomic, serialized write of the current document to disk. */
    _bmPersist() {
        if (!this._bmDoc) return Promise.resolve();
        this._bmAttBmSet = null;   // bookmark set changed → drop the "has bookmarks" cache (in a read-only session too)
        // The file could not be read at load: never overwrite it with the
        // empty stand-in (see _bmInit).
        if (this._bmReadOnly) {
            Zotero.debug("[Weavero] bookmarks persist skipped: store is read-only (unreadable at load)");
            if (!this._wvBmUndoSilent) this._wvUnsavedNotice("bm");
            return Promise.resolve();
        }
        // The new group records' IDs first (lib/bm-groupkey.ts wvBmGkStamp): the undo step below holds them.
        try { wvBmGkStamp(this._bmDoc, this._bmGroupResolver()); }
        catch (e) { Zotero.debug("[Weavero] bookmarks group keys: stamp failed: " + wvPrErrText(e)); }
        // Undo: every user write lands here -- record the step before the
        // file is written (silent writes update the baseline only).
        try { this._wvBmUndoCapture(); } catch (_) {}
        // lib/store.ts: snapshot now, atomic write on the per-path chain.
        // Group records keyed by group ID on disk (lib/bm-groupkey.ts, DEC-1); the memory keeps
        // this computer's numbers. A copy: the snapshot is taken now, as before.
        let disk: unknown = this._bmDoc;
        try { disk = wvBmGkEncode(this._bmDoc, this._bmGroupResolver()); }
        catch (e) { Zotero.debug("[Weavero] bookmarks group keys: encode failed, written as held: " + wvPrErrText(e)); }
        this._bmWriteChain = wvUnsavedAfter(this, "bm", "weavero-bm-title", !!this._wvBmUndoSilent,
            wvStoreWrite(this._bmFilePath(), disk, { report: true }));
        // If auto-hide-when-empty is on, the library bookmarks count
        // transitioning from 0→1 (or 1→0) must toggle the toolbar
        // button's visibility in every Zotero main window. Cheap call —
        // _setupBookmarksToolbarButton no-ops when the button is already
        // in the right state (it tears down + rebuilds, but only when
        // the prefs and store agree the button SHOULD exist).
        if (this._getAutoHideEmptyLibraryBookmarks()) {
            try {
                const wins: any = Zotero.getMainWindows && Zotero.getMainWindows();
                if (wins) for (const w of wins) {
                    try { this._setupBookmarksToolbarButton(w); } catch (_) {}
                }
            } catch (_) {}
        }
        // The collections column's pane draws the store: every write redraws it
        // (bookmarks-pane.ts; coalesced, and a no-op when the tree is unchanged).
        try { if (typeof this._wvBmpStoreChanged === "function") this._wvBmpStoreChanged(); } catch (_) {}
        // Row 1's pins draw the Bookmarks Toolbar folder (left-pins.ts; coalesced over every window).
        try { (this as unknown as WvPinHooks)._wvTbPinRefreshAll(); } catch (_) {}
        return this._bmWriteChain;
    }

    _bmAddItemSync(item: any) {
        if (!item || !this._bmDoc) return false;
        const libraryID = item.libraryID;
        const itemKey = item.key;
        // Firefox-style list semantics: duplicates are explicitly allowed.
        // The same item can be bookmarked into multiple folders, or simply
        // bookmarked twice — there is no duplicate check at add time.
        if (!itemKey) return false;
        let label = "";
        try {
            label = (typeof item.getDisplayTitle === "function")
                ? item.getDisplayTitle()
                : (item.getField ? item.getField("title") : "");
        } catch (_) {}
        const entry: any = {
            id: "wv-" + Zotero.Utilities.randomString(8),
            type: "item",
            libraryID,
            itemKey,
            label: label || itemKey,
            created: new Date().toISOString(),
        };
        try { this._bmStampItemKind(entry); } catch (_) {}
        this._bmDoc.bookmarks.push(entry);
        return true;
    }

    _bmAddCollectionSync(collection: any) {
        if (!collection || !this._bmDoc) return false;
        const libraryID = collection.libraryID;
        const collectionKey = collection.key;
        // Firefox-style list semantics — no `_bmHasCollection` dedup at
        // add time. See `_bmAddItemSync` for rationale.
        if (!collectionKey) return false;
        let label = "";
        try { label = collection.name || ""; } catch (_) {}
        this._bmDoc.bookmarks.push({
            id: "wv-" + Zotero.Utilities.randomString(8),
            type: "collection",
            libraryID,
            collectionKey,
            label: label || collectionKey,
            created: new Date().toISOString(),
        });
        return true;
    }

    _bmAddLibrarySync(libraryID: number) {
        if (!this._bmDoc || typeof libraryID !== "number") return false;
        // Firefox-style list semantics — no `_bmHasLibrary` dedup at
        // add time. See `_bmAddItemSync` for rationale.
        let label = "";
        try { const lib: any = Zotero.Libraries.get(libraryID); label = lib && lib.name; } catch (_) {}
        this._bmDoc.bookmarks.push({
            id: "wv-" + Zotero.Utilities.randomString(8),
            type: "library",
            libraryID,
            label: label || wvStr("weavero-bm-library-fallback", { id: String(libraryID) }),
            created: new Date().toISOString(),
        });
        return true;
    }

    async _bmBookmarkLibrary(libraryID: number) {
        try {
            await this._bmInit();
            if (this._bmAddLibrarySync(libraryID)) await this._bmPersist();
        } catch (e) {
            Zotero.debug("[Weavero] _bmBookmarkLibrary err: " + e);
        }
    }

    async _bmBookmarkCollection(collection?: any) {
        try {
            await this._bmInit();
            if (!collection) {
                const win = Zotero.getMainWindow();
                collection = this._wvSelectedCollection(win);
            }
            if (!collection || !collection.key) return;
            if (this._bmAddCollectionSync(collection)) await this._bmPersist();
        } catch (e) {
            Zotero.debug("[Weavero] _bmBookmarkCollection err: " + e);
        }
    }

    /** Bookmark a collections-tree row: a collection or a library / group / feed through the
     *  collections menu's own paths (_bmBookmarkCollection, _bmBookmarkLibrary), any other row
     *  -- a saved search, Unfiled, Duplicates, the Feeds row... -- as a "treerow", as a drop on
     *  the toolbar button makes one. The pane's "Now showing" + (bookmarks-pane.ts). True when
     *  a bookmark was added. */
    async _bmBookmarkTreeRow(row: any): Promise<boolean> {
        try {
            await this._bmInit();
            if (!row || !row.id) return false;
            const n = this._bmFlatten().length;
            if (typeof row.isCollection === "function" && row.isCollection()) await this._bmBookmarkCollection(row.ref);
            else if (this._bmTreeRowIsLibrary(row) && row.ref && typeof row.ref.libraryID === "number") await this._bmBookmarkLibrary(row.ref.libraryID);
            else if (this._bmTreeRowIsSpecial(row) || (typeof row.isFeeds === "function" && row.isFeeds())) {
                const label = typeof row.getName === "function" ? String(row.getName()) : String(row.id);
                if (this._bmAddTreeRowSync(String(row.id), row.ref ? row.ref.libraryID : null, label)) await this._bmPersist();
            }
            return this._bmFlatten().length > n;
        } catch (e) {
            Zotero.debug("[Weavero] _bmBookmarkTreeRow err: " + e);
            return false;
        }
    }

    /** Remove an entry (anywhere in the tree). For a folder this drops it
     *  and its contents; folders are normally removed via _bmDeleteFolder. */
    async _bmRemove(id: string): Promise<boolean> {
        await this._bmInit();
        const loc = this._bmLocate(id);
        if (!loc) return false;
        loc.parentArr.splice(loc.index, 1);
        await this._bmPersist();
        return true;
    }

    // ---- Folders ----------------------------------------------------------

    /** A new folder: at the end of the top level, at the end of folder `parentId`, or -- `afterId`, a
     *  bookmark's "New Folder…" -- in that bookmark's own folder right after it, as Firefox makes it where
     *  the right-clicked bookmark is (a pin's menu made it at the top level, off the Bookmarks Toolbar:
     *  G-20261220-17; guard test/bookmark-menu-guifix.spec.js). */
    async _bmAddFolder(name: string, parentId?: string, afterId?: string) {
        await this._bmInit();
        if (!this._bmDoc) return null;
        const folder = {
            id: "wv-" + Zotero.Utilities.randomString(8),
            type: "folder",
            name: name || wvStr("weavero-bm-folder-default-name"),
            expanded: true,
            created: new Date().toISOString(),
            children: [] as any[],
        };
        const after = afterId ? this._bmLocate(afterId) : null;
        let arr = this._bmDoc.bookmarks;
        if (parentId) {
            const f = this._bmFindFolder(parentId);
            if (f) { f.children = f.children || []; arr = f.children; }
        }
        if (after && Array.isArray(after.parentArr)) after.parentArr.splice(after.index + 1, 0, folder);
        else arr.push(folder);
        await this._bmPersist();
        return folder.id;
    }

    async _bmRenameFolder(id: string, name: string) {
        await this._bmInit();
        const f = this._bmFindFolder(id);
        if (!f || !name) return;
        f.name = name;
        await this._bmPersist();
    }

    /** Rename a bookmark's display label (non-folder entry, anywhere in tree). */
    async _bmRenameBookmark(id: string, label: string) {
        await this._bmInit();
        const loc = this._bmLocate(id);
        if (!loc || !loc.entry || loc.entry.type === "folder" || !label) return;
        // Snapshot the auto-generated original before overwriting, so types with
        // no live source (treerow, url, text) can still "Reset to Original Name".
        // Live-source types re-derive their original anyway, so this is a
        // harmless fallback for them; it also covers treerows created before the
        // creation-time snapshot above existed.
        if (loc.entry.originalLabel == null && loc.entry.label) {
            loc.entry.originalLabel = loc.entry.label;
        }
        loc.entry.label = label;
        // Flag as renamed (the reader rename already does this). Callers only
        // invoke this for a genuine title change, so this is always correct, and
        // it keeps `_bmReaderIsRenamed` — hence the context-menu Reset + the
        // "Original:" hovercard — accurate even when a stale `renamed:false`
        // flag was previously stored.
        loc.entry.renamed = true;
        await this._bmPersist();
    }

    async _bmToggleFolder(id: string) {
        await this._bmInit();
        const f = this._bmFindFolder(id);
        if (!f) return;
        f.expanded = !f.expanded;
        await this._bmPersistSilent();
    }

    /** Count every entry nested inside a folder (bookmarks + subfolders,
     *  recursively) — for the delete confirmation. */
    _bmCountDescendants(folder: any): number {
        let n = 0;
        const kids = (folder && Array.isArray(folder.children)) ? folder.children : [];
        for (const c of kids) {
            n += 1;
            if (c.type === "folder") n += this._bmCountDescendants(c);
        }
        return n;
    }

    /** Move an entry next to / into a target. mode ∈ "before"|"after"|"into". */
    async _bmMove(draggedId: string, targetId: string | null, mode: string) {
        await this._bmInit();
        if (!this._bmDoc || draggedId === targetId) return;
        const src = this._bmLocate(draggedId);
        if (!src) return;
        // Never drop a folder into itself or one of its descendants.
        if (src.entry.type === "folder" && targetId
            && this._bmIsDescendant(targetId, src.entry)) return;
        const moved = src.parentArr.splice(src.index, 1)[0];
        if (mode === "into" && targetId) {
            const f = this._bmFindFolder(targetId);
            if (f) { f.children = f.children || []; f.children.push(moved); f.expanded = true; }
            else this._bmDoc.bookmarks.push(moved);
        } else {
            const tgt = targetId ? this._bmLocate(targetId) : null;
            if (!tgt) {
                this._bmDoc.bookmarks.push(moved);
            } else {
                const idx = tgt.index + (mode === "after" ? 1 : 0);
                tgt.parentArr.splice(idx, 0, moved);
            }
        }
        await this._bmPersist();
    }

    /** Bookmark the items currently selected in the items list. (Retained
     *  for a future right-click "Bookmark Item"; not wired to the UI.) */
    async _bmBookmarkSelectedItems() {
        try {
            await this._bmInit();
            const win = Zotero.getMainWindow();
            const items = (win && win.ZoteroPane
                && typeof win.ZoteroPane.getSelectedItems === "function")
                ? win.ZoteroPane.getSelectedItems() : [];
            if (!items || !items.length) return;
            let added = 0;
            for (const it of items) {
                if (this._bmAddItemSync(it)) added++;
            }
            if (added) await this._bmPersist();
        } catch (e) {
            Zotero.debug("[Weavero] _bmBookmarkSelectedItems err: " + e);
        }
    }

    /** Bookmark items / collections / searches / libraries dropped onto the
     *  toolbar icon. Payloads (zotero/item, zotero/collection, zotero/search,
     *  weavero/library) are comma-separated IDs, read synchronously by the drop
     *  handler. (weavero/library is set by our own library-drag shim — see
     *  `_setupLibraryDragSource` — since Zotero won't drag library rows.) */
    async _bmDropAdd(itemData: string, colData: string, searchData?: string, libData?: string) {
        try {
            await this._bmInit();
            const ids = (s: string) => (s || "").split(",")
                .map(x => parseInt(x, 10)).filter(n => !isNaN(n));
            let added = 0;
            for (const id of ids(itemData)) {
                const it = Zotero.Items.get(id);
                if (it && this._bmAddItemSync(it)) added++;
            }
            for (const id of ids(colData)) {
                const col = Zotero.Collections.get(id);
                if (col && this._bmAddCollectionSync(col)) added++;
            }
            for (const id of ids(searchData || "")) {
                const s: any = Zotero.Searches.get(id);
                if (s && this._bmAddTreeRowSync("S" + id, s.libraryID, s.name)) added++;
            }
            for (const id of ids(libData || "")) {
                if (this._bmAddLibrarySync(id)) added++;
            }
            if (added) await this._bmPersist();
            this._bmRenderPopupList();
        } catch (e) {
            Zotero.debug("[Weavero] _bmDropAdd err: " + e);
        }
    }

    /** Open Zotero's select-items dialog (like "Add Related") and bookmark
     *  every chosen item. No library filter — bookmarks may span libraries.
     *  `over`: the window it is asked from, else the library's. */
    async _bmAddBookmarksDialog(over?: _ZoteroTypes.MainWindow | null) {
        try {
            await this._bmInit();
            const win = over || Zotero.getMainWindow();
            if (!win) return;
            const io: any = {
                dataIn: null,
                dataOut: null,
                deferred: Zotero.Promise.defer(),
                itemTreeID: "weavero-bookmarks-select",
            };
            const dlg: any = win.openDialog(
                "chrome://zotero/content/selectItemsDialog.xhtml", "",
                "chrome,dialog=no,centerscreen,resizable=yes", io);
            // The dialog only returns selected items. If the user instead
            // highlights a library/collection in its tree and hits Select,
            // capture that row at accept-time so we can bookmark it.
            let pickedCollection: any = null;
            let pickedLibraryID: any = null;
            let pickedTreeRow: any = null;
            try {
                dlg && dlg.addEventListener("dialogaccept", () => {
                    try {
                        const cv = dlg.collectionsView;
                        const tr = cv && cv.selectedTreeRow;
                        if (!tr) return;
                        if (typeof tr.isCollection === "function" && tr.isCollection()) {
                            pickedCollection = tr.ref;
                        } else if (this._bmTreeRowIsLibrary(tr) && tr.ref) {
                            pickedLibraryID = tr.ref.libraryID;
                        } else if (this._bmTreeRowIsSpecial(tr) && tr.id && tr.getName) {
                            pickedTreeRow = {
                                rowID: tr.id,
                                libraryID: tr.ref && tr.ref.libraryID,
                                label: tr.getName(),
                            };
                        }
                    } catch (e) {}
                }, true);
            } catch (e) {}
            await io.deferred.promise;
            let added = 0;
            if (io.dataOut && io.dataOut.length) {
                const targets: any = await Zotero.Items.getAsync(io.dataOut);
                for (const it of (targets || [])) if (this._bmAddItemSync(it)) added++;
            } else if (pickedCollection && pickedCollection.key) {
                if (this._bmAddCollectionSync(pickedCollection)) added++;
            } else if (typeof pickedLibraryID === "number") {
                if (this._bmAddLibrarySync(pickedLibraryID)) added++;
            } else if (pickedTreeRow) {
                if (this._bmAddTreeRowSync(pickedTreeRow.rowID, pickedTreeRow.libraryID,
                    pickedTreeRow.label)) added++;
            }
            if (added) await this._bmPersist();
            this._bmRenderPopupList(win);
        } catch (e) {
            Zotero.debug("[Weavero] _bmAddBookmarksDialog err: " + e);
        }
    }

    /** Modal name prompt (folder create/rename). Returns trimmed string or null. */
    _bmPromptName(win: any, title: string, initial: string) {
        try {
            const input = { value: initial || "" };
            const ok = Services.prompt.prompt(win, title, wvStr("weavero-bm-prompt-name"), input, null, { value: false });
            if (!ok) return null;
            const v = (input.value || "").trim();
            return v || null;
        } catch (e) {
            Zotero.debug("[Weavero] _bmPromptName err: " + e);
            return null;
        }
    }

    /** A bookmark's target annotation item (loaded), or null if the bookmark
     *  doesn't point to an annotation. */
    async _bmAnnotationItem(bm: any): Promise<any> {
        try {
            if (!bm || bm.type !== "item") return null;
            const iid = Zotero.Items.getIDFromLibraryAndKey(bm.libraryID, bm.itemKey);
            if (!iid) return null;
            let item: any = null;
            try { item = await Zotero.Items.getAsync(iid); } catch (_) { return null; }
            if (!item || !(item.isAnnotation && item.isAnnotation())) return null;
            try { if (item.loadAllData) await item.loadAllData(); } catch (_) {}
            return item;
        } catch (_) { return null; }
    }

    /** Synchronous read of a bookmark's annotation comment (for the row
     *  tooltip). Returns null when not an annotation, unloaded, or empty. */
    _bmAnnotationCommentSync(bm: any): string | null {
        try {
            if (!bm || bm.type !== "item") return null;
            const it: any = Zotero.Items.getByLibraryAndKey(bm.libraryID, bm.itemKey);
            if (!it || !(it.isAnnotation && it.isAnnotation())) return null;
            const c = String(it.annotationComment || "").trim();
            return c || null;
        } catch (_) { return null; }
    }

    /** Inject the edit-dialog stylesheet into `doc` (idempotent; re-assigns
     *  textContent so a plugin reload picks up changes). Works for the main
     *  window AND the reader-window bookmark sidebar's document. */
    _bmEnsureEditDialogStyles(doc: any) {
        try {
            let style: any = doc.getElementById(BM_EDITDLG_STYLE_ID);
            if (!style) {
                style = wvHtmlEl(doc, "style");
                style.id = BM_EDITDLG_STYLE_ID;
                (doc.documentElement || doc).appendChild(style);
            }
            style.textContent = BM_EDITDLG_CSS;
        } catch (_) {}
    }

    /** Generic two-field bookmark editor: a Title input plus an optional
     *  Comment textarea, together in one centered XUL <panel>. Builds in `doc`
     *  (the main window OR the reader-window bookmark sidebar) and positions
     *  using `win`. `commentValue === null` hides the comment field; `commentLockedTip`
     *  makes it read-only and says why. On Save,
     *  awaits `opts.onSave(newTitle, newComment)` — the caller owns persistence
     *  and re-render; the window closes after it, and stays, with what was typed,
     *  when it answers false (not saved, and said). Enter saves from the title; Ctrl/⌘-Enter from anywhere;
     *  Escape cancels. */
    _bmShowEditDialog(doc: any, win: any, opts: any) {
        try {
            if (!doc || !win) return;
            this._bmEnsureEditDialogStyles(doc);
            const hasComment = opts.commentValue != null;
            const hasUrl = opts.urlValue != null;
            const originalTitle = opts.originalTitle != null ? String(opts.originalTitle) : null;
            doc.getElementById("wv-bm-editdlg-panel")?.remove();
            const panel = doc.createXULElement("panel");
            panel.id = "wv-bm-editdlg-panel";
            panel.setAttribute("animate", "false");
            panel.setAttribute("noautohide", "true");
            panel.setAttribute("consumeoutsideclicks", "false");
            const box = wvHtmlEl(doc, "div", "wv-bm-editdlg");
            const cap = (text: string) => {
                const c = wvHtmlEl(doc, "div", "wv-bm-editdlg-caption", text);
                return c;
            };

            // Draggable title bar — the panel has no OS chrome, so grab the
            // header to move it. moveTo() takes screen coords; accumulate the
            // pointer's screen-coord deltas onto the open position. Pointer
            // capture keeps the drag tracking even when the cursor leaves the
            // header (or the panel moves out from under it).
            const pos = { x: 0, y: 0 };
            const header = wvHtmlEl(doc, "div");
            header.className = "wv-bm-editdlg-header";
            header.textContent = opts.dialogTitle || wvStr("weavero-bm-edit-title");
            box.appendChild(header);
            let dragging = false, lastX = 0, lastY = 0;
            header.addEventListener("pointerdown", (e: any) => {
                if (e.button !== 0) return;
                dragging = true; lastX = e.screenX; lastY = e.screenY;
                try { header.setPointerCapture(e.pointerId); } catch (_) {}
                e.preventDefault();
            });
            header.addEventListener("pointermove", (e: any) => {
                if (!dragging) return;
                pos.x += e.screenX - lastX; pos.y += e.screenY - lastY;
                lastX = e.screenX; lastY = e.screenY;
                try { panel.moveTo(pos.x, pos.y); } catch (_) {}
            });
            const endDrag = (e: any) => { dragging = false; try { header.releasePointerCapture(e.pointerId); } catch (_) {} };
            header.addEventListener("pointerup", endDrag);
            header.addEventListener("pointercancel", endDrag);

            box.appendChild(cap(opts.titleCaption || wvStr("weavero-bm-edit-title-caption")));
            const titleInput = wvHtmlEl(doc, "input", "wv-bm-editdlg-input");
            titleInput.setAttribute("type", "text");
            titleInput.value = String(opts.titleValue || "");
            box.appendChild(titleInput);

            // Default-title block: the bookmark's DEFAULT name (live-derived
            // where possible — a text bookmark's default is the text its
            // region currently covers) plus a "Reset to default" action.
            // Visible whenever the Title field differs from the default.
            // THREE LINES, not one row: the explanation, the default title
            // itself, then the reset action — cramming all three into one
            // line made the value indistinguishable from its caption and
            // crowded the link (user, 2026-08-04). Wording follows the
            // "Default Name" model adopted the same day.
            let origRow: any = null;
            const updateOrigRow = () => {
                if (!origRow) return;
                const changed = originalTitle != null
                    && (titleInput.value || "").trim() !== originalTitle;
                origRow.style.display = changed ? "block" : "none";
            };
            if (originalTitle != null) {
                origRow = wvHtmlEl(doc, "div");
                origRow.className = "wv-bm-editdlg-origrow";
                const ocap = wvHtmlEl(doc, "div", "wv-bm-editdlg-origcap", wvStr("weavero-bm-edit-default-title"));
                const olbl = wvHtmlEl(doc, "div", "wv-bm-editdlg-origlabel", originalTitle);
                olbl.setAttribute("title", originalTitle);
                const resetLink = wvHtmlEl(doc, "button", "wv-bm-editdlg-resetlink", wvStr("weavero-bm-edit-reset-default"));
                resetLink.addEventListener("click", (e: any) => {
                    e.preventDefault();
                    titleInput.value = originalTitle;
                    updateOrigRow();
                    try { titleInput.focus(); } catch (_) {}
                });
                origRow.appendChild(ocap);
                origRow.appendChild(olbl);
                origRow.appendChild(resetLink);
                box.appendChild(origRow);
                titleInput.addEventListener("input", updateOrigRow);
                updateOrigRow();   // initial — visible if the bookmark is already renamed
            }

            // URL field — shown only when the caller supplies `urlValue` (a
            // `url` bookmark). Step 1 of the see/edit-link feature: the link IS
            // the target, so it's directly editable.
            let urlInput: any = null;
            if (hasUrl) {
                box.appendChild(cap(opts.urlCaption || "URL"));
                urlInput = wvHtmlEl(doc, "input");
                urlInput.className = "wv-bm-editdlg-input";
                urlInput.setAttribute("type", "text");
                urlInput.setAttribute("spellcheck", "false");
                urlInput.value = String(opts.urlValue || "");
                box.appendChild(urlInput);
            }

            let commentInput: any = null;
            if (hasComment) {
                box.appendChild(cap(opts.commentCaption || wvStr("weavero-bm-edit-comment-caption")));
                commentInput = wvHtmlEl(doc, "textarea");
                commentInput.className = "wv-bm-editdlg-textarea";
                commentInput.setAttribute("rows", "4");
                commentInput.value = String(opts.commentValue || "");
                if (opts.commentLockedTip) {
                    // As Zotero's reader shows another member's annotation: its word when there is no comment.
                    commentInput.readOnly = true;
                    commentInput.setAttribute("placeholder", wvZoteroText("reader-read-only"));
                    commentInput.setAttribute("title", opts.commentLockedTip);
                }
                box.appendChild(commentInput);
            }

            const btns = wvHtmlEl(doc, "div", "wv-bm-editdlg-buttons");
            const cancelBtn = wvHtmlEl(doc, "button", "wv-bm-editdlg-btn", wvStr("weavero-common-cancel"));
            const saveBtn = wvHtmlEl(doc, "button", "wv-bm-editdlg-btn wv-bm-editdlg-btn-primary", wvStr("weavero-common-save"));
            btns.appendChild(cancelBtn);
            btns.appendChild(saveBtn);
            box.appendChild(btns);
            panel.appendChild(box);

            const host = wvPopupHost(doc);
            host.appendChild(panel);
            const close = () => { try { panel.remove(); } catch (_) {} };
            let saving = false;
            const doSave = async () => {
                if (saving) return;
                saving = true;
                const newTitle = (titleInput.value || "").trim();
                const newComment = hasComment ? String(commentInput.value || "") : null;
                const newUrl = hasUrl ? (urlInput.value || "").trim() : null;
                let kept: unknown = true;
                // One Save = one undo step, however many fields it writes.
                try { if (opts.onSave) kept = await this._wvUndoBatch(() => opts.onSave(newTitle, newComment, newUrl)); }
                catch (e) { Zotero.logError(e as Error); }
                saving = false;
                if (kept !== false) close();
            };
            const cancel = () => { if (!saving) close(); };   // while it is saved, the text may still be needed
            cancelBtn.addEventListener("click", cancel);
            saveBtn.addEventListener("click", () => { doSave(); });
            panel.addEventListener("keydown", (e: any) => {
                if (e.key === "Escape") { e.preventDefault(); cancel(); }
                else if (e.key === "Enter" && (e.target === titleInput || e.target === urlInput)) { e.preventDefault(); doSave(); }
                else if (e.key === "Enter" && wvAccel(e)) { e.preventDefault(); doSave(); }
            });

            const sx = win.screenX + Math.round(win.outerWidth / 2) - 180;
            const sy = win.screenY + Math.round(win.outerHeight / 2) - 130;
            pos.x = sx; pos.y = sy;   // seed the drag accumulator at the open position
            panel.openPopupAtScreen(sx, sy, false);
            win.setTimeout(() => { try { if (!panel.contains(doc.activeElement)) { titleInput.focus(); titleInput.select(); } } catch (_) {} }, 50);   // never from a field already taken
        } catch (e) {
            Zotero.debug("[Weavero] _bmShowEditDialog err: " + e);
        }
    }

    /** "Add Link…" for the collections-pane store. Opens the main-window edit
     *  dialog (Title + URL) empty, and on save parses the link and pushes a new
     *  bookmark into `_bmDoc.bookmarks`. A `zotero://select|open/…` link is
     *  stored as its native `item`/`collection` target (so the icon + click
     *  handler match); anything else becomes a plain `url` bookmark. When the
     *  Title is left blank for a URL, a default label is derived from the URL.
     *  `onDone` overrides the default re-render (the dropdown popup). */
    async _bmAddLinkDialog(win: any, onDone?: any) {
        try {
            await this._bmInit();
            if (!this._bmDoc) return;
            this._bmShowEditDialog(win.document, win, {
                dialogTitle: wvStr("weavero-bm-add-link-title"),
                titleValue: "",
                urlValue: "",
                urlCaption: "URL",
                onSave: async (newTitle: string, _comment: any, newUrl: string | null) => {
                    const url = (newUrl || "").trim();
                    if (!url) return;
                    const rec = this._wvLinkToBookmarkRec(url, (newTitle || "").trim());
                    if (!rec || !this._bmDoc) return;
                    if (rec.type === "url" && !rec.label) {
                        rec.label = this._wvUrlBookmarkDefaultLabel(url) || url;
                    }
                    this._bmDoc.bookmarks.push(Object.assign({
                        id: "wv-" + Zotero.Utilities.randomString(8),
                        created: new Date().toISOString(),
                    }, rec));
                    await this._bmPersist();
                    if (onDone) onDone(); else this._bmRenderPopupList(win);
                },
            });
        } catch (e) {
            Zotero.debug("[Weavero] _bmAddLinkDialog err: " + e);
        }
    }

    /** Set a (non-annotation) bookmark entry's own free-text comment. */
    async _bmSetComment(id: string, comment: string) {
        await this._bmInit();
        const loc = this._bmLocate(id);
        if (!loc || !loc.entry || loc.entry.type === "folder") return;
        loc.entry.comment = comment || "";
        await this._bmPersist();
    }

    /** Set a `url` bookmark's target link (step 1 of see/edit-link). Only
     *  applies to URL bookmarks — other types store a structured target. */
    async _bmSetUrl(id: string, url: string) {
        await this._bmInit();
        const loc = this._bmLocate(id);
        if (!loc || !loc.entry || loc.entry.type !== "url") return;
        loc.entry.url = url || "";
        await this._bmPersist();
    }

    /** Reset a global-store bookmark's display name to its original and clear the
     *  renamed flag, so it resumes tracking the source. Collections-pane analogue
     *  of `_bmReaderResetLabel`. */
    async _bmResetBookmarkName(id: string) {
        await this._bmInit();
        const loc = this._bmLocate(id);
        if (!loc || !loc.entry || loc.entry.type === "folder") return;
        const orig = this._bmReaderOriginalLabel(loc.entry);
        if (!orig) return;
        loc.entry.label = orig;
        loc.entry.originalLabel = orig;
        loc.entry.renamed = false;
        await this._bmPersist();
    }

    /** Shared bookmark editor — the SINGLE place that decides which fields to
     *  show (Title always; URL for `url` bookmarks; future steps: a Link field
     *  for the other linkable types) and how to persist them. Both entry points
     *  — the collections-pane dropdown (`_bmEditBookmarkDialog`) and the reader
     *  "Elsewhere" panel (`_wvReaderEditBookmarkDialog`) — delegate here, each
     *  passing only its window + a small save `strategy` (the two stores differ:
     *  the global store vs the reader-doc view). Annotation comments are saved
     *  here directly (live `saveTx`, reflected everywhere); every other field
     *  goes through the strategy. */
    async _bmShowBookmarkEditor(win: any, entry: any, strategy: any) {
        try {
            await this._bmInit();
            if (!win || !win.document || !entry || !strategy) return;
            const ann = await this._bmAnnotationItem(entry);
            let curComment = "";
            if (ann) { try { curComment = String(ann.annotationComment || ""); } catch (_) {} }
            else { curComment = String(entry.comment || ""); }
            // The DEFAULT name for the dialog's "Default title:" block + Reset
            // link. A strategy can derive it LIVE (a reader text bookmark's
            // default is the text its region currently covers); otherwise the
            // live source label or stored snapshot. Null when there's none.
            let originalTitle = this._bmReaderOriginalLabel(entry);
            if (typeof strategy.deriveDefault === "function") {
                try {
                    const d = await strategy.deriveDefault();
                    if (d) originalTitle = String(d);
                } catch (_) {}
            }
            const titleValue = this._bmShownLabel(entry) || entry.label || entry.itemKey || entry.collectionKey || "";
            // The name the bookmark has by this window: the one shown, then the one it saved last (a comment Zotero
            // refuses keeps the window open for another Save). Not the store's: a name not touched here must not go
            // over one given elsewhere meanwhile.
            let titleHere = titleValue;
            this._bmShowEditDialog(win.document, win, {
                titleValue,
                originalTitle,
                commentValue: curComment,
                commentLockedTip: ann ? wvItemsLockedTip([ann]) : "",
                // A plain URL bookmark's target IS a link, so expose it as an
                // editable field. Other types store a structured target (keys /
                // reader position) — handled in later steps of the feature.
                urlValue: entry.type === "url" ? String(entry.url || "") : null,
                urlCaption: "URL",
                onSave: async (newTitle: string, newComment: string | null, newUrl: string | null) => {
                    let kept = true;
                    if (newTitle && newTitle !== titleHere) {
                        if (originalTitle != null && newTitle === originalTitle) {
                            // Title set back to the original → real reset: clears
                            // the renamed flag so it resumes tracking the source.
                            try { await strategy.resetName(); titleHere = newTitle; } catch (_) {}
                        } else {
                            try { await strategy.rename(newTitle); titleHere = newTitle; } catch (_) {}
                        }
                    }
                    if (entry.type === "url" && newUrl != null && newUrl !== String(entry.url || "")) {
                        try { await strategy.setUrl(newUrl); } catch (_) {}
                    }
                    // Against the comment as SHOWN, not as it is now: an untouched
                    // field must not put an old comment back over one that came
                    // meanwhile by a sync or an edit in the reader (r3-bookmarks 4).
                    // A textarea gives its line ends back as "\n".
                    if (newComment != null && newComment !== curComment.replace(/\r\n?/g, "\n")) {
                        if (ann) {
                            let cur = ""; try { cur = String(ann.annotationComment || ""); } catch (_) {}
                            if (newComment !== cur) {
                                // No undo step, `undoAction` or not: Zotero records none for an annotation's
                                // comment (tried with it on 10.0.11 and 11.0, 2026-12-30). Undo takes back
                                // the change made before it.
                                kept = await wvItemsSave(this, { store: "comment", title: wvStr("weavero-bm-edit-title"), items: [ann], win, more: [wvStr("weavero-bm-comment-kept")] }, () => {
                                    ann.annotationComment = newComment;
                                    return ann.saveTx({ undoAction: "undo-action-edit-field", undoActionArgs: { field: wvStr("weavero-bm-edit-comment-caption"), count: 1 } });
                                });
                            }
                        } else if (newComment !== String(entry.comment || "")) {
                            try { await strategy.setComment(newComment); } catch (_) {}
                        }
                    }
                    try { strategy.reRender(); } catch (_) {}
                    return kept;
                },
            });
        } catch (e) {
            Zotero.debug("[Weavero] _bmShowBookmarkEditor err: " + e);
        }
    }

    /** Collections-pane "Edit Bookmark…": delegates to the shared editor with
     *  the global-store save strategy. */
    async _bmEditBookmarkDialog(win: any, bm: any, onDone?: any) {
        return this._bmShowBookmarkEditor(win, bm, {
            rename: (title: string) => this._bmRenameBookmark(bm.id, title),
            resetName: () => this._bmResetBookmarkName(bm.id),
            setUrl: (url: string) => this._bmSetUrl(bm.id, url),
            setComment: (comment: string) => this._bmSetComment(bm.id, comment),
            reRender: () => { if (onDone) onDone(); else this._bmRenderPopupList(win); },
        });
    }

    // ---- Navigation / opening ---------------------------------------------

    /** Row click. Modifiers pick the destination without the context menu
     *  (mirrors Zotero's Shift = alternate-window convention):
     *    • plain click     → open in a new reader tab
     *    • Shift-click     → open in a new window
     *    • Ctrl/Cmd-click  → show in library (reveal, don't open)
     *  Targets with nothing to open fall back to showing in the library. */
    /** True if a bookmark points at a Zotero object that no longer exists
     *  (annotation / item / collection / library purged, or a cross-document
     *  location whose source attachment is gone). URL / folder bookmarks, and
     *  LOCAL in-document location bookmarks, have no external target and are
     *  never "missing". Drives the orphan-row marking + click feedback — see the
     *  "Bookmark integrity when the target is deleted" TODO, option (b). */
    _bmTargetMissing(bm: any): boolean {
        try {
            if (!bm) return false;
            switch (bm.type) {
                case "folder":
                case "url":
                    return false;
                case "collection": {
                    if (!bm.collectionKey) return false;
                    let c: any = null;
                    try { c = Zotero.Collections.getByLibraryAndKey(bm.libraryID, bm.collectionKey); } catch (_) {}
                    return !c;
                }
                case "library":
                    try { return !Zotero.Libraries.get(bm.libraryID); } catch (_) { return true; }
                case "treerow":
                    // A row of a library not on this computer (Unfiled, the Trash or a saved search
                    // of an absent group). The Feeds and Group Libraries heads name no library.
                    return !!bm.libraryID && !Zotero.Libraries.get(bm.libraryID);
                case "item":
                    return !Zotero.Items.getIDFromLibraryAndKey(bm.libraryID, bm.itemKey);
                case "session":
                    // Gone only when the session store says so: before it loads, or when
                    // it was unreadable, it cannot tell (never an orphan then).
                    return this._wvSessBmState(bm) === "missing";
                case "position":
                case "page":
                case "text":
                    // Only a CROSS-document location bookmark has an external
                    // target (its source attachment); a local one's target is
                    // the document it's listed under, present by definition.
                    if (bm.srcItemKey) return !Zotero.Items.getIDFromLibraryAndKey(bm.srcLibraryID, bm.srcItemKey);
                    return false;
                default:
                    return false;
            }
        } catch (_) { return false; }
    }

    /** Brief red pulse on a bookmark row whose target is gone — the click
     *  feedback for an orphan bookmark (instead of a silent no-op). Works in
     *  any document (library popup or reader iframe); the `.wv-bm-flash` /
     *  `.wv-rb-flash` keyframes live in each surface's stylesheet. */
    _bmFlashMissingRow(row: any, cls?: string) {
        try {
            if (!row) return;
            const c = cls || "wv-bm-flash";
            row.classList.remove(c);
            // Force reflow so re-adding the class restarts the animation.
            try { wvTouch(row.offsetWidth); } catch (_) {}
            row.classList.add(c);
            const win = row.ownerDocument && row.ownerDocument.defaultView;
            const t = (win && win.setTimeout) ? win.setTimeout.bind(win) : setTimeout;
            t(() => { try { row.classList.remove(c); } catch (_) {} }, 650);
        } catch (_) {}
    }

    /** Open bookmark `bm` where `event` asks (open-where.ts, MJT 2026-11-17):
     *  plain in a tab, Ctrl/Cmd+click beside the tab it is clicked from (until
     *  1.1.1 Show in Library, which stays in the row's menu), Shift a reader
     *  window, the middle button a tab in the background. A menu passes a
     *  stand-in: `{}` the plain open, `{ shiftKey: true }` a window,
     *  `{ wvShowInLibrary: true }` Show in Library. `win`: the main window the
     *  click comes from (the collections column's pane, bookmarks-pane.ts) --
     *  a library target is shown THERE, not in the window focused last. */
    async _bmActivateBookmark(bm: any, event: any, win?: any) {
        try {
            if (!bm) return;
            if (event && event.wvShowInLibrary) { await this._bmShowInLibrary(bm, win); return; }
            // A default of the Bookmarks Toolbar (left-pins.ts): its section's jump, from any list.
            if (bm.jump) { await (this as unknown as WvPinHooks)._wvTbPinJump(bm, event, win); return; }
            const where = (this as any)._wvOpenWhere(event);
            if (where === null) return;   // macOS Control+click: the row's menu
            // A session bookmark: every gesture asks, then switches the whole workspace
            // (session-bookmarks.ts; MJT Q1 and Q4, 2026-12-06).
            if (bm.type === "session") { await this._wvTabSessionSwitchFromBookmark(win || null, bm, event); return; }
            const from = (event && event.target && event.target.nodeType) ? event.target : null;
            // URL / app-link bookmarks: route through Weavero's
            // `_launchURL`, the same helper note-editor / annotation
            // clicks use. It honours `weavero.enableAppLinksSkipConfirm`
            // (when set, bypasses Firefox's "Allow this site to open
            // the <scheme> link with <app>?" dialog by calling
            // `handlerInfo.launchWithURI` directly), and intercepts
            // `zotero://` URLs to dispatch into ZoteroPane / Reader /
            // openNote without prompting -- where the gesture says.
            if (bm.type === "url" && bm.url) {
                try { await (this as any)._wvOpenTarget(null, { url: String(bm.url), libraryID: null }, where, from); }
                catch (e) { Zotero.debug("[Weavero] url-bm launch err: " + e); }
                return;
            }
            const target = await this._bmResolveOpenTarget(bm);
            if (target && (where === "beside" || where === "background")) {
                if (await (this as any)._wvOpenTarget(null, { item: target.attachment, location: target.location || null }, where, from)) return;
            }
            if (target) {
                await this._bmOpenInReader(bm, where === "window");
                return;
            }
            // A collection, a saved search, an item with no file: the library.
            await this._bmShowInLibrary(bm, win);
        } catch (e) {
            Zotero.debug("[Weavero] _bmActivateBookmark err: " + e);
        }
    }

    /** Where a library bookmark leaves its row in the collections tree (issue
     *  #45). Zotero's select only scrolls as far as needed -- a row below the
     *  view landed at the BOTTOM edge, far from the bookmarks button above
     *  the pane (Friedsoap, 2026-09-24). Pref `weavero.bookmarkCollectionScroll`:
     *   "top" (default): the row first, just under any pinned parents, even
     *     when it was already visible (near the end of the tree too:
     *     jump-room.ts adds the missing room while it is needed);
     *   "native": Zotero's scroll-just-enough, untouched.
     *  A "quarter from the top" choice existed during 0.20.6 development and
     *  was dropped after testing (MJT 2026-09-25: not useful in the tree);
     *  a value left from it counts as "top".
     *  Applied after the select and once more on the next tick, so a late
     *  ensureRowIsVisible from the select cannot undo it. */
    _bmPlaceCollectionRow(zp: any, rowID: string) {
        try { if (String(Zotero.Prefs.get("weavero.bookmarkCollectionScroll") || "top") === "native") return; }
        catch (e) { return; }
        this._bmPlaceRowTop(zp && zp.collectionsView, rowID, Zotero.getMainWindow());
    }

    /** `rowID`'s row at the top of tree `cv` (under its pinned parents), now and once more on
     *  `win`'s next tick: the bookmark click's scroll (above) and the left pane's jumps
     *  (left-jumps.ts), which act on their own view's tree and window whatever
     *  `weavero.bookmarkCollectionScroll` says (D plan §4, 2026-12-07). */
    _bmPlaceRowTop(cv: WvBmRowTree | null | undefined, rowID: string, win: WvBmTickWin | null | undefined) {
        const place = (): boolean => {
            try {
                // Disabled while a jump waited for its items: the tree is Zotero's again.
                if ((this as unknown as { _wvDestroyed?: boolean })._wvDestroyed) return false;
                if (!cv || typeof cv.getRowIndexByID !== "function") return false;
                const idx = cv.getRowIndexByID(rowID);
                if (idx === false || idx == null || idx < 0) return false;
                const jw = cv.tree && cv.tree._jsWindow;
                if (!jw || typeof jw.scrollTo !== "function") return false;
                const rowTop = (typeof jw.getRowPosition === "function" || typeof jw._getItemPosition === "function")
                    ? (this as any)._wvRowPos(jw, idx) : idx * ((cv.tree && cv.tree._rowHeight) || 0);
                // Pinned parents (collections-tree aid) cover the top edge:
                // the row goes just under them, never beneath.
                const pinned = typeof (this as any)._wvCollPinnedPx === "function"
                    ? (this as any)._wvCollPinnedPx(cv, idx) : 0;
                const target = rowTop - pinned;
                // With the room it needs under a list that ends too early (jump-room.ts, MJT 2026-12-22).
                const to = Math.max(0, Math.round(target));
                if (!(this as unknown as WvJrCalls)._wvJrPlace?.(cv, rowID, idx, to)) jw.scrollTo(to);
                return true;
            } catch (e) {
                Zotero.debug("[Weavero] _bmPlaceCollectionRow err: " + e);
                return false;
            }
        };
        // The next tick's look is this place's only while no other was asked on the tree (two quick clicks: the
        // first one's put its row back over the second's).
        const mine = cv ? {} : null;
        if (cv && mine) BM_PLACED.set(cv, mine);
        if (!place()) return;
        try { if (win && !win.closed && win.setTimeout) win.setTimeout(() => { if (cv && BM_PLACED.get(cv) === mine) place(); }, 0); } catch (_) {}
    }

    /** The place last asked of `cv`'s tree given up: its next tick moves nothing. */
    _bmPlaceEnd(cv: object) { BM_PLACED.delete(cv); }

    /** A library bookmark's row selected and put at the top in one step (jump-room.ts _wvJrGo). False: this
     *  tree cannot (Zotero's own scroll chosen, a row hidden or left out): the caller's select, then its place.
     *  `asked`: the word on the tree taken at the click (_bmShowInLibrary). */
    async _bmGoToRow(cv: WvJrTree | null | undefined, rowID: string, libraryID: number | null, win: WvBmTickWin, asked: { cv: unknown; newest: () => boolean } | null): Promise<boolean> {
        try {
            if (!cv || String(Zotero.Prefs.get("weavero.bookmarkCollectionScroll") || "top") === "native") return false;
            const P = this as unknown as WvJrCalls;
            const newest = asked && asked.cv === cv ? asked.newest : P._wvJrSay(cv);
            if (!newest()) return true;
            const there = await P._wvJrReach(cv, rowID, libraryID);
            // Another jump asked meanwhile: that one is the answer.
            if (!newest()) return true;
            return there && await P._wvJrGo(cv, rowID, rowID, win, newest);
        } catch (e) { Zotero.debug("[Weavero] _bmGoToRow err: " + wvTabSessionErrText(e)); return false; }
    }

    /** `inWin`: the main window clicked in, to show it there (default: the one focused last, for a click in a
     *  document). Zotero 11 has several library tabs: a click in a library tab's own pane acts in that tab; one
     *  from a document or a page goes to the tab that already shows the bookmark's library, as Zotero's links and
     *  its selectItem do (MJT 2026-12-31). Guard: test/bookmark-library-tab.spec.js. */
    async _bmShowInLibrary(bm: any, inWin?: any) {
        try {
            if (!bm) return;
            const win = (inWin && !inWin.closed && inWin.ZoteroPane) ? inWin : Zotero.getMainWindow();
            const zp = win && win.ZoteroPane;
            if (!zp) return;
            // Of two clicks the last wins: said now, not after the waits below, longer for a library than for a
            // collection. An item's bookmark too.
            const search = bm.type === "treerow" && /^S\d+$/.test(String(bm.rowID)) ? Zotero.Searches.get(parseInt(String(bm.rowID).slice(1), 10)) : null;
            const lib: number | null = (search ? search.libraryID : bm.srcItemKey ? bm.srcLibraryID : bm.libraryID) || null;
            const row = bm.type === "library" || bm.type === "treerow" || bm.type === "collection";
            const own = row && win === inWin && wvIsLibraryTabID(win.Zotero_Tabs.selectedID);
            // The view it goes to: the one the jump below chooses again.
            let at = (!own && lib && typeof zp.getLibraryViewForLibrary === "function" && zp.getLibraryViewForLibrary(lib)) || zp;
            const cv0: WvJrTree | null = at.collectionsView || null;
            const asked = cv0 ? { cv: cv0, newest: (this as unknown as WvJrCalls)._wvJrSay(cv0) } : null;
            // The library can be in another window than the reader asking.
            const raise = () => { try { win.focus(); } catch (_) {} };
            // Library-side bookmarks (library / saved search / collection)
            // need the main library tab focused first; otherwise the selection
            // happens in a tree the user can't see while a reader tab is on top.
            // (For item bookmarks `selectItem` already does this — see
            // zoteroPane.js:3086 — so we only need the explicit jump here.)
            const jumpToLibrary = async () => {
                try { at = await wvOpenLibraryView(win, own ? null : lib) || zp; } catch (_) {}
                raise();
            };
            // A collection or saved search hidden in this window (pane.ts, hidden
            // collections) has no row to select: shown while it is selected
            // (_wvHidReveal; recommendation 4 of work/collections-organization-
            // 2026-11-27.md -- until 1.3.0-bmpane the click did nothing). The same for a
            // library or special row the collections funnel left out (coll-funnel.ts).
            const reveal = async (obj: any) => {
                try { return !!obj && typeof (this as any)._wvHidReveal === "function" && await (this as any)._wvHidReveal(win, obj); }
                catch (_) { return false; }
            };
            // TRIAL (feeds tab, 1.3.0-lefttabs.4): the column's tab that holds the row first
            // (feeds-tab.ts) -- a feed or the Feeds row on Feeds, the rest on Collections -- in the
            // library view the jump lands in (`at`: per library tab, lefttabs.5).
            const toTab = async (tab: string) => {
                try { if (typeof this._wvFtEnsureTab === "function" && at.collectionsView) await this._wvFtEnsureTab(at.collectionsView, tab); } catch (_) {}
            };
            if (bm.type === "library") {
                await jumpToLibrary();
                await toTab(typeof this._wvFtIsFeedLib === "function" && this._wvFtIsFeedLib(bm.libraryID) ? "feeds" : "collections");
                const cv = at.collectionsView;
                if (await this._bmGoToRow(cv, "L" + bm.libraryID, bm.libraryID, win, asked)) return;
                if (cv && typeof cv.selectLibrary === "function") {
                    let ok: any = false;
                    try { ok = await cv.selectLibrary(bm.libraryID); } catch (_) {}
                    // A library the funnel left out: Zotero's selectLibrary no longer shows it
                    // by itself -- the fallbacks probe with it (second review 2026-11-28, 1).
                    if (!ok) { try { await reveal(Zotero.Libraries.get(bm.libraryID)); } catch (_) {} }
                    this._bmPlaceCollectionRow(at, "L" + bm.libraryID);
                }
                return;
            }
            if (bm.type === "treerow") {
                await jumpToLibrary();
                if (typeof this._wvFtTabForRowID === "function") await toTab(this._wvFtTabForRowID(bm.rowID));
                const cv = at.collectionsView;
                if (cv && typeof cv.selectByID === "function") {
                    const hidden = !!search && typeof (this as any)._wvHidIsHidden === "function" && (this as any)._wvHidIsHidden(search, win);
                    if (!hidden && await this._bmGoToRow(cv, String(bm.rowID), lib, win, asked)) return;
                    let ok: any = false;
                    if (!hidden) { try { ok = await cv.selectByID(bm.rowID); } catch (_) {} }
                    if (!ok && search) await reveal(search);
                    // A special row (the Trash, Unfiled, ...) or a library the collections funnel
                    // left out (second review 2026-11-28, 4: a bookmark of the Trash did nothing).
                    else if (!ok && typeof (this as any)._wvHidRevealTargetOf === "function") {
                        const target = (this as any)._wvHidRevealTargetOf(bm.rowID);
                        if (target) await reveal(target);
                    }
                    this._bmPlaceCollectionRow(at, String(bm.rowID));
                }
                return;
            }
            if (bm.type === "collection") {
                await jumpToLibrary();
                const col = Zotero.Collections.getByLibraryAndKey(
                    bm.libraryID, bm.collectionKey);
                const cv = at.collectionsView;
                if (col && cv && typeof cv.selectCollection === "function") {
                    // Hidden through a hidden PARENT, Zotero's expandToCollection
                    // admits the collection and then toggles a parent row that is
                    // not there (`_rowMap` undefined): it throws. Not asked then.
                    const hidden = typeof (this as any)._wvHidCollHiddenDeep === "function" && (this as any)._wvHidCollHiddenDeep(col, win);
                    if (!hidden && await this._bmGoToRow(cv, "C" + col.id, col.libraryID, win, asked)) return;
                    let ok: any = false;
                    if (!hidden) { try { ok = await cv.selectCollection(col.id); } catch (_) {} }
                    if (!ok) await reveal(col);
                    this._bmPlaceCollectionRow(at, "C" + col.id);
                }
                return;
            }
            // A cross-document location bookmark (text selection, pinned
            // position, or whole-page bookmark) has no annotation item to
            // reveal — show its source attachment FILE instead (the
            // "parent" of the location).
            if ((bm.type === "text" || bm.type === "position"
                    || bm.type === "page") && bm.srcItemKey) {
                const _aid = Zotero.Items.getIDFromLibraryAndKey(bm.srcLibraryID, bm.srcItemKey);
                if (!_aid) return;
                let att: any = null;
                try { att = await Zotero.Items.getAsync(_aid); } catch (_) { return; }
                if (!att) return;
                await zp.selectItem(att.id);
                raise();
                return;
            }
            // After a restart a cross-doc item may not be loaded — and
            // getByLibraryAndKey THROWS for it. Resolve the id via the
            // pure key→id lookup, then load it.
            const _id = Zotero.Items.getIDFromLibraryAndKey(bm.libraryID, bm.itemKey);
            if (!_id) return;
            let item: any = null;
            try { item = await Zotero.Items.getAsync(_id); } catch (_) { return; }
            if (!item) return;
            // For an annotation, reveal the annotation ITSELF in the items
            // tree (Zotero expands its attachment + parent and selects it);
            // for everything else walk up to the top-level so the regular
            // item — not a child attachment/note — is what gets shown.
            if (!(item.isAnnotation && item.isAnnotation())) {
                while (item.parentItem) item = item.parentItem;
            }
            await zp.selectItem(item.id);
            raise();
        } catch (e) {
            Zotero.debug("[Weavero] _bmShowInLibrary err: " + e);
        }
    }

    /** Resolve a bookmark to a reader-openable attachment + location +
     *  type label, or null if there's nothing to open in the reader. */
    async _bmResolveOpenTarget(bm: any) {
        try {
            if (!bm || bm.type === "collection" || bm.type === "folder"
                || bm.type === "library" || bm.type === "treerow") return null;
            // Cross-document location bookmark (text selection, pinned
            // position, or whole-page bookmark dragged from another reader):
            // open its SOURCE attachment at the stored position.
            if ((bm.type === "text" || bm.type === "position"
                    || bm.type === "page") && bm.srcItemKey) {
                const sid = Zotero.Items.getIDFromLibraryAndKey(bm.srcLibraryID, bm.srcItemKey);
                if (!sid) return null;
                let srcAtt: any = null;
                try { srcAtt = await Zotero.Items.getAsync(sid); } catch (_) { return null; }
                if (!srcAtt || !(srcAtt.isAttachment && srcAtt.isAttachment())) return null;
                // Zotero's own answer, as its reader opens it: isSnapshotAttachment() is a saved web page alone, and
                // an HTML file added from the disk opens in the reader too (2026-12-28).
                const tl = srcAtt.attachmentReaderType;
                if (!tl) return null;
                // Whole-page bookmark: scroll to that page index (no rects).
                let location: any = null;
                if (bm.type === "page") {
                    const pi = (bm.location && Number.isInteger(bm.location.pageIndex))
                        ? bm.location.pageIndex
                        : (bm.position && Number.isInteger(bm.position.pageIndex))
                            ? bm.position.pageIndex
                            : null;
                    if (pi != null) location = { pageIndex: pi };
                }
                else if (bm.position) {
                    location = { position: bm.position };
                }
                return { attachment: srcAtt, location, typeKey: tl };
            }
            const iid = Zotero.Items.getIDFromLibraryAndKey(bm.libraryID, bm.itemKey);
            if (!iid) return null;
            let item: any = null;
            try { item = await Zotero.Items.getAsync(iid); } catch (_) { return null; }
            if (!item) return null;
            try { if (item.loadAllData) await item.loadAllData(); } catch (_) {}
            let attachment: any = null;
            let location: any = null;
            if (typeof item.isAnnotation === "function" && item.isAnnotation()) {
                attachment = item.parentItem
                    || (item.parentItemID && Zotero.Items.get(item.parentItemID));
                location = { annotationID: item.key };
            } else if (typeof item.isAttachment === "function" && item.isAttachment()) {
                attachment = item;
            } else if (typeof item.isRegularItem === "function" && item.isRegularItem()) {
                attachment = await item.getBestAttachment();
            }
            if (!attachment) return null;
            // The reader type, for the "Open <type> in ..." entries (weavero.ftl $type).
            const typeKey: "pdf" | "epub" | "snapshot" | undefined = attachment.attachmentReaderType;
            if (!typeKey) return null; // not a reader type → no tab/window open
            return { attachment, location, typeKey };
        } catch (e) {
            Zotero.debug("[Weavero] _bmResolveOpenTarget err: " + e);
            return null;
        }
    }

    /** Does `bm` hold a place on a page: a selected text or a pinned point, with its boxes? */
    _wvBmHasPlace(bm: BmPlaced | null): boolean {
        return !!bm && (bm.type === "position" || bm.type === "text")
            && !!bm.position && Array.isArray(bm.position.rects) && !!bm.position.rects[0];
    }

    /** `bm`'s place in `reader`, a PDF maybe just opened: a quarter down the view, as a bookmark
     *  clicked in the reader's own list, the last word over the reader's start (reader-panels.ts
     *  _wvReaderLand); then its pin, or its text marked. */
    async _wvBmLand(reader: object | null, bm: BmPlaced): Promise<void> {
        if (!reader || !bm.position) return;
        const { pageIndex = 0, rects } = bm.position;
        await this._wvReaderLand(reader, { pageIndex, rect: wvTopBox(rects) }, (pv) => {
            if (bm.type === "position") this._wvShowPinWhenReady(reader, bm.position, bm.id);
            else this._wvOutlineHighlightInPlace(pv, pageIndex, rects, this._wvHlNext(pv), 0);
        });
    }

    async _bmOpenInReader(bm: any, openInWindow: boolean) {
        try {
            const t = await this._bmResolveOpenTarget(bm);
            if (!t) return;
            // The target may be open ONLY in a Weavero multi-tab reader WINDOW
            // (its strip tabs host base ReaderInstances, which Zotero.Reader.open
            // can't focus — it just navigates a hidden background reader, so the
            // click appears to do nothing). On a plain click, when the item isn't
            // in any main-window tab, route to that reader window: raise it,
            // switch the strip to the tab, then navigate.
            if (!openInWindow && t.attachment && this._wvWTFindTabForItem) {
                let inMainTab = false;
                try {
                    for (const mw of wvMainWins()) {
                        const ZT: any = mw && (mw as any).Zotero_Tabs;
                        if (ZT && typeof ZT.getTabIDByItemID === "function" && ZT.getTabIDByItemID(t.attachment.id)) { inMainTab = true; break; }
                    }
                } catch (_) {}
                if (!inMainTab) {
                    const hosted = this._wvWTFindTabForItem(t.attachment.id);
                    if (hosted && hosted.win && hosted.tab) {
                        try { hosted.win.focus(); } catch (_) {}
                        try { this._wvWTSwitch(hosted.win, hosted.tab.id); } catch (_) {}
                        const navTab = hosted.tab;
                        if (t.typeKey === "pdf" && this._wvBmHasPlace(bm)) {
                            await this._wvBmLand(navTab.reader || await this._wvReaderOpened(null, t.attachment.id), bm);
                            return;
                        }
                        const doNav = () => {
                            try { if (navTab.reader && t.location && typeof navTab.reader.navigate === "function") navTab.reader.navigate(t.location); } catch (_) {}
                            if (bm && bm.type === "position" && bm.position && navTab.reader) {
                                try { this._wvShowPinWhenReady(navTab.reader, bm.position, bm.id); } catch (_) {}
                            }
                        };
                        // _wvWTSwitch realizes a lazy tab (async document load) —
                        // navigate immediately if already loaded, else after a tick.
                        const w2: any = hosted.win;
                        const st2 = (w2 && w2.setTimeout) ? w2.setTimeout.bind(w2) : setTimeout;
                        if (navTab.reader && navTab.reader._internalReader) doNav(); else st2(doNav, 200);
                        return;
                    }
                }
            }
            const opened: any = openInWindow ? await (this as unknown as WvOpenWindows)._wvOpenReaderWindow(null, t.attachment.id, t.location || null)
                : wvOpenedInstance(await Zotero.Reader.open(t.attachment.id, t.location || null, { openInWindow: false }));
            // Position bookmarks drop a 📌 marker — show it after the
            // reader is ready. `Zotero.Reader.open` returns three things:
            //   1. A Reader instance (a new tab/window was created)
            //   2. An existing Reader (already-loaded item is focused)
            //   3. `undefined` — an UNLOADED tab is being selected and
            //      its Reader instance is created asynchronously by the
            //      tab-select handler. In case 3, polling
            //      `_readers.find(itemID)` is the only way to pick up
            //      the instance once it lands. Then `_wvShowPinWhenReady`
            //      takes over (waits for pages to render).
            if (t.typeKey === "pdf" && this._wvBmHasPlace(bm)) {
                await this._wvBmLand(await this._wvReaderOpened(opened, t.attachment.id), bm);
                return;
            }
            if (bm && bm.type === "position" && bm.position) {
                const itemID = t.attachment && t.attachment.id;
                const win: any = Zotero.getMainWindow();
                const st = wvTimeout;
                const tryShow = (tries: number) => {
                    let r: any = opened;
                    if (!r) {
                        try {
                            const readers: any = (Zotero.Reader as any)._readers;
                            if (Array.isArray(readers)) {
                                r = readers.find((rd: any) => rd && rd.itemID === itemID) || null;
                            }
                            if (!r) {
                                const tabID = win && win.Zotero_Tabs && win.Zotero_Tabs.selectedID;
                                if (tabID) r = Zotero.Reader.getByTabID(tabID);
                            }
                        } catch (_) {}
                    }
                    if (r) { try { this._wvShowPinWhenReady(r, bm.position, bm.id); } catch (_) {} return; }
                    if (tries < 40) st(() => tryShow(tries + 1), 150);
                };
                tryShow(0);
            }
        } catch (e) {
            Zotero.debug("[Weavero] _bmOpenInReader err: " + e);
        }
    }

    // ---- Icons ------------------------------------------------------------

    _bmIsDark(win: any) {
        try {
            return !!(win && win.matchMedia
                && win.matchMedia("(prefers-color-scheme: dark)").matches);
        } catch (e) { return true; }
    }

    _bmShowInLibraryIcon(bm: any, win: any) {
        const theme = this._bmIsDark(win) ? "dark" : "light";
        let name = "library.svg";
        try {
            const lib: any = Zotero.Libraries.get(bm.libraryID);
            if (lib && lib.libraryType === "group") name = "library-group.svg";
            else if (lib && lib.libraryType === "feed") name = "feed-library.svg";
        } catch (e) {}
        return "chrome://zotero/skin/collection-tree/16/" + theme + "/" + name;
    }

    /** Title of the parent attachment that an in-doc location bookmark
     *  (`position`/`page`/`text`) points into. Returns `null` when the
     *  bookmark isn't an in-doc type, doesn't carry a `srcItemKey`, or
     *  the item can't be resolved (e.g. detached attachment, foreign
     *  library not yet loaded). Used to render the "in *Foo*" subtitle
     *  on library-store rows. */
    _bmParentAttachmentTitle(bm: any): string | null {
        try {
            if (!bm || !bm.srcItemKey) return null;
            if (bm.type !== "position" && bm.type !== "page" && bm.type !== "text") return null;
            const id = Zotero.Items.getIDFromLibraryAndKey(bm.srcLibraryID, bm.srcItemKey);
            if (!id) return null;
            const it: any = Zotero.Items.get(id);
            if (!it) return null;
            // Prefer the parent regular item's display title (e.g. the
            // paper) when the attachment is filed under one; fall back
            // to the attachment's own title (linked PDFs, standalone
            // attachments). Mirrors `_bmShowInLibrary`'s walk-up logic.
            let titleSource: any = it;
            try {
                if (it.parentItem) titleSource = it.parentItem;
                else if (it.parentItemID) {
                    const p = Zotero.Items.get(it.parentItemID);
                    if (p) titleSource = p;
                }
            } catch (_) {}
            const t = (typeof titleSource.getDisplayTitle === "function")
                ? titleSource.getDisplayTitle()
                : (titleSource.getField && titleSource.getField("title")) || "";
            return String(t || "") || null;
        } catch (_) { return null; }
    }

    /** `{ image, fill? }` for a bookmark row. */
    _bmIconInfo(bm: any, win: any): any {
        try {
            // The List All Tabs session badge, as an image (session-bookmarks.ts).
            if (bm.type === "session") return { image: this._wvSessBmIcon() };
            if (bm.type === "library") {
                return { image: this._bmShowInLibraryIcon(bm, win) };
            }
            // In-doc location bookmarks: same type-specific glyph the
            // reader uses (RP_PIN_EMOJI / RP_BM_RIBBON / RP_TEXT_SVG)
            // so the same bookmark looks identical in both panels. The
            // "in <attachment>" suffix already conveys which file it
            // belongs to — no need to mirror that in the icon.
            if (bm.type === "position") return { image: BM_PIN_ICON };
            if (bm.type === "page")     return { image: BM_PAGE_ICON, fill: "currentColor" };
            if (bm.type === "text")     return { image: BM_TEXT_ICON, fill: "currentColor" };
            if (bm.type === "treerow") {
                const theme = this._bmIsDark(win) ? "dark" : "light";
                // F: the Feeds row (the pane's "Now showing" +, bookmarks-pane.ts).
                const map: { [k: string]: string } = {
                    S: "search.svg", D: "duplicates.svg", U: "unfiled.svg",
                    T: "trash.svg", P: "publications.svg", Y: "retracted.svg",
                    F: "feed-library.svg",
                    // H: the Group Libraries head ("HG"), a default of the Bookmarks Toolbar (left-pins.ts).
                    H: "groups.svg",
                };
                const name = map[(bm.rowID || "")[0]] || "search.svg";
                return { image: "chrome://zotero/skin/collection-tree/16/" + theme + "/" + name };
            }
            if (bm.type === "collection") {
                const theme = this._bmIsDark(win) ? "dark" : "light";
                return { image: "chrome://zotero/skin/collection-tree/16/" + theme + "/collection.svg" };
            }
            // URL bookmarks: pick a scheme-aware icon AND bake the
            // matching link colour into the SVG stroke so the `<img>`
            // glyph matches the row label's colour. (img elements don't
            // inherit `currentColor`, so we substitute the explicit
            // hex at data-URI build time.)
            if (bm.type === "url") {
                const cls = this._urlLinkClass(String(bm.url || ""));
                const dark = this._bmIsDark(win);
                const colorFor = (c: string) => wvLinkColor(c === "wv-link-http" ? "http" : c === "wv-link-zotero" ? "zotero" : "app", dark);
                const svgFor = (c: string) => {
                    if (c === "wv-link-http")    return URL_GLOBE_SVG;
                    if (c === "wv-link-app")     return URL_EXTERNAL_SVG;
                    return null;
                };
                const tinted = (svgFor(cls) || "").replace(
                    /currentColor/g, colorFor(cls));
                if (tinted) {
                    return { image: "data:image/svg+xml;utf8,"
                        + encodeURIComponent(tinted) };
                }
                // zotero:// urls that escaped auto-conversion — let the
                // fallback chain (BM_FALLBACK_DATA_URI) kick in below.
            }
            const item: any = Zotero.Items.getByLibraryAndKey(bm.libraryID, bm.itemKey);
            if (item) {
                if (typeof item.isAnnotation === "function" && item.isAnnotation()) {
                    const svg = BM_ANNOTATION_ICONS[item.annotationType]
                        || "annotate-highlight.svg";
                    return {
                        image: "chrome://zotero/skin/16/universal/" + svg,
                        fill: item.annotationColor || null,
                    };
                }
                // A linked PDF / EPUB's raw URL names a file Zotero lacks (an
                // empty square, menu audit 2026-12-13): wvItemIconURL.
                const src = wvItemIconURL(item);
                if (src) return { image: src };
            }
            // ORPHAN: draw what it WAS -- the annotation type's icon in its
            // colour, or the item type's icon -- from the kind remembered at
            // bookmark time or the type-name label (MJT, 2026-09-21: "can it
            // still show the Ink annotation icon?"). The row keeps its
            // missing-target dimming and badge on top.
            const was = (this as any)._wvBmNodeWas ? (this as any)._wvBmNodeWas(bm) : null;
            if (was && was.ann) {
                const svg = (was.type && BM_ANNOTATION_ICONS[was.type]) || "annotate-highlight.svg";
                return { image: "chrome://zotero/skin/16/universal/" + svg, fill: was.color || null };
            }
            if (was && was.itemType) {
                try {
                    const src = wvAttIconFix((Zotero as any).ItemTypes.getImageSrc(was.itemType));
                    if (src) return { image: src };
                } catch (_) {}
            }
        } catch (e) {}
        return { image: BM_FALLBACK_DATA_URI };
    }

    // ---- UI: toolbar button -----------------------------------------------

    _setupBookmarksToolbarButton(win?: any, _attempt?: number) {
        // Liveness gate: the retry chain below (up to 40 x 250ms) holds
        // `this`; a hot reload inside that window otherwise lets a DEAD
        // instance create the button -- with a stale-store popup handler --
        // which the live instance's presence-guard would then preserve.
        if (!(this as any)._wvLive()) return;
        try {
            win = win || Zotero.getMainWindow();
            if (!win || win.closed) return;
            // Gate on the Bookmarks master + library sub-toggle. The
            // call sites already check this, but observer-driven
            // re-binds and other indirect callers route through here,
            // so this is the canonical pref gate.
            if (!this._getEnableLibraryBookmarks()) {
                this._teardownBookmarksToolbarButton(win);
                return;
            }
            // Auto-hide-when-empty: when the pref is on and the library
            // bookmarks store has zero entries, hide the toolbar button
            // until something is added. `_bmDoc` may not be loaded yet
            // at first window-open — treat "not yet loaded" as "show"
            // (the button reappears after persist if the store is empty;
            // see the `_bmPersist` hook below).
            if (this._getAutoHideEmptyLibraryBookmarks()
                    && this._bmDoc
                    && Array.isArray(this._bmDoc.bookmarks)
                    && this._bmDoc.bookmarks.length === 0) {
                this._teardownBookmarksToolbarButton(win);
                return;
            }
            const doc = win.document;
            if (!doc) return;
            // Every library view's collections toolbar (Zotero 11: one per library tab, its ids
            // suffixed), not the window's first alone (getElementById): the wiring entry is
            // perView, and a second library tab had no button (bookmarks-layouts plan 2026-12-05,
            // shared defect (b)).
            const bars: Element[] = wvViewEls(doc, "zotero-collections-toolbar");
            if (!bars.length) {
                const attempt = _attempt || 0;
                if (attempt < 40 && typeof win.setTimeout === "function") {
                    win.setTimeout(
                        () => this._setupBookmarksToolbarButton(win, attempt + 1), 250);
                }
                return;
            }
            // A bookmarks layout without the button (bm-layouts.ts `dropdownButton: false`): none
            // in any toolbar; the collections menu's entry and the library-row drag source stay.
            let noBtn = false;
            try { noBtn = typeof this._wvBmLayoutOn === "function" && this._wvBmLayoutOn() && this._wvBmLayout().dropdownButton === false; } catch (e) {}
            if (noBtn) {
                for (const b of Array.from(doc.querySelectorAll(BM_BTN_SEL)) as Element[]) { try { b.remove(); } catch (e) {} }
                this._setupCollectionsBookmarkMenu(win);
                this._setupLibraryDragSource(win);
                this._bmInit();
                return;
            }
            // TRUE no-op when the button already exists: this method runs on
            // every _bmPersist while auto-hide-when-empty is on, and the old
            // unconditional teardown+rebuild made the toolbar button FLICKER
            // on every store write -- with any repeated-persist path (e.g.
            // the sortIndex backfill during renders) that became an unceasing
            // blink with clicks landing on freshly-replaced nodes
            // (issue #27, reproduced 2026-08-04: one reader-store add = two
            // library-button rebuilds). The button carries no variable state
            // (static icon, popup built on open), so presence == correct.
            // A view's button may sit on row 1 (the layout "Button and Section", left-tabs.ts).
            const missing = bars.filter((b) => !b.querySelector(":scope > :is(.wv-bm-tb-button, [id^='" + BM_BTN_ID + "'])")
                && !doc.getElementById(BM_BTN_ID + String(b.id || "").slice("zotero-collections-toolbar".length)));
            if (!missing.length) return;
            // The window's first button: what goes with it starts fresh (the dropdown, its menus).
            if (!doc.querySelector(BM_BTN_SEL)) this._teardownBookmarksToolbarButton(win);
            for (const toolbar of missing) {
                const sfx = String(toolbar.id || "").slice("zotero-collections-toolbar".length);
                const btn = this._bmMakeToolbarButton(win, sfx);
                const addBtn = toolbar.querySelector(":scope > #zotero-tb-collection-add, :scope > .zotero-tb-collection-add");
                if (addBtn) addBtn.after(btn);
                else toolbar.appendChild(btn);
                // The layout "Button and Section": at row 1's end when row 1 is there (left-tabs.ts
                // _wvLtEnsure puts it there too, when row 1 comes after).
                try {
                    if (typeof this._wvBmLayoutRow1Btn === "function" && this._wvBmLayoutRow1Btn()) {
                        const col = toolbar.closest("[id^='zotero-collections-pane']");
                        const lbar = col && col.querySelector(":scope > .wv-lt-bar");
                        if (lbar) { lbar.appendChild(btn); btn.classList.add("wv-bm-tb-row1"); }
                    }
                } catch (e) {}
            }
            this._setupCollectionsBookmarkMenu(win);
            this._setupLibraryDragSource(win);
            this._bmInit();
        } catch (e) {
            Zotero.debug("[Weavero] _setupBookmarksToolbarButton err: " + e);
        }
    }

    /** One Bookmarks button (`sfx`: its library view's id suffix, "" for the window's first):
     *  the icon, the dropdown on command, a drop target for Zotero objects. */
    _bmMakeToolbarButton(win: { document: Document }, sfx: string) {
        const doc = win.document;
        const btn = doc.createXULElement("toolbarbutton") as Element & ElementCSSInlineStyle;
        btn.id = BM_BTN_ID + sfx;
        btn.setAttribute("tabindex", "-1");
        btn.setAttribute("class", "zotero-tb-button wv-bm-tb-button");
        btn.setAttribute("tooltiptext", wvStr("weavero-bm-title"));
        const dataURI = "data:image/svg+xml," + encodeURIComponent(BOOKMARK_SVG);
        btn.style.setProperty("list-style-image", 'url("' + dataURI + '")');
        btn.style.setProperty("-moz-context-properties", "fill, stroke");
        btn.style.setProperty("fill", "currentColor");
        btn.style.setProperty("stroke", WV_AMBER_THEMED);
        // The toolbar's 8-px rhythm (Zotero's buttons carry `margin: 0
        // 4px`; New Collection, which this follows, carries none) --
        // it abutted New Collection (MJT, 2026-09-22).
        btn.style.setProperty("margin-inline-start", "8px");
        // Its picture and, on row 1 (the layout "Button and Section"), Zotero's ▾ beside it: the
        // menu button's children built explicitly, as the collections funnel's (coll-funnel.ts).
        // The ▾ is hidden here and shown by left-tabs.ts LT_CSS on row 1 only: the layout of 1.2.5
        // has no row 1 and not that sheet, and its button has no ▾.
        const icon = doc.createXULElement("image");
        icon.className = "toolbarbutton-icon";
        btn.appendChild(icon);
        const mark = doc.createXULElement("image") as Element & ElementCSSInlineStyle;
        mark.className = "toolbarbutton-menu-dropmarker";
        mark.style.setProperty("display", "none");
        btn.appendChild(mark);
        // Alt+Down opens it, as a menu button (Gecko's menu buttons; the plan's keyboard line).
        btn.addEventListener("keydown", (ev: Event) => {
            const e = ev as KeyboardEvent;
            if (!(e.key === "ArrowDown" && e.altKey)) return;
            e.preventDefault();
            const P = wvLivePlugin();
            if (P && !btn.ownerDocument.getElementById(BM_POPUP_ID)) { try { P._openBookmarksPopup(btn); } catch (err) {} }
        });
        btn.addEventListener("command", () => {
            // Live-resolve (reload-proof wiring trap #2): wire-time
            // `this` would open the popup from a dead instance's store --
            // and so would a `|| this` fallback; no plugin, no popup.
            const P: any = wvLivePlugin();
            if (!P) return;
            try { P._openBookmarksPopup(btn); }
            catch (e) { Zotero.debug("[Weavero] open bookmarks popup err: " + e); }
        });
        // Drop target: drag items/collections from Zotero onto the icon
        // to bookmark them.
        const dtHasZotero = (dt: any) => {
            try {
                const t = dt && dt.types;
                if (!t) return false;
                const has = (k: string) => (typeof t.includes === "function")
                    ? t.includes(k) : (Array.prototype.indexOf.call(t, k) >= 0);
                return has("zotero/item") || has("zotero/collection")
                    || has("zotero/search") || has("weavero/library");
            } catch (e) { return false; }
        };
        btn.addEventListener("dragover", (e: any) => {
            if (!dtHasZotero(e.dataTransfer)) return;
            e.preventDefault();
            try { e.dataTransfer.dropEffect = "copy"; } catch (_) {}
            btn.style.outline = "2px solid var(--color-accent,#4072e5)";
            btn.style.outlineOffset = "-2px";
        });
        btn.addEventListener("dragleave", () => { btn.style.outline = ""; });
        btn.addEventListener("drop", (e: any) => {
            btn.style.outline = "";
            if (!dtHasZotero(e.dataTransfer)) return;
            e.preventDefault();
            // Read synchronously — dataTransfer is neutered after an await.
            let itemData = "", colData = "", searchData = "", libData = "";
            try { itemData = e.dataTransfer.getData("zotero/item") || ""; } catch (_) {}
            try { colData = e.dataTransfer.getData("zotero/collection") || ""; } catch (_) {}
            try { searchData = e.dataTransfer.getData("zotero/search") || ""; } catch (_) {}
            try { libData = e.dataTransfer.getData("weavero/library") || ""; } catch (_) {}
            this._bmDropAdd(itemData, colData, searchData, libData);
        });
        return btn;
    }

    _teardownBookmarksToolbarButton(win?: any) {
        try {
            win = win || Zotero.getMainWindow();
            const doc = win && win.document;
            if (doc) {
                this._bmHidePopup(win);
                // Every library view's button (_setupBookmarksToolbarButton).
                for (const b of Array.from(doc.querySelectorAll(BM_BTN_SEL)) as Element[]) b.remove();
                // The sheet is shared: the collections column's Bookmarks tab draws its tools
                // with it (bookmarks-pane.ts; left-tabs.ts row 1's `.wv-lt-bmsearch`, row 2's
                // `.wv-lt-bmtools`). Every rebuild of this button (the wiring, the 250-ms
                // retries, the auto-hide and the setting observers, a store write) took it
                // away under them, and the tools showed unstyled -- dark, Zotero's Linux and
                // Windows button skin -- until the pane's next render put it back (MJT, each
                // lefttabs install). It goes with the last of its users: the pane's teardown
                // (_wvBmpRemoveWin) removes it then. Which layouts draw tools is the registry's to
                // say (bm-layouts.ts _wvBmLayoutNeedsSheet: every layout's hosts -- the list host,
                // the tabs' boxes; review of bml.1, should-fix 1: a live switch from tree or
                // dock took it from under the new layout's tools).
                // The left tabs' empty boxes are no user by themselves: the registry asks the layout
                // that draws into them (_wvBmLayoutNeedsSheet, 2026-12-08).
                let used = !!doc.querySelector(".wv-bmpane");
                try { if (!used && typeof this._wvBmLayoutNeedsSheet === "function") used = !!this._wvBmLayoutNeedsSheet(doc); } catch (e) {}
                if (!used) doc.getElementById(BM_STYLE_ID)?.remove();
                doc.getElementById(BM_ROW_MENU_ID)?.remove();
            }
            this._teardownCollectionsBookmarkMenu(win);
            this._teardownLibraryDragSource(win);
        } catch (e) {}
    }

    // ---- UI: the dropdown panel -------------------------------------------

    _bmEnsurePopupStyles(doc: any) {
        let style: any = doc.getElementById(BM_STYLE_ID);
        if (!style) {
            style = wvHtmlEl(doc, "style");
            style.id = BM_STYLE_ID;
            (doc.documentElement || doc).appendChild(style);
        }
        // Always re-assign textContent so a plugin reload picks up CSS
        // changes — the chrome window itself persists across reloads,
        // so a stale `<style>` from a previous build would otherwise
        // shadow new rules until the user restarted Zotero. Cheap (a
        // string assignment) so re-running on every popup open is fine.
        // Includes the rich-hover-card CSS so library-pane rows can show
        // the same details popup the reader does.
        style.textContent = BM_POPUP_CSS + BM_HOVERCARD_CSS;
    }

    /** Toggle the bookmarks dropdown: a XUL <panel> hosting an HTML list. */
    _openBookmarksPopup(anchorBtn: any) {
        // The button's own window, never the most recent one: with two main windows the
        // dropdown opened (and acted) in the other window (bookmarks-layouts plan, defect (a),
        // 2026-12-05; design skill 3.4).
        const win = winOf(anchorBtn);
        const doc: any = win && !win.closed && win.document;
        if (!doc) return;
        if (doc.getElementById(BM_POPUP_ID)) { this._bmHidePopup(win); return; }
        this._bmEnsurePopupStyles(doc);
        // Open: Zotero's open menu button fill (_toolbarbutton.scss [open="true"]); the dropdown's
        // own entries read the column from it (_bmRenderPopupTop). _bmHidePopup takes it off.
        try { if (anchorBtn && typeof anchorBtn.setAttribute === "function") anchorBtn.setAttribute("open", "true"); } catch (_e) {}
        const panel = doc.createXULElement("panel");
        panel.id = BM_POPUP_ID;
        panel.setAttribute("animate", "false");
        panel.setAttribute("noautohide", "true");          // we dismiss manually
        panel.setAttribute("consumeoutsideclicks", "false");
        panel.setAttribute("tooltip", "html-tooltip");
        const inner = wvHtmlEl(doc, "div");
        inner.id = BM_INNER_ID;
        // Right-click on empty areas (row menus stopPropagation) → Add
        // Bookmark / New Folder, Firefox-bookmarks style.
        inner.addEventListener("contextmenu", (e: any) => {
            e.preventDefault();
            this._bmEmptyContextMenu(win, e.screenX, e.screenY);
        });
        panel.appendChild(inner);
        const host = wvPopupHost(doc);
        host.appendChild(panel);
        this._bmRenderPopupList(win);
        this._bmInstallDismiss(win, panel, anchorBtn, () => fitHeight());
        try { wvDismissTooltip(doc); } catch (_e) {}
        panel.openPopup(anchorBtn, "after_start", 0, 0, false, false);
        // Firefox-bookmarks style: extend the popup vertically to fill
        // the space from below the anchor button down to ~20px above
        // the window's bottom. Computed at popup-open time (after the
        // panel is laid out so getBoundingClientRect is valid). The
        // CSS max-height: 460px stays as a fallback if the calc fails.
        const fitHeight = () => {
            try {
                const rect = panel.getBoundingClientRect();
                const winHeight = win.innerHeight
                    || (doc.documentElement && doc.documentElement.clientHeight)
                    || 800;
                const avail = winHeight - rect.top - 20;
                if (avail > 200) inner.style.maxHeight = avail + "px";
            } catch (_) {}
        };
        // Run on next tick (panel laid out), and at each window resize while
        // open (_bmInstallDismiss), which keeps it filling the space.
        win.setTimeout(fitHeight, 0);
        // First open after a restart: a referenced library may not be
        // loaded yet → blank icons. Load them, then refresh if still open.
        this._bmPreloadTargets().then(() => {
            if (doc.getElementById(BM_POPUP_ID)) this._bmRenderPopupList(win);
        }).catch(() => {});
    }

    _bmHidePopup(win?: any) {
        win = win || Zotero.getMainWindow();
        const doc = win && win.document;
        if (!doc) return;
        // Filter is transient — reset so the next open starts clean. Its own side
        // popup only: a pane's (bookmarks-pane.ts) is the pane's.
        this._bmCloseLibChipPopup(win, "popup");
        this._bmLibResetChipState();
        this._bmLibFilterText = "";
        this._bmLibSearchOpen = false;
        // Cancel any pending hover-card show timer (set by a row's mouseenter)
        // and remove a currently-shown card. Otherwise a 450ms timer queued
        // just before close could fire post-removal and reattach to doc.body.
        try { if (this._wvBmHoverTimer && win) { win.clearTimeout(this._wvBmHoverTimer); this._wvBmHoverTimer = null; } } catch (_) {}
        try { this._wvReaderHideBmHoverCard(doc); } catch (_) {}
        this._bmCloseAllFlyouts();
        this._bmRemoveDismiss(doc);
        doc.getElementById(BM_ROW_MENU_ID)?.remove();
        try { for (const b of Array.from(doc.querySelectorAll(".wv-bm-tb-button[open]")) as Element[]) b.removeAttribute("open"); } catch (_) {}
        const panel = doc.getElementById(BM_POPUP_ID);
        if (panel) {
            try { panel.hidePopup(); } catch (e) {}
            try { panel.remove(); } catch (e) {}
        }
    }

    /** The open dropdown's listeners on its window, one teardown for all. `onResize`: with one of its own on
     *  popuphidden, it stayed on the window when the panel left the document without that event. */
    _bmInstallDismiss(win: any, panel: any, anchorBtn: any, onResize: () => void) {
        const doc = win.document;
        const onKey = (e: any) => {
            if (e.key === "Escape") {
                e.preventDefault();
                this._bmHidePopup(win);
                // Row 1's menu button takes the focus back, as a menu's button does.
                try { if (anchorBtn && anchorBtn.classList && anchorBtn.classList.contains("wv-bm-tb-row1")) anchorBtn.focus(); } catch (_) {}
            }
        };
        // Presses inside the side chip-filter popup (a sibling XUL panel,
        // not a child of the bookmarks panel), a flyout or the row menu keep
        // the popup; so does its anchor button.
        const off = wvOutsideClick({
            panel, owner: this,
            isOpen: () => { try { return panel.state === "open" || panel.state === "showing"; } catch (e) { return false; } },
            keep: () => [doc.getElementById(BM_CHIP_POPUP_ID), anchorBtn],
            allow: (e: any) => !!(e.target && e.target.closest && (e.target.closest(".wv-bm-flyout") || e.target.closest("#" + BM_ROW_MENU_ID))),
            onOutside: () => { try { this._bmHidePopup(win); } catch (err) {} },
        });
        // Kept on the panel, one per window: a single record for the plugin lost the first
        // window's listeners when a second window opened its dropdown (r3-bookmarks 7).
        // In `_wvDismissOffs` as wvOutsideClick's own: destroy() runs it.
        const offs: Set<() => void> = this._wvDismissOffs || (this._wvDismissOffs = new Set());
        const offAll = () => {
            offs.delete(offAll);
            try { win.removeEventListener("keydown", onKey, true); } catch (e) {}
            try { win.removeEventListener("resize", onResize); } catch (e) {}
            off();
        };
        offs.add(offAll);
        win.addEventListener("keydown", onKey, true);
        win.addEventListener("resize", onResize);
        panel._wvBmDismissOff = offAll;
    }

    /** Take off the listeners of the dropdown of `doc`'s window. */
    _bmRemoveDismiss(doc: Document) {
        wvDismissOff(doc.getElementById(BM_POPUP_ID), "_wvBmDismissOff");
    }

    /** (Re)build the panel: action buttons + the bookmark/folder tree. */
    _bmRenderPopupList(win?: any) {
        win = win || Zotero.getMainWindow();
        const doc: any = win && win.document;
        if (!doc) return;
        const inner = doc.getElementById(BM_INNER_ID);
        if (!inner) return;
        this._bmCloseAllFlyouts();
        const caret = this._bmSearchCaret(inner);
        while (inner.firstChild) inner.firstChild.remove();
        try {
            if (typeof this._wvBmLayoutRow1Btn === "function" && this._wvBmLayoutRow1Btn()) this._bmRenderPopupTop(doc, win, inner);
        } catch (e) {}
        this._bmRenderTools(doc, win, this._bmPopupSurface(win), inner, caret);

        const sep = wvHtmlEl(doc, "div");
        sep.className = "wv-bm-sep";
        inner.appendChild(sep);

        const list = wvHtmlEl(doc, "div", "wv-bm-scroll", undefined, inner);

        this._bmRenderPopupBody(doc, win, list);
    }

    /** The dropdown's own entries in the layout "Button and Section" (bm-layout-button.ts; the
     *  plan's defaults): the pins row 1 cannot show, and Bookmark "{name}" -- what the button's
     *  library view shows, disabled with its tooltip when a bookmark points at it already -- then a
     *  separator. A pick closes the dropdown. The dropdown carries the bookmarks only: the section's
     *  locks and the Bookmarks Toolbar check live in the button's right-click menu alone (row 1's
     *  menu, left-tabs.ts _wvLtMenuFill; MJT 2026-12-10 17:36, "You are duplicating the menu
     *  options"; design skill 1.4 and 3.10). */
    _bmRenderPopupTop(doc: Document, win: Window, inner: Element) {
        const anchor = doc.querySelector(".wv-bm-tb-button[open='true']");
        const col = anchor && anchor.closest ? anchor.closest("[id^='zotero-collections-pane']") : null;
        // The pins row 1 cannot show at this width head the dropdown (left-pins.ts, Firefox's order).
        try { (this as unknown as WvPinHooks)._wvTbPinPopupRows(doc, win, inner, col); } catch (_) {}
        const row = col ? this._wvBmpShownRow(win, col) : null;
        const d = row ? this._wvBmpDescribe(win, row) : null;
        // An entry's icon: its picture, else a box CSS draws (the padlock) -- never an <img> without a
        // picture: it drew the empty square MJT saw before "Show Bookmarks Section" (citetab.11-13).
        const entry = (id: string, text: string, iconSrc: string, iconCls?: string) => {
            const r = wvHtmlEl(doc, "div", "wv-bm-row wv-bm-popup-top", undefined, inner);
            r.id = id;
            r.setAttribute("role", "menuitem");
            if (iconSrc) wvHtmlEl(doc, "img", "wv-bm-popup-ico", undefined, r).setAttribute("src", iconSrc);
            else wvHtmlEl(doc, "span", "wv-bm-popup-ico" + (iconCls ? " " + iconCls : ""), undefined, r).setAttribute("aria-hidden", "true");
            wvHtmlEl(doc, "span", "wv-bm-label", text, r);
            return r;
        };
        if (d) {
            const r = entry("wv-bm-popup-bookmark-current", wvStr("weavero-bm-popup-bookmark", { name: d.name }), d.icon);
            if (d.bookmarked) {
                r.classList.add("wv-bm-disabled");
                r.setAttribute("aria-disabled", "true");
                r.setAttribute("title", wvStr("weavero-bm-popup-bookmarked-tip", { name: d.name }));
            }
            else r.setAttribute("title", d.full);
            r.addEventListener("click", (e: MouseEvent) => {
                if (e.button !== 0 || r.classList.contains("wv-bm-disabled")) return;
                const P = wvLivePlugin();
                if (!P) return;
                try { P._bmHidePopup(win); } catch (_) {}
                Promise.resolve(P._bmBookmarkTreeRow(row)).catch(() => {});
            });
        }
        // Then a separator, when anything was drawn above it.
        if (inner.firstElementChild) {
            const sep = wvHtmlEl(doc, "div", "wv-bm-sep", undefined, inner);
            sep.setAttribute("role", "separator");
        }
    }

    /** The bookmarks' tools -- "+" (add), new folder, sort, search, the funnel -- and the
     *  search row while it is open, appended to `inner`: ONE drawing and one behaviour for the
     *  dropdown and the collections column's pane (bookmarks-pane.ts, MJT 2026-11-27: "The
     *  same bookmarks button features should be brought also to the in-pane bookmarks").
     *  `sf`: the surface they act on -- its filter state, its redraws, where the funnel's
     *  side popup opens. `caret`: where the search field's caret was when the tools drawn
     *  before had the focus there (_bmSearchCaret, taken by the caller before it empties
     *  `inner`); the new field gets the focus only then, or from the click that opens it.
     *  `opts` (the collections column's Bookmarks tab, left-tabs.ts): `row2`, the box the
     *  search row is drawn in (row 1 in `inner`, the collections toolbar; the caret is taken
     *  from `row2` then); `noAdd`, no "+" (the list's context menus add); `blurClose`, an empty
     *  field closes when it loses the focus, as Zotero's collections search does;
     *  `searchHost`, the box the magnifier and the funnel are drawn in, apart from the other
     *  tools (TRIAL (bookmarks layouts, 1.3.0-lefttabs.3): the left-pane tabs' row 1, the view
     *  switch and the search, the reader sidebar's; "+", New Folder and Sort on row 2 under it). */
    _bmRenderTools(doc: any, win: any, sf: WvBmSurface, inner: any, caret?: { start: number; end: number } | null,
        opts?: { row2?: Element | null; noAdd?: boolean; blurClose?: boolean; funnelAfter?: boolean; searchHost?: Element | null }) {
        const o = opts || {};
        const row2Host: Element = o.row2 || inner;
        // A press on a tool of either row: the field's blur that comes with it does not close
        // the row (blurClose), whose redraw would replace the node the press's click lands on.
        let pressAt = 0;
        const notePress = () => { pressAt = Date.now(); };
        // Icon-only action row: "+" (add bookmarks) and folder-with-+
        // (new folder, the same glyph as Zotero's New Collection).
        const actions = wvHtmlEl(doc, "div");
        actions.className = "wv-bm-actions";
        if (o.blurClose) actions.addEventListener("mousedown", notePress, true);
        // The magnifier and the funnel: in `actions`, or in a box of their own in `searchHost`.
        const searchActions = o.searchHost ? wvHtmlEl(doc, "div", "wv-bm-actions wv-bm-actions-search") : actions;
        if (o.blurClose && searchActions !== actions) searchActions.addEventListener("mousedown", notePress, true);
        const searchBox: Element = o.searchHost || inner;
        const mkIconBtn = (iconUrl: string, title: string, onClick: any) => {
            const b = wvHtmlEl(doc, "button", "wv-bm-iconbtn");
            b.setAttribute("title", title);
            const img = wvHtmlEl(doc, "img");
            img.setAttribute("src", iconUrl);
            img.setAttribute("width", "20");
            img.setAttribute("height", "20");
            b.appendChild(img);
            b.addEventListener("click", onClick);
            actions.appendChild(b);
            return b;
        };
        if (!o.noAdd) {
            const addBtn = mkIconBtn(BM_ADD_ICON, wvStr("weavero-bm-add-bookmarks-tip"), () => {
                this._bmShowDropdownAddMenu(win, addBtn);
            });
        }
        mkIconBtn(BM_NEW_FOLDER_ICON, wvStr("weavero-bm-new-folder-tip"), () => {
            const name = this._bmPromptName(win, wvStr("weavero-bm-prompt-new-folder"), wvStr("weavero-bm-folder-default-name"));
            if (name) this._bmAddFolder(name).then(() => sf.render());
        });

        // Sort button — same options as the reader's bookmark sections
        // (Manual / Name / Date added + direction). The popup's state is the
        // "library" pref itself; reader tabs keep their own per-tab sort and
        // only seed from this pref when they first show the pane.
        // Display-only: stored manual order is preserved. Active state
        // mirrors the reader button: accent tint + a FIELD + triangle label.
        const sortMode = this._wvReaderBmSortMode("library");
        const sortDir = this._wvReaderBmSortDir("library");
        const sortBtn = wvHtmlEl(doc, "button");
        sortBtn.className = "wv-bm-iconbtn wv-bm-lib-sortbtn"
            + (sortMode !== "manual" ? " wv-active" : "");
        sortBtn.setAttribute("title", wvStr("weavero-bm-sort-tip", { field: sortMode, dir: sortDir }));
        // Same img-with-data-URI approach as the funnel (inline SVG can
        // collapse in XUL panels); same glyph as the reader's sort button.
        const sortSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">'
            + '<path fill="context-fill" d="M2 3H14V5H2ZM2 7H10V9H2ZM2 11H6V13H2Z"/></svg>';
        const sortImg = wvHtmlEl(doc, "img");
        sortImg.setAttribute("src", "data:image/svg+xml;charset=utf-8," + encodeURIComponent(sortSvg));
        sortImg.setAttribute("width", "20");
        sortImg.setAttribute("height", "20");
        sortBtn.appendChild(sortImg);
        if (sortMode !== "manual") {
            wvHtmlEl(doc, "span", "wv-bm-sortlabel", wvStr("weavero-bm-sort-short", { field: sortMode }), sortBtn);
            // The triangle is a DIRECT direction toggle (separate from the
            // menu-opening rest of the button) -- same split affordance as
            // the reader sections' sort button.
            const dirEl = wvHtmlEl(doc, "span", "wv-bm-sortdir", sortDir === "asc" ? "▲" : "▼");
            dirEl.setAttribute("title", wvStr("weavero-bm-sort-reverse"));
            dirEl.addEventListener("click", (e: any) => {
                e.stopPropagation();
                this._bmApplyLibrarySort(win, undefined, sortDir === "asc" ? "desc" : "asc", sf);
            });
            sortBtn.appendChild(dirEl);
        }
        sortBtn.addEventListener("click", () => this._bmShowSortMenu(win, sortBtn, sf));
        actions.appendChild(sortBtn);

        // The funnel: opens the chip popup beside the list. Weavero's funnel as an HTML button
        // (lib/funnel.ts): Zotero's 16-px funnel with the amber stem at 16 px and Zotero's 8-px
        // arrow, both <img> (an inline SVG can collapse in a XUL panel), themed by the tools'
        // image rule through context-fill. The arrow keeps `wv-bm-funnel-chev`: the surfaces
        // find the funnel by it (WvBmSurface.funnel).
        const filterBtn = wvHtmlEl(doc, "button", "wv-bm-iconbtn wv-bm-funnelbtn");
        filterBtn.setAttribute("title", wvStr("weavero-bm-filter-tip"));
        const funnelParts = wvFunnelHtmlParts(doc);
        funnelParts.arrow.classList.add("wv-bm-funnel-chev");
        filterBtn.appendChild(funnelParts.icon);
        filterBtn.appendChild(funnelParts.arrow);
        filterBtn.addEventListener("click", () => {
            const open = this._bmChipOpen(sf);
            if (open) {
                this._bmCloseLibChipPopup(win);
                sf.fs.chips = null;
                sf.refresh();
            } else {
                this._bmOpenLibChipPopup(win, filterBtn, sf);
            }
            this._bmSyncToolMarks(sf);
        });
        // The magnifier: toggles the search row under the tools. Zotero's 20-px drawing, the
        // one its collections toolbar shows (_toolbarbutton.scss, svgicon-menu "magnifier" 20)
        // -- not the 16-px file stretched to 20, which reads heavier beside it (until
        // 1.3.0-dev.118). Themed by the tools' image rule through context-fill.
        const searchBtn = wvHtmlEl(doc, "button");
        searchBtn.className = "wv-bm-iconbtn wv-bm-searchbtn";
        searchBtn.setAttribute("title", wvStr("weavero-bm-search-tip"));
        const searchImg = wvHtmlEl(doc, "img");
        searchImg.setAttribute("src", "chrome://zotero/skin/20/universal/magnifier.svg");
        searchImg.setAttribute("width", "20");
        searchImg.setAttribute("height", "20");
        searchBtn.appendChild(searchImg);
        // ONE magnifier, the funnel in the field (MJT 2026-12-01). The search row exists while
        // the search is open (or holds a text); the ONE funnel of a draw ends it. Without the
        // row the funnel goes right before the magnifier, put away (`wv-bm-funnel-off`,
        // _bmSyncToolMarks) unless a chip is on or its popup is open: a lit funnel is never
        // hidden. The magnifier is the last tool of the row in every state and never moves.
        const rowOpen = !!(sf.fs.searchOpen || sf.fs.text);
        // Closing takes the text with it, and this surface's chip popup (its funnel changes
        // rows). The chips stay: the funnel comes up, lit.
        const closeRow = () => {
            sf.fs.searchOpen = false;
            sf.fs.text = "";
            this._bmCloseLibChipPopup(win, sf.kind);
            sf.render();
        };
        searchBtn.addEventListener("click", () => {
            if (sf.fs.searchOpen || sf.fs.text) {
                closeRow();
                return;
            }
            sf.fs.searchOpen = true;
            sf.render();
            // The click that opens the row puts the caret in its field (drawn by the render
            // above, in the same box); no other draw focuses it unasked.
            try { const f = row2Host.querySelector<HTMLElement>(".wv-bm-search-input"); if (f) f.focus(); } catch (_) {}
        });
        // `funnelAfter` (the collections column's Bookmarks tab, left-tabs.ts): Weavero's order,
        // the reader toolbar's -- the magnifier, then the funnel with its ▾ right of it, both on
        // row 1 in every state, the search row holding the field only (MJT 2026-12-05: "The
        // Weavero design puts the funnel on the right side of the search icon. Follow this also
        // for the bookmarks"). TRIAL for the bookmarks layouts (1.3.0-lefttabs.2).
        if (o.funnelAfter) {
            filterBtn.classList.add("wv-bm-funnel-always");
            searchActions.appendChild(searchBtn);
            searchActions.appendChild(filterBtn);
        }
        else {
            if (!rowOpen) searchActions.appendChild(filterBtn);
            searchActions.appendChild(searchBtn);
        }
        inner.appendChild(actions);
        if (o.searchHost && searchActions !== actions) o.searchHost.appendChild(searchActions);

        // The search row: the field (its input and the clear button laid over its end), then
        // the funnel. Live-filters labels; composes with the chip filter (both must match).
        // A refresh only rebuilds the list, so the input keeps focus and caret on every
        // keystroke.
        if (rowOpen) {
            const searchRow = wvHtmlEl(doc, "div", "wv-bm-search");
            const searchField = wvHtmlEl(doc, "div", "wv-bm-search-field", undefined, searchRow);
            const searchInput: any = wvHtmlEl(doc, "input", "wv-bm-search-input");
            searchInput.setAttribute("type", "text");
            searchInput.setAttribute("placeholder", wvStr("weavero-bm-search-placeholder"));
            searchInput.value = sf.fs.text || "";
            // Clear ("x") button -- same grey-circle-white-x as the reader
            // search boxes and the native annotation search; visible only
            // while there's a query. Clears + keeps the field open/focused.
            const clearBtn: any = wvHtmlEl(doc, "button", "wv-bm-search-clear");
            clearBtn.setAttribute("type", "button");
            clearBtn.setAttribute("title", wvStr("weavero-common-clear-search"));
            clearBtn.setAttribute("aria-label", wvStr("weavero-common-clear-search"));
            clearBtn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 14 14"><circle cx="7" cy="7" r="7" fill="#808080"/><line x1="4" y1="4" x2="10" y2="10" stroke-width="1.5" stroke="#fff"/><line x1="10" y1="4" x2="4" y2="10" stroke-width="1.5" stroke="#fff"/></svg>';
            const syncClear = () => { clearBtn.classList.toggle("wv-visible", !!String(searchInput.value || "")); };
            clearBtn.addEventListener("click", (e: any) => {
                e.preventDefault(); e.stopPropagation();
                searchInput.value = "";
                sf.fs.text = "";
                syncClear();
                sf.refresh();
                try { searchInput.focus(); } catch (_) {}
            });
            searchInput.addEventListener("input", () => {
                sf.fs.text = searchInput.value;
                syncClear();
                sf.refresh();
            });
            // Escape: the text first, then the row, the focus going to the magnifier that
            // opens it again -- as the reader's Bookmarks tab and the item pane's list filter
            // close on Escape (an empty field ignored it until 1.3.0-dev.118). The pane's
            // only: in the dropdown the window's capture listener (_bmInstallDismiss) closes
            // the whole dropdown before this one hears the key.
            searchInput.addEventListener("keydown", (e: any) => {
                if (e.key !== "Escape") return;
                e.stopPropagation();
                if (searchInput.value) {
                    searchInput.value = "";
                    sf.fs.text = "";
                    syncClear();
                    sf.refresh();
                    return;
                }
                e.preventDefault();
                closeRow();
                try { const b = searchBox.querySelector<HTMLElement>(".wv-bm-searchbtn"); if (b) b.focus(); } catch (_) {}
            });
            searchField.appendChild(searchInput);
            searchField.appendChild(clearBtn);
            if (!o.funnelAfter) searchRow.appendChild(filterBtn);
            syncClear();
            row2Host.appendChild(searchRow);
            if (o.blurClose) {
                searchRow.addEventListener("mousedown", notePress, true);
                // PROVISIONAL (open point 3 of the plan's "Open since 2 Dec" list, MJT has not
                // answered): an EMPTY field closes on blur, as Zotero's collections search
                // (libraryView.js handleCollectionSearchBlur) -- except when the window lost the
                // focus (Zotero keeps its box then too), while the funnel's popup is open (a
                // chip chosen with the field open), or for the blur of a press on a tool of
                // either row (the magnifier's own click closes the row; another tool keeps it).
                searchInput.addEventListener("blur", () => {
                    try {
                        if (searchInput.value || !(sf.fs.searchOpen || sf.fs.text)) return;
                        if (!doc.hasFocus() || this._bmChipOpen(sf)) return;
                        if (Date.now() - pressAt < 400) return;
                        closeRow();
                    } catch (_) {}
                });
            }
            // The caret back where this redraw found it. Never a focus nobody asked for: every
            // draw of the tools used to take the focus into the field, from wherever it was.
            if (caret) { try { searchInput.focus(); searchInput.setSelectionRange(caret.start, caret.end); } catch (_) {} }
        }
        this._bmSyncToolMarks(sf);
    }

    /** Render just the scrollable list (folders/items or filtered flat list)
     *  into the existing container — preserves the search input's focus
     *  and caret while the user types. Called from the live `input` event;
     *  full re-render via `_bmRenderPopupList` only when the filter UI
     *  itself toggles. */
    _bmRefreshPopupList(win?: any) {
        win = win || Zotero.getMainWindow();
        const doc: any = win && win.document;
        if (!doc) return;
        const inner = doc.getElementById(BM_INNER_ID);
        if (!inner) return;
        const list = inner.querySelector(".wv-bm-scroll");
        if (!list) return;
        this._bmCloseAllFlyouts();
        this._bmRenderPopupBody(doc, win, list);
    }

    /** Populate the bookmark list container — branches by whether any
     *  filter (text or chip) is active. Inactive → normal one-level
     *  tree (folders open as cascading flyouts). Active → walk the
     *  entire tree and show matching item rows as a flat list. When
     *  both text and chip filters are active, BOTH must match. */
    _bmRenderPopupBody(doc: any, win: any, list: any) {
        while (list.firstChild) list.firstChild.remove();
        const v = this._bmListView(this._bmPopupFs());
        // The store not read yet: blank, never "No bookmarks yet" (_bmListView).
        if (v.kind === "loading") return;
        if (v.kind === "empty") {
            const empty = wvHtmlEl(doc, "div");
            empty.className = "wv-bm-empty";
            empty.textContent = wvStr("weavero-bm-empty-library");
            list.appendChild(empty);
            return;
        }
        if (v.kind === "none") {
            const empty = wvHtmlEl(doc, "div");
            empty.className = "wv-bm-search-empty";
            empty.textContent = v.message;
            list.appendChild(empty);
            return;
        }
        if (v.kind === "flat") {
            for (const n of v.nodes) this._bmRenderItemRow(doc, win, list, n, 0);
            return;
        }
        this._bmRenderInto(doc, win, list, v.nodes, 0);
    }

    /** What a bookmarks list shows -- the dropdown's and the pane's (bookmarks-pane.ts): the
     *  store's tree in the display sort (the shared "library" pref; a sort flattens the
     *  folders, the stored manual order untouched), or, with a search or filter chips on,
     *  the bookmarks matching BOTH, flat. `fs`: the surface's filter state. */
    _bmListView(fs: any): { kind: "loading" | "empty" | "none" | "flat" | "tree"; nodes: any[]; message: string } {
        // "Not loaded" is not "empty": before the store's first read the lists draw nothing (a
        // "No bookmarks yet" flashed after each install, MJT 2026-12-05); _bmInit's promise is
        // cached, so this asks for no second read, and its end redraws the panes.
        if (!this._bmDoc) { try { void this._bmInit(); } catch (e) {} return { kind: "loading", nodes: [], message: "" }; }
        const root = this._bmGetAll();
        if (!root.length) return { kind: "empty", nodes: [], message: "" };
        const sortMode = this._wvReaderBmSortMode("library");
        const displayRoot = sortMode === "manual" ? root
            : this._wvBmSortNodesForDisplay(null, root, sortMode, this._wvReaderBmSortDir("library"));
        const q = String((fs && fs.text) || "").trim().toLowerCase();
        const chipsOn = this._bmChipsOnOf(fs);
        if (q || chipsOn) {
            const st = chipsOn ? this._bmChipBagOf(fs) : null;
            const out: any[] = [];
            const walk = (arr: any[]) => {
                for (const n of (arr || [])) {
                    if (!n) continue;
                    if (n.type === "folder") { walk(n.children || []); continue; }
                    if (q) {
                        const t = String(this._bmShownLabel(n) || n.label || "").toLowerCase();
                        if (t.indexOf(q) < 0) continue;
                    }
                    if (st && !this._wvBmNodeMatchesChips(n, st)) continue;
                    out.push(n);
                }
            };
            walk(displayRoot);
            if (!out.length) {
                return { kind: "none", nodes: [], message: q
                    ? wvStr("weavero-bm-search-no-match", { query: (fs && fs.text) || "" })
                    : wvStr("weavero-bm-filter-no-match") };
            }
            return { kind: "flat", nodes: out, message: "" };
        }
        return { kind: "tree", nodes: displayRoot, message: "" };
    }

    /** Render ONE level of entries into a container. Children of folders
     *  are NOT shown here — they appear in a hover/click flyout. `level`
     *  is the depth of this container (main list = 0). */
    _bmRenderInto(doc: any, win: any, container: any, nodes: any[], level: number) {
        for (const bm of nodes) {
            if (bm.type === "folder") this._bmRenderFolderRow(doc, win, container, bm, level);
            else this._bmRenderItemRow(doc, win, container, bm, level);
        }
    }

    // ---- Cascading flyout submenus (Firefox-style) ------------------------

    _bmCancelOpenTimer() {
        if (this._bmOpenTimer) {
            try { Zotero.getMainWindow().clearTimeout(this._bmOpenTimer); } catch (e) {}
            this._bmOpenTimer = null;
        }
    }

    _bmCancelCloseTimer() {
        if (this._bmCloseTimer) {
            try { Zotero.getMainWindow().clearTimeout(this._bmCloseTimer); } catch (e) {}
            this._bmCloseTimer = null;
        }
    }

    /** Close flyouts whose depth >= `depth`. */
    _bmCloseFlyoutsFrom(depth: number) {
        const st = this._bmFlyoutStack || [];
        while (st.length && st[st.length - 1].depth >= depth) {
            const f = st.pop();
            try { f.panel.hidePopup(); } catch (e) {}
            try { f.panel.remove(); } catch (e) {}
        }
    }

    _bmCloseAllFlyouts() {
        this._bmCancelOpenTimer();
        this._bmCancelCloseTimer();
        this._bmCloseFlyoutsFrom(0);
        this._bmFlyoutStack = [];
    }

    _bmScheduleOpenFlyout(win: any, rowEl: any, folder: any, depth: number) {
        this._bmCancelOpenTimer();
        this._bmOpenTimer = win.setTimeout(
            () => this._bmOpenFlyout(win, rowEl, folder, depth), 220);
    }

    _bmScheduleCloseFlyouts(depth: number) {
        this._bmCancelCloseTimer();
        const win = Zotero.getMainWindow();
        this._bmCloseTimer = win.setTimeout(() => this._bmCloseFlyoutsFrom(depth), 320);
    }

    /** Open a folder's children as a flyout sub-panel to the right of its
     *  row. Each flyout is its own XUL <panel> (so it's not clipped and
     *  layers above), chained by depth. */
    _bmOpenFlyout(win: any, rowEl: any, folder: any, depth: number) {
        try {
            this._bmCancelCloseTimer();
            this._bmCloseFlyoutsFrom(depth);
            const kids = (folder && Array.isArray(folder.children)) ? folder.children : [];
            const doc: any = win.document;
            const panel = doc.createXULElement("panel");
            panel.id = "wv-bm-flyout-" + depth;
            panel.className = "wv-bm-flyout";
            panel.setAttribute("animate", "false");
            panel.setAttribute("noautohide", "true");
            panel.setAttribute("consumeoutsideclicks", "false");
            panel.setAttribute("tooltip", "html-tooltip");
            const finner = wvHtmlEl(doc, "div", "wv-bm-flyout-inner", undefined, panel);
            if (kids.length) {
                this._bmRenderInto(doc, win, finner, kids, depth);
            } else {
                const empty = wvHtmlEl(doc, "div");
                empty.className = "wv-bm-empty";
                empty.textContent = wvStr("weavero-bm-folder-empty");
                finner.appendChild(empty);
            }
            panel.addEventListener("mouseenter", () => this._bmCancelCloseTimer());
            panel.addEventListener("mouseleave", () => this._bmScheduleCloseFlyouts(depth));
            const host = wvPopupHost(doc);
            host.appendChild(panel);
            this._bmFlyoutStack = this._bmFlyoutStack || [];
            this._bmFlyoutStack.push({ panel, depth, folderId: folder.id });
            // To the right of the row, top-aligned.
            try { wvDismissTooltip(doc); } catch (_e) {}
            panel.openPopup(rowEl, "end_before", 0, 0, false, false);
        } catch (e) {
            Zotero.debug("[Weavero] _bmOpenFlyout err: " + e);
        }
    }

    /** Hover wiring shared by folder rows at any level. */
    _bmAttachFolderHover(win: any, row: any, bm: any, level: number) {
        const childDepth = level + 1;
        row.addEventListener("mouseenter", () => {
            this._bmCancelCloseTimer();
            const open = (this._bmFlyoutStack || []).some(
                (f: any) => f.depth === childDepth && f.folderId === bm.id);
            if (!open) {
                this._bmCloseFlyoutsFrom(childDepth);
                this._bmScheduleOpenFlyout(win, row, bm, childDepth);
            }
        });
        row.addEventListener("mouseleave", () => {
            this._bmCancelOpenTimer();
            this._bmScheduleCloseFlyouts(childDepth);
        });
    }

    /** Shared drag-and-drop wiring. Item rows get before/after zones;
     *  folder rows additionally get a middle "into" zone. */
    _bmAttachDragHandlers(_doc: any, win: any, row: any, bm: any, isFolder: boolean) {
        row.setAttribute("draggable", "true");
        const clearDrop = () => row.classList.remove(
            "wv-bm-dragover", "wv-bm-dragover-bottom", "wv-bm-dragover-into");
        const computeMode = (e: any) => {
            const r = row.getBoundingClientRect();
            const y = e.clientY - r.top;
            if (isFolder) {
                if (y < r.height * 0.25) return "before";
                if (y > r.height * 0.75) return "after";
                return "into";
            }
            return (y > r.height / 2) ? "after" : "before";
        };
        row.addEventListener("dragstart", (e: any) => {
            try {
                e.dataTransfer.setData("text/plain", bm.id);
                e.dataTransfer.effectAllowed = "move";
            } catch (_) {}
            row.classList.add("wv-bm-dragging");
        });
        row.addEventListener("dragend", () => row.classList.remove("wv-bm-dragging"));
        row.addEventListener("dragover", (e: any) => {
            // Reordering only makes sense in manual order -- while a display
            // sort is active a drop position would be a lie (same rule as the
            // reader's bookmark sections).
            if (this._wvReaderBmSortMode("library") !== "manual") return;
            e.preventDefault();
            try { e.dataTransfer.dropEffect = "move"; } catch (_) {}
            const mode = computeMode(e);
            clearDrop();
            if (mode === "before") row.classList.add("wv-bm-dragover");
            else if (mode === "after") row.classList.add("wv-bm-dragover-bottom");
            else row.classList.add("wv-bm-dragover-into");
        });
        row.addEventListener("dragleave", clearDrop);
        row.addEventListener("drop", (e: any) => {
            if (this._wvReaderBmSortMode("library") !== "manual") return;
            e.preventDefault();
            clearDrop();
            let draggedId = "";
            try { draggedId = e.dataTransfer.getData("text/plain"); } catch (_) {}
            if (draggedId && draggedId !== bm.id) {
                const mode = computeMode(e);
                this._bmMove(draggedId, bm.id, mode)
                    .then(() => this._bmRenderPopupList(win));
            }
        });
    }

    /** A bookmark row's drawing: its icon (the target's), its label (link colour, the "in
     *  <file>" suffix, the tooltip with the comment) and, for a target that is gone, the ⚠
     *  badge. ONE drawing for the dropdown's rows and the collections column's pane
     *  (bookmarks-pane.ts); the caller places them and wires the events. */
    _bmRowParts(doc: any, win: any, bm: any): { icon: any; label: any; labelText: string; missing: boolean; badge: any } {
        const ic = this._bmIconInfo(bm, win);
        const icon = wvHtmlEl(doc, "img");
        icon.setAttribute("src", ic.image);
        icon.setAttribute("width", "16");
        icon.setAttribute("height", "16");
        icon.style.flex = "0 0 auto";
        // An annotation's colour: a hex colour, as the fill property.
        wvSetIconFill(icon, ic.fill);
        icon.addEventListener("error", () => {
            try {
                if (icon.getAttribute("src") !== BM_FALLBACK_DATA_URI) {
                    icon.setAttribute("src", BM_FALLBACK_DATA_URI);
                }
            } catch (e) {}
        });

        const label = wvHtmlEl(doc, "div");
        label.className = "wv-bm-label";
        // URL bookmarks inherit the same scheme-coloured link palette
        // Weavero uses in notes / reader / item pane.
        if (bm.type === "url") {
            const cls = this._urlLinkClass(String(bm.url || ""));
            if (cls) label.classList.add(cls);
        }
        const live = this._bmShownLabel(bm);
        const labelText = live != null ? live : (bm.label || bm.itemKey || bm.collectionKey);
        label.textContent = labelText;
        // In-doc location bookmarks (`position`/`page`/`text`) in the
        // library store get an inline "— in <attachment>" suffix so the
        // row reads as "spot — in <doc>" without breaking row rhythm.
        const parentTitle = this._bmParentAttachmentTitle(bm);
        if (parentTitle) {
            wvHtmlEl(doc, "span", "wv-bm-sublabel", wvStr("weavero-bm-sublabel-in", { title: parentTitle }), label);
            label.setAttribute("title", wvStr("weavero-bm-row-in-tip", { label: labelText, title: parentTitle }));
        } else {
            label.setAttribute("title", labelText);
        }
        // Surface the bookmark's comment in the row tooltip — the annotation's
        // comment for annotation bookmarks, else the bookmark's own comment
        // (both edited via right-click → Edit Bookmark…).
        try {
            let cmt = this._bmAnnotationCommentSync(bm);
            if (!cmt && bm.comment) cmt = String(bm.comment).trim() || null;
            if (cmt) {
                label.setAttribute("title", (label.getAttribute("title") || labelText) + "\n\n" + cmt);
            }
        } catch (_) {}

        // Orphan bookmark — its Zotero target was deleted/purged: a ⚠ badge,
        // the row marked by the caller (dim + strikethrough via CSS); clicking
        // flashes instead of silently no-opping. Remove via the right-click menu.
        const missing = this._bmTargetMissing(bm);
        let badge: any = null;
        if (missing) {
            badge = wvHtmlEl(doc, "span", "wv-bm-missing-badge", "⚠");
            badge.setAttribute("title", wvStr("weavero-bm-missing-tip-library"));
            label.setAttribute("title", wvStr("weavero-bm-missing-suffix", { text: label.getAttribute("title") || labelText }));
        }
        // A session bookmark while sessions are off: dimmed, says why, does nothing on
        // click; the current session's: says so (its row carries the "you are here" bar).
        const sessState = this._wvSessBmState(bm);
        if (sessState === "off") {
            icon.classList.add("wv-bm-session-off");
            label.classList.add("wv-bm-session-off");
            label.setAttribute("title", labelText + "\n" + wvStr("weavero-bm-session-off-tip"));
        }
        else if (sessState === "current") label.setAttribute("title", labelText + "\n" + wvStr("weavero-bm-session-current-tip"));
        return { icon, label, labelText, missing, badge };
    }

    _bmRenderItemRow(doc: any, win: any, container: any, bm: any, _level: number) {
        const row = wvHtmlEl(doc, "div");
        row.className = "wv-bm-row";
        const { icon, label, missing, badge } = this._bmRowParts(doc, win, bm);
        row.appendChild(icon);
        row.appendChild(label);
        if (missing) {
            row.classList.add("wv-bm-missing");
            row.appendChild(badge);
        }

        // Hovering a non-folder cancels any pending sibling-folder open.
        row.addEventListener("mouseenter", () => this._bmCancelOpenTimer());
        // Rich hover card (same look as the reader bookmarks pane). Show on
        // delay; cancel if the cursor leaves before the timer fires.
        // MJT 2026-12-07 "Only on a real mouse move": armed by the first real move, not by an enter (lib/hover.ts).
        wvOnRealHover(row, () => {
            try { if (this._wvBmHoverHideTimer && win) win.clearTimeout(this._wvBmHoverHideTimer); this._wvBmHoverHideTimer = null; } catch (_) {}
            try { if (this._wvBmHoverTimer && win) win.clearTimeout(this._wvBmHoverTimer); } catch (_) {}
            this._wvBmHoverTimer = win.setTimeout(() => {
                this._wvBmHoverTimer = null;
                try { this._wvReaderShowBmHoverCard(null, doc, row, bm); } catch (_) {}
            }, 450);
        });
        row.addEventListener("mouseleave", () => {
            try { if (this._wvBmHoverTimer && win) { win.clearTimeout(this._wvBmHoverTimer); this._wvBmHoverTimer = null; } } catch (_) {}
            try { this._wvReaderScheduleHideBmHoverCard(doc); } catch (_) {}
        });
        row.addEventListener("click", (e: any) => {
            // Orphan target → flash the row as feedback, keep the popup open.
            if (missing) { this._bmFlashMissingRow(row); return; }
            this._bmActivateBookmark(bm, e, win);
            this._bmHidePopup(win);
        });
        // The middle button: a tab in the background (open-where.ts); its
        // press starts no autoscroll.
        row.addEventListener("mousedown", (e: any) => { if (e.button === 1) e.preventDefault(); });
        row.addEventListener("auxclick", (e: any) => {
            if (e.button !== 1) return;
            e.preventDefault(); e.stopPropagation();
            if (missing) { this._bmFlashMissingRow(row); return; }
            this._bmActivateBookmark(bm, e, win);
            this._bmHidePopup(win);
        });
        row.addEventListener("contextmenu", (e: any) => {
            e.preventDefault();
            e.stopPropagation();
            // Right-click dismisses the hover card immediately (re-hover
            // re-shows it after the standard delay).
            try { if (this._wvBmHoverTimer && win) { win.clearTimeout(this._wvBmHoverTimer); this._wvBmHoverTimer = null; } } catch (_) {}
            try { this._wvReaderHideBmHoverCard(doc); } catch (_) {}
            this._bmRowContextMenu(win, bm, e.screenX, e.screenY);
        });
        this._bmAttachDragHandlers(doc, win, row, bm, false);
        container.appendChild(row);
    }

    /** A folder row's icon and name: one drawing for the dropdown and the pane
     *  (bookmarks-pane.ts), as _bmRowParts. */
    _bmFolderParts(doc: any, bm: any): { icon: any; label: any } {
        const icon = wvHtmlEl(doc, "img");
        icon.setAttribute("src", BM_FOLDER_ICON);
        icon.setAttribute("width", "16");
        icon.setAttribute("height", "16");
        icon.setAttribute("style",
            "flex:0 0 auto;-moz-context-properties:fill;fill:currentColor;");
        const label = wvHtmlEl(doc, "div");
        label.className = "wv-bm-label";
        label.textContent = bm.name || wvStr("weavero-bm-folder-unnamed");
        label.setAttribute("title", label.textContent);
        return { icon, label };
    }

    _bmRenderFolderRow(doc: any, win: any, container: any, bm: any, level: number) {
        const row = wvHtmlEl(doc, "div");
        row.className = "wv-bm-row wv-bm-folder";
        const { icon: folderIcon, label } = this._bmFolderParts(doc, bm);

        // Right-side chevron, Firefox-style (the flyout opens on hover/click).
        // Built with createElementNS — innerHTML doesn't auto-set the SVG
        // namespace in this XHTML/XUL context so a raw <svg> string wouldn't
        // render. 12px SVG, same shape as RP_CHEV_RIGHT, themed via
        // currentColor so it tracks the row's text colour.
        const arrow = wvHtmlEl(doc, "span");
        arrow.className = "wv-bm-arrow";
        const arrowSvg = wvSvgEl(doc, "svg", { viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", "stroke-width": "1.5", "stroke-linecap": "round", "stroke-linejoin": "round" });
        wvSvgEl(doc, "path", { d: "M6 4l4 4-4 4" }, arrowSvg);
        arrow.appendChild(arrowSvg);

        row.appendChild(folderIcon);
        row.appendChild(label);
        row.appendChild(arrow);

        row.addEventListener("click", () => {
            this._bmCancelOpenTimer();
            this._bmCancelCloseTimer();
            this._bmOpenFlyout(win, row, bm, level + 1);
        });
        row.addEventListener("contextmenu", (e: any) => {
            e.preventDefault();
            e.stopPropagation();
            this._bmFolderContextMenu(win, bm, e.screenX, e.screenY);
        });
        this._bmAttachFolderHover(win, row, bm, level);
        this._bmAttachDragHandlers(doc, win, row, bm, true);
        container.appendChild(row);
    }

    /** The dropdown toolbar's "+" button opens this 2-item menu (anchored under
     *  the button): "Pick item from library…" (the item picker) and "Add Link…"
     *  (a URL/zotero-link bookmark). Mirrors the reader sidebar's + menu — and
     *  the same two entries the right-click "Add Bookmark" submenu offers. */
    _bmShowDropdownAddMenu(win: any, anchorBtn: any) {
        try {
            const doc: any = win.document;
            doc.getElementById(BM_ROW_MENU_ID)?.remove();
            const menu = doc.createXULElement("menupopup");
            menu.id = BM_ROW_MENU_ID;
            const add = (l10nID: string, fn: any, image?: string) => {
                const mi = doc.createXULElement("menuitem");
                wvL10n(mi, l10nID);
                if (image) { mi.classList.add("menuitem-iconic"); wvMenuImage(mi, image); }
                mi.addEventListener("command", fn);
                menu.appendChild(mi);
            };
            add("weavero-menu-bm-pick-item", () => { this._bmHidePopup(win); this._bmAddBookmarksDialog(); }, BM_MENU_BOOKMARK_ICON);
            add("weavero-menu-bm-add-link", () => { this._bmHidePopup(win); this._bmAddLinkDialog(win); }, BM_MENU_LINK_ICON);
            // Bookmark Session ▸ (session-bookmarks.ts; MJT Q2, 2026-12-06).
            this._wvSessBmPickerAppend(doc, menu, () => this._bmHidePopup(win));
            const host = wvPopupHost(doc);
            host.appendChild(menu);
            // Not {once}: the Bookmark Session submenu's popuphidden BUBBLES here
            // (issue #8 family; test/menu-bubble-guard.spec.js).
            menu.addEventListener("popuphidden",
                (ev: Event) => { try { if (ev.target === menu) menu.remove(); } catch (e) {} });
            try { wvDismissTooltip(doc); } catch (_e) {}
            menu.openPopup(anchorBtn, "after_start", 0, 0, false, false);
        } catch (e) {
            Zotero.debug("[Weavero] _bmShowDropdownAddMenu err: " + e);
        }
    }

    /** Set the popup's library sort and re-render it — used by both the
     *  popup's sort menu and its direction-toggle triangle. Open reader tabs
     *  are deliberately untouched: sort is per-tab there (their Global
     *  sections own their state); the pref written here only seeds tabs that
     *  haven't shown their bookmarks pane yet. */
    _bmApplyLibrarySort(win: any, field?: string, dir?: "asc" | "desc", sf?: WvBmSurface) {
        this._wvReaderSetBmSort("library", field, dir);
        if (sf) sf.render();
        else this._bmRenderPopupList(win);
        // One pref for the dropdown and the panes: every pane follows (bookmarks-pane.ts).
        try { if (typeof this._wvBmpRefreshAll === "function") this._wvBmpRefreshAll(); } catch (_) {}
    }

    /** Sort menu for the library popup — same field/direction layout as the
     *  reader sections' sort menu (no Location: library bookmarks have no
     *  in-document position). Acts on the "library" pref (the popup's own
     *  state; reader tabs are per-tab and unaffected). */
    _bmShowSortMenu(win: any, anchorBtn: any, sf?: WvBmSurface) {
        try {
            const doc: any = win.document;
            doc.getElementById(BM_ROW_MENU_ID)?.remove();
            const menu = doc.createXULElement("menupopup");
            menu.id = BM_ROW_MENU_ID;
            const curField = this._wvReaderBmSortMode("library");
            const curDir = this._wvReaderBmSortDir("library");
            const apply = (field?: string, dir?: "asc" | "desc") => this._bmApplyLibrarySort(win, field, dir, sf);
            const add = (l10nID: string, checked: boolean, fn: any, disabled?: boolean) => {
                const mi = doc.createXULElement("menuitem");
                wvL10n(mi, l10nID);
                mi.setAttribute("type", "radio");
                wvSetBoolAttr(mi, "checked", !!checked);
                wvSetBoolAttr(mi, "disabled", !!disabled);
                mi.addEventListener("command", fn);
                menu.appendChild(mi);
            };
            add("weavero-menu-bm-sort-manual", curField === "manual", () => apply("manual"));
            add("weavero-menu-bm-sort-name", curField === "alpha", () => apply("alpha"));
            add("weavero-menu-bm-sort-date", curField === "date", () => apply("date"));
            menu.appendChild(doc.createXULElement("menuseparator"));
            const manual = curField === "manual";
            add("weavero-menu-bm-sort-ascending", !manual && curDir === "asc", () => apply(undefined, "asc"), manual);
            add("weavero-menu-bm-sort-descending", !manual && curDir === "desc", () => apply(undefined, "desc"), manual);
            const host = wvPopupHost(doc);
            host.appendChild(menu);
            menu.addEventListener("popuphidden",
                () => { try { menu.remove(); } catch (e) {} }, { once: true });
            try { wvDismissTooltip(doc); } catch (_e) {}
            menu.openPopup(anchorBtn, "after_start", 0, 0, false, false);
        } catch (e) {
            Zotero.debug("[Weavero] _bmShowSortMenu err: " + e);
        }
    }

    /** Append an "Add Bookmark ▸" submenu (a XUL <menu>) to a context menu,
     *  with "Pick item from library…" and "Add Link…" children. Adding a link
     *  *is* adding a bookmark, so the two live together under one parent rather
     *  than as siblings of each other. Shared by the row / folder / empty menus. */
    _bmAppendAddBookmarkSubmenu(doc: any, menu: any, win: any) {
        const parent = doc.createXULElement("menu");
        wvL10n(parent, "weavero-menu-bm-add-bookmark");
        parent.classList.add("menu-iconic");
        wvMenuImage(parent, BM_MENU_ADD_ICON);
        const popup = doc.createXULElement("menupopup");
        const mk = (l10nID: string, fn: any, image: string) => { wvMenuItem(doc, { l10n: { id: l10nID }, image, onCommand: fn }, popup); };
        mk("weavero-menu-bm-pick-item", () => { this._bmHidePopup(win); this._bmAddBookmarksDialog(); }, BM_MENU_BOOKMARK_ICON);
        mk("weavero-menu-bm-add-link", () => { this._bmHidePopup(win); this._bmAddLinkDialog(win); }, BM_MENU_LINK_ICON);
        this._wvSessBmPickerAppend(doc, popup, () => this._bmHidePopup(win));
        parent.appendChild(popup);
        menu.appendChild(parent);
    }

    /** Right-click menu for a bookmark row. */
    async _bmRowContextMenu(win: any, bm: any, screenX: number, screenY: number) {
        try {
            const doc: any = win.document;
            doc.getElementById(BM_ROW_MENU_ID)?.remove();
            const menu = doc.createXULElement("menupopup");
            menu.id = BM_ROW_MENU_ID;
            // `what`: a weavero.ftl id, { id, args }, or { zotero } -- Zotero's own text.
            const add = (what: any, fn: any, image?: string) => {
                const mi = doc.createXULElement("menuitem");
                const w = typeof what === "string" ? { id: what } : what;
                if (w.zotero) wvZoteroLabel(mi, w.zotero);
                else wvL10n(mi, w.id, w.args);
                if (image) {
                    mi.classList.add("menuitem-iconic");
                    wvMenuImage(mi, image);
                }
                if (fn) mi.addEventListener("command", fn);
                menu.appendChild(mi);
                return mi;
            };
            // A default of the Bookmarks Toolbar (left-pins.ts): its section's Go to / Show Only / Show All
            // first, as row 1's menu gives them (MJT 2026-12-07 ~14:50, Q1 "A: default pins").
            if (bm && bm.jump) {
                try { (this as unknown as WvPinHooks)._wvTbPinJumpEntries(win, menu, bm); } catch (e) {}
            }
            // A session bookmark: "Switch to This Session" (not on the current one, an
            // orphan, or with sessions off), no Open in Tab / Window, no Show in Library.
            const isSess = !!bm && bm.type === "session";
            if (isSess && this._wvSessBmState(bm) === "other") {
                add("weavero-menu-session-switch", () => {
                    this._bmHidePopup(win);
                    this._wvTabSessionSwitchFromBookmark(win, bm, null);
                }, this._wvSessBmIcon());
            }
            const target = isSess ? null : await this._bmResolveOpenTarget(bm);
            if (target) {
                const attIcon = wvItemIconURL(target.attachment);
                add({ id: "weavero-menu-open-type-in", args: { type: target.typeKey, where: "tab" } }, () => {
                    this._bmOpenInReader(bm, false);
                    this._bmHidePopup(win);
                }, attIcon);
                add({ id: "weavero-menu-open-type-in", args: { type: target.typeKey, where: "window" } }, () => {
                    this._bmOpenInReader(bm, true);
                    this._bmHidePopup(win);
                }, attIcon);
            }
            // Zotero's own "Show in Library" (general-show-in-library, a value in 9.0, 10 and 11). Not on a default
            // of the Bookmarks Toolbar: there it repeats "Go to <section>" above, with My Library's icon (MJT
            // 2026-12-07 on citetab.9, the Feeds pin: "Drop Show in Library (Recommended)"; D plan section 12).
            // Nor on a session bookmark (sessbm): a session has no place in the library.
            if (!(bm && bm.jump) && !isSess) {
                add({ zotero: wvZoteroText("general-show-in-library") }, () => {
                    this._bmShowInLibrary(bm, win);
                    this._bmHidePopup(win);
                }, this._bmShowInLibraryIcon(bm, win));
            }
            // No separator at the menu's head (a session bookmark with nothing above, sessbm), nor a second one after
            // the separator that ends a section's own entries (_wvTbPinJumpEntries).
            if (menu.lastElementChild && menu.lastElementChild.localName !== "menuseparator") menu.appendChild(doc.createXULElement("menuseparator"));
            add("weavero-menu-bm-edit", () => {
                this._bmEditBookmarkDialog(win, bm);
            }, BM_RENAME_ICON);
            // "Reset to Default Name" — only when the current title actually
            // differs from the bookmark's default. Gated on the label vs the
            // (live-derived or stored) default rather than the `renamed` flag,
            // so previously-renamed bookmarks carrying a stale `renamed:false`
            // still get the option. Mirrors the reader-side menu (wording
            // unified 2026-08-04: every kind has a DEFAULT name derived from
            // its source).
            {
                const orig = this._bmReaderOriginalLabel(bm);
                // A bookmark the user never renamed SHOWS its session's, collection's or search's
                // live name: its stored label is only the name at bookmark time, so compare with
                // what the row shows, or a renamed target would offer a Reset that changes
                // nothing on screen (plan 3.6: "when renamed").
                const live = this._bmShownLabel(bm);
                const shown = live != null ? live : bm.label;
                if (orig && orig !== shown) {
                    add("weavero-menu-bm-reset-name", () => {
                        this._bmResetBookmarkName(bm.id).then(() => this._bmRenderPopupList(win));
                    }, BM_RESET_ICON);
                }
            }
            add("weavero-menu-bm-delete", () => {
                this._bmRemove(bm.id).then(() => this._bmRenderPopupList(win));
            }, BM_DELETE_ICON);
            // Row 1's Bookmarks Toolbar (left-pins.ts): Remove from Toolbar on a pin, Pin to Toolbar on any
            // other bookmark while row 1 shows the pins (the layout "Button and Section").
            try {
                const lp = this as unknown as WvPinHooks;
                if (bm && bm.type !== "folder" && typeof lp._wvTbPinIsPinned === "function") {
                    if (lp._wvTbPinIsPinned(bm.id)) {
                        add("weavero-bm-remove-from-toolbar", () => { lp._wvTbPinRemove(bm.id).catch(() => {}); }).id = "wv-bm-mi-unpin";
                    }
                    else if (this._wvBmLayoutRow1Btn()) {
                        add("weavero-bm-pin-to-toolbar", () => { lp._wvTbPinAdd(bm.id).catch(() => {}); }).id = "wv-bm-mi-pin";
                    }
                }
            } catch (e) {}
            menu.appendChild(doc.createXULElement("menuseparator"));
            this._bmAppendAddBookmarkSubmenu(doc, menu, win);
            add("weavero-menu-bm-new-folder", () => {
                const name = this._bmPromptName(win, wvStr("weavero-bm-prompt-new-folder"), wvStr("weavero-bm-folder-default-name"));
                // Beside the right-clicked bookmark, in its own folder (G-20261220-17).
                if (name) this._bmAddFolder(name, undefined, bm && bm.id).then(() => this._bmRenderPopupList(win));
            }, BM_MENU_NEWFOLDER_ICON);
            wvMenuAlign(menu);
            const host = wvPopupHost(doc);
            host.appendChild(menu);
            // Not {once}: the Add Bookmark submenu's popuphidden BUBBLES here —
            // a once-listener both removed the OPEN menu on hover-off and burnt
            // itself, leaking the node (issue #8 family, 2026-09-03).
            menu.addEventListener("popuphidden",
                (ev: any) => { try { if (ev.target === menu) menu.remove(); } catch (e) {} });
            menu.openPopupAtScreen(screenX, screenY, true);
        } catch (e) {
            Zotero.debug("[Weavero] _bmRowContextMenu err: " + e);
        }
    }

    /** Right-click menu for a folder row. */
    _bmFolderContextMenu(win: any, bm: any, screenX: number, screenY: number) {
        try {
            const doc: any = win.document;
            doc.getElementById(BM_ROW_MENU_ID)?.remove();
            const menu = doc.createXULElement("menupopup");
            menu.id = BM_ROW_MENU_ID;
            // `what`: a weavero.ftl id, { id, args }, or { zotero } -- Zotero's own text.
            const add = (what: any, fn: any, image?: string) => {
                const mi = doc.createXULElement("menuitem");
                const w = typeof what === "string" ? { id: what } : what;
                if (w.zotero) wvZoteroLabel(mi, w.zotero);
                else wvL10n(mi, w.id, w.args);
                if (image) {
                    mi.classList.add("menuitem-iconic");
                    wvMenuImage(mi, image);
                }
                if (fn) mi.addEventListener("command", fn);
                menu.appendChild(mi);
            };
            add("weavero-menu-bm-rename-folder", () => {
                const name = this._bmPromptName(win, wvStr("weavero-bm-prompt-rename-folder"), bm.name || "");
                if (name) this._bmRenameFolder(bm.id, name).then(() => this._bmRenderPopupList(win));
            }, BM_RENAME_ICON);
            add("weavero-menu-bm-new-subfolder", () => {
                const name = this._bmPromptName(win, wvStr("weavero-bm-prompt-new-folder"), wvStr("weavero-bm-folder-default-name"));
                if (name) this._bmAddFolder(name, bm.id).then(() => this._bmRenderPopupList(win));
            }, BM_MENU_NEWFOLDER_ICON);
            menu.appendChild(doc.createXULElement("menuseparator"));
            // Destructive (folder + contents), but confirm when non-empty —
            // the confirmation stands in for the undo we don't have.
            add("weavero-menu-bm-delete-folder", () => {
                const count = this._bmCountDescendants(bm);
                if (count > 0) {
                    let ok = false;
                    try {
                        ok = Services.prompt.confirm(win, wvStr("weavero-bm-delete-folder-title"),
                            wvStr("weavero-bm-delete-folder-confirm", { name: bm.name || wvStr("weavero-bm-folder-unnamed"), count }));
                    } catch (e) { ok = false; }
                    if (!ok) return;
                }
                this._bmRemove(bm.id).then(() => this._bmRenderPopupList(win));
            }, BM_DELETE_ICON);
            menu.appendChild(doc.createXULElement("menuseparator"));
            this._bmAppendAddBookmarkSubmenu(doc, menu, win);
            add("weavero-menu-bm-new-folder", () => {
                const name = this._bmPromptName(win, wvStr("weavero-bm-prompt-new-folder"), wvStr("weavero-bm-folder-default-name"));
                if (name) this._bmAddFolder(name).then(() => this._bmRenderPopupList(win));
            }, BM_MENU_NEWFOLDER_ICON);
            const host = wvPopupHost(doc);
            host.appendChild(menu);
            // Bubble-guarded, not {once} — see _bmRowContextMenu (issue #8 family).
            menu.addEventListener("popuphidden",
                (ev: any) => { try { if (ev.target === menu) menu.remove(); } catch (e) {} });
            menu.openPopupAtScreen(screenX, screenY, true);
        } catch (e) {
            Zotero.debug("[Weavero] _bmFolderContextMenu err: " + e);
        }
    }

    /** Right-click on the dropdown's empty area → Add Bookmark / New Folder. */
    _bmEmptyContextMenu(win: any, screenX: number, screenY: number) {
        try {
            const doc: any = win.document;
            doc.getElementById(BM_ROW_MENU_ID)?.remove();
            const menu = doc.createXULElement("menupopup");
            menu.id = BM_ROW_MENU_ID;
            const add = (l10nID: string, fn: any, image?: string) => {
                const mi = doc.createXULElement("menuitem");
                wvL10n(mi, l10nID);
                if (image) { mi.classList.add("menuitem-iconic"); wvMenuImage(mi, image); }
                mi.addEventListener("command", fn);
                menu.appendChild(mi);
            };
            this._bmAppendAddBookmarkSubmenu(doc, menu, win);
            add("weavero-menu-bm-new-folder", () => {
                const name = this._bmPromptName(win, wvStr("weavero-bm-prompt-new-folder"), wvStr("weavero-bm-folder-default-name"));
                if (name) this._bmAddFolder(name).then(() => this._bmRenderPopupList(win));
            }, BM_MENU_NEWFOLDER_ICON);
            const host = wvPopupHost(doc);
            host.appendChild(menu);
            // Bubble-guarded, not {once} — see _bmRowContextMenu (issue #8 family).
            menu.addEventListener("popuphidden",
                (ev: any) => { try { if (ev.target === menu) menu.remove(); } catch (e) {} });
            menu.openPopupAtScreen(screenX, screenY, true);
        } catch (e) {
            Zotero.debug("[Weavero] _bmEmptyContextMenu err: " + e);
        }
    }

    // ---- Collections right-click "Bookmark Collection" --------------------

    /** True if a tree row is a saved search or a special row (duplicates,
     *  unfiled, trash, my publications, retracted, recently read) — i.e.
     *  bookmarkable as a generic "treerow". */
    _bmTreeRowIsSpecial(tr: any) {
        try {
            // Another plugin's row built on a saved search (a combination row,
            // "S<id>:combo<n>") is no row to come back to (pane.ts _wvCollRowStandsForRef, F6).
            if (!(this as any)._wvCollRowStandsForRef(tr)) return false;
            const f = (n: string) => typeof tr[n] === "function" && tr[n]();
            return !!(tr && (f("isSearch") || f("isDuplicates") || f("isUnfiled")
                || f("isTrash") || f("isPublications") || f("isRetracted")
                || f("isRecentlyRead")));
        } catch (e) { return false; }
    }

    /** True if a collections-tree row is a library-level row (My Library,
     *  a group library, or a feed) — i.e. bookmarkable as a library. */
    _bmTreeRowIsLibrary(treeRow: any) {
        try {
            return !!(treeRow && (
                (typeof treeRow.isLibrary === "function" && treeRow.isLibrary())
                || (typeof treeRow.isGroup === "function" && treeRow.isGroup())
                || (typeof treeRow.isFeed === "function" && treeRow.isFeed())));
        } catch (e) { return false; }
    }

    _setupCollectionsBookmarkMenu(win?: any) {
        try {
            win = win || Zotero.getMainWindow();
            const doc = win && win.document;
            if (!doc) return;
            const menu = doc.getElementById("zotero-collectionmenu");
            if (!menu) return;
            this._teardownCollectionsBookmarkMenu(win);
            const ID = "wv-collectionmenu-bookmark";
            const mkEntry = (l10n: { id: string, args?: any }, fn: any) => {
                const mi = doc.createXULElement("menuitem");
                mi.id = ID;
                mi.classList.add("menuitem-iconic");
                wvL10n(mi, l10n.id, l10n.args);
                wvMenuImage(mi, BM_MENU_BOOKMARK_ICON);
                mi.addEventListener("command", fn);
                menu.appendChild(mi);
            };
            const onShowing = (ev: any) => {
                // Ignore popup events bubbled up from descendant submenus
                // (native Move To / Copy To): their close stripped the
                // Bookmark entry mid-hover — issue #8 pattern, regressed
                // here when this entry was added (reported 2026-09-03).
                if (!ev || ev.target !== menu) return;
                try {
                    const stale = doc.getElementById(ID);
                    if (stale) stale.remove();
                    const zp = win.ZoteroPane;
                    if (!zp) return;
                    // The rows the menu is for: one that Zotero 11 leaves unselected, or every selected
                    // one, all collections or all libraries (My Library / group / feed). It takes
                    // bookmarks away only when each of them has one; else it adds the missing ones.
                    const rows = wvCollMenuRows(win);
                    const what = !rows.length ? null : rows.every((r) => r.isCollection() && r.ref.key) ? "collection"
                        : rows.every((r) => this._bmTreeRowIsLibrary(r) && r.ref && typeof r.ref.libraryID === "number") ? "library" : null;
                    if (!what) return;
                    const has = ({ ref }: WvMenuRow) => (what === "collection" ? this._bmHasCollection(ref.libraryID, ref.key) : this._bmHasLibrary(ref.libraryID));
                    const remove = rows.every(has);
                    mkEntry({ id: rows.length > 1 ? "weavero-menu-bm-collections" : "weavero-menu-bm-collection", args: { what, bookmarked: remove ? "yes" : "no" } },
                        async () => {
                            try {
                                await this._bmInit();
                                let n = 0;
                                for (const r of rows) {
                                    if (has(r) !== remove) continue;
                                    if (!remove) { if (what === "collection" ? this._bmAddCollectionSync(r.ref) : this._bmAddLibrarySync(r.ref.libraryID)) n++; continue; }
                                    const ex = this._bmFlatten().find((b: { type: string, libraryID: number, collectionKey?: string }) =>
                                        b.type === what && b.libraryID === r.ref.libraryID && (what === "library" || b.collectionKey === r.ref.key));
                                    const at = ex && this._bmLocate(ex.id);
                                    if (at) { at.parentArr.splice(at.index, 1); n++; }
                                }
                                if (n) await this._bmPersist();   // once: one click, one undo step
                            } catch (e) {
                                Zotero.debug("[Weavero] bookmark-" + what + " cmd err: " + e);
                            }
                        });
                } catch (e) {
                    Zotero.debug("[Weavero] collection bookmark popupshowing err: " + e);
                }
            };
            const onHidden = (ev: any) => {
                if (!ev || ev.target !== menu) return;   // bubble-up guard, see onShowing
                try { const el = doc.getElementById(ID); if (el) el.remove(); } catch (e) {}
            };
            menu.addEventListener("popupshowing", onShowing);
            menu.addEventListener("popuphidden", onHidden);
            BM_COLL_MENU.set(win, { menu, onShowing, onHidden });
        } catch (e) {
            Zotero.debug("[Weavero] _setupCollectionsBookmarkMenu err: " + e);
        }
    }

    /** Window `win`'s collections-menu entry off (its own record: BM_COLL_MENU). */
    _teardownCollectionsBookmarkMenu(win?: object | null) {
        const h = win ? BM_COLL_MENU.get(win) : undefined;
        if (!h || !win) return;
        try {
            const { menu, onShowing, onHidden } = h;
            try { menu.removeEventListener("popupshowing", onShowing); } catch (e) {}
            try { menu.removeEventListener("popuphidden", onHidden); } catch (e) {}
            try {
                const stale = menu.ownerDocument.getElementById("wv-collectionmenu-bookmark");
                if (stale) stale.remove();
            } catch (e) {}
        } catch (e) {}
        BM_COLL_MENU.delete(win);
    }

    // ---- Make library rows draggable onto the bookmark icon ----------------

    /** Let library rows (My Library / group / feed) be dragged onto the bookmark
     *  icon. Zotero's collection tree only starts a drag for collections and
     *  searches — its `onDragStart` bails on library rows (collectionTree.jsx),
     *  so a dragged library carries NO drag data and can't be dropped anywhere.
     *
     *  Safe, non-invasive shim: we do NOT touch Zotero's handler. The row's own
     *  (passive) `dragstart` already fires for library rows (every row is
     *  `draggable`); we add our OWN bubble-phase listener on `#collection-tree`
     *  that runs AFTER it and, when the dragged (selected) row is a library and
     *  Zotero set no native drag data, attaches `weavero/library` = libraryID.
     *  Our toolbar drop target reads that; Zotero's own drop targets ignore the
     *  unknown type, so nothing else in the app changes. Fully removable. */
    _setupLibraryDragSource(win?: any) {
        try {
            win = win || Zotero.getMainWindow();
            const doc = win && win.document;
            if (!doc) return;
            this._teardownLibraryDragSource(win);
            // Every library view's tree (Zotero 11: one per library tab), each reading its own
            // view's selected row.
            const trees: Element[] = wvViewEls(doc, "collection-tree");
            if (!trees.length) return;
            const recs: WvBmLibDrag[] = [];
            for (const tree of trees) {
                const onDragStart = (e: any) => {
                    try {
                        const dt = e.dataTransfer;
                        if (!dt) return;
                        const t = dt.types;
                        const has = (k: string) => t && (typeof t.includes === "function"
                            ? t.includes(k) : Array.prototype.indexOf.call(t, k) >= 0);
                        // A native collection/search/item drag already carries data — leave it.
                        if (has("zotero/collection") || has("zotero/search") || has("zotero/item")) return;
                        const view = tree.closest("library-view") as (Element & { collectionsView?: WvBmTreeView }) | null;
                        const cv = (view && view.collectionsView) || (win.ZoteroPane && win.ZoteroPane.collectionsView);
                        const tr = cv && cv.selectedTreeRow;
                        if (tr && this._bmTreeRowIsLibrary(tr) && tr.ref
                                && typeof tr.ref.libraryID === "number") {
                            dt.setData("weavero/library", String(tr.ref.libraryID));
                            try { dt.effectAllowed = "copy"; } catch (_) {}
                            // Use the row element as the drag image for visual feedback.
                            try {
                                const rowEl = e.target && e.target.closest && e.target.closest(".row");
                                if (rowEl && typeof dt.setDragImage === "function") {
                                    dt.setDragImage(rowEl, 12, 8);
                                }
                            } catch (_) {}
                        }
                    } catch (er) {}
                };
                tree.addEventListener("dragstart", onDragStart, false);
                recs.push({ tree, onDragStart });
            }
            BM_LIB_DRAG.set(win, recs);
        } catch (e) {
            Zotero.debug("[Weavero] _setupLibraryDragSource err: " + e);
        }
    }

    /** Window `win`'s library-row drag sources off (its own record: BM_LIB_DRAG). */
    _teardownLibraryDragSource(win?: object | null) {
        const recs = win ? BM_LIB_DRAG.get(win) : undefined;
        if (!recs || !win) return;
        for (const { tree, onDragStart } of recs) {
            try { tree.removeEventListener("dragstart", onDragStart, false); } catch (e) {}
        }
        BM_LIB_DRAG.delete(win);
    }
}

const _bookmarksDescriptors = Object.getOwnPropertyDescriptors(_BookmarksMixin.prototype);
delete (_bookmarksDescriptors as any).constructor;
export const bookmarksMethods = _bookmarksDescriptors;
