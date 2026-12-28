// Dots and names on the map of the Connections window (modules/connections-round.ts): which dot is under the pointer, where a
// name may stand, a dot's outline. Pure: no document, the same answer for the same papers. Where each paper goes:
// lib/conn-places.ts.

/** `big`: larger than the smallest; no name goes on it, as on the user's own. */
export interface WvCmSpot { key: string; own: boolean; big?: boolean; x: number; y: number; r: number }

/** The dot under a point, the nearest within `reach` px of its edge. */
export function wvCmAt(spots: WvCmSpot[], x: number, y: number, reach = 5): WvCmSpot | null {
    let best: WvCmSpot | null = null, least = reach;
    for (const s of spots) {
        const d = Math.hypot(s.x - x, s.y - y) - s.r;
        if (d < least) { least = d; best = s; }
    }
    return best;
}

/** Papers (`n`: what the dots' size says of each, under 0: not known) in the order in which their names are tried: those with the most
 *  first, never the largest dot, which many share. Where the size says the same of all, those that cite the middle (`way` 2) have the
 *  first few: they are the smallest, and nothing else would name them. */
export function wvCmFirst<T extends { n: number; r: number; way: number }>(l: T[]): T[] {
    const by = l.slice().sort((a, b) => b.n - a.n || b.r - a.r), first = by.some((s) => s.n !== by[0].n) ? [] : by.filter((s) => s.way & 2).slice(0, 4);
    return [...first, ...by.filter((s) => !first.includes(s))];
}

/** Those of `l` named in `keep` first, in its order: the names there are, kept while what would choose others comes in; then,
 *  unless `only`, the rest as they are. */
export function wvCmKeep<T extends { key: string }>(l: T[], keep: string[], only: boolean): T[] {
    const by = new Map(l.map((s) => [s.key, s])), has = new Set(keep), first = keep.flatMap((k) => { const s = by.get(k); return s ? [s] : []; });
    return only ? first : [...first, ...l.filter((s) => !has.has(s.key))];
}

/** Where a name stands beside its dot: which of wvCmPlaces, and over how many rings. */
export interface WvCmPlace { side: number; hit: number }
export interface WvCmName { key: string; text: string; x: number; y: number; w: number; at?: WvCmPlace }
const NAME_H = 14;
/** The rings a name may lie on; with no place on fewer, it is not written (the pointer and a click still say it). */
export const WV_CM_COVERS = 1;

/** The places of a name `w` wide beside its dot, in the order they are liked: x, y; moved in from the sides of a map `wide` px wide. */
export function wvCmPlaces(s: { x: number; y: number; r: number }, w: number, wide: number): Array<[number, number]> {
    const mid = s.x - w / 2, low = s.y + s.r + 1, high = s.y - s.r - 1 - NAME_H, level = s.y - NAME_H / 2, by4 = w / 4;
    const all: Array<[number, number]> = [[mid, low], [mid, high], [s.x + s.r + 3, level], [s.x - s.r - 3 - w, level], [mid + by4, low], [mid - by4, low], [mid + by4, high], [mid - by4, high]];
    return all.map(([x, y]) => [Math.max(2, Math.min(wide - w - 2, x)), y]);
}

/** Names beside dots: `wanted` in the order they matter, each with its text's width; at most `most`. A name goes under its
 *  dot, over it or beside it, inside `box`, on no other name and on no dot of the user's nor a big one, where it covers the fewest rings, and
 *  nowhere when that is more than WV_CM_COVERS. `was`: the place it had: it keeps it while nothing more is in the
 *  way there, and those that do so are written before any other. */
export function wvCmNames(spots: WvCmSpot[], wanted: Array<{ key: string; text: string; w: number; was?: WvCmPlace }>, box: { w: number; h: number }, most: number, taken: Array<{ x: number; y: number; w: number; h: number }> = []): WvCmName[] {
    const out: WvCmName[] = [], done: Set<string> = new Set(), by = new Map(spots.map((s) => [s.key, s]));
    // What is in the way, by the rows of a name's height it reaches into: a place is looked at beside the few that are near it.
    const row = (y: number): number => Math.floor(Math.max(-NAME_H, Math.min(box.h + NAME_H, y)) / NAME_H), into = <T>(m: Map<number, T[]>, a: number, b: number, v: T): void => { for (let u = row(a); u <= row(b); u++) { const l = m.get(u); if (l) l.push(v); else m.set(u, [v]); } };
    const boxes = new Map<number, Array<{ x: number; y: number; w: number; h: number }>>(), dots = new Map<number, WvCmSpot[]>();
    for (const b of taken) into(boxes, b.y, b.y + b.h, b);
    for (const s of spots) into(dots, s.y - s.r, s.y + s.r, s);
    const put = (n: { key: string; text: string; w: number; was?: WvCmPlace }, stay: boolean): void => {
        const s = by.get(n.key);
        if (!s) return;
        let best: { x: number; y: number; hit: number; side: number } | null = null;
        const places = wvCmPlaces(s, n.w, box.w), level = s.y - NAME_H / 2;
        for (let side = stay ? n.was!.side : 0; side < (stay ? n.was!.side + 1 : places.length) && !(best && !best.hit); side++) {
            const [x, y] = places[side], v0 = row(y), v1 = row(y + NAME_H);
            // Moved in from the edge of the map onto its own dot.
            if (y === level && x < s.x + s.r && x + n.w > s.x - s.r) continue;
            if (y < 0 || y + NAME_H > box.h) continue;
            const over = (b: { x: number; y: number; w: number; h: number }): boolean => x < b.x + b.w + 3 && b.x < x + n.w + 3 && y < b.y + b.h && b.y < y + NAME_H;
            if (boxes.get(v0)?.some(over) || (v1 !== v0 && boxes.get(v1)?.some(over))) continue;
            let hit = 0, own = false;
            for (let v = v0; v <= v1 && !own; v++) for (const o of dots.get(v) || []) {
                // Once, though it stands in both rows.
                if (o === s || (v > v0 && row(o.y - o.r) < v) || o.x + o.r < x || o.x - o.r > x + n.w || o.y + o.r < y || o.y - o.r > y + NAME_H) continue;
                if (o.own || o.big) { own = true; break; }
                hit++;
            }
            if (!own && hit <= (stay ? n.was!.hit : WV_CM_COVERS) && (!best || hit < best.hit)) best = { x, y, hit, side };
        }
        if (!best) return;
        done.add(n.key);
        out.push({ key: n.key, text: n.text, x: best.x, y: best.y, w: n.w, at: { side: best.side, hit: best.hit } });
        into(boxes, best.y, best.y + NAME_H, { x: best.x, y: best.y, w: n.w, h: NAME_H });
    };
    for (const n of wanted.slice(0, Math.max(0, most))) if (n.was) put(n, true);
    for (const n of wanted) {
        if (out.length >= most) break;
        if (!done.has(n.key)) put(n, false);
    }
    return out;
}

/** The nearest place beside dot `s` for a name `w` wide that covers none of `taken`: right under it, over it, beside it or at a corner, else
 *  farther and farther off, as far as `most`; null when all is taken. */
export function wvCmFree(s: { x: number; y: number; r: number }, w: number, box: { w: number; h: number }, taken: Array<{ x: number; y: number; w: number; h: number }>, most = 81): { x: number; y: number } | null {
    for (let far = 1; far <= most; far += 5) for (const [x, y] of besideAt(s, w, box, far)) if (!taken.some((b) => x < b.x + b.w + 3 && b.x < x + w + 3 && y < b.y + b.h && b.y < y + NAME_H)) return { x, y };
    return null;
}
/** The places of a name `w` wide round the dot `s`, `far` from it, in the order they are liked; inside `box`, not on the dot. */
function besideAt(s: { x: number; y: number; r: number }, w: number, box: { w: number; h: number }, far: number): Array<[number, number]> {
    const mid = s.x - w / 2, level = s.y - NAME_H / 2, out: Array<[number, number]> = [];
    for (const [at, y] of [[mid, s.y + s.r + far], [mid, s.y - s.r - far - NAME_H], [s.x + s.r + 2 + far, level], [s.x - s.r - 2 - far - w, level],
        [s.x + s.r + 2, s.y - NAME_H - far], [s.x - s.r - 2 - w, s.y - NAME_H - far], [s.x + s.r + 2, s.y + far], [s.x - s.r - 2 - w, s.y + far]]) {
        const x = Math.max(2, Math.min(box.w - w - 2, at));
        if (y < 0 || y + NAME_H > box.h || (x < s.x + s.r && x + w > s.x - s.r && y < s.y + s.r && y + NAME_H > s.y - s.r)) continue;
        out.push([x, y]);
    }
    return out;
}
/** Where nothing is free: on none of `taken`, and on the fewest of `soft`, `on` of them. */
export function wvCmLeast(s: { x: number; y: number; r: number }, w: number, box: { w: number; h: number }, taken: Array<{ x: number; y: number; w: number; h: number }>, soft: Array<{ x: number; y: number; w: number; h: number }>, most: number): { x: number; y: number; on: number } | null {
    let best: { x: number; y: number; on: number } | null = null;
    for (let far = 1; far <= most; far += 5) for (const [x, y] of besideAt(s, w, box, far)) {
        if (taken.some((b) => x < b.x + b.w + 3 && b.x < x + w + 3 && y < b.y + b.h && b.y < y + NAME_H)) continue;
        let on = 0;
        for (const b of soft) if (x < b.x + b.w && b.x < x + w && y < b.y + b.h && b.y < y + NAME_H) on++;
        if (!best || on < best.on) best = { x, y, on };
    }
    return best;
}
/** The same, under the dot when all is taken. */
export function wvCmBeside(s: { x: number; y: number; r: number }, w: number, box: { w: number; h: number }, taken: Array<{ x: number; y: number; w: number; h: number }>): { x: number; y: number } {
    return wvCmFree(s, w, box, taken) || { x: Math.max(2, Math.min(box.w - w - 2, s.x - w / 2)), y: Math.max(0, Math.min(box.h - NAME_H, s.y + s.r + 4)) };
}

/** The place of the middle's name, `w` wide and WV_CM_MID_H high: under it, over it, or beside it, else as near as there is room; on no dot
 *  (`hit`: 0) unless the map has no such place, then where it covers the fewest. Not left of `left`. */
export const WV_CM_MID_H = 16;
const CLEAR_CELL = 32;
export function wvCmClear(mid: { x: number; y: number; r: number }, w: number, dots: Array<{ x: number; y: number; r: number }>, box: { w: number; h: number }, left = 0): { x: number; y: number; hit: number } {
    const H = WV_CM_MID_H, hi = Math.max(left + 2, box.w - w - 2), put = (x: number): number => Math.max(left + 2, Math.min(hi, x));
    const gap = (x: number, y: number, d: { x: number; y: number; r: number }): number => Math.hypot(d.x - Math.max(x, Math.min(x + w, d.x)), d.y - Math.max(y, Math.min(y + H, d.y))) - d.r;
    // The dots by the squares of the map they reach into: a place is looked at beside those near it, not beside all of them.
    const near: Map<number, number[]> = new Map(), seen = new Uint32Array(dots.length), at = (v: number): number => Math.floor(v / CLEAR_CELL);
    let turn = 0;
    dots.forEach((d, i) => { const r = d.r + 1; for (let u = at(d.x - r); u <= at(d.x + r); u++) for (let v = at(d.y - r); v <= at(d.y + r); v++) { const k = u * 4096 + v, l = near.get(k); if (l) l.push(i); else near.set(k, [i]); } });
    const hits = (x: number, y: number, stop: number): number => {
        let n = 0;
        turn++;
        for (let u = at(x); u <= at(x + w); u++) for (let v = at(y); v <= at(y + H); v++) for (const i of near.get(u * 4096 + v) || []) {
            if (seen[i] === turn) continue;
            seen[i] = turn;
            if (gap(x, y, dots[i]) < 1 && ++n >= stop) return n;
        }
        return n;
    };
    let best = { x: put(mid.x - w / 2), y: Math.min(box.h - H, mid.y + mid.r + 3), hit: Infinity };
    const look = (x: number, y: number): boolean => {
        if (y < 0 || y + H > box.h || gap(x, y, mid) < 1) return false;
        const hit = hits(x, y, best.hit);
        if (hit < best.hit) best = { x, y, hit };
        return !best.hit;
    };
    for (const [x, y] of [[mid.x - w / 2, mid.y + mid.r + 3], [mid.x - w / 2, mid.y - mid.r - 3 - H], [mid.x + mid.r + 4, mid.y - H / 2], [mid.x - mid.r - 4 - w, mid.y - H / 2]]) if (look(put(x), y)) return best;
    // The nearest first: put in order a few pixels at a time, for the first ones are nearly always enough.
    const rings: Array<Array<[number, number, number]>> = [];
    for (let y = 0; y + H <= box.h; y += 4) for (let x = left + 2; x <= hi; x += 6) { const d = gap(x, y, mid); if (d >= 1) (rings[Math.floor(d / 8)] ||= []).push([d, x, y]); }
    for (const l of rings) if (l) for (const [, x, y] of l.sort((a, b) => a[0] - b[0])) if (look(x, y)) return best;
    return Number.isFinite(best.hit) ? best : { ...best, hit: 0 };
}

/** A dot's outline as a path. Its width is twice the ROUNDED radius: rounded apart, two arcs of 2.8 px between points
 *  5.5 px apart bulge to a dot higher than wide. */
export function wvCmCircle(x: number, y: number, r: number): string {
    const n = (v: number): number => Math.round(v * 10) / 10, R = n(r), D = n(2 * R);
    return `M${n(x - R)},${n(y)}a${R},${R} 0 1,0 ${D},0a${R},${R} 0 1,0 ${-D},0`;
}

/** Small boxes along the line from `a` to `b`, between the two: what is written keeps off it. */
export function wvCmAlong(a: { x: number; y: number; r: number }, b: { x: number; y: number; r: number }): Array<{ x: number; y: number; w: number; h: number }> {
    const out: Array<{ x: number; y: number; w: number; h: number }> = [], long = Math.hypot(b.x - a.x, b.y - a.y);
    // Close enough for no letter to pass between two.
    for (let d = a.r; d <= long - b.r; d += 4) out.push({ x: a.x + (b.x - a.x) * d / long - 2, y: a.y + (b.y - a.y) * d / long - 2, w: 4, h: 4 });
    return out;
}

/** What a mark looks like; "": a dot. "up", "down": a triangle; "pill": room for a number. */
export type WvCmShape = "" | "up" | "down" | "pill";
/** A mark's outline as a path: `r`, how far it reaches from its middle (a pill: to its sides). */
export function wvCmMark(shape: WvCmShape, x: number, y: number, r: number): string {
    if (!shape) return wvCmCircle(x, y, r);
    const n = (v: number): number => Math.round(v * 10) / 10;
    if (shape === "pill") {
        const k = n(r * 0.6), a = n(r - k);
        return `M${n(x - a)},${n(y - k)}h${n(2 * a)}a${k},${k} 0 0,1 0,${n(2 * k)}h${n(-2 * a)}a${k},${k} 0 0,1 0,${n(-2 * k)}Z`;
    }
    const s = shape === "up" ? -1 : 1;
    return `M${n(x)},${n(y + s * r)}L${n(x + r)},${n(y - s * r * 0.75)}L${n(x - r)},${n(y - s * r * 0.75)}Z`;
}
