// The facts of the Library Overview (src/lib/libover-facts.ts) and their queries (libover-rows.ts wvLoFactSql). Invented papers only.
import { expect } from "chai";
import { wvLo } from "../../src/lib/libover-count";
import { wvLoFactIds, wvLoFacts, wvLoHalf, wvLoReadOf } from "../../src/lib/libover-facts";
import { wvLoFactSql } from "../../src/lib/libover-rows";
import type { WvLoIndex, WvLoList, WvLoScope } from "../../src/lib/libover-types";
import { index } from "./libover-fixture";
import type { Paper } from "./libover-fixture";

/** d is the second copy of a; e has no date and nobody. */
const FIVE: Paper[] = [
    { title: "a", year: 1911, by: ["Okuwa, Rin", "Vexholm, Ada"], jo: "Foam Physics", doi: "10.5555/a", pdf: true, tags: ["gel"], auto: ["ice"], colls: [2], added: "2024-06-01 12:00:00" },
    { title: "b", year: 2012, by: ["Okuwa, Rin"], jo: "Foam Physics", doi: "10.5555/b", pdf: true, auto: ["ice"], colls: [1], added: "2025-03-01 12:00:00", cites: [1] },
    { title: "c", year: 2020, by: ["Vexholm, Ada"], jo: "Gel Letters", added: "2025-03-02 12:00:00", cites: [1, 2] },
    { title: "a", year: 1911, by: ["Okuwa, Rin", "Vexholm, Ada"], jo: "Foam Physics", doi: "10.5555/a", added: "2025-04-01 12:00:00" },
    { title: "e", type: "book", pdf: true, added: "2026-03-02 12:00:00" },
];
const TREE = { colls: [{ id: 1, name: "Top" }, { id: 2, name: "Part", up: 1 }, { id: 3, name: "Empty" }] };
const LISTS: WvLoList[] = ["au", "jo", "co", "tag"];
function facts(ix: WvLoIndex, scope: WvLoScope) {
    const b = wvLo.base(ix, scope), st = wvLo.state(), got = wvLo.count(ix, b, st), rows = Object.fromEntries(LISTS.map((l) => [l, wvLo.rows(ix, b, got, st, l, { order: "n", show: 0, open: false, find: "" }).total])) as Record<WvLoList, number>;
    return { b, f: wvLoFacts(ix, b, rows, 2026), title: (p: number) => ix.title[p] };
}

describe("Library Overview: the facts", () => {
    it("of a library: counted by hand", () => {
        const { f, title } = facts(index(FIVE, TREE), { lib: 1 });
        expect([f.papers, f.items, f.copies]).to.deep.equal([4, 5, 1]);
        expect([f.from, f.to, f.half]).to.deep.equal([1911, 2020, 2012]);
        expect([f.first, f.last, f.now, f.past]).to.deep.equal([20240601, 20260302, 1, 2]);
        expect([f.people, f.journals, f.tags, f.own, f.kept]).to.deep.equal([2, 2, 2, 1, 0]);
        expect([f.colls, f.top, f.bare]).to.deep.equal([3, 2, 1]);
        // c: no PDF and no DOI; e: no date and nobody: each once.
        expect(f.lacking).to.equal(2);
        expect([title(f.oldest), title(f.newest), f.month, f.monthN]).to.deep.equal(["a", "e", 202503, 2]);
        // a by b and by c, b by c.
        expect([f.cites, title(f.cited), f.citedN]).to.deep.equal([3, "a", 2]);
    });
    it("of a collection: its papers, what is inside it, and the citations from the whole library", () => {
        const ix = index(FIVE, TREE), { b, f, title } = facts(ix, { lib: 1, coll: "KEY1", sub: true });
        expect([f.papers, f.colls, f.top, f.bare, f.cites]).to.deep.equal([2, 1, 1, 0, 3]);
        expect([f.from, f.to, title(f.newest)]).to.deep.equal([1911, 2012, "b"]);
        // d, the second copy of a, is in no collection: Zotero shows two items there.
        expect([wvLoFactIds(ix, b)!.slice().sort(), f.items, f.copies]).to.deep.equal([[1, 2], 2, 0], "the items that are in it");
        expect(wvLoFactIds(ix, facts(ix, { lib: 1 }).b)).to.equal(null);
    });
    it("of a collection without what is inside it: its own items; what is inside is not said to be empty", () => {
        const ix = index(FIVE, TREE), { b, f } = facts(ix, { lib: 1, coll: "KEY1", sub: false });
        expect([f.papers, f.items, wvLoFactIds(ix, b), f.colls, f.top, f.bare]).to.deep.equal([1, 1, [2], 1, 1, 0]);
    });
    it("put by hand: on a paper that is counted, not elsewhere in the library", () => {
        const ix = index([{ title: "a", auto: ["foam"], colls: [1] }, { title: "b", tags: ["foam"] }], { colls: [{ id: 1, name: "Top" }] });
        expect([facts(ix, { lib: 1, coll: "KEY1", sub: true }).f.own, facts(ix, { lib: 1 }).f.own]).to.deep.equal([0, 1]);
    });
    it("how many papers are of the middle year or later: of one year they can be all", () => {
        const of = (...l: number[]) => { const { f } = facts(index(l.map((year, i) => ({ title: "t" + i, year }))), { lib: 1 }); return [f.half, f.since, f.dated, wvLoHalf(f)]; };
        expect([of(2012, 2012, 2012, 2015), of(2010, 2020, 2020, 2020), of(2001, 2005, 2010, 2020)]).to.deep.equal([[2012, 4, 4, false], [2020, 3, 4, false], [2010, 2, 4, true]]);
    });
    it("the last added of one day: by the first copy of each", () => {
        const { f, title } = facts(index([{ title: "x", doi: "10.5555/x", added: "2026-05-05 07:00:00" }, { title: "y", added: "2026-05-05 12:00:00" }, { title: "x", doi: "10.5555/x", added: "2026-05-05 17:00:00" }]), { lib: 1 });
        expect(title(f.newest)).to.equal("y");
    });
    it("nothing there, nothing known: no landmark, no year, no citation", () => {
        const { f } = facts(index([], { cited: false, autos: false }), { lib: 1 });
        expect([f.papers, f.items, f.from, f.first, f.oldest, f.cited, f.newest, f.month, f.cites, f.own]).to.deep.equal([0, 0, 0, 0, -1, -1, -1, 0, null, null]);
    });
    it("what the queries say, put on the papers: copies together, an item that is not one of them left out", () => {
        const ix = index(FIVE, TREE), { b } = facts(ix, { lib: 1 });
        const r = wvLoReadOf(ix, b, { pdf: [4, 3, 70], marks: [[1, 2], [4, 3], [2, 4], [99, 50]], notes: [[2, 1], [5, 2]], gone: [[1, 1], [4, 1], [99, 1]] });
        expect(r).to.deep.equal({ pdfs: 4, known: 3, pages: 70, marks: 9, marked: 2, most: ix.title.indexOf("a"), mostN: 5, notes: 3, noted: 2, gone: 1, goneLib: 1 });
        expect(wvLoReadOf(ix, b, { pdf: [0, 0, 0], marks: [], notes: [], gone: [[1, 1], [2, 7]] })).to.include({ most: -1, gone: 2, goneLib: 0 });
    });
    it("the queries read only, of the libraries or of the items given", () => {
        for (const q of [wvLoFactSql([1, 7], null), wvLoFactSql([1], [3, 5])]) for (const s of Object.values(q)) { expect(s).to.match(/^SELECT /); expect(s).to.match(/wv-libover \*\/$/); }
        expect(wvLoFactSql([1, 7], null).notes).to.contain("libraryID IN (1,7)");
        expect(wvLoFactSql([1], [3, 5]).notes).to.contain("IN (3,5)").and.not.contain("libraryID");
        expect(wvLoFactSql([1], []).marks).to.contain("IN (NULL)");
    });
});
