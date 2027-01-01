// The papers around one paper, further than its own references and citing papers: the graph the round map of the Connections
// window is made from (modules/connections-window.ts; lib/conn-places.ts says how near and where; MJT 2026-12-25 18:40: "the
// same paper can be at multiple number of steps through different papers"). Pure: no Zotero, no IO, in steps.
//
// THE GRAPH is lib/set-lists.ts's count of the whole library, by work, only what is sure: a node is a work, a link is one
// citing the other, in whichever way. No second way of counting. A work in none of the libraries is a node when three of the
// user's papers cite it, or when it touches the paper in the middle, whose own lists (OpenAlex, Crossref) say more.

import { wvStepClock } from "./ref-citedby";
import type { WvCbSteps } from "./ref-citedby";
import type { WvSlCited, WvSlSet } from "./set-lists";

/** `ids`: a work's items, best first, [] for one in no library; `at`: an item -> its node; `outAt`: a work in no library -> its
 *  node. The links of node i are `to[off[i]]` to `to[off[i + 1] - 1]`, ascending, one per pair of works; `way`: 1 when i cites
 *  it, 2 when it cites i, 3 for both. */
export interface WvCdGraph { n: number; ids: number[][]; at: Map<number, number>; outAt: Map<WvSlCited, number>; off: Int32Array; to: Int32Array; way: Uint8Array }

/** So many of the user's papers cite a work in no library before it is on the map of a paper it does not touch. */
export const WV_CD_OUT = 3;

/** Who cites whom, seen from the other end. */
const turned = (w: number): number => (w & 1 ? 2 : 0) | (w & 2 ? 1 : 0);

/** The graph of `rows`, what the papers of `set` cite (wvSlRefsSteps with `min` 1). */
export function* wvCdGraphSteps(set: WvSlSet, rows: WvSlCited[]): WvCbSteps<WvCdGraph> {
    const clk = wvStepClock();
    // The papers of the set are the first nodes, by their place in it; then the works they cite whose lists were not read, and
    // those in no library.
    const ids = set.papers.map((p) => p.ids), at: Map<number, number> = new Map(set.of), outAt: WvCdGraph["outAt"] = new Map();
    const links: Array<Map<number, number>> = ids.map(() => new Map());
    const link = (a: number, b: number, w: number): void => { links[a].set(b, (links[a].get(b) || 0) | w); };
    for (const row of rows) {
        if (clk.due()) { yield; clk.resumed(); }
        if (!row.ids.length && row.by.length < WV_CD_OUT) continue;
        const own = row.ids.find((id) => set.of.has(id));
        let to = own !== undefined ? set.of.get(own) : row.ids.length ? at.get(row.ids[0]) : undefined;
        if (to === undefined) { to = ids.length; ids.push(row.ids); links.push(new Map()); }
        if (!row.ids.length) outAt.set(row, to);
        for (const id of row.ids) if (!at.has(id)) at.set(id, to);
        for (const from of row.by) if (from !== to) { link(from, to, 1); link(to, from, 2); }
    }
    const n = ids.length, off = new Int32Array(n + 1);
    for (let i = 0; i < n; i++) off[i + 1] = off[i] + links[i].size;
    const to = new Int32Array(off[n]), way = new Uint8Array(off[n]);
    for (let i = 0; i < n; i++) {
        if (clk.due()) { yield; clk.resumed(); }
        let k = off[i];
        for (const [j, w] of Array.from(links[i]).sort((a, b) => a[0] - b[0])) { to[k] = j; way[k++] = w; }
    }
    return { n, ids, at, outAt, off, to, way };
}

/** A row of the middle's own lists. `way`: 1 the middle cites it, 2 it cites the middle. `ids`: its items, [] for a work in no
 *  library; that one is told by `named`, what the user's papers call the same (wvSlNamed). */
export interface WvCdOwn { way: 1 | 2; ids: number[]; named: WvSlCited[];
    /** With several papers in the center: the node the same work has from the lists of one before. */
    at?: number }

/** `g` with what the lists of one paper say besides: the graph is made of the PDFs that were read; the paper in the middle has
 *  its own lists, from OpenAlex and Crossref too. The nodes of `g` keep their numbers. `mid`: the paper's; `nodes`: each row's.
 *  `item`: the paper, or it and its copies. `self`: works in no library that are that paper (wvSlSelf): what cites them cites it, and their own nodes have no link left. */
export function* wvCdWithSteps(g: WvCdGraph, item: number | number[], rows: WvCdOwn[], self: WvSlCited[] = []): WvCbSteps<{ g: WvCdGraph; mid: number; nodes: number[] }> {
    const clk = wvStepClock(), ids = g.ids.slice(), at = new Map(g.at), outAt = new Map(g.outAt), more: Array<Map<number, number>> = [];
    /** The links to add at each node. */
    const add: Map<number, Map<number, number>> = new Map();
    const link = (a: number, b: number, w: number): void => {
        for (const [i, j, v] of [[a, b, w], [b, a, turned(w)]]) { const l = add.get(i); if (l) l.set(j, (l.get(j) || 0) | v); else add.set(i, new Map([[j, v]])); }
    };
    const nodeOf = (work: number[]): number => {
        const own = work.find((id) => at.has(id));
        if (own !== undefined) return at.get(own) as number;
        for (const id of work) at.set(id, ids.length);
        return ids.push(work) - 1;
    };
    // A copy the graph does not know yet is the same work.
    const work = Array.isArray(item) ? item : [item], mid = nodeOf(work), nodes: number[] = [], gone: Set<number> = new Set(), drawn: Set<number> = new Set();
    for (const id of work) if (!at.has(id)) at.set(id, mid);
    for (const x of self) {
        const i = outAt.get(x);
        if (i !== undefined) gone.add(i);
        outAt.set(x, mid);
        for (const from of x.by) if (from !== mid) link(from, mid, 1);
    }
    for (const r of rows) {
        if (clk.due()) { yield; clk.resumed(); }
        let i: number;
        if (r.ids.length) i = nodeOf(r.ids);
        else {
            const known = r.named.find((x) => outAt.has(x));
            i = known ? outAt.get(known) as number : r.at !== undefined ? r.at : ids.push([]) - 1;
            // The user's papers that cite it too.
            // Printed in two ways that share no key, it had two nodes: one now, with the links of both.
            for (const x of r.named) { const j = outAt.get(x); if (j !== undefined && j !== i && j !== mid && !drawn.has(j)) { gone.add(j); outAt.delete(x); } }
            for (const x of r.named) if (!outAt.has(x)) { outAt.set(x, i); for (const from of x.by) if (from !== mid) link(from, i, 1); }
        }
        nodes.push(i);
        drawn.add(i);
        if (i !== mid) link(mid, i, r.way);
    }
    const n = ids.length, off = new Int32Array(n + 1);
    for (let i = 0; i < n; i++) {
        if (clk.due()) { yield; clk.resumed(); }
        const l = add.get(i), from = i < g.n ? g.off[i] : 0, end = i < g.n && !gone.has(i) ? g.off[i + 1] : from;
        if (l) for (let k = from; k < end; k++) if (!gone.has(g.to[k])) l.set(g.to[k], (l.get(g.to[k]) || 0) | g.way[k]);
        off[i + 1] = off[i] + (l ? l.size : end - from);
        if (l) more[i] = l;
    }
    const to = new Int32Array(off[n]), way = new Uint8Array(off[n]);
    for (let i = 0; i < n; i++) {
        if (clk.due()) { yield; clk.resumed(); }
        const l = more[i];
        let k = off[i];
        if (l) for (const [j, w] of Array.from(l).sort((a, b) => a[0] - b[0])) { to[k] = j; way[k++] = w; }
        else if (i < g.n && !gone.has(i)) { to.set(g.to.subarray(g.off[i], g.off[i + 1]), k); way.set(g.way.subarray(g.off[i], g.off[i + 1]), k); }
    }
    return { g: { n, ids, at, outAt, off, to, way }, mid, nodes };
}

/** The links of the shortest way from `mid` to each node, 0 for itself, -1 when there is none. */
export function* wvCdReachSteps(g: WvCdGraph, mid: number): WvCbSteps<Int16Array> {
    const clk = wvStepClock(), dist = new Int16Array(g.n).fill(-1);
    dist[mid] = 0;
    for (let d = 1, edge = [mid]; edge.length; d++) {
        const next: number[] = [];
        for (const i of edge) {
            if (clk.due()) { yield; clk.resumed(); }
            for (let k = g.off[i]; k < g.off[i + 1]; k++) if (dist[g.to[k]] < 0) { dist[g.to[k]] = d; next.push(g.to[k]); }
        }
        edge = next;
    }
    return dist;
}

/** The link between `a` and `b`, seen from `a`: 1 it cites `b`, 2 `b` cites it, 3 both, 0 none. */
export function wvCdWay(g: WvCdGraph, a: number, b: number): number {
    let lo = g.off[a], hi = g.off[a + 1] - 1;
    while (lo <= hi) {
        const k = (lo + hi) >> 1;
        if (g.to[k] === b) return g.way[k];
        if (g.to[k] < b) lo = k + 1; else hi = k - 1;
    }
    return 0;
}

/** The papers linked to both `a` and `b`. */
export function wvCdBetween(g: WvCdGraph, a: number, b: number): number[] {
    const out: number[] = [];
    for (let i = g.off[a], j = g.off[b]; i < g.off[a + 1] && j < g.off[b + 1];) {
        if (g.to[i] === g.to[j]) { if (g.to[i] !== a && g.to[i] !== b) out.push(g.to[i]); i++; j++; }
        else if (g.to[i] < g.to[j]) i++; else j++;
    }
    return out;
}

/** What `a` cites (`way` 1), or what cites it (2). */
export function wvCdLinked(g: WvCdGraph, a: number, way: 1 | 2): number[] {
    const out: number[] = [];
    for (let k = g.off[a]; k < g.off[a + 1]; k++) if (g.way[k] & way) out.push(g.to[k]);
    return out;
}

/** How many of the user's papers cite each node. */
export function* wvCdCitedSteps(g: WvCdGraph): WvCbSteps<Int32Array> {
    const clk = wvStepClock(), n = new Int32Array(g.n);
    for (let i = 0; i < g.n; i++) {
        if (clk.due()) { yield; clk.resumed(); }
        for (let k = g.off[i]; k < g.off[i + 1]; k++) if (g.way[k] & 2 && g.ids[g.to[k]].length) n[i]++;
    }
    return n;
}

/** The links of "cited together": two papers of `sub` are linked when `least` or more of the user's papers cite both. The nodes
 *  keep their numbers. */
export function* wvCdTogetherSteps(g: WvCdGraph, sub: number[], least = 2): WvCbSteps<{ n: number; off: Int32Array; to: Int32Array }> {
    const clk = wvStepClock(), at = new Int32Array(g.n).fill(-1), n = sub.length;
    sub.forEach((v, i) => { at[v] = i; });
    const both = new Uint16Array(n * n);
    for (let a = 0; a < g.n; a++) {
        if (clk.due()) { yield; clk.resumed(); }
        if (!g.ids[a].length) continue;
        const l: number[] = [];
        for (let k = g.off[a]; k < g.off[a + 1]; k++) if (g.way[k] & 1 && at[g.to[k]] >= 0) l.push(at[g.to[k]]);
        for (const i of l) for (const j of l) if (i !== j) both[i * n + j]++;
    }
    const off = new Int32Array(g.n + 1), to: number[] = [];
    for (let v = 0; v < g.n; v++) {
        if (clk.due()) { yield; clk.resumed(); }
        const i = at[v];
        if (i >= 0) for (const j of sub.map((_, x) => x).filter((x) => both[i * n + x] >= least).sort((a, b) => sub[a] - sub[b])) to.push(sub[j]);
        off[v + 1] = to.length;
    }
    return { n: g.n, off, to: Int32Array.from(to) };
}
