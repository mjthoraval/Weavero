/**
 * A hover that waits for the pointer to MOVE (MJT 2026-12-07, "Only on a real mouse move"): a hover card opens
 * after a real movement of the mouse over its element, never because the element appeared under a still cursor.
 *
 * Why `mouseenter` is not enough: after a layout change or a scroll, Gecko synthesizes a mouse move at the last
 * known pointer position (PresShell::SynthesizeMouseMove -> ProcessSynthMouseMoveEvent, a WidgetMouseEvent with
 * mReason eSynthesized). That synthesized move generates the boundary events -- `mouseover` / `mouseenter` on
 * whatever is now under the cursor (EventStateManager::GenerateMouseEnterExit) -- but is never itself dispatched
 * to the DOM as a `mousemove` (dom/events/MouseEvent.cpp: "Don't dispatch DOM events from synthesized mouse
 * events"). Read in the mozilla-central mirror (2026-11-07); Zotero 10 / 11 run Firefox 140 / 153 ESR. A
 * rebuilt row under a resting cursor therefore gets `mouseenter` without any `mousemove`; a real movement
 * always brings a `mousemove`. Seen on a reload: the Bookmarks pane's card opened again on the rebuilt row with
 * the mouse untouched (loadfx, zz-reload-hovercard.spec.js on Zotero 10).
 *
 * `wvOnRealHover(el, fn)`: `fn(event)` runs once per visit of `el`, at the first `mousemove` inside it; the visit
 * ends at `mouseleave`. The element's own `mouseleave` handling (cancel a timer, hide a card) is unchanged.
 * Listeners are plain ones on `el`, an element the caller builds and drops (a row, a chip): they go with it.
 */
const WV_HOVER_SEEN = new WeakSet<EventTarget>();

export function wvOnRealHover(el: Element, fn: (e: MouseEvent) => void): void {
    el.addEventListener("mousemove", (e: Event) => {
        if (WV_HOVER_SEEN.has(el)) return;
        WV_HOVER_SEEN.add(el);
        try { fn(e as MouseEvent); }
        catch (err) {}
    });
    el.addEventListener("mouseleave", () => { WV_HOVER_SEEN.delete(el); });
}
