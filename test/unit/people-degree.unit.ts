// What a degree on ORCID is (peoplefix357, review P6): a doctorate, another doctor's degree under its own name, or nothing.
// An honorary one is never theirs to have earned. Every person and place is invented.
import { expect } from "chai";
import { wvPpPlaceRows, wvPpPlaces, wvPpPlacesOf } from "../../src/lib/people-places";
import { WvPpLine, WvPpRecord, wvPpAct, wvPpMerge, wvPpNewRecord, wvPpShown } from "../../src/lib/people-record";
import { wvPpFromOrcid, wvPpOrcidIsPhd } from "../../src/lib/people-sources";
import { wvPpOldTaken } from "../../src/lib/people-asked";

const iD = "0000-0002-1825-0097", DAY = "2026-12-20";
const date = (y: number | null) => (y ? { year: { value: String(y) }, month: null, day: null } : null);
const study = (role: string, name: string, from: number | null, to: number | null, country = "SE") => ({ summaries: [{ "education-summary": { "role-title": role, "start-date": date(from), "end-date": date(to), organization: { name, address: { country } } } }] });
const orcid = (...studies: unknown[]) => ({ "orcid-identifier": { path: iD }, "activities-summary": { employments: { "affiliation-group": [] }, educations: { "affiliation-group": studies } } });
const phds = (ls: readonly WvPpLine[]) => ls.filter((l) => l.fact.startsWith("phd.")).map((l) => [l.fact.slice(4), l.value]);
const rec = (...ls: Array<[string, string, WvPpLine["status"]?]>): WvPpRecord => {
    const r = wvPpNewRecord("p1", "Fewcombe", "Rae");
    r.lines.push({ fact: "orcid", value: iD, source: "me", status: "chosen", date: DAY });
    for (const [fact, value, status] of ls) r.lines.push({ fact, value, source: "orcid", status: status || "confirmed", date: DAY });
    return r;
};

describe("lib/people-degree -- what a degree on ORCID is", () => {
    it("an honorary degree is no PhD, in any language", () => {
        for (const role of ["Doctor honoris causa", "Honorary doctorate", "Honorary Doctor of Science", "Dr. h.c.", "Dr. h. c. mult.", "Doctorat honoris causa", "Docteur honoris causa", "Doctorado honorífico", "Dottorato ad honorem", "Ehrendoktor", "Ehrendoktorwürde", "Doktor ehrenhalber", "Dr. e.h.", "Hon. DSc", "Hon. PhD", "名誉博士", "荣誉博士", "PhD (honorary)"]) expect(wvPpOrcidIsPhd(role), role).to.equal(false);
    });
    it("a professional doctor's degree is no PhD, one beside a PhD is", () => {
        for (const role of ["Doctor of Medicine", "Doctor of Medicine (MD)", "MD", "M.D.", "Juris Doctor", "J.D.", "Doctor of Dental Surgery", "Doctor of Pharmacy", "PharmD", "Doctor of Veterinary Medicine", "Thèse d'exercice", "Doctorat en médecine", "Docteur en pharmacie", "Dr. med.", "Dr. med. dent.", "Doktor der Medizin", "Doctor of Physical Therapy", "Doctor of Education", "EdD", "Ed.D.", "Doctor of Laws", "LL.D.", "Doctor of Business Administration", "DBA", "Doctor of Musical Arts", "Doctor of Public Health", "DrPH"]) expect(wvPpOrcidIsPhd(role), role).to.equal(false);
        for (const role of ["MD, PhD", "MD/PhD", "PhD in Medicine", "PhD in Education", "Doctor of Philosophy in Law", "Doctorado en Medicina", "Dottorato di ricerca in Medicina", "Dr. rer. medic."]) expect(wvPpOrcidIsPhd(role), role).to.equal(true);
    });
    it("a doctorate in other languages is one", () => {
        for (const role of ["Doctorado en Física", "Doctora en Química", "Doctor en Ciencias", "Dottorato di ricerca", "Dottore di ricerca in Fisica", "Doutorado", "Doutoramento em Física", "Doutor em Engenharia", "Doktor", "Doktorgrad", "Dr.-Ing.", "Dr. Ing.", "Doktor-Ingenieur", "Dr. phil.", "Dr. sc. ETH", "Promotion", "Promotion in Physik", "Doctorat", "Docteur en physique", "Doctoraat", "Doktorsexamen", "Doktora", "博士", "理学博士", "博士後期課程", "박사", "دكتوراه", "Доктор философии", "Διδακτορικό δίπλωμα"]) expect(wvPpOrcidIsPhd(role), role).to.equal(true);
    });
    it("what is not recognised is never made a PhD", () => {
        for (const role of ["", "MSc", "Dottore in Fisica", "博士后", "博士後研究員", "博士前期課程", "Doctoral supervisor", "Thèse de master", "Mémoire de maîtrise", "Promotion to Reader", "Кандидат физико-математических наук", "Diploma", "BMD", "Madrid", null, undefined, 3]) expect(wvPpOrcidIsPhd(role), String(role)).to.equal(false);
    });

    it("ORCID's lines: no PhD from an honorary or a medical degree", () => {
        expect(phds(wvPpFromOrcid(orcid(study("Doctor honoris causa", "Silt University", null, 2020), study("Doctor of Medicine", "Reed School", 1995, 2001)), iD))).to.deep.equal([]);
        expect(phds(wvPpFromOrcid(orcid(study("Doctor honoris causa", "Silt University", null, 2020), study("Doctorado en Física", "Peat University", 1986, 1990)), iD))).to.deep.equal([["institution", "Peat University"], ["country", "SE"], ["year", "1990"]]);
    });

    it("the affiliations: a medical degree under the name ORCID prints, an honorary one in no line", () => {
        const ps = wvPpPlaces({ orcid: orcid(study("Doctor honoris causa", "Silt University", null, 2020), study("Doctor of  Medicine", "Reed School", 1995, 2001), study("PhD", "Peat University", 2001, 2005)) });
        expect(ps.map((p) => [p.name, p.phd, p.degree])).to.deep.equal([["Peat University", true, undefined], ["Reed School", true, "Doctor of Medicine"]]);
    });
    it("both at one institution, in either order: the PhD and its years", () => {
        const md = study("MD", "Reed School", 1995, 2001), phd = study("PhD", "Reed School", 2001, 2005);
        for (const o of [orcid(md, phd), orcid(phd, md)]) expect(wvPpPlaces({ orcid: o }).map((p) => [p.degree, p.runs])).to.deep.equal([[undefined, [[2001, 2005]]]]);
    });

    describe("a record saved before, from the answer it kept", () => {
        const wrong = orcid(study("Doctor honoris causa", "Silt University", null, 2020, "NO"));
        const cache = (json: unknown) => ({ date: DAY, raw: { orcid: json } });
        it("the wrong PhD goes, once", () => {
            const r = rec(["phd.institution", "Silt University"], ["phd.country", "NO"], ["phd.year", "2020"]);
            expect(wvPpOldTaken(r, cache(wrong))).to.equal(true);
            expect(phds(r.lines)).to.deep.equal([]);
            expect(wvPpOldTaken(r, cache(wrong))).to.equal(false);
        });
        it("the right one beside it stays, with what the two share", () => {
            const r = rec(["phd.institution", "Peat University"], ["phd.country", "SE"], ["phd.year", "1990"], ["phd.institution", "Silt University"], ["phd.year", "2020"]);
            wvPpOldTaken(r, cache(orcid(study("PhD", "Peat University", 1986, 1990), study("Doctor honoris causa", "Silt University", null, 2020))));
            expect(phds(r.lines)).to.deep.equal([["institution", "Peat University"], ["country", "SE"], ["year", "1990"]]);
        });
        it("a doctorate that was not read is there, not marked new", () => {
            const r = rec(), json = orcid(study("Doctorado en Física", "Peat University", 1986, 1990));
            expect(wvPpOldTaken(r, cache(json))).to.equal(true);
            expect(phds(r.lines)).to.deep.equal([["institution", "Peat University"], ["country", "SE"], ["year", "1990"]]);
            expect(r.lines.some((l) => l.isNew)).to.equal(false);
            expect(wvPpOldTaken(r, cache(json))).to.equal(false);
        });
        it("the user's word stays: kept, rejected, or typed", () => {
            const r = rec(["phd.institution", "Silt University"], ["phd.year", "2020"]);
            wvPpAct(r, "phd.institution", "Silt University", "keep");
            wvPpAct(r, "phd.year", "2020", "reject");
            wvPpOldTaken(r, cache(wrong));
            expect(r.lines.filter((l) => l.fact.startsWith("phd.")).map((l) => [l.value, l.status])).to.deep.equal([["Silt University", "chosen"], ["2020", "rejected"]]);
        });
        it("the answer of an iD that is not theirs changes nothing", () => {
            const r = rec(["phd.year", "2020"]);
            r.lines[0].status = "rejected";
            expect(wvPpOldTaken(r, cache(wrong))).to.equal(false);
            expect(phds(r.lines)).to.deep.equal([["year", "2020"]]);
        });
        it("a new look-up gives the same", () => {
            const r = rec(["phd.institution", "Silt University"], ["phd.year", "2020"]);
            wvPpOldTaken(r, cache(wrong));
            wvPpMerge(r, wvPpFromOrcid(wrong, iD), "2026-12-27");
            expect(wvPpShown(r, "phd.institution")).to.deep.equal([]);
            expect(wvPpPlaceRows(r, wvPpPlacesOf(r, cache(wrong), 2026))).to.deep.equal([]);
        });
    });
});
