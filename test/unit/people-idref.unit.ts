// Node-tier unit tests for IdRef by the ORCID iD (srcmore140; MJT 2026-12-22 17:11, more sources, "such as the ones for
// France"): the number its service gives for an ORCID iD, and what the whole notice says (lib/people-sources.ts wvPpIdrefOf,
// wvPpFromIdref). The shapes were recorded from www.idref.fr on 2026-12-22 (UNIMARC as JSON: a subfield alone is an object, a
// number a number); every name and id here is invented.
import { expect } from "chai";
import * as SRC from "../../src/lib/people-sources";
import { WvPpLine, wvPpAct, wvPpMerge, wvPpNewRecord, wvPpNormalize, wvPpNormalizeRecord } from "../../src/lib/people-record";

const PPN = "12345678X", ORCID = "0000-0002-1825-0097";
type Sub = [string | number, string | number];
const f = (tag: string, ...subs: Sub[]) => { const s = subs.map(([code, content]) => ({ code, content })); return { tag, ind1: " ", ind2: " ", subfield: s.length === 1 ? s[0] : s }; };
const notice = (...fields: unknown[]) => ({ record: { controlfield: [{ tag: "001", content: PPN }], datafield: fields } });
const id = (kind: string, v: string | number) => f("035", ["a", v], [2, kind], ["C", "ABES"], ["d", 20240912]);
const short = (ls: WvPpLine[]) => ls.map((l) => [l.fact, l.value, ...(l.years ? [l.years] : [])]);
const jobs = (...texts: Array<["340" | "810", string]>) => short(SRC.wvPpFromIdref(notice(...texts.map(([t, x]) => (t === "340" ? f("340", [7, "ba0yba0y"], ["a", x]) : f("810", ["a", "A book / U. Ondarra, 2002"], ["b", x])))), PPN)).filter((l) => l[0] === "position");

describe("lib/people-sources -- IdRef", () => {
    it("the number for an ORCID iD; nobody, and an answer that is none", () => {
        const one = (result: unknown) => ({ sudoc: { query: { identifiant: ORCID, result } } });
        expect(SRC.wvPpIdrefOf(one({ ppn: PPN }))).to.equal(PPN);
        expect(SRC.wvPpIdrefOf(one([{ ppn: "900071176" }, { ppn: PPN }])), "two notices of one person: the first").to.equal("900071176");
        expect(SRC.wvPpIdrefOf({ sudoc: [{ query: { result: { ppn: PPN } } }] })).to.equal(PPN);
        for (const j of [{ sudoc: null }, {}, null, one(null), one({ ppn: "12" })]) expect(SRC.wvPpIdrefOf(j), JSON.stringify(j)).to.equal("");
    });

    it("the ids of the notice: confirmed as IdRef's are, each with the notice's page", () => {
        const ls = SRC.wvPpFromIdref(notice(id("ORCID", ORCID), id("WIKIDATA", "https://www.wikidata.org/wiki/Q999"), id("SCOPUSID", 36500000000), id("ZBMATH", "ondarra.ute"), id("IDHAL", "ute-ondarra"),
            id("VIAF", "http://viaf.org/viaf/1"), f("035", ["a", "frBN000000000"])), PPN);
        expect(short(ls)).to.deep.equal([["idref", PPN], ["orcid", ORCID], ["wikidata", "Q999"], ["scopus", "36500000000"], ["zbmath", "ondarra.ute"], ["hal", "ute-ondarra"]]);
        for (const l of ls) expect([l.source, l.status, l.url], l.fact).to.deep.equal(["idref", "confirmed", "https://www.idref.fr/" + PPN]);
    });

    it("the year of birth, suggested; none when the notice does not know it", () => {
        const born = (...x: unknown[]) => SRC.wvPpFromIdref(notice(...x), PPN).filter((l) => l.fact === "birth.year").map((l) => [l.value, l.status]);
        expect(born(f("103", ["a", 1963]))).to.deep.equal([["1963", "suggested"]]);
        expect(born(f("103", ["a", "19630915"]))).to.deep.equal([["1963", "suggested"]]);
        expect(born(f("200", ["a", "Ondarra"], ["b", "Ute"], ["f", "1963-...."]))).to.deep.equal([["1963", "suggested"]]);
        for (const x of ["19XX", "19..", ""]) expect(born(f("103", ["a", x]), f("200", ["f", "19..-...."])), x).to.deep.equal([]);
    });

    it("the newest dated job, its year beside it, suggested; no thesis supervised, no undated or past title", () => {
        expect(jobs(["810", "Directeur de recherche au CNRS (en 2002)"])).to.deep.equal([["position", "Directeur de recherche au CNRS", "2002"]]);
        expect(jobs(["340", "Chercheuse à l'Université de Nulle-Part, Département de physique (UMR 0000), 2009"], ["810", "Maîtresse de conférences (en 2004)"]))
            .to.deep.equal([["position", "Chercheuse à l'Université de Nulle-Part, Département de physique (UMR 0000)", "2009"]]);
        expect(jobs(["340", "Professeur associé en génie mécanique à l'université d'Ailleurs depuis septembre 2018"])).to.deep.equal([["position", "Professeur associé en génie mécanique à l'université d'Ailleurs", "2018–"]]);
        expect(jobs(["340", "Professeure à l'université d'Ailleurs (2010-2015)"])).to.deep.equal([["position", "Professeure à l'université d'Ailleurs", "2010–2015"]]);
        for (const t of ["Directeur de thèse à l'Université de Nulle-Part en 2010 et 2013", "Professeur de physique", "Ancien élève de l'Ecole normale supérieure, promotion 2001", "A écrit une histoire des gouttes en 1998"]) expect(jobs(["340", t]), t).to.deep.equal([]);
        // The year of a birth or a death is no post's (grantrev141b).
        for (const t of ["Physicien né en 1950", "Physicienne, née à Nulle-Part en 1950", "Professeur (Né en 1950)", "Astronome (naissance : 1950)", "Médecin, mort en 1998", "Géologue décédée en 2003"]) expect(jobs(["340", t]), t).to.deep.equal([]);
        expect(jobs(["340", "Physicien né en 1950"], ["810", "Ingénieur (en 1981)"])).to.deep.equal([["position", "Ingénieur", "1981"]]);
        expect(jobs(["340", "Professeur à l'université René-Morteau en 2004"])).to.deep.equal([["position", "Professeur à l'université René-Morteau", "2004"]]);
        expect(SRC.wvPpFromIdref(notice(f("810", ["b", "Ingénieure (en 2011)"])), PPN).find((l) => l.fact === "position")!.status).to.equal("suggested");
    });

    it("a year right after the last word: the word stays, a month goes", () => {
        for (const [t, v, y] of [["Maître de conférences 2009", "Maître de conférences", "2009"], ["Chercheuse au CNRS 2009", "Chercheuse au CNRS", "2009"], ["Professeur en physique 2009", "Professeur en physique", "2009"],
            ["Chercheuse au CNRS, 2009-2012", "Chercheuse au CNRS", "2009–2012"], ["Chercheuse au CNRS septembre 2018", "Chercheuse au CNRS", "2018"], ["Chercheuse au CNRS, en août 2018", "Chercheuse au CNRS", "2018"],
            ["Chercheuse au CNRS vers 1998", "Chercheuse au CNRS", "1998"], ["Chercheuse au CNRS (depuis janvier 2018)", "Chercheuse au CNRS", "2018–"], ["Professeure (nommée 2004)", "Professeure", "2004"]])
            expect(jobs(["340", t]), t).to.deep.equal([["position", v, y]]);
    });

    it("stored in the record: its ids confirmed, the year of birth and the job still suggested", () => {
        const r = wvPpNewRecord("pX", "Ondarra", "Ute");
        wvPpMerge(r, SRC.wvPpFromIdref(notice(id("ORCID", ORCID), f("103", ["a", 1963]), f("810", ["b", "Ingénieure (en 2011)"])), PPN), "2026-12-22");
        expect(r.lines.map((l) => [l.fact, l.status])).to.deep.equal([["idref", "confirmed"], ["orcid", "confirmed"], ["birth.year", "suggested"], ["position", "suggested"]]);
    });

    it("rejected and taken back, or set aside for the user's own and back: the year of birth is suggested again, an id confirmed", () => {
        const r = wvPpNewRecord("pX", "Ondarra", "Ute");
        wvPpMerge(r, SRC.wvPpFromIdref(notice(id("SCOPUSID", 36500000000), f("103", ["a", 1963])), PPN), "2026-12-22");
        const of = (fact: string) => r.lines.find((l) => l.fact === fact && l.source === "idref")!.status;
        for (const [fact, value] of [["birth.year", "1963"], ["scopus", "36500000000"]]) { wvPpAct(r, fact, value, "reject"); expect(of(fact)).to.equal("rejected"); wvPpAct(r, fact, value, "restore"); }
        expect([of("birth.year"), of("scopus")]).to.deep.equal(["suggested", "confirmed"]);
        r.lines.push({ fact: "birth.year", value: "1964", source: "me", status: "chosen", date: "2026-12-22" });
        wvPpNormalize(r);
        expect(of("birth.year")).to.equal("alternative");
        r.lines.pop();
        wvPpNormalize(r);
        expect(of("birth.year")).to.equal("suggested");
    });

    it("whose a notice is, by the ORCID iDs it carries", () => {
        const W = (...x: unknown[]) => SRC.wvPpIdrefWhose(notice(...x), [ORCID]);
        expect([W(id("ORCID", ORCID)), W(id("ORCID", "0000-0001-2345-6789")), W(id("ORCID", "0000-0001-2345-6789"), id("ORCID", ORCID)), W(id("SCOPUSID", 1)), SRC.wvPpIdrefWhose(null, [ORCID])]).to.deep.equal(["theirs", "other", "theirs", "", ""]);
        expect(SRC.wvPpIdrefWhose(notice(id("ORCID", ORCID)), []), "no iD to compare with").to.equal("");
    });

    it("read by a number only suggested: suggested, also once taken back or saved; confirmed when it is sure", () => {
        const r = wvPpNewRecord("pX", "Ondarra", "Ute"), ls = SRC.wvPpFromIdref(notice(id("SCOPUSID", 36500000000)), PPN);
        const all = (x = r) => x.lines.map((l) => l.status).join();
        wvPpMerge(r, ls.map((l) => ({ ...l, unsure: true as const })), "2026-12-22");
        expect(all()).to.equal("suggested,suggested");
        for (const what of ["reject", "restore"] as const) wvPpAct(r, "scopus", "36500000000", what);
        expect(all()).to.equal("suggested,suggested");
        expect(wvPpNormalizeRecord(JSON.parse(JSON.stringify(r)))!.lines.map((l) => l.unsure)).to.deep.equal([true, true]);
        wvPpAct(r, "scopus", "36500000000", "reject");
        wvPpMerge(r, ls, "2026-12-23");
        expect(all(), "the user's word stays").to.equal("confirmed,rejected");
        expect(r.lines.some((l) => l.unsure)).to.equal(false);
    });

    it("no notice: nothing", () => { for (const j of [null, {}, { record: null }]) expect(SRC.wvPpFromIdref(j, PPN)).to.deep.equal([]); });

    it("the addresses asked", () => {
        expect(SRC.WV_PP_API.idrefByOrcid(ORCID)).to.equal("https://www.idref.fr/services/id2idref/" + ORCID + "&format=text/json");
        expect(SRC.WV_PP_API.idrefNotice(PPN)).to.equal("https://www.idref.fr/" + PPN + ".json");
    });
    it("the newest post wherever it is noted; the title of a source cited is no post", () => {
        expect(jobs(["340", "Maîtresse de conférences (en 2004)"], ["810", "Chercheuse à l'Université de Nulle-Part, 2009"])).to.deep.equal([["position", "Chercheuse à l'Université de Nulle-Part", "2009"]]);
        expect(short(SRC.wvPpFromIdref(notice(f("810", ["a", "Astronome des flaques / U. Ondarra, 2004"], ["b", "Page de titre"])), PPN))).to.deep.equal([["idref", PPN]]);
    });

    it("an id given twice is one, one of the wrong shape none, one of another field none", () => {
        expect(short(SRC.wvPpFromIdref(notice(id("ORCID", ORCID), id("ORCID", ORCID), id("SCOPUSID", "no number"), f("899", ["a", "0000-0001-2345-6789"], [2, "ORCID"])), PPN))).to.deep.equal([["idref", PPN], ["orcid", ORCID]]);
    });
});
