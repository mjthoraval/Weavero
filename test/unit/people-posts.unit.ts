// Node-tier unit tests: which post is the position shown, and which spellings of a name are (pplook141; the Weavero master,
// 2026-12-23 22:16, from MJT's "Only show the data that you are sure of"). Every record is invented.
import { expect } from "chai";
import { WvPpLine, WvPpRecord, WvPpSource, wvPpAct, wvPpAge, wvPpEdit, wvPpMerge, wvPpNameForms, wvPpNewRecord, wvPpOpenSince, wvPpRejectedForms, wvPpShown } from "../../src/lib/people-record";
import { wvPpConflicts, wvPpFindLinked, wvPpHayHas, wvPpMoreOf, wvPpSearchHay } from "../../src/lib/people-list";
import { wvPpFromOrcid } from "../../src/lib/people-sources";

type Row = [string, string, WvPpSource, string?];
const NOW = new Date("2026-12-22T10:00:00Z");
const lines = (rows: Row[]): WvPpLine[] => rows.map(([fact, value, source, years]) => ({ fact, value, source, status: "suggested", ...(years ? { years } : {}) }));
const rec = (...rows: Row[]): WvPpRecord => { const r = wvPpNewRecord("p1", "Thoranel", "Mette-Jane", NOW); wvPpMerge(r, lines(rows), "2026-12-01"); return r; };
const post = (r: WvPpRecord) => { const s = wvPpShown(r, "position")[0]; return s.value + " " + (s.years || ""); };
const disagree = (r: WvPpRecord) => wvPpConflicts(r).map((c) => c.fact);
const more = (r: WvPpRecord) => (wvPpMoreOf(r, "position") || []).map((x) => x.value + " " + x.from.map((f) => f.years || "").join("|"));

describe("lib/people-record -- the position shown: the open post that started last", () => {
    it("of ORCID's open posts, whatever their order; the older ones listed with their years, no disagreement", () => {
        for (const o of [[0, 1, 2], [2, 1, 0], [1, 2, 0]]) {
            const all: Row[] = [["position", "Lecturer", "orcid", "1998\u2013"], ["position", "Dean", "orcid", "2015\u2013"], ["position", "Reader", "orcid", "2007\u2013"]];
            const r = rec(...o.map((i) => all[i]));
            expect(post(r)).to.equal("Dean 2015\u2013");
            expect(disagree(r)).to.deep.equal([]);
            expect(more(r)[0]).to.equal("Dean 2015\u2013");
            expect(more(r).slice().sort()).to.deep.equal(["Dean 2015\u2013", "Lecturer 1998\u2013", "Reader 2007\u2013"]);
        }
    });

    it("another source's older open post, or one that ended, is no disagreement; a later one, or one without years, is", () => {
        const dean: Row = ["position", "Dean", "orcid", "2015\u2013"];
        for (const years of ["1998\u2013", "2004", "1999\u20132016", "2019"]) {
            const r = rec(dean, ["position", "Lecturer", "idref", years]);
            expect([post(r), disagree(r), more(r).length], years).to.deep.equal(["Dean 2015\u2013", [], 2]);
        }
        for (const years of ["2020\u2013", undefined]) {
            const r = rec(dean, ["position", "Rector", "idref", years]);
            expect([post(r), disagree(r)], String(years)).to.deep.equal(["Dean 2015\u2013", ["position"]]);
        }
    });

    it("the user's word wins, kept or typed; an older post that comes since asks nothing, a later one does", () => {
        const both: Row[] = [["position", "Lecturer", "orcid", "1998\u2013"], ["position", "Dean", "orcid", "2015\u2013"]];
        const kept = rec(...both);
        wvPpAct(kept, "position", "Lecturer", "keep");
        expect([post(kept), disagree(kept), more(kept)]).to.deep.equal(["Lecturer 1998\u2013", [], []]);
        const typed = rec(...both);
        wvPpEdit(typed, "position", "Rector", "2026-12-02", { years: "2010\u2013" });
        expect(post(typed)).to.equal("Rector 2010\u2013");
        wvPpMerge(typed, lines([["position", "Assistant", "idref", "1990\u2013"]]), "2026-12-03");
        expect(disagree(typed)).to.deep.equal([]);
        wvPpMerge(typed, lines([["position", "Provost", "idref", "2021\u2013"]]), "2026-12-04");
        expect([post(typed), disagree(typed)]).to.deep.equal(["Rector 2010\u2013", ["position"]]);
    });

    it("ORCID's answer: one post's position, institution and country, also on a record that had them in another order; a title held twice has the later years", () => {
        const job = (title: string, org: string, land: string, from: number | null, to?: number) => ({ "employment-summary": { "role-title": title, organization: { name: org, address: { country: land } },
            "start-date": from ? { year: { value: String(from) } } : null, "end-date": to ? { year: { value: String(to) } } : null } });
        const answer = (...jobs: unknown[]) => wvPpFromOrcid({ "activities-summary": { employments: { "affiliation-group": jobs.map((j) => ({ summaries: [j] })) } } }, "0000-0000-0000-0001");
        const a = job("Lecturer", "Old Hall", "NO", 1998), b = job("Dean", "New Hall", "FI", 2015), c = job("Guest", "Far Hall", "SE", null), over = job("Rector", "Past Hall", "DK", 2018, 2020);
        const top = (r: WvPpRecord) => ["position", "institution", "country"].map((f) => wvPpShown(r, f)[0].value);
        const r = wvPpNewRecord("p2", "Thoranel", "Mette-Jane", NOW);
        r.lines = lines([["position", "Lecturer", "orcid", "1998\u2013"], ["position", "Dean", "orcid", "2015\u2013"], ["institution", "Old Hall", "orcid", "1998\u2013"], ["institution", "New Hall", "orcid", "2015\u2013"], ["country", "NO", "orcid"], ["country", "FI", "orcid"]]).map((l) => ({ ...l, status: "confirmed" as const }));
        for (const [x, had] of [[wvPpNewRecord("p3", "Thoranel", "Mette-Jane", NOW), false], [r, true]] as const) {
            const got = answer(a, c, over, b);
            wvPpMerge(x, got, "2026-12-05");
            wvPpAge(x, got, ["orcid"]);
            expect(top(x), String(had)).to.deep.equal(["Dean", "New Hall", "FI"]);
            expect(wvPpShown(x, "position")[0].values).to.equal(3);
        }
        expect(answer(job("Professor", "New Hall", "FI", 2015), job("professor", "Old Hall", "NO", 1998)).filter((l) => l.fact === "position").map((l) => l.value + " " + l.years)).to.deep.equal(["Professor 2015\u2013"]);
    });

    it("wvPpOpenSince()", () => {
        expect(["2015\u2013", "2015-", "2015", "2015\u20132019", "", undefined].map(wvPpOpenSince)).to.deep.equal([2015, 2015, 0, 0, 0, 0]);
    });
});

describe("lib/people-record -- a spelling of the name that only OpenAlex read in papers", () => {
    it("is not shown, listed nor searched; another source's, the items' and the user's are", () => {
        const r = rec(["name.other", "M. J. Quarrel", "openalex"], ["name.other", "Mette Thoranel", "openalex"], ["name.other", "Mette Thoranel", "items"], ["name.other", "M. Thoranel-Byrne", "orcid"]);
        expect(wvPpShown(r, "name.other").map((s) => s.value + " " + s.sources.join()).sort()).to.deep.equal(["M. Thoranel-Byrne orcid", "Mette Thoranel items"]);
        expect(wvPpNameForms(r, true)).to.deep.equal(["Mette Thoranel", "M. Thoranel-Byrne"]);
        for (const mode of ["name", "all"] as const) expect(["quarrel", "byrne"].map((q) => wvPpHayHas(wvPpSearchHay(r, mode), q)), mode).to.deep.equal([false, true]);
    });

    it("still recognises them where nobody sees it: a link, an author", () => {
        const r = rec(["name.other", "M. J. Quarrel", "openalex"]);
        expect(wvPpNameForms(r)).to.deep.equal(["M. J. Quarrel"]);
        expect(wvPpFindLinked([r], "M. J. Quarrel")).to.equal(r);
    });

    it("kept or typed by the user, it is shown; rejected, it is nobody's", () => {
        const r = rec(["name.other", "M. J. Quarrel", "openalex"]);
        wvPpAct(r, "name.other", "M. J. Quarrel", "keep");
        expect(wvPpShown(r, "name.other").map((s) => s.value)).to.deep.equal(["M. J. Quarrel"]);
        const t = rec(["name.other", "M. J. Quarrel", "openalex"]);
        wvPpEdit(t, "name.other", "M. J. Quarrel", "2026-12-02");
        expect(wvPpNameForms(t, true)).to.deep.equal(["M. J. Quarrel"]);
        wvPpAct(r, "name.other", "M. J. Quarrel", "reject");
        expect([wvPpNameForms(r), wvPpRejectedForms(r)]).to.deep.equal([[], ["M. J. Quarrel"]]);
    });
});
