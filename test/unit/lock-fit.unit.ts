// Node-tier unit tests for src/lib/lock-fit.ts -- plain Node, no Zotero.
// The one fit of locked parts (the item pane's locked sections, pane-lock.ts; the collections
// column's locked tabs, left-tabs lock plan 2026-12-06 step 1): each open part its remembered
// height; when they do not fit in the container less a room kept for the scrolling / switching
// part, they shrink in proportion, each to a floor while there is room for that; a part being
// dragged follows the pointer and the others share what it leaves. Then the places: the bottom
// parts stacked from the bottom, the top ones from the top.
import { expect } from "chai";
import { wvLockFit, wvLockPlace } from "../../src/lib/lock-fit";

describe("lib/lock-fit -- wvLockFit()", () => {
    const base = { container: 600, room: 40, floor: 60 };

    it("parts that fit take their remembered heights", () => {
        expect(wvLockFit({ ...base, parts: [{ want: 150 }, { want: 200 }] })).to.deep.equal([150, 200]);
    });

    it("parts that do not fit shrink in proportion into the container less the room", () => {
        // avail = 600 - 40 = 560; asked 400 + 400 = 800; k = 0.7
        expect(wvLockFit({ ...base, parts: [{ want: 400 }, { want: 400 }] })).to.deep.equal([280, 280]);
        expect(wvLockFit({ ...base, parts: [{ want: 600 }, { want: 200 }] })).to.deep.equal([420, 140]);
    });

    it("no part goes under the floor while there is room for it", () => {
        // avail 560; asked 1000 + 40 -> k = 560 / 1040; the small one would be 21.5 -> 60
        const h = wvLockFit({ ...base, parts: [{ want: 1000 }, { want: 40 }] });
        expect(h[1]).to.equal(60);
        expect(h[0]).to.equal(Math.round(1000 * 560 / 1040));
    });

    it("the floor itself shrinks when even the floors do not fit (a short container)", () => {
        // avail = 140 - 40 = 100, two open parts: floor = min(60, 100 / 2) = 50
        expect(wvLockFit({ container: 140, room: 40, floor: 60, parts: [{ want: 300 }, { want: 300 }] })).to.deep.equal([50, 50]);
    });

    it("zero room: every open part at 0, never negative", () => {
        expect(wvLockFit({ container: 30, room: 40, floor: 60, parts: [{ want: 100 }, { want: 50 }] })).to.deep.equal([0, 0]);
    });

    it("a closed (folded) part keeps its header height and is counted first", () => {
        // closed 24; avail = 600 - 40 - 24 = 536; asked 600 -> 536
        expect(wvLockFit({ ...base, parts: [{ want: 300, closed: 24 }, { want: 600 }] })).to.deep.equal([24, 536]);
    });

    it("the dragged part follows the pointer; the others share what it leaves", () => {
        // avail 560; dragged asks 400, the other 300: the other gets 560 - 400 = 160
        expect(wvLockFit({ ...base, parts: [{ want: 300 }, { want: 300 }], dragged: 0, dragH: 400 })).to.deep.equal([400, 160]);
    });

    it("the dragged part stops where the others would go under the floor", () => {
        // avail 560, one other at floor 60: the dragged one at most 500
        expect(wvLockFit({ ...base, parts: [{ want: 300 }, { want: 300 }], dragged: 1, dragH: 900 })).to.deep.equal([60, 500]);
    });

    it("the dragged part never goes under the floor itself", () => {
        expect(wvLockFit({ ...base, parts: [{ want: 300 }], dragged: 0, dragH: 10 })).to.deep.equal([60]);
    });

    it("a dragged index that is closed or out of range is ignored", () => {
        expect(wvLockFit({ ...base, parts: [{ want: 100, closed: 24 }, { want: 100 }], dragged: 0, dragH: 400 })).to.deep.equal([24, 100]);
        expect(wvLockFit({ ...base, parts: [{ want: 100 }], dragged: 3, dragH: 400 })).to.deep.equal([100]);
    });

    it("no parts: an empty answer", () => {
        expect(wvLockFit({ ...base, parts: [] })).to.deep.equal([]);
    });

    it("heights are whole pixels; a bad asked height counts as 0", () => {
        expect(wvLockFit({ ...base, parts: [{ want: 100.4 }, { want: NaN }] })).to.deep.equal([100, 60]);
    });
    it("a drag without a height yet changes nothing", () => {
        expect(wvLockFit({ ...base, parts: [{ want: 300 }, { want: 200 }], dragged: 0, dragH: null })).to.deep.equal([300, 200]);
    });
});

describe("lib/lock-fit -- wvLockPlace()", () => {
    it("the top parts stacked from the top, in order; their total is the inset", () => {
        const r = wvLockPlace(600, [{ h: 100, top: true }, { h: 50, top: true }]);
        expect(r.places).to.deep.equal([{ top: 0, bottom: 500 }, { top: 100, bottom: 450 }]);
        expect(r.above).to.equal(150);
        expect(r.below).to.equal(0);
    });

    it("the bottom parts stacked from the bottom, the last one lowest", () => {
        const r = wvLockPlace(600, [{ h: 100, top: false }, { h: 50, top: false }]);
        expect(r.places).to.deep.equal([{ top: 450, bottom: 50 }, { top: 550, bottom: 0 }]);
        expect(r.above).to.equal(0);
        expect(r.below).to.equal(150);
    });

    it("mixed: each group keeps its own order, whatever the interleaving", () => {
        const r = wvLockPlace(500, [{ h: 80, top: false }, { h: 60, top: true }, { h: 40, top: false }, { h: 30, top: true }]);
        expect(r.places).to.deep.equal([
            { top: 380, bottom: 40 },
            { top: 0, bottom: 440 },
            { top: 460, bottom: 0 },
            { top: 60, bottom: 410 },
        ]);
        expect(r.above).to.equal(90);
        expect(r.below).to.equal(120);
    });
});
