// Node-tier unit tests for src/lib/abs-lines.ts: the lines an abstract takes and what its section shows of them
// (abstract4, MJT 2026-12-25 19:07 and 19:15: four lines, then "More" under the text).
import { expect } from "chai";
import { wvAbsFold, wvAbsLines, wvAbsSurelyOver } from "../../src/lib/abs-lines";

describe("lib/abs-lines", () => {
    it("the lines, from the text's height: parts of a pixel are rounding, not a line", () => {
        expect(wvAbsLines(78, 19.5)).to.equal(4);
        expect(wvAbsLines(79, 19.5)).to.equal(4);   // 4 x 19.5 on whole pixels
        expect(wvAbsLines(77, 19.5)).to.equal(4);
        expect(wvAbsLines(97.5, 19.5)).to.equal(5);
        expect(wvAbsLines(195, 39)).to.equal(5);   // text at 200 %
    });
    it("nothing laid out, or no line height: not known", () => {
        for (const [h, l] of [[0, 19.5], [-10, 19.5], [78, 0], [78, NaN], [NaN, 19.5]]) expect(wvAbsLines(h, l), h + "/" + l).to.equal(0);
    });
    it("four lines or fewer: nothing of ours, opened or not", () => {
        for (const n of [1, 4]) for (const open of [false, true]) expect(wvAbsFold(n, open, 4), n + " " + open).to.equal("");
    });
    it("more than four: cut, or whole once opened", () => {
        expect(wvAbsFold(5, false, 4)).to.equal("cut");
        expect(wvAbsFold(5, true, 4)).to.equal("whole");
    });
    it("surely over four lines: by its length for the widest pane, or by its own line breaks", () => {
        const of = (n: number): string => "x".repeat(n);
        for (const [text, over] of [["", false], [of(800), false], [of(801), true], ["a\nb\nc\nd", false], ["a\nb\nc\nd\ne", true], ["a\nb\nc\nd\n", true]] as Array<[string, boolean]>)
            expect(wvAbsSurelyOver(text, 4), JSON.stringify(text.slice(0, 12)) + " " + text.length).to.equal(over);
    });
});
