// lib/ref-row.ts: a mark's reference in a list read again.
import { expect } from "chai";
import { wvRefRowOf } from "../../src/lib/ref-row";

describe("wvRefRowOf -- a reference in the list of now", () => {
    const row = (text: string) => ({ entry: { text } }), list = ["[1] Alder", "[2] Birch", "[3] ibid.", "[3] ibid."].map(row);
    it("the same entry, also where another has the same words", () => {
        expect(wvRefRowOf(list, list[3].entry)).to.equal(list[3]);
    });
    it("read again: by its words, wherever it stands now", () => {
        const again = [row("[0] New"), ...list.map((r) => row(r.entry.text))];
        expect(wvRefRowOf(again, list[1].entry)).to.equal(again[2]);
    });
    it("in the list no more, or no list: none", () => {
        expect(wvRefRowOf(list.slice(1), list[0].entry)).to.equal(null);
        expect(wvRefRowOf(null, list[0].entry)).to.equal(null);
        expect(wvRefRowOf(list, undefined)).to.equal(null);
    });
});
