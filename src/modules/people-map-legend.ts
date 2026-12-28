// The legend under the map of people (people-map.ts), whichever its start, in the named lines of the papers' map's (connections-legend.ts;
// MJT 2026-12-27): Color, Size, Distance, Position, and Lines, with how many they are, or those of the person pointed at. It folds as that
// one does, by the same setting. And the small marks and arrows its lists draw too.

import { wvCmMark } from "../lib/conn-map";
import { wvCvRadius, wvCvSamples } from "../lib/conn-scale";
import { wvHtmlEl } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { WV_PM_SCALE } from "../lib/people-map";
import { wvSvgEl } from "../lib/svg";
import type { WvPmLine, WvPmModel } from "../lib/people-map";
import { WV_CONN_LEGEND_CSS, wvConnArrow, wvConnCut, wvConnLegendRow, wvConnSample } from "./connections-legend";

declare const Zotero: { locale: string; Prefs: { get(k: string): unknown; set(k: string, v: unknown): void } };

/** The legend and the rows of the list; in people-map.ts's sheet. */
export const WV_PM_LEGEND_CSS = `${WV_CONN_LEGEND_CSS}
/* On a low map it scrolls sooner: in large text it took the room of the names. */
.wv-pm .wv-pm-legend { max-height: min(35%, max(100px, 100% - 340px)); overflow: auto; }
.wv-pm-legend > [data-row="color"] { column-gap: 14px; }
/* Its words are never cut: in large text a line goes on under itself. */
.wv-pm-legend .wv-conn-told { flex-wrap: wrap; height: auto; min-height: var(--wv-conn-row); white-space: normal; }
.wv-pm-legend .wv-conn-hint { white-space: nowrap; text-align: end; }
.wv-pm button.wv-conn-legend-fold { font-weight: 600; }
.wv-pm-marked { display: inline-flex; align-items: center; gap: 6px; min-width: 0; }
.wv-pm-legend svg { direction: ltr; }
.wv-conn-arrow[data-kind="kin"] { stroke: var(--fill-secondary, GrayText); } .wv-conn-arrow[data-kind="kin"] > path { fill: var(--fill-secondary, GrayText); }
.wv-pm-legend .wv-conn-tie { stroke-width: 1.8; stroke-opacity: 1; }
.wv-pm-pill { flex: none; width: 28px; height: 18px; --wv-conn-text: 1; }
/* As a row of the papers' list: the name, and under it the line that leads to them and the papers. */
.wv-pm button.wv-pm-row { position: relative; display: block; min-height: 24px; padding-block: 3px; padding-inline: 26px 8px; text-align: start; }
.wv-pm-row > .wv-pm-mark { position: absolute; inset-inline-start: 6px; top: calc(3px + 0.5lh - 7px); }
.wv-pm-row > span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wv-pm-row > small { display: flex; flex-wrap: wrap; align-items: center; gap: 0 8px; font-size: 0.95em; color: var(--fill-secondary, GrayText); font-variant-numeric: tabular-nums; }
.wv-pm-row .wv-conn-word-of { display: inline-flex; align-items: center; gap: 5px; }
`;

const FOLD = "weavero.connectionsLegend";
/** As wide as this or less, the legend is folded until it is opened by hand. */
const NARROW = 760;

/** The colors and the arrow of a line: before the one looked from, after, or neither. */
export type WvPmWay = "references" | "citing" | "kin";

/** A small mark as the map draws it: green when they are in Researchers, a ring when not. */
export function wvPmMark(doc: Document, parent: Element, kept: boolean): void {
    const s = wvSvgEl(doc, "svg", { class: "wv-pm-mark", viewBox: "0 0 14 14", "aria-hidden": "true", "data-wv-refs-kind": kept ? "pdf" : "web" }, parent);
    wvSvgEl(doc, "path", { d: wvCmMark("", 7, 7, 4.2) }, s);
}
/** The small arrow of a line of that kind, as in the papers' list. `back`: to the one it stands beside, a "citing" one always is. */
export function wvPmArrow(doc: Document, kind: WvPmWay, into: Element, back = false): void {
    if (kind !== "kin") { wvConnArrow(doc, kind, into); return; }
    const g = wvSvgEl(doc, "svg", { class: "wv-conn-arrow", "data-kind": "kin", viewBox: "0 0 24 10", "aria-hidden": "true" }, into);
    wvSvgEl(doc, "line", { x1: back ? 6 : 0, y1: 5, x2: back ? 24 : 18, y2: 5 }, g);
    wvSvgEl(doc, "path", { d: back ? "M1,5L8,1.8V8.2Z" : "M23,5L16,1.8V8.2Z", "stroke-width": 0 }, g);
}

/** What a line of the family is, seen from `from` (places in `people`, -1 the center): to one of them, or to a mentor of theirs, it is before;
 *  from one of them, or from a student of theirs, after; between two of them, or elsewhere, neither. */
export function wvPmLineKind(M: Pick<WvPmModel, "lines">, from: readonly number[], l: Pick<WvPmLine, "from" | "to">): WvPmWay {
    const a = from.includes(l.from), b = from.includes(l.to);
    if (a || b) return a === b ? "kin" : b ? "references" : "citing";
    if (M.lines.some((x) => x.from === l.to && from.includes(x.to))) return "references";
    return M.lines.some((x) => x.to === l.from && from.includes(x.from)) ? "citing" : "kin";
}

/** What is drawn, as this file reads it (people-map.ts Built). */
interface Drawn { M: WvPmModel; keys: string[]; shown: number[]; place: Map<string, number>; pairs: Array<Map<number, number>>; sev: { net: { seeds: number[] } } | null }

/** In `into`, the line that leads to the person at `i`: its arrow, and "mentor" or "student"; whose, when nobody stands in the center, or with
 *  `center`, its name, where the list is about somebody else. */
export function wvPmWayTo(B: Drawn, i: number, into: Element, center = ""): void {
    const from = B.sev ? B.sev.net.seeds : [-1], here = B.M.lines.filter((l) => l.from === i || l.to === i), last = (k: number): string => (k < 0 ? center : B.M.people[k].last);
    if (!here.length || from.includes(i)) return;
    // To one looked from; else to a mentor of theirs; else, in a whole library, their own mentor before their students.
    const best = here.find((l) => from.includes(l.from) || from.includes(l.to)) || here.find((l) => wvPmLineKind(B.M, from, l) !== "kin") || here.find((l) => l.to === i) || here[0];
    const up = best.from === i, kind = wvPmLineKind(B.M, from, best), other = up ? best.to : best.from, many = kind === "kin" && up && here.length > 1;
    const w = wvHtmlEl(into.ownerDocument, "span", "wv-conn-word-of", undefined, into), name = many ? "" : last(other), rel = up ? "mentor" : "student";
    wvPmArrow(into.ownerDocument, kind, w, !up);
    w.append(wvStr("weavero-people-map-word", { rel: name ? rel + "of" : rel, name }, null));
}

/** The mentors and the students of those at `of` (places in `people`, -1 the center), and how many signed with the one at `at` (places on the map). */
export function wvPmLinesAt(B: Drawn | null, of: readonly number[], at = -1, only: Set<string> | null = null): WvPmLines {
    const on = (i: number): boolean => i < 0 || (B!.place.has(B!.keys[i]) && (!only || only.has(B!.keys[i]))), count = (up: boolean, here: boolean): number => (!B ? 0 : new Set(B.M.lines.flatMap((l) => { const [me, other] = up ? [l.to, l.from] : [l.from, l.to]; return of.includes(me) && !of.includes(other) && (!here || on(other)) ? [other] : []; })).size);
    // Those who are only a number under the center.
    const more = B && of.includes(-1) ? B.M.folded.reduce((n, f) => n + (f.of < 0 ? f.n : 0), 0) : 0;
    return { mentors: count(true, false), mentorsHere: count(true, true), students: count(false, false) + more, studentsHere: count(false, true), kin: !!B && B.M.lines.some((l) => on(l.from) && on(l.to)), signed: at < 0 ? -1 : !only ? B!.pairs[at].size : Array.from(B!.pairs[at].keys()).filter((j) => only.has(B!.keys[B!.shown[j]])).length };
}

/** How many of each there are, and on the map; `kin`: a line is drawn; `signed` under 0: not said. */
export interface WvPmLines { mentors: number; mentorsHere: number; students: number; studentsHere: number; kin: boolean; signed: number }
export interface WvPmLegendOf {
    kind: "one" | "whole" | "several";
    /** The name of the one library its papers are counted in, "" for all of them. */
    lib: string;
    lines: WvPmLines;
    /** A number stands for people not drawn. */
    pill: boolean;
    width: number;
    /** Its dots are so many times larger than on the whole map. */
    by: number;
    /** The longest name one can point at. */
    longest: string;
}

/** The legend in `box`: named lines, as the papers' map's, and the same sheet. It only explains: nothing in it is pressed but the arrow that folds it. */
export class WvPmLegend {
    private o: WvPmLegendOf | null = null;
    /** The person pointed at or selected: their lines, in the place of the others'. */
    private who: { name: string; lines: WvPmLines } | null = null;
    private sig = "";
    /** How high the lines are, whoever is pointed at: the map keeps its height. */
    private room = { of: "", px: 0 };
    /** Somebody was pointed at: how to is said no more. */
    private pointed = false;

    constructor(private box: HTMLElement) {
        box.setAttribute("role", "group");
        box.setAttribute("aria-label", wvStr("weavero-conn-legend-show", null, null));
    }

    draw(o: WvPmLegendOf): void {
        const left = Zotero.Prefs.get(FOLD), folded = left ? left === "folded" : o.width <= NARROW, sig = JSON.stringify([o, folded, Zotero.Prefs.get("fontSize")]);
        this.o = o;
        if (this.sig === sig) return;
        this.sig = sig;
        const box = this.box, doc = box.ownerDocument, ae = doc.activeElement, had = box.contains(ae), ring = had && ae!.matches(":focus-visible"), name = wvStr("weavero-conn-legend-show", null, null);
        box.replaceChildren();
        box.toggleAttribute("data-folded", folded);
        const b = wvHtmlEl(doc, "button", "wv-conn-legend-fold", folded ? name : "", box) as HTMLButtonElement;
        b.type = "button";
        b.dataset.menu = "legend";
        b.title = name;
        b.setAttribute("aria-label", name);
        b.setAttribute("aria-expanded", String(!folded));
        b.addEventListener("click", () => { Zotero.Prefs.set(FOLD, folded ? "open" : "folded"); if (this.o) this.draw(this.o); });
        if (!folded) this.open(o);
        if (had) b.focus({ focusVisible: ring } as FocusOptions);
    }

    private open(o: WvPmLegendOf): void {
        const box = this.box, doc = box.ownerDocument, one = o.kind === "one", L = (what: string): string => wvStr("weavero-people-map-legend", { what, name: o.lib }, null);
        const row = (what: string): HTMLElement => wvConnLegendRow(box, what, wvStr("weavero-conn-legend", { row: what }, null)), said = (into: Element, text: string): void => { wvHtmlEl(doc, "span", "wv-conn-said-by", text, into); };
        // A mark and its words stay together when the line goes on under itself.
        const color = row("color"), marked = (kept: boolean, what: string): Element => { const i = wvHtmlEl(doc, "span", "wv-pm-marked", undefined, color); wvPmMark(doc, i, kept); said(i, L(what)); return i.firstElementChild!; };
        marked(true, "kept"); marked(false, "ring");
        if (o.kind === "several") { const m = marked(true, "seed"); for (const r of [3.8, 6.4]) wvSvgEl(doc, "circle", { class: "wv-conn-seed-ring", cx: 7, cy: 7, r, style: "stroke-width: 1.1" }, m); }
        const size = row("size"), num = (n: number): string => n.toLocaleString(Zotero.locale), all = wvCvSamples(WV_PM_SCALE), dot = (n: number): number => wvCvRadius(n, WV_PM_SCALE) * o.by;
        for (const x of all) wvConnSample(size, dot(x.n), num(x.n) + (x.to > x.n ? "\u2013" + num(x.to) : x.more ? "+" : ""));
        // Larger with a zoomed map, over its lower edge: the map keeps its size.
        box.style.setProperty("--wv-conn-dot", o.by > 1 ? Math.ceil(2 * Math.max(...all.map((x) => dot(x.n)))) + 2 + "px" : "0px");
        said(size, L(o.kind !== "whole" ? "size" : o.lib ? "onelib" : "library"));
        said(row("distance"), L(one ? "near" : "team"));
        if (one) said(row("position"), L("groups"));
        wvHtmlEl(doc, "div", "wv-conn-told", undefined, row("lines"));
        this.lines();
    }

    /** `who`, the person pointed at or selected (null: nobody any more), in words. */
    two(who: { name: string; lines: WvPmLines } | null): void {
        if (JSON.stringify(who) === JSON.stringify(this.who)) return;
        this.who = who;
        if (who) this.pointed = true;
        this.lines();
    }

    private lines(): void {
        const told = this.box.querySelector<HTMLElement>('[data-row="lines"] > .wv-conn-told'), o = this.o;
        if (!told || !o) return;
        const doc = told.ownerDocument, rest = (): void => {
            wvPmLinesOf(told, o.lines, o.kind);
            if (o.kind !== "one") wvHtmlEl(doc, "span", "wv-conn-said-by", wvStr("weavero-people-map-legend", { what: "mesh", name: "" }, null), told);
            if (!o.pill) return;
            const l = wvHtmlEl(doc, "span", "wv-conn-lines", undefined, told), g = wvSvgEl(doc, "svg", { class: "wv-pm-pill", viewBox: "0 0 28 18", "aria-hidden": "true" }, l);
            wvSvgEl(doc, "path", { class: "wv-conn-pill", d: wvCmMark("pill", 14, 9, 13) }, g);
            wvSvgEl(doc, "text", { class: "wv-conn-pill-text", "text-anchor": "middle", x: 14, y: 13 }, g).textContent = "+9";
            wvHtmlEl(doc, "span", "", wvStr("weavero-people-map-legend", { what: "pill", name: "" }, null), l);
        };
        const of = JSON.stringify([o.width, o.kind, o.lines, o.pill, o.longest, Zotero.Prefs.get("fontSize")]);
        if (this.room.of !== of && told.clientWidth) {
            told.style.minHeight = "";
            wvPmLinesOf(told, { mentors: 88, mentorsHere: 8, students: 88, studentsHere: 8, kin: true, signed: 88 }, "about", o.longest);
            const high = told.getBoundingClientRect().height;
            rest();
            this.room = { of, px: Math.ceil(Math.max(high, told.getBoundingClientRect().height)) };
        }
        told.style.minHeight = this.room.px ? this.room.px + "px" : "";
        if (this.who) { wvPmLinesOf(told, this.who.lines, "about", this.who.name); return; }
        rest();
        if (this.pointed) return;
        // Only where it fits.
        const hint = wvHtmlEl(doc, "span", "wv-conn-hint", wvStr("weavero-people-map-legend", { what: "point", name: "" }, null), told) as HTMLElement;
        if (wvConnCut(hint)) hint.remove();
    }
}

/** The lines in words: "9 mentors", "36 students", "signed together". */
function wvPmLinesOf(told: Element, n: WvPmLines, kind: "one" | "whole" | "several" | "about", name = ""): void {
    const doc = told.ownerDocument;
    told.replaceChildren();
    const say = (what: string, count: number): string => wvStr("weavero-people-map-line", { what, count }, null);
    const item = (way: WvPmWay | "together", text: string): void => {
        const l = wvHtmlEl(doc, "span", "wv-conn-lines", undefined, told) as HTMLElement;
        l.dataset.kind = way;
        if (way !== "together") wvPmArrow(doc, way, l);
        else wvSvgEl(doc, "path", { class: "wv-conn-tie", "data-kind": "together", d: "M0,5H24" }, wvSvgEl(doc, "svg", { class: "wv-conn-arrow", viewBox: "0 0 24 10", "aria-hidden": "true" }, l));
        (wvHtmlEl(doc, "span", "", text, l) as HTMLElement).title = text;
    };
    if (name) wvHtmlEl(doc, "span", "wv-conn-lines", wvStr("weavero-people-map-line-of", { name }, null), told);
    const some = (what: string, all: number, here: number): string => say(what, all) + (here < all ? " " + wvStr("weavero-conn-lines-here", { count: here }, null) : "");
    // Of a whole library nobody is looked from.
    if (kind === "whole") { if (n.kin) item("kin", say("kin", 0)); }
    else { item("references", some("mentors", n.mentors, n.mentorsHere)); item("citing", some("students", n.students, n.studentsHere)); }
    item("together", n.signed < 0 ? say("signed", 0) : say("with", n.signed));
}

/** The list `side` drawn again with the focus in it: on the same person's row (`key`), else at its start. True when that lit someone nobody asked for. */
export function wvPmFocusBack(side: HTMLElement, key?: string): boolean {
    const rows = Array.from(side.querySelectorAll<HTMLElement>(".wv-pm-row")), same = key ? rows.find((r) => r.dataset.key === key) : undefined, to = same || side.querySelector<HTMLElement>("h3, .wv-pm-row[tabindex='0']");
    if (same) for (const r of Array.from(same.parentElement!.children) as HTMLElement[]) r.tabIndex = r === same ? 0 : -1;
    if (to) to.focus();
    return !!to && !same && to.classList.contains("wv-pm-row");
}
