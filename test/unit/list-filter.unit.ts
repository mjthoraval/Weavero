// Node-tier unit tests for src/lib/list-filter.ts (filter and sort for the
// References / Cited by lists) -- plain Node via `npm run test:unit`, no
// Zotero. The in-Zotero list-filter.spec.js keeps the section's line and chips.
import { expect } from "chai";
import {
    wvLfFold, wvLfParse, wvLfQueryEmpty, wvLfMarkWords, wvLfPass, wvLfChips, wvLfChipsNone, wvLfChipsActive,
    wvLfOrder, wvLfOrderSteps, wvLfSortParse, wvLfSortStr, wvLfSortSame, wvLfMarks, WV_LF_FIELDS, wvLfSourcePass } from "../../src/lib/list-filter";
import type { WvLfRow, WvLfChipsOn, WvLfQuery, WvLfOrderSpec } from "../../src/lib/list-filter";

const row = (o: Partial<WvLfRow> & { order: number }): WvLfRow => ({ hay: "", year: 0, type: "", pdf: false, lib: false, added: 0, cites: 0, title: "", first: "", ...o });
const chips = (o: Partial<WvLfChipsOn> = {}): WvLfChipsOn => ({ ...wvLfChipsNone(), ...o });

describe("lib/list-filter -- the joined letters and the hyphens of a PDF's text", () => {
    it("\"film\" finds \"\uFB01lm\", its mark on the two joined letters", () => {
        expect(wvLfFold("Thin \uFB01lm \uFB02ow, o\uFB00set, e\uFB03cient, ba\uFB04e, co\u2010flow, co\u2011flow")).to.equal("thin film flow, offset, efficient, baffle, co-flow, co-flow");
        expect(wvLfMarks("Thin \uFB01lm", ["film"])).to.deep.equal([[5, 8]]);
    });
});

describe("lib/list-filter -- wvLfFold()", () => {
    const rows: Array<[string, string]> = [["Élan Šimek", "elan simek"], ["Straße Søren Łódź", "strasse soren lodz"], ["“A–B” l’été", "“a-b” l'ete"], ["", ""]];
    for (const [s, want] of rows) it(JSON.stringify(s), () => expect(wvLfFold(s)).to.equal(want));
    it("is idempotent", () => { for (const [s] of rows) expect(wvLfFold(wvLfFold(s))).to.equal(wvLfFold(s)); });
});

describe("lib/list-filter -- wvLfParse()", () => {
    const rows: Array<[string, WvLfQuery]> = [
        ["Drop  Impact", { words: [{ neg: false, text: "drop" }, { neg: false, text: "impact" }], years: [] }],
        ["2015", { words: [], years: [{ lo: 2015, hi: 2015 }] }],
        ["2020-2015", { words: [], years: [{ lo: 2015, hi: 2020 }] }],
        ["2020-", { words: [], years: [{ lo: 2020, hi: 9999 }] }],
        ["-1980", { words: [], years: [{ lo: 1, hi: 1980 }] }],
        ["–1980", { words: [], years: [{ lo: 1, hi: 1980 }] }],
        ["2015–2020", { words: [], years: [{ lo: 2015, hi: 2020 }] }],
        ["-solid Écoulement", { words: [{ neg: true, text: "solid" }, { neg: false, text: "ecoulement" }], years: [] }],
        ["- –", { words: [], years: [] }],
        // Not a year: three or five digits are words.
        ["123 12345", { words: [{ neg: false, text: "123" }, { neg: false, text: "12345" }], years: [] }],
        ["", { words: [], years: [] }],
    ];
    for (const [s, want] of rows) it(JSON.stringify(s), () => expect(wvLfParse(s)).to.deep.equal(want));
    it("empty and the marked words", () => {
        expect(wvLfQueryEmpty(wvLfParse("  "))).to.equal(true);
        expect(wvLfQueryEmpty(wvLfParse("1999"))).to.equal(false);
        expect(wvLfMarkWords(wvLfParse("drop -solid drop jet"))).to.deep.equal(["drop", "jet"]);
    });
    it("an unknown field is no order; an ascending spec stays ascending; a long dash leaves a word out", () => {
        expect(wvLfSortParse({ field: "bogus", dir: "asc" } as unknown as WvLfOrderSpec)).to.equal(null);
        expect(wvLfSortParse("bogus:asc")).to.equal(null);
        expect(wvLfSortParse({ field: "title", dir: "asc" })).to.deep.equal({ field: "title", dir: "asc" });
        expect(wvLfParse("–solid")).to.deep.equal({ words: [{ neg: true, text: "solid" }], years: [] });
    });
});

describe("lib/list-filter -- wvLfPass()", () => {
    const r = row({ order: 0, hay: "drop impact on a bath\nsanvay\n2023\njfm", year: 2023, type: "journalArticle", pdf: true, lib: true });
    const cases: Array<[string, string, Partial<WvLfChipsOn>, boolean]> = [
        ["a word", "bath", {}, true],
        ["every word, any order", "jfm drop", {}, true],
        ["a word not there", "solid", {}, false],
        ["an excluded word there", "-bath", {}, false],
        ["an excluded word not there", "-solid", {}, true],
        ["the year", "2023", {}, true],
        ["a span holding it", "2020-2025", {}, true],
        ["a span not", "2024-", {}, false],
        ["the type chip", "", { types: ["book", "journalArticle"] }, true],
        ["another type", "", { types: ["book"] }, false],
        ["since its year", "", { since: 2023 }, true],
        ["since a later year", "", { since: 2024 }, false],
        ["in library", "", { lib: "in" }, true],
        ["not in library", "", { lib: "out" }, false],
        ["has PDF", "", { pdf: true }, true],
    ];
    for (const [name, q, c, want] of cases) it(name + " -> " + want, () => expect(wvLfPass(r, wvLfParse(q), chips(c))).to.equal(want));
    it("a row without a year never passes a year or a since", () => {
        const n = row({ order: 0 });
        expect(wvLfPass(n, wvLfParse("-1980"), chips())).to.equal(false);
        expect(wvLfPass(n, wvLfParse(""), chips({ since: 1 }))).to.equal(false);
    });
    it("a row without a PDF never passes the PDF chip", () => {
        const n = row({ order: 0, year: 2023, pdf: false });
        expect(wvLfPass(n, wvLfParse(""), chips())).to.equal(true);
        expect(wvLfPass(n, wvLfParse(""), chips({ pdf: true }))).to.equal(false);
    });
    it("wvLfChipsActive", () => {
        expect(wvLfChipsActive(chips())).to.equal(false);
        expect(wvLfChipsActive(null)).to.equal(false);
        expect(wvLfChipsActive(chips({ lib: "out" }))).to.equal(true);
    });
    it("a chip alone filters: type, year, PDF, in library", () => {
        const rs = [row({ order: 0, type: "journalArticle" }), row({ order: 1, type: "book" })];
        expect(wvLfOrder(rs, wvLfParse(""), chips({ types: ["book"] }), "paper", "paper")).to.deep.equal([1]);
        for (const c of [{ types: ["book"] }, { since: 2020 }, { pdf: true }]) expect(wvLfChipsActive(chips(c)), JSON.stringify(c)).to.equal(true);
        expect(wvLfPass(row({ order: 0 }), wvLfParse(""), chips({ lib: "in" }))).to.equal(false);
        expect(wvLfPass(row({ order: 0 }), wvLfParse(""), chips({ lib: "out" }))).to.equal(true);
    });
});

describe("lib/list-filter -- the orders", () => {
    const parse: Array<[string | WvLfOrderSpec | null, WvLfOrderSpec | null]> = [
        ["newest", { field: "year", dir: "desc" }],
        ["oldest", { field: "year", dir: "asc" }],
        ["cited", { field: "cited", dir: "desc" }],
        ["year:asc", { field: "year", dir: "asc" }],
        // The paper's order has no direction.
        ["paper:desc", { field: "paper", dir: "asc" }],
        [{ field: "paper", dir: "desc" }, { field: "paper", dir: "asc" }],
        [{ field: "title", dir: "desc" }, { field: "title", dir: "desc" }],
        // Nor has "the user's papers first".
        ["mine", { field: "mine", dir: "asc" }], [{ field: "mine", dir: "desc" }, { field: "mine", dir: "asc" }],
        ["bogus", null], ["year:up", null], ["", null], [null, null],
    ];
    for (const [v, want] of parse) it("wvLfSortParse(" + JSON.stringify(v) + ")", () => expect(wvLfSortParse(v)).to.deep.equal(want));
    it("stored form round-trips for every field and direction", () => {
        for (const field of WV_LF_FIELDS) for (const dir of ["asc", "desc"] as const) {
            const spec = wvLfSortParse({ field, dir }) as WvLfOrderSpec;
            expect(wvLfSortParse(wvLfSortStr(spec))).to.deep.equal(spec);
            expect(wvLfSortSame(spec, wvLfSortStr(spec))).to.equal(true);
        }
        expect(wvLfSortSame("newest", "year:desc")).to.equal(true);
        expect(wvLfSortSame("newest", "oldest")).to.equal(false);
        expect(wvLfSortSame("bogus", "bogus")).to.equal(false);
    });

    const rows: WvLfRow[] = [
        row({ order: 0, year: 2010, cites: 2, title: "b title", first: "smith", added: 30 }),
        row({ order: 1, year: 0, cites: 0, title: "", first: "", added: 0 }),
        row({ order: 2, year: 2020, cites: 2, title: "a title", first: "adams", added: 10 }),
        row({ order: 3, year: 2010, cites: 5, title: "c title", first: "smith", added: 20 }),
    ];
    const order = (sort: string) => wvLfOrder(rows, wvLfParse(""), chips(), sort, "paper");
    const table: Array<[string, number[]]> = [
        ["paper", [0, 1, 2, 3]],
        ["year:desc", [2, 0, 3, 1]],
        // Unknown years last in either direction; ties keep the list's order.
        ["year:asc", [0, 3, 2, 1]],
        // Cited: a tie newest first, in either direction.
        ["cited:desc", [3, 2, 0, 1]],
        ["cited:asc", [1, 2, 0, 3]],
        ["title:asc", [2, 0, 3, 1]],
        ["title:desc", [3, 0, 2, 1]],
        // Author A to Z, a tie oldest first.
        ["author:asc", [2, 0, 3, 1]],
        ["added:desc", [0, 3, 2, 1]],
    ];
    for (const [sort, want] of table) it("order " + sort + " -> " + want.join(","), () => expect(order(sort)).to.deep.equal(want));

    it("relevance: 0 is a score, a row with none is last both ways, a tie keeps the list's own order", () => {
        const rs = [row({ order: 0, rel: 12 }), row({ order: 1, rel: -1 }), row({ order: 2, rel: 80 }), row({ order: 3 }), row({ order: 4, rel: 12, year: 2020 }), row({ order: 5, rel: 0 })];
        const by = (sort: string) => wvLfOrder(rs, wvLfParse(""), chips(), sort, "paper");
        expect(by("relevance:desc")).to.deep.equal([2, 0, 4, 5, 1, 3]);
        expect(by("relevance:asc")).to.deep.equal([5, 0, 4, 2, 1, 3]);
    });

    // What is not counted is no 0 (MJT 2026-12-31, option A of the citation numbers): last, whichever way the list goes.
    it("cited in your libraries: a paper in none of them is not counted, last both ways; 0 is a count", () => {
        const rs = [row({ order: 0, cites: -1, year: 2024 }), row({ order: 1, cites: 0, year: 2001 }), row({ order: 2, cites: 4 }), row({ order: 3, cites: -1, year: 2026 }), row({ order: 4, cites: 2 })];
        const by = (sort: string) => wvLfOrder(rs, wvLfParse(""), chips(), sort, "paper");
        expect(by("cited:desc")).to.deep.equal([2, 4, 1, 3, 0]);
        expect(by("cited:asc")).to.deep.equal([1, 4, 2, 3, 0]);
    });

    it("cited in all: the most cited first, 0 a number, one not known last both ways, a tie newest first", () => {
        const rs = [row({ order: 0, total: 312 }), row({ order: 1 }), row({ order: 2, total: 1204 }), row({ order: 3, total: 0 }), row({ order: 4, total: -1, year: 2020 }), row({ order: 5, total: 312, year: 2011 })];
        const by = (sort: string) => wvLfOrder(rs, wvLfParse(""), chips(), sort, "paper");
        expect(by("total:desc")).to.deep.equal([2, 5, 0, 3, 4, 1]);
        expect(by("total:asc")).to.deep.equal([3, 5, 0, 2, 4, 1]);
        expect(wvLfSortParse("total:desc")).to.deep.equal({ field: "total", dir: "desc" });
        expect(WV_LF_FIELDS.indexOf("total")).to.equal(WV_LF_FIELDS.indexOf("cited") + 1);
    });

    it("mine: the user's papers first, then the others, each newest first, unknown years last; a tie keeps the list's order", () => {
        const rs = [row({ order: 0, year: 2024 }), row({ order: 1, lib: true, year: 0 }), row({ order: 2, lib: true, year: 2001 }), row({ order: 3, year: 0 }), row({ order: 4, lib: true, year: 2010 }), row({ order: 5, year: 2024 }), row({ order: 6, lib: true, year: 2010 })];
        expect(wvLfOrder(rs, wvLfParse(""), chips(), "mine", "paper")).to.deep.equal([4, 6, 2, 1, 0, 5, 3]);
    });

    it("filters then orders; the natural order is not sorted again; a bad sort is the natural order", () => {
        expect(wvLfOrder(rows, wvLfParse("2010"), chips(), "cited:desc", "paper")).to.deep.equal([3, 0]);
        expect(wvLfOrder(rows, wvLfParse(""), chips(), "year:desc", "year:desc")).to.deep.equal([0, 1, 2, 3]);
        expect(wvLfOrder(rows, wvLfParse(""), chips(), "nonsense", "paper")).to.deep.equal([0, 1, 2, 3]);
    });

    it("the steps yield between pieces of a long list and end with the same answer", () => {
        const many = Array.from({ length: 4500 }, (_, i) => row({ order: i, year: 1900 + (i % 100), hay: i % 2 ? "odd" : "even" }));
        const g = wvLfOrderSteps(many, wvLfParse("odd"), chips(), "year:asc", "paper");
        let yields = 0;
        let r = g.next();
        while (!r.done) { yields++; r = g.next(); }
        // 4500 rows: a yield at 2000 and 4000, then one before the sort.
        expect(yields).to.equal(2 + 1);
        expect(r.value).to.deep.equal(wvLfOrder(many, wvLfParse("odd"), chips(), "year:asc", "paper"));
        expect(r.value.length).to.equal(4500 / 2);
    });
    it("by how many papers of a set, by the paper's order, and the ties", () => {
        const by = (rs: WvLfRow[], sort: string, natural = "paper") => wvLfOrder(rs, wvLfParse(""), chips(), sort, natural);
        const set = [row({ order: 0, set: 1, year: 2010 }), row({ order: 1, set: 3, year: 2005 }), row({ order: 2, year: 2020 }), row({ order: 3, set: 3, year: 2015 })];
        expect(by(set, "set:desc")).to.deep.equal([3, 1, 0, 2]);
        expect(by(set, "set:asc")).to.deep.equal([2, 0, 3, 1]);
        expect(by([2, 0, 1].map((order) => row({ order })), "paper", "year:desc")).to.deep.equal([1, 2, 0]);
        // One author: the oldest first, whichever way the names go; no year last.
        const one = [2015, 2010, 0].map((year, order) => row({ order, year, first: "smith" }));
        for (const s of ["author:asc", "author:desc"]) expect(by(one, s), s).to.deep.equal([1, 0, 2]);
        // No year: the papers you have first, then the list's own order.
        expect(by([1, 1, 0].map((tie, order) => row({ order, tie })), "year:desc")).to.deep.equal([2, 0, 1]);
        // Nothing known of either: the list's own order, not the one the rows come in.
        for (const s of ["cited:desc", "relevance:desc"]) expect(by([row({ order: 1 }), row({ order: 0 })], s), s).to.deep.equal([1, 0]);
    });
});

describe("lib/list-filter -- wvLfChips()", () => {
    it("offers only chips that split the list; Since: the year nearest a third, rounded to five when that still splits", () => {
        const rows = [2024, 2023, 2021, 2019, 2015, 2012, 2008, 2001, 0].map((y, i) => row({ order: i, year: y, type: i < 5 ? "journalArticle" : i < 8 ? "book" : "thesis", pdf: i % 2 === 0, lib: i < 3 }));
        const c = wvLfChips(rows, true);
        expect(c.total).to.equal(9);
        expect(c.types).to.deep.equal([{ type: "journalArticle", count: 5 }, { type: "book", count: 3 }, { type: "thesis", count: 1 }]);
        // 9 / 3 = 3 rows: 2021 keeps three (2024, 2023, 2021); rounded down to 2020 it still keeps three, at most 2 x 9 / 3 = 6.
        expect(c.since).to.deep.equal({ year: 2020, count: 3 });
        expect(c.pdf).to.equal(5);
        expect([c.inLib, c.outLib]).to.deep.equal([3, 9 - 3]);
    });
    it("nothing to offer when every row is alike, or the list does not offer it", () => {
        const same = [1, 2, 3].map((i) => row({ order: i, year: 2000, type: "book", pdf: true, lib: true }));
        expect(wvLfChips(same, true)).to.deep.equal({ total: 3, types: [], since: null, pdf: -1, inLib: -1, outLib: -1 });
        const mixed = [row({ order: 0, pdf: true, lib: true }), row({ order: 1 })];
        expect([wvLfChips(mixed, false, false).pdf, wvLfChips(mixed, false).inLib]).to.deep.equal([-1, -1]);
        expect(wvLfChips([], true).since).to.equal(null);
    });
    it("no chip for nothing; the most common types first; Since only where it cuts", () => {
        const none = wvLfChips([row({ order: 0 }), row({ order: 1 })], true);
        expect([none.pdf, none.inLib, none.outLib]).to.deep.equal([-1, -1, -1]);
        const types = ["thesis", "book", "book", "webpage", "journalArticle", "journalArticle", "journalArticle"].map((type, order) => row({ order, type }));
        expect(wvLfChips(types, false).types).to.deep.equal([{ type: "journalArticle", count: 3 }, { type: "book", count: 2 }, { type: "thesis", count: 1 }]);
        const since = (...years: number[]) => wvLfChips(years.map((year, order) => row({ order, year })), false).since;
        expect(since(2024, 2019, 2018, 2013, 2009, 2007, 2003, 2001, 1998)).to.deep.equal({ year: 2015, count: 3 });
        expect(since(2024, 2023, 2022, 2021, 2021, 2020), "2020 would keep them all").to.deep.equal({ year: 2023, count: 2 });
        expect(since(2012, 0, 0), "one year only").to.equal(null);
    });
});

describe("lib/list-filter -- wvLfMarks()", () => {
    const rows: Array<[string, string[], Array<[number, number]>]> = [
        ["Drop impact on a drop", ["drop"], [[0, 4], [17, 21]]],
        // Accents and case ignored; the ranges are the original text's.
        ["Écoulement ÉCOULEMENT", ["ecoulement"], [[0, 10], [11, 21]]],
        // Overlapping words are joined.
        ["bubbles", ["bubb", "bles"], [[0, 7]]],
        // Touching words too.
        ["bubbles", ["bub", "bles"], [[0, 7]]],
        // ß folds to two letters: the range covers the one character.
        ["Straße", ["strasse"], [[0, 6]]],
        // A character outside the BMP keeps its two code units.
        ["a 𝒳 b", ["𝒳"], [[2, 4]]],
        ["nothing here", ["drop"], []],
        ["", ["drop"], []],
        ["drop", [], []],
        // Typed in another order than the text's: every one marked, in the text's order.
        ["Drop impact on viscous films", ["films", "drop"], [[0, 4], [23, 28]]],
        // A word that is not in this text (it is in the row's other line): the others are marked all the same.
        ["Drop impact on viscous films", ["splash", "drop"], [[0, 4]]],
    ];
    for (const [t, w, want] of rows) it(JSON.stringify(t) + " / " + w.join(","), () => expect(wvLfMarks(t, w)).to.deep.equal(want));
});

describe("lib/list-filter -- the filter by source", () => {
    it("a click's sources: any of them; a hidden one hides every row it gives, whatever else gives it", () => {
        const sel = (inc: string[], exc: string[]) => ({ inc, exc });
        const pass = (s: { inc: string[]; exc: string[] } | null) => [["pdf"], ["pdf", "openalex"], ["openalex"]].map((r) => wvLfSourcePass(s, r));
        expect(pass(null)).to.deep.equal([true, true, true]);
        expect(pass(sel(["pdf"], []))).to.deep.equal([true, true, false]);
        expect(pass(sel(["pdf", "openalex"], []))).to.deep.equal([true, true, true]);
        expect(pass(sel([], ["pdf"]))).to.deep.equal([false, false, true]);
        expect(pass(sel(["pdf"], ["openalex"]))).to.deep.equal([true, false, false]);
    });
});

describe("lib/list-filter -- the mark of a word that ends in an accent", () => {
    it("holds the accent when it is a character of its own", () => {
        expect(wvLfMarks("Re\u0301sume\u0301 of tests", ["resume"])).to.deep.equal([[0, 8]]);
        expect(wvLfMarks("R\u00e9sum\u00e9 of tests", ["resume"])).to.deep.equal([[0, 6]]);
    });
});
