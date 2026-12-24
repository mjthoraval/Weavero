// The star of a followed researcher: one drawing for every place that shows it -- the left list's Followed, a table
// row's action, the page's head and the details pane (MJT 2026-12-22 12:47: "Maybe a larger star would be easier to
// see? Keep same size everywhere it is used"). It was the characters ★ / ☆, 13.65 px beside 16-px icons. Zotero has no
// star icon.
//
// Drawn on the 16-px grid it is shown on: filled when followed, the same outline alone when not; in the text's colour.
// 15 px wide and 14.4 px high with its 1-px line, against 14 x 14 for Zotero's refresh.svg beside it. The arms' upper
// edge lies at y 6.5, so that line falls on whole pixels; a star's other edges are slanted. A little fuller than the
// regular star, so that the outline keeps an open middle at 16 px (of six drawn).

import { wvSvgEl } from "./svg";

export const WV_STAR_SIZE = 16;
export const WV_STAR_PATH = "M8 1.4L10.55 6.5H15L11.2 10.15L12.35 14.75L8 12.4L3.65 14.75L4.8 10.15L1 6.5H5.45Z";

export function wvStarGlyphEl(doc: unknown, followed: boolean): SVGElement {
    const svg = wvSvgEl(doc, "svg", { class: "wv-star", viewBox: "0 0 16 16", width: WV_STAR_SIZE, height: WV_STAR_SIZE, "aria-hidden": "true" });
    wvSvgEl(doc, "path", { d: WV_STAR_PATH, fill: followed ? "currentColor" : "none", stroke: "currentColor", "stroke-width": 1, "stroke-linejoin": "round" }, svg);
    return svg;
}
