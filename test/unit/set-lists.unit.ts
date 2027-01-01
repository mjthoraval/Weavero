// lib/set-lists.ts (threelists142): what a set of papers cites and what cites it, counted by work --
// on an INVENTED fixture (made-up authors and titles).
import { wvSlWorkKeys, wvSlNewest } from "../../src/lib/set-lists";
import { expect } from "chai";
import { wvCbEntryKeys, wvCbIndexNew, wvCbPut, wvCbRun, wvCbDrop } from "../../src/lib/ref-citedby";
import type { WvCbEntryKey, WvCbRec, WvCbWorkItem } from "../../src/lib/ref-citedby";
import { wvRefCompact, wvRefIndexNew, wvRefIndexPut, wvRefMatch } from "../../src/lib/ref-match";
import { wvSlLinks, wvSlNamed, wvSlSelf, wvSlSetSteps, wvSlWholeSteps, wvSlRefsSteps, wvSlCitersSteps, wvSlCitersMergeSteps, wvSlFloor, wvSlFloorChoices, wvSlCounts, wvSlNumbers, wvSlPrint, WvSlCited, WvSlLib, WvSlSet, wvSlStateSteps } from "../../src/lib/set-lists";

const MY = 1, GROUP = 5;

class Lab {
    items = new Map<number, WvCbWorkItem>();
    ix = wvCbIndexNew();
    keys = new Map<number, WvCbEntryKey[]>();
    copies: number[][] = [];
    lib: WvSlLib = {
        itemOf: (id) => this.items.get(id) || null,
        copiesOf: (id) => this.copies.find((g) => g.includes(id)) || [id],
        byDoi: (d) => Array.from(this.items.values()).filter((it) => it.dois.includes(d)).map((it) => it.id),
        prefLib: MY, userLib: MY,
    };
    item(id: number, first: string, year: number, title: string, o: { doi?: string; lib?: number; type?: string } = {}) {
        this.items.set(id, { id, lib: o.lib || MY, title, ct: wvRefCompact(title), dois: o.doi ? [o.doi] : [], first, year: String(year), type: o.type || "journalArticle" });
    }
    pdf(att: number, p: number, c: number[][], o: { u?: number[]; b?: number[]; k?: WvCbEntryKey[]; src?: WvCbRec["src"] } = {}) {
        wvCbPut(this.ix, att, { s: "ft:1:1", src: o.src || "ft", p, l: MY, g: 1, c, ...(o.u ? { u: o.u } : {}), ...(o.b ? { b: o.b } : {}) });
        if (o.k) this.keys.set(att, o.k);
    }
    set(ids: number[]): WvSlSet { return wvCbRun(wvSlSetSteps(this.ix, ids, this.lib)); }
    refs(s: WvSlSet) { return wvCbRun(wvSlRefsSteps(this.ix, s, (a) => this.keys.get(a) || null, this.lib)); }
    citers(s: WvSlSet) { return wvCbRun(wvSlCitersSteps(this.ix, s, this.lib)); }
}
const key = (first: string, year: string, title: string, doi = "", vp = ""): WvCbEntryKey => [first, year, wvRefCompact(title).slice(0, 40), doi, vp];

/** Three papers of a set (1, 2, 3), a library paper they cite (10), another (11), papers citing them (20, 21). */
function lab(): Lab {
    const l = new Lab();
    l.item(1, "abel", 2015, "Ripples on a cold pond surface", { doi: "10.9999/a1" });
    l.item(2, "bran", 2016, "Splashing of tiny beads on glass", { doi: "10.9999/b1" });
    l.item(3, "cole", 2017, "Spreading of thin oil films");
    l.item(10, "dorn", 2001, "Bouncing of droplets on soft gels", { doi: "10.9999/d1" });
    l.item(11, "eck", 2002, "Air cushions under falling discs", { doi: "10.9999/e1" });
    l.item(20, "fisk", 2020, "Hollow jets from bubble bursts");
    l.item(21, "gale", 2021, "Slow drainage of a foam column");
    return l;
}
const FOAM = key("quill", "2008", "Foam drainage in tall columns", "10.9999/m1");

describe("lib/set-lists -- the papers of the set", () => {
    it("a paper under two items is one, in the order given; its copy's PDF is its own", () => {
        const l = lab();
        l.item(4, "abel", 2015, "Ripples on a cold pond surface", { doi: "10.9999/a1" });
        l.item(5, "cole", 2017, "Spreading of thin oil films", { lib: GROUP });
        l.copies = [[3, 5]];
        l.pdf(103, 5, [[0, 10]]);
        const s = l.set([2, 1, 3, 4, 1]);
        expect(s.papers.map((p) => p.items)).to.deep.equal([[2], [1, 4], [3]]);
        expect(s.papers[2]).to.deep.include({ ids: [3, 5], atts: [103] });
        expect(s.unread, "the first two have no list read").to.equal(2);
        expect(l.refs(s).rows.map((r) => [r.ids, r.by])).to.deep.equal([[[10], [2]]]);
    });
    it("a book and its chapter are two papers, though one DOI names both", () => {
        const l = lab();
        l.item(6, "hume", 1990, "Collected notes on thin films", { doi: "10.9999/bk", type: "book" });
        l.item(7, "hume", 1990, "On the rupture of a soap film", { doi: "10.9999/bk", type: "bookSection" });
        expect(l.set([6, 7]).papers).to.have.length(2);
    });
    it("a PDF read without a list, or none at all: not read, never 'cites none'", () => {
        const l = lab();
        l.pdf(101, 1, [], { src: "none" });
        l.pdf(102, 2, []);
        const s = l.set([1, 2, 3]);
        expect(s.unread).to.equal(2);
        expect(s.papers.map((p) => [p.atts.length, p.tried])).to.deep.equal([[0, true], [1, false], [0, false]]);
    });
    it("an item the index does not hold is left out", () => {
        expect(lab().set([1, 999]).papers).to.have.length(1);
    });
});

describe("lib/set-lists -- what the set cites", () => {
    it("counted by paper, the most cited first; two PDFs of one paper count once", () => {
        const l = lab();
        l.pdf(101, 1, [[0, 10], [1, 11]]);
        l.pdf(111, 1, [[0, 10]]);
        l.pdf(102, 2, [[4, 10]]);
        l.pdf(103, 3, [[0, 10], [2, 1]]);
        const r = l.refs(l.set([1, 2, 3])).rows;
        expect(r.map((x) => [x.key, x.by, x.inSet])).to.deep.equal([["i10", [0, 1, 2], false], ["i1", [2], true], ["i11", [0], false]]);
    });
    it("a cited work's copies are one work, however each paper names them, the set's library first", () => {
        const l = lab();
        l.item(12, "dorn", 2001, "Bouncing of droplets on soft gels", { doi: "10.9999/d1", lib: GROUP });
        l.pdf(101, 1, [[0, 12]]);
        l.pdf(102, 2, [[0, 10]]);
        expect(l.refs(l.set([1, 2])).rows.map((x) => [x.ids, x.by])).to.deep.equal([[[10, 12], [0, 1]]]);
    });
    it("works in no library: one row by DOI, or by author, year and title; the entry that says most", () => {
        const l = lab();
        const bare = key("quill", "2008", "Foam drainage in tall columns");
        l.pdf(101, 1, [], { k: [bare] });
        l.pdf(102, 2, [], { k: [key("yu", "2003", "Wetting of rough walls"), FOAM] });
        l.pdf(103, 3, [], { k: [bare, key("", "", "")] });
        const r = l.refs(l.set([1, 2, 3]));
        expect(r.rows.map((x) => [x.ids, x.by, x.first, x.year, x.doi])).to.deep.equal([[[], [0, 1, 2], "quill", 2008, "10.9999/m1"], [[], [1], "yu", 2003, ""]]);
        expect([r.rows[0].att, r.rows[0].entry]).to.deep.equal([102, 1]);
        expect(r.unnamed).to.equal(1);
    });
    it("an entry the matcher did not name whose DOI is an item's: that item, never missing", () => {
        const l = lab();
        l.pdf(101, 1, [[0, 10]], { k: [key("dorn", "2001", "x")] });
        l.pdf(102, 2, [], { k: [key("dorm", "2001", "Bouncing", "10.9999/d1")] });
        expect(l.refs(l.set([1, 2])).rows.map((x) => [x.key, x.by])).to.deep.equal([["i10", [0, 1]]]);
    });
    it("two works with two DOIs are two rows, though first author, year and the start of the title agree", () => {
        const l = lab();
        const P1 = key("quill", "2008", "Foam drainage in tall columns with rough walls, part 1", "10.9999/m1"), P2 = key("quill", "2008", "Foam drainage in tall columns with rough walls, part 2", "10.9999/m2");
        const bare = key("quill", "2008", "Foam drainage in tall columns with rough walls, part 2");
        expect(P1[2], "one start of the title").to.equal(P2[2]);
        l.pdf(101, 1, [], { k: [P1] });
        l.pdf(102, 2, [], { k: [P2] });
        // One that prints neither DOI may be either: a row of its own, counted for none of the two.
        l.pdf(103, 3, [], { k: [bare] });
        const names = new Map<string, WvSlCited>();
        const all = (ids: number[]) => wvCbRun(wvSlRefsSteps(l.ix, l.set(ids), (a) => l.keys.get(a) || null, l.lib, 1, names)).rows.map((x) => x.doi + " " + x.by);
        for (const ids of [[1, 2, 3], [3, 1, 2], [2, 3, 1]]) {
            expect(all(ids), "" + ids).to.have.members([["10.9999/m1", ids.indexOf(1)], ["10.9999/m2", ids.indexOf(2)], ["", ids.indexOf(3)]].map((x) => x.join(" ")));
            expect(wvSlNamed(names, P1).map((x) => x.doi)).to.include("10.9999/m1").and.not.include("10.9999/m2");
        }
    });
    it("a preprint and its article are one row; so is a DOI the page cut short", () => {
        const T = "Foam drainage in tall columns";
        for (const other of ["10.48550/arxiv.0801.01234", "10.9999/jfm.2008.1"]) {
            const l = lab();
            l.pdf(101, 1, [], { k: [key("quill", "2008", T, "10.9999/jfm.2008.12")] });
            l.pdf(102, 2, [], { k: [key("quill", "2008", T, other)] });
            l.pdf(103, 3, [], { k: [key("quill", "2008", T)] });
            expect(l.refs(l.set([1, 2, 3])).rows.map((x) => x.by), other).to.deep.equal([[0, 1, 2]]);
        }
    });
    it("a DOI the matcher refused for an item (another author, another year) names no item: the work cited is said missing", () => {
        const l = lab();
        l.pdf(101, 1, [[0, 10]], { k: [key("dorn", "2001", "Bouncing of droplets on soft gels", "10.9999/d1")] });
        l.pdf(102, 2, [], { k: [key("yu", "2013", "Wetting of rough walls", "10.9999/d1")] });
        expect(l.refs(l.set([1, 2])).rows.map((x) => [x.key[0], x.by, x.first])).to.have.deep.members([["i", [0], "dorn"], ["t", [1], "yu"]]);
    });
    it("an entry several works fit counts for none, and is said", () => {
        const l = lab();
        l.pdf(101, 1, [[0, 10], [1, 11]], { u: [0] });
        const r = l.refs(l.set([1]));
        expect(r.rows.map((x) => x.key)).to.deep.equal(["i11"]);
        expect(r.unsure).to.equal(1);
    });
    it("a chapter counts by its own text, never as its book: two chapters of a book are no shared reference", () => {
        const l = lab();
        const c1 = key("zed", "2001", "Wetting of felted wool"), c2 = key("yu", "2001", "Drying of wet wool", "10.9999/d1");
        l.pdf(101, 1, [[0, 10], [1, 11]], { b: [0], k: [c1, key("eck", "2002", "x")] });
        l.pdf(102, 2, [[0, 10]], { b: [0], k: [c2] });
        l.pdf(103, 3, [[0, 10], [1, 10]], { b: [0], k: [c1, key("dorn", "2001", "x")] });
        const r = l.refs(l.set([1, 2, 3]));
        // The second chapter writes the BOOK's DOI (item 10's): still not the book.
        expect(r.rows.map((x) => [x.ids, x.by, x.first])).to.deep.equal([[[], [0, 2], "zed"], [[11], [0], "eck"], [[10], [2], "dorn"], [[], [1], "yu"]]);
        expect(r.unsure).to.equal(0);
    });
    it("a paper does not cite itself through its copy", () => {
        const l = lab();
        l.item(5, "abel", 2015, "Ripples on a cold pond surface", { doi: "10.9999/a1", lib: GROUP });
        l.copies = [[1, 5]];
        l.pdf(101, 1, [[0, 5]], { k: [key("abel", "2015", "x"), key("abel", "2015", "Ripples", "10.9999/a1")] });
        expect(l.refs(l.set([1, 2])).rows).to.deep.equal([]);
    });
    it("a work in no library printed by several papers: each field as most of them write it", () => {
        const l = lab();
        l.pdf(101, 1, [], { k: [FOAM] });
        l.pdf(102, 2, [], { k: [FOAM] });
        l.pdf(103, 3, [], { k: [key("quil", "2008", "Foam drainage in tall columns", "10.9999/m1")] });
        expect(l.refs(l.set([1, 2, 3])).rows.map((x) => [x.first, x.by])).to.deep.equal([["quill", [0, 1, 2]]]);
    });
    it("a work of the library has its item's words; the newer first, then always the same order", () => {
        const l = lab();
        l.pdf(101, 1, [[0, 10], [1, 11]]);
        expect(l.refs(l.set([1])).rows.map((x) => [x.key, x.first, x.year, x.head, x.doi])).to.deep.equal([
            ["i11", "eck", 2002, wvRefCompact("Air cushions under falling discs"), "10.9999/e1"],
            ["i10", "dorn", 2001, wvRefCompact("Bouncing of droplets on soft gels"), "10.9999/d1"]]);
        for (const c of [[[0, 10], [1, 14]], [[0, 14], [1, 10]]]) {
            const m = lab();
            m.item(14, "finn", 2001, "Rolling marbles on wet sand");
            m.pdf(101, 1, c);
            expect(m.refs(m.set([1])).rows.map((x) => x.key)).to.deep.equal(["i10", "i14"]);
        }
    });
    it("copies are joined by their DOI though the titles differ; the one in the set's library leads", () => {
        const l = lab();
        l.item(8, "dorn", 2001, "Rebond de gouttes sur des gels mous", { doi: "10.9999/d1", lib: GROUP });
        l.pdf(101, 1, [[0, 8]]);
        l.pdf(102, 2, [[0, 10]]);
        const got = () => l.refs(l.set([1, 2])).rows.map((x) => [x.ids, x.by]);
        expect(got()).to.deep.equal([[[10, 8], [0, 1]]]);
        l.lib.prefLib = GROUP;
        expect(got()).to.deep.equal([[[8, 10], [0, 1]]]);
    });
    it("items one entry names together are one work, though their titles differ", () => {
        const l = lab();
        l.item(13, "dorn", 2001, "Bouncing of droplets on soft gels and sponges", { lib: GROUP });
        l.pdf(101, 1, [[0, 10, 13]]);
        l.pdf(102, 2, [[0, 13]]);
        expect(l.refs(l.set([1, 2])).rows.map((x) => [x.ids, x.by])).to.deep.equal([[[10, 13], [0, 1]]]);
    });
    it("one title is one work only with its author and year; a short title never is enough", () => {
        const l = lab(), t = "Introduction to wave motion";
        l.item(6, "hume", 1990, t);
        l.item(7, "idle", 2005, t);
        l.item(8, "idle", 2005, t, { lib: GROUP });
        expect(l.set([6, 7, 8]).papers.map((p) => p.items)).to.deep.equal([[6], [7, 8]]);
        l.item(16, "hume", 1990, "Erratum");
        l.item(17, "hume", 1990, "Erratum");
        expect(l.set([16, 17]).papers).to.have.length(2);
    });
});

describe("lib/set-lists -- what cites the set", () => {
    it("one row a work with the papers it cites, newest first; copies folded; the set's own papers told", () => {
        const l = lab();
        l.item(22, "fisk", 2020, "Hollow jets from bubble bursts", { lib: GROUP });
        l.pdf(120, 20, [[0, 1]]);
        l.pdf(122, 22, [[0, 2]]);
        l.pdf(121, 21, [[0, 1], [1, 2], [2, 3]]);
        l.pdf(103, 3, [[0, 1]]);
        const r = l.citers(l.set([1, 2, 3])).rows;
        expect(r.map((x) => [x.ids, x.by, x.att, x.inSet])).to.deep.equal([[[21], [0, 1, 2], 121, false], [[20, 22], [0, 1], 120, false], [[3], [0], 103, true]]);
    });
    it("an uncertain citation is left out and said", () => {
        const l = lab();
        l.pdf(120, 20, [[0, 1]], { u: [0] });
        l.pdf(121, 21, [[0, 1], [3, 1]], { u: [0] });
        const r = l.citers(l.set([1]));
        expect(r.rows.map((x) => x.ids[0])).to.deep.equal([21]);
        expect(r.unsure).to.equal(1);
    });
    it("a paper that cites a chapter of a paper of the set does not cite it, and is not called uncertain", () => {
        const l = lab();
        l.pdf(120, 20, [[0, 1]], { b: [0] });
        l.pdf(121, 21, [[0, 1], [3, 1]], { b: [0] });
        const r = l.citers(l.set([1]));
        expect(r.rows.map((x) => x.ids[0])).to.deep.equal([21]);
        expect(r.unsure).to.equal(0);
    });
    it("OpenAlex's kept answers: one work for several papers is one row; one of yours joins its row", () => {
        const l = lab();
        l.pdf(120, 20, [[0, 1]]);
        const s = l.set([1, 2, 3]), local = l.citers(s).rows;
        const w9 = { co: "W9", year: 2023, ct: "newwork", ids: [] }, w20 = { co: "W20", year: 2020, ct: "x", ids: [20] };
        const r = wvCbRun(wvSlCitersMergeSteps(local, [
            { paper: 0, works: [w9, w20, { co: "W1", year: 2015, ct: "y", ids: [1] }] },
            { paper: 2, works: [w9, w20, { co: "W21", year: 2021, ct: "z", ids: [21] }] },
        ], s, l.lib));
        expect(r.map((x) => [x.co, x.ids, x.by, x.att])).to.deep.equal([["W9", [], [0, 2], 0], ["W21", [21], [2], 0], ["W20", [20], [0, 2], 120]]);
        expect(local[0].by, "the local rows stay as they were").to.deep.equal([0]);
    });
    it("an uncertain citation is not made sure by another entry of the same list", () => {
        const l = lab();
        l.pdf(120, 20, [[0, 1], [1, 11]], { u: [0] });
        const r = l.citers(l.set([1]));
        expect(r.rows).to.deep.equal([]);
        expect(r.unsure).to.equal(1);
    });
    it("the paper's own list, and one whose item is gone, are not counted as uncertain", () => {
        const l = lab();
        l.pdf(101, 1, [[0, 1]], { u: [0] });
        l.pdf(199, 999, [[0, 1]], { u: [0] });
        const r = l.citers(l.set([1]));
        expect([r.rows.length, r.unsure]).to.deep.equal([0, 0]);
    });
    it("a citing paper with two PDFs opens the one read from Zotero's own text, in either order", () => {
        for (const first of ["ft", "sdt"] as const) {
            const l = lab();
            l.pdf(first === "ft" ? 120 : 125, 20, [[0, 1]], { src: first });
            l.pdf(first === "ft" ? 125 : 120, 20, [[0, 2]], { src: first === "ft" ? "sdt" : "ft" });
            expect(l.citers(l.set([1, 2])).rows.map((x) => [x.by, x.att, x.src]), first).to.deep.equal([[[0, 1], 125, "sdt"]]);
        }
    });
    it("one item under two OpenAlex ids is one row with the first id; one title and year: by item", () => {
        const l = lab(), s = l.set([1, 2, 3]), w = (co: string) => ({ co, year: 2020, ct: "x", ids: [20] });
        const r = wvCbRun(wvSlCitersMergeSteps([], [{ paper: 0, works: [w("W20")] }, { paper: 2, works: [w("W77")] }], s, l.lib));
        expect(r.map((x) => [x.co, x.by])).to.deep.equal([["W20", [0, 2]]]);
        const at = (id: number) => ({ year: 2020, ct: "introduction", ids: [id], co: "" });
        expect(wvSlNewest(at(30), at(20))).to.be.above(0);
    });
});

describe("lib/set-lists -- the number a list opens at", () => {
    const rows = (...by: number[]) => by.map((n) => ({ by: Array.from({ length: n }, (_x, i) => i) }));
    it("works counted by how many papers cite them, that many or more", () => {
        expect(wvSlCounts(rows(5, 3, 3, 2))).to.deep.equal([0, 0, 4, 3, 1, 1]);
        expect(wvSlCounts([])).to.deep.equal([0, 0, 0]);
        expect(wvSlFloor(wvSlCounts([]))).to.equal(2);
    });
    it("the numbers offered: two, the present one, and those that shorten the list", () => {
        expect(wvSlFloorChoices([0, 0, 46, 4], 2)).to.deep.equal([2, 3]);
        expect(wvSlFloorChoices([0, 0, 100, 90, 85, 50, 48, 10, 0], 4)).to.deep.equal([2, 4, 5, 7]);
        const long = Array.from({ length: 80 }, (_x, k) => Math.floor(40000 / (k + 1) ** 2));
        const got = wvSlFloorChoices(long, 28);
        expect(got).to.include.members([2, 28]);
        expect(got.length).to.be.below(14);
    });
    it("a work fewer papers cite than asked is left out", () => {
        const l = lab();
        l.pdf(101, 1, [[0, 10], [1, 11]]);
        l.pdf(102, 2, [[0, 10]]);
        const s = l.set([1, 2]);
        expect(wvCbRun(wvSlRefsSteps(l.ix, s, () => null, l.lib, 2)).rows.map((r) => r.key)).to.deep.equal(["i10"]);
    });
    it("two while the list is short; else the lowest number that leaves fifty; never an empty list", () => {
        expect(wvSlFloor([0, 0, 46, 4])).to.equal(2);
        expect(wvSlFloor([0, 0, 128, 39, 11])).to.equal(3);
        expect(wvSlFloor([0, 0, 390, 185, 54, 23, 9])).to.equal(5);
        expect(wvSlFloor([0, 0, 716, 341, 234, 66, 49, 8])).to.equal(6);
        expect(wvSlFloor([0, 0, 80, 3]), "three are few, eighty can be read").to.equal(2);
        expect(wvSlFloor([0, 0, 400, 3])).to.equal(3);
        expect(wvSlFloor([0, 0, 400]), "all cited by two").to.equal(2);
    });
    it("a list short enough at two opens at two, however many papers agree on some of it", () => {
        expect(wvSlFloor([0, 0, 46, 30, 22])).to.equal(2);
    });
});

describe("lib/set-lists -- how many papers cite a work in no library (the Connections window's rings)", () => {
    it("by any key its entries hold together; an unsure entry and one that says too little count for none", () => {
        const l = lab(), bare = key("quill", "2008", "Foam drainage in tall columns"), place = key("quill", "2008", "", "", "310|11"), both = key("quill", "2008", "Foam drainage in tall columns", "", "310|11");
        l.pdf(101, 1, [], { k: [FOAM, key("rook", "1999", "Tiny bells in still water")] });
        l.pdf(102, 2, [], { k: [both, key("", "", "")] });
        l.pdf(103, 3, [], { k: [place] });
        const s = l.set([1, 2, 3]), names = new Map<string, WvSlCited>(), by = (k: WvCbEntryKey) => wvSlNamed(names, k).map((r) => r.by);
        const got = wvCbRun(wvSlRefsSteps(l.ix, s, (a) => l.keys.get(a) || null, l.lib, 1, names));
        expect(got.unnamed).to.equal(1);
        for (const k of [FOAM, bare, place]) expect(by(k)).to.deep.equal([[0, 1, 2]]);
        expect(by(key("rook", "1999", "Tiny bells in still water"))).to.deep.equal([[0]]);
        expect(by(key("nobody", "2020", "Never cited by any of these")), "none cites it").to.deep.equal([]);
        expect(by(key("", "", "")), "nothing to look by").to.deep.equal([]);
    });
});

describe("lib/set-lists -- the paper in the center, cited as if it were in no library", () => {
    const TITLE = "Drops that rest on a moving wall", IT: WvCbWorkItem = { id: 7, lib: MY, title: TITLE, ct: wvRefCompact(TITLE), dois: ["10.5555/wv-apart-hub"], first: "norwood", year: "2010" };
    const selves = (...entries: string[]) => {
        const l = new Lab(), names = new Map<string, WvSlCited>();
        l.item(1, "abel", 2015, "A paper that cites it");
        l.pdf(101, 1, [], { k: entries.map(wvCbEntryKeys) });
        wvCbRun(wvSlRefsSteps(l.ix, l.set([1]), (a) => l.keys.get(a) || null, l.lib, 1, names));
        return wvSlSelf(names, IT).length;
    };
    it("the matcher names it in a list however it is printed, so it does not come to this", () => {
        const ix = wvRefIndexNew();
        wvRefIndexPut(ix, { id: 7, lib: MY, title: TITLE, date: "2010", first: "Norwood", DOI: IT.dois[0] });
        for (const t of ["[1] A. Norwood, Drops that rest on a moving wall. J. Test Mech. 12, 34 (2010). doi:10.5555/wv-apart-hub", "[1] A. Norwood, Drops that rest on a moving wall. J. Test Mech. 12, 34 (2010).",
            "Norwood, A. (2010). Drops that rest on a moving wall. Journal of Test Mechanics, 12, 34.", "NORWOOD, A. 2010 Drops that rest on a moving wall. J. Test Mech. 12, 34."]) expect((wvRefMatch(ix, t) || { ids: [] }).ids, t).to.deep.equal([7]);
    });
    it("an entry nobody took for it (its DOI looks cut short) is known by its first author, year and whole title", () => {
        expect(selves("[1] A. Norwood, Drops that rest on a moving wall. J. Test Mech. 12, 34 (2010). doi:10.5555/wv-apart-hub")).to.equal(1);
        expect(selves("Norwood, A. (2010). Drops that rest on a moving wall. J. Test Mech., 12, 34.")).to.equal(1);
    });
    it("another's: another year, another author, a title that goes on, another DOI", () => {
        for (const t of ["Norwood, A. (2012). Drops that rest on a moving wall. J. Test Mech., 12, 34.", "Quennell, A. (2010). Drops that rest on a moving wall. J. Test Mech., 12, 34.",
            "Norwood, A. (2010). Drops that rest on a moving wall Part 2. J. Test Mech., 12, 34.", "Norwood, A. (2010). Drops that rest on a moving wall. J. Test Mech., 12, 34. doi:10.5555/another.12"]) expect(selves(t), t).to.equal(0);
    });
});

describe("lib/set-lists -- a copy as it is, to see later whether it was changed", () => {
    const copy = () => ({ key: "AAAA2222", version: 0, itemType: "journalArticle", title: "Ripples on a cold pond surface", creators: [{ lastName: "Abel" }, { lastName: "Bran" }],
        tags: [{ tag: "drops" }, { tag: "films", type: 1 }], collections: ["COLL2222"], relations: { "owl:sameAs": ["u/2", "u/1"] }, dateModified: "2026-01-02T03:04:05Z" });
    const print = (x: object, files = ["10 5"]) => wvSlPrint([x as Record<string, unknown>], files, "COLL2222");
    const was = print(copy());
    it("a version, the order of the tags, of the relations or of the fields, and the collection it was filed in say nothing", () => {
        const { title, ...rest } = copy();
        expect(print({ ...rest, title, version: 812 })).to.equal(was);
        expect(print({ ...copy(), tags: copy().tags.reverse(), relations: { "owl:sameAs": ["u/1", "u/2"] } })).to.equal(was);
        expect(print({ ...copy(), collections: [] })).to.equal(was);
    });
    it("anything else does", () => {
        const c = copy();
        for (const x of [{ title: "Ripples" }, { volume: "3" }, { creators: c.creators.slice().reverse() }, { tags: [{ tag: "drops" }] }, { collections: ["COLL2222", "COLL3333"] },
            { relations: {} }, { deleted: true }, { dateModified: "2026-01-02T03:04:06Z" }]) expect(print({ ...c, ...x }), JSON.stringify(x)).to.not.equal(was);
        expect(print(c, ["10 6"]), "its file").to.not.equal(was);
        expect(wvSlPrint([c, { key: "NNNN2222" }], ["10 5"], "COLL2222"), "a note under it").to.not.equal(was);
    });
});

describe("lib/set-lists -- a number per set", () => {
    it("the same while the set is among the last ones, never given twice, and few sets are held", () => {
        const n = wvSlNumbers(3), a = n.of("a"), b = n.of("b");
        expect(n.of("a")).to.equal(a);
        const seen = new Set([a, b]);
        for (let i = 0; i < 500; i++) { const x = n.of("s" + i); expect(seen.has(x)).to.equal(false); seen.add(x); expect(n.of("a"), "in use").to.equal(a); }
        expect(n.size()).to.equal(3);
        expect(seen.has(n.of("b")), "forgotten: a new one").to.equal(false);
    });
});

describe("lib/set-lists -- what a count was made from", () => {
    /** The papers 1 and 2 cite 10; 20 cites 1; 40 cites 11: nothing to do with the set. */
    function made() {
        const l = lab(), ord = new Map<number, number>();
        l.pdf(101, 1, [[0, 10]], { k: [key("dorn", "2001", "Bouncing"), FOAM] });
        l.pdf(102, 2, [[0, 10]]);
        l.pdf(120, 20, [[0, 1]]);
        l.pdf(140, 40, [[0, 11]]);
        const s = l.set([1, 2, 3]), rows = { ids: [10], dois: ["10.9999/m1"] };
        return { l, ord, s, say: (citing = true, whole = true) => wvCbRun(wvSlStateSteps(l.ix, s, citing, l.lib, (id) => ord.get(id) || 0, whole ? rows : undefined)) };
    }
    it("the same when another PDF moved, or one of its own was matched again with the same result", () => {
        const { l, say } = made(), was = say();
        l.pdf(140, 40, [[0, 11], [1, 10]]);
        l.pdf(141, 41, [[0, 11]]);
        wvCbPut(l.ix, 101, { s: "ft:1:1", src: "ft", p: 1, l: MY, g: 9, c: [[0, 10]] });
        expect(say()).to.equal(was);
        expect(was.startsWith(say(true, false)), "the part without the rows opens it").to.equal(true);
    });
    // A record written again goes to the end: with 500 of them the sum was rounded past 2^53, by the order (Zotero, 2026-12-26).
    it("the same whatever the order of many records", () => {
        const { l, ord } = made();
        for (let i = 0; i < 500; i++) l.pdf(2000 + i, 1 + i % 2, [[0, 1]]);
        const s = l.set([1, 2, 3]), say = () => wvCbRun(wvSlStateSteps(l.ix, s, true, l.lib, (id) => ord.get(id) || 0)), was = say();
        for (let i = 0; i < 500; i += 7) { l.pdf(2000 + i, 1 + i % 2, [[0, 1]]); expect(say(), "written again: " + i).to.equal(was); }
    });
    it("another when a PDF of the set was read or matched anew, came or went", () => {
        for (const move of [
            (l: Lab) => l.pdf(101, 1, [[0, 10], [1, 11]]), (l: Lab) => l.pdf(101, 1, [[0, 10]], { u: [0] }), (l: Lab) => l.pdf(101, 1, [[0, 10]], { b: [0] }),
            (l: Lab) => wvCbPut(l.ix, 101, { s: "ft:1:2", src: "ft", p: 1, l: MY, g: 1, c: [[0, 10]] }),
            (l: Lab) => l.pdf(103, 3, []), (l: Lab) => { wvCbDrop(l.ix, 102); },
        ]) {
            const { l, say } = made(), was = say(), part = say(true, false);
            move(l);
            expect(say(), String(move)).to.not.equal(was);
            expect(say(true, false), String(move)).to.not.equal(part);
        }
    });
    it("a PDF that cites the set counts for its citers alone", () => {
        const { l, say } = made(), refs = say(false), was = say();
        l.pdf(121, 21, [[0, 2]]);
        expect(say(false)).to.equal(refs);
        expect(say()).to.not.equal(was);
    });
    it("another when a paper of the set, a work of a row or a copy changed, or a missing work came", () => {
        const paper = made(), a = paper.say();
        paper.ord.set(2, 77);
        expect(paper.say(), "a paper").to.not.equal(a);
        const row = made(), b = row.say();
        row.ord.set(10, 77);
        expect(row.say(), "a row's item").to.not.equal(b);
        const copy = made(), c = copy.say();
        copy.l.copies = [[3, 5]];
        expect(copy.say(), "a copy").to.not.equal(c);
        const come = made(), d = come.say();
        come.l.item(30, "quill", 2008, "Foam drainage in tall columns", { doi: "10.9999/m1" });
        expect(come.say(), "a missing work").to.not.equal(d);
        const other = made(), e = other.say();
        other.l.item(31, "vane", 2009, "Something else altogether", { doi: "10.9999/z9" });
        other.ord.set(11, 77);
        expect(other.say(), "anything else").to.equal(e);
    });
    /** The state always moves when a fresh count gives something else; here it does each time (6b44beed, 2026-12-26). */
    const BOOK = "10.9999/bk1", book = (l: Lab) => l.item(6, "hume", 1990, "Collected notes on thin films", { doi: BOOK, type: "book" });
    const chapter = (l: Lab) => l.item(7, "hume", 1990, "On the rupture of a soap film", { doi: BOOK, type: "bookSection" });
    const NOTES = key("hume", "1990", "Notes", BOOK);
    const moves = (prep: (l: Lab) => void, move: (l: Lab) => void, ids = [1, 2, 3], min = 1) => {
        const l = lab();
        prep(l);
        const s = l.set(ids), count = (x: WvSlSet) => { const r = wvCbRun(wvSlRefsSteps(l.ix, x, (a) => l.keys.get(a) || null, l.lib, min)), c = l.citers(x); return { r, say: JSON.stringify([x.papers.length, r.rows.map((y) => y.ids), r.unsure, c.rows.map((y) => y.ids), c.unsure]) }; };
        const was = count(s), say = () => wvCbRun(wvSlStateSteps(l.ix, s, true, l.lib, (id) => l.items.has(id) ? id : 0, was.r.asked)), before = say();
        expect(say(), "nothing moved").to.equal(before);
        move(l);
        const now = count(l.set(ids));
        return { was: was.say, now: now.say, moved: say() !== before };
    };
    it("another when a second work takes the DOI an entry was counted by, or one of the two goes", () => {
        const one = (l: Lab) => { book(l); l.pdf(101, 1, [], { k: [NOTES] }); };
        expect(moves(one, chapter)).to.deep.equal({ was: "[3,[[6]],0,[],0]", now: "[3,[],1,[],0]", moved: true });
        expect(moves((l) => { one(l); chapter(l); }, (l) => { l.items.delete(7); })).to.deep.equal({ was: "[3,[],1,[],0]", now: "[3,[[6]],0,[],0]", moved: true });
    });
    it("another when an item comes under a DOI that named none, or whose work has no row", () => {
        // Refused (another author, another year): a work in no library; then an item it names comes beside it.
        const refused = moves((l) => { l.item(8, "vane", 1950, "Something else altogether", { doi: BOOK }); l.pdf(101, 1, [], { k: [NOTES] }); }, book);
        expect(refused).to.deep.equal({ was: "[3,[[]],0,[],0]", now: "[3,[[6]],0,[],0]", moved: true });
        // Below the number asked, so without a row: the two entries are one work once the item is there.
        const few = moves((l) => { l.pdf(101, 1, [], { k: [NOTES] }); l.pdf(102, 2, [], { k: [key("hume", "1990", "Collected notes on thin films")] }); l.pdf(103, 3, [[0, 6]]); }, book, [1, 2, 3], 2);
        expect(few).to.deep.equal({ was: "[3,[],0,[],0]", now: "[3,[[6]],0,[],0]", moved: true });
    });
    it("another when an item a record names, a citing paper or a paper of the set was not there and comes", () => {
        const back = (l: Lab) => book(l);
        expect(moves((l) => l.pdf(101, 1, [[0, 6]], { k: [key("hume", "1990", "Collected notes on thin films")] }), back).moved, "named").to.equal(true);
        expect(moves((l) => l.pdf(106, 6, [[0, 1]]), back), "citing").to.deep.equal({ was: "[3,[],0,[],0]", now: "[3,[],0,[[6]],0]", moved: true });
        expect(moves(() => {}, back, [1, 6]), "of the set").to.deep.equal({ was: "[1,[],0,[],0]", now: "[2,[],0,[],0]", moved: true });
    });
});

describe("lib/set-lists -- the keys of a work as OpenAlex gives it", () => {
    it("its first author is named as a reference list names them", () => {
        for (const [name, want] of [["Orvil Tamsen", "tamsen"], ["Orvil Tamsen Jr.", "tamsen"], ["Tamsen, Orvil", "tamsen"], ["Ada van der Quill", "vanderquill"]])
            expect(wvSlWorkKeys({ authors: [name], year: 2001, title: "Drops on cold walls", doi: "" } as unknown as Parameters<typeof wvSlWorkKeys>[0])[0], name).to.equal(want);
    });
});

describe("lib/set-lists -- an entry whose DOI several items carry", () => {
    it("a book and its chapter: counted for none, told as unsure; two copies of one work: that work", () => {
        const l = lab();
        l.item(6, "hume", 1990, "Collected notes on thin films", { doi: "10.9999/bk1", type: "book" });
        l.item(7, "hume", 1990, "On the rupture of a soap film", { doi: "10.9999/bk1", type: "bookSection" });
        l.item(12, "dorn", 2001, "Bouncing of droplets on soft gels", { doi: "10.9999/d1", lib: GROUP });
        l.pdf(101, 1, [], { k: [key("hume", "1990", "Notes", "10.9999/bk1"), key("dorn", "2001", "Bouncing of droplets on soft gels", "10.9999/d1")] });
        const r = l.refs(l.set([1]));
        expect([r.rows.map((x) => x.ids), r.unsure]).to.deep.equal([[[10, 12]], 1]);
    });
});

describe("lib/set-lists -- an entry matched to an item since deleted", () => {
    it("is a work in no library, by its own words", () => {
        const l = lab();
        l.pdf(101, 1, [[0, 999]], { k: [FOAM] });
        expect(l.refs(l.set([1])).rows.map((r) => [r.ids, r.first, r.year])).to.deep.equal([[[], "quill", 2008]]);
    });
});

describe("lib/set-lists -- what a reference says is read back from its keys, its list let go", () => {
    /** What a list of these keys says of its works, in no library. */
    const said = (...ks: WvCbEntryKey[]) => {
        const l = lab();
        l.pdf(101, 1, [], { k: ks });
        return l.refs(l.set([1])).rows.map((r) => [r.first, r.year, r.head, r.doi]);
    };
    const one = (k: WvCbEntryKey) => { const [r] = said(k); return r; };
    const printed: Array<[string, string]> = [
        ["capitals", "[1] A. McQuill, FOAM Drainage in Tall Columns of Water. J. Test Mech. 12, 34 (2008). doi:10.9999/m1"],
        ["accents", "[1] É. Québrand, Écoulement d'une goutte évaporée. J. Test Mech. 12, 35 (2009)."],
        ["an ampersand", "[1] A. Rook & B. Finch, Drops & bubbles at rest. J. Test Mech. 12, 36 (2010)."],
        ["Chinese characters", "[1] 林木木, 王石石. 液膜破裂的试验研究[J]. 试验学报, 2011, 12(3): 37-41."],
        ["a long title, cut short", "[1] A. Norwood, " + "Slow drainage of a very long column of wet foam between two plates ".repeat(3) + ". J. Test Mech. 12, 38 (2012)."],
        ["a particle before the name", "[1] J. van der Berg, Rims that break into drops. J. Test Mech. 12, 39 (2013)."],
    ];
    for (const [what, text] of printed) it(what, () => {
        const k = wvCbEntryKeys(text);
        expect(k[0] && k[1] && k[2], "fixture: it has all three").to.be.ok;
        expect(one(k).slice(0, 3)).to.deep.equal([k[0], Number(k[1]), k[2]]);
    });
    it("one whose keys do not give them keeps its own", () => {
        expect(one(["", "2008", "foamdrainage", "10.9999/m1", ""]), "no author").to.deep.equal(["", 2008, "foamdrainage", "10.9999/m1"]);
        expect(one(["quill", "", "foamdrainage", "10.9999/m1", "3|4"]), "no year").to.deep.equal(["quill", 0, "foamdrainage", "10.9999/m1"]);
        expect(one(["quill", "2008", "", "10.9999/m1", "3|4"]), "no title, a place").to.deep.equal(["quill", 2008, "", "10.9999/m1"]);
        expect(one(["quill", "2008", "", "10.9999/m1", ""]), "neither").to.deep.equal(["quill", 2008, "", "10.9999/m1"]);
        expect(one(["", "", "", "10.9999/m1", ""]), "its DOI alone").to.deep.equal(["", 0, "", "10.9999/m1"]);
        expect(one(["qu|ill", "2008", "foam|drainage", "", "3|4"]), "the sign between two words in a word").to.deep.equal(["qu|ill", 2008, "foam|drainage", ""]);
        expect(one(["quill", "20|08", "foamdrainage", "", "3|4"]), "and in a year").to.deep.equal(["quill", 0, "foamdrainage", ""]);
        expect(one(["quill", "2008", "foam|drainage", "", "3|4"]), "and in a title").to.deep.equal(["quill", 2008, "foam|drainage", ""]);
    });
    it("a wrong DOI, an item's, is not said; the words are", () => {
        // 10.9999/d1 is item 10's, by neither its author nor its year.
        expect(one(["quill", "1950", "foamdrainage", "10.9999/d1", ""])).to.deep.equal(["quill", 1950, "foamdrainage", ""]);
    });
    it("several that print one work: each word as most of them have it", () => {
        const k = (first: string, year: string, head: string): WvCbEntryKey => [first, year, head, "10.9999/m1", ""];
        expect(said(k("quil", "2008", "foamdrainage"), k("quill", "2009", "foamdrainage"), k("quill", "2008", "foamdrain"))).to.deep.equal([["quill", 2008, "foamdrainage", "10.9999/m1"]]);
    });
    it("the lists some papers at a time, or all: the same works; an item erased meanwhile is left out", () => {
        const make = () => {
            const l = lab();
            l.pdf(101, 1, [[0, 10]], { k: [key("dorn", "2001", "Bouncing of droplets on soft gels"), FOAM] });
            l.pdf(102, 2, [[1, 11]], { k: [FOAM, key("eck", "2002", "Air cushions under falling discs")] });
            l.pdf(103, 3, [[0, 10]], { k: [key("dorn", "2001", "Bouncing of droplets on soft gels")] });
            return l;
        };
        const rows = (l: Lab, by: number, gone = 0) => {
            const s = l.set([1, 2, 3]), links = wvSlLinks(l.ix, s, l.lib, false);
            for (let b = 0; b < 3; b += by) wvCbRun(links.papers(b, Math.min(3, b + by), (a) => l.keys.get(a) || null));
            if (gone) l.items.delete(gone);
            return wvCbRun(wvSlWholeSteps(links, l.lib, 1)).rows.map((r) => [r.key, r.by]);
        };
        const all = rows(make(), 3);
        expect(all).to.have.length(3);
        expect(rows(make(), 1)).to.deep.equal(all);
        expect(rows(make(), 1, 11)).to.deep.equal(all.filter(([k]) => k !== "i11"));
        // How far it is, from the start.
        const l = make(), s = l.set([1, 2, 3]), links = wvSlLinks(l.ix, s, l.lib, false), told: number[] = [];
        wvCbRun(links.papers(0, 3, (a) => l.keys.get(a) || null));
        wvCbRun(links.works((n) => told.push(n)));
        expect(told).to.deep.equal([0, 3]);
    });
});
