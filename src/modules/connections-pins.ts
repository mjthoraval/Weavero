// Module: what stays in view while a whole list is open in the one section Connections (connections.ts): its line, and the
// search and headings under it.

import { wvShFit } from "../lib/section-head";
import { WV_PL_LOCKED } from "./pane-lock";

/** The line of `box` back in view, at the edge its pane's rows pass under, when it is above it: the list under it got
 *  shorter while it was read. */
export function connHold(box: Element): void {
    const outer = (box.parentElement as Element).closest("collapsible-section") as Element, win = box.ownerDocument.defaultView!;
    const pane = outer.closest("." + WV_PL_LOCKED), scroller = pane ? outer.querySelector(":scope > :not(.head)") : box.closest(".zotero-view-item");
    const head = outer.querySelector(":scope > .head");
    if (!scroller || !head) return;
    const cs = win.getComputedStyle(head);
    const edge = scroller.getBoundingClientRect().top + (!pane && cs.position === "sticky" ? (parseFloat(cs.top) || 0) + head.getBoundingClientRect().height : 0);
    const over = box.getBoundingClientRect().top - edge;
    if (over < -0.5) scroller.scrollTop += over;
}

/** What stays in view over an open list: the heights of its line and of its search, for what is pinned under them; and the
 *  list from its first row (connHold) when what is searched for in it changed. Returns the way out. */
export function connPins(box: HTMLElement, under: HTMLElement): () => void {
    const line = box.querySelector(".wv-conn-line") as HTMLElement, RO = under.ownerDocument.defaultView!.ResizeObserver;
    let bar: Element | null = null, asked = 0;
    const px = (el: Element | null): string => (el ? Math.round(el.getBoundingClientRect().height * 10) / 10 : 0) + "px";
    const ro = new RO(() => {
        if (!under.isConnected) return;
        const now = under.querySelector(":scope > .wv-lf-bar");
        if (now !== bar) { if (bar) ro.unobserve(bar); bar = now; if (now) ro.observe(now); }
        under.style.setProperty("--wv-conn-own", px(line));
        under.style.setProperty("--wv-conn-find", px(bar));
        // The links' lines have no head of lib/section-head.ts to do it.
        wvShFit(under);
        // The search redraws the rows a moment after the last key (list-filter.ts); a list that grows by itself moves nothing.
        if (Date.now() - asked < 1500) connHold(box);
    });
    const onInput = (): void => { asked = Date.now(); };
    under.addEventListener("input", onInput);
    ro.observe(line);
    ro.observe(under);
    return () => { ro.disconnect(); under.removeEventListener("input", onInput); };
}
