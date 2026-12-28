// Node-tier unit tests for src/lib/bl-place.ts: when a file, a note or an annotation that links know sits elsewhere.
import { expect } from "chai";
import { wvBlMoved, WvBlKnown, WvBlPlaced } from "../../src/lib/bl-place";

const item = (id: number, o: Partial<WvBlPlaced> & { kind?: string; anns?: WvBlPlaced[] } = {}): WvBlPlaced => ({
    id, key: "KEY" + id, libraryID: 1, deleted: false, parentItemID: 90,
    isRegularItem: () => o.kind === "paper", isFileAttachment: () => o.kind === "file", getAnnotations: () => o.anns || [], ...o,
});
const index = (o: Partial<WvBlKnown> = {}): WvBlKnown => ({ byTarget: new Map(), bySource: new Map(), outBySource: new Map(), extBySource: new Map(), ...o });

describe("lib/bl-place", () => {
    it("known by a link to it, or by one written in it: in the bin, back, under another item, alone", () => {
        for (const ix of [index({ byTarget: new Map([["1/KEY5", 1]]) }), index({ bySource: new Map([[5, 1]]) }), index({ outBySource: new Map([[5, 1]]) }), index({ extBySource: new Map([[5, 1]]) })]) {
            const it = item(5);
            expect(wvBlMoved(ix, it), "first seen").to.equal(true);
            expect(wvBlMoved(ix, it), "saved, not moved").to.equal(false);
            it.deleted = true; expect(wvBlMoved(ix, it), "in the bin").to.equal(true);
            expect(wvBlMoved(ix, it)).to.equal(false);
            it.deleted = false; expect(wvBlMoved(ix, it), "back").to.equal(true);
            it.parentItemID = 91; expect(wvBlMoved(ix, it), "another item's").to.equal(true);
            it.parentItemID = false; expect(wvBlMoved(ix, it), "alone").to.equal(true);
            expect(wvBlMoved(ix, it)).to.equal(false);
        }
    });
    it("a file by an annotation in it, one in the bin too", () => {
        const ix = index({ byTarget: new Map([["1/KEY7", 1]]) });
        expect(wvBlMoved(ix, item(6, { kind: "file", anns: [item(8), item(7, { deleted: true })] }))).to.equal(true);
        expect(wvBlMoved(ix, item(9, { kind: "file", anns: [item(8)] }))).to.equal(false);
    });
    it("another library's same key, a paper, or what no link knows: nothing, and nothing kept", () => {
        const ix = index({ byTarget: new Map([["2/KEY5", 1], ["1/KEY4", 1]]) });
        expect(wvBlMoved(ix, item(5))).to.equal(false);
        expect(wvBlMoved(ix, item(4, { kind: "paper" }))).to.equal(false);
        expect(ix.places).to.equal(undefined);
    });
});
