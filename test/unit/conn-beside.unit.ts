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
