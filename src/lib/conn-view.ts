// What the round map of the Connections window shows and how it is read (MJT 2026-12-25 18:48, exchangeable meanings): what a
// dot's size, its distance and its position say, the four views that set the three at once, and the layout they lead to
// (lib/conn-places.ts finds the places). Pure, in steps.

import { wvStepClock } from "./ref-citedby";
import type { WvCbSteps } from "./ref-citedby";
import { wvCdCitedSteps, wvCdLinked, wvCdReachSteps, wvCdTogetherSteps, wvCdWay } from "./conn-depth";
import type { WvCdGraph } from "./conn-depth";
import { wvCpDirsSteps, wvCpAddSteps, wvCpByRank, wvCpCloser, wvCpGroupsSteps, wvCpLanesSteps, wvCpPlaceSteps, wvCpStrengthSteps } from "./conn-places";
import type { WvCpDirs, WvCpLanesRoom } from "./conn-places";
import { WV_CV_SIZES } from "./conn-scale";
import type { WvCvSize } from "./conn-scale";

// ---- the choices ----------------------------------------------------------------------

export const WV_CV_DISTS = ["ways", "years", "none"] as const;
export const WV_CV_POSITIONS = ["linked", "together", "time", "collection"] as const;
export const WV_CV_VIEWS = ["matters", "time", "missing", "worked"] as const;
export type WvCvDist = typeof WV_CV_DISTS[number];
export type WvCvPos = typeof WV_CV_POSITIONS[number];
export type WvCvView = typeof WV_CV_VIEWS[number];
/** `view`: "" for a choice of one's own, which none of the four is. */
export interface WvCvChoice { view: WvCvView | ""; size: WvCvSize; dist: WvCvDist; pos: WvCvPos }

/** What a view sets. */
export function wvCvView(view: WvCvView): WvCvChoice {
    return { view, size: view === "worked" ? "notes" : "cited", dist: view === "time" ? "none" : "ways", pos: view === "time" ? "time" : "linked" };
}
/** The choice `c` is a view when it is all that view says, whoever made it: Position = Time is "Through Time". Two views do more than
 *  the three menus say (the others step back; the works in no library alone), so those are only pressed. */
function named(c: WvCvChoice): WvCvChoice { return (["matters", "time"] as const).map(wvCvView).find((v) => v.size === c.size && v.dist === c.dist && v.pos === c.pos) || c; }
/** A menu changed by hand. Left to right is time: the distance has no meaning then, and has one again after it. */
export function wvCvSet(c: WvCvChoice, menu: "size" | "dist" | "pos", value: string): WvCvChoice {
    const next = { ...c, view: "" as const, [menu]: value } as WvCvChoice;
    if (menu === "pos" && value !== c.pos) next.dist = value === "time" ? "none" : c.pos === "time" ? "ways" : c.dist;
    return named(next);
}
/** As kept in one setting; what is not understood is the first view. */
export function wvCvWrite(c: WvCvChoice): string { return [c.view, c.size, c.dist, c.pos].join(" "); }
export function wvCvRead(text: string): WvCvChoice {
    const [view, size, dist, pos] = text.split(" "), has = (l: readonly string[], v: string): boolean => l.includes(v);
    if (has(WV_CV_VIEWS, view)) return wvCvView(view as WvCvView);
    if (view === "" && has(WV_CV_SIZES, size) && has(WV_CV_DISTS, dist) && has(WV_CV_POSITIONS, pos)) return named({ view: "", size, dist: pos === "time" ? "none" : dist, pos } as WvCvChoice);
    return wvCvView("matters");
}

/** The cursor: from few to many by equal shares. `t`: 0 to 1. */
export function wvCvSlide(t: number, lo: number, hi: number): number { return Math.round(lo * Math.pow(hi / lo, Math.max(0, Math.min(1, t)))); }
export function wvCvSlideAt(n: number, lo: number, hi: number): number { return hi <= lo ? 1 : Math.max(0, Math.min(1, Math.log(n / lo) / Math.log(hi / lo))); }

// ---- the papers around one -------------------------------------------------------------

/** `s`: each paper's strength; `reach`: the links of its shortest way; `cited`: how many of the user's papers cite it; `order`:
 *  the papers some way leads to, strongest first. */
export interface WvCvBase { s: Float64Array; reach: Int16Array; cited: Int32Array; order: number[] }

export function* wvCvBaseSteps(g: WvCdGraph, mid: number, most: number): WvCbSteps<WvCvBase> {
    let s = yield* wvCpStrengthSteps(g, mid, false), near = 0;
    for (let i = 0; i < g.n; i++) if (s[i] > 0) near++;
    // Not enough within three links: those further away in an order of their own.
    if (near < most) s = yield* wvCpStrengthSteps(g, mid, true);
    const reach = yield* wvCdReachSteps(g, mid), cited = yield* wvCdCitedSteps(g), order: number[] = [];
    for (let i = 0; i < g.n; i++) if (reach[i] > 0) order.push(i);
    order.sort((a, b) => s[b] - s[a] || reach[a] - reach[b] || a - b);
    return { s, reach, cited, order };
}

/** How paper `i` is linked to the middle: directly (wvCdWay seen from the middle), and through how many papers linked to both. */
export function wvCvWays(g: WvCdGraph, mid: number, i: number): { way: number; through: number[] } {
    const mine = new Set(wvCvAround(g, mid));
    return { way: wvCdWay(g, mid, i), through: wvCvAround(g, i).filter((k) => mine.has(k)) };
}
export function wvCvAround(g: WvCdGraph, i: number): number[] { return Array.from(g.to.subarray(g.off[i], g.off[i + 1])); }

/** Of the papers linked directly to the middle (`of`, `i` too when it is one), how many are less strongly connected than `i`.
 *  "first": it is one of them and before all others; "all": it is none of them and before them all. */
export function wvCvCloserThan(g: WvCdGraph, mid: number, s: Float64Array, i: number): WvCvCloser { return wvCvCloserOf(wvCvAround(g, mid), s, i); }
export interface WvCvCloser { n: number; of: number; place: "first" | "all" | "some" }
/** The same, of the papers `near`. */
export function wvCvCloserOf(near: number[], s: Float64Array, i: number): WvCvCloser {
    const others = near.filter((k) => k !== i), n = others.filter((k) => s[k] < s[i]).length;
    return { n, of: near.length, place: n < others.length ? "some" : others.length < near.length ? "first" : "all" };
}

/** The first `n` of `order` that are `ok`. */
export function wvCvFirst(order: number[], n: number, ok: (i: number) => boolean): number[] {
    const out: number[] = [];
    for (const i of order) { if (out.length >= n) break; if (ok(i)) out.push(i); }
    return out;
}

// ---- the layout ------------------------------------------------------------------------

/** Has the group that is none a name on the round map? Only where the groups are the user's own, "In No Collection": placed by citations, those
 *  papers stand all around and the word would name a region that is none (MJT 2026-12-27, "Why Others only appears after filtering?"). `L`: the
 *  places before any filter, so that a filter neither brings the word nor takes it. */
export function wvCvNoneNamed(pos: WvCvPos, L: { grp: number[]; none: number }): boolean { return pos === "collection" && L.none >= 0 && L.grp.filter((g) => g === L.none).length >= WV_CV_GROUP; }
/** So many papers of a group on the map, and it is named. */
export const WV_CV_GROUP = 5;

/** Of the groups `grp` of a layout, the one with the most of the papers `mine`; of two with as many, the one they are more of; -1: none has any.
 *  `none`: the group that is none, which is not taken for one. */
export function wvCvSameGroup(mine: boolean[], grp: number[], none: number): number {
    const n: Map<number, [number, number]> = new Map();
    grp.forEach((g, k) => { if (g < 0 || g === none) return; const c = n.get(g) || [0, 0]; if (mine[k]) c[0]++; c[1]++; n.set(g, c); });
    let best = -1, had = [0, 0];
    for (const [g, c] of n) if (c[0] && (c[0] > had[0] || (c[0] === had[0] && (c[1] < had[1] || (c[1] === had[1] && g < best))))) { best = g; had = c; }
    return best;
}

/** The papers `sub` with their places. From the middle (0, 0), or, by the years (`lanes`), from the map's corner. `none`: the
 *  number of the group that is none ("Not Cited Together Yet", "In No Collection"), else -1. */
export interface WvCvLayout {
    sub: number[]; at: Map<number, number>; x: Float64Array; y: Float64Array; rad: Float64Array; grp: number[]; ring: number[]; none: number;
    lanes: { room: WvCpLanesRoom; top: Map<number, [number, number]>; scale: number } | null;
    X: number; Y: number;
}
export interface WvCvAsk {
    g: WvCdGraph; mid: number; s: Float64Array;
    /** The papers to place, strongest first, their radii, their years (0: not known); their collection, for that position (-1: in none). */
    sub: number[]; rad: number[]; years: number[]; colls: number[] | null;
    dist: WvCvDist; pos: WvCvPos; year: number;
    /** The directions, when they are known (wvCvDirsSteps). */
    dirs?: WvCvDirs;
    /** The map's size. */
    w: number; h: number;
}

/** Half the width and height the dots may use; on the lowest map no less than this. More would put dots past its border (60 did, on 121 px). */
export const WV_CV_LEAST = 8;
export const wvCvHalf = (w: number, h: number): { X: number; Y: number } => ({ X: Math.max(WV_CV_LEAST, w / 2 - 12), Y: Math.max(WV_CV_LEAST, h / 2 - 20) });

/** The years the time view goes from and to: one paper in twenty is older than its left end. */
export function wvCvSpan(years: number[], own: number): { from: number; to: number } {
    const l = [...years, own].filter((y) => y > 0).sort((a, b) => a - b);
    if (!l.length) return { from: 2000, to: 2010 };
    const to = l[l.length - 1], from = Math.floor(l[Math.floor((l.length - 1) * 0.05)] / 10) * 10;
    return { from: Math.min(from, to - 10), to };
}

/** The direction of each of `sub` for a position (and its collection, `colls`): the same for every distance and size, and for the
 *  years, which take the groups alone. `none`: as WvCvLayout's. */
export interface WvCvDirs extends WvCpDirs { none: number }
/** Under what the directions are kept: the round `sig`, the position, its papers and their collections, all written out. A hash that leaves
 *  the marks out (lib/ref-choices.ts wvRcHash) took "-1", in no collection, for collection 1: the papers of a library that had come kept the
 *  directions they had without it. */
export const wvCvDirsKey = (sig: string, pos: WvCvPos, sub: number[], colls: number[] | null): string => [sig, pos === "time" ? "linked" : pos, sub.join(","), colls ? colls.join(",") : ""].join("|");
export function* wvCvDirsSteps(a: Pick<WvCvAsk, "g" | "mid" | "sub" | "colls" | "pos">): WvCbSteps<WvCvDirs> {
    const { g, mid, sub } = a, n = sub.length;
    let on: { n: number; off: Int32Array; to: Int32Array } = g, grp: number[] | undefined, none = -1;
    if (a.pos === "together") {
        on = yield* wvCdTogetherSteps(g, sub);
        grp = yield* wvCpGroupsSteps(on, sub, mid);
        none = n;
        for (let i = 0; i < n; i++) if (on.off[sub[i] + 1] === on.off[sub[i]]) grp[i] = none;
    }
    else if (a.pos === "collection" && a.colls) {
        const id: Map<number, number> = new Map();
        none = n;
        grp = a.colls.map((c) => { if (c < 0) return none; if (!id.has(c)) id.set(c, id.size); return id.get(c)!; });
    }
    return { ...(yield* wvCpDirsSteps(on, mid, sub, grp)), none };
}

export function* wvCvLayoutSteps(a: WvCvAsk): WvCbSteps<WvCvLayout> {
    const { g, mid, sub, rad, w, h } = a, { X, Y } = wvCvHalf(w, h), n = sub.length, dirs = a.dirs || (yield* wvCvDirsSteps(a)), none = dirs.none;
    let dist: ArrayLike<number>, tol = 0.02;
    if (a.dist === "years") {
        const v: Record<number, number> = {};
        sub.forEach((p, i) => { v[p] = a.years[i] && a.year ? 10000 - Math.abs(a.years[i] - a.year) : 1; });
        dist = wvCpByRank(sub, v as unknown as ArrayLike<number>);
        tol = 0.06;
    }
    else if (a.dist === "none") { dist = sub.map((_p, i) => Math.sqrt(((i * 7919 + 13) % n + 0.5) / n)); tol = 1; }
    else dist = wvCpByRank(sub, a.s);
    const P = yield* wvCpPlaceSteps(g, mid, sub, dist, rad, { X, Y, tol, dirs, rounds: a.pos === "time" ? 0 : 220 });
    const at = new Map(sub.map((p, i) => [p, i]));
    if (a.pos !== "time") return { sub, at, x: P.x, y: P.y, rad: Float64Array.from(rad), grp: P.g, ring: P.ring, none, lanes: null, X, Y };
    const room = { w, h, ...wvCvSpan(a.years, a.year) }, L = yield* wvCpLanesSteps(a.years, P.g, P.ring, rad, room);
    return { sub, at, x: L.x, y: L.y, rad: L.rad, grp: P.g, ring: P.ring, none, lanes: { room, top: L.lanes, scale: L.scale }, X, Y };
}

/** Further papers that a filter lets in, outside those of `L` that stay. By the years, everything is placed anew by the caller. */
export function* wvCvMoreSteps(g: WvCdGraph, L: WvCvLayout, stay: number[], extra: number[], rad: number[]): WvCbSteps<Map<number, [number, number, number]>> {
    const got = yield* wvCpAddSteps(g, L.sub, { x: L.x, y: L.y, g: L.grp, ring: L.ring }, L.rad, stay, extra, rad, { X: L.X, Y: L.Y });
    return new Map(extra.map((p, j) => [p, [got.x[j], got.y[j], got.g[j]]]));
}

/** What the places are multiplied by for the ones shown to fill the map, and the dots, which only shrink. `fit`: what they were placed
 *  with (wvCpFit): fewer of them have room for larger ones. */
export function wvCvZoom(x: number[], y: number[], X: number, Y: number, fit = 1): { zoom: number; dots: number } {
    if (!x.length) return { zoom: 1, dots: fit };
    const zoom = Math.max(0.6, Math.min(8, wvCpCloser(x, y, x.length, X, Y)));
    return { zoom, dots: Math.min(1, fit * zoom) };
}

/** How strong a line is drawn when there are `n`: the more, the fainter, so that the dots are read first. */
export function wvCvLineShade(n: number): number { return n <= 24 ? 0.62 : Math.max(0.13, 0.62 * Math.sqrt(24 / n)); }

// ---- around the dots -------------------------------------------------------------------

export interface WvCvDot { x: number; y: number; r: number }

/** Places for `n` small squares about 60 px from `mid`, side by side, where the fewest dots are. */
export function wvCvSquares(n: number, mid: { x: number; y: number }, dots: WvCvDot[], far = 60): Array<{ x: number; y: number }> {
    const step = 2 * Math.asin(Math.min(1, 11 / far)), near = dots.filter((d) => Math.hypot(d.x - mid.x, d.y - mid.y) < far + 14 + d.r);
    let best = 0, least = Infinity;
    for (let k = 0; k < 48; k++) {
        const first = -Math.PI / 2 + 2 * Math.PI * k / 48;
        let hit = 0;
        for (let i = 0; i < n; i++) {
            const x = mid.x + far * Math.cos(first + i * step), y = mid.y + far * Math.sin(first + i * step);
            for (const d of near) if (Math.hypot(d.x - x, d.y - y) < d.r + 9) hit++;
        }
        // The name of the middle is under it.
        const turn = first + (n - 1) / 2 * step, down = Math.sin(turn) > 0.5 ? 1.5 : 0;
        if (hit + down < least - 1e-9) { least = hit + down; best = first; }
    }
    return Array.from({ length: n }, (_, i) => ({ x: mid.x + far * Math.cos(best + i * step), y: mid.y + far * Math.sin(best + i * step) }));
}

export interface WvCvBox { x: number; y: number; w: number; h: number }
const meets = (a: WvCvBox, b: WvCvBox): boolean => a.x < b.x + b.w + 3 && b.x < a.x + a.w + 3 && a.y < b.y + b.h && b.y < a.y + a.h;

/** Each group's words at the map's edge, in its direction: as near to there as they cover no dot, inside the map and over no other words;
 *  with no such place within WORD_FAR px, where they cover the fewest. `words`: their width, and the dots of the group. A grid of the
 *  covered cells, summed once, answers for every place at the same small cost, whatever the number of dots. `never`: places where no words go,
 *  whatever is there (the band at the border). */
const WORD_H = 18, WORD_FAR = 130, CELL = 4;
export function wvCvWords(words: Array<{ key: number; w: number; own: WvCvDot[] }>, dots: WvCvDot[], mid: { x: number; y: number }, X: number, Y: number, size: { w: number; h: number }, taken: WvCvBox[] = [], never: ((b: WvCvBox) => boolean) | null = null): Map<number, WvCvBox> {
    const out: Map<number, WvCvBox> = new Map(), boxes = taken.slice(), H = WORD_H, W = Math.ceil(size.w / CELL) + 1, T = Math.ceil(size.h / CELL) + 1, sum = new Int32Array((W + 1) * (T + 1));
    const cell = (v: number, most: number): number => Math.max(0, Math.min(most - 1, Math.floor(v / CELL)));
    for (const d of dots) for (let j = cell(d.y - d.r, T); j <= cell(d.y + d.r, T); j++) for (let i = cell(d.x - d.r, W); i <= cell(d.x + d.r, W); i++) sum[(j + 1) * (W + 1) + i + 1] = 1;
    for (let j = 1; j <= T; j++) for (let i = 1; i <= W; i++) sum[j * (W + 1) + i] += sum[(j - 1) * (W + 1) + i] + sum[j * (W + 1) + i - 1] - sum[(j - 1) * (W + 1) + i - 1];
    const under = (b: WvCvBox): number => {
        const i = cell(b.x, W), j = cell(b.y, T), k = cell(b.x + b.w, W) + 1, l = cell(b.y + b.h, T) + 1;
        return sum[l * (W + 1) + k] - sum[j * (W + 1) + k] - sum[l * (W + 1) + i] + sum[j * (W + 1) + i];
    };
    for (const g of words) {
        let c = 0, s = 0;
        for (const d of g.own) { const a = Math.atan2((d.y - mid.y) / Y, (d.x - mid.x) / X); c += Math.cos(a); s += Math.sin(a); }
        const turn = Math.atan2(s, c), right = Math.max(4, size.w - g.w - 4), foot = Math.max(2, size.h - H - 2);
        const x0 = Math.max(4, Math.min(right, mid.x + X * 1.02 * Math.cos(turn) - g.w / 2 - g.w / 4 * Math.cos(turn))), y0 = Math.max(2, Math.min(foot, mid.y + Y * 1.02 * Math.sin(turn) - H / 2));
        let best: WvCvBox | null = null, least = Infinity;
        for (let dy = -WORD_FAR; dy <= WORD_FAR; dy += CELL) for (let dx = -WORD_FAR; dx <= WORD_FAR; dx += CELL) {
            const off = Math.hypot(dx, dy), x = x0 + dx, y = y0 + dy;
            if (off > WORD_FAR || off / WORD_FAR >= least || x < 4 || x > right || y < 2 || y > foot) continue;
            const b = { x, y, w: g.w, h: H }, hit = under(b);
            // A covered cell is worse than any way: the nearest free place wins.
            if (hit + off / WORD_FAR < least && !(never && never(b)) && !boxes.some((o) => meets(b, o))) { least = hit + off / WORD_FAR; best = b; }
        }
        if (!best) continue;
        out.set(g.key, best);
        boxes.push(best);
    }
    return out;
}

/** The groups' words on a map of which only a part is in the window: each in the middle of its papers in sight (`own`: those; fewer than three:
 *  no words), clear of `dots`. `was`: where they stood, gone along with a map that was only moved: such a place is kept as long as it is in the
 *  window and over nothing else, before any other words get one. Placed anew at each step of a drag they jumped (2026-12-27). What was beside the
 *  words is still beside them, so no dot from outside the window comes under them; those that had to stand over a dot leave it once there is a
 *  place over fewer. */
export function wvCvWordsHere(words: Array<{ key: number; w: number; own: WvCvDot[] }>, dots: WvCvDot[], size: { w: number; h: number }, taken: WvCvBox[] = [], never: ((b: WvCvBox) => boolean) | null = null, was: Map<number, WvCvBox> | null = null): Map<number, WvCvBox> {
    const out: Map<number, WvCvBox> = new Map(), boxes = taken.slice(), all = words.filter((g) => g.own.length >= 3), put = (key: number, b: WvCvBox): void => { out.set(key, b); boxes.push(b); };
    const over = (b: WvCvBox): number => dots.reduce((n, d) => n + (d.x + d.r > b.x && d.x - d.r < b.x + b.w && d.y + d.r > b.y && d.y - d.r < b.y + b.h ? 1 : 0), 0);
    // `+ 0.01`: a place at the very side was found so.
    const stood = (g: { key: number; w: number }): WvCvBox | null => { const at = was && was.get(g.key), b = at && { x: at.x, y: at.y, w: g.w, h: WORD_H }; return b && b.x + 0.01 >= 4 && b.x + b.w <= size.w - 4 + 0.01 && b.y + 0.01 >= 2 && b.y + b.h <= size.h - 2 + 0.01 && !(never && never(b)) && !boxes.some((o) => meets(b, o)) ? b : null; };
    for (const g of all) { const b = stood(g); if (b && !over(b)) put(g.key, b); }
    for (const g of all) if (!out.has(g.key)) {
        const mean = (of: "x" | "y"): number => g.own.reduce((a, p) => a + p[of], 0) / g.own.length, b = wvCvWords([g], dots, { x: mean("x"), y: mean("y") }, 1, 1, size, boxes, never).get(g.key), old = stood(g), to = old && (!b || over(b) >= over(old)) ? old : b;
        if (to) put(g.key, to);
    }
    return out;
}

const n1 = (v: number): string => String(Math.round(v * 10) / 10);
/** A straight arrow from the edge of `a` to the edge of `b`: its line, and its head of `size` px at `b`. Line `i` begins a little
 *  further than another, or the dashes of many would draw circles. `side`: so many px to its own right, so that the line back stands beside
 *  it. Null when they are too near. */
export function wvCvArrow(a: WvCvDot, b: WvCvDot, size: number, i = 0, dashed = false, side = 0): { d: string; head: string } | null {
    if (side) { const q = side / (Math.hypot(b.x - a.x, b.y - a.y) || 1), sx = (a.y - b.y) * q, sy = (b.x - a.x) * q; a = { ...a, x: a.x + sx, y: a.y + sy }; b = { ...b, x: b.x + sx, y: b.y + sy }; }
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy), from = a.r + 2 + (dashed ? ((i * 0.618034) % 1) * 8 : 0), end = len - b.r - 1.5;
    if (len < 1 || end - from < 4) return null;
    const ux = dx / len, uy = dy / len, long = Math.min(size, end - from), wide = long * 0.42, x = a.x + ux * end, y = a.y + uy * end, bx = x - ux * long, by = y - uy * long;
    return {
        d: `M${n1(a.x + ux * from)},${n1(a.y + uy * from)}L${n1(x - ux * long * 0.7)},${n1(y - uy * long * 0.7)}`,
        head: `M${n1(x)},${n1(y)}L${n1(bx - uy * wide)},${n1(by + ux * wide)}L${n1(bx + uy * wide)},${n1(by - ux * wide)}Z`,
    };
}

/** What paper `i` cites and what cites it, each strongest first. */
export function wvCvTwo(g: WvCdGraph, s: Float64Array, i: number): { cites: number[]; citing: number[] } {
    const by = (l: number[]): number[] => l.sort((a, b) => s[b] - s[a] || a - b);
    return { cites: by(wvCdLinked(g, i, 1)), citing: by(wvCdLinked(g, i, 2)) };
}

/** A line of the map, from the paper that cites to the one it cites. `kind`: what the paper it speaks of does, "references" (orange, whole)
 *  when it cites the other, "citing" (purple, dashed) when it is cited by it. `of`: whose line it is: "main", between the center and the
 *  paper one is on, and "center" speak of the center; "own" of the paper one is on. `both`: the two cite each other, there is a line back. */
export interface WvCvLine { from: number; to: number; kind: "references" | "citing"; of: "main" | "center" | "own"; both: boolean }
/** The lines while one is on paper `i` (MJT 2026-12-26: a line is one thing). That to the center is the center's, as it is when one is on
 *  no paper, and never `i`'s: the same link would be orange for one and purple for the other. `way`: how the center is linked to a paper
 *  (1 cites it, 2 is cited by it, 3 both); `on`: is it on the map? */
export function wvCvLines(two: { cites: number[]; citing: number[] }, mid: number, i: number, way: (k: number) => number, on: (k: number) => boolean): WvCvLine[] {
    const out: WvCvLine[] = [], cites = two.cites.filter((k) => k !== mid && on(k)), citing = two.citing.filter((k) => k !== mid && on(k)), a = new Set(cites), b = new Set(citing);
    const center = (k: number, of: "main" | "center"): void => {
        const w = way(k), both = w === 3;
        if (w & 1) out.push({ from: mid, to: k, kind: "references", of, both });
        if (w & 2) out.push({ from: k, to: mid, kind: "citing", of, both });
    };
    center(i, "main");
    for (const k of new Set([...cites, ...citing])) center(k, "center");
    for (const k of cites) out.push({ from: i, to: k, kind: "references", of: "own", both: b.has(k) });
    for (const k of citing) out.push({ from: k, to: i, kind: "citing", of: "own", both: a.has(k) });
    return out;
}

/** How many papers of `sub` each of them is linked to; the clock's steps. */
export function* wvCvInsideSteps(g: WvCdGraph, sub: number[]): WvCbSteps<Map<number, number>> {
    const clk = wvStepClock(), on = new Set(sub), out: Map<number, number> = new Map();
    for (const p of sub) {
        if (clk.due()) { yield; clk.resumed(); }
        let n = 0;
        for (let k = g.off[p]; k < g.off[p + 1]; k++) if (on.has(g.to[k])) n++;
        out.set(p, n);
    }
    return out;
}
