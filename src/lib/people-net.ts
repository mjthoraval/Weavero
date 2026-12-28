// The map of all the researchers, or of several of them, the seeds (MJT 2026-12-26 23:06, the drawing "W1", and 23:08: "either with
// the whole library, or from a seed of a single researcher, or multiple researchers"). Pure, in steps:
//   - where: near those they sign papers with, nearer for more papers; a mentor clearly above their student; who signs with
//     nobody apart. Seeds are held apart, each with their own co-authors, somebody who signs with two of them between the two, and nobody else there;
//   - the places are kept (wvPnKeep) and given back at the next opening: those kept stay, a new one finds a place near their
//     co-authors, or where there is room;
//   - what looks at every pair is a plain function, called for one person at a time: inside a generator it is many times slower;
//   - which lines: the strongest of each person first, the number of the others said.
// The map of ONE researcher, their family in the middle of it, is lib/people-map.ts.

import { wvStepClock } from "./ref-citedby";
import type { WvCbSteps } from "./ref-citedby";

type Nums = ArrayLike<number>;
/** `keys`: a name for each person that stays the same from one opening to the next; `rad`: the dots (px); `pairs`: for each, the others who
 *  signed papers with them, and how many; `lines`: mentor and student; `seeds`: places in `keys`; `was`: the places kept;
 *  `names`: how wide the name of each is (px): beside one of a family it has its room. */
export interface WvPnAsk {
    keys: readonly string[]; rad: Nums; pairs: ReadonlyArray<ReadonlyMap<number, number>>; w: number; h: number;
    lines?: ReadonlyArray<readonly [number, number]>; seeds?: readonly number[]; was?: ReadonlyMap<string, readonly [number, number]>; names?: Nums;
}
/** From the map's corner (px). */
export interface WvPnPlaces { x: Float64Array; y: Float64Array }

/** Kept free at the map's edges, between two dots, and between dots where there is room; more beside one of a family, for the name. */
const EDGE = 14, GAP = 6, AIR = 26, NAME = 9;
const ROUNDS = 260, LATE = 90, APART = 400;
const GOLDEN = 2.399963;

/** The map's half width and height, where a dot of the largest size still fits. */
const half = (w: number, h: number, most: number): { X: number; Y: number } => ({ X: Math.max(40, w / 2 - EDGE - most), Y: Math.max(40, h / 2 - EDGE - most) });
const largest = (rad: Nums): number => { let m = 0; for (let i = 0; i < rad.length; i++) m = Math.max(m, rad[i]); return m; };

/** The places to keep: parts of the map's width and height (-1 to 1, the middle 0), so that another window has them too. */
export function wvPnKeep(a: Pick<WvPnAsk, "keys" | "rad" | "w" | "h">, P: WvPnPlaces): Map<string, [number, number]> {
    const { X, Y } = half(a.w, a.h, largest(a.rad)), short = (v: number): number => Math.round(v * 1e5) / 1e5;
    return new Map(a.keys.map((k, i) => [k, [short((P.x[i] - a.w / 2) / X), short((P.y[i] - a.h / 2) / Y)]]));
}

/** The people in the order they are placed: team after team, the largest first, each next to those already there they are most
 *  linked to. By the keys, never by the order given. */
function* teamsSteps(ids: number[], near: ReadonlyArray<ReadonlyArray<readonly [number, number]>>): WvCbSteps<number[][]> {
    const clk = wvStepClock(), seen: Set<number> = new Set(), teams: number[][] = [];
    const strong = near.map((l) => l.reduce((s, e) => s + e[1], 0));
    for (const first of ids.slice().sort((a, b) => strong[b] - strong[a] || a - b)) {
        if (seen.has(first)) continue;
        const team = [first];
        seen.add(first);
        for (let k = 0; k < team.length; k++) {
            if (clk.due()) { yield; clk.resumed(); }
            for (const [j] of near[team[k]]) if (!seen.has(j)) { seen.add(j); team.push(j); }
        }
        teams.push(team);
    }
    return teams.sort((a, b) => b.length - a.length || a[0] - b[0]);
}

/** Where the seeds stand on a new map: round the middle, two who share most co-authors side by side. */
function seedPlaces(seeds: number[], near: ReadonlyArray<ReadonlyArray<readonly [number, number]>>, X: number, Y: number): Map<number, [number, number]> {
    if (seeds.length < 2) return new Map(seeds.map((s) => [s, [0, 0]]));
    const of = new Map(seeds.map((s) => [s, new Set(near[s].map((e) => e[0]))])), tied = (a: number, b: number): number => { let n = of.get(a)!.has(b) ? 3 : 0; for (const j of of.get(a)!) if (of.get(b)!.has(j)) n++; return n; };
    const round = [seeds[0]], rest = seeds.slice(1);
    while (rest.length) {
        const last = round[round.length - 1];
        rest.sort((a, b) => tied(last, b) - tied(last, a) || a - b);
        round.push(rest.shift()!);
    }
    const n = round.length, far = n > 6 ? 0.66 : 0.54, from = n === 2 ? Math.PI : -Math.PI / 2;
    return new Map(round.map((s, k) => [s, [X * far * Math.cos(from + 2 * Math.PI * k / n), Y * far * Math.sin(from + 2 * Math.PI * k / n)]]));
}

/** Where each person stands. */
export function* wvPnPlacesSteps(a: WvPnAsk): WvCbSteps<WvPnPlaces> {
    const clk = wvStepClock(), n = a.keys.length, out: WvPnPlaces = { x: new Float64Array(n), y: new Float64Array(n) };
    if (!n) return out;
    // All that follows is in the order of the keys: the order given says nothing.
    const order = Array.from(a.keys.keys()).sort((p, q) => (a.keys[p] < a.keys[q] ? -1 : 1)), at = new Int32Array(n);
    order.forEach((i, k) => { at[i] = k; });
    const ids = order.map((_i, k) => k), rad = Float64Array.from(order, (i) => a.rad[i]), { X, Y } = half(a.w, a.h, largest(rad));
    const seeds = Array.from(new Set((a.seeds || []).map((i) => at[i]))).sort((p, q) => p - q), seed = new Uint8Array(n);
    for (const s of seeds) seed[s] = 1;
    const near = order.map((i) => Array.from(a.pairs[i], ([j, k]): [number, number] => [at[j], k]).sort((p, q) => q[1] - p[1] || p[0] - q[0]));
    const kin = (a.lines || []).map(([m, s]): [number, number] => [at[m], at[s]]).sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    // Which family each is of (-1: none): those of two families stay apart, their arrows would cross.
    const tree = new Int32Array(n).fill(-1);
    for (const [m, s] of kin) { if (tree[m] < 0) tree[m] = m; const t = tree[s], u = tree[m]; if (t < 0) tree[s] = u; else if (t !== u) for (let i = 0; i < n; i++) if (tree[i] === t) tree[i] = u; }
    const strange = (i: number, j: number): boolean => tree[i] >= 0 && tree[j] >= 0 && tree[i] !== tree[j];
    // The pulls, each pair once: stronger for more papers, weaker between two who both sign with much more people. Beside a seed the
    // others' links say little.
    const pulls: Array<[number, number, number]> = [], linked = new Uint8Array(n), deg = near.map((l) => l.length);
    const family = new Set(kin.flatMap(([m, s]) => [m * n + s, s * n + m]));
    near.forEach((l, i) => { for (const [j, k] of l) { linked[i] = 1; if (j < i) pulls.push([i, j, (family.has(i * n + j) ? 0.4 : !seeds.length && strange(i, j) ? 0.35 : 1) * (1 + Math.log2(k)) / (1 + 0.25 * Math.sqrt(Math.min(deg[i], deg[j]))) * (seeds.length ? (seed[i] || seed[j] ? 1.6 : 0.25) : 1)]); } });
    for (const [m, s] of kin) { linked[m] = linked[s] = 1; pulls.push([m, s, 1.2]); }

    const x = new Float64Array(n), y = new Float64Array(n), kept = new Uint8Array(n);
    if (a.was) for (const i of ids) { const p = a.was.get(a.keys[order[i]]); if (p) { x[i] = p[0] * X; y[i] = p[1] * Y; kept[i] = 1; } }
    // Next to nobody here has stood somewhere: a map of its own, not everybody squeezed in round these few.
    const old = kept.some((v) => v === 1) && 3 * kept.reduce((s, v) => s + v, 0) >= n;
    if (!old) kept.fill(0);
    const hx = Float64Array.from(x), hy = Float64Array.from(y);
    // The distance two neighbours like.
    const like = Math.max(24, 0.72 * Math.sqrt(4 * X * Y / n));
    // Who has many co-authors, or a family, takes more room, their name has to be read; who signs with nobody takes less.
    const takes = Float64Array.from(deg, (d, i) => (seeds.length ? 1 : (linked[i] ? 0.85 + 0.22 * Math.sqrt(d) : 0.6) + (tree[i] >= 0 ? 1 : 0)));
    // How far below their mentor a student stands at least: long enough for the arrow, and the longest line of mentors has room.
    const deep = new Int32Array(n);
    let most = 1;
    for (let k = 0, more = true; k < 12 && more; k++) { more = false; for (const [m, s] of kin) if (deep[s] < deep[m] + 1 && deep[m] < 12) { deep[s] = deep[m] + 1; most = Math.max(most, deep[s]); more = true; } }
    const below = Math.min(Math.max(1.6 * like, 52), 110, 1.7 * Y / most);
    if (old) {
        // A new one begins in the middle of their co-authors, else where there is most room; the strongest first.
        const fresh = ids.filter((i) => !kept[i]).sort((p, q) => deg[q] - deg[p] || p - q), there = kept.slice();
        const settle = (i: number): void => {
            let s = 0, px = 0, py = 0;
            for (const [j, k] of near[i]) if (there[j]) { const v = 1 + Math.log2(k); s += v; px += v * x[j]; py += v * y[j]; }
            for (const [m, t] of kin) { const j = m === i ? t : t === i ? m : -1; if (j >= 0 && there[j]) { s++; px += x[j]; py += y[j]; } }
            const cx = s ? px / s : 0, cy = s ? py / s : 0;
            let best = -Infinity;
            // Round the middle of them, farther and farther; or all over the map.
            for (let k = 0; k < 260; k++) {
                const f = s ? like * 0.16 * Math.sqrt(k) : 0, t = k * GOLDEN, r = Math.sqrt((k + 0.5) / 260);
                const qx = Math.max(-X, Math.min(X, s ? cx + f * Math.cos(t) : X * r * Math.cos(t))), qy = Math.max(-Y, Math.min(Y, s ? cy + f * Math.sin(t) : Y * r * Math.sin(t)));
                let free = Infinity;
                for (const j of ids) if (there[j]) free = Math.min(free, Math.hypot(qx - x[j], qy - y[j]) - rad[i] - rad[j]);
                const good = s ? Math.min(free, AIR) - 0.12 * f : free;
                if (good > best) { best = good; x[i] = qx; y[i] = qy; }
            }
            there[i] = 1;
            hx[i] = x[i]; hy[i] = y[i];
        };
        for (const i of fresh) { settle(i); if (clk.over()) { yield; clk.resumed(); } }
        // Seeds too near each other part, a new one more than those that were there.
        const least = Math.min(X, Y) * 1.5 / Math.sqrt(Math.max(2, seeds.length));
        for (let k = 0; k < 60; k++) for (const i of seeds) for (const j of seeds) {
            if (j >= i) continue;
            const dx = x[i] - x[j] || 0.01, dy = y[i] - y[j], d = Math.hypot(dx, dy);
            if (d >= least) continue;
            const q = (least - d) / 2 / d;
            x[i] = Math.max(-X, Math.min(X, x[i] + dx * q)); y[i] = Math.max(-Y, Math.min(Y, y[i] + dy * q));
            x[j] = Math.max(-X, Math.min(X, x[j] - dx * q)); y[j] = Math.max(-Y, Math.min(Y, y[j] - dy * q));
        }
        for (const s of seeds) { hx[s] = x[s]; hy[s] = y[s]; }
    }
    else {
        const spots = seedPlaces(seeds, near, X, Y);
        for (const [s, p] of spots) { x[s] = p[0]; y[s] = p[1]; }
        if (seeds.length) {
            // Beside the seeds they sign with, in the middle of these when they are several.
            for (const i of ids) {
                if (seed[i]) continue;
                const l = near[i].filter((e) => seed[e[0]]), f = (l.length === 1 ? 0.7 : 0.25) * like * (1 + i % 5), t = i * GOLDEN;
                let s = 0, px = 0, py = 0;
                for (const [j, k] of l) { const v = 1 + Math.log2(k); s += v; px += v * x[j]; py += v * y[j]; }
                x[i] = (s ? px / s : 0) + f * Math.cos(t); y[i] = (s ? py / s : 0) + f * Math.sin(t);
            }
        }
        else {
            const teams = yield* teamsSteps(ids, near);
            clk.resumed();
            // Each team a patch of its own, the largest in the middle.
            let k = 0;
            for (const team of teams) {
                const mid = k + team.length / 2, r = Math.sqrt(mid / n), t = teams[0] === team ? 0 : teams.indexOf(team) * GOLDEN, cx = teams[0] === team ? 0 : X * r * Math.cos(t), cy = teams[0] === team ? 0 : Y * r * Math.sin(t);
                team.forEach((i, m) => { const f = 0.55 * like * Math.sqrt(m), u = m * GOLDEN; x[i] = cx + f * Math.cos(u); y[i] = cy + f * Math.sin(u); });
                k += team.length;
            }
        }
    }

    // Between two seeds stand those who sign with both, nobody else: such a place would say what is not so. Out by the nearest way,
    // aside or back beside one of the two. True when somebody had to move.
    const bySeed: Array<Set<number>> = near.map((l) => new Set(l.filter((e) => seed[e[0]]).map((e) => e[0])));
    const between = (part: number): boolean => {
        let moved = false;
        for (let p = 0; p < seeds.length; p++) for (let q = 0; q < p; q++) {
            const s = seeds[p], t = seeds[q], dx = x[t] - x[s], dy = y[t] - y[s], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, wide = Math.min(0.17 * L, 1.1 * like);
            for (let i = 0; i < n; i++) {
                if (seed[i] || (bySeed[i].has(s) && bySeed[i].has(t))) continue;
                const f = (x[i] - x[s]) * ux + (y[i] - y[s]) * uy, g = (y[i] - y[s]) * ux - (x[i] - x[s]) * uy, a1 = 0.1 * L;
                if (f <= a1 || f >= L - a1 || Math.abs(g) >= wide) continue;
                const aside = wide - Math.abs(g), back = f < L / 2 ? f - a1 : L - a1 - f;
                if (Math.min(aside, back) > 1) moved = true;
                if (aside <= back) { const v = (g < 0 ? -1 : 1) * (aside + 0.5) * part; x[i] -= uy * v; y[i] += ux * v; }
                else { const v = (f < L / 2 ? -1 : 1) * (back + 0.5) * part; x[i] += ux * v; y[i] += uy * v; }
            }
        }
        return moved;
    };
    // The name of one of a family stands at the right of the dot, where no arrow goes: others leave that place.
    const named = a.names ? ids.filter((i) => tree[i] >= 0) : [], wideName = (i: number): number => a.names![order[i]];
    const beside = (): boolean => {
        let moved = false;
        for (const i of named) for (let j = 0; j < n; j++) {
            if (j === i) continue;
            const dx = x[j] - x[i], dy = y[j] - y[i], end = rad[i] + wideName(i) + 8 + rad[j], high = 9 + rad[j];
            if (dx <= 0 || dx >= end || Math.abs(dy) >= high) continue;
            const up = high - Math.abs(dy), u = seed[j] ? 0 : seed[i] ? 1 : tree[j] >= 0 ? 0.5 : 0.8;
            if (up > 1) moved = true;
            if (end - dx < up) { x[j] += (end - dx) * u; x[i] -= seed[i] ? 0 : (end - dx) * (1 - u); }
            else { const v = dy < 0 ? -up : up; y[j] += v * u; y[i] -= seed[i] ? 0 : v * (1 - u); }
        }
        return moved;
    };

    // Everybody away from everybody, each towards their co-authors; those kept and the seeds stay.
    const fx = new Float64Array(n), fy = new Float64Array(n), rounds = old ? (kept.every((v) => v === 1) ? 0 : LATE) : ROUNDS, reach = (3.2 * like) ** 2, stays = (i: number): boolean => seed[i] === 1 || kept[i] === 1;
    const push = (i: number): void => {
        for (let j = 0; j < i; j++) {
            const dx = x[i] - x[j], dy = y[i] - y[j], dd = dx * dx + dy * dy;
            if (dd > reach) continue;
            const q = takes[i] * takes[j] * (!seeds.length && strange(i, j) ? 2 : 1) * like * like / Math.max(dd, 25), px = dx * q || (i % 2 ? 0.1 : -0.1), py = dy * q || 0.1;
            fx[i] += px; fy[i] += py; fx[j] -= px; fy[j] -= py;
        }
    };
    for (let k = 0; k < rounds; k++) {
        const step = like * (old ? 0.12 : 0.6) * (1 - k / rounds) + 0.3;
        fx.fill(0); fy.fill(0);
        for (let i = 0; i < n; i++) {
            if (clk.due()) { yield; clk.resumed(); }
            push(i);
        }
        for (const [i, j, v] of pulls) {
            const dx = x[i] - x[j], dy = y[i] - y[j], q = v * Math.hypot(dx, dy) / like, px = dx * q, py = dy * q;
            fx[i] -= px; fy[i] -= py; fx[j] += px; fy[j] += py;
        }
        for (let i = 0; i < n; i++) {
            if (stays(i)) continue;
            // Towards the middle, a little; who is alone less.
            const g = linked[i] ? 0.05 : 0.03, px = fx[i] - g * x[i] * Y / X, py = fy[i] - g * y[i] * X / Y, long = Math.hypot(px, py) || 1, s = Math.min(step, long);
            x[i] = Math.max(-X, Math.min(X, x[i] + px / long * s));
            y[i] = Math.max(-Y, Math.min(Y, y[i] + py / long * s));
        }
        for (const [m, s] of kin) {
            const d = below - (y[s] - y[m]), a1 = stays(m), a2 = stays(s);
            if (d <= 0 || (a1 && a2)) continue;
            if (!a1) y[m] = Math.max(-Y, y[m] - (a2 ? 0.7 : 0.35) * d);
            if (!a2) y[s] = Math.min(Y, y[s] + (a1 ? 0.7 : 0.35) * d);
        }
        if (!old && seeds.length > 1) between(0.4);
        // The whole map is used: it grows or shrinks to its room as it settles. Seeds have their places already.
        if (!old && !seeds.length && n > 1 && k % 20 === 19) {
            let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
            for (let i = 0; i < n; i++) { x0 = Math.min(x0, x[i]); x1 = Math.max(x1, x[i]); y0 = Math.min(y0, y[i]); y1 = Math.max(y1, y[i]); }
            const sx = Math.min(1.4, 2 * X * 0.96 / Math.max(1, x1 - x0)), sy = Math.min(1.4, 2 * Y * 0.96 / Math.max(1, y1 - y0)), few = Math.min(1, n / 12);
            for (let i = 0; i < n; i++) { x[i] = (x[i] - (x0 + x1) / 2) * (1 + (sx - 1) * few); y[i] = (y[i] - (y0 + y1) / 2) * (1 + (sy - 1) * few); }
        }
    }

    // Nobody on another: the new ones give way first, with air for the names where there is room, then as near as they may.
    const heavy = (i: number): number => (seed[i] ? 60 : kept[i] ? 12 : 1);
    const air = Math.min(AIR, Math.max(0, 0.55 * like - 2 * rad.reduce((s, v) => s + v, 0) / n));
    const part = (i: number, gap: number, far: boolean): boolean => {
        let on = false;
        for (let j = 0; j < i; j++) {
            let dx = x[i] - x[j], dy = y[i] - y[j];
            const want = rad[i] + rad[j] + (far ? gap + (gap > GAP ? NAME * ((tree[i] >= 0 ? 1 : 0) + (tree[j] >= 0 ? 1 : 0)) : 0) : 1);
            if (Math.abs(dx) >= want || Math.abs(dy) >= want) continue;
            let d = Math.hypot(dx, dy);
            if (d >= want) continue;
            if (d < 0.01) { dx = Math.cos(i * GOLDEN); dy = Math.sin(i * GOLDEN); d = 1; }
            if (want - d > 0.2) on = true;
            const q = (want - d) / d, u = heavy(j) / (heavy(i) + heavy(j));
            x[i] += dx * q * u; y[i] += dy * q * u; x[j] -= dx * q * (1 - u); y[j] -= dy * q * (1 - u);
        }
        return on;
    };
    for (const gap of old ? [GAP] : [Math.max(GAP, air), GAP]) for (let k = 0, on = true; k < APART && on; k++) {
        on = false;
        for (let i = 0; i < n; i++) {
            if (clk.due()) { yield; clk.resumed(); }
            if (part(i, gap, k < 0.8 * APART)) on = true;
        }
        if (k < 0.6 * APART) {
            if (seeds.length > 1 && between(1)) on = true;
            if (!old && named.length && beside()) on = true;
        }
        for (let i = 0; i < n; i++) { x[i] = Math.max(-X, Math.min(X, x[i])); y[i] = Math.max(-Y, Math.min(Y, y[i])); }
    }
    for (let i = 0; i < n; i++) { out.x[order[i]] = a.w / 2 + x[i]; out.y[order[i]] = a.h / 2 + y[i]; }
    return out;
}

/** `a` < `b`; `n`: the papers they signed together. */
export interface WvPnLine { a: number; b: number; n: number }

/** The lines drawn: of each person the `each` strongest, at most `most`, everybody's strongest before anybody's second. `left`: how
 *  many pairs have none. The strongest first. */
export function wvPnLines(pairs: ReadonlyArray<ReadonlyMap<number, number>>, { each = 3, most = Infinity }: { each?: number; most?: number } = {}): { lines: WvPnLine[]; left: number } {
    const rank: Map<string, { l: WvPnLine; k: number }> = new Map();
    let all = 0;
    pairs.forEach((of, i) => {
        const l = Array.from(of).filter(([j]) => j !== i).sort((p, q) => q[1] - p[1] || p[0] - q[0]);
        all += l.length;
        l.slice(0, each).forEach(([j, n], k) => {
            const a = Math.min(i, j), b = Math.max(i, j), id = a + " " + b, was = rank.get(id);
            if (!was) rank.set(id, { l: { a, b, n }, k }); else was.k = Math.min(was.k, k);
        });
    });
    const byN = (p: WvPnLine, q: WvPnLine): number => q.n - p.n || p.a - q.a || p.b - q.b;
    const lines = Array.from(rank.values()).sort((p, q) => p.k - q.k || byN(p.l, q.l)).slice(0, most).map((e) => e.l).sort(byN);
    return { lines, left: all / 2 - lines.length };
}
