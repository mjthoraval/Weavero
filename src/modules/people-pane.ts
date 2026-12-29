// The Researchers tab's right pane (MJT 2026-11-26, on peoplenet.14's page of
// Lohse: "Try making a right pane, similar to the right pane of the library, but
// in a compact way, to get a bit more details on researcher than what can be seen
// from the items list"), Zotero's library model:
//   - the left pane | the table | a splitter | the details pane; the splitter
//     resizes it (pointer drag) and collapses or opens it (a double-click), as
//     Zotero's item pane; its width and state kept in `weavero.people.pane`
//     (JSON {w, c, s});
//   - the library tab's two pane toggles (MJT 2026-12-02): the left pane's at
//     the tab's top left, the details pane's at its top right, each staying
//     reachable while its pane is collapsed (WV_PP_PANE_CSS);
//   - one click (or the arrow keys) selects a row and shows it here, the table
//     stays; a double-click, Enter or the pane's Open opens the full page;
//   - several rows checked: "N researchers selected" and the bulk actions (as
//     Zotero's "N items selected"); nothing selected: a short hint;
//   - the pane's content is the page's VIEW mode at a narrow width -- the same
//     field renderer (people.ts _wvPeopleRenderFact in its view mode) and the
//     same header icons --: avatar, name, position · institution, the star, the
//     pencil, ⋮ and Open; the identifiers on one line of small links; ALL the
//     facts the page's Facts section shows, in the record's order (MJT
//     2026-11-27, 21:52; lib/people-record.ts WV_PP_FACTS_SHOWN: position,
//     institution, country, the PhD's institution, country, year and thesis, the
//     year of birth, the web pages), each only when it has a value, the labels'
//     column at most 40 % of the pane; the links, every name (MJT 2026-12-02,
//     "Still plenty of space: why not use it?" -- until then three names and
//     three titles): a kind of link past LINKS_CAP names ends on "N more", a
//     button that draws the rest in place; what your libraries hold of them
//     and the item they were added from; the pane scrolls. What your libraries
//     hold (MJT 2026-12-02, on a plain list of 293 titles with its duplicates:
//     "This is completely useless. Please find better data to display in a
//     better graphical design"), folded into WORKS -- a work's copies in
//     several libraries once (lib/people-works.ts) --: how many, their span
//     and where they are; a bar chart of the works per year; the co-authors
//     who appear most often with them (a researcher of the tab opens their
//     page); the venues and the collections that hold the most; the latest
//     five, each a link to the item, "×2" for a work with two copies; and
//     Show All in the Items List (_wvPeoplePaneShowAll). Each part only when
//     it has something to show. No source chip, no Add..., no family tree: those stay on
//     the page and in its edit mode. The Tags are the exception (MJT
//     2026-12-02): always there, Zotero's own Tags section of the item pane
//     -- its header, "+", a row per tag with its remove button
//     (people-tags.ts _wvPeoplePaneTags).
// Per window: the view (people.ts) and the table (people-table.ts) are kept off
// the window; the DOM is the tab's own.
//
// Mixed onto WeaveroPlugin.prototype after people.ts (index.ts).

import { wvLivePlugin } from "../lib/live";
import { wvStr } from "../lib/l10n";
import { wvHtmlEl } from "../lib/dom";
import { wvSvgEl } from "../lib/svg";
import { wvAccelAny } from "../lib/keys";
import { wvViewEl } from "../lib/windows";
import { WvPpRecord, WV_PP_FACTS_SHOWN, WV_PP_ID_KEYS, WV_PP_LINKS, WV_PP_SOURCES, WvPpSource, wvPpNameAs, wvPpNameForms, wvPpRejectedForms, wvPpShown, wvPpSplitName } from "../lib/people-record";
import { WV_PP_PANE_MIN, WvPpConflictWords, WvPpLibIndex, WvPpPanePrefs, wvPpConflicts, wvPpInitials, wvPpLibStatOf, wvPpPaneParse, wvPpPaneStore } from "../lib/people-list";
import { WvPwItem, WvPwSummary, wvPwBarPath, wvPwBars, wvPwSummarize } from "../lib/people-works";
import { wvCaretOff } from "../lib/caret-off";

declare const Zotero: any;

const live = (): any => wvLivePlugin();
const PREF_PANE = "weavero.people.pane";
const PANE_W = 320;
const PANE_MIN = WV_PP_PANE_MIN;
/** A drag below this width collapses the pane (Zotero's item pane does the same). */
const PANE_COLLAPSE = 120;
/** A kind of link shows this many names before "N more" (lib/people-list.ts
 *  wvPpCapped). */
const LINKS_CAP = 12;
/** What the pane's "N more" buttons have opened for the researcher shown
 *  (people.ts WvPpView.paneMore). */
interface WvPpPaneMore { id: string; links: string[]; }
/** The works chart's bars (px), the baseline under them (1 px), the year
 *  labels under that: ~56 px in all at Zotero's default font size. */
const CHART_H = 40;

/** What the pane reads of a Zotero item (zotero-types are not loaded here). */
interface WvZItem {
    id: number;
    key: string;
    libraryID: number;
    itemTypeID: number;
    isRegularItem(): boolean;
    getField(field: string, unformatted?: boolean, includeBaseMapped?: boolean): string;
    getDisplayTitle(): string;
    getCreators(): Array<{ firstName?: string; lastName?: string; creatorTypeID: number }>;
    getCollections(): number[];
}

/** The works chart of `years` drawn in `host` at `width` px (whole pixels:
 *  the SVG's viewBox is its size; lib/people-works.ts wvPwBars): a bar per
 *  year with works, an empty slot for a year without, Zotero's accent; each
 *  slot's tooltip its year and works (an SVG <title>, Gecko's tooltip); the
 *  first and last years under it. A module function, not a method: the
 *  pane's ResizeObserver calls it again at a new width, and holds no plugin. */
function wvPpWorksChartDraw(doc: Document, host: HTMLElement, years: Array<{ year: number; n: number }>, width: number) {
    host.textContent = "";
    const g = wvPwBars(years, width, CHART_H);
    host.setAttribute("data-wv-pp-w", String(width));
    if (!g.bars.length) return;
    const tipOf = (b: { from: number; to: number; n: number }) =>
        wvStr("weavero-people-pane-wk-year", { year: b.from === b.to ? String(b.from) : b.from + "–" + b.to, count: b.n }, null);
    const svg = wvSvgEl(doc, "svg", { width: g.width, height: CHART_H + 1, viewBox: "0 0 " + g.width + " " + (CHART_H + 1), class: "wv-pp-wkbars", role: "img" }, host);
    // An inherited stroke would thicken every bar (src-ts-ui.md, inline SVG).
    svg.style.stroke = "none";
    svg.setAttribute("aria-label", wvStr("weavero-people-pane-wk-chart", { list: g.bars.filter((b) => b.n).map(tipOf).join("; ") }, null));
    wvSvgEl(doc, "rect", { x: 0, y: CHART_H, width: g.width, height: 1, class: "wv-pp-wkbase" }, svg);
    for (const b of g.bars) {
        const slot = wvSvgEl(doc, "g", { class: "wv-pp-wkslot", "data-wv-pp-year": b.from, "data-wv-pp-n": b.n }, svg);
        wvSvgEl(doc, "title", undefined, slot).textContent = tipOf(b);
        if (b.n) wvSvgEl(doc, "path", { d: wvPwBarPath(b.x, CHART_H - b.h, b.w, b.h), class: "wv-pp-wbar" }, slot);
        // The hover target is the whole slot, the full height (dataviz: bigger than the mark).
        wvSvgEl(doc, "rect", { x: b.sx, y: 0, width: b.slot, height: CHART_H + 1, class: "wv-pp-whit" }, slot);
    }
    const axis = wvHtmlEl(doc, "div", "wv-pp-wkaxis", undefined, host);
    axis.style.width = g.width + "px";
    const first = g.bars[0].from, last = g.bars[g.bars.length - 1].to;
    wvHtmlEl(doc, "span", "wv-pp-wkaxis0", String(first), axis);
    if (last !== first) wvHtmlEl(doc, "span", "wv-pp-wkaxis1", String(last), axis);
}

export const WV_PP_PANE_CSS = `
.wv-pp-splitter { flex: none; position: relative; width: 6px; cursor: col-resize; touch-action: none;
  border-inline-start: 1px solid var(--color-panedivider, rgba(127,127,127,.3)); }
.wv-pp-splitter:hover, .wv-pp-splitter[data-wv-pp-drag] { background: var(--fill-quinary, rgba(127,127,127,.15)); }
/* The tab's two pane toggles, the library tab's (MJT 2026-12-02: "Can you keep the same toggle buttons as in the other
   tabs?"): at the left Weavero's Toggle Collections Pane (pane.ts _wvApplyCollectionsPaneToggle: Zotero's 20-px
   sidebar.svg in a 28-px toolbar button, first in the left toolbar, at the start of the centre's while the pane is
   collapsed); at the right the drawing of Zotero's side-navigation toggle, mirrored in LTR (scss/elements/
   _itemPaneSidenav.scss [data-action="toggle-pane"]), 6 px under the tab's top and 7 px from its end (Zotero's
   side navigation: 4) while the pane is open, at the end of the centre's toolbar, at the same 7 px, while it is
   collapsed. Its tooltip: Zotero's "Toggle Item Pane", which Zotero itself shows only in a library tab -- in other
   tabs its side navigation says "Toggle Context Pane" (elements/itemPaneSidenav.js l.410-414); the brief asked for
   the first, the maintainer's choice to confirm. Zotero mirrors
   every .zotero-tb-button icon in RTL (_toolbar.scss): there the right one is the one left as drawn. The hover and
   pressed fills are Zotero's toolbarbutton rules. */
.wv-pp-tb-toggle { list-style-image: url("chrome://zotero/skin/20/universal/sidebar.svg"); fill: currentColor; -moz-context-properties: fill, fill-opacity, stroke, stroke-opacity; }
.wv-pp-root toolbarbutton.wv-pp-tb-toggle { flex: none; width: 28px; height: 28px; padding: 0 4px; }
.wv-pp-root .wv-pp-tb-toggle-pane:-moz-locale-dir(ltr) > .toolbarbutton-icon { transform: scaleX(-1); }
:root:-moz-locale-dir(rtl) .wv-pp-root .wv-pp-tb-toggle-pane.wv-pp-tb-toggle-pane > .toolbarbutton-icon { transform: none; }
.wv-pp-head > .wv-pp-tb-toggle { align-self: center; }
.wv-pp-root[data-wv-pp-side-collapsed="true"] > .wv-pp-side { display: none; }
/* In the open pane: no row of its own -- floated at the top corner, the header beside it; it stays there while the
   pane scrolls (sticky), on the pane's own background. 7 px from the tab's end (the pane's 12-px padding less 5),
   where it is while the pane is collapsed (_wvPeopleRenderPaneBox), so it never moves under the pointer.
   6 px under the pane's top: the pane's 10-px padding less the 4-px margin; its sticky top counts from the pane's
   CONTENT box (Gecko: top 6px put it 16 px under, the run of 2026-12-02 on Zotero 10 and 11), so -4 px keeps the
   same 6 px while the pane scrolls. */
.wv-pp-panetg { float: inline-end; position: sticky; top: -4px; z-index: 1; margin-block: -4px 0; margin-inline: 6px -5px; border-radius: 5px;
  background: var(--material-sidepane, var(--material-background, Canvas)); }
.wv-pp-pane { flex: 0 0 ${PANE_W}px; min-width: ${PANE_MIN}px; max-width: 60%; min-height: 0; overflow: auto; box-sizing: border-box; padding: 10px 12px 16px;
  background: var(--material-sidepane, var(--material-background, Canvas)); container-type: inline-size; }
.wv-pp-root[data-wv-pp-pane-collapsed="true"] > .wv-pp-pane { display: none; }
.wv-pp-pane .wv-pp-head { flex-wrap: wrap; align-items: center; gap: 6px 8px; }
.wv-pp-pane .wv-pp-name { font-size: 1.15em; }
.wv-pp-pane .wv-pp-actions { margin-inline-start: 0; flex: 1 1 100%; }
.wv-pp-pane .wv-pp-sec { margin-top: 10px; }
.wv-pp-pane .wv-pp-sectitle { font-size: 0.92em; margin-bottom: 3px; padding-bottom: 0; color: var(--fill-secondary, GrayText); border-bottom: none; }
/* The labels' column at most 40 % of the pane, a long label wrapping ("PhD institution"), so the values keep the
   rest at the pane's 200-px floor too (all the facts since 2026-11-27); the values wrap anywhere already. */
.wv-pp-pane .wv-pp-facts { row-gap: 1px; column-gap: 10px; grid-template-columns: fit-content(40%) minmax(0, 1fr); }
.wv-pp-pane .wv-pp-flabel { padding-top: 0; overflow-wrap: anywhere; }
.wv-pp-pane .wv-pp-fvals { gap: 0; }
.wv-pp-pane .wv-pp-val { padding: 0; background: transparent; border: none; border-radius: 0; }
.wv-pp-paneids { display: flex; flex-wrap: wrap; gap: 2px 6px; margin-top: 8px; font-size: 0.92em; }
.wv-pp-paneids > .wv-pp-evlink { margin-inline-start: 0; }
.wv-pp-pane .wv-pp-more { margin-top: 2px; }
/* What your libraries hold of them (_wvPeoplePaneWorksSec). Contained: no line of it sets the pane's width (the
   pane's 200-px floor). The header's parts wrap between them, each after a "·". */
.wv-pp-pane [data-wv-pp-libitems] { contain: inline-size; }
.wv-pp-wkhead { display: flex; flex-wrap: wrap; align-items: baseline; margin-bottom: 4px; }
.wv-pp-wkhead > span + span::before { content: "·"; margin-inline: 5px; color: var(--fill-secondary, GrayText); font-weight: normal; }
.wv-pp-wkn { font-weight: 600; }
.wv-pp-wkspan, .wv-pp-wkcount, .wv-pp-cocount, .wv-pp-wkyear, .wv-pp-wkaxis { font-variant-numeric: tabular-nums; }
.wv-pp-wksplit, .wv-pp-wkcount, .wv-pp-cocount, .wv-pp-wkyear, .wv-pp-wkaxis { color: var(--fill-secondary, GrayText); }
/* The chart: Zotero's accent (one series: no legend, the section names it), a hairline baseline, a lighter bar under
   the pointer; the slots' hit areas are transparent. */
/* Its height held before it is drawn: the pane's scrollbar is then there when the chart's width is read. */
.wv-pp-wkchart { margin: 4px 0 2px; min-height: calc(${CHART_H + 2}px + 1.1em); }
.wv-pp-wkbars { display: block; }
.wv-pp-wbar { fill: var(--color-accent, AccentColor); }
.wv-pp-wkbase { fill: var(--fill-quarternary, GrayText); }
.wv-pp-whit { fill: transparent; }
.wv-pp-wkslot:hover > .wv-pp-wbar { fill-opacity: 0.75; }
.wv-pp-wkaxis { display: flex; justify-content: space-between; font-size: 0.85em; margin-top: 1px; }
.wv-pp-wksub { font-size: 0.92em; color: var(--fill-secondary, GrayText); margin: 10px 0 3px; }
/* The co-authors: the look of the pane's tag chips (people-tags.ts .wv-pp-tagchip); a researcher's with their avatar. */
.wv-pp-cochips { display: flex; flex-wrap: wrap; gap: 4px; }
.wv-pp-cochip { display: inline-flex; align-items: center; gap: 4px; padding: 1px 6px; border-radius: 10px; font-size: 0.92em; max-width: 100%;
  min-width: 0; box-sizing: border-box; background: var(--fill-quinary); }
.wv-pp-cochip[role="link"] { cursor: pointer; }
.wv-pp-cochip[role="link"]:hover { background: var(--fill-quarternary); }
.wv-pp-cochip > .wv-pp-avatar { width: 1.8em; height: 1.8em; font-size: 0.75em; margin-inline-start: -4px; }
.wv-pp-coname { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
/* Venues, collections, the latest works: one line each, cut with an ellipsis; a count or a badge at the end. */
.wv-pp-wkrow, .wv-pp-wklatest { display: flex; align-items: baseline; gap: 6px; min-width: 0; padding: 1px 0; }
.wv-pp-wkname, .wv-pp-wktitle { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wv-pp-wkcount, .wv-pp-wkyear, .wv-pp-wkdup { flex: none; }
.wv-pp-wkrow[role="link"] > .wv-pp-wkname, .wv-pp-wklatest > .wv-pp-wktitle { color: var(--wv-link-http, LinkText); cursor: pointer; }
.wv-pp-wkrow[role="link"]:hover > .wv-pp-wkname, .wv-pp-wklatest:hover > .wv-pp-wktitle { text-decoration: underline; }
.wv-pp-wkyear:not(:empty)::after { content: " ·"; }
.wv-pp-wkdup { font-size: 0.85em; padding: 0 4px; border-radius: 6px; background: var(--fill-quinary); color: var(--fill-secondary, GrayText); }
.wv-pp-wkall { margin-top: 10px; }
.wv-pp-pane-hint, .wv-pp-pane-count { color: var(--fill-secondary, GrayText); padding: 24px 4px 8px; text-align: center; }
.wv-pp-pane-count { color: var(--fill-primary, CanvasText); font-weight: 600; }
.wv-pp-pane-bulk { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; }
`;

class _PeoplePaneMixin {
    [k: string]: any;

    _wvPeoplePanePrefs(): WvPpPanePrefs {
        try { return wvPpPaneParse(String(Zotero.Prefs.get(PREF_PANE) || "{}")); } catch (e) { return { w: null, c: false, s: false }; }
    }

    /** `o` kept; what it does not say (the left pane's state, for the right
     *  pane's callers) stays as stored. */
    _wvPeoplePaneSave(o: { w: number | null; c: boolean; s?: boolean }) {
        const s = typeof o.s === "boolean" ? o.s : this._wvPeoplePanePrefs().s;
        try { Zotero.Prefs.set(PREF_PANE, JSON.stringify(wvPpPaneStore({ w: o.w, c: o.c, s }))); } catch (e) {}
    }

    /** The two panes' collapsed states in `win` (its view's paneSt), seeded
     *  from the pref the first time. Per window, as the plan's row J asked
     *  ("state kept per window") and as the design skill's 3.4: until review
     *  2026-12-02 the toggles read and flipped the one pref, so a second
     *  window kept showing the other state and its first click on a toggle
     *  only wrote the state it already showed. The pref stays the default
     *  for the next tab or window (_wvPeoplePaneKeep). The width stays one
     *  pref, as Zotero keeps one item-pane width. */
    _wvPeoplePaneState(win: Window): { c: boolean; s: boolean } {
        const v: { paneSt?: { c: boolean; s: boolean } | null } | null = this._wvPeopleViewOf(win);
        if (v && v.paneSt) return v.paneSt;
        const pr = this._wvPeoplePanePrefs();
        const st = { c: pr.c, s: pr.s };
        if (v) v.paneSt = st;
        return st;
    }

    /** `win`'s states changed (`c`, `s` as given): in its view, and in the
     *  pref as the default for the next tab or window. */
    _wvPeoplePaneKeep(win: Window, o: { c?: boolean; s?: boolean; w?: number | null }) {
        const st = this._wvPeoplePaneState(win);
        if (typeof o.c === "boolean") st.c = o.c;
        if (typeof o.s === "boolean") st.s = o.s;
        const pr = this._wvPeoplePanePrefs();
        this._wvPeoplePaneSave({ w: o.w !== undefined ? o.w : pr.w, c: st.c, s: st.s });
    }

    /** One of the tab's two pane toggles (WV_PP_PANE_CSS): `side` the left
     *  pane's, `pane` the details pane's. Its tooltip: Zotero's message "Toggle
     *  Item Pane" at the right (zotero.ftl toggle-item-pane, in Zotero's
     *  language) -- Zotero uses it in library tabs only, "Toggle Context Pane"
     *  elsewhere (WV_PP_PANE_CSS) --, Weavero's at the left, as the library's
     *  Toggle Collections Pane. */
    _wvPeoplePaneToggleBtn(win: Window, which: "side" | "pane"): XULElement {
        const b = win.document.createXULElement("toolbarbutton") as XULElement;
        b.className = "zotero-tb-button wv-pp-tb-toggle wv-pp-tb-toggle-" + which;
        // In the Tab order, as Zotero's own toggle-pane button (elements/
        // itemPaneSidenav.js, tabindex="0"): the "›" it replaced was an HTML
        // button Tab reached, and with the left pane collapsed nothing else
        // brings it back from the keyboard (review 2026-12-02).
        b.setAttribute("tabindex", "0");
        b.setAttribute("data-wv-pp-act", which + "-toggle");
        const pr = this._wvPeoplePaneState(win);
        const collapsed = which === "side" ? pr.s : pr.c;
        let tip = which === "side" ? wvStr("weavero-people-side-toggle", null, null) : wvStr("toggle-item-pane", null, "tooltiptext");
        // A Zotero without that message: Weavero's own words for the details pane.
        if (which === "pane" && (!tip || tip === "toggle-item-pane")) tip = wvStr("weavero-people-pane-toggle", { state: collapsed ? "closed" : "open" }, null);
        b.setAttribute("tooltiptext", tip);
        b.setAttribute("aria-label", tip);
        b.setAttribute("aria-expanded", collapsed ? "false" : "true");
        b.addEventListener("command", () => {
            const lp = live();
            if (!lp) return;
            if (which === "side") lp._wvPeopleSideToggle(win);
            else lp._wvPeoplePaneToggle(win);
        });
        // Enter or Space with the focus on it: the same, and the focus on the
        // toggle drawn in its place (the tab is drawn again, this one goes).
        b.addEventListener("keydown", (e: KeyboardEvent) => {
            if (e.key !== "Enter" && e.key !== " ") return;
            if (wvAccelAny(e) || e.altKey || e.repeat) return;
            e.preventDefault();
            const lp = live();
            if (!lp) return;
            if (which === "side") lp._wvPeopleSideToggle(win);
            else lp._wvPeoplePaneToggle(win);
            const r: Element | null = lp._wvPeopleRootOf(win);
            const nb: HTMLElement | null = r ? r.querySelector("[data-wv-pp-act='" + which + "-toggle']") : null;
            if (nb) { try { nb.focus(); } catch (er) {} }
        });
        return b;
    }

    /** The left pane's toggle put where it is reachable (people.ts
     *  _wvPeopleTabRender, once the tab is drawn): first in the left pane's
     *  toolbar; while that pane is collapsed, at the start of the centre's first
     *  row -- the table's toolbar, else a page's or a screen's header -- as the
     *  library's goes to the items toolbar. The margins are written on the
     *  button: Zotero 11 gives the buttons of a .zotero-items-toolbar its
     *  own, by a rule no class of ours out-ranks. The button stays 8 px from
     *  the tab's start in every place, as the library's toggle does not move
     *  (pane.ts "Match the open-state offset"; review 2026-12-02: it shifted
     *  4 px under the pointer at each click, 10 px more with a page open):
     *  the left toolbar's 8-px padding; in the table's toolbar its row's
     *  -4 px (people-table.ts .wv-pp-tabletb) taken back; in a header the
     *  centre's 18-px padding (people.ts .wv-pp-main) less 10. */
    _wvPeopleSideTogglePlace(win: Window, root: Element) {
        const collapsed = this._wvPeoplePaneState(win).s;
        if (collapsed) root.setAttribute("data-wv-pp-side-collapsed", "true");
        else root.removeAttribute("data-wv-pp-side-collapsed");
        const row = collapsed ? root.querySelector(":scope > .wv-pp-main > .wv-pp-tb > .wv-pp-tbrow") : null;
        const home = collapsed
            ? row || root.querySelector(":scope > .wv-pp-main > .wv-pp-head") || root.querySelector(":scope > .wv-pp-main")
            : root.querySelector(":scope > .wv-pp-side > .wv-pp-tb > .wv-pp-tbrow");
        if (!home) return;
        const b = this._wvPeoplePaneToggleBtn(win, "side");
        b.style.marginInlineStart = !collapsed ? "0px" : row ? "4px" : "-10px";
        b.style.marginInlineEnd = collapsed ? "4px" : "8px";
        home.insertBefore(b, home.firstChild);
    }

    /** The left pane collapsed (`collapsed` true), opened (false) or the other
     *  way (omitted), in `win`; kept as the next default; the tab drawn again. */
    _wvPeopleSideToggle(win: Window, collapsed?: boolean) {
        const st = this._wvPeoplePaneState(win);
        this._wvPeoplePaneKeep(win, { s: typeof collapsed === "boolean" ? collapsed : !st.s });
        this._wvPeopleTabRender(win);
    }

    /** The splitter and the pane, at the end of the tab's root (people.ts
     *  _wvPeopleTabRender, the table's views only). */
    _wvPeopleRenderPaneBox(win: any, root: any, v: any) {
        const doc = win.document;
        const pr = this._wvPeoplePanePrefs();
        const st = this._wvPeoplePaneState(win);
        if (st.c) root.setAttribute("data-wv-pp-pane-collapsed", "true");
        else root.removeAttribute("data-wv-pp-pane-collapsed");
        const sp = wvHtmlEl(doc, "div", "wv-pp-splitter", undefined, root);
        sp.setAttribute("role", "separator");
        sp.setAttribute("aria-orientation", "vertical");
        // Collapsed: the pane's toggle at the end of the centre's toolbar, the
        // tab's top corner then (open: in the pane, _wvPeoplePaneFill). Its
        // end margin takes back the toolbar's 8-px padding: the button's end
        // is then the centre's, 7 px from the tab's end (the splitter's 6 px
        // and its 1-px border) -- where it is in the open pane
        // (WV_PP_PANE_CSS .wv-pp-panetg). Review 2026-12-02: 15 px against 4,
        // the button jumped 11 px under the pointer at each click. Not
        // further: the centre scrolls, a button past its edge would give it a
        // sideways scroll.
        if (st.c) {
            const row = root.querySelector(":scope > .wv-pp-main > .wv-pp-tb > .wv-pp-tbrow");
            if (row) {
                const b = this._wvPeoplePaneToggleBtn(win, "pane");
                b.style.marginInlineStart = "4px";
                b.style.marginInlineEnd = "-8px";
                row.appendChild(b);
            }
        }
        const pane = wvHtmlEl(doc, "div", "wv-pp-pane", undefined, root);
        if (pr.w) pane.style.flex = "0 0 " + pr.w + "px";
        this._wvPeoplePaneWire(win, root, sp, pane);
        this._wvPeoplePaneFill(win);
    }

    /** The splitter's drag: the pane's width follows the pointer (between its
     *  floor and 60 % of the tab); dropped under PANE_COLLAPSE it collapses; a
     *  drag on a collapsed pane opens it. Kept at the release. A double-click
     *  collapses or opens it. */
    _wvPeoplePaneWire(win: any, root: any, sp: any, pane: any) {
        let drag: { id: number; w: number } | null = null;
        const widthAt = (x: number) => {
            const r = root.getBoundingClientRect();
            return Math.round(r.right - x);
        };
        sp.addEventListener("pointerdown", (e: any) => {
            if (e.button !== 0) return;
            try { sp.setPointerCapture(e.pointerId); } catch (er) {}
            drag = { id: e.pointerId, w: widthAt(e.clientX) };
            sp.setAttribute("data-wv-pp-drag", "true");
            e.preventDefault();
        });
        sp.addEventListener("pointermove", (e: any) => {
            if (!drag || e.pointerId !== drag.id) return;
            const max = Math.max(PANE_MIN, root.getBoundingClientRect().width * 0.6);
            const w = widthAt(e.clientX);
            drag.w = w;
            if (w < PANE_COLLAPSE) return;
            if (root.getAttribute("data-wv-pp-pane-collapsed") === "true") root.removeAttribute("data-wv-pp-pane-collapsed");
            pane.style.flex = "0 0 " + Math.min(max, Math.max(PANE_MIN, w)) + "px";
        });
        const end = (e: any) => {
            if (!drag || e.pointerId !== drag.id) return;
            const w = drag.w;
            drag = null;
            sp.removeAttribute("data-wv-pp-drag");
            try { sp.releasePointerCapture(e.pointerId); } catch (er) {}
            const lp: any = live();
            if (!lp) return;
            const max = Math.max(PANE_MIN, root.getBoundingClientRect().width * 0.6);
            if (w < PANE_COLLAPSE) { lp._wvPeoplePaneToggle(win, true); return; }
            lp._wvPeoplePaneKeep(win, { w: Math.min(max, Math.max(PANE_MIN, w)), c: false });
            // Dragged open from collapsed: the toggle goes back into the pane.
            if (lp._wvPeoplePaneToggleAt(win) !== "pane") lp._wvPeopleTabRender(win);
        };
        sp.addEventListener("pointerup", end);
        sp.addEventListener("pointercancel", end);
        sp.addEventListener("dblclick", () => { const lp: any = live(); if (lp) lp._wvPeoplePaneToggle(win); });
    }

    /** Where the details pane's toggle is now: in the pane ("pane"), in the
     *  centre's toolbar ("toolbar"), or nowhere (no table on screen). */
    _wvPeoplePaneToggleAt(win: Window): "pane" | "toolbar" | null {
        const r: Element | null = this._wvPeopleRootOf(win);
        const b = r ? r.querySelector("[data-wv-pp-act='pane-toggle']") : null;
        if (!b) return null;
        return b.closest(".wv-pp-pane") ? "pane" : "toolbar";
    }

    /** The pane collapsed (`collapsed` true), opened (false) or the other way
     *  (omitted); kept; the tab drawn again. */
    _wvPeoplePaneToggle(win: Window, collapsed?: boolean) {
        const st = this._wvPeoplePaneState(win);
        this._wvPeoplePaneKeep(win, { c: typeof collapsed === "boolean" ? collapsed : !st.c });
        this._wvPeopleTabRender(win);
    }

    /** The pane's content, as the view and the table say: several checked, one
     *  researcher, or none. */
    _wvPeoplePaneFill(win: any) {
        try {
            const r = this._wvPeopleRootOf(win);
            const pane = r && r.querySelector(".wv-pp-pane");
            const v = this._wvPeopleViewOf(win);
            if (!pane || !v) return;
            const doc = win.document;
            // An item's card open on one of the links about to go: a removed link
            // sends no mouseleave, the card would stay (people.ts _wvPeopleLinkTip).
            this._wvPeopleWorkCardHide(win, true);
            // The works chart's width watch goes with the chart (_wvPeoplePaneChart).
            if (v.paneRO) { try { v.paneRO.disconnect(); } catch (e) {} v.paneRO = null; }
            v.paneDraw = null;
            pane.textContent = "";
            wvCaretOff(win);
            pane.removeAttribute("data-wv-pp-person");
            // The pane's toggle, at its top corner while it is open (WV_PP_PANE_CSS).
            if (!this._wvPeoplePaneState(win).c) wvHtmlEl(doc, "div", "wv-pp-panetg", undefined, pane).appendChild(this._wvPeoplePaneToggleBtn(win, "pane"));
            const checked: Set<string> = v.checked || new Set();
            if (checked.size > 1) {
                pane.setAttribute("data-wv-pp-pane", "many");
                wvHtmlEl(doc, "div", "wv-pp-pane-count", wvStr("weavero-people-pane-count", { count: checked.size }, null), pane);
                const bulk = wvHtmlEl(doc, "div", "wv-pp-pane-bulk", undefined, pane);
                this._wvPeopleBulkButtons(win, bulk, v);
                return;
            }
            const id = checked.size === 1 ? Array.from(checked)[0] : v.paneSel;
            const rec: WvPpRecord | null = id ? this._wvPeopleGetRec(id) : null;
            if (!rec) {
                pane.setAttribute("data-wv-pp-pane", "none");
                wvHtmlEl(doc, "div", "wv-pp-pane-hint", wvStr("weavero-people-pane-none", null, null), pane);
                return;
            }
            pane.setAttribute("data-wv-pp-pane", "person");
            pane.setAttribute("data-wv-pp-person", rec.id);
            this._wvPeoplePaneRecord(win, pane, rec, v);
            // The works chart last, at the width the filled pane leaves it (_wvPeoplePaneChart).
            const draw = v.paneDraw;
            v.paneDraw = null;
            if (draw) draw();
        }
        catch (e) { Zotero.debug("[Weavero] people pane err: " + e); }
    }

    /** What "N more" has opened for the researcher `id` in the pane; started
     *  again for another researcher. */
    _wvPeoplePaneMoreOf(v: { paneMore?: WvPpPaneMore | null }, id: string): WvPpPaneMore {
        if (!v.paneMore || v.paneMore.id !== id) v.paneMore = { id, links: [] };
        return v.paneMore;
    }

    /** "N more" pressed in the pane: every name of that kind of link (`what`:
     *  its fact), drawn in place -- the pane filled again where it was
     *  scrolled, the focus on the first row that came (the button it was on
     *  is gone). */
    _wvPeoplePaneMore(win: Window, id: string, what: string) {
        try {
            const v = this._wvPeopleViewOf(win);
            const r = this._wvPeopleRootOf(win);
            const pane: HTMLElement | null = r ? r.querySelector(".wv-pp-pane") : null;
            if (!v || !pane || pane.getAttribute("data-wv-pp-person") !== id) return;
            const pm = this._wvPeoplePaneMoreOf(v, id);
            const sel = "[data-wv-pp-fact='" + what + "'] > .wv-pp-val";
            const rows = (): HTMLElement[] => Array.from(pane.querySelectorAll<HTMLElement>(sel));
            const before = rows().length;
            if (!pm.links.includes(what)) pm.links.push(what);
            const top = pane.scrollTop;
            this._wvPeoplePaneFill(win);
            pane.scrollTop = top;
            const first = rows()[before];
            const el = first ? first.querySelector<HTMLElement>(".wv-pp-vtext") || first : first;
            if (el) {
                if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
                try { el.focus({ preventScroll: true }); } catch (e) {}
            }
        }
        catch (e) { Zotero.debug("[Weavero] people pane more err: " + (e instanceof Error ? e.message : "")); }
    }

    /** One researcher in the pane: the page's view mode, narrow. */
    _wvPeoplePaneRecord(win: any, pane: any, rec: WvPpRecord, v: any) {
        const doc = win.document;
        const P: any = this;
        const head = wvHtmlEl(doc, "div", "wv-pp-head", undefined, pane);
        const av = wvHtmlEl(doc, "span", "wv-pp-avatar wv-pp-havatar", wvPpInitials(rec.last, rec.first), head);
        av.setAttribute("aria-hidden", "true");
        av.style.setProperty("--wv-pp-hue", String(this._wvPeopleHue(rec.last + " " + rec.first)));
        wvHtmlEl(doc, "span", "wv-pp-name", wvPpNameAs(rec, this._wvPeopleNameOrder("title")) || rec.last, head);
        const sub = [wvPpShown(rec, "position")[0], wvPpShown(rec, "institution")[0]].filter(Boolean).map((s: any) => String(s.value || "")).filter(Boolean);
        if (sub.length) wvHtmlEl(doc, "div", "wv-pp-hsub", sub.join(" · "), pane);
        // The page's header icons, and Open.
        const acts = wvHtmlEl(doc, "div", "wv-pp-actions", undefined, pane);
        const busy = !!(P._wvPeopleBusy && P._wvPeopleBusy.has(rec.id));
        this._wvPeopleHeadIcons(win, acts, rec, busy, () => { const lp: any = live(); if (lp) lp._wvPeopleTableOpen(win, rec.id, true); });
        const open = wvHtmlEl(doc, "button", "wv-pp-btn", wvStr("weavero-people-pane-open", null, null), acts);
        open.setAttribute("type", "button");
        open.setAttribute("data-wv-pp-act", "pane-open");
        open.addEventListener("click", () => { const lp: any = live(); if (lp) lp._wvPeopleTableOpen(win, rec.id, false); });
        // The identifiers, one line of small links.
        const ids = wvHtmlEl(doc, "div", "wv-pp-paneids", undefined, pane);
        ids.setAttribute("data-wv-pp-ids", "true");
        for (const k of WV_PP_ID_KEYS) {
            const s = wvPpShown(rec, k)[0];
            if (!s) continue;
            const url = this._wvPeopleIdWeb(k, String(s.value));
            const a = wvHtmlEl(doc, "span", "wv-pp-evlink", WV_PP_SOURCES[k as WvPpSource] ? WV_PP_SOURCES[k as WvPpSource].name : k, ids);
            a.setAttribute("data-wv-pp-id", k);
            this._wvPeopleLinkTip(a, url, url ? undefined : { text: String(s.value) });
            if (url) {
                a.setAttribute("role", "link");
                a.setAttribute("tabindex", "0");
                a.setAttribute("data-wv-url", url);
                a.addEventListener("click", () => { const lp: any = live(); if (lp) lp._launchURL(url); });
            }
        }
        if (!ids.firstChild) ids.remove();
        // Where the sources disagree, first (MJT 2026-12-02: "I do not see
        // immediately where are the disagreements"): each fact of the "Sources
        // disagree" rule with the page's own conflict mark, then every value at
        // stake with its sources -- the table's Disagreement text, spread out.
        // (`dfact` / `dlabel`: not the Facts section's attributes, which name
        // the values shown.)
        const conflicts = wvPpConflicts(rec);
        if (conflicts.length) {
            const words: WvPpConflictWords = this._wvPeopleDisagreeWords();
            const sec = wvHtmlEl(doc, "div", "wv-pp-sec", undefined, pane);
            sec.setAttribute("data-wv-pp-sec", "disagree");
            wvHtmlEl(doc, "div", "wv-pp-sectitle", wvStr("weavero-people-nav", { view: "conflict" }, null), sec);
            const dg = wvHtmlEl(doc, "div", "wv-pp-facts", undefined, sec);
            // One value's sources apart as in the Disagreement column (wvPpConflictText): the
            // language's own separator, never an ASCII ", " (merge review 2026-12-04).
            const srcSep = words.sep ? words.sep.sources : ", ";
            for (const c of conflicts) {
                const lab = wvHtmlEl(doc, "div", "wv-pp-flabel", words.fact(c.fact), dg);
                lab.setAttribute("data-wv-pp-dlabel", c.fact);
                const vals = wvHtmlEl(doc, "div", "wv-pp-fvals", undefined, dg);
                vals.setAttribute("data-wv-pp-dfact", c.fact);
                const s = wvPpShown(rec, c.fact)[0];
                if (s) {
                    const mark = wvHtmlEl(doc, "span", "wv-pp-conflict", wvStr(s.isNew ? "weavero-people-conflict-new" : "weavero-people-conflict", { count: s.values }, null), vals);
                    mark.setAttribute("data-wv-pp-conflict", s.isNew ? "new" : "values");
                }
                for (const x of c.values) {
                    const row = wvHtmlEl(doc, "div", "wv-pp-val", undefined, vals);
                    row.setAttribute("data-value", x.value);
                    wvHtmlEl(doc, "span", "wv-pp-vtext", words.one(words.value ? words.value(c.fact, x.value) : x.value, x.sources.map((src) => words.source(src)).join(srcSep), x.isNew), row);
                }
            }
        }
        // The facts and the links: the page's view-mode renderer (people.ts).
        const view = Object.assign({}, v, { pageEdit: false, editing: null, evForm: null });
        const facts = wvHtmlEl(doc, "div", "wv-pp-sec", undefined, pane);
        facts.setAttribute("data-wv-pp-sec", "facts");
        const fg = wvHtmlEl(doc, "div", "wv-pp-facts", undefined, facts);
        // Every fact of the page's Facts section, as its view mode: none without a value.
        for (const f of WV_PP_FACTS_SHOWN) this._wvPeopleRenderFact(win, fg, rec, view, f);
        if (!fg.firstChild) facts.remove();
        // The Tags section, always: Zotero's own, as in the item pane (people-tags.ts).
        this._wvPeoplePaneTags(win, pane, rec);
        const links = wvHtmlEl(doc, "div", "wv-pp-sec", undefined, pane);
        links.setAttribute("data-wv-pp-sec", "links");
        wvHtmlEl(doc, "div", "wv-pp-sectitle", wvStr("weavero-people-sec-links", null, null), links);
        const lg = wvHtmlEl(doc, "div", "wv-pp-facts", undefined, links);
        const pm = this._wvPeoplePaneMoreOf(v, rec.id);
        const more = (what: string) => () => { const lp = live(); if (lp) lp._wvPeoplePaneMore(win, rec.id, what); };
        for (const f of WV_PP_LINKS) this._wvPeopleRenderFact(win, lg, rec, view, f, pm.links.includes(f) ? undefined : { limit: LINKS_CAP, onMore: more(f) });
        if (!lg.firstChild) links.remove();
        // What your libraries hold of them.
        this._wvPeoplePaneWorksSec(win, pane, rec, v);
        if (rec.from) {
            const f = wvHtmlEl(doc, "div", "wv-pp-sub", wvStr("weavero-people-added-from", { title: rec.from.title || rec.from.key }, null), pane);
            f.setAttribute("data-wv-pp-from", rec.from.key);
        }
    }

    /** The researcher's items in your libraries, folded and ranked
     *  (lib/people-works.ts wvPwSummarize): read from the items the library
     *  index gives them (wvPpLibStatOf, their authored items), remembered per
     *  researcher until the index is read again or their name changes
     *  (people.ts drops the memo with the index). Null before the index's
     *  first read, and while a library holding some of their items has not
     *  loaded them yet (_wvPeoplePaneWorksPending: never read one, wait for
     *  it). A copy that cannot be read (a library whose load failed) leaves
     *  the result unremembered, read again at the next draw. Read-only. */
    _wvPeoplePaneWorks(rec: WvPpRecord): WvPwSummary | null {
        const P = this;
        const cur: { ix: WvPpLibIndex; ver: number } | null = P._wvPpLibIx;
        if (!cur) return null;
        const forms = wvPpNameForms(rec);
        const sig = cur.ver + "|" + rec.last + "|" + rec.first + "|" + forms.join("\u0001") + "|" + wvPpRejectedForms(rec).join("\u0001");
        let memo: Map<string, { sig: string; sum: WvPwSummary }> | null = P._wvPpWorksMemo;
        if (!memo) { memo = new Map(); P._wvPpWorksMemo = memo; }
        const m = memo.get(rec.id);
        if (m && m.sig === sig) return m.sum;
        const ids: number[] = wvPpLibStatOf(rec, cur.ix).items || [];
        if (this._wvPeoplePaneWorksPending(rec).length) return null;
        let userLib = -1, authorType = -1;
        try { userLib = Number(Zotero.Libraries.userLibraryID); } catch (e) {}
        try { authorType = Number(Zotero.CreatorTypes.getID("author")); } catch (e) {}
        const primary = new Map<number, number>();
        const primaryOf = (t: number): number => {
            let p = primary.get(t);
            if (p === undefined) {
                p = -1;
                try { const x = Zotero.CreatorTypes.getPrimaryIDForType(t); if (typeof x === "number") p = x; } catch (e) {}
                primary.set(t, p);
            }
            return p;
        };
        const items: WvPwItem[] = [];
        let complete = true;
        for (const id of ids) {
            try {
                const it: WvZItem | null = Zotero.Items.get(id) || null;
                if (!it) { complete = false; continue; }
                if (!it.isRegularItem()) continue;
                // `mapped`: a base field read as the item type's own (item.js getField's
                // includeBaseMapped): a conference paper's proceedingsTitle is its
                // publicationTitle, a thesis's university or a preprint's repository its
                // publisher (schema.json); a book section's bookTitle its publicationTitle.
                const field = (f: string, mapped?: boolean): string => { try { return String(it.getField(f, false, !!mapped) || "").trim(); } catch (e) { return ""; } };
                let sql = "";
                try { sql = String(Zotero.Date.multipartToSQL(it.getField("date", true, true)) || ""); } catch (e) {}
                const y = parseInt(sql.slice(0, 4), 10);
                const year = y > 0 ? y : null;
                let doi = field("DOI");
                if (!doi) { const dm = /^\s*DOI:\s*(\S+)/im.exec(field("extra")); if (dm) doi = dm[1]; }
                const t = Number(it.itemTypeID);
                let type = "";
                try { type = String(Zotero.ItemTypes.getName(t) || ""); } catch (e) {}
                const authors = (it.getCreators() || [])
                    .filter((c) => c.creatorTypeID === authorType || c.creatorTypeID === primaryOf(t))
                    .map((c) => ({ last: String(c.lastName || ""), first: String(c.firstName || "") }));
                items.push({
                    id: Number(it.id), lib: Number(it.libraryID), mine: Number(it.libraryID) === userLib, type,
                    title: String(it.getDisplayTitle() || ""), year, date: year ? sql.slice(0, 10) : "", doi,
                    venue: field("publicationTitle", true) || field("publisher", true),
                    authors, collections: (it.getCollections() || []).map(Number),
                });
            }
            catch (e) { complete = false; }
        }
        const self = [{ last: rec.last, first: rec.first }, ...forms.map(wvPpSplitName)];
        const sum = wvPwSummarize(items, self);
        if (complete) memo.set(rec.id, { sig, sum });
        return sum;
    }

    /** The libraries holding some of `rec`'s items whose items Zotero has not
     *  loaded yet. A group library's items are loaded when the library is
     *  first shown or synced: until then `Zotero.Items.get` throws for them
     *  (dataObjects.js get, UnloadedDataException), and Zotero's own code waits
     *  with `library.waitForDataLoad('item')` first (libraryView.js,
     *  contextPane.js, notes.js). Read from Zotero's id map, which knows every
     *  item from the start (getLibraryAndKeyFromID). A library whose load
     *  failed is left out (its items are skipped, the result not remembered).
     *  Review 2026-12-02: the pane drew a partial summary with no sign of it. */
    _wvPeoplePaneWorksPending(rec: WvPpRecord): number[] {
        const cur: { ix: WvPpLibIndex; ver: number } | null = this._wvPpLibIx;
        if (!cur) return [];
        const ids: number[] = wvPpLibStatOf(rec, cur.ix).items || [];
        const libs = new Set<number>();
        for (const id of ids) {
            try { const lk = Zotero.Items.getLibraryAndKeyFromID(id); if (lk) libs.add(Number(lk.libraryID)); } catch (e) {}
        }
        const failed: Set<number> | null = this._wvPpWorksLoadFailed || null;
        const out: number[] = [];
        for (const l of libs) if (!(failed && failed.has(l)) && !this._wvPpLibItemsLoaded(l)) out.push(l);
        return out;
    }

    /** Zotero has loaded library `libID`'s items (a library it does not know: yes). */
    _wvPpLibItemsLoaded(libID: number): boolean {
        try { const lib = Zotero.Libraries.get(libID); return !lib || !!lib.getDataLoaded("item"); } catch (e) { return true; }
    }

    /** Library `libID`'s items loaded: Zotero's own wait, which loads them when no load is under way (library.js). */
    _wvPpLibItemsLoad(libID: number): Promise<void> {
        // Never a synchronous throw: the caller marks a rejected load as failed (no fill loop).
        try {
            const lib = Zotero.Libraries.get(libID);
            return lib ? Promise.resolve(lib.waitForDataLoad("item")) : Promise.resolve();
        }
        catch (e) { return Promise.reject(e instanceof Error ? e : new Error("library " + libID)); }
    }

    /** Resolves once every library holding `rec`'s items has them loaded (or
     *  its load failed: then marked, never waited for again). One load per
     *  library at a time. */
    async _wvPeoplePaneWorksReady(rec: WvPpRecord): Promise<void> {
        const libs = this._wvPeoplePaneWorksPending(rec);
        if (!libs.length) return;
        const P = this;
        let loading: Map<number, Promise<void>> | null = P._wvPpWorksLoading;
        if (!loading) { loading = new Map(); P._wvPpWorksLoading = loading; }
        const map = loading;
        const fail = (l: number) => {
            let s: Set<number> | null = P._wvPpWorksLoadFailed;
            if (!s) { s = new Set(); P._wvPpWorksLoadFailed = s; }
            s.add(l);
        };
        try {
            await Promise.all(libs.map((l): Promise<void> => {
                const had = map.get(l);
                if (had !== undefined) return had;
                const p: Promise<void> = this._wvPpLibItemsLoad(l)
                    .catch((e: unknown) => { Zotero.debug("[Weavero] people pane: library " + l + " not loaded: " + (e instanceof Error ? e.message : "")); fail(l); })
                    .then(() => { map.delete(l); if (!this._wvPpLibItemsLoaded(l)) fail(l); });
                map.set(l, p);
                return p;
            }));
        }
        finally {
            // Whatever happened, a library still not loaded is marked: the pane's
            // fill after this wait never starts the same wait again.
            for (const l of libs) if (!map.has(l) && !this._wvPpLibItemsLoaded(l)) fail(l);
        }
    }

    /** The pane of `win` filled again once `id`'s items are loaded, if it
     *  still shows that researcher (where it was scrolled). One wait per
     *  window and researcher. */
    _wvPeoplePaneWorksWait(win: Window, id: string) {
        const v = this._wvPeopleViewOf(win);
        const rec: WvPpRecord | null = this._wvPeopleGetRec(id);
        if (!v || !rec || v.paneWkWait === id) return;
        v.paneWkWait = id;
        void this._wvPeoplePaneWorksReady(rec).catch(() => {}).then(() => {
            try {
                if (v.paneWkWait === id) v.paneWkWait = null;
                const lp = live();
                if (!lp || win.closed) return;
                const r = lp._wvPeopleRootOf(win);
                const pane: HTMLElement | null = r ? r.querySelector(".wv-pp-pane") : null;
                if (!pane || pane.getAttribute("data-wv-pp-person") !== id) return;
                const top = pane.scrollTop;
                lp._wvPeoplePaneFill(win);
                pane.scrollTop = top;
            }
            catch (e) { Zotero.debug("[Weavero] people pane works wait err: " + (e instanceof Error ? e.message : "")); }
        });
    }

    /** The pane's part on what your libraries hold of `rec` (the file's
     *  header): the section's title (how many items), then -- each only when
     *  there is something to show -- the works, their span and where they
     *  are; the chart; the co-authors; the venues and collections; the latest
     *  works; Show All in the Items List. */
    _wvPeoplePaneWorksSec(win: Window, pane: HTMLElement, rec: WvPpRecord, v: { paneRO?: { disconnect(): void } | null }) {
        const doc = win.document;
        const lib = wvHtmlEl(doc, "div", "wv-pp-sec", undefined, pane);
        lib.setAttribute("data-wv-pp-libitems", "true");
        const stats = this._wvPeopleLibStats();
        const st = stats && stats.get(rec.id);
        wvHtmlEl(doc, "div", "wv-pp-sectitle", wvStr("weavero-people-dupe-items", { count: st ? st.n : 0 }, null), lib);
        if (!st || !st.n) return;
        // A library's items not loaded yet: "Loading…", the pane filled again once they are.
        if (this._wvPeoplePaneWorksPending(rec).length) {
            const wait = wvHtmlEl(doc, "div", "wv-pp-muted", wvStr("weavero-common-loading", null, null), lib);
            wait.setAttribute("data-wv-pp-wk", "loading");
            this._wvPeoplePaneWorksWait(win, rec.id);
            return;
        }
        const sum: WvPwSummary | null = this._wvPeoplePaneWorks(rec);
        if (!sum || !sum.works) return;
        // 1. How many works, their span, where they are.
        const head = wvHtmlEl(doc, "div", "wv-pp-wkhead", undefined, lib);
        head.setAttribute("data-wv-pp-wkhead", "true");
        wvHtmlEl(doc, "span", "wv-pp-wkn", wvStr("weavero-people-pane-wk-count", { count: sum.works }, null), head);
        if (sum.first != null) wvHtmlEl(doc, "span", "wv-pp-wkspan", sum.first === sum.last ? String(sum.first) : sum.first + "–" + sum.last, head);
        wvHtmlEl(doc, "span", "wv-pp-wksplit", wvStr("weavero-people-pane-wk-split", { mine: sum.mine, groups: sum.groups }, null), head);
        // 2. The works per year.
        if (sum.years.length) this._wvPeoplePaneChart(win, lib, sum, v);
        const block = (msg: string, kind: string): HTMLElement => {
            const b = wvHtmlEl(doc, "div", "wv-pp-wkblock", undefined, lib);
            b.setAttribute("data-wv-pp-wk", kind);
            wvHtmlEl(doc, "div", "wv-pp-wksub", wvStr(msg, null, null), b);
            return b;
        };
        // 3. The co-authors; a researcher of the tab with their avatar, opening their page.
        if (sum.coauthors.length) {
            const chips = wvHtmlEl(doc, "div", "wv-pp-cochips", undefined, block("weavero-people-pane-wk-coauthors", "coauthors"));
            for (const c of sum.coauthors) {
                const chip = wvHtmlEl(doc, "span", "wv-pp-cochip", undefined, chips);
                chip.setAttribute("data-wv-pp-coauthor", c.last + ", " + c.first);
                // An initials-only form that fits two people ("Wang J.": Jing and Jun) names no one.
                const hits: Array<{ rec: WvPpRecord; match: string }> = c.ambiguous ? [] : this._wvPeopleFindByName(c.last, c.first).filter((h: { rec: WvPpRecord }) => h.rec.id !== rec.id);
                const who = hits.length && (hits[0].match === "exact" || hits.length === 1) ? hits[0].rec : null;
                const name = [c.first, c.last].filter(Boolean).join(" ");
                let tip = wvStr("weavero-people-pane-wk-coauthor-tip", { name, count: c.n }, null);
                if (who) {
                    const av = wvHtmlEl(doc, "span", "wv-pp-avatar", wvPpInitials(who.last, who.first), chip);
                    av.setAttribute("aria-hidden", "true");
                    av.style.setProperty("--wv-pp-hue", String(this._wvPeopleHue(who.last + " " + who.first)));
                    chip.setAttribute("role", "link");
                    chip.setAttribute("tabindex", "0");
                    chip.setAttribute("data-wv-pp-person", who.id);
                    tip += "\n" + wvStr("weavero-people-pane-wk-coauthor-open", null, null);
                    const id = who.id;
                    const go = () => { const lp = live(); if (lp) lp._wvPeopleTableOpen(win, id, false); };
                    chip.addEventListener("click", go);
                    chip.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
                }
                chip.setAttribute("title", tip);
                wvHtmlEl(doc, "span", "wv-pp-coname", c.label, chip);
                wvHtmlEl(doc, "span", "wv-pp-cocount", String(c.n), chip);
            }
        }
        // 4. Where the works sit: venues; collections (a click shows the collection in the library tab).
        if (sum.venues.length) {
            const b = block("weavero-people-pane-wk-venues", "venues");
            for (const x of sum.venues) {
                const row = wvHtmlEl(doc, "div", "wv-pp-wkrow", undefined, b);
                row.setAttribute("title", x.name);
                wvHtmlEl(doc, "span", "wv-pp-wkname", x.name, row);
                wvHtmlEl(doc, "span", "wv-pp-wkcount", String(x.n), row);
            }
        }
        const cols: Array<{ id: number; n: number; name: string; library: string }> = [];
        for (const x of sum.collections) {
            try {
                const c = Zotero.Collections.get(x.id);
                if (!c) continue;
                let library = "";
                try { library = String(Zotero.Libraries.get(c.libraryID).name || ""); } catch (e) {}
                cols.push({ id: x.id, n: x.n, name: String(c.name || ""), library });
            }
            catch (e) {}
        }
        if (cols.length) {
            const b = block("weavero-people-pane-wk-collections", "collections");
            for (const x of cols) {
                const row = wvHtmlEl(doc, "div", "wv-pp-wkrow", undefined, b);
                row.setAttribute("role", "link");
                row.setAttribute("tabindex", "0");
                row.setAttribute("data-wv-pp-coll", String(x.id));
                row.setAttribute("title", wvStr("weavero-people-pane-wk-collection-tip", { library: x.library }, null));
                wvHtmlEl(doc, "span", "wv-pp-wkname", x.name, row);
                wvHtmlEl(doc, "span", "wv-pp-wkcount", String(x.n), row);
                const go = () => { const lp = live(); if (lp) lp._wvPeoplePaneCollection(win, x.id); };
                row.addEventListener("click", go);
                row.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); go(); } });
            }
        }
        // 5. The latest works: "year · title", a link to the item (as Related draws an item's
        // title, src-ts-ui.md), its card under the pointer; "×2" for a work with two copies.
        if (sum.latest.length) {
            const b = block("weavero-people-pane-wk-latest", "latest");
            for (const w of sum.latest) {
                let it: WvZItem | null = null;
                try { it = Zotero.Items.get(w.best) || null; } catch (e) {}
                if (!it) continue;
                const libPath = it.libraryID === Zotero.Libraries.userLibraryID ? "library" : "groups/" + Zotero.Groups.getGroupIDFromLibraryID(it.libraryID);
                const url = "zotero://select/" + libPath + "/items/" + it.key;
                const row = wvHtmlEl(doc, "div", "wv-pp-wklatest", undefined, b);
                row.setAttribute("role", "link");
                row.setAttribute("tabindex", "0");
                row.setAttribute("data-wv-url", url);
                row.setAttribute("data-wv-pp-copies", String(w.ids.length));
                wvHtmlEl(doc, "span", "wv-pp-wkyear", w.year != null ? String(w.year) : "", row);
                wvHtmlEl(doc, "span", "wv-pp-wktitle", w.title, row);
                if (w.ids.length > 1) {
                    const dup = wvHtmlEl(doc, "span", "wv-pp-wkdup", "×" + w.ids.length, row);
                    // No title: the row's card names every copy and its library (a title would rise over it).
                    dup.setAttribute("aria-label", wvStr("weavero-people-pane-wk-copies", { count: w.ids.length }, null));
                }
                // The item's card, every copy of the work (people.ts _wvPeopleLinkTip).
                this._wvPeopleLinkTip(row, url, { items: w.ids });
                const go = () => { const lp = live(); if (lp) lp._launchURL(url); };
                row.addEventListener("click", go);
                row.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); go(); } });
            }
        }
        // 6. Show All in the Items List.
        const target = sum.libs[0];
        let libName = "";
        try { libName = String(Zotero.Libraries.get(target ? target.lib : Zotero.Libraries.userLibraryID).name || ""); } catch (e) {}
        const all = wvHtmlEl(doc, "button", "wv-pp-btn wv-pp-wkall", wvStr("weavero-people-pane-wk-show-all", null, null), lib);
        all.setAttribute("type", "button");
        all.setAttribute("data-wv-pp-act", "show-all");
        all.setAttribute("title", wvStr("weavero-people-pane-wk-show-all-tip", { library: libName, name: rec.last }, null));
        const id = rec.id;
        all.addEventListener("click", () => { const lp = live(); if (lp) lp._wvPeoplePaneShowAll(win, id).catch(() => {}); });
    }

    /** The works chart in `lib`, at the section's width, drawn again when the
     *  pane's width changes (its splitter, a scrollbar coming): a
     *  ResizeObserver on the chart's box, kept on the view and disconnected
     *  at the pane's next fill or once the box is gone. */
    _wvPeoplePaneChart(win: Window, lib: HTMLElement, sum: WvPwSummary, v: { paneRO?: { disconnect(): void } | null; paneDraw?: (() => void) | null }) {
        const doc = win.document;
        const host = wvHtmlEl(doc, "div", "wv-pp-wkchart", undefined, lib);
        host.setAttribute("data-wv-pp-chart", "true");
        const years = sum.years;
        const pr = this._wvPeoplePanePrefs();
        // Drawn LAST, once the pane is filled (_wvPeoplePaneFill): measured
        // here, the box was the pane's width before the rest of the content
        // brought the pane's scrollbar -- a 176-px chart in a 164-px box at
        // the 200-px floor until the observer's next frame (run pwn1,
        // 2026-12-02, Zotero 10 and 11).
        v.paneDraw = () => {
            // One read of the laid-out width (the pane's own when it is not laid out: collapsed).
            let w = Math.floor(host.clientWidth || 0);
            if (!w) w = (pr.w || PANE_W) - 24;
            wvPpWorksChartDraw(doc, host, years, w);
            const RO = (win as Window & { ResizeObserver?: typeof ResizeObserver }).ResizeObserver;
            if (!RO) return;
            const ro = new RO(() => {
                try {
                    if (!host.isConnected || !wvLivePlugin()) { ro.disconnect(); return; }
                    const nw = Math.floor(host.clientWidth || 0);
                    if (nw > 0 && String(nw) !== host.getAttribute("data-wv-pp-w")) wvPpWorksChartDraw(doc, host, years, nw);
                }
                catch (e) {}
            });
            ro.observe(host);
            v.paneRO = ro;
        };
    }

    /** A collection of the pane shown in the library tab of `win`: Weavero's
     *  Show in Library path (bookmarks.ts _bmShowInLibrary -- the library tab,
     *  Zotero's own collectionsView.selectCollection, a hidden collection
     *  revealed). */
    _wvPeoplePaneCollection(win: Window, collectionID: number): Promise<void> | null {
        try {
            const c = Zotero.Collections.get(collectionID);
            if (!c) return null;
            return this._bmShowInLibrary({ type: "collection", libraryID: c.libraryID, collectionKey: c.key }, win);
        }
        catch (e) { return null; }
    }

    /** Show All in the Items List: the library tab of `win` on the library
     *  that holds most of the researcher's items (Show in Library's path,
     *  bookmarks.ts _bmShowInLibrary), and Zotero's quick search on their last
     *  name -- the search the researchers strip reads: it then names them
     *  above the list, with Only Theirs (people-strip.ts), which keeps their
     *  items alone. Weavero has no view of an arbitrary set of items, and
     *  the Authors filter takes one spelling of a name; the quick search on
     *  the name finds every spelling. True once the search is run. */
    async _wvPeoplePaneShowAll(win: Window, id: string): Promise<boolean> {
        const rec: WvPpRecord | null = this._wvPeopleGetRec(id);
        if (!rec) return false;
        await this._wvPeoplePaneWorksReady(rec);
        if (this._wvDestroyed || !wvLivePlugin()) return false;
        const sum: WvPwSummary | null = this._wvPeoplePaneWorks(rec);
        let libID = -1;
        try { libID = sum && sum.libs.length ? sum.libs[0].lib : Number(Zotero.Libraries.userLibraryID); } catch (e) {}
        await this._bmShowInLibrary({ type: "library", libraryID: libID }, win);
        const zp = (win as Window & { ZoteroPane?: { search(): Promise<void>; libraryView?: { onCollectionSelected?: () => Promise<void> } } }).ZoteroPane;
        if (!zp) return false;
        // Zotero 11 clears the quick search in its collection-change handler
        // (elements/libraryView.js onCollectionSelected, queued through
        // Zotero.serial): waited for before the search is set, as Zotero's own
        // restore does ("Let any queued collection selection finish before
        // reapplying the filters it clears"); with the selection unchanged it
        // returns at once. A precaution from Zotero's own order: run pwn2's
        // red on Zotero 11 came from the spec (a removed API), not from here.
        const lv = zp.libraryView;
        if (lv && typeof lv.onCollectionSelected === "function") { try { await lv.onCollectionSelected(); } catch (e) {} }
        const sb: HTMLInputElement | null = wvViewEl(win.document, "zotero-tb-search");
        if (!sb) return false;
        sb.value = rec.last;
        await zp.search();
        return true;
    }
}

const _paneDescriptors = Object.getOwnPropertyDescriptors(_PeoplePaneMixin.prototype);
delete (_paneDescriptors as any).constructor;
export const peoplePaneMethods = _paneDescriptors;
