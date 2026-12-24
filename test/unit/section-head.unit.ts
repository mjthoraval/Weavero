// Node-tier unit tests for src/lib/section-head.ts: the one rule for one or two lines in the heads of
// References and Citing Papers. The heads themselves: test/list-filter.spec.js "one head for References and Cited by".
import { expect } from "chai";
import { wvShShape, wvShTight } from "../../src/lib/section-head";

describe("lib/section-head -- wvShShape()", () => {
    const rows: Array<[string, Parameters<typeof wvShShape>, 1 | 2, boolean]> = [
        ["a new pane with room: one line", [0, 10, true], 1, false],
        ["a new pane without: two", [0, -1, true], 2, false],
        ["one line that just fits stays", [1, 0, false], 1, false],
        ["half a pixel is a rounding", [1, -0.4, false], 1, false],
        ["too full: two lines at once, whatever moved", [1, -1, false], 2, false],
        ["two lines, a hair of room: stays, nothing to wait for", [2, 1.9, true], 2, false],
        ["two lines, room, the pane widened: one line at once", [2, 2, true], 1, false],
        ["two lines, room, a number came: later", [2, 40, false], 2, true],
    ];
    for (const [name, args, lines, later] of rows) it(name, () => expect(wvShShape(...args)).to.deep.equal({ lines, later }));
    it("wvShTight(): tight when only that is missing on one line, and back with room to spare", () => {
        expect(wvShTight(false, 1, 0)).to.equal(false);
        expect(wvShTight(false, 1, -1)).to.equal(true);
        expect(wvShTight(true, 1, 1.9)).to.equal(true);
        expect(wvShTight(true, 1, 2)).to.equal(false);
        expect(wvShTight(false, 2, -40)).to.equal(false);
        expect(wvShTight(true, 2, -40)).to.equal(false);
    });
    it("a pane dragged to and fro changes once each way", () => {
        let now: 0 | 1 | 2 = 0, changes = 0;
        for (const slack of [20, 8, 1, -1, 1, -1, 3, 5, 4, 7, 5, 1, 0, 9]) { const was = now; now = wvShShape(now, slack, true).lines; if (was && was !== now) changes++; }
        expect(changes).to.equal(2);
    });
});
