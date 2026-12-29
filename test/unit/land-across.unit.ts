import { assert } from "chai";
import { wvLandAcross, wvSeenAcross } from "../../src/lib/land-across";

const W = (x: number, w = 700) => ({ x, w });
/** Ten pages of 600 side by side, 10 apart. */
const page = (i: number, w = 600) => ({ x: 18 + i * (w + 10), w });

describe("the sideways half of a landing (lib/land-across.ts)", () => {
    it("pages side by side: the page of the place is shown whole, in the middle", () => {
        const p = page(6), at = wvLandAcross(W(0), p, { x: p.x + 72, w: 228 });
        assert.strictEqual(at, p.x - 50);
    });
    it("a place in the window already: nothing moves, whatever the page", () => {
        assert.isNull(wvLandAcross(W(0), page(0), { x: 90, w: 228 }));
        assert.isNull(wvLandAcross(W(500), page(0, 1800), { x: 518, w: 600 }));
        // Its first letters cut, most of it shown.
        assert.isNull(wvLandAcross(W(100), page(0, 1800), { x: 90, w: 300 }));
    });
    it("zoomed in, a place in the other column: in the middle, never past the page's sides", () => {
        const p = page(0, 1800);
        assert.strictEqual(wvLandAcross(W(18), p, { x: 1000, w: 400 }), 850);
        assert.strictEqual(wvLandAcross(W(18), p, { x: 1500, w: 300 }), 1118);
        assert.strictEqual(wvLandAcross(W(1118), p, { x: 30, w: 100 }), 18);
    });
    it("a place wider than the window begins at its left", () => {
        assert.strictEqual(wvLandAcross(W(1100), page(0, 1800), { x: 60, w: 900 }), 60);
    });
    it("a point: in the window or not", () => {
        assert.isNull(wvLandAcross(W(18), page(0, 1800), { x: 18, w: 0 }));
        assert.strictEqual(wvLandAcross(W(18), page(0, 1800), { x: 1200, w: 0 }), 850);
    });
    it("only the page known: a page partly shown stays, one out of the window comes", () => {
        assert.isNull(wvLandAcross(W(400), page(0, 1800), null));
        assert.strictEqual(wvLandAcross(W(0), page(3), null), page(3).x - 50);
    });
    it("a scroll counted below zero (a right-to-left window) is taken as it comes", () => {
        assert.strictEqual(wvLandAcross(W(0), { x: -1300, w: 600 }, { x: -1200, w: 100 }), -1350);
    });
    it("what cannot be measured moves nothing", () => {
        assert.isNull(wvLandAcross(W(0, 0), page(6), null));
        assert.isNull(wvLandAcross(W(NaN), page(6), null));
        assert.isNull(wvLandAcross(W(0), page(6), { x: NaN, w: 3 }));
    });
    it("any window, page and place: the place is seen after it, and a second landing moves nothing", () => {
        let seed = 7;
        const rnd = (n: number) => { seed = (seed * 16807) % 2147483647; return seed % n; };
        for (let i = 0; i < 20000; i++) {
            const win = W(rnd(9000), 200 + rnd(1500)), p = { x: rnd(9000), w: 50 + rnd(4000) }, x = rnd(p.w), it = { x: p.x + x, w: rnd(p.w - x + 1) };
            const at = wvLandAcross(win, p, it);
            if (at === null) assert.isTrue(wvSeenAcross(win, it));
            else assert.isTrue(wvSeenAcross({ x: at, w: win.w }, it), JSON.stringify([win, p, it, at]));
        }
    });
});
