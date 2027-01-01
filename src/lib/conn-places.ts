// The round map of the Connections window: how strongly each paper is connected to the one in the middle, and where it
// goes (MJT 2026-12-25 18:40, 18:48: one picture, no side for a kind, "the same paper can be at multiple number of steps
// through different papers"). Pure, in steps, the same answer for the same papers. Own code, no package.
//
// STRENGTH is made of all the ways of one to three links, never of the shortest alone; each paper passed on a way divides
// it by the root of its number of links, so a way through a paper linked to everything says little.
// DISTANCE is the strength's rank, so the dots fill the map evenly. The DIRECTION is found: papers linked to one another
// are a group, a group has a sector, linked groups are neighbors, dots that touch go apart sideways.
// The groups and directions are found once for a middle, for WV_CP_MOST papers, whatever the map's size; showing fewer only brings the map closer
// (wvCpCloser), a filter puts further papers outside the others (wvCpAddSteps): nobody moves against another.

import { wvStepClock } from "./ref-citedby";
import type { WvCbSteps } from "./ref-citedby";

/** The links of node i are `to[off[i]]` to `to[off[i + 1] - 1]`, one per pair (lib/conn-depth.ts WvCdGraph). */
export interface WvCpGraph { n: number; off: Int32Array; to: Int32Array }
type Nums = ArrayLike<number>;

/** How often a walk along the links that starts again from `mid`, with the chance `back` at each step, is on each paper. */
export function* wvCpWalkSteps(g: WvCpGraph, mid: number, back = 0.2, rounds = 40): WvCbSteps<Float64Array> {
    const clk = wvStepClock();
    let p = new Float64Array(g.n);
    p[mid] = 1;
    for (let k = 0; k < rounds; k++) {
        const q = new Float64Array(g.n);
        let lost = 0;
        for (let a = 0; a < g.n; a++) {
            if (clk.due()) { yield; clk.resumed(); }
            if (p[a] <= 1e-14) continue;
            const from = g.off[a], end = g.off[a + 1];
            if (from === end) { lost += p[a]; continue; }
            const w = p[a] * (1 - back) / (end - from);
            for (let i = from; i < end; i++) q[g.to[i]] += w;
        }
        q[mid] += back + lost * (1 - back);
        p = q;
    }
    return p;
}

/** Each paper's strength for `mid`: 1 for a direct link, and for each way of two or three links 1 over the root of the number
 *  of links of every paper passed; none passes through `mid` or twice through one paper. `far`: papers further than that are
 *  put in an order too, far below (the walk); without it they have 0. */
export function* wvCpStrengthSteps(g: WvCpGraph, mid: number, far: boolean): WvCbSteps<Float64Array> {
    const clk = wvStepClock(), { off, to } = g;
    const s = new Float64Array(g.n), two = new Float64Array(g.n), one = new Uint8Array(g.n);
    const w = (a: number): number => 1 / Math.sqrt(off[a + 1] - off[a]);
    const walk = far ? yield* wvCpWalkSteps(g, mid) : null;
    clk.resumed();
    for (let k = off[mid]; k < off[mid + 1]; k++) one[to[k]] = 1;
    for (let k = off[mid]; k < off[mid + 1]; k++) {
        if (clk.due()) { yield; clk.resumed(); }
        const a = to[k], wa = w(a);
        for (let i = off[a]; i < off[a + 1]; i++) if (to[i] !== mid) two[to[i]] += wa;
    }
    for (let b = 0; b < g.n; b++) {
        if (clk.due()) { yield; clk.resumed(); }
        s[b] += one[b] + two[b];
        if (!two[b]) continue;
        const wb = w(b);
        // Not the way that came to b from e itself.
        for (let i = off[b]; i < off[b + 1]; i++) { const e = to[i]; if (e !== mid) s[e] += (two[b] - (one[e] ? w(e) : 0)) * wb; }
    }
    // Those alone that no way of three links leads to: two papers linked alike stay as strong as each other.
    if (walk) for (let b = 0; b < g.n; b++) if (!s[b]) s[b] = 1e-6 * walk[b];
    s[mid] = 0;
    return s;
}

/** The place in `sub` of each neighbor of each paper of `sub`, those in it only. */
function inside(g: WvCpGraph, sub: number[], leave = -1): number[][] {
    const at = new Map(sub.map((v, i) => [v, i]));
    return sub.map((v) => {
        const out: number[] = [];
        for (let k = g.off[v]; k < g.off[v + 1]; k++) { const i = at.get(g.to[k]); if (i !== undefined && g.to[k] !== leave) out.push(i); }
        return out;
    });
}

/** The group of each paper of `sub`: papers linked to one another more than to the rest (Louvain's method: each goes where
 *  it has the most links beyond chance, then the groups themselves do). `leave`: left out, the middle, which is linked to
 *  all of them. */
export function* wvCpGroupsSteps(g: WvCpGraph, sub: number[], leave: number): WvCbSteps<number[]> {
    const clk = wvStepClock();
    let nb: Array<Array<[number, number]>> = inside(g, sub, leave).map((l) => l.map((j) => [j, 1])), of = sub.map((_, i) => i);
    for (let level = 0; level < 5; level++) {
        const n = nb.length, k = nb.map((l) => l.reduce((s, x) => s + x[1], 0)), all = k.reduce((s, x) => s + x, 0) || 1;
        const com = nb.map((_, i) => i), tot = k.slice();
        let moved = false;
        for (let round = 0; round < 20; round++) {
            let changed = 0;
            for (let i = 0; i < n; i++) {
                if (clk.due()) { yield; clk.resumed(); }
                const w: Map<number, number> = new Map(), own = com[i];
                for (const [j, x] of nb[i]) if (j !== i) w.set(com[j], (w.get(com[j]) || 0) + x);
                tot[own] -= k[i];
                let best = own, most = (w.get(own) || 0) - tot[own] * k[i] / all;
                for (const [c, x] of w) { const v = x - tot[c] * k[i] / all; if (v > most + 1e-9) { most = v; best = c; } }
                tot[best] += k[i];
                if (best !== own) { com[i] = best; changed++; moved = true; }
            }
            if (!changed) break;
        }
        if (!moved) break;
        const id: Map<number, number> = new Map();
        for (const c of com) if (!id.has(c)) id.set(c, id.size);
        of = of.map((m) => id.get(com[m])!);
        const next = Array.from(id, () => new Map<number, number>());
        nb.forEach((l, i) => { const a = next[id.get(com[i])!]; for (const [j, x] of l) { const b = id.get(com[j])!; a.set(b, (a.get(b) || 0) + x); } });
        nb = next.map((m) => Array.from(m));
    }
    return of;
}

/** Distance, 0 to 1, from a strength: its rank among `sub`, equal strengths at one distance; the root, so that the dots fill
 *  the area evenly. */
export function wvCpByRank(sub: number[], s: Nums): Float64Array {
    const o = sub.map((_, i) => i).sort((a, b) => s[sub[b]] - s[sub[a]]), r = new Float64Array(sub.length);
    for (let i = 0; i < o.length;) {
        let j = i;
        while (j + 1 < o.length && Math.abs(s[sub[o[j + 1]]] - s[sub[o[i]]]) <= 1e-9 * s[sub[o[i]]]) j++;
        for (let k = i; k <= j; k++) r[o[k]] = Math.sqrt(((i + j) / 2 + 0.5) / o.length);
        i = j + 1;
    }
    return r;
}

/** `X`, `Y`: half the map's width and height, without its edge. `hole`: the part of it kept free around the middle. `tol`: by
 *  how much of it a dot may leave its distance so as not to touch another. `grp`: the groups, when they are given; `dirs`: the directions, when they are known. */
export interface WvCpRoom { X: number; Y: number; hole?: number; tol?: number; rounds?: number; grp?: number[]; dirs?: WvCpDirs }
/** From the middle (0, 0). `ring`: the groups in the order they stand around it. */
export interface WvCpPlaces { x: Float64Array; y: Float64Array; g: number[]; ring: number[] }

const GAP = 2;
/** The same row of numbers each time: the same paper gives the same map. */
const chance = (): (() => number) => { let seed = 7; return () => (seed = seed * 16807 % 2147483647) / 2147483647; };
const turned = (x: number): number => Math.atan2(Math.sin(x), Math.cos(x));

/** The direction of each paper from the middle (radians, of a round map), its group and the ring. Neither the distances nor the dots'
 *  sizes say anything of it: it is found once, and another distance or size is placed from it in a few ms. */
export interface WvCpDirs { t: Float64Array; g: number[]; ring: number[] }
export function* wvCpDirsSteps(g: WvCpGraph, mid: number, sub: number[], grp?: number[]): WvCbSteps<WvCpDirs> {
    const clk = wvStepClock(), n = sub.length, nb = inside(g, sub), of = grp || (yield* wvCpGroupsSteps(g, sub, mid));
    clk.resumed();
    if (!n) return { t: new Float64Array(0), g: of, ring: [] };
    const size: Map<number, number> = new Map(), ties: Map<string, number> = new Map();
    for (const x of of) size.set(x, (size.get(x) || 0) + 1);
    nb.forEach((l, i) => { for (const j of l) if (of[i] !== of[j]) { const k = of[i] + "|" + of[j]; ties.set(k, (ties.get(k) || 0) + 1); } });
    // The largest group first, then at one end or the other the group most linked to the one there.
    const big = Array.from(size).sort((a, b) => b[1] - a[1]).map((x) => x[0]), ring = [big[0]], rest = new Set(big.slice(1));
    const tied = (a: number, b: number): number => (ties.get(a + "|" + b) || 0) / Math.sqrt(size.get(a)! * size.get(b)!);
    while (rest.size) {
        if (clk.due()) { yield; clk.resumed(); }
        let b = -1, most = -1, end = false;
        for (const x of rest) {
            const u = tied(ring[ring.length - 1], x), v = tied(ring[0], x);
            if (u > most) { most = u; b = x; end = true; }
            if (v > most) { most = v; b = x; end = false; }
        }
        rest.delete(b);
        if (end) ring.push(b); else ring.unshift(b);
    }
    // A sector as wide as its papers are many.
    const at: Map<number, number> = new Map(), wide: Map<number, number> = new Map();
    let from = 0;
    for (const x of ring) { const w = 2 * Math.PI * size.get(x)! / n; at.set(x, from + w / 2); wide.set(x, w); from += w; }
    const rnd = chance(), t = Float64Array.from(sub, (_v, i) => at.get(of[i])! + (rnd() - 0.5) * wide.get(of[i])! * 0.8);
    // In its sector each paper turns towards those it is linked to, and a little away from another, by chance.
    for (let k = 0; k < 60; k++) for (let i = 0; i < n; i++) {
        if (clk.due()) { yield; clk.resumed(); }
        if (!nb[i].length) continue;
        let s = 0, w = 0;
        for (const j of nb[i]) if (of[j] === of[i]) { s += turned(t[j] - t[i]); w++; }
        const c = at.get(of[i])!, half = wide.get(of[i])! * 0.46, j = Math.floor(rnd() * n);
        let d = w ? s / w * 0.12 : 0;
        if (of[j] === of[i] && j !== i) d -= Math.sign(turned(t[j] - t[i]) || 1) * 0.02 * wide.get(of[i])!;
        t[i] = c + Math.max(-half, Math.min(half, turned(t[i] + d - c)));
    }
    // Then half way to an even spread over the sector, in the order found.
    for (const x of ring) {
        const l: number[] = [], c = at.get(x)!;
        for (let i = 0; i < n; i++) if (of[i] === x) l.push(i);
        l.sort((a, b) => turned(t[a] - c) - turned(t[b] - c));
        l.forEach((i, k) => { t[i] = 0.5 * t[i] + 0.5 * (c + ((k + 0.5) / l.length - 0.5) * wide.get(x)! * 0.94); });
    }
    return { t, g: of, ring };
}

/** The pairs of dots that may be nearer to each other than `side`, each once, the later one first; the dots may move meanwhile. */
function nearby(x: Float64Array, y: Float64Array, side: number, x0: number, y0: number, x1: number, y1: number): (pair: (i: number, j: number) => void) => void {
    const n = x.length, W = Math.ceil((x1 - x0) / side) + 4, H = Math.ceil((y1 - y0) / side) + 4, head = new Int32Array(W * H), next = new Int32Array(n);
    const at = (v: number, from: number, most: number): number => Math.max(1, Math.min(most - 2, Math.floor((v - from) / side) + 2));
    return (pair) => {
        head.fill(-1);
        for (let i = 0; i < n; i++) {
            const c = at(y[i], y0, H) * W + at(x[i], x0, W);
            for (let v = c - W; v <= c + W; v += W) for (let k = v - 1; k <= v + 1; k++) for (let j = head[k]; j >= 0; j = next[j]) pair(i, j);
            next[i] = head[c];
            head[c] = i;
        }
    };
}
/** Dots that lie on another by less (px) are let be: with none that lies deeper the places are found. */
const ENOUGH = 0.3;
/** How far a dot may leave its distance in round `k`: `tol`. Where many large dots had no room so (600 of them on a small map), more and more
 *  after `rounds`, up to four times as much at twice as many: a rank a little off is better than a dot on another. */
const give = (tol: number, k: number, rounds: number): number => tol * (1 + 3 * Math.max(0, k - rounds) / rounds);

/** Where each paper of `sub` goes: at its `dist` (0 to 1) from `mid`. `rad`: the dots' radii (px). */
export function* wvCpPlaceSteps(g: WvCpGraph, mid: number, sub: number[], dist: Nums, rad: Nums, { X, Y, hole = 0.1, tol = 0.02, rounds = 220, grp, dirs }: WvCpRoom): WvCbSteps<WvCpPlaces> {
    const n = sub.length, { t, g: of, ring } = dirs || (yield* wvCpDirsSteps(g, mid, sub, grp)), clk = wvStepClock();
    const x = new Float64Array(n), y = new Float64Array(n), far = Float64Array.from({ length: n }, (_v, i) => hole + (1 - hole) * dist[i]);
    let most = 0;
    for (let i = 0; i < n; i++) { x[i] = X * far[i] * Math.cos(t[i]); y[i] = Y * far[i] * Math.sin(t[i]); most = Math.max(most, rad[i]); }
    const each = nearby(x, y, 2 * most + GAP, -X, -Y, X, Y);
    let deep = true;
    const apart = (i: number, j: number): void => {
        const dx = x[i] - x[j], dy = y[i] - y[j], want = rad[i] + rad[j] + GAP, dd = dx * dx + dy * dy;
        if (dd >= want * want) return;
        const d = Math.sqrt(dd) || 0.01, q = (want - d) / 2 / d;
        if (want - d > ENOUGH) deep = true;
        x[i] += dx * q; y[i] += dy * q; x[j] -= dx * q; y[j] -= dy * q;
    };
    for (let k = 0; k < 2 * rounds && deep; k++) {
        if (clk.over()) { yield; clk.resumed(); }
        const free = give(tol, k, rounds);
        deep = false;
        each(apart);
        for (let i = 0; i < n; i++) {
            const r = Math.hypot(x[i] / X, y[i] / Y) || 1e-9, q = Math.max(hole, Math.min(1, Math.max(far[i] - free, Math.min(far[i] + free, r)))) / r;
            x[i] *= q; y[i] *= q;
        }
    }
    return { x, y, g: of, ring };
}

/** How many dots lie on another by more than a tenth of the smaller one's radius. */
export function wvCpTouching(x: Nums, y: Nums, rad: Nums, n = x.length): number {
    const hit: Set<number> = new Set();
    for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) if (Math.hypot(x[i] - x[j], y[i] - y[j]) < rad[i] + rad[j] - 0.1 * Math.min(rad[i], rad[j])) { hit.add(i); hit.add(j); }
    return hit.size;
}

/** The papers a map has places for, however large it is: found for another number, the groups and their order would be others, and everything
 *  would turn when the window gets another size (MJT 2026-12-27, "a dot at the top can suddenly go to the bottom"). */
export const WV_CP_MOST = 600;
/** What the dots of `n` papers are multiplied by to have room on a map of `w` x `h` px: a smaller map has smaller dots, not fewer. */
export function wvCpFit(n: number, w: number, h: number): number { return Math.min(1, Math.sqrt(w * h / 700 / Math.max(1, n))); }

/** How much closer the map comes when only the first `n` places are shown: every place is multiplied by it. */
export function wvCpCloser(x: Nums, y: Nums, n: number, X: number, Y: number): number {
    let most = 0.001;
    for (let i = 0; i < n; i++) most = Math.max(most, Math.hypot(x[i] / X, y[i] / Y));
    return 1 / most;
}

/** Further papers, which a filter lets in: they stand OUTSIDE those placed, in the order of their strength, towards the papers
 *  they are linked to. Nobody placed moves. `sub`, `P`, `rad`: the papers placed (wvCpPlaceSteps); `stay`: the places in `sub`
 *  of those that pass the filter; `extra`: the further ones, strongest first, with their radii `radX`. */
export function* wvCpAddSteps(g: WvCpGraph, sub: number[], P: WvCpPlaces, rad: Nums, stay: number[], extra: number[], radX: Nums, { X, Y, hole = 0.1, tol = 0.04, rounds = 160 }: WvCpRoom): WvCbSteps<{ x: Float64Array; y: Float64Array; g: number[] }> {
    const clk = wvStepClock(), M = sub.length || 1, K = extra.length, t = new Float64Array(K), of: number[] = extra.map(() => -1);
    const at = new Map(sub.map((v, i) => [v, i])), late = new Map(extra.map((v, j) => [v, j]));
    const R = extra.map((_, j) => hole + (1 - hole) * Math.sqrt((M + j + 0.5) / M));
    // The map moves back by this much to show them all, the dots do not: they need as much more room.
    const back = K ? Math.max(1, R[K - 1]) : 1;
    for (let j = 0; j < K; j++) {
        if (clk.due()) { yield; clk.resumed(); }
        let a = 0, b = 0;
        const c: Map<number, number> = new Map(), one = (k: number): void => { c.set(k, (c.get(k) || 0) + 1); };
        for (let e = g.off[extra[j]]; e < g.off[extra[j] + 1]; e++) {
            const i = at.get(g.to[e]), k = late.get(g.to[e]);
            if (i !== undefined) { const r = Math.hypot(P.x[i] / X, P.y[i] / Y) || 1; a += P.x[i] / X / r; b += P.y[i] / Y / r; one(P.g[i]); }
            else if (k !== undefined && k < j) { a += Math.cos(t[k]); b += Math.sin(t[k]); if (of[k] >= 0) one(of[k]); }
        }
        // Linked to none of them: somewhere, always the same.
        t[j] = a || b ? Math.atan2(b, a) : (extra[j] * 2.399963) % (2 * Math.PI) - Math.PI;
        let most = 0;
        for (const [k, n] of c) if (n > most) { most = n; of[j] = k; }
    }
    // Half way to an even spread around the map, turned to where they are.
    const o = Array.from(t.keys()).sort((p, q) => t[p] - t[q]), s = Float64Array.from(t), even = (k: number): number => 2 * Math.PI * (k + 0.5) / K - Math.PI;
    let sin = 0, cos = 0;
    o.forEach((j, k) => { const d = s[j] - even(k); sin += Math.sin(d); cos += Math.cos(d); });
    const turn = Math.atan2(sin, cos);
    o.forEach((j, k) => { t[j] = s[j] + 0.5 * turned(even(k) + turn - s[j]); });
    const x = Float64Array.from(t, (a, j) => X * R[j] * Math.cos(a)), y = Float64Array.from(t, (a, j) => Y * R[j] * Math.sin(a));
    let deep = false;
    for (let k = 0; k < rounds || (deep && k < 2 * rounds); k++) {
        const free = give(tol, k, rounds);
        deep = false;
        for (let j = 0; j < K; j++) {
            if (clk.due()) { yield; clk.resumed(); }
            for (let i = 0; i < j; i++) {
                const dx = x[j] - x[i], dy = y[j] - y[i], want = (radX[i] + radX[j] + GAP) * back;
                if (Math.abs(dx) >= want || Math.abs(dy) >= want) continue;
                const d = Math.hypot(dx, dy) || 0.01;
                if (d >= want) continue;
                const q = (want - d) / 2 / d;
                if (want - d > ENOUGH * back) deep = true;
                x[j] += dx * q; y[j] += dy * q; x[i] -= dx * q; y[i] -= dy * q;
            }
            for (const i of stay) {
                const dx = x[j] - P.x[i], dy = y[j] - P.y[i], want = (rad[i] + radX[j] + GAP) * back;
                if (Math.abs(dx) >= want || Math.abs(dy) >= want) continue;
                const d = Math.hypot(dx, dy) || 0.01;
                if (want - d > ENOUGH * back) deep = true;
                if (d < want) { x[j] += dx * (want - d) / d; y[j] += dy * (want - d) / d; }
            }
        }
        for (let j = 0; j < K; j++) {
            const a = Math.atan2(y[j] / Y, x[j] / X), r = Math.hypot(x[j] / X, y[j] / Y), q = Math.max(R[j] - free, Math.min(R[j] + free, r));
            x[j] = X * q * Math.cos(a); y[j] = Y * q * Math.sin(a);
        }
    }
    return { x, y, g: of };
}

// ---- older left, newer right --------------------------------------------------------

/** `from`, `to`: the years at its two ends; those before `from` stand at the left end, a paper without a year in a column of its
 *  own before it. */
export interface WvCpLanesRoom { w: number; h: number; left?: number; right?: number; foot?: number; from: number; to: number }
/** `lanes`: each group's top and bottom, -1 for the groups of fewer than five together. `scale`: what the dots were made smaller by. */
export interface WvCpLanes { x: Float64Array; y: Float64Array; lanes: Map<number, [number, number]>; rad: Float64Array; scale: number }

/** Where a year stands in the width. */
export function wvCpYearX(year: number, { w, left = 96, right = 14, from, to }: WvCpLanesRoom): number {
    return !year ? left - 12 : year <= from ? left + 8 : left + 24 + (w - right - left - 24) * (Math.min(to, year) - from) / Math.max(1, to - from);
}

/** A lane's name: its width at most, before the first year, and the height of a line when it takes several. */
const ROW_W = 88;
export const WV_CP_ROW_LINE = 13;
/** Where a lane's name stands, its `words` so wide each: on as many lines as it needs and the lane has room for, one at least (what is left is cut),
 *  and no wider than the dots beside it leave. The lane stays as high as its dots make it. */
export function wvCpRowName(words: number[], { top, bottom }: { top: number; bottom: number }, dots: Array<{ x: number; y: number; r: number }>): { x: number; y: number; w: number; h: number; lines: number; whole: boolean } {
    const X = 6, PAD = 6, SPACE = 3, LEAST = 24;
    for (let w = ROW_W; ; ) {
        let need = 1, x = 0;
        for (const o of words) { if (x && x + o > w - PAD) { need++; x = 0; } x += o + SPACE; }
        const lines = Math.max(1, Math.min(need, Math.floor((bottom - top) / WV_CP_ROW_LINE))), h = lines > 1 ? lines * WV_CP_ROW_LINE : 16, y = Math.round((top + bottom - h) / 2);
        const end = Math.min(...dots.filter((d) => d.y + d.r > y && d.y - d.r < y + h).map((d) => d.x - d.r - 1)) - X;
        if (!(end < w) || w <= LEAST) return { x: X, y, w, h, lines, whole: need <= lines && words.every((o) => o <= w - PAD) };
        w = Math.max(LEAST, end);
    }
}
/** The names of the lanes, each with its place. One that does not fit whole is written `short`, cut only if that does not fit either; not
 *  where another lane would then read the same: that one keeps its long name, cut. */
export function wvCpRowNames(rows: Array<{ text: string; short?: string; top: number; bottom: number }>, wide: (word: string) => number, dots: Array<{ x: number; y: number; r: number }>): Array<ReturnType<typeof wvCpRowName> & { text: string }> {
    const at = (text: string, row: { top: number; bottom: number }): ReturnType<typeof wvCpRowName> & { text: string } => ({ text, ...wvCpRowName(text.split(" ").map(wide), row, dots) });
    const long = rows.map((r) => at(r.text, r)), less = rows.map((r, i) => (!long[i].whole && r.short && r.short !== r.text ? at(r.short, r) : null));
    return long.map((o, i) => { const s = less[i]; return s && !rows.some((r, j) => j !== i && (r.text === s.text || less[j]?.text === s.text)) ? s : o; });
}

/** A lane for each group, as high as its busiest five years or its busiest one need, the papers in it by their year (0: not known). While more than
 *  one dot in fifty touches another, all are drawn smaller, down to .4. The few that touch then have longer to step aside, up to
 *  WIDE px off their year (4 else): no dot covers another. */
export function* wvCpLanesSteps(year: Nums, g: number[], ring: number[], rad: Nums, room: WvCpLanesRoom): WvCbSteps<WvCpLanes> {
    const clk = wvStepClock(), n = year.length, { h, foot = 34, from, to } = room, LEAST = 10, ROUNDS = 60, WIDE = 12;
    const cnt: Map<number, number> = new Map();
    for (const v of g) cnt.set(v, (cnt.get(v) || 0) + 1);
    const own = new Set(ring.filter((v) => (cnt.get(v) || 0) >= 5)), lane = g.map((v) => (own.has(v) ? v : -1));
    for (let scale = 1; ; scale -= 0.1) {
        const r = Float64Array.from({ length: n }, (_, i) => Math.max(1.6, rad[i] * scale));
        const busy = (v: number): number => {
            // Its busiest year alone, 16 px wide with what may stand beside it; the oldest and those of no year have a wider column.
            const a = new Float64Array(to - from + 6), one = new Float64Array(to - from + 2);
            let most = 0, pile = 0;
            for (let i = 0; i < n; i++) if (lane[i] === v) {
                const at = Math.max(0, Math.min(to, year[i] || from) - from), room = (2 * r[i] + 1.2) ** 2, c = year[i] ? at : to - from + 1;
                for (let k = 0; k < 5; k++) most = Math.max(most, a[at + k] += room);
                pile = Math.max(pile, one[c] += room / (!year[i] || year[i] <= from ? 32 : 16));
            }
            return Math.max(LEAST, most / 60, pile);
        };
        const part: Array<[number, number]> = ring.filter((v) => own.has(v)).map((v) => [v, busy(v)]);
        if (lane.includes(-1)) part.push([-1, busy(-1)]);
        const sum = part.reduce((s, p) => s + p[1], 0), lanes: WvCpLanes["lanes"] = new Map();
        let top = 8;
        for (const [v, k] of part) { const u = (h - foot - 8) * k / sum; lanes.set(v, [top, top + u]); top += u; }
        const rnd = chance(), x = new Float64Array(n), y = new Float64Array(n), X = Float64Array.from({ length: n }, (_, i) => wvCpYearX(year[i], room));
        for (let i = 0; i < n; i++) { const [a, b] = lanes.get(lane[i])!; y[i] = a + (b - a) * (0.2 + 0.6 * rnd()); }
        // Those of one year are not all at one x: nothing would push them aside.
        for (let i = 0; i < n; i++) x[i] = X[i] + rnd() - 0.5;
        const each = nearby(x, y, 2 * Math.max(...r) + 1.2, 0, 0, room.w, h);
        let deep = true, side = 0.3;
        const apart = (i: number, j: number): void => {
            const dx = x[i] - x[j], dy = y[i] - y[j], want = r[i] + r[j] + 1.2;
            if (Math.abs(dx) >= want || Math.abs(dy) >= want) return;
            const d = Math.hypot(dx, dy) || 0.1;
            if (d >= want) return;
            if (want - d > ENOUGH) deep = true;
            const u = (want - d) / 2 / d, up = (dy || 0.5) * u * 1.4;
            y[i] += up; y[j] -= up; x[i] += dx * u * side; x[j] -= dx * u * side;
        };
        const fits = (): boolean => scale <= 0.5 || wvCpTouching(x, y, r) <= n / 50;
        for (let k = 0, last = ROUNDS, off = 4; k < last && deep; k++) {
            if (clk.over()) { yield; clk.resumed(); }
            deep = false;
            each(apart);
            for (let i = 0; i < n; i++) {
                const [a, b] = lanes.get(lane[i])!, t = !year[i] || year[i] <= from ? 14 : off;
                x[i] = Math.min(Math.max(x[i], X[i] - t), X[i] + t, room.w - r[i] - 1);
                y[i] = Math.min(Math.max(y[i], a + r[i] + 1), b - r[i] - 1);
            }
            if (k >= ROUNDS) off = Math.min(WIDE, off + 0.2);
            else if (k === ROUNDS - 1 && deep && fits()) { last = 4 * ROUNDS; side = 1; }
        }
        if (fits()) return { x, y, lanes, rad: r, scale };
    }
}

// ---- a group's words ----------------------------------------------------------------

/** Words that say no subject: small words of English, French, German and Spanish, and what titles of every subject hold. */
const SMALL = new Set(("a an and are as at be by can do does during due for from has have how in into is it its of on onto or over some that the their this through to toward towards under upon using use used via versus vs was we were what when where which while who why with within without between among about after before above below against along across "
    + "new novel study studies studying analysis approach approaches method methods effect effects influence role investigation investigations result results application applications based case review recent advances introduction note notes part paper theory model models modeling modelling simulation simulations experimental experiment experiments numerical theoretical one two three first second high low large small "
    + "le la les un une des du de et en dans sur par pour au aux avec der die das und von im mit zur zum el los las y del").split(" "));
/** Films and film are one word; gas and analysis keep their s. */
const same = (w: string): string => (w.length > 4 && /[^s]s$/.test(w) && !/(us|is)$/.test(w) ? w.slice(0, -1) : w);

/** The words of a title ("TiO<sub>2</sub>" is one), and its pairs of words that stand side by side, each once: how it is counted -> how it is written. */
export function wvCpTitleWords(title: string): Map<string, string> {
    const out: Map<string, string> = new Map();
    let was = "", wasW = "";
    for (const raw of title.replace(/<\/?su[bp]\b[^>]*>/gi, "").replace(/<[^>]*>/g, " ").toLowerCase().normalize("NFC").split(/[^\p{L}\p{N}-]+/u)) {
        const w = raw.replace(/^-+|-+$/g, ""), k = same(w);
        if (w.length < 3 || SMALL.has(w) || SMALL.has(k) || /^[\d-]+$/.test(w)) { was = ""; continue; }
        out.set(k, w);
        if (was) out.set(was + " " + k, wasW + " " + w);
        was = k; wasW = w;
    }
    return out;
}

/** The words `text` (as wvCpTitleWords writes them: small letters) with the capitals `titles` give them: "crispr screens" is
 *  "CRISPR screens", "mrna" is "mRNA", "stokes flow" is "Stokes flow". Capitals inside a word count in any title but one that is all
 *  capitals; a first letter's only in a title that leaves other words small ("Thin Films in Coating" says nothing), and not that of
 *  the title's first word. */
export function wvCpWritten(text: string, titles: readonly string[]): string {
    const seen = titles.map((t) => t.replace(/<\/?su[bp]\b[^>]*>/gi, "").replace(/<[^>]*>/g, " ").normalize("NFC")).filter((t) => /\p{Ll}/u.test(t))
        .map((t) => ({ t, small: (t.match(/[\p{L}\p{N}-]+/gu) || []).slice(1).some((w) => w.length > 3 && w === w.toLowerCase() && !SMALL.has(w)), at: t.search(/[\p{L}\p{N}]/u) }));
    return text.split(" ").map((word, i) => {
        const n: Map<string, number> = new Map(), re = new RegExp("(?<![\\p{L}\\p{N}-])" + word + "(?![\\p{L}\\p{N}-])", "giu");
        for (const x of seen) for (const m of x.t.matchAll(re)) {
            if (/[\p{L}\p{N}]\p{Lu}/u.test(m[0]) || (x.small && m.index !== x.at)) n.set(m[0], (n.get(m[0]) || 0) + 1);
        }
        const w = n.size ? Array.from(n).sort((a, b) => b[1] - a[1])[0][0] : word;
        return i || /\p{Lu}/u.test(w) ? w : w[0].toUpperCase() + w.slice(1);
    }).join(" ");
}

/** What is written at a group: `n` of its `of` titles hold it. */
export interface WvCpWord { word: string; n: number; of: number }

/** The words of each group, by the titles of the papers on the map, for groups of five or more: one that stands in three titles
 *  or more, in one of five of the group's, and three times as often there as in the rest of the map; no word twice. A group with
 *  none has none: nothing is made up for it. */
export function* wvCpGroupWordsSteps(titles: string[], g: number[]): WvCbSteps<Map<number, WvCpWord>> {
    const clk = wvStepClock(), W: Array<Map<string, string>> = [], all: Map<string, number> = new Map(), by: Map<number, number[]> = new Map(), out: Map<number, WvCpWord> = new Map(), used: Set<string> = new Set();
    let N = 0;
    for (let i = 0; i < titles.length; i++) {
        if (clk.due()) { yield; clk.resumed(); }
        const w = wvCpTitleWords(titles[i]), l = by.get(g[i]);
        W.push(w);
        if (w.size) N++;
        for (const k of w.keys()) all.set(k, (all.get(k) || 0) + 1);
        if (l) l.push(i); else by.set(g[i], [i]);
    }
    for (const [v, l] of Array.from(by).filter((x) => x[1].length >= 5).sort((a, b) => b[1].length - a[1].length)) {
        if (clk.due()) { yield; clk.resumed(); }
        const n = l.filter((i) => W[i].size).length, c: Map<string, { n: number; as: Map<string, number> }> = new Map();
        for (const i of l) for (const [k, w] of W[i]) { const e = c.get(k) || { n: 0, as: new Map() }; e.n++; e.as.set(w, (e.as.get(w) || 0) + 1); c.set(k, e); }
        let best = "", most = 0;
        for (const [k, e] of c) {
            if (e.n < 3 || e.n < 0.2 * n || used.has(k)) continue;
            const here = e.n / n, rest = (all.get(k)! - e.n) / Math.max(1, N - n);
            if (here < 3 * rest) continue;
            // Two words say more than one.
            const q = (here - rest) * (k.includes(" ") ? 1.5 : 1);
            if (q > most) { most = q; best = k; }
        }
        if (!best) continue;
        for (const k of [best, ...best.split(" ")]) used.add(k);
        const e = c.get(best)!, word = Array.from(e.as).sort((a, b) => b[1] - a[1])[0][0];
        out.set(v, { word: wvCpWritten(word, l.map((i) => titles[i])), n: e.n, of: n });
    }
    return out;
}

/** Why the papers of a group are one: `of` papers, linked to one another more often than to the others (wvCpGroupsSteps). `cited`: those that
 *  three or more of its own papers cite, by how many, the most first; `hub`: without any, the paper linked to the most of them, and to how
 *  many. Papers are said by their node. */
export interface WvCpWhy { of: number; cited: Array<[number, number]>; hub: [number, number] | null }

/** For each group of five or more of `sub`, `grp` as wvCpGroupsSteps gives it. `g.way`: as lib/conn-depth.ts WvCdGraph has it. */
export function* wvCpGroupWhySteps(g: WvCpGraph & { way: Uint8Array }, sub: number[], grp: number[]): WvCbSteps<Map<number, WvCpWhy>> {
    const clk = wvStepClock(), at = new Map(sub.map((v, i) => [v, grp[i]])), by: Map<number, number[]> = new Map(), out: Map<number, WvCpWhy> = new Map();
    sub.forEach((v, i) => { const l = by.get(grp[i]); if (l) l.push(v); else by.set(grp[i], [v]); });
    for (const [k, l] of by) {
        if (l.length < 5) continue;
        const cited: Array<[number, number]> = [];
        let hub: [number, number] | null = null;
        for (const v of l) {
            if (clk.due()) { yield; clk.resumed(); }
            let citing = 0, all = 0;
            for (let e = g.off[v]; e < g.off[v + 1]; e++) if (at.get(g.to[e]) === k) { all++; if (g.way[e] & 2) citing++; }
            if (citing >= 3) cited.push([v, citing]);
            if (all >= 3 && (!hub || all > hub[1])) hub = [v, all];
        }
        out.set(k, { of: l.length, cited: cited.sort((a, b) => b[1] - a[1]), hub: cited.length ? null : hub });
    }
    return out;
}
