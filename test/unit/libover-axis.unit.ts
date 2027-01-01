// Node-tier tests of where the years of the Library Overview are (src/lib/libover-axis.ts); the picture itself is Zotero's to show.
import { expect } from "chai";
import { wvLoAxis, wvLoBarPx, wvLoBarState, wvLoDrag, wvLoGrid, wvLoSlotAt, wvLoTicks } from "../../src/lib/libover-axis";
import type { WvLoSlot } from "../../src/lib/libover-types";

const year = (y: number): WvLoSlot => ({ lo: y, hi: y, kind: "year" });
const OLD: WvLoSlot = { lo: 1, hi: 1979, kind: "old" }, NONE: WvLoSlot = { lo: 0, hi: 0, kind: "none" };
const YEARS = Array.from({ length: 47 }, (_, i) => year(1980 + i)), ALL = [OLD, ...YEARS, NONE], ROOM = { old: 40, none: 45 };

describe("library overview: the axis of the years", function () {
    it("whole pixels, one after the other, no bar over another nor past an end, at any width", function () {
        for (let W = 200; W <= 1400; W += 37) {
            const at = wvLoAxis(ALL, W, ROOM);
            expect(at).to.have.length(49);
            for (const p of at) for (const v of [p.x, p.w, p.bx, p.bw]) expect(Number.isInteger(v), String(v)).to.equal(true);
            for (let i = 1; i < at.length; i++) expect(at[i].x).to.be.at.least(at[i - 1].x + at[i - 1].w);
            for (let i = 2; i < at.length - 1; i++) if (at[i].w >= 4) expect(at[i].bx).to.be.greaterThan(at[i - 1].bx + at[i - 1].bw - 1);
            expect(at[48].bx + at[48].bw).to.equal(W);
        }
    });
    it("years alone take the whole width; no slot, no place", function () {
        const at = wvLoAxis(YEARS, 470, { old: 0, none: 0 });
        expect([at[0].x, at[46].x + at[46].w]).to.deep.equal([0, 470]);
        expect(wvLoAxis([], 300, ROOM)).to.deep.equal([]);
        expect(wvLoAxis([NONE], 300, ROOM)[0].bx).to.equal(274);
    });
    it("a bar is never nothing for some papers, nor blue whole where some have a PDF", function () {
        expect(wvLoBarPx(1, 0, 1500, 56)).to.deep.equal({ h: 1, no: 0 });
        expect(wvLoBarPx(0, 0, 1500, 56)).to.deep.equal({ h: 0, no: 0 });
        expect(wvLoBarPx(1500, 750, 1500, 56)).to.deep.equal({ h: 56, no: 28 });
        expect(wvLoBarPx(100, 99, 1500, 56)).to.deep.equal({ h: 4, no: 3 });
        expect(wvLoBarPx(100, 100, 1500, 56)).to.deep.equal({ h: 4, no: 4 });
    });
    it("three lines at most, at round numbers", function () {
        expect(wvLoGrid(2)).to.deep.equal([]);
        expect(wvLoGrid(3)).to.deep.equal([1, 2, 3]);
        expect(wvLoGrid(29)).to.deep.equal([10, 20]);
        expect(wvLoGrid(1541)).to.deep.equal([1000]);
    });
    it("the years written are round and touch neither each other nor the words of the ends", function () {
        const W = 700, at = wvLoAxis(ALL, W, ROOM), t = wvLoTicks(ALL, at, W, 26, ROOM);
        expect(t.length).to.be.greaterThan(4);
        for (const x of t) expect(ALL[x.i].lo % 5).to.equal(0);
        for (let i = 1; i < t.length; i++) expect(t[i].x - t[i - 1].x).to.be.greaterThan(26);
        expect(t[0].x - 13).to.be.at.least(ROOM.old);
        expect(t[t.length - 1].x + 13).to.be.at.most(W - ROOM.none);
    });
    it("the pointer is in the slot it is over, or in the nearest", function () {
        const at = wvLoAxis(ALL, 700, ROOM);
        at.forEach((p, i) => { expect(wvLoSlotAt(at, p.x)).to.equal(i); expect(wvLoSlotAt(at, p.x + p.w - 1)).to.equal(i); });
        expect([wvLoSlotAt(at, -20), wvLoSlotAt(at, 900), wvLoSlotAt([], 5)]).to.deep.equal([0, 48, -1]);
    });
    it("a drag takes years, either way, never the papers without a date; below the line no oldest ones", function () {
        expect(wvLoDrag(ALL, 5, 2, false)!.span).to.deep.equal([1981, 1984]);
        expect(wvLoDrag(ALL, 40, 48, false)!.span).to.deep.equal([2019, 2026]);
        expect(wvLoDrag(ALL, 48, 40, false)).to.equal(null);
        expect(wvLoDrag(ALL, 0, 3, false)!.span).to.deep.equal([1, 1982]);
        expect(wvLoDrag(ALL, 3, 0, true)!.span).to.deep.equal([1980, 1982]);
        expect(wvLoDrag([], 0, 1, true)).to.equal(null);
    });
    it("a bar is chosen, hidden, or neither while others are", function () {
        expect(wvLoBarState(year(2000), { inc: [], exc: [] })).to.equal(null);
        expect(wvLoBarState(year(2000), { inc: [[1999, 2001]], exc: [] })).to.equal(1);
        expect(wvLoBarState(year(2005), { inc: [[1999, 2001]], exc: [] })).to.equal(0);
        expect(wvLoBarState(year(2000), { inc: [[1999, 2001]], exc: [[2000, 2000]] })).to.equal(-1);
        expect(wvLoBarState(NONE, { inc: [[0, 0]], exc: [] })).to.equal(1);
        expect(wvLoBarState(OLD, { inc: [[0, 0]], exc: [] })).to.equal(0);
    });
});
