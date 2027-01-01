// The chart of works by year, drawn: the researcher page's and pane's (people-pane.ts), and the Overview's (listview148, MJT
// 2026-12-26: the same chart). Its geometry is lib/people-works.ts wvPwChart; its styles go into the sheet of whoever shows it.

import { wvHtmlEl } from "../lib/dom";
import { wvSvgEl } from "../lib/svg";
import { wvStr } from "../lib/l10n";
import { wvPpHatch } from "../lib/people-rest";
import type { WvPpCut } from "../lib/people-rest";
import { wvOvStack } from "../lib/overview";
import { wvPwAxisYears, wvPwBarPath, wvPwChart, wvPwChartSides, wvPwPicks, WV_PW_PLOT } from "../lib/people-works";
import type { WvPwBar } from "../lib/people-works";
import { wvRichTipHead, wvRichTipKeep } from "../lib/rich-tip";
import type { WvRichTip } from "../lib/rich-tip";
import { wvPpCutSay } from "../lib/people-cut-say";
import { WV_REFS_GREEN, WV_REFS_GREY, wvRefsDrawMark } from "./refs";

/** The line at the works chart's top where the tallest bar's count is written (ppage140, MJT 2026-12-20 21:53 "Peak + 2
 *  gridlines"), over the bars' area (lib/people-works.ts WV_PW_PLOT); the count's 9-px figures (CHART_FONT) sit on a
 *  baseline 1 px above the peak's top, the gridlines' beside their line, left of the bars. Under the bars the baseline (1 px), then the year
 *  labels: ~56 px in all at the lowest, at Zotero's default font size. */
const CHART_LBL = 10;
const CHART_FONT = 9;
/** The figures' own height at CHART_FONT (digits ~0.7 em): how far apart two gridlines, or a gridline and the peak's
 *  top, must be for their labels not to overlap (lib/people-works.ts wvPwGrid). */
const CHART_INK = 7;
/** A figure's width at CHART_FONT (tabular, ~0.6 em), and what the gridlines' keep free before the first bar. */
const CHART_DIGIT = CHART_FONT * 0.6, CHART_GRID_GAP = 3;
/** The least room between two year labels on the chart's axis (ppage140 cut 3b, master 22:49: "at least ~8 px"). */
const AXIS_GAP = 8;
/** Between a chosen year and another label there. */
const PICK_GAP = 5;

export const WV_WORKS_CHART_CSS = `/* The chart: the papers in your libraries in the green of their dot, the others in the grey of their ring (pplook141;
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
/* Where the axis is cut, after the bar of the oldest works. */
.wv-pp-wkcut { fill: none; stroke: var(--fill-secondary, GrayText); stroke-width: 1; pointer-events: none; }
/* The bar under the pointer: darker on a light page, lighter on a dark one (towards the text's colour), and readable
   too where the filter has faded it. Each part keeps its own hue. */
.wv-pp-wkslot:hover > .wv-pp-wbar { fill: color-mix(in srgb, var(--wv-pp-bar) 60%, var(--fill-primary, CanvasText)); }
/* The peak's count and the gridlines (ppage140, MJT 2026-12-20 21:53 "Peak + 2 gridlines"): the lines in the colour of
   Zotero's section separators (_collapsibleSection.scss, --fill-quinary), the figures small and in the secondary grey;
   none of them takes the pointer. */
.wv-pp-wkgrid, .wv-pp-wklabels { pointer-events: none; }
.wv-pp-wkgridline { fill: var(--fill-quinary, rgba(127,127,127,.3)); }
.wv-pp-wkpeak, .wv-pp-wklast, .wv-pp-wkold, .wv-pp-wkgridlbl { font-size: ${CHART_FONT}px; fill: var(--fill-secondary, GrayText); font-variant-numeric: tabular-nums; }
.wv-pp-wkaxis { position: relative; height: calc(1.25em + 2px); font-size: 0.85em; margin-top: 1px; }
.wv-pp-wkaxis > span:not(.wv-pp-wktick) { position: absolute; top: 2px; white-space: nowrap; line-height: 1.25em; }
/* The years held at an end go through a transform too: without one, their text was 1 px higher than the others' in a pane
   that starts on half a pixel. */
.wv-pp-wkaxis0, .wv-pp-wkaxis1 { transform: translateX(0); }
.wv-pp-wkaxism { transform: translateX(-50%); }
.wv-pp-wktick { position: absolute; top: 0; width: 1px; height: 2px; background: var(--fill-quarternary, GrayText); }
/* The chosen years, under their bars; the axis's own that they would touch give way (wvPpWorksChartPicks). */
.wv-pp-wkaxis > .wv-pp-wkpick { color: var(--fill-primary, CanvasText); font-weight: 600; font-size: 1.06em; }
.wv-pp-wkaxis > [data-wv-pp-way] { visibility: hidden; }
/* Its bars as filters (people-wfilter.ts, connections-overview.ts): the chosen years' as they are, the others faded; a hidden
   year's faded red. */
.wv-pp-wkchart[data-wv-pp-wfok] .wv-pp-wkslot { cursor: pointer; }
.wv-pp-wkchart[data-wv-pp-fon] .wv-pp-wkslot:not([data-wv-pp-fstate="in"]) .wv-pp-wbar { opacity: 0.3; }
.wv-pp-wkchart .wv-pp-wkslot[data-wv-pp-fstate="out"] .wv-pp-wbar { fill: rgba(220,72,72,0.55); opacity: 0.6; }
.wv-pp-wkchart[data-wv-pp-fon] .wv-pp-wkslot:not([data-wv-pp-fstate="in"]):hover .wv-pp-wbar { opacity: 0.7; }
.wv-pp-wkchart .wv-pp-wkslot[data-wv-pp-fstate="out"]:hover .wv-pp-wbar { fill: rgba(220,72,72,0.85); opacity: 0.9; }`;

/** The years chosen as filters (`spans`) written under their bars of the chart in `host`, in place of those there were. */
export function wvPpWorksChartPicks(host: Element, spans: ReadonlyArray<readonly [number, number]>): void {
    const axis = host.querySelector<HTMLElement>(".wv-pp-wkaxis");
    if (!axis) return;
    for (const el of Array.from(axis.querySelectorAll(".wv-pp-wkpick"))) el.remove();
    for (const el of Array.from(axis.querySelectorAll("[data-wv-pp-way]"))) el.removeAttribute("data-wv-pp-way");
    if (!spans.length) return;
    const doc = axis.ownerDocument, num = (el: Element, a: string): number => Number(el.getAttribute(a)) || 0;
    const bars = Array.from(host.querySelectorAll(".wv-pp-wkslot")).map((s) => { const hit = s.querySelector(".wv-pp-whit"), from = num(s, "data-wv-pp-year"); return { from, to: num(s, "data-wv-pp-year-to") || from, cx: hit ? num(hit, "x") + num(hit, "width") / 2 : 0 }; });
    const put = (text: string): HTMLElement => wvHtmlEl(doc, "span", "wv-pp-wkpick", text, axis) as HTMLElement, wide = (text: string): number => { const el = put(text), w = el.getBoundingClientRect().width; el.remove(); return w; };
    const left0 = axis.getBoundingClientRect().left;
    for (const p of wvPwPicks(bars, spans, { one: wide("2000"), two: wide("2000–2000"), width: axis.getBoundingClientRect().width, gap: PICK_GAP })) {
        // The paper's own year chosen: it is written there already, as bold.
        if (axis.querySelector('[data-wv-pp-own="' + p.text + '"]')) continue;
        for (const el of Array.from(axis.children)) {
            if (el.classList.contains("wv-pp-wktick") || el.classList.contains("wv-pp-wkpick")) continue;
            const r = el.getBoundingClientRect();
            if (r.left - left0 < p.x1 + PICK_GAP && r.right - left0 > p.x0 - PICK_GAP) el.setAttribute("data-wv-pp-way", "true");
        }
        put(p.text).style.left = p.x0 + "px";
    }
}

/** The box `host` holds the height of a chart with a bars' area of `plotH` px (with its baseline and its axis, `.wv-pp-wkaxis`: 1.25 of 0.85 em and 3 px). */
export function wvPpChartHold(host: HTMLElement, plotH: number): void {
    host.setAttribute("data-wv-pp-plot", String(plotH));
    host.style.minHeight = "calc(" + (plotH + CHART_LBL + 4) + "px + 1.0625em)";
}

/** What another page than the researcher's says of a bar: its parts, from the baseline up, each with its class, and its readout.
 *  `split`: the years up to it and those after have each their own scale where the two differ much (wvPwChartSides). `old`: the works
 *  before that year are one bar, and what is written under it, `short` where there is little room. */
export interface WvWorksChartOwn { split?: number; old?: { from: number; say: string; short: string } | null; parts: (b: WvPwBar) => Array<{ n: number; cls: string }>; tip: (b: WvPwBar) => WvRichTip }
/** Where the chart's slots are: `left` px in, `width` px in all. */
export interface WvWorksChartAt { bars: WvPwBar[]; left: number; width: number }

/** The works chart of `years` drawn in `host` at `width` px, its bars in `plotH` px (whole pixels:
 *  the SVG's viewBox is its size; lib/people-works.ts wvPwChart): a bar per
 *  year with works, an empty slot for a year without, in the colours of the
 *  papers' marks (green yours, grey the others); each
 *  slot's readout its year and works (lib/rich-tip.ts); the
 *  first and last years under it. A module function, not a method: the
 *  pane's ResizeObserver calls it again at a new width, and holds no plugin.
 *  `cut`: OpenAlex's list was read in part: its years not read, or not whole, are hatched.
 *  `own`: the Overview's bars, of three parts. */
export function wvPpWorksChartDraw(doc: Document, host: HTMLElement, years: Array<{ year: number; n: number; lib?: number }>, width: number, plotH: number, drawn?: () => void, cut?: WvPpCut | null, own?: WvWorksChartOwn): WvWorksChartAt | null {
    host.textContent = "";
    wvPpChartHold(host, plotH);
    // The bars leave the top line to the peak's count (CHART_LBL).
    const H = plotH + CHART_LBL;
    const old = own && own.old, before = old ? old.from : 0;
    const two = own && own.split ? wvPwChartSides(years, own.split, width, plotH, CHART_INK, CHART_DIGIT, CHART_GRID_GAP, before) : null, g = two || wvPwChart(years, width, plotH, CHART_INK, CHART_DIGIT, CHART_GRID_GAP, before);
    const sides = two ? two.sides : [{ x0: 0, x1: g.width, max: g.max, grid: g.grid }], full = g.left + g.width + (two ? two.right : 0);
    host.setAttribute("data-wv-pp-w", String(width));
    if (!g.bars.length) return null;
    // The baseline and the gridlines stop where the axis is cut.
    const oldBar = g.bars[0].old ? g.bars[0] : null, cutTo = oldBar ? g.bars[1].sx : 0;
    const lines = sides.flatMap((s) => (oldBar && !s.x0 ? [{ ...s, x1: oldBar.slot }, { ...s, x0: cutTo }] : [s])).filter((s) => s.x1 > s.x0);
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
    const svg = wvSvgEl(doc, "svg", { width: full, height: H + 1, viewBox: -g.left + " 0 " + full + " " + (H + 1), class: "wv-pp-wkbars", role: "img" }, host);
    // An inherited stroke would thicken every bar (src-ts-ui.md, inline SVG).
    svg.style.stroke = "none";
    svg.setAttribute("aria-label", wvStr("weavero-people-pane-wk-chart", { list: g.bars.filter((b) => b.n).map(sayOf).join("; ") }, null)
        + (cut ? ". " + wvPpCutSay(cut) : ""));
    const unread = cut ? g.bars.filter((b) => b.from <= cut.from) : [];
    if (cut && unread.length) {
        const last = unread[unread.length - 1];
        wvSvgEl(doc, "path", { d: wvPpHatch(0, 0, Math.round(last.sx + last.slot), H, 5), class: "wv-pp-wkunread", "data-wv-pp-unread": cut.from }, svg);
    }
    for (const s of lines) wvSvgEl(doc, "rect", { x: s.x0, y: H, width: s.x1 - s.x0, height: 1, class: "wv-pp-wkbase" }, svg);
    if (oldBar) { const x = (oldBar.slot + cutTo) / 2; wvSvgEl(doc, "path", { d: [x - 3, x + 1].map((a) => "M" + a + " " + (H + 1) + "l2 -6").join(""), class: "wv-pp-wkcut" }, svg); }
    // What the heights are worth (ppage140, MJT 2026-12-20 21:52: "How can I get a faster understanding of what numbers
    // correspond to the heights displayed?", 21:53 "Peak + 2 gridlines"): a few faint lines at round values
    // under the peak (lib/people-works.ts wvPwGrid; none for a peak of 1 or 2), behind the bars, in Zotero's
    // separator colour; each value written small beside its line, left of the bars (x < 0, the room wvPwChart keeps).
    // Their own group, out of the slots: the tooltips and the page's filter marks (people-wfilter.ts) see the slots alone.
    // A figure's height (CHART_INK) clear of the peak and of each other: peak 29 keeps 10 and 20 (its 20 line 9.3 px
    // under the top, the two 10.3 px apart).
    const lineY = (v: number, max: number) => H - Math.round(v / max * plotH);
    const gl = wvSvgEl(doc, "g", { class: "wv-pp-wkgrid", "aria-hidden": "true" }, svg);
    // None through the number over the bar of the oldest.
    const crossed = (y: number, x0: number): boolean => { const at = oldBar ? H - oldBar.h - 1 : 0; return !!oldBar && !x0 && y > at - CHART_INK - 2 && y < at + 1; };
    for (const s of lines) for (const v of s.grid) if (!crossed(lineY(v, s.max), s.x0)) wvSvgEl(doc, "rect", { x: s.x0, y: lineY(v, s.max), width: s.x1 - s.x0, height: 1, class: "wv-pp-wkgridline", "data-wv-pp-grid": v }, gl);
    for (const b of g.bars) {
        const slot = wvSvgEl(doc, "g", { class: "wv-pp-wkslot", "data-wv-pp-year": b.from, "data-wv-pp-year-to": b.to, "data-wv-pp-n": b.n }, svg);
        // Its readout's lines (people-wfilter.ts _wvPeopleChartTipWire shows them); no <title>: Gecko would show it too.
        wvRichTipKeep(slot, own ? own.tip(b) : tipOf(b));
        if (b.n && own) {
            const parts = own.parts(b).filter((p) => p.n), hs = wvOvStack(b.h, parts.map((p) => p.n));
            b.h = hs.reduce((a, x) => a + x, 0);
            let y = H;
            parts.forEach((p, i) => {
                const top = i === parts.length - 1, h = hs[i], gap = i && b.h > 4 && h > 2 ? 1 : 0;
                y -= h;
                wvSvgEl(doc, "path", { d: top ? wvPwBarPath(b.x, y, b.w, h - gap) : "M" + b.x + " " + (y + h - gap) + "V" + y + "H" + (b.x + b.w) + "V" + (y + h - gap) + "Z", class: "wv-pp-wbar " + p.cls, "data-wv-pp-n": p.n }, slot);
            });
        }
        else if (b.n) {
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
    sides.forEach((s, i) => { for (const v of s.grid) {
        // Its middle on the line's; the second scale's at the right.
        const t = wvSvgEl(doc, "text", { x: i ? g.width + CHART_GRID_GAP : -CHART_GRID_GAP, y: lineY(v, s.max) + (CHART_INK + 1) / 2, "text-anchor": i ? "start" : "end", class: "wv-pp-wkgridlbl", "data-wv-pp-grid": v }, labels);
        t.textContent = String(v);
    } });
    // The tallest bar's count just above it (the first of equal ones), centred on it, held inside the chart at its
    // ends: figures ~0.6 em wide at CHART_FONT (tabular), the measure the anchor is chosen from.
    // A label's box: its left and right ends (px) for a figure string centred on `cx`, held inside the chart.
    const box = (s: string, cx: number) => {
        const w = s.length * CHART_DIGIT;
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
    // when the two would meet (the peak's moved left, the last one keeps its place over its bar).
    const lastBar = g.bars[g.bars.length - 1];
    const peakS = peak ? String(peak.n) : "";
    let peakBox = peak ? box(peakS, peak.x + peak.w / 2) : null;
    const peakY = peak ? H - peak.h - 1 : 0;
    /** The numbers written, each with its baseline. */
    const written: Array<{ x0: number; x1: number; y: number }> = [];
    if (lastBar && lastBar !== peak && lastBar.n > 0) {
        const s = String(lastBar.n), lb = box(s, lastBar.x + lastBar.w / 2);
        let top = 0;
        for (const b of g.bars) if (b.sx < lb.x1 && b.sx + b.slot > lb.x0) top = Math.max(top, b.h);
        const y = H - top - 1;
        if (peakBox && Math.abs(y - peakY) < CHART_INK && peakBox.x1 + 2 > lb.x0) {
            const x1 = lb.x0 - 3;
            peakBox = { x0: Math.max(0, x1 - peakBox.w), x1: Math.max(0, x1 - peakBox.w) + peakBox.w, w: peakBox.w };
        }
        put(lb, y, s, "wv-pp-wklast", "data-wv-pp-last", lastBar.from);
        written.push({ ...lb, y });
    }
    if (peak && peakBox) { put(peakBox, peakY, peakS, "wv-pp-wkpeak", "data-wv-pp-peak", peak.from); written.push({ ...peakBox, y: peakY }); }
    // The other scale's highest too, where no other count is in its place.
    if (two && sides.length > 1) {
        const i = sides[0].max < sides[1].max ? 0 : 1, s = sides[i], b = g.bars.find((x) => x.n === s.max && (x.sx < s.x1) === !i);
        if (b && b !== lastBar) {
            const at = box(String(b.n), b.x + b.w / 2), taken = [peakBox, lastBar.n > 0 ? box(String(lastBar.n), lastBar.x + lastBar.w / 2) : null];
            if (!taken.some((t) => t && at.x0 < t.x1 + 2 && at.x1 > t.x0 - 2)) put(at, H - b.h - 1, String(b.n), "wv-pp-wkpeak", "data-wv-pp-peak", b.from);
        }
    }
    // How many the oldest are, over their bar, unless it says so already or another number is in its place.
    if (oldBar && oldBar.n && !labels.querySelector('[data-wv-pp-peak="' + oldBar.from + '"]')) {
        const at = box(String(oldBar.n), oldBar.x + oldBar.w / 2), y = H - oldBar.h - 1;
        if (!written.some((t) => Math.abs(t.y - y) < CHART_INK + 1 && at.x0 < t.x1 + 2 && at.x1 > t.x0 - 2)) put(at, y, String(oldBar.n), "wv-pp-wkold", "data-wv-pp-old", oldBar.from);
    }
    const axis = wvHtmlEl(doc, "div", "wv-pp-wkaxis", undefined, host);
    axis.style.width = g.width + "px";
    axis.style.marginLeft = g.left + "px";
    const first = g.bars[0].from, last = g.bars[g.bars.length - 1].to;
    // The first and the last year, each under its own bar; round years between them (ppage140 cut 3b, MJT 2026-12-20 22:49: "I need more than the first and last years"):
    // every 5, 10, 20... years, the step from the chart's width so no two labels come within a label's width (8 px at
    // least; lib/people-works.ts wvPwAxisYears), each centred under its year with a 1-px tick from the baseline. The
    // label's width from the axis's font (tabular figures, ~0.6 em each), the same estimate as the counts above.
    let fs = 0;
    try { fs = parseFloat(doc.defaultView!.getComputedStyle(axis).fontSize); } catch (e) {}
    if (!(fs > 0)) fs = 11;
    // Under the oldest: their words, or the short ones where these would take a third of the axis.
    let oldSay = "", oldW = 0;
    if (oldBar && old) for (const say of [old.say, old.short]) {
        const t = wvHtmlEl(doc, "span", "wv-pp-wkaxis0", say, axis);
        oldSay = say;
        oldW = t.getBoundingClientRect().width || say.length * fs * 0.6;
        t.remove();
        if (oldW <= g.width / 3) break;
    }
    for (const { year, cx, held } of wvPwAxisYears(g.bars, String(last).length * fs * 0.6, AXIS_GAP, oldW)) {
        if (year === first || year === last) {
            const t = wvHtmlEl(doc, "span", (year === first ? "wv-pp-wkaxis0" : "wv-pp-wkaxis1") + (held ? "" : " wv-pp-wkaxism"), year === first && oldSay ? oldSay : String(year), axis);
            if (year === first && oldBar && old) t.setAttribute("data-wv-pp-before", old.short);
            // Held: at the end itself, whatever the figures' real width.
            if (held === "end") t.style.right = "0"; else t.style.left = held ? "0" : cx + "px";
            continue;
        }
        const tick = wvHtmlEl(doc, "span", "wv-pp-wktick", undefined, axis);
        tick.style.left = Math.round(cx - 0.5) + "px";
        tick.setAttribute("aria-hidden", "true");
        const t = wvHtmlEl(doc, "span", "wv-pp-wkaxism", String(year), axis);
        t.style.left = cx + "px";
        t.setAttribute("data-wv-pp-axis", String(year));
    }
    // The page's filters marked on the new bars (people-wfilter.ts, part 10).
    if (drawn) { try { drawn(); } catch (e) {} }
    return { bars: g.bars, left: g.left, width: g.width };
}
