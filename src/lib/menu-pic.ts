// The small icons of List all Tabs, in the main window and in a reader window: each a picture file (<img>), as the funnel beside them,
// in the colour of the words around it. Never an inline <svg> in a menu that is closed and opened again: lib/box-icon.ts says why.
// Guard: test/tabs-menu-icons.spec.js.

import { wvHtmlEl } from "./dom";

/** A drawing of `box` x `box` units as an address; what it fills with "context-fill" takes the colour of the words (wvMenuPic). */
export function wvMenuPicUri(box: number, body: string): string {
    return "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${box}" height="${box}" viewBox="0 0 ${box} ${box}">${body}</svg>`);
}

/** The arrow beside the funnel, 8 px. */
export const WV_PIC_ARROW = wvMenuPicUri(8, '<path fill="context-fill" d="M1 2.5h6L4 6z"/>');
/** The clear mark of the search field, 14 px: a grey disc, a white cross, as Zotero's searchfield-cancel.svg. */
export const WV_PIC_CLEAR = wvMenuPicUri(14, '<circle cx="7" cy="7" r="7" fill="#808080"/><path d="M4 4L10 10M10 4L4 10" stroke="#fff" stroke-width="1.5"/>');
/** The pin of a pinned tab's row, drawn on 16 units, shown at 12 px. */
export const WV_PIC_PIN = wvMenuPicUri(16, '<path fill="context-fill" d="M9.5 0v4l2 2v2H8.7L8 14.5 7.3 8H4.5V6l2-2V0h3z"/>');

/** The picture, `px` wide and high, put into `into`. Nothing to press, drag or read aloud: what holds it has the words. */
export function wvMenuPic(doc: Document, uri: string, px: number, into: Element, cls?: string): HTMLImageElement {
    const img = wvHtmlEl(doc, "img", cls) as HTMLImageElement;
    img.alt = "";
    img.draggable = false;
    img.style.cssText = `width: ${px}px; height: ${px}px; pointer-events: none;`;
    img.style.setProperty("-moz-context-properties", "fill, fill-opacity");
    img.style.fill = "currentColor";
    img.src = uri;
    into.appendChild(img);
    return img;
}
