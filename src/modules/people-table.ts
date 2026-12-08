// Researchers tab as Google Contacts, step 2 (design approved by MJT 2026-11-25,
// his answers 2026-11-26): the left pane and the table of researchers.
//   - LEFT PANE, "Views + Manage + Browse" (Google Contacts' left navigation):
//     the add button, a menu (New Researcher, Build from Followed Authors,
//     Import from a File: the actions, MJT 2026-12-02); the views with their
//     counts -- Researchers, Followed, To check --; "Fix and manage" --
//     Suggested links, Duplicates, Sources disagree, Without ORCID (views
//     over the records; views only) --; "Browse by" Institution, Country,
//     Position, each opening to its values with their counts: a click filters
//     the table to the value, Alt+click excludes it (the list's filters, lib/
//     people-list.ts wvPpFilterClick); the filters on show above the table, each
//     with its x. No list of researchers, no sort control, no funnel there.
//     No Export: Weavero has no export of the researchers yet.
//   - THE SEARCH across the top of the centre, above the table; at its end
//     Weavero's funnel (MJT 2026-12-02), one panel over those same filters
//     and the tag selector's tags (the _wvPeopleRFilter* methods).
//   - THE TABLE is Zotero's own VirtualizedTable (chrome/content/zotero/
//     components/virtualized-table.jsx, the items list's; MJT 2026-11-26: "The
//     column headers should work the same as the column headers in the items
//     list of Zotero"): a click on a title sorts, again reverses, the arrow
//     shows it; a border dragged resizes; a title dragged moves the column; a
//     right-click on the titles opens the column menu, a checkmark per column.
//     Widths, order, sort and the columns shown or hidden are kept in ONE pref,
//     `weavero.people.columns` (JSON per column: width, ordinal, sortDirection,
//     shown -- `shown` only once the user chose it). By default a column no
//     researcher has a value in is hidden (today Country), and so are the
//     columns of COL_OFF (Papers -- the total of My Library and Group
//     Libraries, which show --, PhD advisor, Tags). Mounted the way
//     Zotero's Locate manager mounts one (locateManager.jsx): ReactDOM.createRoot
//     on our box, React.createElement(VirtualizedTable, props); the same API in
//     Zotero 10 and 11 (both checked, 2026-11-26).
//   - A ROW under the mouse: its initials become a checkbox (checked rows stay
//     checked, Shift+click checks a range, Ctrl+click on the row too); at its
//     right end a star (follow / unfollow, filled while followed), the pencil
//     (the page in edit mode) and ⋮ (the row's menu, also on a right-click). A
//     click elsewhere on the row opens the page; Enter and a double-click too.
//   - Rows checked: a bar above the table -- how many, select all, Follow,
//     Unfollow, Merge (exactly two, through the duplicates' merge). Escape clears.
//   - No "to check" dot after the names (the To check view says it); the number
//     columns are aligned left, as their titles.
//
// Mixed onto WeaveroPlugin.prototype after people.ts (index.ts).

import { wvLivePlugin } from "../lib/live";
import { wvStr } from "../lib/l10n";
import { winOf, wvHtmlEl, wvPopupHost, wvSetBoolAttr } from "../lib/dom";
import { wvOutsideClick, wvReachableDocs } from "../lib/dismiss";
import { wvListen, wvUnlisten } from "../lib/listen";
import { wvFunnelStemEl } from "./constants";
import { wvSvgEl } from "../lib/svg";
import { wvMenuItem } from "../lib/menu";
import { wvAccel, wvAccelAny } from "../lib/keys";
import { WvPpRecord, wvPpCountryName, wvPpDisplayName, wvPpNameAs } from "../lib/people-record";
import {
    WV_PP_MENUS, WV_PP_TOGGLES, WV_PP_TABLE_COLS, WvPpFilters, WvPpFilterSet, WvPpInfo, WvPpLibStat, WvPpMenu,
    wvPpAdvisorName, wvPpAdvisorText, wvPpColsOrder, wvPpDuplicates, wvPpFilterValueState, wvPpFiltersCount, wvPpFiltersParse, wvPpInitials, wvPpLinkQueue, wvPpListFilter, wvPpMenuValues, wvPpTableSort,
    wvPpEm, wvPpRowHeight, wvPpToggleHolds,
} from "../lib/people-list";
import { wvPpTagCounts, wvPpTagFilter, wvPpTagsOf } from "../lib/people-tags";

declare const Zotero: any;

const live = (): any => wvLivePlugin();

/** The VirtualizedTable's id: its rows are `<id>-row-<n>`, its width rules in
 *  a `<style class="<id>-style">` it adds to the document (removed with it). */
export const WV_PP_TABLE_ID = "wv-pp-tbl";
const PREF_COLS = "weavero.people.columns";
const MENU_COLS = "wv-pp-colmenu";
const MENU_ROW = "wv-pp-rowmenu";
const MENU_MERGE = "wv-pp-mergemenu";
/** The menu of the left pane's add button: New Researcher, the two builds. */
const MENU_ADD = "wv-pp-addmenu";
const ADD_BTN_ID = "wv-pp-add";
/** When each window's add menu last closed (performance.now()), and how long
 *  after it a press on the button is taken as the press that closed it: Gecko
 *  rolls a menu up at a press outside it before the page hears that press, so
 *  the press on the button would open the menu it has just closed. 50 ms: no
 *  second press of a hand comes that soon. */
const addMenuHidden = new WeakMap<Window, number>();
const ADD_REOPEN_MS = 50;
/** What this file calls on a XUL menupopup. */
type XulPopup = XULElement & {
    state: string;
    openPopup(anchor: Element | null, position: string, x: number, y: number, isContextMenu: boolean, attributesOverride: boolean): void;
    hidePopup(): void;
    moveToAnchor(anchor: Element | null, position: string, x: number, y: number): void;
};
/** The funnel at the end of the search, and its panel (the frame of the
 *  publications' funnel popup: people.ts FP). */
const RFUNNEL_ID = "wv-pp-rfunnel";
export const WV_PP_RFILTER_ID = "wv-pp-rfilter-popup";
/** The open panel's Escape on its window (wvListen key, per open). */
const RFILTER_ESC_KEY = "lazy:pp-rfilter-esc";
/** What the funnel reads of a view: the list's filters and the tag selector's tags. */
interface RFilterView { ff?: WvPpFilters; tagSel?: string[] }
/** The panel, with what its opening hangs on it. */
type RFilterPanel = HTMLElement & { _wvAnchor?: Element | null; _wvDismissOff?: (() => void) | null };
/** The views of the left pane, in its order: a view of the table (all,
 *  followed, check; conflict, noOrcid over every researcher), or a screen of
 *  its own (queue, dupes). */
const NAV_VIEWS = ["all", "followed", "check"] as const;
const NAV_FIX = ["conflict", "noOrcid"] as const;
const BROWSE = ["institution", "country", "position"] as const;
/** The 8-px chevron of Zotero's menus and of the list's chips. */
const CHEVRON_PATH = "M0 2.70711L4 6.70711L8 2.70711L7.29289 2L4 5.29289L0.707107 2L0 2.70711Z";
/** Each column's share of the table's width. The two parts of Papers take the
 *  share the total has: at 1 their titles were cut in a table under about
 *  1100 px ("Group Librar…"; computed from the shares, review 2026-12-02). */
const COL_FLEX: Record<string, number> = { name: 3, disagree: 5, institution: 3, country: 1.5, papersMine: 1.5, papersGroups: 1.5, papers: 1.5, phd: 1, advisor: 2, tags: 2 };
/** The columns hidden until the user shows them (the column menu). Papers,
 *  the total, since its two parts show (MJT 2026-12-02: "split into My
 *  Library and Group Libraries"); the advisor ("as possible column"). */
const COL_OFF = new Set(["papers", "advisor", "tags", "disagree"]);
/** The column a view shows by itself: Disagreement in "Sources disagree" (MJT
 *  2026-12-02) -- off elsewhere like the others above, until the user shows it. */
const COL_OF_FIX: Record<string, string> = { conflict: "disagree" };
/** The count columns: a first click on their title sorts the most first. */
const COL_COUNT = new Set(["papersMine", "papersGroups", "papers"]);

/** Each main window's table: our box (kept across the tab's redraws, so the
 *  table keeps its scroll and is not mounted again), React's root, the
 *  VirtualizedTable once mounted, the rows it shows, and what they were drawn
 *  with. Off the window, as the views (people.ts). */
interface TableState {
    host: any;
    root: any;
    tree: any;
    React: any;
    VT: any;
    rows: WvPpRecord[];
    infos: Map<string, any>;
    lib: Map<string, any> | null;
    /** The Advisor column's names (_wvPeopleAdvisorNames), read by the first
     *  row that draws the column after a drawing of the table; null until then. */
    advisors: Map<string, string[]> | null;
    /** The Disagreement column's texts (_wvPeopleDisagreeTexts), read the same way. */
    disagree: Map<string, string> | null;
    cname: (code: string) => string;
    hidden: string;
    tag: string;
    /** A four-digit year's width in the table's font (_wvPeopleYearMin), 0 until measured. */
    yearW: number;
}
const tables = new WeakMap<any, TableState>();

/** The table of `win` taken down: React's root unmounted, our box and the
 *  table's width sheet removed (the People tab closed, Weavero stopped, or a
 *  newer instance drawing). */
export function wvPpTableDrop(win: any) {
    const st = tables.get(win);
    tables.delete(win);
    try { if (st && st.root) st.root.unmount(); } catch (e) {}
    try { if (st && st.host) st.host.remove(); } catch (e) {}
    try {
        const doc = win && win.document;
        const sheet = doc && doc.querySelector("style." + WV_PP_TABLE_ID + "-style");
        if (sheet) sheet.remove();
        for (const id of [MENU_COLS, MENU_ROW, MENU_MERGE, MENU_ADD]) { const p = doc && doc.getElementById(id); if (p) { try { p.hidePopup(); } catch (er) {} p.remove(); } }
        const fp: RFilterPanel | null = doc ? doc.getElementById(WV_PP_RFILTER_ID) : null;
        if (fp) { try { if (fp._wvDismissOff) fp._wvDismissOff(); } catch (er) {} fp.remove(); }
        try { wvUnlisten(win, RFILTER_ESC_KEY); } catch (er) {}
    } catch (e) {}
}

/** The interface's language, for the countries' names. */
const uiLocale = (): string => { try { return String(Zotero.locale || "en-US"); } catch (e) { return "en-US"; } };

/** A value filter's value as written: "Unknown", a country's name, a decade
 *  ("1960s"), or the value itself. */
export function wvPpFilterValueLabel(key: string, value: string): string {
    if (!value) return wvStr("weavero-people-filter-unknown", null, null);
    if (key === "country" || key === "phdCountry") return wvPpCountryName(value, uiLocale()) || value;
    if (key === "birth" || key === "phd") return wvStr("weavero-people-decade", { decade: String(value) }, null);
    return value;
}

/** A value filter's values with their counts (wvPpMenuValues), and a value
 *  chosen before that no researcher has now: it stays offered, with 0. */
function menuValues(all: WvPpRecord[], infos: Map<string, WvPpInfo>, ff: WvPpFilters, k: WvPpMenu): Array<{ value: string; label: string; count: number }> {
    const list = wvPpMenuValues(all, infos, k, uiLocale());
    const not: WvPpFilterSet = ff.not || {};
    for (const c of [...(ff[k] || []), ...(not[k] || [])]) {
        if (list.some((x) => (x.value === "" ? c === "" : c !== "" && wvPpFilterValueState({ [k]: [x.value] } as WvPpFilters, k, c) === "in"))) continue;
        list.splice(c === "" ? list.length : 0, 0, { value: c, label: "", count: 0 });
    }
    return list;
}

/** The columns' choices kept in `weavero.people.columns`, what is valid of
 *  them: per column a width, an ordinal, a sort direction (1 / -1), and
 *  `shown` once the user showed or hid it (the Name column always shows). */
export function wvPpColsParse(json: any): Record<string, any> {
    let o: any = null;
    try { o = typeof json === "string" ? JSON.parse(json || "{}") : json; } catch (e) { o = null; }
    const out: Record<string, any> = {};
    if (!o || typeof o !== "object" || Array.isArray(o)) return out;
    for (const k of WV_PP_TABLE_COLS) {
        const s = o[k];
        if (!s || typeof s !== "object") continue;
        const e: any = {};
        if (typeof s.width === "number" && isFinite(s.width) && s.width > 0) e.width = s.width;
        if (typeof s.ordinal === "number" && isFinite(s.ordinal)) e.ordinal = s.ordinal;
        if (s.sortDirection === 1 || s.sortDirection === -1) e.sortDirection = s.sortDirection;
        if (typeof s.shown === "boolean" && k !== "name") e.shown = s.shown;
        if (Object.keys(e).length) out[k] = e;
    }
    return out;
}
const colsStored = (): Record<string, any> => { try { return wvPpColsParse(String(Zotero.Prefs.get(PREF_COLS) || "{}")); } catch (e) { return {}; } };
const colsSave = (o: Record<string, any>) => { try { Zotero.Prefs.set(PREF_COLS, JSON.stringify(o)); } catch (e) {} };

/** The table's columns for VirtualizedTable (itemTreeColumns.js's shape):
 *  the count columns start with the most (`sortReverse`); widths persist through
 *  `zoteroPersist`. A new array each time: the table builds its columns again
 *  when it gets another one. `yearW`: a four-digit year's measured width, the
 *  PhD year's floor for a drag (VirtualizedTable adds the cell's padding). */
function colDefs(yearW = 0): any[] {
    return WV_PP_TABLE_COLS.map((k) => ({
        dataKey: k,
        label: k === "tags" ? wvStr("weavero-people-tags", null, null) : wvStr("weavero-people-table-col", { col: k }, null),
        flex: COL_FLEX[k] || 1,
        primary: k === "name" ? true : undefined,
        sortReverse: COL_COUNT.has(k) ? true : undefined,
        minWidth: k === "name" ? 120 : k === "phd" ? Math.max(40, yearW + 1) : 40,
        zoteroPersist: ["width"],
    }));
}

/** A small chevron (the Browse groups' twisty). */
function chevron(doc: any, parent: any): any {
    const s = wvHtmlEl(doc, "span", "wv-pp-twisty", undefined, parent);
    s.setAttribute("aria-hidden", "true");
    const svg = wvSvgEl(doc, "svg", { viewBox: "0 0 8 8", width: 8, height: 8 }, s);
    wvSvgEl(doc, "path", { d: CHEVRON_PATH }, svg);
    return s;
}

/** "Add a researcher", drawn as Zotero's add-collection.svg (chrome/skin/default/
 *  zotero/20/universal): a person (people.ts's figure from group.svg, at 1.25 as
 *  Zotero's 20-px icons draw their lines) cut round by the circled plus at the
 *  bottom right. `context-fill`, as Zotero's toolbar icons. */
const ADD_PERSON_PATH = "M7 6.5C7 7.88071 5.88071 9 4.5 9C3.11929 9 2 7.88071 2 6.5C2 5.11929 3.11929 4 4.5 4C5.88071 4 7 5.11929 7 6.5ZM6 6.5C6 7.32843 5.32843 8 4.5 8C3.67157 8 3 7.32843 3 6.5C3 5.67157 3.67157 5 4.5 5C5.32843 5 6 5.67157 6 6.5ZM9 14.5C9 13.3065 8.52589 12.1619 7.68198 11.318C6.83807 10.4741 5.69347 10 4.5 10C3.30653 10 2.16193 10.4741 1.31802 11.318C0.474106 12.1619 0 13.3065 0 14.5V16H9V14.5ZM8 14.5C8 13.5717 7.63125 12.6815 6.97487 12.0251C6.3185 11.3687 5.42826 11 4.5 11C3.57174 11 2.6815 11.3687 2.02513 12.0251C1.36875 12.6815 1 13.5717 1 14.5V15H8V14.5Z";
const ADD_PLUS_PATH = "M15.375 20A4.625 4.625 0 1 1 15.375 10.75A4.625 4.625 0 1 1 15.375 20ZM15.375 18.75A3.375 3.375 0 1 0 15.375 12A3.375 3.375 0 1 0 15.375 18.75ZM14.75 13V14.75H13V16H14.75V17.75H16V16H17.75V14.75H16V13Z";
/** A row's actions at its end (_wvPeopleTableRow: follow ★, edit ✎, more ⋮) and the room the header
 *  and every row keep free for them (MJT 2026-11-27, "Reserve ~88 px": a followed researcher's ★
 *  covered the PhD year whenever the last column was about 66-118 px wide, "20★3"). The room is these
 *  rules' own sum, not a guess: three 24-px buttons, two 2-px gaps, the box's 6-px start padding (its
 *  row-coloured edge, which hides what is under it too) and its 6-px inset from the row's end
 *  = 3 x 24 + 2 x 2 + 6 + 6 = 88 px. A fourth action needs RACTS_N + 1. */
const RACT_W = 24, RACT_GAP = 2, RACTS_PAD = 6, RACTS_END = 6, RACTS_N = 3;
const RACTS_ROOM = RACTS_N * RACT_W + (RACTS_N - 1) * RACT_GAP + RACTS_PAD + RACTS_END;

// Parentheses escaped too: an unquoted CSS url(...) ends at the first ")".
const ADD_ICON = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20">'
    + '<mask id="m"><rect width="20" height="20" fill="white"/><circle cx="15.375" cy="15.375" r="4.625" fill="black"/></mask>'
    + '<g mask="url(#m)"><path transform="translate(2 -2) scale(1.25)" fill-rule="evenodd" clip-rule="evenodd" fill="context-fill" d="' + ADD_PERSON_PATH + '"/></g>'
    + '<path fill-rule="evenodd" clip-rule="evenodd" fill="context-fill" d="' + ADD_PLUS_PATH + '"/></svg>')
    .replace(/\(/g, "%28").replace(/\)/g, "%29");

export const WV_PP_TABLE_CSS = `
/* The two toolbars, as the library's (libraryView.js; scss/components/_toolbar.scss): Zotero's classes "toolbar",
   "zotero-collections-toolbar" and "zotero-items-toolbar" give Zotero 11 its own look; Zotero 10 styles those by id
   only, so the same values again here (41-px row, 8-px sides, 28-px buttons). Not "zotero-toolbar": on macOS it
   makes a window-drag area of the tab's content. */
.wv-pp-tb { flex: none; box-sizing: border-box; height: 41px; min-height: 41px; margin: 0; padding: 0 8px; min-width: 1px; display: flex; align-items: center; }
.wv-pp-tbrow { flex: 1 1 auto; min-width: 0; height: 100%; display: flex; align-items: center; gap: 0; }
.wv-pp-tbrow > toolbarbutton { width: 28px; height: 28px; padding: 0 4px; margin: 0; }
/* A menu button: Zotero's 40 px (_toolbar.scss toolbarbutton[type="menu"]), which Zotero 10 gives by id only. */
.wv-pp-tbrow > toolbarbutton[type="menu"] { min-width: 0; width: 40px; }
/* The funnel at the end of the search (MJT 2026-12-02): Weavero's toolbar funnel, as the items toolbar's and the
   collections toolbar's draw it (constants.ts #wv-filter-tb-button, coll-funnel.ts CF_CSS) -- Zotero's 16-px
   filter.svg at 16 px, the amber stem over it (wvFunnelStemEl), the 8-px arrow beside it (Zotero's
   .toolbarbutton-menu-dropmarker: chevron-6.svg): 2 + 16 + 8 + 2 = 28 px; the accent dot on the icon's top corner
   while a filter is on (icon 2..18 x 6..22: the dot at 14 / 5, as the collections funnel's). Hover, pressed and
   open are Zotero's toolbarbutton rules. The doubled class: Zotero 11 gives every button of a .zotero-items-toolbar
   4 px of side padding by a rule with an id in it (_toolbar.scss), which would leave the arrow no room. */
.wv-pp-rfunnel, :is(#zotero-items-toolbar, .zotero-items-toolbar) toolbarbutton.wv-pp-rfunnel.wv-pp-rfunnel {
  position: relative; flex: none; width: 28px; min-width: 28px; height: 28px; padding: 0 2px; justify-content: flex-start; align-items: center;
  -moz-context-properties: fill, fill-opacity, stroke, stroke-opacity; fill: currentColor; }
.wv-pp-rfunnel > .toolbarbutton-icon, .wv-pp-rfunnel > .wv-filter-stem { flex: none; }
.wv-pp-rfunnel > .toolbarbutton-menu-dropmarker { position: static; margin: 0; flex: none; }
.wv-pp-rfunnel > .wv-pp-rfunnel-dot { display: none; position: absolute; top: 5px; inset-inline-start: 14px; width: 6px; height: 6px; border-radius: 50%;
  background: var(--color-accent, #4072e5); pointer-events: none; }
.wv-pp-rfunnel.wv-pp-rfunnel-active > .wv-pp-rfunnel-dot { display: block; }
/* The panel holds the focus at its opening (Escape, then Tab into its tiles): no ring around the whole panel. */
#wv-pp-rfilter-popup:focus { outline: none; }
.wv-pp-side > .wv-pp-build { flex: none; padding: 0 16px 4px; }
.wv-pp-build[hidden] { display: none; }
.wv-pp-sidetb { background: var(--material-sidepane, transparent); }
.wv-pp-tabletb { background: var(--material-toolbar, transparent); border-bottom: var(--material-panedivider, 1px solid rgba(127,127,127,.3)); margin: -12px -18px 8px; }
.wv-pp-tabletb > .wv-pp-tbrow { margin-inline-start: -4px; }
.wv-pp-tb-add { list-style-image: url("${ADD_ICON}"); fill: currentColor; -moz-context-properties: fill, fill-opacity; }
.wv-pp-tbspace { flex: 1 1 auto; }
.wv-pp-tbrow > .wv-pp-tcount { margin: 0; padding-inline: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
/* Zotero's quick search's size (scss/elements/_quickSearchTextbox.scss). */
.wv-pp-tbrow > .wv-pp-search { flex: 0 1 auto; width: 146px; max-width: 300px; min-width: 60px; height: 28px; margin: 0; box-sizing: border-box; }
.wv-pp-nav { flex: 1 1 auto; min-height: 0; overflow-y: auto; padding: 2px 6px 12px; display: flex; flex-direction: column; gap: 1px; scrollbar-width: thin; }
.wv-pp-navitem { appearance: none; font: inherit; color: inherit; background: transparent; border: none; margin: 0; display: flex; align-items: center; gap: 6px;
  padding: 4px 10px; border-radius: 14px; text-align: start; cursor: default; min-width: 0; }
/* Comfortable density: 6 px more per row, as Zotero's own rows take (virtualized-table.jsx _getRowHeight, 11 px
   against 5); the attribute is on the tab's box (people.ts _wvPeopleUIRoot). */
[zoteroUIDensity="comfortable"] .wv-pp-navitem { padding-block: 7px; }
.wv-pp-navitem:hover { background: var(--fill-quinary, rgba(127,127,127,.15)); }
.wv-pp-navitem:disabled { opacity: 0.5; }
.wv-pp-navitem[aria-current="true"] { background: color-mix(in srgb, var(--color-accent, #4072e5) 22%, transparent); font-weight: 600; }
.wv-pp-navlab { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wv-pp-navn { flex: none; font-variant-numeric: tabular-nums; color: var(--fill-secondary, GrayText); font-size: 0.92em; font-weight: normal; }
.wv-pp-navhead { margin: 12px 10px 2px; font-size: 0.85em; font-weight: 600; color: var(--fill-secondary, GrayText); }
.wv-pp-twisty { flex: none; display: inline-flex; width: 10px; justify-content: center; opacity: 0.7; transition: transform 0.125s ease; transform: rotate(-90deg); }
.wv-pp-twisty > svg { width: 8px; height: 8px; fill: currentColor; stroke: none; }
.wv-pp-browse[aria-expanded="true"] > .wv-pp-twisty { transform: rotate(0deg); }
.wv-pp-bvals { display: flex; flex-direction: column; gap: 1px; padding-inline-start: 16px; }
.wv-pp-bval[data-state="in"] { background: color-mix(in srgb, var(--color-accent, #4072e5) 22%, transparent); font-weight: 600; }
.wv-pp-bval[data-state="out"] .wv-pp-navlab { text-decoration: line-through; color: var(--fill-secondary, GrayText); }
.wv-pp-main[data-wv-pp-table] { display: flex; flex-direction: column; overflow: hidden; padding-bottom: 8px; }
.wv-pp-factive { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; margin-bottom: 6px; }
.wv-pp-fpill { display: inline-flex; align-items: center; gap: 2px; padding: 1px 2px 1px 8px; border-radius: 10px; font-size: 0.92em;
  background: color-mix(in srgb, var(--color-accent, #4072e5) 18%, transparent); }
.wv-pp-fpill[data-state="out"] { background: color-mix(in srgb, var(--accent-red, #d93425) 16%, transparent); }
.wv-pp-fpill-x { appearance: none; font: inherit; line-height: 1; border: none; background: transparent; color: inherit; padding: 1px 5px; margin: 0; border-radius: 8px; cursor: default; }
.wv-pp-fpill-x:hover { background: var(--fill-quinary, rgba(127,127,127,.2)); }
.wv-pp-selbar { display: flex; align-items: center; gap: 8px; min-height: 24px; margin-bottom: 6px; padding: 2px 8px; border-radius: 6px;
  background: color-mix(in srgb, var(--color-accent, #4072e5) 12%, transparent); }
.wv-pp-selbar > input { margin: 0; }
.wv-pp-selcount { font-weight: 600; margin-inline-end: 8px; }
.wv-pp-table { flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; position: relative; }
.wv-pp-table > .virtualized-table { flex: 1 1 0; min-height: 0; }
.wv-pp-table .virtualized-table-body { min-height: 0; }
.wv-pp-table .row { position: relative; --wv-pp-rowbg: var(--material-background, Canvas); }
/* The items list's stripes (MJT 2026-11-26, "the same alternating background color as in the items list"):
   VirtualizedTable gives its rows odd / even; Zotero paints them in scss/components/_item-tree.scss with its
   theme's token. Before the hover and checked rules, which win at the same specificity; a selected row is
   left to VirtualizedTable's own colour. */
.wv-pp-table .row.odd:not(.selected) { background-color: var(--material-stripe); }
.wv-pp-table .row.even:not(.selected) { background-color: var(--material-background); }
.wv-pp-table .row:hover:not(.selected) { --wv-pp-rowbg: color-mix(in srgb, var(--fill-primary, CanvasText) 7%, var(--material-background, Canvas)); background: var(--wv-pp-rowbg); }
.wv-pp-table .row.wv-pp-checked:not(.selected) { --wv-pp-rowbg: color-mix(in srgb, var(--color-accent, #4072e5) 18%, var(--material-background, Canvas)); background: var(--wv-pp-rowbg); }
.wv-pp-table .row.selected { --wv-pp-rowbg: var(--color-accent, #4072e5); }
.wv-pp-table .virtualized-table:not(:focus-within) .row.selected { --wv-pp-rowbg: var(--color-quarternary-on-sidepane, rgba(127,127,127,.3)); }
.wv-pp-table .cell { font-variant-numeric: tabular-nums; text-align: start; }
.wv-pp-lead { position: relative; flex: none; width: ${wvPpEm(26)}; height: ${wvPpEm(26)}; margin-inline-end: 8px; display: inline-flex; align-items: center; justify-content: center; }
.wv-pp-lead > .wv-pp-rowcheck { display: none; margin: 0; }
.wv-pp-table .row:hover .wv-pp-lead > .wv-pp-avatar, .wv-pp-table .row.wv-pp-checked .wv-pp-lead > .wv-pp-avatar, .wv-pp-checking .wv-pp-lead > .wv-pp-avatar { display: none; }
.wv-pp-table .row:hover .wv-pp-lead > .wv-pp-rowcheck, .wv-pp-table .row.wv-pp-checked .wv-pp-lead > .wv-pp-rowcheck, .wv-pp-checking .wv-pp-lead > .wv-pp-rowcheck { display: inline-block; }
.wv-pp-racts { position: absolute; inset-inline-end: ${RACTS_END}px; top: 50%; transform: translateY(-50%); display: inline-flex; gap: ${RACT_GAP}px; padding-inline-start: ${RACTS_PAD}px;
  background: var(--wv-pp-rowbg); visibility: hidden; }
.wv-pp-table .row:hover .wv-pp-racts { visibility: visible; }
/* No padding of our own on a body cell: VirtualizedTable sizes the header's and the rows' cells with the
   same flex bases, and a cell's padding must be the header's (Zotero's own note, scss/components/
   _virtualized-table.scss, #5198). When the columns overflow, flex-shrink weighs each cell by its content
   box, so a body cell padded more than its header shrank less and the columns slid off their titles
   (2026-11-27: 30 px at the last body cell put the PhD year 15.8 px left of its title,
   test/people-contacts.spec.js 7; it was there for the followed ★, which it did not clear: the ★ sits
   58-82 px from the row's end, the year at its column's start). */
/* The actions' room (MJT 2026-11-27, "Reserve ~88 px"; RACTS_ROOM above): the same empty box after the
   cells of the header and of every row, so the columns share what is left and none reaches under the
   actions, whatever the widths. A box of the header's and of the row's own, not their padding: the
   header's end padding is Zotero's (in Zotero 11, 8 px + the body's scrollbar width, a variable its
   script sets). It never shrinks (flex 0 0), so the cells absorb any shrink alike in the header and the
   rows and the columns stay under their titles (test/people-contacts.spec.js 8). A pseudo-element is no
   child: VirtualizedTable's resize, which reads the header's cells by index, does not see it. The
   header's ::after is Zotero's (its bottom line), hence ::before, moved last with order. */
.wv-pp-table .virtualized-table-header::before, .wv-pp-table .row::after { content: ""; order: 1; flex: 0 0 ${RACTS_ROOM}px; }
/* The PhD year's floor (MJT 2026-11-27, 21:50, a 1900-px window: the column, stored at 40 px by a resize, came
   out 33 px wide and every year read "1..."). The room above is shared by the columns in proportion to their
   widths (flex-shrink weighs each by its base, header and rows alike), so a column the user had made narrow
   kept its share and fell under what a year needs. Its header and row cells both take this floor, so they stay
   aligned; a width the user gave above it is theirs. --wv-pp-year-min is measured (_wvPeopleYearMin): a
   four-digit year in the table's font plus the cell's padding; VirtualizedTable's 30 px until then. */
.wv-pp-table .cell.phd { min-width: var(--wv-pp-year-min, 30px); }
.wv-pp-table > .wv-pp-yearprobe { position: absolute; top: 0; inset-inline-start: 0; width: auto; height: 0; overflow: hidden; visibility: hidden; pointer-events: none; }
.wv-pp-ract { appearance: none; font: inherit; font-size: 1.05em; line-height: 1; width: ${RACT_W}px; height: 22px; padding: 0; margin: 0; border: none; border-radius: 5px;
  background: transparent; color: inherit; cursor: default; display: inline-flex; align-items: center; justify-content: center; }
.wv-pp-ract:hover { background: var(--fill-quinary, rgba(127,127,127,.2)); }
.wv-pp-ract.wv-pp-star[aria-pressed="true"] { visibility: visible; color: var(--accent-yellow, #faa700); }
.wv-pp-table .row.selected .wv-pp-ract.wv-pp-star[aria-pressed="true"] { color: inherit; }
`;

class _PeopleTableMixin {
    [k: string]: any;

    // ---- the left pane ---------------------------------------------------------------

    /** Which entry of the left pane the centre shows: a view, a screen, or a
     *  view over every researcher. */
    _wvPeopleNavKey(v: any): string {
        if (!v) return "all";
        if (v.view === "queue" || v.view === "dupes") return v.view;
        if (v.fix === "conflict" || v.fix === "noOrcid") return v.fix;
        return v.filter || "all";
    }

    /** The left pane (MJT 2026-11-25, "Views + Manage + Browse"). */
    _wvPeopleRenderNav(win: any, side: any, v: any) {
        const doc = win.document;
        const P: any = this;
        const all: WvPpRecord[] = this._wvPeopleAllSync();
        const infos: Map<string, any> = this._wvPeopleInfos();
        // The left pane's toolbar, as the library's above its collections
        // (libraryView.js: a toolbar row, then "New Collection" as an icon
        // button; MJT 2026-11-26): "Add a researcher" -- a name, then OpenAlex's
        // profiles of that name to pick from, the network only on this click.
        const tb = wvHtmlEl(doc, "div", "toolbar wv-pp-tb wv-pp-sidetb", undefined, side);
        const row = wvHtmlEl(doc, "div", "zotero-collections-toolbar wv-pp-tbrow", undefined, tb);
        // A menu button, drawn as Zotero's New Item (elements/libraryView.js
        // zotero-tb-add: type="menu", wantdropmarker -- with no child of its own
        // the button draws its icon and arrow itself). MJT 2026-12-02: the two
        // actions were entries of the views list, "at the same level and same
        // design as the other lines", and took wrong clicks; the list holds
        // views only, the actions are this menu's. The menu is NOT the
        // button's child: this toolbar is made again at every redraw of the
        // tab (_wvPeopleAddMenuOpen).
        const addR = doc.createXULElement("toolbarbutton") as XULElement;
        addR.id = ADD_BTN_ID;
        addR.className = "zotero-tb-button wv-pp-tb-add";
        addR.setAttribute("type", "menu");
        addR.setAttribute("wantdropmarker", "true");
        addR.setAttribute("tabindex", "-1");
        addR.setAttribute("data-wv-pp-act", "add-researcher");
        addR.setAttribute("aria-haspopup", "menu");
        addR.setAttribute("aria-label", wvStr("weavero-people-add-researcher", null, null));
        // A menu button opens at the press, as Zotero's; no child menu, so the
        // press is ours to act on.
        addR.addEventListener("mousedown", (e: MouseEvent) => {
            if (e.button !== 0) return;
            const lp = live();
            if (lp) lp._wvPeopleAddMenuPress(win, e.timeStamp);
        });
        addR.addEventListener("keydown", (e: KeyboardEvent) => {
            if (e.key !== "Enter" && e.key !== " " && e.key !== "ArrowDown") return;
            e.preventDefault();
            const lp = live();
            if (lp) lp._wvPeopleAddMenuOpen(win);
        });
        row.appendChild(addR);
        this._wvPeopleAddMenuSync(win, addR);
        // A build's progress and its Stop, then its result: under the button
        // that started it, not among the views.
        const st = P._wvPpBuild;
        const running = !!(st && st.running);
        const bline = wvHtmlEl(doc, "div", "wv-pp-build", undefined, side);
        if (running) {
            const s = wvHtmlEl(doc, "button", "wv-pp-btn", wvStr("weavero-people-build-stop", null, null), bline);
            s.setAttribute("type", "button");
            s.setAttribute("data-wv-pp-act", "build-stop");
            s.addEventListener("click", () => { const lp: any = live(); if (lp) lp._wvPeopleBuildStop(); });
        }
        const bs = wvHtmlEl(doc, "div", "wv-pp-buildst", undefined, bline);
        bs.setAttribute("data-wv-pp-build", running ? "running" : (st ? "done" : "none"));
        if (running) bs.textContent = wvStr("weavero-people-build-progress", { done: st.done, total: st.total }, null);
        else if (P._wvPpBuildMsg) bs.textContent = P._wvPpBuildMsg;
        else { bs.hidden = true; bline.hidden = true; }
        const nav = wvHtmlEl(doc, "div", "wv-pp-nav", undefined, side);
        nav.setAttribute("role", "navigation");
        const cur = this._wvPeopleNavKey(v);
        const item = (parent: any, key: string, label: string, count: number | null, tip: string | null, go: (e: any) => void) => {
            const b = wvHtmlEl(doc, "button", "wv-pp-navitem", undefined, parent);
            b.setAttribute("type", "button");
            b.setAttribute("data-wv-pp-nav", key);
            if (key === cur) b.setAttribute("aria-current", "true");
            wvHtmlEl(doc, "span", "wv-pp-navlab", label, b);
            if (count != null) {
                wvHtmlEl(doc, "span", "wv-pp-navn", String(count), b);
                b.setAttribute("data-count", String(count));
            }
            if (tip) b.setAttribute("title", tip);
            b.addEventListener("click", (e: any) => { try { go(e); } catch (er) { Zotero.debug("[Weavero] people nav err: " + er); } });
            return b;
        };
        const show = (key: string, set: (vv: any) => void) => (e: any) => {
            const lp: any = live(); const vv = lp && lp._wvPeopleViewOf(win);
            if (!lp || !vv) return;
            vv.sel = null; vv.editing = null; vv.nameEdit = null; vv.evEdit = null;
            if (vv.checked) vv.checked.clear();
            set(vv);
            lp._wvPeopleTabRender(win);
            lp._wvPeopleTabsPersistSoon();
        };
        // The views.
        const views = wvHtmlEl(doc, "div", "wv-pp-navgrp", undefined, nav);
        views.setAttribute("data-wv-pp-navgrp", "views");
        const counts: Record<string, number> = { all: all.length, followed: all.filter((r) => r.followed).length, check: all.filter((r) => r.check).length };
        for (const k of NAV_VIEWS) {
            item(views, k, wvStr("weavero-people-nav", { view: k }, null), counts[k], null, show(k, (vv) => {
                vv.view = "table"; vv.fix = null;
                vv.filter = k;
                try { Zotero.Prefs.set("weavero.people.show", k); } catch (er) {}
            }));
        }
        // Fix and manage.
        wvHtmlEl(doc, "div", "wv-pp-navhead", wvStr("weavero-people-nav-head", { group: "manage" }, null), nav);
        const manage = wvHtmlEl(doc, "div", "wv-pp-navgrp", undefined, nav);
        manage.setAttribute("data-wv-pp-navgrp", "manage");
        // "Suggested links": every link a source suggested, for all researchers
        // (the Nodus study's idea 1, MJT 2026-11-26).
        const q = item(manage, "queue", wvStr("weavero-people-nav", { view: "queue" }, null), wvPpLinkQueue(all).length, wvStr("weavero-people-queue-tip", null, null),
            show("queue", (vv) => { vv.view = "queue"; vv.fix = null; }));
        q.setAttribute("data-wv-pp-act", "queue");
        // The possible duplicates (the Nodus study's idea 3): their screen.
        const d = item(manage, "dupes", wvStr("weavero-people-nav", { view: "dupes" }, null), wvPpDuplicates(all).length, null,
            show("dupes", (vv) => { vv.view = "dupes"; vv.fix = null; }));
        d.setAttribute("data-wv-pp-act", "dupes");
        // Sources disagree, Without ORCID: views over every researcher (the
        // list's own filters "conflict" and "noOrcid").
        for (const k of NAV_FIX) {
            const n = all.filter((r) => { const i = infos.get(r.id); return !!i && (k === "conflict" ? i.conflict : !i.orcid); }).length;
            item(manage, k, wvStr("weavero-people-nav", { view: k }, null), n, wvStr("weavero-people-filter-tip", { filter: k }, null), show(k, (vv) => { vv.view = "table"; vv.fix = k; }));
        }
        // Browse by: each group opens to its values, counted over every researcher.
        wvHtmlEl(doc, "div", "wv-pp-navhead", wvStr("weavero-people-nav-head", { group: "browse" }, null), nav);
        const browse = wvHtmlEl(doc, "div", "wv-pp-navgrp", undefined, nav);
        browse.setAttribute("data-wv-pp-navgrp", "browse");
        const open: string[] = Array.isArray(v && v.browseOpen) ? v.browseOpen : [];
        const ff: WvPpFilters = (v && v.ff) || {};
        for (const k of BROWSE) {
            const g = wvHtmlEl(doc, "button", "wv-pp-navitem wv-pp-browse", undefined, browse);
            g.setAttribute("type", "button");
            g.setAttribute("data-wv-pp-browse", k);
            g.setAttribute("aria-expanded", open.includes(k) ? "true" : "false");
            chevron(doc, g);
            wvHtmlEl(doc, "span", "wv-pp-navlab", wvStr("weavero-people-filter", { filter: k }, null), g);
            g.addEventListener("click", () => { const lp: any = live(); if (lp) lp._wvPeopleBrowseToggle(win, k); });
            if (!open.includes(k)) continue;
            const vals = wvHtmlEl(doc, "div", "wv-pp-bvals", undefined, browse);
            vals.setAttribute("data-wv-pp-bvals", k);
            for (const x of menuValues(all, infos, ff, k)) {
                const label = x.value === "" || k === "country" ? wvPpFilterValueLabel(k, x.value) : (x.label || x.value);
                const state = wvPpFilterValueState(ff, k as any, x.value);
                const bv = wvHtmlEl(doc, "button", "wv-pp-navitem wv-pp-bval", undefined, vals);
                bv.setAttribute("type", "button");
                bv.setAttribute("data-wv-pp-fkey", k);
                bv.setAttribute("data-wv-pp-fval", x.value);
                if (state) bv.setAttribute("data-state", state);
                bv.setAttribute("aria-pressed", state === "in" ? "true" : state === "out" ? "mixed" : "false");
                wvHtmlEl(doc, "span", "wv-pp-navlab", label, bv);
                wvHtmlEl(doc, "span", "wv-pp-navn", String(x.count), bv);
                bv.setAttribute("title", wvStr("weavero-people-filter-value-tip", { value: label, count: x.count }, null));
                const value = x.value;
                bv.addEventListener("click", (e: any) => { const lp: any = live(); if (lp) lp._wvPeopleBrowseClick(win, k, value, !!(e && e.altKey)); });
            }
        }
        // The tag selector, at the bottom, as under the library's collections (people-tags.ts).
        if (v) P._wvPeopleRenderTagSel(win, side, v);
    }

    /** A Browse group opened or closed. */
    _wvPeopleBrowseToggle(win: any, key: string) {
        const v = this._wvPeopleViewOf(win);
        if (!v) return;
        const open: string[] = Array.isArray(v.browseOpen) ? v.browseOpen.slice() : [];
        const i = open.indexOf(key);
        if (i >= 0) open.splice(i, 1); else open.push(key);
        v.browseOpen = open;
        this._wvPeopleTabRender(win);
    }

    /** A Browse value clicked: the table, filtered to it (Alt: without it);
     *  clicked again, the filter goes. Saved, as every filter of the list. */
    _wvPeopleBrowseClick(win: any, key: string, value: string, alt: boolean) {
        const v = this._wvPeopleViewOf(win);
        if (v) {
            v.sel = null; v.editing = null; v.nameEdit = null; v.evEdit = null;
            if (v.view !== "table") v.view = "table";
        }
        this._wvPeopleFilterClick(win, key, value, alt);
    }

    // ---- the add button's menu --------------------------------------------------------------
    // In the window's popup host, as the tab's other menus (_wvPeopleMenuAt),
    // not in the button: the left toolbar is made again at every redraw of the
    // tab -- every save, each step of a build, the library index -- and a menu
    // that was the button's child was destroyed under the pointer (review
    // 2026-12-02: during a build "New Researcher…", the one entry left on,
    // closed before it was reached). Built anew at each opening; a redraw
    // hands the open menu its new button (_wvPeopleAddMenuSync).

    /** The add button of `win`'s tab, as drawn now. */
    _wvPeopleAddBtn(win: Window): XULElement | null {
        const r: Element | null = this._wvPeopleRootOf(win);
        return r ? r.querySelector<XULElement>("#" + ADD_BTN_ID) : null;
    }

    /** The add button as its menu is: pressed while it is open (Zotero's
     *  toolbarbutton[open="true"]), its tooltip set aside then. */
    _wvPeopleAddBtnMark(b: Element, open: boolean) {
        if (open) {
            b.setAttribute("open", "true");
            b.setAttribute("aria-expanded", "true");
            b.removeAttribute("tooltiptext");
        }
        else {
            b.removeAttribute("open");
            b.setAttribute("aria-expanded", "false");
            b.setAttribute("tooltiptext", wvStr("weavero-people-add-researcher", null, null));
        }
    }

    /** The menu opened under the add button: New Researcher…, then the two
     *  builds, off while one runs. */
    _wvPeopleAddMenuOpen(win: Window): XulPopup | null {
        try {
            const doc = win.document;
            const anchor = this._wvPeopleAddBtn(win);
            if (!anchor) return null;
            const old = doc.getElementById(MENU_ADD) as unknown as XulPopup | null;
            if (old) { try { old.hidePopup(); } catch (e) {} old.remove(); }
            const pop = doc.createXULElement("menupopup") as unknown as XulPopup;
            pop.id = MENU_ADD;
            pop.setAttribute("data-wv-tag", String(this._wvWireTag()));
            const building = !!(this._wvPpBuild && this._wvPpBuild.running);
            const item = (act: string, tip: string, off: boolean, fn: (lp: ReturnType<typeof live>) => void) => wvMenuItem(doc, {
                l10n: { id: "weavero-people-add-menu", args: { act } },
                attrs: { id: "wv-pp-add-" + act, "data-wv-pp-add": act, tooltiptext: tip },
                disabled: off,
                onCommand: () => { const lp = live(); if (lp) fn(lp); },
            }, pop);
            item("new", wvStr("weavero-people-add-researcher-tip", null, null), false, (lp) => { lp._wvPeopleAddByName(win).catch((e: unknown) => Zotero.debug("[Weavero] people add err: " + (e instanceof Error ? e.message : ""))); });
            item("build", wvStr("weavero-people-build-tip", null, null), building, (lp) => { lp._wvPeopleBuildFromTab(win, false); });
            item("file", wvStr("weavero-people-build-file-tip", null, null), building, (lp) => { lp._wvPeopleBuildFromTab(win, true); });
            wvPopupHost(doc).appendChild(pop);
            // popuphidden bubbles: this menu's own only.
            pop.addEventListener("popuphidden", (e: Event) => {
                if (e.target !== pop) return;
                addMenuHidden.set(win, win.performance.now());
                try { pop.remove(); } catch (er) {}
                // Not when a newer menu took this one's place.
                if (doc.getElementById(MENU_ADD)) return;
                const lp = live();
                const b: Element | null = lp ? lp._wvPeopleAddBtn(win) : null;
                if (lp && b) lp._wvPeopleAddBtnMark(b, false);
            });
            this._wvPeopleAddBtnMark(anchor, true);
            pop.openPopup(anchor, "after_start", 0, 0, false, false);
            return pop;
        }
        catch (e) { Zotero.debug("[Weavero] people add menu err: " + (e instanceof Error ? e.message : "")); return null; }
    }

    /** A press on the add button, at `at` (the event's timeStamp): the menu
     *  opens; while it is open the press closes it -- and so does the press
     *  whose own roll-up has just closed it (ADD_REOPEN_MS). */
    _wvPeopleAddMenuPress(win: Window, at: number) {
        const pop = win.document.getElementById(MENU_ADD) as unknown as XulPopup | null;
        if (pop && pop.state !== "closed") { try { pop.hidePopup(); } catch (e) {} return; }
        const hidden = addMenuHidden.get(win);
        if (hidden != null && at <= hidden + ADD_REOPEN_MS) return;
        this._wvPeopleAddMenuOpen(win);
    }

    /** The add button just drawn (`btn`): its tooltip; with the menu open
     *  across the redraw, pressed and the menu's anchor (Zotero moves a panel
     *  to a new anchor the same way: integration/citationDialog/
     *  popupHandler.mjs). With the left pane collapsed there is no button to
     *  hang on: the menu closes. */
    _wvPeopleAddMenuSync(win: Window, btn: XULElement) {
        const pop = win.document.getElementById(MENU_ADD) as unknown as XulPopup | null;
        const open = !!pop && (pop.state === "open" || pop.state === "showing");
        if (!pop || !open) { this._wvPeopleAddBtnMark(btn, false); return; }
        if (this._wvPeoplePaneState(win).s) { this._wvPeopleAddBtnMark(btn, false); try { pop.hidePopup(); } catch (e) {} return; }
        this._wvPeopleAddBtnMark(btn, true);
        try { pop.moveToAnchor(btn, "after_start", 0, 0); } catch (e) {}
    }

    // ---- the centre: search, filters on, the bar of the checked rows, the table ---------

    /** The rows the table shows for `win`'s view: its view, the search, the
     *  filters; in the columns' sort, the followed first. */
    _wvPeopleTableRows(win: any): WvPpRecord[] {
        const v = this._wvPeopleViewOf(win);
        if (!v) return [];
        const all: WvPpRecord[] = this._wvPeopleAllSync();
        const infos = this._wvPeopleInfos();
        const lib = this._wvPeopleLibStats();
        const fix = v.fix === "conflict" || v.fix === "noOrcid" ? v.fix : null;
        const ff = fix ? wvPpFiltersParse(Object.assign({}, v.ff || {}, { [fix]: true })) : (v.ff || {});
        const s = this._wvPeopleColSortOf();
        const locale = uiLocale();
        const cname = (code: string) => { try { return wvPpCountryName(code, locale) || code; } catch (e) { return code; } };
        // The tag selector's tags too, all of them (people-tags.ts).
        const listed = wvPpTagFilter(wvPpListFilter(all, infos, { show: fix ? "all" : v.filter, q: v.q, filters: ff }, lib), v.tagSel || []);
        const sorted: WvPpRecord[] = wvPpTableSort(listed, infos, s.col, s.dir, lib, cname, s.col === "advisor" ? this._wvPeopleAdvisorNames() : null,
            s.col === "disagree" ? this._wvPeopleDisagreeTexts() : null);
        // The You record (citing.ts) first under every sort, as Zotero keeps My
        // Library first; a search or filter that leaves it out still hides it.
        const me = sorted.findIndex((r) => r.self === true);
        if (me > 0) sorted.unshift(sorted.splice(me, 1)[0]);
        return sorted;
    }

    /** Each researcher's PhD advisors, then co-advisors, as the Advisor column
     *  writes them (people.ts _wvPeopleAdvisorsOf: the shown links), all in the
     *  list's name order: one who is in Researchers by the record's name,
     *  another by the link's value split into last and first names (lib
     *  wvPpAdvisorName). Only the researchers with one. Worked out when the column shows
     *  or sorts, then kept until a record or the name order changes
     *  (_wvPeopleInfos hands out a new map then): finding each link's record
     *  reads every researcher, never done per row drawn. */
    _wvPeopleAdvisorNames(): Map<string, string[]> {
        const infos: Map<string, WvPpInfo> = this._wvPeopleInfos();
        const order = this._wvPeopleNameOrder("list");
        const memo: { infos: Map<string, WvPpInfo>; order: string; names: Map<string, string[]> } | null = this._wvPpAdvMemo;
        if (memo && memo.infos === infos && memo.order === order) return memo.names;
        const names = new Map<string, string[]>();
        for (const r of this._wvPeopleAllSync() as WvPpRecord[]) {
            const i = infos.get(r.id);
            if (!i || !i.advisor) continue;
            const list: string[] = [];
            for (const a of this._wvPeopleAdvisorsOf(r) as Array<{ name: string; id: string | null }>) {
                const t: WvPpRecord | null = a.id ? this._wvPeopleGetRec(a.id) : null;
                list.push(wvPpAdvisorName(t, a.name, order));
            }
            if (list.length) names.set(r.id, list);
        }
        this._wvPpAdvMemo = { infos, order, names };
        return names;
    }

    /** Spec hooks: the table's records and names, in its order, as the view
     *  would draw them now (also while a page is open). */
    _wvPeopleTableIds(win: any): string[] { return this._wvPeopleTableRows(win).map((r: WvPpRecord) => r.id); }
    _wvPeopleTableNames(win: any): string[] {
        const order = this._wvPeopleNameOrder("list");
        return this._wvPeopleTableRows(win).map((r: WvPpRecord) => wvPpNameAs(r, order) || r.last);
    }
    _wvPeopleTableOf(win: any): any { const st = tables.get(win); return st ? st.tree : null; }

    /** The centre pane with no researcher open: the search, the filters on, the
     *  count (or the bar of the checked rows), the table. */
    _wvPeopleRenderTable(win: any, main: any, v: any) {
        const doc = win.document;
        const all: WvPpRecord[] = this._wvPeopleAllSync();
        main.setAttribute("data-wv-pp-table", "true");
        // The table's toolbar, as the library's above its items (libraryView.js:
        // a toolbar row, Zotero's quick search at its right end; MJT 2026-11-26):
        // how many at the left, the search at the right -- Zotero's generic
        // search-textbox (not quick-search-textbox: no item search modes here).
        const tb = wvHtmlEl(doc, "div", "toolbar wv-pp-tb wv-pp-tabletb", undefined, main);
        const row = wvHtmlEl(doc, "div", "zotero-items-toolbar wv-pp-tbrow", undefined, tb);
        const count = wvHtmlEl(doc, "span", "wv-pp-tcount", undefined, row);
        wvHtmlEl(doc, "div", "wv-pp-tbspace", undefined, row);
        const q = doc.createXULElement("search-textbox");
        q.className = "wv-pp-search";
        q.setAttribute("data-wv-pp-focus", "search");
        q.setAttribute("placeholder", wvStr("weavero-people-search", null, "placeholder"));
        q.setAttribute("aria-label", wvStr("weavero-people-search", null, "placeholder"));
        if (v.q) q.setAttribute("value", v.q);
        row.appendChild(q);
        try { if (v.q && q.value !== v.q) q.value = v.q; } catch (e) {}
        // Typing filters at once; Escape and the clear icon only send a command.
        // The field is drawn again at each keystroke: the command its own timer
        // sends half a second later comes from a field no longer in the tab, with
        // the text of then -- dropped, or it would put that text back.
        const onSearch = () => { if (!q.isConnected) return; const lp: any = live(); const vv = lp && lp._wvPeopleViewOf(win); if (!lp || !vv) return; const val = String(q.value || ""); if (val === (vv.q || "")) return; vv.q = val; lp._wvPeopleTabRender(win); };
        q.addEventListener("input", onSearch);
        q.addEventListener("command", onSearch);
        // The funnel right after the field, as the items toolbar has Weavero's
        // after Zotero's quick search (MJT 2026-12-02).
        row.appendChild(this._wvPeopleRFunnelBtn(win, v));
        if (!all.length) { this._wvPeopleTableDetach(win); wvHtmlEl(doc, "div", "wv-pp-hint", wvStr("weavero-people-list-empty", null, null), main); return; }
        this._wvPeopleRenderActive(win, main, v);
        const rows = this._wvPeopleTableRows(win);
        count.textContent = wvStr("weavero-people-table-count", { count: rows.length }, null);
        // The checked rows: the ones still shown.
        if (!v.checked) v.checked = new Set<string>();
        const ids = new Set(rows.map((r) => r.id));
        for (const id of Array.from(v.checked as Set<string>)) if (!ids.has(id)) v.checked.delete(id);
        if (v.checked.size) this._wvPeopleRenderSelBar(win, main, v, rows);
        if (!rows.length) { this._wvPeopleTableDetach(win); wvHtmlEl(doc, "div", "wv-pp-hint", wvStr("weavero-people-list-none", null, null), main); return; }
        let st = tables.get(win);
        const tag = this._wvWireTag();
        if (st && st.tag !== tag) { wvPpTableDrop(win); st = undefined; }
        const fresh = !st;
        if (!st) {
            const host = wvHtmlEl(doc, "div", "wv-pp-table");
            st = { host, root: null, tree: null, React: null, VT: null, rows: [], infos: new Map(), lib: null, advisors: null, disagree: null, cname: (c: string) => c, hidden: "", tag, yearW: 0 };
            tables.set(win, st);
        }
        const locale = uiLocale();
        st.rows = rows;
        st.infos = this._wvPeopleInfos();
        st.lib = this._wvPeopleLibStats();
        st.advisors = null;
        st.disagree = null;
        st.cname = (code: string) => { try { return wvPpCountryName(code, locale) || code; } catch (e) { return code; } };
        // Our box goes back into the new centre: its scroll is the list's own
        // (WindowedList keeps it), given back to the box a re-insertion reset.
        main.appendChild(st.host);
        st.host.classList.toggle("wv-pp-checking", v.checked.size > 0);
        // The PhD year's floor, measured again at each drawing (in the font of now).
        st.yearW = this._wvPeopleYearMin(win, st) || st.yearW;
        const hidden = this._wvPeopleColHiddenKey(win);
        if (fresh) { st.hidden = hidden; this._wvPeopleTableMount(win, st, main); return; }
        try {
            const tree = st.tree;
            if (!tree) return;
            const body = st.host.querySelector(".virtualized-table-body");
            if (body && tree._jsWindow) body.scrollTop = tree._jsWindow.scrollOffset || 0;
            // The selection follows its researcher when the rows change (a search,
            // a filter, a sort): the table's selection is by index.
            const sel = tree.selection;
            if (sel) {
                const at = v.paneSel ? rows.findIndex((r) => r.id === v.paneSel) : -1;
                if (at < 0 && (v.paneSel || sel.count)) {
                    v.paneSel = null;
                    sel.selectEventsSuppressed = true;
                    sel.clearSelection();
                    sel.selectEventsSuppressed = false;
                }
                else if (at >= 0 && !(sel.count === 1 && sel.isSelected(at))) {
                    sel.selectEventsSuppressed = true;
                    sel.select(at);
                    sel.focused = at;
                    sel.selectEventsSuppressed = false;
                }
            }
            // A column emptied or filled by the records: the columns again.
            if (hidden !== st.hidden) { st.hidden = hidden; tree._resetColumns(); }
            else tree.invalidate();
        }
        catch (e) { Zotero.debug("[Weavero] people table redraw err: " + e); }
    }

    /** The PhD year column's floor, measured (MJT 2026-11-27: every year read
     *  "1..." in a 33-px column): a probe cell styled as the table's own --
     *  inside a `.virtualized-table`, so it gets VirtualizedTable's cell padding,
     *  and inside our box, so it gets the table's font and tabular figures (every
     *  year as wide as "0000") -- gives the year's width and the padding. The
     *  floor, + 1 px for the rounding of scrollWidth and clientWidth, goes to
     *  --wv-pp-year-min on our box, which the header's and the rows' PhD cells
     *  take as min-width (WV_PP_TABLE_CSS). Returns the year's own width
     *  (VirtualizedTable's minWidth for a drag adds the padding itself), 0 when
     *  it cannot be measured (the box not in a document yet). */
    _wvPeopleYearMin(win: any, st: TableState): number {
        const doc = win.document;
        let probe: any = null;
        try {
            probe = wvHtmlEl(doc, "div", "virtualized-table wv-pp-yearprobe", undefined, st.host);
            probe.setAttribute("aria-hidden", "true");
            // Not the probe's first child: Zotero takes a first cell's start padding off.
            wvHtmlEl(doc, "span", undefined, undefined, probe);
            const cell = wvHtmlEl(doc, "span", "cell", "0000", probe);
            const rg = doc.createRange();
            rg.selectNodeContents(cell);
            const text = rg.getBoundingClientRect().width;
            if (!(text > 0)) return 0;
            const cs = win.getComputedStyle(cell);
            const pad = (parseFloat(cs.paddingInlineStart) || 0) + (parseFloat(cs.paddingInlineEnd) || 0);
            st.host.style.setProperty("--wv-pp-year-min", (Math.ceil(text + pad) + 1) + "px");
            return Math.ceil(text);
        }
        catch (e) { return 0; }
        finally { try { if (probe) probe.remove(); } catch (e) {} }
    }

    /** The table's box out of the centre (a page, a screen of its own): kept
     *  for the way back. */
    _wvPeopleTableDetach(win: any) {
        const st = tables.get(win);
        try { if (st && st.host && st.host.parentNode) st.host.remove(); } catch (e) {}
    }

    /** Zotero's VirtualizedTable mounted on our box. */
    _wvPeopleTableMount(win: any, st: TableState, main: any) {
        try {
            const w: any = win;
            const React = w.require("react");
            const ReactDOM = w.require("react-dom");
            const m = w.require("components/virtualized-table");
            const VT = m && (m.default || m);
            if (!React || !ReactDOM || typeof ReactDOM.createRoot !== "function" || typeof VT !== "function") throw new Error("Zotero's VirtualizedTable is not available");
            st.React = React; st.VT = VT;
            const root = ReactDOM.createRoot(st.host);
            st.root = root;
            let width = 0;
            try { width = main.getBoundingClientRect().width; } catch (e) {}
            const props: any = {
                id: WV_PP_TABLE_ID,
                label: wvStr("weavero-people-tab-title", null, null),
                showHeader: true,
                multiSelect: false,
                columns: colDefs(st.yearW),
                containerWidth: width > 100 ? width : undefined,
                // No `disableFontSizeScaling`: with it VirtualizedTable's updateFontSize()
                // refuses to take a new row height (virtualized-table.jsx), and View >
                // Font Size left the rows as they were. The height is ours either way.
                linesPerRow: 1.6,
                // The avatar's room with Zotero's row padding, at Zotero's font size
                // and density (lib/people-list.ts wvPpRowHeight; 30 px at the defaults).
                getRowHeight: (vt: { _renderedTextHeight?: number } | null) => wvPpRowHeight(Number(vt && vt._renderedTextHeight) || 16, Zotero.Prefs.get("fontSize"), Zotero.Prefs.get("uiDensity")),
                getRowCount: () => { const s = tables.get(win); return s ? s.rows.length : 0; },
                renderItem: (index: number, selection: any, oldDiv: any, columns: any[]) => {
                    const lp: any = live();
                    return lp ? lp._wvPeopleTableRow(win, index, selection, oldDiv, columns) : (oldDiv || win.document.createElement("div"));
                },
                getRowString: (index: number) => { const s = tables.get(win); const r = s && s.rows[index]; return r ? String(r.last || "") : ""; },
                getColumnPrefs: () => { const lp: any = live(); return lp ? lp._wvPeopleColPrefs(win) : {}; },
                storeColumnPrefs: (prefs: any) => { const lp: any = live(); if (lp) lp._wvPeopleColStore(prefs); },
                onColumnSort: (index: number, dir: number) => { const lp: any = live(); if (lp) lp._wvPeopleColSort(win, index, dir); },
                onColumnPickerMenu: (e: any) => { const lp: any = live(); if (lp) lp._wvPeopleColMenu(win, e); },
                onActivate: (e: any, indices: number[]) => {
                    const lp: any = live(); const s = tables.get(win);
                    const r = s && indices && indices.length ? s.rows[indices[0]] : null;
                    if (lp && r) lp._wvPeopleRowActivate(win, r.id, e);
                },
                onItemContextMenu: (e: any, x: number, y: number, index: number) => {
                    const lp: any = live(); const s = tables.get(win);
                    const i = typeof index === "number" ? index : (s && s.tree ? s.tree.selection.focused : -1);
                    const r = s && i >= 0 ? s.rows[i] : null;
                    if (lp && r) lp._wvPeopleRowMenu(win, r.id, null, x, y);
                },
                onKeyDown: (e: any) => { const lp: any = live(); return lp ? lp._wvPeopleTableKey(win, e) : true; },
                // One click or the arrow keys: the right pane shows the row (people-pane.ts).
                onSelectionChange: (selection: any) => { const lp: any = live(); if (lp) lp._wvPeoplePaneSel(win, selection); },
                ref: (ref: any) => { const s = tables.get(win); if (s && s.root === root) s.tree = ref; },
            };
            root.render(React.createElement(VT, props));
        }
        catch (e) { Zotero.debug("[Weavero] people table mount err: " + e); }
    }

    /** Zotero's font size or density changed (the tab's box heard
     *  "UIPropertiesChanged", people.ts _wvPeopleUIRoot): the table takes its
     *  row height again, as Zotero's trees do at that event (elements/
     *  libraryView.js initUIProperties -> libraryTree.js updateFontSize). */
    _wvPeopleTableFontSize(win: Window) {
        try {
            const st = tables.get(win);
            if (st && st.tree && typeof st.tree.updateFontSize === "function") st.tree.updateFontSize();
        }
        catch (e) {}
    }

    /** One row (VirtualizedTable's renderItem): the cells of the columns shown,
     *  the name's avatar and checkbox, the actions at the right end. A row's
     *  element comes back for the same index only (WindowedList.rerenderItem):
     *  its listeners, wired once, read the record from the element. */
    _wvPeopleTableRow(win: any, index: number, selection: any, oldDiv: any, columns: any[]): any {
        const doc = win.document;
        const st = tables.get(win);
        const v = this._wvPeopleViewOf(win);
        let div = oldDiv;
        if (div) div.textContent = "";
        else {
            div = wvHtmlEl(doc, "div", "row");
            this._wvPeopleTableRowWire(win, div);
        }
        const rec: WvPpRecord | undefined = st ? st.rows[index] : undefined;
        if (!rec || !st) { div.removeAttribute("data-wv-pp-person"); return div; }
        div.setAttribute("data-wv-pp-person", rec.id);
        const checked = !!(v && v.checked && v.checked.has(rec.id));
        div.classList.toggle("selected", !!(selection && selection.isSelected(index)));
        div.classList.toggle("focused", !!(selection && selection.focused === index));
        div.classList.toggle("wv-pp-checked", checked);
        if (checked) div.setAttribute("data-wv-pp-checked", "true"); else div.removeAttribute("data-wv-pp-checked");
        const info = st.infos.get(rec.id);
        const stat = st.lib && st.lib.get(rec.id);
        const name = wvPpNameAs(rec, this._wvPeopleNameOrder("list")) || rec.last;
        for (const col of columns || []) {
            if (!col || col.hidden) continue;
            const cell = wvHtmlEl(doc, "span", "cell " + (col.className || col.dataKey), undefined, div);
            cell.setAttribute("data-wv-pp-col", col.dataKey);
            switch (col.dataKey) {
                case "name": {
                    cell.classList.add("primary", "wv-pp-tname");
                    const lead = wvHtmlEl(doc, "span", "wv-pp-lead", undefined, cell);
                    const av = wvHtmlEl(doc, "span", "wv-pp-avatar", wvPpInitials(rec.last, rec.first), lead);
                    av.setAttribute("aria-hidden", "true");
                    av.style.setProperty("--wv-pp-hue", String(this._wvPeopleHue(rec.last + " " + rec.first)));
                    const cb = wvHtmlEl(doc, "input", "wv-pp-rowcheck", undefined, lead);
                    cb.setAttribute("type", "checkbox");
                    cb.setAttribute("tabindex", "-1");
                    cb.setAttribute("aria-label", wvStr("weavero-people-sel-row", { name }, null));
                    cb.checked = checked;
                    const rid = rec.id;
                    cb.addEventListener("click", (e: any) => {
                        try { e.stopPropagation(); } catch (er) {}
                        const lp: any = live(); if (lp) lp._wvPeopleCheck(win, rid, e && e.shiftKey ? "range" : "toggle");
                    });
                    const nt = wvHtmlEl(doc, "span", "cell-text wv-pp-tnametext", rec.self ? wvStr("weavero-citing-you", { name }, null) : name, cell);
                    // The You record with citing works not seen yet: bold, as Zotero's
                    // unread feed items, their count in the tooltip (citing.ts).
                    const nNew = rec.self ? this._wvCitingNewCount(rec.id) : 0;
                    div.classList.toggle("wv-pp-unread", nNew > 0);
                    if (nNew > 0) nt.setAttribute("title", wvStr("weavero-citing-new-tip", { count: nNew }, null));
                    // Its coloured tags' dots, as the items list's swatches (people-tags.ts).
                    this._wvPeopleTagDots(doc, cell, rec);
                    break;
                }
                case "tags": cell.textContent = wvPpTagsOf(rec).join(", "); break;
                case "institution": cell.textContent = (info && info.institution) || ""; break;
                case "country": cell.textContent = info && info.country ? st.cname(info.country) : ""; break;
                case "papers": cell.classList.add("wv-pp-tnum"); cell.textContent = stat && stat.n ? String(stat.n) : ""; break;
                case "papersMine": cell.classList.add("wv-pp-tnum"); cell.textContent = stat && stat.mine ? String(stat.mine) : ""; break;
                case "papersGroups": cell.classList.add("wv-pp-tnum"); cell.textContent = stat && stat.groups ? String(stat.groups) : ""; break;
                // Plain text: a click on it is the row's. The names are read once per drawing of the table, not per row.
                case "advisor": {
                    if (!st.advisors) st.advisors = this._wvPeopleAdvisorNames();
                    cell.textContent = wvPpAdvisorText(st.advisors.get(rec.id) || []);
                    break;
                }
                // Where the sources disagree: each fact, its values and their sources
                // (read once per drawing of the table). The row's double-click or
                // Enter opens the page there (_wvPeopleRowActivate); the whole text
                // in its tooltip.
                case "disagree": {
                    if (!st.disagree) st.disagree = this._wvPeopleDisagreeTexts() as Map<string, string>;
                    const t = st.disagree.get(rec.id) || "";
                    cell.textContent = t;
                    if (t) {
                        cell.setAttribute("data-wv-pp-dis", "true");
                        cell.setAttribute("title", t);
                    }
                    break;
                }
                // A year as text (a number would be grouped: "2,013").
                case "phd": cell.classList.add("wv-pp-tnum"); cell.textContent = info && info.phdYear ? String(info.phdYear) : ""; break;
            }
        }
        // The actions at the right end, under the mouse (the star stays while followed).
        const acts = wvHtmlEl(doc, "span", "wv-pp-racts", undefined, div);
        const rid = rec.id;
        const act = (key: string, text: string, tip: string, fn: (b: any) => void) => {
            const b = wvHtmlEl(doc, "button", "wv-pp-ract", text, acts);
            b.setAttribute("type", "button");
            b.setAttribute("tabindex", "-1");
            b.setAttribute("data-wv-pp-ract", key);
            b.setAttribute("title", tip);
            b.setAttribute("aria-label", tip);
            b.addEventListener("click", (e: any) => { try { e.stopPropagation(); } catch (er) {} try { fn(b); } catch (er) { Zotero.debug("[Weavero] people row act err: " + er); } });
            return b;
        };
        const star = act("follow", rec.followed ? "★" : "☆", wvStr("weavero-people-row-act", { act: rec.followed ? "unfollow" : "follow" }, null),
            () => { const lp: any = live(); if (lp) lp._wvPeopleSetFlag(rid, "followed", !rec.followed).catch((e: any) => Zotero.debug("[Weavero] people follow err: " + e)); });
        star.classList.add("wv-pp-star");
        star.setAttribute("aria-pressed", rec.followed ? "true" : "false");
        act("edit", "✎", wvStr("weavero-people-row-act", { act: "edit" }, null), () => { const lp: any = live(); if (lp) lp._wvPeopleTableOpen(win, rid, true); });
        act("more", "⋮", wvStr("weavero-people-row-act", { act: "more" }, null), (b) => { const lp: any = live(); if (lp) lp._wvPeopleRowMenu(win, rid, b); });
        return div;
    }

    /** A row's own listeners, once per element: a press on its checkbox or its
     *  actions is theirs -- kept from the table's selection and activation (a
     *  quick second click on the star is no double-click on the row) --; a
     *  click elsewhere is the table's own selection (the right pane shows the
     *  row; a double-click or Enter opens the page, as Zotero's items list), with
     *  Ctrl it checks the row, with Shift the rows from the last one checked. */
    _wvPeopleTableRowWire(win: any, div: any) {
        const ctl = (e: any) => { const t = e && e.target; return !!(t && t.closest && t.closest(".wv-pp-lead, .wv-pp-racts")); };
        for (const type of ["mousedown", "mouseup", "dblclick"]) {
            div.addEventListener(type, (e: any) => {
                if (!ctl(e)) return;
                try { e.stopPropagation(); } catch (er) {}
                // The focus stays on the table (its keys: Space, Escape, Enter).
                if (type === "mousedown") { try { e.preventDefault(); } catch (er) {} }
            }, true);
        }
        div.addEventListener("click", (e: any) => {
            try {
                if (e.button !== 0 || ctl(e)) return;
                const id = div.getAttribute("data-wv-pp-person");
                const lp: any = live();
                if (!lp || !id) return;
                // Either accelerator, as Zotero's trees take a Ctrl- or Cmd-click (lib/keys.ts).
                if (wvAccelAny(e)) lp._wvPeopleCheck(win, id, "toggle");
                else if (e.shiftKey) lp._wvPeopleCheck(win, id, "range");
                // Nothing more at a plain click, on a Disagreement cell either: the
                // page opens at the row's activation (_wvPeopleRowActivate).
            }
            catch (er) { Zotero.debug("[Weavero] people row click err: " + er); }
        });
    }

    /** The table's keys (before VirtualizedTable's own): Space checks the
     *  focused row, Ctrl+A checks every row, Escape clears the checks. */
    _wvPeopleTableKey(win: any, e: any): boolean {
        try {
            const v = this._wvPeopleViewOf(win);
            const st = tables.get(win);
            if (!v || !st || !st.tree) return true;
            const t = e && e.target;
            if (t && t.localName === "input") return true;
            if (e.key === "Escape" && v.checked && v.checked.size) { e.preventDefault(); this._wvPeopleCheckAll(win, false); return false; }
            if (e.key === " " && !e.ctrlKey && !e.metaKey && !e.altKey) {
                const r = st.rows[st.tree.selection.focused];
                e.preventDefault();
                if (r) this._wvPeopleCheck(win, r.id, e.shiftKey ? "range" : "toggle");
                return false;
            }
            if ((e.key === "a" || e.key === "A") && !e.shiftKey && !e.altKey && wvAccel(e)) { e.preventDefault(); this._wvPeopleCheckAll(win, true); return false; }
            // 1-9: the coloured tag at that position, toggled on the selected
            // researchers (Zotero's items list, Zotero.Tags.toggleItemsListTags).
            if (/^[1-9]$/.test(String(e.key)) && !e.ctrlKey && !e.metaKey && !e.altKey && this._wvPeopleTagKey(win, Number(e.key))) { e.preventDefault(); return false; }
        }
        catch (er) {}
        return true;
    }

    /** A row activated (VirtualizedTable's onActivate: a double-click, Enter):
     *  the researcher's page. In "Sources disagree", and from a Disagreement
     *  cell in any view, the page where the disagreement is -- its edit mode,
     *  at the first conflict mark (people.ts _wvPeopleDisagreeOpen). Never at
     *  a single click: the page replaces the table at once, and the second
     *  click of a double-click on that wide cell then fell on whatever control
     *  of the page lay under the pointer -- Keep and Reject write at a click
     *  (review 2026-12-02). A plain click selects the row, as on every cell. */
    _wvPeopleRowActivate(win: Window, id: string, e?: Event | null) {
        const v: { fix?: string | null } | null = this._wvPeopleViewOf(win);
        const t = e ? e.target as Element | null : null;
        const onCell = !!(t && typeof t.closest === "function" && t.closest("[data-wv-pp-dis]"));
        const texts: Map<string, string> = this._wvPeopleDisagreeTexts();
        if (texts.has(id) && (onCell || !!(v && v.fix === "conflict"))) this._wvPeopleDisagreeOpen(win, id);
        else this._wvPeopleTableOpen(win, id, false);
    }

    /** A researcher's page from the table (`edit`: with the Edit pencil on). */
    _wvPeopleTableOpen(win: any, id: string, edit: boolean) {
        const v = this._wvPeopleViewOf(win);
        if (!v || !this._wvPeopleGetRec(id)) return;
        v.sel = id; v.editing = null; v.nameEdit = null; v.evEdit = null; v.evForm = null; v.linkDraft = null;
        v.pageEdit = !!edit;
        v.pageEditFor = edit ? id : null;
        this._wvPeopleTabRender(win);
        this._wvPeopleTabsPersistSoon();
    }

    // ---- checked rows ------------------------------------------------------------------

    /** A row checked or unchecked (`how`: toggle, on, off, or range -- the
     *  rows from the last one checked to this one, all checked). */
    _wvPeopleCheck(win: any, id: string, how: string) {
        const v = this._wvPeopleViewOf(win);
        if (!v) return;
        if (!v.checked) v.checked = new Set<string>();
        const set: Set<string> = v.checked;
        const st = tables.get(win);
        const ids = (st ? st.rows : this._wvPeopleTableRows(win)).map((r: WvPpRecord) => r.id);
        if (how === "range" && v.checkAnchor && ids.includes(v.checkAnchor) && ids.includes(id)) {
            const a = ids.indexOf(v.checkAnchor), b = ids.indexOf(id);
            for (let i = Math.min(a, b); i <= Math.max(a, b); i++) set.add(ids[i]);
        }
        else if (how === "on") set.add(id);
        else if (how === "off") set.delete(id);
        else if (set.has(id)) set.delete(id);
        else set.add(id);
        v.checkAnchor = id;
        this._wvPeopleTabRender(win);
    }

    /** Every row shown checked (`on`), or none. */
    _wvPeopleCheckAll(win: any, on: boolean) {
        const v = this._wvPeopleViewOf(win);
        if (!v) return;
        v.checked = new Set<string>(on ? this._wvPeopleTableRows(win).map((r: WvPpRecord) => r.id) : []);
        v.checkAnchor = null;
        this._wvPeopleTabRender(win);
    }

    /** The bar of the checked rows: select all, how many, Follow, Unfollow,
     *  Merge (exactly two). */
    _wvPeopleRenderSelBar(win: any, main: any, v: any, rows: WvPpRecord[]) {
        const doc = win.document;
        const bar = wvHtmlEl(doc, "div", "wv-pp-selbar", undefined, main);
        bar.setAttribute("data-wv-pp-selbar", String(v.checked.size));
        const every = rows.length > 0 && rows.every((r) => v.checked.has(r.id));
        const all = wvHtmlEl(doc, "input", "wv-pp-selall", undefined, bar);
        all.setAttribute("type", "checkbox");
        all.setAttribute("aria-label", wvStr("weavero-people-sel", { act: "all" }, null));
        all.setAttribute("title", wvStr("weavero-people-sel", { act: "all" }, null));
        all.checked = every;
        all.indeterminate = !every && v.checked.size > 0;
        all.addEventListener("click", () => { const lp: any = live(); if (lp) lp._wvPeopleCheckAll(win, !every); });
        wvHtmlEl(doc, "span", "wv-pp-selcount", wvStr("weavero-people-sel-count", { count: v.checked.size }, null), bar);
        this._wvPeopleBulkButtons(win, bar, v);
    }

    /** The bulk actions on the checked rows (the bar above the table, the
     *  right pane): Follow, Unfollow, Merge (exactly two). */
    _wvPeopleBulkButtons(win: any, parent: any, v: any) {
        const doc = win.document;
        const btn = (act: string, fn: (b: any) => void) => {
            const b = wvHtmlEl(doc, "button", "wv-pp-btn", wvStr("weavero-people-sel", { act }, null), parent);
            b.setAttribute("type", "button");
            b.setAttribute("data-wv-pp-bulk", act);
            b.addEventListener("click", () => { try { fn(b); } catch (e) { Zotero.debug("[Weavero] people bulk err: " + e); } });
            return b;
        };
        btn("follow", () => { const lp: any = live(); if (lp) lp._wvPeopleBulkFlag(win, "followed", true).catch(() => {}); });
        btn("unfollow", () => { const lp: any = live(); if (lp) lp._wvPeopleBulkFlag(win, "followed", false).catch(() => {}); });
        const m = btn("merge", (b) => { const lp: any = live(); if (lp) lp._wvPeopleBulkMerge(win, b); });
        m.disabled = !v.checked || v.checked.size !== 2;
        if (m.disabled) m.setAttribute("title", wvStr("weavero-people-sel-merge-tip", null, null));
        // Tag: each tag on or off for them all, or a new one (people-tags.ts).
        const tg = wvHtmlEl(doc, "button", "wv-pp-btn", wvStr("weavero-people-bulk-tag", null, null), parent);
        tg.setAttribute("type", "button");
        tg.setAttribute("data-wv-pp-bulk", "tag");
        tg.setAttribute("aria-haspopup", "menu");
        tg.addEventListener("click", () => { const lp: any = live(); if (lp) lp._wvPeopleBulkTagMenu(win, tg); });
    }

    /** The table's selection moved (VirtualizedTable's onSelectionChange: a
     *  click, the arrow keys): the right pane shows that researcher. */
    _wvPeoplePaneSel(win: any, selection: any) {
        const v = this._wvPeopleViewOf(win);
        const st = tables.get(win);
        if (!v || !st) return;
        let id: string | null = null;
        try { if (selection && selection.count && selection.focused >= 0 && st.rows[selection.focused]) id = st.rows[selection.focused].id; } catch (e) {}
        if (id === v.paneSel) return;
        v.paneSel = id;
        this._wvPeoplePaneFill(win);
    }

    /** Follow or unfollow every checked researcher: one save. */
    async _wvPeopleBulkFlag(win: any, flag: "followed" | "check", on: boolean): Promise<number> {
        await this._wvPeopleLoad();
        const v = this._wvPeopleViewOf(win);
        const recs = Array.from((v && v.checked) || []).map((id: any) => this._wvPeopleGetRec(id)).filter(Boolean) as WvPpRecord[];
        const touch = recs.filter((r) => !!(r as any)[flag] !== on);
        for (const r of touch) (r as any)[flag] = on;
        if (touch.length) await this._wvPeopleSave(touch);
        return touch.length;
    }

    /** Merge the two checked researchers, through the duplicates' merge: which
     *  one to keep, then its question. */
    _wvPeopleBulkMerge(win: any, anchor: any) {
        const v = this._wvPeopleViewOf(win);
        const ids = Array.from((v && v.checked) || []) as string[];
        if (ids.length !== 2) return null;
        const a = this._wvPeopleGetRec(ids[0]), b = this._wvPeopleGetRec(ids[1]);
        if (!a || !b) return null;
        const doc = win.document;
        return this._wvPeopleMenuAt(win, MENU_MERGE, anchor, 0, 0, (pop: any) => {
            for (const [keep, drop] of [[a, b], [b, a]]) {
                const k = keep.id, d = drop.id;
                wvMenuItem(doc, {
                    l10n: { id: "weavero-people-sel-merge-into", args: { name: wvPpDisplayName(keep) || keep.last } },
                    attrs: { "data-wv-pp-keep": k },
                    onCommand: () => { const lp: any = live(); if (lp) lp._wvPeopleMergeAsk(win, k, d); },
                }, pop);
            }
        });
    }

    // ---- the menus ---------------------------------------------------------------------

    /** A menu of the table's, built anew at each opening: under `anchor`, or
     *  at the screen point (x, y) of a right-click. */
    _wvPeopleMenuAt(win: any, id: string, anchor: any, x: number, y: number, fill: (pop: any) => void): any {
        const P: any = this;
        try {
            const doc = win.document;
            const old = doc.getElementById(id);
            if (old) { try { old.hidePopup(); } catch (e) {} old.remove(); }
            const pop = doc.createXULElement("menupopup");
            pop.id = id;
            pop.setAttribute("data-wv-tag", P._wvWireTag());
            fill(pop);
            wvPopupHost(doc).appendChild(pop);
            pop.addEventListener("popuphidden", (e: any) => { if (e.target !== pop) return; try { pop.remove(); } catch (er) {} });
            if (anchor) pop.openPopup(anchor, "after_end", 0, 2, false, false);
            else pop.openPopupAtScreen(x, y, true);
            return pop;
        }
        catch (e) { Zotero.debug("[Weavero] people menu err: " + e); return null; }
    }

    /** A row's menu (its ⋮, a right-click, the menu key): Open, Edit, Follow or
     *  Unfollow, Mark to check or Mark as checked, Refresh, Remove. */
    _wvPeopleRowMenu(win: any, id: string, anchor: any, x?: number, y?: number): any {
        const rec = this._wvPeopleGetRec(id);
        if (!rec) return null;
        const doc = win.document;
        return this._wvPeopleMenuAt(win, MENU_ROW, anchor, x || 0, y || 0, (pop: any) => {
            const add = (act: string, fn: () => void) => wvMenuItem(doc, {
                l10n: { id: "weavero-people-row-menu", args: { act } },
                attrs: { "data-wv-pp-rmenu": act },
                onCommand: () => { try { fn(); } catch (e) { Zotero.debug("[Weavero] people row menu err: " + e); } },
            }, pop);
            const sep = () => pop.appendChild(doc.createXULElement("menuseparator"));
            add("open", () => { const lp: any = live(); if (lp) lp._wvPeopleTableOpen(win, id, false); });
            add("edit", () => { const lp: any = live(); if (lp) lp._wvPeopleTableOpen(win, id, true); });
            sep();
            add(rec.followed ? "unfollow" : "follow", () => { const lp: any = live(); if (lp) lp._wvPeopleSetFlag(id, "followed", !rec.followed).catch(() => {}); });
            add(rec.check ? "checked" : "check", () => { const lp: any = live(); if (lp) lp._wvPeopleSetFlag(id, "check", !rec.check).catch(() => {}); });
            add("refresh", () => { const lp: any = live(); if (lp) lp._wvPeopleRefreshFromTab(win, id).catch(() => {}); });
            // Citing my work (citing.ts): which record is you.
            add(rec.self ? "notself" : "self", () => { const lp = live(); if (lp) lp._wvPeopleSetFlag(id, "self", !rec.self).catch(() => {}); });
            sep();
            add("remove", () => { const lp: any = live(); if (lp) lp._wvPeopleRemoveAsk(win, id); });
        });
    }

    // ---- the columns -------------------------------------------------------------------

    /** The sort the columns hold: one column, up or down; Name, A to Z, by default. */
    _wvPeopleColSortOf(): { col: string; dir: "asc" | "desc" } {
        const s = colsStored();
        for (const k of WV_PP_TABLE_COLS) if (s[k] && s[k].sortDirection) return { col: k, dir: s[k].sortDirection === -1 ? "desc" : "asc" };
        return { col: "name", dir: "asc" };
    }

    /** The columns no researcher has a value in (the paper counts only once
     *  your libraries are counted). */
    _wvPeopleColEmpty(): Set<string> {
        const all: WvPpRecord[] = this._wvPeopleAllSync();
        const infos = this._wvPeopleInfos();
        const lib = this._wvPeopleLibStats();
        const has: Record<string, boolean> = { institution: false, country: false, papersMine: lib == null, papersGroups: lib == null, papers: lib == null, phd: false, advisor: false, disagree: false };
        for (const r of all) {
            const i = infos.get(r.id);
            if (i) {
                if (i.conflict) has.disagree = true;
                if (i.institution) has.institution = true;
                if (i.country) has.country = true;
                if (i.phdYear) has.phd = true;
                if (i.advisor) has.advisor = true;
            }
            const s = lib && lib.get(r.id);
            if (s && s.n) has.papers = true;
            if (s && s.mine) has.papersMine = true;
            if (s && s.groups) has.papersGroups = true;
        }
        return new Set(Object.keys(has).filter((k) => !has[k]));
    }

    /** The columns' prefs as VirtualizedTable reads them (getColumnPrefs): the
     *  stored widths and sort; an ordinal for every column (wvPpColsOrder: the
     *  stored order, a column newer than it beside its neighbour); hidden as
     *  the user chose, else when the column is off by default or no researcher
     *  has a value there. A column off by default still shows while it holds
     *  the sort (Papers sorted before it went off: no hidden column orders
     *  the rows unasked), and so does the column of the view `win` is on
     *  (COL_OF_FIX: Disagreement in "Sources disagree"). Without `win`: no view. */
    _wvPeopleColPrefs(win?: Window | null): Record<string, any> {
        const s = colsStored();
        const empty = this._wvPeopleColEmpty();
        const order = wvPpColsOrder(s);
        const out: Record<string, any> = {};
        const view: { fix?: string | null } | null = win ? this._wvPeopleViewOf(win) : null;
        const own = view && view.fix ? COL_OF_FIX[view.fix] || "" : "";
        let sorted = false;
        for (const k of WV_PP_TABLE_COLS) {
            const e: any = Object.assign({}, s[k] || {});
            const shown = e.shown;
            delete e.shown;
            e.ordinal = order[k];
            e.hidden = k === "name" ? false : typeof shown === "boolean" ? !shown : (COL_OFF.has(k) && !e.sortDirection && k !== own) || empty.has(k);
            if (e.sortDirection) sorted = true;
            out[k] = e;
        }
        if (!sorted) out.name.sortDirection = 1;
        return out;
    }

    /** Which columns are hidden now, as one string (a change rebuilds them). */
    _wvPeopleColHiddenKey(win?: Window | null): string {
        const p = this._wvPeopleColPrefs(win);
        return WV_PP_TABLE_COLS.filter((k) => p[k] && p[k].hidden).join(",");
    }

    /** What VirtualizedTable stores (a resize, a move): widths, order, sort;
     *  never `hidden`, which the user's choice (`shown`) or the rule decides. */
    _wvPeopleColStore(prefs: any) {
        const old = colsStored();
        const out: Record<string, any> = {};
        for (const k of WV_PP_TABLE_COLS) {
            const p = (prefs && prefs[k]) || {};
            const e: any = {};
            if (typeof p.width === "number" && isFinite(p.width) && p.width > 0) e.width = Math.round(p.width);
            if (typeof p.ordinal === "number") e.ordinal = p.ordinal;
            if (p.sortDirection === 1 || p.sortDirection === -1) e.sortDirection = p.sortDirection;
            if (old[k] && typeof old[k].shown === "boolean") e.shown = old[k].shown;
            if (Object.keys(e).length) out[k] = e;
        }
        colsSave(out);
    }

    /** A column title clicked (VirtualizedTable's toggleSort): its sort, kept;
     *  the rows in that order. */
    _wvPeopleColSort(win: any, index: number, dir: number) {
        const st = tables.get(win);
        let cols: any[] = [];
        try { cols = st && st.tree ? st.tree._getColumns() : []; } catch (e) {}
        const key = cols[index] && cols[index].dataKey;
        if (!key) return;
        this._wvPeopleColSortSet(win, key, dir === -1 ? -1 : 1);
    }

    /** The table sorted by `key` (1 up, -1 down), kept; the rows again. Also
     *  the specs' way in. The sort decides which columns show too
     *  (_wvPeopleColPrefs: a column off by default shows while it holds the
     *  sort), so the columns are built again HERE when it changes that: a
     *  title click has set the direction on VirtualizedTable's column before it
     *  calls us (toggleSort), and drawing only the rows left the column the
     *  sort came from on screen until the table's next drawing -- a keystroke
     *  in the search, a record saved (review 2026-12-02). */
    _wvPeopleColSortSet(win: any, key: string, dir: number) {
        if (!(WV_PP_TABLE_COLS as readonly string[]).includes(key)) return;
        const s = colsStored();
        for (const k of Object.keys(s)) { delete s[k].sortDirection; if (!Object.keys(s[k]).length) delete s[k]; }
        (s[key] = s[key] || {}).sortDirection = dir === -1 ? -1 : 1;
        colsSave(s);
        const st = tables.get(win);
        if (!st) return;
        st.rows = this._wvPeopleTableRows(win);
        try {
            if (st.tree) {
                const hidden = this._wvPeopleColHiddenKey(win);
                const cols = st.tree._getColumns();
                const c = cols.find((x: any) => x.dataKey === key);
                // Also a sort set from outside the titles: the table's columns read it again.
                if (hidden !== st.hidden || !c || c.sortDirection !== (dir === -1 ? -1 : 1)) { st.hidden = hidden; st.tree._resetColumns(); }
                else st.tree.invalidate();
            }
        }
        catch (e) {}
    }

    /** The column menu (a right-click on the titles, as Zotero's items list):
     *  every column, a checkmark on those shown (Name always); then Restore
     *  default columns. */
    _wvPeopleColMenu(win: any, e: any, x?: number, y?: number): any {
        try { if (e && typeof e.preventDefault === "function") e.preventDefault(); } catch (er) {}
        const doc = win.document;
        const prefs = this._wvPeopleColPrefs(win);
        const st = tables.get(win);
        let order: string[] = WV_PP_TABLE_COLS.slice();
        try { if (st && st.tree) order = st.tree._getColumns().map((c: any) => c.dataKey); } catch (er) {}
        const sx = e && typeof e.screenX === "number" ? e.screenX : (x || 0);
        const sy = e && typeof e.screenY === "number" ? e.screenY : (y || 0);
        return this._wvPeopleMenuAt(win, MENU_COLS, null, sx, sy, (pop: any) => {
            for (const k of order) {
                const mi = wvMenuItem(doc, {
                    l10n: k === "tags" ? { id: "weavero-people-tags-col" } : { id: "weavero-people-table-colmenu", args: { col: k } },
                    attrs: { type: "checkbox", autocheck: "false", "data-wv-pp-colmenu": k },
                    onCommand: () => { const lp: any = live(); if (lp) lp._wvPeopleColToggle(win, k); },
                }, pop);
                wvSetBoolAttr(mi, "checked", !(prefs[k] && prefs[k].hidden));
                if (k === "name") wvSetBoolAttr(mi, "disabled", true);
            }
            pop.appendChild(doc.createXULElement("menuseparator"));
            wvMenuItem(doc, {
                l10n: { id: "weavero-people-table-colreset" },
                attrs: { "data-wv-pp-colmenu": "reset" },
                onCommand: () => { const lp: any = live(); if (lp) lp._wvPeopleColReset(win); },
            }, pop);
        });
    }

    /** A column shown or hidden by the user: kept as their choice. */
    _wvPeopleColToggle(win: any, key: string) {
        if (key === "name" || !(WV_PP_TABLE_COLS as readonly string[]).includes(key)) return;
        const hiddenNow = !!(this._wvPeopleColPrefs(win)[key] || {}).hidden;
        const s = colsStored();
        (s[key] = s[key] || {}).shown = hiddenNow;
        colsSave(s);
        this._wvPeopleColRebuild(win);
    }

    /** Restore default columns: their order, widths and the automatic rule;
     *  the sort stays. */
    _wvPeopleColReset(win: any) {
        const s = colsStored();
        const out: Record<string, any> = {};
        for (const k of Object.keys(s)) if (s[k].sortDirection) out[k] = { sortDirection: s[k].sortDirection };
        colsSave(out);
        this._wvPeopleColRebuild(win);
    }

    /** The table's columns built again from the prefs (VirtualizedTable's
     *  _resetColumns: the columns, then every row). */
    _wvPeopleColRebuild(win: any) {
        const st = tables.get(win);
        if (!st || !st.tree) return;
        try { st.hidden = this._wvPeopleColHiddenKey(win); st.tree._resetColumns(); } catch (e) { Zotero.debug("[Weavero] people columns err: " + e); }
    }

    // ---- the funnel at the end of the search, and its panel --------------------------------
    // MJT 2026-12-02 (an arrow on the right end of "Search researchers"): "Add
    // Weavero funnel to filter here". ONE panel over the filters the tab has --
    // the list's toggles and value filters (lib/people-list.ts WV_PP_TOGGLES,
    // WV_PP_MENUS: the view's `ff`, kept in weavero.people.filters, which the
    // left pane's Browse by and the pills above the table read too) and the tag
    // selector's tags (the view's `tagSel`) --; no state of its own: a tile
    // writes through the list's own _wvPeopleFilterClick / _wvPeopleTagSel, so
    // what is chosen here shows in Browse by, and the other way round.
    // The panel is the tab box's child, not the funnel's: the tab's root, the
    // funnel with it, is drawn again at every change (people.ts
    // _wvPeopleTabRender), which then hands the open panel its new funnel
    // (_wvPeopleRFilterSync). Popup contracts (test/popups.spec.js): the host
    // window is the funnel's own; a second click on the funnel closes; a press
    // outside, in any window, closes (lib/dismiss.ts, wvWithin); the tab's
    // content is no window drag area.

    /** How many of the tab's filters are on: the list's, and the selected tags. */
    _wvPeopleRFilterCount(v: RFilterView | null): number {
        return wvPpFiltersCount((v && v.ff) || {}) + ((v && v.tagSel) || []).length;
    }

    /** Each filter that is on, as the pills above the table write it; a tag as "Tags: name". */
    _wvPeopleRFilterTexts(v: RFilterView | null): string[] {
        const out: string[] = [];
        const ff: WvPpFilters = (v && v.ff) || {};
        for (const [side, state] of [[ff, "in"], [ff.not || {}, "out"]] as Array<[WvPpFilterSet, "in" | "out"]>) {
            for (const k of WV_PP_TOGGLES) if (side[k] === true) out.push(wvStr("weavero-people-fchip-toggle", { state, filter: wvStr("weavero-people-filter", { filter: k }, null) }, null));
            for (const k of WV_PP_MENUS) {
                for (const val of side[k] || []) out.push(wvStr("weavero-people-fchip", { state, filter: wvStr("weavero-people-filter", { filter: k }, null), value: wvPpFilterValueLabel(k, String(val)) }, null));
            }
        }
        for (const t of (v && v.tagSel) || []) out.push(wvStr("weavero-people-fchip", { state: "in", filter: wvStr("weavero-people-tags", null, null), value: t }, null));
        return out;
    }

    /** The funnel's tooltip: what it does, and under it what is on. */
    _wvPeopleRFunnelTip(v: RFilterView | null): string {
        const on = this._wvPeopleRFilterTexts(v);
        return wvStr("weavero-people-funnel-tip", null, null) + (on.length ? "\n" + on.join(" · ") : "");
    }

    /** The funnel: Weavero's toolbar funnel (WV_PP_TABLE_CSS), lit while a
     *  filter is on. A click opens the panel, the next one closes it. */
    _wvPeopleRFunnelBtn(win: Window, v: RFilterView | null): XULElement {
        const doc = win.document;
        const b = doc.createXULElement("toolbarbutton") as XULElement;
        b.id = RFUNNEL_ID;
        b.className = "zotero-tb-button wv-pp-rfunnel";
        b.setAttribute("tabindex", "-1");
        b.setAttribute("data-wv-pp-act", "rfunnel");
        b.setAttribute("aria-haspopup", "dialog");
        b.setAttribute("aria-expanded", "false");
        b.setAttribute("aria-label", wvStr("weavero-people-funnel-tip", null, null));
        b.setAttribute("tooltiptext", this._wvPeopleRFunnelTip(v));
        // The children by hand: a toolbarbutton with children of its own draws no
        // icon nor arrow itself (as the items and collections funnels, filter.ts).
        const icon = doc.createXULElement("image");
        icon.className = "toolbarbutton-icon";
        icon.setAttribute("src", "chrome://zotero/skin/16/universal/filter.svg");
        b.appendChild(icon);
        b.appendChild(wvFunnelStemEl(doc));
        const mark = doc.createXULElement("image");
        mark.className = "toolbarbutton-menu-dropmarker";
        b.appendChild(mark);
        wvHtmlEl(doc, "span", "wv-pp-rfunnel-dot", undefined, b);
        if (this._wvPeopleRFilterCount(v) > 0) {
            b.classList.add("wv-pp-rfunnel-active");
            b.setAttribute("data-wv-pp-active", "true");
        }
        // Zotero 11 gives the buttons of a .zotero-items-toolbar margins of its own (J's toggles too).
        b.style.marginInlineStart = "4px";
        b.style.marginInlineEnd = "0px";
        b.addEventListener("command", () => { const lp = live(); if (lp) lp._wvPeopleRFilterToggle(b); });
        return b;
    }

    /** The window's People tab is its selected tab. */
    _wvPeopleTabSelected(win: Window): boolean {
        try {
            const t = this._wvPeopleTabOf(win);
            const Z = (win as unknown as { Zotero_Tabs?: { selectedID?: string } }).Zotero_Tabs;
            return !!(t && Z && Z.selectedID === t.id);
        }
        catch (e) { return false; }
    }

    /** The panel of the window `anchor` is in: closed when open, else opened. */
    _wvPeopleRFilterToggle(anchor: Element) {
        const win: Window | null = winOf(anchor);
        if (!win) return;
        if (win.document.getElementById(WV_PP_RFILTER_ID)) this._wvPeopleRFilterClose(win, true);
        else this._wvPeopleRFilterOpen(win, anchor);
    }

    /** The panel opened under the funnel `anchor`, in the tab's own box. */
    _wvPeopleRFilterOpen(win: Window, anchor: Element): HTMLElement | null {
        try {
            const doc = win.document;
            const t = this._wvPeopleTabOf(win);
            const box: Element | null = t ? doc.getElementById(t.id) : null;
            if (!box || !this._wvPeopleViewOf(win)) return null;
            this._wvPeopleRFilterClose(win);
            const p: RFilterPanel = wvHtmlEl(doc, "div", undefined, undefined, box);
            p.id = WV_PP_RFILTER_ID;
            p.setAttribute("data-wv-tag", String(this._wvWireTag()));
            p.setAttribute("role", "dialog");
            p.setAttribute("aria-label", wvStr("weavero-people-funnel-tip", null, null));
            // Focusable itself: the focus goes to it at the opening, and back to
            // it when the tile that had it is drawn again without it.
            p.setAttribute("tabindex", "-1");
            // Escape closes it wherever the focus is in the window -- a click on
            // the funnel focuses nothing, and the caret may be in the search,
            // whose own Escape would clear the text and leave the panel open
            // (review 2026-12-02: a listener on the panel alone never heard it).
            // Heard first (capture), for this open only: taken off at the close
            // (src-ts-core.md, a popup's per-open listeners).
            // Only while the People tab is the selected one: the panel stays on its box when the
            // user goes to another tab (Ctrl+Tab), and an Escape there -- in the library's quick
            // search -- was swallowed and the focus sent to the hidden funnel (merge review
            // 2026-12-04; guard popups.spec.js "Escape in another tab").
            wvListen(win, RFILTER_ESC_KEY, "keydown", (e: KeyboardEvent) => {
                if (e.key !== "Escape" || e.defaultPrevented) return;
                if (!win.document.getElementById(WV_PP_RFILTER_ID)) return;
                const lp = live();
                if (!lp || !lp._wvPeopleTabSelected(win)) return;
                e.preventDefault(); e.stopPropagation();
                lp._wvPeopleRFilterClose(win, true);
            }, true, String(this._wvWireTag()));
            wvOutsideClick({
                panel: p, owner: this, docs: wvReachableDocs(doc),
                keep: () => (p._wvAnchor ? [p._wvAnchor] : []),
                onOutside: () => { const lp = live(); if (lp) lp._wvPeopleRFilterClose(win); },
            });
            this._wvPeopleRFilterAnchor(p, anchor);
            this._wvPeopleRFilterFill(win, p);
            this._wvPeopleRFilterPlace(p, anchor);
            // The keyboard starts in the panel: Tab then walks its tiles.
            try { p.focus({ preventScroll: true }); } catch (e) {}
            return p;
        }
        catch (e) { Zotero.debug("[Weavero] people filter panel err: " + (e instanceof Error ? e.message : "")); return null; }
    }

    /** `anchor` marked as the open panel's funnel: pressed (Zotero's
     *  toolbarbutton[open]), its tooltip set aside while the panel is open. */
    _wvPeopleRFilterAnchor(p: RFilterPanel, anchor: Element) {
        p._wvAnchor = anchor;
        anchor.setAttribute("open", "true");
        anchor.setAttribute("aria-expanded", "true");
        anchor.removeAttribute("tooltiptext");
    }

    /** The panel under its funnel, its end on the funnel's, inside the tab's
     *  box (reads, then writes). */
    _wvPeopleRFilterPlace(p: HTMLElement, anchor: Element) {
        const box = p.parentElement;
        if (!box) return;
        const fr = anchor.getBoundingClientRect(), br = box.getBoundingClientRect();
        const w = p.getBoundingClientRect().width || 330;
        const left = Math.max(8, Math.min(fr.right - br.left - w, br.width - w - 8));
        const top = fr.bottom - br.top + 4;
        p.style.left = Math.round(left) + "px";
        p.style.top = Math.round(top) + "px";
        p.style.maxHeight = Math.max(120, Math.round(br.height - top - 8)) + "px";
    }

    /** After a redraw of the tab (people.ts _wvPeopleTabRender): an open panel
     *  takes the new funnel and the state of now, in place; with no funnel on
     *  screen any more (a page, a screen of its own), it closes. */
    _wvPeopleRFilterSync(win: Window) {
        try {
            const p: RFilterPanel | null = win.document.getElementById(WV_PP_RFILTER_ID);
            if (!p) return;
            const r: Element | null = this._wvPeopleRootOf(win);
            const a = r ? r.querySelector("#" + RFUNNEL_ID) : null;
            if (!a) { this._wvPeopleRFilterClose(win); return; }
            this._wvPeopleRFilterAnchor(p, a);
            this._wvPeopleRFilterFill(win, p);
            this._wvPeopleRFilterPlace(p, a);
        }
        catch (e) { Zotero.debug("[Weavero] people filter panel sync err: " + (e instanceof Error ? e.message : "")); }
    }

    /** The panel closed; its funnel gets its tooltip back (`focus`: and the focus). */
    _wvPeopleRFilterClose(win: Window, focus?: boolean) {
        try {
            const p: RFilterPanel | null = win.document.getElementById(WV_PP_RFILTER_ID);
            if (!p) return;
            const a = p._wvAnchor as XULElement | null | undefined;
            if (p._wvDismissOff) p._wvDismissOff();
            wvUnlisten(win, RFILTER_ESC_KEY);
            p.remove();
            if (a && a.isConnected) {
                a.removeAttribute("open");
                a.setAttribute("aria-expanded", "false");
                a.setAttribute("tooltiptext", this._wvPeopleRFunnelTip(this._wvPeopleViewOf(win)));
                if (focus) a.focus();
            }
        }
        catch (e) {}
    }

    /** Every filter off: the list's and the selected tags; one redraw. */
    _wvPeopleRFilterClear(win: Window) {
        const v = this._wvPeopleViewOf(win);
        if (v) v.tagSel = [];
        this._wvPeopleClearFilters(win);
    }

    /** The panel's content from the view's state: the top bar of every Weavero
     *  filter panel ("Alt+click to exclude", Clear, Clear and Close), the on/off
     *  filters, a section per value filter (any of its values), the tags (all
     *  of the selected ones). Tri-state tiles as the publications' funnel's
     *  (people.ts): a click includes or clears, Alt+click excludes or clears;
     *  a tag is selected or not, as in the tag selector. The scroll positions
     *  are kept: it is drawn again after every tile. */
    _wvPeopleRFilterFill(win: Window, p: HTMLElement) {
        const doc = win.document;
        const v: RFilterView | null = this._wvPeopleViewOf(win);
        if (!v) return;
        const all: WvPpRecord[] = this._wvPeopleAllSync();
        const infos: Map<string, WvPpInfo> = this._wvPeopleInfos();
        const lib: Map<string, WvPpLibStat> | null = this._wvPeopleLibStats();
        const ff: WvPpFilters = v.ff || {};
        const not: WvPpFilterSet = ff.not || {};
        const scroll = p.scrollTop;
        const inner = new Map<string, number>();
        for (const s of Array.from(p.querySelectorAll("[data-wv-pp-fsec]"))) {
            const o = s.querySelector(".wv-filter-options");
            if (o) inner.set(String(s.getAttribute("data-wv-pp-fsec")), o.scrollTop);
        }
        // The focus inside the panel goes back to the same tile once drawn again
        // (review 2026-12-02: each tile pressed from the keyboard was removed
        // with the focus on it, the next Tab started from the window's top).
        const ae = doc.activeElement;
        const hadFocus = !!ae && (ae === p || p.contains(ae));
        const fKey = hadFocus && ae && ae !== p ? ae.getAttribute("data-wv-pp-rfkey") : null;
        const fVal = hadFocus && ae && ae !== p ? ae.getAttribute("data-wv-pp-rfval") : null;
        p.textContent = "";
        const on = this._wvPeopleRFilterCount(v) > 0;
        const top = wvHtmlEl(doc, "div", "wv-filter-top-bar", undefined, p);
        wvHtmlEl(doc, "span", "wv-filter-top-hint", wvStr("weavero-people-filter-hint", null, null), top);
        const clear = wvHtmlEl(doc, "button", "wv-filter-clear-btn", wvStr("weavero-people-filter-clear-all", null, null), top);
        clear.setAttribute("type", "button");
        clear.setAttribute("data-wv-pp-rfclear", "true");
        clear.setAttribute("title", wvStr("weavero-people-filter-clear-all", null, "title"));
        clear.setAttribute("aria-label", wvStr("weavero-people-filter-clear-all", null, "aria-label"));
        clear.addEventListener("click", (e: MouseEvent) => { e.stopPropagation(); const lp = live(); if (lp) lp._wvPeopleRFilterClear(win); });
        const close = wvHtmlEl(doc, "button", "wv-filter-clear-icon", undefined, top);
        close.setAttribute("type", "button");
        close.setAttribute("data-wv-pp-rfclose", "true");
        close.setAttribute("title", wvStr("weavero-people-filter-clear-close", null, null));
        close.setAttribute("aria-label", wvStr("weavero-people-filter-clear-close", null, null));
        close.addEventListener("click", (e: MouseEvent) => {
            e.stopPropagation();
            const lp = live();
            if (!lp) return;
            lp._wvPeopleRFilterClear(win);
            lp._wvPeopleRFilterClose(win, true);
        });
        if (!on) { clear.style.visibility = "hidden"; close.style.visibility = "hidden"; }
        const tile = (parent: Element, key: string, value: string | null, label: string, count: number, state: "in" | "out" | null, tip: string, click: (alt: boolean) => void) => {
            const b: HTMLElement = wvHtmlEl(doc, "button", "wv-filter-opt wv-pp-fchip", undefined, parent);
            b.setAttribute("type", "button");
            b.setAttribute("data-wv-pp-rfkey", key);
            if (value != null) b.setAttribute("data-wv-pp-rfval", value);
            if (state === "in") b.dataset.selected = "true";
            if (state === "out") b.dataset.excluded = "true";
            b.setAttribute("aria-pressed", state === "in" ? "true" : state === "out" ? "mixed" : "false");
            if (!count) b.setAttribute("data-wv-pp-zero", "true");
            wvHtmlEl(doc, "span", "wv-pp-flab", label, b);
            wvHtmlEl(doc, "span", "wv-pp-fn", String(count), b);
            b.setAttribute("title", tip);
            b.addEventListener("click", (e: MouseEvent) => {
                e.stopPropagation();
                try { click(!!e.altKey); } catch (er) { Zotero.debug("[Weavero] people filter tile err: " + (er instanceof Error ? er.message : "")); }
            });
        };
        const section = (key: string, head: string | null, group: boolean): Element => {
            const sec = wvHtmlEl(doc, "div", "wv-pp-fsec" + (group ? " wv-filter-or-group" : ""), undefined, p);
            sec.setAttribute("data-wv-pp-fsec", key);
            if (head) wvHtmlEl(doc, "span", undefined, head, wvHtmlEl(doc, "div", "wv-pp-fhead", undefined, sec));
            const opts: HTMLElement = wvHtmlEl(doc, "div", "wv-filter-options", undefined, sec);
            return opts;
        };
        // The on/off filters: every one must hold.
        const toggles = section("toggles", null, false);
        for (const k of WV_PP_TOGGLES) {
            const n = all.filter((r) => { const i = infos.get(r.id); return !!i && wvPpToggleHolds(i, k, lib ? lib.get(r.id) : null) === true; }).length;
            const state = ff[k] === true ? "in" : not[k] === true ? "out" : null;
            tile(toggles, k, null, wvStr("weavero-people-filter", { filter: k }, null), n, state,
                wvStr("weavero-people-filter-tip", { filter: k }, null) + "\n" + wvStr("weavero-people-filter-gesture", null, null),
                (alt) => { const lp = live(); if (lp) lp._wvPeopleFilterClick(win, k, null, alt); });
        }
        // A section per value filter, Browse by's three first as the left pane lists them.
        for (const k of WV_PP_MENUS) {
            const list = menuValues(all, infos, ff, k);
            const chosen = (ff[k] || []).length + (not[k] || []).length > 0;
            if (!chosen && !list.some((x) => x.value !== "")) continue;
            const opts = section(k, wvStr("weavero-people-filter", { filter: k }, null), true);
            for (const x of list) {
                const label = wvPpFilterValueLabel(k, x.value);
                tile(opts, k, x.value, label, x.count, wvPpFilterValueState(ff, k, x.value),
                    wvStr("weavero-people-filter-value-tip", { value: label, count: x.count }, null),
                    (alt) => { const lp = live(); if (lp) lp._wvPeopleFilterClick(win, k, x.value, alt); });
            }
        }
        // The tag selector's tags: its own selection (every selected tag must be theirs).
        const counts = wvPpTagCounts(all);
        const sel: string[] = v.tagSel || [];
        for (const t of sel) if (!counts.has(t)) counts.set(t, 0);
        if (counts.size) {
            const opts = section("tags", wvStr("weavero-people-tags", null, null), false);
            const names = Array.from(counts.keys()).sort((a, b) => a.localeCompare(b, uiLocale(), { sensitivity: "base" }));
            // A tag is selected or not, as in the tag selector: no exclusion. So
            // Alt+click does nothing here (review 2026-12-02: it selected the tag,
            // the opposite of the panel's "Alt+click to exclude"), and the tile's
            // tooltip says what a click does, as every other tile's.
            for (const name of names) {
                const n = counts.get(name) || 0;
                tile(opts, "tags", name, name, n, sel.includes(name) ? "in" : null, wvStr("weavero-people-filter-tag-tip", { tag: name, count: n }, null),
                    (alt) => { if (alt) return; const lp = live(); if (lp) lp._wvPeopleTagSel(win, name); });
            }
        }
        p.scrollTop = scroll;
        for (const s of Array.from(p.querySelectorAll("[data-wv-pp-fsec]"))) {
            const o = s.querySelector(".wv-filter-options");
            const y = inner.get(String(s.getAttribute("data-wv-pp-fsec")));
            if (o && y) o.scrollTop = y;
        }
        if (hadFocus) {
            const again = fKey ? Array.from(p.querySelectorAll<HTMLElement>("[data-wv-pp-rfkey]"))
                .find((b) => b.getAttribute("data-wv-pp-rfkey") === fKey && b.getAttribute("data-wv-pp-rfval") === fVal) : null;
            try { (again || p).focus({ preventScroll: true }); } catch (e) {}
        }
    }

    // ---- the filters on, above the table ---------------------------------------------------

    /** Every filter on, included or excluded, as a pill with its x (the ones
     *  the funnel of earlier builds left on included: nothing filters unseen);
     *  Clear when there are several. */
    _wvPeopleRenderActive(win: any, main: any, v: any) {
        const ff: any = v.ff || {};
        if (!wvPpFiltersCount(ff)) return;
        const doc = win.document;
        const bar = wvHtmlEl(doc, "div", "wv-pp-factive", undefined, main);
        const pill = (key: string, value: string | null, state: "in" | "out") => {
            const p = wvHtmlEl(doc, "span", "wv-pp-fpill", undefined, bar);
            p.setAttribute("data-wv-pp-fkey", key);
            if (value != null) p.setAttribute("data-wv-pp-fval", value);
            p.setAttribute("data-state", state);
            const filter = wvStr("weavero-people-filter", { filter: key }, null);
            const text = value == null ? wvStr("weavero-people-fchip-toggle", { state, filter }, null)
                : wvStr("weavero-people-fchip", { state, filter, value: wvPpFilterValueLabel(key, value) }, null);
            wvHtmlEl(doc, "span", "wv-pp-fpill-lab", text, p);
            const x = wvHtmlEl(doc, "button", "wv-pp-fpill-x", "×", p);
            x.setAttribute("type", "button");
            x.setAttribute("title", wvStr("weavero-people-fchip-remove", null, null));
            x.setAttribute("aria-label", wvStr("weavero-people-fchip-remove", null, null));
            x.addEventListener("click", () => { const lp: any = live(); if (lp) lp._wvPeopleFilterClick(win, key, value, state === "out"); });
        };
        const not: any = ff.not || {};
        for (const [side, state] of [[ff, "in"], [not, "out"]] as Array<[any, "in" | "out"]>) {
            for (const k of WV_PP_TOGGLES) if (side[k] === true) pill(k, null, state);
            for (const k of WV_PP_MENUS) for (const val of (Array.isArray(side[k]) ? side[k] : [])) pill(k, String(val), state);
        }
        if (wvPpFiltersCount(ff) > 1) {
            const c = wvHtmlEl(doc, "button", "wv-pp-btn wv-pp-fclear", wvStr("weavero-people-filter-clear-all", null, null), bar);
            c.setAttribute("type", "button");
            c.setAttribute("data-wv-pp-fclear", "true");
            c.setAttribute("aria-label", wvStr("weavero-people-filter-clear-all", null, "aria-label"));
            c.addEventListener("click", () => { const lp: any = live(); if (lp) lp._wvPeopleClearFilters(win); });
        }
    }

    // ---- the duplicates' screen ------------------------------------------------------------

    /** "Duplicates": the possible duplicates, each pair side by side (people.ts
     *  _wvPeopleRenderDupes), or a word that there is none. */
    _wvPeopleRenderDupesView(win: any, main: any) {
        const doc = win.document;
        main.setAttribute("data-wv-pp-dupesview", "true");
        const dupes = wvPpDuplicates(this._wvPeopleAllSync());
        const head = wvHtmlEl(doc, "div", "wv-pp-head", undefined, main);
        wvHtmlEl(doc, "span", "wv-pp-name", wvStr("weavero-people-nav", { view: "dupes" }, null), head);
        if (!dupes.length) { wvHtmlEl(doc, "div", "wv-pp-hint", wvStr("weavero-people-dupe-none", null, null), main); return; }
        this._wvPeopleRenderDupes(win, main, dupes);
    }
}

const _ptDescriptors = Object.getOwnPropertyDescriptors(_PeopleTableMixin.prototype);
delete (_ptDescriptors as any).constructor;
export const peopleTableMethods = _ptDescriptors;
