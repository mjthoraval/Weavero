// Module: the papers of the Library Overview's page (libover-view.ts), in Zotero's own table (VirtualizedTable, as a researcher's Publications,
// people-wtable.ts): the mark of a PDF, then the items list's columns, then Cited Here, and what each lacks while those that lack something are shown (libover-missing.ts). A click selects; a double-click or Enter opens as the
// items list does; a right-click opens the menu of a row of papers (row-menu.ts); a column's title orders. Too narrow for its columns, the last
// ones go one by one; narrower still, two lines a paper, with a button for the order.
//
// The rows are read from the index alone, never from Zotero's items: those of a group may not be loaded. Its columns' widths, order and which
// are shown: `weavero.libover.columns`, one choice for every page; what orders the papers is the page's (WvLoLook.papers).

import { wvHtmlEl, wvSetBoolAttr, wvTitleInto, wvTitlePlain } from "../lib/dom";
import { wvLivePlugin } from "../lib/live";
import { wvStr } from "../lib/l10n";
import { wvLo } from "../lib/libover-count";
import { wvLoLackKeys } from "../lib/libover-lacks";
import { wvLoWidths } from "../lib/libover-plan";
import { wvLoSame } from "../lib/libover-same";
import { WV_LO_FLAG } from "../lib/libover-types";
import type { WvLoColumn, WvLoCtx, WvLoGot, WvLoIndex } from "../lib/libover-types";
import { wvMenuItem, wvMenuSeparator } from "../lib/menu";
import { WV_FUNNEL_ARROW_URL } from "../lib/funnel";
import { wvVtScrollTake } from "../lib/scroll-keep";
import { wvPmMount } from "./people-mount";
import type { PmReact, PmReactDom, PmRoot, PmState } from "./people-mount";
import { WvLoMissing } from "./libover-missing";
import { wvPpWtColsParse } from "./people-wtable";
import { wvRefsDrawMark, wvRefsMarkColorCSS } from "./refs";
import { WV_ROW_MENU_ID, wvRowCopyAs, wvRowLibraryEntry, wvRowMenuPop, wvRowMenuShow } from "./row-menu";

export const WV_LO_COLS_PREF = "weavero.libover.columns";
const TABLE_ID = "wv-lo-ptbl", COLS: readonly WvLoColumn[] = ["mark", "title", "creator", "year", "pub", "added", "cited", "lacks"];
/** Of each column: Zotero's own name for it (none: ours), its width or its share of what is left, the least it is shown in; `rev`: the first click
 *  puts the most, or the newest, first. The items list's shares (itemTreeColumns.jsx). */
const OF: Record<WvLoColumn, { name?: string; width?: number; flex?: number; least: number; rev?: boolean }> = {
    mark: { width: 18, least: 18, rev: true },
    title: { name: "itemFields.title", flex: 4, least: 200 },
    creator: { name: "zotero.items.creator_column", flex: 1.4, least: 110 },
    year: { name: "zotero.items.year_column", width: 56, least: 56, rev: true },
    pub: { name: "itemFields.publicationTitle", flex: 1.8, least: 130 },
    added: { name: "itemFields.dateAdded", width: 104, least: 104, rev: true },
    cited: { width: 84, least: 84, rev: true },
    lacks: { flex: 1.8, least: 130, rev: true },
};
/** The first to go where there is no room, unless the user asked for them. Under LINES_PX: two lines a paper. */
const GOES: readonly WvLoColumn[] = ["cited", "added", "pub", "creator"];
const LINES_PX = 440;
/** The padding of a cell, and of a row: of a column that stretches Zotero keeps a width without it (virtualized-table.jsx onResize), and takes one
 *  back with it; the others' is kept whole. */
const PAD = 16;
/** So many papers and Enter opens none (zoteroPane.js onItemTreeActivate). */
const MANY = 20;

interface VtSelection { focused: number; pivot: number; count: number; selected: Set<number>; selectEventsSuppressed: boolean; isSelected(i: number): boolean; select(i: number): void; toggleSelect(i: number): void; clearSelection(): void }
interface VtColumn { dataKey: string; hidden?: boolean; className?: string; sortDirection?: number }
interface VtTree { selection: VtSelection; _jsWindow?: { scrollOffset?: number; readonly _lastItemCount?: number | null; update?(): void; scrollTo?(at: number): void; getFirstVisibleRow?(): number; scrollToRow?(i: number, first: boolean): void } | null; _typingString?: string; scrollToRow?(i: number): void; _containerWidth?: number; invalidate(): void; rerender?(): void; updateFontSize?(): void; _resetColumns(): void; _getColumns(): VtColumn[]; focus?(): void }
interface Host {
    _wvPeopleMenuAt(win: Window, id: string, anchor: Element | null, x: number, y: number, fill: (pop: Element) => void): Element | null;
    _wvPeopleIpMenuBtn(win: Window, mb: HTMLElement, id: string, fill: (pop: Element) => void): void;
    _wvRefsItemLoad(id: number): Promise<Zotero.Item | null>;
    _wvRefsViewItem(row: Element, ids: number[], e: Event): Promise<boolean>;
    _wvRowMenu(ctx: { wvLib: boolean; itemID: number; _window: Window; tabID: null; type: string }, ids: number[], el: Element, o: { at: number[] }): void;
    _wvWireTag(): string;
}
type Prefs = Record<string, Record<string, unknown>>;
type MenuTo = Parameters<typeof wvMenuItem>[2];

const live = (): Host | null => wvLivePlugin() as unknown as Host | null;
const say = (id: string, args: Record<string, unknown> | null = null): string => wvStr("weavero-lo-" + id, args, null);
const log = (e: unknown): void => Zotero.logError(e as Error);
const isCol = (k: string): k is WvLoColumn => (COLS as readonly string[]).includes(k);
const colName = (k: WvLoColumn): string => { const n = OF[k].name; return n ? Zotero.getString(n as Parameters<typeof Zotero.getString>[0]) : say(k === "mark" ? "pdf-yes" : "col-" + k); };
const stored = (): ReturnType<typeof wvPpWtColsParse> => wvPpWtColsParse(Zotero.Prefs.get(WV_LO_COLS_PREF), COLS);
const store = (o: Record<string, unknown>): void => { Zotero.Prefs.set(WV_LO_COLS_PREF, JSON.stringify(o)); };
/** The size of a line of Zotero's lists: its two settings. */
const sizeKey = (): string => String(Zotero.Prefs.get("fontSize")) + "|" + String(Zotero.Prefs.get("uiDensity"));

let words: Intl.Collator | null = null;
const compare = (a: string, b: string): number => (words = words || new Intl.Collator(Zotero.locale || undefined, { numeric: true, sensitivity: "base" })).compare(a, b);
let dates: Intl.DateTimeFormat | null = null;
/** 20261229, as the user's language writes it. */
export const wvLoDay = (d: number): string => (d ? (dates = dates || new Intl.DateTimeFormat(Zotero.locale || undefined, { dateStyle: "medium" })).format(new Date(Math.floor(d / 10000), Math.floor(d / 100) % 100 - 1, d % 100)) : "");

export const WV_LO_PAPERS_CSS = `
.wv-lo-ptable { flex: 1 1 0; min-height: 0; min-width: 0; height: 100%; box-sizing: border-box; position: relative; display: flex; flex-direction: column; overflow: hidden; background: var(--material-background, Canvas); }
.wv-lo-pvt { flex: 1 1 0; min-height: 0; min-width: 0; display: flex; flex-direction: column; }
.wv-lo-pvt > .virtualized-table { flex: 1 1 0; min-height: 0; min-width: 0; }
.wv-lo-ptable .virtualized-table-body { min-height: 0; padding-top: 0; margin-top: 4px; }
.wv-lo-ptable .virtualized-table .virtualized-table-header { padding-inline-end: calc(8px + var(--scrollbar-width, 0px)); }
.wv-lo-ptable .row.odd:not(.selected) { background-color: var(--material-stripe); }
.wv-lo-ptable .row.even:not(.selected) { background-color: var(--material-background); }
.wv-lo-ptable .row > .cell { display: flex; align-items: center; min-width: 0; }
.wv-lo-ptable .row > .cell:not(.fixed-width) { min-width: 30px; }
.wv-lo-ptable .cell-text { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wv-lo-ptable .row > .cell.title { gap: 4px; }
.wv-lo-ptable .row .icon-item-type { flex: none; width: 16px; height: 16px; margin: 0; }
.wv-lo-ptable .virtualized-table-header .cell.title > .label { padding-inline-start: 20px; }
.wv-lo-ptable .row > .cell:is(.year, .added, .cited) { font-variant-numeric: tabular-nums; }
/* The mark's column (people-wtable.ts): as wide in the titles as in the rows, the circle in its middle. */
.wv-lo-ptable .cell.mark { --extra-width: 0px; padding: 0; justify-content: center; }
.wv-lo-ptable .virtualized-table-header .cell.mark > .label { padding: 0; }
.wv-lo-ptable .virtualized-table-header .cell.mark:first-child + .cell > .resizer { pointer-events: none; }
.wv-lo-pring { display: inline-block; box-sizing: border-box; width: 10px; height: 10px; border-radius: 50%; border: 1.5px solid var(--fill-secondary, GrayText); vertical-align: middle; }
.wv-lo-pmark { flex: none; display: inline-flex; align-items: center; justify-content: center; width: 10px; height: 10px; }
${wvRefsMarkColorCSS(".wv-lo-pmark")}
.wv-lo-pmark.wv-lo-pmark[data-wv-lo-ann] { color: var(--wv-lo-ann); }
@media (forced-colors) { .wv-lo-pmark.wv-lo-pmark[data-wv-lo-ann] { color: CanvasText; } }
.wv-lo-prev { flex: none; margin-inline-start: 2px; color: var(--fill-secondary, GrayText); font-size: 0.92em; }
.wv-lo-ptable .row.selected .wv-lo-prev { color: inherit; }
/* What a paper lacks, each in its outline: they are things to add, not words of a sentence. */
.wv-lo-ptable .row > .cell.lacks { gap: 4px; overflow: hidden; }
.wv-lo-lack { flex: none; padding: 0 6px; border: 1px solid var(--fill-tertiary, GrayText); border-radius: 9px; font-size: .86em; line-height: 1.35; white-space: nowrap; }
.wv-lo-ptable .row.selected .wv-lo-lack { border-color: currentColor; }
.wv-lo-psub > .wv-lo-pday[data-wv-lo-why] { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.wv-lo-pnone { color: var(--fill-secondary, GrayText); }
.wv-lo-ptable .row.selected .wv-lo-pnone { color: inherit; }
/* Two lines a paper: its title, then who, when, where and the day it was added. */
.wv-lo-ptable .row.wv-lo-two { display: flex; flex-direction: column; justify-content: center; align-items: stretch; padding-inline: 8px; border-bottom: 1px solid var(--fill-quinary, rgba(127,127,127,.2)); box-sizing: border-box; }
.wv-lo-two > div { display: flex; align-items: center; gap: 6px; min-width: 0; line-height: 1.3333; }
.wv-lo-two > .wv-lo-psub { padding-inline-start: 16px; color: var(--fill-secondary, GrayText); font-size: 0.92em; }
.wv-lo-ptable .row.selected > .wv-lo-psub { color: inherit; }
.wv-lo-psub > .wv-lo-pday { flex: none; margin-inline-start: auto; font-variant-numeric: tabular-nums; }
.wv-lo-porder { flex: none; display: flex; justify-content: flex-end; padding: 2px 8px; border-bottom: 1px solid var(--fill-quinary, rgba(127,127,127,.2)); }
.wv-lo-porder > button { appearance: none; display: inline-flex; align-items: center; gap: 4px; margin: 0; padding: 2px 6px; border: 0; border-radius: 5px; background: none; color: var(--fill-secondary, GrayText); font: inherit; }
.wv-lo-porder > button:hover { background: var(--fill-quinary, rgba(128,128,128,.12)); }
.wv-lo-porder > button[aria-expanded="true"] { background: var(--fill-quarternary, rgba(128,128,128,.25)); }
.wv-lo-porder > button:focus-visible { outline: 2px solid var(--color-focus-border, Highlight); outline-offset: -1px; }
.wv-lo-porder > button::after { content: ""; width: 8px; height: 8px; background: url("${WV_FUNNEL_ARROW_URL}") center / 8px no-repeat; -moz-context-properties: fill, fill-opacity; fill: currentColor; }
.wv-lo-pempty { padding: 24px 12px; text-align: center; color: var(--fill-secondary, GrayText); }
.wv-lo-ptable > [hidden], .wv-lo-pempty[hidden], .wv-lo-ptable[hidden] { display: none; }
`;

class Papers {
    private host: HTMLElement;
    private missing: WvLoMissing;
    /** The table as people-mount.ts keeps it, in a box of its own; `old`: another one is needed. */
    private m: PmState | null = null;
    private old = false;
    private c: WvLoCtx;
    private tree: VtTree | null = null;
    private list: Int32Array = new Int32Array(0);
    /** What the list was made of. */
    private from: { papers: WvLoGot["papers"]; ix: WvLoIndex; by: WvLoColumn; down: boolean } | null = null;
    /** The papers selected, and the one the keys are on, by their first item: they stay when the list is made again. */
    private picked: Set<number> = new Set();
    private at = 0;
    /** ... and the one a choice with Shift begins at. */
    private pivot = 0;
    /** The widths the table was given: another one is the user's. */
    private given: Record<string, number> = {};
    /** The row at the top of a table given up for another height of row: the next one starts there. */
    private top = 0;
    private restoring = false;
    private width = 0;
    /** The width the columns were shared out for. */
    private shared = 0;
    private two = false;
    private gone = false;
    private hidden = "";
    private size = "";
    private order: HTMLElement;
    private orderOn: HTMLElement;
    private none: HTMLElement;
    private watch: ResizeObserver;

    /** `sel`: what is selected from the start; `changed`: the user selected another. */
    constructor(private box: HTMLElement, c: WvLoCtx, sel: readonly number[], private changed: () => void) {
        const doc = c.doc;
        this.c = c;
        this.pick(wvLoSame(null, c.ix, sel));
        this.missing = new WvLoMissing(box, () => { this.focus(); });
        this.host = wvHtmlEl(doc, "div", "wv-lo-ptable", undefined, box) as HTMLElement;
        this.order = wvHtmlEl(doc, "div", "wv-lo-porder", undefined, this.host) as HTMLElement;
        this.orderOn = wvHtmlEl(doc, "button", "", undefined, this.order) as HTMLElement;
        this.orderOn.setAttribute("aria-haspopup", "menu");
        this.orderOn.dataset.wvLoFk = "paper-order";
        this.order.hidden = true;
        const P = live();
        if (P) P._wvPeopleIpMenuBtn(c.win, this.orderOn, "wv-lo-order-menu", (pop) => this.orderMenu(pop));
        this.none = wvHtmlEl(doc, "div", "wv-lo-pempty", say("none"), box) as HTMLElement;
        this.none.setAttribute("role", "status");
        this.none.hidden = true;
        const W = c.win as unknown as { ResizeObserver: typeof ResizeObserver };
        this.watch = new W.ResizeObserver(() => { if (!this.gone) this.fit(); });
        this.watch.observe(this.host);
        // Zotero's table takes the tooltip of a cell's text away under the pointer (_handleMouseOver); heard out here, after it.
        this.host.addEventListener("mouseover", (e) => { const el = (e.target as Element).closest<HTMLElement>("[data-wv-lo-why]"); if (el) el.title = el.dataset.wvLoWhy || ""; });
        this.draw(c);
    }

    stop(): void {
        this.gone = true;
        this.watch.disconnect();
        this.unmount();
        this.host.remove();
        this.missing.el.remove();
        this.none.remove();
        for (const s of Array.from(this.c.doc.querySelectorAll("style." + TABLE_ID + "-style"))) s.remove();
    }

    draw(c: WvLoCtx): void {
        if (this.gone) return;
        const was = this.c, { got } = c, f = this.from;
        // While the list and what it is read from are still the ones it shows: it draws rows as it is told.
        wvVtScrollTake(this.tree);
        this.c = c;
        if (was.ix !== c.ix) {
            const one = (id: number): number => wvLoSame(was.ix, c.ix, id ? [id] : [])[0] || 0;
            this.picked = new Set(wvLoSame(was.ix, c.ix, this.picks()));
            this.at = one(this.at);
            this.pivot = one(this.pivot);
        }
        const { by, down } = this.sort();
        // Taken out and put in again, an element loses the keys (people-wtable.ts).
        if (this.host.parentElement !== this.box) this.box.append(this.missing.el, this.host, this.none);
        const same = !!f && f.papers === got.papers && f.ix === c.ix;
        if (!same || f.by !== by || f.down !== down) {
            this.list = wvLo.sort(c.ix, got.papers, by, down, compare);
            this.from = { papers: got.papers, ix: c.ix, by, down };
        }
        this.host.hidden = !this.list.length;
        this.none.hidden = !!this.list.length || !c.base.papers.length;
        // Read again, the libraries leave the list where it was; another choice or order shows it from its top.
        this.redraw(!f || (c.st === was.st && f.by === by && f.down === down));
        this.missing.draw(c);
    }

    /** Cited Here is there with its index, what they lack while those that lack something are shown. */
    private there(k: WvLoColumn): boolean { return k === "cited" ? !!this.c.ix.cited : k !== "lacks" || WvLoMissing.on(this.c); }
    /** What orders them; the newest first where that column is not there. */
    private sort(): WvLoCtx["look"]["papers"] { const { papers } = this.c.look; return this.there(papers.by) ? papers : { by: "year", down: true }; }

    private redraw(keep: boolean): void {
        this.measure();
        this.head();
        if (this.host.hidden && !this.m) return;
        if (!this.m || this.old || this.m.lost) { this.mount(keep); return; }
        const t = this.tree;
        if (!t) return;
        try {
            const js = t._jsWindow, body = this.host.querySelector(".virtualized-table-body"), hidden = this.hiddenKey(), sort = this.sort(), size = sizeKey();
            // As many as it last drew for: else its list draws every row by itself as soon as it asks how many there are (windowed-list.js _getItemCount), and
            // scrollTo and invalidate() drew them all a second time.
            const counted = (): boolean => !js || !js.update || !t.rerender || js._lastItemCount === undefined || js._lastItemCount === this.list.length;
            if (counted() && js && js.scrollTo && !keep) js.scrollTo(0);
            else if (js && body && (keep || js.scrollOffset)) body.scrollTop = keep ? js.scrollOffset || 0 : 0;
            const col = this.two ? null : t._getColumns().find((x) => x.dataKey === sort.by);
            if (size !== this.size && t.updateFontSize) t.updateFontSize();
            this.size = size;
            if (hidden !== this.hidden || this.width !== this.shared || (col && col.sortDirection !== (sort.down ? -1 : 1))) this.share(t);
            this.restore();
            if (counted()) { t.invalidate(); return; }
            js!.update!();
            if (!keep && js!.scrollOffset) js!.scrollTo?.(0);   // scrolled since it last heard of it
            t.rerender!();
        }
        catch (e) { log(e); }
    }

    // ---- its room --------------------------------------------------------------------------------

    /** How wide it is, and whether that asks for two lines a paper. A page behind has no width: as it was. */
    private measure(): boolean {
        const w = this.host.hidden ? 0 : this.host.getBoundingClientRect().width;
        if (!w || w === this.width) return false;
        this.width = w;
        const two = w < LINES_PX;
        if (two !== this.two) {
            this.two = two;
            // Another height of row is another table.
            if (this.m) this.old = true;
        }
        return true;
    }
    private fit(): void {
        if (!this.measure()) return;
        this.head();
        if (this.old) { this.mount(); return; }
        if (this.tree) try { this.share(this.tree); } catch (e) { log(e); }
    }
    /** The columns made again for the width there is: Zotero's table shares out the one it was made with, and gives what came since to all alike. */
    private share(t: VtTree): void {
        this.hidden = this.hiddenKey();
        this.shared = this.width;
        if (this.width > 100) t._containerWidth = this.width;
        t._resetColumns();
    }
    /** The button of the order, where there are no titles to press. */
    private head(): void {
        const { by, down } = this.sort();
        this.order.hidden = !this.two;
        this.orderOn.textContent = colName(by) + (down ? " ↓" : " ↑");
        this.orderOn.title = say("order-tip");
    }

    // ---- Zotero's table --------------------------------------------------------------------------

    private unmount(): void {
        const m = this.m;
        this.m = this.tree = null;
        if (!m) return;
        try { if (m.root) m.root.unmount(); } catch (e) { log(e); }
        m.host.remove();
    }
    private mount(keep = true): void {
        const win = this.c.win, js = this.tree && this.tree._jsWindow;
        this.top = !keep ? 0 : js && js.getFirstVisibleRow ? js.getFirstVisibleRow() : this.top;
        this.unmount();
        this.old = false;
        try {
            const req = (win as unknown as { require: (m: string) => unknown }).require, React = req("react") as PmReact, ReactDOM = req("react-dom") as PmReactDom;
            const m = req("components/virtualized-table") as { default?: unknown }, VT = m.default || m, two = this.two;
            this.hidden = this.hiddenKey();
            this.shared = this.width;
            this.size = sizeKey();
            const props = (root: PmRoot): Record<string, unknown> => ({
                id: TABLE_ID,
                label: say("by-n"),
                role: "grid",
                showHeader: !two,
                linesPerRow: two ? 2 : 1,
                multiSelect: true,
                columns: two ? [] : this.columns(React),
                containerWidth: this.width > 100 ? this.width : undefined,
                getRowCount: () => this.list.length,
                renderItem: (i: number, sel: VtSelection, old: HTMLElement | null, cols: VtColumn[]) => this.row(i, sel, old, cols, two),
                getRowString: (i: number) => wvTitlePlain(this.c.ix.title[this.list[i]] || ""),
                getColumnPrefs: () => this.colPrefs(),
                storeColumnPrefs: (p: Prefs) => { if (!two) this.colStore(p); },
                onColumnSort: (i: number, dir: number) => { const c = this.tree && this.tree._getColumns()[i]; if (c && isCol(c.dataKey)) this.sorted(c.dataKey, dir === -1); },
                onColumnPickerMenu: (e: MouseEvent) => this.colMenu(e),
                onActivate: (e: Event, l: number[]) => { if (l) this.open(l, e); },
                onItemContextMenu: (_e: Event, x: number, y: number) => this.menu(x, y),
                onKeyDown: (e: KeyboardEvent) => this.key(e),
                onSelectionChange: () => this.chosen(),
                ref: (t: VtTree | null) => { if (this.m !== st || st.root !== root) return; this.tree = t; if (t) { this.restore(); this.topped(t); } },
            });
            const st: PmState = this.m = { host: wvHtmlEl(this.c.doc, "div", "wv-lo-pvt", undefined, this.host) as Element, root: null };
            const go = (): void => wvPmMount(win, React, ReactDOM, st, (root) => React.createElement(VT, props(root)), () => !this.gone && this.m === st, go);
            go();
        }
        catch (e) { log(e); }
    }

    private topped(t: VtTree): void {
        const js = t._jsWindow, { top } = this;
        this.top = 0;
        if (top > 0 && js && js.scrollToRow) js.scrollToRow(top, true);
    }

    private columns(React: PmReact): Array<Record<string, unknown>> {
        return COLS.map((k): Record<string, unknown> => ({
            dataKey: k, label: colName(k), primary: k === "title" ? true : undefined, sortReverse: OF[k].rev ? true : undefined, minWidth: k === "mark" ? 18 : k === "title" ? 120 : 40, zoteroPersist: ["width"],
            ...(OF[k].width ? { width: String(OF[k].width), staticWidth: true } : { flex: OF[k].flex }),
            ...(k === "mark" ? { fixedWidth: true, iconLabel: React.createElement("span", { className: "wv-lo-pring", "aria-hidden": "true" }) } : {}),
        }));
    }

    private row(i: number, sel: VtSelection | null, old: HTMLElement | null, cols: VtColumn[], two: boolean): HTMLElement {
        const { doc, ix } = this.c, p = this.list[i], div = old || wvHtmlEl(doc, "div", "row") as HTMLElement;
        div.textContent = "";
        if (p === undefined) return div;
        div.dataset.wvLoPaper = String(ix.ids[p][0]);
        div.classList.toggle("wv-lo-two", two);
        div.classList.toggle("selected", !!(sel && sel.isSelected(i)));
        div.classList.toggle("focused", !!(sel && sel.focused === i));
        const mark = (into: Element): void => {
            const has = !(ix.flag[p] & WV_LO_FLAG.noPdf), el = wvHtmlEl(doc, "span", "wv-lo-pmark", undefined, into) as HTMLElement;
            wvRefsDrawMark(doc, el, has ? "pdf" : "nopdf", { width: 10, height: 10 }, null);
            el.title = say(has ? "pdf-yes" : "pdf-no");
            // As in the bars and their legend.
            if (has && ix.flag[p] & WV_LO_FLAG.annotated) { el.dataset.wvLoAnn = "1"; el.title += "\n" + say("ann"); }
        };
        const title = (into: Element): void => {
            const type = ix.types[ix.type[p]], ic = wvHtmlEl(doc, "span", "icon icon-css icon-item-type", undefined, into) as HTMLElement, t = ix.title[p];
            ic.dataset.itemType = type;
            ic.title = Zotero.ItemTypes.getLocalizedString(type as Parameters<typeof Zotero.ItemTypes.getLocalizedString>[0]);
            const el = wvHtmlEl(doc, "span", "cell-text" + (t ? "" : " wv-lo-pnone"), t ? undefined : say("no-title"), into) as HTMLElement;
            if (t) wvTitleInto(el, t);
            const why = [ix.flag[p] & WV_LO_FLAG.revTitle ? "why-title" : "", ix.flag[p] & WV_LO_FLAG.revJournal ? "why-journal" : ""].filter(Boolean);
            if (why.length) { const r = wvHtmlEl(doc, "span", "wv-lo-prev", say("review"), into) as HTMLElement; r.title = r.dataset.wvLoWhy = why.map((w) => say(w)).join("\n"); }
        };
        if (two) {
            const a = wvHtmlEl(doc, "div", "", undefined, div) as HTMLElement, b = wvHtmlEl(doc, "div", "wv-lo-psub", undefined, div) as HTMLElement;
            mark(a);
            title(a);
            wvHtmlEl(doc, "span", "cell-text", [ix.creator[p], ix.year[p] || "", ix.pub[p]].filter(Boolean).join(" · "), b);
            const lacks = WvLoMissing.on(this.c) ? say("lacks", { what: wvLoLackKeys(ix, p).map((k) => say("lack-" + k)).join(", ") }) : "", day = wvHtmlEl(doc, "span", "wv-lo-pday", lacks || (this.c.look.papers.by === "cited" && ix.cited ? say("col-cited") + " " + ix.cited[p].toLocaleString(Zotero.locale) : ix.added[p] ? say("span-added", { years: wvLoDay(ix.added[p]) }) : ""), b) as HTMLElement;
            if (lacks) day.title = day.dataset.wvLoWhy = lacks;
            div.title = wvTitlePlain(ix.title[p]) || say("no-title");
            return div;
        }
        div.removeAttribute("title");
        for (const c of cols || []) {
            if (!c || c.hidden || !isCol(c.dataKey)) continue;
            const cell = wvHtmlEl(doc, "span", "cell " + (c.className || c.dataKey), undefined, div) as HTMLElement;
            switch (c.dataKey) {
                case "mark": mark(cell); break;
                case "title": cell.classList.add("primary"); title(cell); break;
                case "lacks": {
                    const l = wvLoLackKeys(ix, p).map((k) => say("lack-" + k));
                    for (const w of l) wvHtmlEl(doc, "span", "wv-lo-lack", w, cell);
                    // Whole where the column cuts them; and with a pause between two for a screen reader.
                    cell.title = cell.dataset.wvLoWhy = l.join(", ");
                    cell.setAttribute("aria-label", cell.title);
                    break;
                }
                case "creator": case "year": case "pub": case "added": case "cited": wvHtmlEl(doc, "span", "cell-text", c.dataKey === "year" ? String(ix.year[p] || "") : c.dataKey === "added" ? wvLoDay(ix.added[p]) : c.dataKey === "cited" ? (ix.cited && ix.cited[p] ? ix.cited[p].toLocaleString(Zotero.locale) : "") : ix[c.dataKey][p], cell);
            }
        }
        return div;
    }

    // ---- what is selected ------------------------------------------------------------------------

    /** The paper `p` selected alone, in sight; false: it is not in the list. */
    choose(p: number): boolean {
        const i = this.list.indexOf(p), t = this.tree;
        if (i < 0) return false;
        this.at = this.pivot = this.c.ix.ids[p][0];
        this.picked = new Set([this.at]);
        if (!t) return true;
        this.restore();
        t.invalidate();
        if (t.scrollToRow) t.scrollToRow(i);
        return true;
    }
    /** The keys to the list: for a click alone, never for a draw (the user may be typing in the search field). false: it has no paper to give them to. */
    focus(): boolean { const t = this.tree; if (this.host.hidden || !t || !t.focus) return false; t.focus(); return true; }

    /** Is what it shows of the index `ix`? Its places are no other's. */
    of(ix: WvLoIndex): boolean { return this.c.ix === ix; }
    /** The papers selected that the list shows, by their places in the index. One that a choice left out is selected again once it is back. */
    shown(): number[] {
        const out: number[] = [];
        if (this.picked.size) for (const p of this.list) if (this.picked.has(this.c.ix.ids[p][0])) out.push(p);
        return out;
    }
    /** Those selected, by their first item; others, or none, without the keys. */
    picks(): number[] { return Array.from(this.picked); }
    /** The same with every copy of each: other libraries may have another one of them alone. */
    copies(): number[] { return Array.from(new Set(this.picks().concat(this.c.ix.ids.filter((l) => this.picked.has(l[0])).flat()))); }
    pick(ids: readonly number[]): void {
        this.picked = new Set(ids);
        this.at = this.pivot = ids[0] || 0;
        const t = this.tree;
        if (!t) return;
        this.restore();
        t.invalidate();
    }

    private chosen(): void {
        const t = this.tree;
        if (!t || this.restoring) return;
        const id = (i: number): number => (this.list[i] === undefined ? 0 : this.c.ix.ids[this.list[i]][0]);
        this.picked = new Set(Array.from(t.selection.selected || [], id).filter(Boolean));
        this.at = id(t.selection.focused);
        this.pivot = id(t.selection.pivot);
        this.changed();
    }
    /** The rows of the table are told by their place: another list, other places. */
    private restore(): void {
        const t = this.tree;
        if (!t) return;
        const sel = t.selection, want: number[] = [];
        let at = -1, from = -1;
        if (this.picked.size || this.at) this.list.forEach((p, i) => { const id = this.c.ix.ids[p][0]; if (this.picked.has(id)) want.push(i); if (id === this.at) at = i; if (id === this.pivot) from = i; });
        if (want.length === sel.count && want.every((i) => sel.isSelected(i)) && (at < 0 || at === sel.focused) && (from < 0 || from === sel.pivot) && sel.focused < Math.max(1, this.list.length)) return;
        this.restoring = true;
        try {
            sel.selectEventsSuppressed = true;
            sel.clearSelection();
            for (const i of want) sel.toggleSelect(i);
            sel.focused = at >= 0 ? at : want.length ? want[0] : 0;
            // Emptied, it is at the first row: the next Shift would take all from there.
            sel.pivot = from >= 0 ? from : sel.focused;
            sel.selectEventsSuppressed = false;
        }
        finally { this.restoring = false; }
    }
    /** The copies of each paper selected, the one to show first. */
    private pickedIDs(): number[][] {
        const t = this.tree;
        return t ? Array.from(t.selection.selected || []).sort((a, b) => a - b).filter((i) => this.list[i] !== undefined).map((i) => this.c.ix.ids[this.list[i]].slice()) : [];
    }

    /** Each of the papers selected, in the order of the list, as the items list does. */
    private open(l: number[], e: Event): void {
        const P = live(), { ix } = this.c, papers = l.slice().sort((a, b) => a - b).map((i) => this.list[i]).filter((p) => p !== undefined).map((p) => ix.ids[p].slice());
        if (!P || papers.length >= MANY) return;
        void this.openEach(P, papers, e).catch(log);
    }
    /** One that cannot be opened leaves the others. */
    private async openEach(P: Host, papers: number[][], e: Event): Promise<void> { for (const ids of papers) await P._wvRefsViewItem(this.host, ids, e).catch(log); }
    private key(e: KeyboardEvent): boolean {
        const t = this.tree, sel = t && t.selection;
        if (!t || !sel) return true;
        const space = e.key === " " && !e.altKey && !t._typingString && sel.focused >= 0 && sel.focused < this.list.length;
        if (!space && !(e.key === "Escape" && sel.count)) return true;
        e.preventDefault();
        e.stopPropagation();
        if (space) sel.toggleSelect(sel.focused); else sel.clearSelection();
        return false;
    }

    // ---- the menus -------------------------------------------------------------------------------

    private menu(x: number, y: number): void {
        const P = live(), l = this.pickedIDs(), { win, doc } = this.c;
        if (!P || !l.length) return;
        if (l.length === 1) {
            const row = this.tree && doc.getElementById(TABLE_ID + "-row-" + this.tree.selection.focused);
            P._wvRowMenu({ wvLib: false, itemID: 0, _window: win, tabID: null, type: "pdf" }, l[0], row || this.host, { at: [x, y] });
            return;
        }
        void this.manyMenu(P, l.map((ids) => ids[0]), x, y).catch(log);
    }
    /** Of several papers, as the items list's: Show in Library, those of one library (the first one's); Copy As. */
    private async manyMenu(P: Host, ids: number[], x: number, y: number): Promise<void> {
        const libOf = (id: number): number => { const at = Zotero.Items.getLibraryAndKeyFromID(id); return at ? at.libraryID : 0; };
        const first: Map<number, number> = new Map();
        for (const id of ids) { const lib = libOf(id); if (lib && !first.has(lib)) first.set(lib, id); }
        // The items of a group are there once one of them was asked for.
        for (const id of first.values()) await P._wvRefsItemLoad(id);
        if (this.gone) return;
        const items = ids.map((id) => Zotero.Items.get(id)).filter((it): it is Zotero.Item => !!it && !it.deleted);
        if (!items.length) return;
        const { win, doc } = this.c, pop = wvRowMenuPop(doc, WV_ROW_MENU_ID, P._wvWireTag()), there = items.filter((it) => it.libraryID === items[0].libraryID).map((it) => it.id);
        wvRowLibraryEntry(doc, pop, { "data-wv-refs-act": "library" }, () => { const zp = (win as unknown as { ZoteroPane?: { selectItems(ids: number[]): Promise<unknown> } }).ZoteroPane; return zp && zp.selectItems(there); });
        wvMenuSeparator(doc, pop);
        wvRowCopyAs(doc, pop, "data-wv-refs-act", items);
        wvRowMenuShow(pop, this.host, [x, y]);
    }

    /** Another column orders them, or the same the other way. */
    private sorted(by: WvLoColumn, down: boolean): void { this.c.relook({ papers: { by, down } }); }
    private orderMenu(pop: Element): void {
        const doc = this.c.doc, now = this.sort();
        for (const k of COLS) {
            if (k === "mark" || !this.there(k)) continue;
            const mi = wvMenuItem(doc, { label: colName(k), attrs: { type: "radio", autocheck: "false", "data-wv-lo-entry": k }, onCommand: () => { const s = this.sort(); this.sorted(k, s.by === k ? !s.down : !!OF[k].rev); } }, pop as unknown as MenuTo) as Element;
            wvSetBoolAttr(mi, "checked", now.by === k);
        }
    }

    // ---- the columns -----------------------------------------------------------------------------

    private colPrefs(): Prefs {
        const s = stored(), { by, down } = this.sort(), out: Prefs = {}, there = COLS.filter((k) => this.there(k));
        const shown = new Set(there.filter((k) => k === "title" || k === "lacks" || !s[k] || s[k].shown !== false));
        if (this.width) for (const k of GOES) if (Array.from(shown).reduce((n, x) => n + OF[x].least, 0) > this.width - 12 && !(s[k] && s[k].shown)) shown.delete(k);
        const set = (k: WvLoColumn): number | undefined => { const w = k === "title" || k === "mark" ? 0 : s[k]?.width; return w ? w + (OF[k].flex ? PAD : 0) : undefined; };
        this.given = this.width ? wvLoWidths(COLS.filter((k) => shown.has(k)).map((k) => ({ k, set: set(k), width: OF[k].width, flex: OF[k].flex, least: k === "title" ? OF.title.least : OF[k].least })), this.width - PAD) : {};
        COLS.forEach((k, i) => {
            const e: Record<string, unknown> = { ordinal: i, ...s[k], hidden: !shown.has(k) };
            delete e.width;
            const w = this.given[k] || set(k);
            if (w) e.width = this.given[k] = w;
            delete e.shown;
            delete e.sortDirection;
            if (k === by) e.sortDirection = down ? -1 : 1;
            out[k] = e;
        });
        return out;
    }
    private hiddenKey(): string { const p = this.colPrefs(); return COLS.filter((k) => p[k].hidden).join(); }
    private colStore(prefs: Prefs): void {
        const old = stored(), out: Prefs = {}, wide = (k: WvLoColumn): number => { const w = prefs && prefs[k] && prefs[k].width; return typeof w === "number" && isFinite(w) && w > 0 && w !== this.given[k] ? w : 0; };
        // A line moved: the columns that were not beside it stay as wide as they are too. The title has what is left, and no width of its own.
        const moved = COLS.some(wide), seen = (k: WvLoColumn): number => (moved && OF[k].flex ? (this.host.querySelector(".virtualized-table-header .cell." + k)?.getBoundingClientRect().width || 0) - PAD : 0);
        for (const k of COLS) {
            const p = (prefs && prefs[k]) || {}, o = old[k], e: Record<string, unknown> = {};
            const w = k === "title" ? 0 : Math.round(wide(k)) || (o && o.width) || Math.round(Math.max(0, seen(k)));
            if (w) e.width = w;
            if (typeof p.ordinal === "number") e.ordinal = p.ordinal;
            if (o && typeof o.shown === "boolean") e.shown = o.shown;
            if (Object.keys(e).length) out[k] = e;
        }
        store(out);
    }
    private colMenu(e: MouseEvent): void {
        e.preventDefault();
        const P = live(), { win, doc } = this.c, prefs = this.colPrefs();
        if (!P) return;
        P._wvPeopleMenuAt(win, "wv-lo-colmenu", null, e.screenX, e.screenY, (pop) => {
            const to = pop as unknown as MenuTo;
            for (const k of COLS) {
                if (!this.there(k)) continue;
                const mi = wvMenuItem(doc, { label: colName(k), attrs: { type: "checkbox", autocheck: "false", "data-wv-lo-entry": k }, onCommand: () => this.colToggle(k) }, to) as Element;
                wvSetBoolAttr(mi, "checked", !prefs[k].hidden);
                // What they lack comes and goes with them, not by a choice.
                if (k === "title" || k === "lacks") wvSetBoolAttr(mi, "disabled", true);
            }
            wvMenuSeparator(doc, pop);
            wvMenuItem(doc, { l10n: { id: "weavero-people-table-colreset" }, attrs: { "data-wv-lo-entry": "reset" }, onCommand: () => this.colToggle(null) }, to);
        });
    }
    /** A column shown or hidden, as the user's choice; null: all as at first. */
    private colToggle(k: WvLoColumn | null): void {
        const s: Prefs = k ? stored() as Prefs : {};
        if (k) (s[k] = s[k] || {}).shown = !!this.colPrefs()[k].hidden;
        store(s);
        this.hidden = this.hiddenKey();
        try { if (this.tree) this.share(this.tree); } catch (e) { log(e); }
    }
}

/** The papers of the page in `box`, drawn now, and again by `draw`. */
export function wvLoPapers(box: HTMLElement, ctx: WvLoCtx, sel: readonly number[], changed: () => void): Pick<Papers, "draw" | "choose" | "focus" | "of" | "shown" | "picks" | "copies" | "pick" | "stop"> { return new Papers(box, ctx, sel, changed); }
