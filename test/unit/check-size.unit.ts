// Node-tier tests for the size ratchet (scripts/check-size-lib.mjs, `npm run check:size`; no Zotero).
import { expect } from "chai";
import { LIMIT, MARGIN, countLines, bigFiles, judge, updated } from "../../scripts/check-size-lib.mjs";

const A = "src/a.ts", B = "src/b.ts", N = "src/new.ts";
const names = (list: Array<{ file: string }>): string => list.map((x) => x.file).join(" ");

describe("check:size, the lines of a file", () => {
    const cases: Array<[string, number]> = [["", 0], ["a", 1], ["a\n", 1], ["a\nb", 2], ["a\r\nb\r\n", 2], ["\n\n", 2]];
    for (const [src, n] of cases) it(`${JSON.stringify(src)}: ${n}`, () => { expect(countLines(src)).to.equal(n); });
});

describe("check:size, a tree against the baseline", () => {
    const base = { [A]: 5000 };
    it("the same, and files under the limit", () => {
        expect(judge(base, { [A]: 5000, [B]: 10, [N]: LIMIT })).to.deep.equal({ over: [], near: [], down: [], moved: false });
    });
    it("a small fix in a big file passes with a note, one line more does not", () => {
        expect(judge(base, { [A]: 5000 + MARGIN }).near).to.deep.equal([{ file: A, from: 5000, to: 5000 + MARGIN }]);
        expect(judge(base, { [A]: 5001 + MARGIN }).over).to.deep.equal([{ file: A, from: 5000, to: 5001 + MARGIN }]);
    });
    it("a file that passes the limit counts from the limit", () => {
        expect(judge(base, { [A]: 5000, [B]: LIMIT + 1 }).near).to.deep.equal([{ file: B, from: LIMIT, to: LIMIT + 1 }]);
        expect(names(judge(base, { [A]: 5000, [N]: LIMIT + MARGIN + 1 }).over)).to.equal(N);
    });
    it("a file that shrank, one that is gone", () => {
        expect(names(judge({ [A]: 5000, [B]: 2000 }, { [A]: 4000 }).down)).to.equal(`${A} ${B}`);
    });
    it("a big file brought under the limit may not grow back without a word", () => {
        expect(updated(base, { [A]: 900 })).to.deep.equal({});
        expect(names(judge({}, { [A]: 5000 }).over)).to.equal(A);
    });
});

describe("check:size, --update", () => {
    const base = { [A]: 5000, [B]: 2000 };
    it("the first baseline: the files over the limit, sorted", () => {
        const sizes = { [B]: 2000, [A]: 5000, [N]: 3 };
        expect(Object.keys(updated(null, sizes)!)).to.deep.equal([A, B]);
        expect(bigFiles(sizes)).to.deep.equal(base);
    });
    it("lowers what shrank and leaves a growth within the margin where it was", () => {
        expect(updated(base, { [A]: 4000, [B]: 2010 })).to.deep.equal({ [A]: 4000, [B]: 2000 });
    });
    it("refuses more than the margin, unless raised; the rest is not raised with it", () => {
        const now = { [A]: 5100, [B]: 2010 };
        expect(updated(base, now)).to.equal(null);
        expect(updated(base, now, { raise: true })).to.deep.equal({ [A]: 5100, [B]: 2000 });
    });
    it("a move: what one gains, the others lost, the imports apart", () => {
        expect(updated(base, { [A]: 3500, [B]: 3500 + MARGIN }, { move: true })).to.deep.equal({ [A]: 3500, [B]: 3500 + MARGIN });
        expect(updated(base, { [A]: 3500, [B]: 3501 + MARGIN }, { move: true })).to.equal(null);
        expect(updated(base, { [N]: 5000, [B]: 2000 }, { move: true }), "a file renamed").to.deep.equal({ [B]: 2000, [N]: 5000 });
    });
    it("two branches within the margin, merged past it: the cut takes the sizes as they are", () => {
        const merged = { [A]: 5000 + 2 * MARGIN, [B]: 2010, [N]: LIMIT + 5 };
        expect(names(judge(base, merged).over)).to.equal(A);
        const cut = updated(base, merged, { cut: true })!;
        expect(cut).to.deep.equal({ [A]: 5000 + 2 * MARGIN, [B]: 2010, [N]: LIMIT + 5 });
        expect(judge(cut, merged)).to.deep.equal({ over: [], near: [], down: [], moved: false });
    });
});
