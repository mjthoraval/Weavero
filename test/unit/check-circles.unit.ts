// Node-tier tests for the circles ratchet (scripts/check-circles-lib.mjs, `npm run check:circles`; no Zotero).
// @ts-ignore -- Node's own module, without @types/node
import { readFileSync } from "node:fs";
import { expect } from "chai";
// @ts-ignore: a script without types
import { circles, ENTRIES } from "../../scripts/check-circles-lib.mjs";

describe("check:circles, what counts", () => {
    it("no circle: a chain, two ways to one file", () => {
        expect(circles({ a: ["b", "c"], b: ["d"], c: ["d"], d: [] })).to.deep.equal({ total: 0, files: {}, places: {}, circles: [] });
    });
    it("two files that import each other; what leads in and out is not counted", () => {
        const r = circles({ top: ["a"], a: ["b", "low"], b: ["a"], low: [] });
        expect(r.circles).to.deep.equal([["a", "b"]]);
        expect(r.files).to.deep.equal({ a: 1, b: 1 });
        expect(r.total).to.equal(2);
    });
    it("a long way round, and a second import across it", () => {
        const r = circles({ a: ["b"], b: ["c"], c: ["d", "a"], d: ["a"] });
        expect(r.circles).to.deep.equal([["a", "b", "c", "d"]]);
        expect(r.places.c).to.deep.equal(["a", "d"]);
        expect(r.total).to.equal(5);
    });
    it("two circles, one leading to the other, stay two; the biggest first", () => {
        const r = circles({ a: ["b"], b: ["a", "x"], x: ["y"], y: ["z"], z: ["x"] });
        expect(r.circles).to.deep.equal([["x", "y", "z"], ["a", "b"]]);
        expect(r.files).to.deep.equal({ a: 1, b: 1, x: 1, y: 1, z: 1 });
    });
    it("a file imported twice by the same one counts once; one that imports itself counts", () => {
        expect(circles({ a: ["b", "b"], b: ["a"] }).total).to.equal(2);
        expect(circles({ a: ["a"] })).to.deep.equal({ total: 1, files: { a: 1 }, places: { a: ["a"] }, circles: [["a"]] });
    });
    it("the order the files come in changes nothing", () => {
        const g: Record<string, string[]> = { a: ["b"], b: ["c", "e"], c: ["a"], e: ["f"], f: ["e"] };
        expect(circles(Object.fromEntries(Object.entries(g).reverse()))).to.deep.equal(circles(g));
    });
    it("the bundles are those the build makes", () => {
        const text = readFileSync(new URL("../../zotero-plugin.config.ts", import.meta.url), "utf8");
        const made = [...text.matchAll(/entryPoints: \[([^\]]*)\]/g)].flatMap((m) => [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]));
        expect(made).to.have.members(ENTRIES);
    });
    it("a chain of 20,000 files", () => {
        const g: Record<string, string[]> = {};
        for (let i = 0; i < 20000; i++) g["f" + i] = ["f" + ((i + 1) % 20000)];
        expect(circles(g).total).to.equal(20000);
    });
});
