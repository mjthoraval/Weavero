// The sideways half of a landing in a PDF (modules/reader-land.ts): how far across to scroll for a place to be in the
// window. Until 2026-12-27 a landing set the height alone: with Horizontal Scrolling (pages side by side), or zoomed in on
// a page with two columns, the view stayed where it was. Pure; pixels of the scrolled document, `x` from its left.

export interface WvSpan { x: number; w: number }

/** Is `it` in the window across: the middle of a point, half of what can be shown of a box? */
export function wvSeenAcross(win: WvSpan, it: WvSpan): boolean {
    if (!(it.w > 0)) return it.x >= win.x && it.x <= win.x + win.w;
    return Math.min(it.x + it.w, win.x + win.w) - Math.max(it.x, win.x) >= Math.min(it.w, win.w) / 2;
}

/** The scroll across that shows `place` (null: only the page is known), or null to leave the view as it is: whatever is in
 *  the window already stays where it is. A page that fits is shown whole, in the middle; on a wider one the place is in the
 *  middle, or begins at the left when it is wider than the window, never past the page's sides. */
export function wvLandAcross(win: WvSpan, page: WvSpan, place: WvSpan | null): number | null {
    const it = place || page;
    if (![win.x, win.w, page.x, page.w, it.x, it.w].every(Number.isFinite) || win.w <= 0) return null;
    if (wvSeenAcross(win, it)) return null;
    if (page.w <= win.w) return page.x - (win.w - page.w) / 2;
    const at = it.w <= win.w ? it.x - (win.w - it.w) / 2 : it.x;
    return Math.max(page.x, Math.min(at, page.x + page.w - win.w));
}
