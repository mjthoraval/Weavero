// How large a dot of the Connections window's map is for its number: one scale for the four sizes that count something (MJT 2026-12-26,
// "How are the size thrsholds decided?"). The largest dot stands for a round number near the top of what is around the paper in the center,
// so that few papers reach it, and one cited 500 times does not flatten the rest. It is taken once for a center and a measure, over all the
// papers the map can hold: neither the cursor nor a filter changes a size. Pure.

import { wvWtRadius } from "./work-totals";

export const WV_CV_SIZES = ["cited", "total", "shown", "notes", "same"] as const;
export type WvCvSize = typeof WV_CV_SIZES[number];
/** `top`: the number from which on a dot is the largest. */
export interface WvCvScale { size: WvCvSize; top: number }

/** Of the papers that have a number at all, so many are under the largest one. */
const PART = 0.95;
/** The least the largest one stands for: in a small library, one citation more is no large dot. */
const LEAST: Record<WvCvSize, number> = { cited: 10, total: 100, shown: 10, notes: 5, same: 1 };
/** The largest and the smallest dot (px); `first`: the smallest that has a number at all. */
const PX: Record<"cited" | "shown" | "notes", { most: number; none: number; first: number }> = { cited: { most: 9.5, none: 2.4, first: 2.4 }, shown: { most: 9.5, none: 2.4, first: 2.4 }, notes: { most: 11, none: 2, first: 3.4 } };

/** 1, 2, 5, 10, 20, 50...: the last one up to `x`, or the first from `x` on. */
export function wvCvRound(x: number, up: boolean): number {
    let p = 1;
    while (p * 10 <= x) p *= 10;
    for (const m of up ? [1, 2, 5, 10] : [5, 2, 1]) if (up ? m * p >= x : m * p <= x) return m * p;
    return p;
}

/** The scale for the numbers `values` (under 0: not known) of the papers around a center. */
export function wvCvScale(size: WvCvSize, values: ArrayLike<number>): WvCvScale {
    const l = Array.from(values).filter((n) => n > 0).sort((a, b) => a - b);
    // OpenAlex has not said a number yet.
    if (size === "total" && !Array.from(values).some((n) => n >= 0)) return { size, top: 0 };
    return { size, top: Math.max(LEAST[size], l.length ? wvCvRound(l[Math.min(l.length - 1, Math.floor(PART * l.length))], true) : 0) };
}

/** A dot's radius (px). One's own counts: its AREA follows the number, up to the top one. OpenAlex's go from 0 to tens of thousands: in
 *  equal steps for so many times more. */
export function wvCvRadius(n: number, s: WvCvScale): number {
    if (s.size === "same") return 4;
    if (s.size === "total") return wvWtRadius(n, s.top);
    const px = PX[s.size];
    return n > 0 ? Math.max(px.first, px.most * Math.sqrt(Math.min(1, n / s.top))) : px.none;
}

/** The legend's three: the numbers that have the smallest dot (`to`: up to that one), one in between, and the top one. */
export function wvCvSamples(s: WvCvScale): Array<{ n: number; to: number; more: boolean }> {
    if (s.size === "same" || !s.top) return [];
    const mid = wvCvRound(s.size === "total" ? Math.sqrt(s.top) : s.top * 0.3, false), px = s.size === "total" ? null : PX[s.size];
    // The dots of one or two may be as small as that of none: said so.
    const to = px && px.none === px.first ? Math.floor(s.top * (px.none / px.most) ** 2) : 0;
    return [{ n: 0, to, more: false }, { n: mid, to: mid, more: false }, { n: s.top, to: s.top, more: true }];
}
