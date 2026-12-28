// Module: the cursor "Show 377 of 50,344 papers, 36 in sight [slider]" in the line over a map: the Connections window's
// (connections-legend.ts), and any other that draws the first of many. It knows no map: a host element, numbers, and what to call when it
// moves. How many it is about: lib/conn-cursor.ts.

import { WV_CU_LEAST, wvCuAt, wvCuKey, wvCuPlace } from "../lib/conn-cursor";
import { wvHtmlEl } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { wvSplitRtl } from "../lib/split-handle";

const STEPS = 1000;

export const WV_CONN_CURSOR_CSS = `
.wv-conn-near { flex: none; display: flex; align-items: center; white-space: pre; font-variant-numeric: tabular-nums; }
.wv-conn-near > b { font-weight: 600; }
.wv-conn-near[hidden], .wv-conn-near-more[hidden] { display: none; }
.wv-conn-near > input { appearance: none; box-sizing: border-box; width: 170px; height: 16px; margin: 0; margin-inline: 10px 8px; padding: 0; border: 0; border-radius: 8px; background: none; }
.wv-conn-near > input::-moz-range-track { height: 4px; border-radius: 2px; background: var(--fill-quarternary, rgba(128,128,128,0.3)); }
.wv-conn-near > input::-moz-range-progress { height: 4px; border-radius: 2px; background: var(--accent-blue, #4072e5); }
.wv-conn-near > input::-moz-range-thumb { box-sizing: border-box; width: 14px; height: 14px; border: 0; border-radius: 50%; background: var(--accent-blue, #4072e5); }
.wv-conn-near > input:focus-visible { outline: 2px solid var(--color-focus-border, Highlight); outline-offset: 1px; }
.wv-conn-near[data-short] > input { width: 110px; }
.wv-conn[data-size="narrow"] .wv-conn-near > input { width: 70px; }
`;

export interface WvConnCursorSays {
    /** Where the cursor stands, and how far it goes: `most` as many as there are, or as the map holds. */
    at: number; most: number; least?: number;
    /** So many are drawn, of so many: more than `at` where some are drawn whatever the cursor says. */
    here: number; every: number;
    /** What is counted: "papers", "missing" (works in no library), "suggested". */
    what: string;
    /** So many linked directly to the center are not drawn. */
    left?: number;
    /** So many are in sight; -1: the whole map is. */
    seen: number;
    /** A narrow window: fewer words, a shorter slider. */
    short: boolean;
    tip: string;
}

export class WvConnCursor {
    readonly box: HTMLElement;
    private slider: HTMLInputElement;
    private last: WvConnCursorSays | null = null;

    /** At the end of `top`; `count`: it was moved to so many. */
    constructor(top: HTMLElement, count: (n: number) => void) {
        const doc = top.ownerDocument;
        this.box = wvHtmlEl(doc, "label", "wv-conn-near", undefined, top) as HTMLElement;
        const s = this.slider = wvHtmlEl(doc, "input") as HTMLInputElement;
        s.type = "range";
        s.min = "0";
        s.max = String(STEPS);
        s.addEventListener("input", () => { const m = this.last; if (m) count(wvCuAt(Number(s.value) / STEPS, m.most, m.least)); });
        s.addEventListener("keydown", (e) => {
            const m = this.last, to = m && !e.altKey ? wvCuKey(m.at, e.key, m.most, m.least, wvSplitRtl(s)) : null;
            if (!m || to === null) return;
            e.preventDefault();
            // The next press goes on from here, also when the map is not drawn yet.
            this.last = { ...m, at: to };
            count(to);
        });
    }

    draw(m: WvConnCursorSays): void {
        this.last = m;
        const doc = this.box.ownerDocument, s = this.slider, slides = m.most > (m.least ?? WV_CU_LEAST), all = !slides && m.here >= m.every, had = doc.activeElement === s;
        this.box.hidden = !m.every;
        this.box.title = m.tip;
        this.box.toggleAttribute("data-short", m.short);
        // Nothing to choose: "All 7 papers".
        const key = all ? "weavero-conn-cursor-all" : m.short || !slides ? "weavero-conn-cursor-short" : "weavero-conn-cursor";
        const text = wvStr(key, { shown: "\uE002", total: m.every, what: m.what }, null).replace(/[\u2066-\u2069]/g, "") + (m.left && !m.short ? "\uE003" : "") + (m.seen < 0 ? "" : wvStr("weavero-conn-sight", { count: m.seen }, null));
        // The sentence on those not drawn is an element of its own: it goes, into the tooltip, where the line has no room (connections-seeds.ts WvConnTop).
        const nodes = text.split(/([\uE002\uE003])/).filter((p) => !!p).map((p): Node => (p === "\uE002" ? wvHtmlEl(doc, "b", "", m.here.toLocaleString()) as Node : p === "\uE003" ? wvHtmlEl(doc, "span", "wv-conn-near-more", wvStr("weavero-conn-cursor-direct", { count: m.left || 0 }, null)) as Node : doc.createTextNode(p)));
        if (!slides) { this.box.replaceChildren(...nodes); return; }
        // The slider stays the same element, at the end: it is being dragged, and must not move under the hand while the words get longer.
        for (const n of Array.from(this.box.childNodes)) if (n !== s) n.remove();
        if (s.parentNode !== this.box) this.box.append(s);
        s.before(...nodes);
        s.value = String(Math.round(STEPS * wvCuPlace(m.at, m.most, m.least)));
        s.setAttribute("aria-valuetext", m.here + " / " + m.every);
        s.setAttribute("aria-label", m.tip);
        if (had && doc.activeElement !== s) s.focus();
    }
}
