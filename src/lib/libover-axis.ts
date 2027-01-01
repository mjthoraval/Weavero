// The years of the Library Overview, measured (modules/libover-chart.ts draws them): where each slot of the one axis is, how high a bar is, which
// slot is under the pointer, what a drag takes. Whole pixels everywhere, so that no edge is blurred.

import type { WvCfSpan } from "./conn-filter";
import type { WvLoSlot } from "./libover-types";

/** A slot's place: `x` to `x + w` takes the pointer, `bx` to `bx + bw` is its bar. */
export interface WvLoPlace { x: number; w: number; bx: number; bw: number }
/** The bar of the oldest, that of the papers without a date, and the widest bar of a year. */
const OLD_BAR = 22, NONE_BAR = 26, MOST = 24;

/** The slots' places on `width` px. `old`, `none`: the room the words under the two ends take. */
export function wvLoAxis(slots: readonly WvLoSlot[], width: number, room: { old: number; none: number }): WvLoPlace[] {
    const n = slots.filter((s) => s.kind === "year").length, first = slots.length > 0 && slots[0].kind === "old", last = slots.length > 0 && slots[slots.length - 1].kind === "none";
    const from = first ? Math.max(OLD_BAR + 12, 0) : 0, to = width - (last ? Math.max(NONE_BAR, room.none) + 8 : 0), step = n ? Math.max(0, to - from) / n : 0;
    let i = 0;
    return slots.map((s) => {
        if (s.kind === "old") return { x: 0, w: from, bx: 0, bw: OLD_BAR };
        if (s.kind === "none") { const w = Math.max(NONE_BAR, room.none); return { x: width - w, w, bx: width - NONE_BAR, bw: NONE_BAR }; }
        const x = Math.round(from + i * step), end = Math.round(from + ++i * step), w = end - x, gap = w >= 4 ? 1 : 0, bw = Math.min(MOST, Math.max(1, w - gap));
        return { x, w, bx: x + Math.floor((w - gap - bw) / 2), bw };
    });
}

/** The heights of a bar of `n` papers, `noPdf` of them without one, where `most` is `H` px high: never nothing for some, nor one part for both. */
export function wvLoBarPx(n: number, noPdf: number, most: number, H: number): { h: number; no: number } {
    if (!n || !most) return { h: 0, no: 0 };
    const h = Math.max(1, Math.round((n / most) * H));
    let no = Math.round((h * noPdf) / n);
    if (no === h && noPdf < n && h > 1) no = h - 1;
    return { h, no };
}

/** The lines behind the bars: every so many papers, three at most. */
export function wvLoGrid(most: number): number[] {
    if (most < 3) return [];
    let step = 1;
    for (let i = 0; most / step > 3; i++) step = [1, 2, 5][(i + 1) % 3] * Math.pow(10, Math.floor((i + 1) / 3));
    const out: number[] = [];
    for (let v = step; v <= most; v += step) out.push(v);
    return out;
}

/** The years written under the axis, by the place of their slot: every 1, 2, 5, 10... years, none that would touch another nor the words of an end. */
export function wvLoTicks(slots: readonly WvLoSlot[], at: readonly WvLoPlace[], width: number, wide: number, room: { old: number; none: number }): Array<{ i: number; x: number }> {
    const years = slots.map((s, i) => ({ s, i })).filter((y) => y.s.kind === "year");
    if (!years.length) return [];
    const step = at[years[0].i].w * years.length ? (at[years[years.length - 1].i].x + at[years[years.length - 1].i].w - at[years[0].i].x) / years.length : 0;
    const every = step ? [1, 2, 5, 10, 20, 50, 100, 200].find((n) => n * step >= wide + 12) || 500 : 0;
    if (!every) return [];
    const lo = slots[0].kind === "old" ? room.old + 6 : 0, hi = width - (slots[slots.length - 1].kind === "none" ? room.none + 6 : 0), out: Array<{ i: number; x: number }> = [];
    for (const { s, i } of years) {
        const x = at[i].bx + at[i].bw / 2;
        if (s.lo % every === 0 && x - wide / 2 >= lo && x + wide / 2 <= hi) out.push({ i, x });
    }
    return out;
}

/** The slot at `x`: the one it is in, else the nearest. */
export function wvLoSlotAt(at: readonly WvLoPlace[], x: number): number {
    let best = -1, far = Infinity;
    for (let i = 0; i < at.length; i++) {
        const p = at[i], d = x < p.x ? p.x - x : x >= p.x + p.w ? x - (p.x + p.w) + 1 : 0;
        if (d < far) { far = d; best = i; }
    }
    return best;
}

/** Does the lower half count this slot? The days added and modified are all known, and all in the years. */
export const wvLoCounts = (s: WvLoSlot | undefined, low: boolean): boolean => !!s && (!low || s.kind === "year");

/** What a drag from slot `a` to slot `b` takes: their places and years. The papers without a date are in no period: a drag does not start there, and
 *  ends before them. */
export function wvLoDrag(slots: readonly WvLoSlot[], a: number, b: number, low: boolean): { from: number; to: number; span: WvCfSpan } | null {
    if (!slots[a] || !slots[b] || slots[a].kind === "none") return null;
    let from = Math.min(a, b), to = Math.max(a, b);
    while (to > from && !(slots[to].kind !== "none" && wvLoCounts(slots[to], low))) to--;
    while (from < to && !wvLoCounts(slots[from], low)) from++;
    return wvLoCounts(slots[from], low) && slots[from].kind !== "none" ? { from, to, span: [slots[from].lo, slots[to].hi] } : null;
}

/** How a bar is shown: 1 chosen, -1 hidden, 0 neither while others are chosen; null: nothing is chosen in its clock. */
export function wvLoBarState(s: WvLoSlot, y: { inc: readonly WvCfSpan[]; exc: readonly WvCfSpan[] }): 1 | 0 | -1 | null {
    const hit = (l: readonly WvCfSpan[]): boolean => l.some((r) => r[0] <= s.hi && s.lo <= r[1]);
    return hit(y.exc) ? -1 : !y.inc.length ? null : hit(y.inc) ? 1 : 0;
}
