// lib/paper-set.ts (simpane148): the set one paper stands for in Suggested -- on an INVENTED index.
import { expect } from "chai";
import { wvCbIndexNew, wvCbPut, wvCbRun } from "../../src/lib/ref-citedby";
import type { WvCbIndex, WvCbRec } from "../../src/lib/ref-citedby";
import { wvPsItemsSteps, wvPsLinkedSteps } from "../../src/lib/paper-set";

const pdf = (ix: WvCbIndex, att: number, p: number, c: number[][], u?: number[]): void => wvCbPut(ix, att, { s: "ft:1:1", src: "ft", p, l: 1, g: 1, c, ...(u ? { u } : {}) } as WvCbRec);
const linked = (ix: WvCbIndex, ids: number[]) => wvCbRun(wvPsLinkedSteps(ix, ids));
const alone = (id: number): number[] => [id];

describe("the set one paper stands for (lib/paper-set)", () => {
    it("the papers it cites and those that cite it, whichever of its PDFs says so, none twice", () => {
        const ix = wvCbIndexNew();
        pdf(ix, 101, 1, [[0, 10], [1, 11]]);
        pdf(ix, 102, 1, [[0, 11], [4, 12]]);
        pdf(ix, 120, 20, [[3, 1]]);
        pdf(ix, 121, 20, [[7, 1]]);
        pdf(ix, 122, 21, [[7, 10]]);
        expect(linked(ix, [1])).to.deep.equal({ cites: [10, 11, 12], citedBy: [20] });
    });
    it("through its copies in other libraries, never linked to itself or to a copy", () => {
        const ix = wvCbIndexNew();
        pdf(ix, 102, 2, [[0, 10], [1, 1, 2]]);
        pdf(ix, 120, 20, [[3, 2]]);
        expect(linked(ix, [1, 2])).to.deep.equal({ cites: [10], citedBy: [20] });
        expect(wvCbRun(wvPsItemsSteps(ix, 1, () => [1, 2]))).to.deep.equal([1, 10, 20]);
    });
    it("an entry several works fit links to none, either way; a sure one beside it does", () => {
        const ix = wvCbIndexNew();
        pdf(ix, 101, 1, [[0, 10], [1, 11]], [1]);
        pdf(ix, 120, 20, [[3, 1]], [3]);
        pdf(ix, 121, 21, [[3, 1], [5, 1]], [3]);
        expect(linked(ix, [1])).to.deep.equal({ cites: [10], citedBy: [21] });
    });
    it("a PDF without a paper of its own, or without a list, links nothing", () => {
        const ix = wvCbIndexNew();
        pdf(ix, 130, 0, [[0, 1]]);
        wvCbPut(ix, 101, { s: "", src: "none", p: 1, l: 1, g: 1, c: [] } as WvCbRec);
        expect(linked(ix, [1])).to.deep.equal({ cites: [], citedBy: [] });
    });
    it("the set: the paper first, one that cites it and is cited by it once; alone when nothing is linked", () => {
        const ix = wvCbIndexNew();
        pdf(ix, 101, 30, [[0, 10], [1, 40]]);
        pdf(ix, 140, 40, [[0, 30]]);
        pdf(ix, 105, 5, [[0, 30]]);
        expect(wvCbRun(wvPsItemsSteps(ix, 30, alone))).to.deep.equal([30, 10, 40, 5]);
        expect(wvCbRun(wvPsItemsSteps(ix, 77, alone))).to.deep.equal([77]);
    });
});
