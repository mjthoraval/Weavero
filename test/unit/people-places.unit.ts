// Where a researcher worked, as a history (affdates140; the Weavero master, 2026-12-22 18:48): ORCID's dates. A place OpenAlex
// alone read in their papers is known, not shown (pplook141, MJT 2026-12-23 21:50). Recorded shapes, invented people and places.
import { expect } from "chai";
import { wvPpPlaceAct, wvPpPlaceRows, wvPpPlaceRowsBy, wvPpPlaces, wvPpPlacesOf, wvPpYearRuns, wvPpNotTheirId } from "../../src/lib/people-places";
import { wvPpAge, wvPpLiveLines, wvPpMatchLines, wvPpMerge, wvPpNewRecord, wvPpNormalizeRecord, wvPpShown } from "../../src/lib/people-record";
import { wvPpWorks } from "../../src/lib/people-sources";
import { wvPpStoreDoc } from "../../src/lib/people-store";
import { wvPpConflicts } from "../../src/lib/people-list";
import { wvSfPass, wvSfRec } from "../../src/lib/people-srcfilter";

const R1 = "01abcde11", R2 = "02abcde22", R3 = "03abcde33";
const date = (y: number | null) => (y ? { year: { value: String(y) }, month: null, day: null } : null);
const job = (name: string, role: string | null, from: number | null, to: number | null, ror = "", country = "NO") => ({ summaries: [{ "employment-summary": {
    "role-title": role, "start-date": date(from), "end-date": date(to), organization: { name, address: { city: "X", country },
        "disambiguated-organization": ror ? { "disambiguated-organization-identifier": "https://ror.org/" + ror, "disambiguation-source": "ROR" } : null } } }] });
const study = (name: string, role: string, from: number, to: number) => ({ summaries: [{ "education-summary": { "role-title": role, "start-date": date(from), "end-date": date(to),
    organization: { name, address: { country: "SE" }, "disambiguated-organization": null } } }] });
const orcid = (jobs: unknown[], studies: unknown[] = []) => ({ "activities-summary": { employments: { "affiliation-group": jobs }, educations: { "affiliation-group": studies } } });
const at = (id: string, name: string, years: number[], ror = "", country = "NO") => ({ institution: { id: "https://openalex.org/" + id, display_name: name, ror: ror ? "https://ror.org/" + ror : null, country_code: country }, years });
const author = (id: string, ...affiliations: unknown[]) => ({ id: "https://openalex.org/" + id, affiliations });

describe("lib/people-places", () => {
    it("years as periods: a gap of more than two years starts another; a year alone beside a longer period is set apart", () => {
        expect(wvPpYearRuns([2002, 1996, 1998, 2000, 2007, 2009, 2017])).to.deep.equal({ runs: [[1996, 2002], [2007, 2009]], lone: [2017] });
        expect(wvPpYearRuns([2003, 2010, 2010])).to.deep.equal({ runs: [[2003, 2003], [2010, 2010]], lone: [] });
        expect(wvPpYearRuns([])).to.deep.equal({ runs: [], lone: [] });
    });

    it("ORCID's jobs, the ended ones too: the present first, then the last ended; over = an end there and none still running", () => {
        const ps = wvPpPlaces({ orcid: orcid([job("Fjord University", "Lecturer", 2004, 2010, R1), job("Silt Institute", "Professor", 2011, null, R2), job("Gravel Lab", null, 1999, 2003)]) });
        expect(ps.map((p) => [p.name, p.runs, p.now, p.over, p.source])).to.deep.equal([
            ["Silt Institute", [[2011, null]], true, false, "orcid"], ["Fjord University", [[2004, 2010]], false, true, "orcid"], ["Gravel Lab", [[1999, 2003]], false, true, "orcid"]]);
        expect(ps[1]).to.include({ ror: R1, country: "NO", inPapers: false, few: false });
        expect(ps[1].jobs).to.deep.equal([{ role: "Lecturer", from: 2004, to: 2010, now: false }]);
    });

    it("two posts at one place are one place: periods that touch are joined, the others kept; one still running makes it present", () => {
        const [p, ...rest] = wvPpPlaces({ orcid: orcid([job("Fjord University", "Professor", 2010, null, R1), job("The Fjord University", "Lecturer", 2004, 2010, R1), job("Fjord University", "Student", 1995, 1998)]) });
        expect(rest).to.deep.equal([]);
        expect(p).to.deep.include({ runs: [[1995, 1998], [2004, null]], now: true, over: false });
        expect(p.jobs.map((j) => j.role)).to.deep.equal(["Professor", "Lecturer", "Student"]);
    });

    it("OpenAlex's places come where ORCID has none, their years said to be in papers; ORCID's dates stay ORCID's", () => {
        const ps = wvPpPlaces({ orcid: orcid([job("Fjord University", "Lecturer", 2004, 2010, R1)]),
            openalex: [author("A1", at("I1", "Fjord University (Norway)", [2005, 2026], R1), at("I2", "Silt Institute", [2012, 2013, 2020], R2))] });
        expect(ps.map((p) => [p.name, p.source, p.runs, p.lone, p.inPapers, p.over])).to.deep.equal([
            ["Silt Institute", "openalex", [[2012, 2013]], [2020], true, false], ["Fjord University", "orcid", [[2004, 2010]], [], false, true]]);
        expect(ps[1].oa).to.deep.equal(["I1"]);
    });

    it("where ORCID gives the dates, a year alone in the papers is kept too, for the tooltip", () => {
        const [p] = wvPpPlaces({ orcid: orcid([job("Fjord University", "Lecturer", 2004, 2010, R1)]), openalex: [author("A1", at("I1", "Fjord University", [2005, 2007, 2009, 2026], R1))] });
        expect(p).to.deep.include({ runs: [[2004, 2010]], seen: [[2005, 2009]], lone: [2026] });
    });

    it("a job ORCID gives without dates takes the years of the papers, said so, and stays present", () => {
        const [p] = wvPpPlaces({ orcid: orcid([job("Fjord University", "Lecturer", null, null, R1)]), openalex: [author("A1", at("I1", "Fjord", [2004, 2005], R1))] });
        expect(p).to.deep.include({ source: "orcid", now: true, inPapers: true, runs: [[2004, 2005]] });
    });

    it("an end without a start is an end; it is over", () => {
        const [p] = wvPpPlaces({ orcid: orcid([job("Fjord University", null, null, 2010)]) });
        expect(p).to.deep.include({ runs: [[null, 2010]], now: false, over: true, jobs: [] });
    });

    it("an end without a start, beside another post there: its own period unless the other covers it, in every order", () => {
        const years = (...jobs: unknown[]) => wvPpPlaceRows(wvPpNewRecord("p1", "Fewcombe", "Rae"), wvPpPlaces({ orcid: orcid(jobs) })).map((x) => x.years);
        const F = "Fjord University", end = job(F, null, null, 2010);
        for (const [from, to, said] of [[2011, null, "2010, 2011–"], [2011, 2015, "2010, 2011–2015"], [2010, null, "2010–"], [2004, 2012, "2004–2012"], [2001, 2005, "2001–2005, 2010"]] as Array<[number, number | null, string]>) {
            expect(years(end, job(F, null, from, to)), said).to.deep.equal([said]);
            expect(years(job(F, null, from, to), end), said + ", the other order").to.deep.equal([said]);
        }
        expect(years(end, end)).to.deep.equal(["2010"]);
    });

    it("the wider institution of the PhD's place, with papers there long after the PhD", () => {
        const peat = at("I1", "Peat University", [2003, 2012, 2013]);
        Object.assign(peat.institution, { lineage: ["https://openalex.org/I1", "https://openalex.org/I2"] });
        const part = (studies: unknown[]) => wvPpPlaces({ orcid: orcid([], studies), openalex: [author("A1", peat, at("I2", "Silt Society", [2003, 2012, 2013]))] }).find((p) => p.name === "Silt Society")!.part;
        expect([part([]), part([study("Peat University", "PhD", 2000, 2004)])]).to.deep.equal(["Peat University", "Peat University"]);
    });

    it("one year of papers alone: few, last, never dropped; two profiles of one person are one history", () => {
        const ps = wvPpPlaces({ openalex: [author("A1", at("I3", "Dune College", [2024], R3), at("I2", "Silt Institute", [2012], R2)), author("A2", at("I2", "Silt Institute", [2013], R2))] });
        expect(ps.map((p) => [p.name, p.few, p.runs])).to.deep.equal([["Silt Institute", false, [[2012, 2013]]], ["Dune College", true, [[2024, 2024]]]]);
    });

    it("the PhD's place is in the history, as such; a bachelor's is not", () => {
        const ps = wvPpPlaces({ orcid: orcid([job("Silt Institute", "Professor", 2011, null)], [study("Peat University", "PhD in Mud", 2000, 2004), study("Clay School", "BSc", 1997, 2000)]) });
        expect(ps.map((p) => [p.name, p.phd, p.over])).to.deep.equal([["Silt Institute", false, false], ["Peat University", true, false]]);
    });

    it("papers from the PhD's place while and just after it are the PhD's; later ones are a place of their own", () => {
        const o = orcid([], [study("Peat University", "PhD", 2000, 2004)]), peat = (...ys: number[]) => [author("A1", at("I7", "Peat University", ys))];
        const works = [2003, 2006, 2012, 2013].map((year) => ({ year, at: ["I7"] }));
        const show = (ys: number[]) => wvPpPlaces({ orcid: o, openalex: peat(...ys), works: works.filter((w) => ys.includes(w.year)) }).map((p) => [p.phd, p.runs, p.inPapers, p.papers]);
        expect(show([2003, 2006])).to.deep.equal([[true, [[2000, 2004]], false, 2]]);
        expect(show([2003, 2006, 2012, 2013])).to.deep.equal([[false, [[2012, 2013]], true, 2], [true, [[2000, 2004]], false, 2]]);
    });

    it("the history counts the papers of each place, by year; a work counts once for a place", () => {
        const works = [{ year: 2012, at: ["I2", "I3"] }, { year: 2013, at: ["I2", "I2"] }, { year: 2013 }, { year: null, at: ["I2"] }];
        const ps = wvPpPlaces({ openalex: [author("A1", at("I2", "Silt Institute", [2012, 2013], R2), at("I3", "Dune College", [2012]))], works });
        expect(ps.map((p) => [p.name, p.papers, p.byYear])).to.deep.equal([["Silt Institute", 3, { 2012: 1, 2013: 1 }], ["Dune College", 1, { 2012: 1 }]]);
    });

    it("one place written with and without a little word is one, two campuses are two", () => {
        const o = orcid([job("University of Mud at Clay-Harbour", null, 1994, 2001), job("University of Mud at Siltville", null, 1990, 1993)]);
        const ps = wvPpPlaces({ orcid: o, openalex: [author("A1", at("I4", "University of Mud Clay-Harbour", [1995, 2002]))] });
        expect(ps.map((p) => [p.name, p.oa])).to.deep.equal([["University of Mud at Clay-Harbour", ["I4"]], ["University of Mud at Siltville", []]]);
    });

    it("a paper dated next year is this year's", () => {
        const [p] = wvPpPlaces({ openalex: [author("A1", at("I2", "Silt Institute", [2024, 2027], R2))], works: [{ year: 2027, at: ["I2"] }], thisYear: 2026 });
        expect([p.runs, p.byYear]).to.deep.equal([[[2024, 2026]], { 2026: 1 }]);
    });

    it("answers that are not what they should be give nothing", () => {
        for (const x of [null, {}, { orcid: 3 }, { openalex: [null, { affiliations: [null, { years: ["x"] }] }] }]) expect(wvPpPlaces(x as never)).to.deep.equal([]);
    });
    it("a post within the years of another shortens nothing; the present post first, whatever ORCID's order", () => {
        const [p] = wvPpPlaces({ orcid: orcid([job("Fjord University", "Lecturer", 2000, 2010, R1), job("Fjord University", "Dean", 2003, 2005, R1)]) });
        expect(p.runs).to.deep.equal([[2000, 2010]]);
        const [q] = wvPpPlaces({ orcid: orcid([job("Fjord University", "Lecturer", 2004, 2010, R1), job("Fjord University", "Professor", 2010, null, R1)]) });
        expect(q.jobs.map((j) => j.role)).to.deep.equal(["Professor", "Lecturer"]);
    });
    it("two institutions of one name with two ROR ids are two", () => {
        const ps = wvPpPlaces({ orcid: orcid([job("National Mud Institute", null, 2004, 2010, R1), job("National Mud Institute", null, 2011, null, R2, "SE")]) });
        expect(ps.map((p) => [p.ror, p.runs])).to.deep.equal([[R2, [[2011, null]]], [R1, [[2004, 2010]]]]);
    });
    it("one OpenAlex id is one place, whatever its name; two papers of a year are two; no year is no year", () => {
        const ps = wvPpPlaces({ openalex: [author("A1", at("I2", "Silt Institute", [2012])), author("A2", at("I2", "Silt Research Institute", [2013]))], works: [{ year: 2012, at: ["I2"] }, { year: 2012, at: ["I2"] }] });
        expect(ps.map((p) => [p.name, p.oa, p.runs, p.byYear])).to.deep.equal([["Silt Institute", ["I2"], [[2012, 2013]], { 2012: 2 }]]);
        expect(wvPpPlaces({ openalex: [author("A1", at("I2", "Silt Institute", [null as never, 2012]))] })[0].runs).to.deep.equal([[2012, 2012]]);
    });
});

describe("lib/people-places -- the list that stands for Institution and Country", () => {
    const rec = (...lines: object[]) => { const r = wvPpNewRecord("p1", "Fewcombe", "Rae"); r.lines.push(...lines as never[]); return r; };
    const inst = (value: string, source: string, status: string, more: object = {}) => ({ fact: "institution", value, source, status, ...more });
    const land = (value: string, source: string, status: string) => ({ fact: "country", value, source, status });
    const hist = () => wvPpPlaces({ orcid: orcid([job("Fjord University", "Lecturer", 2004, 2010, R1), job("Silt Institute", "Professor", 2011, null, R2, "SE")]),
        openalex: [author("A1", at("I1", "Fjord University", [2005, 2026], R1), at("I3", "Dune College", [2024], R3, "PE"), at("I5", "Reed School", [2012, 2013, 2014, 2015], "", "FI"))] });
    const show = (r: ReturnType<typeof rec>, ps = hist()) => wvPpPlaceRows(r, ps).map((x) => [x.kind, x.name, x.country, x.years, x.status]);

    it("the history alone, the newest first; a place only papers name is not there, however many years name it", () => {
        expect(show(rec(inst("Silt Institute", "orcid", "confirmed"), land("SE", "orcid", "confirmed")))).to.deep.equal([
            ["place", "Silt Institute", "SE", "2011–", ""], ["place", "Fjord University", "NO", "2004–2010", ""]]);
        const papers = wvPpPlaces({ openalex: [author("A1", at("I1", "Fjord University", [2005, 2006, 2007, 2026], R1))] });
        expect(show(rec(inst("Fjord University", "openalex", "suggested"), land("NO", "openalex", "suggested")), papers)).to.deep.equal([]);
    });

    it("a post ORCID gives without dates takes none from the papers; papers from the PhD's place long after it add nothing", () => {
        const none = wvPpPlaces({ orcid: orcid([job("Fjord University", null, null, null, R1)], [study("Peat University", "PhD", 2000, 2004)]), openalex: [author("A1", at("I1", "Fjord", [2004, 2005], R1), at("I7", "Peat University", [2003, 2012, 2013]))] });
        expect(show(rec(), none).sort()).to.deep.equal([["place", "Fjord University", "NO", "", ""], ["place", "Peat University", "SE", "2000–2004", ""]]);
    });

    it("what the user typed or kept is first, with their years and country, and is not said twice", () => {
        expect(show(rec(inst("Moss Academy", "me", "chosen", { years: "2025–" }), land("FI", "me", "chosen"), inst("Silt Institute", "orcid", "alternative"))).slice(0, 2)).to.deep.equal([
            ["own", "Moss Academy", "FI", "2025–", "chosen"], ["place", "Silt Institute", "SE", "2011–", ""]]);
        expect(show(rec(inst("Fjord University", "openalex", "chosen"))).map((x) => x.slice(0, 4))).to.deep.equal([
            ["own", "Fjord University", "NO", "2004–2010"], ["place", "Silt Institute", "SE", "2011–"]]);
        // Kept from the papers: with their years and country. The same name typed: neither, nobody said them of the person.
        expect(show(rec(inst("Reed School", "openalex", "chosen")))[0]).to.deep.equal(["own", "Reed School", "FI", "2012–2015", "chosen"]);
        expect(show(rec(inst("Reed School", "me", "chosen")))[0]).to.deep.equal(["own", "Reed School", "", "", "chosen"]);
        expect(show(rec(land("FI", "me", "chosen")))[0]).to.deep.equal(["own", "", "FI", "", "chosen"]);
        // The years they took off: neither the source's nor the history's instead (pplrev141c).
        expect(show(rec(inst("Fjord University", "orcid", "chosen", { years: "2004\u20132010" }), inst("Fjord University", "me", "chosen", { noYears: true })))[0]).to.deep.equal(["own", "Fjord University", "NO", "", "chosen"]);
    });

    it("an institution a source says and the history has not stays; a country alone too", () => {
        expect(show(rec(inst("Moss Academy", "wikidata", "confirmed")))[0]).to.deep.equal(["fact", "Moss Academy", "", "", ""]);
        // One the papers name too: it is there by its other source, with nothing of the papers.
        expect(show(rec(inst("Reed School", "scholar", "suggested")))).to.deep.include(["fact", "Reed School", "", "", ""]);
        expect(show(rec(land("FI", "wikidata", "confirmed")), [])).to.deep.equal([["fact", "", "FI", "", ""]]);
        expect(show(rec(land("FI", "wikidata", "confirmed"))).some((x) => x[2] === "FI")).to.equal(false);
    });

    it("a name removed from Institution is in no line; a place removed goes last, restored it is as it was; one kept is there, one of the papers restored is not", () => {
        expect(show(rec(inst("Fjord University", "openalex", "rejected"))).map((x) => x[1])).to.deep.equal(["Silt Institute"]);
        const r = rec(), of = (n: string) => hist().find((p) => p.name === n)!;
        wvPpPlaceAct(r, of("Silt Institute"), "reject", "2026-12-22");
        wvPpPlaceAct(r, of("Dune College"), "keep", "2026-12-22");
        expect(show(r).map((x) => [x[1], x[4]])).to.deep.equal([["Dune College", "chosen"], ["Fjord University", ""], ["Silt Institute", "rejected"]]);
        expect(wvPpStoreDoc([r], null).v).to.equal(6);
        expect(wvPpNormalizeRecord(JSON.parse(JSON.stringify(r)))!.lines).to.deep.equal(r.lines);
        for (const n of ["Silt Institute", "Dune College"]) wvPpPlaceAct(r, of(n), "restore", "2026-12-22");
        expect(r.lines).to.deep.equal([]);
        wvPpPlaceAct(r, of("Dune College"), "reject", "2026-12-22");
        expect(show(r).map((x) => x[1])).to.deep.equal(["Silt Institute", "Fjord University"]);
    });

    it("an institution or a country only papers name is kept in the record and read by nothing that shows, counts or compares it", () => {
        const now = [inst("Silt Institute", "orcid", "confirmed"), land("SE", "orcid", "confirmed")];
        const papers = [inst("Fjord University", "openalex", "suggested"), land("NO", "openalex", "suggested"), inst("Dune College", "openalex", "alternative", { isNew: true })];
        const r = rec(...now, ...papers);
        expect(wvPpLiveLines(r)).to.deep.equal(now);
        expect(wvPpMatchLines(r)).to.deep.equal([...now, ...papers]);
        expect(r.lines).to.have.length(5);
        expect(wvPpConflicts(r)).to.deep.equal([]);
        expect(wvPpShown(r, "institution")[0]).to.include({ value: "Silt Institute", values: 1, more: false, conflict: false });
        for (const f of ["institution", "country"]) expect(wvPpShown(rec(...papers), f)).to.deep.equal([]);
        // The user's word is theirs.
        const word = rec(inst("Fjord University", "openalex", "chosen"), land("NO", "openalex", "rejected"));
        expect(wvPpLiveLines(word)).to.deep.equal(word.lines);
    });

    it("a look-up counts no value it does not show, and what it does show is new to nothing", () => {
        const r = rec();
        expect(wvPpMerge(r, [inst("Fjord University", "openalex", "suggested"), land("NO", "openalex", "suggested")] as never[], "2026-12-23")).to.equal(0);
        expect(r.lines).to.have.length(2);
        expect(wvPpMerge(r, [inst("Silt Institute", "orcid", "suggested")] as never[], "2026-12-24")).to.equal(1);
        expect(r.lines.some((l) => l.isNew)).to.equal(false);
    });

    // The two of people.ts _wvPeopleRefresh, in its order (pplrev141, 2026-12-23).
    it("a look-up: what a source says no more goes, a past place it still names does not, nor the user's word on one", () => {
        const kept = inst("Fjord University", "openalex", "chosen"), r = rec(inst("Silt Institute", "orcid", "confirmed"), kept, inst("Gone Hall", "openalex", "suggested"));
        const dune = hist().find((x) => x.name === "Dune College")!, fjord = hist().find((x) => x.name === "Fjord University")!;
        wvPpPlaceAct(r, dune, "keep", "2026-12-22"); wvPpPlaceAct(r, fjord, "reject", "2026-12-22");
        const word = JSON.parse(JSON.stringify(r.lines.filter((l) => l.fact === "place")));
        const said = [inst("Silt Institute", "orcid", "suggested"), inst("Fjord University", "openalex", "suggested"), inst("Silt Institute", "openalex", "suggested")] as never[];
        for (let i = 0; i < 2; i++) {
            wvPpMerge(r, said, "2026-12-23");
            wvPpAge(r, said, ["orcid", "openalex"]);
        }
        expect(r.lines.filter((l) => l.fact === "institution").map((l) => l.value + " " + l.source + " " + l.status).sort()).to.deep.equal(
            ["Fjord University openalex chosen", "Silt Institute openalex alternative", "Silt Institute orcid alternative"]);
        expect(r.lines.filter((l) => l.fact === "place")).to.deep.equal(word);
    });

    it("some sources of data only: the places they name; the user's own word is the user's; what was removed stays removed", () => {
        const l = (fact: string, value: string, source: string, status: string) => ({ fact, value, source, status, date: "2026-12-01" });
        const places = wvPpPlaces({ orcid: orcid([job("Fjord University", null, 2004, 2010), job("Silt Institute", null, 2011, null)]),
            openalex: [author("A1", at("I1", "Fjord University", [2005, 2007]), at("I3", "Gravel Laboratory", [2015, 2016]), at("I4", "Dune College", [2018, 2019]))] });
        const r = rec(l("institution", "Moss Academy", "me", "chosen"), l("place", "Gravel Laboratory", "openalex", "rejected"), l("institution", "Dune College", "openalex", "rejected"));
        const rows = (inc: string[], exc: string[] = []) => { const s = { inc, exc }; return wvPpPlaceRowsBy(r, wvSfRec(r, s), places, (k) => wvSfPass(s, k)).map((x) => x.name + (x.status === "rejected" ? " (removed)" : "")); };
        expect(rows([])).to.deep.equal(["Moss Academy", "Silt Institute", "Fjord University"]);
        expect(rows(["orcid"])).to.deep.equal(["Silt Institute", "Fjord University"]);
        expect(rows(["openalex"])).to.deep.equal([]);
        expect(rows([], ["orcid"])).to.deep.equal(["Moss Academy"]);
        expect(rows(["me"])).to.deep.equal(["Moss Academy"]);
        expect(rows(["wikidata"])).to.deep.equal([]);
    });

    it("only the profiles and the ORCID record that are still theirs are read", () => {
        const O = "0000-0002-1825-0097", cache = { raw: { orcid: { "orcid-identifier": { path: O }, ...orcid([job("Fjord University", null, 2004, 2010)]) }, openalex: { A5000000001: author("A5000000001", at("I2", "Silt Institute", [2012, 2013])), A5000000002: author("A5000000002", at("I3", "Dune College", [2012, 2013])) } } };
        const id = (fact: string, value: string, status = "suggested") => ({ fact, value, source: "openalex", status });
        const names = (...ls: object[]) => wvPpPlacesOf(rec(...ls), cache, 2026).map((p) => p.name).sort();
        expect(names(id("orcid", O), id("openalex", "A5000000001"), id("openalex", "A5000000002", "rejected"))).to.deep.equal(["Fjord University", "Silt Institute"]);
        expect(names(id("orcid", O, "rejected"), id("openalex", "A5000000002"))).to.deep.equal(["Dune College"]);
        expect(wvPpPlacesOf(rec(), null, 2026)).to.deep.equal([]);
    });

    it("a work keeps the places of the person's own line on it, and the history counts the papers of each", () => {
        const w = (id: string, year: number, ...au: unknown[]) => ({ id: "https://openalex.org/" + id, display_name: "On " + id, publication_year: year, authorships: au });
        const by = (id: string, ...ins: string[]) => ({ author: { id: "https://openalex.org/" + id, display_name: id }, institutions: ins.map((i) => ({ id: i ? "https://openalex.org/" + i : null })) });
        const works = wvPpWorks({ results: [w("W1", 2012, by("A9", "I9"), by("A1", "I2", "I3")), w("W2", 2013, by("A1", "I2")), w("W3", 2013, by("A1", "")), w("W4", 2013, by("A9", "I2"))] }, ["A1"]);
        expect(works.map((x) => x.at)).to.deep.equal([["I2", "I3"], ["I2"], undefined, undefined]);
        expect(wvPpWorks({ results: [w("W1", 2012, by("A1", "I2"))] })[0]).to.not.have.property("at");
        const ps = wvPpPlaces({ openalex: [author("A1", at("I2", "Silt Institute", [2012, 2013], R2), at("I3", "Dune College", [2012]))], works });
        expect(ps.map((p) => [p.name, p.papers])).to.deep.equal([["Silt Institute", 2], ["Dune College", 1]]);
    });
    it("the user's institution and its place: found by the ROR id, the history's years, the kept place's country", () => {
        expect(show(rec(inst("University of the Fjords", "openalex", "chosen", { ref: { ror: R1 } })))).to.deep.equal([
            ["own", "University of the Fjords", "NO", "2004–2010", "chosen"], ["place", "Silt Institute", "SE", "2011–", ""]]);
        expect(show(rec(inst("Fjord University", "orcid", "chosen", { years: "2008–2010" })))[0][3]).to.equal("2004–2010");
        const r = rec(inst("Reed School", "me", "chosen"));
        wvPpPlaceAct(r, hist().find((p) => p.name === "Reed School")!, "keep", "2026-12-22");
        expect(show(r)[0]).to.deep.equal(["own", "Reed School", "FI", "", "chosen"]);
        expect(show(rec(inst("Moss Academy", "openalex", "chosen", { years: "2012–2025" })), [])).to.deep.equal([["own", "Moss Academy", "", "2012–2025", "chosen"]]);
        expect(wvPpPlaceRows(rec(), hist()).map((x) => x.papers)).to.deep.equal([false, false]);
    });
    it("a country kept from a source is the user's; one their institution has is not said again", () => {
        expect(show(rec(land("FI", "openalex", "chosen")))[0]).to.deep.equal(["own", "", "FI", "", "chosen"]);
        expect(show(rec(inst("Fjord University", "openalex", "chosen"), land("NO", "me", "alternative"), land("FI", "openalex", "chosen"))).map((x) => [x[0], x[1], x[2]]))
            .to.deep.equal([["own", "Fjord University", "NO"], ["own", "", "FI"], ["place", "Silt Institute", "SE"]]);
    });
    it("some sources only: an institution removed on a source not shown stays removed", () => {
        const r = rec(inst("Fjord University", "openalex", "rejected"));
        expect(wvPpPlaceRowsBy(r, { ...r, lines: [] }, hist(), () => true).map((x) => x.name)).to.deep.equal(["Silt Institute"]);
    });
    it("a rejected profile or iD is another person's; a kept one, or another fact rejected, is not", () => {
        const no = (fact: string, status: string) => wvPpNotTheirId({ fact, value: "x", source: "openalex", status } as never);
        expect([no("openalex", "rejected"), no("orcid", "rejected"), no("orcid", "chosen"), no("institution", "rejected")]).to.deep.equal([true, true, false, false]);
    });
});
