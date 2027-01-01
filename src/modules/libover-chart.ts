// Module: the years of the Library Overview's page (libover-view.ts): on one axis the papers by the year they were published, upwards, and by the
// year they were added, or modified, downwards; the papers without a date at its end. The green part of a bar has a PDF, darker where they are
// annotated, the blue one has none, as the papers' own marks: the legend beside its name (libover-legend.ts). A click keeps a year, another adds, Alt+click hides, Shift+click and a drag take a period; by keyboard the arrows move, Enter
// is the click. A bar of the years added says what was being collected in its months of many papers (lib/libover-words.ts), and is lit while such a
// month is pointed at in the facts (libover-facts.ts). Where everything is: lib/libover-axis.ts. What a click does: lib/libover-state.ts.
//
// The box is filled once and its bars drawn again into the same picture at each call: the focus, the pointer's readout and a drag live on.

import { wvHtmlEl } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { wvLoAxis, wvLoBarPx, wvLoBarState, wvLoCounts, wvLoDrag, wvLoGrid, wvLoSlotAt, wvLoTicks } from "../lib/libover-axis";
import type { WvLoPlace } from "../lib/libover-axis";
import { wvLo } from "../lib/libover-count";
import { wvLoTopicsIn } from "../lib/libover-words";
import type { WvLoBar, WvLoClock, WvLoCtx, WvLoSlot } from "../lib/libover-types";
import { WV_ACCENT_FILL, WV_ACCENT_INK } from "../lib/on-accent";
import { wvPwBarPath } from "../lib/people-works";
import { wvRichTipAt, wvRichTipHead, wvRichTipHide } from "../lib/rich-tip";
import type { WvRichTip } from "../lib/rich-tip";
import { wvSvgEl } from "../lib/svg";
import { WvLoLegend } from "./libover-legend";
import { wvLoMenu } from "./libover-menu";
import { WV_REFS_BLUE, WV_REFS_GREEN, wvRefsDrawMark } from "./refs";

const say = (id: string, args: Record<string, unknown> | null = null): string => wvStr("weavero-lo-" + id, args, null);
/** Half the chart, in px, at least; what it has comes with each drawing (lib/libover-plan.ts). */
const HALF = 24;
type Half = "up" | "down";

export const WV_LO_CHART_CSS = `
.wv-lo-yr { min-width: 0; }
.wv-lo-yr-head { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 8px; min-height: 2em; }
.wv-lo-yr-head > .wv-lo-yr-name { display: flex; align-items: center; gap: 6px; font-size: 1.08em; font-weight: 600; }
.wv-lo-yr-name > svg { width: 16px; height: 16px; flex: none; color: var(--fill-secondary); }
.wv-lo-yr-big { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 8px; min-width: 0; color: var(--fill-secondary); }
.wv-lo-yr-big > button { appearance: none; flex: none; margin: 0; padding: 2px 8px; border: 0; border-radius: 5px; background: var(--fill-quinary); color: var(--fill-primary); font: inherit; }
.wv-lo-yr-big > button:hover { background: var(--fill-quarternary); }
.wv-lo-yr-big > button[aria-pressed="true"] { background: ${WV_ACCENT_FILL}; color: ${WV_ACCENT_INK}; }
.wv-lo-yr-chart { display: grid; grid-template-columns: max-content minmax(0, 1fr); column-gap: 8px; position: relative; border-radius: 4px; direction: ltr; }
.wv-lo-yr-chart:focus { outline: none; }
.wv-lo-yr-chart:focus-visible { outline: 2px solid var(--color-accent, Highlight); outline-offset: 2px; }
.wv-lo-yr-up, .wv-lo-yr-low { font-weight: 600; white-space: nowrap; }
.wv-lo-yr-up { grid-area: 1 / 1; align-self: end; padding-block-end: 16px; }
.wv-lo-yr-low { grid-area: 2 / 1; align-self: start; justify-self: start; appearance: none; display: flex; align-items: center; gap: 4px; margin: 0 0 0 -5px; padding: 2px 5px; border: 0; border-radius: 5px; background: none; color: inherit; font: inherit; font-weight: 600; }
.wv-lo-yr-low:hover, .wv-lo-yr-low[aria-expanded="true"] { background: var(--fill-quinary); }
.wv-lo-yr-low::after { content: ""; width: 8px; height: 8px; background: url("chrome://zotero/skin/8/universal/chevron-6.svg") center / 8px no-repeat; -moz-context-properties: fill; fill: var(--fill-secondary); }
.wv-lo-yr-pic { grid-area: 1 / 2 / 3 / 3; min-width: 0; overflow: hidden; touch-action: none; user-select: none; -moz-user-select: none; }
.wv-lo-yr-pic > svg { display: block; stroke: none; }
.wv-lo-yr-pic text { fill: var(--fill-secondary); font-variant-numeric: tabular-nums; pointer-events: none; }
.wv-lo-yr-pic text.wv-lo-yr-peak { fill: var(--fill-primary); }
.wv-lo-yr-line { fill: var(--fill-quinary); }
.wv-lo-yr-base { fill: var(--fill-quarternary); }
.wv-lo-yr-hit { fill: transparent; }
.wv-lo-yr-bar { --wv-lo-bar: ${WV_REFS_GREEN}; fill: var(--wv-lo-bar); }
.wv-lo-yr-bar.wv-lo-yr-no { --wv-lo-bar: ${WV_REFS_BLUE}; }
.wv-lo-yr-bar.wv-lo-yr-ann { --wv-lo-bar: var(--wv-lo-ann); }
.wv-lo-yr-slot { cursor: pointer; }
.wv-lo-yr-slot:hover > .wv-lo-yr-bar { fill: color-mix(in srgb, var(--wv-lo-bar) 60%, var(--fill-primary, CanvasText)); }
/* As the bars of a researcher's chart (works-chart.ts): the years not chosen faded, a hidden one's faded red. */
.wv-lo-yr-slot[data-wv-lo-state="0"] > .wv-lo-yr-bar { opacity: 0.3; }
.wv-lo-yr-slot[data-wv-lo-state="0"]:hover > .wv-lo-yr-bar { opacity: 0.7; }
.wv-lo-yr-slot[data-wv-lo-state="-1"] > .wv-lo-yr-bar { fill: rgba(220,72,72,0.55); opacity: 0.6; }
.wv-lo-yr-slot[data-wv-lo-state="-1"]:hover > .wv-lo-yr-bar { fill: rgba(220,72,72,0.85); opacity: 0.9; }
.wv-lo-yr-band { fill: var(--color-accent, SelectedItem); opacity: 0.18; pointer-events: none; }
.wv-lo-yr-cur { fill: none; stroke: var(--color-accent, SelectedItem); stroke-width: 2; pointer-events: none; }
.wv-lo-yr-chart:not(:focus-visible) .wv-lo-yr-cur { display: none; }
.wv-lo-yr-lit { fill: var(--color-accent, SelectedItem); fill-opacity: 0.18; stroke: var(--color-accent, SelectedItem); stroke-width: 2; pointer-events: none; }
@media (forced-colors) { .wv-lo-yr-bar { --wv-lo-bar: CanvasText; } .wv-lo-yr-bar.wv-lo-yr-no { --wv-lo-bar: GrayText; } }
`;

/** What is measured of one drawing. */
interface Geo { W: number; H: number; ax: number; a0: number; tall: number; low: boolean; slots: readonly WvLoSlot[]; at: WvLoPlace[]; bars: Record<Half, WvLoBar[]> }

/** A slot's elements; `said`: what they were last written from. */
interface Slot { g: Element; hit: Element; said: string }

class Years {
    ctx: WvLoCtx;
    /** The picture as it stands, for the years, the room and the words of `key`: another choice writes into it what changed. */
    private made: { base: unknown; key: string; slots: Record<Half, Slot[]> } | null = null;
    /** How high all of it is, px: as high as the item types beside it. */
    private tall = 0;
    private head: HTMLElement;
    private legend: WvLoLegend;
    private big: HTMLElement;
    private chart: HTMLElement;
    private low: HTMLElement;
    private pic: HTMLElement;
    private svg: SVGSVGElement;
    private band: SVGGElement | null = null;
    private geo: Geo | null = null;
    /** The slot the keyboard is on. */
    private cur: { half: Half; i: number } | null = null;
    /** The year added that the facts point at, 0. */
    private lit = 0;
    /** The slot whose readout is up, and where the button went down. */
    private over = "";
    private press: { half: Half; a: number; b: number; base: unknown } | null = null;
    private dragged = false;
    private wide = new Map<string, number>();
    private width = 0;
    private seen: ResizeObserver;

    constructor(readonly box: HTMLElement, ctx: WvLoCtx) {
        this.ctx = ctx;
        const doc = ctx.doc, el = (n: string, cls: string, text: string | undefined, into: Element): HTMLElement => wvHtmlEl(doc, n, cls, text, into) as HTMLElement;
        const root = el("div", "wv-lo-yr", undefined, box);
        this.head = el("div", "wv-lo-yr-head", undefined, root);
        const name = el("span", "wv-lo-yr-name", undefined, this.head);
        const icon = wvSvgEl(doc, "svg", { width: 16, height: 16, viewBox: "0 0 16 16", "aria-hidden": "true" }, name);
        // The tab's own icon (libover.ts wvLoIconBody).
        wvSvgEl(doc, "path", { d: "M3,8H5V13H3ZM7,3H9V13H7ZM11,6H13V13H11ZM2,13H14V14H2Z", fill: "currentColor" }, icon);
        el("span", "", say("years"), name);
        // The gestures, said once and not on every bar (as a researcher's chart, people-wfilter.ts _wvPeopleWfTip).
        name.title = say("click-tip");
        this.legend = new WvLoLegend(doc, this.head);
        this.big = el("span", "wv-lo-yr-big", undefined, this.head);
        this.chart = el("div", "wv-lo-yr-chart", undefined, root);
        this.chart.tabIndex = 0;
        this.chart.setAttribute("role", "group");
        this.chart.setAttribute("aria-label", say("years"));
        this.chart.setAttribute("aria-description", say("click-tip"));
        this.chart.dataset.wvLo = "years";
        el("span", "wv-lo-yr-up", say("published"), this.chart);
        this.low = el("button", "wv-lo-yr-low", undefined, this.chart);
        this.low.dataset.wvLo = "low";
        this.low.setAttribute("aria-haspopup", "menu");
        this.low.setAttribute("aria-expanded", "false");
        this.low.addEventListener("click", () => this.menu());
        this.pic = el("div", "wv-lo-yr-pic", undefined, this.chart);
        this.svg = wvSvgEl(doc, "svg", {}, this.pic) as SVGSVGElement;
        this.wire();
        const RO = (ctx.win as Window & typeof globalThis).ResizeObserver;
        // Another width: drawn again from what it had. A tab behind has none, and is drawn when it comes back.
        this.seen = new RO(() => { const w = this.pic.clientWidth; if (w && w !== this.width) this.draw(this.ctx, this.tall); });
        this.seen.observe(this.pic);
    }
    stop(): void { this.seen.disconnect(); this.hideTip(); }

    // ---- drawn -----------------------------------------------------------------------------------

    private clock(half: Half): WvLoClock { return half === "up" ? "pub" : this.ctx.look.low; }
    draw(ctx: WvLoCtx, high: number): void {
        const was = this.ctx;
        this.tall = high;
        this.ctx = ctx;
        // What it says may be no longer so; a press or a key shows it again.
        this.hideTip();
        if (was.base !== ctx.base) { this.press = null; this.cur = null; }
        const { base, look, st, doc } = ctx, slots = base.slots, one = base.oneYear && look.low === "add";
        this.low.textContent = say(look.low === "add" ? "added" : "modified");
        this.legend.draw(ctx);
        this.drawBig();
        this.chart.style.display = slots.length ? "" : "none";
        // Read before anything is written: the size of the words and the room there is.
        const cs = ctx.win.getComputedStyle(this.box), fs = Math.max(9, Math.round((parseFloat(cs?.fontSize || "") || 13) * 0.85)), W = this.pic.clientWidth;
        this.width = W;
        if (!slots.length || !W) return;
        const svg = this.svg, text0 = one ? 3 * fs + 15 : 3 * fs + 12, H = Math.max(HALF, Math.floor((high - this.head.offsetHeight - text0) / (one ? 1 : 2))), ax = fs + 3 + H, a0 = ax + fs + 6, tall = one ? a0 + fs + 6 : a0 + H + fs + 3;
        const words = { old: slots[0].kind === "old" ? "< " + (slots[0].hi + 1) : "", none: slots[slots.length - 1].kind === "none" ? say("no-date") : "" };
        const room = { old: this.measure(words.old, fs), none: this.measure(words.none, fs) }, at = wvLoAxis(slots, W, room);
        const bars: Geo["bars"] = { up: wvLo.bars(ctx.ix, base, ctx.got, "pub"), down: wvLo.bars(ctx.ix, base, ctx.got, look.low) };
        this.geo = { W, H, ax, a0, tall, low: !one, slots, at, bars };
        const text = (x: number, y: number, anchor: string, t: string, cls = ""): Element => { const e = wvSvgEl(doc, "text", { x, y, "text-anchor": anchor, class: cls }, svg); e.textContent = t; return e; };
        const key = JSON.stringify([W, H, fs, tall, one, look.low, words, room]), kept = this.made && this.made.base === base && this.made.key === key ? this.made : null, now = kept || (this.made = { base, key, slots: { up: [], down: [] } });
        if (kept) for (const e of Array.from(svg.querySelectorAll(".wv-lo-yr-line, .wv-lo-yr-peak"))) e.remove();
        else {
            svg.textContent = "";
            svg.style.fontSize = fs + "px";
            for (const [k, v] of Object.entries({ width: W, height: tall, viewBox: "0 0 " + W + " " + tall })) svg.setAttribute(k, String(v));
            this.chart.style.gridTemplateRows = a0 + "px " + (tall - a0) + "px";
        }
        for (const half of one ? ["up"] as const : ["up", "down"] as const) {
            const up = half === "up", l = bars[half], most = Math.max(0, ...l.map((b, i) => (wvLoCounts(slots[i], !up) ? b.n : 0))), y0 = up ? ax : a0, had = now.slots[half], first = kept && had.find(Boolean)?.g || null;
            for (const v of wvLoGrid(most)) { const h = Math.round((v / most) * H), e = wvSvgEl(doc, "rect", { x: 0, y: up ? y0 - h : y0 + h - 1, width: W, height: 1, class: "wv-lo-yr-line" }, svg); if (first) svg.insertBefore(e, first); }
            let top = -1;
            l.forEach((b, i) => {
                if (!wvLoCounts(slots[i], !up)) return;
                if (b.n && (top < 0 || b.n > l[top].n)) top = i;
                const p = at[i], state = wvLoBarState(slots[i], st.years[this.clock(half)]), px = wvLoBarPx(b.n, b.noPdf, most, H), yes = px.h - px.no, ann = b.n ? Math.min(yes, Math.round((px.h * b.ann) / b.n)) : 0;
                const said = [b.n, px.h, px.no, ann, state].join(" "), old = had[i];
                if (old && old.said === said) return;
                const S = old || (had[i] = this.slot(half, i, b, { x: p.x, y: up ? 0 : a0 - 1, width: p.w, height: up ? a0 - 1 : tall - a0 + 1 })), { g, hit } = S;
                S.said = said;
                g.setAttribute("aria-label", this.spoken(half, b));
                g.setAttribute("aria-pressed", state === 1 ? "true" : "false");
                g.setAttribute("data-wv-lo-n", String(b.n));
                if (state !== null) g.setAttribute("data-wv-lo-state", String(state)); else g.removeAttribute("data-wv-lo-state");
                while (g.firstChild && g.firstChild !== hit) g.firstChild.remove();
                // From the line outwards: annotated, with a PDF, then without; the end of the bar rounded.
                const part = (off: number, h: number, last: boolean, cls: string): void => {
                    if (!h) return;
                    const y = up ? y0 - off - h : y0 + off;
                    g.insertBefore(up && last ? wvSvgEl(doc, "path", { d: wvPwBarPath(p.bx, y, p.bw, h), class: "wv-lo-yr-bar" + cls }, g) : wvSvgEl(doc, "rect", { x: p.bx, y, width: p.bw, height: h, class: "wv-lo-yr-bar" + cls }, g), hit);
                };
                part(0, ann, ann === px.h, " wv-lo-yr-ann");
                part(ann, yes - ann, !px.no, "");
                part(yes, px.no, true, " wv-lo-yr-no");
            });
            if (top >= 0) {
                const n = l[top].n.toLocaleString(), half2 = (n.length * fs * 0.6) / 2, x = Math.min(W - half2, Math.max(half2, at[top].bx + at[top].bw / 2));
                const e = text(x, up ? y0 - H - 3 : y0 + H + fs, "middle", n, "wv-lo-yr-peak");
                if (kept) had[had.length - 1].g.after(e);
            }
        }
        if (kept) {
            if (this.band) this.band.textContent = "";
            this.marks();
            return;
        }
        wvSvgEl(doc, "rect", { x: 0, y: ax, width: W, height: 1, class: "wv-lo-yr-base" }, svg);
        if (!one) wvSvgEl(doc, "rect", { x: 0, y: a0 - 1, width: W, height: 1, class: "wv-lo-yr-base" }, svg);
        else if (base.papers.length) text(0, a0 + fs, "start", say("one-year", { year: String(Math.floor(ctx.ix.added[base.papers[0]] / 10000)) }));
        const ty = ax + fs + 2;
        if (words.old) text(0, ty, "start", words.old);
        if (words.none) text(W, ty, "end", words.none);
        for (const t of wvLoTicks(slots, at, W, this.measure("2000", fs), room)) text(t.x, ty, "middle", String(slots[t.i].lo));
        this.band = wvSvgEl(doc, "g", {}, svg) as SVGGElement;
        this.marks();
    }
    /** What lies over the bars: the years being dragged over, the one the keys are on, the one the facts point at. */
    private marks(): void {
        if (this.press) this.drawBand(this.press.half, this.press.a, this.press.b);
        this.drawCur();
        this.drawLit();
    }
    private slot(half: Half, i: number, b: WvLoBar, room: Record<string, number>): Slot {
        const { doc } = this.ctx, g = wvSvgEl(doc, "g", { class: "wv-lo-yr-slot", id: this.idOf(half, i), role: "button", "aria-label": "", "aria-pressed": "false", "data-wv-lo-half": half, "data-wv-lo-at": i, "data-wv-lo-years": b.slot.lo + "-" + b.slot.hi, "data-wv-lo-n": b.n }, this.svg);
        return { g, hit: wvSvgEl(doc, "rect", { ...room, class: "wv-lo-yr-hit" }, g), said: "" };
    }
    /** How wide `t` is, once for each size of the words. */
    private measure(t: string, fs: number): number {
        const k = fs + " " + t, had = this.wide.get(k);
        if (!t || had !== undefined) return had || 0;
        const el = wvSvgEl(this.ctx.doc, "text", { x: 0, y: 0 }, this.svg) as SVGTextElement;
        el.textContent = t;
        const w = Math.ceil(el.getComputedTextLength());
        el.remove();
        if (w) this.wide.set(k, w);
        return w || Math.ceil(t.length * fs * 0.6);
    }
    /** The one day most of them were modified on: said where it is seen, with the way to leave its papers out. */
    private drawBig(): void {
        const { base, look, st, doc } = this.ctx, b = base.big;
        const on = !!b && (look.low === "mod" || st.aside), had = this.big.querySelector("button");
        this.big.style.display = on ? "" : "none";
        if (!on || !b) return;
        const d = new Date(Math.floor(b.day / 10000), (Math.floor(b.day / 100) % 100) - 1, b.day % 100);
        const line = this.big.querySelector("span") || wvHtmlEl(doc, "span", "", undefined, this.big), button = had || wvHtmlEl(doc, "button", "", say("aside"), this.big) as HTMLElement;
        line.textContent = say("big", { n: b.n, day: d.toLocaleDateString(Zotero.locale || undefined, { day: "numeric", month: "long", year: "numeric" }) });
        button.setAttribute("aria-pressed", String(st.aside));
        if (had) return;
        button.dataset.wvLo = "aside";
        button.addEventListener("click", () => { const c = this.ctx; c.set({ ...c.st, aside: !c.st.aside }); });
    }
    private rect(half: Half, a: number, b: number, cls: string, into: Element): void {
        const g = this.geo;
        if (!g || !g.at[a] || !g.at[b]) return;
        const x = Math.min(g.at[a].x, g.at[b].x), to = Math.max(g.at[a].x + g.at[a].w, g.at[b].x + g.at[b].w);
        wvSvgEl(this.ctx.doc, "rect", { x, y: half === "up" ? g.ax - g.H - 1 : g.a0, width: to - x, height: g.H + 1, class: cls }, into);
    }
    private drawBand(half: Half, a: number, b: number): void {
        if (!this.band) return;
        this.band.textContent = "";
        this.rect(half, a, b, "wv-lo-yr-band", this.band);
    }
    private drawCur(): void {
        this.svg.querySelector(".wv-lo-yr-cur")?.remove();
        if (!this.cur) { this.chart.removeAttribute("aria-activedescendant"); return; }
        this.rect(this.cur.half, this.cur.i, this.cur.i, "wv-lo-yr-cur", this.svg);
        this.chart.setAttribute("aria-activedescendant", this.idOf(this.cur.half, this.cur.i));
    }

    light(year: number): void { if (this.lit !== year) { this.lit = year; this.drawLit(); } }
    private drawLit(): void {
        this.svg.querySelector(".wv-lo-yr-lit")?.remove();
        const g = this.geo, y = this.lit, i = g && g.low && y && this.ctx.look.low === "add" ? g.slots.findIndex((s) => wvLoCounts(s, true) && s.lo <= y && y <= s.hi) : -1;
        if (i >= 0) this.rect("down", i, i, "wv-lo-yr-lit", this.svg);
    }

    // ---- said ------------------------------------------------------------------------------------

    private idOf(half: Half, i: number): string { return "wv-lo-yr-" + half + "-" + i; }
    private years(a: WvLoSlot, b: WvLoSlot): string { return a.kind === "none" ? say("no-date") : a.kind === "old" ? say("before", { year: String(b.hi + 1) }) : a === b ? String(a.lo) : a.lo + "–" + b.hi; }
    private spoken(half: Half, b: WvLoBar): string { const c = this.clock(half); return say(c === "pub" ? "year-tip" : c === "add" ? "year-tip-added" : "year-tip-modified", { years: this.years(b.slot, b.slot), n: b.n }); }
    private tip(half: Half, a: number, b: number): WvRichTip | null {
        const g = this.geo;
        if (!g) return null;
        const c = this.clock(half), l = g.bars[half].slice(a, b + 1), sum = (k: "n" | "noPdf" | "ann" | "all"): number => l.reduce((m, x) => m + x[k], 0), n = sum("n"), all = sum("all"), no = sum("noPdf"), ann = sum("ann"), years = this.years(g.slots[a], g.slots[b]);
        const t: WvRichTip = { head: wvRichTipHead(c === "pub" ? years : say(c === "add" ? "span-added" : "span-modified", { years })), count: n < all ? say("papers-of", { n, all }) : say("papers", { n }) };
        const topics = c === "add" && a === b ? wvLoTopicsIn(this.ctx.words, g.slots[a].lo, g.slots[a].hi, 4) : [];
        if (no || ann || topics.length) t.more = [];
        if (ann && t.more) t.more.push(say("n-ann", { n: ann }));
        if (no && t.more) t.more.push([{ text: say("year-tip-nopdf", { n: no }), draw: (at) => { wvRefsDrawMark(at.ownerDocument, at, "nopdf", { width: 8, height: 8 }, null); at.style.color = WV_REFS_BLUE; } }]);
        for (const w of topics) t.more!.push(say("topic-in", { month: new Date(Math.floor(w.month / 100), (w.month % 100) - 1, 1).toLocaleDateString(Zotero.locale || undefined, { month: "long" }), word: w.text, n: w.n, all: w.all }));
        return t;
    }
    private showTip(half: Half, a: number, b: number): void {
        const g = this.geo, t = this.tip(half, a, b), el = this.svg.querySelector("#" + this.idOf(half, b)) || this.svg;
        if (!g || !t) return;
        // At once, and under the whole chart, as a researcher's (people-wfilter.ts _wvPeopleChartTipWire: MJT 2026-12-20).
        const r = this.svg.getBoundingClientRect();
        wvRichTipAt(this.ctx.win, t, r, r.left + (g.at[a].x + g.at[b].x + g.at[b].w) / 2, el, this.box.getBoundingClientRect());
        this.over = half + b;
    }
    hideTip(): void { if (this.over) { this.over = ""; wvRichTipHide(this.ctx.win); } }

    // ---- done ------------------------------------------------------------------------------------

    private hit(e: MouseEvent): { half: Half; i: number } | null {
        const g = this.geo;
        if (!g) return null;
        const r = this.svg.getBoundingClientRect(), y = e.clientY - r.top, half: Half = g.low && y >= g.a0 - 1 ? "down" : "up", i = wvLoSlotAt(g.at, e.clientX - r.left);
        return i >= 0 && y >= 0 && y < (g.low ? g.tall : g.a0) && wvLoCounts(g.slots[i], half === "down") ? { half, i } : null;
    }
    private take(half: Half, a: number, b: number, how: { alt: boolean; shift: boolean; drag: boolean }): void {
        const g = this.geo, c = this.ctx;
        if (!g || !wvLoCounts(g.slots[a], half === "down")) return;
        const span = how.drag ? wvLoDrag(g.slots, a, b, half === "down")?.span : [g.slots[a].lo, g.slots[a].hi] as [number, number];
        if (span) c.set(wvLo.years(c.st, this.clock(half), span, how));
    }
    private wire(): void {
        const svg = this.svg, chart = this.chart;
        svg.addEventListener("pointerdown", (e) => {
            const at = e.button === 0 ? this.hit(e) : null;
            this.dragged = false;
            this.press = at && { half: at.half, a: at.i, b: at.i, base: this.ctx.base };
            if (!at) return;
            // Followed outside the picture too.
            try { svg.setPointerCapture(e.pointerId); }
            catch (x) {}   // ignored: a press made by a script has no pointer to hold
        });
        svg.addEventListener("pointermove", (e) => {
            const p = this.press, g = this.geo;
            if (!p || !g) {
                const at = this.hit(e);
                if (!at) this.hideTip(); else if (this.over !== at.half + at.i) this.showTip(at.half, at.i, at.i);
                return;
            }
            const b = wvLoSlotAt(g.at, e.clientX - svg.getBoundingClientRect().left);
            if (b === p.b) return;
            p.b = b;
            this.dragged = true;
            const d = wvLoDrag(g.slots, p.a, b, p.half === "down");
            if (d) { this.drawBand(p.half, d.from, d.to); this.showTip(p.half, d.from, d.to); }
        });
        svg.addEventListener("pointerup", (e) => {
            const p = this.press;
            this.press = null;
            if (this.band) this.band.textContent = "";
            if (!p || !this.dragged) return;
            this.hideTip();
            // Back where it started: a drag given up.
            if (p.a !== p.b) this.take(p.half, p.a, p.b, { alt: e.altKey, shift: false, drag: true });
        });
        svg.addEventListener("pointercancel", () => this.giveUp());
        svg.addEventListener("click", (e) => {
            const was = this.dragged, el = (e.target as Element).closest<Element>(".wv-lo-yr-slot");
            this.dragged = false;
            if (was || e.button !== 0) return;
            const at = el ? { half: el.getAttribute("data-wv-lo-half") as Half, i: Number(el.getAttribute("data-wv-lo-at")) } : this.hit(e);
            if (!at) return;
            const up = this.over;
            this.take(at.half, at.i, at.i, { alt: e.altKey, shift: e.shiftKey, drag: false });
            // The readout says the bar's new number.
            if (up) this.showTip(at.half, at.i, at.i);
        });
        svg.addEventListener("pointerleave", () => { if (!this.press) this.hideTip(); });
        chart.addEventListener("blur", () => this.hideTip());
        chart.addEventListener("keydown", (e) => { if (e.target === chart) this.key(e); });
    }
    private giveUp(): void { this.press = null; this.dragged = true; if (this.band) this.band.textContent = ""; this.hideTip(); }
    private key(e: KeyboardEvent): void {
        const g = this.geo, k = e.key;
        if (!g || e.ctrlKey || e.metaKey) return;
        if (k === "Escape" && this.press) { this.giveUp(); e.preventDefault(); e.stopPropagation(); return; }
        const ok = (half: Half, i: number): boolean => wvLoCounts(g.slots[i], half === "down");
        if (k === "Enter" || k === " ") {
            if (!this.cur) return;
            e.preventDefault();
            this.take(this.cur.half, this.cur.i, this.cur.i, { alt: e.altKey, shift: e.shiftKey, drag: false });
        }
        else if (!e.altKey && /^(Arrow|Home$|End$)/.test(k)) {
            const c = this.cur || { half: "up" as Half, i: -1 }, last = g.slots.length - 1;
            let { half, i } = c;
            const go = (from: number, by: number): void => { for (let j = from; j >= 0 && j <= last; j += by) if (ok(half, j)) { i = j; return; } };
            if (k === "ArrowUp") half = "up";
            else if (k === "ArrowDown" && g.low) half = "down";
            // First come to, it is on the last year.
            if (i < 0) go(g.slots[last].kind === "none" && last ? last - 1 : last, -1);
            else if (k === "ArrowLeft") go(i - 1, -1);
            else if (k === "ArrowRight") go(i + 1, 1);
            else if (k === "Home") go(0, 1);
            else if (k === "End") go(last, -1);
            if (i >= 0 && !ok(half, i)) go(i ? last : 0, i ? -1 : 1);
            e.preventDefault();
            if (i < 0 || !ok(half, i)) return;
            this.cur = { half, i };
            this.drawCur();
        }
        else return;
        if (this.cur) this.showTip(this.cur.half, this.cur.i, this.cur.i);
    }
    private menu(): void {
        wvLoMenu(this.low, "wv-lo-low-menu", (["add", "mod"] as const).map((low) => ({ label: say(low === "add" ? "added" : "modified"), at: low, type: "radio" as const, on: this.ctx.look.low === low, go: () => this.ctx.relook({ low }) })), "after_start");
    }
}

const made = new WeakMap<HTMLElement, Years>();
/** The tab is behind, or its page is over (`end`): no readout stays on screen. */
export function wvLoChartRest(box: HTMLElement, end = false): void {
    const y = made.get(box);
    if (y && end) { y.stop(); made.delete(box); } else if (y) y.hideTip();
}
/** The bar of the papers added in `year` is lit; 0: none is. */
export function wvLoChartLight(box: HTMLElement, year: number): void { made.get(box)?.light(year); }
/** Draws the years into `box`, `high` px in all, again into the same one. */
export function wvLoChart(box: HTMLElement, ctx: WvLoCtx, high: number): void {
    let y = made.get(box);
    // A box emptied since is filled again.
    if (!y || !box.querySelector(".wv-lo-yr")) { if (y) y.stop(); made.set(box, y = new Years(box, ctx)); }
    y.draw(ctx, high);
}
