// A section of the item pane while that pane is closed (cifix141, 2026-12-24).
//
// Zotero leaves a closed pane its height and takes its width: the sections stand there with no width, and Zotero can
// still call their async part (itemDetails.js _handleIntersection asks the observer alone, not whether the pane is
// open). GitHub's test machines showed it: Why Relevant scored an item nobody saw. So a section that asks something
// online or works for long looks here first, and does its work when the pane is opened: Zotero calls the async part
// once for an item (itemPaneCustomSection.js _alreadyRendered), it would not call again.
// Citing Papers asks for more, the section in view: cited-by.ts _wvCbSecInView.

import { winOf } from "./dom";

const waits: WeakMap<Element, { go: () => void; stop: () => void }> = new WeakMap();

const sectionOf = (body: Element): Element | null => body.closest("collapsible-section");

/** Is the pane that holds the section of `body` closed, or its tab not shown? */
export function wvPaneClosed(body: Element): boolean {
    const sec = sectionOf(body);
    return !!sec && sec.isConnected && !sec.getBoundingClientRect().width;
}

/** `go` once the pane that holds `body` is open; a second call takes the place of the first. */
export function wvPaneOnceOpen(body: Element, go: () => void): void {
    const had = waits.get(body);
    if (had) { had.go = go; return; }
    const sec = sectionOf(body), win = winOf(body) as (Window & { ResizeObserver?: typeof ResizeObserver }) | null;
    if (!sec || !win || !win.ResizeObserver) return;
    const ob = new win.ResizeObserver(() => {
        if (wvPaneClosed(body)) return;
        const w = waits.get(body);
        wvPaneForget(body);
        try { if (w && body.isConnected) w.go(); } catch (e) { Zotero.debug("[Weavero] pane opened err: " + (e as Error).message); }
    });
    waits.set(body, { go, stop: () => ob.disconnect() });
    ob.observe(sec);
}

/** No longer waiting for the pane of `body` (the section destroyed). */
export function wvPaneForget(body: Element): void {
    const w = waits.get(body);
    if (!w) return;
    waits.delete(body);
    w.stop();
}
