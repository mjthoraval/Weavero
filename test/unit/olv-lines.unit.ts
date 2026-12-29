// Node-tier unit tests for src/lib/olv-lines.ts (the figures, tables and equations as lines in the
// outline's own list: its search, its folds, its drops, its keys) -- plain Node via `npm run test:unit`.
import { expect } from "chai";
import { wvOlvDropAt, wvOlvDropLine, wvOlvSearch, wvOlvToOpen, wvOlvWalk } from "../../src/lib/olv-lines";

const set = (...n: number[]) => new Set(n);
//                 0 Intro  1 .Aims  2 ..Scope  3 .Plan  4 Methods  5 .Set-up
const LEVELS = [0, 1, 2, 1, 0, 1];
const OUTLINE = ["Intro", "Aims", "Scope", "Plan", "Methods", "Set-up"].map((title, i) => ({ title, indentLevel: LEVELS[i] }));

describe("olv-lines: the search", () => {
    const find = (q: string, ...held: number[]) => { const s = wvOlvSearch(OUTLINE, q, set(...held)); return [...s.visible].sort().join() + " | " + [...s.dimmed].sort().join(); };
    it("titles: what is found and what holds it, the latter dimmed", () => {
        expect(find("scope")).to.equal("0,1,2 | 0,1");
        expect(find("s")).to.equal("0,1,2,4,5 | 0");
        expect(find("nothing")).to.equal(" | ");
    });
    it("a section that holds a line that is found stays, dimmed when its own title is not found", () => {
        expect(find("fig 2", 3)).to.equal("0,3 | 0,3");
        expect(find("plan", 3, 5)).to.equal("0,3,4,5 | 0,4,5");
    });
    it("an entry without a title, a level that is skipped", () => {
        const s = wvOlvSearch([{ title: "a" }, { title: null, indentLevel: 2 }, { title: "x", indentLevel: 3 }], "x", set());
        expect([...s.visible].sort()).to.deep.equal([0, 1, 2]);
    });
});

describe("olv-lines: what to open for lines to be seen", () => {
    const open = (under: number[], levels = LEVELS) => [...wvOlvToOpen(under, levels)].sort().join();
    it("the section that holds one, and what holds that", () => {
        expect(open([2])).to.equal("0,1,2");
        expect(open([4])).to.equal("4");
        expect(open([3, 5, 3])).to.equal("0,3,4,5");
    });
    it("a line before the first section, no line: nothing", () => { expect(open([-1])).to.equal(""); expect(open([])).to.equal(""); });
    it("sections the user put in another order: around it, in the outline", () => { expect(open([2], [0, 0, 1])).to.equal("1,2"); });
});

describe("olv-lines: a drop", () => {
    // Rows 20 high; a line of 20 under the first, two under the third.
    const rows = (d: number[]) => [0, 40, 60, 120].map((top, i) => ({ top, bottom: top + 20, depth: d[i] }));
    const at = (d: number[], y: number) => { const r = wvOlvDropAt(rows(d), y); return r.i + ":" + r.orient; };
    it("over a row: before, into, after, by Zotero's sixths", () => {
        expect([41, 50, 59].map((y) => at([0, 0, 0, 0], y))).to.deep.equal(["1:-1", "1:0", "1:1"]);
        expect(at([0, 0, 0, 0], -5)).to.equal("0:-1");
        expect(at([0, 0, 0, 0], 500)).to.equal("3:1");
    });
    it("over a line: after the row above, never into it nor at the outline's end", () => {
        expect([21, 30, 39].map((y) => at([0, 0, 0, 0], y))).to.deep.equal(["0:1", "0:1", "0:1"]);
        expect([85, 115].map((y) => at([0, 0, 1, 0], y))).to.deep.equal(["2:1", "2:1"]);
    });
    it("over a line of an unfolded section: before its first subsection", () => { expect(at([0, 1, 1, 0], 30)).to.equal("1:-1"); });
    it("no rows, a row without height", () => {
        expect(wvOlvDropAt([], 10)).to.deep.equal({ i: -1, orient: 1 });
        expect(wvOlvDropAt([{ top: 5, bottom: 5, depth: 0 }], 5)).to.deep.equal({ i: 0, orient: 0 });
    });
    const line = (i: number, orient: number, want: number | null) => { const l = wvOlvDropLine(LEVELS, i, orient, want); return l.before + "@" + l.depth; };
    it("its line: before the row, or after all the row holds, at the pointer's level within what fits", () => {
        expect([line(1, -1, null), line(1, 1, null), line(0, 1, null), line(4, 1, null)]).to.deep.equal(["1@1", "3@1", "4@0", "-1@0"]);
        // Between Scope (2) and Plan (1): 1 to 3.
        expect([0, 1, 2, 3, 9].map((w) => line(1, 1, w))).to.deep.equal(["3@1", "3@1", "3@2", "3@3", "3@3"]);
        // At the end the top level is free; before the first row nothing else is.
        expect([line(5, 1, 0), line(5, 1, 5), line(0, -1, 4)]).to.deep.equal(["-1@0", "-1@2", "0@0"]);
    });
    it("a drop over a line and its drawn line agree: right under the lines of the row above", () => {
        const d = [0, 0, 1, 0], got = wvOlvDropAt(rows(d), 100);
        expect(wvOlvDropLine(d, got.i, got.orient, 1)).to.deep.equal({ before: 3, depth: 1 });
    });
});

describe("olv-lines: the arrow keys", () => {
    it("one by one, the ends kept; from nowhere into the list", () => {
        expect([wvOlvWalk(4, 1, "ArrowDown"), wvOlvWalk(4, 3, "ArrowDown"), wvOlvWalk(4, 1, "ArrowUp"), wvOlvWalk(4, 0, "ArrowUp")]).to.deep.equal([2, 3, 0, 0]);
        expect(["ArrowDown", "Home", "ArrowUp", "End"].map((k) => wvOlvWalk(4, -1, k))).to.deep.equal([0, 0, 3, 3]);
        expect(wvOlvWalk(4, 1, "ArrowLeft")).to.equal(-1);
    });
});
