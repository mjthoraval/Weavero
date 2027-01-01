// The band at the border of the Connections window's map: the user's papers whose own references were never read, and that have no direct
// link with the paper in the middle (MJT 2026-12-26, "just show them at the border, because the distance comparison is not fair").
//
// How near a paper is comes from all its links; of these only the links of the papers that cite them are known, so a rank among the others
// would put them too far. They stand outside, in the direction of the papers that cite them: one row in the middle of the band, two where
// they are many. Every dot is wholly inside the band, its outline too. Pure.

import type { WvCdGraph } from "./conn-depth";
import type { WvCpGraph } from "./conn-places";

/** The band's width with the gap before it (px), where its rows are from the ellipse of the others, its dots' largest radius, and the room
 *  each takes along the row. At most so many are drawn. */
export const WV_CA_WIDE = 32, WV_CA_FROM = 9, WV_CA_TO = 31, WV_CA_R = 4, WV_CA_MOST = 120;
/** Two rows are so far from the band's middle; a row does while none has to go farther than LATE places from its own. */
const MID = (WV_CA_FROM + WV_CA_TO) / 2, HALF = 5.2, STEP = 10.5, LATE = 2, TURNS = 1440;

/** When each of `apart` comes on the map: with how many of `order`, as they come in (lib/conn-cursor.ts wvCuCome), one that cites it is there. In that order; those that
 *  none of `order` cites are not in it (MJT 2026-12-27: nothing on the map says why they would stand there). */
export function wvCaComes(g: Pick<WvCdGraph, "off" | "to" | "way">, apart: Iterable<number>, order: number[]): Map<number, number> {
    const rank = new Map(order.map((i, k) => [i, k + 1])), out: Array<[number, number]> = [];
    for (const i of apart) {
        let at = Infinity;
        for (let k = g.off[i]; k < g.off[i + 1]; k++) if (g.way[k] & 2) at = Math.min(at, rank.get(g.to[k]) ?? Infinity);
        if (at < Infinity) out.push([i, at]);
    }
    return new Map(out.sort((a, b) => a[1] - b[1]));
}
/** Is paper `i` in the band with the nearest `n` on the map? The others of the papers apart are farther away. */
export const wvCaNear = (comes: Map<number, number>, i: number, n: number): boolean => { const at = comes.get(i); return at !== undefined && at <= n; };
/** Those of `pass` in the band with the nearest `n` on the map, whatever filters these; and those one looks at, `kept`. As many as are drawn. */
export function wvCaShown(comes: Map<number, number>, pass: number[], n: number, kept: number[] = []): number[] {
    // What one looks at first: the others leave when they are too many.
    const ok = new Set(pass), all = Array.from(comes.keys()).filter((i) => ok.has(i)), on = new Set([...new Set([...all.filter((i) => kept.includes(i)), ...all.filter((i) => wvCaNear(comes, i, n))])].slice(0, WV_CA_MOST));
    return pass.filter((i) => on.has(i));
}

/** Places every STEP px on the ellipse of half sizes X, Y: their directions, as a part of a turn of the ellipse. */
function rowOf(X: number, Y: number): number[] {
    const far: number[] = [0], out: number[] = [];
    for (let i = 1; i <= TURNS; i++) {
        const a = 2 * Math.PI * (i - 1) / TURNS, b = 2 * Math.PI * i / TURNS;
        far.push(far[i - 1] + Math.hypot(X * (Math.cos(b) - Math.cos(a)), Y * (Math.sin(b) - Math.sin(a))));
    }
    const n = Math.max(1, Math.floor(far[TURNS] / STEP));
    for (let k = 0, i = 0; k < n; k++) { while (far[i + 1] < k * far[TURNS] / n) i++; out.push(i / TURNS); }
    return out;
}

/** The direction of each of `l` (a part of a turn): that of the papers it is linked to among those placed, else of those these are linked
 *  to; without any, one of its own. `at`: the direction of a paper placed, null for the others. */
export function wvCaTurns(g: WvCpGraph, l: number[], at: (i: number) => number | null): number[] {
    const look = (i: number, far: boolean): number | null => {
        let c = 0, s = 0;
        for (let k = g.off[i], most = Math.min(g.off[i + 1], g.off[i] + 400); k < most; k++) {
            const t = far ? look(g.to[k], false) : at(g.to[k]);
            if (t !== null) { c += Math.cos(2 * Math.PI * t); s += Math.sin(2 * Math.PI * t); }
        }
        return Math.hypot(c, s) < 1e-6 ? null : (Math.atan2(s, c) / (2 * Math.PI) + 1) % 1;
    };
    return l.map((i) => look(i, false) ?? look(i, true) ?? (i * 0.618034) % 1);
}

/** Around the ellipse X, Y: each in turn on the free place nearest to its direction, from the middle (0, 0). With no place left, at its
 *  direction. Those after the `first` ones move none of these. */
export function wvCaRound(turns: number[], X: number, Y: number, first = turns.length): Array<[number, number]> {
    return round(turns, X, Y, round(turns.slice(0, first), X, Y, [MID]).late <= LATE ? [MID] : [MID - HALF, MID + HALF]).at;
}
function round(turns: number[], X: number, Y: number, from: number[]): { at: Array<[number, number]>; late: number } {
    const rows = from.map((d) => ({ X: X + d, Y: Y + d, at: rowOf(X + d, Y + d), used: new Set<number>() }));
    let late = 0;
    const at = turns.map((t): [number, number] => {
        let best: { r: number; k: number; off: number } | null = null;
        rows.forEach((row, r) => {
            const n = row.at.length, after = row.at.findIndex((v) => v >= t), next = after < 0 ? n : after;
            // The place nearest to its direction: they are as far from each other along the ellipse, not in turns.
            const first = next > 0 && t - row.at[next - 1] < (next < n ? row.at[next] : 1) - t ? next - 1 : next;
            for (let d = 0; d <= n / 2; d++) {
                const k = [first + d, first - d].map((v) => ((v % n) + n) % n).find((v) => !row.used.has(v));
                if (k === undefined) continue;
                // The outer row when the inner one is taken there.
                const off = d + r * 0.5;
                if (!best || off < best.off) best = { r, k, off };
                break;
            }
        });
        const b = best as { r: number; k: number; off: number } | null, row = rows[b ? b.r : 0], a = 2 * Math.PI * (b ? row.at[b.k] : t);
        if (b) row.used.add(b.k);
        late = Math.max(late, b ? b.off : Infinity);
        return [row.X * Math.cos(a), row.Y * Math.sin(a)];
    });
    return { at, late };
}

/** By the years: at `xs` in a band `wide` high from the top, in its middle, in two rows beside it where one would put a dot far from its
 *  year; moved to the right as far as the dots before need, and back to the left where the row would leave the map, `w` wide. */
export function wvCaLane(xs: number[], wide: number, w = Infinity): Array<[number, number]> {
    const one = lane(xs, [wide / 2], w);
    return one.late <= LATE * STEP ? one.at : lane(xs, [wide / 2 - HALF, wide / 2 + HALF], w).at;
}
function lane(xs: number[], rows: number[], w: number): { at: Array<[number, number]>; late: number } {
    const end = rows.map(() => -Infinity), at: Array<[number, number]> = xs.map(() => [0, 0]), row: number[][] = rows.map(() => []), rim = WV_CA_R + 1;
    for (const i of xs.map((_x, k) => k).sort((a, b) => xs[a] - xs[b] || a - b)) {
        let r = end.findIndex((e) => e <= xs[i]);
        if (r < 0) r = end.indexOf(Math.min(...end));
        const x = Math.max(xs[i], end[r]);
        end[r] = x + STEP;
        at[i] = [x, rows[r]];
        row[r].push(i);
    }
    for (const l of row) {
        // More than the whole width has room for: closer to each other.
        const step = Math.min(STEP, (w - 2 * rim) / Math.max(1, l.length - 1));
        let most = w - rim;
        for (const i of l.reverse()) { at[i][0] = most = Math.min(at[i][0], most); most -= step; }
    }
    return { at, late: Math.max(0, ...xs.map((x, i) => Math.abs(at[i][0] - x))) };
}

/** Does the box `b` touch the band around the ellipse S? Not when it is wholly inside the band's inner edge or wholly outside its outer one.
 *  `k`: how many times larger the map is drawn. */
export function wvCaOn(b: { x: number; y: number; w: number; h: number }, S: { x: number; y: number; X: number; Y: number }, k = 1): boolean {
    const l = b.x - S.x, r = l + b.w, t = b.y - S.y, f = t + b.h, inn = [S.X + WV_CA_FROM * k, S.Y + WV_CA_FROM * k], out = [S.X + WV_CA_TO * k, S.Y + WV_CA_TO * k];
    if (Math.hypot(Math.max(Math.abs(l), Math.abs(r)) / inn[0], Math.max(Math.abs(t), Math.abs(f)) / inn[1]) <= 1) return false;
    const near = (a: number, z: number): number => (a > 0 ? a : z < 0 ? -z : 0);
    return Math.hypot(near(l, r) / out[0], near(t, f) / out[1]) < 1;
}
