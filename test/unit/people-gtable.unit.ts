// Node-tier unit tests for the rows of the Grants tab (src/lib/people-gtable.ts; pure) -- plain Node via `npm run test:unit`.
// What says who leads a grant (people-holder.ts, people-anr.ts), as it reaches the record, is here too. The drawn tab:
// test/people-gtable.spec.js. All people, funders and numbers invented.
import { expect } from "chai";
import { WvPpGtRow, wvPpGtFilter, wvPpGtFunders, wvPpGtKey, wvPpGtLines, wvPpGtParent, wvPpGtPress, wvPpGtRows, wvPpGtRunning, wvPpGtSort, wvPpGtTiles, wvPpGtViewNew } from "../../src/lib/people-gtable";
import { WvPpPaperGrant, wvPpGrantCard, wvPpGrantsFromAwards } from "../../src/lib/people-grants";
import { wvGhAwards } from "../../src/lib/people-holder";
import { WvPpGrantInfo, WvPpLine, WvPpRecord, wvPpAct, wvPpMerge, wvPpNewRecord, wvPpNormalizeRecord } from "../../src/lib/people-record";

const DAY = "2026-12-23", OA = "https://openalex.org/";
const cmp = (a: string, b: string) => a.localeCompare(b);
const rec = (...lines: Partial<WvPpLine>[]): WvPpRecord => {
    const r = wvPpNewRecord("p1", "Thoranel", "Mette-Jane");
    wvPpMerge(r, lines.map((l) => ({ fact: "grant", value: "A Grant", source: "openalex", status: "suggested", ...l } as WvPpLine)), DAY);
    return r;
};
const g = (value: string, source: WvPpLine["source"], grant: WvPpGrantInfo, more: Partial<WvPpLine> = {}): Partial<WvPpLine> => ({ value, source, grant, status: source === "orcid" ? "confirmed" : "suggested", ...more });
const paper = (id: string, more: Partial<WvPpPaperGrant> = {}): WvPpPaperGrant => ({ id, name: "Paper " + id, no: id + "-1", by: "Wold Fund", n: 1, ...more });
const rows = (r: WvPpRecord, papers: WvPpPaperGrant[] = []) => wvPpGtRows(wvPpGrantCard(r, papers), () => ({ shown: [], all: [] }));
const said = (rs: WvPpGtRow[]) => rs.map((x) => [x.group, x.title, x.why.k].join(" "));

describe("lib/people-gtable", () => {
    it("theirs: listed on ORCID, kept, led by them according to their source; the rest of OpenAlex's is to check", () => {
        const r = rec(g("Listed", "orcid", { no: "1" }), g("Led", "openalex", { no: "2", lead: true }), g("By the iD", "openalex", { no: "3", iD: "only" }), g("One of its people", "openalex", { no: "4" }),
            g("Other name", "openalex", { no: "5", iD: "only", under: "Otto Quarrel" }), g("Coordinated", "anr", { no: "6", lead: true }), g("A part of it", "anr", { no: "7" }), g("Same name", "anr", { no: "8", sign: "lab" }), g("Kept", "openalex", { no: "9" }));
        wvPpAct(r, "grant", "Kept", "keep");
        expect(said(rows(r)).sort()).to.deep.equal(["probable One of its people co", "probable Other name under", "probable Same name sign",
            "sure A part of it part", "sure By the iD lead", "sure Coordinated lead", "sure Kept kept", "sure Led lead", "sure Listed listed"]);
    });
    it("the ANR's institution: of theirs when the page shows it, else one that their papers name; a line without it, only when all are shown", () => {
        const sign = (grant: WvPpGrantInfo, shown: string[], all: string[]) => wvPpGtRows(wvPpGrantCard(rec(g("Same name", "anr", { no: "8", ...grant })), []), () => ({ shown, all }))[0].why.sign;
        const org = "UNIVERSITE DE WOLD (LABORATOIRE)", W = "Université de Wold", D = "Dune College";
        expect(sign({ sign: "place", org }, [W], [W, D])).to.equal("place");
        expect(sign({ sign: "place", org }, [D], [W, D])).to.equal("placepaper");
        expect([sign({ sign: "place" }, [W, D], [W, D]), sign({ sign: "place" }, [W], [W, D]), sign({ sign: "place" }, [], [])]).to.deep.equal(["place", "placepaper", "placepaper"]);
        expect(sign({ sign: "lab" }, [], [])).to.equal("lab");
        const r = wvPpNormalizeRecord(JSON.parse(JSON.stringify(rec(g("Same name", "anr", { no: "8", sign: "place", org })))));
        expect(r!.lines[0].grant).to.deep.equal({ no: "8", sign: "place", org });
    });
    it("the ones their papers name: its named holder is theirs, a sign that it is makes it probable, the rest stay apart", () => {
        const rs = rows(rec(), [paper("G1", { n: 9 }), paper("G2", { theirs: "holder" }), paper("G3", { theirs: "said", said: "me" }), paper("G4", { theirs: "signs", hold: { n: 5, of: 6, next: 1, lead: 4 } }), paper("G5", { n: 2, theirs: "", hold: { n: 2, of: 9, next: 8, lead: 0 } })]);
        expect(said(rs)).to.deep.equal(["sure Paper G2 holder", "probable Paper G3 said", "probable Paper G4 signs", "papers Paper G1 in", "papers Paper G5 signs"]);
        expect(rs.map((x) => x.acts.join("+"))).to.deep.equal(["keep+reject", "keep+reject", "keep+reject", "keep", "keep"]);
    });
    it("a grant without a title: none, its number in its own place, named in a paper or kept from one", () => {
        const of = (x: { title: string; no: string }) => [x.title, x.no];
        expect(rows(rec(g("SILT-7", "openalex", { no: "SILT-7" })), [paper("G1", { name: "", no: "MUD-3" })]).map(of)).to.deep.equal([["", "SILT-7"], ["", "MUD-3"]]);
    });

    it("Keep and Reject only while the user has not said and nothing confirms it", () => {
        const r = rec(g("Listed", "orcid", { no: "1" }), g("Led", "openalex", { no: "2", lead: true }), g("Kept", "openalex", { no: "3" }), g("Rejected", "openalex", { no: "4" }));
        wvPpAct(r, "grant", "Kept", "keep");
        wvPpAct(r, "grant", "Rejected", "reject");
        expect(rows(r).map((x) => x.title + " " + x.acts.join("+")).sort()).to.deep.equal(["Kept ", "Led keep+reject", "Listed "]);
    });

    describe("who leads it, from OpenAlex's answer to the record", () => {
        const aw = (id: string, lead: object | null, others: string[] = []) => ({ id: OA + id, display_name: "Title " + id, funder: { display_name: "Wold Fund" }, funder_award_id: id, lead_investigator: lead, investigators: others.map((a) => ({ author: { id: OA + a } })) });
        const read = (prof: object[], iD: object[] = []) => {
            const r = rec({ fact: "openalex", value: "A1", source: "openalex", status: "confirmed" });
            wvPpMerge(r, wvPpGrantsFromAwards(wvGhAwards({ results: prof }, { results: iD }, r, []), []), DAY);
            return wvPpNormalizeRecord(JSON.parse(JSON.stringify(r)))!;
        };
        it("their profile is its lead's, or its lead has their name; another's, or none, is to check", () => {
            const r = read([aw("G1", { author: { id: OA + "A1" } }), aw("G2", { author: { id: OA + "A9" } }, ["A1"]), aw("G3", { given_name: "Mette-Jane", family_name: "Thoranel" }), aw("G4", { given_name: "Otto", family_name: "Quarrel" }, ["A1"]), aw("G5", null, ["A1"])]);
            expect(said(rows(r)).sort()).to.deep.equal(["probable Title G2 co", "probable Title G4 co", "probable Title G5 co", "sure Title G1 lead", "sure Title G3 lead"]);
        });
        it("found by their iD, which is its lead's", () => {
            expect(said(rows(read([], [aw("G1", { given_name: "M.", family_name: "Thoranel" })])))).to.deep.equal(["sure Title G1 lead"]);
        });
        it("a line read before Weavero kept it: to check, until the next look-up says it", () => {
            const r = rec(g("Title G1", "openalex", { no: "G1" }), { fact: "openalex", value: "A1", source: "openalex", status: "confirmed" });
            expect(said(rows(r))).to.deep.equal(["probable Title G1 co"]);
            wvPpMerge(r, wvPpGrantsFromAwards(wvGhAwards({ results: [aw("G1", { author: { id: OA + "A1" } })] }, null, r, []), []), DAY);
            expect(said(rows(r))).to.deep.equal(["sure Title G1 lead"]);
        });
    });

    describe("the lines", () => {
        const r = rec(g("Beta", "orcid", { no: "1", by: "Wold Fund" }, { years: "2019–2022" }), g("Alpha", "orcid", { no: "2", by: "Dune Fund" }, { years: "2023" }), g("Gamma", "orcid", { no: "3" }), g("Delta", "openalex", { no: "4", by: "Wold Fund" }, { years: "2020" }));
        const all = rows(r, [paper("G1", { n: 7 }), paper("G2", { n: 2, years: "2024" })]);
        const keys = (v = wvPpGtViewNew("p1"), sort: Parameters<typeof wvPpGtLines>[2] = null) => wvPpGtLines(wvPpGtFilter(all, v, (x) => "why:" + x.why.k, 2023), v, sort, cmp).map((l) => (l.g === undefined ? l.r.title : "[" + l.g + " " + l.n + (l.open ? "]" : " closed]")));
        it("the surest group first, the newest first in it, the papers' closed with its count", () => {
            expect(keys()).to.deep.equal(["[sure 3]", "Alpha", "Beta", "Gamma", "[probable 1]", "Delta", "[papers 2 closed]"]);
        });
        it("opened or closed by the user; what is searched for opens every group that has some", () => {
            const v = wvPpGtViewNew("p1");
            v.open = { sure: false, papers: true };
            expect(keys(v)).to.deep.equal(["[sure 3 closed]", "[probable 1]", "Delta", "[papers 2]", "Paper G1", "Paper G2"]);
            v.q = "FUND wold";
            expect(keys(v)).to.deep.equal(["[sure 1]", "Beta", "[probable 1]", "Delta", "[papers 2]", "Paper G1", "Paper G2"]);
            v.q = "why:co";
            expect(keys(v)).to.deep.equal(["[probable 1]", "Delta"]);
        });
        it("the funders chosen, or left out; none known is one of them", () => {
            expect(wvPpGtFunders(all)).to.deep.equal([{ by: "Wold Fund", n: 4 }, { by: "Dune Fund", n: 1 }, { by: "", n: 1 }]);
            const v = wvPpGtViewNew("p1");
            v.by = { inc: ["Dune Fund", ""], exc: [] };
            expect(keys(v)).to.deep.equal(["[sure 2]", "Alpha", "Gamma"]);
            v.by = { inc: [], exc: ["Wold Fund"] };
            expect(keys(v)).to.deep.equal(["[sure 2]", "Alpha", "Gamma"]);
        });
        it("a section asked for shows all its rows, whatever is folded; let go, the folds are as they were; left out, it opens no other", () => {
            const v = wvPpGtViewNew("p1");
            v.open = { sure: false };
            Object.assign(v, wvPpGtPress(v, "papers", false));
            expect(keys(v)).to.deep.equal(["[papers 2]", "Paper G1", "Paper G2"]);
            Object.assign(v, wvPpGtPress(v, "papers", false));
            expect(keys(v)).to.deep.equal(["[sure 3 closed]", "[probable 1]", "Delta", "[papers 2 closed]"]);
            Object.assign(v, wvPpGtPress(v, "probable", true));
            expect(keys(v)).to.deep.equal(["[sure 3 closed]", "[papers 2 closed]"]);
        });
        it("running: a period that holds the year; a year alone is that year, no more; none known is not", () => {
            expect(["2019–2022", "2023", "2020", "2010–2012, 2022–2024", "", "2023–2023"].map((y) => wvPpGtRunning(y, 2023))).to.deep.equal([false, true, false, true, false, true]);
            const v = wvPpGtViewNew("p1");
            Object.assign(v, wvPpGtPress(v, "now", false));
            expect(keys(v)).to.deep.equal(["[sure 1]", "Alpha"]);
            Object.assign(v, wvPpGtPress(v, "now", true));
            expect([v.now, keys(v)[0]]).to.deep.equal(["out", "[sure 2]"]);
            Object.assign(v, wvPpGtPress(v, "now", true));
            expect(v.now).to.equal("");
        });
        it("the tiles count every row; none that holds them all, or none of them; one that is chosen stays", () => {
            const v = wvPpGtViewNew("p1"), of = (rs: WvPpGtRow[], y: number) => wvPpGtTiles(rs, v, y).map((t) => t.k + " " + t.n + t.state);
            expect(of(all, 2023)).to.deep.equal(["sure 3", "probable 1", "papers 2", "now 1"]);
            expect(of(all, 1999)).to.deep.equal(["sure 3", "probable 1", "papers 2"]);
            expect(of(all.filter((x) => x.group === "sure"), 1999)).to.deep.equal([]);
            v.now = "in";
            expect(of(all, 1999)).to.deep.equal(["sure 3", "probable 1", "papers 2", "now 0in"]);
        });
        it("sorted inside each group, no value last either way", () => {
            expect(keys(undefined, { col: "years", dir: 1 }).slice(0, 4)).to.deep.equal(["[sure 3]", "Beta", "Alpha", "Gamma"]);
            expect(keys(undefined, { col: "by", dir: -1 }).slice(1, 4)).to.deep.equal(["Beta", "Alpha", "Gamma"]);
            expect(keys(undefined, { col: "title", dir: 1 }).slice(1, 4)).to.deep.equal(["Alpha", "Beta", "Gamma"]);
        });
        it("by connection, the surest first, then by how many of the papers", () => {
            const rs = rows(rec(), [paper("G1"), paper("G2", { n: 5 }), paper("G3", { hold: { n: 3, of: 9, next: 3, lead: 0 } })]);
            expect(wvPpGtSort(rs, { col: "conn", dir: 1 }, cmp).map((x) => x.title)).to.deep.equal(["Paper G3", "Paper G2", "Paper G1"]);
        });
        it("a row's group is the line that holds it; every line has its own key", () => {
            const ls = wvPpGtLines(all, wvPpGtViewNew("p1"), null, cmp);
            expect(ls.map((_l, i) => wvPpGtParent(ls, i))).to.deep.equal([-1, 0, 0, 0, -1, 4, -1]);
            expect(new Set(ls.map(wvPpGtKey)).size).to.equal(ls.length);
        });
    });
    it("the newest first over the kinds; a paper's years and page; a kept namesake's grant is said kept", () => {
        const r = rec(g("Kept", "openalex", { no: "1" }, { years: "2019" }), g("Listed", "orcid", { no: "2" }, { years: "2023" })); wvPpAct(r, "grant", "Kept", "keep");
        expect(rows(r).map((x) => x.title)).to.deep.equal(["Listed", "Kept"]);
        expect(rows(rec(), [paper("G1", { years: "2024", url: "https://fund.example/1" }), paper("G2")]).map((x) => [x.years, x.url])).to.deep.equal([["2024", "https://fund.example/1"], ["", ""]]);
        const a = rec(g("Same name", "anr", { no: "8", sign: "lab" })); wvPpAct(a, "grant", "Same name", "keep");
        expect(said(rows(a))).to.deep.equal(["sure Same name kept"]);
    });
});
