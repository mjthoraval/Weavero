// Why a paper is on the round map of the Connections window: its way to the center (MJT 2026-12-27, "If I hover on one blue dot, I do not
// see any connection in the graph. So why is it in here?"). The papers between that are not on the map, hidden by a filter or not among the
// nearest, come in as guests while one is on that paper: small dots with their names, on the way. Pure: which papers, and where they stand;
// modules/connections-way.ts draws them. Nothing is worked out but for that one paper.

import { wvCdWay } from "./conn-depth";
import type { WvCdGraph } from "./conn-depth";
import { wvCsLinks } from "./conn-seeds";
import type { WvCvBox, WvCvDot, WvCvLine } from "./conn-view";
import { wvRefWebBare } from "./ref-web";

/** At most so many papers between are named on the map, those that are there already included. */
export const WV_CW_MOST = 6;
/** A guest's radius (px): under that of any paper of the map. */
export const WV_CW_R = 3;

/** `between`: with two links, the papers linked to both, strongest first; with more (`chain`), those of one shortest way, from the paper
 *  to the center. `seed`: the paper of the center it leads to. */
export interface WvCwWay { between: number[]; seed: number; chain: boolean }

/** The way of paper `i` to the center `mids`; null when it is linked to it directly, its line says it all, or not at all. `s`, `reach`: how
 *  strong each paper is and how many links away (lib/conn-view.ts WvCvBase). */
export function wvCwWay(g: WvCdGraph, mids: number[], s: ArrayLike<number>, reach: ArrayLike<number>, i: number): WvCwWay | null {
    if (!(reach[i] > 1)) return null;
    if (reach[i] === 2) {
        const l = wvCsLinks(g, mids, i)[0];
        return l ? { between: l.through.slice().sort((a, b) => s[b] - s[a] || a - b), seed: l.seed, chain: false } : null;
    }
    const between: number[] = [];
    let at = i;
    while (reach[at] > 1) {
        let best = -1;
        for (let k = g.off[at]; k < g.off[at + 1]; k++) { const j = g.to[k]; if (reach[j] === reach[at] - 1 && (best < 0 || s[j] > s[best])) best = j; }
        if (best < 0) return null;
        between.push(best);
        at = best;
    }
    const seed = mids.find((m) => wvCdWay(g, at, m) > 0);
    return seed === undefined ? null : { between, seed, chain: true };
}

/** The guests: of the papers between, those not `on` the map, the strongest first, as many as the named ones leave room for; of a chain,
 *  all. `hidden`: how many are not on the map. */
export function wvCwGuests(w: WvCwWay, on: (k: number) => boolean): { guests: number[]; hidden: number } {
    const off = w.between.filter((k) => !on(k));
    return { guests: w.chain ? off : off.slice(0, Math.max(0, WV_CW_MOST - (w.between.length - off.length))), hidden: off.length };
}

const SEG = new Intl.Segmenter(undefined, { granularity: "grapheme" });
/** A title's own marks, and what is not seen: soft hyphens, spaces without width, signs of direction, half a sign. */
const MARKS = /<\/?(?:i|b|sub|sup)>|<span(?: (?:style|class)="[^"<>]*")?>|<\/span>|[\u00AD\u200B\u200E\u200F\u2060\u061C\u202A-\u202E\u2066-\u2069\uFEFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;
/** `text` as one line; its start only, a name takes no more. */
const line = (text: string): string => text.slice(0, 2000).replace(MARKS, "").replace(/[\s\p{Cc}]+/gu, " ").trim();
const says = (text: string): boolean => /[\p{L}\p{N}]/u.test(text);

/** Whether `cite` says who: a year alone does not. */
export const wvCwWho = (cite: string): boolean => /\p{L}/u.test(cite);

/** The name of a paper beside its dot: `cite`, its author and year. No paper is without one (MJT 2026-12-27, "Why only the first few get a
 *  name?"): where it is not sure who wrote it (lib/ref-shown.ts, or no author, or its library is not loaded), the start of its title, or of
 *  its printed text without the number it has in that list ("3D Printing" keeps its own). */
export function wvCwNameOf(n: { cite: string; title: string; tip: string }, most = 28): string {
    const cite = line(n.cite);
    if (wvCwWho(cite)) return cite;
    const tip = line(n.tip), bare = /^\d{1,3}\p{Lu}(?![\p{L}\p{M}.'\u2019])/u.test(tip) ? tip : wvRefWebBare(tip);
    const all = [line(n.title), bare, tip, cite], s = all.find(says) || all.find((x) => !!x) || "", seen = Array.from(SEG.segment(s.slice(0, 40 * most)), (g) => g.segment);
    return seen.length > most ? seen.slice(0, most - 1).join("").trimEnd() + "\u2026" : seen.join("");
}

/** The lines of a chain. The one at the paper is that paper's own; the others are seen from the end nearer to the center, as the center's
 *  own lines are: orange when it cites the next one. */
export function wvCwChainLines(g: WvCdGraph, w: WvCwWay, i: number): WvCvLine[] {
    const all = [i, ...w.between, w.seed], out: WvCvLine[] = [];
    for (let k = 0; k + 1 < all.length; k++) {
        const [me, other] = k ? [all[k + 1], all[k]] : [all[0], all[1]], way = wvCdWay(g, me, other), of = k ? "center" : "own", both = way === 3;
        if (way & 1) out.push({ from: me, to: other, kind: "references", of, both });
        if (way & 2) out.push({ from: other, to: me, kind: "citing", of, both });
    }
    return out;
}

// ---- where they stand ------------------------------------------------------------------

/** One to be placed: its name's width; `from`, `to`: the two it stands between; `t`: how far along; `x`: its year's place, by the years. */
export interface WvCwAsk { w: number; from: WvCvDot; to: WvCvDot; t: number; x?: number }
export interface WvCwSpot { x: number; y: number; name: WvCvBox }
export interface WvCwRoom {
    /** Every dot there is: none is covered. A name goes over one that is not `lit` only where nothing better is near. */
    dots: Array<WvCvDot & { lit?: boolean }>;
    /** What is written, and the center: nothing goes there. */
    boxes: WvCvBox[];
    w: number; h: number; nameH: number;
}
const CELL = 32, STEP = 5, FAR = 200, SLIDES = [0, -0.1, 0.1, -0.2, 0.2], GAP = 20, APART = 17, EDGE = 8, DOT_COST = 14, LINE_COST = 9;
const meets = (a: WvCvBox, b: WvCvBox, by = 3): boolean => a.x < b.x + b.w + by && b.x < a.x + a.w + by && a.y < b.y + b.h && b.y < a.y + a.h;
const touches = (b: WvCvBox, x: number, y: number, r: number): boolean => Math.hypot(x - Math.max(b.x, Math.min(b.x + b.w, x)), y - Math.max(b.y, Math.min(b.y + b.h, y))) < r;

/** The part of the line from `a` to `b` that is in sight; the ends themselves when they are. */
function sight(a: WvCvDot, b: WvCvDot, w: number, h: number): [WvCvDot, WvCvDot] {
    let lo = 0, hi = 1;
    for (const [p, d, most] of [[a.x, b.x - a.x, w], [a.y, b.y - a.y, h]]) {
        if (!d) continue;
        const u = (EDGE - p) / d, v = (most - EDGE - p) / d;
        lo = Math.max(lo, Math.min(u, v));
        hi = Math.min(hi, Math.max(u, v));
    }
    const at = (t: number, r: number): WvCvDot => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, r });
    return lo > 0 || hi < 1 ? (lo < hi ? [at(lo, lo ? 0 : a.r), at(hi, hi < 1 ? 0 : b.r)] : [a, b]) : [a, b];
}

/** Where each stands, with its name: at the free place nearest to its own on the way. Null: there is none where its name can be read, and it
 *  is not drawn. The dots stay where they are. */
export function wvCwPlaces(asks: WvCwAsk[], o: WvCwRoom): Array<WvCwSpot | null> {
    // The dots by the squares of the map they reach into: a place is compared with those near it, not with all.
    const near: Map<number, WvCwRoom["dots"]> = new Map(), at = (v: number): number => Math.floor(v / CELL) + 8, taken = o.boxes.slice(), lines: Array<[number, number]> = [], put: WvCwSpot[] = [];
    const file = (d: WvCwRoom["dots"][number]): void => { for (let u = at(d.x - d.r); u <= at(d.x + d.r); u++) for (let v = at(d.y - d.r); v <= at(d.y + d.r); v++) { const k = u * 4096 + v, l = near.get(k); if (l) l.push(d); else near.set(k, [d]); } };
    for (const d of o.dots) if (d.x > -CELL && d.y > -CELL && d.x < o.w + CELL && d.y < o.h + CELL) file(d);
    const cells = function* (x0: number, y0: number, x1: number, y1: number): Generator<WvCwRoom["dots"][number]> { for (let u = at(x0); u <= at(x1); u++) for (let v = at(y0); v <= at(y1); v++) { const l = near.get(u * 4096 + v); if (l) yield* l; } };
    const free = (x: number, y: number): boolean => { const r = WV_CW_R + 2; for (const d of cells(x - r, y - r, x + r, y + r)) if (Math.hypot(d.x - x, d.y - y) < d.r + r) return false; return true; };
    /** What a name there costs; Infinity: it cannot go there. */
    const over = (b: WvCvBox, most: number): number => {
        if (b.x < 3 || b.x + b.w > o.w - 3 || b.y < 2 || b.y + b.h > o.h - 2 || taken.some((k) => meets(b, k))) return Infinity;
        let cost = 0;
        const seen = new Set<object>();
        for (const d of cells(b.x, b.y, b.x + b.w, b.y + b.h)) if (!seen.has(d) && touches(b, d.x, d.y, d.r + 1)) { if (d.lit) return Infinity; seen.add(d); cost += DOT_COST; if (cost >= most) return Infinity; }
        for (const [x, y] of lines) if (touches(b, x, y, 1)) { cost += LINE_COST; if (cost >= most) return Infinity; }
        return cost;
    };
    return asks.map((a): WvCwSpot | null => {
        const [p, q] = sight(a.from, a.to, o.w, o.h), dx = q.x - p.x, dy = q.y - p.y, long = Math.hypot(dx, dy) || 1, ux = dx / long, uy = dy / long, w = a.w, h = o.nameH, away = Math.min(GAP, long / 4);
        let best: WvCwSpot | null = null, least = Infinity;
        for (let k = 0; k * STEP <= FAR && k * STEP < least; k++) for (const side of k ? [1, -1] : [1]) for (const slide of SLIDES) {
            const off = k * STEP, t = Math.max(0.12, Math.min(0.88, a.t + slide)), mid = p.y + dy * t;
            const x = a.x === undefined ? p.x + dx * t - uy * off * side : a.x, y = a.x === undefined ? mid + ux * off * side : mid + off * side, base = off + Math.abs(slide) * 60;
            if (base >= least || x < EDGE || y < EDGE || x > o.w - EDGE || y > o.h - EDGE) continue;
            if (Math.hypot(x - p.x, y - p.y) < p.r + away || Math.hypot(x - q.x, y - q.y) < q.r + away) continue;
            if (put.some((s) => Math.hypot(s.x - x, s.y - y) < APART) || taken.some((b) => touches(b, x, y, WV_CW_R + 1)) || !free(x, y)) continue;
            for (const [bx, by] of [[x + WV_CW_R + 4, y - h / 2], [x - WV_CW_R - 4 - w, y - h / 2], [x - w / 2, y + WV_CW_R + 2], [x - w / 2, y - WV_CW_R - 2 - h]]) {
                const b = { x: bx, y: by, w, h }, cost = base + over(b, least - base);
                if (cost < least) { least = cost; best = { x, y, name: b }; }
            }
        }
        if (!best) return null;
        const it: WvCwSpot = best;
        put.push(it);
        taken.push(it.name);
        file({ x: it.x, y: it.y, r: WV_CW_R, lit: true });
        // The next names keep off its lines where they can.
        for (const e of [a.from, a.to]) for (let n = Math.ceil(Math.hypot(e.x - it.x, e.y - it.y) / 8), i = 1; i < n; i++) lines.push([it.x + (e.x - it.x) * i / n, it.y + (e.y - it.y) * i / n]);
        return it;
    });
}
/** Where "+12" stands, `w` wide: beside the way of `from` and `to`, on no dot, no word and no line of the guests. Null: nowhere near. */
export function wvCwMore(from: WvCvDot, to: WvCvDot, w: number, spots: WvCwSpot[], o: WvCwRoom): WvCvBox | null {
    const [p, q] = sight(from, to, o.w, o.h), h = o.nameH, mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2, long = Math.hypot(q.x - p.x, q.y - p.y) || 1, nx = -(q.y - p.y) / long, ny = (q.x - p.x) / long;
    const lines = spots.flatMap((s) => [from, to].flatMap((e) => Array.from({ length: 24 }, (_x, i) => [s.x + (e.x - s.x) * i / 24, s.y + (e.y - s.y) * i / 24])));
    for (let off = 0; off <= FAR + 40; off += 4) for (const side of off ? [1, -1] : [1]) {
        const b = { x: mx + nx * off * side - w / 2, y: my + ny * off * side - h / 2, w, h };
        if (b.x < 3 || b.x + w > o.w - 3 || b.y < 2 || b.y + h > o.h - 2 || o.boxes.some((k) => meets(b, k)) || spots.some((s) => meets(b, s.name) || touches(b, s.x, s.y, WV_CW_R + 2))) continue;
        if (o.dots.some((d) => touches(b, d.x, d.y, d.r + 1)) || lines.some(([x, y]) => touches(b, x, y, 3))) continue;
        return b;
    }
    return null;
}
