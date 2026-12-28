import { assert } from "chai";
import { wvLooksMoved, wvLooksOfPdf, wvPdfsNow, type WvRefsLook } from "../../src/lib/refs-look";

// Items 1-9 are papers, 10 and up are PDFs.
const looks = (o: Record<number, WvRefsLook>) => new Map(Object.entries(o).map(([k, v]) => [Number(k), v] as [number, WvRefsLook]));

describe("lib/refs-look: which looks for a PDF are out of date", () => {
    it("a list written: the look of its paper, one that saw it, and that of the PDF's own row", () => {
        const l = looks({ 1: { atts: [], att: 0 }, 2: { atts: [10], att: 0 }, 3: { atts: [11], att: 11, kind: "sdt" }, 10: { atts: [10], att: 0 } });
        assert.sameMembers(wvLooksOfPdf(l, 10, 1), [1, 2, 10]);
        assert.deepEqual(wvLooksOfPdf(l, 12, 0), [], "a PDF no pane looked for");
    });

    it("read in a reader: not a look that has its structure's list, but one with its full text's, another PDF's, or none", () => {
        const of = (look: WvRefsLook) => wvLooksOfPdf(looks({ 1: look }), 10, 1, true).length;
        assert.equal(of({ atts: [10], att: 10, kind: "sdt" }), 0);
        assert.equal(of({ atts: [10], att: 10, kind: "ft" }), 1);
        assert.equal(of({ atts: [10, 11], att: 11, kind: "sdt" }), 1);
        assert.equal(of({ atts: [10], att: 0, kind: "" }), 1);
        assert.equal(of({}), 1, "a look still running");
        assert.equal(wvLooksOfPdf(looks({ 1: { atts: [10], att: 10, kind: "sdt" } }), 10, 1).length, 1, "a list written is always looked at");
    });

    it("a PDF added, moved, trashed or gone; one only saved is nothing", () => {
        const l = looks({ 1: { atts: [] }, 2: { atts: [10] }, 3: { atts: [11] }, 12: { atts: [12] } });
        const moved = (...n: Array<[number, number | null]>) => wvLooksMoved(l, new Map(n));
        assert.deepEqual(moved([13, 1]), [1], "added");
        assert.sameMembers(moved([10, 1]), [1, 2], "moved to another paper");
        assert.deepEqual(moved([10, 0]), [2], "taken out of its paper");
        assert.deepEqual(moved([10, null]), [2], "trashed");
        assert.deepEqual(moved([10, 2]), [], "saved");
        assert.deepEqual(moved([12, 0]), [], "a PDF of its own, saved");
        assert.deepEqual(moved([13, 7]), [], "of a paper no pane looked for");
        assert.deepEqual(moved([13, 1], [14, 1], [10, null], [11, 3]), [1, 2], "many at once, each paper once");
        for (const now of [1, 2, null]) {
            assert.deepEqual(wvLooksMoved(looks({ 1: { busy: true } }), new Map([[13, now]])), [1], "a look being made, the first of its item: " + now);
            assert.deepEqual(wvLooksMoved(looks({ 1: { busy: true, atts: [10] } }), new Map([[13, now]])), [1], "a later one: " + now);
        }
        assert.deepEqual(wvLooksMoved(looks({ 1: { busy: true } }), new Map()), [], "no PDF changed");
        assert.deepEqual(wvLooksMoved(new Map(), new Map([[13, 1]])), []);
    });

    it("the changed items: PDFs and their papers, the trashed and the gone; one that cannot be read leaves the others", () => {
        const pdf = (o: object) => ({ isPDFAttachment: () => true, ...o });
        const all: Record<number, ReturnType<typeof pdf> | false> = { 1: { isPDFAttachment: () => false }, 10: pdf({ parentItemID: 1 }), 11: pdf({ parentItemID: false }), 12: pdf({ parentItemID: 1, deleted: true }), 13: false };
        const now = wvPdfsNow([1, 10, "11", 99, 12, 13], (id) => { if (id === 99) throw new Error("not loaded"); return all[id]; });
        assert.deepEqual(Array.from(now), [[10, 1], [11, 0], [12, null], [13, null]]);
    });
});
