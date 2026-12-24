// Node-tier unit test for AIP's author declarations (outline1 P2, the narrow form; outlinefix140 B9,
// 2026-12-20): the mixed-case headings right after an all-caps "AUTHOR DECLARATIONS" ("Conflict of
// Interest", "Author Contributions") are its sub-headings, one level under it; the next all-caps
// heading ("DATA AVAILABILITY") is top level again. Synthetic document: headings and a body line only.
import { assert } from "chai";
import { wvOutlineBuild } from "../../src/lib/outline-build";
import type { WvOlBlock, WvOlNode } from "../../src/lib/outline-build";

const pagesOf = (n: number) => Array.from({ length: n }, () => ({ viewRect: [0, 0, 612, 792] }));
const flat = (tree: WvOlNode[]): Array<[string, number]> => {
    const o: Array<[string, number]> = [];
    const w = (l: WvOlNode[], d: number) => { for (const n of l) { o.push([n.title, d]); w(n.items, d + 1); } };
    w(tree, 0);
    return o;
};
const BODY = "Body text of the paper, long enough to be a paragraph of it and nothing else.";
const doc = (heads: Array<[string, number, number]>): WvOlBlock[] => {
    const out: WvOlBlock[] = [];
    for (const [t, p, y] of heads) {
        out.push({ i: out.length, type: "heading", text: t, pageRects: [[p, 72, y, 300, y + 10]] });
        out.push({ i: out.length, type: "paragraph", text: BODY, pageRects: [[p, 72, y - 60, 540, y - 20]] });
    }
    return out;
};

describe("outline: AIP's author declarations", function () {
    it("Conflict of Interest and Author Contributions go under AUTHOR DECLARATIONS; DATA AVAILABILITY stays top level", function () {
        const blocks = doc([["I. INTRODUCTION", 0, 600], ["II. RESULTS", 1, 700], ["III. CONCLUSION", 2, 700], ["ACKNOWLEDGMENTS", 3, 700],
            ["AUTHOR DECLARATIONS", 3, 500], ["Conflict of Interest", 3, 400], ["Author Contributions", 3, 300],
            ["DATA AVAILABILITY", 4, 700], ["REFERENCES", 4, 500]]);
        assert.deepEqual(flat(wvOutlineBuild([], blocks, pagesOf(5), {})), [
            ["I. INTRODUCTION", 0], ["II. RESULTS", 0], ["III. CONCLUSION", 0], ["ACKNOWLEDGMENTS", 0],
            ["AUTHOR DECLARATIONS", 0], ["Conflict of Interest", 1], ["Author Contributions", 1],
            ["DATA AVAILABILITY", 0], ["REFERENCES", 0],
        ]);
    });

    it("a mixed-case heading after another all-caps heading stays where it was (the narrow form)", function () {
        const blocks = doc([["I. INTRODUCTION", 0, 600], ["ACKNOWLEDGMENTS", 1, 700], ["Conflict of Interest", 1, 500], ["REFERENCES", 2, 700]]);
        assert.deepEqual(flat(wvOutlineBuild([], blocks, pagesOf(3), {})), [
            ["I. INTRODUCTION", 0], ["ACKNOWLEDGMENTS", 0], ["Conflict of Interest", 0], ["REFERENCES", 0],
        ]);
    });

    it("the sub-headings end at a references heading in mixed case", function () {
        const blocks = doc([["I. INTRODUCTION", 0, 600], ["AUTHOR DECLARATIONS", 1, 700], ["Conflict of Interest", 1, 500], ["References", 2, 700]]);
        assert.deepEqual(flat(wvOutlineBuild([], blocks, pagesOf(3), {})), [
            ["I. INTRODUCTION", 0], ["AUTHOR DECLARATIONS", 0], ["Conflict of Interest", 1], ["References", 0],
        ]);
    });
});
