// lib/conn-zoom.ts: zooming the map of the Connections window and moving it around -- invented dots.
import { expect } from "chai";
import { WV_CZ_WHOLE, wvCzAt, wvCzAway, wvCzBack, wvCzBetween, wvCzCenter, wvCzCloser, wvCzDots, wvCzHeld, wvCzIsWhole, wvCzKept, wvCzMost, wvCzMove, wvCzMoves, wvCzNear, wvCzPlaced, wvCzResized, wvCzReveal, wvCzSeen, wvCzWheel, wvCzYearStep, wvCzZoom } from "../../src/lib/conn-zoom";
import type { WvCzRoom, WvCzView } from "../../src/lib/conn-zoom";
import { wvCpYearX } from "../../src/lib/conn-places";

const chance = (seed: number) => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const ROOM: WvCzRoom = { w: 668, h: 472, most: 8 }, YEARS: WvCzRoom = { w: 668, h: 472, most: 8, flat: true, left: 96 };
const near = (a: { x: number; y: number }, b: { x: number; y: number }, by = 1e-6, what = "") => { expect(a.x, what + " x").to.be.closeTo(b.x, by); expect(a.y, what + " y").to.be.closeTo(b.y, by); };
/** Views reached by a hand on the wheel and the mouse, and points of the window. */
function wandering(room: WvCzRoom, times: number, see: (v: WvCzView, r: () => number) => void, seed = 3): void {
    const r = chance(seed);
    let v: WvCzView = { ...WV_CZ_WHOLE };
    for (let i = 0; i < times; i++) {
        v = r() < 0.6 ? wvCzZoom(v, room, 0.6 + 1.2 * r(), r() * room.w, r() * room.h) : wvCzMove(v, room, (r() - 0.5) * 900, (r() - 0.5) * 900);
        see(v, r);
    }
}

describe("lib/conn-zoom -- a view and its limits", () => {
    it("the point under the pointer stays under it, all the way in", () => {
        for (const room of [ROOM, YEARS]) wandering(room, 400, (v, r) => {
            const px = (room.left || 0) + r() * (room.w - (room.left || 0)), py = r() * room.h, m = wvCzBack(v, room, px, py);
            // Over the map itself; what is beside it has nothing to keep.
            if (m.x < (room.left || 0) || m.x > room.w || m.y < 0 || m.y > room.h) return;
            const to = wvCzZoom(v, room, 1 + r() * 3, px, py);
            near(wvCzAt(to, room, m.x, m.y), { x: px, y: py }, 1e-6, JSON.stringify(v));
            expect(to.zoom).to.be.at.least(v.zoom);
        });
    });
    it("in and out again at one point, away from the sides: the same view", () => {
        const v = wvCzZoom(WV_CZ_WHOLE, ROOM, 3, 300, 200), back = wvCzZoom(wvCzZoom(v, ROOM, 1.5, 350, 250), ROOM, 1 / 1.5, 350, 250);
        expect(back.zoom).to.be.closeTo(v.zoom, 1e-9);
        near(back, v);
    });
    it("without a point, around the middle", () => {
        for (const room of [ROOM, YEARS]) { const x = room.flat ? 382 : 334, v = wvCzZoom(WV_CZ_WHOLE, room, 2); near(wvCzAt(v, room, x, 236), { x, y: 236 }); }
    });
    it("never smaller than the whole, never larger than the largest; the map never leaves the window", () => {
        for (const room of [ROOM, YEARS]) wandering(room, 1000, (v) => {
            expect(v.zoom).to.be.within(1, 8);
            const o = room.left || 0, a = wvCzAt(v, room, o, 0), b = wvCzAt(v, room, room.w, room.h);
            // The window's middle is always on the map.
            expect(a.x).to.be.below((room.w + o) / 2);
            expect(b.x).to.be.above((room.w + o) / 2);
            if (room.flat) { expect([a.y, b.y]).to.deep.equal([0, room.h]); return; }
            expect(a.y).to.be.below(room.h / 2);
            expect(b.y).to.be.above(room.h / 2);
        });
    });
    // MJT 2026-12-27, with a few papers at the right: "In full view, I cannot drag to recenter".
    it("the whole map moves too, nearly half a window each way; by the years only when it is larger", () => {
        const v = wvCzMove(WV_CZ_WHOLE, ROOM, 50, -80);
        expect(v).to.deep.equal({ zoom: 1, x: 50, y: -80 });
        expect([wvCzIsWhole(v), wvCzMoves(WV_CZ_WHOLE, ROOM), wvCzMoves(WV_CZ_WHOLE, YEARS), wvCzMoves({ zoom: 2, x: 0, y: 0 }, YEARS)]).to.deep.equal([false, true, false, true]);
        for (const [x, y] of [[-9999, 9999], [9999, -9999]]) { const u = wvCzMove(v, ROOM, x, y); expect([Math.abs(u.x) / 668, Math.abs(u.y) / 472].map((n) => Math.round(n * 1000))).to.deep.equal([490, 490]); }
        near(wvCzAt(wvCzCenter(WV_CZ_WHOLE, ROOM, 640, 60), ROOM, 640, 60), { x: 334, y: 236 }, 1e-6, "a paper at the side, in the middle");
        expect(wvCzMove(WV_CZ_WHOLE, YEARS, 50, -80)).to.deep.equal(WV_CZ_WHOLE);
    });
    it("moved, then smaller: without a jump back to the whole map in its place", () => {
        for (const from of [1.5, 3, 7]) for (const far of [9999, -9999, 120]) {
            let v = wvCzMove({ zoom: from, x: 0, y: 0 }, ROOM, far, far);
            for (let i = 0; i < 400 && !wvCzIsWhole(v); i++) {
                const to = wvCzZoom(v, ROOM, 0.99, 300, 200);
                // The map's edge comes at most as far as before, and a step is a small one.
                expect(Math.max(0, to.x)).to.be.at.most(Math.max(0, v.x) + 3);
                expect(Math.hypot(to.x - v.x, to.y - v.y), JSON.stringify([v, to])).to.be.below(60);
                v = to;
            }
            expect(v).to.deep.equal(WV_CZ_WHOLE);
        }
        expect(wvCzZoom({ zoom: 1, x: 200, y: 90 }, ROOM, 0.9, 10, 10), "moved, and as small as it gets").to.deep.equal(WV_CZ_WHOLE);
    });
    it("moved while nearly as small as it gets, then a little smaller: it comes back a little at a time, a notch of a mouse brings all of it", () => {
        // Of a step of 2 %: its share of half a window along both sides, and what the zoom itself moves.
        const across = Math.hypot(ROOM.w, ROOM.h), most = across / 2 * 4 * Math.log2(1 / 0.98) + across * (1 / 0.98 - 1);
        for (const from of [1, 1.001, 1.021, 1.1]) for (const [x, y] of [[300, -200], [-320, 40], [9999, 9999]]) {
            const start = wvCzMove({ zoom: from, x: 0, y: 0 }, ROOM, x, y);
            let v = start, n = 0;
            for (; n < 100 && !wvCzIsWhole(v); n++) {
                const to = wvCzZoom(v, ROOM, 0.98, 300, 200);
                expect(Math.hypot(to.x - v.x, to.y - v.y), JSON.stringify([v, to])).to.be.at.most(most);
                expect([Math.abs(to.x) <= Math.abs(v.x) + 8, Math.abs(to.y) <= Math.abs(v.y) + 8], JSON.stringify([v, to])).to.deep.equal([true, true]);
                v = to;
            }
            expect(v, "and it arrives").to.deep.equal(WV_CZ_WHOLE);
            expect(n, "within a pinch").to.be.within(2, 25);
            expect(wvCzZoom(start, ROOM, Math.pow(2, -0.25), 300, 200), "a notch, from " + from).to.deep.equal(WV_CZ_WHOLE);
        }
    });
    // 2026-12-27: the window's middle stays among the papers and the map's middle; the map never goes farther than the hand.
    const ring = Array.from({ length: 40 }, (_x, i) => ({ x: 334 + 220 * Math.cos(i * Math.PI / 20), y: 236 + 200 * Math.sin(i * Math.PI / 20) })), many = ((r) => Array.from({ length: 600 }, () => ({ x: 12 + r() * 644, y: 20 + r() * 432 })))(chance(12));
    const SETS: Record<string, Array<{ x: number; y: number }>> = { one: [{ x: 560, y: 90 }, { x: 600, y: 130 }, { x: 610, y: 160 }], two: [{ x: 60, y: 200 }, { x: 80, y: 260 }, { x: 600, y: 210 }, { x: 610, y: 240 }], ring, five: [{ x: 30, y: 30 }, { x: 640, y: 60 }, { x: 330, y: 440 }, { x: 100, y: 300 }, { x: 400, y: 100 }], many };
    const ZOOMS = [1, 1.02, 1.3, 3, 4, 6, 12, 30], middle = (v: WvCzView, room: WvCzRoom) => wvCzBack(v, room, (room.w + (room.left || 0)) / 2, room.h / 2);
    /** Did the map go as the hand did, or less, never the other way? */
    const asHand = (was: WvCzView, to: WvCzView, dx: number, dy: number, what: string) => { for (const [m, h] of [[to.x - was.x, dx], [to.y - was.y, dy]]) { if (Math.abs(m) > Math.abs(h) + 1e-6 || m * h < -1e-6) expect.fail(what + ": hand " + [dx, dy] + ", map " + [to.x - was.x, to.y - was.y]); } };
    it("moved anyhow by the hand, from anywhere: no step moves the map more than the hand, nor against it", () => {
        for (const [name, dots] of Object.entries(SETS)) for (const base of [ROOM, YEARS]) for (const zoom of ZOOMS) {
            const r = chance(5), room = { ...base, most: 30 }, o = room.left || 0;
            let v = wvCzHeld({ zoom, x: 0, y: 0 }, room), hand = [0, 0];
            for (let i = 0; i < 400; i++) {
                // Now and then from a place no hand came to (a zoom, a filter); a hand that goes on, bends, trembles, jumps.
                if (i % 50 === 0) v = wvCzHeld({ zoom, x: (r() - 0.5) * 2 * room.w * zoom, y: (r() - 0.5) * 2 * room.h * zoom }, room);
                if (r() < 0.1) hand = [(r() - 0.5) * 60, (r() - 0.5) * 60];
                const [dx, dy] = r() < 0.02 ? [(r() - 0.5) * 3000, (r() - 0.5) * 3000] : [hand[0] + (r() - 0.5) * 8, hand[1] + (r() - 0.5) * 8], to = wvCzKept(v, room, dots, dx, dy);
                asHand(v, to, dx, dy, name + (o ? ", years" : "") + " at " + zoom + ", step " + i);
                if (to.zoom !== v.zoom) expect.fail("another zoom");
                v = to;
            }
        }
    });
    it("every paper comes to the middle of the window, and back, whatever empty space is between; no step on the way is refused", () => {
        for (const [name, dots] of Object.entries(SETS)) for (const zoom of ZOOMS) {
            const room = { ...ROOM, most: 30 };
            let v: WvCzView = { zoom, x: (1 - zoom) * 334, y: (1 - zoom) * 236 };
            for (const d of [...dots.slice(0, 8), dots[dots.length - 1], { x: 334, y: 236 }]) {
                const n = 60, m = middle(v, room), dx = (m.x - d.x) * zoom / n, dy = (m.y - d.y) * zoom / n;
                for (let i = 0; i < n; i++) { const to = wvCzKept(v, room, dots, dx, dy); if (Math.hypot(to.x - v.x - dx, to.y - v.y - dy) > 1e-6) expect.fail(name + " at " + zoom + ", stopped at step " + i); v = to; }
                near(wvCzAt(v, room, d.x, d.y), { x: 334, y: 236 }, 1e-3, name + " at " + zoom);
            }
        }
    });
    it("at the side of the box it stops along that side and goes on along the other", () => {
        // The map's middle is (334, 236); the papers of "one" are up to 610 to the right and 90 to the top.
        let v = wvCzKept(WV_CZ_WHOLE, ROOM, SETS.one, -5000, 5000);
        near(middle(v, ROOM), { x: 610, y: 90 });
        near(wvCzKept(WV_CZ_WHOLE, ROOM, SETS.one, 40, -40), WV_CZ_WHOLE, 1e-6, "away from all of them");
        near(wvCzKept(v, ROOM, SETS.one, -10, -30), { x: v.x, y: v.y - 30 });
        v = wvCzKept({ zoom: 4, x: -1002, y: -708 }, ROOM, SETS.one, 200, 70);
        near(v, { x: -1002, y: -638 });
    });
    it("outside the box already: not pulled in; inward as the hand goes, outward not at all, along the other side as ever", () => {
        const v = wvCzCenter({ zoom: 6, x: 0, y: 0 }, ROOM, 60, 200);
        near(wvCzKept(v, ROOM, SETS.one, 0, 0), v);
        near(wvCzKept(v, ROOM, SETS.one, 25, 12), { x: v.x, y: v.y + 12 });
        near(wvCzKept(v, ROOM, SETS.one, -25, 12), { x: v.x - 25, y: v.y + 12 });
        near(middle(wvCzKept(v, ROOM, SETS.one, -99999, 0), ROOM), { x: 610, y: 200 }, 1e-6, "in one move to the other side");
    });
    it("no paper drawn: between the map's middle and the center; nothing at all: it stays", () => {
        near(middle(wvCzKept(WV_CZ_WHOLE, ROOM, [{ x: 300, y: 250 }], 900, -900), ROOM), { x: 300, y: 250 });
        near(wvCzKept(WV_CZ_WHOLE, ROOM, [], -30, 20), WV_CZ_WHOLE);
    });
    it("by the years: along the width only, and what stays at the left does not count", () => {
        expect(wvCzKept(WV_CZ_WHOLE, YEARS, SETS.two, 40, 10)).to.deep.equal(WV_CZ_WHOLE);
        const dots = [{ x: 40, y: 100 }, { x: 420, y: 30 }, { x: 520, y: 400 }], v = wvCzCenter({ zoom: 4, x: 0, y: 0 }, YEARS, 450, 0);
        near(wvCzKept(v, YEARS, dots, -30, 50), { x: v.x - 30, y: 0 });
        expect(middle(wvCzKept(v, YEARS, dots, -9999, 0), YEARS).x, "the last paper").to.be.closeTo(520, 1e-6);
        expect(middle(wvCzKept(v, YEARS, dots, 9999, 0), YEARS).x, "the map's middle, not the paper without a year").to.be.closeTo(382, 1e-6);
    });
    it("2,000 papers: a step takes no time to speak of", () => {
        const dots = Array.from({ length: 2000 }, (_x, i) => ({ x: (i * 7919) % 300, y: (i * 104729) % 200 })), v = wvCzCenter({ zoom: 7, x: 0, y: 0 }, ROOM, 600, 440), t0 = Date.now();
        for (let i = 0; i < 200; i++) wvCzKept(v, ROOM, dots, -3, -3);
        expect((Date.now() - t0) / 200).to.be.below(4);
    });
    it("zooming out ends at the whole map exactly", () => {
        expect(wvCzZoom(WV_CZ_WHOLE, ROOM, 0.5, 10, 10)).to.deep.equal(WV_CZ_WHOLE);
        wandering(ROOM, 50, (v) => expect(wvCzZoom(v, ROOM, 0.001, 20, 400)).to.deep.equal(WV_CZ_WHOLE));
        expect([wvCzIsWhole(WV_CZ_WHOLE), wvCzIsWhole({ zoom: 1.2, x: 0, y: 0 })]).to.deep.equal([true, false]);
    });
    it("a paper in the map's corner comes most of the way to the middle", () => {
        const v = wvCzCenter({ zoom: 6, x: 0, y: 0 }, ROOM, 12, 20), p = wvCzAt(v, ROOM, 12, 20);
        expect(p.x).to.be.within(280, 334);
        expect(p.y).to.be.within(190, 236);
    });
    it("moved: by the pixels of the hand", () => {
        const v = wvCzZoom(WV_CZ_WHOLE, ROOM, 4), w = wvCzMove(v, ROOM, 30, -12);
        near(w, { x: v.x + 30, y: v.y - 12 });
        const y = wvCzMove(wvCzZoom(WV_CZ_WHOLE, YEARS, 4), YEARS, 30, -12);
        expect(y.y, "the years: along the width only").to.equal(0);
    });
    it("numbers that are none: the view stays one", () => {
        const v = wvCzZoom(WV_CZ_WHOLE, ROOM, 2);
        for (const t of [NaN, 0, -1]) expect(wvCzZoom(v, ROOM, t)).to.deep.equal(v);
        expect(wvCzHeld({ zoom: NaN, x: NaN, y: 3 }, ROOM)).to.deep.equal(WV_CZ_WHOLE);
        expect(wvCzHeld({ zoom: 2, x: NaN, y: 0 }, ROOM).x).to.equal(0);
    });
    it("the largest zoom: more for a crowded map, between 4 and 12", () => {
        expect(wvCzMost(600, 668, 472)).to.be.within(10, 11);
        expect(wvCzMost(300, 668, 472)).to.be.within(7, 8);
        expect([wvCzMost(1, 668, 472), wvCzMost(0, 668, 472), wvCzMost(600, 100, 100), wvCzMost(5, 0, 0)]).to.deep.equal([4, 4, 12, 12]);
        expect(wvCzHeld({ zoom: 99, x: 0, y: 0 }, { w: 668, h: 472 }).zoom, "none given").to.equal(12);
    });
    // MJT 2026-12-27, a fan of works 7 px apart on a map of 608: "Why this maximum zoom level?"
    it("the closest papers have room for a name each at the largest, however much room there is elsewhere", () => {
        const fan = Array.from({ length: 60 }, (_x, i) => ({ x: 900 + (i % 10) * 7, y: 300 + Math.floor(i / 10) * 8 })), wide = Array.from({ length: 20 }, (_x, i) => ({ x: i * 60, y: i * 30 }));
        const near = wvCzNear([...wide, ...fan]), most = wvCzMost(608, 1490, 750, near);
        expect(near).to.equal(7);
        expect(wvCzMost(608, 1490, 750)).to.be.within(5, 6);
        expect(near * most, "names are as large at any zoom").to.be.closeTo(64, 1e-9);
        // The order they come in is no matter, nor is a paper far off.
        expect(wvCzNear([...fan].reverse())).to.equal(7);
    });
    it("two in one place do not make it endless; far apart, it is as it was", () => {
        expect(wvCzNear([{ x: 5, y: 5 }, { x: 5, y: 5 }, { x: 5.4, y: 5 }])).to.equal(Infinity);
        expect(wvCzNear([{ x: 5, y: 5 }, { x: 5, y: 5 }, { x: 45, y: 35 }])).to.equal(50);
        expect([wvCzNear([]), wvCzNear([{ x: 1, y: 1 }])]).to.deep.equal([Infinity, Infinity]);
        expect(wvCzMost(20, 900, 600, 1)).to.equal(30);
        expect([wvCzMost(20, 900, 600, 200), wvCzMost(20, 900, 600, Infinity)]).to.deep.equal([4, 4]);
    });
    it("2,000 papers: found in a moment", () => {
        const l = Array.from({ length: 2000 }, (_x, i) => ({ x: (i * 7919) % 1400, y: (i * 104729) % 701 })), t0 = Date.now();
        for (let i = 0; i < 20; i++) wvCzNear(l);
        expect((Date.now() - t0) / 20).to.be.below(20);
    });
    it("a tiny map, and none at all", () => {
        for (const room of [{ w: 40, h: 30, most: 8 }, { w: 1, h: 1 }, { w: 0, h: 0 }, { w: 50, h: 40, left: 96, flat: true }]) wandering(room, 100, (v) => {
            for (const n of [v.zoom, v.x, v.y, wvCzAt(v, room, 10, 10).x, wvCzBack(v, room, 10, 10).x]) expect(Number.isFinite(n), JSON.stringify([room, v])).to.equal(true);
        });
    });
});

describe("lib/conn-zoom -- another size, another view", () => {
    it("the window resized while zoomed: the same zoom, the same middle", () => {
        for (const [was, now] of [[ROOM, { w: 1000, h: 300, most: 8 }], [ROOM, { w: 300, h: 700, most: 8 }], [YEARS, { ...YEARS, w: 1100, h: 600 }]] as Array<[WvCzRoom, WvCzRoom]>) {
            const v = wvCzZoom(WV_CZ_WHOLE, was, 4, 200, 150), to = wvCzResized(v, was, now), o = was.left || 0, m = wvCzBack(v, was, (was.w + o) / 2, was.h / 2), n = wvCzBack(to, now, (now.w + o) / 2, now.h / 2);
            expect(to.zoom).to.equal(v.zoom);
            expect((n.x - o) / (now.w - o)).to.be.closeTo((m.x - o) / (was.w - o), 1e-9);
            if (!was.flat) expect(n.y / now.h).to.be.closeTo(m.y / was.h, 1e-9);
            near(wvCzResized(to, now, was), v, 1e-6, "and back");
        }
        expect(wvCzResized(WV_CZ_WHOLE, ROOM, { w: 300, h: 300 })).to.deep.equal(WV_CZ_WHOLE);
        expect(wvCzResized({ zoom: 7, x: -900, y: -900 }, ROOM, { ...ROOM, most: 5 }).zoom, "a smaller largest").to.equal(5);
    });
    it("the drawing comes closer or goes away while zoomed: what is in the middle stays there, as large; past the whole it is the whole", () => {
        const hub = { x: 334, y: 236 }, room = { ...ROOM, most: 12 };
        wandering(room, 300, (v, r) => {
            const k = 0.5 + 1.5 * r(), to = wvCzCloser(v, room, hub, k), p = { x: r() * room.w, y: r() * room.h }, now = { x: hub.x + (p.x - hub.x) * k, y: hub.y + (p.y - hub.y) * k };
            if (wvCzIsWhole(v)) { expect(to).to.deep.equal(v); return; }
            const zoom = v.zoom > 1.0005 ? Math.max(1, Math.min(12, v.zoom / k)) : 1;
            expect(to.zoom).to.be.closeTo(zoom, 1e-9);
            expect(to).to.deep.equal(wvCzHeld(to, room));
            // As far as the limits let it: every point where it was.
            if (v.zoom > 1.0005 && v.zoom / k > 1.01 && v.zoom / k < 12) {
                const free = { zoom: v.zoom / k, x: v.x + hub.x * v.zoom * (1 - 1 / k), y: v.y + hub.y * v.zoom * (1 - 1 / k) }, held = wvCzHeld(free, room);
                if (Math.hypot(held.x - free.x, held.y - free.y) < 1e-9) near(wvCzAt(to, room, now.x, now.y), wvCzAt(v, room, p.x, p.y), 1e-6);
            }
        });
        const v = wvCzZoom(WV_CZ_WHOLE, room, 3, 400, 200);
        near(wvCzCloser(wvCzCloser(v, room, hub, 1.4), room, hub, 1 / 1.4), v, 1e-6, "and back");
        for (const k of [1, 0, NaN]) expect(wvCzCloser(v, room, hub, k)).to.equal(v);
    });
    it("moved only: another size keeps what was in the middle, a filter or the cursor too, and as many papers again give the same view", () => {
        const hub = { x: 334, y: 236 }, v = wvCzMove(WV_CZ_WHOLE, ROOM, -180, 90), now = { w: 1000, h: 300, most: 8 }, m = wvCzBack(v, ROOM, 334, 236), n = wvCzBack(wvCzResized(v, ROOM, now), now, 500, 150);
        near({ x: n.x / 1000, y: n.y / 300 }, { x: m.x / 668, y: m.y / 472 });
        // Nobody zoomed: with papers back on the map (k under 1) it stays the smallest, none of them outside it (2026-12-27).
        const less = wvCzCloser(v, ROOM, hub, 0.8);
        expect(less.zoom).to.equal(1);
        near(wvCzAt(less, ROOM, hub.x + (m.x - hub.x) * 0.8, hub.y + (m.y - hub.y) * 0.8), { x: 334, y: 236 });
        expect(wvCzCloser({ zoom: 1.2, x: -90, y: 0 }, ROOM, hub, 1.5), "zoomed, past the whole").to.deep.equal(WV_CZ_WHOLE);
        expect(wvCzCloser(v, ROOM, hub, 1.1).zoom).to.equal(1);
    });
    it("from one view to another: both ends exact, the zoom by equal shares, one point standing still", () => {
        const a = wvCzZoom(WV_CZ_WHOLE, ROOM, 1.5, 100, 100), b = wvCzZoom(a, ROOM, 4, 420, 300), m = wvCzBack(a, ROOM, 420, 300);
        near(wvCzBetween(a, b, 0), a);
        expect([wvCzBetween(a, b, 1), wvCzBetween(a, b, 7)]).to.deep.equal([b, b]);
        expect(wvCzBetween(a, b, 0.5).zoom).to.be.closeTo(3, 1e-9);
        for (const t of [0.2, 0.5, 0.9]) near(wvCzAt(wvCzBetween(a, b, t), ROOM, m.x, m.y), { x: 420, y: 300 });
        near(wvCzBetween(b, wvCzMove(b, ROOM, 40, 20), 0.25), { x: b.x + 10, y: b.y + 5 });
    });
});

describe("lib/conn-zoom -- the wheel", () => {
    const turn = (deltaY: number, deltaMode = 0, more = {}) => wvCzWheel({ deltaX: 0, deltaY, deltaMode, ...more });
    it("a notch is the same in lines and in px; four make twice; up is larger", () => {
        expect(turn(-3, 1).times).to.be.closeTo(turn(-100).times, 1e-12);
        expect(Math.pow(turn(-3, 1).times, 4)).to.be.closeTo(2, 1e-9);
        expect(turn(3, 1).times * turn(-3, 1).times).to.be.closeTo(1, 1e-12);
        expect(turn(-1, 2).times).to.be.closeTo(turn(-200).times, 1e-12);
    });
    it("a trackpad's many small deltas make what one large one does", () => {
        let t = 1;
        for (let i = 0; i < 50; i++) t *= turn(-2).times;
        expect(t).to.be.closeTo(turn(-100).times, 1e-9);
    });
    it("a pinch follows the fingers: 100 px is e times; Ctrl with a mouse's lines is a notch as any", () => {
        let t = 1;
        for (let i = 0; i < 20; i++) t *= turn(-5, 0, { ctrlKey: true }).times;
        expect(t).to.be.closeTo(Math.E, 1e-9);
        expect(turn(-3, 1, { ctrlKey: true }).times).to.be.closeTo(turn(-3, 1).times, 1e-12);
        expect(turn(-3, 1, { metaKey: true }).times).to.be.closeTo(turn(-3, 1).times, 1e-12);
    });
    it("one event: 1.5 times at most", () => {
        for (const [y, mode, more] of [[-5000, 0, {}], [-90, 1, {}], [-9, 2, {}], [-400, 0, { ctrlKey: true }]] as const) { expect(turn(y, mode, more).times).to.be.closeTo(1.5, 1e-9); expect(turn(-y, mode, more).times).to.be.closeTo(1 / 1.5, 1e-9); }
    });
    it("with Shift, or sideways, it moves along the width and does not zoom", () => {
        expect(turn(3, 1, { shiftKey: true })).to.deep.equal({ times: 1, dx: -100, dy: 0 });
        expect(wvCzWheel({ deltaX: 3, deltaY: 0, deltaMode: 1, shiftKey: true }), "turned by the system").to.deep.equal({ times: 1, dx: -100, dy: 0 });
        expect(wvCzWheel({ deltaX: -30, deltaY: 8, deltaMode: 0 })).to.deep.equal({ times: 1, dx: 30, dy: 0 });
        expect(wvCzWheel({ deltaX: 8, deltaY: -30, deltaMode: 0 }).times).to.be.above(1);
        expect(wvCzWheel({ deltaX: 30, deltaY: -8, deltaMode: 0, ctrlKey: true }).times, "a pinch is never sideways").to.be.above(1);
    });
    it("nothing turned: nothing asked", () => { expect(turn(0)).to.deep.equal({ times: 1, dx: 0, dy: 0 }); });
});

describe("lib/conn-zoom -- what is drawn, what is seen", () => {
    const r = chance(8), dots = Array.from({ length: 600 }, () => ({ x: 12 + r() * 644, y: 20 + r() * 432, r: 2.4 + r() * 7 }));
    it("dots by the cube root: slower than the distances", () => {
        const v = { zoom: 8, x: 0, y: 0 };
        expect(wvCzDots(v)).to.be.closeTo(2, 1e-12);
        expect([wvCzDots(WV_CZ_WHOLE), wvCzDots(v, true)]).to.deep.equal([1, 1]);
        const [a, b] = wvCzPlaced(v, ROOM, [{ x: 100, y: 100, r: 5 }, { x: 110, y: 100, r: 5 }]);
        expect(b.x - a.x - a.r - b.r, "two that touched: three widths of a dot between them").to.be.closeTo(60, 1e-9);
    });
    it("what else a dot says goes with it, and it is not changed", () => {
        const d = { x: 10, y: 20, r: 3, key: "a" }, [p] = wvCzPlaced({ zoom: 2, x: -5, y: 1 }, ROOM, [d]);
        expect([p.key, p.x, p.y, d.x]).to.deep.equal(["a", 15, 41, 10]);
    });
    it("in view: those of which something shows, the whole map all of them", () => {
        expect(wvCzSeen(WV_CZ_WHOLE, ROOM, dots)).to.have.length(600);
        wandering(ROOM, 100, (v) => {
            const all = wvCzPlaced(v, ROOM, dots), want = all.map((_, i) => i).filter((i) => all[i].x + all[i].r > 0 && all[i].x - all[i].r < 668 && all[i].y + all[i].r > 0 && all[i].y - all[i].r < 472);
            expect(wvCzSeen(v, ROOM, dots)).to.deep.equal(want);
            expect(wvCzSeen(v, ROOM, dots, 50).length).to.be.at.least(want.length);
        });
    });
    it("one paper; all of them at one place", () => {
        const v = wvCzZoom(WV_CZ_WHOLE, ROOM, 5, 300, 200);
        expect(wvCzSeen(v, ROOM, [{ x: 300, y: 200, r: 4 }])).to.deep.equal([0]);
        expect(wvCzSeen(v, ROOM, [{ x: 20, y: 30, r: 4 }])).to.deep.equal([]);
        expect(wvCzSeen(v, ROOM, [])).to.deep.equal([]);
        const same = Array.from({ length: 50 }, () => ({ x: 300, y: 200, r: 4 }));
        expect(wvCzSeen(v, ROOM, same)).to.have.length(50);
        for (const p of wvCzPlaced(v, ROOM, same)) near(p, { x: 300, y: 200 });
    });
    it("a dot over the map's side moves with the others", () => { near(wvCzAt({ zoom: 2, x: 0, y: 0 }, ROOM, -3, 0), { x: -6, y: 0 }); });
    it("600 papers in well under a frame", () => {
        const v = wvCzZoom(WV_CZ_WHOLE, ROOM, 3, 300, 200), t = performance.now();
        for (let i = 0; i < 200; i++) wvCzSeen(v, ROOM, dots, 20);
        expect((performance.now() - t) / 200, "ms").to.be.below(2);
    });
});

describe("lib/conn-zoom -- the years", () => {
    const years = { w: 668, h: 472, from: 1970, to: 2026 };
    it("the names of the lanes and the papers without a year stay; the years go under them", () => {
        const v = wvCzZoom(WV_CZ_WHOLE, YEARS, 4, 500, 200), none = { x: wvCpYearX(0, years), y: 100, r: 4 }, old = { x: wvCpYearX(1901, years), y: 100, r: 4 }, at = { x: wvCpYearX(2010, years), y: 77, r: 4 };
        near(wvCzAt(v, YEARS, none.x, none.y), none);
        expect(wvCzAt(v, YEARS, old.x, old.y).x).to.be.below(old.x);
        expect(wvCzAt(v, YEARS, at.x, at.y).y, "no paper leaves its lane").to.equal(77);
        expect(wvCzSeen(v, YEARS, [none, old, at])).to.deep.equal([0, 2]);
        near(wvCzBack(v, YEARS, none.x, 100), none);
    });
    it("more years are written where there is room", () => {
        expect([9.5, 23, 38, 76, 4, 1, 0.1].map((px) => wvCzYearStep(px))).to.deep.equal([5, 2, 2, 1, 20, 50, 100]);
        expect(wvCzYearStep(20, 20)).to.equal(1);
    });
});

describe("lib/conn-zoom -- where the center is", () => {
    const hub = { x: 334, y: 236, r: 18 };
    it("seen: nothing to say, as long as an edge of it shows", () => {
        expect(wvCzAway(WV_CZ_WHOLE, ROOM, hub)).to.equal(null);
        expect(wvCzAway({ zoom: 1, x: -351, y: 0 }, ROOM, hub), "its edge").to.equal(null);
        expect(wvCzAway({ zoom: 1, x: -353, y: 0 }, ROOM, hub)).to.not.equal(null);
    });
    it("off the screen: the direction it is in, an arrow just inside that side", () => {
        const v = { zoom: 4, x: 0, y: 0 };
        for (const [x, y, turn, at] of [[-1336 + 900, -944 + 236, 0, [650, 236]], [-1336 - 200, -944 + 236, Math.PI, [18, 236]], [-1336 + 334, -944 + 700, Math.PI / 2, [334, 454]], [-1336 + 334, -944 - 100, -Math.PI / 2, [334, 18]]] as Array<[number, number, number, [number, number]]>) {
            const a = wvCzAway({ ...v, x, y }, ROOM, hub)!;
            expect(Math.abs(a.turn)).to.be.closeTo(Math.abs(turn), 1e-9);
            if (Math.abs(turn) < 3) expect(a.turn).to.be.closeTo(turn, 1e-9);
            near(a, { x: at[0], y: at[1] });
        }
        const a = wvCzAway({ zoom: 4, x: -1336 + 900, y: -944 + 236 }, ROOM, hub)!;
        expect(a.far).to.be.closeTo(250, 1e-9);
    });
    it("anywhere the hand goes: the arrow is in the window, and points at it", () => {
        let off = 0;
        for (const room of [ROOM, YEARS]) wandering(room, 500, (v) => {
            const a = wvCzAway(v, room, hub), p = wvCzAt(v, room, hub.x, hub.y);
            if (!a) return;
            off++;
            expect(a.x).to.be.within(room.left || 0, 668);
            expect(a.y).to.be.within(0, 472);
            near({ x: a.x + a.far * Math.cos(a.turn), y: a.y + a.far * Math.sin(a.turn) }, p);
        });
        expect(off).to.be.above(50);
    });
    it("under the names of the lanes: off the screen too; in the column that stays: never", () => {
        const v = wvCzCenter({ zoom: 6, x: 0, y: 0 }, YEARS, 600, 200);
        expect(Math.cos(wvCzAway(v, YEARS, { x: 300, y: 200, r: 18 })!.turn), "to the left").to.be.below(-0.98);
        expect(wvCzAway(v, YEARS, { x: 84, y: 200, r: 18 })).to.equal(null);
    });
    it("a paper chosen in the list comes into view, by the least; one in view moves nothing", () => {
        const v = wvCzZoom(WV_CZ_WHOLE, ROOM, 5, 0, 0), there = { x: 60, y: 50, r: 5 }, away = { x: 400, y: 50, r: 5 }, to = wvCzReveal(v, ROOM, away);
        expect(wvCzReveal(v, ROOM, there)).to.equal(v);
        near(wvCzAt(to, ROOM, 400, 50), { x: 668 - 29, y: 250 });
        near(wvCzAt(wvCzReveal(to, ROOM, { x: 60, y: 90, r: 5 }), ROOM, 60, 90), { x: 29, y: 472 - 29 });
        near(wvCzAt(wvCzReveal(v, YEARS, { x: 500, y: 460, r: 5 }), YEARS, 500, 460), { x: 639, y: 460 });
        expect(wvCzReveal(v, YEARS, { x: 84, y: 460, r: 5 })).to.equal(v);
        const small = wvCzReveal({ zoom: 4, x: 0, y: 0 }, { w: 40, h: 30, most: 8 }, { x: 30, y: 20, r: 5 });
        near(wvCzAt(small, { w: 40, h: 30 }, 30, 20), { x: 20, y: 15 });
    });
});
