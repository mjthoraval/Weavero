import { expect } from "chai";
import { wvConnBeside, wvConnTies } from "../../src/lib/conn-beside";
import type { WvConnBesideAsk } from "../../src/lib/conn-beside";

describe("where a box of words goes beside a dot of the round map", () => {
    const ask = (more: Partial<WvConnBesideAsk> = {}): WvConnBesideAsk => ({
        p: { x: 300, y: 200, r: 6 }, w: 120, h: 60, in_: { left: 0, top: 0, right: 600, bottom: 400 }, free: [], points: [], card: null, over: () => false, ...more,
    });
    it("under its dot, with nothing in the way", () => {
        expect(wvConnBeside(ask())).to.deep.equal([240, 216, 0]);
    });
    it("over it, with a line's points under it", () => {
        expect(wvConnBeside(ask({ points: [[300, 240]] }))).to.deep.equal([240, 124, 0]);
    });
    it("off the card that is up, where one of the places beside the dot is free of it", () => {
        const [x, y] = wvConnBeside(ask({ card: { x: 200, y: 210, w: 300, h: 180 } }));
        expect(y + 60 <= 210 || x + 120 <= 200 || x >= 500).to.equal(true);
    });
    it("beside the card, where it lies over the dot and all around it", () => {
        const [x, y] = wvConnBeside(ask({ card: { x: 150, y: 20, w: 300, h: 360 } }));
        expect(x + 120 <= 150 || x >= 450).to.equal(true);
        expect(y).to.be.within(4, 336);
    });
    it("never on what is free; the room beside it is told where there is none", () => {
        const [x, y, room] = wvConnBeside(ask({ free: [{ x: 230, y: 190, w: 140, h: 100 }] }));
        expect(x + 120 <= 230 || x >= 370 || y + 60 <= 190 || y >= 290).to.equal(true);
        expect(room).to.equal(0);
        expect(wvConnBeside(ask({ free: [{ x: 100, y: 0, w: 300, h: 400 }] }))[2]).to.equal(0);
        expect(wvConnBeside(ask({ w: 250, free: [{ x: 100, y: 0, w: 300, h: 400 }] }))[2]).to.equal(190);
    });
    // MJT 2026-12-31, "Positioning and size feel strange": a box stood 600 px from its dot, at the map's edge, where it hid no line at all.
    const gap = (a: WvConnBesideAsk, [x, y]: number[]): number => Math.hypot(Math.max(x - a.p.x, 0, a.p.x - x - a.w), Math.max(y - a.p.y, 0, a.p.y - y - a.h)) - a.p.r;
    it("beside its dot, also where every place there hides a line and the map's edge hides none", () => {
        const around: Array<[number, number]> = Array.from({ length: 24 }, (_x, i) => [500 + 50 * Math.cos(i * Math.PI / 12), 300 + 50 * Math.sin(i * Math.PI / 12)]);
        const a = ask({ p: { x: 500, y: 300, r: 6 }, w: 300, h: 160, in_: { left: 0, top: 0, right: 1200, bottom: 700 }, free: [{ x: 640, y: 420, w: 60, h: 60 }], points: around });
        // At a corner of the box: 16 px each way from the dot's middle, 16.6 from its edge.
        expect(gap(a, wvConnBeside(a))).to.be.within(0, 17);
    });
    it("past the papers in the center when it must, and then the place nearest to its dot", () => {
        // In the middle of a wide center: every place beside the dot lies on it.
        const a = ask({ p: { x: 500, y: 300, r: 6 }, w: 200, h: 100, in_: { left: 0, top: 0, right: 1200, bottom: 700 }, free: [{ x: 330, y: 170, w: 420, h: 260 }] }), [x, y] = wvConnBeside(a);
        expect(x + 200 <= 330 || x >= 750 || y + 100 <= 170 || y >= 430).to.equal(true);
        expect(gap(a, [x, y])).to.be.below(140);
    });
    it("the card: on the map, off the title and the search over it; over them only to leave the center or its dot in sight", () => {
        const map = { left: 0, top: -90, right: 1130, bottom: 760 }, center = [{ x: 548, y: 346, w: 34, h: 34 }, { x: 529, y: 381, w: 72, h: 16 }], over = Array.from({ length: 9 }, (_x, i): [number, number] => [610 + 15 * i, 320 - 25 * i]);
        const a = ask({ p: { x: 678, y: 261, r: 8 }, w: 400, h: 340, in_: map, head: 0, free: center, points: over }), [, y] = wvConnBeside(a);
        expect(y).to.be.at.least(0);
        expect(gap(a, wvConnBeside(a))).to.be.within(0, 18);
        // As wide as today's: nowhere under the title is it off the center.
        const wide = wvConnBeside({ ...a, w: 560, h: 372 });
        expect(wide[2]).to.equal(0);
        expect(wide[1]).to.be.within(-86, -1);
        // Higher than the map: it has the window.
        expect(wvConnBeside(ask({ p: { x: 300, y: 200, r: 6 }, w: 120, h: 440, in_: { left: 0, top: -90, right: 600, bottom: 400 }, head: 0 }))[1]).to.be.within(-86, -44);
    });
    it("not over the name the pointer is on", () => {
        expect(wvConnBeside(ask({ over: (_x, y) => y > 200 }))[1]).to.be.below(200);
    });
    it("a line as small boxes, each 8 px at the most from the next, none at its ends; none for a paper that is not there", () => {
        const at = (k: string): { x: number; y: number } | undefined => ({ a: { x: 0, y: 0 }, b: { x: 30, y: 40 } } as Record<string, { x: number; y: number }>)[k], l = wvConnTies([{ from: "a", to: "b" }, { from: "a", to: "gone" }], at);
        expect(l).to.have.length(6);
        expect(l[0].x).to.be.closeTo(30 / 7 - 1, 1e-9);
        expect(l[5].y).to.be.closeTo(240 / 7 - 1, 1e-9);
        expect(wvConnTies([{ from: "a", to: "a" }], at)).to.deep.equal([]);
    });
});
