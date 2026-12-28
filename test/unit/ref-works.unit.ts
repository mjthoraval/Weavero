// Node-tier unit tests for the works a reference's candidates are (src/lib/ref-match.ts
// wvRefWorkGroups and the fold of wvRefMatch's `ambiguous`, 1.4.0-reflib140). MJT
// 2026-12-21: "Why 3 items are matching when I can find only 1 in my library?" -- the
// reference card offered one paper, held in My Library and twice in a test group, as three
// works to choose from. Copies of one work are one candidate; the card asks only between
// DIFFERENT works.
import { expect } from "chai";
import { wvRefIndexNew, wvRefIndexPut, wvRefMatch, wvRefWorkGroups, wvRefCopiesOfItem } from "../../src/lib/ref-match";
import type { WvRefItem, WvRefIndex } from "../../src/lib/ref-match";

function indexOf(items: WvRefItem[]): WvRefIndex {
    const ix = wvRefIndexNew();
    for (const it of items) wvRefIndexPut(ix, it);
    return ix;
}

const MY = 1, GROUP = 7;
const ENTRY = "Schroll RD, Josserand C, Zaleski S, Zhang WW. 2010. Impact of a viscous liquid drop. Phys. Rev. Lett. 104:034504";
const DOI = "10.1103/PhysRevLett.104.034504";
/** The paper as My Library holds it (added 2010): title case, the issue. */
const MINE: WvRefItem = { id: 6740, lib: MY, title: "Impact of a Viscous Liquid Drop", first: "Schroll", date: "2010-01-22", volume: "104", issue: "3", pages: "034504", publicationTitle: "Physical Review Letters", itemType: "journalArticle", DOI };
/** The same paper twice in a group, sentence case, no issue. */
const G1: WvRefItem = { id: 68050, lib: GROUP, title: "Impact of a viscous liquid drop", first: "Schroll", date: "2010", volume: "104", pages: "034504", publicationTitle: "Phys. Rev. Lett.", itemType: "journalArticle", DOI };
const G2: WvRefItem = { ...G1, id: 68051 };

const sorted = (a: number[]) => a.slice().sort((x, y) => x - y);

describe("lib/ref-match -- one work in several libraries (reflib140)", () => {
    it("the reported case: 3 items, 1 work -- one group, no choice", () => {
        const ix = indexOf([MINE, G1, G2]);
        expect(wvRefWorkGroups(ix, [6740, 68050, 68051])).to.deep.equal([[6740, 68050, 68051]]);
        const m = wvRefMatch(ix, ENTRY)!;
        expect(m).to.not.equal(null);
        expect(m.ambiguous).to.equal(undefined);
        expect(sorted(m.ids)).to.deep.equal([6740, 68050, 68051]);
    });

    it("the copies hold although the libraries write the first author and the year their own ways", () => {
        // The creator typed in one field ("Schroll RD"), the group's date its online one with
        // the original date of the journal issue.
        const a: WvRefItem = { ...MINE, DOI: "", first: "Schroll RD" };
        const b: WvRefItem = { ...G1, DOI: "", first: "Schroll", date: "2009-12-30", extra: "Original Date: 2010" };
        const c: WvRefItem = { ...G2, DOI: "", first: "Robert D. Schroll" };
        const ix = indexOf([a, b, c]);
        expect(wvRefWorkGroups(ix, [6740, 68050, 68051])).to.deep.equal([[6740, 68050, 68051]]);
        // "Schroll RD" and "Robert D. Schroll" meet through "Schroll": the copies of that one are
        // all three, and the groups (above) and the match (below) follow the chain.
        expect(sorted(wvRefCopiesOfItem(ix, 68050))).to.deep.equal([6740, 68050, 68051]);
        const m = wvRefMatch(ix, ENTRY)!;
        expect(m.ambiguous).to.equal(undefined);
        expect(sorted(m.ids)).to.deep.equal([6740, 68050, 68051]);
    });

    it("two DIFFERENT works keep the choice, each work named once", () => {
        // One title, two DOIs (a conference paper and its journal version, one year, one first
        // author): the entry's text fits both equally. Each has a copy in the group.
        const t = "Bubble entrapment under an impacting drop on a liquid pool";
        const w1: WvRefItem = { id: 10, lib: MY, title: t, first: "Thoranel", date: "2012", DOI: "10.1000/conf.2012.1", itemType: "conferencePaper" };
        const w1g: WvRefItem = { ...w1, id: 11, lib: GROUP };
        const w2: WvRefItem = { id: 20, lib: MY, title: t, first: "Thoranel", date: "2012", DOI: "10.1000/jour.2012.2", itemType: "journalArticle" };
        const w2g: WvRefItem = { ...w2, id: 21, lib: GROUP };
        const ix = indexOf([w1, w1g, w2, w2g]);
        expect(wvRefWorkGroups(ix, [10, 11, 20, 21])).to.deep.equal([[10, 11], [20, 21]]);
        const m = wvRefMatch(ix, "Thoranel MJ, 2012. " + t + ".")!;
        expect(m.ambiguous, "still a choice").to.have.length(2);
        // One item of each work; the first work's copies in `ids`, none of the other's.
        const [a, b] = m.ambiguous!;
        expect([a, b].map((id) => (id < 20 ? 1 : 2)).sort()).to.deep.equal([1, 2]);
        expect(m.ids.every((id) => (id < 20) === (m.ids[0] < 20))).to.equal(true);
    });

    it("without a DOI: same title, year and first author is one work; another year is another", () => {
        const t = "Drop impact on a solid surface";
        const a: WvRefItem = { id: 1, lib: MY, title: t, first: "Josserand", date: "2016" };
        const b: WvRefItem = { id: 2, lib: GROUP, title: t.toUpperCase(), first: "Josserand", date: "2016-01-03" };
        const c: WvRefItem = { id: 3, lib: GROUP, title: t, first: "Josserand", date: "2006" };
        const d: WvRefItem = { id: 4, lib: MY, title: t, first: "Thoroddsen", date: "2016" };
        const ix = indexOf([a, b, c, d]);
        expect(wvRefWorkGroups(ix, [1, 2, 3, 4])).to.deep.equal([[1, 2], [3], [4]]);
    });

    it("duplicates in one library count once with the other libraries' copies", () => {
        const dup: WvRefItem = { ...MINE, id: 6741 };
        const ix = indexOf([MINE, dup, G1]);
        expect(wvRefWorkGroups(ix, [68050, 6740, 6741])).to.deep.equal([[68050, 6740, 6741]]);
        const m = wvRefMatch(ix, ENTRY)!;
        expect(m.ambiguous).to.equal(undefined);
        expect(sorted(m.ids)).to.deep.equal([6740, 6741, 68050]);
    });

    it("a book and a chapter given the book's DOI stay two works", () => {
        const book: WvRefItem = { id: 30, lib: MY, title: "Fluid Mechanics of Planetary Interiors", first: "Smith", date: "2010", DOI: "10.1000/book.1", itemType: "book" };
        const ch: WvRefItem = { id: 31, lib: MY, title: "Convection in the outer core", first: "Jones", date: "2010", DOI: "10.1000/book.1", itemType: "bookSection" };
        const ix = indexOf([book, ch]);
        expect(wvRefWorkGroups(ix, [30, 31])).to.deep.equal([[30], [31]]);
        // The match the DOI gives stays a choice between the two (refs-match.spec.js "two works,
        // one DOI"; the first cut's fold took the chapter in as a copy, Z11 picks 2026-12-21).
        const m = wvRefMatch(ix, "Reader, R. 2010 Handbook. doi:10.1000/book.1")!;
        expect(m, "the DOI names them").to.not.equal(null);
        expect(m.how).to.equal("doi");
        expect(m.ambiguous, JSON.stringify(m)).to.have.members([30, 31]);
        expect(m.ids, "the other work is no copy").to.have.length(1);
    });

    it("a chapter matched by its title is not shown as the book whose DOI it carries, nor is a choice of it (refrev141)", () => {
        const book: WvRefItem = { id: 30, lib: MY, title: "Fluid Mechanics of Planetary Interiors", first: "Smith", date: "2010", DOI: "10.1000/book.1", itemType: "book" };
        const ch: WvRefItem = { id: 31, lib: MY, title: "Convection in the outer core", first: "Jones", date: "2010", DOI: "10.1000/book.1", itemType: "bookSection" };
        const chG: WvRefItem = { ...ch, id: 32, lib: GROUP };
        const ix = indexOf([book, ch, chG]);
        const m = wvRefMatch(ix, "Jones, C. 2010 Convection in the outer core. In Fluid Mechanics of Planetary Interiors (ed. R. Smith). Academic Press.")!;
        expect(m, "matched").to.not.equal(null);
        expect(sorted(m.ids), JSON.stringify(m)).to.deep.equal([31, 32]);
        expect(sorted(wvRefCopiesOfItem(ix, 31)), "the chapter chosen").to.deep.equal([31, 32]);
        expect(wvRefCopiesOfItem(ix, 30), "the book chosen").to.deep.equal([30]);
    });

    it("one paper recorded in Chinese and in English under one DOI stays one work's copies (refrev141)", () => {
        const en: WvRefItem = { id: 40, lib: MY, title: "Numerical study of drop impact on a liquid film", first: "Zhang", date: "2015", DOI: "10.1000/lxxb.7", itemType: "journalArticle" };
        const zh: WvRefItem = { id: 41, lib: GROUP, title: "液滴撞击液膜过程的数值模拟研究与分析", first: "张", date: "2015", DOI: "10.1000/lxxb.7", itemType: "journalArticle" };
        const ix = indexOf([en, zh]);
        expect(sorted(wvRefCopiesOfItem(ix, 40))).to.deep.equal([40, 41]);
    });

    it("an id the index does not hold is a group of its own", () => {
        const ix = indexOf([MINE]);
        expect(wvRefWorkGroups(ix, [6740, 999])).to.deep.equal([[6740], [999]]);
    });
});

describe("a record without a DOI beside two works of one title, author and year (B3, refslearn147)", () => {
    type ItemIn = Omit<WvRefItem, "lib"> & { lib?: number };
    const index = (items: ItemIn[]): WvRefIndex => { const ix = wvRefIndexNew(); for (const it of items) wvRefIndexPut(ix, { lib: 1, ...it }); return ix; };
    const T = "Drop impact on a heated plate with a rough surface";
    const none: ItemIn = { id: 1, title: T, first: "Vexler", date: "2012" };
    const conf: ItemIn = { ...none, id: 2, DOI: "10.5555/conf.1", itemType: "conferencePaper" }, jour: ItemIn = { ...none, id: 3, DOI: "10.5555/jour.2", itemType: "journalArticle" };
    for (const o of [[none, conf, jour], [none, jour, conf], [conf, none, jour], [jour, none, conf], [conf, jour, none], [jour, conf, none]]) {
        it("the two works stay a choice and apart, items in the order " + o.map((x) => x.id), () => {
            const ix = index(o), m = wvRefMatch(ix, "Vexler, J. 2012. " + T + ".")!;
            expect((m.ambiguous || []).slice().sort()).to.deep.equal([1, 2, 3]);
            expect(m.ids).to.have.length(1);
            expect(wvRefWorkGroups(ix, o.map((x) => x.id)).map((g) => g.length)).to.deep.equal([1, 1, 1]);
        });
    }
    it("beside one work, or two records of one DOI, it is a copy as before", () => {
        expect(wvRefWorkGroups(index([none, conf]), [1, 2])).to.deep.equal([[1, 2]]);
        expect(wvRefWorkGroups(index([none, conf, { ...conf, id: 4 }]), [1, 2, 4])).to.deep.equal([[1, 2, 4]]);
    });
});
