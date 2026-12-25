// The Grants tab of a researcher's page (grantstab141; MJT 2026-12-23 21:52, on the Grants card of the page's left column: "Grants
// look interesting, but do not fit in the top left pane. Move them to a new tab in the bottom pane"): the third of the bottom
// pane's tabs (people-ptabs.ts), on the pane's whole width.
//   - Zotero's VirtualizedTable, as the Publications' (people-wtable.ts): the same titles, rows, sort on a click, widths, column
//     menu, keys. One grant a row: Title, Funder, Number, Years, Connection -- how they stand to it, in words --, then Keep and Reject.
//   - In three groups, the surest first (lib/people-gtable.ts), each a line that opens and closes. The last, what their papers
//     name, is closed at first. The tab's number is the first group's alone.
//   - Where a grant comes from, and when, is in its row's tooltip only (MJT 21:49: "The source should always go to tooltip").
//   - As in the Publications, a title is no link: a click selects, a double-click or Enter opens the grant's page, and so does Open in
//     Browser in the row's menu (a right-click, the Menu key), with Keep and Reject. A grant without a page offers none of it.
//   - The search and the funders' funnel are there once the list is long.
//   - It has no window of its own: "Move to New Window" is hidden on it.
// The table is one per window, kept across the page's redraws (its scroll), and mounted only once the tab is shown.
//
// Mixed onto WeaveroPlugin.prototype after people-ptabs.ts (index.ts).

import { wvLivePlugin } from "../lib/live";
import { wvStr } from "../lib/l10n";
import { wvHtmlEl, wvSetBoolAttr, wvTitleInto, wvTitlePlain } from "../lib/dom";
import { wvMenuItem } from "../lib/menu";
import { wvDismissOff, wvOutsideClick } from "../lib/dismiss";
import { wvPopupFocus, wvPopupKeys, wvPopupKeysOff } from "../lib/popup-keys";
import { wvChipFocusKeep, wvFilterChipEl } from "../lib/filter-chip";
import { wvFilterTileFocus } from "../lib/filter-tile";
import { wvOpenHow, wvOpenTip } from "../lib/open-how";
import { wvFunnelStemEl } from "./constants";
import { WV_PP_WEB } from "../lib/people-sources";
import type { WvPpRecord } from "../lib/people-record";
import type { WvPpCut } from "../lib/people-rest";
import { WvPpPaperGrant, wvPpGrantCard } from "../lib/people-grants";
import { wvPpPlaceNamesBy } from "../lib/people-places";
import { WvSfSel, wvSfClick, wvSfOn, wvSfPass, wvSfRec } from "../lib/people-srcfilter";
import { WV_PP_GT_COLS, WvPpGtCol, WvPpGtLine, WvPpGtRow, WvPpGtView, wvPpGtFilter, wvPpGtFiltered, wvPpGtFunders, wvPpGtKey, wvPpGtLines, wvPpGtParent, wvPpGtRows, wvPpGtViewNew } from "../lib/people-gtable";
import { wvPpGrantsCut, wvPpGrantsOf, wvPpGrantsRead } from "./people-grants";
import { wvPpPlacesHeld } from "./people-places";
import { wvPpCellTips, wvPpFromTipOa, wvPpFromTipOf } from "./people-srctip";
import { wvPpWtColsParse, wvPpWtErr } from "./people-wtable";
import { PmReact, PmReactDom, PmRoot, PmState, wvPmMount } from "./people-mount";

declare const Zotero: { debug(s: string): void; locale: string; Prefs: { get(k: string): unknown; set(k: string, v: unknown): void } };

interface VtSelection { focused: number; count: number; selectEventsSuppressed: boolean; isSelected(i: number): boolean; select(i: number): void; toggleSelect(i: number): void; clearSelection(): void }
interface VtColumn { dataKey: string; hidden?: boolean; className?: string; sortDirection?: number }
interface VtTree { selection: VtSelection; _rowHeight?: number; _jsWindow?: { scrollOffset?: number } | null; _typingString?: string; rerender?(): void; invalidate(): void; _resetColumns(): void; _getColumns(): VtColumn[] }

/** What this file calls on the plugin. */
interface GtHost {
    _wvWireTag(): string;
    _wvPeopleViewOf(win: Window): { sel: string | null; pageEdit?: boolean; grants?: WvPpGtView | null } | null;
    _wvPeopleTabOf(win: Window): { id: string } | null;
    _wvPeopleTabSelected(win: Window): boolean;
    _wvPeopleRootOf(win: Window): HTMLElement | null;
    _wvPeopleGetRec(id: string | null): WvPpRecord | null;
    _wvPeopleSrcfOf(win: Window, id: string): WvSfSel | null;
    _wvPeopleSrcfWords(sel: WvSfSel): string;
    _wvPeopleRestLine(win: Window, host: HTMLElement, id: string, cut: WvPpCut | null, kind: "grants"): HTMLElement;
    _wvPeopleFactAct(win: Window, id: string, fact: string, value: string, act: string): Promise<void>;
    _wvPeopleGrantSay(id: string, g: WvPpPaperGrant, act: "keep" | "reject"): Promise<void>;
    _wvPeopleMenuAt(win: Window, id: string, anchor: Element | null, x: number, y: number, fill: (pop: Element) => void): Element | null;
    _wvPeoplePtabCount(win: Window, tab: "grants", count: number, tip: string): void;
    _launchURL(url: string): void;
}
type GtLive = GtHost & _PeopleGtableMixin;
const live = (): GtLive | null => wvLivePlugin() as GtLive | null;

export const WV_PP_GTABLE_ID = "wv-pp-gtbl";
export const WV_PP_GT_PREF = "weavero.people.grantColumns";
export const WV_PP_GT_POPUP = "wv-pp-gfilter-popup";
const GT_ESC = "lazy:pp-gfilter-esc";
const GT_COLMENU = "wv-pp-gcolmenu";
const GT_MENU = "wv-pp-gmenu";
const MENU = { keep: "weavero-people-row-keep", reject: "weavero-people-row-reject" } as const;
/** From this many grants on, the list has its search and its funnel. */
export const WV_PP_GT_LONG = 15;
/** Each column's share of the width, or its width; Keep and Reject's is measured (`acts`). */
const FLEX: Partial<Record<WvPpGtCol, number>> = { title: 4, by: 2, conn: 2 };
const WIDTH: Partial<Record<WvPpGtCol, number>> = { no: 130, years: 90 };
/** Under these widths of the list, a column the user did not ask for gives its room to the others. */
const NARROW: ReadonlyArray<[WvPpGtCol, number]> = [["no", 700], ["by", 520], ["years", 440]];

type GtPopup = HTMLElement & { _wvFill?: () => void; _wvRec?: string };
interface GtState extends PmState {
    host: HTMLElement;
    root: PmRoot | null;
    tree: VtTree | null;
    rec: string;
    tag: string;
    lines: WvPpGtLine[];
    hidden: string;
    acts: number;
    width: number;
    watch: ResizeObserver | null;
    restoring?: boolean;
    dismiss?: () => void;
}
const tables = new WeakMap<Window, GtState>();
const isCol = (k: string): k is WvPpGtCol => (WV_PP_GT_COLS as readonly string[]).includes(k);
const errOf = (e: unknown): string => wvPpWtErr(e);

/** The table of `win` taken down, its menus and its funnel's popup with it. */
export function wvPpGtableDrop(win: Window) {
    const st = tables.get(win);
    tables.delete(win);
    try { if (st && st.watch) st.watch.disconnect(); } catch (e) {}
    if (st) wvDismissOff(st, "dismiss");
    try { if (st && st.root) st.root.unmount(); } catch (e) {}
    try { if (st) st.host.remove(); } catch (e) {}
    try {
        wvPopupKeysOff(win, GT_ESC);
        for (const el of Array.from(win.document.querySelectorAll("style." + WV_PP_GTABLE_ID + "-style, #" + GT_COLMENU + ", #" + GT_MENU + ", #" + WV_PP_GT_POPUP))) el.remove();
    } catch (e) {}
}

const colsStored = () => { try { return wvPpWtColsParse(Zotero.Prefs.get(WV_PP_GT_PREF), WV_PP_GT_COLS); } catch (e) { return wvPpWtColsParse("{}", WV_PP_GT_COLS); } };
const colsSave = (o: Record<string, unknown>) => { try { Zotero.Prefs.set(WV_PP_GT_PREF, JSON.stringify(o)); } catch (e) {} };
const sortOf = (): { col: WvPpGtCol; dir: number } | null => {
    const s = colsStored(), col = WV_PP_GT_COLS.find((k) => s[k] && s[k].sortDirection);
    return col ? { col, dir: Number(s[col].sortDirection) } : null;
};
let collator: Intl.Collator | null = null;
const cmp = (a: string, b: string): number => (collator = collator || new Intl.Collator(Zotero.locale || undefined, { numeric: true, sensitivity: "base" })).compare(a, b);

/** How they stand to a grant, in words. */
function whyText(r: WvPpGtRow): string {
    const w = r.why;
    switch (w.k) {
        case "under": return wvStr("weavero-people-grants-under", { name: w.name || "" }, null);
        case "sign": return wvStr("weavero-people-grants-sign", { sign: w.sign || "" }, null);
        case "holder": return wvStr("weavero-people-grants-holder", null, null);
        case "said": return wvStr("weavero-people-grants-said", null, null);
        case "signs": return wvStr("weavero-people-grants-signs", { n: w.n || 0, of: w.of || 0 }, null);
        case "in": return wvStr("weavero-people-grants-in", { count: w.n || 0 }, null);
        case "lead": case "part": case "listed": case "kept": case "co": return wvStr("weavero-people-grants-why", { why: w.k }, null);
    }
}
const urlOf = (r: WvPpGtRow): string => r.url || (r.paper ? WV_PP_WEB.openalex(r.paper.id) : "");

/** What a row's tooltip says under the words of the cell: what the columns shown leave out, then where it comes from. */
function rowTip(r: WvPpGtRow, date: string): string {
    const p = r.paper, w = r.why;
    return [[r.by, r.no, r.years].filter(Boolean).join(" · "), whyText(r),
        w.k === "sign" ? wvStr("weavero-people-grants-anrname-tip", null, null) : "",
        r.named && w.k !== "in" ? wvStr("weavero-people-grants-named", { count: r.named }, null) : "",
        p && p.said === "other" ? wvStr("weavero-people-grants-coauthor", null, null) : "",
        p && p.hold && p.hold.next ? wvStr("weavero-people-grants-next", { n: p.hold.next }, null) : "",
        r.lines ? wvPpFromTipOf(r.lines) : wvPpFromTipOa(date), wvOpenTip(wvOpenHow({ ids: null, url: urlOf(r) }))].filter(Boolean).join("\n");
}

export const WV_PP_GT_CSS = `
.wv-pp-bpane > .wv-pp-grantpane { flex: 1 1 0; min-height: 0; min-width: 0; display: flex; flex-direction: column; overflow: auto; }
.wv-pp-grantpane > * { flex: none; }
.wv-pp-grantpane > .wv-pp-wread { margin: 0 0 6px; }
.wv-pp-grantpane > .wv-pp-wtools { height: auto; min-height: 32px; padding: 0; margin: 0 0 4px; }
.wv-pp-grantpane > .wv-pp-wfbar { margin: 0 0 6px; padding: 4px 0; }
/* As tall as its lines (--wv-pp-gth), at most what the pane has, then it scrolls inside; the Publications' box. */
.wv-pp-grantpane > .wv-pp-gtable { flex: 0 1 auto; height: var(--wv-pp-gth, 240px); min-height: 88px; box-sizing: border-box; position: relative; display: flex; flex-direction: column;
  border: 1px solid var(--fill-quinary, rgba(127,127,127,.3)); border-radius: 6px; overflow: hidden; background: var(--material-background, Canvas); }
.wv-pp-gtable > .virtualized-table { flex: 1 1 0; min-height: 0; }
.wv-pp-gtable .virtualized-table-body { min-height: 0; padding-top: 0; margin-top: 4px; }
.wv-pp-gtable .virtualized-table .virtualized-table-header { padding-inline-end: calc(8px + var(--scrollbar-width, 0px)); }
.wv-pp-gtable .row.odd:not(.selected) { background-color: var(--material-stripe); }
.wv-pp-gtable .row.even:not(.selected) { background-color: var(--material-background); }
.wv-pp-gtable .row .cell { display: flex; align-items: center; min-width: 0; }
.wv-pp-gtable .row .cell:not(.fixed-width) { min-width: 30px; }
.wv-pp-gtable .row .cell > .cell-text { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wv-pp-gtable .row .cell:is(.no, .years) { font-variant-numeric: tabular-nums; }
/* A grant under its group's name: past the twisty's room. The word "Title" starts over the titles. The room is the text's, never the
   cell's: a cell with another padding than its header's takes another width, and every column after it is off (_virtualized-table.scss). */
.wv-pp-gtable .row .cell.title:not(.wv-pp-gtcell) > .cell-text, .wv-pp-gtable .virtualized-table-header .cell.title > .label { padding-inline-start: 20px; }
.wv-pp-gtable .row .cell:first-child:not(.title, .wv-pp-gtcell) > .cell-text { padding-inline-start: 8px; }
.wv-pp-gtable .wv-pp-gtunt { color: var(--fill-secondary, GrayText); }
.wv-pp-gtable .row.selected .wv-pp-gtunt { color: inherit; }
.wv-pp-gtable .cell.acts { padding-inline: 0; }
.wv-pp-gtable .row .cell.acts { justify-content: flex-end; }
.wv-pp-gtable .virtualized-table-header .cell.acts { pointer-events: none; }
/* In "Probably theirs" the question is asked: its buttons stay. Elsewhere under the pointer, or on the selected row. */
.wv-pp-gtable .row:not([data-wv-pp-grant="probable"], :hover, .selected) .wv-pp-vbtns { visibility: hidden; }
.wv-pp-gtable .row .wv-pp-gtcell { flex: 1 1 auto; gap: 4px; font-weight: 600; }
.wv-pp-gtable .row .wv-pp-gtcell > .wv-pp-gtn { flex: none; font-weight: normal; font-variant-numeric: tabular-nums; color: var(--fill-secondary, GrayText); }
.wv-pp-gtable .row.selected .wv-pp-gtcell > .wv-pp-gtn { color: inherit; }
.wv-pp-gtable .wv-pp-gttw { flex: none; display: flex; align-items: center; justify-content: center; width: 16px; height: 16px; }
.wv-pp-gtable .wv-pp-gttw > span { width: 8px; height: 8px; background: url("chrome://zotero/skin/8/universal/chevron-8.svg") center / 8px no-repeat; -moz-context-properties: fill, stroke; fill: var(--fill-secondary, GrayText); stroke: var(--fill-secondary, GrayText); transform: rotate(-90deg); }
.wv-pp-gtable .wv-pp-gttw:dir(rtl) > span { transform: rotate(90deg); }
.wv-pp-gtable .wv-pp-gttw[data-open="true"] > span { transform: none; }
.wv-pp-gtable .row.selected .wv-pp-gttw > span { fill: currentColor; stroke: currentColor; }
.wv-pp-gtable .row .cell.conn > .cell-text { display: block; }
.wv-pp-gtable .row .cell.conn > .cell-text::first-letter { text-transform: uppercase; }
/* After what gives them a display of their own. */
.wv-pp-grantpane > [hidden] { display: none; }
#${WV_PP_GT_POPUP} .wv-filter-options { flex-direction: column; flex-wrap: nowrap; }
#${WV_PP_GT_POPUP} .wv-pp-gfopt { display: flex; align-items: center; gap: 10px; width: 100%; text-align: start; }
#${WV_PP_GT_POPUP} .wv-pp-gfopt > .wv-pp-flab { flex: 1 1 auto; }
`;

class _PeopleGtableMixin {
    /** The grants of researcher `id` as the page of `win` shows them: of the sources of data chosen there. */
    _wvPpGtData(win: Window, id: string): { rows: WvPpGtRow[]; cut: WvPpCut | null; sel: WvSfSel | null } {
        const P = this as unknown as GtLive;
        const rec = P._wvPeopleGetRec(id);
        if (!rec) return { rows: [], cut: null, sel: null };
        const sel = P._wvPeopleSrcfOf(win, id), oa = wvSfPass(sel, ["openalex"]);
        return { rows: wvPpGtRows(wvPpGrantCard(sel ? wvSfRec(rec, sel) : rec, oa ? wvPpGrantsOf(rec) : [], rec), () => wvPpPlaceNamesBy(rec, wvPpPlacesHeld(rec))), cut: oa ? wvPpGrantsCut(rec) : null, sel };
    }

    /** The tab's place `pane` on the page of researcher `id` just drawn: its number at once, the papers' grants once read. */
    _wvPpGtPlace(win: Window, pane: HTMLElement, id: string) {
        pane.setAttribute("data-wv-pp-gtof", id);
        const pop = win.document.getElementById(WV_PP_GT_POPUP) as GtPopup | null;
        if (pop && pop._wvRec !== id) this._wvPpGtFunnelClose(win);
        this._wvPpGtCount(win, id);
        wvPpGrantsRead(id).then((read) => {
            const lp = live();
            if (!read || !lp || !pane.isConnected) return;
            lp._wvPpGtCount(win, id);
            if (pane.hasAttribute("data-wv-pp-gtdrawn")) lp._wvPpGtDraw(win, pane);
        }).catch((e: unknown) => Zotero.debug("[Weavero] people grants err: " + errOf(e)));
    }

    /** The tab's number: the grants that are theirs, no other. How many are probably theirs is in its tooltip. */
    _wvPpGtCount(win: Window, id: string) {
        const rows = this._wvPpGtData(win, id).rows, n = (g: string) => rows.filter((r) => r.group === g).length, more = n("probable");
        (this as unknown as GtLive)._wvPeoplePtabCount(win, "grants", n("sure"), more ? wvStr("weavero-people-grants-tab-tip", { count: more }, null) : "");
    }

    /** Its view of researcher `id` in `win`, kept until another one's page. */
    _wvPpGtView(win: Window, id: string): WvPpGtView {
        const v = (this as unknown as GtLive)._wvPeopleViewOf(win);
        if (!v) return wvPpGtViewNew(id);
        if (!v.grants || v.grants.rec !== id) v.grants = wvPpGtViewNew(id);
        return v.grants;
    }

    /** The tab's content, the tab being shown. */
    _wvPpGtDraw(win: Window, pane: HTMLElement) {
        const P = this as unknown as GtLive, doc = win.document;
        const id = pane.getAttribute("data-wv-pp-gtof") || "", gv = this._wvPpGtView(win, id);
        const { rows, cut, sel } = this._wvPpGtData(win, id);
        const st = tables.get(win), keep = pane.querySelector<HTMLElement & { value?: string }>(":scope > .wv-pp-wtools .wv-pp-search");
        // The search being typed in stays; the rest is drawn again around it.
        const tools = keep ? keep.closest<HTMLElement>(".wv-pp-wtools") : null;
        for (const el of Array.from(pane.children)) if (el !== tools && !(st && el === st.host)) el.remove();
        pane.setAttribute("data-wv-pp-gtdrawn", "true");
        if (cut) pane.insertBefore(P._wvPeopleRestLine(win, pane, id, cut, "grants"), pane.firstChild);
        const tb = tools || this._wvPpGtTools(win, pane, id);
        tb.hidden = rows.length <= WV_PP_GT_LONG && !wvPpGtFiltered(gv);
        const bar = wvHtmlEl(doc, "div", "wv-filter-bar wv-pp-wfbar", undefined) as HTMLElement;
        bar.setAttribute("data-wv-pp-gfbar", "true");
        tb.after(bar);
        this._wvPpGtChips(win, bar, tb, id);
        const none = wvHtmlEl(doc, "div", "wv-pp-muted wv-pp-gtnone", rows.length ? wvStr("weavero-people-grants-nomatch", null, null) : sel ? P._wvPeopleSrcfWords(sel) : wvStr("weavero-people-grants-none", null, null)) as HTMLElement;
        none.setAttribute("role", "status");
        bar.after(none);
        this._wvPpGtShow(win, pane, id);
        const pop = doc.getElementById(WV_PP_GT_POPUP) as GtPopup | null;
        if (pop && pop._wvFill) pop._wvFill();
    }

    /** Drawn again after the search, the funnel, a sort or a group's twisty: the lines, what says that none is left. */
    _wvPpGtAgain(win: Window) {
        const st = tables.get(win), pane = st ? st.host.closest<HTMLElement>(".wv-pp-grantpane") : null;
        if (!st || !pane) return;
        const bar = pane.querySelector<HTMLElement>(":scope > [data-wv-pp-gfbar]"), tb = pane.querySelector<HTMLElement>(":scope > .wv-pp-wtools");
        if (bar && tb) this._wvPpGtChips(win, bar, tb, st.rec);
        this._wvPpGtShow(win, pane, st.rec);
        const pop = win.document.getElementById(WV_PP_GT_POPUP) as GtPopup | null;
        if (pop && pop._wvFill) pop._wvFill();
    }

    /** The search and the funnel of the funders, as the Publications' toolbar has them. */
    _wvPpGtTools(win: Window, pane: HTMLElement, id: string): HTMLElement {
        const doc = win.document, gv = this._wvPpGtView(win, id);
        const tb = wvHtmlEl(doc, "div", "toolbar wv-pp-tb wv-pp-wtools", undefined, pane) as HTMLElement;
        const grp = wvHtmlEl(doc, "div", "wv-pp-wsgroup", undefined, wvHtmlEl(doc, "div", "zotero-items-toolbar wv-pp-tbrow", undefined, tb));
        const search = doc.createXULElement("search-textbox") as XULElement & { value: string };
        search.className = "wv-pp-search";
        const words = wvStr("weavero-people-grants-search", null, "placeholder");
        for (const [k, x] of [["data-wv-pp-gsearch", "true"], ["data-wv-pp-focus", "gt-search"], ["placeholder", words], ["aria-label", words]]) search.setAttribute(k, x);
        if (gv.q) search.setAttribute("value", gv.q);
        grp.appendChild(search);
        try { if (gv.q && search.value !== gv.q) search.value = gv.q; } catch (e) {}
        const onSearch = () => { const q = String(search.value || ""), lp = live(); if (!lp) return; const g = lp._wvPpGtView(win, id); if (q !== g.q) { g.q = q; lp._wvPpGtAgain(win); } };
        search.addEventListener("input", onSearch);
        search.addEventListener("command", onSearch);
        const tip = wvStr("weavero-people-grants-funnel-tip", null, null);
        const f = wvHtmlEl(doc, "button", "wv-pp-funnel", undefined, grp) as HTMLButtonElement;
        for (const [k, x] of [["type", "button"], ["data-wv-pp-gfunnel", "true"], ["data-wv-pp-focus", "gt-funnel"], ["aria-haspopup", "dialog"], ["aria-expanded", doc.getElementById(WV_PP_GT_POPUP) ? "true" : "false"], ["aria-label", tip], ["title", tip]]) f.setAttribute(k, x);
        const img = doc.createXULElement("image") as XULElement;
        img.className = "wv-pp-funnel-icon";
        img.setAttribute("src", "chrome://zotero/skin/16/universal/filter.svg");
        const mark = doc.createXULElement("image") as XULElement;
        mark.className = "toolbarbutton-menu-dropmarker";
        f.append(img, wvFunnelStemEl(doc), mark);
        f.addEventListener("click", (e: MouseEvent) => {
            const lp = live();
            if (e.button !== 0 || !lp) return;
            if (doc.getElementById(WV_PP_GT_POPUP)) lp._wvPpGtFunnelClose(win, true); else lp._wvPpGtFunnelOpen(win, id);
        });
        return tb;
    }

    /** The funders chosen, as chips under the toolbar `tb`; its funnel marked. */
    _wvPpGtChips(win: Window, bar: HTMLElement, tb: HTMLElement, id: string) {
        const doc = win.document, by = this._wvPpGtView(win, id).by;
        const f = tb.querySelector<HTMLElement>(".wv-pp-funnel"), on = wvSfOn(by);
        const refocus = wvChipFocusKeep(bar, () => f);
        bar.textContent = "";
        const set = (s: WvSfSel) => { const lp = live(); if (lp) lp._wvPpGtBySet(win, id, s); };
        for (const [side, keys] of [["in", by.inc], ["out", by.exc]] as Array<["in" | "out", string[]]>) {
            if (!keys.length) continue;
            const chip = wvFilterChipEl(doc, {
                field: wvStr("weavero-people-gcol", { col: "by" }, null),
                op: wvStr(side === "out" ? "weavero-filter-chip-op-is-not" : "weavero-filter-chip-op-is"),
                fillValue: (seg) => { seg.textContent = keys.map((k) => k || wvStr("weavero-people-filter-unknown", null, null)).join(", "); },
                tip: wvStr("weavero-people-grants-funnel-tip", null, null),
                removeTip: wvStr("weavero-filter-chip-remove-tip"),
                keys: true,
                remove: () => set(side === "in" ? { inc: [], exc: by.exc } : { inc: by.inc, exc: [] }),
                edit: () => { const lp = live(); if (lp && !doc.getElementById(WV_PP_GT_POPUP)) lp._wvPpGtFunnelOpen(win, id); },
            });
            chip.setAttribute("data-wv-pp-gfchip", side);
            bar.appendChild(chip);
        }
        if (on) {
            const c = wvHtmlEl(doc, "button", "wv-filter-clear", wvStr("weavero-filter-bar-clear-all"), bar);
            c.setAttribute("type", "button");
            c.title = wvStr("weavero-filter-bar-clear-all-tip");
            c.addEventListener("click", (e: Event) => { e.stopPropagation(); set({ inc: [], exc: [] }); });
        }
        bar.hidden = !on;
        if (f) { f.classList.toggle("wv-pp-funnel-active", on); wvSetBoolAttr(f, "data-wv-pp-active", on); }
        refocus();
    }

    _wvPpGtBySet(win: Window, id: string, s: WvSfSel) { this._wvPpGtView(win, id).by = { inc: s.inc.slice(), exc: s.exc.slice() }; this._wvPpGtAgain(win); }

    /** The table in `pane`, showing what the search and the funnel leave. */
    _wvPpGtShow(win: Window, pane: HTMLElement, id: string) {
        const P = this as unknown as GtLive, doc = win.document, tag = P._wvWireTag(), gv = this._wvPpGtView(win, id);
        let st = tables.get(win);
        if (st && (st.tag !== tag || st.rec !== id)) { wvPpGtableDrop(win); st = undefined; }
        const fresh = !st;
        if (!st) {
            st = { host: wvHtmlEl(doc, "div", "wv-pp-gtable", undefined) as HTMLElement, root: null, tree: null, rec: id, tag, lines: [], hidden: "", acts: 0, width: 0, watch: null };
            tables.set(win, st);
        }
        const rows = wvPpGtFilter(this._wvPpGtData(win, id).rows, gv, whyText);
        st.lines = wvPpGtLines(rows, gv, sortOf(), cmp);
        st.host.hidden = !st.lines.length;
        const none = pane.querySelector<HTMLElement>(":scope > .wv-pp-gtnone");
        if (none) none.hidden = !!st.lines.length;
        // Taken out and put in again, an element loses the keys (people-wtable.ts).
        if (st.host.parentElement !== pane) pane.appendChild(st.host);
        this._wvPpGtSize(win);
        st.fails = 0;
        if (st.host.hidden && !st.root) return;
        if (fresh || st.lost || !st.root) this._wvPpGtMount(win, st);
        else if (st.tree) {
            try {
                const vb = st.host.querySelector(".virtualized-table-body");
                if (vb && st.tree._jsWindow) vb.scrollTop = st.tree._jsWindow.scrollOffset || 0;
                st.tree.invalidate();
            } catch (e) { Zotero.debug("[Weavero] people grants redraw err: " + errOf(e)); }
        }
        this._wvPpGtRestore(win);
    }

    _wvPpGtMount(win: Window, st: GtState) {
        try {
            const req = (win as unknown as { require?: (m: string) => unknown }).require;
            if (typeof req !== "function") throw new Error("no require");
            const React = req("react") as PmReact, ReactDOM = req("react-dom") as PmReactDom, m = req("components/virtualized-table") as { default?: unknown } | null, VT = m && (m.default || m);
            if (typeof VT !== "function") throw new Error("Zotero's VirtualizedTable is not available");
            const S = () => tables.get(win), first = !st.root, at = (i: number): WvPpGtLine | undefined => { const s = S(); return s && s.lines[i]; };
            st.width = st.host.getBoundingClientRect().width;
            st.acts = this._wvPpGtActsWidth(win, st.host);
            st.hidden = this._wvPpGtHiddenKey(win);
            const props = (root: PmRoot): Record<string, unknown> => ({
                id: WV_PP_GTABLE_ID,
                label: wvStr("weavero-people-sec-grants", null, null),
                showHeader: true,
                multiSelect: false,
                columns: this._wvPpGtCols(React, st.acts),
                containerWidth: st.width > 100 ? st.width : undefined,
                getRowCount: () => { const s = S(); return s ? s.lines.length : 0; },
                role: "treegrid",
                isContainer: (i: number) => { const l = at(i); return !!(l && l.g); },
                isContainerEmpty: () => false,
                isContainerOpen: (i: number) => { const l = at(i); return !!(l && l.g && l.open); },
                getParentIndex: (i: number) => { const s = S(); return s ? wvPpGtParent(s.lines, i) : -1; },
                toggleOpenState: (i: number) => { const lp = live(); if (lp) lp._wvPpGtToggle(win, i); },
                renderItem: (i: number, sel: VtSelection, old: HTMLElement | null, cols: VtColumn[]) => { const lp = live(); return lp ? lp._wvPpGtRow(win, i, sel, old, cols) : (old || win.document.createElement("div")); },
                getRowString: (i: number) => { const l = at(i); return l && l.r ? wvTitlePlain(l.r.title) || l.r.no : ""; },
                getColumnPrefs: () => { const lp = live(); return lp ? lp._wvPpGtColPrefs(win) : {}; },
                storeColumnPrefs: (p: Record<string, Record<string, unknown>>) => { const lp = live(); if (lp) lp._wvPpGtColStore(p); },
                onColumnSort: (i: number, dir: number) => { const s = S(), lp = live(), c = s && s.tree ? s.tree._getColumns()[i] : null; if (lp && c) lp._wvPpGtSortSet(win, c.dataKey, dir); },
                onColumnPickerMenu: (e: MouseEvent) => { const lp = live(); if (lp) lp._wvPpGtColMenu(win, e); },
                onActivate: (_e: Event, indices: number[]) => { const lp = live(); if (lp && indices && indices.length) lp._wvPpGtActivate(win, indices[0]); },
                onItemContextMenu: (_e: Event, x: number, y: number) => { const lp = live(); if (lp) lp._wvPpGtMenu(win, x, y); },
                onKeyDown: (e: KeyboardEvent) => { const lp = live(); return lp ? lp._wvPpGtKey(win, e) : true; },
                onSelectionChange: () => { const lp = live(); if (lp) lp._wvPpGtSel(win); },
                ref: (ref: VtTree | null) => {
                    const s = S(), lp = live();
                    if (!s || s.root !== root) return;
                    s.tree = ref;
                    if (!ref || !lp) return;
                    // The page is drawn again after a Keep or a Reject: the keyboard comes back here (people.ts _wvPeopleTabRender).
                    const box = s.host.querySelector(":scope > .virtualized-table");
                    if (box) box.setAttribute("data-wv-pp-focus", "gt-table");
                    lp._wvPpGtSize(win);
                    lp._wvPpGtRestore(win);
                },
            });
            wvPmMount(win, React, ReactDOM, st, (root) => React.createElement(VT, props(root)), () => S() === st, () => { const lp = live(); if (lp) lp._wvPpGtMount(win, st); });
            if (first) wvPpCellTips(st.host, (cell) => { const row = cell.closest(".row"), l = row ? at(Number(row.id.split("-row-").pop())) : undefined; return l && l.r ? rowTip(l.r, this._wvPpGtDate(win)) : ""; });
            if (!st.watch) {
                st.watch = new win.ResizeObserver(() => { const lp = live(); if (lp) lp._wvPpGtFit(win); });
                st.watch.observe(st.host);
            }
        }
        catch (e) { Zotero.debug("[Weavero] people grants mount err: " + errOf(e)); }
    }

    /** The day OpenAlex's publications of the page were read, their grants with them. */
    _wvPpGtDate(win: Window): string {
        const root = (this as unknown as GtLive)._wvPeopleRootOf(win), el = root ? root.querySelector(".wv-pp-bpane [data-wv-pp-date]") : null;
        return (el && el.getAttribute("data-wv-pp-date")) || "";
    }

    /** The room Keep and Reject take, in the page's own font and language. */
    _wvPpGtActsWidth(win: Window, host: HTMLElement): number {
        const box = wvHtmlEl(win.document, "span", "wv-pp-vbtns", undefined, host) as HTMLElement;
        for (const act of ["keep", "reject"]) wvHtmlEl(win.document, "button", "wv-pp-vbtn", wvStr("weavero-people-" + act, null, null), box);
        box.style.position = "absolute";
        const w = box.getBoundingClientRect().width, n = String(box.textContent).length;
        box.remove();
        return Math.ceil(w || n * 7 + 32) + 8;
    }

    _wvPpGtCols(React: PmReact, acts: number): Array<Record<string, unknown>> {
        const cols = WV_PP_GT_COLS.map((k): Record<string, unknown> => ({
            dataKey: k, label: wvStr("weavero-people-gcol", { col: k }, null), primary: k === "title" ? true : undefined, sortReverse: k === "years" ? true : undefined, minWidth: k === "title" ? 120 : 40, zoteroPersist: ["width"],
            ...(WIDTH[k] ? { width: String(WIDTH[k]), staticWidth: true } : { flex: FLEX[k] }),
        }));
        return [...cols, { dataKey: "acts", label: "", iconLabel: React.createElement("span", { "aria-hidden": "true" }), width: String(acts), staticWidth: true, fixedWidth: true, minWidth: acts }];
    }

    /** The table's height for its lines; the pane bounds it. */
    _wvPpGtSize(win: Window) {
        const st = tables.get(win);
        if (!st) return;
        const rh = (st.tree && Number(st.tree._rowHeight)) || 22, h = st.host.querySelector(".virtualized-table-header");
        const head = (h && h.getBoundingClientRect().height) || rh;
        st.host.style.setProperty("--wv-pp-gth", Math.ceil(head + st.lines.length * rh + 14) + "px");
    }

    /** Another width: the columns that have their room now. */
    _wvPpGtFit(win: Window) {
        const st = tables.get(win);
        if (!st || !st.tree || !st.host.isConnected) return;
        const w = st.host.getBoundingClientRect().width;
        if (!w || w === st.width) return;
        st.width = w;
        const hidden = this._wvPpGtHiddenKey(win);
        try { if (hidden !== st.hidden) { st.hidden = hidden; st.tree._resetColumns(); } } catch (e) { Zotero.debug("[Weavero] people grants columns err: " + errOf(e)); }
    }

    /** One line: a group's name with its number, or a grant. */
    _wvPpGtRow(win: Window, index: number, sel: VtSelection | null, old: HTMLElement | null, columns: VtColumn[]): HTMLElement {
        const doc = win.document, st = tables.get(win), l = st ? st.lines[index] : undefined;
        const div = old || wvHtmlEl(doc, "div", "row") as HTMLElement;
        div.textContent = "";
        for (const a of ["title", "aria-expanded", "data-wv-pp-grant", "data-wv-pp-gtgroup"]) div.removeAttribute(a);
        if (!old) {
            // A press on a button is the button's: neither the row's selection nor its opening.
            const own = (e: Event) => { const t = e.target as Element | null; if (t && t.closest && t.closest(".wv-pp-vbtns > button, .wv-pp-gttw")) e.stopPropagation(); };
            for (const type of ["mousedown", "mouseup", "dblclick"]) div.addEventListener(type, own, true);
        }
        if (!st || !l) return div;
        div.classList.toggle("selected", !!(sel && sel.isSelected(index)));
        div.classList.toggle("focused", !!(sel && sel.focused === index));
        div.setAttribute("aria-level", l.g ? "1" : "2");
        if (l.g) {
            div.setAttribute("data-wv-pp-gtgroup", l.g);
            div.setAttribute("aria-expanded", l.open ? "true" : "false");
            const tip = l.g === "probable" ? wvStr("weavero-people-grants-probable-tip", null, null) : l.g === "papers" ? wvStr("weavero-people-grants-papers-tip", null, null) : "";
            if (tip) div.setAttribute("title", tip);
            const cell = wvHtmlEl(doc, "span", "cell wv-pp-gtcell", undefined, div), tw = wvHtmlEl(doc, "span", "wv-pp-gttw", undefined, cell);
            wvHtmlEl(doc, "span", undefined, undefined, tw);
            tw.setAttribute("data-open", l.open ? "true" : "false");
            tw.addEventListener("click", (e: MouseEvent) => { const lp = live(); if (lp && e.button === 0) lp._wvPpGtToggle(win, index); });
            wvHtmlEl(doc, "span", "cell-text", wvStr("weavero-people-grants-kind", { group: l.g }, null), cell);
            wvHtmlEl(doc, "span", "wv-pp-gtn", String(l.n), cell);
            return div;
        }
        const r = l.r;
        div.setAttribute("data-wv-pp-grant", r.group);
        for (const c of columns || []) {
            if (!c || c.hidden) continue;
            const cell = wvHtmlEl(doc, "span", "cell " + (c.className || c.dataKey), undefined, div);
            if (c.dataKey === "acts") {
                const bs = r.acts.length ? wvHtmlEl(doc, "span", "wv-pp-vbtns", undefined, cell) : null;
                for (const act of bs ? r.acts : []) {
                    const b = wvHtmlEl(doc, "button", "wv-pp-vbtn", wvStr("weavero-people-" + act, null, null), bs) as HTMLButtonElement;
                    b.type = "button";
                    b.tabIndex = -1;
                    b.setAttribute("data-wv-pp-do", act);
                    b.addEventListener("click", (e: MouseEvent) => { e.stopPropagation(); const lp = live(); if (lp) lp._wvPpGtSay(win, r, act); });
                }
                continue;
            }
            if (!isCol(c.dataKey)) continue;
            cell.setAttribute("data-wv-pp-col", c.dataKey);
            const none = c.dataKey === "title" && !r.title;
            const words = none ? wvStr("weavero-people-grants-untitled", null, null) : c.dataKey === "conn" ? whyText(r) : r[c.dataKey];
            const text = wvHtmlEl(doc, "span", "cell-text" + (none ? " wv-pp-gtunt" : ""), c.dataKey === "title" ? undefined : words, cell) as HTMLElement;
            if (c.dataKey === "title") wvTitleInto(text, words);
            if (c.dataKey === "title") cell.classList.add("primary");
        }
        return div;
    }

    /** Keep or Reject: a line of the record as its row does in the edit mode; one the papers name becomes a line. */
    _wvPpGtSay(win: Window, r: WvPpGtRow, act: "keep" | "reject") {
        const P = this as unknown as GtLive, st = tables.get(win);
        if (!st || !r.acts.includes(act)) return;
        (r.paper ? P._wvPeopleGrantSay(st.rec, r.paper, act) : P._wvPeopleFactAct(win, st.rec, "grant", r.lines && r.lines[0] ? r.lines[0].value : r.title || r.no, act))
            .catch((e: unknown) => Zotero.debug("[Weavero] people grants " + act + " err: " + errOf(e)));
    }

    /** The group at line `i` opened or closed. */
    _wvPpGtToggle(win: Window, i: number) {
        const st = tables.get(win), l = st ? st.lines[i] : undefined;
        if (!st || !l || !l.g) return;
        const gv = this._wvPpGtView(win, st.rec);
        // While something is looked for every group is open: nothing to close.
        if (wvPpGtFiltered(gv)) return;
        gv.open[l.g] = !l.open;
        gv.sel = wvPpGtKey(l);
        this._wvPpGtAgain(win);
    }

    _wvPpGtActivate(win: Window, i: number) {
        const st = tables.get(win), l = st ? st.lines[i] : undefined;
        if (!l) return;
        if (l.g) { this._wvPpGtToggle(win, i); return; }
        const url = urlOf(l.r);
        if (url) (this as unknown as GtLive)._launchURL(url);
    }

    /** A row's menu: its page, Keep, Reject. */
    _wvPpGtMenu(win: Window, x: number, y: number): Element | null {
        const st = tables.get(win), l = st && st.tree ? st.lines[st.tree.selection.focused] : undefined;
        if (!l || !l.r) return null;
        const r = l.r, url = urlOf(r), doc = win.document;
        if (!url && !r.acts.length) return null;
        return (this as unknown as GtLive)._wvPeopleMenuAt(win, GT_MENU, null, x, y, (pop) => {
            if (url) wvMenuItem(doc, { l10n: { id: "weavero-menu-refs-web" }, attrs: { "data-wv-pp-gmenu": "open" }, onCommand: () => { const lp = live(); if (lp) lp._launchURL(url); } }, pop as unknown as Parameters<typeof wvMenuItem>[2]);
            if (url && r.acts.length) pop.appendChild(doc.createXULElement("menuseparator"));
            for (const act of r.acts) wvMenuItem(doc, { l10n: { id: MENU[act] }, attrs: { "data-wv-pp-gmenu": act }, onCommand: () => { const lp = live(); if (lp) lp._wvPpGtSay(win, r, act); } }, pop as unknown as Parameters<typeof wvMenuItem>[2]);
        });
    }

    /** Escape takes the selection away, Space toggles it, as in the Publications. */
    _wvPpGtKey(win: Window, e: KeyboardEvent): boolean {
        const st = tables.get(win), sel = st && st.tree ? st.tree.selection : null;
        if (!st || !st.tree || !sel) return true;
        const space = e.key === " " && !e.altKey && !st.tree._typingString && sel.focused >= 0 && sel.focused < st.lines.length;
        if (!space && !(e.key === "Escape" && sel.count)) return true;
        e.preventDefault();
        e.stopPropagation();
        if (space && !sel.isSelected(sel.focused)) sel.select(sel.focused); else sel.clearSelection();
        return false;
    }

    _wvPpGtSel(win: Window) {
        const st = tables.get(win);
        if (!st || !st.tree || st.restoring) return;
        const sel = st.tree.selection, l = sel.count ? st.lines[sel.focused] : undefined;
        this._wvPpGtView(win, st.rec).sel = l ? wvPpGtKey(l) : undefined;
    }

    /** The row selected before a redraw, selected again when it is still shown. */
    _wvPpGtRestore(win: Window) {
        const st = tables.get(win);
        if (!st || !st.tree) return;
        const want = this._wvPpGtView(win, st.rec).sel, i = want ? st.lines.findIndex((l) => wvPpGtKey(l) === want) : -1, sel = st.tree.selection;
        st.restoring = true;
        try {
            sel.selectEventsSuppressed = true;
            if (i >= 0) { if (!(sel.count === 1 && sel.isSelected(i))) sel.select(i); sel.focused = i; }
            else if (sel.count) sel.clearSelection();
            if (sel.focused >= st.lines.length) sel.focused = Math.max(0, st.lines.length - 1);
            sel.selectEventsSuppressed = false;
            st.tree.invalidate();
        }
        catch (e) { Zotero.debug("[Weavero] people grants select err: " + errOf(e)); }
        finally { st.restoring = false; }
    }

    // ---- its columns: `weavero.people.grantColumns`, one choice for every researcher's page -------------------------

    _wvPpGtColPrefs(win: Window): Record<string, Record<string, unknown>> {
        const s = colsStored(), st = tables.get(win), w = (st && st.width) || 0, out: Record<string, Record<string, unknown>> = {};
        WV_PP_GT_COLS.forEach((k, i) => {
            const { shown, ...e } = s[k] || {}, tight = NARROW.find(([c]) => c === k);
            out[k] = { ordinal: i, ...e, hidden: k === "title" ? false : typeof shown === "boolean" ? !shown : !!(tight && w && w < tight[1]) };
        });
        out.acts = { ordinal: WV_PP_GT_COLS.length, hidden: false };
        return out;
    }
    _wvPpGtHiddenKey(win: Window): string { const p = this._wvPpGtColPrefs(win); return WV_PP_GT_COLS.filter((k) => p[k].hidden).join(","); }

    _wvPpGtColStore(prefs: Record<string, Record<string, unknown>>) {
        const old = colsStored(), out: Record<string, Record<string, unknown>> = {};
        for (const k of WV_PP_GT_COLS) {
            const p = (prefs && prefs[k]) || {}, o = old[k], e: Record<string, unknown> = {};
            if (typeof p.width === "number" && isFinite(p.width) && p.width > 0) e.width = Math.round(p.width);
            if (typeof p.ordinal === "number") e.ordinal = p.ordinal;
            if (p.sortDirection === 1 || p.sortDirection === -1) e.sortDirection = p.sortDirection;
            if (o && typeof o.shown === "boolean") e.shown = o.shown;
            if (Object.keys(e).length) out[k] = e;
        }
        colsSave(out);
    }

    /** Sorted by `key` inside each group (1 up, -1 down), kept. */
    _wvPpGtSortSet(win: Window, key: string, dir: number) {
        if (!isCol(key)) return;
        const s = colsStored(), d = dir === -1 ? -1 : 1, st = tables.get(win);
        for (const k of Object.keys(s)) delete s[k].sortDirection;
        (s[key] = s[key] || {}).sortDirection = d;
        colsSave(s);
        try { if (st && st.tree) { const c = st.tree._getColumns().find((x) => x.dataKey === key); if (!c || c.sortDirection !== d) st.tree._resetColumns(); } } catch (e) {}
        this._wvPpGtAgain(win);
    }

    _wvPpGtColMenu(win: Window, e: MouseEvent): Element | null {
        e.preventDefault();
        const doc = win.document, prefs = this._wvPpGtColPrefs(win), st = tables.get(win), order = st && st.tree ? st.tree._getColumns().map((c) => c.dataKey).filter(isCol) : WV_PP_GT_COLS.slice();
        return (this as unknown as GtLive)._wvPeopleMenuAt(win, GT_COLMENU, null, e.screenX, e.screenY, (pop) => {
            const to = pop as unknown as Parameters<typeof wvMenuItem>[2];
            for (const k of order) {
                const mi = wvMenuItem(doc, { l10n: { id: "weavero-people-gcol-menu", args: { col: k } }, attrs: { type: "checkbox", autocheck: "false", "data-wv-pp-gcolmenu": k }, onCommand: () => { const lp = live(); if (lp) lp._wvPpGtColToggle(win, k); } }, to);
                wvSetBoolAttr(mi, "checked", !prefs[k].hidden);
                if (k === "title") wvSetBoolAttr(mi, "disabled", true);
            }
            pop.appendChild(doc.createXULElement("menuseparator"));
            wvMenuItem(doc, { l10n: { id: "weavero-people-table-colreset" }, attrs: { "data-wv-pp-gcolmenu": "reset" }, onCommand: () => { const lp = live(); if (lp) lp._wvPpGtColToggle(win, null); } }, to);
        });
    }

    /** A column shown or hidden, as their choice; null: every column as at first, the sort kept. */
    _wvPpGtColToggle(win: Window, key: string | null) {
        const s = colsStored(), st = tables.get(win);
        if (key === null) for (const k of Object.keys(s)) s[k] = s[k].sortDirection ? { sortDirection: s[k].sortDirection } : {};
        else if (!isCol(key) || key === "title") return;
        else (s[key] = s[key] || {}).shown = !!this._wvPpGtColPrefs(win)[key].hidden;
        colsSave(s);
        try { if (st && st.tree) { st.hidden = this._wvPpGtHiddenKey(win); st.tree._resetColumns(); } } catch (e) { Zotero.debug("[Weavero] people grants columns err: " + errOf(e)); }
    }

    // ---- the funnel: the funders -------------------------------------------------------------------------------

    _wvPpGtFunnelOpen(win: Window, id: string) {
        const P = this as unknown as GtLive, doc = win.document, t = P._wvPeopleTabOf(win), box = t ? doc.getElementById(t.id) : null, st = tables.get(win);
        const at = (): HTMLElement | null => { const root = P._wvPeopleRootOf(win); return root ? root.querySelector<HTMLElement>("[data-wv-pp-gfunnel]") : null; };
        const anchor = at();
        if (!box || !anchor || !st) return;
        this._wvPpGtFunnelClose(win);
        const p = wvHtmlEl(doc, "div", undefined, undefined, box) as GtPopup;
        p.id = WV_PP_GT_POPUP;
        p._wvRec = id;
        p.setAttribute("data-wv-tag", P._wvWireTag());
        p.setAttribute("role", "dialog");
        p.setAttribute("aria-label", wvStr("weavero-people-grants-funnel-tip", null, null));
        wvPopupKeys({ win, key: GT_ESC, panel: p, tag: String(P._wvWireTag()), active: () => { const lp = live(); return !!lp && lp._wvPeopleTabSelected(win); }, close: () => { const lp = live(); if (lp) lp._wvPpGtFunnelClose(win, true); } });
        anchor.setAttribute("aria-expanded", "true");
        st.dismiss = wvOutsideClick({ panel: p, owner: this, keep: () => { const root = P._wvPeopleRootOf(win); return [at(), root ? root.querySelector("[data-wv-pp-gfbar]") : null].filter(Boolean); }, onOutside: () => { const lp = live(); if (lp) lp._wvPpGtFunnelClose(win); } });
        const fill = () => {
            const lp = live();
            if (!lp) return;
            const refocus = wvFilterTileFocus(p, ["data-wv-pp-gfby"]), scroll = p.querySelector(".wv-filter-options"), y = scroll ? scroll.scrollTop : 0;
            const by = lp._wvPpGtView(win, id).by, set = (s: WvSfSel) => { const l2 = live(); if (l2) l2._wvPpGtBySet(win, id, s); }, none: WvSfSel = { inc: [], exc: [] };
            p.textContent = "";
            const top = wvHtmlEl(doc, "div", "wv-filter-top-bar", undefined, p);
            wvHtmlEl(doc, "span", "wv-filter-top-hint", wvStr("weavero-people-filter-hint", null, null), top);
            const clear = wvHtmlEl(doc, "button", "wv-filter-clear-btn", wvStr("weavero-people-filter-clear-all", null, null), top), close = wvHtmlEl(doc, "button", "wv-filter-clear-icon", undefined, top);
            const shut = wvStr("weavero-people-filter-clear-close", null, null);
            for (const [k, x] of [["title", shut], ["aria-label", shut], ["type", "button"]]) close.setAttribute(k, x);
            clear.setAttribute("type", "button");
            clear.addEventListener("click", (e: Event) => { e.stopPropagation(); set(none); });
            close.addEventListener("click", (e: Event) => { e.stopPropagation(); set(none); const l2 = live(); if (l2) l2._wvPpGtFunnelClose(win, true); });
            if (!wvSfOn(by)) { clear.style.visibility = "hidden"; close.style.visibility = "hidden"; }
            const sec = wvHtmlEl(doc, "div", "wv-pp-fsec wv-filter-or-group", undefined, p);
            wvHtmlEl(doc, "span", undefined, wvStr("weavero-people-gcol", { col: "by" }, null), wvHtmlEl(doc, "div", "wv-pp-fhead", undefined, sec));
            const opts = wvHtmlEl(doc, "div", "wv-filter-options", undefined, sec);
            for (const f of wvPpGtFunders(lp._wvPpGtData(win, id).rows)) {
                const inc = by.inc.includes(f.by), exc = by.exc.includes(f.by);
                const b = wvHtmlEl(doc, "button", "wv-filter-opt wv-pp-fchip wv-pp-gfopt", undefined, opts) as HTMLElement;
                b.setAttribute("type", "button");
                b.setAttribute("data-wv-pp-gfby", f.by);
                if (inc) b.dataset.selected = "true";
                if (exc) b.dataset.excluded = "true";
                b.setAttribute("aria-pressed", inc ? "true" : exc ? "mixed" : "false");
                wvHtmlEl(doc, "span", "wv-pp-flab", f.by || wvStr("weavero-people-filter-unknown", null, null), b);
                wvHtmlEl(doc, "span", "wv-pp-fn", String(f.n), b);
                b.addEventListener("click", (e: MouseEvent) => { e.stopPropagation(); set(wvSfClick(by, f.by, e.altKey)); });
            }
            opts.scrollTop = y;
            refocus();
        };
        p._wvFill = fill;
        fill();
        const fr = anchor.getBoundingClientRect(), br = box.getBoundingClientRect(), w = p.getBoundingClientRect().width || 330;
        // Over the funnel when there is more room there: the pane is at the window's bottom.
        const under = br.bottom - fr.bottom - 12, over = fr.top - br.top - 12, up = under < 220 && over > under;
        p.style.left = Math.round(Math.max(8, Math.min(fr.left - br.left, br.width - w - 8))) + "px";
        if (up) p.style.bottom = Math.round(br.bottom - fr.top + 4) + "px"; else p.style.top = Math.round(fr.bottom - br.top + 4) + "px";
        p.style.maxHeight = Math.max(120, Math.round(up ? over : under)) + "px";
        wvPopupFocus(p);
    }

    _wvPpGtFunnelClose(win: Window, focus?: boolean) {
        const st = tables.get(win), p = win.document.getElementById(WV_PP_GT_POPUP), root = (this as unknown as GtLive)._wvPeopleRootOf(win);
        if (st) wvDismissOff(st, "dismiss");
        wvPopupKeysOff(win, GT_ESC);
        if (p) p.remove();
        const b = root ? root.querySelector<HTMLElement>("[data-wv-pp-gfunnel]") : null;
        if (!b) return;
        b.setAttribute("aria-expanded", "false");
        if (focus) try { b.focus({ preventScroll: true }); } catch (e) {}
    }

    /** The table's state, for the specs. */
    _wvPpGtProbe(win: Window): { lines: string[]; sel: number; mounted: boolean } | null {
        const st = tables.get(win);
        return st ? { lines: st.lines.map((l) => (l.r ? l.r.title || l.r.no : "[" + l.g + " " + l.n + (l.open ? "]" : " closed]"))), sel: st.tree && st.tree.selection.count ? st.tree.selection.focused : -1, mounted: !!st.tree } : null;
    }
}

const _gtDescriptors = Object.getOwnPropertyDescriptors(_PeopleGtableMixin.prototype);
delete (_gtDescriptors as { constructor?: unknown }).constructor;
export const peopleGtableMethods = _gtDescriptors;
