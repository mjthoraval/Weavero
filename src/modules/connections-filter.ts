// Module: the filter line of the Connections window, over its map and its list (connections-window.ts; MJT 2026-12-25 18:49, "Add some
// filters above the graph"): the search field, the kinds, the tiles, how many papers show, and Weavero's funnel.
//
// What passes is lib/conn-filter.ts's. Here: what is known of a paper (`wvConnFact`, from the items and from OpenAlex's
// answer already in memory: nothing is asked of any service), the line and the funnel's popup. The window holds the state
// and draws; the map and the list at the right follow the same one.

import { wvHtmlEl } from "../lib/dom";
import { wvSvgEl } from "../lib/svg";
import { wvStr } from "../lib/l10n";
import { wvLivePlugin } from "../lib/live";
import { wvOutsideClick, wvReachableDocs } from "../lib/dismiss";
import { wvPopupFocus, wvPopupKeys, wvPopupKeysOff } from "../lib/popup-keys";
import { wvFilterIconTile, wvFilterTileFocus } from "../lib/filter-tile";
import { wvFunnelBoxCss, wvFunnelHtmlParts } from "../lib/funnel";
import { wvClearTimeout, wvTimeout } from "../lib/timers";
import { WV_CONN_KINDS_CSS, wvConnKindsBar } from "../lib/conn-kinds";
import type { WvConnKindBtn } from "../lib/conn-kinds";
import { wvScopeNext } from "../lib/scope-chip";
import type { WvScopeState } from "../lib/scope-chip";
import { wvCfActive, wvCfClick, wvCfEmptying, wvCfFunnelOn, wvCfNone, wvCfOnly, wvCfTallied, wvCfYear, wvCfYearBars, wvCfYears } from "../lib/conn-filter";
import type { WvCfGroup, WvCfSpan, WvCfState, WvCfTally } from "../lib/conn-filter";
import { wvLfTypeLabel } from "./list-filter";
import { WV_CHOSEN_CSS, wvChosenFit, wvChosenLine, wvChosenOf } from "./chosen-line";
import type { WvChosen } from "./chosen-line";
import { WV_REFS_CHIPS_CSS, wvRefsChipsEl, wvRefsDrawMark, wvRefsMarkColorCSS } from "./refs";
import type { WvRefsChipCounts } from "./refs";
import type { WvConnNames } from "./connections-facts";
export { wvConnFact } from "./connections-facts";
export type { WvConnNames } from "./connections-facts";

// ---- the line ---------------------------------------------------------------------------

type Tile = "pdf" | "nopdf" | "web";
/** How many of each mark the map shows, `n` of them counted by the cursor; `back`: pale ones behind, which it does not count. */
export interface WvConnTilesHere { n: Record<Tile, number>; back: Record<Tile, number> }
/** Of the papers `shown`, the first `n` of which the cursor counts. */
export function wvConnTilesHere(dots: ArrayLike<string | null>, shown: number[], n: number): WvConnTilesHere {
    const out: WvConnTilesHere = { n: { pdf: 0, nopdf: 0, web: 0 }, back: { pdf: 0, nopdf: 0, web: 0 } };
    shown.forEach((i, k) => { out[k < n ? "n" : "back"][dots[i] === "green" ? "pdf" : dots[i] === "ring" ? "web" : "nopdf"]++; });
    return out;
}

export interface WvConnFilterOf {
    st: WvCfState;
    kinds: WvConnKindBtn[];
    /** `most`: with no filter at all, the widest number a tile has here. */
    tiles: { counts: WvRefsChipCounts; st: WvScopeState; most?: WvRefsChipCounts };
    /** The funnel's numbers; undefined while they are being counted: its groups say so. */
    tally: WvCfTally | undefined;
    /** Of these groups alone something is known; else of all of them. */
    groups?: WvCfGroup[];
    names: WvConnNames;
    /** Anything is on, the tiles too. */
    on: boolean;
    /** Not all the papers are known yet while something is asked of them. */
    waits: boolean;
    /** -1: only links are shown, no paper to count. */
    shown: number; total: number;
    /** Of how many the line says that number, when not of all: "What I Am Missing" counts the works in no library. */
    of?: number;
    /** What is in the center, for the tiles' words. `edge`: the papers apart are hidden (connections-edge.ts). */
    center?: string; edge?: boolean;
}
export interface WvConnFilterActs {
    set: (st: WvCfState) => void;
    tiles: (st: WvScopeState) => void;
    clear: () => void;
    /** The group chosen on the map is let go of. */
    ungroup?: () => void;
    /** The papers apart are shown again. */
    edge?: () => void;
    /** The popup opens: its numbers are wanted. */
    look: () => void;
}

const POP_ID = "wv-conn-pop", ESC = "lazy:conn-filter-esc", ON = "wv-conn-funnel-on", FUNNEL = ".wv-conn-funnel.wv-conn-funnel";
/** Where what is chosen is said: in the line, or in the popup. */
const SAID = `:is(.wv-conn-said, #${POP_ID})`;
/** The least room of what is chosen (px): a count and Clear. */
const SAID_PX = 150;
const TYPED_MS = 150, BARS_MOST = 28, VALUES_MOST = 8;
/** So many more at each press of "more": a large library has tens of thousands of authors. */
const MORE = 200;
const MAGNIFIER = "M11 6C11 8.76 8.76 11 6 11C3.24 11 1 8.76 1 6C1 3.24 3.24 1 6 1C8.76 1 11 3.24 11 6ZM9.87 10.58C8.83 11.47 7.48 12 6 12C2.69 12 0 9.31 0 6C0 2.69 2.69 0 6 0C9.31 0 12 2.69 12 6C12 7.48 11.47 8.83 10.58 9.87L16 15.29L15.29 16L9.87 10.58Z";
/** The search's magnifier. */
export function wvConnGlass(doc: Document, into: Element, px: number): void { wvSvgEl(doc, "path", { "fill-rule": "evenodd", d: MAGNIFIER }, wvSvgEl(doc, "svg", { viewBox: "0 0 16 16", width: px, height: px, "aria-hidden": "true" }, into)); }
/** Where a group's values are known: for the papers in the libraries; for those and OpenAlex's; for every paper. */
const KNOWN: { [G in WvCfGroup]?: "lib" | "names" } = { type: "lib", journal: "names", author: "names", collection: "lib", tag: "lib", mine: "lib" };
/** The groups that are shown before their numbers are there: those that nearly every library has. */
const FRAMES: ReadonlySet<WvCfGroup> = new Set(["type", "journal", "author", "collection", "tag", "least"] as const);
const NO_TALLY: WvCfTally = { total: 0, of: {}, years: new Map(), sorted: new Set() };

export const WV_CONN_FILTER_CSS = `
${WV_CONN_KINDS_CSS}${WV_REFS_CHIPS_CSS}${WV_CHOSEN_CSS}
.wv-conn-filter { flex: none; box-sizing: border-box; display: flex; align-items: center; gap: 8px; min-width: 0; height: 36px; padding-inline: 12px; overflow: hidden; border-bottom: 1px solid var(--fill-quinary, rgba(128,128,128,0.2)); }
.wv-conn-find { flex: 0 1 230px; min-width: 118px; box-sizing: border-box; height: 24px; display: flex; align-items: center; gap: 6px; padding-inline: 6px; border: 1px solid var(--fill-quarternary, rgba(128,128,128,0.4)); border-radius: 5px; }
.wv-conn-find:focus-within { border-color: var(--color-accent, Highlight); }
.wv-conn-find > svg, .wv-conn-find-open > svg { flex: none; fill: currentColor; color: var(--fill-secondary, GrayText); }
.wv-conn-find > input { flex: 1 1 auto; min-width: 0; margin: 0; padding: 0; border: none; outline: none; background: transparent; color: inherit; font: inherit; appearance: none; text-overflow: ellipsis; }
.wv-conn-find-open { display: none; position: relative; flex: none; align-items: center; justify-content: center; width: 28px; height: 28px; margin: 0; padding: 0; border: none; border-radius: 5px; background: none; color: inherit; appearance: none; }
.wv-conn-find-open:hover, button.wv-conn-clear:hover { background: var(--fill-quinary, rgba(128,128,128,0.12)); }
.wv-conn-find-open[data-on]::after { content: ""; position: absolute; top: 5px; inset-inline-end: 5px; width: 6px; height: 6px; border-radius: 50%; background: var(--color-accent, #4072e5); }
:is(.wv-conn-find-open, button.wv-conn-clear, .wv-conn-funnel):focus-visible { outline: 2px solid var(--color-focus-border, Highlight); outline-offset: -2px; }
.wv-conn-filter > .wv-scope-counts { flex: none; margin: 0; align-self: center; }
/* A tile keeps the width of its largest number, whatever is filtered. */
.wv-scope-count-n[data-most] { display: inline-grid; justify-items: end; font-variant-numeric: tabular-nums; }
.wv-scope-count-n[data-most]::before { content: attr(data-most); height: 0; overflow: hidden; visibility: hidden; }
.wv-refs-chips .wv-scope-count[data-none] > * { opacity: 0.45; }
/* What is chosen, after the funnel: always as much room, so that nothing before it moves when it comes, grows or goes. As high as the line: empty
   and without a height it is not counted in the line's scrollWidth (fit). */
.wv-conn-said { flex: 1 0 ${SAID_PX}px; min-width: 0; align-self: stretch; display: flex; align-items: center; overflow: hidden; }
.wv-conn-said > .wv-chosen { flex: 1 1 auto; padding: 0; }
/* The dot of a tile, in its chip as in the tile. */
${SAID} .wv-refs-chip-ic { display: inline-flex; align-items: center; justify-content: center; width: 10px; height: 14px; }
${SAID} .wv-refs-chip-ic > svg { width: 10px; height: 10px; }
${wvRefsMarkColorCSS(SAID + " .wv-refs-chip-ic")}
button.wv-conn-clear { margin: 0; padding: 2px 6px; border: none; border-radius: 5px; background: none; color: var(--color-accent, LinkText); font: inherit; appearance: none; }
/* Too long for the window: the field folds to its magnifier (opened, it takes the line), then what is chosen, last the tiles go into the funnel. */
.wv-conn-filter:is([data-fit="1"], [data-fit="2"], [data-fit="3"]):not([data-find]) > .wv-conn-find { display: none; }
.wv-conn-filter:is([data-fit="1"], [data-fit="2"], [data-fit="3"]):not([data-find]) > .wv-conn-find-open { display: flex; }
.wv-conn-filter:is([data-fit="2"], [data-fit="3"]) > .wv-conn-said { display: none; }
#${POP_ID} > .wv-chosen { flex-wrap: wrap; white-space: normal; padding: 0; }
.wv-conn-filter[data-find] > .wv-conn-find { flex: 1 1 0; }
.wv-conn-pop-tiles { display: flex; margin: 0 0 8px; }
.wv-conn-filter[data-find] > .wv-scope-counts, .wv-conn-filter[data-fit="3"] > .wv-refs-chips { display: none; }
${wvFunnelBoxCss(FUNNEL, "." + ON)}
${FUNNEL} { margin: 0; color: var(--fill-secondary, GrayText); fill: currentColor; appearance: none; }
${FUNNEL}[aria-expanded="true"] { background: var(--fill-quarternary, rgba(128,128,128,0.3)); }
#${POP_ID} { position: fixed; z-index: 100; box-sizing: border-box; display: flex; flex-direction: column; gap: 8px; width: 320px; padding: 8px; overflow: auto; scrollbar-color: var(--color-scrollbar) var(--color-scrollbar-background);
  border-radius: 6px; border: 1px solid var(--fill-quarternary, rgba(128,128,128,0.35)); background: var(--material-toolbar, Canvas); color: var(--fill-primary, CanvasText); box-shadow: 0 4px 16px rgba(0,0,0,0.25); font-size: 12px; outline: none; user-select: none; }
#${POP_ID} > * { flex: none; }
.wv-conn-group { display: flex; flex-direction: column; gap: 4px; min-width: 0; padding: 5px 6px; }
.wv-conn-group-head { font-size: 10px; opacity: 0.75; text-transform: uppercase; letter-spacing: 0.04em; }
.wv-conn-values { display: flex; flex-wrap: wrap; gap: 4px; min-width: 0; }
.wv-conn-value.wv-conn-value { max-width: 100%; min-width: 0; margin: 0; }
.wv-conn-value > .wv-conn-value-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wv-conn-value > .wv-conn-value-n { flex: none; opacity: 0.65; font-variant-numeric: tabular-nums; }
.wv-conn-span { display: flex; align-items: center; gap: 6px; }
.wv-conn-span > input { width: 58px; box-sizing: border-box; height: 22px; margin: 0; padding: 0 6px; border: 1px solid var(--fill-quarternary, rgba(128,128,128,0.4)); border-radius: 5px; outline: none; background: var(--material-background, Canvas); color: inherit; font: inherit; appearance: none; font-variant-numeric: tabular-nums; }
.wv-conn-span > input:focus { border-color: var(--color-accent, Highlight); }
.wv-conn-bars { display: flex; align-items: stretch; height: 46px; }
.wv-conn-year.wv-conn-year { flex: 1 1 0; min-width: 0; display: flex; align-items: flex-end; margin: 0; padding: 0 1px; border: none; border-radius: 2px; background: none; appearance: none; }
.wv-conn-year[data-before] { margin-inline-end: 4px; }
.wv-conn-counting { align-self: center; padding: 2px 0; opacity: 0.65; font-style: italic; }
.wv-conn-year:hover { background: var(--fill-quinary, rgba(128,128,128,0.15)); }
.wv-conn-year > i { flex: 1 1 auto; border-radius: 1px 1px 0 0; background: var(--fill-tertiary, rgba(128,128,128,0.6)); }
.wv-conn-year[data-selected] > i { background: var(--color-accent, #4072e5); }
.wv-conn-year[data-excluded] > i { background: rgba(220,72,72,0.85); }
.wv-conn-year:focus-visible { outline: 2px solid var(--color-focus-border, Highlight); outline-offset: -1px; }
.wv-conn-ends { display: flex; justify-content: space-between; opacity: 0.75; font-size: 10px; font-variant-numeric: tabular-nums; }
`;

export class WvConnFilterBar {
    private line: HTMLElement;
    private find: HTMLElement;
    private input: HTMLInputElement;
    private open: HTMLElement;
    private said: HTMLElement;
    private funnel: HTMLElement;
    private last: WvConnFilterOf | null = null;
    private typed: unknown = null;
    private fits = "";
    private grp: { text: string; n: number } | null = null;
    private map: WvConnTilesHere | null = null;
    /** The legend, whose colors are the same three filters. */
    private also: HTMLElement | null = null;
    private pop: { panel: HTMLElement; /** How many more of a group are shown than its first ones. */ all: Map<WvCfGroup, number>; stop: () => void } | null = null;
    /** The mouse is down on the line or its popup: they are drawn again once it is up and its click is over (`due`). Else what is
     *  pressed goes before the click, for instance a year bar pressed while the years just typed are taken. */
    private pressed = false;
    private due = false;
    private up: unknown = null;
    /** Its listeners on the window go. */
    private off: () => void;

    constructor(box: HTMLElement, private acts: WvConnFilterActs, private tag: string) {
        const doc = box.ownerDocument, win = doc.defaultView as Window, words = wvStr("weavero-lf-toggle", null, "tooltiptext");
        this.line = wvHtmlEl(doc, "div", "wv-conn-filter", undefined, box) as HTMLElement;
        this.line.addEventListener("mousedown", this.down, true);
        // The click comes right after the mouse is up. Let go outside the window, or never told: the window is left.
        const up = (): void => { if (this.pressed && this.up === null) this.up = wvTimeout(() => this.released(), 0); };
        win.addEventListener("mouseup", up, true);
        const left = (e: Event): void => { if (e.target === win) up(); };
        win.addEventListener("blur", left, true);
        this.off = () => { win.removeEventListener("mouseup", up, true); win.removeEventListener("blur", left, true); };
        this.line.setAttribute("role", "toolbar");
        this.line.setAttribute("aria-label", wvStr("weavero-conn-filter-tip", null, null));
        this.open = wvHtmlEl(doc, "button", "wv-conn-find-open", undefined, this.line) as HTMLElement;
        this.open.title = words;
        this.open.setAttribute("aria-label", words);
        wvConnGlass(doc, this.open, 16);
        this.open.addEventListener("click", () => this.seek());
        this.find = wvHtmlEl(doc, "div", "wv-conn-find", undefined, this.line) as HTMLElement;
        wvConnGlass(doc, this.find, 12);
        const input = this.input = wvHtmlEl(doc, "input", "", undefined, this.find) as HTMLInputElement;
        input.type = "text";
        input.setAttribute("spellcheck", "false");
        input.title = wvStr("weavero-conn-filter-find-tip", null, null);
        input.addEventListener("input", () => { wvClearTimeout(this.typed); this.typed = wvTimeout(() => this.take(), TYPED_MS); });
        input.addEventListener("blur", () => { if (!this.line.hasAttribute("data-find")) return; this.line.removeAttribute("data-find"); this.fit(true); });
        input.addEventListener("keydown", (e) => {
            if (e.key === "Enter") { this.take(); return; }
            if (e.key !== "Escape") return;
            // First the words, then the field.
            e.preventDefault();
            e.stopPropagation();
            if (input.value) { input.value = ""; this.take(); return; }
            const folded = this.line.hasAttribute("data-find");
            input.blur();
            if (folded) this.open.focus();
        });
        const b = this.funnel = wvHtmlEl(doc, "button", "wv-conn-funnel", undefined, this.line) as HTMLElement;
        b.setAttribute("aria-haspopup", "dialog");
        b.setAttribute("aria-expanded", "false");
        const parts = wvFunnelHtmlParts(doc);
        b.append(parts.icon, parts.arrow);
        b.addEventListener("click", () => { if (this.pop) this.close(true); else this.openPop(); });
        this.said = wvHtmlEl(doc, "span", "wv-conn-said", undefined, this.line) as HTMLElement;
        this.said.setAttribute("role", "status");
        const RO = (doc.defaultView as unknown as { ResizeObserver: typeof ResizeObserver }).ResizeObserver;
        new RO(() => this.fit(false)).observe(this.line);
    }

    /** The cursor in the field, its words selected; folded, it opens. */
    seek(): void {
        if (this.open.getBoundingClientRect().width) this.line.setAttribute("data-find", "");
        this.input.focus();
        this.input.select();
    }

    private down = (): void => { wvClearTimeout(this.up); this.up = null; this.pressed = true; };
    private released(): void {
        this.up = null;
        this.pressed = false;
        const o = this.due ? this.last : null;
        this.due = false;
        if (o) this.draw(o);
    }

    /** What is typed is asked for. */
    private take(): void {
        wvClearTimeout(this.typed);
        this.typed = null;
        const o = this.last;
        if (o && o.st.text !== this.input.value) this.acts.set({ ...o.st, text: this.input.value });
    }

    draw(o: WvConnFilterOf): void {
        const doc = this.line.ownerDocument;
        this.last = o;
        if (this.pressed) { this.due = true; return; }
        if (this.input.value !== o.st.text && this.typed === null) this.input.value = o.st.text;
        this.input.placeholder = wvStr("weavero-lf-placeholder", { kind: "citedBy", count: o.total }, "placeholder");
        this.open.toggleAttribute("data-on", !!o.st.text.trim());
        const ae = doc.activeElement as HTMLElement | null, chip = ae && ae.closest(".wv-conn-filter > .wv-scope-counts") ? ae : null;
        const at = chip ? { bar: chip.closest(".wv-refs-chips") ? ".wv-refs-chips" : ".wv-conn-show", kind: chip.dataset.kind, ring: chip.matches(":focus-visible") } : null;
        for (const el of Array.from(this.line.querySelectorAll(":scope > .wv-scope-counts"))) el.remove();
        const bar = wvConnKindsBar(doc, o.kinds, o.st.kinds, (kind, alt) => { if (this.last) this.acts.set({ ...this.last.st, kinds: wvScopeNext(this.last.st.kinds, kind, alt) }); });
        this.line.insertBefore(bar, this.funnel);
        // The diamond opens its tab (connections-tabs.ts): nothing of what a filter's click does is said of it.
        const tab = o.kinds.find((k) => k.kind === "similar"), dia = bar.querySelector<HTMLElement>('[data-kind="similar"]');
        if (tab && dia) dia.title = tab.name;
        const tiles = this.tiles(o);
        if (tiles) this.line.insertBefore(tiles, this.funnel);
        const again = at ? this.line.querySelector<HTMLElement>(`${at.bar} [data-kind="${at.kind}"][tabindex]`) : null;
        if (at && again) again.focus({ preventScroll: true, focusVisible: at.ring } as FocusOptions);

        this.tell(o);
        if (this.also) this.say(this.also, o);

        const tip = [wvStr("weavero-conn-filter-tip", null, null), ...this.chosen(o)];
        this.funnel.title = tip.join("\n");
        this.funnel.setAttribute("aria-label", tip.join(", "));
        this.fit(true);
        this.dot(o);
    }

    /** What is chosen, all of it in one place: how many papers that leaves, each thing with its ×, Clear for them all (chosen-line.ts). */
    private tell(o: WvConnFilterOf): void {
        const doc = this.line.ownerDocument, ae = doc.activeElement, had = !!ae && this.said.contains(ae);
        this.said.replaceChildren();
        const line = this.sum(o);
        if (!line) { if (had) this.input.focus({ preventScroll: true }); return; }
        this.said.append(line);
        wvChosenFit(line);
        if (had) line.querySelector<HTMLElement>(".wv-conn-clear")!.focus({ preventScroll: true });
    }
    /** That line; null while nothing is chosen. */
    private sum(o: WvConnFilterOf): HTMLElement | null {
        const grp = this.grp;
        if (!o.on && !grp) return null;
        const shown = grp ? grp.n : o.shown, clear = (): void => this.clear();
        return wvChosenLine(this.line.ownerDocument, {
            count: o.waits ? wvStr("weavero-lf-busy", null, null) : shown >= 0 ? wvStr("weavero-conn-filter-count", { shown, total: grp ? o.total : o.of ?? o.total }, null) : "",
            chosen: this.picked(o), clearTip: wvStr("weavero-conn-filter-clear-tip", null, null),
            press: (el) => {
                el.classList.add("wv-conn-clear");
                el.addEventListener("click", (e) => { if (e.button === 0) clear(); });
                el.addEventListener("keydown", (e) => { if (e.key !== "Enter" && e.key !== " ") return; e.preventDefault(); clear(); });
            },
        });
    }
    private clear(): void { wvClearTimeout(this.typed); this.typed = null; this.input.value = ""; this.acts.clear(); }
    /** What is chosen leaves none of the papers `any` looks for: that said, and the press that takes off what does it and no more. */
    emptied(any: (st: WvCfState, tiles: WvScopeState) => boolean): { text: string; press: string; tip: string; go: () => void } | null {
        const o = this.last, all = o ? this.picked(o).filter((p) => p.key !== "edge" && p.key !== "group") : [];
        if (!o || !all.length) return null;
        const keys = wvCfEmptying(all.map((p) => p.key), (only) => { const now = wvCfOnly({ st: o.st, tiles: o.tiles.st }, only); return any(now.st, now.tiles); });
        if (!keys.length) return null;
        const off = all.filter((p) => keys.includes(p.key)), whole = off.length === all.length && all.length > 1, said = (p: WvChosen): string => wvStr("weavero-conn-filter-chip", { out: p.out ? "yes" : "no", name: p.name }, null);
        // A tile of the user's papers by the legend's words: its tooltip has a number, and says "your".
        const p = off[0], mine = p.out ? "" : p.key === "tile pdf" ? "green" : p.key === "tile nopdf" ? "blue" : "", which = all.length === 1 ? "single" : off.length === 1 ? "named" : "more";
        return {
            // The words searched for have their quotation marks.
            text: wvStr("weavero-conn-list-own-only", { which, name: p.key === "text" ? p.name : "“" + (p.out ? said(p) : mine ? wvStr("weavero-conn-color", { dot: mine }, null) : p.name) + "”" }, null),
            press: whole ? wvStr("weavero-people-filter-clear-all", null, null) : wvStr("weavero-conn-list-own-remove"), tip: whole ? wvStr("weavero-conn-filter-clear-tip", null, null) : off.map(said).join("\n"),
            go: () => { if (whole) this.clear(); else for (const x of off) x.drop(); },
        };
    }
    /** In the order of the controls: the words, the kinds, the tiles, the funnel's; then the group chosen on the map. */
    private picked(o: WvConnFilterOf): WvChosen[] {
        const out: WvChosen[] = [], less = (st: WvScopeState, k: string): WvScopeState => ({ inc: st.inc.filter((x) => x !== k), exc: st.exc.filter((x) => x !== k) });
        const text = o.st.text.trim(), now = (): WvConnFilterOf => this.last || o;
        if (text) out.push({ key: "text", name: "“" + text + "”", out: false, drop: () => { wvClearTimeout(this.typed); this.typed = null; this.input.value = ""; this.acts.set({ ...now().st, text: "" }); } });
        for (const [l, hidden] of [[o.st.kinds.inc, false], [o.st.kinds.exc, true]] as const) for (const k of l) {
            // The diamond is a tab, no filter.
            if (k !== "similar") out.push({ key: "kind " + k, name: wvStr("weavero-conn-kind", { kind: k }, null), out: hidden, drop: () => this.acts.set({ ...now().st, kinds: less(now().st.kinds, k) }) });
        }
        for (const [l, hidden] of [[o.tiles.st.inc, false], [o.tiles.st.exc, true]] as const) for (const k of l) {
            out.push({ key: "tile " + k, name: wvStr("weavero-refs-chip", { kind: k, count: o.tiles.counts[k as Tile] }, "title"), out: hidden, drop: () => this.acts.tiles(less(now().tiles.st, k)),
                draw: (at) => { const ic = wvHtmlEl(at.ownerDocument, "span", "wv-refs-chip-ic", undefined, at) as HTMLElement; ic.dataset.kind = k; wvRefsDrawMark(at.ownerDocument, ic, k as Tile, {}, null); } });
        }
        out.push(...wvChosenOf(this.line.ownerDocument, o.st, (p) => (p.part === "least" ? wvStr("weavero-conn-filter-least", { count: Number(p.key) }, null) : this.name(p.part as WvCfGroup, p.key)), (next) => this.acts.set(next(now().st))));
        if (o.edge && this.acts.edge) { const go = this.acts.edge; out.push({ key: "edge", name: wvStr("weavero-conn-apart", null, null), out: true, drop: () => go() }); }
        if (this.grp && this.acts.ungroup) { const go = this.acts.ungroup; out.push({ key: "group", name: this.grp.text, out: false, drop: () => go() }); }
        return out;
    }
    /** The group chosen on the map, by its words there, and how many papers it has; null: none. */
    group(g: { text: string; n: number } | null): void {
        const was = this.grp;
        if (was === g || (was && g && was.text === g.text && was.n === g.n)) return;
        this.grp = g;
        if (this.pressed) this.due = true; else if (this.last) { this.tell(this.last); this.dot(this.last); }
    }

    private tiles(o: WvConnFilterOf): HTMLElement | null {
        const el = wvRefsChipsEl(this.line.ownerDocument, o.tiles.counts, o.tiles.st, (k, alt) => { if (this.last) this.acts.tiles(wvScopeNext(this.last.tiles.st, k, alt)); }, false, o.tiles.most);
        if (el) this.say(el, o);
        return el;
    }

    /** What the map shows now (null: no map), for the tiles' tooltips. A tile's own number is of the papers there are to choose from: no
     *  press, cursor or zoom changes it (MJT 2026-12-27, "confusing to have a filter with label and size changing after clicking on it"). */
    here(map: WvConnTilesHere | null): void {
        this.map = map;
        const o = this.last;
        if (o) for (const el of [this.line, ...(this.pop ? [this.pop.panel] : [])]) for (const t of Array.from(el.querySelectorAll(".wv-refs-chips"))) this.say(t, o);
        if (o && this.also) this.say(this.also, o);
    }
    /** The colors in `legend` say what the tiles say, and are lit with them. */
    twin(legend: HTMLElement): void { this.also = legend; if (this.last) this.say(legend, this.last); }
    /** One of them is pressed. */
    pressTile(kind: string, alt: boolean): void { if (this.last) this.acts.tiles(wvScopeNext(this.last.tiles.st, kind, alt)); }
    private say(tiles: Element, o: WvConnFilterOf): void {
        for (const t of Array.from(tiles.querySelectorAll<HTMLElement>(":is([data-kind='pdf'], [data-kind='nopdf'], [data-kind='web'])[tabindex]"))) {
            const kind = t.dataset.kind as Tile, total = o.tiles.counts[kind], shown = this.map ? this.map.n[kind] : total, back = this.map ? this.map.back[kind] : 0;
            const state = o.tiles.st.inc.includes(kind) ? "only" : o.tiles.st.exc.includes(kind) ? "hidden" : "off";
            const name = wvStr("weavero-conn-tile-tip", { kind, total, name: o.center || "", filters: wvCfActive(o.st) || o.edge ? "yes" : "no" }, null) + (total ? " " + wvStr("weavero-conn-tile-on", { shown, back, part: back ? "back" : shown === total ? "all" : "some" }, null) : "");
            t.setAttribute("aria-label", name);
            if (tiles === this.also) {
                t.toggleAttribute("data-selected", state === "only"); t.toggleAttribute("data-excluded", state === "hidden"); t.toggleAttribute("data-none", !total);
                t.setAttribute("aria-pressed", state === "only" ? "true" : state === "hidden" ? "mixed" : "false");
            }
            t.title = name + "\n" + (state === "off" && shown < total ? wvStr("weavero-conn-tile-hint", null, null) : wvStr("weavero-scope-toggle-hint", { state }));
        }
    }

    /** What the funnel holds, a line each, for its tooltip. */
    private chosen(o: WvConnFilterOf): string[] {
        const out: string[] = [], say = (kind: string, value: string, exclude: boolean): void => { out.push(wvStr("weavero-filter-pill-tip", { exclude: exclude ? "yes" : "no", kind, value }, null)); };
        for (const [spans, exc] of [[o.st.years.inc, false], [o.st.years.exc, true]] as const) for (const s of spans) say(this.title("year"), this.span(s), exc);
        for (const g of Object.keys(o.st.of) as WvCfGroup[]) for (const [keys, exc] of [[o.st.of[g]!.inc, false], [o.st.of[g]!.exc, true]] as const) for (const k of keys) say(this.title(g), this.name(g, k), exc);
        return out;
    }
    private span(s: WvCfSpan): string { return s[0] === s[1] ? String(s[0]) : s[0] + "–" + s[1]; }
    private title(g: WvCfGroup | "year"): string {
        return g === "year" ? wvStr("weavero-lf-sort-short", { field: "year" }, null) : g === "type" ? wvStr("weavero-filter-dim-item-type", null, null) : g === "author" ? wvStr("weavero-filter-dim-author", null, null)
            : g === "tag" ? wvStr("weavero-filter-dim-tag", null, null) : wvStr("weavero-conn-filter-group", { group: g }, null);
    }
    private name(g: WvCfGroup, key: string): string {
        if (g === "type") return wvLfTypeLabel(key) || key;
        if (g === "least") return Number(key).toLocaleString();
        if (g === "mine" || g === "unsure") return wvStr("weavero-conn-filter-value", { value: g === "mine" ? key : "unsure" }, null);
        return (this.last && this.last.names.get(g + ":" + key)) || key;
    }

    /** The funnel says that it holds something chosen, and its popup what. */
    private dot(o: WvConnFilterOf): void { this.funnel.classList.toggle(ON, this.lit(o)); if (this.pop) this.fill(); }
    /** The line whole at the window's width: first the field folds, then what is chosen, last the tiles go into the funnel's popup: in a narrow
     *  window, its legend folded, the tiles are the only place that shows the colors (the master, 2026-12-27). While what is chosen is in the
     *  line it has its room in any case, so nothing before it depends on it; it is fitted to that. */
    private fit(anew: boolean): void {
        if (this.line.hasAttribute("data-find")) return;
        const w = String(this.line.clientWidth);
        if (!this.line.clientWidth || (!anew && w === this.fits)) return;
        this.fits = w;
        const had = this.line.dataset.fit;
        for (let i = 0; i < 4; i++) {
            this.line.dataset.fit = String(i);
            if (this.line.scrollWidth <= this.line.clientWidth) break;
        }
        const chosen = this.said.querySelector<HTMLElement>(".wv-chosen");
        if (chosen) wvChosenFit(chosen);
        if (had !== this.line.dataset.fit && this.last) this.dot(this.last);
    }
    /** Has the line no room for the tiles? The funnel holds them then. */
    private tilesIn(): boolean { return this.line.dataset.fit === "3"; }
    /** Nor for what is chosen? The funnel says that something is, its popup what. */
    private saidIn(): boolean { return Number(this.line.dataset.fit) >= 2; }
    private lit(o: WvConnFilterOf): boolean { return wvCfFunnelOn(o.st) || (this.saidIn() && (o.on || !!this.grp)); }

    // ---- the funnel's popup ------------------------------------------------------------

    private openPop(): void {
        const doc = this.line.ownerDocument, win = doc.defaultView as Window & typeof globalThis;
        this.close(false);
        const p = wvHtmlEl(doc, "div", undefined, undefined, doc.documentElement) as HTMLElement;
        p.id = POP_ID;
        p.setAttribute("data-wv-tag", this.tag);
        p.setAttribute("role", "dialog");
        p.addEventListener("mousedown", this.down, true);
        p.setAttribute("aria-label", wvStr("weavero-conn-filter-tip", null, null));
        const place = (): void => this.place();
        win.addEventListener("resize", place);
        const undo = wvOutsideClick({ panel: p, docs: wvReachableDocs(doc), owner: wvLivePlugin() as object | null, keep: () => [this.funnel], onOutside: () => this.close(false) });
        wvPopupKeys({ win, key: ESC, panel: p, tag: this.tag, active: () => true, close: () => this.close(true) });
        this.pop = { panel: p, all: new Map(), stop: () => { win.removeEventListener("resize", place); undo(); wvPopupKeysOff(win, ESC); } };
        this.funnel.setAttribute("aria-expanded", "true");
        this.fill();
        wvPopupFocus(p);
        this.acts.look();
    }

    /** Is the popup open? What it lists is then kept up to date. */
    get popped(): boolean { return !!this.pop; }

    close(focus: boolean): void {
        const o = this.pop;
        if (!o) return;
        this.pop = null;
        o.stop();
        o.panel.remove();
        this.funnel.setAttribute("aria-expanded", "false");
        if (focus) this.funnel.focus({ preventScroll: true });
    }
    /** The window goes, or the tab it is in. */
    away(): void { this.close(false); this.off(); wvClearTimeout(this.typed); wvClearTimeout(this.up); this.typed = this.up = null; this.pressed = this.due = false; }

    /** Under the funnel, its end at the funnel's. */
    private place(): void {
        const p = this.pop && this.pop.panel, win = this.line.ownerDocument.defaultView;
        if (!p || !win) return;
        const r = this.funnel.getBoundingClientRect(), rtl = win.getComputedStyle(this.funnel).direction === "rtl", top = Math.round(r.bottom + 4);
        p.style.top = top + "px";
        p.style.maxHeight = win.innerHeight - top - 8 + "px";
        p.style.left = Math.round(Math.max(8, Math.min(rtl ? r.left : r.right - p.offsetWidth, win.innerWidth - p.offsetWidth - 8))) + "px";
    }

    private fill(): void {
        const o = this.last, pop = this.pop;
        if (!o || !pop) return;
        const p = pop.panel, doc = p.ownerDocument, refocus = wvFilterTileFocus(p, ["data-wv-conn-value"]), was = p.scrollTop;
        p.replaceChildren();
        // From the state as it is at the click, which may be newer than what is drawn.
        const set = (to: (st: WvCfState) => WvCfState): void => { if (wvLivePlugin() && this.last) this.acts.set(to(this.last.st)); };
        const none = (): void => { const n = wvCfNone(); if (this.tilesIn() && wvLivePlugin()) this.acts.tiles({ inc: [], exc: [] }); set((st) => ({ ...st, years: n.years, of: n.of })); };
        const top = wvHtmlEl(doc, "div", "wv-filter-top-bar", undefined, p);
        wvHtmlEl(doc, "span", "wv-filter-top-hint", wvStr("weavero-people-filter-hint", null, null), top);
        const clear = wvHtmlEl(doc, "button", "wv-filter-clear-btn", wvStr("weavero-people-filter-clear-all", null, null), top) as HTMLElement;
        clear.setAttribute("data-wv-conn-value", "clear");
        clear.addEventListener("click", none);
        const x = wvHtmlEl(doc, "button", "wv-filter-clear-icon", undefined, top) as HTMLElement, words = wvStr("weavero-people-filter-clear-close", null, null);
        x.title = words;
        x.setAttribute("aria-label", words);
        x.addEventListener("click", () => { none(); this.close(true); });
        // The line of what is chosen has its own Clear, for all of it.
        const line = this.saidIn() ? this.sum(o) : null;
        if (line) p.append(line);
        if (!wvCfFunnelOn(o.st) && !(this.tilesIn() && o.tiles.st.inc.length + o.tiles.st.exc.length)) clear.style.visibility = x.style.visibility = "hidden";

        const tiles = this.tilesIn() ? this.tiles(o) : null;
        if (tiles) {
            for (const t of Array.from(tiles.querySelectorAll<HTMLElement>("[data-kind][tabindex]"))) t.setAttribute("data-wv-conn-value", "tile:" + t.dataset.kind);
            wvHtmlEl(doc, "div", "wv-conn-pop-tiles", undefined, p).append(tiles);
        }

        const group = (g: WvCfGroup | "year", tips: string[]): HTMLElement => {
            const box = wvHtmlEl(doc, "div", "wv-conn-group wv-filter-or-group", undefined, p) as HTMLElement;
            box.dataset.group = g;
            if (g !== "mine" && g !== "unsure") {
                const head = wvHtmlEl(doc, "div", "wv-conn-group-head", this.title(g), box) as HTMLElement;
                head.title = tips.join("\n");
            }
            return box;
        };
        this.years(o, group, set);
        for (const g of ["type", "journal", "author", "collection", "tag", "mine", "least", "unsure"] as const) {
            const all = wvCfTallied(o.tally || NO_TALLY, g, o.st, pop.all.has(g)), most = VALUES_MOST + (pop.all.get(g) || 0), counting = !o.tally && FRAMES.has(g) && (!o.groups || o.groups.includes(g));
            if (!all.length && !counting) continue;
            const known = KNOWN[g], tips = [...(g === "author" ? [wvStr("weavero-conn-filter-author-tip", null, null)] : []), ...(known ? [wvStr("weavero-conn-filter-known", { known }, null)] : []), ...(g === "least" ? [wvStr("weavero-conn-filter-least-tip", null, null)] : [])];
            const values = wvHtmlEl(doc, "div", "wv-conn-values", undefined, group(g, tips)) as HTMLElement;
            const s = o.st.of[g], held = (k: string): boolean => !!s && (s.inc.includes(k) || s.exc.includes(k));
            const cut = all.length > most + 1;
            for (const [i, v] of all.entries()) {
                if (cut && i >= most && !held(v.key)) continue;
                const name = this.name(g, v.key), path = g === "collection" ? this.last!.names.get("path:" + v.key) : "";
                const tip = [wvStr("weavero-people-filter-tile-tip", { value: path || name, count: v.n }, null), ...(g === "mine" || g === "unsure" ? tips : [])].join("\n");
                const t = g === "type" ? wvFilterIconTile(doc, values, { type: v.key, tip }) : wvHtmlEl(doc, "button", "wv-filter-opt", undefined, values) as HTMLElement;
                t.classList.add("wv-conn-value");
                t.title = tip;
                this.tile(t, g + ":" + v.key, !!s && s.inc.includes(v.key), !!s && s.exc.includes(v.key));
                if (g !== "type") {
                    wvHtmlEl(doc, "span", "wv-conn-value-name", name, t);
                    if (o.tally) wvHtmlEl(doc, "span", "wv-conn-value-n", v.n.toLocaleString(), t);
                }
                t.addEventListener("click", (e: MouseEvent) => set((st) => wvCfClick(st, g, v.key, e.altKey)));
            }
            if (counting) this.counts(values);
            if (!cut) continue;
            const rest = all.filter((v, i) => i >= most && !held(v.key)).length;
            const more = wvHtmlEl(doc, "button", "wv-filter-opt wv-conn-value", wvStr("weavero-conn-more", { count: rest }, null), values) as HTMLElement;
            more.setAttribute("data-wv-conn-value", "more:" + g);
            more.addEventListener("click", () => { pop.all.set(g, (pop.all.get(g) || 0) + MORE); this.fill(); });
        }
        this.place();
        p.scrollTop = was;
        refocus();
    }

    private counts(into: Element): void { wvHtmlEl(into.ownerDocument, "span", "wv-conn-counting", wvStr("weavero-setlists-busy", null, null), into); }

    private tile(t: HTMLElement, key: string, inc: boolean, exc: boolean): void {
        t.setAttribute("data-wv-conn-value", key);
        t.setAttribute("aria-pressed", inc ? "true" : exc ? "mixed" : "false");
        if (inc) t.dataset.selected = "true";
        if (exc) t.dataset.excluded = "true";
    }

    private years(o: WvConnFilterOf, group: (g: "year", tips: string[]) => HTMLElement, set: (to: (st: WvCfState) => WvCfState) => void): void {
        const bars = o.tally ? wvCfYearBars(o.tally.years, BARS_MOST) : [], Y = o.st.years;
        if (o.tally && !bars.length) return;
        const how = wvStr("weavero-conn-filter-year-tip", null, null), box = group("year", [how]), doc = box.ownerDocument;
        // From and to: the span chosen, when there is one; its bars are lit below.
        const fields = wvHtmlEl(doc, "div", "wv-conn-span", undefined, box), one = Y.inc.length === 1 ? Y.inc[0] : null;
        const ends2 = ([["from", one && one[0] > 1 ? one[0] : 0, bars[0]?.lo], ["to", one && one[1] < 9999 ? one[1] : 0, bars[bars.length - 1]?.hi]] as const).map(([at, value, open]) => {
            if (at === "to") wvHtmlEl(doc, "span", "", "–", fields);
            const i = wvHtmlEl(doc, "input", "", undefined, fields) as HTMLInputElement, name = wvStr("weavero-conn-filter-year-end", { end: at }, null);
            i.type = "text";
            i.inputMode = "numeric";
            i.maxLength = 4;
            i.value = value ? String(value) : "";
            i.placeholder = open ? String(open) : "";
            i.title = name;
            i.setAttribute("aria-label", name);
            i.setAttribute("data-wv-conn-value", "years:" + at);
            return i;
        });
        for (const i of ends2) i.addEventListener("change", () => {
            const [from, to] = ends2.map((x) => (/^\d{4}$/.test(x.value.trim()) ? Number(x.value) : 0));
            set((st) => wvCfYears(st, from, to));
        });
        const row = wvHtmlEl(doc, "div", "wv-conn-bars", undefined, box);
        // The room of the bars, of their two years too: nothing of the group moves when they come.
        if (!bars.length) { this.counts(row); wvHtmlEl(doc, "div", "wv-conn-ends", "\u00a0", box); return; }
        const most = Math.max(...bars.map((b) => b.n));
        const inside = (spans: WvCfSpan[], b: { lo: number; hi: number }): boolean => spans.some((s) => s[0] <= b.hi && b.lo <= s[1]);
        for (const b of bars) {
            const t = wvHtmlEl(doc, "button", "wv-conn-year", undefined, row) as HTMLElement, name = this.span([b.lo, b.hi]);
            t.title = wvStr("weavero-people-filter-tile-tip", { value: name, count: b.n }, null) + "\n" + how;
            t.setAttribute("aria-label", wvStr("weavero-people-filter-tile-tip", { value: name, count: b.n }, null));
            if (b.before) t.dataset.before = "";
            this.tile(t, "year:" + b.lo, inside(Y.inc, b), inside(Y.exc, b));
            (wvHtmlEl(doc, "i", "", undefined, t) as HTMLElement).style.height = b.n ? Math.max(2, Math.round((b.n / most) * 44)) + "px" : "1px";
            t.addEventListener("click", (e: MouseEvent) => set((st) => wvCfYear(st, [b.lo, b.hi], { alt: e.altKey, shift: e.shiftKey })));
        }
        const ends = wvHtmlEl(doc, "div", "wv-conn-ends", undefined, box);
        wvHtmlEl(doc, "span", "", bars[0].before ? "< " + (bars[0].hi + 1) : String(bars[0].lo), ends);
        wvHtmlEl(doc, "span", "", String(bars[bars.length - 1].hi), ends);
    }
}
