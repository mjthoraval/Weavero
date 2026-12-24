// Weavero stylesheets in Zotero documents.
//
// A skip-if-exists guard (`if (doc.getElementById(id)) return;`) keeps the
// PREVIOUS build's rules alive after a hot upgrade, and a version constant
// only works while someone remembers to bump it (src-ts.md "sheet replace";
// survey 2026-10-06 §3.2, ~15 injection sites in four spellings). One
// helper: find or create the element, write the text when it differs.

import { WV_PP_TAG_PALETTE } from "./people-tags";

const HTML_NS = "http://www.w3.org/1999/xhtml";

/** Library-view element ids Weavero's rules name. On a Zotero with its own windows
 *  every library tab but a window's first suffixes them with "-" + its tab id,
 *  "tab-" and random characters (libraryView.js init, tabs.js; zotero#6035), and
 *  ItemTree's own id the same way (itemTree.jsx `get id`). An id missing here is
 *  matched in the window's first library tab only: the collections search's magnifier
 *  (`#zotero-tb-collections-search`) was hidden in every further one while the box was
 *  open (2026-12-05), so every id of the collections pane's template (libraryView.js
 *  `content`) is listed. */
const WV_VIEW_IDS = [
    "zotero-items-pane-container", "zotero-toolbar-collection-tree", "zotero-collections-splitter",
    "zotero-collections-toolbar", "zotero-collections-search", "zotero-tag-selector-container",
    "zotero-view-item-sidenav", "zotero-collections-tree", "zotero-collections-pane", "zotero-items-splitter",
    "zotero-items-toolbar", "zotero-layout-switcher", "zotero-tag-selector", "item-tree-main-default",
    "zotero-items-tree", "zotero-items-pane", "zotero-item-pane", "zotero-view-item", "zotero-tb-search",
    "item-tree-main",
    "zotero-trees", "zotero-tb-collection-add", "zotero-tb-collections-search", "zotero-collections-tree-shim",
    "zotero-collections-tree-container", "zotero-tags-splitter", "zotero-collections-grippy",
    // The collection tree itself (libraryView.js: 'collection-tree' + the suffix): the
    // right-clicked row's dashed outline (constants.ts `.wv-ctx-row`) was missing in
    // every further library tab (review of aa2e2524, 2026-12-05).
    "collection-tree",
];
const WV_VIEW_ID_RE = new RegExp("#(" + WV_VIEW_IDS.join("|") + ")(?![\\w-])", "g");

/** Ids whose table names its ROWS after itself (virtualized-table.jsx: id + "-row-" + N):
 *  a further tab's rows start with "<id>-tab-" too, so the prefix keeps them out. */
const WV_VIEW_ROW_IDS = new Set(["collection-tree"]);

/** The suffixes a library view's ids can carry: "-" + its tab id (libraryView.js init,
 *  when the window already has a primary view). A library tab's id is "tab-" and random
 *  characters, or "zotero-pane" for the window's first library tab (tabs.js add and
 *  restoreState, zoteroPane.js). That first tab carries "-zotero-pane" whenever it loads
 *  while another view is the primary one: a restored window whose selected library tab
 *  is not the first, or the first tab unloaded (Zotero_Tabs.unload re-adds it under the
 *  same id) and loaded again. Every rule keyed on "-tab-" alone missed that tab (review
 *  of paneviews, 2026-12-05). */
const WV_VIEW_FIRST_TAB_SUFFIX = "-zotero-pane";

/** One library-view element, in whichever view of the window: `#x`, `[id^="x-tab-"]`,
 *  `#x-zotero-pane`, as a selector list for querySelector / closest. */
export function wvViewIdSel(id: string): string {
    return "#" + id + ', [id^="' + id + '-tab-"], #' + id + WV_VIEW_FIRST_TAB_SUFFIX;
}

/** A stylesheet's library-view ids, made to match every library tab: `#x` becomes
 *  `:is(#x, [id^="x-tab-"], #x-zotero-pane)`, the same specificity (`:is` takes its
 *  most specific argument, an id). Until 2026-11-07 a rule
 *  reached the window's first library tab alone: in a second one the multi-line
 *  titles did not wrap, so their rows were measured back to one line. */
export function wvViewIdsCss(css: string): string {
    return css.replace(WV_VIEW_ID_RE, (_m, id: string) => ':is(#' + id + ',[id^="' + id + '-tab-"]' + (WV_VIEW_ROW_IDS.has(id) ? ":not(.row)" : "")
        + ",#" + id + WV_VIEW_FIRST_TAB_SUFFIX + ")");
}

/** Weavero's buttons are as high as what is in them, unless their own rule says otherwise. Zotero's Windows sheet gives
 *  every HTML button 28 px (win/zotero.css): the small ones set among words -- a mark after a value, "Use This", a
 *  source's name -- made their line 11 px higher and put its label off it, on Windows alone (GitHub's Windows,
 *  cifix141). As weak as Zotero's rule, and after it: any class rule with a height wins. prefs.html has its own copy. */
export const WV_BTN_CSS = "button:where([class*=\"wv-\"]) { height: auto; }\n";

/** Inject (or refresh) the stylesheet `id` in `doc`. Idempotent and cheap:
 *  the text is written only when it changed, so an "ensure" pass that runs
 *  on every apply costs a string compare. `parent` overrides the default
 *  host (`doc.head`, else the document element -- XUL documents have no
 *  head) but NOT the lookup, which is `doc.getElementById`: a shadow root
 *  host would get a new copy on every call (look it up in the root
 *  instead). Returns the element, or null without a document. */
export function wvInjectStyle(doc: any, id: string, css: string, parent?: any): any {
    if (!doc) return null;
    css = wvViewIdsCss(css);
    let st: any = doc.getElementById(id);
    if (st && st.localName !== "style") { try { st.remove(); } catch (e) {} st = null; }
    if (!st) {
        st = doc.createElementNS(HTML_NS, "style");
        st.id = id;
        (parent || doc.head || doc.documentElement).appendChild(st);
    }
    if (st.textContent !== css) st.textContent = css;
    return st;
}

/** The option-tile rules of the filter popups (survey 2026-10-06 §4 #10):
 *  the library filter, the reader annotations filter, the bookmarks chip
 *  popup and the reader-window file-type popup each carried a copy of
 *  `.wv-filter-opt` -- idle, hover, selected (+hover), excluded (+hover: the
 *  diagonal slash), the 26x26 icon tile (4 px around a 16-px glyph, Zotero's
 *  glyph-in-button ratio; the height PINNED, since the reader iframe's
 *  line-height otherwise gave tiles of three heights, 2026-09-21) -- and
 *  two had drifted. `prefix` scopes the rules (`#wv-reader-filter-popup`,
 *  `.wv-bm-chip-popup`, "" for the library sheet); `dark` says how the
 *  surface signals a dark theme for the selected tile's brighter variant:
 *  the `wv-ui-dark` root class, the OS scheme, or not at all. */
export function wvFilterTileRules(prefix: string, dark: "class" | "media" | "none" = "none"): string[] {
    const p = prefix ? prefix + " " : "";
    const st = wvFilterStateRules(p + ".wv-filter-opt[data-selected=\"true\"]", p + ".wv-filter-opt[data-excluded=\"true\"]", dark);
    return [
        p + ".wv-filter-opt{display:inline-flex;align-items:center;gap:6px;padding:2px 8px;border-radius:4px;cursor:pointer;border:1px solid rgba(127,127,127,0.4);background:transparent;color:inherit;font:inherit;font-size:12px;}",
        p + ".wv-filter-opt:hover{background:rgba(127,127,127,0.08);}",
        ...st.light,
        p + ".wv-filter-opt-icon{padding:4px;min-width:26px;height:26px;box-sizing:border-box;justify-content:center;gap:0;}",
        ...st.dark,
    ];
}

/** The filter tiles' two states (wvFilterTileRules), for any selectors: `sel` shown alone (the blue fill, brighter in
 *  a dark theme as `dark` signals it), `exc` hidden (the red diagonal slash), each with its hover. The tiles' own
 *  sheet and the parts of other surfaces that act as filters (the researcher page's overview, people-wfilter.ts)
 *  share these colours. A list of selectors is written `:is(...)`. */
export function wvFilterStateRules(sel: string, exc: string, dark: "class" | "media" | "none" = "none"): { light: string[]; dark: string[] } {
    const slash = (line: string, wash: string) =>
        "background:linear-gradient(to top right,transparent calc(50% - 1px)," + line + " calc(50% - 1px)," + line + " calc(50% + 1px),transparent calc(50% + 1px))," + wash + ";";
    const light = [
        sel + "{background:rgba(94,106,210,0.34);border-color:rgba(94,106,210,0.95);box-shadow:inset 0 0 0 1px rgba(94,106,210,0.55);}",
        sel + ":hover{background:rgba(94,106,210,0.45);}",
        exc + "{border-color:rgba(220,72,72,0.7);" + slash("rgba(220,72,72,0.85)", "rgba(220,72,72,0.10)") + "}",
        exc + ":hover{" + slash("rgba(220,72,72,0.95)", "rgba(220,72,72,0.16)") + "}",
    ];
    const darkSel = [
        sel + "{background:rgba(120,134,255,0.40);border-color:rgba(150,162,255,1);box-shadow:inset 0 0 0 1px rgba(150,162,255,0.6);}",
        sel + ":hover{background:rgba(120,134,255,0.52);}",
    ];
    const darkOut = dark === "class" ? darkSel.map((r) => ":root.wv-ui-dark " + r)
        : dark === "media" ? ["@media (prefers-color-scheme: dark){" + darkSel.join("") + "}"] : [];
    return { light, dark: darkOut };
}

/** The coloured-tag rules of the tag chips (issue #78 plan §3, commit 6): the
 *  items filter, the reader annotations filter, the reader window's and the
 *  List all Tabs funnel each carried, or were to carry, a copy. Zotero first
 *  (scss/components/_tagSelector.scss `.colored`): a coloured tag is bold, a
 *  non-emoji one has a dot before its name, and a SELECTED coloured chip is
 *  filled with its colour, its text and the dot's ring in `--color-background`
 *  -- not Weavero's indigo selection. The colour is `--wv-tag-color`, set inline
 *  from `wvTagPaint` and read by `background-color` only (a synced value: never a
 *  `background` shorthand). `dark` as wvFilterTileRules': the selected fill
 *  must out-rank the tile set's dark selection, which is written the same way.
 *  Call it AFTER wvFilterTileRules in the same sheet. */
export function wvFilterTagRules(prefix: string, dark: "class" | "media" | "none" = "none"): string[] {
    const p = prefix ? prefix + " " : "";
    const col = p + ".wv-filter-opt.wv-filter-tag-colored";
    const sel = col + "[data-selected=\"true\"]:not(.wv-filter-tag-emoji)";
    const fill = [
        sel + "{background-color:var(--wv-tag-color,currentColor);background-image:none;border-color:var(--wv-tag-color,currentColor);box-shadow:none;color:var(--color-background,Canvas);}",
        sel + ":hover{background-color:var(--wv-tag-color,currentColor);opacity:.75;}",
        sel + "::before{border-color:var(--color-background,Canvas);}",
    ];
    const out = [
        col + "{font-weight:600;}",
        col + ":not(.wv-filter-tag-emoji)::before{content:\" \";display:inline-block;width:8px;height:8px;margin-right:4px;border-radius:50%;background-color:var(--wv-tag-color,currentColor);border:1px solid rgba(127,127,127,0.3);vertical-align:-1px;flex:0 0 auto;}",
        ...fill,
    ];
    if (dark === "class") out.push(...fill.map((r) => ":root.wv-ui-dark " + r));
    else if (dark === "media") out.push("@media (prefers-color-scheme: dark){" + fill.join("") + "}");
    return out;
}

/** The height of a filter popup's scrolling list of values: the Researchers
 *  popup's sections (people.ts) and the tabs funnel's tag chips (Q11, decided
 *  20:31, "box 150 px"). One constant; the items filter's suggestion box is
 *  120 px (constants.ts), a difference listed to unify. */
export const WV_FILTER_LIST_BOX_PX = 150;

/** The items filter's search field: one rounded box holding the mode trigger
 *  and the input, as Zotero's quick search holds its dropmarker. Also the tabs
 *  funnel's tag field (issue #78 C), so the two fields look the same. */
export function wvFilterSearchWrapRules(prefix: string): string[] {
    const p = prefix ? prefix + " " : "";
    return [
        p + ".wv-filter-search-wrap {display: flex; align-items: stretch; flex: 1 1 auto; border: 1px solid rgba(127,127,127,0.4); border-radius: 4px; background: rgba(127,127,127,0.06);}",
        p + ".wv-filter-search-wrap:focus-within {border-color: rgba(94,106,210,0.8); background: rgba(127,127,127,0.10);}",
        p + ".wv-filter-search-wrap .wv-filter-mode-trigger {border: none; border-right: 1px solid rgba(127,127,127,0.4); border-radius: 0; background: transparent; padding: 2px 6px;}",
        p + ".wv-filter-search-wrap .wv-filter-search-input {border: none; background: transparent; flex: 1 1 auto; border-radius: 0; padding: 2px 8px;}",
        p + ".wv-filter-search-wrap .wv-filter-search-input:focus {outline: none;}",
    ];
}

/** The tag chips of the tabs funnel (issue #78 C), one copy for the main
 *  window's popup and the reader window's: a wrapping block that never widens
 *  the popup (`width: 0; min-width: 100%`) and scrolls past 150 px (the
 *  Researchers popup's height, people.ts); the name cut at 180 px; a muted
 *  count of open tabs (Q10); a chip whose tabs the other choices all hide
 *  faded as Zotero's tag selector fades a disabled tag (_tagSelector.scss,
 *  .6); a chip whose libraries colour it differently draws one circle per
 *  colour with a "/" between (Q18) instead of wvFilterTagRules' one dot --
 *  the hide out-ranks that rule (one class more). Call it AFTER
 *  wvFilterTagRules in the same sheet. */
export function wvTabsTagChipRules(prefix: string): string[] {
    const p = prefix ? prefix + " " : "";
    return [
        p + ".wv-tabs-menu-tag-block{display:flex;flex-direction:column;gap:4px;margin-top:6px;padding-top:6px;border-top:1px solid var(--fill-quinary);}",
        p + ".wv-tabs-menu-tag-row{display:flex;flex-wrap:wrap;gap:4px;align-content:flex-start;width:0;min-width:100%;max-height:" + WV_FILTER_LIST_BOX_PX + "px;overflow-y:auto;}",
        p + ".wv-tabs-tag-more{flex:0 0 100%;color:var(--fill-secondary);font-size:11px;}",
        p + ".wv-tabs-menu-tag-row > .wv-tabs-tag-sep{flex:0 0 100%;height:0;}",
        p + ".wv-tabs-tag-chip{max-width:100%;}",
        p + ".wv-tabs-tag-chip > .wv-tabs-tag-name{max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}",
        p + ".wv-tabs-tag-chip > .wv-tabs-tag-count{color:var(--fill-secondary);font-variant-numeric:tabular-nums;font-weight:normal;}",
        p + ".wv-tabs-tag-chip[data-selected=\"true\"].wv-filter-tag-colored > .wv-tabs-tag-count{color:inherit;opacity:.8;}",
        p + ".wv-tabs-tag-chip.wv-tabs-tag-faded{opacity:.6;}",
        p + ".wv-filter-opt.wv-filter-tag-colored.wv-tabs-tag-multi:not(.wv-filter-tag-emoji)::before{display:none;}",
        p + ".wv-tabs-tag-dots{display:inline-flex;align-items:center;gap:2px;flex:0 0 auto;}",
        p + ".wv-tabs-tag-dot{display:inline-block;width:8px;height:8px;border-radius:50%;background-color:var(--wv-dot-color,currentColor);border:1px solid rgba(127,127,127,0.3);}",
        p + ".wv-tabs-tag-chip[data-selected=\"true\"] .wv-tabs-tag-dot{border-color:var(--color-background,Canvas);}",
        p + ".wv-tabs-tag-slash{opacity:.6;font-weight:normal;}",
    ];
}

/** A tag's colour as Zotero paints it: one of the nine standard colours goes
 *  through its theme token, `var(--tag-<name>-opaque, <hex>)` (Zotero's
 *  $tagColorsLookup, scss/abstracts/_variables.scss: the token drops the alpha
 *  and differs from the raw hex for orange and gray); any other hex colour as
 *  it is (wvDataColor); null for anything else. For a colour property or a
 *  custom property read by one, never a style string. */
export function wvTagPaint(c: unknown): string | null {
    const hex = wvDataColor(c);
    if (!hex) return null;
    const p = WV_PP_TAG_PALETTE.find((x) => x.color === hex.toLowerCase());
    return p ? "var(" + p.token + ", " + p.color + ")" : hex;
}

/** A colour taken from a library's data (a tag's colour: a synced setting any
 *  editor of a group writes; an annotation's colour: Zotero checks it
 *  unanchored) as a hex colour -- #rgb, #rgba, #rrggbb or #rrggbbaa -- or null
 *  for anything else. Such a colour goes to a colour property
 *  (`backgroundColor`, `fill`, a variable read only by one), never into a
 *  `background` shorthand or a style string. */
export function wvDataColor(c: unknown): string | null {
    return typeof c === "string" && /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(c) ? c : null;
}

/** A context-filled icon (`-moz-context-properties: fill`) painted `fill`:
 *  "currentColor", or a data colour through `wvDataColor`; nothing when it is
 *  neither. Set as properties, never as a style string. */
export function wvSetIconFill(img: any, fill: unknown): void {
    const c = fill === "currentColor" ? "currentColor" : wvDataColor(fill);
    if (!img || !c) return;
    img.style.setProperty("-moz-context-properties", "fill");
    img.style.setProperty("fill", c);
}

/** Remove the stylesheet `id` from `doc` if present. */
export function wvRemoveStyle(doc: any, id: string): void {
    try {
        const st = doc && doc.getElementById(id);
        if (st) st.remove();
    }
    catch (e) {}
}
