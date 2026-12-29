// The places where a paper cites a reference, as a list that scrolls (MJT 2026-12-26 23:01, "I would prefer a scroll bar instead of
// the 4 more"): the column beside a reference's card, the "Cited on pp." line of a menu without a card (refs.ts _wvRefsCardCites,
// _wvRefsMenuCites) and the "Cited on" list of a row's right-click menu (_wvRefsCitesPlaces). Every place is an entry of the menu
// from the start, so Up / Down and a screen reader reach each; the wheel scrolls the list alone. The picture of the place pointed at
// (cite-preview.ts) goes while the list scrolls, and comes back for the line the pointer is on once it stands still.
// The column itself is built here too (wvCitesColumn): beside a card, or alone in its menu for the places where the text
// names a figure, a table or an equation (refs.ts _wvRefsPlacesMenu, outline-marks.ts).

import { wvHtmlEl, winOf } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { wvMenuItem } from "../lib/menu";
import { wvRefCitesLines } from "../lib/ref-cites";
import type { WvRefCite } from "../lib/ref-cites";
import { wvSvgEl } from "../lib/svg";
import { wvTimeout, wvClearTimeout } from "../lib/timers";

/** Lines in sight before the list scrolls: in the card's column (as tall as its six places and "N more…" were), in the line, and
 *  in the right-click menu, whose entries hold a sentence. */
const COLUMN = 7, ROWS = 3, PLACES = 12;
/** The list stands still when it has not scrolled for this long. */
const STILL_MS = 120;
/** The least length of the drawn bar (px). */
const BAR_MIN = 18;

/** Zotero's own scroll bar and its colours (scss/elements/_itemDetails.scss). Where the system hides an idle scroll bar
 *  (`-moz-overlay-scrollbars`: Windows 11, macOS and GNOME unless told otherwise), one is drawn in its place, always seen. */
export const WV_CITES_CSS = `
.wv-cites-list { position: relative; box-sizing: border-box; overflow: hidden auto; overscroll-behavior: contain; min-height: 0;
  scrollbar-width: thin; scrollbar-color: var(--color-scrollbar) var(--color-scrollbar-background); }
menugroup.wv-refs-cites-list { display: flex; flex-direction: column; align-items: stretch; flex: none; margin-inline-end: -8px; padding-inline-end: 8px; }
menugroup.wv-refs-cites-list.wv-cites-long { flex: 1 1 calc(${COLUMN} * (1lh + 2px)); }
menugroup.wv-refs-cites-row.wv-cites-list { max-height: calc(${ROWS} * (1lh + 4px) + 4px); }
menugroup.wv-cites-places { display: flex; flex-direction: column; align-items: stretch; }
menugroup.wv-cites-places.wv-cites-long { max-height: calc(${PLACES} * (1lh + 8px)); padding-inline-end: 8px; }
.wv-cites-list > menuitem { flex: none; }
/* The column alone in its menu, no card before it: the whole of it, no pane line. */
#wv-refs-menu > menugroup.wv-refs-top > menugroup.wv-refs-cites-col:first-child { flex: 1 1 auto; max-width: none; border-inline-start: none; }
/* The place one came from. */
.wv-cites-list > menuitem[data-wv-came] { font-weight: 600; }
.wv-cites-bar { display: none; }
@media not (-moz-overlay-scrollbars) {
  menugroup.wv-refs-cites-list.wv-cites-long, menugroup.wv-cites-places.wv-cites-long { padding-inline-end: 0; }
}
@media (-moz-overlay-scrollbars) {
  .wv-cites-bar:not([hidden]) { display: block; position: absolute; inset-inline-end: 1px; width: 6px; border-radius: 3px;
    background: var(--color-scrollbar, GrayText); pointer-events: none; }
}
`;

/** The column's header: Zotero's own 16-px cite drawing (chrome/skin/default/zotero/16/universal/
 *  cite.svg in zotero/zotero; its 20-px twin is Settings' Cite pane icon, xpcom/preferencePanes.js
 *  `chrome://zotero/skin/20/universal/cite.svg`), its path verbatim, drawn inline and filled with
 *  `currentColor` (the file's `context-fill`). Inline, not the file: see wvCitesColumn. The guard
 *  (test/refs-cites.spec.js) compares it with the file Zotero ships. */
const CITE_ICON_PATH = "M5 4V2H4L4.5 0.5H3.5L3 2V4H5ZM0 2V4H2V2H1L1.5 0.5H0.5L0 2ZM14 9H2V8H14V9ZM14 6H2V7H14V6ZM9 10H2V11H9V10ZM13 12H11V14H12L11.5 15.5H12.5L13 14V12ZM16 12H14V14H15L14.5 15.5H15.5L16 14V12Z";

type XulDoc = Document & { createXULElement(name: string): Element };
/** The column's words; `came`: the place the user came from, and its tooltip. */
export interface WvCitesWords { head: string; tip: string; came?: { index: number; tip: string } }
/** The column of the places `cites`: its head, Zotero's cite icon and `words.head` ("Cited on · 7"), `words.tip` its tooltip
 *  and its name; one menu entry per place, "p. 790", "p. 790 (2)" for the next one on that page. `go`: a place chosen, by its
 *  index. `placeOf`: each entry's (refs.ts _wvRefsCitesWire). */
export function wvCitesColumn(doc: XulDoc, cites: WvRefCite[], words: WvCitesWords, go: (index: number, e: Event) => unknown): { col: Element; list: Element; placeOf: Map<EventTarget, number> } {
    const col = doc.createXULElement("menugroup");
    col.classList.add("wv-refs-cites-col");
    col.setAttribute("aria-label", words.tip);
    const head = wvHtmlEl(doc, "div", "wv-refs-cites-head", undefined, col);
    head.setAttribute("title", words.tip);
    // Its icon is Zotero's cite drawing INLINE (CITE_ICON_PATH), never the file as a picture:
    // with a picture in it -- an html:img, or the same file as a CSS background, as Zotero's
    // section heads draw theirs (_collapsibleSection.scss `.title::before`) -- the menu opened
    // by a click with the pointer away from the mark closed again at once ('deactivate'
    // 30-40 ms after the open): on an X display without a window manager (CI's xvfb) with
    // either, under Openbox with the img. Inline it stayed open, without a window manager
    // 3 of 3 and under Openbox 2 of 2; with no icon at all, 3 of 3 (runs c1x13-c1x20,
    // 2026-12-08). Guards: test/refs.spec.js "card: ..." (fails with a picture there),
    // test/refs-cites.spec.js (the drawing is Zotero's file's, no picture in the header).
    const ic = wvSvgEl(doc, "svg", { width: 16, height: 16, viewBox: "0 0 16 16", class: "wv-refs-cites-icon", "aria-hidden": "true" }, head);
    ic.style.stroke = "none";
    wvSvgEl(doc, "path", { "fill-rule": "evenodd", "clip-rule": "evenodd", fill: "currentColor", d: CITE_ICON_PATH }, ic);
    wvHtmlEl(doc, "span", "wv-refs-cites-title", words.head, head);
    const list = doc.createXULElement("menugroup");
    list.classList.add("wv-refs-cites-list");
    list.setAttribute("aria-label", words.tip);
    const placeOf = new Map<EventTarget, number>();
    for (const ln of wvRefCitesLines(cites)) {
        const c = cites[ln.index];
        const back = words.came && words.came.index === ln.index ? words.came : null;
        const mi = wvMenuItem(doc, {
            label: (back ? "\u21a9 " : "") + wvStr("weavero-refs-cites-col-place", { page: ln.label, n: ln.nth }, null),
            attrs: { "data-wv-refs-act": "cited-at", "data-wv-refs-page": String(c.page), "data-wv-refs-place": String(ln.index) },
            onCommand: (e: Event) => go(ln.index, e),
        }, list) as Element;
        mi.setAttribute("tooltiptext", back ? back.tip : wvStr("weavero-refs-cited-page", { page: String(c.label) }, null));
        if (back) mi.setAttribute("data-wv-came", "true");
        placeOf.set(mi, ln.index);
    }
    col.appendChild(list);
    return { col, list, placeOf };
}

type Pop = Element & { state?: string };
interface CitesActs {
    /** The list scrolls: no place is pointed at. */
    leave(): void;
    /** It stands still with the pointer on `line`. */
    over(line: Element): void;
    /** The lines in sight now. */
    seen(lines: Element[]): void;
}

const linesOf = (list: Element): Element[] => Array.from(list.children).filter((c) => c.localName === "menuitem");

/** The lines of `list` in sight, a part of one counting too. */
export function wvCitesSeen(list: Element): Element[] {
    const box = list.getBoundingClientRect();
    return linesOf(list).filter((l) => { const r = l.getBoundingClientRect(); return r.bottom > box.top + 1 && r.top < box.bottom - 1; });
}

/** `list`, an element of the open menu `pop` holding its lines, scrolls when they are more than its room. */
export function wvCitesScroll(list: HTMLElement, pop: Pop, act: CitesActs): void {
    list.classList.add("wv-cites-list");
    list.classList.toggle("wv-cites-long", linesOf(list).length > (list.classList.contains("wv-cites-places") ? PLACES : COLUMN));
    const bar = wvHtmlEl(list.ownerDocument, "div", "wv-cites-bar", undefined, list) as HTMLElement;
    bar.setAttribute("aria-hidden", "true");
    let keyed = false, timer: unknown = null;
    const draw = (): void => {
        const all = list.scrollHeight, room = list.clientHeight;
        bar.hidden = all <= room + 1;
        if (bar.hidden) return;
        const size = Math.max(BAR_MIN, room * room / all), at = (room - size) * list.scrollTop / (all - room);
        bar.style.height = Math.round(size) + "px";
        bar.style.top = Math.round(list.scrollTop + at) + "px";
    };
    const still = (): void => {
        timer = null;
        if (pop.state !== "open" || !list.isConnected) return;
        const seen = wvCitesSeen(list);
        act.seen(seen);
        const on = keyed ? null : seen.find((l) => l.matches(":hover"));
        if (on) act.over(on);
    };
    // The keys' line is brought into sight; the pointer's is where it is, and moving it would put another one under the pointer.
    list.addEventListener("DOMMenuItemActive", (e) => {
        const l = e.target as HTMLElement;
        if (l.parentNode !== list) return;
        keyed = !l.matches(":hover");
        if (!keyed) return;
        const box = list.getBoundingClientRect(), r = l.getBoundingClientRect();
        if (r.top < box.top) list.scrollTop -= Math.ceil(box.top - r.top);
        else if (r.bottom > box.top + list.clientHeight) list.scrollTop += Math.ceil(r.bottom - box.top - list.clientHeight);
    });
    for (const type of ["wheel", "mousedown"]) list.addEventListener(type, () => { keyed = false; }, { capture: true, passive: true });
    list.addEventListener("scroll", () => {
        draw();
        if (!keyed) act.leave();
        wvClearTimeout(timer);
        timer = wvTimeout(still, STILL_MS);
    });
    // Its size is known once it is laid out, and changes with the card's (its abstract opened).
    const win = winOf(list) as (Window & typeof globalThis) | null;
    if (win) new win.ResizeObserver(draw).observe(list);
}
