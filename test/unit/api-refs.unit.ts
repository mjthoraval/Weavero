// What Zotero.Weavero.api getReferences and getCitedBy answer (src/lib/api-refs.ts; docs/plugin-api.md, "References and citing
// papers"): one form of a work in both, services as a list, nothing said that is not known. Invented works only.
import { expect } from "chai";
import { wvArArgs, wvArCiting, wvArIso, wvArMatch, wvArOfCited, wvArOfCrossref, wvArOfPrinted, wvArPage, wvArShown, wvArStampTime, wvArWork } from "../../src/lib/api-refs";
import { wvRefVolPages } from "../../src/lib/ref-match";
import { wvRoDoc, wvRoNamed, wvRoRead, wvRoRefs } from "../../src/lib/ref-online";

const WORK = ["authors", "authorsComplete", "doi", "ids", "journal", "pages", "title", "volume", "year"];
const co = (id: string, o: object = {}) => ({ id, doi: "", title: "Work " + id, year: "2023", authors: ["Ben Oakfield", "Cy Marsh"], pub: "Test Physics", ...o });
const ro = (o: object = {}) => ({ doi: "", author: "", year: "", title: "", journal: "", volume: "", page: "", raw: "", label: "", guess: false, ...o });

describe("lib/api-refs — a work, the same in both answers", () => {
    it("has every field, null or empty for what is not known", () => {
        expect(wvArWork({})).to.deep.equal({ title: null, year: null, authors: [], authorsComplete: false, journal: null, volume: null, pages: null, doi: null, ids: {} });
    });
    it("every source gives the same names", () => {
        for (const w of [wvArOfPrinted("Lund, A. 2012 Drops spreading on a cooled plate. J. Test Mech. 701, 31-50."), wvArOfCited(co("W8")), wvArOfCrossref(ro({ author: "Lund" }))])
            expect(Object.keys(w).sort()).to.deep.equal(WORK);
    });
    it("a printed reference: what its text says, the first author alone and said so", () => {
        expect(wvArOfPrinted("[1] Lund, A. & Mori, T. 2012 Drops spreading on a cooled plate in dry air. J. Test Mech. 701, 31-50. doi:10.5555/jtm.2012.31")).to.deep.equal({
            title: "Drops spreading on a cooled plate in dry air", year: 2012, authors: ["Lund"], authorsComplete: false, journal: null, volume: "701", pages: "31-50", doi: "10.5555/jtm.2012.31", ids: {},
        });
    });
    it("a printed reference: an article number as it is printed", () => {
        const w = wvArOfPrinted("Perez, L. 2014 Bubbles rising in a viscous liquid. J. Test Mech. 958, A24.");
        expect([w.volume, w.pages]).to.deep.equal(["958", "A24"]);
    });
    it("a printed reference: a double volume whole; a range elsewhere in the text is none; the year after the pages is no page", () => {
        const of = (t: string) => { const w = wvArOfPrinted(t); return [w.year, w.volume, w.pages]; };
        expect(of("Lund, A. Slow drops. J. Test Mech. 12-13, 45-60 (2012).")).to.deep.equal([2012, "12-13", "45-60"]);
        expect(of("Lund, A. Slow drops. J. Test Mech. 12 – 13(4), 45 (2012).")).to.deep.equal([2012, "12-13", "45"]);
        expect(of("Lund, A. Drops of 5-8 mm on a plate. J. Test Mech. 8, 31 (2012).")).to.deep.equal([2012, "8", "31"]);
        expect(of("Lund, A. Slow drops on a plate. J. Test Mech., pp. 31-50, 2012.")).to.deep.equal([2012, null, null]);
    });
    it("a printed reference: only letters and digits of a volume and a page reach the expression that finds them", () => {
        const of = (t: string) => { const e = "Lund, A. 2012 Drops spreading on a cooled plate. J. Test Mech. " + t, w = wvArOfPrinted(e); return [wvRefVolPages(e), w.volume, w.pages]; };
        expect(of("958, A24.")).to.deep.equal([["958|a24"], "958", "A24"]);
        expect(of("12-13, 45-60.")).to.deep.equal([["13|45"], "12-13", "45-60"]);
        expect(of("8, S1-S9.")).to.deep.equal([["8|s1"], "8", "S1-S9"]);
        expect(of("7, e0123.")).to.deep.equal([["7|e0123"], "7", "e0123"]);
        for (const t of ["12(3+4), 5.", "12, 5*.", "12, 5|6.", "12, 5(6.", "12, 5[6.", "12, 5\\6.", "12, 5+6?."]) {
            const [keys, volume, pages] = of(t);
            for (const k of keys as string[]) expect(k, t).to.match(/^[a-z0-9]+\|[a-z0-9]+$/);
            expect([volume, pages], t).to.deep.equal(["12", "5"]);
        }
    });
    it("a printed reference: two years, two DOIs or two places say nothing sure", () => {
        const w = wvArOfPrinted("Mori, T. 1998, 2004 Some lectures. doi:10.5555/one.1 doi:10.5555/two.2");
        expect([w.year, w.doi]).to.deep.equal([null, null]);
        expect(wvArOfPrinted("Mori, T. 1966, 9, 1153; 12, 77").volume).to.equal(null);
    });
    it("a printed reference: the year in brackets counts before a number that looks like one", () => {
        expect(wvArOfPrinted("Mori, T. Test Lett. 12, 1802 (2004)").year).to.equal(2004);
    });
    it("Crossref's: all the authors when it gives them all, the DOI only when it is checked", () => {
        const w = wvArOfCrossref(ro({ doi: "10.5555/a.1", author: "Lund, A., Mori, T.-K. & Perez Test Group", names: ["A. Lund", "T.-K. Mori", "Perez Test Group"], year: "2012", title: "Slow drops", journal: "J. Test Mech.", volume: "7", page: "31" }));
        expect(w).to.deep.equal({ title: "Slow drops", year: 2012, authors: ["A. Lund", "T.-K. Mori", "Perez Test Group"], authorsComplete: true, journal: "J. Test Mech.", volume: "7", pages: "31", doi: "10.5555/a.1", ids: {} });
        expect(wvArOfCrossref(ro({ doi: "10.5555/a.1", author: "Lund", guess: true })).doi).to.equal(null);
        const cut = wvArOfCrossref(ro({ author: "Lund, A., Mori, T. et al.", names: ["A. Lund", "T. Mori", "et al."] }));
        expect([cut.authors, cut.authorsComplete], "more than are kept").to.deep.equal([["A. Lund", "T. Mori"], false]);
    });
    // apinames359: every comma was taken for the end of a name, and "Adams, John" was two authors.
    it("Crossref's: the publisher's own text of the authors is one entry, as given, and never said to be all", () => {
        for (const t of ["Adams", "Adams, John", "Adams, J", "Adams, J.K", "Adams, J.", "Adams, J. & Brown, K", "Adams, J., & Brown, K.", "Adams, J. and Brown, K.", "Adams, J., Brown, K. & Clark, L.", "Adams, J. et al.", "김, 철. & Adams, J."]) {
            const w = wvArOfCrossref(ro({ author: t }));
            expect([w.authors, w.authorsComplete], t).to.deep.equal([[t], false]);
        }
    });
    it("Crossref's: the names of a paper's own record, whatever they hold, one an author", () => {
        const of = (author: unknown, own = "Adams, John") => {
            const r = wvRoNamed(wvRoRefs({ message: { reference: [{ DOI: "10.5555/a.1", author: own }] } })!, { message: { items: [{ DOI: "10.5555/a.1", title: ["Slow drops"], author }] } })!;
            const w = wvArOfCrossref(r[0]);
            // The same once kept on disk and read again.
            const back = wvRoRead(JSON.parse(JSON.stringify(wvRoDoc({ doi: "10.5555/p", at: 1e12, date: "2026-12-27", refs: r, unknown: false, short: false, unsure: false }))), "10.5555/p", 1e12)!;
            expect(wvArOfCrossref(back.refs[0])).to.deep.equal(w);
            return [w.authors, w.authorsComplete];
        };
        expect(of([{ family: "김", given: "철" }, { family: "Adams", given: "john" }])).to.deep.equal([["철. 김", "J. Adams"], true]);
        expect(of([{ family: "Adams, Jr.", given: "John" }, { name: "Drops, Jets & Sprays Test Group" }, { family: "王", given: "小明" }])).to.deep.equal([["J. Adams, Jr.", "Drops, Jets & Sprays Test Group", "王小明"], true]);
        expect(of([{ family: "Adams", given: "John" }]), "an only author").to.deep.equal([["J. Adams"], true]);
        expect(of([{ family: "Adams", given: "John" }, { name: "et al." }])).to.deep.equal([["J. Adams"], false]);
        expect(of(Array.from({ length: 25 }, (_x, i) => ({ family: "Name" + i, given: "A" })), "Name0"), "more than are kept").to.deep.equal([Array.from({ length: 20 }, (_x, i) => "A. Name" + i), false]);
        for (const x of [{}, null, "Brown, K.", { sequence: "additional" }]) expect(of([{ family: "Adams", given: "John" }, x]), "an author it does not name").to.deep.equal([["J. Adams"], false]);
        expect(of([...Array.from({ length: 20 }, (_x, i) => ({ family: "Name" + i, given: "A" })), {}], "Name0")).to.deep.equal([Array.from({ length: 20 }, (_x, i) => "A. Name" + i), false]);
        expect(of(Array.from({ length: 20 }, (_x, i) => ({ family: "Name" + i, given: "A" })), "Name0")[1], "as many as are kept").to.equal(true);
        expect(of([]), "a record without authors").to.deep.equal([["Adams, John"], false]);
    });
    it("Crossref's: names that are damaged on disk are left, the text stays", () => {
        for (const names of [[" "], ["", "J. Adams"], ["J. Adams", 4], ["J. Adams", null], { 0: "J. Adams" }, "J. Adams", 7, null, []]) {
            const doc = { ...wvRoDoc({ doi: "10.5555/p", at: 1e12, date: "2026-12-27", refs: [], unknown: false, short: false, unsure: false }), refs: [{ ...ro({ author: "Adams, J. & Brown, K." }), names }] };
            const w = wvArOfCrossref(wvRoRead(doc, "10.5555/p", 1e12)!.refs[0]);
            expect([w.authors, w.authorsComplete], JSON.stringify(names)).to.deep.equal([["Adams, J. & Brown, K."], false]);
        }
    });
    it("a year with a letter is that year; five digits are none", () => {
        const of = (year: string) => wvArOfCrossref(wvRoRefs({ message: { reference: [{ author: "Adams", year }] } })![0]).year;
        expect(["2015", "2015a", "2015b.", "(2015a)", "20151"].map(of)).to.deep.equal([2015, 2015, 2015, 2015, null]);
        expect(["2015a", " 2015 ", "20151", "a2015"].map((year) => wvArWork({ year }).year)).to.deep.equal([2015, 2015, null, null]);
    });
    it("Crossref's: a reference it gives as printed is read as a printed one", () => {
        expect(wvArOfCrossref(ro({ raw: "Lund, A. 2012 Drops spreading on a cooled plate. J. Test Mech. 701, 31-50." }))).to.include({ year: 2012, volume: "701", title: "Drops spreading on a cooled plate" });
    });
    it("OpenAlex's: its number under ids, the authors said cut when they may be", () => {
        const w = wvArOfCited(co("W8817002", { doi: "10.5555/tp.2023.4", volume: "3", pages: "1-9" }));
        expect(w).to.deep.equal({ title: "Work W8817002", year: 2023, authors: ["Ben Oakfield", "Cy Marsh"], authorsComplete: true, journal: "Test Physics", volume: "3", pages: "1-9", doi: "10.5555/tp.2023.4", ids: { openalex: "W8817002" } });
        expect(wvArOfCited(co("W1"), 2).authorsComplete).to.equal(false);
        expect(wvArOfCited(co("W1", { authors: [] })).authorsComplete).to.equal(false);
        expect(wvArOfCited(co("2023TestPh...3....1O")).ids, "another service's number is not OpenAlex's").to.deep.equal({});
    });
});

describe("lib/api-refs — arguments, pages, times", () => {
    const item = { groupID: null, key: "ABCD2345" };
    it("limit 200 and offset 0 by default, 1,000 at most", () => {
        expect(wvArArgs({ item })).to.deep.equal({ item, limit: 200, offset: 0 });
        expect(wvArArgs({ item: { key: "ABCD2345" }, limit: 1000, offset: 40 })).to.deep.equal({ item, limit: 1000, offset: 40 });
    });
    it("anything else is a bad argument, never a throw", () => {
        const bad = { get item() { throw new Error("boom"); } };
        for (const a of [undefined, null, 4, {}, { item: { key: 4 } }, { item, limit: 0 }, { item, limit: 1001 }, { item, limit: 1.5 }, { item, limit: "3" }, { item, offset: -1 }, { item, offset: 0.5 }, { item, offset: "2" }, bad])
            expect(wvArArgs(a)).to.equal(null);
    });
    it("total is of the whole list, truncated when more follow", () => {
        const l = [1, 2, 3, 4, 5];
        expect(wvArPage(l, 2, 0)).to.deep.equal({ total: 5, truncated: true, rows: [1, 2] });
        expect(wvArPage(l, 2, 3)).to.deep.equal({ total: 5, truncated: false, rows: [4, 5] });
        expect(wvArPage(l, 2, 9)).to.deep.equal({ total: 5, truncated: false, rows: [] });
    });
    it("a time is a full ISO time or null", () => {
        expect(wvArIso(Date.UTC(2026, 11, 20, 9, 14))).to.equal("2026-12-20T09:14:00.000Z");
        expect(wvArIso("2026-12-15"), "a day alone").to.equal("2026-12-15T00:00:00.000Z");
        for (const x of [0, NaN, -1, "", "soon", null, undefined, 9e18]) expect(wvArIso(x as number)).to.equal(null);
    });
    it("the time of the file a list was read from, by its stamp", () => {
        expect(wvArStampTime("sdt:1234:1766222040000")).to.equal(1766222040000);
        expect(wvArStampTime("ft:12:1766222040000")).to.equal(1766222040000);
        for (const s of ["", "none", "sdt:12"]) expect(wvArStampTime(s)).to.equal(0);
    });
});

describe("lib/api-refs — matches and rows", () => {
    it("sure, unsure, a chapter's book, or not in the libraries", () => {
        expect(wvArMatch(null)).to.deep.equal({ match: null, ids: [] });
        expect(wvArMatch({ ids: [4, 9] })).to.deep.equal({ match: "sure", ids: [4, 9] });
        expect(wvArMatch({ ids: [4], book: true })).to.deep.equal({ match: "book", ids: [4] });
        // Unsure: every item it may be, the shown one first.
        expect(wvArMatch({ ids: [4, 9], amb: [4, 12, 15] })).to.deep.equal({ match: "unsure", ids: [4, 9, 12, 15] });
        expect(wvArMatch({ ids: [4], amb: [4, 12], book: true }).match).to.equal("unsure");
    });
    it("a DOI line split off its reference is a row only when it names an item its neighbours do not", () => {
        expect(wvArShown([false, true, false], [1, 1, 2])).to.deep.equal([true, false, true]);
        expect(wvArShown([false, true, false], [1, 5, 2])).to.deep.equal([true, true, true]);
        expect(wvArShown([false, true], [1, null])).to.deep.equal([true, false]);
    });
    const work = (ids: number[], att: number, year: number) => ({ ids, att, src: "sdt", year, ct: "" });
    it("citing papers: one row a paper, newest first, saying who told", () => {
        const yours = [work([10, 11], 100, 2024), work([20], 200, 2019)];
        const rows = wvArCiting(yours, [co("W1", { year: "2024" }), co("W2", { year: "2023" }), co("W3", { year: "2020" })], new Map([["W1", { ids: [11] }], ["W3", { ids: [30] }]]), "openalex");
        expect(rows.map((r) => [r.from, r.ids, r.att, r.co && r.co.id])).to.deep.equal([
            [["pdf", "openalex"], [10, 11], 100, "W1"], [["openalex"], [], 0, "W2"], [["openalex"], [30], 0, "W3"], [["pdf"], [20], 200, null],
        ]);
    });
    it("citing papers: one OpenAlex lists twice is one row; an unsure match gives no item", () => {
        const rows = wvArCiting([], [co("W1"), co("W2"), co("W4")], new Map<string, { ids: number[]; amb?: number[] }>([["W1", { ids: [30] }], ["W2", { ids: [30] }], ["W4", { ids: [40], amb: [40, 50] }]]), "openalex");
        expect(rows.map((r) => [r.co!.id, r.ids])).to.have.deep.members([["W1", [30]], ["W4", []]]);
    });
    it("citing papers: without a service's list, those of the libraries alone, in their order", () => {
        const yours = [work([10], 100, 2024), work([20], 200, 2019)];
        expect(wvArCiting(yours, [], new Map(), "openalex").map((r) => r.ids[0])).to.deep.equal([10, 20]);
    });
});
