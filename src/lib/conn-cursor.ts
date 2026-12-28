// The cursor that says how many dots a map draws (MJT 2026-12-27: "Zoom and move around is not sufficient to navigate in the data. The
// cursor is still better to filter the data displayed"). It says how many, the zoom only how close one looks. Pure: for the map of the
// Connections window and for that of the Suggested tab, which count other things.

import { wvCaShown } from "./conn-apart";
import { wvCvSlide, wvCvSlideAt } from "./conn-view";

/** The fewest it leaves, and where it stands at first. */
export const WV_CU_LEAST = 10, WV_CU_START = 300;

/** `n` within its limits; all of them when there are fewer than it can leave. */
export function wvCuHeld(n: number, most: number, least = WV_CU_LEAST): number { return Math.min(most, Math.max(least, n)); }

/** How many for the place `t` (0 to 1) of the thumb, and back: from few to many by equal shares, the end is all it can show. */
export function wvCuAt(t: number, most: number, least = WV_CU_LEAST): number { return t >= 1 ? most : wvCuHeld(wvCvSlide(t, least, most), most, least); }
export function wvCuPlace(n: number, most: number, least = WV_CU_LEAST): number { return wvCvSlideAt(wvCuHeld(n, most, least), least, most); }

const KEYS: Record<string, number> = { ArrowRight: 10, ArrowUp: 10, ArrowLeft: -10, ArrowDown: -10, PageUp: 50, PageDown: -50, Home: -Infinity, End: Infinity };
/** How many after the key `key`; null: not one of its keys. By tens: from 47 to 50, not to 57. `rtl`: it runs from right to left. */
export function wvCuKey(n: number, key: string, most: number, least = WV_CU_LEAST, rtl = false): number | null {
    const by = Object.prototype.hasOwnProperty.call(KEYS, key) ? KEYS[key] * (rtl && (key === "ArrowLeft" || key === "ArrowRight") ? -1 : 1) : 0;
    if (!by) return null;
    const to = wvCuHeld(n + by, most, least);
    return Number.isFinite(by) && to > least && to < most ? (by > 0 ? Math.floor(to / 10) : Math.ceil(to / 10)) * 10 : to;
}

/** The first `n` of `order`, then those of `kept` that are in it further on, in its order: what one looks at stays on the map. */
export function wvCuShown<T>(order: T[], n: number, kept: T[] = []): T[] {
    const out = order.slice(0, n), late = new Set(kept.map((k) => order.indexOf(k)).filter((i) => i >= n));
    return late.size ? [...out, ...Array.from(late).sort((a, b) => a - b).map((i) => order[i])] : out;
}

/** Of so many dots, one may be a paper linked directly to the center that is drawn before its turn. */
const DIRECT_IN = 4;

/** THE RULE of which papers a map draws: the first `n` of `order` (the strongest first) as they come in, when more and more are drawn. Those
 *  linked directly to the center (`direct`) come first, for a paper in no library has few known links and would come late (MJT 2026-12-27,
 *  "Why the white dots do not appear as default?"); then the strongest. Up to 1 in DIRECT_IN of the dots is drawn before its turn, the
 *  strongest of them first; one that is strong enough by itself takes none of those places. */
export function wvCuCome<T>(order: T[], n: number, direct: { has: (k: T) => boolean }): T[] {
    const near = order.filter((k) => direct.has(k)), on: Set<T> = new Set(), most = Math.min(n, order.length);
    // `ahead`: drawn, and further on in `order` than `p`.
    for (let p = 0, d = 0, ahead = 0; on.size < most;) {
        if (on.has(order[p])) { p++; ahead--; continue; }
        while (d < near.length && on.has(near[d])) d++;
        if (d < near.length && near[d] !== order[p] && ahead < Math.floor((on.size + 1) / DIRECT_IN)) { on.add(near[d]); ahead++; }
        else on.add(order[p++]);
    }
    return [...on];
}

/** Those `n`, and those of `kept`, in the order of `order`. */
export function wvCuFirst<T>(order: T[], n: number, direct: { has: (k: T) => boolean }, kept: T[] = []): T[] {
    if (n >= order.length) return order.slice();
    const on = new Set([...wvCuCome(order, n, direct), ...kept]);
    return order.filter((k) => on.has(k));
}

/** What is drawn (`near`, of the papers with a place of their own by nearness; `apart`, those of the band), and what the cursor says of it:
 *  it stands at `at` and goes up to `most`, of `of`; `n` are drawn, with those kept; `left` linked directly to the center are not. */
export interface WvCuDrawn { near: number[]; apart: number[]; n: number; of: number; most: number; at: number; left: number }

/** ALL of it from here: the cursor, the band and those linked directly go by one count. The end of the cursor is all it can show, the band
 *  too, with a filter or without: a filter leaves few in `order`, and the band comes in by its rank among all. `n`: asked for (wvCuAsked);
 *  `held`: the map holds so many; `band`: when each apart comes (wvCaComes), null: it has none; `apart`: those the filters let through. */
export function wvCuDrawn(o: { order: number[]; n: number; held: number; direct: { has: (i: number) => boolean }; kept: number[]; band: Map<number, number> | null; apart: number[] }): WvCuDrawn {
    const of = o.order.length, most = Math.min(o.held, of), at = wvCuHeld(o.n, most), near = wvCuFirst(o.order, at, o.direct, o.kept);
    const count = (l: number[]): number => l.filter((i) => o.direct.has(i)).length, direct = count(o.order);
    // Where all are linked directly, the cursor alone says how many: no place is kept.
    return { near, apart: o.band ? wvCaShown(o.band, o.apart, at >= most ? Infinity : at, o.kept) : [], n: near.length, of, most, at, left: direct < of ? direct - count(near) : 0 };
}
/** So many asked for by hand; at the cursor's end all, also when there are more later (a filter taken away). */
export function wvCuAsked(n: number, most: number): number { return n >= most ? Infinity : n; }
