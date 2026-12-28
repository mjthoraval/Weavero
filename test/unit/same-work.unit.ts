// lib/same-work.ts (citedworks142): what keeps two items apart, and the union that asks it of
// every two items of the groups it joins; and Cited by's rows with it (lib/ref-citedby.ts). Invented items.
import { expect } from "chai";
import { wvRefCompact, wvRefIndexNew, wvRefIndexPut, wvRefMatch } from "../../src/lib/ref-match";
import { wvCbIndexNew, wvCbPut, wvCbWorks } from "../../src/lib/ref-citedby";
import type { WvCbWorkItem } from "../../src/lib/ref-citedby";
import { wvSwApart, wvSwUnion, wvSwTwoScripts } from "../../src/lib/same-work";

type Row = [string, string, string, number, string[]?];
const of = (id: number, [type, first, title, year, dois]: Row): WvCbWorkItem => ({ id, lib: 1, title, ct: wvRefCompact(title), dois: dois || [], first, year: String(year), type });
const B = "10.9999/book", BOOK: Row = ["book", "orme", "Handbook of invented drops", 2014, [B]];
const apart = (a: Row, b: Row, versions?: boolean) => { const x = wvSwApart(of(1, a), of(2, b), versions); expect(wvSwApart(of(2, b), of(1, a), versions), "either way").to.equal(x); return x; };
/** Cited by's rows when every item's PDF cites item 99. */
const rows = (...list: Row[]) => {
    const items = new Map(list.map((r, i) => [i + 1, of(i + 1, r)])), ix = wvCbIndexNew();
    for (const id of items.keys()) wvCbPut(ix, 100 + id, { s: "ft:1:1", src: "ft", p: id, l: 1, g: 1, c: [[0, 99]] });
    return wvCbWorks(ix, 99, (id) => items.get(id), 1, 1).map((w) => w.ids.slice().sort((a, b) => a - b).join("+")).sort();
};

describe("lib/same-work -- two items surely two works", () => {
    it("a book and a part of it, DOI or not, of one title or not", () => {
        for (const t of ["bookSection", "conferencePaper", "encyclopediaArticle", "dictionaryEntry"]) {
            expect(apart(BOOK, [t, "orme", "Handbook of invented drops", 2014, [B]]), t).to.equal(true);
            expect(apart(BOOK, [t, "orme", "Handbook of invented drops", 2014]), t).to.equal(true);
        }
        expect(apart(BOOK, ["book", "orme", "Handbook of invented drops", 2014])).to.equal(false);
    });
    it("two DOIs; a preprint and its article only where versions are asked for", () => {
        const T = "Spreading of thin oil films", J: Row = ["journalArticle", "cole", T, 2010, ["10.9999/c1"]], P: Row = ["preprint", "cole", T, 2010, ["10.48550/arxiv.1001.00001"]];
        expect(apart(J, ["journalArticle", "cole", T, 2010, ["10.9999/c2"]], true)).to.equal(true);
        expect(apart(J, P)).to.equal(true);
        expect(apart(J, P, true)).to.equal(false);
        expect(apart(J, ["preprint", "cole", T, 2010])).to.equal(false);
    });
    it("two titles that clearly differ; not a reworded one, one cut, none, or one in another script", () => {
        const A: Row = ["journalArticle", "abel", "Ripples on a cold pond surface", 2001, ["10.9999/a"]], w = (t: string): Row => ["journalArticle", "abel", t, 2001, ["10.9999/a"]];
        expect(apart(A, ["journalArticle", "abel", "Freezing of drops under vacuum", 2002, ["10.9999/a"]])).to.equal(true);
        for (const t of ["Ripples on cold ponds, accepted version", "Ripples on a cold pond", "", "\u51b7\u6c60\u5858\u8868\u9762\u7684\u6ce2\u7eb9\u5b9e\u9a8c"]) expect(apart(A, w(t)), t).to.equal(false);
    });
    it("no third item chains two that are apart", () => {
        const items = new Map([[1, of(1, ["journalArticle", "kahn", "Bubbles in a gap between plates", 2011, ["10.9999/k1"]])], [2, of(2, ["journalArticle", "kahn", "Bubbles in a gap between plates", 2011])],
            [3, of(3, ["journalArticle", "kahn", "Bubbles in a gap between plates", 2011, ["10.9999/k2"]])]]);
        const u = wvSwUnion((id) => items.get(id) as WvCbWorkItem);
        expect([u.join(2, 1), u.join(2, 3), u.join(3, 3), u.find(2)]).to.deep.equal([true, false, true, 1]);
    });
    it("one DOI, another year: a subtitle more, a title reworded, or none, is still one work", () => {
        const A: Row = ["journalArticle", "abel", "Ripples on a cold pond surface", 2001, ["10.9999/a"]];
        for (const t of ["Ripples on a cold pond surface: an invented review of forty winters of measurements", "Ripples on cold pond surfaces", ""])
            expect(apart(A, ["journalArticle", "abel", t, 2002, ["10.9999/a"]]), t).to.equal(false);
    });
    it("a preprint and an article of one short title are not taken for versions", () => {
        expect(apart(["journalArticle", "cole", "Drops", 2010, ["10.9999/c1"]], ["preprint", "cole", "Drops", 2010, ["10.48550/arxiv.1001.00001"]], true)).to.equal(true);
    });
    it("two scripts: the titles too, not the authors' names alone", () => {
        const a = of(1, ["journalArticle", "\u594e\u827e\u8fbe", "Drops striking a thin plate", 2015]), b = of(2, ["journalArticle", "kui", "Drops striking thin plates", 2015]);
        expect(wvSwTwoScripts(a, b)).to.equal(false);
    });
    it("the smaller id is the root, whichever is named first", () => {
        const u = wvSwUnion((id) => of(id, ["journalArticle", "kahn", "Bubbles in a gap between plates", 2011]));
        expect([u.join(1, 2), u.find(2), u.find(1)]).to.deep.equal([true, 1, 1]);
    });
});

describe("lib/same-work -- one paper under two titles (citedworks142-bilingual)", () => {
    const D = ["10.9999/m"], FR = "Impact d'une goutte sur un film mince", EN = "Spreading of splashing sheets over shallow pools";
    const p = (title: string, first = "morel", year = 2003, type = "journalArticle", dois = D): Row => [type, first, title, year, dois];
    it("one DOI, one first author, one year: one work, one row, whatever the titles", () => {
        expect(apart(p(FR), p(EN))).to.equal(false);
        expect(rows(p(FR), p(EN))).to.deep.equal(["1+2"]);
    });
    it("another first author or year, or one of them unknown: two works", () => {
        for (const o of [p(EN, "petit"), p(EN, "morel", 2004), p(EN, "")]) expect(apart(p(FR), o), o.join()).to.equal(true);
        expect(wvSwApart(of(1, p(FR)), { ...of(2, p(EN)), year: "" })).to.equal(true);
        expect(wvSwApart({ ...of(1, p(FR)), year: "" }, { ...of(2, p(EN)), year: "" })).to.equal(true);
    });
    it("a book and its chapter, and two chapters given the book's DOI, stay apart", () => {
        expect(apart(p(FR, "morel", 2003, "book"), p(EN, "morel", 2003, "bookSection"))).to.equal(true);
        expect(apart(p(FR, "morel", 2003, "bookSection"), p(EN, "morel", 2003, "bookSection"))).to.equal(true);
    });
    it("the price: a DOI pasted on another paper of the same author and year joins the two", () => {
        expect(rows(p("Frost on a copper window"), p("Marbles sinking through honey"))).to.deep.equal(["1+2"]);
    });
    it("no common DOI of their own: the titles still tell", () => {
        expect(apart(p(FR), p(EN, "morel", 2003, "journalArticle", []))).to.equal(true);
    });
    it("the matcher: a reference with the DOI names both copies", () => {
        const ix = wvRefIndexNew();
        [FR, EN].forEach((title, i) => wvRefIndexPut(ix, { id: i + 1, lib: 1, title, DOI: D[0], first: "Morel", date: "2003", itemType: "journalArticle", pdf: true }));
        const m = wvRefMatch(ix, "Morel, A. (2003). " + EN + ". Annals of Invented Drops 3, 1-9. doi:" + D[0]);
        expect(m && m.ids.slice().sort()).to.deep.equal([1, 2]);
    });
});

describe("lib/ref-citedby -- one row per citing work (citedworks142)", () => {
    it("a book and its chapters are rows of their own, whatever DOI the chapters carry; a chapter's copies one row", () => {
        const c = (t: string, dois?: string[]): Row => ["bookSection", "orme", t, 2014, dois];
        expect(rows(BOOK, c("Rims and their fingers", [B]), c("Pools of cold liquid", [B]), c("Rims and their fingers", [B]))).to.deep.equal(["1", "2+4", "3"]);
        expect(rows(BOOK, c("Rims and their fingers", [B + ".1", B]), c("Pools of cold liquid", [B + ".2", B]))).to.deep.equal(["1", "2", "3"]);
    });
    it("a DOI pasted on another paper joins nothing; copies and one DOI's reworded title still do", () => {
        const D = ["10.9999/f"];
        expect(rows(["journalArticle", "tansley", "Frost on a copper window", 2010, D], ["journalArticle", "tansley", "Marbles sinking through honey", 2012, D], ["journalArticle", "tansley", "Frost on copper windows", 2010, D]))
            .to.deep.equal(["1+3", "2"]);
    });
    it("a preprint and its article as before: one row when one of them has no DOI, two under two DOIs", () => {
        const T = "Spreading of thin oil films", J: Row = ["journalArticle", "cole", T, 2010, ["10.9999/c1"]];
        expect(rows(J, ["preprint", "cole", T, 2010])).to.deep.equal(["1+2"]);
        expect(rows(J, ["preprint", "cole", T, 2010, ["10.48550/arxiv.1001.00001"]])).to.deep.equal(["1", "2"]);
    });
    it("one title, another first author or year: two rows; one of them unknown: one; a short title names no copy", () => {
        const T = "Introduction to the special issue", j = (first: string, year: number | string, t = T): Row => ["journalArticle", first, t, year as number];
        expect(rows(j("quill", 2012), j("tansley", 2012))).to.deep.equal(["1", "2"]);
        expect(rows(j("quill", 2012), j("quill", 2015))).to.deep.equal(["1", "2"]);
        expect(rows(j("", 2012), j("tansley", 2012))).to.deep.equal(["1+2"]);
        expect(rows(j("quill", ""), j("quill", 2015))).to.deep.equal(["1+2"]);
        expect(rows(j("quill", 2012), j("tansley", 2012), j("tansley", 2012)), "a copy of the second").to.deep.equal(["1", "2+3"]);
        expect(rows(j("quill", 2012, "Preface"), j("quill", 2012, "Preface"))).to.deep.equal(["1", "2"]);
    });
});

describe("lib/same-work -- items that share a DOI and have others (citedworks142, second round)", () => {
    const J = "10.9999/journal", P1 = "10.48550/arxiv.1001.00001", P2 = "10.26434/chemrxiv-1", T = "Frost on a copper window";
    it("two copies of a paper, each with the DOI of another preprint, are one work", () => {
        const a: Row = ["journalArticle", "tansley", T, 2010, [J, P1]], b: Row = ["journalArticle", "tansley", T, 2010, [J, P2]];
        expect(apart(a, b)).to.equal(false);
        expect(rows(a, b)).to.deep.equal(["1+2"]);
        expect(rows(a, b, ["journalArticle", "tansley", T, 2010, [J]])).to.deep.equal(["1+2+3"]);
    });
    it("two chapters with the book's DOI beside their own are two, their titles alike or not", () => {
        const c = (n: string, d: string): Row => ["bookSection", "orme", "Rims and their fingers, part " + n, 2014, [B, d]];
        expect(apart(c("one", "10.9999/ch1"), c("two", "10.9999/ch2"))).to.equal(true);
        expect(rows(BOOK, c("one", "10.9999/ch1"), c("two", "10.9999/ch2"))).to.deep.equal(["1", "2", "3"]);
    });
    it("an article, a copy with its preprint's DOI too, and the preprint: one row, in any order", () => {
        const a: Row = ["journalArticle", "tansley", T, 2010, [J]], b: Row = ["journalArticle", "tansley", T, 2010, [J, P1]], c: Row = ["preprint", "tansley", T, 2010, [P1]];
        for (const l of [[a, b, c], [a, c, b], [b, a, c], [b, c, a], [c, a, b], [c, b, a]]) expect(rows(...l)).to.deep.equal(["1+2+3"]);
    });
});

describe("lib/ref-match -- two works under one DOI: the reference names the one it writes (citedworks142)", () => {
    const D = "10.9999/shared";
    /** The items a reference is matched to, whatever the order of the library. */
    const named = (list: Row[], entry: string) => {
        const got = [list.map((_r, i) => i + 1), list.map((_r, i) => i + 1).reverse()].map((order) => {
            const ix = wvRefIndexNew();
            for (const id of order) { const [itemType, first, title, year, dois] = list[id - 1]; wvRefIndexPut(ix, { id, lib: 1, itemType, title, first, date: String(year), DOI: (dois || [])[0] || "", pdf: true }); }
            const m = wvRefMatch(ix, entry, { ids: [], dois: [], cts: [] });
            return m ? m.ids.slice().sort((a, b) => a - b).join("+") + (m.ambiguous ? " or another" : "") : "";
        });
        expect(got[1], "the other order").to.equal(got[0]);
        return got[0];
    };
    it("a book and its chapter by one author, the chapter carrying the book's DOI", () => {
        const list: Row[] = [BOOK, ["bookSection", "orme", "Rims and their fingers", 2014, [B]]];
        for (const doi of ["", " doi:" + B]) {
            expect(named(list, "Orme, A. (2014). Rims and their fingers. In Handbook of invented drops, Nowhere Press." + doi), "chapter" + doi).to.equal("2");
            expect(named(list, "Orme, A. (2014). Handbook of invented drops. Nowhere Press." + doi), "book" + doi).to.equal("1");
        }
    });
    it("a chapter whose title is in its book's: the reference to the book stays the book's", () => {
        for (const [book, part] of [["Introduction to Fluid Mechanics", "Introduction"], ["Collected appendices of invented tables", "Appendices"], ["A foreword to small forewords", "A foreword"], ["Handbook of invented drops", "Foreword"], ["Handbook of invented drops", "Preface"]]) {
            const list: Row[] = [["book", "orme", book, 2014, [B]], ["bookSection", "orme", part, 2014, [B]]];
            for (const doi of ["", " doi:" + B]) {
                expect(named(list, "Orme, A. (2014). " + book + ". Nowhere Press." + doi), "book " + book + doi).to.equal("1");
                expect(named(list, "Orme, A. (2014). " + part + ". In " + book + ", Nowhere Press." + doi), "chapter of " + book + doi).to.equal("2");
            }
        }
    });
    it("a DOI pasted on another paper of the same author", () => {
        const list: Row[] = [["journalArticle", "tansley", "Frost on a copper window", 2010, [D]], ["journalArticle", "tansley", "Marbles sinking through honey", 2012, [D]]];
        for (const doi of ["", " doi:" + D]) {
            expect(named(list, "Tansley, A. (2010). Frost on a copper window. Journal of Nowhere 7, 5-9." + doi), doi).to.equal("1");
            expect(named(list, "Tansley, A. (2012). Marbles sinking through honey. Journal of Nowhere 9, 1-8." + doi), doi).to.equal("2");
        }
    });
    it("one paper filed in an Asian script and in English, its author's name too: one work under its DOI", () => {
        const zh = "\u6db2\u6ef4\u649e\u51fb\u8584\u677f\u7684\u5b9e\u9a8c\u7814\u7a76\u4e0e\u5206\u6790", en = "Drops striking a thin plate in still air", ZH = "\u594e\u827e\u8fbe";
        const pair = (y1: number | string, y2: number | string, t1 = "journalArticle", t2 = t1): Row[] => [[t1, ZH, zh, y1 as number, [D]], [t2, "Kui", en, y2 as number, [D]]];
        const EN = "Kui, A. (2015). " + en + ". Journal of Nowhere 7, 5-9. doi:" + D, CN = ZH + ". " + zh + "[J]. \u865a\u6784\u5b66\u62a5, 2015, 7: 5-9. doi:" + D;
        for (const [y1, y2] of [[2015, 2015], ["", 2015], [2015, ""]]) for (const e of [EN, CN]) expect(named(pair(y1, y2), e), y1 + "/" + y2 + " " + e).to.equal("1+2");
        // As before: another year, a book and its chapter, two chapters given the book's DOI.
        expect(named(pair(2009, 2015), CN), "another year").to.equal("1");
        expect(named(pair(2015, 2015, "book", "bookSection"), EN), "a chapter").to.equal("2");
        expect(named(pair(2015, 2015, "bookSection"), EN), "two chapters").to.equal("2");
        // Only the titles in two scripts, the authors two people of one script.
        expect(named([["journalArticle", "Tansley", zh, 2015, [D]], ["journalArticle", "Kui", en, 2015, [D]]], EN), "another author").to.equal("2");
    });
    it("the copy whose title the reference writes comes first, whatever the order of the library", () => {
        const zh = "\u6db2\u6ef4\u649e\u51fb\u8584\u677f\u7684\u5b9e\u9a8c\u7814\u7a76\u4e0e\u5206\u6790", en = "Drops striking a thin plate in still air", fr = "Gouttes sur une plaque mince dans un air calme", ZH = "\u594e\u827e\u8fbe";
        for (const [other, by] of [[zh, ZH], [fr, "Kui"]]) for (const order of [[0, 1], [1, 0]]) {
            const ix = wvRefIndexNew(), l = [{ id: 1, title: other, first: by }, { id: 2, title: en, first: "Kui" }];
            for (const k of order) wvRefIndexPut(ix, { ...l[k], lib: 1, itemType: "journalArticle", date: "2015", DOI: D, pdf: true });
            for (const [t, f, ids] of [[en, "Kui, A.", [2, 1]], [other, by, [1, 2]]] as [string, string, number[]][]) {
                const m = wvRefMatch(ix, f + " (2015). " + t + ". Journal of Nowhere 7, 5-9. doi:" + D, { ids: [], dois: [], cts: [] });
                expect(m && m.ids, t + " " + order.join()).to.deep.equal(ids);
            }
        }
    });
    it("copies stay copies: a title reworded or in another script, a preprint retitled", () => {
        const T = "Frost on a copper window", e = "Tansley, A. (2010). " + T + ". Journal of Nowhere 7, 5-9. doi:";
        expect(named([["journalArticle", "tansley", T, 2010, [D]], ["journalArticle", "tansley", "Frost on copper windows, accepted version", 2010, [D]]], e + D)).to.equal("1+2");
        expect(named([["journalArticle", "tansley", T, 2010, [D]], ["journalArticle", "tansley", "\u94dc\u7a97\u4e0a\u7684\u971c\u51bb\u7ed3\u8fc7\u7a0b\u7814\u7a76", 2010, [D]]], e + D)).to.equal("1+2");
        const AX = "10.48550/arxiv.1001.00001";
        expect(named([["preprint", "tansley", T, 2010, [AX]], ["preprint", "tansley", "How ice grows from vapour", 2010, [AX]]], e + AX)).to.equal("1+2");
    });
});
