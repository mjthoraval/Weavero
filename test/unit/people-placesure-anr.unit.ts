// The names of places that can say a grant of the ANR is a researcher's (placesure141, 2026-12-23): a co-author's place, read
// in one paper of theirs, brought grants of somebody else of the same name. Invented people and places.
import { expect } from "chai";
import { wvPpPlaceAct, wvPpPlaceNames, wvPpPlaceNamesBy, wvPpPlaces } from "../../src/lib/people-places";
import { wvPpNewRecord } from "../../src/lib/people-record";

const at = (id: string, name: string, years: number[], country = "NO", lineage: string[] = []) => ({ institution: { id: "https://openalex.org/" + id, display_name: name, ror: null, country_code: country, lineage: [id, ...lineage].map((x) => "https://openalex.org/" + x) }, years });
const author = (...affiliations: unknown[]) => ({ id: "https://openalex.org/A5000000001", affiliations });
const rec = (...lines: object[]) => { const r = wvPpNewRecord("p1", "Fewcombe", "Rae"); r.lines.push(...lines as never[]); return r; };
const inst = (value: string, source = "openalex", status = "suggested", more: object = {}) => ({ fact: "institution", value, source, status, ...more });
const FJORD = at("I1", "Fjord University", [2004, 2006, 2008, 2020, 2024]);

describe("lib/people-places -- the names that can say a grant is theirs", () => {
    it("the places with evidence, the user's and the other sources'; never one paper's, a wide parent, nor one the user removed", () => {
        const ps = wvPpPlaces({ openalex: [author(FJORD, at("I2", "Dune College", [2010]), at("I3", "Reed School", [2011]), at("I8", "Silt Society", [2020]), at("I9", "Silt Institute of Mud", [2020, 2024], "SE", ["I8"]))] });
        const r = rec(inst("Dune College"), inst("Moss Academy", "wikidata"), inst("Clay Hall", "me", "rejected"), { fact: "phd.institution", value: "Peat University", source: "orcid", status: "confirmed" });
        expect(wvPpPlaceNames(r, ps).sort()).to.deep.equal(["Fjord University", "Moss Academy", "Peat University", "Silt Institute of Mud"]);
        wvPpPlaceAct(r, ps.find((p) => p.name === "Reed School")!, "keep", "2026-12-23");
        wvPpPlaceAct(r, ps.find((p) => p.name === "Fjord University")!, "reject", "2026-12-23");
        expect(wvPpPlaceNames(r, ps).sort()).to.deep.equal(["Moss Academy", "Peat University", "Reed School", "Silt Institute of Mud"]);
    });
    it("beside them, the ones the page shows: never one that only papers name, however the record's lines write a shown one", () => {
        const ps = wvPpPlaces({ openalex: [author(FJORD, at("I2", "Dune College", [2010, 2012]))] });
        const ROR = { ref: { ror: "05gq02987" } };
        const r = rec(inst("Fjord Univ. of the North", "openalex", "suggested", ROR), inst("Moss Academy", "orcid", "confirmed", ROR), inst("Reed School"), { fact: "phd.institution", value: "Peat University", source: "orcid", status: "confirmed" });
        const by = wvPpPlaceNamesBy(r, ps);
        expect(by.shown.sort()).to.deep.equal(["Fjord Univ. of the North", "Moss Academy", "Peat University"]);
        expect(by.all).to.deep.equal(wvPpPlaceNames(r, ps)).and.to.include.members(["Fjord University", "Dune College", "Reed School"]);
        wvPpPlaceAct(r, ps.find((p) => p.name === "Dune College")!, "keep", "2026-12-23");
        expect(wvPpPlaceNamesBy(r, ps).shown).to.include("Dune College").and.not.to.include("Fjord University");
    });
    it("an institution the user removed tells of no grant, nor does another spelling with its ROR id", () => {
        const ps = wvPpPlaces({ openalex: [author({ institution: { ...FJORD.institution, ror: "https://ror.org/01abcde11" }, years: [2004, 2006, 2008] })] });
        const no = inst("Fjord University", "openalex", "rejected");
        expect(wvPpPlaceNames(rec(no), ps)).to.deep.equal([]);
        expect(wvPpPlaceNames(rec(no, inst("University of the Fjords", "orcid", "confirmed", { ref: { ror: "01abcde11" } })), ps)).to.deep.equal([]);
    });
    it("the shown names: every spelling of a shown post, never a removed one, an empty one or a rejected spelling", () => {
        const org = { name: "Silt Institute", "disambiguated-organization": { "disambiguated-organization-identifier": "https://ror.org/02abcde22" } };
        const ps = wvPpPlaces({ orcid: { "activities-summary": { employments: { "affiliation-group": [{ summaries: [{ "employment-summary": { "start-date": { year: { value: "2011" } }, organization: org } }] }] } } } });
        expect(wvPpPlaceNamesBy(rec(inst("Silt Inst. of Mud", "wikidata", "suggested", { ref: { ror: "02abcde22" } })), ps).shown).to.deep.equal(["Silt Institute", "Silt Inst. of Mud"]);
        const gone = rec({ fact: "country", value: "NO", source: "me", status: "chosen" });
        wvPpPlaceAct(gone, ps[0], "reject", "2026-12-23");
        expect(wvPpPlaceNamesBy(gone, ps).shown).to.deep.equal([]);
        const ROR = { ref: { ror: "05gq02987" } };
        expect(wvPpPlaceNamesBy(rec(inst("Moss Academy", "me", "chosen", ROR), inst("Moss Acad. of Sands", "openalex", "rejected", ROR)), []).shown).to.deep.equal(["Moss Academy"]);
    });
});
