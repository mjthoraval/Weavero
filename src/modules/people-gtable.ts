// The Grants tab of a researcher's page (grantstab141; MJT 2026-12-23 21:52, on the Grants card of the page's left column: "Grants
// look interesting, but do not fit in the top left pane. Move them to a new tab in the bottom pane"): the third of the bottom
// pane's tabs (people-ptabs.ts), on the pane's whole width.
//   - Zotero's VirtualizedTable, as the Publications' (people-wtable.ts): the same titles, rows, sort on a click, widths, column
//     menu, keys. One grant a row: Title, Funder, Number, Years, Connection -- how they stand to it, in words --, then Keep and Reject.
//   - In three groups, the surest first (lib/people-gtable.ts), each under a head that opens and closes (table-sections.ts). The last, what their papers
//     name, is closed at first. The tab's number is the first group's alone.
//   - Where a grant comes from, and when, is in its row's tooltip only (MJT 21:49: "The source should always go to tooltip").
//   - As in the Publications, a title is no link: a click selects, a double-click or Enter opens the grant's page, and so does Open in
//     Browser in the row's menu (a right-click, the Menu key), with Keep and Reject. A grant without a page offers none of it.
//   - The search, the filter tiles and the funnel (people-gfilter.ts) are there once the list is long, on the line of the tabs (people-ptools.ts).
//   - It has no window of its own: "Move to New Window" is hidden on it.
// The table is one per window, kept across the page's redraws (its scroll), and mounted only once the tab is shown.
//
// Mixed onto WeaveroPlugin.prototype after people-ptabs.ts (index.ts).

import { wvLivePlugin } from "../lib/live";
import { wvStr } from "../lib/l10n";
import { wvHtmlEl, wvSetBoolAttr, wvTitleInto, wvTitlePlain } from "../lib/dom";
import { wvMenuItem } from "../lib/menu";
import { wvOpenHow, wvOpenTip } from "../lib/open-how";
import { WV_PP_WEB } from "../lib/people-sources";
import type { WvPpRecord } from "../lib/people-record";
import type { WvPpCut } from "../lib/people-rest";
import { WvPpPaperGrant, wvPpGrantCard } from "../lib/people-grants";
import { wvPpPlaceNamesBy } from "../lib/people-places";
import { WvSfSel, wvSfPass, wvSfRec } from "../lib/people-srcfilter";
import { WV_PP_GT_COLS, WvPpGtCol, WvPpGtLine, WvPpGtRow, WvPpGtView, wvPpGtAllOpen, wvPpGtFilter, wvPpGtFiltered, wvPpGtKey, wvPpGtLines, wvPpGtParent, wvPpGtRows, wvPpGtViewNew } from "../lib/people-gtable";
import { wvPpGrantsCut, wvPpGrantsOf, wvPpGrantsRead } from "./people-grants";
import { wvPpPlacesHeld } from "./people-places";
import { wvPpCellTips, wvPpFromTipOa, wvPpFromTipOf } from "./people-srctip";
import { wvPpWtColsParse, wvPpWtErr } from "./people-wtable";
import { WV_PP_GF_CSS, wvPpGfilterDrop, wvPpGtKindText, wvPpGtKindTip, wvPpGtYear } from "./people-gfilter";
import { wvPpToolsFit, wvPpToolsInfo, wvPpToolsOf, wvPpToolsPlace } from "./people-ptools";
import { wvSecHeadClear, wvSecHeadDraw, wvSecHeadProps, wvSecHeadRooms } from "./table-sections";
import { PmReact, PmReactDom, PmRoot, PmState, wvPmMount } from "./people-mount";
import { wvVtScrollTake } from "../lib/scroll-keep";

declare const Zotero: { debug(s: string): void; locale: string; Prefs: { get(k: string): unknown; set(k: string, v: unknown): void } };

interface VtSelection { focused: number; count: number; selectEventsSuppressed: boolean; isSelected(i: number): boolean; select(i: number): void; toggleSelect(i: number): void; clearSelection(): void }
interface VtColumn { dataKey: string; hidden?: boolean; className?: string; sortDirection?: number }
interface VtTree { selection: VtSelection; _rowHeight?: number; _jsWindow?: { scrollOffset?: number } | null; updateCustomRowHeights?(rows: Array<[number, number]>): void; scrollToRow?(i: number): void; _typingString?: string; rerender?(): void; invalidate(): void; _resetColumns(): void; _getColumns(): VtColumn[] }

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
    _wvPpGtFunnelClose(win: Window, focus?: boolean): void;
    _wvPpGtTools(win: Window, id: string): HTMLElement;
    _wvPpGtMarks(win: Window, bar: HTMLElement | null, tb: HTMLElement, id: string): void;
}
type GtLive = GtHost & _PeopleGtableMixin;
const live = (): GtLive | null => wvLivePlugin() as GtLive | null;

export const WV_PP_GTABLE_ID = "wv-pp-gtbl";
export const WV_PP_GT_PREF = "weavero.people.grantColumns";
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
}
const tables = new WeakMap<Window, GtState>();
const isCol = (k: string): k is WvPpGtCol => (WV_PP_GT_COLS as readonly string[]).includes(k);
const errOf = (e: unknown): string => wvPpWtErr(e);

/** The table of `win` taken down, its menus and its funnel's popup with it. */
export function wvPpGtableDrop(win: Window) {
    const st = tables.get(win);
    tables.delete(win);
    try { if (st && st.watch) st.watch.disconnect(); } catch (e) {}
    wvPpGfilterDrop(win);
    try { if (st && st.root) st.root.unmount(); } catch (e) {}
    try { if (st) st.host.remove(); } catch (e) {}
    try {
        for (const el of Array.from(win.document.querySelectorAll("style." + WV_PP_GTABLE_ID + "-style, #" + GT_COLMENU + ", #" + GT_MENU))) el.remove();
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
.wv-pp-grantpane > .wv-pp-wfbar { margin: 0 0 6px; padding: 4px 0; }
/* As tall as its lines (--wv-pp-gth), at most what the pane has, then it scrolls inside; the Publications' box. */
.wv-pp-grantpane > .wv-pp-gtable { flex: 0 1 auto; height: var(--wv-pp-gth, 240px); min-height: 88px; box-sizing: border-box; position: relative; display: flex; flex-direction: column;
  border: 1px solid var(--fill-quinary, rgba(127,127,127,.3)); border-radius: 6px; overflow: hidden; background: var(--material-background, Canvas); }
.wv-pp-gtable > .virtualized-table { flex: 1 1 0; min-height: 0; }
.wv-pp-gtable .virtualized-table-body { min-height: 0; }
.wv-pp-gtable .virtualized-table .virtualized-table-header { padding-inline-end: calc(8px + var(--scrollbar-width, 0px)); }
.wv-pp-gtable .row.odd:not(.selected, .wv-sechead) { background-color: var(--material-stripe); }
.wv-pp-gtable .row.even:not(.selected, .wv-sechead) { background-color: var(--material-background); }
.wv-pp-gtable .row:not(.wv-sechead) > .cell { display: flex; align-items: center; min-width: 0; }
.wv-pp-gtable .row:not(.wv-sechead) > .cell:not(.fixed-width) { min-width: 30px; }
.wv-pp-gtable .row .cell > .cell-text { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wv-pp-gtable .row .cell:is(.no, .years) { font-variant-numeric: tabular-nums; }
.wv-pp-gtable .wv-pp-gtunt { color: var(--fill-secondary, GrayText); }
.wv-pp-gtable .row.selected .wv-pp-gtunt { color: inherit; }
.wv-pp-gtable .cell.acts { padding-inline: 0; }
.wv-pp-gtable .row .cell.acts { justify-content: flex-end; }
.wv-pp-gtable .virtualized-table-header .cell.acts { pointer-events: none; }
/* Under "To Check" the question is asked: its buttons stay. Elsewhere under the pointer, or on the selected row. */
.wv-pp-gtable .row:not([data-wv-pp-grant="probable"], :hover, .selected) .wv-pp-vbtns { visibility: hidden; }
.wv-pp-gtable .row .cell.conn > .cell-text { display: block; }
.wv-pp-gtable .row .cell.conn > .cell-text::first-letter { text-transform: uppercase; }
/* After what gives them a display of their own. */
.wv-pp-grantpane > [hidden] { display: none; }
${WV_PP_GF_CSS}`;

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
        wvPpGfilterDrop(win, id);
        this._wvPpGtCount(win, id);
        wvPpGrantsRead(id).then((read) => {
            const lp = live();
            if (!read || !lp || !pane.isConnected) return;
            lp._wvPpGtCount(win, id);
            if (pane.hasAttribute("data-wv-pp-gtdrawn")) lp._wvPpGtDraw(win, pane);
        }).catch((e: unknown) => Zotero.debug("[Weavero] people grants err: " + errOf(e)));
    }

    /** The tab's number: the grants that are theirs, no other; its tooltip says so, and how many are to check. */
    _wvPpGtCount(win: Window, id: string) {
        const rows = this._wvPpGtData(win, id).rows, n = (g: string) => rows.filter((r) => r.group === g).length, more = n("probable");
        (this as unknown as GtLive)._wvPeoplePtabCount(win, "grants", n("sure"), [n("sure") ? wvStr("weavero-people-grants-tab-own", null, null) : "", more ? wvStr("weavero-people-grants-tab-tip", { count: more }, null) : ""].filter(Boolean).join("\n"));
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
        const st = tables.get(win), sec = pane.closest<HTMLElement>(".wv-pp-bpane") || pane, had = wvPpToolsOf(sec, "grants");
        // The search being typed in stays; the rest is drawn again around it.
        for (const el of Array.from(pane.children)) if (!el.matches(".wv-pp-tslot, .wv-pp-tfoot") && !(st && el === st.host)) el.remove();
        pane.setAttribute("data-wv-pp-gtdrawn", "true");
        const tb = had || P._wvPpGtTools(win, id), info = wvPpToolsInfo(tb), group = tb.querySelector<HTMLElement>(".wv-pp-wsgroup");
        info.textContent = "";
        if (cut) P._wvPeopleRestLine(win, info, id, cut, "grants");
        const few = rows.length <= WV_PP_GT_LONG && !wvPpGtFiltered(gv);
        if (group) group.hidden = few;
        tb.hidden = few && !cut;
        const bar = wvHtmlEl(doc, "div", "wv-filter-bar wv-pp-wfbar", undefined, pane) as HTMLElement;
        bar.setAttribute("data-wv-pp-gfbar", "true");
        P._wvPpGtMarks(win, bar, tb, id);
        if (had) wvPpToolsFit(tb); else wvPpToolsPlace(sec, pane, "grants", tb);
        // Under the line the tools may have taken there, over the table.
        if (st && st.host.parentElement === pane) pane.insertBefore(bar, st.host);
        const none = wvHtmlEl(doc, "div", "wv-pp-muted wv-pp-gtnone", rows.length ? wvStr("weavero-people-grants-nomatch", null, null) : sel ? P._wvPeopleSrcfWords(sel) : wvStr("weavero-people-grants-none", null, null)) as HTMLElement;
        none.setAttribute("role", "status");
        bar.after(none);
        this._wvPpGtShow(win, pane, id);
        // What the list says, at its foot when it is there: after the table, for the keys too.
        wvPpToolsFit(tb);
    }

    /** Drawn again after the search, the funnel, a sort or a group's twisty: the lines, what says that none is left. */
    _wvPpGtAgain(win: Window) {
        const st = tables.get(win), pane = st ? st.host.closest<HTMLElement>(".wv-pp-grantpane") : null;
        if (!st || !pane) return;
        const tb = wvPpToolsOf(pane.closest(".wv-pp-bpane"), "grants");
        if (tb) { (this as unknown as GtLive)._wvPpGtMarks(win, pane.querySelector<HTMLElement>(":scope > [data-wv-pp-gfbar]"), tb, st.rec); wvPpToolsFit(tb); }
        this._wvPpGtShow(win, pane, st.rec);
    }

    /** The table in `pane`, showing what the search and the funnel leave. */
    _wvPpGtShow(win: Window, pane: HTMLElement, id: string) {
        const P = this as unknown as GtLive, doc = win.document, tag = P._wvWireTag(), gv = this._wvPpGtView(win, id);
        let st = tables.get(win);
        if (st && (st.tag !== tag || st.rec !== id)) { wvPpGtableDrop(win); st = undefined; }
        if (st) wvVtScrollTake(st.tree);
        const fresh = !st;
        if (!st) {
            st = { host: wvHtmlEl(doc, "div", "wv-pp-gtable wv-sectable", undefined) as HTMLElement, root: null, tree: null, rec: id, tag, lines: [], hidden: "", acts: 0, width: 0, watch: null };
            tables.set(win, st);
        }
        const rows = wvPpGtFilter(this._wvPpGtData(win, id).rows, gv, whyText, wvPpGtYear());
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
                ...wvSecHeadProps((i) => { const l = at(i); return !!(l && l.g); }),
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
                const watch: ResizeObserver = st.watch = new win.ResizeObserver(() => { const lp = live(); if (lp) lp._wvPpGtFit(win); });
                watch.observe(st.host);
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
        const rooms = wvSecHeadRooms(st.host, st.tree, st.lines.flatMap((l, i) => (l.g ? [i] : [])));
        st.host.style.setProperty("--wv-pp-gth", Math.ceil(head + st.lines.length * rh + rooms + 14) + "px");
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
        wvSecHeadClear(div);
        for (const a of ["data-wv-pp-grant", "data-wv-pp-gtgroup"]) div.removeAttribute(a);
        if (!old) {
            // A press on a button is the button's: neither the row's selection nor its opening.
            const own = (e: Event) => { const t = e.target as Element | null; if (t && t.closest && t.closest(".wv-pp-vbtns > button")) e.stopPropagation(); };
            for (const type of ["mousedown", "mouseup", "dblclick"]) div.addEventListener(type, own, true);
        }
        if (!st || !l) return div;
        div.classList.toggle("selected", !!(sel && sel.isSelected(index)));
        div.classList.toggle("focused", !!(sel && sel.focused === index));
        div.setAttribute("aria-level", l.g ? "1" : "2");
        if (l.g) {
            div.setAttribute("data-wv-pp-gtgroup", l.g);
            const g = l.g;
            wvSecHeadDraw(div, index, { name: wvPpGtKindText(g), n: l.n || 0, say: wvStr("weavero-people-grants-mean", { group: g }, null), tip: wvPpGtKindTip(g), open: !!l.open, at: !!(sel && sel.focused === index),
                toggle: () => { const lp = live(); if (lp) lp._wvPpGtToggle(win, index); } });
            return div;
        }
        const r = l.r;   // a line is a group or a row (lib/people-gtable.ts)
        if (!r) return div;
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
        if (wvPpGtAllOpen(gv)) return;
        gv.open[l.g] = !l.open;
        gv.sel = wvPpGtKey(l);
        this._wvPpGtAgain(win);
        // Closed from its head kept at the top: the head is where its rows were.
        try { if (st.tree && st.tree.scrollToRow) st.tree.scrollToRow(i); } catch (e) {}
    }

    _wvPpGtActivate(win: Window, i: number) {
        const st = tables.get(win), l = st ? st.lines[i] : undefined;
        if (!l) return;
        if (l.g) { this._wvPpGtToggle(win, i); return; }
        const url = l.r ? urlOf(l.r) : "";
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
        const sel = st.tree.selection, f = st.lines[sel.focused], gv = this._wvPpGtView(win, st.rec);
        gv.at = f ? wvPpGtKey(f) : undefined;
        gv.sel = sel.count ? gv.at : undefined;
    }

    /** The row selected before a redraw, selected again when it is still shown; none selected, the keys stay on their row. */
    _wvPpGtRestore(win: Window) {
        const st = tables.get(win);
        if (!st || !st.tree) return;
        const gv = this._wvPpGtView(win, st.rec), find = (k?: string) => (k ? st.lines.findIndex((l) => wvPpGtKey(l) === k) : -1);
        const i = find(gv.sel), at = i < 0 ? find(gv.at) : -1, sel = st.tree.selection;
        st.restoring = true;
        try {
            sel.selectEventsSuppressed = true;
            if (i >= 0) { if (!(sel.count === 1 && sel.isSelected(i))) sel.select(i); sel.focused = i; }
            else if (sel.count) sel.clearSelection();
            if (at >= 0) sel.focused = at;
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

    /** Before its page is taken out: where the list is scrolled (lib/scroll-keep.ts). */
    _wvPpGtScrollTake(win: Window): void { const st = tables.get(win); if (st) wvVtScrollTake(st.tree); }

    /** The table's state, for the specs. */
    _wvPpGtProbe(win: Window): { lines: string[]; sel: number; mounted: boolean } | null {
        const st = tables.get(win);
        return st ? { lines: st.lines.map((l) => (l.r ? l.r.title || l.r.no : "[" + l.g + " " + l.n + (l.open ? "]" : " closed]"))), sel: st.tree && st.tree.selection.count ? st.tree.selection.focused : -1, mounted: !!st.tree } : null;
    }
}

const _gtDescriptors = Object.getOwnPropertyDescriptors(_PeopleGtableMixin.prototype);
delete (_gtDescriptors as { constructor?: unknown }).constructor;
export const peopleGtableMethods = _gtDescriptors;
