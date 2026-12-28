// Where the item pane stands while a list in it gets shorter: the room Zotero gives a pane (moved here from refs.ts,
// connless143), and a list's head kept at its place on the screen (MJT 2026-12-25 23:11, "I want to get another less button
// from here, so that I do not need to go to the bottom of the list to shrink it back after pressing more").

type Details = Element & { _paneParent?: Element | null; _minScrollHeight?: unknown };

/** Keep the item pane where it is while what is in it gets shorter. Zotero's
 *  own spacer (itemPaneContainerBase.mjs `_minScrollHeight`, the scroller's
 *  `--min-scroll-height`) holds the range down to the view's bottom; Zotero's scroll
 *  handler (itemDetails.js _handleContainerScroll) gives the room back as the view
 *  moves up. Without it, a pane scrolled to its end by hand (no pinned section, so no
 *  spacer) clamped, and the view jumped by what the filter took away (MJT
 *  2026-11-20, "A click on the filter makes the items pane scroll down"). `more`: room for a
 *  scroll of that many px further down, right after. */
export function wvHoldPaneScroll(el: Element | null | undefined, more = 0): void {
    try {
        const det = el && el.closest ? el.closest("item-details") as Details | null : null;
        const pp = det && det._paneParent;
        if (!det || !pp || !pp.clientHeight || typeof det._minScrollHeight !== "number") return;
        const need = pp.scrollTop + pp.clientHeight + Math.max(0, more);
        if (det._minScrollHeight < need) det._minScrollHeight = need;
    } catch (e) { Zotero.logError(e as Error); }
}

const topOf = (el: Element): number => el.getBoundingClientRect().top;
const scrolls = (el: Element | null): boolean => {
    const win = el && el.ownerDocument.defaultView;
    return !!el && !!win && /auto|scroll/.test(win.getComputedStyle(el).overflowY);
};

/** The list of `head` -- a section's, or a line's of Connections -- is about to get shorter: called now, and what it returns
 *  once that is done, with the head drawn in its place if it was drawn again. The head is then where it was on the screen
 *  (pinned, at the edge it was pinned to), its list from the first row. */
export function wvHoldHead(head: Element): (now?: Element | null) => void {
    const sec = head.parentElement, own = sec && sec.querySelector(":scope > :not(.head)");
    // A section locked in the pane: its head is outside what scrolls.
    if (own && scrolls(own)) return () => { own.scrollTop = 0; };
    let sc: Element | null = sec;
    while (sc && !scrolls(sc)) sc = sc.parentElement;
    if (!sc) return () => {};
    const pane = sc, cs = head.ownerDocument.defaultView!.getComputedStyle(head);
    const was = Math.max(topOf(head), topOf(pane) + (cs.position === "sticky" ? parseFloat(cs.top) || 0 : 0));
    if (pane.matches(".zotero-view-item")) wvHoldPaneScroll(head);
    else roomIn(pane);
    return (now = head) => {
        const box = now && now.parentElement;
        if (!now || !box) return;
        // Its place in the rows first (pinned, it says nothing of it), then the px between that place's top and its own.
        for (const el of [box, now]) { const d = topOf(el) - was; if (Math.abs(d) >= 0.5) pane.scrollTop += d; }
    };
}

/** Zotero's spacer, for a locked section's own scroller: what it holds stays as high as the view needs, less as it scrolls up. */
function roomIn(pane: Element): void {
    const host = pane.lastElementChild as HTMLElement | null;
    if (!host || !pane.scrollTop) return;
    let need = Infinity;
    const fit = (): void => {
        const now = pane.scrollTop + pane.clientHeight;
        if (now >= need) return;
        need = now;
        if (pane.scrollTop > 0) { host.style.minHeight = need - (topOf(host) - topOf(pane) + pane.scrollTop) + "px"; return; }
        host.style.minHeight = "";
        pane.removeEventListener("scroll", fit);
    };
    fit();
    pane.addEventListener("scroll", fit, { passive: true });
}

/** The keyboard goes to `row`, in full sight: focus() leaves a row that is partly behind a pinned head, or cut by the pane's
 *  edge, where it stands; "nearest" brings it out, by the row's scroll margins. */
export function wvFocusRow(row: HTMLElement): void {
    row.focus();
    row.scrollIntoView({ block: "nearest" });
}

// ---- what is being done in a section Zotero builds anew

/** The section elements the bodies are in, and what was left at each when its content went: by kind, for one item. */
const homes = new WeakMap<Element, Element>();
const left = new WeakMap<Element, Map<string, { item: number | string; what: unknown }>>();

/** What wvSecLeave left for `item`, given once: asked when a section's `body` has no state of its own yet. */
export function wvSecTake<T>(body: Element, kind: string, item: number | string): T | null {
    const home = body.closest("item-pane-custom-section");
    if (!home) return null;
    homes.set(body, home);
    const all = left.get(home), was = all && all.get(kind);
    if (!all || !was) return null;
    all.delete(kind);
    return was.item === item ? was.what as T : null;
}

/** From a section's destroy hook: `what` goes on in the body that comes next, when Zotero builds the section anew. It does so
 *  for every section when their order changes (one moved, or one registered that has a saved place: "Rank by Relevance", another
 *  plugin), and until 1.4.0-sectkeep145 the search being typed was lost with the old body (2026-12-26). The section's
 *  element is then the same, emptied before the hook is called (base.js disconnectedCallback); one that still has its content
 *  closes a list of its own (Connections' Show Less), and nothing is kept. No DOM node in `what`. */
export function wvSecLeave(body: Element, kind: string, item: number | string, what: unknown): void {
    const home = homes.get(body);
    if (!home || home.firstElementChild) return;
    let all = left.get(home);
    if (!all) left.set(home, all = new Map());
    all.set(kind, { item, what });
}
