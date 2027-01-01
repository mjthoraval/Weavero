// Node-tier unit tests for what the Researchers tab's right pane shows of a
// researcher's items in your libraries (src/lib/people-works.ts; MJT 2026-12-02,
// on the pane's long plain list of titles with its duplicates: "This is completely
// useless. Please find better data to display in a better graphical design").
// The works -- copies in several libraries counted once --, their years, the
// co-authors, venues and collections they share, the latest ones; and the bar
// chart's geometry. Invented records only.
import { expect } from "chai";
import { wvDoiUrl } from "../../src/lib/text";
import { wvRefDoiUrl } from "../../src/lib/ref-web";
import { wvRefIndexNew, wvRefIndexPut, wvRefMatch } from "../../src/lib/ref-match";
import { wvPpRefText } from "../../src/lib/people-sources";
import { WV_PW_TAB_CAPS, WvPwItem, wvPwAxisYears, wvPwCount, wvPwRowsOf, wvPwKeyOf, wvPwBars, wvPwBarPath, wvPwChart, wvPwChartSides, wvPwDoi, wvPwFit, WvPwFitList, wvPwGrid, wvPwGridMost, wvPwListExtra, wvPwListSteps, wvPwPicks, wvPwPlotOf, wvPwSummarize, WV_PW_CUT } from "../../src/lib/people-works";

const ME = [{ last: "Testworks", first: "Wanda" }];
let seq = 0;
const item = (o: Partial<WvPwItem>): WvPwItem => Object.assign({
    id: ++seq, lib: 1, mine: true, type: "journalArticle", title: "Untitled " + seq, year: null, date: "", doi: "", venue: "",
    authors: [{ last: "Testworks", first: "Wanda" }], collections: [],
}, o) as WvPwItem;
const yr = (y: number, o?: Partial<WvPwItem>) => item(Object.assign({ year: y, date: y + "-00-00" }, o || {}));

describe("lib/people-works -- wvPwDoi()", () => {
    it("a DOI as written anywhere: lower case, no address or prefix; anything else is none", () => {
        expect(wvPwDoi("10.1017/JFM.2020.1")).to.equal("10.1017/jfm.2020.1");
        expect(wvPwDoi("https://doi.org/10.1017/jfm.2020.1")).to.equal("10.1017/jfm.2020.1");
        expect(wvPwDoi("http://dx.doi.org/10.1017/jfm.2020.1 ")).to.equal("10.1017/jfm.2020.1");
        expect(wvPwDoi("https://www.doi.org/10.1017/jfm.2020.1")).to.equal("10.1017/jfm.2020.1");
        expect(wvPwDoi("doi:10.1017/jfm.2020.1")).to.equal("10.1017/jfm.2020.1");
        expect(wvPwDoi("not a doi")).to.equal("");
        // An address read back: its escapes undone, as Add does from a Citing Papers row's menu; a bare DOI's "%" is its own.
        const old = "10.1002/(sici)1097-0363(19990815)30:7<835::aid-fld867>3.0.co;2-#";
        expect(wvPwDoi(wvDoiUrl(old)), "Citing Papers' address").to.equal(old);
        expect(wvPwDoi(wvRefDoiUrl(old)), "References' address").to.equal(old);
        expect(wvPwDoi("https://doi.org/10.5555/50%off"), "no escape").to.equal("10.5555/50%off");
        expect(wvPwDoi("10.5555/a%23")).to.equal("10.5555/a%23");
        // Kept as an address writes it, its "/" with it: the DOI (refpopup359).
        for (const s of ["10.5555%2Fa.2014.1", "10.5555%2fA.2014.1", "doi:10.5555%2Fa.2014.1"]) expect(wvPwDoi(s), s).to.equal("10.5555/a.2014.1");
        expect(wvPwDoi("10.5555%2F")).to.equal("");
        expect(wvPwDoi("")).to.equal("");
    });
});

describe("lib/people-sources -- wvPpRefText(): a publication found in the libraries", () => {
    it("by its DOI alone, one holding \"#\" or \"?\" too", () => {
        for (const doi of ["10.5555/plain.1", "10.5555/a#b.1999.12", "10.5555/ab-#", "10.5555/abcdefgh?x12", "10.1002/(sici)1097-0363(19990815)30:7<835::aid-fld867>3.0.co;2-#"]) {
            const ix = wvRefIndexNew();
            wvRefIndexPut(ix, { id: 7, lib: 1, title: "Tropfen und Blasen in Wasser", DOI: doi, date: "1999", first: "Testworks" });
            const m = wvRefMatch(ix, wvPpRefText({ authors: ["Wanda Testworks"], year: 1999, title: "Something else entirely", venue: "J. Tests", doi }));
            expect(m && [m.ids[0], m.how], doi).to.deep.equal([7, "doi"]);
        }
    });
});

describe("lib/people-works -- wvPwCount(): the Researchers table's My Library and Group Libraries", () => {
    it("papers, each once whatever its copies; one in My Library and in a group counts in both", () => {
        const l = [
            yr(2001, { title: "Bubbles in drops", doi: "10.5555/A" }), yr(2001, { title: "Bubbles in drops", doi: "10.5555/a" }),
            yr(2001, { title: "Bubbles in drops", mine: false }),
            yr(2003, { title: "Jets", mine: false }), yr(2003, { title: "Jets", mine: false }),
            yr(2004, { title: "Rings" }),
        ];
        const count = (its: WvPwItem[]) => wvPwCount(its.map((x) => Object.assign(wvPwKeyOf(x), { mine: x.mine })));
        expect(count(l)).to.deep.equal({ n: 3, mine: 2, groups: 2, both: 1 });
        const s = wvPwSummarize(l, ME);
        expect([s.works, s.mine, s.groups], "the overview's own counts").to.deep.equal([3, 2, 2]);
        expect(count([])).to.deep.equal({ n: 0, mine: 0, groups: 0, both: 0 });
    });
});

describe("lib/people-works -- wvPwSummarize(): the works", () => {
    it("copies of one work in several libraries count once: the same DOI, else the same title and year", () => {
        const s = wvPwSummarize([
            yr(2001, { title: "Bubbles in drops", doi: "10.5555/A", lib: 1, mine: true }),
            yr(2001, { title: "Bubbles in Drops (preprint)", doi: "https://doi.org/10.5555/a", lib: 7, mine: false }),
            yr(2003, { title: "Jets: a review", lib: 1 }),
            yr(2003, { title: "JETS -- A Review", lib: 9, mine: false }),
            yr(2003, { title: "Jéts, a review", lib: 1 }),
        ], ME);
        expect(s.items).to.equal(5);
        expect(s.works).to.equal(2);
        expect(s.latest.map((w) => w.ids.length)).to.deep.equal([3, 2]);
    });

    it("never merged: the same title in other years, or under two different DOIs", () => {
        const s = wvPwSummarize([
            yr(2001, { title: "Editorial" }), yr(2002, { title: "Editorial" }),
            yr(2005, { title: "Reply", doi: "10.5555/r1" }), yr(2005, { title: "Reply", doi: "10.5555/r2" }),
        ], ME);
        expect(s.works).to.equal(4);
    });

    it("a copy without a DOI joins the copy that has one, by title and year", () => {
        const s = wvPwSummarize([
            yr(2010, { title: "Splash", doi: "10.5555/s" }), yr(2010, { title: "splash" }), yr(2010, { title: "Splash", doi: "10.5555/S", lib: 4, mine: false }),
        ], ME);
        expect(s.works).to.equal(1);
        expect(s.latest[0].ids).to.have.length(3);
    });

    // Review of 2026-12-02: a talk or a conference abstract without a DOI, with the paper's title and year, was
    // folded into the paper -- one work fewer, a "×2" on two different items, the abstract's co-authors counted
    // as the paper's.
    it("by title and year, only copies of one kind of work: never a conference abstract or a talk into the article", () => {
        const s = wvPwSummarize([
            yr(2012, { title: "Drop impact on a film", doi: "10.5555/film", type: "journalArticle" }),
            yr(2012, { title: "Drop impact on a film", type: "conferencePaper", venue: "Bulletin of the Test Society" }),
            yr(2012, { title: "Drop impact on a film", type: "presentation" }),
        ], ME);
        expect(s.works).to.equal(3);
        expect(s.latest.map((w) => w.ids.length)).to.deep.equal([1, 1, 1]);
    });

    it("by title and year, an article and its preprint or manuscript are one work; another kind joins when the venue is the same", () => {
        const s = wvPwSummarize([
            yr(2015, { title: "Splash", doi: "10.5555/splash", type: "journalArticle", venue: "Journal of Testing" }),
            yr(2015, { title: "Splash", type: "preprint", lib: 4, mine: false }),
            yr(2015, { title: "Splash", type: "manuscript" }),
            yr(2015, { title: "Splash", type: "magazineArticle", venue: "journal of testing" }),
            yr(2016, { title: "Jets", type: "conferencePaper" }), yr(2016, { title: "jets", type: "conferencePaper", lib: 4, mine: false }),
        ], ME);
        expect(s.works).to.equal(2);
        expect(s.latest.map((w) => w.ids.length)).to.deep.equal([2, 4]);
    });

    it("the span and the works per year, oldest first: the years with no work are not listed", () => {
        const s = wvPwSummarize([yr(2008), yr(2001), yr(2003), yr(2003), item({ title: "undated" })], ME);
        expect([s.first, s.last]).to.deep.equal([2001, 2008]);
        expect(s.years).to.deep.equal([{ year: 2001, n: 1 }, { year: 2003, n: 2 }, { year: 2008, n: 1 }]);
        expect(s.works).to.equal(5, "the undated work counts");
    });

    it("no year anywhere: no span", () => {
        const s = wvPwSummarize([item({}), item({})], ME);
        expect([s.first, s.last, s.years.length]).to.deep.equal([null, null, 0]);
    });

    it("works in My Library and in group libraries: a work in both counts in both", () => {
        const s = wvPwSummarize([
            yr(2001, { title: "A", lib: 1, mine: true }), yr(2001, { title: "A", lib: 5, mine: false }),
            yr(2002, { title: "B", lib: 1, mine: true }), yr(2003, { title: "C", lib: 5, mine: false }),
        ], ME);
        expect([s.works, s.mine, s.groups]).to.deep.equal([3, 2, 2]);
    });

    it("the libraries by how many of the items each holds, My Library first on a tie", () => {
        const s = wvPwSummarize([
            yr(2001, { title: "A", lib: 5, mine: false }), yr(2002, { title: "B", lib: 5, mine: false }),
            yr(2003, { title: "C", lib: 1 }), yr(2004, { title: "D", lib: 8, mine: false }), yr(2005, { title: "E", lib: 1 }),
        ], ME);
        expect(s.libs).to.deep.equal([{ lib: 1, n: 2, mine: true }, { lib: 5, n: 2, mine: false }, { lib: 8, n: 1, mine: false }]);
    });
    it("a copy without a DOI between two DOIs joins one of them; the talk may come first; an unknown type joins anything", () => {
        const t = { title: "Reply" }, two = wvPwSummarize([yr(2005, { ...t, doi: "10.5555/r1" }), yr(2005, t), yr(2005, { ...t, doi: "10.5555/r2" })], ME);
        expect(two.works).to.equal(2);
        const talk = wvPwSummarize([yr(2012, { title: "Drops", type: "conferencePaper" }), yr(2012, { title: "Drops" }), yr(2012, { title: "Drops", lib: 4, mine: false })], ME);
        expect(talk.latest.map((w) => w.ids.length)).to.deep.equal([1, 2]);
        for (const types of [["journalArticle", ""], ["", "journalArticle"]]) expect(wvPwSummarize(types.map((type) => yr(2013, { title: "Jets", type })), ME).works, types.join()).to.equal(1);
    });
});

describe("lib/people-works -- one work, whatever the order of its copies", () => {
    it("a copy with a DOI brings the one without that has its title and year", () => {
        const a = yr(2015, { title: "Splash" }), b = yr(2014, { title: "Splash", doi: "10.5555/s" }), c = yr(2015, { title: "Splash", doi: "10.5555/s" }), t = yr(2015, { title: "Splash", type: "presentation" });
        for (const l of [[a, b, c], [a, c, b], [b, a, c], [b, c, a], [c, a, b], [c, b, a]]) expect(wvPwSummarize(l, ME).works, l.map((x) => x.id).join(" ")).to.equal(1);
        expect(wvPwSummarize([a, b, c, yr(2015, { title: "Splash" })], ME).works, "and the next ones").to.equal(1);
        for (const l of [[t, b, c], [b, c, t]]) expect(wvPwSummarize(l, ME).works, "a talk of that title is another").to.equal(2);
    });
});

describe("lib/people-works -- wvPwRowsOf(): the rows of a list are the works the counts count (peoplefix357)", () => {
    const c = (id: number, doi: string, title: string, year: number | null = 2015, type = "journalArticle", venue = "") => ({ id, doi, title, year, type, venue });
    const rows = (l: Array<ReturnType<typeof c>>) => wvPwRowsOf(l).map((r) => [r.first.id, r.copies.map((x) => x.id), r.doi]);
    it("a copy with a DOI and one without are one row, whichever comes first, with the DOI", () => {
        expect(rows([c(1, "", "Of rain on slate"), c(2, "10.5555/rain", "Of rain on slate")])).to.deep.equal([[1, [1, 2], "10.5555/rain"]]);
        expect(rows([c(2, "10.5555/RAIN", "Of rain on slate"), c(1, "", "Of rain on slate."), c(3, "https://doi.org/10.5555/rain", "Rain, slate")])).to.deep.equal([[2, [2, 1, 3], "10.5555/RAIN"]]);
    });
    it("a talk with the paper's title, or another year, is a row of its own; as many rows as works counted", () => {
        const l = [c(1, "", "Of rain on slate"), c(2, "", "Of rain on slate", 2015, "presentation"), c(3, "", "Of rain on slate", 2016), c(4, "10.5555/rain", "Of rain on slate")];
        expect(rows(l)).to.deep.equal([[1, [1, 4], "10.5555/rain"], [2, [2], ""], [3, [3], ""]]);
        expect(rows(l).length).to.equal(wvPwCount(l.map((x) => Object.assign(wvPwKeyOf(x), { mine: true }))).n);
    });
});

describe("lib/people-works -- wvPwCount(): the list's counts are the pane's (libcols140)", () => {
    const count = (its: WvPwItem[]) => wvPwCount(its.map((x) => Object.assign(wvPwKeyOf(x), { mine: x.mine })));
    it("one paper in both libraries, two copies in one library: each once", () => {
        const its = [
            item({ title: "In both", year: 2020, doi: "10.5555/a" }), item({ title: "In both", year: 2020, doi: "10.5555/A", mine: false, lib: 2 }),
            item({ title: "Twice here", year: 2021 }), item({ title: "Twice, here", year: 2021 }),
            item({ title: "Theirs", year: 2022, mine: false, lib: 2 }),
        ];
        expect(count(its)).to.deep.equal({ n: 3, mine: 2, groups: 2, both: 1 });
        expect(count([])).to.deep.equal({ n: 0, mine: 0, groups: 0, both: 0 });
    });
    it("the summary's numbers, whatever the items; n = mine + groups - both", () => {
        let x = 7;
        const rnd = (n: number) => { x = (x * 1103515245 + 12345) % 2147483648; return Math.floor(x / 65536) % n; };
        for (let k = 0; k < 60; k++) {
            const its = Array.from({ length: rnd(40) }, () => item({ title: ["Drop", "drop!", "Jet", "", "Film"][rnd(5)], year: [null, 2001, 2002][rnd(3)], mine: !rnd(2),
                doi: ["", "", "10.5555/1", "10.5555/2", "10.5555/3"][rnd(5)], type: ["journalArticle", "preprint", "conferencePaper", "presentation"][rnd(4)], venue: ["", "J. Ex.", "Proc."][rnd(3)] }));
            const s = wvPwSummarize(its, ME), c = count(its);
            expect([c.n, c.mine, c.groups]).to.deep.equal([s.works, s.mine, s.groups]);
            expect(c.n).to.equal(c.mine + c.groups - c.both);
            // The pane, given the keys the list counted with: the same again.
            expect(wvPwSummarize(its.map((i) => Object.assign({}, i, { title: "another", key: wvPwKeyOf(i) })), ME).works).to.equal(c.n);
        }
    });
});

describe("lib/people-works -- wvPwSummarize(): co-authors, venues, collections", () => {
    const carl = { last: "Coauthor", first: "Carl" };
    const carlI = { last: "Coauthor", first: "C." };
    const me = { last: "Testworks", first: "Wanda" };
    const meI = { last: "Testworks", first: "W." };

    it("co-authors by the works they share with the researcher, the copies of a work once; never the researcher, under any form", () => {
        const s = wvPwSummarize([
            yr(2001, { title: "A", authors: [me, carl] }), yr(2001, { title: "A", lib: 3, mine: false, authors: [meI, carlI] }),
            yr(2002, { title: "B", authors: [meI, carlI, { last: "Birrel", first: "Jamis" }] }),
            yr(2003, { title: "C", authors: [{ last: "Birrel", first: "J." }, me] }),
            yr(2004, { title: "D", authors: [me, { last: "Zed", first: "Zoe" }] }),
        ], [me]);
        expect(s.coauthors.map((c) => [c.last, c.first, c.n])).to.deep.equal([["Birrel", "Jamis", 2], ["Coauthor", "Carl", 2], ["Zed", "Zoe", 1]]);
        expect(s.coauthors.map((c) => c.label)).to.deep.equal(["Birrel", "Coauthor", "Zed"]);
    });

    it("at most six; equal counts by name; two of one last name told apart by their initial", () => {
        const names = ["Fa", "Fb", "Fc", "Fd", "Fe", "Ff", "Fg"].map((l) => ({ last: l, first: "X" }));
        const s = wvPwSummarize([
            yr(2001, { title: "A", authors: [me, ...names, { last: "Wang", first: "Jing" }, { last: "Wang", first: "Li" }] }),
            yr(2002, { title: "B", authors: [me, { last: "Wang", first: "Jing" }, { last: "Wang", first: "Li" }] }),
        ], [me]);
        expect(s.coauthors).to.have.length(6);
        expect(s.coauthors.map((c) => c.label)).to.deep.equal(["Wang J.", "Wang L.", "Fa", "Fb", "Fc", "Fd"]);
    });

    // Review of 2026-12-02: "Wang, Jing" and "Wang, Jun" were one key ("wang|j"), one chip with both counts.
    // Researchers' own name rule (wvPpNameMatch): two full first names that differ are two people; "J." joins
    // the one full name it fits, and stays apart when it fits two.
    it("co-authors told apart as Researchers matches names: two full first names that differ are two people; an initial joins only the one name it fits", () => {
        const W = (first: string) => ({ last: "Wang", first });
        const s = wvPwSummarize([
            yr(2001, { title: "A", authors: [me, W("Jing")] }), yr(2002, { title: "B", authors: [me, W("Jing")] }),
            yr(2003, { title: "C", authors: [me, W("Jing")] }),
            yr(2004, { title: "D", authors: [me, W("Jun")] }), yr(2005, { title: "E", authors: [me, W("Jun")] }),
            yr(2006, { title: "F", authors: [me, W("J.")] }),
            yr(2007, { title: "G", authors: [me, W("L."), { last: "Martin", first: "Jean-Pierre" }] }),
            yr(2008, { title: "H", authors: [me, W("Li"), { last: "Martin", first: "Jean-Paul" }] }),
        ], [me]);
        expect(s.coauthors.map((c) => [c.last, c.first, c.n])).to.deep.equal([
            ["Wang", "Jing", 3], ["Wang", "Jun", 2], ["Wang", "Li", 2], ["Martin", "Jean-Paul", 1], ["Martin", "Jean-Pierre", 1], ["Wang", "J.", 1],
        ]);
        expect(s.coauthors.map((c) => c.label)).to.deep.equal(["Wang Jing", "Wang Jun", "Wang L.", "Martin Jean-Paul", "Martin Jean-Pierre", "Wang J."]);
        expect(s.coauthors.map((c) => !!c.ambiguous)).to.deep.equal([false, false, false, false, false, true]);
    });

    // pwmore140 (2026-12-22): one co-author had two chips, "Lu Mei Lan 3" and "Lu M. L. 2": "Mei Lan" and "Meilan" counted
    // as two people, so "M. L." fitted both and named no one. Given names that differ by spaces, hyphens or apostrophes
    // alone are one form.
    const L = (first: string) => ({ last: "Lu", first });
    const coOf = (firsts: string[]) => wvPwSummarize(firsts.map((x, i) => yr(1990 + i, { title: "N" + i, authors: [me, L(x)] })), [me])
        .coauthors.map((c) => [c.first, c.n, c.ambiguous]);

    it("given names that differ by spaces, hyphens or apostrophes alone are one person, whatever the order; their initials join them", () => {
        expect(coOf(["Mei Lan", "Meilan", "Mei-Lan", "Mei Lan", "M. L.", "M.-L.", "M."])).to.deep.equal([["Mei Lan", 7, false]]);
        expect(coOf(["M. L.", "Meilan", "Mei Lan"])).to.deep.equal([["Mei Lan", 3, false]]);
        expect(coOf(["D’Arcy", "D'Arcy", "Darcy"])).to.deep.equal([["D’Arcy", 3, false]]);
    });

    it("still two people: given names whose letters differ; the spaced form's initials are the person's", () => {
        expect(coOf(["Jing", "Jun", "J."])).to.deep.equal([["J.", 1, true], ["Jing", 1, false], ["Jun", 1, false]]);
        expect(coOf(["Mei Lan", "Mei Lin"]).length).to.equal(2);
        // "M. E." is not "Mei Lan", even beside "Meilan".
        expect(coOf(["Mei Lan", "Meilan", "M. E."])).to.deep.equal([["Mei Lan", 2, false], ["M. E.", 1, false]]);
    });

    it("\"ML\" with no dot nor space reads as a given name of its own: its own chip; \"M. L.\" still joins \"Mei Lan\"", () => {
        expect(coOf(["Mei Lan", "Mei Lan", "ML"])).to.deep.equal([["Mei Lan", 2, false], ["ML", 1, false]]);
        expect(coOf(["Mei Lan", "Mei Lan", "ML", "M. L."])).to.deep.equal([["Mei Lan", 3, false], ["ML", 1, false]]);
    });

    it("the researcher is no co-author of theirs under the same given name written in one word", () => {
        const s = wvPwSummarize([yr(2001, { title: "A", authors: [L("Mei Lan"), L("Meilan"), { last: "Zed", first: "Zoe" }] })], [L("Mei Lan")]);
        expect(s.coauthors.map((c) => c.last)).to.deep.equal(["Zed"]);
    });

    it("the lists' whole lengths, whatever the caps show", () => {
        const its = Array.from({ length: 10 }, (_, i) => yr(2001 + i, { title: "W" + i, authors: [me, { last: "Co" + i, first: "X" }], venue: "Venue " + i, collections: [100 + i] }));
        expect(wvPwSummarize(its, [me]).totals).to.deep.equal({ coauthors: 10, venues: 10, collections: 10 });
        const all = wvPwSummarize(its, [me], { ...WV_PW_TAB_CAPS, coauthors: Infinity, venues: Infinity, collections: Infinity });
        expect([all.coauthors.length, all.venues.length, all.collections.length]).to.deep.equal([10, 10, 10]);
    });

    it("venues: the journal, else the book, else the publisher (the caller reads them), by works; the commonest spelling shown", () => {
        const s = wvPwSummarize([
            yr(2001, { title: "A", venue: "Journal of Testing" }), yr(2001, { title: "A", venue: "J. Testing", lib: 2, mine: false }),
            yr(2002, { title: "B", venue: "journal of testing" }), yr(2003, { title: "C", venue: "Journal of Testing" }),
            yr(2004, { title: "D", venue: "Testing Letters" }), yr(2005, { title: "E", venue: "Testing Letters" }),
            yr(2006, { title: "F", venue: "Third" }), yr(2007, { title: "G", venue: "Fourth" }), yr(2008, { title: "H" }),
        ], [me]);
        expect(s.venues.map((v) => [v.name, v.n])).to.deep.equal([["Journal of Testing", 3], ["Testing Letters", 2], ["Fourth", 1]]);
    });

    it("collections: every copy's, a work once in each; the three that hold the most", () => {
        const s = wvPwSummarize([
            yr(2001, { title: "A", collections: [10] }), yr(2001, { title: "A", lib: 2, mine: false, collections: [20] }),
            yr(2002, { title: "B", collections: [10, 30] }), yr(2003, { title: "C", collections: [30] }),
            yr(2004, { title: "D", collections: [40, 10] }), yr(2005, { title: "E", collections: [50] }),
        ], [me]);
        expect(s.collections.map((c) => [c.id, c.n])).to.deep.equal([[10, 3], [30, 2], [20, 1]]);
    });

    it("nothing to show: no co-author, venue or collection lists at all", () => {
        const s = wvPwSummarize([yr(2001, { title: "Alone" })], [me]);
        expect([s.coauthors.length, s.venues.length, s.collections.length]).to.deep.equal([0, 0, 0]);
    });

    // DEC-46 Q6 (settled 2026-12-19): the Researcher TAB lists more than the side pane -- 12 co-authors, 8 venues,
    // 8 collections, the latest five as the pane -- through the same summary with its own caps; the order is the
    // pane's, only longer (the pane's list is the start of the tab's).
    it("the tab's caps (WV_PW_TAB_CAPS): 12 co-authors, 8 venues, 8 collections, 5 latest; the pane's lists are their start", () => {
        const many = Array.from({ length: 14 }, (_, i) => ({ last: "Co" + String.fromCharCode(97 + i), first: "X" }));
        const its = Array.from({ length: 10 }, (_, i) => yr(2001 + i, { title: "W" + i, authors: [me, ...many.slice(0, 14 - i)], venue: "Venue " + i, collections: [100 + i] }));
        const pane = wvPwSummarize(its, [me]);
        const tab = wvPwSummarize(its, [me], WV_PW_TAB_CAPS);
        expect([pane.coauthors.length, pane.venues.length, pane.collections.length, pane.latest.length]).to.deep.equal([6, 3, 3, 5]);
        expect([tab.coauthors.length, tab.venues.length, tab.collections.length, tab.latest.length]).to.deep.equal([12, 8, 8, 5]);
        expect(WV_PW_TAB_CAPS).to.deep.equal({ coauthors: 12, venues: 8, collections: 8, latest: 5 });
        expect(tab.coauthors.slice(0, 6).map((c) => c.label)).to.deep.equal(pane.coauthors.map((c) => c.label));
        expect(tab.venues.slice(0, 3)).to.deep.equal(pane.venues);
        expect(tab.collections.slice(0, 3)).to.deep.equal(pane.collections);
        expect(tab.latest).to.deep.equal(pane.latest);
    });
    it("somebody else of the researcher's last name is a co-author", () => {
        const s = wvPwSummarize([yr(2001, { title: "A", authors: [L("Mei Lan"), L("Jun"), { last: "Zed", first: "Zoe" }] })], [L("Mei Lan")]);
        expect(s.coauthors.map((c) => [c.last, c.first])).to.deep.equal([["Lu", "Jun"], ["Zed", "Zoe"]]);
    });
    it("the year and the venue: My Library's copy's, else another copy's; the commonest spelling, not the first", () => {
        const ven = (s: ReturnType<typeof wvPwSummarize>) => s.venues.map((v) => [v.name, v.n]);
        const gap = wvPwSummarize([item({ title: "Splash", doi: "10.5555/s" }), yr(2010, { title: "Splash", doi: "10.5555/s", lib: 4, mine: false, venue: "Testing Letters" })], [me]);
        expect([gap.latest[0].year, gap.years, ven(gap)]).to.deep.equal([2010, [{ year: 2010, n: 1 }], [["Testing Letters", 1]]]);
        expect(ven(wvPwSummarize([yr(2011, { title: "Jets", lib: 4, mine: false, venue: "J. Testing" }), yr(2011, { title: "Jets", venue: "Journal of Testing" })], [me]))).to.deep.equal([["Journal of Testing", 1]]);
        expect(ven(wvPwSummarize(["journal of testing", "Journal of Testing", "Journal of Testing"].map((venue, i) => yr(2001 + i, { title: "V" + i, venue })), [me]))).to.deep.equal([["Journal of Testing", 3]]);
    });
    it("initials with a space and no dot are initials; the spelling shown does not depend on the order", () => {
        expect(coOf(["Mei Lan", "Mei Lan", "ML", "M L"])).to.deep.equal([["Mei Lan", 3, false], ["ML", 1, false]]);
        for (const l of [["Chan Gan", "Chang An"], ["Chang An", "Chan Gan"]]) expect(coOf(l), l.join()).to.deep.equal([["Chan Gan", 2, false]]);
    });
});

describe("lib/people-works -- wvPwSummarize(): the latest works", () => {
    it("five, newest first by their date, the undated last; a work's copies folded, My Library's copy the one shown", () => {
        const s = wvPwSummarize([
            yr(2001, { title: "Oldest" }),
            item({ title: "Undated" }),
            yr(2004, { title: "Four" }),
            item({ title: "Five, May", year: 2005, date: "2005-05-00", lib: 6, mine: false }),
            item({ title: "Five, May", year: 2005, date: "2005-05-00", lib: 1, mine: true, id: 500 }),
            item({ title: "Five, March", year: 2005, date: "2005-03-12" }),
            yr(2003, { title: "Three" }),
            yr(2002, { title: "Two" }),
        ], ME);
        expect(s.latest.map((w) => w.title)).to.deep.equal(["Five, May", "Five, March", "Four", "Three", "Two"]);
        expect(s.latest[0].ids).to.have.length(2);
        expect(s.latest[0].best).to.equal(500);
        expect(s.latest[0].year).to.equal(2005);
    });
    it("ties and counts are sorted, whatever the order the items come in", () => {
        for (const l of [["A", "B"], ["B", "A"]]) expect(wvPwSummarize(l.map((title) => yr(2001, { title })), ME).latest.map((w) => w.title), l.join()).to.deep.equal(["A", "B"]);
        const g = (lib: number, title: string) => yr(2002, { title, lib, mine: false });
        expect(wvPwSummarize([g(5, "C"), g(8, "D"), g(8, "E")], ME).libs.map((x) => x.lib)).to.deep.equal([8, 5]);
        expect(wvPwSummarize([yr(2001, { title: "A", collections: [50] }), yr(2002, { title: "B", collections: [20] })], ME).collections.map((c) => c.id)).to.deep.equal([20, 50]);
    });
});

describe("lib/people-works -- wvPwSummarize(): fast enough to draw at once", () => {
    it("2,000 items of 400 co-authors, folded and ranked in well under the 30 ms the pane can spend (bound: 150 ms)", () => {
        const items: WvPwItem[] = [];
        for (let i = 0; i < 2000; i++) {
            // A work's two copies (i and i + 1700) share its title and year; two in three carry its DOI.
            const y = 1980 + ((i % 1700) % 45);
            items.push(item({
                title: "Invented work number " + (i % 1700), year: y, date: y + "-0" + (1 + (i % 9)) + "-00",
                doi: i % 3 ? "10.5555/w" + (i % 1700) : "", lib: i % 4 ? 1 : 2 + (i % 5), mine: !!(i % 4),
                venue: "Journal " + (i % 60), collections: [i % 30, 100 + (i % 7)],
                authors: [{ last: "Testworks", first: i % 2 ? "W." : "Wanda" }, { last: "Co" + (i % 400), first: "A" }, { last: "Co" + ((i * 7) % 400), first: "B. C." }, { last: "Other" + (i % 13), first: "Dee" }],
            }));
        }
        wvPwSummarize(items.slice(0, 50), ME);
        const t0 = performance.now();
        const s = wvPwSummarize(items, ME);
        const ms = performance.now() - t0;
        // eslint-disable-next-line no-console
        console.log("        wvPwSummarize, 2,000 items: " + ms.toFixed(1) + " ms");
        expect(s.items).to.equal(2000);
        expect(s.works).to.equal(1700);
        expect(s.coauthors).to.have.length(6);
        expect(ms).to.be.below(150);
    });
});

describe("lib/people-works -- wvPwGrid(): the chart's gridlines (ppage140)", () => {
    it("at most two round values (a 1-2-5 step) under the peak, none within a figure's height (7 px) of the peak or of each other", () => {
        expect(wvPwGrid(29, 30, 7)).to.deep.equal([10, 20]);
        expect(wvPwGrid(4, 30, 7)).to.deep.equal([2]);
        expect(wvPwGrid(3, 30, 7)).to.deep.equal([1, 2]);
        expect(wvPwGrid(10, 30, 7)).to.deep.equal([5]);
        expect(wvPwGrid(120, 30, 7)).to.deep.equal([50]);
        expect(wvPwGrid(240, 30, 7)).to.deep.equal([100]);
        expect(wvPwGrid(21, 30, 7)).to.deep.equal([10]);
        expect(wvPwGrid(12, 30, 7)).to.deep.equal([5]);
        expect(wvPwGrid(8, 30, 7)).to.deep.equal([5]);
        expect(wvPwGrid(6, 30, 7)).to.deep.equal([2, 4]);
        expect(wvPwGrid(7, 30, 7)).to.deep.equal([2, 4]);
        expect(wvPwGrid(70, 30, 7)).to.deep.equal([20, 40]);
        expect(wvPwGrid(30, 30, 7)).to.deep.equal([10, 20]);
        for (let m = 3; m <= 500; m++) {
            const g = wvPwGrid(m, 30, 7);
            expect(g.length, "peak " + m).to.be.at.most(2);
            expect(g.length, "peak " + m + ": a line at least").to.be.at.least(1);
            for (const v of g) {
                expect(v, "peak " + m).to.be.below(m);
                expect(/^[125]0*$/.test(String(g[0])), "a 1-2-5 step: " + g[0]).to.equal(true);
                expect(v % g[0], "multiples of the step").to.equal(0);
                expect((m - v) / m * 30, "clear of the peak's label").to.be.at.least(7);
                expect(g[0] / m * 30, "the labels apart").to.be.at.least(7);
            }
        }
    });

    it("the highest bars' area (72 px): about four lines, as clear of the peak and of each other (yearhigh140)", () => {
        const most = wvPwGridMost(72);
        expect(wvPwGrid(29, 72, 7, most)).to.deep.equal([5, 10, 15, 20, 25]);
        expect(wvPwGrid(18, 72, 7, most)).to.deep.equal([5, 10, 15]);
        expect(wvPwGrid(240, 72, 7, most)).to.deep.equal([50, 100, 150, 200]);
        expect(wvPwGrid(3, 72, 7, most)).to.deep.equal([1, 2]);
        expect([wvPwGridMost(30), wvPwGridMost(48), wvPwGridMost(60)]).to.deep.equal([2, 3, 5]);
        for (let m = 3; m <= 500; m++) {
            const g = wvPwGrid(m, 72, 7, most);
            expect(g.length, "peak " + m).to.be.within(1, 5);
            for (const v of g) expect((m - v) / m * 72, "clear of the peak's label").to.be.at.least(7);
            expect(g[0] / m * 72, "the labels apart").to.be.at.least(7);
        }
    });

    it("the bars' area from the room under it: today's 30 px with none, 6-px steps never past the room, 72 at most", () => {
        expect([-50, 0, 5, 6, 17, 41, 42, 500, NaN].map(wvPwPlotOf)).to.deep.equal([30, 30, 30, 36, 42, 66, 72, 72, 30]);
    });

    it("a peak of 1 or 2: no gridline, the peak's label alone", () => {
        expect(wvPwGrid(1, 30, 7)).to.deep.equal([]);
        expect(wvPwGrid(2, 30, 7)).to.deep.equal([]);
        expect(wvPwGrid(0, 30, 7)).to.deep.equal([]);
    });
    it("higher labels: lines further apart", () => { expect(wvPwGrid(4, 30, 10)).to.deep.equal([2]); });
});

describe("lib/people-works -- wvPwFit(): the page's room between the chart and the lists (fillroom140)", () => {
    const L = (total: number, cols: number, o?: Partial<WvPwFitList>): WvPwFitList => Object.assign({ total, cap: 8, cols, rowH: 20 }, o || {});

    it("a list's heights: the short list, then whole lines filled, the +N in the last place, up to the whole list", () => {
        expect(wvPwListSteps(L(30, 3)).map((s) => [s.n, s.lines, s.h])).to.deep.equal([[8, 3, 0], [11, 4, 20], [14, 5, 40], [17, 6, 60], [20, 7, 80], [23, 8, 100], [26, 9, 120], [30, 10, 140]]);
        // A last line with room to spare is filled for nothing; never a "+1" where the row itself fits.
        expect(wvPwListSteps(L(12, 2)).map((s) => [s.n, s.h])).to.deep.equal([[8, 0], [9, 0], [12, 20]]);
        expect(wvPwListSteps(L(9, 2)).map((s) => [s.n, s.h])).to.deep.equal([[8, 0], [9, 0]]);
        for (const n of [1, 5, 8]) expect(wvPwListSteps(L(n, 2)).map((s) => s.n), "all in the short list").to.deep.equal([n]);
        for (const cols of [1, 2, 3, 4, 7]) for (let t = 9; t < 80; t++) {
            const st = wvPwListSteps(L(t, cols));
            expect(st[st.length - 1].n, t + " in " + cols).to.equal(t);
            for (const s of st) { expect(t - s.n, "never +1 but in the short list").to.satisfy((h: number) => h !== 1 || s.n === 8); expect(wvPwListExtra(L(t, cols), s.n)).to.equal(s.h); }
        }
    });

    it("an opened list's box: higher line by line, no higher than its rows", () => {
        const l = L(30, 2, { box: 190 });
        const st = wvPwListSteps(l);
        expect(st.map((s) => s.h)).to.deep.equal([0, 20, 40, 60, 80, 100, 110]);
        st.forEach((s, k) => expect(wvPwListExtra(l, 30, k * 20)).to.equal(s.h));
        expect(wvPwListSteps(L(12, 2, { box: 190 })), "shorter than the box").to.have.length(1);
    });

    it("the chart first; then the lines in turn, to the list with the fewest; none without room", () => {
        const two = [L(67, 3), L(20, 3)];
        expect(wvPwFit(-30, two)).to.deep.equal({ plot: 30, steps: [0, 0] });
        expect(wvPwFit(41, two), "the chart is not at its highest yet").to.deep.equal({ plot: 66, steps: [0, 0] });
        expect(wvPwFit(42 + 21, two), "one line: the first").to.deep.equal({ plot: 72, steps: [1, 0] });
        expect(wvPwFit(42 + 41, two), "two: one each").to.deep.equal({ plot: 72, steps: [1, 1] });
        const all = wvPwFit(42 + 181, two);
        expect(all.steps, "what the short one does not need goes to the other").to.deep.equal([5, 4]);
        expect(wvPwListSteps(two[1])[4].n).to.equal(20);
        expect(wvPwFit(5000, two).steps.map((k, i) => wvPwListSteps(two[i])[k].n)).to.deep.equal([67, 20]);
        expect(wvPwFit(100, []), "no list").to.deep.equal({ plot: 72, steps: [] });
    });

    it("more room never gives less, and what is given is never past the room", () => {
        const two = [L(67, 2), L(20, 2)];
        let last = [0, 0, 0];
        for (let free = -10; free < 900; free++) {
            const f = wvPwFit(free, two), used = f.plot - 30 + f.steps.reduce((a, k, i) => a + wvPwListSteps(two[i])[k].h, 0);
            expect(used, "free " + free).to.be.at.most(Math.max(0, free));
            const now = [f.plot, ...f.steps];
            now.forEach((v, i) => expect(v, "free " + free).to.be.at.least(last[i]));
            if (used > f.plot - 30) expect(f.plot).to.equal(72);
            last = now;
        }
    });
    it("no row height: the short list; no room: not even what is free; a whole short list has its own lines", () => {
        expect(wvPwListSteps(L(30, 2, { rowH: 0 }))).to.deep.equal([{ n: 8, lines: 0, h: 0 }]);
        expect(wvPwFit(-30, [L(12, 2)])).to.deep.equal({ plot: 30, steps: [0] });
        expect(wvPwListSteps(L(8, 2))).to.deep.equal([{ n: 8, lines: 4, h: 0 }]);
    });
});

describe("lib/people-works -- wvPwChart(): room for the gridlines' figures before the first bar (chartaxis143)", () => {
    const Y = (from: number, to: number, n: (y: number) => number) => Array.from({ length: to - from + 1 }, (_, i) => ({ year: from + i, n: n(from + i) }));
    const at = (years: Array<{ year: number; n: number }>, w: number, h = 30) => wvPwChart(years, w, h, 7, 5.4, 3);

    it("as wide as the widest figure and the gap; none without a gridline", () => {
        expect(at(Y(2007, 2024, () => 7), 600)).to.include({ left: 9 }).and.to.have.deep.property("grid", [2, 4]);
        expect(at(Y(2001, 2004, () => 29), 176)).to.include({ left: 14 }).and.to.have.deep.property("grid", [10, 20]);
        expect(at(Y(2020, 2021, () => 240), 176)).to.include({ left: 20 }).and.to.have.deep.property("grid", [100]);
        expect(at(Y(2020, 2020, () => 2), 176)).to.include({ left: 0 }).and.to.have.deep.property("grid", []);
        expect(at([], 176)).to.include({ left: 0, width: 0 });
    });

    it("1, 5, 60 and 200 years, every height, narrow and wide: the figures, the bars and their gridlines within the width", () => {
        for (const n of [1, 5, 60, 200]) for (const w of [0, 20, 176, 260, 600, 1000]) for (const h of [30, 36, 48, 72]) for (const peak of [1, 3, 8, 29, 240, 1200]) {
            const what = [n, w, h, peak].join(), g = at(Y(2025 - n, 2024, (y) => (y % 3 ? 1 : peak)), w, h);
            if (w >= 176) expect(g.left + g.width, what).to.be.at.most(w);
            expect(g.bars[0].x, what).to.be.at.least(0);
            expect(g.grid, what).to.deep.equal(wvPwGrid(g.max, h, 7, wvPwGridMost(h)));
            for (const v of g.grid) expect(String(v).length * 5.4 + 3, what).to.be.at.most(g.left);
        }
    });

    it("years grouped anew in the width left: the figures of the higher peak still fit", () => {
        // 60 years of 9 in 180 px: 3 px each, a peak of 9; with a figure's room kept they go two by two, a peak of 18.
        const g = at(Y(1965, 2024, () => 9), 180);
        expect(g).to.include({ bin: 2, max: 18, left: 14 }).and.to.have.deep.property("grid", [5, 10]);
    });
});

describe("lib/people-works -- wvPwChartSides(): a scale for the years up to one and one for those after (simpane148)", () => {
    const run = (from: number, ns: number[]) => ns.map((n, i) => ({ year: from + i, n }));
    const at = (left: number[], right: number[], w = 300) => wvPwChartSides(run(2010, [...left, ...right]), 2009 + left.length, w, 48, 7, 5.4, 3);
    it("one side's highest five times the other's: each its own scale, gridlines and room for its figures", () => {
        const g = at([2, 8, 4], [40, 400, 120]);
        expect(g.sides.map((s) => s.max)).to.deep.equal([8, 400]);
        expect(g.bars.map((b) => b.h)).to.deep.equal([12, 48, 24, 5, 48, 14]);
        for (const s of g.sides) expect(s.grid.every((v) => v < s.max) && s.grid.length > 0).to.equal(true);
        expect([g.left, g.right]).to.deep.equal([9, 20]);
        expect(g.sides[1].x0 - g.sides[0].x1).to.equal(2);
        expect(g.sides[0].x1).to.equal(3 * g.bars[0].slot - 1);
        expect(g.left + g.width + g.right).to.be.at.most(300);
    });
    it("less than five times, or a side with nothing: wvPwChart's own", () => {
        for (const [l, r] of [[[8], [39]], [[0, 0], [400]], [[8, 3], [0]]]) {
            const g = at(l, r), one = wvPwChart(run(2010, [...l, ...r]), 300, 48, 7, 5.4, 3);
            expect(g.sides).to.have.length(1);
            expect([g.bars, g.left, g.right, g.grid]).to.deep.equal([one.bars, one.left, 0, one.grid]);
        }
        expect(at([8], [40]).sides).to.have.length(2);
        expect(at([40], [8]).sides).to.have.length(2);
    });
    it("a bar of several years that holds the last of the first side is of the first", () => {
        const g = wvPwChartSides(run(1900, Array.from({ length: 124 }, (_, i) => (i < 100 ? 1 : 30))), 1999, 120, 48, 7, 5.4, 3), b = g.bars.find((x) => x.from <= 1999 && x.to >= 1999)!;
        expect(g.bin).to.be.above(1);
        expect(g.sides).to.have.length(2);
        expect(b.sx).to.be.below(g.sides[0].x1);
    });
});

describe("lib/people-works -- wvPwAxisYears(): the years under their bars (chartaxis143)", () => {
    const LW = 26.5, GAP = 8;
    const at = (n: number, w: number) => {
        const g = wvPwBars(Array.from({ length: n }, (_, i) => ({ year: 2025 - n + i, n: 1 + (i % 7) })), w, 30);
        return { g, l: wvPwAxisYears(g.bars, LW, GAP) };
    };
    const mid = (b: { x: number; w: number }) => b.x + b.w / 2;

    // [years, width, the years written, the first and the last held at the chart's ends]
    for (const [n, w, years, held] of [
        [1, 176, "2024", ""], [1, 1000, "2024", ""],
        [5, 176, "2020 2024", ""], [5, 1000, "2020 2024", ""],
        [18, 176, "2007 2024", "start end"], [18, 1000, "2007 2010 2015 2020 2024", ""],
        [60, 176, "1965 2000 2024", "start end"], [60, 1000, "1965 1970 1975 1980 1985 1990 1995 2000 2005 2010 2015 2020 2024", "start end"],
    ] as Array<[number, number, string, string]>) it(n + " years at " + w + " px: " + years, () => {
        const { g, l } = at(n, w);
        expect(l.map((p) => p.year).join(" ")).to.equal(years);
        expect(l.map((p) => p.held).filter(Boolean).join(" ")).to.equal(held);
        const ends = [[l[0], g.bars[0]], [l[l.length - 1], g.bars[g.bars.length - 1]]] as const;
        for (const [p, b] of ends) expect(p.cx).to.equal(Math.min(Math.max(mid(b), LW / 2), g.width - LW / 2));
        l.forEach((p, i) => {
            expect(p.cx - LW / 2).to.be.at.least(0);
            expect(p.cx + LW / 2).to.be.at.most(g.width);
            if (i) expect(p.cx - l[i - 1].cx - LW, l[i - 1].year + " and " + p.year).to.be.at.least(GAP);
        });
    });

    it("no room for the two under their bars: one at each end; no bar: nothing", () => {
        const { g, l } = at(2, 64);
        expect(l).to.deep.equal([{ year: 2023, cx: LW / 2, held: "start" }, { year: 2024, cx: g.width - LW / 2, held: "end" }]);
        expect(wvPwAxisYears([], LW, GAP)).to.deep.equal([]);
    });
    it("a year inside a grouped bar is at its share of the slot", () => { expect(at(60, 176).l.find((p) => p.year === 2000)!.cx).to.equal(88.75); });
});

describe("lib/people-works -- the oldest works in one bar, the axis cut after it (oldbar357)", () => {
    const LW = 26.5, GAP = 8, OLD = [[1882, 1], [1963, 1], [1981, 1], [1990, 1]].map(([year, n]) => ({ year, n }));
    const even = Array.from({ length: 34 }, (_, i) => ({ year: 1993 + i, n: 1 + (i * 7) % 19 })), years = [...OLD, ...even];
    for (const w of [120, 324, 854]) it("at " + w + " px: one bar, a gap, then the years at one even scale", () => {
        const g = wvPwBars(years, w, 48, 1993), [o, ...rest] = g.bars;
        expect([o.from, o.to, o.n, o.old, o.sx]).to.deep.equal([1882, 1992, 4, true, 0]);
        expect(rest.some((b) => b.old)).to.equal(false);
        expect([rest[0].from, rest[rest.length - 1].to]).to.deep.equal([1993, 2026]);
        expect(rest[0].sx - o.slot).to.equal(WV_PW_CUT);
        rest.forEach((b, i) => { expect(b.slot).to.equal(rest[0].slot); if (i) expect(b.sx - rest[i - 1].sx).to.equal(b.slot); });
        expect(g.width).to.equal(rest[rest.length - 1].sx + rest[0].slot);
        expect(g.width).to.be.at.most(w);
        expect(g.bars.reduce((n, b) => n + b.n, 0)).to.equal(years.reduce((n, y) => n + y.n, 0));
        expect(o.w, "wide enough to press").to.be.at.least(6);
        expect(o.x + o.w).to.be.at.most(o.slot);
        expect(rest[0].slot, "wider than on one axis").to.be.at.least(wvPwBars(years, w, 48).bars[0].slot);
        expect(o.h).to.equal(Math.max(2, Math.round(4 / g.max * 48)));
    });
    it("no year asked for, or none before it: the chart as it was", () => {
        for (const w of [120, 324, 854]) for (const old of [0, 1882, 1800]) expect(wvPwBars(years, w, 48, old)).to.deep.equal(wvPwBars(years, w, 48));
    });
    it("two scales: the bar of the oldest is of the first, the second starts at its own first bar", () => {
        const g = wvPwChartSides([...OLD, ...even.map((y) => ({ year: y.year, n: y.year <= 2012 ? 2 : 90 }))], 2012, 324, 48, 7, 5.4, 3, 1993);
        expect(g.sides).to.have.length(2);
        expect(g.sides[0].max).to.equal(4);
        const b = g.bars.find((x) => x.from === 2013)!;
        expect(g.sides[1].x0).to.equal(b.sx + 1);
        expect(g.bars[0].h).to.equal(48);
        expect(g.left + g.width + g.right).to.be.at.most(324);
    });
    it("the years under it: its own words first, round years of the even part alone, none touching", () => {
        for (const w of [160, 324, 854]) {
            const g = wvPwBars(years, w, 48, 1993), wide = 62, l = wvPwAxisYears(g.bars, LW, GAP, wide);
            expect(l[0].year).to.equal(1882);
            expect(l[0].cx - wide / 2).to.be.at.least(0);
            expect(l[l.length - 1].year).to.equal(2026);
            l.slice(1).forEach((p, i) => { expect(p.year).to.be.at.least(1993); expect(p.cx - LW / 2 - (l[i].cx + (i ? LW : wide) / 2), w + ": " + p.year).to.be.at.least(GAP); });
            if (w > 160) expect(l.length).to.be.above(2);
        }
    });
});

describe("lib/people-works -- wvPwBars(): the chart's geometry", () => {
    const Y = (pairs: Array<[number, number]>) => pairs.map(([year, n]) => ({ year, n }));

    it("one slot per year of the span, whole pixels; a bar only for a year with works; the tallest at the full height", () => {
        const g = wvPwBars(Y([[2001, 1], [2003, 4], [2008, 2]]), 176, 40);
        expect(g.bin).to.equal(1);
        expect(g.bars.map((b) => b.from)).to.deep.equal([2001, 2002, 2003, 2004, 2005, 2006, 2007, 2008]);
        expect(g.bars.map((b) => b.n)).to.deep.equal([1, 0, 4, 0, 0, 0, 0, 2]);
        for (const b of g.bars) {
            for (const v of [b.x, b.w, b.h, b.slot]) expect(Number.isInteger(v), JSON.stringify(b)).to.equal(true);
            expect(b.x + b.w).to.be.at.most(g.width);
        }
        expect(g.bars.filter((b) => b.h > 0)).to.have.length(3);
        expect(g.bars[2].h).to.equal(40);
        expect(g.bars[0].h).to.equal(10);
        expect(g.width).to.be.at.most(176);
    });

    it("a bar is never thicker than 24 px, and two bars keep a gap", () => {
        const g = wvPwBars(Y([[2020, 3], [2021, 1]]), 300, 40);
        expect(g.bars.map((b) => b.w)).to.deep.equal([24, 24]);
        expect(g.bars[1].x - (g.bars[0].x + g.bars[0].w)).to.be.at.least(2);
    });

    it("the slots share the whole width: the chart reaches the width given, short of it by under a pixel per slot; each bar in the middle of its slot (MJT 2026-12-22 08:07)", () => {
        const g = wvPwBars(Y([[2005, 2], [2013, 5], [2022, 1]]), 930, 40);
        expect(g.bars).to.have.length(18);
        expect(g.width).to.be.at.most(930);
        expect(g.width).to.be.above(930 - 18);
        for (const b of g.bars) {
            expect(b.w).to.be.at.most(24);
            expect(Math.abs((b.x - b.sx) - (b.sx + b.slot - (b.x + b.w)))).to.be.at.most(1);
        }
    });

    it("a work alone among many still shows: at least 2 px high", () => {
        const g = wvPwBars(Y([[2001, 1], [2002, 200]]), 100, 40);
        expect(g.bars[0].h).to.equal(2);
    });

    it("more years than the width holds: years grouped into equal bins, the chart within the width", () => {
        const g = wvPwBars(Y([[1800, 1], [1900, 2], [2025, 5]]), 176, 40);
        expect(g.bin).to.be.above(1);
        expect(g.width).to.be.at.most(176);
        expect(g.bars[0].from).to.equal(1800);
        expect(g.bars[g.bars.length - 1].to).to.equal(2025);
        expect(g.bars.reduce((a, b) => a + b.n, 0)).to.equal(8);
        for (const b of g.bars) expect(b.slot).to.be.at.least(3);
    });

    it("one year: one bar; no width: nothing breaks", () => {
        expect(wvPwBars(Y([[2010, 2]]), 176, 40).bars).to.have.length(1);
        expect(wvPwBars(Y([[2010, 2], [2012, 1]]), 0, 40).width).to.be.at.most(9);
        expect(wvPwBars([], 176, 40).bars).to.deep.equal([]);
    });

    it("the bar's outline: rounded at the top when it is wide enough, square at the baseline", () => {
        expect(wvPwBarPath(10, 30, 8, 10)).to.equal("M10 40V32Q10 30 12 30H16Q18 30 18 32V40Z");
        expect(wvPwBarPath(10, 30, 3, 10)).to.equal("M10 40V30H13V40Z");
        expect(wvPwBarPath(10, 38, 8, 2)).to.equal("M10 40V38H18V40Z");
    });
    it("a narrow slot keeps a gap of one pixel, not two", () => { expect(wvPwBars(Y([[1981, 1], [2020, 1]]), 176, 40).bars[0]).to.include({ slot: 4, w: 3 }); });
});

// MJT 2026-12-27, on a bar 2-3 px wide: "I cannot see that I have filtered by a year".
describe("lib/people-works -- wvPwPicks(): the chosen years under their bars", () => {
    const bars = Array.from({ length: 11 }, (_, i) => ({ from: 2010 + i, to: 2010 + i, cx: 10 + i * 18 }));
    const of = (...spans: [number, number][]) => wvPwPicks(bars, spans, { one: 26, two: 56, width: 200, gap: 5 });
    const said = (...spans: [number, number][]) => of(...spans).map((p) => p.text).join(" ");
    it("one year, in the middle of its bar; at the ends inside the chart", () => {
        expect(of([2015, 2015])).to.deep.equal([{ text: "2015", x0: 87, x1: 113 }]);
        expect(of([2010, 2010])[0].x0).to.equal(0);
        expect(of([2020, 2020])[0].x1).to.equal(200);
    });
    it("a span: its first and its last; close together, in one", () => {
        expect(said([2011, 2018])).to.equal("2011 2018");
        expect(said([2014, 2015])).to.equal("2014–2015");
        expect(said([2014, 2014], [2015, 2015]), "two presses side by side").to.equal("2014–2015");
        expect(said([1990, 2012]), "from before the chart").to.equal("2010 2012");
    });
    it("two that would touch: the first; none in the chart: nothing", () => {
        expect(said([2018, 2018], [2011, 2011])).to.equal("2011 2018");
        expect(said([2011, 2011], [2013, 2013], [2018, 2018])).to.equal("2011 2013 2018");
        expect(said([2012, 2012], [2014, 2015])).to.equal("2012");
        expect(said([1990, 1995])).to.equal("");
    });
    it("a grouped bar: the year chosen, under the bar that holds it", () => {
        const l = wvPwPicks([{ from: 1990, to: 1994, cx: 40 }, { from: 1995, to: 1999, cx: 100 }], [[1997, 1997]], { one: 26, two: 56, width: 200, gap: 5 });
        expect(l).to.deep.equal([{ text: "1997", x0: 87, x1: 113 }]);
    });
});
