// Node-tier tests for scripts/check-waits-lib.mjs -- no text where wvT.waitFor takes a time
// (`npm run check:waits`; `npm run test:unit`, no Zotero).
import { expect } from "chai";
import { textTimes } from "../../scripts/check-waits-lib.mjs";

const lines = (src: string) => textTimes(src).map((x: { line: number }) => x.line);

describe("check-waits — textTimes()", () => {
    // [source, the lines refused]: one row per case.
    const cases: Array<[string, number[]]> = [
        ['wvT.waitFor(() => p(), 3000, "the popup");', [1]],
        ["a();\nwvT.waitFor(() => p(), 3000,\n  `the ${x}`);", [2]],
        ['wvT.waitFor(p, "the popup");', [1]],
        ['wvT.waitFor(p, 3000, "row " + i);', [1]],
        ["wvT.waitFor(p, 3000, a ? 'x' : 'y');", [1]],
        ["wvT.waitFor(p);", []],
        ["wvT.waitFor(p, 3000, 40);", []],
        ["wvT.waitFor(p, ms || 5000, STEP);", []],
        ['assert.isOk(await wvT.waitFor(p, 3000), "the popup");', []],
        // Another object's own waitFor takes a message.
        ['ctx.waitFor(p, 3000, "the reader tab");', []],
        // The file's own wrappers: the call is refused, not the wrapper.
        ['const ready = (s, what) => wvT.waitFor(() => q(s), 5000, what);\nready("a", "the row");\nready("b");', [2]],
        ['function ready(s, what = 0) { return wvT.waitFor(() => q(s), 5000, what); }\nready("a", "the row");', [2]],
        ['const w = (cb, ms, i) => wvT.waitFor(cb, ms, i);\nconst r = (s, t) => w(() => q(s), 5000, t);\nr("a", "the row");\nr("a", 40);', [3]],
        ['const until = async (cb, ms, what) => { const r = await wvT.waitFor(cb, ms); assert.isOk(r, what); };\nuntil(p, 3000, "x");', []],
        // A live script: the body of an async function.
        ['const x = await f();\nwvT.waitFor(p, 1, "x");\nreturn x;', [2]],
    ];
    for (const [src, bad] of cases) it(`${JSON.stringify(src)} -> ${JSON.stringify(bad)}`, () => expect(lines(src)).to.deep.equal(bad));

    it("says it when a file cannot be parsed", () => expect(() => textTimes("const = ;")).to.throw(/cannot be parsed/));
});
