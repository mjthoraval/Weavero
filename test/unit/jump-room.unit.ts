// The room a jump adds under a list that ends too early (jumptop140, MJT 2026-12-22 15:24).
import { expect } from "chai";
import { wvJrAgain, wvJrMelt, wvJrNeed, WvJrTwo } from "../../src/lib/jump-room";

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
    describe("two quick clicks: when the panes under the copy are of one place again", () => {
        const first = {}, second = {};
        const see = (apart: boolean, load: object | null | undefined, loading: boolean, says: boolean) => ({ apart, load, loading, says });
        const run = (...looks: ReturnType<typeof see>[]) => { const T = new WvJrTwo(); return looks.map((x) => T.stay(x)); };
        it("not in the gap between the last place's name and its message: the first one's list is still drawn", () => {
            expect(run(see(true, first, true, true), see(true, first, false, false), see(false, first, false, false), see(false, second, true, false), see(false, second, true, true)))
                .to.deep.equal([true, true, true, true, false]);
        });
        it("a list there with no message seen", () => {
            expect(run(see(true, first, false, false), see(false, first, false, false), see(false, second, false, false))).to.deep.equal([true, true, false]);
        });
        it("the first one's load goes on for the last place: its message is the last one's too", () => {
            expect(run(see(true, first, true, false), see(false, first, true, false), see(false, first, true, true))).to.deep.equal([true, true, false]);
        });
        it("together once, together after: the same load's list after its message, an item redrawn in the gap", () => {
            expect(run(see(true, first, true, false), see(false, first, true, true), see(false, first, false, false))).to.deep.equal([true, false, false]);
            expect(run(see(true, first, false, false), see(false, second, false, false), see(false, second, true, false))).to.deep.equal([true, false, false]);
            expect(run(see(true, first, true, false), see(false, first, true, true), see(true, second, false, false), see(false, second, false, false))).to.deep.equal([true, false, true, true]);
        });
        it("a message over a list already loaded (a group's items, read at its first visit) is shown", () => {
            expect(run(see(true, first, false, false), see(false, first, false, true))).to.deep.equal([true, false]);
        });
        it("never seen of two places, or a view that names no load: as before, the cap", () => {
            expect(run(see(false, first, false, false), see(false, second, true, false))).to.deep.equal([false, false]);
            expect(run(see(true, undefined, false, false), see(false, undefined, false, false))).to.deep.equal([true, false]);
        });
    });
});
