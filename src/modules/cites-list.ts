// The places where a paper cites a reference, as a list that scrolls (MJT 2026-12-26 23:01, "I would prefer a scroll bar instead of
// the 4 more"): the column beside a reference's card, the "Cited on pp." line of a menu without a card (refs.ts _wvRefsCardCites,
// _wvRefsMenuCites) and the "Cited on" list of a row's right-click menu (_wvRefsCitesPlaces). Every place is an entry of the menu
// from the start, so Up / Down and a screen reader reach each; the wheel scrolls the list alone. The picture of the place pointed at
// (cite-preview.ts) goes while the list scrolls, and comes back for the line the pointer is on once it stands still.

import { wvHtmlEl, winOf } from "../lib/dom";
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
.wv-cites-bar { display: none; }
@media not (-moz-overlay-scrollbars) {
  menugroup.wv-refs-cites-list.wv-cites-long, menugroup.wv-cites-places.wv-cites-long { padding-inline-end: 0; }
}
@media (-moz-overlay-scrollbars) {
  .wv-cites-bar:not([hidden]) { display: block; position: absolute; inset-inline-end: 1px; width: 6px; border-radius: 3px;
    background: var(--color-scrollbar, GrayText); pointer-events: none; }
}
`;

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
