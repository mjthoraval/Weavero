// Module: shared top-level constants. These were inline at the
// top of index.ts before the per-module split made them
// inaccessible from extracted modules (esbuild's IIFE bundle
// gives each module its own closure, so a top-level const in
// index.ts can't be referenced from modules/reader.ts directly).
// Re-exported here so any module can import what it needs.

// ===========================================================================

import { wvLinkVars } from "../lib/links";
import { WV_ON_ACCENT } from "../lib/on-accent";
import { wvPillCss } from "../lib/pill";
import { WV_ITEMHAS_CSS } from "./filter-item-has";
import { WV_BTN_CSS, wvFilterTileRules, wvFilterTagRules, wvTabsTagChipRules, wvFilterSearchWrapRules } from "../lib/style";
export const STYLE_ID = "weavero-styles";
export const PANEL_ID = "weavero-panel";

export const BTN_CLASS = "wv-btn";
export const BTN_TREE_CLASS = "wv-btn-tree";
export const BTN_PANE_CLASS = "wv-btn-pane";
export const BTN_POPUP_CLASS = "wv-btn-popup";
export const BTN_SIDEBAR_CLASS = "wv-btn-sidebar";

// Globe icon for `http(s)://` web-link bookmarks. Stroke-based at
// 16-unit so it inherits the row label's link colour via
// `stroke="currentColor"` and renders pixel-sharp at the 16×16 row
// icon size used by `.wv-bm-reader-ic` / `.wv-bm-iconbtn`. Replaces
// an earlier 24-unit Lucide path that was being scaled into a 14px
// box — visibly blurry.
export const URL_GLOBE_SVG =
    '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"'
    + ' viewBox="0 0 16 16" fill="none" stroke="currentColor"'
    + ' stroke-width="1" stroke-linecap="round" stroke-linejoin="round">'
    + '<circle cx="8" cy="8" r="6.5"/>'
    + '<line x1="1.5" y1="8.5" x2="14.5" y2="8.5"/>'
    + '<ellipse cx="8" cy="8" rx="3" ry="6.5"/>'
    + '</svg>';

// "External-link" (arrow out of a box) for app-link bookmarks
// (obsidian://, slack://, vscode://, mailto:, etc.). Redrawn at
// 16-unit so viewBox, attr width/height, and the 16×16 render size
// all agree. Stroke-width 1 lands cleanly on the pixel grid.
export const URL_EXTERNAL_SVG =
    '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"'
    + ' viewBox="0 0 16 16" fill="none" stroke="currentColor"'
    + ' stroke-width="1" stroke-linecap="round" stroke-linejoin="round">'
    + '<path d="M11.5 8.5v3a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1h3"/>'
    + '<polyline points="9.5 2.5 13.5 2.5 13.5 6.5"/>'
    + '<line x1="7" y1="9" x2="13.5" y2="2.5"/>'
    + '</svg>';

// Weavero funnel identity (user pick 2026-07-15, after teal / red /
// violet trials): Zotero's own filter.svg funnel artwork with the
// STEM — below the cone junction, y=7 of the 16-unit viewBox —
// tinted amber. This is what tells a Weavero filter funnel apart
// from the native Advanced Search funnel. Single source of truth:
// every Weavero funnel renders from these constants (or, for the
// library toolbar button in filter.ts, overlays a second
// context-fill image so the stem can use light-dark() amber).
// A data: URI can't consult light-dark(), so the baked stem colour
// is a mid amber that reads in both themes.
export const WV_FUNNEL_STEM_COLOR = "#f0a824";
// The tab sessions' amber (List All Tabs: the "S" badge, the current session's
// box; the session bookmark's badge, lib/session-bm.ts). Its R,G,B, so a rule
// can take it with an alpha: `rgba(" + WV_SESSION_AMBER_RGB + ",0.2)`. Not the
// funnel stem's amber (#f0a824 = 240,168,36): the two were drawn apart.
export const WV_SESSION_AMBER_RGB = "214,158,46";
// The hollow funnel outline from chrome://zotero/skin/16/universal/
// filter.svg, byte-identical (pixel-sharp rule: keep Zotero's artwork
// verbatim).
export const WV_FUNNEL_PATH = "M1.99998 1.70711C1.37001 1.07714 1.81618 0 2.70708 0H14.2929C15.1838 0 15.6299 1.07714 15 1.70711L9.99998 6.70711V12.7071L6.99998 15.7071V6.70711L1.99998 1.70711ZM14.2929 1L2.70708 1L7.99998 6.29289V13.2929L8.99998 12.2929V6.29289L14.2929 1Z";
// Ready-made two-tone funnel for <img src=…>: outline follows
// context-fill (cooperates with `-moz-context-properties: fill` on
// the img), stem amber.
export const WV_FUNNEL_DATA_URI = "data:image/svg+xml," + encodeURIComponent(
    '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">'
    + '<clipPath id="wvstem"><rect x="0" y="7" width="16" height="9"/></clipPath>'
    + '<path fill-rule="evenodd" clip-rule="evenodd" d="' + WV_FUNNEL_PATH + '" fill="context-fill"/>'
    + '<path clip-path="url(#wvstem)" fill-rule="evenodd" clip-rule="evenodd" d="' + WV_FUNNEL_PATH + '" fill="' + WV_FUNNEL_STEM_COLOR + '"/>'
    + '</svg>');

/** The amber STEM of a Weavero funnel on a XUL toolbar button (the items toolbar's, filter.ts;
 *  the collections toolbar's, coll-funnel.ts): a SECOND copy of Zotero's own funnel artwork, put
 *  right after the button's `.toolbarbutton-icon` (16 px: the funnel renders at 16 whatever its
 *  width attributes say, measured), pulled exactly over it by a -16-px start margin (net width 0,
 *  so a ▾ after it stays beside the icon), clipped to the stem -- 44% is just below the cone/stem
 *  junction, y 6.7 of 16 -- and tinted through context-fill. A chrome image can consult
 *  light-dark(), so these buttons get per-theme ambers (user-approved) instead of the baked
 *  WV_FUNNEL_STEM_COLOR. Amber, not accent blue: accent means active / selected, which the
 *  buttons' dot says. One helper for both buttons (MJT 2026-11-29: the collections funnel had
 *  only the bare glyph). */
export function wvFunnelStemEl(doc: Document): XULElement {
    const stem = doc.createXULElement("image") as XULElement;
    stem.className = "wv-filter-stem";
    stem.setAttribute("src", "chrome://zotero/skin/16/universal/filter.svg");
    stem.setAttribute("width", "16");
    stem.setAttribute("height", "16");
    stem.style.setProperty("-moz-context-properties", "fill");
    stem.style.marginInlineStart = "-16px";
    stem.style.clipPath = "inset(44% 0 0 0)";
    stem.style.fill = WV_AMBER_THEMED;
    stem.style.pointerEvents = "none";
    return stem;
}

// The padlock's colours (tab-split-dock.ts WV_LOCK_ICON_LIGHT / _DARK, the one
// padlock of every lock): its gold per theme -- the darker gold on a light
// background, where the bright one vanishes at 16 px; the bright gold on a dark
// one -- and the steel-grey shackle, the same in both.
export const WV_LOCK_GOLD_LIGHT = "#a87100";
export const WV_LOCK_GOLD_DARK = "#f5b30f";
export const WV_LOCK_SHACKLE_COLOR = "#8a949d";

// Firefox 157 "nova" selected tab (tab-groups.ts _wvEnsureSelectedTabRing, sheet
// wv-selected-tab-ring, while weavero.selectedTabRing is on): the 1-px ring
// (--color-violet-30 -> --color-orange-30 at 96deg, the same in both themes),
// the selected fill (nova's --background-color-box, light / dark) and the pill
// radius (--tab-border-radius = 24px). The ring sheet publishes them as
// --wv-ff-ring / --wv-ff-tab-selected; other surfaces that wear the ring (the
// Tabs layout's view switch, left-tabs.ts) read those variables, never a copy.
export const WV_NOVA_RING_GRADIENT = "linear-gradient(96deg, #b89cff 20.68%, #ff9565 79.34%)";
export const WV_NOVA_TAB_SELECTED_LIGHT = "#ffffff";
export const WV_NOVA_TAB_SELECTED_DARK = "#171519";
export const WV_NOVA_PILL_RADIUS = "24px";

// Chain (relations) icon SVG markup with a `__FILL__` placeholder
// for the path's fill color. Used at init() to bake light + dark
// theme variants into data: URLs that the chrome XUL items-tree menu
// can use as the `image=` attribute. (The system
// `chrome://zotero/skin/16/universal/related.svg` themes via
// `context-fill` to the menu's neutral icon color; we want the same
// amber that `.wv-btn-relations` uses in the reader sidebar header,
// for visual consistency.)
export const SCHEME_SVG_TEMPLATE =
    '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"'
    + ' viewBox="0 0 16 16">'
    + '<path fill="__FILL__" d="M12.5 13H8.5C7.57174 13 6.6815'
    + ' 12.6313 6.02513 11.9749C5.36875 11.3185 5 10.4283 5 9.5C5'
    + ' 8.57174 5.36875 7.6815 6.02513 7.02513C6.6815 6.36875'
    + ' 7.57174 6 8.5 6H8.908C9.03111 6.32197 9.03111 6.67803 8.908'
    + ' 7H8.5C7.83696 7 7.20107 7.26339 6.73223 7.73223C6.26339'
    + ' 8.20107 6 8.83696 6 9.5C6 10.163 6.26339 10.7989 6.73223'
    + ' 11.2678C7.20107 11.7366 7.83696 12 8.5 12H12.5C13.163 12'
    + ' 13.7989 11.7366 14.2678 11.2678C14.7366 10.7989 15 10.163'
    + ' 15 9.5C15 8.83696 14.7366 8.20107 14.2678 7.73223C13.7989'
    + ' 7.26339 13.163 7 12.5 7H11.953C11.9778 6.83432 11.9935'
    + ' 6.6674 12 6.5C11.9935 6.3326 11.9778 6.16568 11.953'
    + ' 6H12.5C13.4283 6 14.3185 6.36875 14.9749 7.02513C15.6313'
    + ' 7.6815 16 8.57174 16 9.5C16 10.4283 15.6313 11.3185 14.9749'
    + ' 11.9749C14.3185 12.6313 13.4283 13 12.5 13ZM0 6.5C0 7.42826'
    + ' 0.368749 8.3185 1.02513 8.97487C1.6815 9.63125 2.57174 10'
    + ' 3.5 10H4.047C4.02219 9.83432 4.0065 9.6674 4 9.5C4.0065'
    + ' 9.3326 4.02219 9.16568 4.047 9H3.5C2.83696 9 2.20107'
    + ' 8.73661 1.73223 8.26777C1.26339 7.79893 1 7.16304 1 6.5C1'
    + ' 5.83696 1.26339 5.20107 1.73223 4.73223C2.20107 4.26339'
    + ' 2.83696 4 3.5 4H7.5C8.16304 4 8.79893 4.26339 9.26777'
    + ' 4.73223C9.73661 5.20107 10 5.83696 10 6.5C10 7.16304'
    + ' 9.73661 7.79893 9.26777 8.26777C8.79893 8.73661 8.16304 9'
    + ' 7.5 9H7.092C6.96889 9.32197 6.96889 9.67803 7.092 10H7.5'
    + 'C8.42826 10 9.3185 9.63125 9.97487 8.97487C10.6313 8.3185'
    + ' 11 7.42826 11 6.5C11 5.57174 10.6313 4.6815 9.97487'
    + ' 4.02513C9.3185 3.36875 8.42826 3 7.5 3H3.5C2.57174 3'
    + ' 1.6815 3.36875 1.02513 4.02513C0.368749 4.6815 0 5.57174'
    + ' 0 6.5Z"/></svg>';

// Canonical Weavero bookmark-ribbon glyph. A hollow ribbon drawn as a
// FILLED shape under `fill-rule: evenodd` (no stroke) — an outer
// contour plus an inner contour inset 1 px, so the rule fills only the
// 1-px band between them. Authored for a 16×16 viewBox with every
// straight edge on an integer pixel row, the exact technique Zotero's
// `annotate-*.svg` icons use to render razor-sharp. Single-sourced so
// every bookmark icon in the plugin (collections-pane toolbar button,
// reader Bookmarks tab, reader list rows, hover card, reader
// context-menu, library "Has Bookmarks" filter tile) is identical;
// each call site only varies the size and paint (`context-fill`,
// `currentColor`, or a baked colour). Outer ribbon spans x 3→13,
// y 1→15 with the bottom V-notch apex centred at x=8.
export const BOOKMARK_PATH =
    "M3 1H13V15L8 12L3 15ZM4 2H12V13.234L8 10.834L4 13.234Z";

// Same ribbon, re-authored in a 20-unit viewBox with outer corners
// and the V-apex on **integer** coordinates. Used wherever the icon
// renders at 20×20 device pixels (collections-pane toolbar button,
// reader Bookmarks tab) so 1 SVG unit = 1 device pixel and the
// outer edges land cleanly on pixel rows — the shared 16-unit path
// scales by 1.25 px/unit at 20px and antialiases every edge across
// two pixel rows. Inner cutout uses half-pixel y on the diagonals
// (perpendicular offset for uniform border width along the V); the
// AA stays inside the glyph where it's not visible.
export const BOOKMARK_PATH_20 =
    "M4 1H16V19L10 15L4 19ZM5 2H15V16.5L10 13.5L5 16.5Z";

// 14-unit variant for the reader's smaller bookmark icons (list rows,
// hover card, context-menu). Renders at 14×14 device pixels so 1 SVG
// unit = 1 device pixel and the outer edges hit integer pixel rows
// — the 16-unit shared path scales at 14/16 = 0.875 px/unit and
// antialiases every edge. Same V-apex / half-pixel inner trick as
// the 20-unit version, scaled to 14:
//   outer 8×12 (x 3→11, y 1→13), V-apex (7, 10).
export const BOOKMARK_PATH_14 =
    "M3 1H11V13L7 10L3 13ZM4 2H10V11.5L7 9L4 11.5Z";

// Weavero's Bookmarks ribbon (MJT 2026-12-06: "the bottom half in the same color as the bottom
// half of the funnel", on every Bookmarks icon): BOOKMARK_PATH / BOOKMARK_PATH_20 cut at half
// height -- y 8 of 16, y 10 of 20, both whole pixel rows -- the top half in the icon's own ink,
// the bottom half amber, as a Weavero funnel's stem. Two paths rather than a clipPath: an inline
// SVG repeated in one document would repeat a clipPath id. Bookmark ENTRY icons (a page, a
// position, a text) stay one colour.
export const BOOKMARK_RIBBON_TOP = "M3 1H13V8H3ZM4 2H12V8H4Z";
export const BOOKMARK_RIBBON_BOTTOM = "M3 8H13V15L8 12L3 15ZM4 8H12V13.234L8 10.834L4 13.234Z";
export const BOOKMARK_RIBBON_20_TOP = "M4 1H16V10H4ZM5 2H15V10H5Z";
export const BOOKMARK_RIBBON_20_BOTTOM = "M4 10H16V19L10 15L4 19ZM5 10H15V16.5L10 13.5L5 16.5Z";
/** The per-theme amber of the funnel stems Zotero's chrome draws (wvFunnelStemEl): the darker
 *  amber on a light background, the bright one on a dark.
 *  The light one sits among Zotero's own section icons in the item pane's side navigation
 *  (Tags `--accent-orange` #ff794c, hue 15; Related `--accent-wood` #cc7a52, hue 20;
 *  zotero scss/themes/_light.scss, scss/abstracts/_variables.scss `$item-pane-sections`): it
 *  stays at least 15 degrees of hue toward yellow from both (#b07400: hue 39.5) and at least
 *  3:1 against the light side pane `--color-sidepane` #f2f2f2 (3.51; non-text icon contrast).
 *  #b45309 (hue 26) read as Zotero's peach (MJT 2026-12-10 16:23: "A bit more yellow would be
 *  better in light mode"). */
export const WV_AMBER_LIGHT = "#b07400";
export const WV_AMBER_DARK = "#fbbf24";
/** Zotero's own colors of a collection's and a saved search's folder (collection-tree/16/{light,dark}/collection.svg, search.svg),
 *  for the folders Weavero draws at 20 px (left-pins.ts). */
export const WV_COLLECTION_BLUE = "#4072e5";
export const WV_SEARCH_FOLDER_THEMED = "light-dark(#59adc4, #59adc4e5)";
export const WV_AMBER_THEMED = "light-dark(" + WV_AMBER_LIGHT + ", " + WV_AMBER_DARK + ")";
/** The icon of a section, a figure, a table and an equation in the reader's Outline tab, on its lines and on its filter tiles
 *  (MJT 2026-12-27: "Make some indent or use color icon for images?"). At least 3:1 on the sidebar in both themes, and on
 *  a tile that is on. A figure is rose: the teal it had first was 15 degrees of hue from the blue Zotero prints citations and
 *  links in (#245e91; MJT 2026-12-27 15:23, "Is the teal you are using on figures the same as Zotero is using on references?").
 *  An equation is violet: the purple it had first (#823a9e) is close to rose, and for a green-blind reader next to the same blue as
 *  the citations (MJT 2026-12-27 15:52). */
export const WV_OBJ_THEMED = { section: WV_AMBER_THEMED, figure: "light-dark(#b5305f, #f58fb0)", table: "light-dark(#33691e, #93cf6b)", equation: "light-dark(#6a2fb5, #c4a5ff)" };
/** The same colours in the PDF's page (outline-marks.ts), whose theme is the page's own, not the window's: on a light
 *  page and on a dark one. The first of each is about 6:1 on white or more: under 4.5:1 with what is painted
 *  behind them, a box a little grey included, the reader leaves the letters as they are. A section's words are a darker amber than its tile:
 *  #b07400 is under that on white (MJT 2026-12-30 11:36); an orange, since the olive brown it had first (#8a5a00) read as black text on a
 *  Sepia page (MJT 2026-12-30 21:33: "not enough visible in sepia dark"). 4.75:1 on that page; redder, it comes near a figure's. */
export const WV_OBJ_PAGE = { figure: ["#b5305f", "#f58fb0"], table: ["#33691e", "#93cf6b"], equation: ["#6a2fb5", "#c4a5ff"], section: ["#ad4a00", WV_AMBER_DARK] } as const;
/** What the reader is given for an equation's words on a dark page. It turns the colours it is given into light ones there, and a
 *  violet towards pink: #6a2fb5 came out as #f3a0ff, close to a figure's #ff8cbd; this one as #d1aaff (measured on Zotero's
 *  Dark, 2026-12-27). */
export const WV_OBJ_EQUATION_ON_DARK = "#4a3ac6";
/** A followed researcher's star, in its four places (people-table.ts). Light theme: Zotero's yellow. Dark: a lighter one
 *  (MJT 2026-12-22 14:57: "A bit lighter yellow for the stars"), since Zotero's own is at 80 % there, #ce8c06 on the page:
 *  5.84:1 on the page (#1e1e1e) and 4.82:1 on the left pane (#303030), against 10.78:1 and 8.54:1. The annotations' yellow,
 *  #ffd400, is hardly lighter but reads as lemon. */
export const WV_STAR_THEMED = "light-dark(var(--accent-yellow, #faa700), #ffc83d)";
/** Its outline: darker in the light theme, where the yellow on white is hard to see; the star's own colour in the dark one
 *  (funicon140, 2026-12-22). */
export const WV_STAR_LINE_THEMED = "light-dark(" + WV_AMBER_LIGHT + ", currentColor)";

/** Weavero's identity on an icon it puts among Zotero's own icons of the same kind (g5cf.5,
 *  MJT 2026-12-10, forum thread 135141: "I have adopted the orange bottom identity"): the glyph
 *  drawn twice, its upper half in `ink`, its lower half in `amber` -- as the funnel's stem and the
 *  Bookmarks ribbon. A data: URI, so no light-dark(): the caller passes each theme's pair
 *  (WV_AMBER_LIGHT with the light ink, WV_AMBER_DARK with the dark; Zotero's ItemPaneManager takes
 *  `icon` and `darkIcon`). `body(paint)` returns the glyph's markup painted with `paint`. The cut
 *  is the viewBox's middle: y 12 of the 24-unit grid falls on a whole pixel at 16 and 20 px. */
export function wvAmberHalfIconUri(size: number, viewBox: string, body: (paint: string) => string, ink: string, amber: string): string {
    const [x, y, w, h] = viewBox.split(/[\s,]+/).map(Number);
    const mid = y + h / 2;
    return "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size
        + '" viewBox="' + viewBox + '" fill="none" aria-hidden="true">'
        + '<clipPath id="wvidtop"><rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + (h / 2) + '"/></clipPath>'
        + '<clipPath id="wvidbot"><rect x="' + x + '" y="' + mid + '" width="' + w + '" height="' + (h / 2) + '"/></clipPath>'
        + '<g clip-path="url(#wvidtop)">' + body(ink) + "</g>"
        + '<g clip-path="url(#wvidbot)">' + body(amber) + "</g></svg>");
}

/** `icon` and `darkIcon` of an entry Weavero adds to one of Zotero's menus through MenuManager: a 16-px glyph in the menu's own
 *  ink, its lower half in the theme's amber. No "(", ")" or "'" left: MenuManager writes them into `url(...)` unquoted
 *  (menuManager.js --custom-menu-icon-light). */
export function wvMenuHalfIcons(body: (paint: string) => string): { icon: string; darkIcon: string } {
    const uri = (amber: string): string => wvAmberHalfIconUri(16, "0 0 16 16", body, "context-fill", amber)
        .replace(/[()']/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
    return { icon: uri(WV_AMBER_LIGHT), darkIcon: uri(WV_AMBER_DARK) };
}

/** `icon` and `darkIcon` of a section of the item pane, its head's (16) and the side navigation's (20): the glyph in the side
 *  icons' ink, its lower half in the theme's amber. */
export function wvPaneHalfIcons(size: 16 | 20, body: (paint: string) => string): { icon: string; darkIcon: string } {
    const uri = (ink: string, amber: string): string => wvAmberHalfIconUri(size, "0 0 " + size + " " + size, body, ink, amber);
    return { icon: uri("#5a5a5a", WV_AMBER_LIGHT), darkIcon: uri("#c8c8c8", WV_AMBER_DARK) };
}

/** The ribbon's markup at 16 or 20 px: `ink` paints the top half (`context-fill`,
 *  `currentColor`), `amber` the bottom -- `context-stroke` where the image's element sets
 *  `stroke: WV_AMBER_THEMED` (a XUL image Weavero styles), WV_FUNNEL_STEM_COLOR where nothing
 *  can (a menu icon; the reader page, as its funnels). `bare`: no xmlns / size (markup put in
 *  a page's innerHTML, sized by its CSS). */
export function wvRibbonSvg(size: 16 | 20, ink: string, amber: string, bare?: boolean): string {
    const top = size === 20 ? BOOKMARK_RIBBON_20_TOP : BOOKMARK_RIBBON_TOP;
    const bottom = size === 20 ? BOOKMARK_RIBBON_20_BOTTOM : BOOKMARK_RIBBON_BOTTOM;
    return '<svg' + (bare ? '' : ' xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size + '"')
        + ' viewBox="0 0 ' + size + ' ' + size + '">'
        + '<path fill="' + ink + '" fill-rule="evenodd" clip-rule="evenodd" d="' + top + '"/>'
        + '<path fill="' + amber + '" fill-rule="evenodd" clip-rule="evenodd" d="' + bottom + '"/></svg>';
}

/** The 16-px ribbon as inline SVG in a chrome document (the filter's Has Bookmarks tile, the
 *  bookmarks tree's heading): the top half in currentColor, the bottom in WV_AMBER_THEMED.
 *  Paint is set as style on each path, so a class rule on the root (`.wv-filter-svg`'s fill and
 *  stroke) reaches neither (src-ts-ui.md, inline SVG). */
export function wvRibbonEl(doc: Document, attrs: { [name: string]: string | number }): SVGSVGElement {
    const ns = "http://www.w3.org/2000/svg";
    const svg = doc.createElementNS(ns, "svg") as SVGSVGElement;
    for (const k of Object.keys(attrs)) svg.setAttribute(k, String(attrs[k]));
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.style.stroke = "none";
    for (const [d, paint] of [[BOOKMARK_RIBBON_TOP, "currentColor"], [BOOKMARK_RIBBON_BOTTOM, WV_AMBER_THEMED]]) {
        const p = doc.createElementNS(ns, "path") as SVGPathElement;
        p.setAttribute("fill-rule", "evenodd");
        p.setAttribute("clip-rule", "evenodd");
        p.setAttribute("d", d);
        p.style.fill = paint;
        p.style.stroke = "none";
        svg.appendChild(p);
    }
    return svg;
}

// URL_SCHEMES (the user-toggleable scheme registry) lives in
// modules/url.ts now and is re-imported here for the few non-URL
// call sites (CSS selector building, default-pref seeding,
// destroy-time pref cleanup).

/** The count columns' (Annotations, Tags, Related, Backlinks) minimum and
 *  starting width: 16 px of cell padding + one bold digit (7.2 px) + the
 *  bold ellipsis (10.6 px), measured on the 13-px items list. Gecko keeps
 *  the first character of a cut line and draws "…" only when the ellipsis
 *  fits after it, so a narrower cell cut "55|1" or "226" with no ellipsis
 *  at all (MJT 2026-10-23, "The ellipsis has disappeared", once the
 *  columns could be dragged down to Zotero's 26-px Notes minimum). */
export const WV_COUNT_COL_MIN = 34;
/** The Tags column with its automatic count: "55|1" in full. */
export const WV_TAGS_COL_TWO = 48;
/** The colour of Weavero's indent guides: the collections pane's
 *  (collectionsIndentGuides, pane.ts) and the count popups' (2026-10-29). */
export const WV_GUIDE_COLOR = "color-mix(in srgb, currentColor 22%, transparent)";

/** The lines of the Connections map (connections-round.ts), by kind: colour, light and dark, and pattern, so that neither
 *  carries the meaning alone. Item links and backlinks share theirs. */
export const WV_CONN_LINES = {
    references: { color: "light-dark(#c2500a, #ff9a5c)", dash: "none" },
    citing: { color: "light-dark(#7650d0, #b7a3f7)", dash: "5 3" },
    links: { color: "light-dark(#0f7f86, #4fc3c9)", dash: "1.5 3" },
};
/** The diamond of the similar papers (connections-similar.ts): an estimate, no line of the map. */
export const WV_CONN_SIMILAR = "light-dark(#b0287a, #f28cc4)";

/** The counts and tiles beside a section's title and in Connections: part of PLUGIN_CSS, and alone in Zotero 10's reader
 *  window, which has no PLUGIN_CSS (reader.ts, wv-reader-pane-style). */
export const WV_SCOPE_COUNTS_CSS = [
    // The levels' counts beside a section's title (pane-scope.ts
    // _wvScopeSetCounts; MJT 2026-10-29, "I would like to use icons to make
    // it more compact"): each level's icon in the title's muted colour, its
    // number after it, no wrap. The icons at 14 px on purpose: Zotero's
    // 16-px icons lose some sharpness there at 1x, but 16 px was tried
    // (dev.117) and MJT kept 14 ("Go back to 14 px. It felt better",
    // 2026-10-30).
    ".wv-scope-counts { display: inline-flex; align-items: center; gap: 2px; margin-inline-start: 4px; flex: none; white-space: nowrap; color: var(--fill-secondary); font-weight: normal; }",
    ".wv-scope-count { display: inline-flex; align-items: center; gap: 2px; padding: 0 3px; border: 1px solid transparent; border-radius: 4px; }",
    // The counts that do not add up to the title's -- the links and Zotero's
    // references, the internal links, the broken links -- at the end of the
    // title's line (pane-scope.ts _wvScopeSetCounts; MJT 2026-10-30).
    ".wv-scope-counts-end { margin-inline-start: auto; padding-inline-start: 6px; }",
    // A header carrying counts never sets the pane's width (pane-scope.ts
    // _wvScopeFitWire; MJT 2026-10-30): Zotero's title box (`flex: 1`)
    // contained, a count dropped to fit hidden.
    ".title-box[data-wv-counts] { contain: inline-size; min-width: 0; overflow: hidden; }",
    ".wv-scope-count[hidden] { display: none; }",
    // A set a row or a reference holds only one of -- the levels, the two
    // kinds -- on the funnel filter's grey card (.wv-filter-or-group's tint
    // and corners; pane-scope.ts _wvScopeSetCounts, MJT 2026-11-02).
    ".wv-scope-or-group { background: rgba(127,127,127,0.18); border-radius: 5px; padding: 0 1px; }",
    ".wv-scope-kinds { display: inline-flex; align-items: center; gap: 2px; }",
    ".wv-scope-or-group[hidden] { display: none; }",
    // Zotero's summary is transparent while the section is open
    // (_collapsibleSection.scss) but kept its width and its 8-px gap -- the
    // "empty space" before the end counts (MJT 2026-10-30).
    "collapsible-section[open] > .head > .title-box[data-wv-counts] > .summary { display: none; }",
    // The last resort, the counts that may go gone: the title cut (Zotero's
    // title is a flex box -- its icon, its text -- so clipped, no "…").
    // (Zotero's `collapsible-section > .head .title-box .title { flex: 0 0
    // auto }` outranks a shorter selector.)
    "collapsible-section > .head > .title-box[data-wv-tight] > .title { flex-shrink: 1; min-width: 0; overflow: hidden; white-space: nowrap; }",
    // The broken links' icon and number in red, the convention for a broken
    // thing (MJT 2026-10-30, the number too: "Also make the count for broken
    // links in red"); Zotero's own red, its item tree's cross for a missing
    // file (_item-tree.scss `cross: --accent-red`). On the children, so a
    // count shown alone (`data-selected`, the primary text) stays red.
    ".wv-scope-count[data-kind='broken'] :is(.wv-scope-count-icon, .wv-scope-count-n) { color: var(--accent-red, #db2c3a); }",
    // Each count is a filter toggle, the items list's (pane-scope.ts; MJT
    // 2026-10-30, "just the same filtering as in the items list"), in the
    // filter funnel's states (lib/style.ts wvFilterTileRules): shown alone,
    // the accent wash and border; hidden, the red slash.
    ".wv-scope-count[role='button'] { cursor: default; }",
    ".wv-scope-count[role='button']:hover { background: rgba(127,127,127,0.14); }",
    ".wv-scope-count[role='button']:focus-visible { outline: 2px solid var(--color-focus-border, var(--color-accent, #4072e5)); outline-offset: -1px; }",
    ".wv-scope-count[data-selected='true'] { color: var(--fill-primary); background: rgba(94,106,210,0.34); border-color: rgba(94,106,210,0.95); }",
    ".wv-scope-count[data-selected='true']:hover { background: rgba(94,106,210,0.45); }",
    ":root.wv-ui-dark .wv-scope-count[data-selected='true'] { background: rgba(120,134,255,0.40); border-color: rgba(150,162,255,1); }",
    ".wv-scope-count[data-excluded='true'] { border-color: rgba(220,72,72,0.7); background: linear-gradient(to top right, transparent calc(50% - 1px), rgba(220,72,72,0.85) calc(50% - 1px), rgba(220,72,72,0.85) calc(50% + 1px), transparent calc(50% + 1px)), rgba(220,72,72,0.10); }",
    // Forced colors take away the grounds and the slash above: an edge at rest,
    // the button's own two colors swapped when shown alone (readable whatever
    // the system's palette), the slash and a dashed edge when hidden. As strong
    // as the dark theme's rule above, whose ground must not win.
    "@media (forced-colors) {",
    ".wv-scope-count[role='button'] { border-color: ButtonText; }",
    ":is(:root, :root.wv-ui-dark) .wv-scope-count:is([data-selected='true'], [aria-pressed='true']) { color: ButtonFace; background: ButtonText; border-color: ButtonText; }",
    ":is(:root, :root.wv-ui-dark) .wv-scope-count[data-excluded='true'] { forced-color-adjust: none; color: ButtonText; border: 1px dashed ButtonText; background: linear-gradient(to top right, transparent calc(50% - 1px), ButtonText calc(50% - 1px), ButtonText calc(50% + 1px), transparent calc(50% + 1px)), ButtonFace; }",
    ":is(:root, :root.wv-ui-dark) .wv-scope-count:is([data-selected='true'], [aria-pressed='true'], [data-excluded='true']) > * { color: inherit; }",
    "}",
    // The item's own count carries its item-type icon (a CSS icon,
    // components/icons getCSSItemTypeIcon): drawn at the counts' 14 px.
    // No background-size: Zotero's item-type rule is several layers, its
    // other variants preloaded at 0 px; one size here showed them all (the
    // light theme's white page under the dark outline, 2026-10-30). Its
    // own `contain` fits the box.
    ".wv-scope-count .wv-scope-count-type { width: 14px; height: 14px; min-width: 14px; margin: 0; }",
    // A level shown alone hides Zotero's own list -- the item's own tags or
    // related items, which no count stands for -- and its "This item" head.
    "collapsible-section[data-wv-scope-hide-own] > .body, collapsible-section[data-wv-scope-hide-own] > .wv-scope-own { display: none; }",
    ".wv-scope-count-icon { width: 14px; height: 14px; -moz-context-properties: fill, fill-opacity; fill: currentColor; }",
];

export const PLUGIN_CSS = [
    WV_BTN_CSS,
    // Watch for Citations (feeds.ts): an entry's icon and its tick share one place. Windows shows the icon, or the tick when
    // it is on (toolkit menu.css); Linux draws an empty box over the icon, so it is made to do the same.
    "@media (-moz-platform: linux) {",
    "  #wv-fd-mi-watch > .menu-icon { appearance: none; }",
    "  #wv-fd-mi-watch[checked] > .menu-icon { content: url(\"chrome://global/skin/icons/check.svg\"); list-style-image: url(\"chrome://global/skin/icons/check.svg\"); fill: currentColor; }",
    "}",
    "." + BTN_CLASS + " {",
    "  cursor: pointer; border: none; background: transparent;",
    "  font-size: 14px; padding: 1px 3px; margin-left: 4px;",
    "  line-height: 1; flex-shrink: 0; opacity: 1;",
    "  border-radius: 3px;",
    "  transition: background 0.15s;",
    "}",
    "." + BTN_CLASS + ":hover {",
    "  background: rgba(0, 0, 0, 0.07);",
    "}",
    ":root.wv-ui-dark ." + BTN_CLASS + ":hover {",
    "  background: rgba(255, 255, 255, 0.08);",
    "}",
    "." + BTN_TREE_CLASS + " { font-size: 12px; vertical-align: middle; }",
    // The default-attachment marks on the rows of the item pane's
    // Attachments and Notes sections (attachments.ts _wvDefPaneDecorate):
    // a box on the title's line, as tall as it (the clicky-item mixin's
    // `.label`: padding-block 2px, one line), so a marked row is no taller;
    // `contain: inline-size` with its own width (item-pane sections rule),
    // the ▶️ emoji's own (17.85 px at 13 px, Windows, measured 2026-11-20),
    // the ▷ centred in the same; the ▷ dimmed as the items list's.
    ".wv-defpane-mark { flex: none; display: inline-flex; align-items: center; justify-content: center;"
        + " box-sizing: content-box; height: 1lh; padding-block: 2px; width: 1.4em; contain: inline-size;"
        + " white-space: nowrap; overflow: visible; user-select: none; }",
    ".wv-defpane-mark[data-wv-mark='auto'] { opacity: .5; }",
    // Active-filter accent dot on the filter toolbar button — mirrors
    // the reader filter button's `.wv-rf-active` dot. The dot element is
    // always present; only shown when the button is `.wv-filter-tb-active`.
    "#wv-filter-tb-button { position: relative; }",
    // Default placement targets the funnel icon's top-right corner
    // (icon at ~8 px left, 20 px wide -> right edge ~28 px, dot
    // anchored at left:24 sits just inside that corner). The button
    // also carries a dropmarker to the icon's right, so the dot is
    // anchored to the icon, not the button edge; _updateFilterToolbar-
    // ActiveState refines left/top from the live icon box.
    "#wv-filter-tb-button .wv-filter-tb-dot {",
    "  display: none; position: absolute; top: 3px; left: 24px;",
    "  width: 6px; height: 6px; border-radius: 50%;",
    "  background: var(--color-accent, #5e6ad2); pointer-events: none;",
    "}",
    "#wv-filter-tb-button.wv-filter-tb-active .wv-filter-tb-dot { display: block; }",
    // The funnel and Zotero's quick search share the items toolbar at any
    // width (MJT 2026-11-25, "Some bad positioning of the funnels"). In a
    // narrow items pane the button took its 40 px from the search's slot, and
    // the search's contents did not shrink with it: they spilled past the slot
    // and Zotero's own Advanced Search funnel slid under this one (Zotero
    // 10.0.8, a 960-px window: slot 146 px, contents 166 px, 14 px of
    // overlap; Zotero 11 the same below a ~1000-px window).
    // (1) The button is as narrow as Zotero's plain toolbar buttons. Zotero
    // gives every menu button of that toolbar 40 px (`#zotero-items-toolbar
    // toolbarbutton[type="menu"]`); the doubled id out-ranks it. `type="menu"`
    // stays: it is the toggle. Its ▾ BESIDE the icon, centred on it, as the
    // reader toolbar's funnel draws it (reader-panels.ts .wv-rf-chev: the
    // funnel, then the chevron, 8 px, in a 28-px button) and as the 40-px
    // button had it: 2 + 16 + 8 + 2 = 28 px. Until 1.3.0-peoplenet.10 the ▾
    // sat in the icon's lower corner (MJT 2026-11-25: "The arrow position for
    // the funnel in the library tab is different from before, and from the
    // one in a reader tab").
    "#wv-filter-tb-button#wv-filter-tb-button { width: 28px; min-width: 28px; padding-inline: 2px; justify-content: flex-start; align-items: center; }",
    "#wv-filter-tb-button > .toolbarbutton-menu-dropmarker {",
    "  position: static; margin: 0; flex: none;",
    "}",
    // (2) The search's contents follow its slot. Zotero means them to
    // (`quick-search-textbox #search-wrapper { min-width: 0 }`, "Let the
    // wrapper shrink below its content width when the items pane is
    // squeezed"), but the wrapper sits in a XUL <deck>, which "sizes to its
    // largest panel and doesn't clamp the panel" (Zotero's own words, the
    // reason it lays the deck out as flex while Advanced Search is open), so
    // the field kept its 146-px width plus padding and spilled. The same
    // flex layout for the plain search, the indicator out of it as Zotero
    // has it then; and the slot may go below its 146-px base, so the toolbar
    // ends inside the items pane. Zotero's 146-px `width` stays (without it
    // the field's own wide intrinsic size held the toolbar at 493 px); the
    // toolbar that holds the button gives up its automatic minimum instead --
    // it is a flex item of a row, and that minimum, the sum of its children's
    // widths, kept it 1 px past a 393-px items pane (Zotero 10). Only the
    // search with this button after it, never while Advanced Search is open
    // (Zotero's own rules hold there). Guard: test/filter-funnel-fit.spec.js.
    ":has(> #wv-filter-tb-button) { min-width: 0; }",
    "quick-search-textbox:not([advanced-search-open]):has(+ #wv-filter-tb-button) { min-width: 0; }",
    "quick-search-textbox:not([advanced-search-open]):has(+ #wv-filter-tb-button) #search-deck {",
    "  display: flex; min-width: 0;",
    "}",
    "quick-search-textbox:not([advanced-search-open]):has(+ #wv-filter-tb-button) #advanced-search-indicator { display: none; }",
    "quick-search-textbox:not([advanced-search-open]):has(+ #wv-filter-tb-button) :is(#search-wrapper, search-textbox) {",
    "  flex: 1 1 auto; min-width: 0;",
    "}",
    // Inline-flex wrapper so multiple sidebar/right-pane icons (comment +
    // relations + ...) sit side-by-side rather than stacking vertically
    // when the host slot is block-level (e.g. Zotero's reader
    // `.custom-sections`, which wraps each plugin append() in its own
    // `.section` div).
    ".wv-icon-group {",
    "  display: inline-flex; align-items: center; gap: 2px;",
    "  flex-shrink: 0;",
    "}",
    // Annotation-header relations icon: same chrome glyph Zotero uses
    // for the item-pane Related section, in amber to match the rest
    // of our reader-side affordances. Sized in CSS pixels (not 1em)
    // because it shares the sidebar header row with native Zotero
    // controls that themselves are pixel-sized.
    ".wv-btn-relations { color: #7a4a00; }",
    ".wv-btn-relations .wv-relations-svg {",
    "  width: 14px; height: 14px; display: block; flex-shrink: 0;",
    "}",
    ":root.wv-ui-dark .wv-btn-relations { color: #ffb84d; }",
    // Item-pane annotation card's Links and Backlinks buttons (2026-10-23 /
    // 10-28): the columns' neutral colour, the Related button's size.
    ".wv-btn-ref { color: var(--fill-secondary); }",
    ".wv-btn-ref .wv-bl-btn-svg { width: 14px; height: 14px; display: block; flex-shrink: 0; }",
    // Relations popup — laid out like the item pane's "Related"
    // section (scss/elements/_collapsibleSection.scss +
    // _notesBox.scss): a header [related icon] "<N> Related" + "+" add
    // button, then a 12px-indented list of type-icon-titled rows that
    // navigate into the library on click. Row titles WRAP (multi-line)
    // like the item pane's; header text + "+" use --fill-secondary
    // (Zotero's muted-grey UI colour); the "+" is the same 20px box /
    // 16px plus.svg as the item pane's section add button. No collapse
    // caret (it's a popup).
    ".wv-relations-popup {",
    "  padding: 5px 6px 6px; line-height: 1.4; white-space: normal;",
    "}",
    ".wv-relations-header {",
    "  display: flex; align-items: center; gap: 6px; padding: 3px 6px 5px;",
    "  border-bottom: 1px solid rgba(127, 127, 127, 0.28);",
    "  margin-bottom: 4px;",
    "}",
    ".wv-relations-header-icon {",
    "  width: 16px; height: 16px; flex-shrink: 0;",
    "  -moz-context-properties: fill, fill-opacity, stroke, stroke-opacity;",
    "  fill: currentColor; color: #7a4a00;",
    "}",
    ":root.wv-ui-dark .wv-relations-header-icon { color: #ffb84d; }",
    // "<N> Related" — Zotero's section-header look: --fill-secondary
    // (a muted grey) at the inherited size, semibold.
    ".wv-relations-header-title {",
    "  flex: 1; min-width: 0; font-weight: 600;",
    "  color: var(--fill-secondary, #5a5a5a);",
    "  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;",
    "}",
    ":root.wv-ui-dark .wv-relations-header-title { color: var(--fill-secondary, #bdbdbd); }",
    // "+" — exactly the item-pane "Related" section add button: a 20px box
    // with 2px padding (16px icon area), border-radius 2px, --fill-secondary
    // tint. The glyph is an inline plus.svg with fill="currentColor" (see
    // _makePlusSvg) — the chrome:// background-image + context-fill approach
    // drew an invisible box in the reader-window popup (dev.34 regression).
    ".wv-relations-add {",
    "  flex-shrink: 0; cursor: pointer; user-select: none; box-sizing: border-box;",
    "  width: 20px; height: 20px; padding: 2px; border-radius: 2px;",
    "  color: var(--fill-secondary, #5a5a5a);",
    "}",
    ".wv-relations-add svg { display: block; width: 100%; height: 100%; }",
    ":root.wv-ui-dark .wv-relations-add { color: var(--fill-secondary, #bdbdbd); }",
    ".wv-relations-add:hover { background-color: rgba(127, 127, 127, 0.2); }",
    // Greyed as Zotero's reader greys a button (button:disabled).
    ".wv-relations-add[aria-disabled=true], .wv-rel-remove[aria-disabled=true] {",
    "  opacity: 0.5; cursor: default; background-color: transparent;",
    "}",
    ".wv-relations-list {",
    "  display: flex; flex-direction: column; gap: 2px;",
    "  padding-inline-start: 12px;",   // matches related-box .body's 12px indent
    "}",
    ".wv-rel-row {",
    "  display: flex; align-items: flex-start; gap: 4px;",
    "  padding: 3px 4px; border-radius: 3px;",
    "  cursor: pointer; user-select: none;",
    "}",
    ".wv-rel-row:hover { background: rgba(0, 0, 0, 0.07); }",
    ":root.wv-ui-dark .wv-rel-row:hover { background: rgba(255, 255, 255, 0.08); }",
    // Per-row remove button (issue #9) — same minus-circle glyph as the
    // item pane's Related section; hidden until the row is hovered or it
    // has keyboard focus.
    ".wv-rel-remove {",
    "  flex-shrink: 0; margin-left: auto; box-sizing: border-box;",
    "  width: 18px; height: 18px; padding: 1px;",
    "  border-radius: 2px; cursor: pointer; user-select: none;",
    "  text-align: center; line-height: 16px; font-size: 14px;",
    "  color: var(--fill-secondary, #5a5a5a);",
    "  visibility: hidden;",
    "}",
    ".wv-rel-remove .wv-rel-remove-icon {",
    "  display: block; width: 16px; height: 16px;",
    "  -moz-context-properties: fill, fill-opacity;",
    "  fill: currentColor;",
    "}",
    ".wv-rel-row:hover .wv-rel-remove,",
    ".wv-rel-remove:focus { visibility: inherit; }",
    ".wv-rel-remove:hover { background-color: rgba(127, 127, 127, 0.25); }",
    ":root.wv-ui-dark .wv-rel-remove { color: var(--fill-secondary, #bdbdbd); }",
    ".wv-rel-icon {",
    "  width: 16px; height: 16px; flex-shrink: 0; margin-top: 1px;",
    "  -moz-context-properties: fill, fill-opacity, stroke, stroke-opacity;",
    "  fill: currentColor;",
    "}",
    ".wv-rel-title {",
    "  flex: 1; min-width: 0;",
    "  white-space: normal; overflow-wrap: anywhere; word-break: break-word;",
    "}",
    ".wv-rel-empty {",
    "  padding: 4px 6px; opacity: 0.6; font-style: italic;",
    "}",
    // Clickable column counts (Tags / Related / Backlinks, 2026-10-22;
    // modules/count-popups.ts): the number reads as a link, and its popup
    // groups the entries under where they sit, capped to scroll.
    ".wv-col-count { cursor: pointer; }",
    ".wv-col-count:hover { text-decoration: underline; }",
    // The count columns' numbers centred, as Zotero centres its own count
    // columns (_item-tree.scss: .cell.numNotes / .hasAttachment
    // text-align: center; MJT 2026-10-26, "What is the standard alignment
    // for count columns?" -> "Ok to fix"). Their header icons already are.
    // A number too wide for its cell still starts at the left edge and ends
    // in "…": an overflowing line is start-aligned (CSS Text 3, 7.1).
    ".virtualized-table .cell.wv-count-cell, .cell.wv-count-cell { text-align: center; }",
    ".wv-count-list { max-height: min(60vh, 460px); overflow-y: auto; }",
    // A count popup scrolls in one place, its list: the shared container's
    // 400-px cap (the comment popup's, below) nested a second scroller
    // around the 460-px list, and the header scrolled away (MJT 2026-11-03,
    // "Why 2 scrollbars?").
    ".wv-popup-container.wv-count-popup { max-height: none; overflow: visible; }",
    ".wv-count-group { display: flex; flex-direction: column; gap: 1px; }",
    ".wv-count-group + .wv-count-group { margin-top: 4px; }",
    // The Related popup's rows at the item pane Related section's geometry
    // (Zotero's related-box rows: _notesBox.scss + the clicky-item mixin, a
    // 4/3 line and 2 px above and below it, 2 more in the comfortable
    // density, no gap between rows -- 21.3 / 25.3 px a line at 13 px; MJT
    // 2026-11-02, "The vertical spacing between related items when clicking
    // on the count column number should be the same as in the item pane
    // Related section"; 26.8-px rows 1 px apart until dev.140).
    ".wv-count-list[data-kind='related'] .wv-count-group { gap: 0; }",
    ".wv-count-list[data-kind='related'] .wv-rel-row { padding-block: 2px; }",
    ".wv-count-list[data-kind='related'][data-wv-density='comfortable'] .wv-rel-row { padding-block: 4px; }",
    ".wv-count-list[data-kind='related'] .wv-rel-title { line-height: 1.3333333333; }",
    ".wv-count-group-head {",
    "  display: flex; align-items: center; gap: 4px; padding: 2px 4px;",
    "  color: var(--fill-secondary, #5a5a5a); font-size: 0.92em;",
    "}",
    ".wv-count-group-head .wv-rel-icon { opacity: 0.85; }",
    ".wv-count-group-title { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }",
    // An annotation heading's grey end, a row's line (count-popups.ts
    // _wvCountHeadChip; MJT 2026-10-30): its file, cut first, then its page,
    // kept whole -- one shade lighter than the heading's own grey. The file
    // at most ~6 em, as in the rows (MJT 2026-11-02, "Fixed, ~6 em").
    ".wv-count-group-chip { flex: 0 0 auto; max-width: 60%; display: flex; min-width: 0; overflow: hidden; white-space: nowrap; color: var(--fill-tertiary, #8c8c8c); }",
    ".wv-count-group-file, .wv-count-group-place { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: pre; }",
    ".wv-count-group-file { max-width: 6em; }",
    ".wv-count-group-file + .wv-count-group-place { flex-shrink: 0; }",
    // The External Links popup's rows (count-popups.ts, 2026-10-30): the
    // link as written on one line, cut, the text around it under it.
    ".wv-count-row.wv-ext-row { align-items: flex-start; }",
    ".wv-ext-row-icon { width: 16px; height: 16px; flex: none; margin-top: 1px; color: var(--fill-secondary); }",
    ".wv-ext-text { display: flex; flex-direction: column; min-width: 0; flex: 1 1 auto; }",
    ".wv-ext-text > .wv-rel-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }",
    // A tag row's icon at Zotero's Tags-section size (12 px, _tagsBox.scss),
    // centred in the 16-px slot the other rows' icons use.
    ".wv-count-row .wv-count-tag-icon { width: 12px; height: 12px; margin: 3px 2px 0; }",
    // The group's share of the total, at the right end of its heading.
    ".wv-count-group-n { margin-inline-start: auto; padding-inline-start: 10px; flex-shrink: 0; font-variant-numeric: tabular-nums; }",
    ".wv-count-group-head ~ .wv-count-row { margin-inline-start: 14px; position: relative; }",
    // A heading's rows hang on the collections pane's indent guide (MJT
    // 2026-10-29, screenshot of this popup: "can you add a vertical line like
    // in the collections pane?"), under the heading's icon (its 4-px padding
    // + 7, the guide's place in a 16-px column; the rows 14 px in): each row
    // draws its own length and the 1-px gap above it.
    ".wv-count-group-head ~ .wv-count-row::before { content: ''; position: absolute; inset-inline-start: -3px; top: -1px; bottom: 0; width: 1px; background: " + WV_GUIDE_COLOR + "; }",
    // A widened Tags or Related section's block of children (pane-scope.ts):
    // the count popups' groups at the item pane's row geometry (src-ts.md
    // "Item-pane sections take Zotero's row geometry") -- a heading where a
    // native row sits (body 12 px in, 4 px padding and icon gap), its rows
    // one 16-px level step in, the guide under the heading's icon.
    // `contain: inline-size`: a long part name never sets the pane's
    // minimum width, it is cut and its count stays in view (the block took
    // a Tags section from 422 to 514 px in a 475-px pane, dev.100; the
    // dev.52 rule, backlinks.ts BL_CSS).
    ".wv-scope-block { display: flex; flex-direction: column; gap: 1px; padding-inline-start: 12px; padding-block: 2px 4px; contain: inline-size; }",
    ".wv-scope-block .wv-count-group-head { gap: 4px; padding: 2px 4px; border-radius: 5px; cursor: default; }",
    ".wv-scope-block .wv-count-group-head:hover { background: var(--fill-quinary); }",
    ".wv-scope-block .wv-count-group-head ~ .wv-count-row { margin-inline-start: 16px; padding-inline-start: 4px; border-radius: 5px; }",
    ".wv-scope-block .wv-count-group-head ~ .wv-count-row::before { inset-inline-start: -5px; }",
    // A part's tags drawn as Zotero's Tags rows draw theirs: the 12-px icon
    // at the row's start, the name 4 px after it (_tagsBox.scss), so they sit
    // level with Zotero's own under "This item".
    ".wv-scope-block .wv-count-row .wv-count-tag-icon { margin: 3px 0 0; }",
    // A part's entry wraps as Zotero's Related title does, cut at 10 lines
    // (the clicky-item mixin's `.label`, _mixins.scss; MJT 2026-10-29,
    // "What I'd suggest: Ok"). Links and Backlinks keep one line a row.
    ".wv-scope-block .wv-count-row .wv-rel-title { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 10; overflow: hidden; }",
    // "This item" over Zotero's own list while widened (pane-scope.ts
    // _wvScopeOwnHeading; MJT 2026-10-29, "This Item classification should
    // also appear in the Related section"), at the parts' headings' place;
    // Zotero's rows one 16-px step in under it, hung on the guide under its
    // icon (the body's left + 7 = the icon's centre column).
    ...WV_SCOPE_COUNTS_CSS,
    ".wv-scope-own { padding-inline-start: 12px; padding-block-start: 2px; contain: inline-size; }",
    ".wv-scope-own .wv-count-group-head { gap: 4px; padding: 2px 4px; border-radius: 5px; }",
    // Typed relations (relations.ts): the Related section's group headings drawn
    // as the "This item" heading above (MJT D6 2026-12-09, "A: like "This item""),
    // Zotero's rows untouched; a part's pages and the "inferred" mark muted after
    // the title, as the Backlinks rows' ends (.wv-bl-end-chip). Contained: a long
    // heading never widens the item pane (src-ts-ui.md).
    "related-box .body > .wv-tr-head { gap: 4px; padding: 2px 4px; border-radius: 5px; contain: inline-size; }",
    "related-box .body > .wv-tr-head ~ .wv-tr-head { margin-top: 4px; }",
    "related-box .body > .row > .box > .wv-tr-end { flex: 0 0 auto; margin-inline-start: 4px; white-space: nowrap; color: var(--fill-secondary, #6b6b6b); font-size: 0.92em; }",
    "related-box .body > .row > .box > .wv-tr-inferred { font-style: italic; color: var(--fill-tertiary, #8c8c8c); }",
    "collapsible-section[data-wv-scope-wide] > .body { margin-inline-start: 16px; position: relative; }",
    "collapsible-section[data-wv-scope-wide] > .body::before { content: ''; position: absolute; inset-inline-start: 7px; top: -1px; bottom: 0; width: 1px; background: " + WV_GUIDE_COLOR + "; }",
    // The Backlinks and Links popups take the width of their longest line,
    // as the Tags, Related and External Links popups do, between the popup
    // box's 300- and 520-px limits, each line still cut there (MJT
    // 2026-11-04: "The counts popup do not have the same width. Why?" ->
    // "Let Backlinks and Links grow like the others"). Their lines carry the
    // item pane's `contain: inline-size` (backlinks.ts BL_CSS, dev.52), which
    // gave the box no width: both opened at 300 px whatever they listed.
    // Lifted here, in the popup only; the pane keeps it.
    ".wv-count-popup :is(.wv-bl-owner, .wv-bl-end, .wv-bl-head, .wv-bl-target-hl, .wv-bl-hgroup > .wv-count-group-head) { contain: none; }",
    // Link colours via CSS custom properties — `:root.wv-ui-dark`
    // swaps the values, so `var(--wv-link-*)` references everywhere
    // (class rules + inline styles set via JS) react to theme
    // changes automatically without re-rendering. Light variants
    // hit ≥ 4.5:1 against white; dark variants ≥ 4.5:1 against
    // ~#1e1e1e.
    ":root { " + wvLinkVars("light") + " }",
    ":root.wv-ui-dark { " + wvLinkVars("dark") + " }",
    // URL-span styling is intentionally global so it applies everywhere we
    // mark URLs (items tree, right pane, reader sidebar, in-PDF popup).
    // !important defends against Zotero's own `.comment { color: ... }` rule.
    ".wv-url-span { cursor: pointer !important; }",
    ".wv-url-span.wv-link-http   { color: var(--wv-link-http)   !important; }",
    ".wv-url-span.wv-link-zotero { color: var(--wv-link-zotero) !important; }",
    ".wv-url-span.wv-link-app    { color: var(--wv-link-app)    !important; }",
    ".wv-link { cursor: pointer !important; }",
    // Inline-markdown rendering (on by default via enableCommentMarkdown).
    ".wv-md-bold { font-weight: 700; }",
    ".wv-md-italic { font-style: italic; }",
    ".wv-md-strike { text-decoration: line-through; opacity: 0.85; }",
    ".wv-md-code {",
    "  font-family: ui-monospace, 'SF Mono', Consolas, 'Liberation Mono', monospace;",
    "  font-size: 92%; padding: 0 3px; border-radius: 3px;",
    "  background: rgba(127,127,127,0.15);",
    "}",
    // v0.0.106: preview-panel rendering. .content stays plain text and
    // editable; .wv-md-preview is a sibling that shows the formatted view.
    // We swap them based on focus (see wv-editing class). The preview
    // mimics .content's typography so toggling between them is visually
    // seamless. inherit cascades font/size/color from Zotero's editor.
    ".wv-md-preview {",
    "  font: inherit; color: inherit; line-height: inherit;",
    "  white-space: pre-wrap; word-wrap: break-word; overflow-wrap: break-word;",
    "}",
    // When a comment has a preview attached, hide the raw .content; the
    // preview takes its place. On focusin (wv-editing class set by
    // sidebarFocusIn), swap them so the editable .content shows.
    // The preview uses -webkit-box + line-clamp to mirror Zotero's own
    // truncation on .content (~3 lines in the reader sidebar). The
    // editing-state rule has higher specificity (3 classes vs 2) so it
    // wins over the line-clamp display when the user is editing.
    // Hide whatever the annotation editor renders, EXCEPT our preview.
    // Naming `.content` alone stopped working: Zotero 10.0.1-beta.2 renders
    // the comment in unclassed <div>s beside `.content` inside `.editor`, so
    // `.content` was dutifully hidden (measured h=0) while two 359px divs
    // rendered the full text under our 48px preview -- every annotation with
    // a long comment looked permanently expanded (MJT, 2026-08-22).
    // Structural selector so a future rename cannot break it again.
    ".comment.wv-comment-preview .content { display: none; }",
    ".comment.wv-comment-preview > *:not(.wv-md-preview) { display: none; }",
    ".comment.wv-comment-preview .editor > *:not(.wv-md-preview) { display: none; }",
    ".comment.wv-comment-preview .wv-md-preview {",
    "  display: -webkit-box;",
    "  -webkit-box-orient: vertical;",
    "  -webkit-line-clamp: var(--wv-preview-line-clamp, 3);",
    "  overflow: hidden;",
    "}",
    // Lift the truncation when the row is selected — Zotero applies the
    // `selected` class to the .annotation row on click, mirroring its own
    // expand-on-click behaviour. (Verified via the v0.0.141 sel-diag log.)
    ".annotation.selected .wv-md-preview { -webkit-line-clamp: unset; }",
    // In-PDF annotation popup: unclamped, grows then scrolls like Zotero's
    // own popup comment box (max 10 * 16px + 8px). Must out-rank the
    // three-class clamp above -- the two-class unclamp lost (issue #59).
    ".annotation-popup .comment.wv-comment-preview .wv-md-preview {",
    "  display: block; -webkit-line-clamp: unset;",
    "  max-height: 168px; overflow-y: auto;",
    "  content-visibility: visible;",
    "}",
    // The overflow-only icon is the user's escape hatch when the clamp
    // hides part of the comment. Once the row is selected (clamp lifted,
    // full content visible), the icon would just clutter — hide it.
    ".annotation.selected .wv-btn-sidebar[data-wv-icon-reason='overflow'] { display: none !important; }",
    ".comment.wv-comment-preview.wv-editing .content { display: block; }",
    ".comment.wv-comment-preview.wv-editing > *:not(.wv-md-preview) { display: revert; }",
    ".comment.wv-comment-preview.wv-editing .editor > *:not(.wv-md-preview) { display: revert; }",
    ".comment.wv-comment-preview.wv-editing .wv-md-preview { display: none; }",

    // Flex layout gives the icon its own slot the text physically can't enter.
    // Comment text lives in .wv-text-wrap which clips with ellipsis; icon is a
    // non-shrinking flex sibling.
    ".annotation-row.tight .cell.annotation-comment[data-has-rich],",
    ".annotation-row.tight .cell.annotation-comment[data-has-relations] {",
    "  display: flex; align-items: center; gap: 3px;",
    "}",
    ".wv-text-wrap {",
    "  flex: 1 1 auto; min-width: 0;",
    "  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;",
    "}",
    ".wv-tree-icon {",
    "  display: none; font-size: 10px; opacity: 1;",
    "  user-select: none; flex-shrink: 0;",
    "  line-height: 1; padding: 1px 3px; border-radius: 3px;",
    // Match the spacing every other after-comment item uses, so
    // [comment] [badge] [link icon] [rel icon] is evenly spaced
    // regardless of which subset of those elements is present.
    // 4px matches Zotero's items-tree convention for adjacent
    // inline items (`.item-icon`, tag swatches, emoji — all use
    // `margin-inline-end: 4px` in `_item-tree.scss`).
    "  margin-inline-start: 4px;",
    "  transition: background 0.15s;",
    "}",
    // Items-tree relations icon — anchored to the right edge of the
    // annotation-comment cell next to .wv-tree-icon. ALWAYS visible
    // when the annotation has related items (no pref / truncation
    // gating) — flex-shrink: 0 reserves a slot the .wv-text-wrap's
    // ellipsis can't encroach on, so the icon stays visible even when
    // the comment text overflows the column.
    ".wv-tree-rel-icon {",
    "  display: inline-flex; align-items: center; justify-content: center;",
    "  flex-shrink: 0; cursor: pointer;",
    "  padding: 1px 2px; border-radius: 3px;",
    // Same 4px gap that every other after-comment item uses.
    "  margin-inline-start: 4px;",
    "  color: #7a4a00;",
    "  transition: background 0.15s;",
    "}",
    ".wv-tree-rel-icon .wv-relations-svg {",
    "  width: 12px; height: 12px; display: block; flex-shrink: 0;",
    "}",
    ".wv-tree-rel-icon:hover { background: rgba(0, 0, 0, 0.07); }",
    ":root.wv-ui-dark .wv-tree-rel-icon { color: #ffb84d; }",
    ":root.wv-ui-dark .wv-tree-rel-icon:hover {",
    "  background: rgba(255, 255, 255, 0.08);",
    "}",
    // Items-tree Links and Backlinks icons on annotation rows (they have no
    // column cells, 2026-10-23 / 10-28): last after the Related icon, in the
    // columns' neutral colour.
    ".wv-tree-lk-icon, .wv-tree-bl-icon {",
    "  display: inline-flex; align-items: center; justify-content: center;",
    "  flex-shrink: 0; cursor: pointer;",
    "  padding: 1px 2px; border-radius: 3px;",
    "  margin-inline-start: 4px;",
    "  color: var(--fill-secondary);",
    "  transition: background 0.15s;",
    "}",
    ".wv-tree-lk-icon .wv-tree-lk-svg, .wv-tree-bl-icon .wv-tree-bl-svg { width: 14px; height: 14px; display: block; flex-shrink: 0; }",
    ".wv-tree-lk-icon:hover, .wv-tree-bl-icon:hover { background: rgba(0, 0, 0, 0.07); }",
    ":root.wv-ui-dark .wv-tree-lk-icon:hover, :root.wv-ui-dark .wv-tree-bl-icon:hover { background: rgba(255, 255, 255, 0.08); }",
    // The items-list HEADER must never size the centre pane. It is a
    // nowrap flex row whose intrinsic width is the sum of its cells'
    // label widths plus every fixed-width column (Weavero adds three:
    // Annotations 30 + Tags 44 + Related 30 = 104 px). Zotero's
    // `#zotero-items-pane-container` is `flex: 1 1 auto`, so once that
    // intrinsic width exceeds the pane's share of the window the pane
    // follows the HEADER instead of the splitters: the side panes are
    // squeezed below their stored widths, every column drag moves the
    // centre pane and every other column, and the table's own
    // ResizeObserver -> _updateWidth -> fractional --scrollbar-width
    // padding -> header width -> pane width loop makes titles on the
    // ellipsis boundary blink (MJT 2026-09-11, "Test12"; not reproducible
    // without Weavero, whose columns push the threshold past the user's
    // window width). Inline-size containment drops the header's intrinsic
    // contribution; it is already overflow:hidden, so nothing visible
    // changes while everything fits. Both tree ids: beta.4 renamed
    // item-tree-main-default to item-tree-main.
    "#item-tree-main-default .virtualized-table-header,",
    "#item-tree-main .virtualized-table-header {",
    "  contain: inline-size;",
    "}",
    // The FIRST column's minimum leaves as much TEXT visible as any other
    // column shows at Zotero's 30-px minimum. The twisty slot (16) and the
    // item-type icon (16 + a 4-px gap) are rendered in whichever column has
    // the lowest ordinal (`itemTree._renderCell`, `isFirstColumn`: the row
    // cell gets Zotero's `first-column` class, the header cell is simply the
    // first child), so with Creator moved first it is Creator that shrinks
    // to its icon (MJT, 2026-09-16) -- this is not a Title rule. Text starts
    // 36 px in (measured 2026-09-16; Zotero's own allowance,
    // --first-column-extra-width, is 28), so at 30 px the first column shows
    // the icon and nothing else while its neighbours still show 30 px of
    // text. 30 + 36 = 66 (after an 80-px floor chosen by eye and a bare 30
    // were both rejected). Header and rows get the same floor so they stay
    // aligned.
    //
    // PAIRED with `_wvPatchFirstColumnMinWidth` (filter.ts): Zotero's
    // resizer clamps a drag at the column MODEL's minWidth + COLUMN_PADDING
    // (16), never at CSS. A CSS floor alone lets a drag assign the column
    // less than the floor while the cell holds -- over-constrained row,
    // every other column squeezed (real-drag trace, 2026-09-16). 50 + 16 =
    // 66. Change one, change the other.
    //
    // `:where()`, specificity 0: the floor YIELDS to a width Zotero sets
    // itself. A static-width column (Year) and a fixed-width one are sized by
    // `flex: 0 0; min-width = max-width = <width> !important` in their own
    // column rule (`.year-<key>`, one class; virtualized-table.jsx
    // Columns#onResize). With an id in the selector this floor out-ranked
    // it, and a first Year column stayed at 66 px whatever a drag asked:
    // Title gave up the width and the drag's end stored 66 (issue #81,
    // Weavero 1.3.3). Such a column keeps the floor through its model twin
    // above (a drag stops at 66). A flexible column's rule sets only
    // flex-basis, and this important floor still beats Zotero's plain
    // `.cell { min-width: 30px }`. Guard: test/items-first-static-column.spec.js.
    ":where(#item-tree-main-default .virtualized-table-header > .cell:first-child,",
    "#item-tree-main-default .row > .cell.first-column,",
    "#item-tree-main .virtualized-table-header > .cell:first-child,",
    "#item-tree-main .row > .cell.first-column) {",
    "  min-width: 66px !important;",
    "}",
    // Items-list custom column header icons. iconPath plugs the
    // icon URL into a `<span class=\"icon icon-bg\" style=\"background-
    // image: url(...)\">` inside the header cell. The Zotero SVGs
    // we use declare fill=\"context-fill\", so without
    // `-moz-context-properties: fill` set on the host span, the
    // fill falls back to black — invisible on dark themes.
    //
    // Match by the svg URL in the inline style attribute since
    // each plugin column's dataKey contains a literal `\\@`,
    // awkward to escape in a CSS class selector.
    //
    // \"Related\" → --accent-wood, mirroring the item-pane Related
    // section header (scss/abstracts/_variables.scss:
    // $item-pane-sections \"related\": --accent-wood).
    // \"Annotations\" → --tag-yellow, Zotero's highlight-annotation
    // yellow (scss/themes/_light.scss: #ffd400; _dark.scss:
    // #ffd400bf with alpha for softer dark-mode contrast). Same
    // hex Zotero stores on the default highlight annotation
    // (annotationColor). Both variables are already theme-aware,
    // so no :root.wv-ui-dark override is needed.
    ".virtualized-table-header .cell-icon",
    "  .icon-bg[style*=\"universal/related.svg\"] {",
    "  -moz-context-properties: fill, fill-opacity;",
    "  fill: var(--accent-wood);",
    "}",
    // Annotations column header — the SVG uses `fill="context-fill"`
    // and `.icon-bg` doesn't set `-moz-context-properties` by
    // default, so without an explicit fill the icon resolves to
    // black (invisible in dark mode). Use `--fill-secondary` so it
    // renders as a normal column glyph (white in dark, dark grey
    // in light), matching every other column header.
    ".virtualized-table-header .cell-icon",
    "  .icon-bg[style*=\"universal/annotate-highlight.svg\"] {",
    "  -moz-context-properties: fill, fill-opacity;",
    "  fill: var(--fill-secondary);",
    "}",
    // Format-state styling — A3 (amber disc) + M1 (bold sans M).
    // The selector list covers every surface where we drop a 🔗 icon: the
    // items-tree icon, the generic .wv-btn family (sidebar / popup / pane /
    // tree / text-annotation), and the in-PDF marker badge.
    // Chain SVG sizing — 1em scales with the surrounding font-size, so
    // the icon stays visually consistent with the emoji it replaced.
    // flex-shrink stops it collapsing inside the row's flex layout;
    // display:block kills the 1px inline-baseline gap.
    ".wv-link-svg {",
    "  width: 1em; height: 1em; display: block; flex-shrink: 0;",
    "}",
    ":root.wv-icons-only .annotation-row.tight .cell.annotation-comment[data-icon-wanted] .wv-tree-icon,",
    ".annotation-row.tight .cell.annotation-comment[data-truncated=\"true\"] .wv-tree-icon {",
    "  display: inline-block; cursor: pointer;",
    "}",
    // Always show a hand cursor on any visible tree icon. Catches the
    // M-on-amber variant whose display:inline-flex !important rule
    // doesn't go through the visibility selectors above.
    ".wv-tree-icon { cursor: pointer; }",
    // Hover bg is literal (not via var(--fill-quinary)) — Zotero's
    // own variable resolves to ~5.88% alpha which is too subtle on
    // small icons. 7% / 8% gives a visible-but-restrained hover halo
    // that matches the inner-iframe values from _applyDynamicReaderTheme.
    ":root.wv-icons-only .annotation-row.tight .cell.annotation-comment[data-icon-wanted] .wv-tree-icon:hover,",
    ".annotation-row.tight .cell.annotation-comment[data-truncated=\"true\"] .wv-tree-icon:hover {",
    "  background: rgba(0, 0, 0, 0.07);",
    "}",
    ":root.wv-ui-dark.wv-icons-only .annotation-row.tight .cell.annotation-comment[data-icon-wanted] .wv-tree-icon:hover,",
    ":root.wv-ui-dark .annotation-row.tight .cell.annotation-comment[data-truncated=\"true\"] .wv-tree-icon:hover {",
    "  background: rgba(255, 255, 255, 0.08);",
    "}",
    // Opacity is uniform at 1 across all themes — the hover
    // affordance is now purely the background fade-in (Zotero's
    // var(--fill-quinary) halo), so the dark-mode opacity bump
    // that lived here is no longer needed.
    // (URL hover tooltips are handled by Mozilla's native
    // `html-tooltip` — no custom styles needed; see the comment in
    // `_setupTreeClickDelegate` for the rationale.)
    // URL right-click context menu — shows "Copy Link" when the
    // user right-clicks a URL span. Mirrors the reader's context-menu
    // affordance ("Copy Link") for items list / right pane / sidebar
    // surfaces where Zotero's row context menu would otherwise show
    // unrelated item options.
    ".wv-url-menu {",
    "  position: fixed;",
    "  z-index: 1000001;",
    "  background: #ffffff;",
    "  color: #000;",
    "  border: 1px solid rgba(0, 0, 0, 0.20);",
    "  border-radius: 4px;",
    "  padding: 4px 0;",
    "  font: menu;",
    "  font-size: 12px;",
    "  min-width: 140px;",
    "  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.18);",
    "  display: none;",
    "}",
    ".wv-url-menu-item {",
    "  padding: 5px 18px;",
    "  cursor: default;",
    "  user-select: none;",
    "}",
    ".wv-url-menu-item:hover {",
    "  background: rgba(0, 0, 0, 0.08);",
    "}",
    ":root.wv-ui-dark .wv-url-menu {",
    "  background: #2b2b2b;",
    "  color: #fff;",
    "  border: 1px solid rgba(255, 255, 255, 0.30);",
    "  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.5);",
    "}",
    ":root.wv-ui-dark .wv-url-menu-item:hover {",
    "  background: rgba(255, 255, 255, 0.12);",
    "}",
    "@media (prefers-color-scheme: dark) {",
    "  .wv-url-menu {",
    "    background: #2b2b2b;",
    "    color: #fff;",
    "    border: 1px solid rgba(255, 255, 255, 0.30);",
    "    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.5);",
    "  }",
    "  .wv-url-menu-item:hover {",
    "    background: rgba(255, 255, 255, 0.12);",
    "  }",
    "}",
    // While our right-click menu is open we add .wv-context-menu-open to
    // <html>. Class name mirrors Zotero's reader convention (the reader
    // sets context-menu-open on its containers for the same purpose). The
    // CSS below revokes the pointer cursor on links and hides the URL
    // tooltip; the class is removed on menu close so the next mousemove
    // re-enables both, matching Zotero's "arrow cursor while menu is up,
    // hand cursor returns once you move the mouse" behaviour.
    ":root.wv-context-menu-open .wv-url-span,",
    ":root.wv-context-menu-open .wv-link {",
    "  cursor: default !important;",
    "}",
    "#" + PANEL_ID + " { min-width: 300px; max-width: 520px; }",
    // Zotero's own scrollers' colours (scss/elements/_itemDetails.scss) in every popup of Weavero's, and in Zotero's
    // list of tabs, which scrolls by Weavero's rule: without them their bars are white in the dark (seen on the
    // funnel's pictures, 2026-12-22). Inherited, so the popup's root is enough. The Researchers page has its own line
    // (people.ts .wv-pp-root); its funnels sit outside it.
    ":is(panel, menupopup):is([id^='wv-'], [class*='wv-']), [id^='wv-'][id$='-popup'], #" + PANEL_ID + ", #zotero-tabs-menu-panel {",
    "  scrollbar-color: var(--color-scrollbar) var(--color-scrollbar-background);",
    "}",
    ".wv-popup-container {",
    "  font-family: -apple-system, 'Segoe UI', Roboto, sans-serif;",
    "  font-size: 13px; padding: 12px; line-height: 1.6;",
    "  white-space: pre-wrap; max-height: 400px; overflow: auto;",
    "}",
    ".wv-popup-container code {",
    "  font-family: ui-monospace, 'SF Mono', Consolas, 'Liberation Mono', monospace;",
    "  font-size: 92%; padding: 1px 5px; border-radius: 3px;",
    "  background: rgba(127,127,127,0.15);",
    "}",
    ".wv-popup-container strong { font-weight: 600; }",
    ".wv-popup-container em { font-style: italic; }",
    ".wv-popup-container s { text-decoration: line-through; opacity: 0.85; }",
    ".wv-link { text-decoration: none; cursor: pointer; word-break: break-all; }",
    ".wv-link:hover { text-decoration: underline; }",
    ".wv-link-http   { color: var(--wv-link-http); }",
    ".wv-link-zotero { color: var(--wv-link-zotero); }",
    ".wv-link-app    { color: var(--wv-link-app); }",
    ".wv-extra-row { display: flex; align-items: baseline; gap: 6px; margin-top: 4px; }",
    ".wv-separator {",
    "  margin-top: 8px; padding-top: 8px;",
    "  border-top: 1px solid #ccc; font-size: 11px; color: #888;",
    "}",
    ".wv-copy-btn {",
    "  font-size: 10px; padding: 1px 5px; flex-shrink: 0;",
    "  border: 1px solid #aaa; border-radius: 3px;",
    "  cursor: pointer; background: transparent; color: inherit;",
    "}",
    ".wv-copy-btn:hover { background: rgba(128,128,128,0.15); }",
    // ---- Items-list filter bar (Linear-style chips) ------------------
    // Sits between the items toolbar and the items tree. Inline chips
    // for each active filter; "+ Filter" button opens a popover for
    // adding more conditions. Hidden rows use `wv-filter-hidden` —
    // virtualized-table positions each row absolutely so display:none
    // removes it without disturbing surrounding row positions.
    ".wv-filter-bar {",
    "  display: flex; align-items: center; gap: 6px;",
    "  padding: 4px 8px; flex-wrap: wrap;",
    "  border-bottom: 1px solid var(--fill-quinary, rgba(127,127,127,0.15));",
    "  min-height: 28px;",
    "}",
    ".wv-filter-add {",
    "  display: inline-flex; align-items: center;",
    "  padding: 3px 8px; cursor: pointer;",
    "  background: transparent; color: inherit;",
    "  border: 1px dashed rgba(127,127,127,0.5);",
    "  border-radius: 4px;",
    "  font: inherit; font-size: 12px;",
    "}",
    ".wv-filter-add:hover {",
    "  background: rgba(127,127,127,0.08);",
    "  border-color: rgba(127,127,127,0.8);",
    "}",
    // "Added By" badge appended to annotation rows in the items
    // tree. Stylised as a small pill in the accent-blue palette so
    // it reads as metadata, not as part of the annotation comment.
    // Background + colour are set inline (per user) by
    // `_ensureAnnotationRowPatched`. CSS only governs layout.
    // Same 4px margin-inline-start the other after-comment items
    // use so the spacing is uniform regardless of which subset
    // (badge, link icon, rel icon) is present. 4px matches
    // Zotero's items-tree convention. No margin-end so the next
    // item's own margin-start controls the gap.
    ".wv-annotation-added-by {",
    "  margin-inline-start: 4px;",
    "  padding: 1px 7px;",
    "  border-radius: 8px;",
    "  font-size: 11px; font-weight: 500;",
    "  align-self: center; flex-shrink: 0;",
    "  white-space: nowrap;",
    "}",
    // Per-user pill inside the built-in `addedBy` column. Shape
    // matches `.wv-annotation-added-by` (same padding, radius,
    // font-weight) so the two read as one design. Constrained to
    // `max-width: 100%` so the column width is never increased,
    // and carries its own ellipsis (the cell would normally
    // ellipsize a raw text node, but we replace that with this
    // span). `font-size: inherit` keeps the column's native size.
    ".wv-added-by-pill {",
    "  display: inline-block;",
    "  max-width: 100%; box-sizing: border-box;",
    "  padding: 1px 7px; border-radius: 8px;",
    "  font-weight: 500;",
    "  overflow: hidden; text-overflow: ellipsis;",
    "  white-space: nowrap; vertical-align: middle;",
    "}",
    // OR separator badge between groups in the chip bar.
    ".wv-filter-or {",
    "  font-size: 10px; font-weight: 700; letter-spacing: 0.06em;",
    "  padding: 2px 6px; border-radius: 3px; opacity: 0.65;",
    "  background: rgba(127,127,127,0.12);",
    "  align-self: center;",
    "}",
    // The + Group button is visually distinct from + Filter so the
    // user can tell apart "add condition to this group" vs "start a
    // new OR'd group".
    ".wv-filter-add-group {",
    "  border-style: solid;",
    "  opacity: 0.85;",
    "}",
    ".wv-filter-chip {",
    "  display: inline-flex; align-items: stretch;",
    "  border: 1px solid rgba(127,127,127,0.4);",
    "  border-radius: 4px; overflow: hidden;",
    "  cursor: pointer; font-size: 12px;",
    "  user-select: none;",
    "}",
    ".wv-filter-chip:hover { background: rgba(127,127,127,0.06); }",
    ".wv-chip-seg {",
    "  padding: 3px 7px; display: inline-flex;",
    "  align-items: center; gap: 3px;",
    "  border-right: 1px solid rgba(127,127,127,0.4);",
    "}",
    ".wv-chip-seg:last-child { border-right: none; }",
    ".wv-chip-field { font-weight: 500; opacity: 0.8; }",
    ".wv-chip-op { font-style: italic; opacity: 0.7; }",
    ".wv-chip-value { gap: 4px; }",
    // Per-user pill inside the Added By chip's value segment.
    // Same shape vocabulary as `.wv-annotation-added-by` and
    // `.wv-added-by-pill` so the three surfaces look consistent.
    ".wv-chip-value-user {",
    "  padding: 1px 7px; border-radius: 8px;",
    "  font-weight: 500;",
    "}",
    ".wv-chip-value-sep { opacity: 0.6; }",
    ".wv-chip-remove {",
    "  cursor: pointer; opacity: 0.6;",
    "  padding: 3px 7px; font-size: 14px; line-height: 1;",
    "}",
    ".wv-chip-remove:hover { opacity: 1; background: rgba(127,127,127,0.12); }",
    // 12×12 colored circle with a 1px subtle ring for legibility on
    // backgrounds close to the swatch color (e.g. near-white/yellow on
    // a light popup, near-black on a dark popup). `box-sizing:
    // border-box` keeps the declared size equal to the visible size —
    // the ring lives INSIDE the 12×12 box, leaving a 10×10 color area.
    ".wv-chip-swatch {",
    "  width: 12px; height: 12px; border-radius: 50%;",
    "  display: inline-block; box-sizing: border-box;",
    "  border: 1px solid rgba(0,0,0,0.15);",
    "}",
    // Zotero-native rounded-square swatch (the reader colour picker's
    // IconColor16 — see filter.ts _wvNativeColorSwatch), used by the
    // filter popup's Annotation Color options. The SVG carries its own
    // 10%-black legibility ring, so no CSS border here.
    // (Size comes from the SVG's own width/height attributes — 16px in
    // option grids, 12px inside filter-bar chips.)
    ".wv-swatch-native {",
    "  display: block; flex: 0 0 auto;",
    "}",
    // Tags-column counts: manual in blue, automatic in default text
    // colour. Tracks Zotero's accent palette via a CSS var fallback
    // so it adapts to dark/light themes.
    ".wv-tags-count-manual {",
    "  color: var(--accent-blue, #2ea8e5); font-weight: 600;",
    "}",
    // On a selected row the accent-blue clashes with the selection
    // background (blue-on-blue) — fall back to the row's own (light)
    // text colour there, keeping the bold weight so the manual count
    // still reads as the emphasised one.
    ".selected .wv-tags-count-manual { color: inherit; }",
    ".wv-tags-count-auto {",
    "  color: currentColor; opacity: 0.85;",
    "}",
    ".wv-tags-count-sep {",
    "  color: currentColor; opacity: 0.45;",
    "  margin: 0 2px;",
    "}",
    // Two numbers: no dead gap between the links, WHATEVER THE FONT. The
    // cell's bar is drawn inside the automatic number's own box (its
    // ::before, the same glyph where the "|" element stood: 2 px after the
    // manual number, 2 px before the automatic one; 0.85 x 0.53 = the
    // element's 0.45 opacity), so the two links' boxes are neighbours on the
    // line and meet by construction, neither over the other's digits. The
    // hand and the click then run without a break across a cut cell's "1…"
    // (MJT 2026-10-23: "The hand appears on the number and on the right
    // side of the ellipsis, but not in between"). The "|" element stays in
    // the cell, not drawn: the cell's text and its tooltip (count-popups.ts
    // tipRender copies the children) read it. An inline-block, so the
    // link's hover underline stops at the number.
    // NEVER a reach in em under the bar again: until 1.3.0-dev.118 each link
    // reached 0.2em under a bar taken to be at most 0.4em wide (Segoe UI
    // 0.24em, DejaVu Sans 0.34em); under a font with a 0.55-em bar (the
    // Linux headless runner's sans-serif) 2 px in the middle had no hand and
    // a click there selected the row (count-popups.spec.js "the hand runs
    // without a break", [13], 2026-12-02). No :has() -- Zotero 7 is Firefox 115.
    ".wv-tags-count-pair > .wv-tags-count-manual { padding-inline-end: 2px; }",
    ".wv-tags-count-pair > .wv-tags-count-sep { display: none; }",
    ".wv-tags-count-pair > .wv-tags-count-auto::before { content: '|'; display: inline-block; margin-inline-end: 2px; opacity: 0.53; }",
    // Column-header icons need three things to render properly:
    //   1. `-moz-context-properties: fill, fill-opacity, stroke,
    //      stroke-opacity` so the SVG's `context-fill` /
    //      `context-stroke` references resolve at render time.
    //   2. A specific `fill` (and `stroke` for outline icons like
    //      `annotate-note.svg`) to drive the colour.
    //   3. The original `background-image` (set inline by Zotero's
    //      virtualized-table when `iconPath` is provided) — left
    //      untouched.
    //
    // Without #1+#2 the icon renders in its raw black SVG default
    // and looks very dim on dark themes. Built-in columns get this
    // via the `.icon-css` class — registered columns get
    // `.icon-bg`, which doesn't include them, so we add the rules.
    //
    // Colours match the right-pane section header icons (see
    // `_collapsibleSection.scss` ::before mapping in
    // `$item-pane-sections`): tags → orange, related → wood
    // (brown-ish). For annotations we use the highlight-yellow
    // accent so the column icon visually echoes the highlight
    // glyph it depicts.
    ".virtualized-table-header .cell[class*=\"weavero\"] .icon-bg {",
    "  -moz-context-properties: fill, fill-opacity, stroke, stroke-opacity;",
    "}",
    ".virtualized-table-header .cell[class*=\"weaveroTags\"] .icon-bg {",
    "  fill: var(--accent-orange); stroke: var(--accent-orange);",
    "}",
    ".virtualized-table-header .cell[class*=\"weaveroRelated\"] .icon-bg {",
    "  fill: var(--accent-wood); stroke: var(--accent-wood);",
    "}",
    // Same rule scoped via the cell class — `iconPath` columns add
    // a `weaveroAnnotations` class on the header cell. Both
    // selectors are needed because some Zotero builds match on the
    // class while others rely on the inline style attribute above.
    ".virtualized-table-header .cell[class*=\"weaveroAnnotations\"] .icon-bg {",
    "  -moz-context-properties: fill, fill-opacity;",
    "  fill: var(--fill-secondary);",
    "}",
    // Backlinks (issue #60): neutral like Annotations. Every CONTEXT-FILL
    // icon column needs a rule here or its header paints black (invisible on
    // the dark theme: shipped so in 0.22.3-dev.4..11, MJT 2026-10-22). Not an
    // accent: the Zotero-link brown and Related's wood are one colour on dark.
    // A fixed-colour icon needs none -- a fill rule is inert on it: the feeds'
    // In Library column draws the library icon in My Library's blue, as
    // Zotero's own is in both themes (feeds.ts; 2026-11-24).
    // Guard: test/column-header-icons.spec.js.
    ".virtualized-table-header .cell[class*=\"weaveroBacklinks\"] .icon-bg {",
    "  fill: var(--fill-secondary); stroke: var(--fill-secondary);",
    "}",
    // Links (slice 2, 2026-10-27): the same glyph, arrow out, same neutral.
    ".virtualized-table-header .cell[class*=\"weaveroLinks\"] .icon-bg {",
    "  fill: var(--fill-secondary); stroke: var(--fill-secondary);",
    "}",
    // External Links (2026-10-30): Has External Link's box-and-arrow, same.
    ".virtualized-table-header .cell[class*=\"weaveroExtLinks\"] .icon-bg {",
    "  fill: var(--fill-secondary); stroke: var(--fill-secondary);",
    "}",
    // FF153/Zotero 11: plain (non-arrow) XUL panels no longer get an
    // opaque native background — the toolkit paints the panel's shadow
    // `::part(content)` and IGNORES the `--panel-background` custom
    // property chain entirely (verified live 2026-08-18: setting the var
    // with !important leaves bg rgba(0,0,0,0.6); only a DIRECT
    // `background` on the part repaints). Zotero's own
    // `:is(panel)::part(content)` material overrides are equally inert
    // there, so every Weavero plain panel rendered translucent. Paint the
    // part directly; arrow panels keep the toolkit arrowpanel background
    // and are excluded. Register: work/zotero-upstream-bugs.md (retire if
    // upstream makes --panel-background effective again — this direct
    // rule then still wins harmlessly but should be dropped).
    "panel[id^=\"wv-\"]:not([type=\"arrow\"])::part(content) {",
    "  background: var(--material-sidepane, Menu);",
    "}",
    // The tab surfaces are ARROW panels -- Zotero's own "List all tabs"
    // (#zotero-tabs-menu-panel, rewritten to the reader windows' twin by
    // ensureSharedMenuStylesIn) and Weavero's tab-group preview / editor,
    // window editor and rename panel. FF153 paints them with Firefox's
    // arrowpanel colour (#42414D in dark, a bluish grey), not Zotero's
    // --panel-background (#303030), so they did not match Weavero's other
    // popups (MJT 2026-10-19: "Do the colors match?"). One surface colour:
    // the same material as the rule above.
    "panel:is(#zotero-tabs-menu-panel, #wv-tab-group-preview, #wv-tab-group-editor, #wv-window-editor, #wv-rename-dialog)::part(content) {",
    "  background: var(--material-sidepane, Menu);",
    "}",
    // Popup-internal styles (the panel hosts an HTML subtree).
    ".wv-filter-popup-inner { padding: 6px; min-width: 200px; }",
    ".wv-filter-popup-header {",
    "  padding: 4px 8px 6px;",
    "  font-size: 11px; opacity: 0.6;",
    "  text-transform: uppercase; letter-spacing: 0.04em;",
    "}",
    ".wv-filter-color-list { display: flex; flex-direction: column; }",
    ".wv-filter-color-row {",
    "  display: flex; align-items: center; gap: 8px;",
    "  padding: 5px 8px; cursor: pointer; border-radius: 3px;",
    "  font-size: 13px;",
    "}",
    ".wv-filter-color-row:hover { background: rgba(127,127,127,0.12); }",
    // Wide unified-panel layout (one section per filter type). Its
    // frame: 8 px around the content, as Zotero's tabs menu
    // (scss/elements/_tabsMenuPanel.scss `--panel-padding: 8px`), the
    // collections funnel's too (MJT 2026-12-10 04:03 / 04:06, DEC-33:
    // "I am just talking about the padding around the popup window");
    // until then `padding: 3px 6px 4px` here. The gaps inside are
    // unchanged. Guard: coll-funnel.spec.js "8 px around ...".
    "#wv-filter-popup { --panel-padding: 8px; }",
    ".wv-filter-panel-inner {",
    "  display: flex; flex-direction: column;",
    "  gap: 3px; padding: 0;",
    // Anchor for absolutely-positioned children — currently used
    // by the per-cross-level-filter scope popup.
    "  position: relative;",
    // XUL `<panel>` chrome inherits `-moz-user-select: none` by
    // default, so the user can't drag-select or copy any text
    // inside the popup (filter labels, the Alt+Click hint, the
    // search text they just typed). Re-enable text selection at
    // the panel root; interactive bits (chips, buttons, the
    // display-option labels) keep their per-element
    // `user-select: none` from their own rules, which is more
    // specific and wins.
    "  user-select: text;",
    "  -moz-user-select: text;",
    "}",
    // Bottom row — just the Alt+Click hint, centered. The Clear /
    // Bottom hint row — Alt+Click hint, alone, centered. Same
    // styling as the reader filter popup so the two popups read
    // identically at the bottom.
    ".wv-filter-bottom-controls {",
    "  display: flex; justify-content: center; align-items: center;",
    "  margin-top: 4px;",
    "}",
    // Display-option checkbox row (e.g. "Show non-matching
    // annotations of matched files") at the very bottom of the
    // popup. Small font + dimmed text so it reads as an option,
    // not a primary control.
    ".wv-filter-display-opt {",
    "  display: flex; align-items: center; gap: 4px;",
    "  font-size: 11px; opacity: 0.85;",
    "  padding: 4px 4px 0;",
    "  cursor: pointer; user-select: none;",
    "}",
    ".wv-filter-display-opt input { margin: 0; }",
    // "Hidden children" indicator. Reuses Zotero's own `.icon-twisty`
    // glyph (the same one that renders the row's own expand/collapse
    // triangle) so the affordance is visually consistent with the
    // rest of the items tree.
    //
    // Position: absolute, anchored at the column of the PARENT row's
    // twisty — visually it appears directly below the parent's
    // twisty in the indent area of the current row. The cell is
    // already `position: relative` (Zotero default), so the
    // chevron's absolute coordinates resolve against it.
    //
    // Default state (something hidden): the inner `.icon-twisty`
    // has no `.open` class → points right (▷).
    // Revealed state: `.open` rotates the same glyph 90° → points
    // down (▽). Matches the affordance the user already knows from
    // expanding a regular container row.
    ".wv-hidden-chevron {",
    "  position: absolute;",
    "  top: 50%; transform: translateY(-50%);",
    "  width: 16px; height: 16px;",
    "  display: inline-flex; align-items: center; justify-content: center;",
    "  cursor: pointer; user-select: none;",
    // Match Zotero's twisty exactly. `--fill-secondary` is what
    // `chrome://zotero/skin/8/universal/chevron-8.svg` fills with
    // (rgba(255,255,255,~0.55) in dark mode, rgba(0,0,0,~0.55) in
    // light mode), so this auto-adapts to theme.
    "  color: var(--fill-secondary);",
    "  z-index: 1;",
    "}",
    ".wv-hidden-chevron svg {",
    "  display: block; width: 14px; height: 14px;",
    "  pointer-events: none;",
    "}",
    // Dim non-matching children that surfaced only because the user
    // clicked the chevron to reveal them. Mirrors Zotero's native
    // dim for `.context-row` (see _virtualized-table.scss): the text
    // color drops to `--fill-secondary`. We additionally dim the
    // cell icons (annotation / attachment markers) — Zotero's native
    // styling leaves them at full brightness, but the user prefers
    // them to fade alongside the text so the search hit reads
    // unambiguously against its now-visible siblings.
    ".row:has(.cell.wv-nonmatch-revealed) .cell {",
    "  color: var(--fill-secondary);",
    "}",
    // Dim icons in LOCKSTEP with text — the icon and text dimming
    // verdict must always agree (a white row must keep a full-bright
    // icon, a dimmed row a dimmed icon). Text is dimmed for:
    //   - `.wv-not-target` rows (Weavero non-matches), and
    //   - Zotero's own `.context-row` quick-search non-matches,
    //     EXCEPT those Weavero promoted to `.wv-primary` (a row whose
    //     own level matches the filter/search — its text is forced
    //     back to `inherit` by the rule above, so its icon must stay
    //     full-bright too).
    // The earlier `.context-row:not(.selected) .cell-icon` rule dimmed
    // EVERY context-row icon, including `.wv-primary` ones — that left
    // matches like a green annotation under a Test-matching PDF with a
    // white label but a greyed icon. The `:not(.wv-primary)` clause
    // fixes that mismatch. `.cell-icon` covers the annotation colored-A
    // marker, attachment type icons, item icons, etc. The chevron is an
    // inline `<span>` SVG (not `.cell-icon`), so it's untouched.
    ".row:has(.cell.wv-nonmatch-revealed) .cell .cell-icon,",
    ".row.wv-not-target:not(.selected) .cell-icon,",
    ".row.context-row:not(.selected):not(.wv-primary) .cell-icon {",
    "  opacity: 0.55;",
    "}",
    ".wv-filter-section {",
    "  display: flex; flex-direction: row; align-items: center; gap: 4px;",
    "}",
    // Notes section (2026-08-19, MJT): visually its own block -- rule
    // lines above and below, same theme-agnostic grey-alpha family as
    // the OR-group tint.
    ".wv-filter-notes-section {",
    "  border-top: 1px solid rgba(127,127,127,0.35);",
    "  border-bottom: 1px solid rgba(127,127,127,0.35);",
    "  padding: 6px 0;",
    "  margin: 3px 0;",
    "}",
    // Rule 1 same-level OR groups (Item Type ↔ Standalone Note,
    // Attachment File Type ↔ Item Note, Annotation Colour, Annotation
    // Type): a subtle card tint marks each as one "pick any of these"
    // set. Theme-agnostic grey-alpha so it works in light and dark.
    ".wv-filter-or-group {",
    "  background: rgba(127,127,127,0.18);",
    "  border-radius: 6px;",
    "  padding: 5px 6px;",
    "  margin: 1px 0;",
    "}",
    // Inline variant: tints just a cluster of option icons (used by
    // the Annotation Type row, whose right-edge Has Comment tile must
    // stay outside the OR-group tint).
    ".wv-filter-or-inline {",
    "  display: flex; align-items: center; gap: 3px;",
    "  background: rgba(127,127,127,0.18);",
    "  border-radius: 6px;",
    "  padding: 3px 6px;",
    "}",
    // Toggle-bar layout shared by the Selection Target row at the
    // bottom of the filter popup. (Was previously also used by a
    // top-of-popup Scope row; that role has been removed.) The
    // bottom-bar variant (`wv-filter-bottom-bar`) flips the borders
    // for the bottom-of-popup placement.
    ".wv-filter-scope-bar {",
    "  display: flex; align-items: center; gap: 8px;",
    "  padding: 6px 0 8px;",
    "  border-bottom: 1px solid rgba(127,127,127,0.35);",
    "  margin-bottom: 4px;",
    "}",
    // Quick Search scope variant — sits just under the (toolbar)
    // quick search visually, so we drop the bottom padding /
    // margin / border to remove the perceived gap between the
    // search input above and the rest of the popup below.
    ".wv-filter-qs-scope-bar {",
    "  padding: 0;",
    "  margin: 0;",
    "  border-bottom: none;",
    "}",
    // ── Quick-search "framed" appearance when the filter popup is
    // open. The popup itself drops its top edge + top-corner
    // radius (rules below), so the search box's borders read as
    // the popup's first row even though the two elements stay in
    // their original DOM positions. Class is added on
    // popupshown and removed on popuphidden.
    //
    // `padding-bottom: 3px` extends the framed area down by the
    // same amount the popup is shifted (`#wv-filter-popup`
    // transform), so the left/right borders bridge the small gap
    // between the search box and the popup — when the search
    // takes focus, Zotero's blue underline draws inside this gap
    // and remains visible.
    // The frame is drawn with INSET SHADOWS, not borders. Real borders take
    // layout space: adding 1px on each side pushed the search text 1px right
    // and narrowed the field 2px every time the popup opened, which reads as
    // the text twitching (GitHub #26). Inset shadows paint inside the border
    // box, so the frame appears and disappears with zero reflow.
    //
    // They also still bridge the gap: an inset shadow covers the PADDING box,
    // so the two side lines run down through the `padding-bottom` that
    // matches the popup's `transform: translateY(3px)` — the same job the
    // side borders did. Corner rounding clips the shadow just as it clipped
    // the borders.
    "#zotero-tb-search.wv-filter-search-framed {",
    "  box-shadow:",
    "    inset 0 1px 0 0 var(--wv-popup-frame-color, rgba(127,127,127,0.55)),",
    "    inset 1px 0 0 0 var(--wv-popup-frame-color, rgba(127,127,127,0.55)),",
    "    inset -1px 0 0 0 var(--wv-popup-frame-color, rgba(127,127,127,0.55));",
    "  border-top-left-radius: 6px;",
    "  border-top-right-radius: 6px;",
    "  border-bottom-left-radius: 0;",
    "  border-bottom-right-radius: 0;",
    // NO `padding-bottom` either. #search-wrapper centres its children, so
    // 3px of bottom padding stole 3px of content height and lifted the input
    // 1.5px -- the vertical half of the same twitch. The 3px bridge to the
    // popup is drawn by the popup instead (see `#wv-filter-popup::before`),
    // which costs the toolbar no layout at all.
    "}",
    // Injected scope dropdown inside the framed quick-search box.
    // Lives as a sibling of `<search-textbox>` in
    // `#zotero-tb-search > #search-wrapper`. Sits to the right of
    // the × clear button; visible only when the search has text.
    // Compact glyph-only button styled to match the cross-level
    // filter scope arrows (`.wv-filter-cross-scope-arrow`) — same
    // font size / opacity / padding / border-radius / hover and
    // modified states so it reads as part of the same family.
    // `align-self: stretch` makes it match the search-textbox's
    // height so the button doesn't read as a smaller floating
    // chip inside a taller box.
    ".wv-qs-scope-btn {",
    "  display: inline-flex; align-items: center; justify-content: center;",
    // `align-self: center`, NOT `stretch`. Stretch only stretches when the
    // cross size is `auto`; this button resolves to a definite 28px height,
    // so per spec stretch degrades to `flex-start` and pinned the button to
    // the top of the 40px #search-wrapper while every sibling (textbox,
    // native funnel) is centred by the wrapper's own `align-items: center`
    // -- a 6px rise that read as a misplaced icon (GitHub #26). Centring
    // gives the same 28px height the stretch was reaching for, in line with
    // its neighbours.
    "  align-self: center;",
    "  font: inherit; font-size: 9px; line-height: 1;",
    "  color: inherit; cursor: pointer;",
    // Left margin is 3 px larger than right so the button sits a
    // bit further away from the × clear icon on its left.
    "  padding: 0 4px; margin: 0 4px 0 7px;",
    "  border: 1px solid rgba(127,127,127,0.4);",
    "  border-radius: 4px;",
    "  background: transparent;",
    "  opacity: 0.7;",
    "  -moz-window-dragging: no-drag;",
    "}",
    ".wv-qs-scope-btn:hover {",
    "  opacity: 1; background: rgba(127,127,127,0.12);",
    "}",
    // Same accent treatment the other cross-level scope arrows
    // use when the scope is narrowed below the all-on default.
    ".wv-qs-scope-btn[data-modified=\"true\"] {",
    "  color: var(--accent-orange, #cc8400);",
    "  border-color: var(--accent-orange, rgba(204,132,0,0.6));",
    "  opacity: 1;",
    "}",
    ".wv-qs-scope-btn-arrow { font-size: inherit; line-height: 1; }",
    // Strip the popup's top edge so it visually connects to the
    // framed quick-search above. Bottom corners keep their normal
    // rounding; top corners go square. The frame color is shared
    // (via `--wv-popup-frame-color`) so the search frame and the
    // popup border match.
    //
    // `transform: translateY(3px)` shifts the popup down by a few
    // pixels so Zotero's focus underline on the quick-search box
    // (drawn at the very bottom of the search element when it
    // takes focus) remains visible instead of being covered.
    // Mozilla's panel positioning runs first; the CSS transform
    // applies after, so the popup ends up just below the
    // underline. Search-frame side borders are extended downward
    // by the matching `wv-filter-search-framed` padding-bottom
    // so they bridge the gap visually.
    "#wv-filter-popup {",
    "  --wv-popup-frame-color: rgba(127,127,127,0.55);",
    "  border-top: none;",
    "  border-top-left-radius: 0;",
    "  border-top-right-radius: 0;",
    "  transform: translateY(3px);",
    "}",
    // No bridge element is drawn across the `translateY(3px)`: measured on
    // beta.22, the popup's top lands at y=70 while the search FIELD's bottom
    // is y=71, so the two already overlap and there is no gap to fill. The
    // old `padding-bottom: 3px` on the search box was paying for a gap that
    // isn't there, at the cost of shifting the field's text (GitHub #26).
    ".wv-filter-scope-bar-label {",
    "  flex: 0 0 auto;",
    "  font-size: 12px; opacity: 0.75;",
    "  padding-right: 4px;",
    "}",
    ".wv-filter-scope-toggle {",
    "  font-weight: 500;",
    "}",
    // Bottom-bar variant — Scope and Selection Target sit at the
    // bottom of the panel, separated from the filter sections by
    // a thin top border. The Selection Target row has the same
    // styling but is the LAST row so its bottom margin is zero.
    ".wv-filter-bottom-bar {",
    "  border-top: 1px solid rgba(127,127,127,0.35);",
    "  border-bottom: none;",
    "  margin-top: 6px; margin-bottom: 0;",
    // No content sits BELOW this row's own buttons inside the bar —
    // the next thing is the Alt+Click hint, which carries its own
    // padding. Zeroing the bottom padding here removes the asymmetric
    // 8px gap that made the hint visually closer to the rows below
    // than to the Selection Target row above.
    "  padding-bottom: 0;",
    "}",
    ".wv-filter-seltarget-bar {",
    "  margin-bottom: 0;",
    // The four-type chip set (Parent/Attachment/Note/Annotation +
    // label) wants ~376px -- wider than the stick-to-quick-search
    // popup width (Quick Search maxes at 300px upstream). Wrap
    // instead of clipping chips off the right edge (2026-08-20).
    "  flex-wrap: wrap;",
    "  row-gap: 2px;",
    "}",
    // Label takes the full first line so the four chips start
    // together on their own line (MJT 2026-08-20: mid-set wrapping
    // left 'Annotation' stranded alone under the label).
    ".wv-filter-seltarget-bar .wv-filter-scope-bar-label {",
    "  flex-basis: 100%;",
    "}",
    // Greyed rows in the items tree — same color treatment Zotero
    // uses for quick-search context rows (`.context-row`), so
    // unselectable rows still read but stay subdued.
    ".wv-not-target:not(.selected) {",
    "  color: var(--fill-secondary) !important;",
    "}",
    // Un-grey Weavero-primary rows that Zotero's quick-search has
    // tagged as `.context-row` (parent-promoted into the result
    // set). When OUR filter considers them real matches
    // (e.g. a Web Link attachment under a parent whose title
    // matched the search), they should read as primary, not as
    // greyed context. Targets only rows we marked `.wv-primary`
    // and are NOT also `.wv-not-target` (those still dim).
    ".row.context-row.wv-primary:not(.wv-not-target) {",
    "  color: inherit !important;",
    "}",
    // Divider between kind-specific (top) and scope-applicable
    // (bottom) filter groups in the panel. Visual marker that the
    // scope-handling work for these filters is still TBD.
    ".wv-filter-group-header {",
    "  display: flex; align-items: center; gap: 8px;",
    "  margin: 2px 0 0; padding: 2px 0 0;",
    // Dashed, same theme-aware grey as the Selection Target divider
    // (`.wv-filter-bottom-bar`, alpha 0.35) but a bit brighter so the
    // group separators read clearly.
    "  border-top: 1px dashed rgba(127,127,127,0.5);",
    "}",
    // First group's header sits at the top of the panel — no
    // divider line needed above it. `:first-child` covers the case
    // with no preceding anchor; `-top` is set in JS on whichever
    // header is rendered first (an empty quick-search anchor div can
    // precede it, so `:first-child` alone doesn't catch it).
    ".wv-filter-group-header:first-child,",
    ".wv-filter-group-header-top {",
    "  border-top: none; margin-top: 0; padding-top: 0;",
    "}",
    // Added By section's scope checkboxes — three ticks (Top-level
    // items / Attachments / Annotations) controlling which row kinds
    // the addedBy filter applies to. The section becomes a vertical
    // stack when the scope row is present: scope row on top, the
    // user-button list below.
    ".wv-filter-section:has(> .wv-filter-scope-row:not([style*=\"none\"])) {",
    "  flex-direction: column; align-items: stretch; gap: 4px;",
    "}",
    ".wv-filter-scope-row {",
    "  display: flex; flex-direction: row; align-items: center;",
    "  gap: 10px; padding: 2px 4px;",
    "  font-size: 11px; opacity: 0.85;",
    "}",
    ".wv-filter-scope-cb {",
    "  display: inline-flex; align-items: center; gap: 4px;",
    "  cursor: pointer; user-select: none;",
    "}",
    ".wv-filter-scope-cb input { margin: 0; }",
    ".wv-filter-options {",
    "  flex: 1 1 auto;",
    "  display: flex; flex-wrap: wrap; gap: 3px;",
    "}",
    // The option tiles -- idle, hover, selected, excluded, the icon tile --
    // are the shared set (lib/style.ts wvFilterTileRules); the rules below
    // are the library popup's own.
    ...wvFilterTileRules("", "class"),
    ...WV_ITEMHAS_CSS,
    // Keyboard-highlighted suggestion (ArrowUp/Down). Accent-tinted so it
    // reads as the active row regardless of mouse hover.
    ".wv-filter-opt.wv-filter-opt-active { background: var(--color-accent-pale, rgba(64,114,229,0.18)); outline: 1px solid var(--color-accent, #4072e5); outline-offset: -1px; }",
    // Included (plain click). Solid-ish accent fill + a bright border
    // reinforced by an inset ring, so an active chip clearly stands out
    // from the idle ones (the old 18%-opacity wash read as barely-there,
    // especially on the dark popup background).
    // Inferred-default state (Selection Target chips only): no chip was
    // explicitly clicked, but the active filters pin one kind, so that's
    // what Ctrl+A targets — see _effectiveSelectionTargetKinds. Dashed
    // accent border + a faint fill, so it reads as \"this is the default\"
    // rather than \"a setting you made\" (which gets the solid fill + ring).
    ".wv-filter-opt[data-auto=\"true\"] {",
    "  background: rgba(94,106,210,0.14);",
    "  border: 1px dashed rgba(94,106,210,0.9);",
    "}",
    ":root.wv-ui-dark .wv-filter-opt[data-auto=\"true\"] {",
    "  background: rgba(120,134,255,0.18);",
    "  border-color: rgba(150,162,255,1);",
    "}",
    ".wv-filter-opt[data-auto=\"true\"]:hover {",
    "  background: rgba(94,106,210,0.22);",
    "}",
    ":root.wv-ui-dark .wv-filter-opt[data-auto=\"true\"]:hover {",
    "  background: rgba(120,134,255,0.26);",
    "}",
    // Alt+click negative-selection state. Red border, faint red
    // wash, and a diagonal slash overlay (universal "prohibited"
    // glyph) drawn via a thin gradient so the icon underneath
    // stays visible.
    ".wv-filter-opt-glyph {",
    "  display: inline-flex; width: 14px; justify-content: center;",
    "  font-size: 12px; opacity: 0.85;",
    "}",
    /* Text-labelled has-field chips (PMID / PMCID): two identical
       icons were indistinguishable (user report 2026-07-15), so these
       render their NAME instead — same treatment as the Selection
       Target chips. */
    ".wv-filter-opt-text {",
    "  font-size: 11px; font-weight: 600; letter-spacing: 0.02em;",
    "  padding: 4px 7px;",
    "}",
    // (Old in-search Item Type picker CSS removed — Item Type now
    // has its own dedicated row above the search box, styled by
    // `.wv-filter-itype-trigger-row` / `-trigger` / `-selected`
    // / `-chip` rules later in this stylesheet.)
    // Attachment File Type icons rendered via direct <img> with the
    // chrome:// SVG paths (Zotero's CSS `.icon-attachment-type` rules
    // are scoped inside `.row` so we can't reuse them here).
    ".wv-attach-icon {",
    "  display: inline-block; width: 16px; height: 16px;",
    "}",
    // SVG icon themed via Mozilla's -moz-context-properties so the
    // SVG's `context-fill` / `context-stroke` references resolve to
    // currentColor — works for fill-painted icons AND stroke-only
    // icons like `annotate-note.svg`.
    ".wv-filter-svg {",
    "  display: inline-block; width: 16px; height: 16px;",
    "  -moz-context-properties: fill, stroke, fill-opacity, stroke-opacity;",
    "  fill: currentColor; stroke: currentColor;",
    "}",
    // Stacked variant for sections that need a search input above
    // their option chips (currently the Annotation Tag picker).
    ".wv-filter-options-stacked {",
    "  flex-direction: column; align-items: stretch;",
    "}",
    ".wv-filter-search-input {",
    "  width: 100%; box-sizing: border-box;",
    "  padding: 4px 8px; font: inherit; font-size: 12px;",
    "  border-radius: 4px; color: inherit;",
    "  border: 1px solid rgba(127,127,127,0.4);",
    "  background: rgba(127,127,127,0.06);",
    "}",
    // Unified search row — mode dropdown + search input on one line.
    ".wv-filter-search-row {",
    "  display: flex; gap: 6px; align-items: stretch; width: 100%;",
    "}",
    ".wv-filter-search-row .wv-filter-search-input {",
    "  flex: 1 1 auto;",
    "}",
    // Combined search field — a single rounded box that holds BOTH
    // the ▾ mode trigger AND the text input, matching Zotero's
    // quick-search field (where the dropmarker is embedded inside
    // the field). The wrap carries the border + background; the
    // trigger and input inside are borderless.
    ...wvFilterSearchWrapRules(""),
    // Mode dropmarker — small chevron-only button that opens the
    // mode-picker popup. No label, just an arrow; the active mode
    // is read off the search input's placeholder.
    ".wv-filter-mode-trigger {",
    "  font: inherit; font-size: 11px; line-height: 1;",
    "  color: inherit; cursor: pointer;",
    "  padding: 0 6px;",
    "  min-width: 22px;",
    "  display: inline-flex; align-items: center; justify-content: center;",
    "}",
    ".wv-filter-mode-trigger:hover {",
    "  background: rgba(127,127,127,0.12);",
    "}",
    ".wv-filter-search-input:focus {",
    "  outline: none;",
    "  border-color: rgba(94,106,210,0.8);",
    "  background: rgba(127,127,127,0.10);",
    "}",
    ".wv-filter-select {",
    "  font: inherit; font-size: 12px; color: inherit;",
    "  padding: 3px 6px; border-radius: 4px;",
    "  border: 1px solid rgba(127,127,127,0.4);",
    "  background: rgba(127,127,127,0.06);",
    "  min-width: 180px;",
    "}",
    ".wv-filter-tag-list {",
    "  display: flex; flex-wrap: wrap; gap: 3px;",
    "  max-height: 120px; overflow-y: auto;",
    "}",
    // Suggestion-pill truncation. Long Tag / Collection / Saved
    // Search / Author names are capped at a sensible width and
    // ellipsised; the full name remains accessible via the button's
    // `title` attribute (Mozilla's html-tooltip handles the hover).
    ".wv-filter-tag-list .wv-filter-opt {",
    "  max-width: 180px;",
    "  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;",
    "  display: inline-block;",
    "}",
    // Vertical-list mode (used by Item Type) — one row per value
    // with a Zotero CSS item-type icon prepended. Buttons span the
    // full width of the suggestion box so the icon column lines up.
    // Explicit overflow-x: hidden so long labels ellipsise instead
    // of triggering a horizontal scrollbar; overflow-y: auto keeps
    // the box vertically scrollable when the type list is taller
    // than the max-height.
    ".wv-filter-tag-list[data-vertical=\"true\"] {",
    "  flex-direction: column; flex-wrap: nowrap;",
    "  align-items: stretch; gap: 2px;",
    "  max-height: 220px;",
    "  overflow-x: hidden; overflow-y: auto;",
    "}",
    // 2-column grid variant for facets with many short labels
    // (Item Type). Switches the box from flex-column to a CSS grid
    // and lets buttons sit two-per-row with vertical scroll.
    ".wv-filter-tag-list[data-vertical=\"true\"][data-columns=\"2\"] {",
    "  display: grid;",
    "  grid-template-columns: 1fr 1fr;",
    "  column-gap: 4px; row-gap: 2px;",
    "}",
    // Item Type list opens as an OVERLAY anchored under its trigger row,
    // not as an inline block. Inline expansion pushed every later filter
    // section down, and — worse — hiding on mousedown REFLOWED the popup
    // between the user's press and release: the control they aimed at
    // jumped up, mouseup landed on something else, and no click ever
    // fired on the intended target ("the click does not land",
    // 2026-08-04). Same background/border recipe as the popup itself.
    ".wv-filter-itype-row .wv-filter-options { position: relative; }",
    ".wv-filter-tag-list.wv-itype-overlay {",
    "  position: absolute; left: 0; right: 0; z-index: 60;",
    "  background-color: var(--material-sidepane);",
    "  background-image: linear-gradient(var(--material-menu), var(--material-menu));",
    "  border: 1px solid var(--material-panedivider, rgba(127,127,127,0.4));",
    "  border-radius: 6px;",
    "  box-shadow: 0 8px 22px rgba(0,0,0,0.4);",
    "  padding: 4px;",
    "}",
    // Thin vertical bar used to visually split related tile groups
    // inside the same `.wv-filter-options` row — currently used in
    // the Attachment File Type row to set the Item Note tile apart
    // from the file-type icons. align-self lets it stretch to the
    // row's natural height.
    ".wv-filter-vertical-separator {",
    "  width: 1px; align-self: stretch;",
    "  background: rgba(127,127,127,0.45);",
    "  margin: 2px 4px;",
    "}",
    // Group separator. In horizontal flex-wrap lists (e.g. the Tag
    // dropdown), force `flex-basis: 100%` so the separator spans
    // a full row, pushing what comes after it onto a new line
    // (matching the tag selector's coloured-vs-rest layout — see
    // tagSelectorList.jsx, which uses ~25% of rowHeight as a blank
    // gap with no visible divider). Vertical lists ignore the basis
    // since they're column-flexed.
    ".wv-filter-list-separator {",
    "  flex: 0 0 100%;",
    "  height: 4px;",
    "}",
    // In a 2-column grid, the separator must span both columns.
    ".wv-filter-tag-list[data-columns=\"2\"] .wv-filter-list-separator {",
    "  grid-column: 1 / -1;",
    "}",
    // Tag-list rows mirror Zotero's tag selector treatment (the shared set,
    // lib/style.ts wvFilterTagRules): coloured (non-emoji) → bold + a small
    // coloured dot before the name, filled with its colour when selected;
    // coloured emoji → bold (the emoji is the visual); plain → no styling.
    // The colour is `--wv-tag-color`, set inline by the tag mode's
    // `styleButton` hook from wvTagPaint.
    ...wvFilterTagRules("", "class"),
    ".wv-filter-tag-list[data-vertical=\"true\"] .wv-filter-opt {",
    "  display: flex; flex-direction: row; align-items: center;",
    "  justify-content: flex-start; gap: 6px;",
    "  max-width: none; text-align: left;",
    "  padding: 2px 6px;",
    "  min-width: 0;",
    // flex-shrink: 0 keeps each row at its natural height when the
    // box is `max-height: 220px`. Without this, a long list (e.g.
    // 40+ collections) gets compressed proportionally and rows
    // collapse to a few pixels of overlapping text instead of
    // triggering the box's vertical scroll.
    "  flex: 0 0 auto;",
    "}",
    // Label-span inside a button — needed in vertical-list mode so
    // long names ellipsise properly (flex children default to
    // `min-width: auto = content width`, preventing shrinkage). The
    // span carries the ellipsis, the icon next to it stays full size.
    ".wv-filter-tag-list[data-vertical=\"true\"] .wv-filter-opt-label {",
    "  flex: 0 1 auto; min-width: 0;",
    "  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;",
    "}",
    // Collection tree (MJT 2026-09-28): a twisty column before the folder
    // icon (empty on leaves, so names line up per level), rotated when
    // open; ancestors that do not match the typed text are dimmed, like
    // Zotero's collection search (`context-row`).
    ".wv-filter-tag-list[data-vertical=\"true\"] .wv-coll-tw {",
    "  flex: 0 0 12px; width: 12px; text-align: center;",
    "  font-size: 10px; line-height: 1; opacity: 0.7;",
    "  transition: transform 0.1s ease-out;",
    "}",
    ".wv-filter-tag-list[data-vertical=\"true\"] .wv-coll-tw.wv-open { transform: rotate(90deg); }",
    ".wv-filter-tag-list[data-vertical=\"true\"] .wv-coll-tw.wv-closed:hover,",
    ".wv-filter-tag-list[data-vertical=\"true\"] .wv-coll-tw.wv-open:hover { opacity: 1; }",
    ".wv-filter-tag-list[data-vertical=\"true\"] .wv-filter-opt.wv-coll-context { opacity: 0.55; }",
    // Selected-pills row — chips below the search box for values
    // the user has already picked. Each pill carries an × to
    // remove. Hidden when the selected set is empty.
    ".wv-filter-selected-list {",
    "  display: flex; flex-direction: column; gap: 3px;",
    "  margin-top: 2px;",
    "}",
    ".wv-filter-selected-list:empty {",
    "  display: none;",
    "}",
    // The ∩ toggle at the right end of Zotero's "N collections selected"
    // header row (MJT 2026-09-28): lit = items in ALL selected collections,
    // red + crossed = in some but NOT all (the filters' exclusion look).
    ".cell.library-header .wv-collset-btn {",
    "  margin-inline-start: auto; flex: 0 0 auto;",
    "  height: 18px; min-width: 22px; padding: 0 6px;",
    "  font-size: 13px; line-height: 16px; font-weight: 600;",
    "  border: 1px solid rgba(127,127,127,0.45); border-radius: 4px;",
    "  background: transparent; color: inherit; cursor: default;",
    "  -moz-window-dragging: no-drag;",
    // Zotero lifts the header text with padding-bottom: 3px on the cell
    // (_item-tree.scss); cancel it for the button so its box sits
    // centred in the ROW, same gap above and below (MJT 2026-09-28).
    "  margin-block-end: -3px;",
    "}",
    // The intersection's item count inside the button: "∩: 2".
    ".cell.library-header .wv-collset-count { font-variant-numeric: tabular-nums; }",
    // The line-through of the "not in all" state marks the ∩ only.
    ".cell.library-header .wv-collset-btn[data-excluded=\"true\"] .wv-collset-count { display: inline-block; text-decoration: none; }",
    ".cell.library-header .wv-collset-btn:hover { background: rgba(127,127,127,0.18); }",
    ".cell.library-header .wv-collset-btn[data-selected=\"true\"] {",
    "  " + WV_ON_ACCENT,
    "}",
    ".cell.library-header .wv-collset-btn[data-excluded=\"true\"] {",
    "  border-color: #d9534f; color: #d9534f; text-decoration: line-through;",
    "}",
    // One line per way of combining (MJT 2026-09-28): "All of" (every
    // pick must match) and "Any <kind>" (alternatives). The label reads
    // like Zotero's Advanced Search "Match all / any of the following".
    ".wv-filter-selected-line {",
    "  display: flex; flex-wrap: wrap; align-items: center; gap: 3px;",
    "}",
    ".wv-filter-selected-line-label {",
    "  flex: 0 0 auto; margin-inline-end: 3px;",
    "  font-size: 11px; opacity: 0.65; white-space: nowrap;",
    "}",
    ".wv-filter-selected-pill {",
    "  display: inline-flex; align-items: center; gap: 4px;",
    "  padding: 2px 4px 2px 6px;",
    "  background: rgba(94,106,210,0.18);",
    "  border: 1px solid rgba(94,106,210,0.6);",
    "  border-radius: 4px;",
    "  font-size: 12px;",
    "  max-width: 220px;",
    "}",
    // Excluded pill (Alt+click in the search box). Red border +
    // faint red wash + diagonal slash overlay through the pill,
    // mirroring the icon-grid exclude visual.
    ".wv-filter-selected-pill[data-exclude=\"true\"] {",
    "  border-color: rgba(220,72,72,0.7);",
    "  background:",
    "    linear-gradient(",
    "      to top right,",
    "      transparent calc(50% - 0.5px),",
    "      rgba(220,72,72,0.85) calc(50% - 0.5px),",
    "      rgba(220,72,72,0.85) calc(50% + 0.5px),",
    "      transparent calc(50% + 0.5px)),",
    "    rgba(220,72,72,0.10);",
    "}",
    ".wv-filter-selected-pill-mode {",
    "  font-size: 11px; opacity: 0.65; flex: 0 0 auto;",
    "}",
    // Size Zotero's `icon-css` icons (collection / search /
    // item-type) when they're embedded in our pills or list rows.
    // Without an explicit size they collapse to 0×0 since Zotero's
    // base `.icon-css` rule only sets the background-image.
    ".wv-filter-selected-pill .icon,",
    ".wv-filter-tag-list .icon,",
    ".wv-filter-chip .icon {",
    "  display: inline-block; flex: 0 0 auto;",
    "  width: 16px; height: 16px;",
    "}",
    // Icon-only pill variant (used by Item Type after selection):
    // tighter padding, no label gap, icon flush.
    ".wv-filter-selected-pill[data-icon-only=\"true\"] {",
    "  padding: 2px 4px 2px 4px;",
    "  gap: 2px;",
    "}",
    // ── Item Type dedicated row (above the search box) ──────────
    // The trigger is a native XUL `<menulist native="true">` so its
    // chrome (border, background, dropmarker) matches the "Search
    // in library" trigger in advanced search exactly. We only set
    // `flex: 0 0 auto` so it sits on the first line and lets the
    // chip row absorb the remaining width.
    ".wv-filter-itype-trigger-row {",
    // Wraps for the SELECTED CHIPS' overflow (MJT 2026-08-19 v2);
    // the MRU render still trims its own tiles to line 1 (wrapped
    // tiles count as overflow there).
    "  display: flex; flex-wrap: wrap; align-items: center;",
    "  gap: 4px; min-width: 0;",
    "}",
    ".wv-filter-itype-trigger {",
    "  flex: 0 0 auto;",
    // XUL menulists ship with platform-default outer margins (Mozilla
    // applies ~5px inline + ~2px block from `chrome://global/skin/menulist.css`)
    // so they line up with sibling form controls in dialogs. We don't
    // want that offset here — the trigger should sit flush-left with
    // the other rows in the panel.
    "  margin: 0 !important;",
    "}",
    // Inner padding of the closed control (MJT 2026-08-19: 'too much
    // padding inside the Item Type box'). Measured: the HOST menulist
    // carries 11px inline padding each side (proton button styling);
    // the shadow label-box/label add ~2-3px more. Trim the host.
    ".wv-filter-itype-trigger {",
    "  padding-inline: 4px !important;",
    "}",
    ".wv-filter-itype-trigger::part(label-box) {",
    "  padding-inline: 2px;",
    "  margin-inline: 0;",
    "}",
    ".wv-filter-itype-selected {",
    // Layout-transparent (2026-08-19): chips join the trigger row's
    // own wrapping flex flow -- inline while they fit, full-width
    // wrap on overflow.
    "  display: contents;",
    "}",
    ".wv-filter-itype-chip {",
    "  display: inline-flex; align-items: center;",
    "  padding: 2px 4px;",
    "  border: 1px solid rgba(94,106,210,0.6);",
    "  background: rgba(94,106,210,0.18);",
    "  border-radius: 4px;",
    "  cursor: pointer;",
    "}",
    ".wv-filter-itype-chip:hover {",
    "  background: rgba(94,106,210,0.28);",
    "}",
    // Excluded type chip — red border + diagonal slash overlay.
    ".wv-filter-itype-chip[data-exclude=\"true\"] {",
    "  border-color: rgba(220,72,72,0.7);",
    "  background:",
    "    linear-gradient(",
    "      to top right,",
    "      transparent calc(50% - 0.5px),",
    "      rgba(220,72,72,0.85) calc(50% - 0.5px),",
    "      rgba(220,72,72,0.85) calc(50% + 0.5px),",
    "      transparent calc(50% + 0.5px)),",
    "    rgba(220,72,72,0.10);",
    "}",
    ".wv-filter-selected-pill-label {",
    "  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;",
    "  flex: 0 1 auto;",
    "}",
    ".wv-filter-selected-pill-x {",
    "  cursor: pointer; opacity: 0.65;",
    "  font: inherit; line-height: 1;",
    "  background: transparent; border: none;",
    "  padding: 0 2px; border-radius: 2px;",
    "  color: inherit;",
    "}",
    ".wv-filter-selected-pill-x:hover {",
    "  opacity: 1; background: rgba(127,127,127,0.18);",
    "}",
    // "Apply to" scope arrow that sits on each tag pill (between
    // the label and the ×). Opens a row-kind picker scoped to the
    // active group's `tagScope`. Same modified-state cue as the
    // cross-level filter arrows.
    ".wv-filter-selected-pill-scope {",
    "  cursor: pointer; opacity: 0.65;",
    "  font: inherit; font-size: 9px; line-height: 1;",
    "  background: transparent; border: none;",
    "  padding: 0 3px; margin: 0 1px; border-radius: 2px;",
    "  color: inherit;",
    "}",
    ".wv-filter-selected-pill-scope:hover {",
    "  opacity: 1; background: rgba(127,127,127,0.18);",
    "}",
    ".wv-filter-selected-pill-scope[data-modified=\"true\"] {",
    "  opacity: 1; color: var(--accent-orange, #cc8400);",
    "}",
    // Cross-level filter slot — the main icon button + a small ▾
    // scope arrow share the same border-rounding so they read as
    // one widget. The arrow opens a per-filter row-kind scope
    // popup (Annotation / Attachment+Item-Note / Parent).
    ".wv-filter-cross-slot {",
    "  display: inline-flex; align-items: stretch;",
    "}",
    ".wv-filter-cross-slot .wv-filter-cross-main {",
    "  border-top-right-radius: 0; border-bottom-right-radius: 0;",
    "  border-right: none;",
    "}",
    ".wv-filter-cross-scope-arrow {",
    "  display: inline-flex; align-items: center; justify-content: center;",
    "  font: inherit; font-size: 9px; line-height: 1;",
    "  color: inherit; cursor: pointer;",
    "  padding: 0 4px;",
    "  border: 1px solid rgba(127,127,127,0.4);",
    "  border-top-left-radius: 0; border-bottom-left-radius: 0;",
    "  border-top-right-radius: 4px; border-bottom-right-radius: 4px;",
    "  background: transparent;",
    "  opacity: 0.7;",
    "}",
    ".wv-filter-cross-scope-arrow:hover {",
    "  opacity: 1; background: rgba(127,127,127,0.12);",
    "}",
    // Visible cue when the scope is narrowed below the all-on
    // default (any kind unchecked) — uses the same accent the
    // Tags item-pane section uses.
    ".wv-filter-cross-scope-arrow[data-modified=\"true\"] {",
    "  color: var(--accent-orange, #cc8400);",
    "  border-color: var(--accent-orange, rgba(204,132,0,0.6));",
    "}",
    // Per-filter scope popup. Lives inside the panel's inner box
    // so its absolute positioning is relative to the popup —
    // parking it in mainPopupSet would make positioning fragile
    // when the panel shifts.
    ".wv-filter-scope-popup {",
    "  position: absolute; z-index: 200;",
    "  background: var(--material-background, rgba(40,40,40,0.98));",
    "  color: inherit;",
    "  border: 1px solid rgba(127,127,127,0.5);",
    "  border-radius: 4px;",
    "  padding: 4px 6px;",
    "  box-shadow: 0 2px 6px rgba(0,0,0,0.25);",
    "  font-size: 12px;",
    // No min-width — size to content. The 160-px floor that used
    // to live here made every scope popup oversized for short
    // labels (Parent / Attachment / Annotation); longer labels
    // (Annotation Comment etc.) still grow the popup naturally.
    "}",
    ".wv-filter-scope-popup-head {",
    "  font-size: 10px; opacity: 0.6;",
    "  text-transform: uppercase; letter-spacing: 0.04em;",
    "  margin: 1px 0 3px;",
    "}",
    ".wv-filter-scope-popup-row {",
    "  display: flex; align-items: center; gap: 6px;",
    "  padding: 2px 0; cursor: pointer;",
    "}",
    ".wv-filter-scope-popup-row input { margin: 0; }",
    // QS scope-panel chrome reset — the panel hosts our own
    // styled HTML, so suppress Mozilla's default panel
    // background/padding (we paint our own via
    // `.wv-filter-scope-popup`).
    "panel.wv-qs-scope-panel {",
    "  --panel-padding: 0;",
    "  --panel-background: transparent;",
    "  --panel-border-color: transparent;",
    "  --panel-shadow: none;",
    "  background: transparent;",
    "}",
    // Subtle text-button used for "Clear all" both in the chip bar
    // and in the panel footer.
    ".wv-filter-clear {",
    "  background: transparent; border: none; color: inherit;",
    "  font: inherit; font-size: 12px; cursor: pointer;",
    "  padding: 3px 8px; border-radius: 4px; opacity: 0.7;",
    "}",
    ".wv-filter-clear:hover {",
    "  opacity: 1; background: rgba(127,127,127,0.1);",
    "}",
    // In the chip bar, push the Clear-all button to the right end of
    // the line so it sits opposite the chips + `+ Filter` cluster.
    // The popup footer keeps its own right-alignment via the footer's
    // `justify-content: flex-end`.
    ".wv-filter-bar .wv-filter-clear {",
    "  margin-left: auto;",
    "}",
    ".wv-filter-panel-footer {",
    "  display: flex; justify-content: flex-end;",
    "  margin-top: 4px;",
    "  border-top: 1px solid rgba(127,127,127,0.15);",
    "  padding-top: 8px;",
    "}",
    // Top-of-popup bar — Alt+click hint on the left, red × on the
    // right. Sits above the first group header so the × lands
    // roughly above the rightmost Annotation Color swatch.
    ".wv-filter-top-bar {",
    "  display: flex; align-items: center;",
    "  gap: 6px;",
    "}",
    ".wv-filter-top-hint {",
    "  font-size: 10px; opacity: 0.5;",
    "}",
    // Same visual weight as the old top hint, just docked to the
    // bottom of the popup. Centered so it reads as a footer.
    ".wv-filter-bottom-hint {",
    "  font-size: 10px; opacity: 0.5;",
    "  text-align: center; padding: 4px 0;",
    "}",
    // Header bar at the top of the library filter popup — title on
    // the left, Clear + × pushed to the right by `.wv-filter-clear-btn`'s
    // margin-left:auto. Mirrors the reader-sidebar filter popup's
    // header layout (`.wv-rf-head` + `.wv-rf-title`).
    ".wv-filter-popup-headbar {",
    "  display: flex; align-items: center; gap: 8px;",
    "  padding: 6px 8px 4px;",
    "}",
    ".wv-filter-popup-headtitle {",
    "  font-weight: 600; flex: none; opacity: 0.85; font-size: 12px;",
    "}",
    // The Alt+click hint in the head bar, between the title and Clear
    // (MJT 2026-12-10 Q2, "Top bar, all funnels"; the bottom hint's
    // look, .wv-filter-bottom-hint): it yields first, onto a second line
    // rather than cut -- the main funnel's natural 238-px width cut it to
    // "Alt+Click t..." (cfun.1 shots, 2026-12-10).
    ".wv-filter-head-hint {",
    "  flex: 1 1 auto; min-width: 0;",
    "  font-size: 10px; opacity: 0.5; line-height: 1.2;",
    "}",
    // Text-style "Clear" button — sits between the hint and the
    // red × in the top bar. Margin-auto pushes it (and the × that
    // follows) to the right edge so the hint stays on the left.
    // Subtle pill so it reads as a tappable label without competing
    // with the more prominent red × beside it.
    ".wv-filter-clear-btn {",
    "  margin-left: auto;",
    "  font: inherit; font-size: 11px; line-height: 1;",
    "  color: inherit; cursor: pointer;",
    "  padding: 3px 8px; border-radius: 10px;",
    "  border: 1px solid rgba(127,127,127,0.4);",
    "  background: rgba(127,127,127,0.10);",
    "}",
    ".wv-filter-clear-btn:hover {",
    "  background: rgba(127,127,127,0.22);",
    "}",
    // Circular red × button (GitHub clear-search style, but red).
    // Slotted into the first group header (right side), so it
    // shares the row with the "Annotation" label and adds no
    // vertical space of its own. Idle state has a faint neutral
    // fill so the icon reads as tappable even before hover. Hover
    // deepens to a red wash. Clicking both clears every filter
    // AND dismisses the popup — there's nothing worth keeping the
    // popup open for after a full reset.
    ".wv-filter-clear-icon {",
    "  background: rgba(127,127,127,0.18);",
    "  border: none; padding: 0;",
    "  color: rgb(220,72,72);",
    "  cursor: pointer;",
    "  width: 24px; height: 24px;",
    "  border-radius: 50%;",
    "  position: relative;",
    "  display: inline-block;",
    "  font-size: 0;", // hide the textContent fallback
    "}",
    // Draw the × with two rotated bars instead of a glyph — keeps
    // it perfectly centered regardless of font metrics (the Unicode
    // × character has noticeable per-font baseline drift).
    ".wv-filter-clear-icon::before,",
    ".wv-filter-clear-icon::after {",
    "  content: \"\";",
    "  position: absolute;",
    "  top: 50%; left: 50%;",
    "  width: 12px; height: 1.5px;",
    "  background: currentColor;",
    "  border-radius: 1px;",
    "}",
    ".wv-filter-clear-icon::before {",
    "  transform: translate(-50%, -50%) rotate(45deg);",
    "}",
    ".wv-filter-clear-icon::after {",
    "  transform: translate(-50%, -50%) rotate(-45deg);",
    "}",
    ".wv-filter-clear-icon:hover {",
    "  background: rgba(220,72,72,0.28);",
    "  color: rgb(255,255,255);",
    "}",
    ".wv-filter-check {",
    "  width: 14px; display: inline-flex;",
    "  justify-content: center; opacity: 0.8;",
    "}",
    ".wv-filter-swatch {",
    "  width: 12px; height: 12px; border-radius: 50%;",
    "  border: 1px solid rgba(0,0,0,0.15);",
    "}",
    // Hidden rows — virtualized table positions rows absolutely, so
    // display:none removes the row from layout without shifting
    // siblings. Visual gap stays where the row was, but the alternative
    // (re-running Zotero's data layer) would require deep integration.
    ".row.wv-filter-hidden { display: none !important; }",
    // "List all tabs" panel — when there are 2+ libraries open in
    // tabs, Weavero groups the rows by library and inserts a header
    // row before each group: themed library icon + library name,
    // matching the look of a top-level row in Zotero's collection
    // tree. Headers are presentation-only (not focusable, don't
    // participate in keyboard nav).
    ".wv-tabs-menu-library-header {",
    "  display: flex; align-items: center; gap: 6px;",
    // Flush-left so the section title sits at the panel edge.
    "  padding: 6px 6px 4px 2px;",
    "  font-size: 12px; font-weight: 600;",
    "  border-top: 1px solid rgba(127,127,127,0.25);",
    "  margin-top: 4px;",
    "  pointer-events: none;",
    "}",
    ".wv-tabs-menu-library-header:first-child {",
    "  border-top: none;",
    "  margin-top: 0;",
    "}",
    ".wv-tabs-menu-library-header .icon {",
    "  width: 16px; height: 16px;",
    "  flex: 0 0 16px;",
    "}",
    ".wv-tabs-menu-library-name {",
    "  overflow: hidden;",
    "  text-overflow: ellipsis;",
    "  white-space: nowrap;",
    "  min-width: 0;",
    "  flex: 0 1 auto;",
    "}",
    // Tab count badge — sits flush against the library name so the
    // pair reads as one unit (\"My Library 5\"). The tickbox is
    // pushed to the far right via `margin-left: auto`, leaving the
    // intervening space between count and tick rather than between
    // name and count.
    ".wv-tabs-menu-library-count {",
    "  flex: 0 0 auto;",
    "  font-size: 11px;",
    "  font-weight: 400;",
    "  opacity: 0.65;",
    "  font-variant-numeric: tabular-nums;",
    "  margin-left: 4px;",
    "}",
    // Tristate tickbox at the right end of the library header.
    // Idle: empty square. `data-selected`: filled accent (include).
    // `data-excluded`: red diagonal slash on red-tinted background.
    // Header has pointer-events: none so the box re-enables them.
    ".wv-tabs-menu-library-tick {",
    "  pointer-events: auto;",
    "  flex: 0 0 14px;",
    "  width: 14px; height: 14px;",
    "  margin-left: auto;",
    "  padding: 0;",
    "  border: 1px solid rgba(127,127,127,0.55);",
    "  border-radius: 3px;",
    "  background: transparent;",
    "  cursor: pointer;",
    "  position: relative;",
    "}",
    ".wv-tabs-menu-library-tick:hover {",
    "  border-color: rgba(127,127,127,0.85);",
    "}",
    ".wv-tabs-menu-library-tick[data-selected=\"true\"] {",
    "  " + WV_ON_ACCENT,
    "}",
    ".wv-tabs-menu-library-tick[data-selected=\"true\"]::after {",
    "  content: \"\";",
    "  position: absolute;",
    "  left: 3px; top: 1px;",
    "  width: 5px; height: 8px;",
    "  border: solid currentColor;",
    "  border-width: 0 1.5px 1.5px 0;",
    "  transform: rotate(45deg);",
    "}",
    ".wv-tabs-menu-library-tick[data-excluded=\"true\"] {",
    "  border-color: rgba(220,72,72,0.75);",
    "  background:",
    "    linear-gradient(to top right,",
    "      transparent calc(50% - 1px),",
    "      rgba(220,72,72,0.9) calc(50% - 1px),",
    "      rgba(220,72,72,0.9) calc(50% + 1px),",
    "      transparent calc(50% + 1px)),",
    "    rgba(220,72,72,0.18);",
    "}",
    // Filter-driven hide: applied to row[data-tab-id] elements
    // whose library is excluded (or not in the active include set).
    ".wv-tabs-menu-row-hidden {",
    "  display: none !important;",
    "}",
    // A scope left with no match under a filter (issue #78, Q1 option 1:
    // a window, a session, a group, a library header; tabs.ts _wvTmScopes).
    ".wv-tabs-menu-scope-hidden {",
    "  display: none !important;",
    "}",
    // Popup row drag-and-drop: dim the row being dragged, and outline the window
    // scope / group row it would drop into (blue, matching the tab-bar indicator).
    // NOTE: the dragging row must stay dimmed-but-VISIBLE by default — Zotero's
    // native tabs-menu reorder (same-window, non-group) computes drop slots from
    // the row's layout box, so display:none here breaks native reorders.
    ".wv-tabsmenu-row-dragging {",
    "  opacity: 0.45 !important;",
    "}",
    // Applied ON TOP of the dim, but only while Weavero's ghost preview is
    // showing (intercepted drags: into groups / cross-window). Hides the
    // original so the ghost is the single visible copy — the tab appears to
    // MOVE (Firefox-style) instead of showing twice (dimmed original + ghost).
    ".wv-tabsmenu-row-drag-hidden {",
    "  display: none !important;",
    "}",
    // Applied to CROSS-window scopes only (which window the tab moves INTO)
    // and to group rows/headers a drop would join. Same-window reorders show
    // no scope outline — the ghost alone marks the slot (a full-window frame
    // there was loud but said nothing).
    ".wv-tabsmenu-drop-into {",
    "  outline: 2px solid var(--accent-blue, #4072e5) !important;",
    "  outline-offset: -2px;",
    "  border-radius: 4px;",
    "  background: rgba(64, 114, 229, 0.10) !important;",
    "}",
    // Preview of the tab being dragged, shown where it will land in the
    // target — THE primary drop indicator, so it carries the strong accent
    // (solid 2px + saturated tint), not the container around it.
    ".wv-tabsmenu-ghost {",
    "  opacity: 0.95;",
    "  pointer-events: none;",
    "  border-radius: 4px;",
    "  outline: 2px solid var(--accent-blue, #4072e5);",
    "  outline-offset: -2px;",
    "  background: rgba(64, 114, 229, 0.22) !important;",
    "}",
    // Tabs-menu toolbar button shows a small accent-blue dot at its
    // top-right when at least one library / file-type filter is active,
    // so the user can tell at a glance that the visible tab list is
    // narrowed. Same convention as the items-tree filter button
    // (`.wv-filter-tb-dot` above) — a discrete cue rather than a button-
    // wide tint.
    "#zotero-tb-tabs-menu {",
    "  position: relative;",
    "}",
    "#zotero-tb-tabs-menu.wv-tabs-menu-filter-active::after {",
    "  content: '';",
    "  position: absolute;",
    "  top: 3px;",
    "  right: 4px;",
    "  width: 6px;",
    "  height: 6px;",
    "  border-radius: 50%;",
    "  background: var(--color-accent, #5e6ad2);",
    "  pointer-events: none;",
    "}",
    // File-type filter button: small funnel positioned over the right
    // edge of the search input. Wrapper is given `position: relative`
    // so the absolute positioning anchors to the panel header.
    "#zotero-tabs-menu-wrapper {",
    "  position: relative;",
    "}",
    // Trim the input on the right so the funnel button sits OUTSIDE
    // it (not floating on top of the input background). Gated on
    // :has(#wv-tabs-menu-filetype-btn) so the margin only applies
    // while the funnel is actually present — without this, toggling
    // the Filters master off leaves the input narrower than native.
    "#zotero-tabs-menu-panel:has(#wv-tabs-menu-filetype-btn) #zotero-tabs-menu-filter {",
    "  margin-inline-end: 38px !important;",
    "}",
    // Clear ("x") for the filter field -- parity with the reader search
    // boxes (user request 2026-07-22). Absolutely positioned INSIDE the
    // input's right edge (the funnel owns the 38px outside the field);
    // visible only while the panel carries wv-tabs-filter-hastext, which
    // the input listener toggles on text.
    "#wv-tabs-menu-clear-btn {",
    "  position: absolute;",
    "  top: 0;",
    "  inset-inline-end: 44px;",
    "  height: 32px;",
    "  display: none;",
    "  align-items: center; justify-content: center;",
    "  padding: 0 2px;",
    "  border: none;",
    "  background: transparent;",
    "  cursor: pointer;",
    "  opacity: .75;",
    "  appearance: none;",
    "  -moz-appearance: none;",
    "}",
    "#wv-tabs-menu-clear-btn:hover { opacity: 1; }",
    "#zotero-tabs-menu-panel.wv-tabs-filter-hastext #wv-tabs-menu-clear-btn { display: inline-flex; }",
    // Extra right padding inside the field while the x is visible, so
    // typed text doesn't run under the button.
    "#zotero-tabs-menu-panel.wv-tabs-filter-hastext #zotero-tabs-menu-filter {",
    "  padding-inline-end: 22px;",
    "}",
    // Transparent at rest, hover/active fills from the same
    // `--fill-*` vars Zotero's `toolbarbutton` (and the items-tree
    // filter button) uses. No border, no permanent background.
    "#wv-tabs-menu-filetype-btn {",
    "  position: absolute;",
    // Match the search input's row exactly: it sits at the top of
    // the wrapper and is 32 px tall. We can't anchor with `bottom`
    // because the wrapper extends down through the tab list.
    "  top: 0;",
    "  inset-inline-end: 4px;",
    "  height: 32px;",
    "  display: inline-flex;",
    "  align-items: center; justify-content: center;",
    "  gap: 1px;",
    "  padding: 2px 4px;",
    "  background: none;",
    "  background-color: transparent;",
    "  border: none;",
    "  box-shadow: none;",
    "  outline: none;",
    "  border-radius: 5px;",
    "  color: var(--fill-secondary);",
    "  cursor: pointer;",
    "  -moz-context-properties: fill, fill-opacity, stroke, stroke-opacity;",
    "  fill: currentColor;",
    "  appearance: none;",
    "  -moz-appearance: none;",
    "}",
    "#wv-tabs-menu-filetype-btn .wv-tabs-menu-filetype-icon {",
    "  width: 20px; height: 20px;",
    "  -moz-context-properties: fill, fill-opacity, stroke, stroke-opacity;",
    "  fill: currentColor;",
    "}",
    "#wv-tabs-menu-filetype-btn .wv-tabs-menu-filetype-chev {",
    "  display: inline-flex; align-items: center;",
    "  width: 8px; height: 8px;",
    "  opacity: 0.85;",
    "}",
    "#wv-tabs-menu-filetype-btn:hover {",
    "  background-color: var(--fill-quinary);",
    "}",
    "#wv-tabs-menu-filetype-btn:active {",
    "  background-color: var(--fill-quarternary);",
    "}",
    // Active-filter cue: a blue dot on the funnel (same convention as the
    // library/reader filter buttons), not a colour tint. Anchored to the
    // funnel icon's upper-right; the button is position:absolute, so the dot
    // positions relative to it.
    "#wv-tabs-menu-filetype-btn .wv-tabs-menu-filetype-dot {",
    "  display: none; position: absolute; top: 6px; left: 14px;",
    "  width: 6px; height: 6px; border-radius: 50%;",
    "  background: var(--color-accent, #5e6ad2); pointer-events: none;",
    "}",
    "#wv-tabs-menu-filetype-btn.wv-active .wv-tabs-menu-filetype-dot { display: block; }",
    "#wv-tabs-menu-filetype-btn.wv-active:hover {",
    "  background-color: var(--fill-quinary);",
    "}",
    // Custom tooltip for group-library tabs. XUL <tooltip> won't
    // render HTML children, so the inner structure is built from
    // <vbox>/<hbox>/<description>/<image>; these CSS rules style
    // them.
    "tooltip#wv-tab-library-tooltip {",
    "  --panel-padding: 0;",
    "}",
    "#wv-tab-library-tooltip .wv-tab-tooltip-wrap {",
    "  padding: 6px 8px;",
    "  min-width: 200px;",
    "  max-width: 480px;",
    "}",
    "#wv-tab-library-tooltip .wv-tab-tooltip-title {",
    "  font-weight: 600;",
    "  margin: 0 0 2px 0 !important;",
    "  white-space: normal;",
    "}",
    "#wv-tab-library-tooltip .wv-tab-tooltip-sep {",
    "  height: 1px;",
    "  margin: 2px 0;",
    "  background: rgba(127,127,127,0.3);",
    "}",
    "#wv-tab-library-tooltip .wv-tab-tooltip-header {",
    "  margin-top: 2px;",
    "  gap: 6px;",
    "}",
    "#wv-tab-library-tooltip .wv-tab-tooltip-icon {",
    "  width: 16px;",
    "  height: 16px;",
    "  -moz-context-properties: fill, fill-opacity, stroke, stroke-opacity;",
    "  fill: #59ADC4;",
    "}",
    "#wv-tab-library-tooltip .wv-tab-tooltip-libname {",
    "  margin: 0 !important;",
    "  font-weight: 600;",
    "}",
    // The item type's icon in front of the title (tabs.ts _wvTabTooltipTitleEl):
    // inline on the first line, a wrapped title hanging under its text. The
    // native `.tooltip-label` has no padding (measured 2026-11-24, Zotero 10.0.8
    // and 11.0-beta.5: flow-root, padding and margin 0). Only the box is sized:
    // Zotero's `.icon-item-type` rules draw the image, themed.
    "#wv-tab-library-tooltip .wv-tab-tooltip-typed {",
    "  padding-inline-start: 20px;",
    "  text-indent: -20px;",
    "}",
    "#wv-tab-library-tooltip .wv-tab-tooltip-type {",
    "  width: 16px;",
    "  height: 16px;",
    "  margin-inline-end: 4px;",
    "  text-indent: 0;",
    "}",
    // File-type popup: small floating row of icon buttons under the
    // funnel. Mounts inside the tabs-menu panel so clicks on it
    // don't dismiss the parent <panel>. Matches the items-tree
    // filter popup's background by using the same `--material-menu`
    // var Mozilla applies to its menu/panel chrome. No transition
    // — appears in a single render.
    // Gear (settings) button mirroring the funnel — sits OUTSIDE
    // the search input on the LEFT. Same visual rules as the
    // funnel: no permanent box, hover fill from `--fill-quinary`.
    // Gated on :has(#wv-tabs-menu-settings-btn) so the left margin
    // only applies while the gear button is present (mirror of the
    // funnel-side gate above).
    "#zotero-tabs-menu-panel:has(#wv-tabs-menu-settings-btn) #zotero-tabs-menu-filter {",
    "  margin-inline-start: 38px !important;",
    "}",
    "#wv-tabs-menu-settings-btn {",
    "  position: absolute;",
    "  top: 0;",
    "  inset-inline-start: 4px;",
    "  height: 32px;",
    "  display: inline-flex;",
    "  align-items: center; justify-content: center;",
    "  padding: 2px 4px;",
    "  background: none;",
    "  background-color: transparent;",
    "  border: none;",
    "  box-shadow: none;",
    "  outline: none;",
    "  border-radius: 5px;",
    "  color: var(--fill-secondary);",
    "  cursor: pointer;",
    "  -moz-context-properties: fill, fill-opacity, stroke, stroke-opacity;",
    "  fill: currentColor;",
    "  appearance: none;",
    "  -moz-appearance: none;",
    "}",
    "#wv-tabs-menu-settings-btn .wv-tabs-menu-settings-icon {",
    "  width: 16px; height: 16px;",
    "  -moz-context-properties: fill, fill-opacity, stroke, stroke-opacity;",
    "  fill: currentColor;",
    "}",
    "#wv-tabs-menu-settings-btn:hover {",
    "  background-color: var(--fill-quinary);",
    "}",
    "#wv-tabs-menu-settings-btn:active {",
    "  background-color: var(--fill-quarternary);",
    "}",
    // Settings popup: stacked checkbox rows. Same chrome / no-fade
    // treatment as the file-type popup.
    // Just below the gear, from its start edge, never over it (MJT 2026-12-16
    // 22:03). The popup sits in the PANEL, the gear in the wrapper inside the
    // panel's padding (Zotero's --panel-padding, 8 px, _tabsMenuPanel.scss):
    // the gear ends 33 px under that padding (measured, Zotero 10 and 11),
    // then the items funnel's 3-px gap; across, the padding and the gear's
    // own 4 px. Until 1.4.0-dev.23 `top: 38px` left the padding out: 3 px
    // over the gear. Guard: test/tabs-menu-popups.spec.js.
    "#wv-tabs-menu-settings-popup {",
    "  position: absolute;",
    "  top: calc(var(--panel-padding, 8px) + 36px);",
    "  inset-inline-start: calc(var(--panel-padding, 8px) + 4px);",
    "  display: flex; flex-direction: column; gap: 4px;",
    "  padding: 8px 10px;",
    "  background-color: var(--material-sidepane);",
    "  background-image: linear-gradient(var(--material-menu), var(--material-menu));",
    "  border: 1px solid var(--material-panedivider, rgba(127,127,127,0.4));",
    "  border-radius: 6px;",
    "  box-shadow: 0 4px 12px rgba(0,0,0,0.18);",
    "  z-index: 1000;",
    "  transition: none !important;",
    "  animation: none !important;",
    "  opacity: 1;",
    "  min-width: 180px;",
    "}",
    ".wv-tabs-menu-settings-row {",
    "  display: flex; align-items: center; gap: 8px;",
    "  font-size: 12px;",
    "  cursor: pointer;",
    "  padding: 2px 0;",
    "}",
    ".wv-tabs-menu-settings-cb {",
    "  margin: 0;",
    "  cursor: pointer;",
    "}",
    ".wv-tabs-menu-settings-label {",
    "  user-select: none;",
    "}",
    // Highlight the library row of the currently-displayed item in
    // the libraries-collections-box when the item is replicated
    // across libraries (linked items present). Coloured background
    // on the inner `.box` so the existing `.current` font-weight
    // overlay still applies when both states match.
    "libraries-collections-box .row.wv-libraries-current-library .box {",
    "  background-color: var(--color-accent-secondary, rgba(46,168,229,0.18));",
    "  border-radius: 4px;",
    "}",
    // Annotation count badge — matches the item-pane attachment row
    // (`scss/elements/_attachmentRow.scss .annotation-btn`): a 12×12
    // universal `annotation-12` icon followed by the count, both
    // tinted with `--fill-secondary`.
    "#zotero-tabs-menu-list .row .wv-tabs-menu-anncount {",
    "  flex: 0 0 auto;",
    "  display: inline-flex;",
    "  align-items: center;",
    "  gap: 4px;",
    "  margin: 0 6px;",
    "  color: var(--fill-secondary);",
    "  font-variant-numeric: tabular-nums;",
    "}",
    "#zotero-tabs-menu-list .row .wv-tabs-menu-anncount-icon {",
    "  width: 12px;",
    "  height: 12px;",
    "  display: inline-block;",
    "  background-image: url(\"chrome://zotero/skin/16/universal/annotation-12.svg\");",
    "  background-repeat: no-repeat;",
    "  background-position: center;",
    "  background-size: 12px 12px;",
    "  -moz-context-properties: fill, fill-opacity, stroke, stroke-opacity;",
    "  fill: currentColor;",
    "}",
    "#zotero-tabs-menu-list .row .wv-tabs-menu-anncount-label {",
    "  line-height: 16px;",
    "}",
    // Pin glyph for pinned rows — small inline SVG appended at the END of
    // the row (right side, after the title). Themed via currentColor for
    // light/dark mode and slightly dimmed so the row's tab icon stays the
    // primary visual.
    "#zotero-tabs-menu-list .row .wv-tabs-menu-pin-icon {",
    "  flex: 0 0 12px;",
    "  display: inline-flex;",
    "  align-items: center;",
    "  justify-content: center;",
    "  width: 12px;",
    "  height: 12px;",
    "  margin-left: 6px;",
    "  margin-right: 4px;",
    "  color: var(--fill-secondary);",
    "}",
    "#zotero-tabs-menu-list .row .wv-tabs-menu-pin-icon svg {",
    "  width: 12px;",
    "  height: 12px;",
    "}",
    // The List all Tabs search's "why" labels (issue #78, Q3 option 1): after
    // the tab text, muted; the tab text yields first, the labels keep up to
    // 45% of the row. A tag label takes Zotero's 12-px tag drawing at the skin
    // root (the Tags section's own, scss/elements/_tagsBox.scss), never the
    // 16-px one shrunk (src-ts-ui.md "Match the native DRAWING").
    ".zotero-tabs-menu-entry.title > .wv-tabs-menu-why {",
    "  flex: 0 0 auto;",
    "  max-inline-size: 45%;",
    "  display: inline-flex;",
    "  align-items: center;",
    "  gap: 6px;",
    "  margin-inline-start: 6px;",
    "  overflow: hidden;",
    "  white-space: nowrap;",
    "  color: var(--fill-secondary);",
    "  font-weight: normal;",
    "}",
    ".row.selected .zotero-tabs-menu-entry.title > .wv-tabs-menu-why,",
    // The reader list's arrow highlight is data-selected only (reader.ts _wvWTKbdRows).
    ".row[data-selected=\"true\"] .zotero-tabs-menu-entry.title > .wv-tabs-menu-why {",
    "  color: inherit;",
    "  opacity: 0.85;",
    "}",
    ".wv-tabs-menu-why > .wv-tabs-menu-why-entry {",
    "  display: inline-flex;",
    "  align-items: center;",
    "  gap: 2px;",
    "  min-width: 0;",
    "  flex: 0 1 auto;",
    "}",
    ".wv-tabs-menu-why-entry > .wv-tabs-menu-why-text {",
    "  overflow: hidden;",
    "  text-overflow: ellipsis;",
    "}",
    ".wv-tabs-menu-why-entry > .wv-tabs-menu-why-icon {",
    "  flex: 0 0 12px;",
    "  width: 12px;",
    "  height: 12px;",
    "  background: url(\"chrome://zotero/skin/tag.svg\") center / 12px 12px no-repeat;",
    "  -moz-context-properties: fill, fill-opacity, stroke, stroke-opacity;",
    "  fill: currentColor;",
    "}",
    ".wv-tabs-menu-why > .wv-tabs-menu-why-more {",
    "  flex: 0 0 auto;",
    "}",
    // Row of file-type tiles inside the popup — sits below the
    // top bar (hint + Clear / × buttons) in column flow.
    "#wv-tabs-menu-filetype-popup .wv-tabs-menu-filetype-row {",
    "  display: flex; flex-direction: row; gap: 4px;",
    "  align-items: stretch;",
    "}",
    // Thin vertical separator between the file-type icons and the
    // Note tile inside the file-type filter popup.
    "#wv-tabs-menu-filetype-popup .wv-tabs-menu-filetype-sep {",
    "  width: 1px;",
    "  align-self: stretch;",
    "  background: rgba(127,127,127,0.4);",
    "  margin: 2px 4px;",
    "}",
    // The tag chips (issue #78 C; lib/style.ts, shared with the reader window).
    ...wvTabsTagChipRules("#wv-tabs-menu-filetype-popup"),
    // Just below the funnel, its end edge on the funnel's: the gear's popup's
    // rule, mirrored (above).
    // Taller than its room it scrolls (_wvTabsMenuPopNeed): its blocks keep
    // their height, the tags' own scroll box included.
    "#wv-tabs-menu-filetype-popup, #wv-tabs-menu-settings-popup { scrollbar-width: thin; }",
    "#wv-tabs-menu-filetype-popup > *, #wv-tabs-menu-settings-popup > * { flex-shrink: 0; }",
    "#wv-tabs-menu-filetype-popup {",
    "  position: absolute;",
    "  top: calc(var(--panel-padding, 8px) + 36px);",
    "  inset-inline-end: calc(var(--panel-padding, 8px) + 4px);",
    // Stack the top bar (hint + Clear / × buttons) above the row
    // of file-type tiles.
    "  display: flex; flex-direction: column; gap: 8px;",
    // Match the items-tree filter popup's breathing room: the
    // platform `<panel type="arrow">` chrome adds ~6 px padding on
    // each side and `wv-filter-popup-inner` adds another 6 px on top
    // — combined ~12 px. Mirror that here so both popups feel the
    // same despite us being a plain HTML div.
    "  padding: 12px;",
    // `--material-menu` is rgba(…, 0.58) — designed for XUL panels
    // that have a native backdrop-filter blur. Without the blur it
    // reads as transparent, so layer the same translucent menu var
    // on top of an opaque sidepane fill so the result is solid and
    // close to the items-tree filter's visual.
    "  background-color: var(--material-sidepane);",
    "  background-image: linear-gradient(var(--material-menu), var(--material-menu));",
    "  border: 1px solid var(--material-panedivider, rgba(127,127,127,0.4));",
    "  border-radius: 6px;",
    "  box-shadow: 0 4px 12px rgba(0,0,0,0.18);",
    "  z-index: 1000;",
    "  transition: none !important;",
    "  animation: none !important;",
    "  opacity: 1;",
    "}",
    // Tab rows inside a window (`.wv-winscope`) are indented well past the
    // window header, so the window → tab hierarchy reads clearly. Window/library
    // headers stay flush-left (they don't match `.row`). Targets the window
    // wrapper (present whether or not Sort-by-Library is on) rather than the
    // grouped class, so the indent applies in both states. Native rows
    // (`[data-tab-id]`) AND Weavero's all-windows / expanded-session rows match.
    "#zotero-tabs-menu-panel .wv-winscope .row[data-tab-id],",
    "#zotero-tabs-menu-panel .wv-winscope .wv-otherwin-row,",
    "#zotero-tabs-menu-panel .wv-winscope .wv-sessmenu-tabrow,",
    // Saved-window and saved-group boxes indent like the active ones
    // (user report 2026-07-16 — these two markers were missing here
    // and their rows sat at 6px).
    "#zotero-tabs-menu-panel .wv-winscope .wv-savedwin-tabrow,",
    "#zotero-tabs-menu-panel .wv-winscope .wv-tgmenu-tabrow {",
    "  padding-inline-start: 18px !important;",   // one icon-width in from the window header
    "}",
    // Library sub-headers are a secondary GROUPING, not a hierarchy level — so
    // they're centered (reading as dividers) instead of left-aligned at the same
    // indent as the window headers. Window headers (curwin / otherwin / sessmenu)
    // are excluded so they stay flush-left at the top of their window.
    "#zotero-tabs-menu-panel .wv-tabs-menu-library-header:not(.wv-curwin-header):not(.wv-otherwin-header):not(.wv-sessmenu-winhdr) {",
    "  justify-content: center !important;",
    "}",
    // The native library header's tick button has margin-inline-start:auto (pins it
    // right), which eats the free space and defeats centering — neutralise it so the
    // whole cluster centers together.
    "#zotero-tabs-menu-panel .wv-tabs-menu-library-header:not(.wv-curwin-header):not(.wv-otherwin-header):not(.wv-sessmenu-winhdr) .wv-tabs-menu-library-tick {",
    "  margin-inline-start: 0 !important;",
    "}",
    // Widen the panel to recover the horizontal space the row
    // indent eats into the tab title — AND to leave room for the
    // gear / funnel buttons flanking the search input. Default
    // upstream width is 350px (`scss/elements/_tabsMenuPanel.scss`).
    // Driven by `wv-tabs-menu-wide` (separate from `wv-tabs-menu-grouped`)
    // so the panel stays the same width whether or not the user has
    // "Sort by Library" enabled — avoids a width-jump on toggle.
    "#zotero-tabs-menu-panel.wv-tabs-menu-wide {",
    "  width: 420px !important;",
    "}",
    // Cap the list height to the viewport (minus the search box + anchor offset)
    // and scroll when the tabs/windows/sessions overflow — otherwise a long list
    // grows the panel off the bottom of the screen and the overflow is unreachable.
    "#zotero-tabs-menu-panel #zotero-tabs-menu-list {",
    "  overflow-y: auto !important;",
    "}",
    // The list is a XUL <vbox> (flex column): by default its children flex-shrink
    // and get CLIPPED (overflow:hidden cards) to fit, so a long list never scrolls —
    // it just hides content. Force the children not to shrink so the list overflows
    // and scrolls; _wvTabsMenuFitListHeight sets the list's explicit height (CSS
    // max-height is ignored on a vbox) to the space remaining on screen.
    "#zotero-tabs-menu-panel #zotero-tabs-menu-list > * { flex-shrink: 0 !important; }",
    // Group-library badge: a small group icon tucked into the bottom-right corner of
    // a tab's item icon, marking tabs that live in a group library when Sort-by-
    // Library is off (added by _wvDecorateGroupLibBadge).
    "#zotero-tabs-menu-panel .wv-grouplib-badge {",
    "  position: absolute !important; right: -4px; bottom: -4px;",
    "  width: 12px !important; height: 12px !important;",
    "  min-width: 0 !important; min-height: 0 !important; flex: none !important;",
    "  display: block !important; padding: 0 !important; margin: 0 !important;",
    "  background-size: contain !important; background-repeat: no-repeat !important;",
    "  background-position: center !important;",
    // a thin dark halo so the teal temple reads against the item icon beneath it
    "  filter: drop-shadow(0 0 0.7px #1c1c1e) drop-shadow(0 0 0.7px #1c1c1e);",
    "}",
    // The collections search box, once open, takes a line of its own under
    // the toolbar buttons at the pane's full width. Zotero caps it at 180 px
    // and shrinks it to whatever the row leaves, and the row now holds
    // Weavero's pane toggle and Bookmarks next to New Collection -- it had
    // become a slot a few characters wide (MJT, 2026-09-22). Zotero's
    // `.toolbar { height: 41px !important }` needs an !important of higher
    // specificity; the 6-px insets keep row 1 exactly where it was. The
    // magnifier stays where it was too (Zotero hides it inline while the
    // box is open; a second click there collapses the box -- pane.ts
    // `_wvWireCollectionsSearchToggle`): its wrapper dissolves
    // (display: contents) so the button keeps its place at the end of row 1
    // while the box alone wraps to the second line.
    // Every library tab's (zotero#6035): the ids here are rewritten to reach
    // the suffixed ids of a further library tab (lib/style.ts wvViewIdsCss),
    // and the magnifier is matched as Zotero's own scss matches it too,
    // `:is(#id, .class)` (same specificity; Zotero 10 has the id alone).
    // Until 2026-12-05 its id was not one of the rewritten ones, and in a
    // second library tab the magnifier went with Zotero's inline hide: the
    // Tabs layout's row 2 lost its search button while the box was open
    // (guard test/left-tabs-rows.spec.js, "a library tab after the window's
    // first").
    "#zotero-toolbar-collection-tree:has(#zotero-collections-search.visible) {",
    "  height: auto !important; min-height: 41px !important;",
    "}",
    "#zotero-collections-toolbar:has(#zotero-collections-search.visible) {",
    "  flex-wrap: wrap; height: auto !important; padding-top: 6px; padding-bottom: 6px;",
    "}",
    "#zotero-collections-toolbar:has(#zotero-collections-search.visible) > div {",
    "  display: contents !important;",
    "}",
    "#zotero-collections-toolbar:has(#zotero-collections-search.visible) :is(#zotero-tb-collections-search, .zotero-tb-collections-search) {",
    "  display: flex !important;",
    "}",
    "#zotero-collections-search.visible {",
    "  max-width: none !important; flex: 1 1 100%; width: auto; margin-top: 6px;",
    "}",
    // Closed, Zotero keeps an 8-px sliver of the box (max-width 0 plus its
    // end padding) to the right of the magnifier; open, that sliver moved to
    // line 2 and the button slid 8 px into its place (MJT, 2026-09-22: "the
    // magnifier is jumping around"). No sliver on row 1: the button sits at
    // the row's right end in both states.
    "#zotero-collections-search:not(.visible) {",
    "  display: none !important;",
    "}",
    // The collection row a context menu is open for: Weavero keeps the
    // selection (and the items list) where they were, this is the only cue.
    "#collection-tree .row.wv-ctx-row {",
    "  outline: 1px dashed color-mix(in srgb, currentColor 55%, transparent);",
    "  outline-offset: -2px;",
    "}",
    // Collapsed collections pane with Weavero's toggle button on: the band
    // Zotero leaves for dragging the pane back open (8/10 px by density) is
    // redundant -- shrink it to 1 px, as Zotero itself does for the context
    // pane, which also has a button (_splitter.scss). The border line stays
    // as the pane edge. The attribute is set only while the button exists.
    // Nor does it take the mouse: the 1 px strip at the window edge still
    // showed the resize cursor, and a drag opened the pane a few px wide
    // (with "stops at minimum width" the splitter has no collapse to snap
    // to) -- MJT 2026-10-05. The button is the way back.
    // Keyed on the PANE being collapsed too, not the splitter's `state` alone:
    // Zutilo's "sticky" toggle shows the pane again and leaves the splitter at
    // state="collapsed" (its 10 px draggable divider), and these rules made
    // that splitter 1 px with no pointer -- an open pane nobody could resize
    // (Zutilo x Weavero check, 2026-11-15). `collapsed` is "" on Zotero 11 and
    // "true" on 10.
    "#zotero-collections-pane:is([collapsed=\"\"], [collapsed=\"true\"]) + #zotero-collections-splitter[state=\"collapsed\"][wv-thin] {",
    "  --draggable-size: 1px !important;",
    "}",
    // Pointer-less only while "stops at minimum width" has taken the
    // collapse away (data-wv-collapse): with that setting off, Zotero's
    // snap is back and the strip drags the pane open again.
    "#zotero-collections-pane:is([collapsed=\"\"], [collapsed=\"true\"]) + #zotero-collections-splitter[state=\"collapsed\"][wv-thin][data-wv-collapse] {",
    "  pointer-events: none !important;",
    "}",
    // The OPEN splitter with "stops at minimum width" on: Zotero's
    // `splitter-invisible-size` (_splitter.scss), which it keys on
    // `[collapse="before"]` -- the attribute the setting takes away. It
    // overlaps the items pane and takes no room; its 1-px border is the
    // edge between the panes. Without it the splitter took its 5 px (8 in
    // the comfortable density) and showed the window background: the
    // pane's own colour on Windows, a dark strip on Linux, where Zotero
    // leaves #main-window to the system's background (issue #63,
    // 2026-11-04). Mirrored from Zotero, the RTL case too.
    "#zotero-collections-splitter[data-wv-collapse=\"before\"]:not([orient=\"vertical\"]):not([state=\"collapsed\"]) {",
    "  border-right: 0; border-left: var(--material-border-quarternary);",
    "  margin-right: calc(1px - var(--draggable-size)); margin-left: -1px;",
    "}",
    "#zotero-collections-splitter[data-wv-collapse=\"before\"]:not([orient=\"vertical\"]):not([state=\"collapsed\"]):-moz-locale-dir(rtl) {",
    "  border-left: 0; border-right: var(--material-border-quarternary);",
    "  margin-left: calc(1px - var(--draggable-size)); margin-right: -1px;",
    "}",
    // The note outline in the place of Better Notes' left pane while it is on
    // (note-nav.ts _wvNnMarkDoc; MJT 2026-11-04): BN's outline pane and its
    // splitter in a note tab (3.3.3 patches/noteEditor.ts). Off, or without
    // Weavero, nothing here applies and the pane is as BN left it.
    ":root[data-wv-note-outline] #bn-outline-container, :root[data-wv-note-outline] #bn-outline-splitter { display: none !important; }",
    // Issue #58: the Tag Selector's handle -- a pill just under Zotero's
    // tags splitter (pane.ts _wvApplyTagSelectorHandle). A XUL <splitter>
    // paints neither children nor generated content (verified 2026-10-14: a
    // red ::after and a blue child both invisible while a red background
    // painted; computed style for the pseudo still reads a box), so the pill
    // is a position: fixed host at the END of the collections pane (never
    // the splitter's neighbour, which it collapses; `fixed="true"` keeps the
    // splitter's drag from writing a height on it, as it does on every
    // other child of the pane -- MJT's first real drag left it 0 px tall
    // and the pill 6 px up over the tree), placed from the splitter's rect
    // on every relayout: in the selector's top padding while open, on the
    // band once collapsed. The host takes the click itself (what you see is
    // what you press; the band around it still drags); the sibling
    // combinator paints the filter mark from the splitter's state. `hidden`
    // while the splitter has no box (pane collapsed); the explicit rule
    // because the display rule would outrank the UA's [hidden].
    // height !important: the splitter's drag writes `height: 0px` INLINE on
    // every child of the pane that is not a XUL element marked fixed /
    // hidden (the host was an HTML div at first; MJT's drags, 2026-10-14,
    // twice), and a 0 px host put the pill 6 px up over the tree. The host
    // is a XUL box with fixed="true" now (pane.ts), and an important
    // stylesheet rule outranks an inline write should anything else try.
    ...wvPillCss(".wv-ts-handle"),
    ".wv-ts-handle { position: fixed; height: 12px !important; z-index: 10; }",
    // Collapsed with the list still filtered by a tag: nothing else says so.
    "#zotero-tags-splitter[wv-handle][data-wv-mark=\"1\"] ~ .wv-ts-handle::before { background: var(--accent-blue); }",
    // The right-hand twins: the item pane's and the reader context pane's
    // collapsed splitters keep Zotero's 1 px strip (_splitter.scss), which
    // showed the resize cursor and did nothing on a drag once "stops at
    // minimum width" had taken their collapse away (data-wv-collapse marks
    // that). Zotero's sidenav toggle reopens both -- MJT 2026-10-05.
    // The item pane's only while the pane really is collapsed (the sticky
    // toggle case above, on the right).
    "#zotero-items-splitter[state=\"collapsed\"][data-wv-collapse]:has(+ #zotero-item-pane:is([collapsed=\"\"], [collapsed=\"true\"])),",
    "#zotero-context-splitter[state=\"collapsed\"][data-wv-collapse],",
    "#zotero-context-splitter-stacked[state=\"collapsed\"][data-wv-collapse] {",
    "  pointer-events: none !important;",
    "}",
    // Linux: the menu bar of an EXTRA main window (survey 2026-10-01). A window
    // from Zotero.openMainWindow comes up with chrome flags TITLEBAR / CLOSE /
    // RESIZE only (measured: no CHROME_MENUBAR, although the call passes
    // `chrome,all`), so its root carries chromehidden="menubar ..." and the
    // toolkit's `:root[chromehidden~="menubar"] .chromeclass-menubar
    // { display: none }` removes #toolbar-menubar -- the only element it hits.
    // Zotero's Windows skin overrides that (scss/win/_titleBar.scss:
    // `#toolbar-menubar { display: initial; }`, "Need this to force show the
    // menubar"); the Linux skin does not. With Hide Title Bar on, Alt then
    // revealed an EMPTY row and #titlebar's justify-content: center moved the
    // caption buttons to the middle of it (915px from the right); with it off
    // the window had no menus at all. `block` is what the primary window
    // computes. Guard: test/linux-window-chrome.spec.js.
    "@media (-moz-platform: linux) {",
    "  :root[chromehidden~=\"menubar\"] #toolbar-menubar { display: block; }",
    "}",
].join("\n");

// ===========================================================================
// THE JUMP MARK: the mark on what a click on a citation or a reference
// shows (MJT 2026-12-04, "blue both ways, 5 s both ways"). One look in both
// directions, Zotero's own: a click on a citation in the text lands on the
// reference under the reader's mark (pdf-view.js _navigate ->
// _highlightPosition), and Weavero's marks of the way back -- the place a
// reference is cited on, a reference shown from the item pane (refs.ts
// _wvRefsEntryMark), and the pictures of them beside the pane and in the
// link preview (cite-preview.ts, preview-highlight.ts) -- are drawn the way
// that mark is: the reader's SELECTION_COLOR (reader src/common/defines.js)
// through page.js _pushHighlightedPosition -> _pushHighlight, 40 % multiply
// on a light page, 30 % plus-lighter on a dark one ('lighter' on a canvas,
// the same additive blend: page.js's own note on its canvas past). Until
// 2026-12-04 the way back was Zotero's preview red at 25 % for 5 s and the
// way there Zotero's blue for 2 s ("Any reason to show the in-text citation
// highlight pink, while the highlight on the way back is blue?").
// ===========================================================================
export const WV_JUMP_MARK_COLOR = "#71ADFD";
export interface WvJumpMarkLook { opacity: number; blend: string; canvasOp: GlobalCompositeOperation }
export const WV_JUMP_MARK_LIGHT: WvJumpMarkLook = { opacity: 0.4, blend: "multiply", canvasOp: "multiply" };
export const WV_JUMP_MARK_DARK: WvJumpMarkLook = { opacity: 0.3, blend: "plus-lighter", canvasOp: "lighter" };
/** How long a jump mark stays, Zotero's own included: its 2 s are made 5 by
 *  the view's resettable highlight (reader.ts _wvEnsureResettableHighlight). */
export const WV_JUMP_MARK_MS = 5000;
/** The look for a PDF view's page theme: `scheme` is the WAIVED view's
 *  `_themeColorScheme` (pdf-view.js, from the colours of the reader's
 *  appearance -- "dark" for a dark page in a light UI too), as page.js reads it. */
export function wvJumpMarkLook(scheme: unknown): WvJumpMarkLook {
    return scheme === "dark" ? WV_JUMP_MARK_DARK : WV_JUMP_MARK_LIGHT;
}
/** A PDF view's marked position (`_highlightedPosition`) as a string: page and
 *  rects. The two clear timers of a jump mark (reader-panels.ts
 *  _wvOutlineHighlightInPlace, reader.ts _wvEnsureResettableHighlight) clear only
 *  the mark they drew -- compared by value, not identity: the same position
 *  read through a waived and a plain wrapper is not `===`. "" for none. */
export function wvJumpMarkSig(pos: unknown): string {
    try {
        if (!pos || typeof pos !== "object") return "";
        const p = pos as { pageIndex?: unknown; rects?: unknown };
        const rects = Array.isArray(p.rects) || (p.rects && typeof (p.rects as { length?: unknown }).length === "number")
            ? Array.from(p.rects as ArrayLike<ArrayLike<number>>, (r) => Array.from(r, (v) => Number(v)))
            : [];
        return JSON.stringify([Number(p.pageIndex), rects]);
    }
    catch (e) {
        return "";
    }
}
/** The pages a marked position draws on: its page, and the next one when it
 *  carries `nextPageRects` (reader page.js `_positionAffectsPage`). [] for none. */
export function wvJumpMarkPages(pos: unknown): number[] {
    try {
        if (!pos || typeof pos !== "object") return [];
        const p = pos as { pageIndex?: unknown; nextPageRects?: unknown };
        const i = Number(p.pageIndex);
        if (!Number.isInteger(i)) return [];
        return p.nextPageRects ? [i, i + 1] : [i];
    }
    catch (e) {
        return [];
    }
}
