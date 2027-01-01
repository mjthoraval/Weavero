// The papers a researcher's page is about (scope140, src/lib/people-scope.ts): the choice read from the funnel's marks,
// one count per paper, and the authors of a paper told apart from OpenAlex's list and your copies' creators.
import { expect } from "chai";
import { WvScPaper, wvScAll, wvScAuthors, wvScChip, wvScCoKey, wvScCounts, wvScFrom, wvScModel, wvScNames, wvScPass, wvScPercent, wvScPress, wvScShare, wvScSummary, wvScTypesShown, wvScTypes, wvScLastShared } from "../../src/lib/people-scope";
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
        expect(wvScChip("lib", none, counts)).to.deep.equal({ n: 8, shown: 8, state: "" });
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

    it("where they come from: each paper in one part, so that they add up; the overview says those shown", () => {
        const papers = [paper("pdf", 2019, "", []), paper("lib", 2019, "", [], { src: "oa" }), paper("web", 2018, "", [], { src: "oa" }), paper("nopdf", 2017, "", [], { src: "lib" }),
            paper("web", 2016, "", [], { src: "epmc" }), paper("pdf", 2015, "", [], { src: "epmc" }), paper("web", 2014, "", [])];
        const from = wvScFrom(papers);
        expect(from).to.deep.equal({ oalib: 2, oa: 2, lib: 1, epmclib: 1, epmc: 1 });
        expect(Object.values(from).reduce((a, b) => a + b, 0)).to.equal(papers.length);
        expect(wvScSummary(wvScModel(papers, SELF), { inc: ["web"], exc: [] }).from).to.deep.equal({ oalib: 0, oa: 2, lib: 0, epmclib: 0, epmc: 1 });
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
        expect(wvScPress("lib", { inc: [], exc: ["nopdf"] }, "out", false), "a click on the hidden part: what is hidden back, nothing chosen").to.deep.equal(["nopdf"]);
    });

    describe("the item types beside it (typescope141)", () => {
        const P = [["pdf", "journalArticle"], ["nopdf", "journalArticle"], ["web", "journalArticle"], ["web", "conferencePaper"], ["web", "conferencePaper"], ["pdf", "conferencePaper"], ["web", "dataset"], ["web", ""], ["web", ""]].map(([kind, type]) => ({ kind, type }));
        const types = (inc: string[], exc: string[] = []) => ({ inc, exc });
        const say = (cur: Parameters<typeof wvScTypes>[1]) => wvScTypes(P, cur).map((t) => t.type + " " + t.n + t.state);

        it("the types with what a click gives under the marks chosen, the order never changed by them; the unknown last; a type chosen that is gone stays", () => {
            expect(say(none)).to.deep.equal(["conferencePaper 3", "journalArticle 3", "dataset 1", " 2"]);
            expect(say({ inc: ["pdf", "nopdf"], exc: [] })).to.deep.equal(["conferencePaper 1", "journalArticle 2", "dataset 0", " 0"]);
            expect(say({ ...none, types: types(["journalArticle"], ["dataset"]) })).to.deep.equal(["conferencePaper 3", "journalArticle 3in", "dataset 1out", " 2"], "the types chosen do not change their own numbers");
            expect(wvScTypes(P, { ...none, inc: ["pdf", "nopdf"] }).map((t) => t.all), "all of each, whatever is chosen: what its button says").to.deep.equal(wvScTypes(P, none).map((t) => t.n));
            expect(say({ ...none, types: types(["thesis"]) }).slice(-2)).to.deep.equal(["thesis 0in", " 2"]);
        });

        it("as many types on buttons as the row holds, the \"+N\" taking its own place: few, exactly fitting, many, none", () => {
            // Buttons of 40 px, "+N" of 30: what a row of `room` px holds.
            const shown = (n: number, room: number) => wvScTypesShown(n, (k) => 40 * k + (k < n ? 30 : 0) <= room);
            expect([shown(0, 500), shown(1, 500), shown(2, 500), shown(6, 500), shown(12, 500)]).to.deep.equal([0, 1, 2, 6, 12], "all of them: no fixed number");
            expect([shown(5, 200), shown(5, 199), shown(5, 190), shown(5, 189)]).to.deep.equal([5, 4, 4, 3], "the last one fits: no \"+N\"; 1 px less: the \"+N\" needs its room");
            expect([shown(13, 500), shown(40, 500), shown(13, 69), shown(13, 30)]).to.deep.equal([11, 11, 0, 0]);
            expect([shown(13, 29), shown(1, 29), wvScTypesShown(0, () => false)]).to.deep.equal([null, null, null], "not even \"+N\": the row takes a shorter form");
            const asked: number[] = [];
            wvScTypesShown(40, (k) => { asked.push(k); return k <= 23; });
            expect(asked.length).to.be.at.most(8, "each try is a layout: " + asked);
        });

        it("a part's number among the types chosen; All is neither", () => {
            const cur = { ...none, types: types(["conferencePaper"]) }, m = { papers: P }, has = wvScCounts(m), counts = wvScCounts(m, cur);
            expect(counts).to.deep.equal({ web: 2, pdf: 1 });
            expect(wvScChip("lib", cur, counts, has)).to.deep.equal({ n: 1, shown: 1, state: "" });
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
    describe("the authors, one by one", () => {
        type P = Parameters<typeof wvScAuthors>[0][number];
        const oa = (...a: Array<[string, string]>) => a.map(([name, id]) => ({ name, id }));
        const c = (last: string, first: string) => ({ last, first });
        const of = (...ps: P[]) => wvScAuthors(ps, new Set(["1"])).map((l) => l.map(wvScCoKey));

        it("the same place, a last name split differently: one person; a shorter list says nothing of the place", () => {
            expect(of({ oa: oa(["Devrin Meld", "5"], ["Ada Quill", "6"]), copies: [[c("van der Meld", "D."), c("Quill", "Ada")]] })).to.deep.equal([["Meld, Devrin", "Quill, Ada"]]);
            expect(of({ oa: oa(["Jing Wang", "2"], ["Ada Quill", "6"]), copies: [[c("Wang", "Hui")]] })).to.deep.equal([["Wang, Jing", "Quill, Ada", "Wang, Hui"]]);
        });
        it("the fullest name: your copy's; a later paper's of the same id", () => {
            expect(of({ oa: oa(["J. Wang", "2"]), copies: [[c("Wang", "Jing")]] })).to.deep.equal([["Wang, Jing"]]);
            expect(of({ oa: oa(["L. Okafor", "4"]), copies: [] }, { oa: oa(["Lena Okafor", "4"]), copies: [] })).to.deep.equal([["Okafor, Lena"], ["Okafor, Lena"]]);
        });
        it("a name that fits two of them changes neither; one without a last name is nobody", () => {
            expect(of({ oa: oa(["J. Wang", "2"], ["J. Wang", "3"]), copies: [[c("Wang", "Jing")]] })).to.deep.equal([["Wang, J.", "Wang, J."]]);
            expect(of({ oa: [], copies: [[c(" ", "Ngozi"), c("Okafor", "Ngozi")]] })).to.deep.equal([["Okafor, Ngozi"]]);
        });
        it("a paper without the researcher's own id: nobody on it is said to be a namesake", () => {
            expect(wvScAuthors([{ oa: oa(["Ada Winterfold", "9"]), copies: [] }], new Set(["1"]))).to.deep.equal([[{ last: "Winterfold", first: "Ada", id: "9" }]]);
        });
    });
    it("the overview: the most papers first, whatever came first; a journal as it is most often written; the caps given", () => {
        const m = wvScModel([paper("pdf", 2019, "Bubble Physics", [], { coll: [8] }), paper("pdf", 2019, "splash", [], { coll: [7] }),
            paper("web", 2020, "Splash", [], { coll: [7] }), paper("web", 2021, "Splash", [])], SELF);
        const all = wvScSummary(m, none);
        expect(all.venues).to.deep.equal([{ name: "Splash", n: 3 }, { name: "Bubble Physics", n: 1 }]);
        expect(all.collections).to.deep.equal([{ id: 7, n: 2 }, { id: 8, n: 1 }]);
        expect(wvScSummary(m, none, { venues: 1 }).venues).to.deep.equal([{ name: "Splash", n: 3 }]);
    });
    it("one mark hidden, then the part hidden: the whole part; one letter in common is no common name; as many papers: by type", () => {
        expect(wvScPress("lib", { inc: [], exc: ["nopdf"] }, "some", true)).to.deep.equal(["pdf", "nopdf"]);
        expect([wvScLastShared("van der Meld", "Meld"), wvScLastShared("d Arvel", "d Quorne")]).to.deep.equal([true, false]);
        expect(wvScTypes([{ kind: "web", type: "conferencePaper" }, { kind: "web", type: "journalArticle" }], none).map((t) => t.type)).to.deep.equal(["conferencePaper", "journalArticle"]);
    });
});

describe("lib/people-scope -- two of one name who sign one paper (peoplefix357, P9)", () => {
    const co = (...a: Array<[string, string]>) => ({ oa: [["Ada Winterfold", "1"] as [string, string], ...a].map(([name, id]) => ({ name, id })), copies: [] });
    const model = (...ps: Array<ReturnType<typeof co>>) => { const as = wvScAuthors(ps, new Set(["1"])); return wvScModel(ps.map((_p, i) => paper("web", 2020, "", [], { authors: as[i] })), SELF); };
    it("the source gives them two profiles on it: two people, two chips, each with the papers its click shows", () => {
        const m = model(co(["Wei Zhang", "A2"], ["Wei Zhang", "A3"]), co(["Wei Zhang", "A2"]));
        expect(m.people.map((p) => [p.id, [...p.works], [...p.also]])).to.deep.equal([["A2", [0, 1], []], ["A3", [0], []]]);
        const chips = wvScSummary(m, none).coauthors;
        expect(chips.map((c) => [c.label, c.n, m.co.filter((k) => k.has(wvScCoKey(c))).length])).to.deep.equal([["Zhang Wei", 2, 2], ["Zhang Wei (A3)", 1, 1]]);
    });
    it("on two papers nothing tells: one, and the other's papers said beside", () => {
        const m = model(co(["Wei Zhang", "A2"]), co(["Wei Zhang", "A2"]), co(["Wei Zhang", "A3"]));
        expect(m.people.map((p) => [p.id, p.works.size, p.also.size, p.twin])).to.deep.equal([["A2", 2, 1, undefined]]);
    });
    it("a third profile that signs with neither is said beside the first", () => {
        const m = model(co(["Wei Zhang", "A2"], ["Wei Zhang", "A3"]), co(["Wei Zhang", "A2"]), co(["Wei Zhang", "A4"]));
        expect(m.people.map((p) => [p.id, p.works.size, p.also.size])).to.deep.equal([["A2", 2, 1], ["A3", 1, 0]]);
    });
});

describe("lib/people-scope -- wvScAuthors(): one person whose last name two sources split differently", () => {
    const of = (oa: string, last: string, first: string) => wvScAuthors([{ oa: [{ id: "A1", name: oa }], copies: [[{ last, first }]] }], new Set<string>());
    it("under the fuller first name, whichever has it; never another first name", () => {
        expect(of("D. Meld", "van der Meld", "Devrin")).to.deep.equal([[{ last: "van der Meld", first: "Devrin", id: "A1" }]]);
        expect(of("Devrin Meld", "van der Meld", "D.")).to.deep.equal([[{ last: "Meld", first: "Devrin", id: "A1" }]]);
        expect(of("Otto Meld", "van der Meld", "Devrin")).to.deep.equal([[{ last: "Meld", first: "Otto", id: "A1" }]]);
    });
});
