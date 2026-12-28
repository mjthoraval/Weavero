// The map of the Connections window while its window gets another size: the places it has, multiplied. Nothing is found anew until the size
// stands still (MJT 2026-12-27: "The topics are slow to move when resizing the window. Also, they move around, so a dot at the top can
// suddenly go to the bottom"). Always from the map as it last stood, never from the step before: back at that size it is that map. Pure.

import { WV_CV_LEAST } from "./conn-view";

export interface WvCrSize { w: number; h: number }
/** A map at rest: its middle, half the width and height its dots use; `flat`: by the years, `top` px above the lanes kept as they are. */
export interface WvCrMap { hub: { x: number; y: number }; X: number; Y: number; flat: boolean; top: number }
/** The same at another size. `r`: what the dots are multiplied by. `at`: where a place goes; `out`: one in the band around the others, which
 *  stays as wide. */
export interface WvCrOther { hub: { x: number; y: number }; X: number; Y: number; r: number; at: (x: number, y: number, out?: boolean) => { x: number; y: number } }

/** By the years: what is left of the first year, right of the last and under the lanes does not change (conn-places.ts wvCpYearX, wvCpLanesSteps). */
const LEFT = 120, RIGHT = 14, FOOT = 34, HEAD = 8;
/** From the others' edge to the middle of the band (conn-apart.ts). */
const BAND = 20;

export function wvCrOther(S: WvCrMap, was: WvCrSize, now: WvCrSize): WvCrOther {
    const X = Math.max(WV_CV_LEAST, S.X + (now.w - was.w) / 2), Y = Math.max(WV_CV_LEAST, S.Y + (now.h - was.h) / 2), r = Math.min(1, Math.sqrt(now.w * now.h / Math.max(1, was.w * was.h)));
    if (S.flat) {
        const top = S.top + HEAD, u = Math.max(1, now.w - LEFT - RIGHT) / Math.max(1, was.w - LEFT - RIGHT), v = Math.max(1, now.h - FOOT - top) / Math.max(1, was.h - FOOT - top);
        const at = (x: number, y: number): { x: number; y: number } => ({ x: x <= LEFT ? x : LEFT + (x - LEFT) * u, y: y <= top ? y : top + (y - top) * v });
        return { X, Y, r, hub: at(S.hub.x, S.hub.y), at };
    }
    const hub = { x: S.hub.x + (now.w - was.w) / 2, y: S.hub.y + (now.h - was.h) / 2 };
    return { X, Y, r, hub, at: (x, y, out = false) => { const b = out ? BAND : 0; return { x: hub.x + (x - S.hub.x) * (X + b) / (S.X + b), y: hub.y + (y - S.hub.y) * (Y + b) / (S.Y + b) }; } };
}
/** A box whose middle goes to `m`, inside the map. */
export function wvCrInside(b: { w: number; h: number }, m: { x: number; y: number }, now: WvCrSize): { x: number; y: number; w: number; h: number } {
    const held = (v: number, wide: number, most: number): number => Math.max(2, Math.min(most - wide - 2, v - wide / 2));
    return { x: held(m.x, b.w, now.w), y: held(m.y, b.h, now.h), w: b.w, h: b.h };
}
