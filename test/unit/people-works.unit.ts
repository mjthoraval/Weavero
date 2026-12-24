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
import { WV_PW_TAB_CAPS, WvPwItem, wvPwCount, wvPwKeyOf, wvPwBars, wvPwBarPath, wvPwDoi, wvPwFit, WvPwFitList, wvPwGrid, wvPwGridMost, wvPwListExtra, wvPwListSteps, wvPwPlotOf, wvPwSummarize } from "../../src/lib/people-works";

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
        expect(wvPwDoi("doi:10.1017/jfm.2020.1")).to.equal("10.1017/jfm.2020.1");
        expect(wvPwDoi("not a doi")).to.equal("");
        // An address read back: its escapes undone, as Add does from a Citing Papers row's menu; a bare DOI's "%" is its own.
        const old = "10.1002/(sici)1097-0363(19990815)30:7<835::aid-fld867>3.0.co;2-#";
        expect(wvPwDoi(wvDoiUrl(old)), "Citing Papers' address").to.equal(old);
        expect(wvPwDoi(wvRefDoiUrl(old)), "References' address").to.equal(old);
        expect(wvPwDoi("https://doi.org/10.5555/50%off"), "no escape").to.equal("10.5555/50%off");
        expect(wvPwDoi("10.5555/a%23")).to.equal("10.5555/a%23");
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
});
