// Each row is taken out once (src/lib/rows-once.ts).
import { expect } from "chai";
import { wvRowsOnceUnwatch, wvRowsOnceWatch } from "../../src/lib/rows-once";

describe("rows-once: a row number given twice takes one row out", () => {
    const G = globalThis as unknown as { Zotero?: unknown }, had = Object.getOwnPropertyDescriptor(G, "Zotero");
    let erased: number[] = [];
    before(() => { G.Zotero = { Items: { exists: (id: number) => !erased.includes(id) } }; });
    afterEach(() => { erased = []; });
    after(() => { if (had) Object.defineProperty(G, "Zotero", had); else delete G.Zotero; });
    const list = () => ({ _rows: [], rows: ["a", "b", "c", "d", "e"], _removeRows(this: { rows: string[] }, at: number[]) { at.sort((x, y) => y - x); for (const i of at) this.rows.splice(i, 1); } });
    it("twice the same number, and Zotero's own again once unwatched", () => {
        const rp = list(), native = rp._removeRows, view = { rowProvider: rp };
        wvRowsOnceWatch(view, "tag");
        const given = [1, 2, 2, 1];
        rp._removeRows(given);
        expect([rp.rows, given]).to.deep.equal([["a", "d", "e"], [1, 2, 2, 1]]);
        wvRowsOnceUnwatch(view);
        expect(rp._removeRows).to.equal(native);
    });
    it("a list without such rows is left alone", () => {
        for (const view of [{}, { rowProvider: null }, { rowProvider: {} }]) { wvRowsOnceWatch(view, "tag"); wvRowsOnceUnwatch(view); expect(Object.keys(view.rowProvider || {})).to.deep.equal([]); }
    });

    /** Two papers: 1 with the file 2 (annotation 3), the file 4 (annotation 5) and the note 6; 7 with the file 8. */
    const papers = (trashed: number[], viewMode = "library") => {
        const rp = { viewMode, _rows: ([[1, 0], [2, 1], [3, 2], [4, 1], [5, 2], [6, 1], [7, 0], [8, 1]] as const).map(([id, level]) => ({ level, ref: { id, deleted: trashed.includes(id) } })),
            _removeRows(at: number[]) { at.sort((x, y) => y - x); for (const i of at) this._rows.splice(i, 1); } };
        wvRowsOnceWatch({ rowProvider: rp }, "tag");
        return (at: number[]) => { rp._removeRows(at); return rp._rows.map((r) => r.ref.id); };
    };
    it("an open file put in the Trash, or erased, goes with its annotations; the paper's other files stay", () => {
        expect(papers([2])([1, 2, 3, 4, 5])).to.deep.equal([1, 4, 5, 6, 7, 8]);
        erased = [2, 3];
        expect(papers([])([1, 2, 3, 4, 5, 2])).to.deep.equal([1, 4, 5, 6, 7, 8]);
    });
    it("two files of a paper at once, a paper, a paper and a file of another", () => {
        expect(papers([2, 4])([1, 2, 3, 4, 5, 3, 4, 5])).to.deep.equal([1, 6, 7, 8]);
        expect(papers([1])([0, 1, 2, 3, 4, 5])).to.deep.equal([7, 8]);
        expect(papers([7, 2])([1, 2, 3, 4, 5, 6, 7])).to.deep.equal([1, 4, 5, 6]);
    });
    it("in the Trash: what is only trashed stays when a file is erased, and what is restored goes as Zotero says", () => {
        erased = [2, 3];
        expect(papers([4, 6], "trash")([1, 2, 3, 4, 5])).to.deep.equal([1, 4, 5, 6, 7, 8]);
        erased = [];
        expect(papers([4], "trash")([1, 2])).to.deep.equal([1, 4, 5, 6, 7, 8]);
    });
});
