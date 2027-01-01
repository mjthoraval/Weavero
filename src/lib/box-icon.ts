// An icon drawn by plain boxes, for a menu or a panel that is closed and opened again. No inline <svg>: Zotero 10 crashed there
// (Firefox 140 draws one as a picture cut in tiles and, once its data is gone with the closed menu, still uses the old tiles; webrender
// prim_store/image.rs, read on 2027-01-01). No picture either: it closed the reference menu by itself (modules/refs.ts _wvRefsCardCites).

import { wvHtmlEl } from "./dom";

/** A box, in px from the icon's corner: left, top, width, height; `lean`: how far its lower end stands to the left of its top. */
export type WvIconBox = readonly [left: number, top: number, width: number, height: number, lean?: number];

/** The icon, in the colour of its words: each box is one border, which forced colours keep. The caller's sheet gives its size. */
export function wvBoxIcon(doc: Document, cls: string, boxes: readonly WvIconBox[]): HTMLElement {
    const ic = wvHtmlEl(doc, "span", cls) as HTMLElement;
    ic.setAttribute("aria-hidden", "true");
    ic.style.position = "relative";
    for (const [left, top, width, height, lean] of boxes) {
        (wvHtmlEl(doc, "span", undefined, undefined, ic) as HTMLElement).style.cssText = `position: absolute; left: ${left}px; top: ${top}px; width: 0; height: ${height}px; border-left: ${width}px solid;`
            + (lean ? ` transform-origin: 0 0; transform: matrix(1, 0, ${-lean / height}, 1, 0, 0);` : "");
    }
    return ic;
}
