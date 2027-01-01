// Module: the legend of the Suggested tab's map (suggested-view.ts): the colors that are on it, sample circles at their true size, what
// the distance says, the papers at the edge, and how many suggestions are drawn, with the slider for more or fewer: the Connections
// window's own (connections-cursor.ts; MJT 2026-12-27 06:45, "The cursor is still better to filter the data displayed").

import { wvHtmlEl } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { wvCuHeld } from "../lib/conn-cursor";
import { WV_SG_OWN, wvSgRadius, wvSgSamples } from "../lib/suggest";
import type { WvSgRow } from "../lib/suggest";
import { wvConnLegendRow, wvConnSample } from "./connections-legend";
import { WvConnCursor } from "./connections-cursor";

/** The fewest the slider leaves on the map: up to so many, there is none. */
export const WV_SG_LEAST = 12;

export const WV_SG_LEGEND_CSS = `
/* A line is as high as the text, Zotero's text size too. Its circles growing with the map, the Size line grows (--wv-sg-dot: the largest one
   then), over the map's lower edge and under its buttons: the map keeps its size, nothing on it moves. A scroll bar beside the text has its
   room from the start: the height is the one of the lines as they are (2026-12-28; test/suggested.spec.js "its scroll bar"). */
.wv-sg-mapbox { --wv-sg-line: max(20px, 1.4em); --wv-sg-dot: 0px; }
.wv-sg-mapbox > .wv-conn-legend { align-items: start; line-height: var(--wv-sg-line); max-height: 45%; box-sizing: border-box; overflow-y: auto; scrollbar-gutter: stable; }
.wv-sg-mapbox > :is(.wv-sg-picked, .wv-conn-legend) { position: relative; z-index: 1; margin-top: calc(-1 * max(0px, var(--wv-sg-dot) - var(--wv-sg-line))); background: var(--material-background, Canvas); }
.wv-sg-mapbox > .wv-sg-picked:not([hidden]) + .wv-conn-legend { margin-top: 0; }
.wv-sg-mapbox > .wv-conn-legend > [data-of="size"] { line-height: max(var(--wv-sg-line), var(--wv-sg-dot)); }
.wv-sg-mapbox .wv-conn-legend-of { gap: 0 8px; }
.wv-sg-mapbox .wv-conn-legend-of span { min-width: 0; overflow-wrap: anywhere; }
.wv-sg-legend-dot { display: inline-flex; align-items: center; gap: 5px; }
.wv-sg-mapbox .wv-conn-legend-of > .wv-conn-sample { flex: none; white-space: nowrap; height: max(var(--wv-sg-line), var(--wv-sg-dot)); }
`;

const say = (id: string, args: Record<string, unknown> | null = null): string => wvStr("weavero-suggested-" + id, args, null);

export class WvSgLegend {
    /** Where the slider was put, and as many as the map may show; those shown, and how many there are. */
    private at = 0;
    private most = 0;
    private here = 0;
    private every = 0;
    /** The circles with their radii on the whole map. */
    private samples: Array<[HTMLElement, number]> = [];
    /** What the map's radii are multiplied by (wvSgFit). */
    fit = 1;
    private cursor: WvConnCursor | null = null;
    /** The slider's line: it stays the same elements, it may be being dragged. */
    private line: HTMLElement[] = [];

    constructor(private el: HTMLElement, private moved: (n: number) => void) {}

    /** For the suggestions `l`, of `every`; `dots`: the colors on the map, as far as they are known; `at`, `most`: the slider's. */
    draw(l: WvSgRow[], every: number, dots: Set<string> | null, at: number, most: number): void {
        const doc = this.el.ownerDocument, into = doc.createDocumentFragment(), slides = every > WV_SG_LEAST;
        Object.assign(this, { every, at, most, here: l.length });
        const row = (what: string, name: string): HTMLElement => wvConnLegendRow(into, what, name, say("legend-tip", { row: what }));
        if (slides && !this.cursor) {
            this.cursor = new WvConnCursor(row("shown", say("legend-row", { row: "shown" })), (n) => this.moved(n));
            this.line = Array.from(into.children) as HTMLElement[];
            into.replaceChildren();
        }
        this.clear(slides);
        const known = (what: string): HTMLElement => row(what, wvStr("weavero-conn-legend", { row: what }, null)), color = known("color");
        for (const [dot, kind] of [["ring", "web"], ["green", "pdf"], ["blue", "nopdf"]]) {
            if (dot !== "ring" && !(dots ? dots.has(dot) : dot === "green")) continue;
            const one = wvHtmlEl(doc, "span", "wv-sg-legend-dot", undefined, color) as HTMLElement;
            (wvHtmlEl(doc, "span", "wv-conn-mark", undefined, one) as HTMLElement).setAttribute("data-wv-refs-kind", kind);
            wvHtmlEl(doc, "span", "", say("legend-color", { dot }), one);
        }
        const size = known("size"), n = l.map((r) => r.lead.length), top = Math.max(...n);
        this.samples = [];
        for (const x of wvSgSamples(n)) {
            wvConnSample(size, this.fit * wvSgRadius(x.n, top), x.upTo ? say("legend-upto", { count: x.n }) : x.n.toLocaleString());
            this.samples.push([size.lastElementChild!.firstElementChild as HTMLElement, this.fit * wvSgRadius(x.n, top)]);
        }
        wvHtmlEl(doc, "span", "", say("legend", { row: "size" }), size);
        wvHtmlEl(doc, "span", "", say("legend", { row: "distance" }), known("distance"));
        // The papers of the set on the map: wvSgMapAt draws WV_SG_OWN of those that lead here.
        const own = new Set(l.flatMap((r) => r.lead)).size, drawn = Math.min(own, WV_SG_OWN);
        wvHtmlEl(doc, "span", "", say("legend-edge", { part: drawn < own ? "some" : "all", count: drawn, all: own }), row("edge", say("legend-row", { row: "edge" })));
        this.el.prepend(into);
        if (slides && !this.line[0].isConnected) this.el.append(...this.line);
    }

    /** Nothing is said; `slides`: but by the slider's line. */
    clear(slides = false): void { for (const x of Array.from(this.el.children)) if (!slides || !this.line.includes(x as HTMLElement)) x.remove(); }

    /** The map as one zoomed it: its dots `larger` times larger, `seen` suggestions in sight (-1: all of it is). */
    zoomed(larger: number, seen: number): void {
        for (const [x, r] of this.samples) x.style.width = x.style.height = Math.round(20 * r * larger) / 10 + "px";
        (this.el.parentElement as HTMLElement).style.setProperty("--wv-sg-dot", larger > 1 && this.samples.length ? Math.ceil(2 * larger * Math.max(...this.samples.map(([, r]) => r))) + 2 + "px" : "0px");
        if (!this.cursor || !this.line[0].isConnected) return;
        this.cursor.draw({ at: wvCuHeld(this.at, this.most, WV_SG_LEAST), most: this.most, least: WV_SG_LEAST, here: this.here, every: this.every, what: "suggested", seen, short: true, tip: say("legend-tip", { row: "shown" }) });
    }
}
