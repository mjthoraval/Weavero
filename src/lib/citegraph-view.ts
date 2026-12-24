// Citation Graph, the view's model (plan work/citation-graph-plan-2026-12-11.md §3.1
// "Navigate", P1): what the page that draws the graph needs beyond the graph itself --
// the camera (pan, zoom at the pointer, fit), the hit test of a click or a hover, the
// papers in view (only those are drawn), what a selected paper lights up, and the focus
// neighbourhood a double-click opens. Pure: no DOM, no canvas, so a unit test drives it;
// the page (P1) draws from it. The focus history is the lineage tree's
// (lib/people-tree.ts wvLtHist*: Back / Forward / Home), keyed by "w<id>" / "home".

import type { WvCgAdj, WvCgLayout } from "./citegraph-build";

// ---- the camera ----------------------------------------------------------------------

/** World -> screen: screen = (world - [x, y]) * k. `k`: screen pixels per world unit. */
export interface WvCgCamera { x: number; y: number; k: number }

/** The zoom's range: from a whole library of tens of thousands of papers on a laptop's
 *  screen to one paper filling it. */
export const WV_CG_ZOOM_MIN = 0.02;
export const WV_CG_ZOOM_MAX = 8;

export function wvCgToScreen(c: WvCgCamera, wx: number, wy: number): [number, number] {
    return [(wx - c.x) * c.k, (wy - c.y) * c.k];
}

export function wvCgToWorld(c: WvCgCamera, sx: number, sy: number): [number, number] {
    return [sx / c.k + c.x, sy / c.k + c.y];
}

/** Zoom by `factor` keeping the world point under the screen point (sx, sy) where it is
 *  (Ctrl+wheel at the pointer, as the lineage tree), the zoom held in its range. */
export function wvCgZoomAt(c: WvCgCamera, sx: number, sy: number, factor: number, kMin = WV_CG_ZOOM_MIN, kMax = WV_CG_ZOOM_MAX): WvCgCamera {
    const k = Math.min(kMax, Math.max(kMin, c.k * factor));
    const [wx, wy] = wvCgToWorld(c, sx, sy);
    return { x: wx - sx / k, y: wy - sy / k, k };
}

/** Move the view by a drag of (dx, dy) screen pixels: the world follows the pointer. */
export function wvCgPan(c: WvCgCamera, dx: number, dy: number): WvCgCamera {
    return { x: c.x - dx / c.k, y: c.y - dy / c.k, k: c.k };
}

/** The world's box of some points. */
export interface WvCgBox { x0: number; y0: number; x1: number; y1: number }

export function wvCgBoxOf(points: Iterable<[number, number]>): WvCgBox | null {
    let b: WvCgBox | null = null;
    for (const [x, y] of points) {
        if (!b) b = { x0: x, y0: y, x1: x, y1: y };
        else { if (x < b.x0) b.x0 = x; if (y < b.y0) b.y0 = y; if (x > b.x1) b.x1 = x; if (y > b.y1) b.y1 = y; }
    }
    return b;
}

/** The camera that shows `box` whole in a w x h view with `pad` screen pixels around,
 *  centred (Home; a focus). A box of one point keeps the zoom `kOne`. */
export function wvCgFit(box: WvCgBox, w: number, h: number, pad = 24, kOne = 1): WvCgCamera {
    const bw = box.x1 - box.x0, bh = box.y1 - box.y0;
    const iw = Math.max(1, w - 2 * pad), ih = Math.max(1, h - 2 * pad);
    let k = bw > 0 || bh > 0 ? Math.min(bw > 0 ? iw / bw : Infinity, bh > 0 ? ih / bh : Infinity) : kOne;
    k = Math.min(WV_CG_ZOOM_MAX, Math.max(WV_CG_ZOOM_MIN, k));
    const cx = (box.x0 + box.x1) / 2, cy = (box.y0 + box.y1) / 2;
    return { x: cx - w / 2 / k, y: cy - h / 2 / k, k };
}

/** The Time layout's places in world units: `colW` per year, `rowH` per row. */
export function wvCgTimeWorld(lay: WvCgLayout, colW: number, rowH: number): Map<number, [number, number]> {
    const out = new Map<number, [number, number]>();
    for (const [id, [x, y]] of lay.pos) out.set(id, [x * colW, y * rowH]);
    return out;
}

// ---- the hit test and the papers in view ----------------------------------------------

/** A uniform grid over the nodes' places: a click, a hover and the view's culling look
 *  in the few cells they touch, not at every node (20,000 papers: a hover per mouse move). */
export interface WvCgGrid { cell: number; cells: Map<string, number[]>; pos: Map<number, [number, number]> }

export function wvCgGridNew(pos: Map<number, [number, number]>, cell: number): WvCgGrid {
    const cells = new Map<string, number[]>();
    const ids = Array.from(pos.keys()).sort((a, b) => a - b);
    for (const id of ids) {
        const [x, y] = pos.get(id) as [number, number];
        const k = Math.floor(x / cell) + ":" + Math.floor(y / cell);
        const a = cells.get(k);
        if (a) a.push(id); else cells.set(k, [id]);
    }
    return { cell, cells, pos };
}

/** The node nearest to world point (wx, wy) within `r` world units, ties to the smaller
 *  id; null for none. */
export function wvCgHit(g: WvCgGrid, wx: number, wy: number, r: number): number | null {
    let best: number | null = null, bd = r * r;
    const cx0 = Math.floor((wx - r) / g.cell), cx1 = Math.floor((wx + r) / g.cell);
    const cy0 = Math.floor((wy - r) / g.cell), cy1 = Math.floor((wy + r) / g.cell);
    for (let cx = cx0; cx <= cx1; cx++) for (let cy = cy0; cy <= cy1; cy++) {
        for (const id of g.cells.get(cx + ":" + cy) || []) {
            const [x, y] = g.pos.get(id) as [number, number];
            const d = (x - wx) * (x - wx) + (y - wy) * (y - wy);
            if (d < bd || (d === bd && best !== null && id < best)) { bd = d; best = id; }
            else if (d === bd && best === null) best = id;
        }
    }
    return best;
}

/** The nodes inside a world box, ascending: what the page draws (the rest is off screen). */
export function wvCgInBox(g: WvCgGrid, b: WvCgBox): number[] {
    const out: number[] = [];
    const cx0 = Math.floor(b.x0 / g.cell), cx1 = Math.floor(b.x1 / g.cell);
    const cy0 = Math.floor(b.y0 / g.cell), cy1 = Math.floor(b.y1 / g.cell);
    // A box far larger than the grid: walk the cells that exist instead of the box's.
    if ((cx1 - cx0 + 1) * (cy1 - cy0 + 1) > g.cells.size) {
        for (const ids of g.cells.values()) for (const id of ids) {
            const [x, y] = g.pos.get(id) as [number, number];
            if (x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1) out.push(id);
        }
    }
    else {
        for (let cx = cx0; cx <= cx1; cx++) for (let cy = cy0; cy <= cy1; cy++) {
            for (const id of g.cells.get(cx + ":" + cy) || []) {
                const [x, y] = g.pos.get(id) as [number, number];
                if (x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1) out.push(id);
            }
        }
    }
    return out.sort((a, b2) => a - b2);
}

/** The world box a w x h view shows through camera `c`. */
export function wvCgViewBox(c: WvCgCamera, w: number, h: number): WvCgBox {
    return { x0: c.x, y0: c.y, x1: c.x + w / c.k, y1: c.y + h / c.k };
}

// ---- what a selection lights up, and the focus ----------------------------------------

/** A selected paper lights itself, what it cites and what cites it (plan: "what it cites
 *  and what cites it lit up, the rest faded"); `missing`: the missing works it cites
 *  (indexes as wvCgAdjacency's). */
export interface WvCgLit { id: number; cites: number[]; citedBy: number[]; missing: number[]; all: Set<number> }

export function wvCgLit(adj: WvCgAdj, id: number): WvCgLit {
    const cites = adj.out.get(id) || [], citedBy = adj.inn.get(id) || [];
    const all = new Set<number>([id, ...cites, ...citedBy]);
    return { id, cites: cites.slice(), citedBy: citedBy.slice(), missing: (adj.missing.get(id) || []).slice(), all };
}

/** The focus around `seeds` (a double-click, "Show in Citation Graph" on items): the
 *  seeds and the papers within `depth` citations of them either way, ascending -- capped
 *  at `cap` papers, the nearer first, then the smaller id (a hub's neighbourhood can be
 *  the whole library). */
export function wvCgFocus(adj: WvCgAdj, seeds: number[], depth = 1, cap = 400): number[] {
    const seen = new Map<number, number>();
    let ring = Array.from(new Set(seeds)).sort((a, b) => a - b);
    for (const s of ring) seen.set(s, 0);
    for (let d = 1; d <= depth && ring.length; d++) {
        const next = new Set<number>();
        for (const id of ring) {
            for (const n of adj.out.get(id) || []) if (!seen.has(n)) next.add(n);
            for (const n of adj.inn.get(id) || []) if (!seen.has(n)) next.add(n);
        }
        ring = Array.from(next).sort((a, b) => a - b);
        for (const n of ring) seen.set(n, d);
    }
    const out = Array.from(seen.entries()).sort((a, b) => a[1] - b[1] || a[0] - b[0]).slice(0, Math.max(cap, seeds.length)).map((e) => e[0]);
    return out.sort((a, b) => a - b);
}

/** A focus history key of a paper, and back. */
export function wvCgFocusKey(ids: number[]): string { return ids.length ? "w" + ids.slice().sort((a, b) => a - b).join(",") : "home"; }
export function wvCgFocusIds(key: string): number[] { return key === "home" || !key.startsWith("w") ? [] : key.slice(1).split(",").map(Number).filter((n) => Number.isFinite(n)); }
