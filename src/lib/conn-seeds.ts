// Several papers in the center of the Connections window's map, the seeds (MJT 2026-12-26: "I want to be able to add a paper to the
// seeds, or recenter the graph to that paper"): how close each paper is to all of them, where they stand in the middle, and
// which of them a paper is linked to. Pure, in steps. With ONE seed it is lib/conn-view.ts itself: the same numbers and places.
//
// CLOSENESS. For each seed, every way of one to three links, as for one (lib/conn-places.ts); no way passes through another seed:
// what is linked to that one is counted there. Then, for a paper with the strengths s1, s2... to the seeds,
//     S = mean(T) * ( sqrt(s1 / T1) + sqrt(s2 / T2) + ... )^2 ,   T: what the strengths of a seed sum to.
//   - over T: each seed has the same say. Without it a seed with 200 links fills the map and one with 10 is not seen on it.
//   - the root: with the same share of two seeds a paper has (1 + 1)^2 = 4, with twice that share of one alone 2. So of two papers whose
//     shares sum to the same, the one linked to several seeds is nearer; and one linked to a single seed is still on the map (with a
//     product it would not be). More of any seed is never farther.
// On a real library (47,195 works, 316,344 links) it brought back more of the papers held out than the plain sum, for 2 and for 5 seeds.

import { wvStepClock } from "./ref-citedby";
import type { WvCbSteps } from "./ref-citedby";
import { wvCdBetween, wvCdCitedSteps, wvCdTogetherSteps, wvCdWay } from "./conn-depth";
import type { WvCdGraph } from "./conn-depth";
import { wvCpByRank, wvCpGroupsSteps, wvCpPlaceSteps } from "./conn-places";
import type { WvCpGraph } from "./conn-places";
import { wvCvBaseSteps, wvCvCloserOf, wvCvHalf, wvCvLayoutSteps } from "./conn-view";
import type { WvCvAsk, WvCvBase, WvCvCloser, WvCvLayout } from "./conn-view";
import { wvLtHistGone } from "./people-tree";
import type { WvLtHistory } from "./people-tree";

// ---- the set ------------------------------------------------------------------------

/** The most papers in the center. */
export const WV_CS_MOST = 20;
/** `list` with `x` at its end; null when it is full. One that is there keeps its place. */
export function wvCsAdd<T>(list: T[], x: T): T[] | null { return list.includes(x) ? list : list.length >= WV_CS_MOST ? null : [...list, x]; }
/** Without `x`; the last one stays. */
export function wvCsDrop<T>(list: T[], x: T): T[] { return list.length > 1 && list.includes(x) ? list.filter((y) => y !== x) : list; }

/** A step of Back and Forward: the items in the center, in the order they were added. */
export const wvCsKey = (ids: number[]): string => ids.join(",");
export const wvCsIds = (key: string): number[] => key.split(",").map(Number).filter((id) => id > 0);
/** All that were asked for at a step that has only the first of them in the center, by that step. */
export type WvCsAsked = Map<string, number[]>;
/** The step for `ids`: as many as there is room for. */
export function wvCsAsk(asked: WvCsAsked, ids: number[]): string {
    const key = wvCsKey(ids.slice(0, WV_CS_MOST));
    if (ids.length > WV_CS_MOST) asked.set(key, ids); else asked.delete(key);
    return key;
}
/** Back and Forward without the items that are not `there` any more: gone from every set they were in, and a set of them alone with it.
 *  When no set would be left, the last stays. */
export function wvCsHistGone(h: WvLtHistory, there: (id: number) => boolean, asked: WvCsAsked = new Map()): WvLtHistory {
    const gone = new Set([...new Set([...h.list.flatMap(wvCsIds), ...Array.from(asked.values()).flat()])].filter((id) => !there(id)));
    if (gone.size) for (const k of new Set(h.list)) {
        const ids = wvCsIds(k), left = ids.filter((id) => !gone.has(id)), key = wvCsKey(left), all = asked.get(k), rest = all && all.filter((id) => !gone.has(id));
        if (left.length < ids.length) { h = wvLtHistGone(h, k, key || null) || h; asked.delete(k); }
        if (rest) { if (key && rest.length > left.length) asked.set(key, rest); else asked.delete(key); }
    }
    return h;
}
/** Two copies of one work are one paper in the center, the first of them, and count once: Back and Forward with that at the step it is
 *  on; null when it has none. `work`: the work of an item, where it is known. */
export function wvCsOnce(h: WvLtHistory, asked: WvCsAsked, work: { get(id: number): number | undefined }): WvLtHistory | null {
    const key = h.list[h.at], all = asked.get(key) || wvCsIds(key), seen: Set<number> = new Set();
    const once = all.filter((id) => { const w = work.get(id); if (w === undefined) return true; const first = !seen.has(w); seen.add(w); return first; });
    if (once.length === all.length) return null;
    asked.delete(key);
    return wvLtHistGone(h, key, wvCsAsk(asked, once));
}

// ---- closeness ----------------------------------------------------------------------

/** How often a walk that starts again from the seeds is on each paper, all of them alike (wvCpWalkSteps, for several). */
function* walkSteps(g: WvCpGraph, seeds: number[], back = 0.2, rounds = 40): WvCbSteps<Float64Array> {
    const clk = wvStepClock();
    let p = new Float64Array(g.n);
    for (const c of seeds) p[c] = 1 / seeds.length;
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
        for (const c of seeds) q[c] += (back + lost * (1 - back)) / seeds.length;
        p = q;
    }
    return p;
}

/** Each paper's closeness to all the `seeds` (none twice); 0 for the seeds. `far`: papers further than three links from every one are put
 *  in an order too, far below. */
export function* wvCsStrengthSteps(g: WvCpGraph, seeds: number[], far: boolean): WvCbSteps<Float64Array> {
    const clk = wvStepClock(), { n, off, to } = g, center = new Uint8Array(n), w = new Float64Array(n);
    const walk = far ? yield* walkSteps(g, seeds) : null;
    clk.resumed();
    for (const c of seeds) center[c] = 1;
    for (let a = 0; a < n; a++) w[a] = 1 / Math.sqrt(off[a + 1] - off[a]);
    const all = new Float64Array(n), s = new Float64Array(n), two = new Float64Array(n), one = new Uint8Array(n);
    let sum = 0;
    for (const c of seeds) {
        s.fill(0);
        two.fill(0);
        one.fill(0);
        for (let k = off[c]; k < off[c + 1]; k++) if (!center[to[k]]) one[to[k]] = 1;
        for (let k = off[c]; k < off[c + 1]; k++) {
            if (clk.due()) { yield; clk.resumed(); }
            const a = to[k];
            if (!center[a]) for (let i = off[a]; i < off[a + 1]; i++) two[to[i]] += w[a];
        }
        for (let b = 0; b < n; b++) {
            if (clk.due()) { yield; clk.resumed(); }
            if (center[b]) continue;
            s[b] += one[b] + two[b];
            if (!two[b]) continue;
            // Not the way that came to b from e itself.
            for (let i = off[b]; i < off[b + 1]; i++) { const e = to[i]; s[e] += (two[b] - (one[e] ? w[e] : 0)) * w[b]; }
        }
        if (clk.over()) { yield; clk.resumed(); }
        let T = 0;
        for (let i = 0; i < n; i++) if (!center[i]) T += s[i];
        // Linked to nothing but the other seeds: it says nothing.
        if (!T) continue;
        sum += T;
        for (let i = 0; i < n; i++) if (s[i] > 0 && !center[i]) all[i] += Math.sqrt(s[i] / T);
        if (clk.over()) { yield; clk.resumed(); }
    }
    // Those alone that no way of three links leads to: papers linked alike stay as close as each other (conn-places.ts too).
    for (let i = 0; i < n; i++) all[i] = center[i] ? 0 : all[i] > 0 ? all[i] * all[i] * sum / seeds.length : walk ? 1e-6 * walk[i] : 0;
    return all;
}

/** The links of the shortest way from any seed, 0 for the seeds, -1 when there is none. */
function* reachSteps(g: WvCpGraph, seeds: number[]): WvCbSteps<Int16Array> {
    const clk = wvStepClock(), dist = new Int16Array(g.n).fill(-1);
    for (const c of seeds) dist[c] = 0;
    for (let d = 1, edge = seeds.slice(); edge.length; d++) {
        const next: number[] = [];
        for (const i of edge) {
            if (clk.due()) { yield; clk.resumed(); }
            for (let k = g.off[i]; k < g.off[i + 1]; k++) if (dist[g.to[k]] < 0) { dist[g.to[k]] = d; next.push(g.to[k]); }
        }
        edge = next;
    }
    return dist;
}

/** What wvCvBaseSteps finds for one paper, for the `seeds`: exactly that for one. */
export function* wvCsBaseSteps(g: WvCdGraph, seeds: number[], most: number): WvCbSteps<WvCvBase> {
    if (seeds.length === 1) return yield* wvCvBaseSteps(g, seeds[0], most);
    let s = yield* wvCsStrengthSteps(g, seeds, false), near = 0;
    for (let i = 0; i < g.n; i++) if (s[i] > 0) near++;
    if (near < most) s = yield* wvCsStrengthSteps(g, seeds, true);
    const reach = yield* reachSteps(g, seeds), cited = yield* wvCdCitedSteps(g), order: number[] = [];
    for (let i = 0; i < g.n; i++) if (reach[i] > 0) order.push(i);
    order.sort((a, b) => s[b] - s[a] || reach[a] - reach[b] || a - b);
    return { s, reach, cited, order };
}

// ---- the middle ---------------------------------------------------------------------

/** Up to so many seeds stand with their names; more, without. */
export const WV_CS_NAMED = 6;
/** The widest a name in the middle is written (px); a longer one is cut. */
export const WV_CS_NAME_W = 110;
const ONE_R = 15, ONE_HOLE = 0.1, LIST_R = 8, LIST_X = -49, LIST_STEP = 24, GRID_R = 7, GRID_STEP = 20, GRID_WIDE = 5, NAME_H = 16, HOLE_MOST = 0.5;

export interface WvCsBox { x: number; y: number; w: number; h: number }
/** From the map's middle, px. `r`: without its ring. `name`: null for one seed, whose name goes where no dot is (wvCmClear), and
 *  when there is no room for names. */
export interface WvCsSpot { x: number; y: number; r: number; name: WvCsBox | null }
/** `label`: where "12 papers" is written when the names are not. `hole`: the part of the map no other paper stands in (WvCpRoom.hole). */
export interface WvCsMiddle { spots: WvCsSpot[]; label: WvCsBox | null; hole: number }

/** Where the seeds stand, in the order they were added. ONE: in the middle, as ever. TWO to SIX: a list, one under the other, the name at
 *  the right of each: the names cover nothing and are read at once. MORE: rows of five without names; those are at the top of the
 *  window, and under the pointer. A seed keeps its side of the others: one that comes goes under them, one that goes closes the gap, and
 *  the rest move by half a line. `names`: their widths; `label`: that of "12 papers"; `X`, `Y`: half the map (wvCvHalf). */
export function wvCsMiddle(names: number[], label: number, X: number, Y: number): WvCsMiddle {
    const n = names.length;
    if (n <= 1) return { spots: names.map(() => ({ x: 0, y: 0, r: ONE_R, name: null })), label: null, hole: ONE_HOLE };
    // The ellipse around the corner that is the farthest out, and a little air.
    const around = (boxes: WvCsBox[]): number => Math.max(...boxes.flatMap((b) => [b.x, b.x + b.w].flatMap((x) => [b.y, b.y + b.h].map((y) => Math.hypot((Math.abs(x) + 6) / X, (Math.abs(y) + 6) / Y)))));
    const dot = (s: WvCsSpot): WvCsBox => ({ x: s.x - s.r - 3, y: s.y - s.r - 3, w: 2 * s.r + 6, h: 2 * s.r + 6 });
    if (n <= WV_CS_NAMED) {
        const spots = names.map((w, i): WvCsSpot => { const y = (i - (n - 1) / 2) * LIST_STEP; return { x: LIST_X, y, r: LIST_R, name: { x: LIST_X + LIST_R + 6, y: y - NAME_H / 2, w: Math.min(w, WV_CS_NAME_W), h: NAME_H } }; });
        const hole = around(spots.flatMap((s) => [dot(s), s.name!]));
        if (hole <= HOLE_MOST) return { spots, label: null, hole: Math.max(ONE_HOLE, hole) };
    }
    const rows = Math.ceil(n / GRID_WIDE), high = rows * GRID_STEP + NAME_H, wide = (Math.min(n, GRID_WIDE) - 1) / 2;
    const spots = names.map((_w, i): WvCsSpot => ({ x: (i % GRID_WIDE - wide) * GRID_STEP, y: (Math.floor(i / GRID_WIDE) + 0.5) * GRID_STEP - high / 2, r: GRID_R, name: null }));
    const under = { x: -label / 2, y: high / 2 - NAME_H, w: label, h: NAME_H };
    return { spots, label: under, hole: Math.max(ONE_HOLE, Math.min(HOLE_MOST, around([...spots.map(dot), under]))) };
}

/** "Through Time": each seed stands at its year; this is how high, in their order, so that two of one year do not cover each other. */
export function wvCsHeights(n: number, h: number, foot = 34): number[] {
    const mid = (h - foot) / 2, step = Math.min(LIST_STEP, Math.max(0, h - foot - 40) / Math.max(1, n - 1));
    return Array.from({ length: n }, (_, i) => mid + (i - (n - 1) / 2) * step);
}

/** The places of the papers around the seeds: wvCvLayoutSteps itself for one, and by the years. For several, the same with the hole of
 *  the middle (wvCsMiddle), the rest of the map filled as evenly. `years`: the seeds'; where the distance is that of the years, it is that to
 *  the nearest of them. `a.mid`: any seed. */
export function* wvCsLayoutSteps(a: WvCvAsk, seeds: number[], years: number[], hole: number): WvCbSteps<WvCvLayout> {
    if (seeds.length === 1) return yield* wvCvLayoutSteps(a);
    if (a.pos === "time") return yield* wvCvLayoutSteps({ ...a, year: Math.max(...years) });
    const { g, sub, w, h } = a, { X, Y } = wvCvHalf(w, h), n = sub.length;
    let on: WvCpGraph = g, grp: number[] | undefined, none = -1;
    if (a.pos === "together") {
        const both = on = yield* wvCdTogetherSteps(g, sub);
        grp = yield* wvCpGroupsSteps(both, sub, a.mid);
        none = n;
        grp = grp.map((v, i) => (both.off[sub[i] + 1] === both.off[sub[i]] ? none : v));
    }
    else if (a.pos === "collection" && a.colls) {
        const id: Map<number, number> = new Map();
        none = n;
        grp = a.colls.map((c) => { if (c < 0) return none; if (!id.has(c)) id.set(c, id.size); return id.get(c)!; });
    }
    let by: ArrayLike<number> = a.s;
    if (a.dist === "years") {
        const known = years.filter((y) => y > 0), v = new Float64Array(g.n);
        sub.forEach((p, i) => { v[p] = a.years[i] && known.length ? 10000 - Math.min(...known.map((y) => Math.abs(a.years[i] - y))) : 1; });
        by = v;
    }
    // Without a meaning: spread as around one paper (wvCvLayoutSteps), each free to go where its group has room.
    const free = a.dist === "none", from = free ? sub.map((_p, i) => Math.sqrt(((i * 7919 + 13) % n + 0.5) / n)) : wvCpByRank(sub, by);
    // The rank's root fills a whole ellipse evenly; around a hole, the same number of papers for the same area is this.
    const dist = Array.from(from, (d) => (Math.sqrt(hole * hole + (1 - hole * hole) * d * d) - hole) / (1 - hole));
    const P = yield* wvCpPlaceSteps(on, a.mid, sub, dist, a.rad, { X, Y, hole, tol: free ? 1 : a.dist === "years" ? 0.06 : 0.02, grp });
    return { sub, at: new Map(sub.map((p, i) => [p, i])), x: P.x, y: P.y, rad: Float64Array.from(a.rad), grp: P.g, ring: P.ring, none, lanes: null, X, Y };
}

// ---- one paper and the seeds --------------------------------------------------------

/** The lines of the map: each paper linked directly to a seed, with those seeds and the way seen from the seed (1 it cites the paper, 2 the
 *  paper cites it, 3 both); `among`: the links from one seed to another, each once. */
export function wvCsDirect(g: WvCdGraph, seeds: number[]): { papers: Map<number, Array<{ seed: number; way: number }>>; among: Array<{ from: number; to: number; way: number }> } {
    const papers: Map<number, Array<{ seed: number; way: number }>> = new Map(), among: Array<{ from: number; to: number; way: number }> = [], at = new Map(seeds.map((c, i) => [c, i]));
    seeds.forEach((seed, k) => {
        for (let i = g.off[seed]; i < g.off[seed + 1]; i++) {
            const p = g.to[i], way = g.way[i], other = at.get(p);
            if (other !== undefined) { if (other > k) among.push({ from: seed, to: p, way }); continue; }
            const l = papers.get(p);
            if (l) l.push({ seed, way }); else papers.set(p, [{ seed, way }]);
        }
    });
    return { papers, among };
}

/** Which seeds paper `i` is linked to, and how: directly (`way`, seen from the seed; 0: not), and `through` which papers linked to both.
 *  The one it is linked to the most first; none for a seed it is only linked to by three links or more. Another seed is no paper
 *  between. */
export function wvCsLinks(g: WvCdGraph, seeds: number[], i: number): Array<{ seed: number; way: number; through: number[] }> {
    const center = new Set(seeds), out: Array<{ seed: number; way: number; through: number[]; much: number }> = [];
    for (const seed of seeds) {
        if (seed === i) continue;
        const way = wvCdWay(g, seed, i), through = wvCdBetween(g, seed, i).filter((k) => !center.has(k));
        if (way || through.length) out.push({ seed, way, through, much: through.reduce((s, k) => s + 1 / Math.sqrt(g.off[k + 1] - g.off[k]), way ? 1 : 0) });
    }
    return out.sort((a, b) => b.much - a.much).map(({ seed, way, through }) => ({ seed, way, through }));
}

/** Of the papers linked directly to a seed (`of`, `i` too when it is one), how many are less close than `i`: wvCvCloserThan, for several. */
export function wvCsCloserThan(g: WvCdGraph, seeds: number[], s: Float64Array, i: number): WvCvCloser {
    return wvCvCloserOf(Array.from(wvCsDirect(g, seeds).papers.keys()), s, i);
}
