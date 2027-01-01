// Module: the right side of the Connections window (connections-window.ts): the papers of the map as a list, or, while one is
// selected, its card with what it cites and what cites it (MJT 2026-12-25 18:48 and 19:01, "I also need to see the journal").
//
// The list carries the keyboard: the arrow keys light a paper of the map, Enter selects it, Escape comes back.

import { wvConnWayWrite } from "./connections-way";
import type { WvConnWayLine } from "./connections-way";
import { wvHtmlEl, wvSetBoolAttr } from "../lib/dom";
import { WvRefWhere, wvRefWhereText } from "../lib/ref-line";
import { WV_CONN_NOWHERE } from "./connections-api";
import { wvRefShort, wvRefWhereEl } from "./ref-line";
import { wvSvgEl } from "../lib/svg";
import { wvStr } from "../lib/l10n";
import { wvClearTimeout, wvTimeout } from "../lib/timers";
import { wvScopeNext, wvScopeOn, wvScopePass } from "../lib/scope-chip";
import type { WvScopeState } from "../lib/scope-chip";
import { wvRefsChipsEl, wvRefsMarkColorCSS } from "./refs";
import { wvConnArrow, wvConnCut, wvConnMenuAt } from "./connections-legend";
import { wvConnDiamond } from "./connections-similar";
import type { WvConnDot } from "./connections-api";
import type { WvConnBand } from "./connections-refs";

export const WV_CONN_SORTS = ["near", "new", "cited", "total", "notes", "title"] as const;
export type WvConnSort = typeof WV_CONN_SORTS[number];

/** A row; its words are read when it is drawn. `way`: its direct link to the middle, 1 cited by it, 2 cites it. */
export interface WvConnLine { key: string; dot: WvConnDot | null; icon: string; cite: () => string; year?: () => number; title: () => string; where: () => WvRefWhere; rest?: () => string | undefined; way: number; tip: () => string;
    /** One of its citations that is among the similar papers too: its mark, with this tooltip. */
    alike?: string;
    /** The center, in a list of the paper selected: its line, as the map draws it, seen from the center. */
    hub?: "references" | "citing";
    /** With several papers in the center, who is meant: whom it is cited by, whom it cites. */
    names?: [string, string];
    /** At its end: the number its order or its size is about. */
    num?: string }
export interface WvConnCard {
    key: string; title: string; tip: string; who: string; where: WvRefWhere; notes: Array<string | { text: string; tip: string }>;
    /** The papers between it and the center (connections-way.ts). */
    ways?: WvConnWayLine[];
    /** Its abstract, and where it is from. */
    text?: { text: string; tip: string };
    acts: Array<{ id: string; label: string; tip: string; off?: boolean }>;
    /** Null: not known, `why`. */
    parts: Array<{ kind: "references" | "citing"; rows: WvConnLine[] | null; why: string; here: number }>;
}
export interface WvConnListOf {
    head: string; sort: WvConnSort; sorts: boolean;
    /** The tab says it: the head is for a screen reader alone. */
    told?: boolean;
    /** The similar papers, in their tab: `mine`: the button for those in the libraries, which come after them (`mineRows`) once `open`. */
    similar: { rows: WvConnLine[]; mine: string; mineRows: WvConnLine[]; open: boolean } | null;
    /** The links stand first, `linksLeft` more behind them. */
    links: WvConnLine[]; linksLeft: number;
    rows: WvConnLine[];
    /** The papers whose references are not known, alone: the rows are in its order. */
    band?: WvConnBand | null;
    /** So many more are farther away; `next`: how many the button brings. */
    left: number; next: number;
    /** Some were brought by it. */
    brought: boolean;
    /** Are those left farther away on the map? */
    far: boolean;
    /** The middle: "Norwood". */
    name: string;
    card: WvConnCard | null;
}
export interface WvConnListActs {
    pick: (key: string) => void;
    /** Pointed at, by the pointer or the arrow keys; "" for none. */
    point: (key: string) => void;
    open: (key: string, e: MouseEvent) => void;
    menu: (key: string, at: [number, number], el: Element) => void;
    /** The reference card, as its dot in References opens it. */
    card: (key: string, at: [number, number], el: Element) => void;
    act: (key: string, id: string, el: Element, e: MouseEvent) => void;
    sort: (s: WvConnSort) => void;
    more: () => void;
    less: () => void;
    links: () => void;
    /** The similar papers that are in the libraries, shown or not. */
    mine: () => void;
}

const NUMS: Map<string, string> = new Map();
/** "cited by 12 of my papers", for the row of a paper; nothing for none and for not known. */
export function wvConnRowNum(by: string, n: number): string {
    if (!(n > 0)) return "";
    const key = by + n, was = NUMS.get(key);
    if (was !== undefined) return was;
    const s = wvStr("weavero-conn-row-n", { by, count: n }, null);
    NUMS.set(key, s);
    return s;
}

/** Rows made at once, and in each task after it; a card's rows before "Show All". */
const FIRST = 40, NEXT = 50, CARD_ROWS = 4;

export const WV_CONN_LIST_CSS = `
.wv-conn-side { position: relative; flex: none; width: 430px; min-width: 0; min-height: 0; display: flex; flex-direction: column; border-inline-start: 1px solid var(--fill-quinary, rgba(128,128,128,0.2)); background: var(--material-sidepane, Canvas); }
.wv-conn-side-head { flex: none; display: flex; align-items: center; gap: 8px; min-height: 36px; padding-inline: 12px 8px; }
/* On a second line rather than cut: longer than the room beside the order in most languages. */
.wv-conn-side-head > .wv-conn-n { flex: 1 1 auto; min-width: 0; overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-height: 16px; font-weight: 600; color: var(--fill-secondary, GrayText); font-variant-numeric: tabular-nums; }
.wv-conn-side-head[data-told] > .wv-conn-n { position: absolute; width: 1px; height: 1px; clip-path: inset(50%); }
.wv-conn-side-head[data-told] > .wv-conn-choice, .wv-conn-side-head[data-told] > .wv-conn-fold:not([hidden]) { margin-inline-start: auto; }
.wv-conn-side-head > .wv-conn-fold:not([hidden]) ~ .wv-conn-choice { margin-inline-start: 0; }
.wv-conn-side-head > .wv-conn-fold { flex: none; color: var(--fill-secondary, GrayText); }
.wv-conn-states { flex: none; padding: 0 12px; color: var(--fill-secondary, GrayText); }
/* At the foot; right under the head where there is no paper. */
.wv-conn-papers:not([hidden]) + .wv-conn-states:has(> :not([hidden])) { padding-top: 6px; border-top: 1px solid var(--fill-quinary, rgba(128,128,128,0.2)); }
.wv-conn-states > div { padding-bottom: 6px; }
.wv-conn-press { margin: 0; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-decoration: underline; appearance: none; }
.wv-conn-press:hover { color: var(--fill-primary, CanvasText); }
.wv-conn-papers { flex: 1 1 0; min-height: 0; overflow: auto; outline: none; padding-bottom: 6px; scrollbar-color: var(--color-scrollbar) var(--color-scrollbar-background); }
.wv-conn-row { box-sizing: border-box; height: 40px; padding: 3px 12px 0 30px; position: relative; border-radius: 5px; margin-inline: 4px; padding-inline: 26px 8px; }
.wv-conn-row:hover, .wv-conn-row[data-now] { background: var(--fill-quinary, rgba(128,128,128,0.12)); }
.wv-conn-papers:focus-visible .wv-conn-row[data-now], .wv-conn-press:focus-visible { outline: 2px solid var(--color-focus-border, Highlight); outline-offset: -2px; }
.wv-conn-row > div { display: flex; align-items: center; gap: 8px; min-width: 0; height: 17px; white-space: nowrap; }
.wv-conn-row > div > :first-child { flex: 0 1000000 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.wv-conn-row > div > .wv-ref-where:empty { display: none; }
/* No room for all of where: the volume and the pages go first, whole (to a line under this one, not seen), then the journal is cut. */
.wv-conn-row > div + div > .wv-ref-where { flex-wrap: wrap; align-content: flex-start; height: 1lh; }
.wv-conn-row > div + div > .wv-ref-where:has(> .wv-ref-pub[data-journal]) { margin-inline-start: -2px; }
.wv-conn-row > div + div > .wv-ref-where > .wv-ref-pub { margin-inline-start: 0; }
.wv-conn-row > div + div > .wv-ref-where > .wv-ref-nums { max-width: none; }
.wv-conn-row > div + div > .wv-ref-where:not(:has(> .wv-ref-pub))::before { content: ""; height: 1lh; }
.wv-conn-row > div + div { color: var(--fill-secondary, GrayText); }
.wv-conn-row .wv-conn-row-n { flex: none; max-width: 100%; overflow: hidden; text-overflow: ellipsis; margin-inline-start: auto; font-variant-numeric: tabular-nums; }
/* Without room for all of it: the journal is cut first, then the words beside the arrow, the number last.
   A million to one: a share of the cut, however small, would end the next one in three dots. */
.wv-conn-row > div > .wv-conn-word-of { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.wv-conn-row .wv-conn-word-of > svg { vertical-align: middle; margin-inline-end: 5px; }
.wv-conn-row > .wv-conn-dot::after { content: ""; position: absolute; inset: -7px -8px; }
.wv-conn-row > .wv-conn-dot { position: absolute; inset-inline-start: 8px; top: 8px; box-sizing: border-box; width: 8px; height: 8px; border-radius: 50%; background: currentColor; }
${wvRefsMarkColorCSS(".wv-conn-dot")}
.wv-conn-row > .wv-conn-dot[data-wv-refs-kind="web"] { background: none; border: 1.3px solid var(--fill-secondary, GrayText); }
.wv-conn-row > img { position: absolute; inset-inline-start: 4px; top: 4px; width: 16px; height: 16px; }
.wv-conn-row:is([data-link], [data-one]) { height: 24px; }
.wv-conn-foot { flex: none; display: flex; align-items: center; gap: 6px; min-height: 30px; padding-inline: 12px; border-top: 1px solid var(--fill-quinary, rgba(128,128,128,0.2)); color: var(--fill-secondary, GrayText); font-variant-numeric: tabular-nums; }
.wv-conn-side > [hidden] { display: none; }
.wv-conn-card { flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; }
.wv-conn-card-head { flex: none; position: relative; padding: 10px 12px 12px; border-bottom: 1px solid var(--fill-quinary, rgba(128,128,128,0.2)); background: var(--material-background, Canvas); }
.wv-conn-card-title { font-weight: 600; margin-inline-end: 28px; }
.wv-conn-card-of { color: var(--fill-secondary, GrayText); margin-top: 2px; }
.wv-conn-card-title, .wv-conn-card-of { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; }
.wv-conn-card-back { position: absolute; top: 6px; inset-inline-end: 8px; width: 24px; height: 24px; display: inline-flex; align-items: center; justify-content: center; margin: 0; padding: 0; border: 0; border-radius: 5px; background: none; color: var(--fill-secondary, GrayText); appearance: none; }
.wv-conn-card-back:hover { background: var(--fill-quinary, rgba(128,128,128,0.12)); }
.wv-conn-card-back > svg { width: 12px; height: 12px; fill: none; stroke: currentColor; stroke-width: 1.4; }
.wv-conn-acts { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
.wv-conn-act { padding: 4px 10px; border: 0; border-radius: 5px; background: var(--fill-quinary, rgba(128,128,128,0.12)); color: var(--fill-primary, CanvasText); font: inherit; }
.wv-conn-act:hover { background: var(--fill-quarternary, rgba(128,128,128,0.25)); }
:is(.wv-conn-act[data-wv-refs-busy], .wv-conn-act[aria-disabled]) { opacity: 0.5; }
/* It stays while its rows go by under it: what filters and folds them is in reach. */
.wv-conn-part-head { position: sticky; top: 0; z-index: 1; display: flex; align-items: center; gap: 8px; min-height: 30px; padding-inline: 10px 12px; font-weight: 600; background: var(--material-sidepane, Canvas); }
.wv-conn-part-head > * { flex: none; white-space: nowrap; }
.wv-conn-part-head > .wv-conn-part-name { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
/* Its rows are known or not: that is said in full. */
.wv-conn-part-head[data-why] > .wv-conn-part-name { white-space: normal; }
.wv-conn-part-head > .wv-scope-counts { margin: 0; }
.wv-conn-part-end { display: flex; align-items: center; gap: 8px; margin-inline-start: auto; font-weight: 400; color: var(--fill-secondary, GrayText); font-variant-numeric: tabular-nums; }
/* What gives way first: what the tooltip of the name says too. */
.wv-conn-part-head[data-short] :is(.wv-conn-here, .wv-conn-part-of), .wv-conn-part-head:is([data-short="more"], [data-short="most"]) .wv-conn-part-clear { display: none; }
/* Then the room between them: the name whole, the tiles as they are. */
.wv-conn-part-head[data-short="most"] { gap: 4px; padding-inline-end: 8px; }
.wv-conn-part-note { padding: 2px 30px 8px; color: var(--fill-secondary, GrayText); }
.wv-conn-part-all { margin: 2px 30px 8px; color: var(--fill-secondary, GrayText); }
.wv-conn-same-head { display: flex; align-items: center; gap: 8px; min-height: 26px; padding-inline: 11px 12px; }
.wv-conn-same-head > .wv-conn-press { color: var(--fill-secondary, GrayText); }
.wv-conn-card-text { padding: 10px 12px; user-select: text; }
:is(.wv-conn-act, .wv-conn-card-back):focus-visible { outline: 2px solid var(--color-focus-border, Highlight); outline-offset: -2px; }
`;

const KIND: Record<WvConnDot, string> = { green: "pdf", blue: "nopdf", ring: "web" };

export class WvConnListView {
    /** Where what is still being read, or can be asked, is said. */
    readonly states: HTMLElement;
    private head: HTMLElement;
    private n: HTMLElement;
    private sort: HTMLElement;
    private bar: HTMLElement;
    private rows: HTMLElement;
    private foot: HTMLElement;
    private card: HTMLElement;
    private last: WvConnListOf | null = null;
    private sig = "";
    private csig = "";
    private keys: string[] = [];
    private now = "";
    private timer: unknown = null;
    private all: Set<string> = new Set();
    /** The tiles pressed over each of the card's lists. */
    private tiles: Map<string, WvScopeState> = new Map();
    private cardTimer: unknown = null;
    private fold1: HTMLElement;
    private ro: ResizeObserver;
    /** The rows of the list, and those of the card: the list's are still there when the card goes. */
    private byKey: Map<string, WvConnLine> = new Map();
    private inCard: Map<string, WvConnLine> = new Map();

    constructor(readonly box: HTMLElement, private acts: WvConnListActs, private tag: string) {
        const doc = box.ownerDocument;
        this.head = wvHtmlEl(doc, "div", "wv-conn-side-head", undefined, box) as HTMLElement;
        this.n = wvHtmlEl(doc, "span", "wv-conn-n", undefined, this.head) as HTMLElement;
        this.n.setAttribute("role", "status");
        this.fold1 = wvHtmlEl(doc, "button", "wv-conn-press wv-conn-fold", wvStr("weavero-conn-less", null, null), this.head) as HTMLElement;
        this.fold1.hidden = true;
        this.fold1.addEventListener("click", () => { this.rows.scrollTop = 0; this.acts.less(); this.rows.focus({ preventScroll: true }); });
        this.sort = wvHtmlEl(doc, "button", "wv-conn-choice", undefined, this.head) as HTMLElement;
        this.sort.setAttribute("aria-haspopup", "menu");
        this.sort.setAttribute("aria-expanded", "false");
        this.sort.addEventListener("click", () => wvConnMenuAt(this.sort, this.tag, WV_CONN_SORTS.map((s) => ({ key: s, label: this.sortName(s), on: !!this.last && s === this.last.sort })), (s) => this.acts.sort(s as WvConnSort)));
        this.bar = wvHtmlEl(doc, "div", "wv-conn-refs", undefined, box) as HTMLElement;
        this.bar.hidden = true;
        const rows = this.rows = wvHtmlEl(doc, "div", "wv-conn-papers", undefined, box) as HTMLElement;
        rows.tabIndex = 0;
        rows.setAttribute("role", "listbox");
        this.states = wvHtmlEl(doc, "div", "wv-conn-states", undefined, box) as HTMLElement;
        this.foot = wvHtmlEl(doc, "div", "wv-conn-foot", undefined, box) as HTMLElement;
        this.card = wvHtmlEl(doc, "div", "wv-conn-card", undefined, box) as HTMLElement;
        this.card.hidden = true;
        for (const el of [rows, this.card]) this.hear(el);
        this.twice(doc);
        rows.addEventListener("keydown", (e) => this.keyed(e));
        rows.addEventListener("blur", () => this.point("", false));
        const RO = (doc.defaultView as unknown as { ResizeObserver: typeof ResizeObserver }).ResizeObserver;
        this.ro = new RO(() => this.fit());
        this.ro.observe(this.card);
    }
    private sortName(s: WvConnSort): string { return wvStr("weavero-conn-list-sort", { sort: s }, null); }

    private hear(el: HTMLElement): void {
        const of = (e: Event): HTMLElement | null => (e.target as Element).closest<HTMLElement>(".wv-conn-row");
        el.addEventListener("mouseover", (e) => {
            const r = of(e), l = r && (el === this.card ? this.inCard : this.byKey).get(r.dataset.key || "");
            // Its words are worked out for the one the pointer is on.
            if (r && l && !r.title) r.title = l.tip();
            this.acts.point(r ? r.dataset.key || "" : "");
        });
        el.addEventListener("mouseleave", () => this.acts.point(""));
        // As in References: its dot opens the card, the row is selected by a click elsewhere on it.
        const dot = (e: Event): boolean => !!(e.target as Element).closest(".wv-conn-dot");
        el.addEventListener("click", (e) => { const r = of(e); if (!r || e.button !== 0 || e.detail > 1) return; if (dot(e)) this.cardOf(r); else this.acts.pick(r.dataset.key || ""); });
        el.addEventListener("dblclick", (e) => { const r = of(e); if (r && e.button === 0 && !dot(e)) this.acts.open(r.dataset.key || "", e); });
        el.addEventListener("contextmenu", (e) => { const r = of(e); if (!r) return; e.preventDefault(); this.acts.menu(r.dataset.key || "", [e.screenX, e.screenY], r); });
    }

    /** The first press of a double-click can put the card where the list was, or the list where the card was: the second one is still for
     *  what the first was on. A paper's row is opened; whatever else came under the pointer hears nothing of it. A control that its own
     *  press made anew (a tile of the card, Show More) is the same one: it is pressed twice. */
    private twice(doc: Document): void {
        const part = (el: Element): Element => el.closest(".wv-conn-row, button") || el;
        // What it does, and in which paper's card; "" for no control.
        const name = (el: Element): string => {
            const c = el.closest<HTMLElement>("[data-act], button");
            return c ? [c.dataset.act || "", c.localName === "button" ? c.className : "", c.parentElement!.className, this.card.contains(c) ? this.card.dataset.key || "" : ""].join("|") : "";
        };
        let on: Element | null = null, row = "", was = "";
        doc.addEventListener("mousedown", (e) => {
            if (e.detail > 1) return;
            const t = e.target as Element, r = this.box.contains(t) && !t.closest(".wv-conn-dot") ? t.closest<HTMLElement>(".wv-conn-row") : null;
            on = t;
            was = name(t);
            row = r && e.button === 0 ? r.dataset.key || "" : "";
        }, true);
        for (const type of ["mousedown", "click", "dblclick"] as const) this.box.addEventListener(type, (e) => {
            if (e.detail < 2 || !on || part(e.target as Element) === part(on) || (was && name(e.target as Element) === was)) return;
            e.preventDefault();
            e.stopPropagation();
            if (type === "dblclick" && row) this.acts.open(row, e);
        }, true);
    }

    /** The card of the row, under its dot. */
    private cardOf(r: HTMLElement): void {
        const d = r.querySelector(".wv-conn-dot"), w = this.box.ownerDocument.defaultView as Window & { mozInnerScreenX: number; mozInnerScreenY: number }, b = d && d.getBoundingClientRect();
        if (b) this.acts.card(r.dataset.key || "", [Math.round(w.mozInnerScreenX + b.left), Math.round(w.mozInnerScreenY + b.bottom + 4)], r);
    }

    private keyed(e: KeyboardEvent): void {
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        const i = this.keys.indexOf(this.now), page = Math.max(1, Math.floor(this.rows.clientHeight / 40) - 1), end = this.keys.length - 1;
        const to = ({ ArrowDown: i + 1, ArrowUp: i < 0 ? 0 : i - 1, PageDown: i + page, PageUp: i - page, Home: 0, End: end } as Record<string, number>)[e.key];
        if (to !== undefined && end >= 0) { e.preventDefault(); this.point(this.keys[Math.max(0, Math.min(end, to))], true); return; }
        if (!this.now) return;
        if (e.key === "Enter" && e.shiftKey) { const r = this.rowOf(this.now); e.preventDefault(); if (r) this.cardOf(r); }
        else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); this.acts.pick(this.now); }
        else if (e.key === "ContextMenu" || (e.key === "F10" && e.shiftKey)) {
            const r = this.rowOf(this.now), w = this.box.ownerDocument.defaultView as Window & { mozInnerScreenX: number; mozInnerScreenY: number };
            if (!r) return;
            e.preventDefault();
            const b = r.getBoundingClientRect();
            this.acts.menu(this.now, [w.mozInnerScreenX + b.left + 30, w.mozInnerScreenY + b.bottom], r);
        }
    }
    private rowOf(key: string): HTMLElement | null { return Array.from(this.rows.querySelectorAll<HTMLElement>(".wv-conn-row")).find((r) => r.dataset.key === key) || null; }
    /** The row the arrow keys are on. */
    private point(key: string, tell: boolean): void {
        if (this.now === key) return;
        const was = this.rowOf(this.now), r = key ? this.rowOf(key) : null;
        if (was) { was.removeAttribute("data-now"); was.setAttribute("aria-selected", "false"); }
        this.now = key;
        if (r) { r.setAttribute("data-now", ""); r.setAttribute("aria-selected", "true"); r.scrollIntoView({ block: "nearest" }); this.rows.setAttribute("aria-activedescendant", r.id); }
        else this.rows.removeAttribute("aria-activedescendant");
        if (tell || !key) this.acts.point(key);
    }

    /** Rows are still being made. */
    get busy(): boolean { return this.timer !== null || this.cardTimer !== null; }
    /** The papers in the list, in their order. */
    get listed(): string[] { return this.keys; }

    private row(l: WvConnLine, name: string, into: Element, id: string): HTMLElement {
        const doc = this.box.ownerDocument, r = wvHtmlEl(doc, "div", "wv-conn-row", undefined, into) as HTMLElement;
        r.dataset.key = l.key;
        r.id = id;
        r.setAttribute("role", "option");
        r.setAttribute("aria-selected", "false");
        (this.card.contains(into) ? this.inCard : this.byKey).set(l.key, l);
        if (l.dot) (wvHtmlEl(doc, "span", "wv-conn-dot", undefined, r) as HTMLElement).setAttribute("data-wv-refs-kind", KIND[l.dot]);
        else { r.setAttribute("data-link", ""); (wvHtmlEl(doc, "img", "", undefined, r) as HTMLImageElement).src = l.icon; }
        const title = l.title(), known = l.where();
        // The tooltip's first line: the entry as printed.
        wvRefShort(wvHtmlEl(doc, "div", "", undefined, r) as HTMLElement, { cite: l.cite(), year: l.year && l.year(), title, where: known, rest: l.rest && l.rest() }, () => l.tip().split("\n")[0]);
        if (!l.dot) return r;
        // Said on the first line already when there is no title.
        const where = title ? known : WV_CONN_NOWHERE;
        // Nothing to say on a second line: none.
        if (!wvRefWhereText(where) && !(l.way & 3) && !l.alike && !l.hub && !l.num) { r.setAttribute("data-one", ""); return r; }
        const two = wvHtmlEl(doc, "div", "", undefined, r);
        wvRefWhereEl(where, two);
        // In both ways: each with its own arrow.
        for (const way of [1, 2]) if (l.way & way) {
            const w = wvHtmlEl(doc, "span", "wv-conn-word-of", undefined, two) as HTMLElement;
            wvConnArrow(doc, way === 1 ? "references" : "citing", w);
            w.append(w.title = wvStr("weavero-conn-word", { way: way === 1 ? "cited" : "cites", name: l.names ? l.names[way - 1] : name }, null));
        }
        if (l.hub) { const w = wvHtmlEl(doc, "span", "wv-conn-word-of", undefined, two); wvConnArrow(doc, l.hub, w); w.append(wvStr("weavero-conn-list-center", null, null)); }
        if (l.alike) {
            const w = wvHtmlEl(doc, "span", "wv-conn-word-of", undefined, two) as HTMLElement;
            w.title = l.alike;
            wvConnDiamond(doc, w);
            w.append(wvStr("weavero-conn-similar-word", null, null));
        }
        if (l.num) wvHtmlEl(doc, "span", "wv-conn-row-n", l.num, two);
        return r;
    }

    draw(o: WvConnListOf): void {
        const doc = this.box.ownerDocument, had = this.card.contains(doc.activeElement) || this.rows.contains(doc.activeElement);
        this.last = o;
        const c = o.card;
        const s = o.similar, lines = [...(s ? [...s.rows, ...s.mineRows] : []), ...o.links, ...o.rows];
        wvSetBoolAttr(this.head, "hidden", !!c || (!!o.told && !o.sorts));
        wvSetBoolAttr(this.head, "data-told", !!o.told);
        wvSetBoolAttr(this.states, "hidden", !!c);
        wvSetBoolAttr(this.rows, "hidden", !!c || (!lines.length && !(s && s.mine)));
        wvSetBoolAttr(this.foot, "hidden", !!c || !o.left);
        wvSetBoolAttr(this.card, "hidden", !c);
        wvSetBoolAttr(this.bar, "hidden", !!c || !o.band);
        this.n.textContent = o.head;
        this.n.title = o.head;
        this.sort.textContent = this.sortName(o.sort);
        this.sort.hidden = !o.sorts;
        this.fold1.hidden = !o.brought;
        if (c) { this.cardDraw(c, o.name, had); return; }
        this.csig = "";
        this.fold();
        this.cardStop();
        this.card.replaceChildren();
        this.foot.replaceChildren();
        if (o.left) {
            wvHtmlEl(doc, "span", "", wvStr(o.far ? "weavero-conn-list-more" : "weavero-conn-more", { count: o.left }, null), this.foot);
            wvHtmlEl(doc, "button", "wv-conn-press", wvStr("weavero-conn-list-show", { count: o.next }, null), this.foot).addEventListener("click", () => this.acts.more());
        }
        const sig = [o.name, o.linksLeft, s ? [s.mine, s.open].join() : "", ...lines.map((l) => l.key + (l.dot || "") + l.way + (l.alike ? "~" : "") + l.cite() + l.title() + wvRefWhereText(l.where()) + (l.num || "") + (l.names || []).join()), ...(o.band ? o.band.inserts.map((x) => x.at + x.key) : [])].join("|");
        if (o.band) o.band.bar(this.bar);
        if (sig !== this.sig) this.fill(o, sig);
        if (had) this.rows.focus({ preventScroll: true });
    }

    /** Its rows made: the first ones now, the others in tasks of their own. */
    private fill(o: WvConnListOf, sig: string): void {
        const was = this.now, top = this.rows.scrollTop, same = this.sig.split("|")[0] === o.name;
        if (this.timer !== null) { wvClearTimeout(this.timer); this.timer = null; }
        this.sig = sig;
        this.rows.replaceChildren();
        this.byKey.clear();
        const s = o.similar, first = s ? [...s.rows, ...s.mineRows] : [];
        this.keys = [...first, ...o.links, ...o.rows].map((l) => l.key);
        this.now = "";
        if (s) this.group(s, first, o.name);
        const links = o.links.length, todo = [...o.links, ...o.rows], doc = this.box.ownerDocument;
        const more = o.band ? o.band.inserts.slice() : [], put = (): void => { while (more.length && more[0].at <= i) more.shift()!.draw(this.rows); };
        let i = 0;
        const some = (n: number): void => {
            for (const end = Math.min(todo.length, i + n); i < end; i++) {
                put();
                this.row(todo[i], o.name, this.rows, "wv-conn-row-" + i);
                if (i === links - 1 && o.linksLeft) wvHtmlEl(doc, "button", "wv-conn-press wv-conn-part-all", wvStr("weavero-conn-more", { count: o.linksLeft }, null), this.rows).addEventListener("click", () => this.acts.links());
            }
            this.timer = i < todo.length ? wvTimeout(() => { this.timer = null; if (this.box.isConnected) some(NEXT); }, 0) : null;
            if (this.timer !== null) return;
            put();
            if (was && this.keys.includes(was)) this.point(was, false);
            if (same && top) this.rows.scrollTop = top;
        };
        some(FIRST);
    }

    /** The similar papers, the button for those in the libraries over them. */
    private group(s: NonNullable<WvConnListOf["similar"]>, rows: WvConnLine[], name: string): void {
        const doc = this.box.ownerDocument, box = wvHtmlEl(doc, "div", "wv-conn-same", undefined, this.rows) as HTMLElement;
        if (s.mine) {
            const b = wvHtmlEl(doc, "button", "wv-conn-press", s.mine, wvHtmlEl(doc, "div", "wv-conn-same-head", undefined, box)) as HTMLElement;
            b.setAttribute("aria-expanded", String(s.open));
            b.addEventListener("click", () => this.acts.mine());
        }
        rows.forEach((l, i) => this.row(l, name, box, "wv-conn-row-s" + i));
    }

    /** Another state of the list `kind` of the card: its head stays in view, or comes back to it. */
    private cardAgain(kind: string): void { if (this.last && this.last.card) this.cardDraw(this.last.card, this.last.name, true, kind); }
    /** The same paper's card, of which something else is known now. */
    cardNew(c: WvConnCard): void { if (this.last && this.last.card && this.last.card.key === c.key) { this.last.card = c; this.cardDraw(c, this.last.name, false); } }
    private cardStop(): void { if (this.cardTimer !== null) wvClearTimeout(this.cardTimer); this.cardTimer = null; }
    /** Where a head has no room for all it says, what its name's tooltip says too goes; then Clear: the tile pressed again does it; then the room between them. */
    private fit(): void {
        for (const h of Array.from(this.card.querySelectorAll<HTMLElement>(".wv-conn-part-head"))) {
            h.removeAttribute("data-short");
            const n = h.querySelector(".wv-conn-part-name");
            for (const less of ["some", "more", "most"]) if (n && h.clientWidth && (wvConnCut(n) || h.scrollWidth > h.clientWidth)) h.setAttribute("data-short", less);
        }
    }
    /** The head of a list of the card: its name, the tiles, how many are on the map or pass, and what folds it. The rows that pass. */
    private partHead(p: WvConnCard["parts"][number], h: HTMLElement): { rows: WvConnLine[]; whole: boolean } {
        const doc = this.box.ownerDocument, all = p.rows || [], text = p.rows ? wvStr("weavero-conn-card-list", { kind: p.kind, count: all.length }, null) : p.why;
        wvConnArrow(doc, p.kind, h);
        const name = wvHtmlEl(doc, "span", "wv-conn-part-name", text, h) as HTMLElement;
        wvSetBoolAttr(h, "data-why", !p.rows);
        if (!all.length) return { rows: all, whole: true };
        const st = this.tiles.get(p.kind) || { inc: [], exc: [] }, on = wvScopeOn(st), rows = on ? all.filter((l) => wvScopePass(st, l.dot ? KIND[l.dot] : "", false)) : all, n = { pdf: 0, nopdf: 0, web: 0, away: 0 };
        for (const l of all) if (l.dot) n[KIND[l.dot] as "pdf"]++;
        const set = (next: WvScopeState): void => { this.tiles.set(p.kind, next); this.cardAgain(p.kind); };
        const chips = wvRefsChipsEl(doc, n, st, (k, alt) => set(wvScopeNext(this.tiles.get(p.kind) || { inc: [], exc: [] }, k, alt)), true);
        if (chips) { h.append(chips); for (const t of Array.from(chips.querySelectorAll<HTMLElement>("[tabindex]"))) t.dataset.act = p.kind + "-" + t.dataset.kind; }
        const end = wvHtmlEl(doc, "span", "wv-conn-part-end", undefined, h) as HTMLElement, said = on ? wvStr("weavero-lf-count", { shown: rows.length, total: all.length }, null) : wvStr("weavero-conn-card-here", { count: p.here }, null);
        wvHtmlEl(doc, "span", on ? "wv-conn-part-of" : "wv-conn-here", said, end);
        name.title = text + "\n" + said;
        if (on) {
            const clear = wvHtmlEl(doc, "button", "wv-conn-press wv-conn-part-clear", wvStr("weavero-people-filter-clear-all", null, null), end) as HTMLElement;
            clear.title = wvStr("weavero-conn-filter-clear-tip", null, null);
            clear.dataset.act = p.kind + "-clear";
            clear.addEventListener("click", () => set({ inc: [], exc: [] }));
        }
        const few = rows.length <= CARD_ROWS + 1;
        if (this.all.has(p.kind) && !few) {
            const less = wvHtmlEl(doc, "button", "wv-conn-press wv-conn-part-less", wvStr("weavero-conn-less", null, null), end) as HTMLElement;
            less.dataset.act = p.kind + "-all";
            less.addEventListener("click", () => { this.all.delete(p.kind); this.cardAgain(p.kind); });
        }
        return { rows, whole: few || this.all.has(p.kind) };
    }

    /** The paper selected: what it is, what can be done with it, what it cites and what cites it. `to`: the list just filtered or
     *  folded. */
    private cardDraw(c: WvConnCard, name: string, had: boolean, to = ""): void {
        const doc = this.box.ownerDocument, box = this.card, shown = [...this.all].join() + JSON.stringify([...this.tiles]);
        const sig = JSON.stringify([c.key, c.title, c.who, c.where, c.notes, c.ways, c.text && c.text.text, c.acts, c.parts.map((p) => [p.why, p.here, p.rows && p.rows.map((r) => r.key + r.dot + r.cite() + r.title())]), name, shown]);
        if (sig === this.csig) return;
        const same = box.dataset.key === c.key;
        this.csig = sig;
        box.dataset.key = c.key;
        const on = same && box.contains(doc.activeElement) ? doc.activeElement as HTMLElement : null, at = on ? on.dataset.act : "", ring = !!on && on.matches(":focus-visible"), old = box.querySelector(":scope > .wv-conn-papers"), top = same && old ? old.scrollTop : 0;
        this.cardStop();
        box.replaceChildren();
        this.inCard.clear();
        const head = wvHtmlEl(doc, "div", "wv-conn-card-head", undefined, box) as HTMLElement;
        (wvHtmlEl(doc, "div", "wv-conn-card-title", c.title, head) as HTMLElement).title = c.tip;
        const of = wvHtmlEl(doc, "div", "wv-conn-card-of", c.who + (c.who && wvRefWhereText(c.where) ? " · " : ""), head) as HTMLElement;
        if (c.where.pub) wvHtmlEl(doc, c.where.journal ? "i" : "span", "", c.where.pub, of);
        of.append(c.where.nums);
        of.hidden = !of.textContent;
        for (const n of c.notes) {
            const el = wvHtmlEl(doc, "div", "wv-conn-card-of", typeof n === "string" ? n : n.text, head) as HTMLElement;
            el.classList.add("wv-conn-card-note");
            if (typeof n !== "string") el.title = n.tip;
        }
        wvConnWayWrite(head, c.ways || [], (key) => this.acts.pick(key));
        const back = wvHtmlEl(doc, "button", "wv-conn-card-back", undefined, head) as HTMLElement, words = wvStr("weavero-conn-card-back", null, null);
        back.title = words;
        back.setAttribute("aria-label", words);
        back.dataset.act = "back";
        wvSvgEl(doc, "path", { d: "M2,2L10,10M10,2L2,10" }, wvSvgEl(doc, "svg", { viewBox: "0 0 12 12", "aria-hidden": "true" }, back));
        back.addEventListener("click", () => this.acts.pick(""));
        const acts = wvHtmlEl(doc, "div", "wv-conn-acts", undefined, head) as HTMLElement;
        for (const a of c.acts) {
            const b = wvHtmlEl(doc, "button", "wv-conn-act", a.label, acts) as HTMLElement;
            b.dataset.act = a.id;
            if (a.tip) b.title = a.tip;
            // Not to be pressed now, and still to be read why.
            if (a.off) { b.setAttribute("aria-disabled", "true"); continue; }
            b.addEventListener("click", (e) => this.acts.act(c.key, a.id, b, e));
        }
        acts.hidden = !c.acts.length;
        const body = wvHtmlEl(doc, "div", "wv-conn-papers", undefined, box) as HTMLElement;
        if (c.text) (wvHtmlEl(doc, "div", "wv-conn-card-text", c.text.text, body) as HTMLElement).title = c.text.tip;
        const late: Array<() => boolean> = [];
        c.parts.forEach((p, k) => {
            const part = wvHtmlEl(doc, "div", "wv-conn-part", undefined, body) as HTMLElement;
            part.dataset.kind = p.kind;
            const { rows, whole } = this.partHead(p, wvHtmlEl(doc, "div", "wv-conn-part-head", undefined, part) as HTMLElement), n = whole ? rows.length : CARD_ROWS;
            let i = 0;
            const some = (most: number): boolean => { for (const end = Math.min(n, i + most); i < end; i++) this.row({ ...rows[i], way: 0, num: "" }, name, part, "wv-conn-card-" + k + "-" + i); return i < n; };
            if (some(FIRST)) late.push(() => some(NEXT));
            if (whole) return;
            const all = wvHtmlEl(doc, "button", "wv-conn-press wv-conn-part-all", wvStr("weavero-conn-all", { count: rows.length }, null), part) as HTMLElement;
            all.dataset.act = p.kind + "-all";
            all.addEventListener("click", () => { this.all.add(p.kind); this.cardAgain(""); });
        });
        this.fit();
        const go = at ? box.querySelector<HTMLElement>(`[data-act="${at}"]`) || (to ? box.querySelector<HTMLElement>(`[data-kind="${to}"] [data-act]`) : null) : had ? back : null;
        if (go) go.focus({ preventScroll: true, focusVisible: ring } as FocusOptions);
        // Where it was; a list just filtered or folded: its head at the top at the farthest, not somewhere down the page.
        const part = to ? body.querySelector(`:scope > [data-kind="${to}"]`) : null, want = part ? Math.min(top, part.getBoundingClientRect().top - body.getBoundingClientRect().top) : top;
        body.scrollTop = want;
        const reached = body.scrollTop, next = (): void => {
            this.cardTimer = null;
            if (!body.isConnected) return;
            if (!late[0]()) late.shift();
            if (late.length) this.cardTimer = wvTimeout(next, 0);
            else if (reached < want && body.scrollTop === reached) body.scrollTop = want;
        };
        if (late.length) this.cardTimer = wvTimeout(next, 0);
    }
    /** The keyboard is on the list. */
    focus(): void { this.rows.focus({ preventScroll: true }); }
    /** Another paper is selected: its lists are short again, and whole. */
    fold(): void { this.all.clear(); this.tiles.clear(); }
    stop(): void { if (this.timer !== null) wvClearTimeout(this.timer); this.timer = null; this.cardStop(); this.ro.disconnect(); }
}
