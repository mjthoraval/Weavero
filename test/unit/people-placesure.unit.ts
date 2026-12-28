// Which places OpenAlex read in a researcher's papers have enough behind them to tell that something else is theirs (placesure141,
// 2026-12-23): a publisher that gives the whole paper's list to each author makes a co-author's place theirs. None is shown.
// Recorded shapes, invented people and places.
import { expect } from "chai";
import { wvPpPlaceNames, wvPpPlaces, wvPpPlacesOf } from "../../src/lib/people-places";
import { wvPpNewRecord } from "../../src/lib/people-record";
import { wvPpFranceSign, wvPpWorks } from "../../src/lib/people-sources";

const at = (id: string, name: string, years: number[], country = "NO", lineage: string[] = []) => ({ institution: { id: "https://openalex.org/" + id, display_name: name, ror: null, country_code: country, lineage: [id, ...lineage].map((x) => "https://openalex.org/" + x) }, years });
const author = (...affiliations: unknown[]) => ({ id: "https://openalex.org/A5000000001", affiliations });
const work = (n: number, year: number, ats: string[], all?: string[]) => ({ id: "W" + n, doi: "10.1/" + n, title: "Mud " + n, year, at: ats, ...(all ? { atAll: all } : {}) });
const date = (y: number | null) => (y ? { year: { value: String(y) } } : null);
const job = (name: string, from: number, to: number | null) => ({ summaries: [{ "employment-summary": { "role-title": "Lecturer", "start-date": date(from), "end-date": date(to), organization: { name, address: { country: "NO" } } } }] });
const orcid = (jobs: unknown[], educations: unknown[] = []) => ({ "activities-summary": { employments: { "affiliation-group": jobs }, educations: { "affiliation-group": educations } } });
const rec = (...lines: object[]) => { const r = wvPpNewRecord("p1", "Fewcombe", "Rae"); r.lines.push(...lines as never[]); return r; };
const inst = (value: string, source = "openalex", status = "suggested", more: object = {}) => ({ fact: "institution", value, source, status, ...more });
const FJORD = at("I1", "Fjord University", [2004, 2006, 2008, 2020, 2024]);
const few = (ps: ReturnType<typeof wvPpPlaces>) => ps.filter((p) => p.few).map((p) => p.name).sort();

describe("lib/people-places -- which places of the papers have enough behind them", () => {
    it("one paper is not enough", () => {
        const [a, b] = wvPpPlaces({ openalex: [author(FJORD, at("I2", "Dune College", [2010]))], works: [work(1, 2010, ["I1", "I2"], ["I2"]), work(2, 2008, ["I1"])] });
        expect([a.name, a.few, b.name, b.few]).to.deep.equal(["Fjord University", false, "Dune College", true]);
    });

    it("two papers of two years are not either, three are, whatever their other authors have", () => {
        const of = (...all: Array<string[] | undefined>) => few(wvPpPlaces({ openalex: [author(FJORD, at("I2", "Dune College", [2008, 2010]))], works: all.map((x, i) => work(i + 1, i ? 2008 : 2010, ["I1", "I2"], x)) }));
        expect(of(undefined, undefined)).to.deep.equal(["Dune College"]);
        expect(of(["I2"], ["I2"])).to.deep.equal(["Dune College"]);
        expect(of(undefined, undefined, undefined)).to.deep.equal([]);
        expect(of(["I2"], ["I2"], ["I2"])).to.deep.equal([]);
        // Only some of their works are kept: the years say there are more papers.
        const cut = wvPpPlaces({ openalex: [author(FJORD, at("I2", "Dune College", [1999, 2001, 2008, 2010]))], works: [work(1, 2010, ["I1", "I2"], ["I2"]), work(2, 2008, ["I1", "I2"], ["I2"])] });
        expect(few(cut)).to.deep.equal([]);
    });

    it("several papers in one year are a move when it is their last year, a namesake or a visit before", () => {
        const of = (y: number, last: number) => few(wvPpPlaces({ openalex: [author(FJORD, at("I2", "Dune College", [y]))], works: [1, 2, 3].map((n) => work(n, y, ["I2"])).concat(work(9, last, ["I1"])) }));
        expect(of(2024, 2024)).to.deep.equal([]);
        expect(of(1990, 2024)).to.deep.equal(["Dune College"]);
    });

    it("another source that names it is enough: ORCID's studies and invitations, a line of the record; not the user's 'no'", () => {
        const oa = [author(FJORD, at("I2", "Dune College", [2010]), at("I3", "Reed School", [2011]), at("I4", "Moss Academy", [2012]))];
        const study = { summaries: [{ "education-summary": { "role-title": "MSc", organization: { name: "Dune College" } } }] };
        expect(few(wvPpPlaces({ openalex: oa, orcid: orcid([], [study]), vouched: [{ name: "Reed School", ror: "" }] }))).to.deep.equal(["Moss Academy"]);
        const cache = { raw: { openalex: { A5000000001: oa[0] } } }, id = { fact: "openalex", value: "A5000000001", source: "me", status: "chosen" };
        const of = (...ls: object[]) => few(wvPpPlacesOf(rec(id, ...ls), cache, 2026));
        expect(of(inst("Reed School", "wikidata"), { fact: "phd.institution", value: "Moss Academy", source: "academictree", status: "confirmed" })).to.deep.equal(["Dune College"]);
        expect(of(inst("Reed School", "openalex"), inst("Moss Academy", "wikidata", "rejected"))).to.deep.equal(["Dune College", "Moss Academy", "Reed School"]);
    });

    it("who has few papers keeps their only places; so does who left, on ORCID, all the others: the last one named since", () => {
        const small = wvPpPlaces({ openalex: [author(at("I2", "Dune College", [2023]), at("I3", "Reed School", [2024]))] });
        expect(small.map((p) => [p.name, p.few, p.weak])).to.deep.equal([["Reed School", false, true], ["Dune College", false, true]]);
        const left = (...more: unknown[]) => few(wvPpPlaces({ orcid: orcid([job("Fjord University", 2004, 2020)]), openalex: [author(at("I2", "Dune College", [2010]), at("I3", "Reed School", [2022]), at("I4", "Moss Academy", [2024]), ...more)] }));
        expect(left()).to.deep.equal(["Dune College", "Reed School"]);
        expect(left(at("I5", "Silt Institute", [2021, 2024]))).to.deep.equal(["Dune College", "Moss Academy", "Reed School"]);
    });

    it("the wide parent of a listed place is not beside it; a university whose joint centre is listed stays", () => {
        const soc = at("I8", "Silt Society", [2020, 2024]), lab = at("I9", "Silt Institute of Mud", [2016, 2020, 2024], "SE", ["I8"]);
        const names = (ps: ReturnType<typeof wvPpPlaces>) => ps.filter((p) => !p.part).map((r) => r.name);
        const works = [work(1, 2024, ["I8", "I9"]), work(2, 2020, ["I8", "I9"]), work(3, 2016, ["I9"])];
        expect(names(wvPpPlaces({ openalex: [author(FJORD, soc, lab)], works }))).to.deep.equal(["Silt Institute of Mud", "Fjord University"]);
        expect(names(wvPpPlaces({ openalex: [author(FJORD, soc, lab)] })), "by the years alone").to.deep.equal(["Silt Institute of Mud", "Fjord University"]);
        const joint = at("I7", "Fjord Centre for Mud", [2020, 2024], "NO", ["I1"]);
        expect(names(wvPpPlaces({ openalex: [author(FJORD, joint)] }))).to.deep.equal(["Fjord Centre for Mud", "Fjord University"]);
        // One paper's child hides nothing.
        expect(names(wvPpPlaces({ openalex: [author(FJORD, soc, at("I9", "Silt Institute of Mud", [2024], "SE", ["I8"]))] })).slice(0, 2)).to.deep.equal(["Silt Society", "Fjord University"]);
        expect(names(wvPpPlaces({ orcid: orcid([job("Silt Society", 2016, null)]), openalex: [author(soc, lab)] })), "ORCID's post stays").to.include("Silt Society");
    });

    it("a work says which of the researcher's places every author has, when they have another", () => {
        const by = (id: string, ...ins: string[]) => ({ author: { id: "https://openalex.org/" + id, display_name: id }, institutions: ins.map((i) => ({ id: "https://openalex.org/" + i })) });
        const of = (...au: unknown[]) => wvPpWorks({ results: [{ id: "https://openalex.org/W1", display_name: "Mud", publication_year: 2012, authorships: au }] }, ["A1"])[0].atAll;
        expect(of(by("A1", "I1", "I2"), by("A2", "I2"), by("A3", "I3", "I2"))).to.deep.equal(["I2"]);
        expect(of(by("A1", "I1", "I2"), by("A2", "I2"), by("A3", "I3"))).to.equal(undefined);
        expect(of(by("A1", "I1"), by("A2", "I1")), "their one place, a co-author of the same house").to.equal(undefined);
        expect(of(by("A1", "I1", "I2")), "alone").to.equal(undefined);
    });

    it("theses.fr is not asked for one paper's French place", () => {
        const fr = at("I2", "Institut des Sables", [2024], "FR"), known = (...l: unknown[]) => ({ openalex: { A1: { ...author(FJORD, fr), last_known_institutions: l } } });
        expect(wvPpFranceSign(rec(), known(fr.institution), 0)).to.equal(false);
        expect(wvPpFranceSign(rec(), { openalex: { A1: { ...author(fr), last_known_institutions: [fr.institution] } } }, 0), "their only place").to.equal(true);
        expect(wvPpFranceSign(rec(), { openalex: { A1: { last_known_institutions: [fr.institution] } } }, 0), "no years given").to.equal(true);
    });

    it("a line of a rejected record is not there: it vouches neither for a place, nor for a grant", () => {
        const no = { fact: "inspire", value: "R.Fewcombe.1", source: "inspire", status: "rejected", url: "https://inspirehep.net/authors/1000001" };
        const hidden = inst("Moss Academy", "inspire", "suggested", { url: no.url });
        // The rejected record named the place of one paper.
        const by = { raw: { openalex: { A5000000001: author(FJORD, at("I4", "Moss Academy", [2010])) } } }, id = { fact: "openalex", value: "A5000000001", source: "openalex", status: "suggested" };
        const sure = (st: string) => few(wvPpPlacesOf(rec(id, { ...no, status: st }, hidden), by, 2026));
        expect(sure("suggested"), "vouched for").to.deep.equal([]);
        expect(sure("rejected"), "by somebody else's record").to.deep.equal(["Moss Academy"]);
        expect(wvPpPlaceNames(rec(id, no, hidden), [])).to.deep.equal([]);
    });
    it("several papers in the last year are no move when every author has the place", () => {
        const works = [1, 2, 3].map((n) => work(n, 2024, ["I1", "I2"], ["I2"]));
        expect(few(wvPpPlaces({ openalex: [author(FJORD, at("I2", "Dune College", [2024]))], works }))).to.deep.equal(["Dune College"]);
    });
    it("a parent stays: beside a child with too few papers, and with two papers of its own", () => {
        const names = (ps: ReturnType<typeof wvPpPlaces>) => ps.filter((p) => !p.part).map((p) => p.name).sort();
        const soc = at("I8", "Silt Society", [2016, 2020, 2024]), lab = at("I9", "Silt Institute of Mud", [2020, 2024], "SE", ["I8"]);
        expect(names(wvPpPlaces({ openalex: [author(FJORD, soc, lab)], works: [work(1, 2016, ["I8"]), work(2, 2020, ["I8", "I9"]), work(3, 2024, ["I8", "I9"])] })))
            .to.deep.equal(["Fjord University", "Silt Institute of Mud", "Silt Society"]);
        const uni = at("I1", "Fjord University", [2020, 2024]), joint = at("I7", "Fjord Centre for Mud", [2020, 2024], "NO", ["I1"]);
        const works = [work(1, 2020, ["I1"]), work(2, 2024, ["I1"]), work(3, 2020, ["I1", "I7"]), work(4, 2024, ["I1", "I7"]), work(5, 2024, ["I1", "I7"])];
        expect(names(wvPpPlaces({ openalex: [author(uni, joint)], works }))).to.deep.equal(["Fjord Centre for Mud", "Fjord University"]);
    });
    it("the last one named since the posts ended: an older place or a later PhD changes nothing; a topic names no place", () => {
        const old = wvPpPlaces({ orcid: orcid([job("Fjord University", 2004, 2020)]), openalex: [author(at("I5", "Silt Institute", [1998, 2000]), at("I3", "Reed School", [2022]), at("I4", "Moss Academy", [2024]))] });
        expect(few(old)).to.deep.equal(["Reed School"]);
        const phd = { summaries: [{ "education-summary": { "role-title": "PhD", "start-date": date(2018), "end-date": date(2024), organization: { name: "Peat University" } } }] };
        expect(few(wvPpPlaces({ orcid: orcid([job("Fjord University", 2010, 2016)], [phd]), openalex: [author(at("I2", "Dune College", [2020]))] }))).to.deep.equal([]);
        const cache = { raw: { openalex: { A5000000001: author(FJORD, at("I2", "Dune College", [2010])) } } }, id = { fact: "openalex", value: "A5000000001", source: "me", status: "chosen" };
        expect(few(wvPpPlacesOf(rec(id, { fact: "topics", value: "Dune College", source: "wikidata", status: "suggested" }), cache, 2026))).to.deep.equal(["Dune College"]);
    });
    it("papers long after the PhD, from its place: not in the PhD's tooltip, and no part of it", () => {
        const phd = { summaries: [{ "education-summary": { "role-title": "PhD", "start-date": date(2000), "end-date": date(2004), organization: { name: "Peat University" } } }] };
        const ys = [2003, 2004, 2012, 2013, 2014], ps = wvPpPlaces({ orcid: orcid([], [phd]), openalex: [author(at("I7", "Peat University", ys))], works: ys.map((y, i) => work(i, y, ["I7"])) });
        expect(ps.map((p) => [p.phd, p.seen, p.part])).to.deep.equal([[false, [[2012, 2014]], ""], [true, [[2003, 2004]], ""]]);
    });
});
