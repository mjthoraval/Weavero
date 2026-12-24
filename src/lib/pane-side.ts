// Where the filter popup of a SIDE pane opens: beside the pane, outside it, level with its button (MJT
// 2026-12-16 22:04, on the reader's annotations funnel: "I actually like the reader format, on the right.
// So change back the filter in the collections pane to the right, so that it does not overlap with the pane
// itself"). Two kinds of popup, one rule:
//   XUL panels of the main window -- the collections funnel (coll-funnel.ts cfPlace) and the Bookmarks
//     funnel (bookmarks.ts _bmOpenLibChipPopup): wvPaneSide (pure, test/unit/pane-side.unit.ts), wvPaneSidePlace;
//   popups drawn in the reader's document -- its annotations and Bookmarks funnels: wvReaderSidePlace.

/** The gap between the pane's end edge and the popup, in CSS px: small enough to read as attached (MJT
 *  2026-12-11 05:45 refused a popup ~30 px away and lower). */
export const WV_PANE_GAP = 6;

type Edges = { left: number; right: number };

/** The popup's `position` on its button, and how far past the button's end edge it starts. `end_before`
 *  (its top on the button's top, its start edge on the button's end edge) moved by `shift` to the pane's
 *  end edge + the gap; `after_end` (under the button, the end edges aligned, no shift) when the window has no
 *  room for `width` there. Edges in the window's CSS px; right to left, the end is the left edge. */
export function wvPaneSide(btn: Edges, pane: Edges, inner: number, rtl: boolean, width: number): { position: "end_before" | "after_end"; shift: number } {
    const room = (rtl ? pane.left : inner - pane.right) - WV_PANE_GAP;
    if (room < width) return { position: "after_end", shift: 0 };
    return { position: "end_before", shift: (rtl ? btn.left - pane.left : pane.right - btn.right) + WV_PANE_GAP };
}

/** Places a XUL panel by that rule and returns the `position` to open it with. The shift rides on the
 *  panel's margin, over the margin it has without it (its shadow's room): Gecko adds a popup's margins to
 *  its anchor point, also for a panel its menu button opens by itself, which takes no offset. `keep`: the
 *  position already chosen (at popupshowing Gecko has read it), only the margin follows. */
export function wvPaneSidePlace(win: Window, btn: Element, pane: Element | null, panel: Element & ElementCSSInlineStyle, width: number, keep?: string | null): string {
    const st = panel.style;
    for (const m of ["margin-left", "margin-right", "margin-top"]) st.removeProperty(m);
    const rtl = win.getComputedStyle(btn).direction === "rtl";
    const at = wvPaneSide(btn.getBoundingClientRect(), (pane || btn).getBoundingClientRect(), win.innerWidth, rtl, keep === "end_before" ? 0 : width);
    const position = keep || at.position;
    if (position === "end_before") {
        const cs = win.getComputedStyle(panel);
        if (rtl) st.marginRight = ((parseFloat(cs.marginRight) || 0) + at.shift) + "px";
        else st.marginLeft = ((parseFloat(cs.marginLeft) || 0) + at.shift) + "px";
    }
    return position;
}

/** Places a popup of the reader's document (absolute or fixed, already laid out) beside the sidebar whose
 *  end edge is `edge`, its top on the button's; slid back inside the window when it would leave it. */
export function wvReaderSidePlace(idoc: Document, btn: Element, popup: HTMLElement, edge: number): void {
    const root = idoc.documentElement;
    const vw = (root && root.clientWidth) || 9999, vh = (root && root.clientHeight) || 9999;
    const w = popup.offsetWidth || 240, h = popup.offsetHeight || 120;
    let left = edge + WV_PANE_GAP, top = btn.getBoundingClientRect().top;
    if (left + w > vw - 6) left = Math.max(6, vw - w - 6);
    if (top + h > vh - 6) top = Math.max(6, vh - h - 6);
    popup.style.left = Math.round(left) + "px";
    popup.style.top = Math.round(top) + "px";
}
