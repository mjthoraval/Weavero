// The papers a researcher's page is about (scope140, src/lib/people-scope.ts): the choice read from the funnel's marks,
// one count per paper, and the authors of a paper told apart from OpenAlex's list and your copies' creators.
import { expect } from "chai";
import { WvScPaper, wvScAll, wvScAuthors, wvScChip, wvScCoKey, wvScCounts, wvScModel, wvScNames, wvScPass, wvScPercent, wvScPress, wvScShare, wvScSummary, wvScTypeButtons, wvScTypes } from "../../src/lib/people-scope";
import { wvPpWorkItemType, wvPpWorkListType } from "../../src/lib/people-sources";

const none = { inc: [] as string[], exc: [] as string[] };
const paper = (kind: string, year: number | null, venue: string, co: Array<[string, string]>, more: Partial<WvScPaper> = {}): WvScPaper =>
    Object.assign({ kind, year, venue, authors: [["Winterfold", "Ada"], ...co].map(([last, first]) => ({ last, first })), coll: [] as number[], mine: kind !== "web", groups: false, copies: kind === "web" ? 0 : 1 }, more);
const SELF = [{ last: "Winterfold", first: "Ada" }];

describe("the choice of papers of a researcher's page", () => {
    it("a paper passes by its mark: shown alone, hidden, both", () => {
        expect(wvScPass(none, "pdf")).to.equal(true);
        expect(wvScPass({ inc: ["pdf", "nopdf"], exc: [] }, "web")).to.equal(false);
        expect(wvScPass({ inc: [], exc: ["web"] }, "web")).to.equal(false);
        expect(wvScPass({ inc: ["pdf"], exc: ["pdf"] }, "pdf")).to.equal(false);
        expect(wvScAll(none)).to.equal(true);
        expect(wvScAll({ inc: [], exc: ["pdf"] })).to.equal(false);
    });

    it("a chip: nothing chosen, its part alone, hidden, some of its marks; a mark no paper has does not count", () => {
        const counts = { pdf: 3, nopdf: 5, web: 4 };
        expect(wvScChip("lib", none, counts)).to.deep.equal({ n: 8, shown: 8, state: "", marks: [{ kind: "pdf", on: true }, { kind: "nopdf", on: true }] });
        expect(wvScChip("lib", { inc: ["pdf", "nopdf"], exc: [] }, counts).state).to.equal("in");
        expect(wvScChip("oa", { inc: ["pdf", "nopdf"], exc: [] }, counts)).to.include({ n: 4, shown: 0, state: "" });
        expect(wvScChip("oa", { inc: [], exc: ["web"] }, counts).state).to.equal("out");
        expect(wvScChip("lib", { inc: ["pdf"], exc: [] }, counts)).to.include({ n: 8, shown: 3, state: "some" });
        expect(wvScChip("lib", { inc: [], exc: ["nopdf"] }, counts)).to.include({ shown: 3, state: "some" });
        expect(wvScChip("lib", { inc: ["pdf"], exc: [] }, { pdf: 3, web: 1 })).to.include({ n: 3, shown: 3, state: "in" });
        expect(wvScChip("lib", none, { web: 1 })).to.include({ n: 0, shown: 0, state: "" });
    });

    it("the authors: a copy's initials are OpenAlex's full name; one id is one person; a co-author your copy adds; never the last name alone", () => {
        const [a, b, c] = wvScAuthors([
            { oa: [{ name: "Ada Winterfold", id: "1" }, { name: "Jing Wang", id: "2" }], copies: [[{ last: "Winterfold", first: "A." }, { last: "Wang", first: "J." }, { last: "Okafor", first: "Ngozi" }]] },
            { oa: [{ name: "J. Wang", id: "2" }, { name: "Jun Wang", id: "3" }], copies: [] },
            { oa: [], copies: [[{ last: "Wang", first: "Hui" }], [{ last: "Wang", first: "H." }]] },
        ], new Set(["1"]));
        expect(a.map(wvScCoKey)).to.deep.equal(["Winterfold, Ada", "Wang, Jing", "Okafor, Ngozi"]);
        expect(a.map((x) => x.self)).to.deep.equal([true, false, undefined]);
        expect(b.map(wvScCoKey)).to.deep.equal(["Wang, Jing", "Wang, Jun"], "the id's fullest name; Jun another person");
        expect(c.map(wvScCoKey)).to.deep.equal(["Wang, Hui"], "two copies, one person");
    });

    it("the overview of each choice: every paper once, the years with yours, co-authors the same people in every choice", () => {
        const m = wvScModel([
            paper("pdf", 2019, "Splash", [["Bellamy", "Iris"]], { coll: [7, 7], copies: 2 }),
            paper("nopdf", 2019, "splash", [["Bellamy", "I."]], { coll: [8], groups: true }),
            paper("web", 2019, "Splash", [["Bellamy", "Iris"], ["Okafor", "Ngozi"]]),
            paper("web", null, "Bubble Physics", []),
        ], SELF);
        expect(wvScCounts(m)).to.deep.equal({ pdf: 1, nopdf: 1, web: 2 });
        const all = wvScSummary(m, none), oa = wvScSummary(m, { inc: ["web"], exc: [] }), lib = wvScSummary(m, { inc: [], exc: ["web"] });
        expect([all.works, lib.works, oa.works]).to.deep.equal([4, 2, 2]);
        expect(all.years).to.deep.equal([{ year: 2019, n: 3, lib: 2 }]);
        expect(oa.years).to.deep.equal([{ year: 2019, n: 1, lib: 0 }]);
        expect(all.venues).to.deep.equal([{ name: "Splash", n: 3 }, { name: "Bubble Physics", n: 1 }]);
        expect([all.mine, all.groups, all.items]).to.deep.equal([2, 1, 3]);
        expect(all.collections).to.deep.equal([{ id: 7, n: 1 }, { id: 8, n: 1 }]);
        expect(oa.collections).to.deep.equal([]);
        const names: Record<number, string> = { 7: "Splashes", 8: "drops" };
        expect(wvScSummary(m, none, undefined, (id) => names[id]).collections, "as many papers: by name").to.deep.equal([{ id: 8, n: 1 }, { id: 7, n: 1 }]);
        expect(all.coauthors.map((c) => [wvScCoKey(c), c.n])).to.deep.equal([["Bellamy, Iris", 3], ["Okafor, Ngozi", 1]]);
        expect(lib.coauthors.map((c) => [wvScCoKey(c), c.n])).to.deep.equal([["Bellamy, Iris", 2]]);
        expect(m.co.map((s) => [...s].sort())).to.deep.equal([["Bellamy, Iris"], ["Bellamy, Iris"], ["Bellamy, Iris", "Okafor, Ngozi"], []]);
    });

    it("how much of it you have: of the works listed; of a list read in part, only of the years read whole", () => {
        const some = (kind: string, year: number | null, n: number) => Array.from({ length: n }, () => ({ kind, year }));
        const papers = [...some("pdf", 2020, 4), ...some("nopdf", 2018, 6), ...some("web", 2019, 10), ...some("pdf", 2015, 3), ...some("web", 2015, 1), ...some("nopdf", 1999, 20), ...some("pdf", null, 1)];
        expect(wvScShare(papers)).to.deep.equal({ n: 34, of: 45 });
        // Before 2015 your papers stand alone, and 2015 itself may lack some: with them it would be 34 of 45.
        expect(wvScShare(papers, 2015)).to.deep.equal({ n: 10, of: 20 });
        expect(wvScShare(papers, 2020), "no year is whole").to.deep.equal({ n: 0, of: 0 });
        expect(wvScShare(some("web", 2001, 5))).to.deep.equal({ n: 0, of: 5 });
    });

    it("the percentage: whole, 100 only for all of them, 0 only for none, the sign as the language writes it", () => {
        const en = (n: number, of: number) => wvScPercent(n, of, "en-US");
        expect([en(28, 46), en(46, 46), en(0, 46), en(1, 2), en(1, 200), en(1, 100)]).to.deep.equal(["61%", "100%", "0%", "50%", "<1%", "1%"]);
        expect([en(999, 1000), en(1999, 2000)]).to.deep.equal(["99%", "99%"], "one is missing");
        expect([en(1, 3200), en(31, 3200), en(32, 3200)]).to.deep.equal(["<1%", "<1%", "1%"]);
        expect(en(0, 0)).to.equal("");
        for (const l of ["fr-FR", "de"]) expect(wvScPercent(28, 46, l)).to.match(/^61\s%$/u, l + ": a space before the sign");
        expect(wvScPercent(1, 3200, "de")).to.match(/^<1\s%$/u);
    });

    it("the marks chosen in the words of the choice: a part when all its marks are on, else the marks", () => {
        const n = { pdf: 3, nopdf: 2, web: 4 };
        expect(wvScNames(["nopdf", "pdf"], n)).to.deep.equal([{ part: "lib" }]);
        expect(wvScNames(["web"], n)).to.deep.equal([{ part: "oa" }]);
        expect(wvScNames(["pdf"], n)).to.deep.equal([{ kind: "pdf" }]);
        expect(wvScNames(["web", "nopdf"], n)).to.deep.equal([{ kind: "nopdf" }, { part: "oa" }]);
        expect(wvScNames(["nopdf"], { nopdf: 2, web: 4 }), "no paper with a PDF: the part's chip reads chosen too").to.deep.equal([{ part: "lib" }]);
        expect(wvScNames([], n)).to.deep.equal([]);
    });

    it("a copy in a library not loaded yet goes with the whole part, chosen or hidden, whoever it was made on; one mark alone says nothing of it", () => {
        const both = ["pdf", "nopdf"], n = { pdf: 1, lib: 2, web: 1 };
        expect(wvScPass({ inc: both, exc: [] }, "lib")).to.equal(true);
        expect(wvScPass({ inc: [], exc: both }, "lib")).to.equal(false);
        for (const one of both) {
            expect(wvScPass({ inc: [one], exc: [] }, "lib"), "only " + one).to.equal(false);
            expect(wvScPass({ inc: [], exc: [one] }, "lib"), one + " hidden").to.equal(true);
        }
        expect(wvScPass({ inc: ["web"], exc: [] }, "lib")).to.equal(false);
        expect(wvScChip("lib", { inc: both, exc: [] }, n)).to.include({ n: 3, shown: 3, state: "in" });
        expect(wvScChip("lib", { inc: [], exc: both }, n)).to.include({ n: 3, shown: 0, state: "out" });
        expect(wvScChip("lib", { inc: ["pdf"], exc: [] }, n)).to.include({ n: 3, shown: 1, state: "some" });
        expect(wvScChip("lib", { inc: both, exc: [] }, { web: 1 }), "no paper in a library").to.include({ n: 0, state: "in" });
        expect(wvScNames(both, { lib: 2, web: 1 })).to.deep.equal([{ part: "lib" }]);
        expect(wvScNames(["pdf"], { lib: 2, web: 1 })).to.deep.equal([{ kind: "pdf" }]);
    });

    it("a press on a part picks it whole, whatever its papers have now; the press that takes it back, what is chosen", () => {
        expect(wvScPress("lib", none, "", false)).to.deep.equal(["pdf", "nopdf"]);
        expect(wvScPress("oa", none, "", true)).to.deep.equal(["web"]);
        expect(wvScPress("lib", { inc: ["pdf"], exc: [] }, "some", false), "the rest of it too").to.deep.equal(["pdf", "nopdf"]);
        expect(wvScPress("lib", { inc: ["web", "pdf"], exc: [] }, "in", false), "all have a PDF, chosen in the funnel").to.deep.equal(["pdf"]);
        expect(wvScPress("lib", { inc: ["pdf"], exc: [] }, "in", true), "hidden instead").to.deep.equal(["pdf", "nopdf"]);
        expect(wvScPress("lib", { inc: [], exc: ["nopdf"] }, "out", true)).to.deep.equal(["nopdf"]);
        expect(wvScPress("lib", { inc: [], exc: ["nopdf"] }, "out", false)).to.deep.equal(["pdf", "nopdf"]);
    });

    describe("the item types beside it (typescope141)", () => {
        const P = [["pdf", "journalArticle"], ["nopdf", "journalArticle"], ["web", "journalArticle"], ["web", "conferencePaper"], ["web", "conferencePaper"], ["pdf", "conferencePaper"], ["web", "dataset"], ["web", ""], ["web", ""]].map(([kind, type]) => ({ kind, type }));
        const types = (inc: string[], exc: string[] = []) => ({ inc, exc });
        const say = (cur: Parameters<typeof wvScTypes>[1]) => wvScTypes(P, cur).map((t) => t.type + " " + t.n + t.state);

        it("the types with what a click gives under the marks chosen, the order never changed by them; the unknown last; a type chosen that is gone stays", () => {
            expect(say(none)).to.deep.equal(["conferencePaper 3", "journalArticle 3", "dataset 1", " 2"]);
            expect(say({ inc: ["pdf", "nopdf"], exc: [] })).to.deep.equal(["conferencePaper 1", "journalArticle 2", "dataset 0", " 0"]);
            expect(say({ ...none, types: types(["journalArticle"], ["dataset"]) })).to.deep.equal(["conferencePaper 3", "journalArticle 3in", "dataset 1out", " 2"], "the types chosen do not change their own numbers");
            expect(say({ ...none, types: types(["thesis"]) }).slice(-2)).to.deep.equal(["thesis 0in", " 2"]);
            expect([1, 4, 5, 9].map(wvScTypeButtons)).to.deep.equal([1, 4, 3, 3]);
        });

        it("a part's number among the types chosen; its marks those of every paper; All is neither", () => {
            const cur = { ...none, types: types(["conferencePaper"]) }, m = { papers: P }, has = wvScCounts(m), counts = wvScCounts(m, cur);
            expect(counts).to.deep.equal({ web: 2, pdf: 1 });
            expect(wvScChip("lib", cur, counts, has)).to.deep.equal({ n: 1, shown: 1, state: "", marks: [{ kind: "pdf", on: true }, { kind: "nopdf", on: true }] });
            expect([wvScAll(cur), wvScAll({ ...none, types: types([]) }), wvScAll({ ...none, types: types([], ["x"]) })]).to.deep.equal([false, true, false]);
        });

        it("the overview counts what both let through", () => {
            const m = wvScModel([paper("pdf", 2019, "Splash", [], { type: "journalArticle" }), paper("web", 2019, "Talks", [], { type: "conferencePaper" }), paper("web", 2020, "Splash", [], { type: "journalArticle" })], SELF);
            const sum = wvScSummary(m, { inc: ["web"], exc: [], types: types(["journalArticle"]) });
            expect([sum.works, sum.venues.map((v) => v.name), sum.years.map((y) => y.year)]).to.deep.equal([1, ["Splash"], [2020]]);
        });

        it("what counts as a journal article: neither a repository's copy, a meeting's, a series of abstracts, nor a work with no journal and no DOI", () => {
            expect(["article", "review", "editorial", "letter", "erratum"].map((t) => ["journal", "", "repository", "conference"].map((s) => wvPpWorkItemType(t, s)).join())
                .filter((x, i, a) => a.indexOf(x) === i)).to.deep.equal(["journalArticle,journalArticle,preprint,conferencePaper"]);
            expect(["dataset", "conference-abstract", "paratext"].map((t) => wvPpWorkItemType(t, "journal"))).to.deep.equal(["dataset", "conferencePaper", "document"]);
            const as = (venue: string, doi = "10.5555/x", id = "W1", type = "journalArticle") => wvPpWorkListType({ id, type, venue, doi });
            expect([as("Bulletin of the American Physical Society"), as("XYZ Meeting Abstracts"), as("Nowhere General Assembly Conference Abstracts")]).to.deep.equal(["conferencePaper", "conferencePaper", "conferencePaper"]);
            expect([as("Bulletin of Imaginary Mathematics"), as("Abstracts and Applied Analysis"), as("Physical Review Fluids", ""), as("")]).to.deep.equal(["journalArticle", "journalArticle", "journalArticle", "journalArticle"]);
            expect([as("", ""), as("", "", "epmc-MED-1"), as("", "", "W2", "thesis"), wvPpWorkListType({ id: "W3" })]).to.deep.equal(["document", "journalArticle", "thesis", ""]);
        });
    });
});
