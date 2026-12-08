// Node-tier unit tests for what the Researchers tab's right pane shows of a
// researcher's items in your libraries (src/lib/people-works.ts; MJT 2026-12-02,
// on the pane's long plain list of titles with its duplicates: "This is completely
// useless. Please find better data to display in a better graphical design").
// The works -- copies in several libraries counted once --, their years, the
// co-authors, venues and collections they share, the latest ones; and the bar
// chart's geometry. Invented records only.
import { expect } from "chai";
import { WvPwItem, wvPwBars, wvPwBarPath, wvPwDoi, wvPwSummarize } from "../../src/lib/people-works";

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
        expect(wvPwDoi("")).to.equal("");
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

describe("lib/people-works -- wvPwSummarize(): co-authors, venues, collections", () => {
    const carl = { last: "Coauthor", first: "Carl" };
    const carlI = { last: "Coauthor", first: "C." };
    const me = { last: "Testworks", first: "Wanda" };
    const meI = { last: "Testworks", first: "W." };

    it("co-authors by the works they share with the researcher, the copies of a work once; never the researcher, under any form", () => {
        const s = wvPwSummarize([
            yr(2001, { title: "A", authors: [me, carl] }), yr(2001, { title: "A", lib: 3, mine: false, authors: [meI, carlI] }),
            yr(2002, { title: "B", authors: [meI, carlI, { last: "Bird", first: "James" }] }),
            yr(2003, { title: "C", authors: [{ last: "Bird", first: "J." }, me] }),
            yr(2004, { title: "D", authors: [me, { last: "Zed", first: "Zoe" }] }),
        ], [me]);
        expect(s.coauthors.map((c) => [c.last, c.first, c.n])).to.deep.equal([["Bird", "James", 2], ["Coauthor", "Carl", 2], ["Zed", "Zoe", 1]]);
        expect(s.coauthors.map((c) => c.label)).to.deep.equal(["Bird", "Coauthor", "Zed"]);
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
