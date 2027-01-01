// Module: the line over the papers of the Library Overview's page while those that lack something are shown (libover-papers.ts): the way back to all
// papers, how many are incomplete, and what they lack, each a tile with its number: a click keeps those that lack it, another adds, Alt+click takes
// them out, the last one let go of shows all the incomplete ones again. The choice is the page's (the group "todo"): its chip and Clear at
// the top do the same (MJT 2026-12-30 23:31: "If they are incomplete, I should get a link to where I would be able to see what is missing").

import { wvHtmlEl } from "../lib/dom";
import { wvFilterIconTile, wvFilterTileFocus } from "../lib/filter-tile";
import { wvStr } from "../lib/l10n";
import { wvLo } from "../lib/libover-count";
import { WV_LO_ANY, WV_LO_TODO } from "../lib/libover-types";
import type { WvLoCtx } from "../lib/libover-types";
import { wvLoLackHint, wvLoSmallName, wvLoWhole } from "./libover-small";

const say = (id: string): string => wvStr("weavero-lo-" + id, null, null);
const num = (n: number): string => n.toLocaleString(Zotero.locale || undefined);

export const WV_LO_MISSING_CSS = `
.wv-lo-missing { flex: none; display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; padding: 5px 8px; border-bottom: 1px solid var(--fill-quinary, rgba(127,127,127,.2)); }
.wv-lo-missing[hidden] { display: none; }
.wv-lo-missing > button { appearance: none; margin: 0; padding: 1px 4px; border: 0; border-radius: 4px; background: none; color: var(--wv-link-http, var(--accent-blue, LinkText)); font: inherit; white-space: nowrap; cursor: default; }
.wv-lo-missing > button:hover { text-decoration: underline; }
.wv-lo-missing-n { white-space: nowrap; color: var(--fill-secondary, GrayText); font-variant-numeric: tabular-nums; }
.wv-lo-missing-n > b { margin-inline-end: 6px; font-weight: 600; color: var(--fill-primary, CanvasText); }
.wv-lo-missing > .wv-lo-tiles { flex: 0 1 auto; flex-wrap: wrap; }
.wv-lo-missing .wv-filter-opt { white-space: nowrap; }
.wv-lo-missing .wv-filter-opt > small { font-size: 1em; opacity: .7; font-variant-numeric: tabular-nums; }
.wv-lo-missing .wv-filter-opt[data-wv-lo-none] { opacity: .5; }
`;

export class WvLoMissing {
    readonly el: HTMLElement;
    /** `left`: it had the keys and is gone. */
    constructor(box: HTMLElement, private left: () => void) {
        this.el = wvHtmlEl(box.ownerDocument, "div", "wv-lo-missing", undefined, box) as HTMLElement;
        this.el.setAttribute("role", "group");
        this.el.setAttribute("aria-label", say("fact-lacking"));
        this.el.hidden = true;
    }
    /** Are the papers shown those that lack something? */
    static on(c: WvLoCtx): boolean { return c.st.of.todo.inc.length > 0; }

    draw(c: WvLoCtx): void {
        const { el } = this, { doc } = c, had = el.contains(doc.activeElement), keys = wvFilterTileFocus(el, ["data-wv-lo-at"]);
        el.hidden = !WvLoMissing.on(c) || !c.base.papers.length;
        el.textContent = "";
        if (el.hidden) { if (had) this.left(); return; }
        const all = wvHtmlEl(doc, "button", "", undefined, el) as HTMLElement, now = c.st.of.todo;
        wvHtmlEl(doc, "span", "", "‹ ", all).setAttribute("aria-hidden", "true");
        all.append(say("all-papers"));
        all.title = say("all-papers-tip");
        all.dataset.wvLoAt = "lack all";
        all.addEventListener("click", () => c.set({ ...c.st, of: { ...c.st.of, todo: { inc: [], exc: [] } } }));
        const n = wvHtmlEl(doc, "span", "wv-lo-missing-n", undefined, el);
        wvHtmlEl(doc, "b", "", say("fact-lacking"), n);
        n.append(num(c.got.of.todo.n[WV_LO_TODO.length]));
        const tiles = wvHtmlEl(doc, "span", "wv-lo-tiles", undefined, el), rows = wvLo.small(c.ix, c.base, c.got, c.st, "todo"), there = wvLo.small(c.ix, c.base, wvLoWhole(c), wvLo.state(), "todo");
        // Those there are with nothing chosen, always in the same order: a tile never moves.
        for (const k of WV_LO_TODO) {
            const on = now.inc.includes(k), out = now.exc.includes(k), row = rows.find((r) => r.key === k), count = row ? row.n : 0;
            if (!on && !out && !there.some((r) => r.key === k)) continue;
            const name = wvLoSmallName("todo", k), hint = wvLoLackHint(k), alt = wvStr("weavero-common-alt-click-exclude", null, null), b = wvFilterIconTile(doc, tiles, { name, tip: [name, hint, alt].filter(Boolean).join("\n") });
            wvHtmlEl(doc, "small", "", num(count), b);
            b.setAttribute("aria-label", name + " " + num(count));
            b.setAttribute("aria-description", [hint, alt].filter(Boolean).join(". "));
            b.setAttribute("aria-pressed", on ? "true" : out ? "mixed" : "false");
            if (on) b.dataset.selected = "true";
            if (out) b.dataset.excluded = "true";
            b.toggleAttribute("data-wv-lo-none", !count);
            b.dataset.wvLoAt = "lack " + k;
            const press = (away: boolean): void => {
                const st = wvLo.click(c.st, "todo", k, away);
                c.set(st.of.todo.inc.length ? st : wvLo.click(st, "todo", WV_LO_ANY, false));
            };
            b.addEventListener("click", (e) => { if (e.button === 0) press(e.altKey); });
            // A button's own press does not say that Alt is held.
            b.addEventListener("keydown", (e) => { if (e.key !== "Enter" && e.key !== " ") return; e.preventDefault(); e.stopPropagation(); if (!e.repeat) press(e.altKey); });
        }
        keys();
    }
}
