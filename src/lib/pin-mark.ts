// WV-TEMP-134569's anchor (modules/pane.ts _wvFixPinAnchor): did the LAYOUT push the item pane's scroller back (a clamp), or
// did the user scroll up? Both leave scrollTop under its last place and exactly at the range's end (MJT 2026-12-27, "I cannot
// scroll up anymore while pinned"): Zotero lowers its spacer to the view's bottom at each scroll (itemDetails.js
// _handleContainerScroll), but for a floor measured when the section was pinned, too low once what stands above has grown or
// another item is shown. What tells them apart is that spacer: a scroll up lowers it, a layout never does.

// A section ASKED FOR by its button in the side navigation is held as a pinned one is (`asked`: the item it was asked for), until the
// user scrolls, another item is shown or another section is asked for: in the tab of a PDF just opened, Connections, filled above it,
// pushed it 238 or 259 px down (20 openings of 20, 2026-12-31). Its scroll is a smooth one, which any move would end: it is put right
// after it. Zotero's floor is the pinned section's, and left alone: its cut of the spacer is undone here instead (wvPinKeep), before any
// layout. Locked at the edge of the pane, it is out of the flow: let go for good, not taken back once unlocked.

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

/** The same for a section asked for, not pinned: no floor of Zotero's stands for it, so the spacer its scroll handler has just cut
 *  goes back to `need`. Called before anything reads the layout: the cut, laid out once, has already moved the view. */
export function wvPinKeep(det: { _minScrollHeight: number }, S: { armed: boolean; asked: unknown; need: number }, item: unknown): void {
    if (S.armed && S.asked && S.asked === item && det._minScrollHeight && det._minScrollHeight < S.need) det._minScrollHeight = S.need;
}

/** By how much the section asked for, `top` px off its place, is moved while Zotero's own call is still open (it draws what is in
 *  sight after its scroll, which can take long). Never before the smooth scroll is `away` 0 px from where it goes: asked again at
 *  each frame. Zotero's own word for its end (`_disableScrollHandler`) comes several still frames later: 21 px off were seen for
 *  131 to 289 ms, 4 openings of 20 (2026-12-31). Never after the user's hand on the pane. */
export function wvPinLate(det: { _disableScrollHandler?: boolean }, S: { late: number; inputAt: number; busySince: number; settle: (entries: unknown[]) => void },
    win: { requestAnimationFrame: (f: () => void) => number }, top: number, away: number): number {
    if (det._disableScrollHandler && Math.abs(away) > 1) {
        if (!S.late) S.late = win.requestAnimationFrame(() => { S.late = 0; S.settle([]); });
        return 0;
    }
    return S.inputAt < S.busySince ? Math.round(top) : 0;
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
