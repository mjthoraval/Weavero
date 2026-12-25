// The Researchers tab's right pane (MJT 2026-11-26, on peoplenet.14's page of
// Lostrel: "Try making a right pane, similar to the right pane of the library, but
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
//     five, each a link to the item, "×2" for a work with two copies (here
//     only, not on the full page: ppage140). Each part only when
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
import { wvMainWins } from "../lib/windows";
import { wvStr } from "../lib/l10n";
import { wvHtmlEl, wvTitleInto } from "../lib/dom";
import { wvFocusKeep } from "../lib/focus-keep";
import { wvTimeout, wvClearTimeout } from "../lib/timers";
import { wvSplitTip } from "../lib/split-handle";
import { wvSvgEl } from "../lib/svg";
import { wvAccelAny } from "../lib/keys";
import { WvPpRecord, WV_PP_FACTS_SHOWN, WV_PP_ID_KEYS, WV_PP_ID_ROWS, WV_PP_LINKS, WV_PP_SOURCES, WvPpSource, wvPpLastKey, wvPpNameAs, wvPpNameForms, wvPpIds, wvPpRejectedForms, wvPpScholarOf, wvPpShown, wvPpSplitName, wvPpFiguresDate, wvPpWorksDate, wvPpLiveLines } from "../lib/people-record";
import type { WvPpLibCur } from "./people-libcount";
import { WV_PP_PANE_MIN, WvPpPanePrefs, wvPpConflictOf, wvPpHasNotes, wvPpInitials, wvPpLibStatOf, wvPpPaneNarrow, wvPpPaneParse, wvPpPaneStore } from "../lib/people-list";
import { WV_NET_PEOPLE, WV_NET_SOURCES, WvNetSource } from "../lib/net-sources";
import { wvPpProfile } from "../lib/people-profiles";
import { wvPpNoteFormatted, wvPpNoteSetText } from "../lib/people-note";
import { wvPwCollName } from "./people-scope";
import { WV_PW_TAB_CAPS, WvPwCaps, WvPwFitList, WvPwItem, WvPwSummary, wvPwBarPath, wvPwBars, WV_PW_PLOT, wvPwFit, wvPwGrid, wvPwGridMost, wvPwListExtra, wvPwListSteps, wvPwAxisYears, wvPwSummarize } from "../lib/people-works";
import { WvRichTip, wvRichTipHead, wvRichTipKeep, wvRichTipSet } from "../lib/rich-tip";
import { WV_PP_API, WV_PP_WEB, WvPpWork, wvPpMetrics, wvPpWorkIsDoiOnly } from "../lib/people-sources";
import { WvPpWorkRowLike, wvPpMarkDraw, wvPpWorkRowOf } from "./people-ipane";
import { WV_REFS_GREEN, WV_REFS_GREY, wvRefsDrawMark } from "./refs";
import { wvOpenHow, wvOpenTip } from "../lib/open-how";
import { wvPpCacheOf } from "../lib/people-asked";
import { WvPpCut, wvPpHatch } from "../lib/people-rest";
import { wvPpCutSay } from "./people-rest";
import { wvPpWtCite } from "./people-wtable";
import { wvPpPopOf } from "./people-popwin";
import { wvPpFromTipFor, wvPpFromTipMe, wvPpFromTipOa, wvPpSubLine, wvPpTipStop } from "./people-srctip";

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
/** The block's three lists of what your libraries hold (_wvPeoplePaneWorksSec): their order, headings and "+N" words. */
type WkList = "coauthors" | "venues" | "collections";
const WK_LISTS: WkList[] = ["coauthors", "venues", "collections"];
const WK_HEAD: Record<WkList, string> = { coauthors: "weavero-people-pane-wk-coauthors", venues: "weavero-people-pane-wk-venues", collections: "weavero-people-pane-wk-collections" };
/** On the page over its Publications, whose papers are not all yours (people-scope.ts). */
const WK_HEAD_LISTED: Record<WkList, string> = { coauthors: "weavero-people-scope-coauthors", venues: "weavero-people-pane-wk-venues", collections: "weavero-people-scope-collections" };
const WK_MORE: Record<WkList, string> = { coauthors: "weavero-people-pane-wk-more-coauthors", venues: "weavero-people-pane-wk-more-venues", collections: "weavero-people-pane-wk-more-collections" };
/** The lists opened by their "+N" in each window, for the researcher shown, and where each is scrolled: another
 *  researcher starts with the short lists (as people-lineage.ts sumOpen). Not saved. */
interface WkOpen { rec: string; open: Set<WkList>; top: Partial<Record<WkList, number>>;
    /** What each list had last of the page's room (fillroom140): the rows shown, an opened one's box higher by so many px.
     *  A page drawn again starts there, so that nothing jumps. */
    shown: Partial<Record<WkList, number>>; more: Partial<Record<WkList, number>> }
const wkOpen = new WeakMap<Window, WkOpen>();
function wkOpenOf(win: Window, id: string): WkOpen {
    let st = wkOpen.get(win);
    if (!st || st.rec !== id) { st = { rec: id, open: new Set(), top: {}, shown: {}, more: {} }; wkOpen.set(win, st); }
    return st;
}
/** The page's lists as they are drawn, for the room to be shared (wvPpWkFit) and rows added or taken off. */
interface WkDrawn { kind: WkList; rec: string; sum: WvPwSummary; cap: number; n: number; more: number; open: boolean }
const wkDrawn = new WeakMap<Element, WkDrawn>();
/** Fits the lists and the chart of a page's block to its room again, once one of its lists was opened or closed. */
const wkRefit = new WeakMap<Element, () => void>();

/** `caps` with no limit on the lists opened in `win`, nor on the journals and the collections: how many of those are
 *  shown is the page's room (wvPpWkFit). */
function wkCaps(win: Window, id: string, caps: WvPwCaps): WvPwCaps {
    const out = Object.assign({}, caps);
    for (const k of wkOpenOf(win, id).open) out[k] = Infinity;
    out.venues = out.collections = Infinity;
    return out;
}
/** What the pane's "N more" buttons have opened for the researcher shown
 *  (people.ts WvPpView.paneMore). */
interface WvPpPaneMore { id: string; links: string[]; }
/** The line at the works chart's top where the tallest bar's count is written (ppage140, MJT 2026-12-20 21:53 "Peak + 2
 *  gridlines"), over the bars' area (lib/people-works.ts WV_PW_PLOT); the count's 9-px figures (CHART_FONT) sit on a
 *  baseline 1 px above the peak's top, the gridlines' labels the same. Under the bars the baseline (1 px), then the year
 *  labels: ~56 px in all at the lowest, at Zotero's default font size. */
const CHART_LBL = 10;
/** What the Data Sources page reads of a researcher's cache (people.ts _wvPeopleCacheRead). */
interface WvPpMetricsCache {
    works?: unknown[]; date?: unknown; worksDate?: unknown; raw?: { openalex?: Record<string, unknown> };
    s2?: { h?: unknown; url?: unknown; date?: unknown }; scholar?: { user?: unknown; h?: unknown; date?: unknown };
}
const CHART_FONT = 9;
/** The figures' own height at CHART_FONT (digits ~0.7 em): how far apart two gridlines, or a gridline and the peak's
 *  top, must be for their labels not to overlap (lib/people-works.ts wvPwGrid). */
const CHART_INK = 7;
/** The least room between two year labels on the chart's axis (ppage140 cut 3b, master 22:49: "at least ~8 px"). */
const AXIS_GAP = 8;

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

/** A latest work's authors and journal, short, for its one line (ppcols140 part 13): the first three authors' last
 *  names, ", …" when there are more (the Publications rows' shape, people.ts _wvPeopleWorkRow); the journal --
 *  publicationTitle and the fields Zotero maps on it (proceedings, book, website title) -- with its volume, issue
 *  and pages as the Publications rows write them ("Journal 12 (3), 45–67"), cut at the line's end when they do
 *  not fit. */
function wvPpLatestBy(it: WvZItem): { authors: string; venue: string } {
    let authors = "", venue = "";
    try {
        let primary = -1;
        try { primary = Zotero.CreatorTypes.getPrimaryIDForType(it.itemTypeID); } catch (e) {}
        const all = it.getCreators() || [];
        const main = all.filter((c) => c.creatorTypeID === primary);
        const names = (main.length ? main : all).map((c) => String(c.lastName || c.firstName || "").trim()).filter(Boolean);
        authors = names.slice(0, 3).join(", ") + (names.length > 3 ? ", …" : "");
        const f = (k: string) => { try { return String(it.getField(k, false, true) || "").trim(); } catch (e) { return ""; } };
        venue = f("publicationTitle");
        const vol = f("volume"), iss = f("issue"), pages = f("pages");
        if (venue) {
            if (vol) venue += " " + vol;
            if (iss) venue += " (" + iss + ")";
            if (pages) venue += ", " + pages;
        }
    } catch (e) {}
    return { authors, venue };
}

/** The height the works chart of the page had last in a window: held before the next one is drawn, so that a page
 *  drawn again does not jump. */
const chartPlots = new WeakMap<Window, number>();
/** The text a Notes field was given, or gave, last: another one is something typed in it. Never judged by the note itself,
 *  which changes elsewhere too (safe140: a field only looked at put its older text back over the note's newer words). */
const noteGiven = new WeakMap<Element, string>();

/** The box `host` holds the height of a chart with a bars' area of `plotH` px (with its baseline and its axis, `.wv-pp-wkaxis`: 1.25 of 0.85 em and 3 px). */
function wvPpChartHold(host: HTMLElement, plotH: number): void {
    host.setAttribute("data-wv-pp-plot", String(plotH));
    host.style.minHeight = "calc(" + (plotH + CHART_LBL + 4) + "px + 1.0625em)";
}

/** The room (px) the part above the Publications leaves free on a researcher's page under the chart's column, less what
 *  that column has `grown` past its lowest (yearhigh140, fillroom140): used up, nothing that fits at the lowest goes out of
 *  view, neither the column's lists nor what follows the two columns. Elsewhere (the details pane, which scrolls): null. */
function wvPpRoom(host: HTMLElement, grown: number): number | null {
    const part = host.closest(".wv-pp-ptop") as HTMLElement | null, track = host.closest("[data-wv-pp-track='main']") as HTMLElement | null;
    const tracks = track && track.parentElement;
    if (!part || !tracks || !part.clientHeight) return null;
    const bottom = (el: Element) => el.getBoundingClientRect().bottom;
    let pad = 0;
    try { pad = parseFloat(host.ownerDocument.defaultView!.getComputedStyle(part).paddingBottom) || 0; } catch (e) {}
    const pr = part.getBoundingClientRect();
    const view = pr.top + part.clientTop + part.clientHeight - pad;
    const at = part.scrollTop, own = bottom(track) + at - grown;
    let free = view - own;
    // The columns side by side: the chart's may grow down to the other's end before anything under them moves.
    const other = Array.from(tracks.children).filter((e) => e !== track && e.getClientRects().length && e.getBoundingClientRect().right <= track.getBoundingClientRect().left + 1);
    const slack = Math.max(0, ...other.map((e) => bottom(e) + at - own));
    let under = -Infinity;
    for (let e = tracks.nextElementSibling; e; e = e.nextElementSibling) if (e.getClientRects().length) under = Math.max(under, bottom(e) + at - Math.max(0, grown - slack));
    if (under > -Infinity) free = Math.min(free, slack + Math.max(0, view - under));
    return free;
}

/** The journals' and the collections' columns: at least 16em each (the CSS below). */
const WK_COL_EM = 16, WK_COL_GAP = 24;
/** The height of an opened list's box where the page has no room to spare: about eight lines. */
const WK_BOX_EM = 15;

/** What the chart in `host` and the lists under it can have of the page's room (lib/people-works.ts wvPwFit), read once,
 *  nothing written: the bars' area, and each list's rows with, for an open one, how much higher its box is. Counted from
 *  their lowest heights, so the answer does not depend on what is drawn. */
function wvPpWkFit(host: HTMLElement): { plot: number; lists: Array<{ b: HTMLElement; n: number; more: number }> } {
    const blocks: HTMLElement[] = [], lists: WvPwFitList[] = [];
    let grown = Math.max(0, (Number(host.getAttribute("data-wv-pp-plot")) || 0) - WV_PW_PLOT.min);
    const view = host.ownerDocument.defaultView;
    for (const el of host.parentElement && view ? Array.from(host.parentElement.children) : []) {
        const b = el as HTMLElement, d = wkDrawn.get(b);
        const row = d && d.kind !== "coauthors" ? b.querySelector(".wv-pp-wkrow") : null;
        if (!d || !row) continue;
        const em = parseFloat(view!.getComputedStyle(b).fontSize) || 13;
        const w = (d.open ? row.parentElement! : b).getBoundingClientRect().width;
        // What a line more takes: the row after one that filters lies 1 px over it (WF_PART, people-wfilter.ts). Counted at
        // its own height, a line was given or refused by what was drawn before: cut at the foot, or the room left empty.
        const lineH = row.getBoundingClientRect().height + (parseFloat(view!.getComputedStyle(row).marginBottom) || 0);
        const l: WvPwFitList = { total: d.sum.totals[d.kind], cap: d.cap, rowH: lineH,
            cols: Math.max(1, Math.floor((w + WK_COL_GAP) / (WK_COL_EM * em + WK_COL_GAP))) };
        if (d.open) l.box = WK_BOX_EM * em;
        grown += wvPwListExtra(l, d.n, d.more);
        blocks.push(b);
        lists.push(l);
    }
    const fit = wvPwFit(wvPpRoom(host, grown) ?? -1, lists);
    return { plot: fit.plot, lists: blocks.map((b, i) => {
        const at = wvPwListSteps(lists[i])[fit.steps[i]];
        return { b, n: at.n, more: fit.steps[i] && lists[i].box != null ? fit.steps[i] * lists[i].rowH : 0 };
    }) };
}

/** A part's tooltip at the moment it shows: what it was given, and the filter's words where it filters. */
const tipNow = (win: Window) => (el: Element) => { const lp = live(); return lp ? lp._wvPeopleWfTip(win, el) : null; };

/** The works chart of `years` drawn in `host` at `width` px, its bars in `plotH` px (whole pixels:
 *  the SVG's viewBox is its size; lib/people-works.ts wvPwBars): a bar per
 *  year with works, an empty slot for a year without, in the colours of the
 *  papers' marks (green yours, grey the others); each
 *  slot's readout its year and works (lib/rich-tip.ts); the
 *  first and last years under it. A module function, not a method: the
 *  pane's ResizeObserver calls it again at a new width, and holds no plugin.
 *  `cut`: OpenAlex's list was read in part: its years not read, or not whole, are hatched. */
function wvPpWorksChartDraw(doc: Document, host: HTMLElement, years: Array<{ year: number; n: number; lib?: number }>, width: number, plotH: number, drawn?: () => void, cut?: WvPpCut | null) {
    host.textContent = "";
    wvPpChartHold(host, plotH);
    // The bars leave the top line to the peak's count (CHART_LBL).
    const H = plotH + CHART_LBL;
    const g = wvPwBars(years, width, plotH);
    host.setAttribute("data-wv-pp-w", String(width));
    if (!g.bars.length) return;
    // How many of a bar's works are in your libraries, where the works are not all (people-scope.ts).
    const libOf = (b: { from: number; to: number; n: number }): number => years.reduce((n, y) => n + (y.year >= b.from && y.year <= b.to ? (y.lib === undefined ? y.n : y.lib) : 0), 0);
    const yearsOf = (b: { from: number; to: number }) => b.from === b.to ? String(b.from) : b.from + "–" + b.to;
    // Its readout's lines: under the year and its number, how they are shared.
    const tipOf = (b: { from: number; to: number; n: number }) => {
        const lib = libOf(b), t: WvRichTip = { head: wvRichTipHead(yearsOf(b)), count: wvStr("weavero-people-pane-wk-count", { count: b.n }, null) };
        if (lib && lib < b.n) {
            const say = wvStr("weavero-people-scope-share", { lib, online: b.n - lib }, null);
            // Each part after its mark, the dot and the ring (every locale writes the two with " + " between).
            const two = say.split(" + "), mark = (kind: "pdf" | "web") => (at: HTMLElement) => { wvRefsDrawMark(at.ownerDocument, at, kind, { width: 8, height: 8 }, null); };
            t.more = [two.length === 2 ? [{ text: two[0] + " + ", draw: mark("pdf") }, { text: two[1], draw: mark("web") }] : say];
        }
        if (cut && b.from <= cut.from) t.notes = [wvStr("weavero-people-scope-unread", { part: b.to < cut.from && !cut.lack ? "none" : "some" }, null)];
        return t;
    };
    const sayOf = (b: { from: number; to: number; n: number }) => wvStr("weavero-people-pane-wk-year", { year: yearsOf(b), count: b.n }, null);
    const svg = wvSvgEl(doc, "svg", { width: g.width, height: H + 1, viewBox: "0 0 " + g.width + " " + (H + 1), class: "wv-pp-wkbars", role: "img" }, host);
    // An inherited stroke would thicken every bar (src-ts-ui.md, inline SVG).
    svg.style.stroke = "none";
    svg.setAttribute("aria-label", wvStr("weavero-people-pane-wk-chart", { list: g.bars.filter((b) => b.n).map(sayOf).join("; ") }, null)
        + (cut ? ". " + wvPpCutSay(cut) : ""));
    const unread = cut ? g.bars.filter((b) => b.from <= cut.from) : [];
    if (cut && unread.length) {
        const last = unread[unread.length - 1];
        wvSvgEl(doc, "path", { d: wvPpHatch(0, 0, Math.round(last.sx + last.slot), H, 5), class: "wv-pp-wkunread", "data-wv-pp-unread": cut.from }, svg);
    }
    wvSvgEl(doc, "rect", { x: 0, y: H, width: g.width, height: 1, class: "wv-pp-wkbase" }, svg);
    // What the heights are worth (ppage140, MJT 2026-12-20 21:52: "How can I get a faster understanding of what numbers
    // correspond to the heights displayed?", 21:53 "Peak + 2 gridlines"): a few faint lines at round values
    // under the peak (lib/people-works.ts wvPwGrid; none for a peak of 1 or 2), behind the bars, in Zotero's
    // separator colour; each value written small at the left end, above its line, over the bars but never in the way
    // of their hover and clicks (pointer-events: none, the slots' hit areas whole). Their own group, out of the slots:
    // the tooltips and the page's filter marks (people-wfilter.ts) see the slots alone.
    // A figure's height (CHART_INK) clear of the peak and of each other: peak 29 keeps 10 and 20 (its 20 line 9.3 px
    // under the top, the two 10.3 px apart).
    const grid = wvPwGrid(g.max, plotH, CHART_INK, wvPwGridMost(plotH));
    const lineY = (v: number) => H - Math.round(v / g.max * plotH);
    const gl = wvSvgEl(doc, "g", { class: "wv-pp-wkgrid", "aria-hidden": "true" }, svg);
    for (const v of grid) wvSvgEl(doc, "rect", { x: 0, y: lineY(v), width: g.width, height: 1, class: "wv-pp-wkgridline", "data-wv-pp-grid": v }, gl);
    for (const b of g.bars) {
        const slot = wvSvgEl(doc, "g", { class: "wv-pp-wkslot", "data-wv-pp-year": b.from, "data-wv-pp-year-to": b.to, "data-wv-pp-n": b.n }, svg);
        // Its readout's lines (people-wfilter.ts _wvPeopleChartTipWire shows them); no <title>: Gecko would show it too.
        wvRichTipKeep(slot, tipOf(b));
        if (b.n) {
            // Yours from the baseline up, the others on them, a line of the background between where there is room.
            const lib = libOf(b), hl = lib === b.n ? b.h : !lib ? 0 : Math.max(1, Math.min(b.h - 1, Math.round(b.h * lib / b.n)));
            const gap = hl && b.h - hl > 2 ? 1 : 0;
            if (hl < b.h) wvSvgEl(doc, "path", { d: wvPwBarPath(b.x, H - b.h, b.w, b.h - hl - gap), class: "wv-pp-wbar wv-pp-wbar-oa", "data-wv-pp-n": b.n - lib }, slot);
            if (hl) wvSvgEl(doc, "path", { d: hl < b.h ? "M" + b.x + " " + H + "V" + (H - hl) + "H" + (b.x + b.w) + "V" + H + "Z" : wvPwBarPath(b.x, H - hl, b.w, hl), class: "wv-pp-wbar", "data-wv-pp-n": lib }, slot);
        }
        // The hover target is the whole slot, the full height (dataviz: bigger than the mark).
        wvSvgEl(doc, "rect", { x: b.sx, y: 0, width: b.slot, height: H + 1, class: "wv-pp-whit" }, slot);
    }
    // The labels last (painted over the bars), out of the pointer's way.
    const labels = wvSvgEl(doc, "g", { class: "wv-pp-wklabels", "aria-hidden": "true" }, svg);
    const gridLbls: Array<{ v: number; el: { remove(): void } }> = [];
    for (const v of grid) {
        const t = wvSvgEl(doc, "text", { x: 0, y: lineY(v) - 1, class: "wv-pp-wkgridlbl", "data-wv-pp-grid": v }, labels);
        t.textContent = String(v);
        gridLbls.push({ v, el: t });
    }
    // The tallest bar's count just above it (the first of equal ones), centred on it, held inside the chart at its
    // ends: figures ~0.6 em wide at CHART_FONT (tabular), the measure the anchor is chosen from.
    // A label's box: its left and right ends (px) for a figure string centred on `cx`, held inside the chart.
    const box = (s: string, cx: number) => {
        const w = s.length * CHART_FONT * 0.6;
        const x0 = Math.min(Math.max(0, cx - w / 2), Math.max(0, g.width - w));
        return { x0, x1: x0 + w, w };
    };
    const put = (b: { x0: number; x1: number }, y: number, s: string, cls: string, attr: string, year: number) => {
        // The anchor from the box: start at the left end, end at the right end, else centred.
        const anchor = b.x0 <= 0 ? "start" : b.x1 >= g.width ? "end" : "middle";
        const x = anchor === "start" ? 0 : anchor === "end" ? g.width : (b.x0 + b.x1) / 2;
        const t = wvSvgEl(doc, "text", { x, y, "text-anchor": anchor, class: cls, [attr]: year }, labels);
        t.textContent = s;
    };
    const peak = g.bars.find((b) => b.n === g.max && b.n > 0);
    // The most recent year's count above its bar too (ppage140 cut 3a, MJT 2026-12-20 22:25: "Also show a number above
    // the most recent year"): not for 0, and one label when that bar is the peak. Its baseline 1 px above the tallest
    // bar under its figures (a narrow bar's count is wider than it), so it never sits on a bar; beside the peak's count
    // when the two would meet (the peak's moved left, the last one keeps its place over its bar); a gridline's label
    // it would touch is dropped (its line stays).
    const lastBar = g.bars[g.bars.length - 1];
    const peakS = peak ? String(peak.n) : "";
    let peakBox = peak ? box(peakS, peak.x + peak.w / 2) : null;
    const peakY = peak ? H - peak.h - 1 : 0;
    if (lastBar && lastBar !== peak && lastBar.n > 0) {
        const s = String(lastBar.n), lb = box(s, lastBar.x + lastBar.w / 2);
        let top = 0;
        for (const b of g.bars) if (b.sx < lb.x1 && b.sx + b.slot > lb.x0) top = Math.max(top, b.h);
        const y = H - top - 1;
        if (peakBox && Math.abs(y - peakY) < CHART_INK && peakBox.x1 + 2 > lb.x0) {
            const x1 = lb.x0 - 3;
            peakBox = { x0: Math.max(0, x1 - peakBox.w), x1: Math.max(0, x1 - peakBox.w) + peakBox.w, w: peakBox.w };
        }
        for (const { v, el } of gridLbls) {
            const gy = lineY(v) - 1, gw = String(v).length * CHART_FONT * 0.6;
            if (Math.abs(gy - y) < CHART_INK && gw + 2 > lb.x0) el.remove();
        }
        put(lb, y, s, "wv-pp-wklast", "data-wv-pp-last", lastBar.from);
    }
    if (peak && peakBox) put(peakBox, peakY, peakS, "wv-pp-wkpeak", "data-wv-pp-peak", peak.from);
    const axis = wvHtmlEl(doc, "div", "wv-pp-wkaxis", undefined, host);
    axis.style.width = g.width + "px";
    const first = g.bars[0].from, last = g.bars[g.bars.length - 1].to;
    wvHtmlEl(doc, "span", "wv-pp-wkaxis0", String(first), axis);
    // Round years between them (ppage140 cut 3b, MJT 2026-12-20 22:49: "I need more than the first and last years"):
    // every 5, 10, 20... years, the step from the chart's width so no two labels come within a label's width (8 px at
    // least; lib/people-works.ts wvPwAxisYears), each centred under its year with a 1-px tick from the baseline. The
    // label's width from the axis's font (tabular figures, ~0.6 em each), the same estimate as the counts above.
    let fs = 0;
    try { fs = parseFloat(doc.defaultView!.getComputedStyle(axis).fontSize); } catch (e) {}
    if (!(fs > 0)) fs = 11;
    for (const { year, cx } of wvPwAxisYears(g.bars, String(last).length * fs * 0.6, AXIS_GAP)) {
        const tick = wvHtmlEl(doc, "span", "wv-pp-wktick", undefined, axis);
        tick.style.left = Math.round(cx - 0.5) + "px";
        tick.setAttribute("aria-hidden", "true");
        const t = wvHtmlEl(doc, "span", "wv-pp-wkaxism", String(year), axis);
        t.style.left = cx + "px";
        t.setAttribute("data-wv-pp-axis", String(year));
    }
    if (last !== first) wvHtmlEl(doc, "span", "wv-pp-wkaxis1", String(last), axis);
    // The page's filters marked on the new bars (people-wfilter.ts, part 10).
    if (drawn) { try { drawn(); } catch (e) {} }
}

/** The outside sources of a researcher's data, in the one order (lib/net-sources.ts: their names, home pages and what
 *  their terms ask to be said). Shown on the Data Sources page (ppage140, MJT 2026-12-20 21:38: "I should probably
 *  acknowledge where the data is coming from for the Researchers page"), in the Source filter and in the tooltips. The Academic
 *  Family Tree's licence and export are said by weavero-people-src-aft; the family card and the tree name their sources
 *  too (people-tree-src.ts wvLtSourcesLine), where their data shows. */
export const WV_PP_SRC_LINE: Record<string, WvNetSource> = Object.fromEntries(WV_NET_PEOPLE.map((k) => [k, WV_NET_SOURCES[k]]));

export const WV_PP_PANE_CSS = `
/* The pane's Notes (_wvPeoplePaneNotes): Zotero's Abstract section's body (scss/elements/_abstractBox.scss: a flex
   row, the editable-text filling it at line-height 1.5); contained so a long line never widens the pane. */
.wv-pp-pane > .wv-pp-sec.wv-pp-notesbox { contain: inline-size; margin-top: 6px; }
.wv-pp-notesbody { display: flex; flex-wrap: wrap; align-items: flex-start; }
.wv-pp-notesbody > .wv-pp-noteerr { flex: 1 0 100%; margin: 0 0 4px; color: var(--accent-red, #db2c3a); }
.wv-pp-notesbody > editable-text { flex: 1; min-width: 0; line-height: 1.5; }
.wv-pp-notesbody > .wv-pp-noteerr ~ editable-text { flex-basis: 100%; }   /* under the line, not beside it */
/* The details pane's splitter is Zotero's own (ppage140 cut 2; the master 2026-12-20 22:17, beside dev.35's left-pane
   .wv-pp-sidesplit; design §0 Principle 1): the rule of the library's item-pane splitter (scss/components/
   _splitter.scss, #zotero-items-splitter: splitter-invisible-size(right)) -- a transparent band --draggable-size wide
   (5 px; 8 in Zotero's comfortable density) reaching over the table's edge, the 1-px line in Zotero's colour
   (--material-border-quarternary) on the pane's side, the resize cursor, and no band of its own on hover or during a
   drag (until then a grey --fill-quinary band showed). It takes 1 px of the row, its line. Collapsed: the line at the
   tab's end and 6 px of band before it, as before, so the pane's toggle stays 7 px from the end
   (_wvPeopleRenderPaneBox). */
.wv-pp-splitter { --draggable-size: 5px; flex: none; position: relative; z-index: 1; width: var(--draggable-size); cursor: ew-resize; touch-action: none;
  background: transparent; border: none; border-inline-end: var(--material-border-quarternary, 1px solid var(--fill-quarternary, rgba(127,127,127,.3)));
  margin-inline-start: calc(1px - var(--draggable-size)); margin-inline-end: -1px; }
[zoteroUIDensity="comfortable"] .wv-pp-splitter { --draggable-size: 8px; }
.wv-pp-root[data-wv-pp-pane-collapsed="true"] > .wv-pp-splitter { width: 6px; margin: 0; border: none;
  border-inline-start: var(--material-border-quarternary, 1px solid var(--fill-quarternary, rgba(127,127,127,.3))); }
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
.wv-pp-pane .wv-pp-flabel { overflow-wrap: anywhere; }
.wv-pp-pane .wv-pp-fvals { gap: 0; }
.wv-pp-pane .wv-pp-val { padding: 0; background: transparent; border: none; border-radius: 0; }
.wv-pp-paneids { display: flex; flex-wrap: wrap; gap: 2px 6px; margin-top: 8px; font-size: 0.92em; }
.wv-pp-paneids > .wv-pp-evlink { margin-inline-start: 0; }
.wv-pp-pane .wv-pp-more { margin-top: 2px; }
/* What your libraries hold of them (_wvPeoplePaneWorksSec). Contained: no line of it sets the pane's width (the
   pane's 200-px floor). The header's parts wrap between them, "·" between two parts on a line, never at a line's
   start (ppage140, MJT 2026-12-20 21:44 on a pane that wrapped "· 3 in My Library · 2 in group libraries"): EVERY
   part carries a dot of a fixed 15 px before it, and the parts' box starts 15 px before its clip box
   (.wv-pp-wkheadclip, overflow: clip), so the dot of whichever part starts a line falls in the clipped strip. Each
   part one unbroken piece (nowrap; "3 in My Library" and "2 in group libraries" are two parts), cut with "…" only
   past the whole width. */
.wv-pp-pane [data-wv-pp-libitems] { contain: inline-size; }
.wv-pp-wkheadclip { overflow: clip; margin-bottom: 4px; }
.wv-pp-wkhead { display: flex; flex-wrap: wrap; align-items: baseline; margin-inline-start: -15px; }
.wv-pp-wkhead > span { white-space: nowrap; min-width: 0; max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
.wv-pp-wkhead > span::before { content: "·"; display: inline-block; width: 15px; text-align: center; color: var(--fill-secondary, GrayText); font-weight: normal; }
.wv-pp-wkn { font-weight: 600; }
.wv-pp-wkspan, .wv-pp-wkcount, .wv-pp-cocount, .wv-pp-wkyear, .wv-pp-wkaxis { font-variant-numeric: tabular-nums; }
.wv-pp-wksplit, .wv-pp-wkcount, .wv-pp-cocount, .wv-pp-wkyear, .wv-pp-wkaxis { color: var(--fill-secondary, GrayText); }
/* The chart: the papers in your libraries in the green of their dot, the others in the grey of their ring (pplook141;
   MJT 2026-12-23 21:29, of a green dot over a blue square: "Same name with 2 different colors and shape. Why?"): the
   choice of papers right above names both, so no legend. A hairline baseline, a stronger bar under the pointer; the
   slots' hit areas are transparent. */
/* Its height held before it is drawn: the pane's scrollbar is then there when the chart's width is read. */
.wv-pp-wkchart { margin: 4px 0 2px; min-height: calc(${WV_PW_PLOT.min + CHART_LBL + 4}px + 1.0625em); }
.wv-pp-wkbars { display: block; }
.wv-pp-wbar { --wv-pp-bar: ${WV_REFS_GREEN}; fill: var(--wv-pp-bar); }
.wv-pp-wbar.wv-pp-wbar-oa { --wv-pp-bar: ${WV_REFS_GREY}; }
/* On the dark page the ring's grey is brighter than the green: the bars take a darker one (3.3:1 on #1e1e1e), so that the
   green, what one looks for, stands out (master, 2026-12-23 21:47). */
@media (prefers-color-scheme: dark) { .wv-pp-wbar.wv-pp-wbar-oa { --wv-pp-bar: #6e6e6e; } }
@media (forced-colors) { .wv-pp-wbar { --wv-pp-bar: CanvasText; } .wv-pp-wbar.wv-pp-wbar-oa { --wv-pp-bar: GrayText; } }
.wv-pp-wkbase { fill: var(--fill-quarternary, GrayText); }
.wv-pp-whit { fill: transparent; }
/* The bar under the pointer: darker on a light page, lighter on a dark one (towards the text's colour), and readable
   too where the filter has faded it. Each part keeps its own hue. */
.wv-pp-wkslot:hover > .wv-pp-wbar { fill: color-mix(in srgb, var(--wv-pp-bar) 60%, var(--fill-primary, CanvasText)); }
/* The peak's count and the gridlines (ppage140, MJT 2026-12-20 21:53 "Peak + 2 gridlines"): the lines in the colour of
   Zotero's section separators (_collapsibleSection.scss, --fill-quinary), the figures small and in the secondary grey;
   none of them takes the pointer. */
.wv-pp-wkgrid, .wv-pp-wklabels { pointer-events: none; }
.wv-pp-wkgridline { fill: var(--fill-quinary, rgba(127,127,127,.3)); }
.wv-pp-wkpeak, .wv-pp-wklast, .wv-pp-wkgridlbl { font-size: ${CHART_FONT}px; fill: var(--fill-secondary, GrayText); font-variant-numeric: tabular-nums; }
.wv-pp-wkaxis { position: relative; height: calc(1.25em + 2px); font-size: 0.85em; margin-top: 1px; }
.wv-pp-wkaxis > span:not(.wv-pp-wktick) { position: absolute; top: 2px; white-space: nowrap; line-height: 1.25em; }
.wv-pp-wkaxis0 { left: 0; }
.wv-pp-wkaxis1 { right: 0; }
.wv-pp-wkaxism { transform: translateX(-50%); }
.wv-pp-wktick { position: absolute; top: 0; width: 1px; height: 2px; background: var(--fill-quarternary, GrayText); }
.wv-pp-wksub { display: flex; align-items: center; gap: 4px; font-size: 0.92em; color: var(--fill-secondary, GrayText); margin: 10px 0 3px; }
/* Each list's icon (headicons140, MJT 2026-12-22 16:39: "Some icons in front of each category would make it easier to
   navigate"): Zotero's own files at the 16 px they are drawn for; a journal is the book ("Why relevant" has it too), the
   paper being a publication's; the collection in its list's colours; the gap, the one of the items list's icon and
   title (_item-tree.scss, 4px). */
.wv-pp-wkic { flex: none; width: 16px; height: 16px; background: center / 16px 16px no-repeat; -moz-context-properties: fill; fill: currentColor; }
.wv-pp-wkic[data-wv-pp-ic="coauthors"] { background-image: url("chrome://zotero/skin/16/universal/group.svg"); }
.wv-pp-wkic[data-wv-pp-ic="venues"] { background-image: url("chrome://zotero/skin/16/universal/book.svg"); }
.wv-pp-wkic[data-wv-pp-ic="collections"] { background-image: url("chrome://zotero/skin/collection-tree/16/light/collection.svg"); }
@media (prefers-color-scheme: dark) {
  .wv-pp-wkic[data-wv-pp-ic="collections"] { background-image: url("chrome://zotero/skin/collection-tree/16/dark/collection.svg"); }
}
/* The co-authors: the look of the pane's tag chips (people-tags.ts .wv-pp-tagchip); a researcher's with their avatar. */
.wv-pp-cochips { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px; }
.wv-pp-cochip { display: inline-flex; align-items: baseline; gap: 4px; padding: 1px 6px; border-radius: 10px; font-size: 0.92em; max-width: 100%;
  min-width: 0; box-sizing: border-box; background: var(--fill-quinary); }
.wv-pp-cochip[role="link"] { cursor: pointer; }
.wv-pp-cochip[role="link"]:hover { background: var(--fill-quarternary); }
/* The avatar: centred on the text, never what makes the chip taller (rowalign140: the name keeps its row's baseline). */
.wv-pp-cochip > .wv-pp-avatar { align-self: center; margin-block: -4px; width: 1.8em; height: 1.8em; font-size: 0.75em; margin-inline-start: -4px; }
/* A list's "+N" and its "Show fewer" (pwmore140): the family tree's own under Trainees (people-lineage.ts
   .wv-pp-lt-summore): the page's one look (people.ts), on the chips' baseline. */
.wv-pp-wkplusrow { break-inside: avoid; padding: 1px 0 4px; display: flex; align-items: center; }
.wv-pp-wkplusrow[hidden] { display: none; }
.wv-pp-wkfewerrow { margin-top: 7px; }
/* The whole list, opened: about eight lines, then its own scroll, so 192 co-authors never push the page. The padding
   is room for the parts' -1 px margins and their focus ring at the box's edges, taken back by the margin. */
.wv-pp-wkscroll { max-height: calc(${WK_BOX_EM}em + var(--wv-pp-wkmore, 0px)); overflow: hidden auto; padding: 3px; margin: -3px; scrollbar-width: thin; scrollbar-color: var(--color-scrollbar) var(--color-scrollbar-background); }
.wv-pp-coname { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
/* Venues, collections, the latest works: one line each, cut with an ellipsis; a count or a badge right after the
   text, as the co-author chips above ("Thorvelsen 29"): the text takes its own width only, never the row's
   (ppcols140, MJT 2026-12-20 15:35: "The numbers are too far from the text they correspond to" -- the counts sat
   at the row's end, ~900 px from their names in the tab's half). A name longer than the row shrinks, cut with
   "…", the count kept whole after it. */
.wv-pp-wkrow { display: flex; align-items: baseline; gap: 6px; min-width: 0; padding: 1px 0; }
/* Venues and collections flow into as many columns as the width holds, each at least 16em, top to bottom then the
   next column, so the ranking still reads down; one column in a narrow pane (MJT 2026-12-20 21:34: "A lot of space
   wasted. Adjust in a way that also adjusts depending on the width"). The heading spans the columns. */
.wv-pp-wkblock:is([data-wv-pp-wk="venues"], [data-wv-pp-wk="collections"]):not([data-wv-pp-wkopen]), .wv-pp-wkcols { columns: ${WK_COL_EM}em; column-gap: ${WK_COL_GAP}px; }
.wv-pp-wkblock:is([data-wv-pp-wk="venues"], [data-wv-pp-wk="collections"]) > .wv-pp-wksub { column-span: all; }
.wv-pp-wkblock:is([data-wv-pp-wk="venues"], [data-wv-pp-wk="collections"]) .wv-pp-wkrow { break-inside: avoid; position: relative; padding-bottom: 4px; }
/* Every row as high as the others, a name in another script and the "+N" too: the page's room is shared by whole lines. */
.wv-pp-wkblock:is([data-wv-pp-wk="venues"], [data-wv-pp-wk="collections"]) :is(.wv-pp-wkrow, .wv-pp-wkplusrow) { height: calc(1lh + 5px); line-height: 1lh; box-sizing: border-box; }
/* The count's share of the block's largest (ppage140 cut 5): a 2-px bar along the row's foot, in Zotero's accent:
   how many of the papers shown, wherever they are. */
.wv-pp-wkshare { position: absolute; left: 0; bottom: 1px; height: 2px; border-radius: 1px; background: var(--color-accent, AccentColor); opacity: 0.75; pointer-events: none; }
.wv-pp-wkname, .wv-pp-wktitle { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
/* Room for a first letter that starts left of its place ("J"), which the cut would clip. */
.wv-pp-wkname { padding-inline-start: 2px; margin-inline-start: -2px; }
.wv-pp-wkcount, .wv-pp-wkyear, .wv-pp-wkdup { flex: none; }
.wv-pp-wkrow[role="link"] > .wv-pp-wkname { color: var(--wv-link-http, LinkText); cursor: pointer; }
.wv-pp-wkrow[role="link"]:hover > .wv-pp-wkname { text-decoration: underline; }
.wv-pp-wkyear:not(:empty)::after { content: " ·"; }
/* The latest works (the side pane only since ppage140) on two lines (MJT 2026-12-20 21:44: "In the researcher pane,
   probably better use a 2 lines format"): the year, then a column of two lines -- the title and its ×2, the authors
   and the journal muted under the title's start. Each line one unbroken line (nowrap, never wrapped): the title
   takes the "…" and the ×2 stays right after it; on line 2 the journal gives way first, then the authors (a part
   that must not shrink yet is flex-shrink 0, capped by max-width: 100% of its line, so the next part takes the whole
   cut: shrink factors on siblings took a fraction of a pixel from each and Gecko drew "…" on both, ppcols140).
   Until ppage140 the title's box shared the class of the works' header (.wv-pp-wkhead): its flex-wrap and its "·"
   before each part sent the ×2 to a line of its own as "· ×2" (MJT 2026-12-20 21:44, "These look wrong").
   A "·" only BETWEEN the authors and the journal, never at a line's start. */
.wv-pp-wklatest { display: flex; align-items: baseline; gap: 6px; min-width: 0; padding: 2px 0; border-radius: 4px; cursor: default; outline: none; }
/* Selected by a click or the keys, the Publications rows' look (people-ipane.ts), 4 px past the text on both sides:
   a shadow, which takes no room (nothing past the section's edge, no sideways scroll). */
.wv-pp-wklatest[aria-selected="true"] { --wv-lt-sel: var(--color-quarternary-on-sidepane, var(--fill-quarternary, rgba(127,127,127,.25))); background: var(--wv-lt-sel); box-shadow: -4px 0 0 var(--wv-lt-sel), 4px 0 0 var(--wv-lt-sel); }
.wv-pp-wkblock:focus-within > .wv-pp-wklatest[aria-selected="true"] { --wv-lt-sel: var(--color-accent, #4072e5); color: var(--color-accent-text, #fff); }
.wv-pp-wkblock:focus-within > .wv-pp-wklatest[aria-selected="true"] :is(.wv-pp-wkyear, .wv-pp-wkauth, .wv-pp-wkvenue, .wv-pp-wkadd) { color: inherit; }
.wv-pp-wkmain { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; }
.wv-pp-wkthead, .wv-pp-wkrest { display: flex; align-items: baseline; gap: 6px; min-width: 0; white-space: nowrap; overflow: hidden; }
.wv-pp-wkauth, .wv-pp-wkvenue { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--fill-secondary, GrayText); }
.wv-pp-wkauth { flex: 0 0 auto; max-width: 100%; }
.wv-pp-wkvenue { flex: 0 1 auto; }
.wv-pp-wkauth + .wv-pp-wkvenue::before { content: "· "; }
/* A Latest works row you lack (ppage140 cut 3): the References' Add button at its end, hidden at rest and kept in
   its place (nothing moves on hover), shown under the pointer or the keyboard's focus. */
.wv-pp-wkadd { flex: none; align-self: center; display: inline-flex; align-items: center; justify-content: center; width: 20px; height: 20px; border-radius: 4px; visibility: hidden; color: var(--fill-secondary, GrayText); cursor: default; }
.wv-pp-wklatest:hover > .wv-pp-wkadd, .wv-pp-wklatest:focus-within > .wv-pp-wkadd { visibility: inherit; }
.wv-pp-wkadd:hover { background: var(--fill-quinary); color: var(--fill-primary, CanvasText); }
.wv-pp-wkadd .wv-fill { fill: currentColor; }
/* The mark at the row's end, on the first line (the year's), centred on it; never shrunk. */
.wv-pp-wklatest > .wv-pp-wmark { flex: none; align-self: flex-start; margin-top: calc((1lh - 10px) / 2); }
.wv-pp-wkdup { font-size: 0.85em; padding: 0 4px; border-radius: 6px; background: var(--fill-quinary); color: var(--fill-secondary, GrayText); }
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

    /** Whether the details pane is out of the way in `win`: collapsed by the user, or for want of room. */
    _wvPeoplePaneShut(win: Window): boolean {
        const v: { paneAway?: "away" | "hand" | null } | null = this._wvPeopleViewOf(win);
        return this._wvPeoplePaneState(win).c || !!v && v.paneAway === "away";
    }

    /** The details pane steps aside in a tab too narrow for it (lib/people-list.ts wvPpPaneNarrow) and returns with the
     *  room, as the user had it (the master 2026-12-22 11:02: at 600 px the list was 49 px wide). True when that
     *  changed. A tab not on screen (0 px) keeps what it has. */
    _wvPeoplePaneFit(win: Window, root: Element): boolean {
        const v: { paneAway?: "away" | "hand" | null } | null = this._wvPeopleViewOf(win);
        const w = root.getBoundingClientRect().width;
        if (!v || !(w > 0)) return false;
        const narrow = wvPpPaneNarrow(w, this._wvPeoplePaneState(win).s, !!v.paneAway);
        if (narrow === !!v.paneAway) return false;
        v.paneAway = narrow ? "away" : null;
        return true;
    }

    /** The tab's width watched while `root`, one drawing of it, is on screen. */
    _wvPeoplePaneFitWatch(win: Window & { ResizeObserver?: typeof ResizeObserver }, root: Element) {
        if (!win.ResizeObserver) return;
        const tag = String(this._wvWireTag());
        const ro = new win.ResizeObserver(() => {
            try {
                const lp = live();
                if (!lp || !root.isConnected || String(lp._wvWireTag()) !== tag) { ro.disconnect(); return; }
                if (lp._wvPeoplePaneFit(win, root)) lp._wvPeopleTabRender(win);
            }
            catch (e) {}
        });
        ro.observe(root);
    }

    /** One of the tab's two pane toggles (WV_PP_PANE_CSS): `side` the left
     *  pane's, `pane` the details pane's. Its tooltip: Zotero's message "Toggle
     *  Item Pane" at the right (zotero.ftl toggle-item-pane, in Zotero's
     *  language) -- Zotero uses it in library tabs only, "Toggle Context Pane"
     *  elsewhere (WV_PP_PANE_CSS) --, Weavero's at the left, as the library's
     *  Toggle Collections Pane. */
    _wvPeoplePaneToggleBtn(win: Window, which: "side" | "pane" | "profile"): XULElement {
        const b = win.document.createXULElement("toolbarbutton") as XULElement;
        b.className = "zotero-tb-button wv-pp-tb-toggle wv-pp-tb-toggle-" + which;
        // In the Tab order, as Zotero's own toggle-pane button (elements/
        // itemPaneSidenav.js, tabindex="0"): the "›" it replaced was an HTML
        // button Tab reached, and with the left pane collapsed nothing else
        // brings it back from the keyboard (review 2026-12-02).
        b.setAttribute("tabindex", "0");
        b.setAttribute("data-wv-pp-act", which + "-toggle");
        // "profile": the researcher page's left column (people.ts _wvPeopleSplitFoldDraw writes its words and state).
        const collapsed = which === "profile" ? this._wvPeopleSplitFolded(win) : which === "side" ? this._wvPeoplePaneState(win).s : this._wvPeoplePaneShut(win);
        let tip = which === "side" ? wvStr("weavero-people-side-toggle", null, null) : wvStr("toggle-item-pane", null, "tooltiptext");
        // A Zotero without that message: Weavero's own words for the details pane.
        if (which === "profile" || which === "pane" && (!tip || tip === "toggle-item-pane")) tip = wvStr("weavero-people-pane-toggle", { state: collapsed ? "closed" : "open" }, null);
        b.setAttribute("tooltiptext", tip);
        b.setAttribute("aria-label", tip);
        b.setAttribute("aria-expanded", collapsed ? "false" : "true");
        b.addEventListener("command", () => {
            const lp = live();
            if (!lp) return;
            if (which === "profile") lp._wvPeopleSplitFoldSet(win, !lp._wvPeopleSplitFolded(win));
            else if (which === "side") lp._wvPeopleSideToggle(win);
            else lp._wvPeoplePaneToggle(win);
        });
        // Enter or Space with the focus on it: the same, and the focus on the
        // toggle drawn in its place (the tab is drawn again, this one goes).
        b.addEventListener("keydown", (e: KeyboardEvent) => {
            if (e.key !== "Enter" && e.key !== " ") return;
            if (wvAccelAny(e) || e.altKey) return;
            e.preventDefault();
            // Not on to Zotero's own keydown (zoteroPane.js handleKeyDown clicks a focused toolbarbutton on Enter and
            // Space): the "profile" toggle stays in its place, so it was pressed twice and nothing changed (colfold140).
            e.stopPropagation();
            if (e.repeat) return;
            const lp = live();
            if (!lp) return;
            if (which === "profile") lp._wvPeopleSplitFoldSet(win, !lp._wvPeopleSplitFolded(win));
            else if (which === "side") lp._wvPeopleSideToggle(win);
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
    _wvPeopleRenderPaneBox(win: any, root: any, _v: any) {
        const doc = win.document;
        const pr = this._wvPeoplePanePrefs();
        this._wvPeoplePaneFit(win, root);
        this._wvPeoplePaneFitWatch(win, root);
        const shut = this._wvPeoplePaneShut(win);
        if (shut) root.setAttribute("data-wv-pp-pane-collapsed", "true");
        else root.removeAttribute("data-wv-pp-pane-collapsed");
        const sp = wvHtmlEl(doc, "div", "wv-pp-splitter", undefined, root);
        sp.setAttribute("role", "separator");
        sp.setAttribute("aria-orientation", "vertical");
        wvSplitTip(sp, "collapse");   // psplit140: the tab's splitters' one tooltip and grip (lib/split-handle.ts)
        // Collapsed: the pane's toggle at the end of the centre's toolbar, the
        // tab's top corner then (open: in the pane, _wvPeoplePaneFill). Its
        // end margin takes back the toolbar's 8-px padding: the button's end
        // is then the centre's, 7 px from the tab's end (the splitter's 6 px
        // and its 1-px border) -- where it is in the open pane
        // (WV_PP_PANE_CSS .wv-pp-panetg). Review 2026-12-02: 15 px against 4,
        // the button jumped 11 px under the pointer at each click. Not
        // further: the centre scrolls, a button past its edge would give it a
        // sideways scroll.
        if (shut) {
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
            const v: { paneAway?: "away" | "hand" | null } | null = lp._wvPeopleViewOf(win);
            if (v && v.paneAway) v.paneAway = "hand";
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
     *  (omitted); kept; the tab drawn again. In a tab too narrow for it
     *  (_wvPeoplePaneFit) the click holds until the tab has room again, and
     *  is not kept: only a pane the user had collapsed is open from then on. */
    _wvPeoplePaneToggle(win: Window, collapsed?: boolean) {
        const v: { paneAway?: "away" | "hand" | null } | null = this._wvPeopleViewOf(win);
        const shut = typeof collapsed === "boolean" ? collapsed : !this._wvPeoplePaneShut(win);
        if (v && v.paneAway) v.paneAway = shut ? "away" : "hand";
        if (!v || !v.paneAway || (!shut && this._wvPeoplePaneState(win).c)) this._wvPeoplePaneKeep(win, { c: shut });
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
            pane.removeAttribute("data-wv-pp-person");
            // The pane's toggle, at its top corner while it is open (WV_PP_PANE_CSS).
            if (!this._wvPeoplePaneShut(win)) wvHtmlEl(doc, "div", "wv-pp-panetg", undefined, pane).appendChild(this._wvPeoplePaneToggleBtn(win, "pane"));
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
        const nm = wvHtmlEl(doc, "span", "wv-pp-name", wvPpNameAs(rec, this._wvPeopleNameOrder("title")) || rec.last, head);
        if (rec.nameBy === "me") nm.setAttribute("title", wvPpFromTipMe());
        wvPpSubLine(doc, rec, pane);
        // "Which one?" (the page's renderer, people.ts).
        this._wvPeopleWhichOne(win, pane, rec);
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
        for (const k of WV_PP_ID_ROWS) {
            const s = wvPpShown(rec, k)[0];
            // The site's name alone: an ORCID record's other profiles have none of their own (the page lists them).
            const site = wvPpProfile(k) || WV_PP_SOURCES[k as WvPpSource];
            if (!s || !site) continue;
            const url = this._wvPeopleIdWeb(k, String(s.value));
            const a = wvHtmlEl(doc, "span", "wv-pp-evlink", site.name, ids);
            a.setAttribute("data-wv-pp-id", k);
            this._wvPeopleLinkTip(a, url, { text: url ? undefined : String(s.value), from: wvPpFromTipFor(rec, k, s.value) });
            if (url) {
                a.setAttribute("role", "link");
                a.setAttribute("tabindex", "0");
                a.setAttribute("data-wv-url", url);
                a.addEventListener("click", () => { const lp: any = live(); if (lp) lp._launchURL(url); });
            }
        }
        if (!ids.firstChild) ids.remove();
        // The facts and the links: the page's view-mode renderer (people.ts).
        const view = Object.assign({}, v, { pageEdit: false, editing: null, evForm: null });
        const facts = wvHtmlEl(doc, "div", "wv-pp-sec", undefined, pane);
        facts.setAttribute("data-wv-pp-sec", "facts");
        const fg = wvHtmlEl(doc, "div", "wv-pp-facts", undefined, facts);
        // Every fact of the page's Facts section, as its view mode: none without a value.
        // First an identifier the sources give differently, or the name's row of chips above would hide it; every
        // fact whose sources differ has its mark (people-values.ts).
        for (const f of [...WV_PP_ID_ROWS.filter((k) => !!wvPpConflictOf(rec, k)), ...WV_PP_FACTS_SHOWN]) this._wvPeopleRenderFact(win, fg, rec, view, f);
        if (!fg.firstChild) facts.remove();
        // The notes, after the facts as the item pane's Abstract after Info (rnotes140, MJT 2026-12-22 08:12: "the
        // side pane of the selected researcher does not show the notes").
        this._wvPeoplePaneNotes(win, pane, rec);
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
        this._wvPeoplePaneLatest(win, pane, rec, v);
        // "Added from: <item>" is on the header's Data Sources page (ppage140, MJT 2026-12-20 21:50, on that line:
        // "This is not useful"): people-sources-page.ts.
    }

    /** The researcher's notes in the pane: Zotero's Abstract section (elements/abstractBox.js) -- its own
     *  collapsible-section and a multiline editable-text, edited in place: Enter or a click away saves, Shift+Enter
     *  a new line, Escape gives the text back as it was. With nothing written, the field's placeholder, "Add a
     *  note…", is the section's one quiet line (Zotero's "Add abstract…"), no empty box. The same rec.notes as the
     *  page's Notes card, saved as the page saves it (_wvPeopleSaveQuiet, people.json); kept a moment after the
     *  typing stops too, so a redraw before the blur loses nothing. A note with a format this field cannot show (bold, a
     *  list, a link: lib/people-note.ts) is read here, and a click opens it in the page's Notes tab. The open state is the view's, never Zotero's
     *  panes.*.open pref (the Tags section's no-ops, people-tags.ts). */
    _wvPeoplePaneNotes(win: Window, pane: Element, rec: WvPpRecord, old?: Element) {
        const doc = win.document;
        const v: { paneNotesOpen?: boolean } | null = this._wvPeopleViewOf(win);
        const wrap = wvHtmlEl(doc, "div", "wv-pp-sec wv-pp-notesbox", undefined);
        if (old) old.replaceWith(wrap); else pane.appendChild(wrap);
        wrap.setAttribute("data-wv-pp-sec", "pane-notes");
        wrap.setAttribute("data-wv-owned", "people-notes");
        const sec = doc.createXULElement("collapsible-section") as XULElement & { _saveOpenState?: () => void; _restoreOpenState?: () => void };
        sec.setAttribute("data-pane", "wv-people-notes");
        sec.setAttribute("no-context-menu", "true");
        sec.setAttribute("label", wvStr("weavero-people-sec-notes", null, null));
        sec.toggleAttribute("open", !(v && v.paneNotesOpen === false));
        const noop = (win as Window & { Function: FunctionConstructor }).Function.prototype as () => void;
        sec._saveOpenState = noop;
        sec._restoreOpenState = noop;
        const body = wvHtmlEl(doc, "div", "wv-pp-notesbody", undefined, sec);
        const ed = doc.createXULElement("editable-text") as XULElement & { value: string };
        ed.setAttribute("multiline", "true");
        ed.setAttribute("data-wv-pp-panenotes", "true");
        ed.setAttribute("data-wv-pp-focus", "panenotes");
        ed.setAttribute("placeholder", wvStr("weavero-people-pane-notes", null, "placeholder"));
        ed.setAttribute("aria-label", wvStr("weavero-people-sec-notes", null, null));
        body.appendChild(ed);
        // Connected last: Zotero's section builds its header around the body.
        wrap.appendChild(sec);
        ed.value = rec.notes || "";
        noteGiven.set(ed, String(ed.value || ""));
        if (wvPpNoteFormatted(rec)) {
            ed.setAttribute("readonly", "true");
            const go = () => { const lp = live(); if (lp) lp._wvPpNoteOpen(win, rec.id); };
            ed.setAttribute("title", wvStr("weavero-people-pane-note-open", null, null));
            ed.addEventListener("click", () => { const sel = win.getSelection(); if (!sel || sel.isCollapsed) go(); });
            ed.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); go(); } }, true);
        }
        /** Whether there was a note before what is typed here; null while nothing is. */
        let hadAt: boolean | null = null;
        const keep = (now: boolean) => {
            const lp = live();
            if (!lp) return;
            const val = String(ed.value || ""), had = wvPpHasNotes(rec);
            if (val !== noteGiven.get(ed) && val !== (rec.notes || "")) {
                wvPpNoteSetText(rec, val);
                lp._wvPpNotePend = rec;
                // The other windows' pages, and here the list's "With notes" count (a redraw after the blur: the focus
                // has gone where the click took it).
                hadAt = hadAt === null ? had : hadAt;
            }
            noteGiven.set(ed, val);
            wvClearTimeout(lp._wvPpNoteT);
            lp._wvPpNoteT = now ? null : wvTimeout(() => { const lp2 = live(); if (lp2) lp2._wvPpNoteFlush(); }, 600);
            if (!now) return;
            lp._wvPpNoteFlush();
            if (hadAt !== null) lp._wvPpNoteChanged(rec, null, hadAt);
            hadAt = null;
        };
        ed.addEventListener("input", () => keep(false));
        ed.addEventListener("blur", () => keep(true));
        this._wvPeoplePaneNoteErr();
        sec.addEventListener("toggle", () => { const vv: { paneNotesOpen?: boolean } | null = this._wvPeopleViewOf(win); if (vv) vv.paneNotesOpen = sec.hasAttribute("open"); });
    }

    /** The side panes' Notes while the note typed there is not on the disk: the note editors' line (people-notes.ts
     *  _wvPpNoteErrLine), over the field. */
    _wvPeoplePaneNoteErr() {
        const P = live();
        for (const win of P ? wvMainWins() as Window[] : []) {
            const r: HTMLElement | null = this._wvPeopleRootOf(win);
            const body = r ? r.querySelector(".wv-pp-pane [data-wv-pp-sec='pane-notes'] .wv-pp-notesbody") : null;
            const pane = body ? body.closest("[data-wv-pp-person]") : null;
            if (!P || !body || !pane) continue;
            const line = body.querySelector(":scope > .wv-pp-noteerr"), rec = P._wvPpNotePend;
            if (!P._wvPpNoteErr || !rec || rec.id !== pane.getAttribute("data-wv-pp-person")) { if (line) line.remove(); continue; }
            if (line) continue;
            const p = wvHtmlEl(win.document, "p", "wv-pp-noteerr", wvStr("weavero-people-note-unsaved", null, null)) as HTMLElement;
            p.setAttribute("role", "alert");
            body.insertBefore(p, body.firstChild);
        }
    }

    /** The note of `rec` has changed: the field of every side pane on them shows it, made again when the note got a format
     *  or lost its last one. (A pane's own typing is in the note already: nothing to do there.) */
    _wvPeoplePaneNotesSync(rec: WvPpRecord) {
        for (const win of wvMainWins() as Window[]) {
            try {
                const r: HTMLElement | null = this._wvPeopleRootOf(win);
                const pane = r ? r.querySelector(".wv-pp-pane[data-wv-pp-person='" + win.CSS.escape(rec.id) + "']") : null;
                const box = pane ? pane.querySelector("[data-wv-pp-sec='pane-notes']") : null;
                const ed = box ? box.querySelector("[data-wv-pp-panenotes]") as (Element & { value: string }) | null : null;
                if (!pane || !box || !ed) continue;
                if (ed.hasAttribute("readonly") !== wvPpNoteFormatted(rec)) { this._wvPeoplePaneNotes(win, pane, rec, box); continue; }
                if (String(ed.value || "") === (rec.notes || "")) continue;
                ed.value = rec.notes || "";
                noteGiven.set(ed, String(ed.value || ""));
            }
            catch (e) { Zotero.debug("[Weavero] people pane notes err: " + (e instanceof Error ? e.message : "")); }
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
     *  the result unremembered, read again at the next draw. Read-only.
     *  `caps`: the lists' lengths (the tab's are longer, WV_PW_TAB_CAPS); each set
     *  of caps is remembered apart, so the pane and the tab never undo each other. */
    _wvPeoplePaneWorks(rec: WvPpRecord, caps?: WvPwCaps): WvPwSummary | null {
        const P = this;
        const cur: WvPpLibCur | null = P._wvPpLibIx;
        if (!cur) return null;
        const forms = wvPpNameForms(rec);
        const sig = cur.ver + "|" + rec.last + "|" + rec.first + "|" + forms.join("\u0001") + "|" + wvPpRejectedForms(rec).join("\u0001");
        let memo: Map<string, { sig: string; sum: WvPwSummary }> | null = P._wvPpWorksMemo;
        if (!memo) { memo = new Map(); P._wvPpWorksMemo = memo; }
        const mkey = caps ? rec.id + "|" + [caps.coauthors, caps.venues, caps.collections, caps.latest].join(",") : rec.id;
        const m = memo.get(mkey);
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
                    authors, collections: (it.getCollections() || []).map(Number), key: cur.idents.get(Number(it.id)),
                });
            }
            catch (e) { complete = false; }
        }
        const self = [{ last: rec.last, first: rec.first }, ...forms.map(wvPpSplitName)];
        const sum = wvPwSummarize(items, self, caps, wvPwCollName);
        if (complete) memo.set(mkey, { sig, sum });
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
        const cur: WvPpLibCur | null = this._wvPpLibIx;
        if (!cur) return [];
        return this._wvPpIdsPending(wvPpLibStatOf(rec, cur.ix).items || []);
    }

    /** The libraries of the items `ids` that Zotero has not loaded yet, but for one whose load failed. */
    _wvPpIdsPending(ids: readonly number[]): number[] {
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
    async _wvPeoplePaneWorksReady(rec: WvPpRecord): Promise<void> { return this._wvPpLibsReady(this._wvPeoplePaneWorksPending(rec)); }

    /** The same for the libraries `libs` (_wvPpIdsPending). */
    async _wvPpLibsReady(libs: readonly number[]): Promise<void> {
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
                // The tab's view mode shows the same block (DEC-46): drawn again there.
                if (r && r.querySelector("[data-wv-pp-track='main'] [data-wv-pp-libitems]") && r.querySelector("[data-wv-pp-record='" + id + "']")) { lp._wvPeopleTabRender(win); return; }
                if (!pane || pane.getAttribute("data-wv-pp-person") !== id) return;
                // An input method is composing in the pane: drawn when it has done (people.ts _wvPeopleImeWatch).
                if (v.ime && v.ime.isConnected && pane.contains(v.ime)) { v.imeDraw = true; return; }
                // The note or a new tag being typed there keeps the caret. Guard: test/people-draft.spec.js.
                const top = pane.scrollTop, focus = wvFocusKeep(pane);
                lp._wvPeoplePaneFill(win);
                pane.scrollTop = top;
                focus();
            }
            catch (e) { Zotero.debug("[Weavero] people pane works wait err: " + (e instanceof Error ? e.message : "")); }
        });
    }

    /** The pane's part on what your libraries hold of `rec` (the file's
     *  header): the section's title (how many items), then -- each only when
     *  there is something to show -- the works, their span and where they
     *  are; the chart; the co-authors; the venues and collections; the latest
     *  works; Show All in the Items List. `caps`: the lists' lengths (the tab's
     *  view mode passes WV_PW_TAB_CAPS; the pane, none: lib/people-works.ts CAPS). */
    _wvPeoplePaneWorksSec(win: Window, pane: HTMLElement, rec: WvPpRecord, v: { paneRO?: { disconnect(): void } | null }, caps?: WvPwCaps) {
        const doc = win.document;
        const lib = wvHtmlEl(doc, "div", "wv-pp-sec", undefined, pane) as HTMLElement;
        lib.setAttribute("data-wv-pp-libitems", "true");
        this._wvPeoplePaneWorksFill(win, lib, rec, v, caps);
    }

    /** The page's block `lib` of researcher `id` drawn again: other papers, or another choice of them (people-scope.ts). */
    _wvPeoplePaneWorksRedraw(win: Window, lib: HTMLElement, id: string) {
        const pv = this._wvPeopleViewOf(win), rec: WvPpRecord | null = this._wvPeopleGetRec(id);
        if (!pv || !rec) return;
        const tc: { paneRO?: { disconnect(): void } | null; paneDraw?: (() => void) | null } = pv.tabChart || (pv.tabChart = {});
        try { if (tc.paneRO) tc.paneRO.disconnect(); } catch (e) {}
        tc.paneRO = tc.paneDraw = null;
        lib.textContent = "";
        this._wvPeoplePaneWorksFill(win, lib, rec, tc, WV_PW_TAB_CAPS);
        // The page is in place: measured at once (as people.ts draws it after the page's first fill).
        const draw = tc.paneDraw as (() => void) | null;
        if (draw) draw();
        this._wvPeopleWfMark(win);
    }

    /** The block's content (_wvPeoplePaneWorksSec), on the page from the papers chosen there (people-scope.ts) once the
     *  Publications are read. */
    _wvPeoplePaneWorksFill(win: Window, lib: HTMLElement, rec: WvPpRecord, v: { paneRO?: { disconnect(): void } | null }, caps?: WvPwCaps) {
        const doc = win.document;
        const known = caps ? this._wvPeopleScopeOf(win, rec.id) : null;
        // The Publications are being read: the block waits for their numbers rather than show others first.
        if (known === undefined && wvPpIds(rec, "openalex").length && !wvPpPopOf(win)) {
            lib.setAttribute("data-wv-pp-scwait", "true");
            wvPpChartHold(wvHtmlEl(doc, "div", "wv-pp-wkchart", undefined, lib) as HTMLElement, chartPlots.get(win) || WV_PW_PLOT.min);
            return;
        }
        lib.removeAttribute("data-wv-pp-scwait");
        if (caps) this._wvPeopleScopeDrawn(win, lib, rec.id);
        if (caps && known) { this._wvPeoplePaneScoped(win, lib, rec, v, caps); return; }
        const stats = this._wvPeopleLibStats();
        const st = stats && stats.get(rec.id);
        // Named for how it counts (DEC-46 counts, MJT 2026-12-11): your items with an author of this name, so that
        // it never reads as the same measure as the Publications' "N of M OpenAlex works found in your libraries".
        // On the page (`caps`) the tab over it names it (people-ptabs.ts, notetop140); with nothing counted it says so.
        const ttl = caps && st && st.n ? null : wvHtmlEl(doc, "div", "wv-pp-sectitle", st && st.n ? wvStr("weavero-people-pane-lib-title", null, null) : wvStr("weavero-people-dupe-items", { count: 0 }, null), lib);
        if (ttl) ttl.setAttribute("data-wv-pp-libtitle", st && st.n ? "byname" : "none");
        if (!st || !st.n) return;
        // A library's items not loaded yet: "Loading…", the pane filled again once they are.
        if (this._wvPeoplePaneWorksPending(rec).length) {
            // The index's count stays while the works are read.
            wvHtmlEl(doc, "div", "wv-pp-wkitems", wvStr("weavero-people-pane-wk-items", { count: st.copies }, null), lib).setAttribute("data-wv-pp-wkitems", String(st.copies));
            const wait = wvHtmlEl(doc, "div", "wv-pp-muted", wvStr("weavero-common-loading", null, null), lib);
            wait.setAttribute("data-wv-pp-wk", "loading");
            this._wvPeoplePaneWorksWait(win, rec.id);
            return;
        }
        const sum: WvPwSummary | null = this._wvPeoplePaneWorks(rec, caps ? wkCaps(win, rec.id, caps) : undefined);
        if (!sum || !sum.works) return;
        // 1. How many works, their span, where they are.
        // In a clip box: the dot of the part that starts a line falls outside it (the CSS above, ppage140).
        const head = wvHtmlEl(doc, "div", "wv-pp-wkhead", undefined, wvHtmlEl(doc, "div", "wv-pp-wkheadclip", undefined, lib));
        head.setAttribute("data-wv-pp-wkhead", "true");
        // How they are counted, said once for the section (srctip140): not on every chip under it.
        head.setAttribute("title", wvStr("weavero-people-from-byname", null, null));
        // "293 items · 276 works": the items found by the name, then the works they make (a work's copies counted once).
        wvHtmlEl(doc, "span", "wv-pp-wkitems", wvStr("weavero-people-pane-wk-items", { count: st.copies }, null), head).setAttribute("data-wv-pp-wkitems", String(st.copies));
        wvHtmlEl(doc, "span", "wv-pp-wkn", wvStr("weavero-people-pane-wk-count", { count: sum.works }, null), head);
        if (sum.first != null) wvHtmlEl(doc, "span", "wv-pp-wkspan", sum.first === sum.last ? String(sum.first) : sum.first + "–" + sum.last, head);
        // "3 in My Library · 2 in group libraries": two parts, so that a narrow pane breaks the line at its "·" (every
        // locale writes it " · "; one part where a translation does not).
        for (const part of wvStr("weavero-people-pane-wk-split", { mine: sum.mine, groups: sum.groups }, null).split(" · ")) wvHtmlEl(doc, "span", "wv-pp-wksplit", part, head);
        // 2. The works per year.
        // In the tab's view mode (`caps`) the parts filter the Publications below (people-wfilter.ts, ppcols140 part 10,
        // MJT 2026-12-20 15:37: "All the top buttons here should work as filters for the list of publications below").
        const wf = !!caps;
        if (sum.years.length) this._wvPeoplePaneChart(win, lib, sum, v, wf);
        this._wvPeoplePaneWkLists(win, lib, rec, sum, caps);
        // 5. The latest works: their own section after this one (_wvPeoplePaneLatest, ppage140 cut 3).
        // 6. Show All in the Items List: removed (popwin140 cut 2, MJT 2026-12-22 08:03 "Wildcard: Publications gets all":
        // the page's Publications list every item found by the name; a search on the name was "too general to be useful
        // for names like Zhang").
    }

    /** The block of the page over its Publications (people-scope.ts): how many papers of the part chosen, their span and
     *  where your copies are; the chart, yours and the others apart; the lists. */
    _wvPeoplePaneScoped(win: Window, lib: HTMLElement, rec: WvPpRecord, v: { paneRO?: { disconnect(): void } | null }, caps: WvPwCaps) {
        const doc = win.document;
        const sum: WvPwSummary | null = this._wvPeopleScopeSum(win, rec.id, wkCaps(win, rec.id, caps));
        if (!sum) return;
        const line = wvHtmlEl(doc, "div", "wv-pp-wkheadrow", undefined, lib);
        const head = wvHtmlEl(doc, "div", "wv-pp-wkhead", undefined, wvHtmlEl(doc, "div", "wv-pp-wkheadclip", undefined, line));
        head.setAttribute("data-wv-pp-wkhead", "true");
        head.setAttribute("title", wvStr("weavero-people-scope-how", null, null));
        // At least so many, while OpenAlex's list was read in part and its papers are among those shown.
        const cut: WvPpCut | null = this._wvPeopleScopeCut(win, rec.id, true);
        wvHtmlEl(doc, "span", "wv-pp-wkn", cut ? wvStr("weavero-people-scope-least", { count: sum.works }, null) : wvStr("weavero-people-pane-wk-count", { count: sum.works }, null), head).setAttribute("data-wv-pp-scn", String(sum.works));
        if (sum.first != null) wvHtmlEl(doc, "span", "wv-pp-wkspan", sum.first === sum.last ? String(sum.first) : sum.first + "–" + sum.last, head);
        // The choice of papers over the block names the chart's two parts (people-scope.ts); the legend, what it does not.
        const legend = sum.years.length > 0 && !!cut;
        if (sum.mine || sum.groups) {
            // Beside the legend they give way first (people-scope.ts, the CSS): a box of their own.
            const at = legend ? wvHtmlEl(doc, "div", "wv-pp-wkhead wv-pp-wksplits", undefined, line) : head;
            for (const part of wvStr("weavero-people-pane-wk-split", { mine: sum.mine, groups: sum.groups }, null).split(" · ")) wvHtmlEl(doc, "span", "wv-pp-wksplit", part, at);
        }
        if (legend) {
            const u = wvHtmlEl(doc, "span", undefined, wvStr("weavero-people-scope-part", { part: "unread" }, null), wvHtmlEl(doc, "div", "wv-pp-wklegend", undefined, line));
            u.setAttribute("data-wv-pp-part", "unread");
            u.setAttribute("title", wvPpCutSay(cut as WvPpCut));
        }
        if (sum.years.length) this._wvPeoplePaneChart(win, lib, sum, v, true, cut);
        this._wvPeoplePaneWkLists(win, lib, rec, sum, caps);
    }

    /** 3. The co-authors. 4. Where the works sit: the venues, then the collections. Each list its own block, drawn again
     *  alone when its "+N" or its "Show fewer" is clicked (the tab's: `caps`). */
    _wvPeoplePaneWkLists(win: Window, lib: HTMLElement, rec: WvPpRecord, sum: WvPwSummary, caps?: WvPwCaps) {
        const doc = win.document;
        for (const kind of WK_LISTS) {
            if (!sum[kind].length) continue;
            const b = wvHtmlEl(doc, "div", "wv-pp-wkblock", undefined, lib);
            b.setAttribute("data-wv-pp-wk", kind);
            this._wvPeoplePaneWkFill(win, b, rec, kind, caps, sum);
        }
    }

    /** One list of the block -- the co-authors, the venues or the collections (`kind`) -- drawn into its block `b`,
     *  emptied first. In the tab (`caps`: the short lists' lengths) a list with more than it shows ends with "+N", which
     *  opens the whole list in place, in a box of its own height and scroll (`.wv-pp-wkscroll`), with "Show fewer" under
     *  the box, in sight wherever the list is scrolled (pwmore140; MJT 2026-12-22 11:10, "How many of these do you
     *  show?": 12, 8 and 8, and nothing said there were 192, 67 and 20). The precedent: the family tree's "+N" and
     *  "Show fewer" under Trainees (people-lineage.ts _wvLtSumFill) -- its button, its words, its focus rule. What is
     *  open is the window's, for the researcher shown, not saved (wkOpenOf). The side pane (no `caps`): its short lists,
     *  no button. `given`: the summary when the caller has read it; `focus`: the keyboard goes to the list's button. */
    _wvPeoplePaneWkFill(win: Window, b: HTMLElement, rec: WvPpRecord, kind: WkList, caps?: WvPwCaps, given?: WvPwSummary, focus?: boolean) {
        const doc = win.document;
        const wf = !!caps;
        const st = caps ? wkOpenOf(win, rec.id) : null;
        const listed = !!(caps && this._wvPeopleScopeOf(win, rec.id));
        const sum: WvPwSummary | null = given || (caps && this._wvPeopleScopeSum(win, rec.id, wkCaps(win, rec.id, caps))) || this._wvPeoplePaneWorks(rec, caps ? wkCaps(win, rec.id, caps) : undefined);
        if (!sum) return;
        while (b.firstChild) b.firstChild.remove();
        const sub = wvHtmlEl(doc, "div", "wv-pp-wksub", undefined, b);
        const ic = wvHtmlEl(doc, "span", "wv-pp-wkic", undefined, sub);
        ic.setAttribute("data-wv-pp-ic", kind);
        ic.setAttribute("aria-hidden", "true");
        wvHtmlEl(doc, "span", undefined, wvStr(listed ? WK_HEAD_LISTED[kind] : WK_HEAD[kind], null, null), sub);
        // The co-authors and the journals of what was read, while OpenAlex's list is cut; the collections are your libraries' own.
        const cut: WvPpCut | null = listed && kind !== "collections" ? this._wvPeopleScopeCut(win, rec.id, true) : null;
        if (cut) {
            const x = wvHtmlEl(doc, "span", "wv-pp-wkread", wvStr("weavero-people-scope-read", null, null), sub);
            x.setAttribute("title", wvPpCutSay(cut));
        }
        // Papers read before every author was kept (people-scope.ts): said where they count.
        const short = listed && kind === "coauthors" && this._wvPeopleScopeParts(win, rec.id).includes("oa") ? this._wvPeopleScopeShort(win, rec.id) : 0;
        if (short) {
            sub.setAttribute("title", wvStr("weavero-people-scope-first", { count: short }, null));
            sub.setAttribute("data-wv-pp-scshort", String(short));
        }
        // Open only while there is more than the short list holds (the items may have changed since).
        const cap = (caps && caps[kind]) || 0;
        const open = !!(st && caps && st.open.has(kind) && sum.totals[kind] > cap);
        // The journals and the collections: as many as the page had room for, at least the short list.
        const n = kind === "coauthors" || open || !st ? sum[kind].length : Math.min(sum[kind].length, Math.max(cap, st.shown[kind] || 0));
        const more = (open && st && st.more[kind]) || 0;
        if (st) wkDrawn.set(b, { kind, rec: rec.id, sum, cap, n, more, open });
        if (open) b.setAttribute("data-wv-pp-wkopen", "true"); else b.removeAttribute("data-wv-pp-wkopen");
        const box = open ? wvHtmlEl(doc, "div", "wv-pp-wkscroll", undefined, b) : null;
        if (box && more) box.style.setProperty("--wv-pp-wkmore", more + "px");
        let list: HTMLElement;
        if (kind === "coauthors") {
            list = wvHtmlEl(doc, "div", "wv-pp-cochips", undefined, box || b);
            this._wvPeoplePaneWkCoauthors(win, list, rec, sum, wf);
        }
        else {
            list = box ? wvHtmlEl(doc, "div", "wv-pp-wkcols", undefined, box) : b;
            if (kind === "venues") this._wvPeoplePaneWkVenues(win, list, sum, wf, 0, n);
            else this._wvPeoplePaneWkCollections(win, list, sum, wf, 0, n);
            // A collection Zotero no longer knows draws no row: no heading over nothing.
            if (!list.querySelector(".wv-pp-wkrow")) { b.remove(); return; }
        }
        if (!st || !caps) return;
        const toggle = (on: boolean) => {
            if (on) st.open.add(kind); else st.open.delete(kind);
            st.top[kind] = 0;
            const lp = live();
            const now: WvPpRecord | null = lp ? lp._wvPeopleGetRec(rec.id) : null;
            if (!lp || !now) return;
            lp._wvPeoplePaneWkFill(win, b, now, kind, caps, undefined, true);
            const refit = b.parentElement && wkRefit.get(b.parentElement);
            if (refit) refit();
            lp._wvPeopleWfMark(win);
        };
        const button = (cls: string, label: string, on: boolean, host: HTMLElement): HTMLElement => {
            const m = wvHtmlEl(doc, "button", "wv-pp-vbtn " + cls, label, host);
            m.setAttribute("type", "button");
            m.setAttribute("data-wv-pp-wklist", kind);
            m.setAttribute("aria-expanded", on ? "false" : "true");
            m.addEventListener("click", () => toggle(on));
            return m;
        };
        let btn: HTMLElement | null = null;
        const hid = sum.totals[kind] - n;
        if (box) {
            btn = button("wv-pp-wkfewer", wvStr("weavero-people-lt-fewer", null, null), false, wvHtmlEl(doc, "div", "wv-pp-wkfewerrow", undefined, b));
            // A redraw of the page keeps the list where it was read (set once the page is in place: it has no height before).
            const top = st.top[kind] || 0;
            if (top) wvTimeout(() => { try { if (box.isConnected) box.scrollTop = top; } catch (e) {} }, 0);
            box.addEventListener("scroll", () => { if (box.isConnected) st.top[kind] = box.scrollTop; });
        }
        else if (hid > 0 || (kind !== "coauthors" && sum.totals[kind] > cap)) {
            // All shown, more than the short list: the button waits out of sight for less room (_wvPeoplePaneWkShow).
            btn = button("wv-pp-wkplus", "+" + hid, true, kind === "coauthors" ? list : wvHtmlEl(doc, "div", "wv-pp-wkplusrow", undefined, b));
            btn.setAttribute("title", wvStr(WK_MORE[kind], { count: hid }, null));
            if (!hid) { btn.parentElement!.hidden = true; btn = null; }
        }
        // The keyboard stays where it was: on "Show fewer" once the list opens, on its "+N" once it closes.
        if (focus && btn) try { btn.focus(); } catch (e) {}
    }

    /** The journals' or the collections' block `b` with `n` rows, an opened one's box `more` px higher: rows added or
     *  taken off at the end, the others untouched, its "+N" what is still hidden. False when it has them already. */
    _wvPeoplePaneWkShow(win: Window, b: HTMLElement, n: number, more: number): boolean {
        const d = wkDrawn.get(b);
        if (!d || (d.n === n && d.more === more)) return false;
        const st = wkOpenOf(win, d.rec);
        const box = b.querySelector(".wv-pp-wkscroll") as HTMLElement | null;
        d.more = more;
        if (d.open) {
            st.more[d.kind] = more;
            if (box) box.style.setProperty("--wv-pp-wkmore", more + "px");
            return true;
        }
        const from = d.n, active = win.document.activeElement;
        d.n = st.shown[d.kind] = n;
        const btn = b.querySelector(".wv-pp-wkplus") as HTMLElement | null, last = btn && btn.parentElement;
        const rows = Array.from(b.querySelectorAll(".wv-pp-wkrow")) as HTMLElement[];
        let refocus = false;
        for (const r of rows.slice(n)) { if (r === active) refocus = true; r.remove(); }
        if (n > from) {
            if (d.kind === "venues") this._wvPeoplePaneWkVenues(win, b, d.sum, true, from, n);
            else this._wvPeoplePaneWkCollections(win, b, d.sum, true, from, n);
            if (last) for (const r of Array.from(b.querySelectorAll(".wv-pp-wkrow")).slice(rows.length)) b.insertBefore(r, last);
        }
        const hid = d.sum.totals[d.kind] - n;
        if (last) last.hidden = !hid;
        if (btn && hid) {
            btn.textContent = "+" + hid;
            btn.setAttribute("title", wvStr(WK_MORE[d.kind], { count: hid }, null));
        }
        // The keyboard on a part that went: to the list's "+N", or to its last row when nothing is hidden any more.
        if (refocus || (btn && btn === active && !hid)) {
            const to = hid ? btn : b.querySelector(".wv-pp-wkrow:nth-last-child(1 of .wv-pp-wkrow)") as HTMLElement | null;
            if (to) try { to.focus(); } catch (e) {}
        }
        return true;
    }

    /** The co-authors' chips of `sum` into `chips`; a researcher of the tab with their avatar, opening their page. */
    _wvPeoplePaneWkCoauthors(win: Window, chips: HTMLElement, rec: WvPpRecord, sum: WvPwSummary, wf: boolean) {
        const doc = win.document;
        // The last names Researchers holds, under any form: only those are looked up (a page's 192 co-authors are not).
        const known = new Set<string>();
        for (const x of this._wvPeopleAllSync() as WvPpRecord[]) {
            for (const n of [x, ...wvPpNameForms(x).map(wvPpSplitName)]) known.add(wvPpLastKey(n.last, n.first));
        }
        for (const c of sum.coauthors) {
            const chip = wvHtmlEl(doc, "span", "wv-pp-cochip", undefined, chips);
            chip.setAttribute("data-wv-pp-coauthor", c.last + ", " + c.first);
            // An initials-only form that fits two people ("Wang J.": Jing and Jun) names no one.
            const hits: Array<{ rec: WvPpRecord; match: string }> = c.ambiguous || !known.has(wvPpLastKey(c.last, c.first)) ? [] : this._wvPeopleFindByName(c.last, c.first).filter((h: { rec: WvPpRecord }) => h.rec.id !== rec.id);
            const who = hits.length && (hits[0].match === "exact" || hits.length === 1) ? hits[0].rec : null;
            const name = wvPpNameAs(c, "first");
            wvRichTipSet(chip, { head: wvRichTipHead(name), count: wvStr("weavero-people-pane-wk-coauthor-tip", { count: c.n }, null),
                hints: who ? [wvStr("weavero-people-pane-wk-coauthor-open", null, null)] : [] }, tipNow(win));
            if (wf) {
                // A filter: a click shows their publications only, Alt+click hides them; their page is in the
                // right-click menu (the old click), where the parts do not filter, the click still opens it.
                const id = who ? who.id : null;
                const openPage = id ? () => { const lp = live(); if (lp) lp._wvPeopleTableOpen(win, id, false); } : null;
                chip.setAttribute("role", "button");
                chip.setAttribute("tabindex", "0");
                if (who) {
                    const av = wvHtmlEl(doc, "span", "wv-pp-avatar", wvPpInitials(who.last, who.first), chip);
                    av.setAttribute("aria-hidden", "true");
                    av.style.setProperty("--wv-pp-hue", String(this._wvPeopleHue(who.last + " " + who.first)));
                    chip.setAttribute("data-wv-pp-person", who.id);
                }
                this._wvPeopleWfWire(win, chip, "coauthor", [c.last + ", " + c.first], openPage, openPage ? (pop: Element) => {
                    const lp = live();
                    if (lp) lp._wvPeopleWfMenuItem(win, pop, "weavero-people-wf-open-page", "open-page", openPage);
                } : null);
            }
            else if (who) {
                const av = wvHtmlEl(doc, "span", "wv-pp-avatar", wvPpInitials(who.last, who.first), chip);
                av.setAttribute("aria-hidden", "true");
                av.style.setProperty("--wv-pp-hue", String(this._wvPeopleHue(who.last + " " + who.first)));
                chip.setAttribute("role", "link");
                chip.setAttribute("tabindex", "0");
                chip.setAttribute("data-wv-pp-person", who.id);
                const id = who.id;
                const go = () => { const lp = live(); if (lp) lp._wvPeopleTableOpen(win, id, false); };
                chip.addEventListener("click", go);
                chip.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
            }
            wvHtmlEl(doc, "span", "wv-pp-coname", c.label, chip);
            wvHtmlEl(doc, "span", "wv-pp-cocount", String(c.n), chip);
        }
    }

    /** The bar of a venue's or a collection's row: its count's share of the largest of the list.
     *  Each row's count drawn too (ppage140 cut 5, MJT 2026-12-20 22:57: "Do journals have an icon that would make this
     *  part more visual?" -- no usable logos: Wikidata has one for 1 journal in 7, OpenAlex none): a thin bar along the
     *  row's foot from its left edge, its length the count's share of the block's largest (that one full), in the
     *  works chart's blue; every bar starts at the same place, the names keep their room. */
    _wvPeoplePaneWkShare(row: HTMLElement, n: number, max: number) {
        const bar = wvHtmlEl(row.ownerDocument, "span", "wv-pp-wkshare", undefined, row);
        bar.setAttribute("aria-hidden", "true");
        bar.setAttribute("data-wv-pp-share", String(n));
        bar.style.width = (max > 0 ? Math.min(100, n / max * 100) : 0) + "%";
    }

    /** The venues' rows of `sum` into `b`, those from `from` up to `to`. */
    _wvPeoplePaneWkVenues(win: Window, b: HTMLElement, sum: WvPwSummary, wf: boolean, from: number, to: number) {
        const doc = win.document;
        const vmax = Math.max(...sum.venues.map((x) => x.n));
        for (const x of sum.venues.slice(from, to)) {
            const row = wvHtmlEl(doc, "div", "wv-pp-wkrow", undefined, b);
            wvRichTipSet(row, { head: wvRichTipHead(x.name), count: wvStr("weavero-people-pane-wk-count", { count: x.n }, null) }, tipNow(win));
            wvHtmlEl(doc, "span", "wv-pp-wkname", x.name, row);
            wvHtmlEl(doc, "span", "wv-pp-wkcount", String(x.n), row);
            this._wvPeoplePaneWkShare(row, x.n, vmax);
            if (wf) {
                row.setAttribute("role", "button");
                row.setAttribute("tabindex", "0");
                this._wvPeopleWfWire(win, row, "venue", [x.name], null, null);
            }
        }
    }

    /** The collections' rows of `sum` into `b`, those from `from` up to `to` (where the parts do not filter, a click shows the collection in the library tab). */
    _wvPeoplePaneWkCollections(win: Window, b: HTMLElement, sum: WvPwSummary, wf: boolean, from: number, to: number) {
        const doc = win.document;
        const cols: Array<{ id: number; n: number; name: string; library: string }> = [];
        for (const x of sum.collections.slice(from, to)) {
            try {
                const c = Zotero.Collections.get(x.id);
                if (!c) continue;
                let library = "";
                try { library = String(Zotero.Libraries.get(c.libraryID).name || ""); } catch (e) {}
                cols.push({ id: x.id, n: x.n, name: String(c.name || ""), library });
            }
            catch (e) {}
        }
        if (!cols.length) return;
        const cmax = Math.max(...sum.collections.map((x) => x.n));
        for (const x of cols) {
            const row = wvHtmlEl(doc, "div", "wv-pp-wkrow", undefined, b);
            row.setAttribute("role", "link");
            row.setAttribute("tabindex", "0");
            row.setAttribute("data-wv-pp-coll", String(x.id));
            wvRichTipSet(row, { head: wvRichTipHead(x.name), count: wvStr("weavero-people-pane-wk-count", { count: x.n }, null),
                hints: [wvStr("weavero-people-pane-wk-collection-tip", { library: x.library }, null)] }, tipNow(win));
            wvHtmlEl(doc, "span", "wv-pp-wkname", x.name, row);
            wvHtmlEl(doc, "span", "wv-pp-wkcount", String(x.n), row);
            this._wvPeoplePaneWkShare(row, x.n, cmax);
            const go = () => { const lp = live(); if (lp) lp._wvPeoplePaneCollection(win, x.id); };
            if (wf) {
                // A filter (part 10); Show in Library, the old click, in its right-click menu.
                row.setAttribute("role", "button");
                this._wvPeopleWfWire(win, row, "coll", [String(x.id)], go, (pop: Element) => {
                    const lp = live();
                    if (lp) lp._wvPeopleWfMenuItem(win, pop, "weavero-people-wf-show-lib", "show-lib", go);
                });
            }
            else {
                row.addEventListener("click", go);
                row.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); go(); } });
            }
        }
    }

    /** The pane's Latest works (ppage140 cut 3, MJT 2026-12-20 22:24: "I need to see in the latest works if the papers
     *  are in my library or not", answer "OpenAlex latest + mark (Recommended)"): their own section after "In your
     *  libraries, by author name" (that heading counts by name; these rows come from OpenAlex too). In the side pane
     *  only (ppage140, MJT 21:37; supersedes DEC-46 Q11).
     *  - At once, your libraries' latest works by this name (lib/people-works.ts, newest first), each with the
     *    Publications table's mark: what the pane shows without OpenAlex (no OpenAlex works cached, the works not read
     *    yet), never a spinner.
     *  - Then, once the researcher's cached OpenAlex works are read: the same rows the page's Publications list holds
     *    (people.ts _wvPeopleRenderWorks: its cache, its matcher _wvPeopleWorksInLib -- the view's memo shared --, its
     *    row facts _wvPeopleWorkInfo), newest first, as many as before: the mark where the table draws it (before the
     *    year), a work you have opening its item (its card, x N for its copies), a work you lack a link to its page
     *    (the DOI, else OpenAlex) and the References' Add button (add-missing.ts _wvAmRowButton) when the work has a DOI.
     *  - No OpenAlex works read while OpenAlex refuses (oakey140's hold): its one line (people.ts _wvOaLimitLine).
     *  It asks nothing of the network itself: the works are Refresh's (people.ts _wvPeopleRefresh, through _wvOaGet). */
    _wvPeoplePaneLatest(win: Window, pane: HTMLElement, rec: WvPpRecord, v: object) {
        const doc = win.document;
        let sum: WvPwSummary | null = null;
        try { if (!this._wvPeoplePaneWorksPending(rec).length) sum = this._wvPeoplePaneWorks(rec); } catch (e) {}
        const lib = (sum && sum.latest) || [];
        const sec = wvHtmlEl(doc, "div", "wv-pp-sec wv-pp-latest", undefined, pane);
        sec.setAttribute("data-wv-pp-sec", "latest");
        // The title says whose list this is, its tooltip where from and of which day (MJT 2026-12-23 21:49: "The source
        // should always go to tooltip"): the rows change when OpenAlex's are read, the title with them (citehead140 part 2, MJT 2026-12-22 15:06, "a confusion ... between the data in my library and the data
        // available from online sources").
        const title = wvHtmlEl(doc, "div", "wv-pp-sectitle", undefined, sec);
        const titled = (source: "library" | "openalex", date: string) => {
            title.textContent = wvStr("weavero-people-pane-wk-latest", { source }, null);
            title.setAttribute("data-wv-pp-latest-src", source);
            if (source === "openalex") wvPpTipStop(title, wvPpFromTipOa(date), true);
        };
        titled("library", "");
        const list = wvHtmlEl(doc, "div", "wv-pp-wkblock", undefined, sec);
        list.setAttribute("data-wv-pp-wk", "latest");
        list.setAttribute("data-wv-pp-latest-src", "library");
        this._wvPeoplePaneLatestKeys(list);
        const cap = WV_PW_TAB_CAPS.latest;
        for (const w of lib) {
            let it: WvZItem | null = null;
            try { it = Zotero.Items.get(w.best) || null; } catch (e) {}
            if (!it) continue;
            const lp = live();
            const r = lp ? lp._wvPeopleWorkInfo({ id: "item-" + it.id, doi: "", title: w.title, year: w.year, venue: "", authors: [], nAuthors: 0 }, w.ids) : null;
            if (r) this._wvPeoplePaneLatestRow(win, list, { title: w.title, year: w.year, ids: w.ids, r, workId: "", item: it, w: null });
        }
        if (!list.firstChild) sec.hidden = true;
        // OpenAlex's latest, read after the pane is drawn.
        const recId = rec.id;
        (async () => {
            const lp = live();
            if (!lp) return;
            const cache = wvPpCacheOf(rec, await lp._wvPeopleCacheRead(recId));
            const cached: WvPpWork[] | null = cache && Array.isArray(cache.works) ? cache.works : null;
            const works = cached ? cached.filter((w) => w && !wvPpWorkIsDoiOnly(w)) : null;
            if (!list.isConnected) return;
            if (!works || !works.length) {
                // No OpenAlex works read yet while OpenAlex refuses (its daily limit, a refused key: oakey140,
                // `_wvOaLimitLine`): its one muted line, under your libraries' latest when there are some, so the
                // section says why OpenAlex's are missing; nothing when OpenAlex is not refusing (the section as before).
                if (lp._wvOaLimitLine(doc, sec)) sec.hidden = false;
                return;
            }
            // The page's memo of the matches (people.ts _wvPeopleWorksMatched), so the two never differ.
            const memo = (v as { works?: Map<string, { key: string; inLib: Map<string, number[]> | null }> }).works;
            const inLib: Map<string, number[]> = await lp._wvPeopleWorksMatched(memo, recId, works, wvPpWorksDate(cache));
            if (!list.isConnected) return;
            // Newest first; a work without a year last; OpenAlex's order kept within a year.
            const order = works.map((w, i) => ({ w, i })).sort((a, b) => (b.w.year || -1) - (a.w.year || -1) || a.i - b.i);
            const n = Math.max(lib.length, Math.min(cap, works.length));
            list.textContent = "";
            const day = wvPpWorksDate(cache).slice(0, 10);
            titled("openalex", day);
            for (const { w } of order.slice(0, n)) {
                const ids = inLib.get(w.id) || null;
                const r = lp._wvPeopleWorkInfo(w, ids);
                let it: WvZItem | null = null;
                try { it = ids && ids.length ? Zotero.Items.get(ids[0]) || null : null; } catch (e) {}
                this._wvPeoplePaneLatestRow(win, list, { title: w.title || w.doi || w.id, year: w.year, ids: ids || [], r, workId: w.id, item: it, w, venue: wvPpWtCite(r), from: wvPpFromTipOa(day) });
            }
            list.setAttribute("data-wv-pp-latest-src", "openalex");
            sec.hidden = !list.firstChild;
        })().catch((e: unknown) => Zotero.debug("[Weavero] people pane latest err: " + (e instanceof Error ? e.message : "")));
    }

    /** One Latest works row (_wvPeoplePaneLatest): the year, then two lines -- the title (x N for copies) and the
     *  authors and journal, muted --, the mark at the row's end on the year's line. It acts as a Publications row does
     *  (citehead140 part 2, one double-click everywhere; until then one click left the page): a click selects it, a
     *  double-click or Enter opens the paper's file, or its page when you lack it, a middle-click opens it in the
     *  background, a right-click its menu (Show in Library in it). A work you have (`item`): its card under the pointer.
     *  A work you lack: the Add button at the row's end on hover. */
    _wvPeoplePaneLatestRow(win: Window, list: HTMLElement, d: { title: string; year: number | null; ids: number[]; r: WvPpWorkRowLike; workId: string; item: WvZItem | null; w: WvPpWork | null; venue?: string; from?: string }) {
        const doc = win.document;
        const row = wvHtmlEl(doc, "div", "wv-pp-wklatest", undefined, list);
        row.setAttribute("role", "option");
        row.setAttribute("aria-selected", "false");
        row.setAttribute("tabindex", "0");
        row.setAttribute("data-in", d.ids.length ? "true" : "false");
        row.setAttribute("data-wv-pp-kind", d.r.kind);
        if (d.workId) row.setAttribute("data-wv-pp-work", d.workId);
        if (d.r.url) row.setAttribute("data-wv-url", d.r.url);
        row.setAttribute("data-wv-pp-copies", String(d.ids.length));
        // The Publications table's mark and its words (people-wtable.ts, the "lib" column), placed as there: its own
        // place at the row's end, as Zotero's Attachments column (ptable140 cut 3; master 2026-12-20 23:31, one rule
        // for the two) -- appended last, below; on the year's line, never over the year's digits (MJT 2026-12-14,
        // "the dot covering the year: 026").
        // Built unattached (appended last), through the one HTML builder (lib/dom.ts; guard: test/lib-helpers.spec.js).
        const mk = wvHtmlEl(doc, "span", "wv-pp-wmark");
        wvPpMarkDraw(doc, mk, { kind: d.r.kind, ids: d.ids, w: d.w || undefined });
        wvHtmlEl(doc, "span", "wv-pp-wkyear", d.year != null ? String(d.year) : "", row);
        const main = wvHtmlEl(doc, "span", "wv-pp-wkmain", undefined, row);
        const head = wvHtmlEl(doc, "span", "wv-pp-wkthead", undefined, main);
        wvTitleInto(wvHtmlEl(doc, "span", "wv-pp-wktitle", undefined, head) as HTMLElement, d.title);
        if (d.ids.length > 1) {
            const dup = wvHtmlEl(doc, "span", "wv-pp-wkdup", "×" + d.ids.length, head);
            // No title: the row's card names every copy and its library (a title would rise over it).
            dup.setAttribute("aria-label", wvStr("weavero-people-pane-wk-copies", { count: d.ids.length }, null));
        }
        // The authors and the journal, muted (ppcols140 part 13), on the second line: your copy's when you have it, else
        // OpenAlex's, as the Publications rows write them.
        let by = { authors: "", venue: "" };
        if (d.item) by = wvPpLatestBy(d.item);
        else if (d.w) {
            const names = (d.w.authors || []).map((a) => wvPpSplitName(a).last || a);
            by = { authors: names.slice(0, 3).join(", ") + (d.w.nAuthors > 3 || names.length > 3 ? ", …" : ""), venue: d.venue || "" };
        }
        if (by.authors || by.venue) {
            const rest = wvHtmlEl(doc, "span", "wv-pp-wkrest", undefined, main);
            if (by.authors) wvHtmlEl(doc, "span", "wv-pp-wkauth", by.authors, rest);
            if (by.venue) wvHtmlEl(doc, "span", "wv-pp-wkvenue", by.venue, rest);
        }
        const url = d.r.url;
        const how = wvOpenHow({ ids: d.ids, url });
        row.setAttribute("data-wv-pp-open", how);
        if (d.item) {
            // The item's card, every copy of the work (people.ts _wvPeopleLinkTip); what a double-click opens at its foot.
            this._wvPeopleLinkTip(row, url, { items: d.ids, foot: wvOpenTip(how) });
        }
        else {
            // A work you lack: its page. The tooltip says what a double-click does, the Publications table's words, then
            // the address (MJT 2026-11-25: "must show the link in the tooltip"; people.ts _wvPeopleLinkTip).
            if (url) this._wvPeopleLinkTip(row, url, { text: wvOpenTip(how), from: d.from });
            else if (d.from) row.setAttribute("title", d.from);
            // The References' Add button on hover (add-missing.ts), when it can add the work (a DOI).
            const lp = live();
            const w = d.w;
            // Its copy in a library not loaded yet is a copy: nothing to add.
            if (w && w.doi && lp && !d.ids.length) {
                // The References rows' button (refs.ts: a span.wv-refs-btn, role button, its icon and words from
                // add-missing.ts _wvAmRowButton), at the row's end, hidden at rest and never removed (nothing moves).
                const b = wvHtmlEl(doc, "span", "wv-refs-btn wv-pp-wkadd", undefined, row);
                b.setAttribute("role", "button");
                b.setAttribute("tabindex", "0");
                b.setAttribute("data-wv-refs-act", "add");
                b.setAttribute("data-wv-am", "add");
                const ids = { doi: w.doi };
                if (!lp._wvAmRowButton(doc, b, win, ids)) b.remove();
                else {
                    b.setAttribute("aria-label", b.getAttribute("title") || "");
                    b.addEventListener("click", (e: MouseEvent) => {
                        e.stopPropagation();
                        const p = live();
                        if (p) p._wvAmAdd(win, ids, String(w.title || "")).catch(() => {});
                    });
                    b.addEventListener("keydown", (e: KeyboardEvent) => {
                        e.stopPropagation();
                        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); const p = live(); if (p) p._wvAmAdd(win, ids, String(w.title || "")).catch(() => {}); }
                    });
                }
            }
        }
        // The mark last: after the Add button (shown on hover, in its kept place), at the row's end.
        row.appendChild(mk);
        const open = (e: MouseEvent | KeyboardEvent) => { const lp = live(); if (lp) lp._wvPeopleWorkOpen(win, d.r, e, row); };
        wvPpWorkRowOf.set(row, { r: d.r, open });
        const onButton = (e: Event) => { const t = e.target as Element | null; return !!(t && typeof t.closest === "function" && t.closest(".wv-refs-btn")); };
        const select = () => {
            for (const o of Array.from(list.children)) o.setAttribute("aria-selected", o === row ? "true" : "false");
            try { row.focus({ preventScroll: true }); } catch (e) {}
        };
        // Zotero's items list selects on the press, the right button included.
        row.addEventListener("mousedown", (e: MouseEvent) => { if ((e.button === 0 || e.button === 2) && !onButton(e)) select(); });
        row.addEventListener("focus", () => { if (row.getAttribute("aria-selected") !== "true") select(); });
        row.addEventListener("dblclick", (e: MouseEvent) => { if (e.button === 0 && !onButton(e)) open(e); });
        row.addEventListener("auxclick", (e: MouseEvent) => { if (e.button === 1 && !onButton(e)) open(e); });
        row.addEventListener("contextmenu", (e: MouseEvent) => {
            e.preventDefault();
            const lp = live();
            if (lp) lp._wvPeopleWorkMenu(win, row, [e.screenX, e.screenY]);
        });
        row.addEventListener("keydown", (e: KeyboardEvent) => {
            if (e.target !== row) return;
            if (e.key === "Enter") { e.preventDefault(); open(e); }
            else if (e.key === "ContextMenu" || (e.key === "F10" && e.shiftKey)) { e.preventDefault(); const lp = live(); if (lp) lp._wvPeopleWorkMenu(win, row, null); }
        });
    }

    /** Latest publications as a list of one selection (its rows: _wvPeoplePaneLatestRow): Up and Down go from row to row. */
    _wvPeoplePaneLatestKeys(list: HTMLElement) {
        list.setAttribute("role", "listbox");
        list.setAttribute("aria-label", wvStr("weavero-people-sec-works", null, null));
        list.addEventListener("keydown", (e: KeyboardEvent) => {
            const d = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
            if (!d || e.shiftKey || e.altKey || wvAccelAny(e)) return;
            const rows = Array.from(list.children) as HTMLElement[];
            const i = rows.indexOf(e.target as HTMLElement);
            if (i < 0) return;
            e.preventDefault();
            const next = rows[i + d];
            if (next) next.focus();
        });
    }

    /** The outside sources this researcher's page shows data from (ppage140), in WV_PP_SRC_LINE's order, each with
     *  the link to the person's record there when known (their identifier at that source, the page a value was read
     *  from), else the source's home page:
     *  - every source of a value of the record not rejected (facts, identifiers, links, names), the user's own and
     *    Weavero's local ones ("me", "items", the alerts file) left out;
     *  - OpenAlex when the Publications come from it (the cache's works), Semantic Scholar and Google Scholar when
     *    the Publications' head shows their figures (`cache`: people.ts _wvPeopleCacheRead);
     *  - the Academic Family Tree when its extract knows the person (the family card's credit line says so too). */
    _wvPeopleDataSources(rec: WvPpRecord, cache: { works?: unknown[]; epmc?: { works?: unknown }; s2?: { h?: unknown; url?: unknown }; scholar?: { user?: unknown; h?: unknown } } | null): Array<{ key: string; url: string; credit: string }> {
        cache = wvPpCacheOf(rec, cache);
        const seen = new Map<string, string>();
        const note = (k: string, url?: string) => { if (WV_PP_SRC_LINE[k] && (!seen.has(k) || (!seen.get(k) && url))) seen.set(k, url || ""); };
        try {
            for (const l of wvPpLiveLines(rec)) if (l && l.status !== "rejected") note(String(l.source), l.url ? String(l.url) : "");
        }
        catch (e) {}
        if (cache) {
            if (Array.isArray(cache.works) && cache.works.length) note("openalex");
            if (Array.isArray(cache.works) && cache.works.some((w) => !!w && (w as { absSrc?: unknown }).absSrc === "aps")) note("aps");
            if (cache.epmc && Array.isArray(cache.epmc.works) && cache.epmc.works.length) note("epmc");
            if (cache.s2 && typeof cache.s2.h === "number") note("s2", typeof cache.s2.url === "string" ? cache.s2.url : "");
            const gs = wvPpScholarOf(rec);
            if (gs && cache.scholar && cache.scholar.user === gs && typeof cache.scholar.h === "number") note("scholar", WV_PP_API.scholarProfile(gs));
        }
        let aft: { name: string; licence: string; version: string; site: string } | null = null;
        try {
            const P = this as unknown as { _wvLtContext?(): { src: { info: { name: string; licence: string; version: string; site: string } } | null; info(k: string): { pid?: string }; canon(k: string): string } };
            const ctx = typeof P._wvLtContext === "function" ? P._wvLtContext() : null;
            if (ctx && ctx.src && (rec.aft || seen.has("academictree") || ctx.info(ctx.canon("r:" + rec.id)).pid)) { aft = ctx.src.info; note("academictree"); }
        }
        catch (e) {}
        const out: Array<{ key: string; url: string; credit: string }> = [];
        for (const k of Object.keys(WV_PP_SRC_LINE)) {
            if (!seen.has(k)) continue;
            const d = WV_PP_SRC_LINE[k];
            // The person's own page there: their identifier (theses.fr: the IdRef PPN, its key), else the page a value
            // came from, else the home page.
            let url = "";
            const idKey = k === "thesesfr" ? "idref" : k;
            try {
                const s = (WV_PP_ID_KEYS as readonly string[]).includes(idKey) ? wvPpShown(rec, idKey)[0] : null;
                if (s) url = k === "thesesfr" ? WV_PP_WEB.thesesfr(String(s.value)) : (this._wvPeopleIdWeb(idKey, String(s.value)) || "");
            }
            catch (e) {}
            // The Academic Family Tree: its site, as the line under the tree links it (people-tree-src.ts).
            if (k === "academictree" && aft) url = aft.site || d.home;
            out.push({ key: k, url: url || seen.get(k) || d.home, credit: k === "academictree" && aft ? wvStr("weavero-people-src-aft", { name: aft.name, licence: aft.licence, version: aft.version }, null) : (d.credit || "") });
        }
        return out;
    }

    /** Where the citation figures shown on the page come from (ppage140 cut 2; the master's note of 2026-12-20 22:01,
     *  after MJT 22:00 on the h-index line: "These should be better displayed, with a clear way to know where the
     *  information is from"), for the Data Sources page: read where people.ts _wvPeopleRenderWorks computes them --
     *  OpenAlex's own figures for one profile, else computed from the OpenAlex works listed (lib/people-sources.ts
     *  wvPpMetrics; `how` "openalex" or "works"), the cache's date --, then Semantic Scholar's and Google Scholar's
     *  when they were asked for (their own dates). psplit140 exposes a function for these (source, url, fetchedAt):
     *  the merge reconciles the two. */
    _wvPeopleMetricsSources(rec: WvPpRecord, cache: WvPpMetricsCache | null): Array<{ key: string; how: string; date: string; url: string }> {
        const out: Array<{ key: string; how: string; date: string; url: string }> = [];
        if (!cache) return out;
        cache = wvPpCacheOf(rec, cache);
        const day = (d: unknown) => (typeof d === "string" ? d.slice(0, 10) : "");
        try {
            const raw = cache.raw && cache.raw.openalex ? cache.raw.openalex : {};
            const authors = wvPpIds(rec, "openalex").map((a) => raw[a]);
            const mx = wvPpMetrics(authors, Array.isArray(cache.works) ? (cache.works as WvPpWork[]) : null);
            if (mx) out.push({ key: "openalex", how: mx.from, date: day(wvPpFiguresDate(cache, mx)), url: "" });
        }
        catch (e) {}
        const s2 = cache.s2;
        if (s2 && typeof s2.h === "number") out.push({ key: "s2", how: "s2", date: day(s2.date), url: typeof s2.url === "string" ? s2.url : "" });
        const gs = cache.scholar;
        const gsId = wvPpScholarOf(rec);
        if (gsId && gs && gs.user === gsId && typeof gs.h === "number") out.push({ key: "scholar", how: "scholar", date: day(gs.date), url: WV_PP_API.scholarProfile(gsId) });
        return out;
    }

    /** The works chart in `lib`, at the section's width, drawn again when the
     *  pane's width changes (its splitter, a scrollbar coming) or, on the
     *  page, the room under it (wvPpWkFit), which the lists share: a
     *  ResizeObserver on the chart's box, kept on the view and disconnected
     *  at the pane's next fill or once the box is gone. */
    _wvPeoplePaneChart(win: Window, lib: HTMLElement, sum: WvPwSummary, v: { paneRO?: { disconnect(): void } | null; paneDraw?: (() => void) | null }, wf?: boolean, cut: WvPpCut | null = null) {
        const doc = win.document;
        const host = wvHtmlEl(doc, "div", "wv-pp-wkchart", undefined, lib);
        host.setAttribute("data-wv-pp-chart", "true");
        // On the page: the height it had, until it is measured (below).
        if (wf) wvPpChartHold(host, chartPlots.get(win) || WV_PW_PLOT.min);
        // The bars filter the Publications in the tab (part 10); their marks set after each drawing.
        this._wvPeopleChartTipWire(win, host);
        if (wf) this._wvPeopleWfChartWire(win, host);
        const drawn = wf ? () => { const lp = live(); if (lp) lp._wvPeopleWfMark(win); } : undefined;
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
            // Read once, then written: the chart at its height, the lists with their rows (fillroom140); nothing is
            // touched when neither the width nor what fits has changed.
            const fitNow = (width: number) => {
                const fit = wf ? wvPpWkFit(host) : { plot: WV_PW_PLOT.min, lists: [] };
                if (wf) chartPlots.set(win, fit.plot);
                const lp = live();
                let rows = false;
                if (lp) for (const l of fit.lists) if (lp._wvPeoplePaneWkShow(win, l.b, l.n, l.more)) rows = true;
                if (String(width) !== host.getAttribute("data-wv-pp-w") || String(fit.plot) !== host.getAttribute("data-wv-pp-plot")) wvPpWorksChartDraw(doc, host, years, width, fit.plot, drawn, cut);
                else if (rows && drawn) drawn();
            };
            fitNow(w);
            if (wf) wkRefit.set(lib, () => { try { if (host.isConnected) fitNow(Math.floor(host.clientWidth || 0) || w); } catch (e) {} });
            const RO = (win as Window & { ResizeObserver?: typeof ResizeObserver }).ResizeObserver;
            if (!RO) return;
            const ro = new RO(() => {
                try {
                    if (!host.isConnected || !wvLivePlugin()) { ro.disconnect(); return; }
                    const nw = Math.floor(host.clientWidth || 0);
                    if (!(nw > 0)) return;
                    fitNow(nw);
                }
                catch (e) {}
            });
            ro.observe(host);
            // The room under the chart changes with the part it is in (the window, the line above the Publications).
            const part = wf ? host.closest(".wv-pp-ptop") : null;
            if (part) ro.observe(part);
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

}

const _paneDescriptors = Object.getOwnPropertyDescriptors(_PeoplePaneMixin.prototype);
delete (_paneDescriptors as any).constructor;
export const peoplePaneMethods = _paneDescriptors;
