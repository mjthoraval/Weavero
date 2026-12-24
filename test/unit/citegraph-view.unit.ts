// lib/citegraph-view.ts (Citation Graph plan §3.1 "Navigate", P1): the camera, the hit
// test, the papers in view, what a selection lights up and the focus -- on made-up
// positions and links.
import { expect } from "chai";
import {
    wvCgToScreen, wvCgToWorld, wvCgZoomAt, wvCgPan, wvCgFit, wvCgBoxOf, wvCgTimeWorld, wvCgGridNew, wvCgHit, wvCgInBox,
    wvCgViewBox, wvCgLit, wvCgFocus, wvCgFocusKey, wvCgFocusIds, WV_CG_ZOOM_MAX, WV_CG_ZOOM_MIN,
} from "../../src/lib/citegraph-view";
import type { WvCgAdj } from "../../src/lib/citegraph-build";
import { wvLtHistNew, wvLtHistGo, wvLtHistMove } from "../../src/lib/people-tree";

const close = (a: number[], b: number[]) => a.every((v, i) => Math.abs(v - b[i]) < 1e-9);

describe("lib/citegraph-view -- the camera", () => {
    it("maps world and screen both ways; a zoom keeps the point under the pointer; a pan follows it", () => {
        const c = { x: 10, y: 20, k: 2 };
        expect(wvCgToScreen(c, 15, 25)).to.deep.equal([10, 10]);
        expect(wvCgToWorld(c, 10, 10)).to.deep.equal([15, 25]);
        const z = wvCgZoomAt(c, 100, 50, 1.5);
        expect(z.k).to.equal(3);
        expect(close(wvCgToWorld(z, 100, 50), wvCgToWorld(c, 100, 50))).to.equal(true);
        expect(wvCgZoomAt(c, 0, 0, 1e9).k).to.equal(WV_CG_ZOOM_MAX);
        expect(wvCgZoomAt(c, 0, 0, 1e-9).k).to.equal(WV_CG_ZOOM_MIN);
        const p = wvCgPan(c, 20, -10);
        // The world point that was under (0, 0) is now under (20, -10).
        expect(close(wvCgToScreen(p, c.x, c.y), [20, -10])).to.equal(true);
    });

    it("fits a box in the view, centred, with its padding; one point keeps the given zoom", () => {
        const box = wvCgBoxOf([[0, 0], [100, 50], [40, 10]]);
        expect(box).to.deep.equal({ x0: 0, y0: 0, x1: 100, y1: 50 });
        const c = wvCgFit(box!, 248, 248, 24);
        expect(c.k).to.equal(2);
        expect(close(wvCgToScreen(c, 50, 25), [124, 124])).to.equal(true);
        expect(close(wvCgToScreen(c, 0, 0), [24, 74])).to.equal(true);
        const one = wvCgFit({ x0: 5, y0: 5, x1: 5, y1: 5 }, 100, 100, 10, 1.5);
        expect(one.k).to.equal(1.5);
        expect(close(wvCgToScreen(one, 5, 5), [50, 50])).to.equal(true);
        expect(wvCgBoxOf([])).to.equal(null);
    });

    it("puts the Time layout's years and rows in world units", () => {
        const lay = { pos: new Map<number, [number, number]>([[1, [2001, 0.5]], [2, [2010, 2.5]]]), lanes: [], yearMin: 2001, yearMax: 2010, noYearX: 1999, rows: 3 };
        expect(Array.from(wvCgTimeWorld(lay, 40, 16).entries())).to.deep.equal([[1, [80040, 8]], [2, [80400, 40]]]);
    });
});

describe("lib/citegraph-view -- the hit test and the papers in view", () => {
    const pos = new Map<number, [number, number]>([[1, [0, 0]], [2, [10, 0]], [3, [10.5, 0]], [4, [100, 100]], [5, [-30, 5]]]);
    const g = wvCgGridNew(pos, 8);

    it("finds the nearest node within the radius, across cells; none outside it", () => {
        expect(wvCgHit(g, 1, 1, 3)).to.equal(1);
        expect(wvCgHit(g, 10.4, 0, 3)).to.equal(3);
        expect(wvCgHit(g, 9.9, 0, 3)).to.equal(2);
        expect(wvCgHit(g, 50, 50, 3)).to.equal(null);
        expect(wvCgHit(g, 98, 98, 3)).to.equal(4);
        // Equally near two nodes: the smaller id.
        expect(wvCgHit(g, 10.25, 0, 1)).to.equal(2);
    });

    it("lists the nodes inside a box, ascending, by cells or by walking a huge box", () => {
        expect(wvCgInBox(g, { x0: -1, y0: -1, x1: 11, y1: 1 })).to.deep.equal([1, 2, 3]);
        expect(wvCgInBox(g, { x0: -1e6, y0: -1e6, x1: 1e6, y1: 1e6 })).to.deep.equal([1, 2, 3, 4, 5]);
        expect(wvCgInBox(g, wvCgViewBox({ x: -40, y: -10, k: 2 }, 40, 40))).to.deep.equal([5]);
    });

    it("a grid of 20,000 nodes answers a hover without looking at every node", () => {
        const big = new Map<number, [number, number]>();
        for (let i = 0; i < 20000; i++) big.set(i, [(i % 200) * 10, Math.floor(i / 200) * 10]);
        const bg = wvCgGridNew(big, 20);
        expect(wvCgHit(bg, 1001, 501, 4)).to.equal(50 * 200 + 100);
        expect(wvCgInBox(bg, { x0: 0, y0: 0, x1: 15, y1: 15 })).to.deep.equal([0, 1, 200, 201]);
    });
});

describe("lib/citegraph-view -- selection and focus", () => {
    // 1 <- 2 <- 3 <- 4, and 5 -> 1; 3 cites missing work 0.
    const adj: WvCgAdj = {
        out: new Map([[2, [1]], [3, [2]], [4, [3]], [5, [1]]]),
        inn: new Map([[1, [2, 5]], [2, [3]], [3, [4]]]),
        missing: new Map([[3, [0]]]),
    };

    it("a selected paper lights itself, what it cites, what cites it and its missing works", () => {
        const l = wvCgLit(adj, 3);
        expect([l.cites, l.citedBy, l.missing]).to.deep.equal([[2], [4], [0]]);
        expect(Array.from(l.all).sort()).to.deep.equal([2, 3, 4]);
        expect(Array.from(wvCgLit(adj, 1).all).sort()).to.deep.equal([1, 2, 5]);
        expect(Array.from(wvCgLit(adj, 99).all)).to.deep.equal([99]);
    });

    it("the focus: the seeds and their neighbours to a depth, either way, capped nearer first", () => {
        expect(wvCgFocus(adj, [2])).to.deep.equal([1, 2, 3]);
        expect(wvCgFocus(adj, [2], 2)).to.deep.equal([1, 2, 3, 4, 5]);
        expect(wvCgFocus(adj, [2], 2, 3)).to.deep.equal([1, 2, 3]);
        expect(wvCgFocus(adj, [4, 1])).to.deep.equal([1, 2, 3, 4, 5]);
    });

    it("a focus is a history key: Back, Forward and Home are the lineage tree's", () => {
        expect(wvCgFocusKey([])).to.equal("home");
        expect(wvCgFocusKey([7, 3])).to.equal("w3,7");
        expect(wvCgFocusIds("w3,7")).to.deep.equal([3, 7]);
        expect(wvCgFocusIds("home")).to.deep.equal([]);
        let h = wvLtHistNew("home");
        h = wvLtHistGo(h, wvCgFocusKey([3]));
        h = wvLtHistGo(h, wvCgFocusKey([4]));
        h = wvLtHistMove(h, -1);
        expect(wvCgFocusIds(h.list[h.at])).to.deep.equal([3]);
    });
});
