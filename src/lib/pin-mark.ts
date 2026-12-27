// WV-TEMP-134569's anchor (modules/pane.ts _wvFixPinAnchor): did the LAYOUT push the item pane's scroller back (a clamp), or
// did the user scroll up? Both leave scrollTop under its last place and exactly at the range's end (MJT 2026-12-27, "I cannot
// scroll up anymore while pinned"): Zotero lowers its spacer to the view's bottom at each scroll (itemDetails.js
// _handleContainerScroll), but for a floor measured when the section was pinned, too low once what stands above has grown or
// another item is shown. What tells them apart is that spacer: a scroll up lowers it, a layout never does.

/** Where the scroller is: its scrollTop, its height, Zotero's spacer (`_minScrollHeight`). */
export type PinMark = { st: number; h: number; min: number };

/** Under the mark `was` by a clamp of the layout, the range ending at `end` now (scrollHeight - clientHeight, both rounded: with the
 *  spacer in use the end is read from it, to the sub-pixel -- else a step of 2 px could pass for a clamp). The spacer may be
 *  lower than at the mark, not lower than the view's bottom there; with a taller scroller, by a rounding (1.5 px). */
export function wvPinClamped(now: PinMark, end: number, was: PinMark): boolean {
    if (!(now.st < was.st - 1 && now.st >= Math.max(end, now.min - now.h) - 1)) return false;
    return now.min >= was.min - 0.01 || was.st + was.h - now.min <= (now.h > was.h + 0.5 ? 1.5 : 0.01);
}

/** Zotero's spacer and the floor under it (`_pinnedPaneMinScrollHeight`, measured once, when the section was pinned) at `need`,
 *  what the pinned section needs now. Under a floor too low, each scroll event cuts the spacer to scrollTop + clientHeight, and
 *  with a height rounded down (500.4 to 500) that pushes the view up by the fraction, a new scroll event, and so on: the section
 *  slid away by itself (review of 1.3.12, 2026-12-27). */
export function wvPinFit(det: { _minScrollHeight: number; _pinnedPaneMinScrollHeight: number }, need: number): void {
    det._pinnedPaneMinScrollHeight = need;
    if (det._minScrollHeight > need) det._minScrollHeight = need;
}

// A box out of the flow of the scroller `pp` is never what is held at its top edge (2026-11-28). The browser's own anchoring
// follows an out-of-flow box only when its containing block lies
// inside the scroller (Gecko ScrollAnchorContainer.cpp,
// FindAnchorInList: "If the out of flow frame is not a descendant
// of our scroll frame, then it must have a different containing
// block and cannot be an anchor node"): never a `position: fixed`
// one, an absolute one only under a positioned box of the pane. A
// XUL popup is `position: fixed` (xul.css), and Gecko lays it out
// only while it shows and keeps that box once it is closed
// (nsMenuPopupFrame::CanSkipLayout), where it opened: Zotero's
// author menu, in the Info section's popupset before the rows,
// right-clicked once, was taken for the box at the top edge and
// "held" while the rows moved by a wrapped line (17.3 px in a
// splitter drag; pin-anchor.spec.js red in every full run).
// Popups and their popupset go by tag, before any rect; the style
// is read where it already was (a zero-height out-of-flow box is
// still searched, as before).
export function wvPinOutOfFlow(c: Element & { offsetParent?: Element | null }, pos: string, pp: Element): boolean {
    if (pos === "fixed") return true;
    if (pos !== "absolute") return false;
    // Its containing block: the nearest positioned ancestor (offsetParent, on HTML and XUL elements alike); an element
    // without one (SVG) is kept, as before.
    const cb = c.offsetParent;
    return cb !== undefined && !(cb && pp.contains(cb));
}
