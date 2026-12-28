// Module: what the round map of the Connections window means, and the ways to change it (connections-window.ts; MJT 2026-12-25
// 18:48): the cursor on the number of papers (connections-cursor.ts), the four views and "Display", what the size, the distance and the position of the dots mean (all that
// changes the map is above it), and under the map its legend, one named line for each thing the map means (MJT 2026-12-27, "Should be better
// structured"; "I am fine to get an interactive legend. I just want it to be more clear"): what can be pressed to choose papers is filled, what only
// explains is not. The choices are
// lib/conn-view.ts's; the window holds them and draws.

import type { WvConnList } from "./connections-api";
import type { WvConnEdge } from "./connections-edge";
import { WV_CONN_CURSOR_CSS, WvConnCursor } from "./connections-cursor";
import { WV_CU_LEAST } from "../lib/conn-cursor";
import { wvHtmlEl, wvPopupHost } from "../lib/dom";
import { wvSvgEl } from "../lib/svg";
import { wvStr } from "../lib/l10n";
import { wvPpTabKey } from "../lib/people-ptab";
import { wvSplitRtl } from "../lib/split-handle";
import { wvFilterStateRules } from "../lib/style";
import { wvMenuItem, wvMenuTip } from "../lib/menu";
import { WV_CV_DISTS, WV_CV_POSITIONS, WV_CV_VIEWS, wvCvSet, wvCvView } from "../lib/conn-view";
import type { WvCvChoice, WvCvView } from "../lib/conn-view";
import { WV_CONN_LINES } from "./constants";
import { wvRefsMarkColorCSS } from "./refs";
import { WV_CV_SIZES, wvCvRadius, wvCvSamples } from "../lib/conn-scale";
import type { WvCvScale } from "../lib/conn-scale";
import { wvConnTotalNone } from "./work-totals";

const MENU_ID = "wv-conn-choice", FOLD = "weavero.connectionsLegend";

export const WV_CONN_LEGEND_CSS = `${WV_CONN_CURSOR_CSS}
.wv-conn-views { flex: none; box-sizing: border-box; height: 36px; display: flex; align-items: center; gap: 2px; padding-inline: 10px; }
/* As high whatever is chosen, on two lines where one of the five needs them: the map stays as it is. */
.wv-conn-view-line { flex: none; box-sizing: border-box; height: 20px; line-height: 16px; padding-inline: 18px 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--fill-secondary, GrayText); }
.wv-conn-view-line[data-two] { height: 36px; white-space: normal; }
.wv-conn-view { flex: none; margin: 0; padding: 4px 8px; border: 0; border-radius: 5px; background: none; color: var(--fill-secondary, GrayText); font: inherit; white-space: nowrap; appearance: none; }
.wv-conn-view:hover { background: var(--fill-quinary, rgba(128,128,128,0.12)); }
:is(.wv-conn-view[aria-checked="true"], .wv-conn-display[data-own]) { background: var(--fill-quarternary, rgba(128,128,128,0.25)); color: var(--fill-primary, CanvasText); }
@media (forced-colors: active) { :is(.wv-conn-view[aria-checked="true"], .wv-conn-display[data-own]) { forced-color-adjust: none; background: SelectedItem; color: SelectedItemText; } }
.wv-conn-legend { flex: none; display: grid; grid-template-columns: max-content minmax(0, 1fr); column-gap: 10px; align-items: center; padding: 4px 12px 5px; border-top: 1px solid var(--fill-quinary, rgba(128,128,128,0.2)); color: var(--fill-secondary, GrayText); }
.wv-conn-legend[hidden] { display: none; }
.wv-conn-legend b { font-weight: 600; color: var(--fill-primary, CanvasText); }
/* A line is as high as the text, Zotero's text size too. The circles of Size grow with a zoomed map (--wv-conn-dot: the largest one then): their
   line grows over the map's lower edge, so the map keeps its size and nothing on it moves. */
.wv-conn-legend-map { --wv-conn-row: max(20px, 1.4em); --wv-conn-dot: 0px; position: relative; z-index: 1; box-sizing: border-box; align-items: start; align-content: start; gap: 2px 14px; padding-inline-end: 34px; line-height: var(--wv-conn-row);
  margin-top: calc(-1 * max(0px, var(--wv-conn-dot) - var(--wv-conn-row))); background: var(--material-background, Canvas); }
.wv-conn-legend-map[data-folded] { display: block; margin-top: 0; padding: 0; }
/* From the top, level with its name, also where the line keeps the place of a longer one. */
.wv-conn-legend-of { display: flex; flex-wrap: wrap; align-items: center; align-content: start; gap: 0 14px; min-width: 0; }
.wv-conn-legend-map > .wv-conn-legend-of > span { min-width: 0; overflow-wrap: anywhere; }
.wv-conn-legend-map > .wv-conn-legend-of > .wv-conn-sample { flex: none; white-space: nowrap; margin-inline-end: -4px; }
.wv-conn-legend-map > :is([data-row="size"], [data-of="size"]) { line-height: max(var(--wv-conn-row), var(--wv-conn-dot)); }
.wv-conn-legend-map > [data-row="color"] { column-gap: 6px; }
.wv-conn-only { flex: none; display: inline-flex; align-items: center; gap: 6px; box-sizing: border-box; min-height: var(--wv-conn-row); margin: 0; padding: 0 6px; border: 1px solid transparent; border-radius: 4px; background: var(--fill-quinary, rgba(128,128,128,0.1)); color: var(--fill-primary, CanvasText); font: inherit; line-height: 1.25; white-space: nowrap; appearance: none; cursor: pointer; }
.wv-conn-only:hover { background: var(--fill-quarternary, rgba(128,128,128,0.25)); }
/* As its tile (constants.ts .wv-scope-count): one filter, one look. */
.wv-conn-only[data-selected] { background: rgba(94,106,210,0.34); border-color: rgba(94,106,210,0.95); }
.wv-conn-only[data-selected]:hover { background: rgba(94,106,210,0.45); }
:root.wv-ui-dark .wv-conn-only[data-selected] { background: rgba(120,134,255,0.40); border-color: rgba(150,162,255,1); }
.wv-conn-only[data-none] > * { opacity: 0.45; }
${wvFilterStateRules(":not(*)", ".wv-conn-only[data-excluded]").light.slice(2).join("\n")}
@media (forced-colors: active) { .wv-conn-only[data-selected] { forced-color-adjust: none; background: SelectedItem; color: SelectedItemText; } }
.wv-conn-edge-mark { flex: none; box-sizing: border-box; width: 12px; height: 8px; border: 1px solid var(--fill-tertiary, rgba(128,128,128,0.6)); border-radius: 2px; background: var(--fill-quarternary, rgba(128,128,128,0.25)); }
.wv-conn-told { display: flex; align-items: center; min-width: 0; height: var(--wv-conn-row); white-space: nowrap; }
.wv-conn-legend-map > [data-row="lines"] { display: block; }
.wv-conn-hint { flex: 1 1 0; min-width: 0; overflow: hidden; opacity: 0.75; }
/* It folds as a part of the item pane does: the arrow at the end of its first line; folded, the whole line and its name. */
.wv-conn-legend-fold { position: absolute; top: 4px; inset-inline-end: 8px; display: flex; align-items: center; justify-content: space-between; box-sizing: border-box; min-width: 20px; min-height: 20px; margin: 0; padding: 2px; border: 0; border-radius: 5px; background: none; color: var(--fill-secondary, GrayText); font: inherit; font-weight: 600; appearance: none; }
.wv-conn-legend-fold:hover { background: var(--fill-quinary, rgba(128,128,128,0.12)); }
.wv-conn-legend-fold::after { content: ""; flex: none; width: 16px; height: 16px; background: url("chrome://zotero/skin/16/universal/chevron-12.svg") center / contain no-repeat; -moz-context-properties: fill; fill: currentColor; }
.wv-conn-legend-fold[aria-expanded="true"]::after { transform: rotate(180deg); }
.wv-conn-legend-map[data-folded] > .wv-conn-legend-fold { position: static; width: 100%; padding: 4px 10px 4px 12px; border-radius: 0; color: var(--fill-primary, CanvasText); }
.wv-conn-measure { position: absolute; visibility: hidden; white-space: nowrap; }
.wv-conn-views > .wv-conn-choice { height: 24px; }
.wv-conn-views > .wv-conn-display { margin-inline-start: auto; }
.wv-conn-views[data-fit="tight"] > .wv-conn-view, .wv-conn-views[data-fit="icon"] > .wv-conn-view { padding-inline: 5px; }
.wv-conn-views[data-fit="two"] { flex-wrap: wrap; height: auto; padding-block: 4px; }
.wv-conn-views[data-fit="icon"] > .wv-conn-display { font-size: 0; }
.wv-conn-views[data-fit="icon"] > .wv-conn-display::before { content: ""; width: 16px; height: 16px; background: url("chrome://zotero/skin/16/universal/dialog-options.svg") center / contain no-repeat; -moz-context-properties: fill; fill: currentColor; }
menuitem.wv-conn-heading { font-weight: 600; }
.wv-conn-choice { flex: none; display: inline-flex; align-items: center; gap: 4px; margin: 0; height: 19px; padding: 0 6px; border: 1px solid var(--fill-quarternary, rgba(128,128,128,0.4)); border-radius: 5px; background: var(--material-background, Canvas); color: var(--fill-primary, CanvasText); font: inherit; white-space: nowrap; appearance: none; }
.wv-conn-choice:not(:disabled):hover, .wv-conn-choice[aria-expanded="true"] { background: var(--fill-quinary, rgba(128,128,128,0.12)); }
.wv-conn-choice:disabled { opacity: 0.55; }
.wv-conn-choice[hidden] { display: none; }
.wv-conn-choice::after { content: ""; width: 8px; height: 8px; background: url("chrome://zotero/skin/8/universal/chevron-6.svg") center / contain no-repeat; -moz-context-properties: fill; fill: currentColor; }
.wv-conn-sample { display: inline-flex; align-items: center; gap: 4px; font-variant-numeric: tabular-nums; }
.wv-conn-sample > i { flex: none; border-radius: 50%; background: var(--fill-secondary, GrayText); }
.wv-conn-mark { flex: none; box-sizing: border-box; width: 8px; height: 8px; border-radius: 50%; background: currentColor; }
${wvRefsMarkColorCSS(".wv-conn-mark")}
.wv-conn-mark[data-wv-refs-kind="web"] { background: none; border: 1.3px solid var(--fill-secondary, GrayText); }
.wv-conn-arrow { flex: none; width: 24px; height: 10px; fill: none; stroke-width: 1.8; }
.wv-conn-arrow > path { stroke-dasharray: none; }
${(["references", "citing", "links"] as const).map((k) => `.wv-conn-arrow[data-kind="${k}"] { stroke: ${WV_CONN_LINES[k].color}; stroke-dasharray: ${WV_CONN_LINES[k].dash}; } .wv-conn-arrow[data-kind="${k}"] > :is(path, rect) { fill: ${WV_CONN_LINES[k].color}; }`).join("\n")}
.wv-conn-lines { display: inline-flex; align-items: center; gap: 5px; min-width: 0; margin-inline-end: 12px; }
.wv-conn-lines > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
:is(.wv-conn-view, .wv-conn-choice, .wv-conn-only, .wv-conn-legend-fold):focus-visible { outline: 2px solid var(--color-focus-border, Highlight); outline-offset: -2px; }
`;

type Line = "references" | "citing" | "links";
type Row = "color" | "size" | "distance" | "edge" | "lines";
const ROWS: readonly Row[] = ["color", "size", "distance", "edge", "lines"];
/** One explanation of several, each a piece of its own in the line. */
const parted = (text: string): string[] => text.split(/\s*[;；]\s*/);
type Kind = "size" | "dist" | "pos";
/** How many are in list `l`, `n`: "5,000", or "at least 5,000". */
export const wvConnLeast = (l: WvConnList | null | undefined, n: number): number | string => (l && l.least ? wvStr("weavero-conn-seeds-least", { count: n }, null) : n);
/** Whose lines the legend speaks of, the center or the paper one is on. `cites` -1: not known; `-Here`: of them on the map. `among`: is the
 *  center one of those the paper cites, of those that cite it? */
export interface WvConnWho { name: string; brief: string; cites: number; citesHere: number; citing: number; citingHere: number; among?: { cites: WvConnMid; citing: WvConnMid };
    /** So many papers in the center: the lines are theirs together. */
    seeds?: number;
    /** Then the lists of what they cite and what cites them, where not all may be counted. */
    least?: Array<WvConnList | null> }
/** The paper in the center that is one of them, its name with its year and without; or how many of those in the center. Null: none is. */
type WvConnMid = [string, string] | null;
/** That of paper `i`: "Rioboo 2001 cites 6", "14 cite it, Rein 2008 among them". `read`: is what it cites known? `shown`: on the map. */
export function wvConnWho(two: { cites: number[]; citing: number[] }, i: number, mids: number[], read: boolean, shown: number[], name: (k: number, wide: boolean) => string): WvConnWho {
    const of = (l: number[]): WvConnMid => { const m = mids.filter((k) => l.includes(k)), n = m.length > 1 ? wvStr("weavero-conn-seeds-n", { count: m.length }, null) : ""; return !m.length ? null : n ? [n, n] : [name(m[0], true), name(m[0], false)]; };
    const on = new Set([...mids, ...shown]), here = (l: number[]): number => l.filter((k) => on.has(k)).length;
    return { name: name(i, true), brief: name(i, false), cites: read ? two.cites.length : -1, citesHere: here(two.cites), citing: two.citing.length, citingHere: here(two.citing),
        among: { cites: of(two.cites), citing: of(two.citing) } };
}
/** A kind's line, its head at the paper that is cited; the links' ends at a square. */
export function wvConnArrow(doc: Document, kind: Line, into: Element): void {
    const svg = wvSvgEl(doc, "svg", { class: "wv-conn-arrow", "data-kind": kind, viewBox: "0 0 24 10", "aria-hidden": "true" }, into) as SVGElement, back = kind === "citing";
    wvSvgEl(doc, "line", { x1: back ? 24 : 0, y1: 5, x2: back ? 6 : kind === "links" ? 15 : 18, y2: 5 }, svg);
    if (kind === "links") wvSvgEl(doc, "rect", { x: 15, y: 1, width: 8, height: 8, rx: 1.5, "stroke-width": 0 }, svg);
    else wvSvgEl(doc, "path", { d: back ? "M1,5L8,1.8V8.2Z" : "M23,5L16,1.8V8.2Z", "stroke-width": 0 }, svg);
}

/** An entry of a menu; without a key, the heading of those after it. `off`: not to be chosen now. */
export interface WvConnEntry { key: string; label: string; tip?: string; on: boolean; off?: boolean }
/** Zotero's own menu at `anchor`: `entries`, a tick on the one chosen, what each means as its tooltip. */
export function wvConnMenuAt(anchor: HTMLElement, tag: string, entries: WvConnEntry[], pick: (key: string) => void): void {
    const doc = anchor.ownerDocument, xdoc = doc as Document & { createXULElement(n: string): Element };
    type Pop = Element & { hidePopup(): void; openPopup(a: Element, at: string, x: number, y: number, c: boolean, m: boolean): void };
    const old = doc.getElementById(MENU_ID) as unknown as Pop | null;
    if (old) { old.hidePopup(); old.remove(); }
    const pop = xdoc.createXULElement("menupopup") as Pop;
    pop.id = MENU_ID;
    pop.setAttribute("data-wv-tag", tag);
    for (const e of entries) {
        if (!e.key) {
            if (pop.childElementCount) pop.appendChild(xdoc.createXULElement("menuseparator"));
            wvMenuItem(doc, { label: e.label, disabled: true, cls: "wv-conn-heading" }, pop);
            continue;
        }
        const mi = wvMenuItem(doc, { label: e.label, disabled: !!e.off, attrs: { type: "checkbox", autocheck: "false", "data-wv-conn-choice": e.key }, onCommand: () => pick(e.key) }, pop) as Element;
        if (e.on) mi.setAttribute("checked", "true");
        if (e.tip) wvMenuTip(mi, e.tip);
    }
    wvPopupHost(doc).appendChild(pop);
    // Its own tooltip would lie on the menu.
    const tip = anchor.title;
    anchor.title = "";
    anchor.setAttribute("aria-expanded", "true");
    pop.addEventListener("popuphidden", (e) => {
        if (e.target !== pop) return;
        anchor.setAttribute("aria-expanded", "false");
        if (!anchor.title) anchor.title = tip;
        pop.remove();
    });
    pop.openPopup(anchor, "after_start", 0, 2, false, false);
}

/** One of a legend's sample dots, at its true size (`r`, px), with the numbers it stands for. The Connections window's and the Suggested map's. */
export function wvConnSample(into: Element, r: number, text: string, tip = ""): void {
    const doc = into.ownerDocument, s = wvHtmlEl(doc, "span", "wv-conn-sample", undefined, into) as HTMLElement, d = wvHtmlEl(doc, "i", "", undefined, s) as HTMLElement;
    d.style.width = d.style.height = Math.round(20 * r) / 10 + "px";
    s.append(text);
    if (tip) s.title = tip;
}

export interface WvConnMeans {
    choice: WvCvChoice;
    /** The cursor stands at so many papers, of so many; it goes up to `most`. */
    shown: number; total: number; most: number;
    /** So many linked directly to the center are not drawn. */
    left: number;
    /** The same with those that stand apart, nobody knows how near: as many as the dots drawn and the rows listed. */
    here: number; every: number;
    /** The papers apart, in the band at the map's edge; null: this paper's map has none. `direct`: how many papers are linked to the center directly. */
    edge: WvConnEdge | null; direct: number;
    /** What all the dots are multiplied by. */
    scale: number;
    /** How large a dot is for its number. */
    sizes: WvCvScale;
    /** The paper one is on: "Norwood 2014", or in a narrow window "Norwood". */
    name: string;
    /** The name without its year. */
    brief: string;
    /** Several papers in the center: so many. */
    seeds?: number; least?: Array<WvConnList | null>;
    /** What it cites and what cites it, all and on the map; `cites` -1: its list was not read. */
    cites: number; citesHere: number; citing: number; citingHere: number;
    links: boolean;
    /** Under 1,000 px: shorter words, and the legend folded unless it was opened by hand; under 760: the map or the list. */
    size: "wide" | "less" | "narrow";
}
/** Is its text longer than its box? By parts of a pixel: less than one too few already puts the "…". */
export const wvConnCut = (el: Element): boolean => { const r = el.ownerDocument.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().width > el.getBoundingClientRect().width + 0.05; };
export interface WvConnMeansActs { choose: (c: WvCvChoice) => void; count: (n: number) => void; /** How many of the papers shown are in sight; -1: the whole map is. */ seen: () => number;
    /** The legend's colors, just drawn, are the tiles above: `twin` lights them and says what they are; one of them pressed; the band pressed, or pointed at. */
    twin: (el: HTMLElement) => void; tile: (kind: string, alt: boolean) => void; edge: (alt: boolean) => void; point: (on: boolean) => void }

/** A named line of a map's legend, in its two columns: the name, and what the line says, which goes in what is returned. The same for every map. */
export function wvConnLegendRow(into: Element | DocumentFragment, what: string, name: string, tip = ""): HTMLElement {
    const doc = into.ownerDocument!, b = wvHtmlEl(doc, "b", "", name, into) as HTMLElement, s = wvHtmlEl(doc, "span", "wv-conn-legend-of", undefined, into) as HTMLElement;
    if (tip) b.title = s.title = tip;
    s.dataset.row = b.dataset.of = what;
    return s;
}

export class WvConnLegend {
    private near: WvConnCursor;
    private last: WvConnMeans | null = null;
    private sig = "";
    /** What the chosen view shows, in one line under the views. */
    private line: HTMLElement;
    private vsig = "";
    /** How wide the names are at the last width, and how high each line, whatever will be chosen: the map keeps its height. */
    private room = { of: "", names: 0, high: {} as Record<Row, number> };
    /** A paper was pointed at: how to is said no more. */
    private pointed = false;
    private fit = { width: -1, as: "" };
    private display: HTMLElement;
    /** The paper pointed at, with its year and without, while its own lines are drawn beside the middle's. */
    private other: WvConnWho | null = null;
    /** The map is zoomed: its dots are so many times larger. */
    private by = 1;

    constructor(top: HTMLElement, private views: HTMLElement, private box: HTMLElement, private acts: WvConnMeansActs, private tag: string) {
        const doc = top.ownerDocument;
        this.near = new WvConnCursor(top, acts.count);
        this.box.classList.add("wv-conn-legend-map");
        this.box.setAttribute("role", "group");
        this.box.setAttribute("aria-label", wvStr("weavero-conn-legend-show", null, null));
        this.views.setAttribute("role", "radiogroup");
        this.line = wvHtmlEl(doc, "div", "wv-conn-view-line") as HTMLElement;
        this.views.after(this.line);
        const b = this.display = wvHtmlEl(doc, "button", "wv-conn-choice wv-conn-display", wvStr("weavero-conn-display", null, null)) as HTMLElement;
        b.dataset.menu = "display";
        b.title = wvStr("weavero-conn-display-tip", null, null);
        b.setAttribute("aria-label", b.textContent!);
        b.setAttribute("aria-haspopup", "menu");
        b.setAttribute("aria-expanded", "false");
        b.addEventListener("click", () => { if (this.last) this.displayMenu(this.last.choice); });
    }
    /** As it was left by hand; until then folded where the map needs the room. */
    private folded(m: WvConnMeans): boolean { const left = Zotero.Prefs.get(FOLD); return left ? left === "folded" : m.size !== "wide"; }

    draw(m: WvConnMeans): void {
        this.last = m;
        this.cursor(m);
        this.viewsDraw(m);
        const width = this.box.clientWidth, folded = this.folded(m), sig = JSON.stringify([m, folded, width, this.by]);
        if (sig === this.sig) return;
        this.sig = sig;
        const doc = this.box.ownerDocument, ae = doc.activeElement as HTMLElement | null, at = ae && this.box.contains(ae) ? ae.dataset.menu : "", ring = !!ae && ae.matches(":focus-visible");
        this.box.replaceChildren();
        this.box.toggleAttribute("data-folded", folded);
        this.box.style.minHeight = this.box.style.gridTemplateColumns = "";
        const name = wvStr("weavero-conn-legend-show", null, null), b = wvHtmlEl(doc, "button", "wv-conn-legend-fold", folded ? name : "", this.box) as HTMLElement;
        b.dataset.menu = "legend";
        b.title = name;
        b.setAttribute("aria-label", name);
        b.setAttribute("aria-expanded", String(!folded));
        b.addEventListener("click", () => {
            Zotero.Prefs.set(FOLD, folded ? "open" : "folded");
            if (this.last) this.draw(this.last);
        });
        if (!folded) this.open(m, width);
        if (at) this.box.querySelector<HTMLElement>(`[data-menu="${at}"]`)?.focus({ focusVisible: ring } as FocusOptions);
    }
    private open(m: WvConnMeans, width: number): void {
        const { names, high } = this.measured(m, width), css = this.box.ownerDocument.defaultView!.getComputedStyle(this.box), num = (s: string): number => parseFloat(s) || 0, rows = ROWS.filter((r) => r !== "edge" || m.edge);
        // What a zoomed map's circles add, and the box's margin-top takes back: to the line and to the whole, or a free place would swallow it.
        const zoomed = (px: number): string => `calc(${px}px + max(0px, var(--wv-conn-dot) - var(--wv-conn-row)))`;
        if (names) this.box.style.gridTemplateColumns = names + "px minmax(0, 1fr)";
        for (const row of rows) {
            if (row === "edge" && !m.edge!.here) continue;
            const el = this.row(row, m, this.box);
            if (high[row]) el.style.minHeight = row === "size" ? zoomed(high.size) : high[row] + "px";
        }
        this.dots(m);
        // A line that this view does not have leaves its place free: another view has it, on the same map.
        if (names) this.box.style.minHeight = zoomed(rows.reduce((sum, r) => sum + high[r], 2 * (rows.length - 1)) + num(css.paddingBlockStart) + num(css.paddingBlockEnd) + num(css.borderBlockStartWidth));
        this.lines(m);
        this.acts.twin(this.box);
    }

    /** What a color, a size, a place, the edge or a line says, for what is chosen now. */
    private row(row: Row, m: WvConnMeans, into: Element): HTMLElement {
        const time = m.choice.pos === "time", name = row === "distance" && time ? "position" : row;
        const tip = row === "size" ? wvStr("weavero-conn-scale-tip", { size: m.choice.size, top: m.sizes.top }, null) : row === "distance" && !time ? this.nearTip(m) : "";
        const doc = this.box.ownerDocument, el = wvConnLegendRow(into, row, wvStr("weavero-conn-legend", { row: name }, null), tip), say = (text: string): void => { wvHtmlEl(doc, "span", "", text, el); };
        const only = (key: string, text: string, fire: (alt: boolean) => void): HTMLElement => {
            const b = wvHtmlEl(doc, "button", "wv-conn-only", undefined, el) as HTMLElement;
            b.dataset.menu = key;
            b.tabIndex = 0;
            b.append(wvHtmlEl(doc, "i", "") as HTMLElement, wvHtmlEl(doc, "span", "", text) as HTMLElement);
            b.addEventListener("click", (e: MouseEvent) => fire(e.altKey));
            return b;
        };
        if (row === "color") for (const [dot, kind] of [["green", "pdf"], ["blue", "nopdf"], ["ring", "web"]]) {
            const b = only("tile " + kind, wvStr("weavero-conn-color", { dot }, null), (alt) => this.acts.tile(kind, alt)), mark = b.firstElementChild as HTMLElement;
            b.dataset.kind = kind;
            mark.className = "wv-conn-mark";
            mark.dataset.wvRefsKind = kind;
        }
        else if (row === "size") {
            const num = (n: number): string => n.toLocaleString(Zotero.locale);
            for (const x of wvCvSamples(m.sizes)) wvConnSample(el, wvCvRadius(x.n, m.sizes) * m.scale * this.by, num(x.n) + (x.to > x.n ? "–" + num(x.to) : x.more ? "+" : ""));
            if (m.choice.size === "total") wvConnTotalNone(el, m.scale * this.by);
            say(wvStr("weavero-conn-size-said", { size: m.choice.size }, null));
        }
        else if (row === "distance") for (const t of [...(time ? [] : parted(wvStr("weavero-conn-dist-said", { dist: m.choice.dist }, null))), ...parted(wvStr("weavero-conn-pos-said", { pos: m.choice.pos }, null))]) say(t);
        else if (row === "edge") {
            const b = only("edge", wvStr("weavero-conn-legend-edge", null, null), (alt) => this.acts.edge(alt)), state = m.edge ? m.edge.state : "off";
            b.firstElementChild!.className = "wv-conn-edge-mark";
            b.toggleAttribute("data-selected", state === "only");
            b.toggleAttribute("data-excluded", state === "hidden");
            b.toggleAttribute("data-none", !!m.edge && m.edge.none);
            b.setAttribute("aria-pressed", state === "only" ? "true" : state === "hidden" ? "mixed" : "false");
            b.title = m.edge ? m.edge.tip : "";
            for (const [on, off] of [["mouseenter", "mouseleave"], ["focus", "blur"]]) { b.addEventListener(on, () => this.acts.point(true)); b.addEventListener(off, () => this.acts.point(false)); }
        }
        else wvHtmlEl(doc, "div", "wv-conn-told", undefined, el);
        return el;
    }
    /** What the distance means, and the words the map says of a paper with it. */
    private nearTip(m: WvConnMeans): string {
        if (m.choice.dist !== "ways" || m.direct < 2) return wvStr("weavero-conn-dist-tip", { dist: m.choice.dist }, null);
        return wvStr("weavero-conn-legend-dist-tip", { from: (m.seeds || 1) > 1 ? "seeds" : "center", count: Math.max(1, Math.round(0.8 * m.direct)), total: m.direct }, null);
    }
    /** The names' column and each line's height at this width, by the longest that can be chosen. */
    private measured(m: WvConnMeans, width: number): { names: number; high: Record<Row, number> } {
        const doc = this.box.ownerDocument, win = doc.defaultView!, of = width + "|" + win.getComputedStyle(this.box).fontSize;
        if (!width || this.room.of === of) return this.room;
        const test = wvHtmlEl(doc, "div", this.box.className + " wv-conn-measure", undefined, this.box) as HTMLElement, high = {} as Record<Row, number>;
        test.style.width = width + "px";
        const all: Array<[Row, Partial<WvCvChoice>]> = [["color", {}], ...WV_CV_SIZES.map((size): [Row, Partial<WvCvChoice>] => ["size", { size }]), ...WV_CV_DISTS.flatMap((dist) => WV_CV_POSITIONS.map((pos): [Row, Partial<WvCvChoice>] => ["distance", { dist, pos }])), ["edge", {}], ["lines", {}]];
        // As at rest: a zoomed map's circles make their line higher by themselves.
        const by = this.by;
        this.by = 1;
        const els = all.map(([row, x]): [Row, HTMLElement] => [row, this.row(row, { ...m, choice: { ...m.choice, ...x }, sizes: x.size ? { size: x.size, top: x.size === "total" ? 1e5 : 500 } : m.sizes }, test)]);
        this.by = by;
        const names = Math.ceil(Math.max(...Array.from(test.querySelectorAll("b"), (b) => { const r = doc.createRange(); r.selectNodeContents(b); return r.getBoundingClientRect().width; })));
        test.style.gridTemplateColumns = names + "px minmax(0, 1fr)";
        for (const [row, el] of els) high[row] = Math.max(high[row] || 0, el.getBoundingClientRect().height);
        test.remove();
        this.room = { of, names, high };
        return this.room;
    }
    /** How high the largest circle is while the map is zoomed. */
    private dots(m: WvConnMeans): void {
        const r = this.by > 1 ? Math.max(0, ...wvCvSamples(m.sizes).map((x) => wvCvRadius(x.n, m.sizes))) * m.scale * this.by : 0;
        this.box.style.setProperty("--wv-conn-dot", r ? Math.ceil(2 * r) + 2 + "px" : "0px");
    }

    /** The map stands, its dots so many times larger than when it is whole: as large here. */
    zoomed(dots: number): void {
        if (dots !== this.by) { this.by = dots; if (this.last) this.draw(this.last); } else if (this.last) this.cursor(this.last);
    }

    /** `other`, the paper pointed at or selected (null: none any more): what it cites and what cites it, in the same two colors. */
    two(other: WvConnWho | null): void {
        this.other = other;
        if (other) this.pointed = true;
        if (this.last) this.lines(this.last);
    }

    /** Whose lines are on the map: the center's, or those of the paper one is on, in the same place. */
    private lines(m: WvConnMeans): void {
        const row = this.box.querySelector<HTMLElement>('[data-row="lines"] > .wv-conn-told');
        if (!row) return;
        this.told(row, m, this.other || m);
        if (this.pointed) return;
        // Only where it fits: what the lines say comes first.
        const hint = wvHtmlEl(row.ownerDocument, "span", "wv-conn-hint", wvStr("weavero-conn-legend-hint", null, null), row) as HTMLElement;
        if (wvConnCut(hint)) hint.remove();
    }
    private told(lines: HTMLElement, m: WvConnMeans, who: WvConnWho): void {
        const doc = this.box.ownerDocument, among = who.among, own = !among;
        let few = false;
        const line = (kind: Line, text: string, here: number, whole = text, mid = "", midWhole = ""): void => {
            const l = wvHtmlEl(doc, "span", "wv-conn-lines", undefined, lines) as HTMLElement;
            l.dataset.kind = kind;
            wvConnArrow(doc, kind, l);
            const on = here >= 0 ? " " + wvStr("weavero-conn-lines-here", { count: here }, null) : "", with_ = (name: string): string => (name ? wvStr("weavero-conn-lines-among", { name }, null) : "");
            (wvHtmlEl(doc, "span", "", text + (few ? "" : with_(mid) + (own ? on : "")), l) as HTMLElement).title = whole + with_(midWhole) + on;
        };
        // Its list was not read, yet it is known to cite the center, or papers on the map (lines leave it for them): that much is said.
        const part = who.cites < 0 && !!among?.cites, some = who.cites < 0 && !part && who.citesHere > 0 && Number.isFinite(who.citesHere);
        const cites = (name: string, center: string, short = false): string => wvStr("weavero-conn-lines-cites", { state: part ? "part" : some ? (short ? "short" : "some") : who.cites < 0 ? "unknown" : "known", name, count: some ? who.citesHere : who.cites, center }, null), citing = (name: string): string => wvStr("weavero-conn-lines-citing", { name, count: who.citing }, null);
        const it = (kind: "references" | "citing", count: number): string => wvStr("weavero-conn-card-list", { kind, count }, null);
        // Where that does not fit: without the year, then "It" for the name (as its card says it), then without how many are on the
        // map. The numbers are never cut; the tooltip says all of it.
        for (const [name, less] of [[who.name, false], [who.brief, false], ["", false], ["", true]] as Array<[string, boolean]>) {
            few = less;
            lines.replaceChildren();
            if (who.seeds && own) {
                for (const kind of ["references", "citing"] as const) { const [n, here] = kind === "references" ? [who.cites, who.citesHere] : [who.citing, who.citingHere]; const count = wvConnLeast(who.least?.[kind === "references" ? 0 : 1], n); line(kind, wvStr("weavero-conn-seeds-lines", { kind: name ? kind : kind + "-short", count }, null), here < n ? here : -1, wvStr("weavero-conn-seeds-lines", { kind, count }, null)); }
                if (m.links) line("links", wvStr("weavero-conn-lines-links", null, null), -1);
                if (!Array.from(lines.querySelectorAll(".wv-conn-lines > span")).some(wvConnCut)) break;
                continue;
            }
            const mid = (is: WvConnMid | false | undefined): string => (is ? is[name === who.name ? 0 : 1] : ""), all = (is: WvConnMid | false | undefined): string => (is ? is[0] : "");
            line("references", name || who.cites < 0 ? cites(name || who.brief, mid(part && among?.cites), !name) : it("references", who.cites), who.cites > 0 && who.citesHere < who.cites ? who.citesHere : -1, cites(who.name, all(part && among?.cites)), mid(!part && among?.cites), all(!part && among?.cites));
            // The other paper's name is said once.
            const sole = who.citing === 1 && among?.citing, only = (part: string, by: string): string => wvStr("weavero-conn-lines-only", { part, who: by, name: who.name }, null);
            if (sole) line("citing", only("short", mid(sole)), -1, only("full", all(sole)));
            else line("citing", name && own ? citing(name) : it("citing", who.citing), who.citing > 0 && who.citingHere < who.citing ? who.citingHere : -1, citing(who.name), mid(among?.citing), all(among?.citing));
            if (m.links && own) line("links", wvStr("weavero-conn-lines-links", null, null), -1);
            if (!Array.from(lines.querySelectorAll(".wv-conn-lines > span")).some(wvConnCut)) break;
        }
    }

    /** Size, Distance and Position, all their choices in one menu: under each heading, the one taken has the tick. */
    private displayMenu(now: WvCvChoice): void {
        const of = { size: WV_CV_SIZES, dist: WV_CV_DISTS, pos: WV_CV_POSITIONS } as Record<Kind, readonly string[]>, entries: WvConnEntry[] = [];
        for (const [kind, row] of [["size", "size"], ["dist", "distance"], ["pos", "position"]] as Array<[Kind, string]>) {
            entries.push({ key: "", label: wvStr("weavero-conn-legend", { row }, null), on: false });
            const said = (key: string): string => (kind === "size" ? "" : wvStr("weavero-conn-" + kind + "-said", { [kind]: key }, null) + "\n");
            // By the years a dot has one place only.
            for (const key of of[kind]) entries.push({ key: kind + " " + key, label: wvStr("weavero-conn-" + kind, { [kind]: key }, null), tip: said(key) + wvStr("weavero-conn-" + kind + "-tip", { [kind]: key }, null), on: key === now[kind], off: kind === "dist" && now.pos === "time" });
        }
        wvConnMenuAt(this.display, this.tag, entries, (picked) => {
            const [kind, key] = picked.split(" ") as [Kind, string];
            if (this.last && key !== this.last.choice[kind]) this.acts.choose(wvCvSet(this.last.choice, kind, key));
        });
    }

    /** How many papers the map draws: all that are drawn are counted, those apart too, as the list does. */
    private cursor(m: WvConnMeans): void {
        const most = m.most, missing = m.choice.view === "missing", moves = most > WV_CU_LEAST, all = !moves && m.here >= m.every;
        // All are shown: nothing to explain but the pale ones.
        const tip = moves ? wvStr("weavero-conn-nearest-tip" + (missing ? "-missing" : ""), null, null) + (m.left ? "\n" + wvStr("weavero-conn-direct-tip", { count: m.left }, null) : "") + (m.every > m.total ? "\n" + wvStr("weavero-conn-cursor-apart", null, null) : "") : all && missing ? wvStr("weavero-conn-pale-tip", null, null) : "";
        this.near.draw({ at: m.shown, most, here: m.here, every: m.every, what: missing ? "missing" : "papers", left: moves ? m.left : 0, seen: this.acts.seen(), short: m.size !== "wide", tip });
    }

    private viewsDraw(m: WvConnMeans): void {
        const view = m.choice.view, width = this.views.clientWidth, sig = view + "|" + width;
        if (sig === this.vsig) return;
        this.vsig = sig;
        // None of the four: what is chosen is in its menu.
        this.display.toggleAttribute("data-own", !view);
        const says = (v: string): string => wvStr("weavero-conn-view-line", { view: v }, null);
        if (this.fit.width !== width) { this.line.removeAttribute("data-two"); this.line.toggleAttribute("data-two", [...WV_CV_VIEWS, "own"].some((v) => { this.line.textContent = says(v); return this.line.scrollWidth > this.line.clientWidth; })); }
        this.line.textContent = this.line.title = says(view || "own");
        this.display.title = (view ? "" : wvStr("weavero-conn-view-own", null, null) + "\n") + wvStr("weavero-conn-display-tip", null, null);
        const doc = this.views.ownerDocument, ae = doc.activeElement, own = ae === this.display, had = !own && this.views.contains(ae), name = (v: WvCvView): string => wvStr("weavero-conn-view", { view: v }, null);
        const tip = (v: WvCvView): string => wvStr("weavero-conn-view-asks", { view: v }, null) + "\n" + wvStr("weavero-conn-view-lacks", { view: v }, null);
        const pick = (v: string): void => { if (this.last && v !== this.last.choice.view) this.acts.choose(wvCvView(v as WvCvView)); };
        const buttons = (): HTMLElement[] => WV_CV_VIEWS.map((v) => { const b = wvHtmlEl(doc, "button", "wv-conn-view", name(v), this.views) as HTMLElement; b.dataset.view = v; return b; });
        this.views.replaceChildren();
        if (this.fit.width !== width) this.fit = { width, as: width ? this.fitting(buttons(), width, m.size === "narrow") : "" };
        this.views.dataset.fit = this.fit.as;
        this.views.replaceChildren();
        if (this.fit.as === "menu") {
            const b = wvHtmlEl(doc, "button", "wv-conn-choice", view ? name(view) : wvStr("weavero-conn-view-own", null, null), this.views) as HTMLElement;
            b.title = view ? tip(view) : "";
            b.setAttribute("aria-haspopup", "menu");
            b.addEventListener("click", () => wvConnMenuAt(b, this.tag, WV_CV_VIEWS.map((v) => ({ key: v, label: name(v), tip: tip(v), on: v === view })), pick));
            this.views.append(this.display);
            if (had) b.focus();
            if (own) this.display.focus();
            return;
        }
        buttons().forEach((b, i) => {
            const v = WV_CV_VIEWS[i], on = v === view;
            b.title = tip(v);
            b.setAttribute("role", "radio");
            b.setAttribute("aria-checked", String(on));
            b.tabIndex = on || (!view && !i) ? 0 : -1;
            b.addEventListener("click", () => pick(v));
            b.addEventListener("keydown", (e) => {
                const next = e.altKey || !e.key.startsWith("Arrow") ? null : wvPpTabKey(WV_CV_VIEWS, e.key, v, wvSplitRtl(this.views));
                if (next) { e.preventDefault(); pick(next); }
            });
            if (on && had) b.focus();
        });
        this.views.append(this.display);
        if (own) this.display.focus();
    }
    /** All four views in sight: closer together, then with Display as an icon, then on two lines; in a narrow window, one menu.
     *  Its fill alone says which is chosen: none gets wider. */
    private fitting(buttons: HTMLElement[], width: number, narrow: boolean): string {
        const wide = (el: HTMLElement): number => el.getBoundingClientRect().width;
        this.views.dataset.fit = "";
        this.views.append(this.display);
        const full = buttons.map(wide).reduce((a, b) => a + b, 0) + wide(this.display) + 2 * buttons.length + 20;
        if (full <= width) return "";
        if (full - 6 * buttons.length <= width) return "tight";
        this.views.dataset.fit = "icon";
        const icon = buttons.map(wide).reduce((a, b) => a + b, 0) + wide(this.display) + 2 * buttons.length + 20;
        return icon <= width ? "icon" : narrow ? "menu" : "two";
    }
}
