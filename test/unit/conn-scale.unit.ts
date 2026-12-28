// Node-tier unit tests for src/lib/conn-scale.ts: how large a dot of the Connections window's map is for its number, and what the legend says of it.
import { expect } from "chai";
import { WV_CV_SIZES, wvCvRadius, wvCvRound, wvCvSamples, wvCvScale } from "../../src/lib/conn-scale";

/** `n` numbers from 1 up, many small and few large, as citations are; the last ones 563 and 1,091 as on a real library. */
const spread = (n: number, most: number): number[] => Array.from({ length: n }, (_x, i) => Math.max(1, Math.round(most * Math.pow(i / n, 6))));

describe("lib/conn-scale — how large a dot is for its number", () => {
    it("round numbers: 1, 2, 5, 10, 20, 50...", () => {
        expect([1, 2, 3, 5, 6, 10, 11, 51, 100, 101, 1290].map((x) => wvCvRound(x, true))).to.deep.equal([1, 2, 5, 5, 10, 10, 20, 100, 100, 200, 2000]);
        expect([1, 2, 3, 5, 6, 10, 15, 30, 99, 100].map((x) => wvCvRound(x, false))).to.deep.equal([1, 2, 2, 5, 5, 10, 10, 20, 50, 100]);
    });
    it("few papers reach the largest dot: 5 in 100 at most, whatever the library", () => {
        for (const size of ["cited", "shown", "notes", "total"] as const) for (const most of [30, 150, 1091, 40000]) for (const n of [40, 300, 600]) {
            const v = spread(n, most), s = wvCvScale(size, v), at = v.filter((x) => x >= s.top).length;
            expect(at / n, size + " " + most + " " + n + " top " + s.top).to.be.at.most(0.051);
            expect(wvCvRound(s.top, true)).to.equal(s.top);
        }
    });
    it("one paper cited 5,000 times changes nothing for the others", () => {
        const v = spread(600, 150);
        expect(wvCvScale("cited", [...v, 5000]).top).to.equal(wvCvScale("cited", v).top);
    });
    it("0 and not known are not counted; a small library: 1 or 2 are no large dots", () => {
        const v = spread(600, 150);
        expect(wvCvScale("cited", [...v, ...Array.from({ length: 2000 }, () => 0), ...Array.from({ length: 2000 }, () => -1)])).to.deep.equal(wvCvScale("cited", v));
        expect(wvCvScale("cited", [0, 1, 2, 1]).top).to.equal(10);
        expect(wvCvScale("cited", []).top).to.equal(10);
        expect(wvCvScale("notes", [1, 0, 0]).top).to.equal(5);
        expect(wvCvScale("total", [3, 9]).top).to.equal(100);
    });
    it("one's own counts: the area follows the number up to the top one, and no more after it", () => {
        for (const size of ["cited", "shown", "notes"] as const) {
            const s = { size, top: 200 };
            expect(wvCvRadius(200, s) / wvCvRadius(50, s), size).to.be.closeTo(2, 1e-9);
            expect(wvCvRadius(9000, s)).to.equal(wvCvRadius(200, s));
        }
        expect(wvCvRadius(0, { size: "notes", top: 5 })).to.be.below(wvCvRadius(1, { size: "notes", top: 100000 }));
        expect(wvCvRadius(9, { size: "same", top: 1 })).to.equal(4);
    });
    it("OpenAlex's numbers: a larger dot for more, 0 the smallest, not known neither", () => {
        const s = wvCvScale("total", spread(600, 19000)), r = [0, 1, 10, 100, 1000, s.top].map((n) => wvCvRadius(n, s));
        for (let k = 1; k < r.length; k++) expect(r[k]).to.be.above(r[k - 1]);
        expect(wvCvRadius(-1, s)).to.equal(4);
        expect(r[0]).to.equal(2.4);
        // Between 100 and 1,000 a dot still grows to be seen: by area it would be one pixel.
        expect(r[4] - r[3]).to.be.above(1);
    });
    it("the legend says what the dots are: each sample's own number has that size, and those it stands for too", () => {
        for (const size of WV_CV_SIZES) for (const top of [10, 20, 50, 100, 200, 500, 5000]) {
            const s = { size, top }, l = wvCvSamples(s);
            if (size === "same") { expect(l).to.deep.equal([]); continue; }
            expect(l.map((x) => x.more)).to.deep.equal([false, false, true]);
            expect(l[2].n).to.equal(top);
            expect(l[1].n).to.be.above(l[0].to).and.below(top);
            for (const x of l) for (let n = x.n; n <= x.to; n++) expect(wvCvRadius(n, s), size + " " + top + ": " + n).to.equal(wvCvRadius(x.n, s));
            expect(wvCvRadius(l[0].to + 1, s)).to.be.above(wvCvRadius(0, s));
        }
        expect(wvCvSamples({ size: "cited", top: 200 }).map((x) => [x.n, x.to])).to.deep.equal([[0, 12], [50, 50], [200, 200]]);
    });
    it("nothing answered yet: no sample, for there is no number", () => {
        expect(wvCvSamples(wvCvScale("total", [-1, -1]))).to.deep.equal([]);
        expect(wvCvSamples(wvCvScale("total", [-1, 0])).map((x) => x.n)).to.deep.equal([0, 10, 100]);
    });
});
