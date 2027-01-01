// Module: where the papers of the Library Overview are, in its bar (libover-view.ts): at the right or below, one click apart, two equals (MJT
// 2026-12-29: both are to be compared). Filters at the Left is in the page's menu alone: neither is pressed then. In a page too narrow for the
// papers at the right they are always below, and there is nothing to choose.

import { wvHtmlEl } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import type { WvLoLayout } from "../lib/libover-types";
import { wvSvgEl } from "../lib/svg";

/** Of 16 px, in lines of one pixel as Zotero's 16/universal: a window, the papers in its right or lower part. Zotero ships none (2026-12-29). */
const GLYPH: ReadonlyArray<["right" | "above", string]> = [["right", "M8.5 3v10M10 5.5h3M10 7.5h3M10 9.5h3"], ["above", "M2 7.5h12M4 9.5h8M4 11.5h8"]];

export const WV_LO_PLACE_CSS = `
.wv-lo-place { flex: none; display: inline-flex; border: 1px solid var(--fill-quarternary); border-radius: 5px; overflow: hidden; }
.wv-lo-place > button { appearance: none; box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 24px; margin: 0; padding: 0; border: 0; background: none; color: var(--fill-secondary); }
.wv-lo-place > button + button { border-inline-start: 1px solid var(--fill-quarternary); width: 29px; }
.wv-lo-place > button:hover { background: var(--fill-quinary); }
.wv-lo-place > button[aria-pressed="true"] { background: var(--fill-quarternary); color: var(--fill-primary); }
.wv-lo-place svg { display: block; width: 16px; height: 16px; }
.wv-lo-place:-moz-locale-dir(rtl) [data-wv-lo-to="right"] > svg { transform: scaleX(-1); }
.wv-lo-place[hidden] { display: none; }
`;

export class WvLoPlace {
    private el: HTMLElement;
    constructor(doc: Document, into: HTMLElement, go: (l: WvLoLayout) => void) {
        this.el = wvHtmlEl(doc, "span", "wv-lo-place", undefined, into) as HTMLElement;
        this.el.setAttribute("role", "group");
        this.el.setAttribute("aria-label", wvStr("weavero-lo-place", null, null));
        for (const [l, d] of GLYPH) {
            const b = wvHtmlEl(doc, "button", "", undefined, this.el) as HTMLElement, svg = wvSvgEl(doc, "svg", { width: 16, height: 16, viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", "aria-hidden": "true" }, b);
            wvSvgEl(doc, "rect", { x: 1.5, y: 2.5, width: 13, height: 11, rx: 1.5 }, svg);
            wvSvgEl(doc, "path", { d }, svg);
            b.dataset.wvLoTo = l;
            b.title = wvStr("weavero-lo-lay-" + l, null, null);
            b.setAttribute("aria-label", b.title);
            b.addEventListener("click", () => { if (b.getAttribute("aria-pressed") !== "true") go(l); });
        }
    }
    /** `narrow`: the papers are below whatever is asked for. */
    draw(now: WvLoLayout, narrow: boolean): void {
        this.el.hidden = narrow;
        for (const b of Array.from(this.el.children) as HTMLElement[]) b.setAttribute("aria-pressed", String(b.dataset.wvLoTo === now));
    }
}
