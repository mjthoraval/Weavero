// Node-tier unit tests for the pure part of src/modules/outline-links.ts (a link on each place that names a figure, a table or an equation).
import { expect } from "chai";
import { wvOlvUnlinked } from "../../src/modules/outline-links";
import type { WvDocObject, WvDocObjects } from "../../src/lib/doc-objects";

const obj = (kind: string, boxes: number[][][]) => ({ kind, refs: boxes.map((b) => ({ boxes: b })) }) as unknown as WvDocObject;

describe("outline-links", () => {
    it("the places with no link of the page asked; one that something touches is left alone", () => {
        const eq = obj("equation", [[[4, 100, 50, 120, 60]], [[4, 200, 50, 220, 60]], [[5, 100, 50, 120, 60]]]);
        const objs: WvDocObjects = { figures: [], tables: [], equations: [eq] };
        expect(wvOlvUnlinked(objs, 4, [])).to.deep.equal([{ o: eq, rects: [[100, 50, 120, 60]] }, { o: eq, rects: [[200, 50, 220, 60]] }]);
        expect(wvOlvUnlinked(objs, 4, [[195, 51, 210, 59]])).to.deep.equal([{ o: eq, rects: [[100, 50, 120, 60]] }]);
        expect(wvOlvUnlinked(objs, 4, [[120, 50, 200, 60]]), "beside them").to.have.length(2);
        expect(wvOlvUnlinked(objs, 3, [])).to.deep.equal([]);
        // Named twice in one sentence: a link on each.
        const two = { kind: "figure", refs: [{ boxes: [[4, 100, 50, 120, 60]], more: [[[4, 300, 50, 320, 60]]] }] } as unknown as WvDocObject;
        expect(wvOlvUnlinked({ figures: [two], tables: [], equations: [] }, 4, [[100, 50, 120, 60]])).to.deep.equal([{ o: two, rects: [[300, 50, 320, 60]] }]);
    });
    it("a section the text names gets one too", () => {
        const sec = obj("section", [[[4, 100, 50, 150, 60]]]);
        expect(wvOlvUnlinked({ figures: [], tables: [], equations: [], sections: [sec] }, 4, [])).to.deep.equal([{ o: sec, rects: [[100, 50, 150, 60]] }]);
    });
    it("a list with one number linked already: the others get theirs, each on its own part", () => {
        // "(2.1), (2.2) and (3.2)", then a range over a line's end, "(4.1)-" and "(4.3)".
        const a = obj("equation", [[[4, 100, 50, 130, 60]]]), b = obj("equation", [[[4, 100, 50, 165, 60]]]), c = obj("equation", [[[4, 100, 50, 215, 60]]]);
        const d = obj("equation", [[[4, 480, 90, 510, 100]]]), e = obj("equation", [[[4, 480, 90, 515, 100], [4, 50, 76, 80, 86]]]);
        const objs: WvDocObjects = { figures: [], tables: [], equations: [a, b, c, d, e] }, got = (taken: number[][]) => wvOlvUnlinked(objs, 4, taken).map((l) => [(objs.equations as unknown[]).indexOf(l.o), l.rects]);
        expect(got([[99, 49, 131, 61], [480, 90, 510, 100]])).to.deep.equal([[1, [[132, 50, 165, 60]]], [2, [[167, 50, 215, 60]]], [4, [[512, 90, 515, 100], [50, 76, 80, 86]]]]);
        expect(got([[136, 50, 165, 60], [50, 76, 80, 86]]), "the second linked; the range's end linked").to.deep.equal([[0, [[100, 50, 130, 60]]], [2, [[167, 50, 215, 60]]], [3, [[480, 90, 510, 100]]]]);
        expect(got([[100, 50, 215, 60], [480, 90, 515, 100], [50, 76, 80, 86]]), "all linked").to.deep.equal([]);
    });
});
