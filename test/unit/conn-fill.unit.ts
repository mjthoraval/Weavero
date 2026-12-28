// Node-tier unit tests for src/lib/conn-fill.ts: how many rows the lists of a locked Connections section show.
import { expect } from "chai";
import { wvConnFill } from "../../src/lib/conn-fill";

describe("lib/conn-fill — a locked section's lists fill its height", () => {
    /** A list with rows of these heights, `base` of them there; `asked`: the rows whose height was asked for. */
    const list = (hs: number[], base: number, tail = 0) => {
        const asked: number[] = [];
        return { base, total: hs.length, used: hs.slice(0, base).reduce((a, b) => a + b, 0), tail, asked, height: (i: number) => { asked.push(i); return hs[i]; } };
    };
    const same = (n: number, h: number) => Array.from({ length: n }, () => h);

    it("one list takes all the room, never a part of a row; no row more is asked for than the one that does not fit", () => {
        const l = list(same(50, 20), 4);
        expect(wvConnFill(170, [l])).to.deep.equal([12]);
        expect(l.asked).to.deep.equal([4, 5, 6, 7, 8, 9, 10, 11, 12]);
        expect(wvConnFill(19, [list(same(50, 20), 4)]), "less than a row").to.deep.equal([4]);
        expect(wvConnFill(20, [list(same(50, 20), 4)]), "a row to the px").to.deep.equal([5]);
    });
    it("two share it; one with fewer rows than its share gives the rest to the other", () => {
        expect(wvConnFill(170, [list(same(50, 20), 4), list(same(50, 20), 4)])).to.deep.equal([8, 8]);
        expect(wvConnFill(170, [list(same(5, 20), 4), list(same(50, 20), 4)])).to.deep.equal([5, 11]);
        expect(wvConnFill(170, [list(same(2, 20), 4), list(same(50, 20), 4)]), "fewer than the usual ones").to.deep.equal([2, 12]);
    });
    it("it is the height that is shared, not the number of rows", () => {
        expect(wvConnFill(240, [list(same(50, 60), 1), list(same(50, 20), 1)])).to.deep.equal([3, 7]);
        // 20 + 40 + 60 fit, the next, 60, does not; the other's 20 still do.
        expect(wvConnFill(200, [list([20, 40, 60, 60, 20], 1), list(same(20, 20), 1)])).to.deep.equal([3, 6]);
    });
    it("no room, or less than none: the usual rows; nothing is measured", () => {
        for (const room of [0, -50, NaN]) {
            const l = list(same(50, 20), 4);
            expect(wvConnFill(room, [l]), String(room)).to.deep.equal([4]);
            expect(l.asked).to.deep.equal([]);
        }
    });
    it("“Show All” goes with the last row, and its height with it", () => {
        expect(wvConnFill(39, [list(same(6, 20), 4)]), "it stays").to.deep.equal([5]);
        expect(wvConnFill(20, [list(same(6, 20), 4, 22)]), "both, for the room of one and the words").to.deep.equal([6]);
        expect(wvConnFill(0, [list(same(5, 20), 4, 22)]), "the last one in its place").to.deep.equal([5]);
        expect(wvConnFill(-10, [list(same(5, 20), 4, 22)])).to.deep.equal([4]);
    });
    it("rows that fit exactly do, whatever their fractions add up to", () => {
        expect(wvConnFill(0.3 * 100, [list(same(3, 10.000000000000002), 0)])).to.deep.equal([3]);
        // 191.2 - 67 - 56.9 - 52.9 leaves 14.399999999999977 for the 14.4 of the next.
        expect(wvConnFill(191.2, [list([55.2, 67, 56.9, 52.9, 14.4, 31, 42.5, 21.4], 1, 17.75)])).to.deep.equal([5]);
    });
    it("no list, an empty one, a row with no height (a pane that is not drawn): it ends", () => {
        expect(wvConnFill(100, [])).to.deep.equal([]);
        expect(wvConnFill(100, [list([], 4)])).to.deep.equal([0]);
        expect(wvConnFill(100, [list(same(1000, 0), 4)])).to.deep.equal([4]);
    });
    it("invented heights: what is taken fits, the next of each does not, and none has less than the usual ones", () => {
        let seed = 7;
        const rnd = (n: number) => { seed = (seed * 48271) % 2147483647; return seed % n; };
        for (let t = 0; t < 2000; t++) {
            const hs = Array.from({ length: 1 + rnd(4) }, () => Array.from({ length: rnd(40) }, () => [18, 36, 54][rnd(3)] + rnd(3) / 2));
            const base = [3, 6, 4][rnd(3)], tail = [0, 21][rnd(2)], room = rnd(900) - 100, ls = hs.map((h) => list(h, base, tail)), n = wvConnFill(room, ls);
            const cost = (i: number, k: number) => hs[i].slice(Math.min(base, hs[i].length), k).reduce((a, b) => a + b, 0) - (k === hs[i].length && k > base ? tail : 0);
            const taken = n.reduce((a, k, i) => a + cost(i, k), 0), left = room - taken, at = JSON.stringify({ hs, base, tail, room, n });
            n.forEach((k, i) => {
                expect(k, at).to.be.within(Math.min(base, hs[i].length), hs[i].length);
                if (k < hs[i].length && (left > 0 || (k + 1 === hs[i].length && left + tail > 0))) expect(cost(i, k + 1) - cost(i, k), at).to.be.greaterThan(left - 0.02);
                expect(new Set(ls[i].asked).size, at).to.be.at.most(k - Math.min(base, hs[i].length) + 1);
            });
            if (n.some((k, i) => k > Math.min(base, hs[i].length))) expect(left, at).to.be.at.least(-0.02);
        }
    });
});
