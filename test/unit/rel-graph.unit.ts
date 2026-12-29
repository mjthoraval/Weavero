// Node-tier unit tests for src/lib/rel-graph.ts: views in both directions, walks,
// the cycle check and the order of a whole's parts (plan
// work/typed-relations-plan-phase01-2026-12-08.md §5.3, §11).
import { expect } from "chai";
import {
    WvTrEdge, WV_TR_DEPTH_CAP, wvTrViewAt, wvTrPathUp, wvTrAncestors, wvTrDescendants, wvTrWouldCycle,
    wvTrRoman, wvTrFirstPage, wvTrVolumeNumber, wvTrOrderParts,
} from "../../src/lib/rel-graph";

const part = (from: string, to: string): WvTrEdge => ({ type: "partOf", from, to });

describe("lib/rel-graph — views in both directions", () => {
    it("one stored partOf reads Part of at the part and Contains at the whole", () => {
        const e = [part("CH1", "BOOK")];
        expect(wvTrViewAt(e, "CH1").map((v) => [v.key, v.other, v.inverse])).to.deep.equal([["partOf", "BOOK", false]]);
        expect(wvTrViewAt(e, "BOOK").map((v) => [v.key, v.other, v.inverse])).to.deep.equal([["hasPart", "CH1", true]]);
        expect(wvTrViewAt(e, "OTHER")).to.deep.equal([]);
    });
    it("a symmetric type reads the same key from both ends", () => {
        const e: WvTrEdge[] = [{ type: "colleague", from: "p1", to: "p2" }];
        expect(wvTrViewAt(e, "p1")[0].key).to.equal("colleague");
        expect(wvTrViewAt(e, "p2")[0].key).to.equal("colleague");
        expect(wvTrViewAt(e, "p2")[0].inverse).to.equal(false);
    });
    it("an unknown type and an end related to itself give no view", () => {
        expect(wvTrViewAt([{ type: "cites", from: "A", to: "B" }], "A")).to.deep.equal([]);
        expect(wvTrViewAt([part("A", "A")], "A")).to.deep.equal([]);
    });
});

describe("lib/rel-graph — walks", () => {
    const chain = [part("SEC", "CH"), part("CH", "BOOK"), part("BOOK", "SERIES")];
    it("the path up goes part -> whole -> whole's whole", () => {
        expect(wvTrPathUp(chain, "partOf", "SEC")).to.deep.equal(["CH", "BOOK", "SERIES"]);
        expect(wvTrPathUp(chain, "partOf", "SERIES")).to.deep.equal([]);
    });
    it("walks down with depths, breadth first", () => {
        const e = [part("C1", "B"), part("C2", "B"), part("S1", "C1")];
        expect(wvTrDescendants(e, "partOf", "B")).to.deep.equal([{ id: "C1", depth: 1 }, { id: "C2", depth: 1 }, { id: "S1", depth: 2 }]);
        expect(wvTrAncestors(e, "partOf", "S1")).to.deep.equal([{ id: "C1", depth: 1 }, { id: "B", depth: 2 }]);
    });
    it("the depth cap (8) stops a long chain", () => {
        const e: WvTrEdge[] = [];
        for (let i = 0; i < 20; i++) e.push(part("N" + i, "N" + (i + 1)));
        expect(WV_TR_DEPTH_CAP).to.equal(8);
        expect(wvTrPathUp(e, "partOf", "N0")).to.have.length(8);
        expect(wvTrAncestors(e, "partOf", "N0")).to.have.length(8);
        expect(wvTrDescendants(e, "partOf", "N20", 3).map((x) => x.id)).to.deep.equal(["N19", "N18", "N17"]);
    });
    it("a cycle written by hand in the file ends every walk (visited set)", () => {
        const e = [part("A", "B"), part("B", "C"), part("C", "A")];
        expect(wvTrPathUp(e, "partOf", "A")).to.deep.equal(["B", "C"]);
        expect(wvTrAncestors(e, "partOf", "A").map((x) => x.id)).to.deep.equal(["B", "C"]);
        expect(wvTrDescendants(e, "partOf", "A").map((x) => x.id)).to.deep.equal(["C", "B"]);
    });
    it("a walk follows its own type only", () => {
        const e: WvTrEdge[] = [part("CH", "BOOK"), { type: "related", from: "BOOK", to: "X" }];
        expect(wvTrPathUp(e, "partOf", "CH")).to.deep.equal(["BOOK"]);
    });
});

describe("lib/rel-graph — the cycle check", () => {
    it("A⊂B⊂C, then C⊂A is refused", () => {
        const e = [part("A", "B"), part("B", "C")];
        expect(wvTrWouldCycle(e, "partOf", "C", "A")).to.equal(true);
        expect(wvTrWouldCycle(e, "partOf", "C", "B")).to.equal(true);
        expect(wvTrWouldCycle(e, "partOf", "D", "A")).to.equal(false);
        expect(wvTrWouldCycle(e, "partOf", "A", "C")).to.equal(false); // a shortcut, not a cycle
    });
    it("an end part of itself is refused", () => {
        expect(wvTrWouldCycle([], "partOf", "A", "A")).to.equal(true);
    });
    it("the check follows every branch, beyond the depth cap", () => {
        const e: WvTrEdge[] = [part("A", "X"), part("A", "B")];
        for (let i = 0; i < 12; i++) e.push(part(i ? "B" + i : "B", "B" + (i + 1)));
        expect(wvTrWouldCycle(e, "partOf", "B12", "A")).to.equal(true);
    });
    it("a type that is not hierarchical never cycles", () => {
        const e: WvTrEdge[] = [{ type: "colleague", from: "p1", to: "p2" }];
        expect(wvTrWouldCycle(e, "colleague", "p2", "p1")).to.equal(false);
    });
    it("advisorOf cycles are refused too (a lineage is a tree)", () => {
        const e: WvTrEdge[] = [{ type: "advisorOf", from: "p1", to: "p2" }];
        expect(wvTrWouldCycle(e, "advisorOf", "p2", "p1")).to.equal(true);
    });
    it("parts of one type only; a cycle already in the file ends the check", () => {
        const e: WvTrEdge[] = [part("CH", "BOOK"), { type: "related", from: "X", to: "BOOK" }];
        expect(wvTrDescendants(e, "partOf", "BOOK").map((x) => x.id)).to.deep.equal(["CH"]);
        expect(wvTrWouldCycle([part("A", "B"), part("B", "A")], "partOf", "D", "A")).to.equal(false);
    });
});

describe("lib/rel-graph — the order of a whole's parts", () => {
    it("reads the first page: digits, Roman front matter, a letter prefix", () => {
        expect(wvTrFirstPage("123-145")).to.deep.equal({ roman: false, n: 123 });
        expect(wvTrFirstPage("123–145")).to.deep.equal({ roman: false, n: 123 });
        expect(wvTrFirstPage("xii-xx")).to.deep.equal({ roman: true, n: 12 });
        expect(wvTrFirstPage("e123")).to.deep.equal({ roman: false, n: 123 });
        expect(wvTrFirstPage("S12, S15")).to.deep.equal({ roman: false, n: 12 });
        expect(wvTrFirstPage("")).to.equal(null);
        expect(wvTrFirstPage("n/a")).to.equal(null);
        expect(wvTrRoman("MCMXCIV")).to.equal(1994);
        expect(wvTrRoman("iiii")).to.be.NaN;
        expect(wvTrVolumeNumber("II")).to.equal(2);
        expect(wvTrVolumeNumber("vol. 3")).to.equal(3);
        expect(wvTrVolumeNumber("")).to.be.NaN;
    });
    it("orders by page: front matter, then 1-20 < 21-40 < 100; no page last", () => {
        const parts = [
            { id: "c", pages: "21-40" }, { id: "none" }, { id: "big", pages: "100-120" },
            { id: "a", pages: "1-20" }, { id: "pref", pages: "xii-xx" },
        ];
        expect(wvTrOrderParts(parts).map((p) => p.id)).to.deep.equal(["pref", "a", "c", "big", "none"]);
    });
    it("volume comes before the page (MJT 2026-12-08: volume, first page, date, title, id)", () => {
        // A two-volume book: volume 2's first chapter starts at p. 1, before
        // volume 1's later chapters by page alone.
        const parts = [
            { id: "v2p1", volume: "2", pages: "1-30" }, { id: "v1p50", volume: "1", pages: "50-80" },
            { id: "v1p1", volume: "1", pages: "1-49" }, { id: "v1front", volume: "1", pages: "ix-xii" },
            { id: "nov", pages: "5-9" }, { id: "v2nopage", volume: "II" },
        ];
        expect(wvTrOrderParts(parts).map((p) => p.id)).to.deep.equal(["v1front", "v1p1", "v1p50", "v2p1", "v2nopage", "nov"]);
    });
    it("same or no page: then volume (numeric), then date, then title, then id", () => {
        const parts = [
            { id: "v10", volume: "10" }, { id: "v2", volume: "2" }, { id: "novol" },
        ];
        expect(wvTrOrderParts(parts).map((p) => p.id)).to.deep.equal(["v2", "v10", "novol"]);
        const dated = [
            { id: "d2020", date: "2020-00-00 2020" }, { id: "nodate" }, { id: "d2019", date: "2019-05-00 2019 May" },
        ];
        expect(wvTrOrderParts(dated).map((p) => p.id)).to.deep.equal(["d2019", "d2020", "nodate"]);
        const titled = [{ id: "2", title: "Beta" }, { id: "1", title: "Alpha" }, { id: "0", title: "Alpha" }];
        expect(wvTrOrderParts(titled).map((p) => p.id)).to.deep.equal(["0", "1", "2"]);
    });
    it("titles go through the collation handed in", () => {
        const parts = [{ id: "1", title: "Été" }, { id: "2", title: "Etude" }, { id: "3", title: "Zèbre" }];
        const fr = new Intl.Collator("fr").compare;
        expect(wvTrOrderParts(parts, fr).map((p) => p.id)).to.deep.equal(["1", "2", "3"]);
        expect(wvTrOrderParts(parts).map((p) => p.id)).to.deep.equal(["2", "3", "1"]); // code-unit order
    });
    it("returns a new array and leaves the input as it was", () => {
        const parts = [{ id: "b", pages: "5" }, { id: "a", pages: "1" }];
        const out = wvTrOrderParts(parts);
        expect(out).to.not.equal(parts);
        expect(parts.map((p) => p.id)).to.deep.equal(["b", "a"]);
    });
    it("each key decides against the ids and the order given", () => {
        const ids = (...parts: Array<{ id: string; pages?: string; date?: string; title?: string }>) => wvTrOrderParts(parts).map((p) => p.id);
        expect(ids({ id: "a" }, { id: "b", pages: "5" }), "page").to.deep.equal(["b", "a"]);
        expect(ids({ id: "b", pages: "5-9" }, { id: "a", pages: "5" }), "same page").to.deep.equal(["a", "b"]);
        expect(ids({ id: "a", date: "2021-03-00 2021 March" }, { id: "b", date: "2019-00-00 2019" }), "date").to.deep.equal(["b", "a"]);
        expect(ids({ id: "b", date: "2019-00-00 2019" }, { id: "a", date: "2021-03-00 2021 March" }), "date, given in order").to.deep.equal(["b", "a"]);
        expect(ids({ id: "2", title: "Alpha" }, { id: "1", title: "Beta" }), "title").to.deep.equal(["2", "1"]);
        expect(ids({ id: "a" }, { id: "b" }), "id").to.deep.equal(["a", "b"]);
    });
});

describe("lib/rel-graph -- a volume in Roman numerals after its word", () => {
    it("\"Vol. II\" is 2", () => {
        for (const [v, n] of [["Vol. II", 2], ["vol II", 2], ["Volume IV", 4], ["Band II", 2], ["Tome XII", 12], ["vol. 3", 3], ["II", 2]] as Array<[string, number]>) expect(wvTrVolumeNumber(v), v).to.equal(n);
        expect(wvTrVolumeNumber("Series C")).to.deep.equal(NaN);
    });
});

describe("lib/rel-graph -- pages printed with their volume", () => {
    it("\"II-1013\u2013II-1016\" starts at 1013; front matter stays front matter", () => {
        for (const p of ["II-1013\u2013II-1016", "II-1013-II-1016", "ii-1013 - ii-1016", "II-1013--II-1016"]) expect(wvTrFirstPage(p), p).to.deep.equal({ roman: false, n: 1013 });
        for (const [p, n] of [["i-12", 1], ["xii-xx", 12], ["II-1013\u2013III-2", 2]] as Array<[string, number]>) expect(wvTrFirstPage(p), p).to.deep.equal({ roman: true, n });
    });

    it("an appendix's pages come after the body, by letter then page; I, V and X stay numerals (12271924-1 M2)", () => {
        const of = (rows: Array<[string, string]>) => wvTrOrderParts(rows.map(([id, pages]) => ({ id, pages }))).map((p) => p.id);
        expect(of([["C", "C-1"], ["A2", "A-9"], ["two", "21-40"], ["none", ""], ["A", "A-1"], ["one", "1-20"], ["front", "xii-xx"], ["D", "D-3\u2013D-15"]]))
            .to.deep.equal(["front", "one", "two", "A", "A2", "C", "D", "none"]);
        expect(wvTrFirstPage("C-3\u2013C-15")).to.deep.equal({ roman: false, n: 3, appendix: "C" });
        expect(wvTrFirstPage("x-12")).to.deep.equal({ roman: true, n: 10 });
        expect(wvTrFirstPage("V-3\u2013V-9")).to.deep.equal({ roman: false, n: 3 });
    });
});
