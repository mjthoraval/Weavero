// Node-tier unit tests for src/lib/rows-refresh.ts: only the rows whose number changed are drawn again.
import { expect } from "chai";
import { wvRowsRefresh } from "../../src/lib/rows-refresh";

describe("lib/rows-refresh", () => {
    /** Rows 1..n listed in this order, each kept with the number `kept[id]`. */
    function view(listed: number[], kept: Record<string, number>) {
        const drawn: number[] = [];
        const v = {
            _rowCache: Object.fromEntries(Object.entries(kept).map(([id, links]) => [id, { links }])) as Record<string, Record<string, unknown>>,
            getRowIndexByID: (id: string | number): number | false => { const i = listed.indexOf(Number(id)); return i < 0 ? false : i; },
            getRow: (i: number) => ({ id: listed[i], ref: { id: listed[i] } }),
            invalidateRowCache(ids: Array<string | number>) { for (const id of ids) delete v._rowCache[id]; },
            tree: { invalidateRow: (i: number) => { drawn.push(i); } },
        };
        return { v, drawn };
    }
    const now = (counts: Record<number, number>) => (item: object) => counts[(item as { id: number }).id] || 0;

    it("nothing changed: nothing forgotten, nothing drawn", () => {
        const { v, drawn } = view([7, 8, 9], { 7: 0, 8: 0 });
        expect(wvRowsRefresh(v, ["links"], now({ 9: 4 }))).to.equal(0);
        expect(Object.keys(v._rowCache)).to.deep.equal(["7", "8"]);
        expect(drawn).to.deep.equal([]);
    });
    it("one number changed: that row alone", () => {
        const { v, drawn } = view([7, 8, 9], { 7: 0, 8: 0, 9: 2 });
        expect(wvRowsRefresh(v, ["links"], now({ 8: 3, 9: 2 }))).to.equal(1);
        expect(Object.keys(v._rowCache)).to.deep.equal(["7", "9"]);
        expect(drawn).to.deep.equal([1]);
    });
    it("a row no longer listed is forgotten without being drawn", () => {
        const { v, drawn } = view([8], { 7: 0, 8: 0 });
        expect(wvRowsRefresh(v, ["links"], now({}))).to.equal(0);
        expect(Object.keys(v._rowCache)).to.deep.equal(["8"]);
        expect(drawn).to.deep.equal([]);
    });
    it("another Zotero, or a great many rows kept: the caller's whole list", () => {
        expect(wvRowsRefresh({}, ["links"], now({}))).to.equal(-1);
        const many = Array.from({ length: 2001 }, (_x, i) => i + 1);
        const { v, drawn } = view(many, Object.fromEntries(many.map((i) => [i, 0])));
        expect(wvRowsRefresh(v, ["links"], now({ 1: 1 }))).to.equal(-1);
        expect(drawn).to.deep.equal([]);
    });
});
