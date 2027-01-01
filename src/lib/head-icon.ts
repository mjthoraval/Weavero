// The icon before the word of a reference card's Abstract heading (MJT 2026-12-30 22:06, "Put the icon in front of the Abstract"):
// Zotero's own 16-px drawing of that section (chrome/skin/default/zotero/16/universal/abstract.svg), in the colour Zotero gives the
// section. That drawing is a frame and three lines: here they are boxes' borders, at the same pixels.
// No inline <svg> and no picture in a reference's card and menu, whose window moves and changes size while they are open:
// - an inline <svg> is drawn by Zotero 10's engine (Firefox 140; its source read on 2027-01-01) as a picture cut in tiles; when its data goes, the list of its
//   tiles stays (gfx/wr/webrender/src/prim_store/image.rs, `None`), and the next drawing stops Zotero ("index out of bounds");
// - a picture closed the menu by itself (modules/cites-list.ts wvCitesColumn).
// Guard, against the file Zotero ships: test/refs-card-abstract.spec.js.

import { wvHtmlEl } from "./dom";

/** The three lines, in px from the frame's inside: left, top, width. */
const LINES: ReadonlyArray<readonly [number, number, number]> = [[1, 2, 4], [1, 5, 12], [1, 7, 10]];

/** Put the Abstract's icon before what is in `head`. */
export function wvAbstractIcon(head: Element): void {
    const doc = head.ownerDocument, ic = wvHtmlEl(doc, "span", "wv-refs-head-icon") as HTMLElement;
    ic.setAttribute("aria-hidden", "true");
    // The reader's page has none of Zotero's accents: light's.
    ic.style.cssText = "flex: none; box-sizing: border-box; position: relative; width: 16px; height: 12px; margin-block: 2px; border: 1px solid; color: var(--accent-azure, #66adff);";
    for (const [left, top, width] of LINES) {
        const line = wvHtmlEl(doc, "span", undefined, undefined, ic) as HTMLElement;
        line.style.cssText = "position: absolute; left: " + left + "px; top: " + top + "px; width: " + width + "px; border-top: 1px solid;";
    }
    head.prepend(ic);
}
