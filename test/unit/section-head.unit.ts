// Node-tier unit tests for src/lib/section-head.ts: the one rule for one or two lines in the heads of
// References and Citing Papers. The heads themselves: test/list-filter.spec.js "one head for References and Cited by".
import { expect } from "chai";
import { wvShLines, wvShTight } from "../../src/lib/section-head";

describe("lib/section-head", () => {
    it("wvShLines(): one line from the width of the fullest usual head drawn tight, two below", () => {
        expect(wvShLines(440, 430)).to.equal(1);
        expect(wvShLines(430, 430)).to.equal(1);
        expect(wvShLines(429.6, 430)).to.equal(1);
        expect(wvShLines(429, 430)).to.equal(2);
        expect(wvShLines(300, 430)).to.equal(2);
    });
    it("wvShTight(): tight when a head fuller than usual does not fit, and back with room to spare", () => {
        expect(wvShTight(false, 0)).to.equal(false);
        expect(wvShTight(false, -0.4)).to.equal(false);
        expect(wvShTight(false, -1)).to.equal(true);
        expect(wvShTight(true, 1.9)).to.equal(true);
        expect(wvShTight(true, 2)).to.equal(false);
    });
    it("a pane dragged to and fro changes once each way", () => {
        let now = false, changes = 0;
        for (const slack of [20, 8, 1, -1, 1, -1, 1.5, 0, 4, 7, 5, 1, 0, 9]) { const was = now; now = wvShTight(now, slack); if (was !== now) changes++; }
        expect(changes).to.equal(2);
    });
});
