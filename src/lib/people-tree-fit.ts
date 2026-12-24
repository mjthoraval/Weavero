// Where the family tree stands in its view when a person is centred (modules/people-lineage.ts _wvLtCentre). Pure.
//
// In a view high enough, as ever: the whole tree centred when it fits at the zoom it has, else the person's card in
// the middle. In a low one -- the bottom pane of a researcher's page (treefit140; the Weavero master, 2026-12-22 15:03,
// on MJT's screen: the person cut at the top, their trainees cut at the bottom, no mentor in sight) -- the row above
// and the row below count too: the zoom goes down until the card and both rows fit, never under WV_LT_FIT_MIN, where
// the names can still be read; and where that is not enough, the card stays whole and the rows show what they can.

/** The lowest zoom the placing itself goes to (the user's own zoom goes further). A card's name, 12 px, is then 7.2 px:
 *  looked at on pictures, still read; and the 270-px pane of that day holds the three rows whole (0.62). */
export const WV_LT_FIT_MIN = 0.6;
/** Kept free at the view's top and bottom, px on screen. */
const EDGE = 6;

export interface WvLtFitIn {
    /** The view, px. */
    vw: number;
    vh: number;
    /** The canvas at zoom 1. */
    cw: number;
    ch: number;
    /** The person's card on it: left, top, width, height. Null: not drawn, the canvas's middle stands for it. */
    card: { x: number; y: number; w: number; h: number } | null;
    /** How far the row above it (mentors) and the row below it (trainees) reach past the card, the gap in it; 0 without one. */
    above: number;
    below: number;
    /** The zoom the user has. */
    scale: number;
    /** That zoom is the user's word for this person: as it is, however low the view. */
    keep?: boolean;
}

export function wvLtFitPlace(i: WvLtFitIn): { scale: number; tx: number; ty: number } {
    const c = i.card || { x: i.cw / 2, y: i.ch / 2, w: 0, h: 0 };
    const top = c.y - i.above, bottom = c.y + c.h + i.below, mid = c.y + c.h / 2;
    // As ever: the whole tree fits, or the rows do with the card in the middle.
    const high = (s: number) => i.ch * s <= i.vh || Math.max(mid - top, bottom - mid) * s <= i.vh / 2;
    let s = i.scale;
    // Low: where not even a zoom of 1 shows them. A larger zoom the user took in a high view is theirs.
    const low = !i.keep && !high(Math.min(1, s));
    if (low) s = Math.min(s, Math.max(WV_LT_FIT_MIN, (i.vh - 2 * EDGE) / (bottom - top)));
    const tx = i.cw * s <= i.vw ? (i.vw - i.cw * s) / 2 : i.vw / 2 - (c.x + c.w / 2) * s;
    if (i.ch * s <= i.vh) return { scale: s, tx, ty: (i.vh - i.ch * s) / 2 };
    if (!low || high(s)) return { scale: s, tx, ty: i.vh / 2 - mid * s };
    // The card and its rows in the middle, then moved until the card is whole.
    let ty = i.vh / 2 - ((top + bottom) / 2) * s;
    const free = Math.min(EDGE, (i.vh - c.h * s) / 2);
    ty = Math.max(ty, free - c.y * s);
    ty = Math.min(ty, i.vh - free - (c.y + c.h) * s);
    return { scale: s, tx, ty };
}

type WvLtBox = { x: number; y: number; w: number; h: number };

/** That place moved, no more than needed, so that the person in the middle (`a`) and the one the tree has just left (`b`)
 *  are both whole (ltpane140; the Weavero master, 2026-12-22 18:56). Where the zoom has no room for the two: as it was. */
export function wvLtFitBoth(p: { scale: number; tx: number; ty: number }, vw: number, vh: number, a: WvLtBox, b: WvLtBox): { scale: number; tx: number; ty: number } {
    const s = p.scale;
    const axis = (t: number, v: number, lo: number, hi: number): number | null => ((hi - lo) * s > v - 2 * EDGE ? null : Math.min(Math.max(t, EDGE - lo * s), v - EDGE - hi * s));
    const tx = axis(p.tx, vw, Math.min(a.x, b.x), Math.max(a.x + a.w, b.x + b.w));
    const ty = axis(p.ty, vh, Math.min(a.y, b.y), Math.max(a.y + a.h, b.y + b.h));
    return tx === null || ty === null ? p : { scale: s, tx, ty };
}
