// The room a jump adds under a list that ends too early (jumptop140, MJT 2026-12-22 15:24).
import { expect } from "chai";
import { wvJrAgain, wvJrMelt, wvJrNeed } from "../../src/lib/jump-room";

describe("lib/jump-room", () => {
    it("the room is what the view lacks under the list, whole px, never negative", () => {
        expect(wvJrNeed(900, 600, 1000)).to.equal(500);
        expect(wvJrNeed(400, 600, 1000)).to.equal(0);
        expect(wvJrNeed(399, 600, 1000)).to.equal(0);
        expect(wvJrNeed(400.3, 600, 1000)).to.equal(1);
        expect(wvJrNeed(NaN, 600, 1000)).to.equal(0);
    });
    it("a scroll only cuts it", () => {
        expect(wvJrMelt(500, 480)).to.equal(480);
        expect(wvJrMelt(480, 500)).to.equal(480);
        expect(wvJrMelt(480, 0)).to.equal(0);
    });
    it("the items loaded: the row put back only when the tree changed under it, never over the user's scroll", () => {
        expect(wvJrAgain({ rebuilt: false, from: 70, to: 70, scrolled: false })).to.equal(false);
        expect(wvJrAgain({ rebuilt: false, from: 70, to: 70, scrolled: true })).to.equal(false);
        expect(wvJrAgain({ rebuilt: false, from: 70, to: 71, scrolled: false })).to.equal(true);
        expect(wvJrAgain({ rebuilt: false, from: 70, to: 71, scrolled: true })).to.equal(false);
        expect(wvJrAgain({ rebuilt: true, from: 70, to: 70, scrolled: true })).to.equal(true);
        expect(wvJrAgain({ rebuilt: true, from: 70, to: -1, scrolled: true })).to.equal(false);
    });
});
