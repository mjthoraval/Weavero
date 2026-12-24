// Node-tier unit tests for an institution's name written two ways (src/lib/people-org.ts, and wvPpSame's use of it) --
// plain Node via `npm run test:unit`. Public institutions' names and invented ones; the people are invented.
import { expect } from "chai";
import { wvPpOrgAcronymOf, wvPpOrgKey, wvPpRorId } from "../../src/lib/people-org";
import { wvPpConflictOf, wvPpMoreOf, wvPpConflicts } from "../../src/lib/people-list";
import { WvPpLine, WvPpRecord, wvPpAct, wvPpFold, wvPpGroups, wvPpNormalizeRecord, wvPpSame, wvPpShown } from "../../src/lib/people-record";

const SAME: Array<[string, string]> = [
    ["King Abdullah University of Science and Technology (KAUST)", "King Abdullah University of Science and Technology"],
    ["King Abdullah University of Science & Technology", "King Abdullah University of Science and Technology (KAUST)"],
    ["Massachusetts Institute of Technology (MIT)", "Massachusetts Institute of Technology"],
    ["The University of Tokyo", "University of Tokyo"],
    ["École Polytechnique", "Ecole polytechnique"],
    ["Centre National de la Recherche Scientifique (CNRS)", "Centre national de la recherche scientifique"],
    ["École polytechnique fédérale de Lausanne (EPFL)", "Ecole Polytechnique Fédérale de Lausanne"],
    ["Technische Universität München (TUM)", "Technische Universitat Munchen"],
    ["Institut national de recherche en informatique et en automatique (INRIA)", "Institut National de Recherche en Informatique et en Automatique"],
    ["University of California, San Diego", "University of California San Diego"],
    ["Ohio State University, The", "Ohio State University The"],
    ["Imaginary Institute of Flows (IIF), Nowhere", "Imaginary Institute of Flows, Nowhere"],
];
const OTHER: Array<[string, string, string]> = [
    ["University of California (UCLA)", "University of California", "the bracket says which campus"],
    ["University of California, Berkeley", "University of California, San Diego", "two campuses"],
    ["University of Nowhere", "University Hospital of Nowhere", "a hospital and its university"],
    ["University of Nowhere, Department of Physics", "University of Nowhere, Department of Chemistry", "two departments"],
    ["University of Nowhere, Department of Physics", "University of Nowhere", "a department and its university"],
    ["KAUST", "King Abdullah University of Science and Technology", "the short name alone"],
    ["Delft University of Technology (Aerospace)", "Delft University of Technology", "a bracket that is no acronym"],
    ["Imaginary Institute of Flows (Paris)", "Imaginary Institute of Flows (Lyon)", "two towns"],
    ["University of the Arts", "University of Arts", "The inside a name"],
    ["The", "", "nothing left"],
    ["École Normale Supérieure", "École Normale Supérieure de Lyon", "two schools"],
    ["Northeastern University", "Northwestern University", "two names"],
];

describe("lib/people-org -- an institution's name written two ways", () => {
    for (const [a, b] of SAME) it("the same: " + a + " | " + b, () => {
        expect(wvPpOrgKey(a)).to.equal(wvPpOrgKey(b));
        for (const f of ["institution", "phd.institution"]) expect(wvPpSame(f, a, b) && wvPpSame(f, b, a), f).to.equal(true);
    });
    for (const [a, b, why] of OTHER) it("two: " + a + " | " + b + " -- " + why, () => {
        expect(wvPpOrgKey(a)).to.not.equal(wvPpOrgKey(b));
        for (const f of ["institution", "phd.institution"]) expect(wvPpSame(f, a, b) || wvPpSame(f, b, a), f).to.equal(false);
    });
    it("the same ROR id decides, whatever the words; a different one, or one alone, leaves it to the words", () => {
        const A = { ror: "01q3tbs38" }, B = { ror: "05a28rw58" };
        expect(wvPpSame("institution", "KAUST", "King Abdullah University of Science and Technology", A, A)).to.equal(true);
        expect(wvPpSame("institution", "KAUST", "King Abdullah University of Science and Technology", A, B)).to.equal(false);
        expect(wvPpSame("institution", "KAUST", "King Abdullah University of Science and Technology", A)).to.equal(false);
        expect(wvPpSame("institution", "University of Nowhere", "The University of Nowhere", A, B), "the same words still").to.equal(true);
    });
    it("the other facts as before: a position's or a thesis's words are not an institution's", () => {
        expect(wvPpSame("position", "The Professor", "Professor")).to.equal(false);
        expect(wvPpSame("phd.thesis", "Drops (DR)", "Drops")).to.equal(false);
        expect(wvPpSame("position", "Professor", "professor")).to.equal(true);
    });
    it("an acronym is made of the first letters of the name's words, in order", () => {
        expect(wvPpOrgAcronymOf("KAUST", "King Abdullah University of Science and Technology")).to.equal(true);
        expect(wvPpOrgAcronymOf("C.N.R.S.", "Centre national de la recherche scientifique")).to.equal(true);
        expect(wvPpOrgAcronymOf("MIT", "The Massachusetts Institute of Technology")).to.equal(true);
        expect(wvPpOrgAcronymOf("UCLA", "University of California")).to.equal(false);
        expect(wvPpOrgAcronymOf("TU", "Delft University of Technology")).to.equal(false);
        expect(wvPpOrgAcronymOf("X", "X-ray Institute")).to.equal(false);
        expect(wvPpOrgAcronymOf("", "Anything")).to.equal(false);
    });
    it("a ROR id by its address or alone; nothing else", () => {
        expect(wvPpRorId("https://ror.org/01q3tbs38")).to.equal("01q3tbs38");
        expect(wvPpRorId("ror.org/01Q3TBS38/")).to.equal("01q3tbs38");
        expect(wvPpRorId("01q3tbs38")).to.equal("01q3tbs38");
        for (const v of ["", null, "grid.45672.32", "https://ror.org/", "https://example.org/01q3tbs38", "11q3tbs38", "127355"]) expect(wvPpRorId(v), String(v)).to.equal("");
    });
});

describe("lib/people-list -- wvPpConflictOf(): the values at stake for one fact", () => {
    const rec = (lines: Array<Partial<WvPpLine> & { fact: string; value: string; source: string; status: string }>): WvPpRecord =>
        wvPpNormalizeRecord({ id: "p1", last: "Orgtest", first: "Ann", lines, tags: [], added: "2026-12-22" }) as WvPpRecord;
    const L = (value: string, source: string, status: string, more?: Partial<WvPpLine>) => Object.assign({ fact: "institution", value, source, status }, more || {});

    it("the institution of MJT's shot (2026-12-22 15:02), its acronym in one source: one value, nothing to check", () => {
        const r = rec([L("King Abdullah University of Science and Technology (KAUST)", "orcid", "confirmed"), L("King Abdullah University of Science and Technology", "scholar", "suggested")]);
        expect(wvPpConflictOf(r, "institution")).to.equal(null);
        expect(wvPpConflicts(r)).to.deep.equal([]);
        const s = wvPpShown(r, "institution");
        expect(s).to.have.length(1);
        expect(s[0].value, "as the source that decides writes it").to.equal("King Abdullah University of Science and Technology (KAUST)");
        expect(s[0].sources).to.deep.equal(["orcid", "scholar"]);
    });
    it("two institutions: each with its sources and their dates, the shown one first", () => {
        const r = rec([L("Twente", "scholar", "suggested", { date: "2026-12-20" }), L("University of Twente", "orcid", "confirmed", { date: "2026-12-21" }), L("The University of Twente", "wikidata", "suggested", { date: "2026-12-19" })]);
        // The one shown has two sources: the other is true too (people-differ.unit.ts), not to check.
        expect(wvPpConflictOf(r, "institution")).to.equal(null);
        expect(wvPpMoreOf(r, "institution")).to.deep.equal([
            { value: "University of Twente", from: [{ source: "orcid", date: "2026-12-21" }, { source: "wikidata", date: "2026-12-19" }], isNew: false, chosen: false },
            { value: "Twente", from: [{ source: "scholar", date: "2026-12-20" }], isNew: false, chosen: false },
        ]);
    });
    it("a line that has the words of one and the ROR id of the other makes them one", () => {
        const ref = { ror: "01q3tbs38" };
        const r = rec([L("KAUST", "scholar", "suggested", { ref }), L("King Abdullah University of Science and Technology", "wikidata", "suggested"), L("King Abdullah University of Science and Technology", "orcid", "confirmed", { ref })]);
        expect(wvPpGroups(r, "institution")).to.have.length(1);
        expect(wvPpConflictOf(r, "institution")).to.equal(null);
    });
    it("the choice settles it; the same institution written another way since brings nothing back, another one does", () => {
        const r = rec([L("University of Twente", "orcid", "confirmed"), L("Imaginary Institute of Flows", "scholar", "suggested")]);
        expect(wvPpConflictOf(r, "institution")).to.have.length(2);
        expect(wvPpAct(r, "institution", "University of Twente", "keep")).to.equal(true);
        expect(wvPpConflictOf(r, "institution")).to.equal(null);
        r.lines.push(L("The University of Twente", "orcid", "suggested", { isNew: true }) as WvPpLine);
        expect(wvPpConflictOf(r, "institution"), "written another way").to.equal(null);
        r.lines.push(L("University of Nowhere", "idref", "suggested", { isNew: true }) as WvPpLine);
        expect((wvPpConflictOf(r, "institution") || []).map((x) => [x.value, x.chosen, x.isNew])).to.deep.equal([["University of Twente", true, true], ["University of Nowhere", false, true]]);
    });
    it("on a list of invented researchers, one a pair of the tables above: only the real differences are left", () => {
        const pairs: string[][] = [...SAME, ...OTHER.filter((p) => p[1])];
        const before = pairs.filter(([a, b]) => wvPpFold(a) !== wvPpFold(b)).length;
        const after = pairs.filter(([a, b]) => !!wvPpConflictOf(rec([L(a, "orcid", "confirmed"), L(b, "scholar", "suggested")]), "institution")).length;
        console.log("        " + pairs.length + " researchers with two sources: " + before + " listed before, " + after + " now");
        expect(after).to.equal(OTHER.length - 1);
        expect(before).to.be.above(after);
    });
});
