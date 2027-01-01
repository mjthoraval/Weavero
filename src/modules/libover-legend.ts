// Module: the legend beside the word Years of the Library Overview's page (libover-chart.ts): what each color of the bars means, each a filter: with
// a PDF, without one, annotated. Look and gestures of a researcher's page (people-scope.ts): a click keeps only this, another adds, Alt+click
// hides, the same again lets go. As there, a button keeps its number, its width and its place whatever is chosen (MJT 2026-12-27: "I find it
// confusing to have a filter with label and size changing after clicking on it"): all there are in the library or the collection; how many are
// shown now, its tooltip says.

import { wvHtmlEl } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { wvLo } from "../lib/libover-count";
import type { WvLoCtx, WvLoSmall } from "../lib/libover-types";
import { wvLoClickHint, wvLoSmallName, wvLoWhole } from "./libover-small";
import { wvRefsDrawMark, wvRefsMarkColorCSS } from "./refs";

const say = (id: string): string => wvStr("weavero-lo-" + id, null, null);

export const WV_LO_LEGEND_CSS = `
.wv-lo-legend { flex: none; display: inline-flex; align-items: center; gap: 2px; margin-inline-start: 4px; white-space: nowrap; color: var(--fill-secondary); }
.wv-lo-legend > .wv-scope-count { gap: 5px; padding: 1px 6px; font-variant-numeric: tabular-nums; }
.wv-lo-legend > .wv-scope-count[data-wv-lo-none] { opacity: .5; }
.wv-lo-fmark { display: inline-flex; align-items: center; justify-content: center; width: 10px; height: 14px; }
.wv-lo-fmark > svg { width: 10px; height: 10px; }
${wvRefsMarkColorCSS(".wv-lo-fmark")}
.wv-lo-legend > [data-wv-lo-g="ann"] > .wv-lo-fmark.wv-lo-fmark { color: var(--wv-lo-ann); }
@media (forced-colors) { .wv-lo-legend > [data-wv-lo-g="ann"] > .wv-lo-fmark.wv-lo-fmark { color: CanvasText; } }
/* Without room the numbers go, never the words: the tooltips have both. */
.wv-lo-legend[data-wv-lo-words] .wv-scope-count-n { display: none; }
`;

const OF: ReadonlyArray<[Extract<WvLoSmall, "pdf" | "ann">, string]> = [["pdf", "yes"], ["pdf", "no"], ["ann", "yes"]];

/** In the head of the years, after their name. */
export class WvLoLegend {
    private el: HTMLElement;
    private c: WvLoCtx | null = null;
    private chips: Map<string, HTMLElement> = new Map();
    private fitFor = "";
    constructor(doc: Document, private head: HTMLElement) {
        this.el = wvHtmlEl(doc, "span", "wv-lo-legend", undefined, head) as HTMLElement;
        this.el.setAttribute("role", "group");
        this.el.setAttribute("aria-label", say("legend"));
    }
    draw(c: WvLoCtx): void {
        this.c = c;
        const all = wvLoWhole(c), idle = wvLo.state();
        let words = "", last: HTMLElement | null = null;
        for (const [g, key] of OF) {
            const row = wvLo.small(c.ix, c.base, all, idle, g).find((r) => r.key === key), now = wvLo.small(c.ix, c.base, c.got, c.st, g).find((r) => r.key === key), n = row ? row.n : 0, S = c.st.of[g], state = now ? now.state : 0, there = now ? now.n : 0, name = wvLoSmallName(g, key), id = g + " " + key;
            let x = this.chips.get(id);
            // None here: not there, unless it is chosen and can be let go of.
            if (!n && !state) { if (x) { x.remove(); this.chips.delete(id); } continue; }
            if (!x) this.chips.set(id, x = this.chip(c.doc, g, key, name));
            const num = n.toLocaleString(Zotero.locale || undefined), at = x.querySelector(".wv-scope-count-n"), shown = state > 0 || (!state && !S.inc.length) ? there : 0;
            // Moved only when its place is another one: a node put again loses the keys.
            if (x.previousElementSibling !== last || x.parentNode !== this.el) this.el.insertBefore(x, last ? last.nextSibling : this.el.firstChild);
            last = x;
            if (at && at.textContent !== num) at.textContent = num;
            x.title = [wvStr("weavero-people-filter-tile-tip", { value: name, count: n }, null), ...(shown === n ? [] : [wvStr("weavero-people-scope-now", { shown, count: n }, null)]), ...(g === "ann" ? [say("ann-legend")] : []), wvLoClickHint(c.st, g, key, state)].join("\n");
            x.setAttribute("aria-label", name + " " + num);
            x.setAttribute("aria-pressed", state > 0 ? "true" : state < 0 ? "mixed" : "false");
            if (state > 0) x.dataset.selected = "true"; else delete x.dataset.selected;
            if (state < 0) x.dataset.excluded = "true"; else delete x.dataset.excluded;
            x.toggleAttribute("data-wv-lo-none", !there);
            words += name + num;
        }
        this.fit(words);
    }
    private chip(doc: Document, g: "pdf" | "ann", key: string, name: string): HTMLElement {
        const x = wvHtmlEl(doc, "span", "wv-scope-count") as HTMLElement, press = (alt: boolean): void => { const { c } = this; if (c) c.set(wvLo.click(c.st, g, key, alt)); };
        x.setAttribute("role", "button");
        x.setAttribute("tabindex", "0");
        x.dataset.wvLoG = g;
        x.dataset.wvLoK = key;
        wvRefsDrawMark(doc, wvHtmlEl(doc, "span", "wv-lo-fmark", undefined, x), key === "no" ? "nopdf" : "pdf", { width: 10, height: 10 }, null);
        wvHtmlEl(doc, "span", "", name, x);
        wvHtmlEl(doc, "span", "wv-scope-count-n", "", x);
        x.addEventListener("click", (e: MouseEvent) => { if (e.button === 0) { e.preventDefault(); press(e.altKey); } });
        x.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key !== "Enter" && e.key !== " ") return; e.preventDefault(); e.stopPropagation(); press(e.altKey); });
        return x;
    }
    /** Decided anew only for another width, other numbers or another size of the words. */
    private fit(words: string): void {
        const { el, head } = this, first = head.firstElementChild as HTMLElement, w = head.clientWidth, of = w + "|" + first.offsetHeight + "|" + words;
        if (!w || of === this.fitFor) return;
        this.fitFor = of;
        el.removeAttribute("data-wv-lo-words");
        // On a line of its own under the name: there was no room beside it.
        if (el.offsetTop >= first.offsetTop + first.offsetHeight) el.setAttribute("data-wv-lo-words", "");
    }
}
