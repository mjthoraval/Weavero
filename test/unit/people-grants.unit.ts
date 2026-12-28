// The grants (srcmore140; MJT 2026-12-22 17:11, more sources): the ones a researcher lists on ORCID, the ones OpenAlex says
// they hold, and, apart, the ones their papers name, which are not said to be theirs. Recorded shapes, invented values.
import { expect } from "chai";
import * as SRC from "../../src/lib/people-sources";
import { WV_PP_FACTS_SHOWN, WvPpLine, wvPpAct, wvPpEdit, wvPpMerge, wvPpNewRecord, wvPpNormalizeRecord, wvPpRecordIsV5, wvPpRecordIsV6, wvPpShown } from "../../src/lib/people-record";
import { wvPpStoreDoc, wvPpStoreReadOnly } from "../../src/lib/people-store";
import { wvPpGrantCard, wvPpGrantsFromAwards, wvPpGrantsLost, wvPpGrantsOfWorks } from "../../src/lib/people-grants";

const O = "0000-0002-1825-0097", DAY = "2026-12-22";
const funding = (title: string, no: string, from: string, to: string | null, type = "grant", url: string | null = null) => ({ "funding-summary": [{
    title: { title: { value: title }, "translated-title": null }, type, url: url ? { value: url } : null,
    "external-ids": { "external-id": no ? [{ "external-id-type": "grant_number", "external-id-value": no, "external-id-url": null, "external-id-relationship": "self" }] : [] },
    "start-date": { year: { value: from } }, "end-date": to ? { year: { value: to } } : null, organization: { name: "Wold Research Council" } }] });
const orcid = (...group: unknown[]) => ({ "activities-summary": { fundings: { group } } });
const award = (id: string, name: string, no: string, from: number | null, to: number | null, more: object = {}) => ({ id: "https://openalex.org/" + id, display_name: name,
    funder: { id: "https://openalex.org/F1", display_name: "Foundation for Gravel" }, funder_award_id: no, start_year: from, end_year: to, landing_page_url: null, funding_type: "grant", ...more });
const named = (id: string, name: string | null, no: string) => ({ id: "https://openalex.org/" + id, display_name: name, funder_award_id: no, funder_id: "https://openalex.org/F1", funder_display_name: "Foundation for Gravel" });
const grants = (ls: { fact: string }[]) => ls.filter((l) => l.fact === "grant");
const rec = () => wvPpNewRecord("p1", "Fewcombe", "Rae");

describe("lib/people-grants", () => {
    it("ORCID's own list: title, funder, number, years; confirmed; a prize is no grant", () => {
        const ls = grants(SRC.wvPpFromOrcid(orcid(funding("Pebbles that fall", "WRC-1", "2021", "2025", "grant", "https://wrc.example/1"), funding("Medal of Silt", "", "2019", null, "award"), funding("Sand", "", "2016", null)), O));
        expect(ls).to.deep.equal([
            { fact: "grant", value: "Pebbles that fall", source: "orcid", url: "https://wrc.example/1", of: ["https://orcid.org/" + O], status: "confirmed", years: "2021–2025", grant: { by: "Wold Research Council", no: "WRC-1" } },
            { fact: "grant", value: "Sand", source: "orcid", url: "https://orcid.org/" + O, of: ["https://orcid.org/" + O], status: "confirmed", years: "2016", grant: { by: "Wold Research Council" } }]);
    });

    it("one title twice in a record is one grant, with both periods; with two numbers, two (test/unit/people-grantid.unit.ts)", () => {
        const years = (a: string, b: string) => (grants(SRC.wvPpFromOrcid(orcid(funding("Discovery Grant", a, "2015", "2018"), funding("Discovery grant", b, "2010", "2013")), O)) as { years?: string }[]).map((l) => l.years);
        expect([years("A", ""), years("", "A"), years("A 1", "a-1")]).to.deep.equal([0, 1, 2].map(() => ["2015–2018, 2010–2013"]));
        expect(years("A", "B")).to.deep.equal(["2015–2018", "2010–2013"]);
    });

    it("more than two periods of one grant: their whole span, however many", () => {
        const y = (...ps: Array<[string, string]>) => (grants(SRC.wvPpFromOrcid(orcid(...ps.map(([a, b]) => funding("Discovery Grant", "", a, b))), O)) as { years?: string }[]).map((l) => l.years);
        const ps: Array<[string, string]> = [["2010", "2013"], ["2014", "2016"], ["2017", "2020"], ["2021", "2024"], ["2025", "2026"]];
        expect([2, 3, 4, 5].map((n) => y(...ps.slice(0, n)))).to.deep.equal([["2010–2013, 2014–2016"], ["2010–2020"], ["2010–2024"], ["2010–2026"]]);
    });

    it("a grant they lead, with neither funder nor number", () => {
        expect(wvPpGrantsFromAwards({ results: [award("G2", "Dunes", "", 2023, null, { funder: null, lead: true })] }, []).map((l) => l.grant)).to.deep.equal([{ lead: true }]);
    });

    it("OpenAlex's awards: suggested, prizes out, one ORCID already lists (its number) not said twice", () => {
        const held = grants(SRC.wvPpFromOrcid(orcid(funding("Pebbles that fall", "WRC 1", "2021", "2025")), O)) as never[];
        const ls = wvPpGrantsFromAwards({ results: [award("G1", "Falling pebbles", "wrc-1", 2021, 2025), award("G2", "Dunes", "GR-7", 2023, null, { landing_page_url: "https://gravel.example/7" }),
            award("G3", "Prize of Nowhere", "", 2020, null, { funding_type: "prize" }), award("G4", "", "GR-9", null, null), award("G5", "x", "y", 2001, 2002, { landing_page_url: "javascript:alert(1)" })] }, held);
        expect(ls).to.deep.equal([
            { fact: "grant", value: "Dunes", source: "openalex", url: "https://gravel.example/7", status: "suggested", years: "2023", grant: { by: "Foundation for Gravel", no: "GR-7" } },
            { fact: "grant", value: "GR-9", source: "openalex", url: "https://openalex.org/G4", status: "suggested", grant: { by: "Foundation for Gravel", no: "GR-9" } },
            { fact: "grant", value: "x", source: "openalex", url: "https://openalex.org/G5", status: "suggested", years: "2001–2002", grant: { by: "Foundation for Gravel", no: "y" } }]);
        expect(wvPpGrantsFromAwards(null, [])).to.deep.equal([]);
    });

    it("the grants the papers name: counted once a paper, the most named first", () => {
        const w = [{ awards: [named("G1", "Gravel", "GR-1"), named("G1", "Gravel", "GR-1"), named("G2", null, "GR-2")] }, { awards: [named("G2", null, "GR-2")] }, { awards: null }, {}];
        expect(wvPpGrantsOfWorks([{ results: w }, null])).to.deep.equal([
            { id: "G2", name: "", no: "GR-2", by: "Foundation for Gravel", n: 2 }, { id: "G1", name: "Gravel", no: "GR-1", by: "Foundation for Gravel", n: 1 }]);
    });

    it("the card: the user's first, then ORCID's, OpenAlex's, the papers'; the newest first; one held is not repeated", () => {
        const r = rec();
        const o = SRC.wvPpFromOrcid(orcid(funding("Old sand", "A-1", "2001", "2003"), funding("New sand", "A-2", "2020", null)), O);
        wvPpMerge(r, [...o, ...wvPpGrantsFromAwards({ results: [award("G2", "Dunes", "GR-7", 2023, null), award("G3", "Silt", "GR-8", 2024, null), award("G4", "Not theirs", "GR-9", 2024, null)] }, [])], DAY);
        wvPpAct(r, "grant", "Dunes", "keep");
        wvPpAct(r, "grant", "Not theirs", "reject");
        wvPpEdit(r, "grant", "Typed by hand", DAY);
        const c = wvPpGrantCard(r, [{ id: "G9", name: "", no: "gr 7", by: "", n: 3 }, { id: "G8", name: "Other", no: "Z", by: "", n: 2 }]);
        const names = (k: "own" | "orcid" | "openalex") => c[k].map((x) => x.title);
        expect([names("own"), names("orcid"), names("openalex"), c.papers.map((p) => p.id)]).to.deep.equal([["Dunes", "Typed by hand"], ["New sand", "Old sand"], ["Silt"], ["G8"]]);
        expect(c.onlyPapers).to.equal(false);
        expect(wvPpGrantCard(rec(), [{ id: "G8", name: "Other", no: "Z", by: "", n: 2 }]).onlyPapers).to.equal(true);
        expect(wvPpGrantCard(rec(), []).onlyPapers).to.equal(false);
    });

    it("the funder and number survive the file; the user's word on a grant writes format 6; the Facts card has no grant", () => {
        const r = rec();
        wvPpMerge(r, wvPpGrantsFromAwards({ results: [award("G2", "Dunes", "GR-7", 2023, null)] }, []), DAY);
        const back = wvPpNormalizeRecord(JSON.parse(JSON.stringify(r)));
        expect(back && back.lines[0].grant).to.deep.equal({ by: "Foundation for Gravel", no: "GR-7" });
        expect(wvPpStoreDoc([r], null).v).to.equal(1);
        wvPpAct(r, "grant", "Dunes", "reject");
        expect(wvPpStoreDoc([r], null).v).to.equal(6);
        expect(WV_PP_FACTS_SHOWN).to.not.include("grant");
    });

    it("format 6 is for a grant and for a place: a build that knows only format 5 leaves the file alone, this one loses neither", () => {
        for (const fact of ["grant", "place"]) for (const l of [{ source: "me", status: "chosen" }, { source: "openalex", status: "rejected" }] as const) {
            const r = rec();
            r.lines.push({ fact, value: "Peat University", years: "2004–2010", ...l });
            expect([wvPpRecordIsV5(r), wvPpRecordIsV6(r)], fact).to.deep.equal([false, true]);
            const doc = JSON.parse(JSON.stringify(wvPpStoreDoc([r], null)));
            expect(wvPpStoreReadOnly({ status: "ok", doc }, 5), "a format 5 build").to.equal("newer");
            expect(wvPpStoreReadOnly({ status: "ok", doc })).to.equal("");
            expect(wvPpNormalizeRecord(doc.people[0])!.lines).to.deep.equal(r.lines);
        }
        expect(WV_PP_FACTS_SHOWN, "no page for it yet").to.not.include("place");
    });

    it("asked by two profiles, a paper's grant says whose papers name it; asked by one, nothing more is kept", () => {
        const w = (ids: string[], ...gs: string[]) => ({ awards: gs.map((g) => ({ id: "https://openalex.org/" + g, display_name: "Silt " + g })), authorships: ids.map((x) => ({ author: { id: "https://openalex.org/" + x } })) });
        const pages = [{ results: [w(["A1", "A9"], "G1", "G2"), w(["A2"], "G1"), w(["A2", "A1"], "G1")] }];
        expect(wvPpGrantsOfWorks(pages, ["A1", "A2"]).map((g) => [g.id, g.n, g.asked])).to.deep.equal([["G1", 3, ["A1", "A2", "A2 A1"]], ["G2", 1, ["A1"]]]);
        for (const ids of [["A1"], undefined]) expect(wvPpGrantsOfWorks(pages, ids).some((g) => "asked" in g)).to.equal(false);
    });

    it("the requests: the awards by the profiles' ids, the works with the grants they name", () => {
        expect(SRC.WV_PP_API.openalexAwards(["A1", "A2"])).to.equal("https://api.openalex.org/awards?filter=investigators.author.id:A1|A2&per_page=200"
            + "&select=id,display_name,funder,funder_award_id,start_year,end_year,landing_page_url,funding_type,lead_investigator,investigators&sort=start_year:desc");
        expect(SRC.WV_PP_API.openalexAwardsByOrcid("0000-0002-1825-0097")).to.match(/&sort=start_year:desc$/);
        expect(SRC.WV_PP_API.openalexWorks(["A1"])).to.include(",awards");
    });

    it("an old grant, no word of whose it is: held by none of the profiles left, in a whole answer, it was the rejected one's", () => {
        const url = (a: string) => "https://openalex.org/" + a, g = (value: string, no: string, more: object = {}) => ({ fact: "grant", value, source: "openalex", status: "suggested", url: "https://fund.example/" + no, grant: { by: "A Fund", no, ...more } }) as WvPpLine;
        const id = (value: string, status: string) => ({ fact: "openalex", value, source: "openalex", status, url: url(value) }) as WvPpLine;
        const old = (st = "rejected") => { const r = wvPpNewRecord("p1", "Ondarra", "Ute"); r.lines.push(id("A1", st), id("A2", "suggested"), g("Grant 1", "N-1"), g("Grant 2", "N-2"), g("Grant 3", "N-3", { iD: "only" }), g("Grant 4", "N-4", { paper: true }), { ...g("Grant 5", "N-5"), status: "chosen" }); return r; };
        const see = (r: ReturnType<typeof old>) => wvPpShown(r, "grant").map((s) => s.value.slice(-1)).sort().join("");
        const now = [g("Grant 2", "N-2")];
        const r = old();
        expect(see(r), "until the next look-up, as before").to.equal("12345");
        wvPpGrantsLost(r, now);
        expect(see(r)).to.equal("2345");
        wvPpAct(r, "openalex", "A1", "restore");
        expect(see(r)).to.equal("12345");
        const none = old("suggested");
        wvPpGrantsLost(none, now);
        expect(none.lines.some((l) => l.of), "no profile rejected: nothing is said").to.equal(false);
    });
    it("one year, one period twice, three periods; the number whichever entry has it, never the programme's", () => {
        const g = (...f: unknown[]) => (grants(SRC.wvPpFromOrcid(orcid(...f), O)) as WvPpLine[])[0], F = (no: string, a: string, b: string | null) => funding("Discovery Grant", no, a, b);
        expect(g(F("", "2021", "2021")).years).to.equal("2021");
        expect(g(F("", "", null), F("", "2020", null)).years).to.equal("2020");
        expect(g(F("", "2015", "2018"), F("", "2015", "2018")).years).to.equal("2015–2018");
        expect(g(F("", "2015", "2018"), F("", "2010", "2013"), F("", "2020", "2022")).years).to.equal("2010–2022");
        expect([g(F("A 1", "2015", null), F("", "2010", null)), g(F("", "2015", null), F("A 1", "2010", null))].map((l) => l.grant!.no)).to.deep.equal(["A 1", "A 1"]);
        const f = F("S-1", "2020", null);
        f["funding-summary"][0]["external-ids"]["external-id"].unshift({ "external-id-type": "grant_number", "external-id-value": "P-9", "external-id-url": null, "external-id-relationship": "part-of" });
        expect(g(f).grant!.no).to.equal("S-1");
    });
    it("an award with no title and no number is none; a year out of range is none; an ANR grant ORCID has is not said twice", () => {
        const held = [{ fact: "grant", value: "Gouttes", source: "orcid", status: "confirmed", grant: { by: "Agence Nationale de la Recherche", no: "19-CE30-0001" } }] as WvPpLine[];
        const ls = wvPpGrantsFromAwards({ results: [award("G1", "", "", 2020, null), award("G2", "Dunes", "", 2021, 9999, { funder: null }), award("G3", "Drops", "ANR-19-CE30-0001", 2019, null)] }, held);
        expect(ls).to.deep.equal([{ fact: "grant", value: "Dunes", source: "openalex", url: "https://openalex.org/G2", status: "suggested", years: "2021" }]);
        expect(wvPpGrantsOfWorks([{ results: [{ awards: [named("G3", null, "")] }] }])).to.deep.equal([]);
    });
    it("OpenAlex's grants no profile gives any more: another source's, one of a profile still there, a refused one and a renamed one stay", () => {
        const url = (a: string) => "https://openalex.org/" + a, g = (value: string, no: string, more: object = {}) => ({ fact: "grant", value, source: "openalex", status: "suggested", url: "https://fund.example/" + no, grant: { by: "A Fund", no, ...more } }) as WvPpLine;
        const id = (value: string, status: string) => ({ fact: "openalex", value, source: "openalex", status, url: url(value) }) as WvPpLine;
        const old = (st = "rejected") => { const r = wvPpNewRecord("p1", "Ondarra", "Ute"); r.lines.push(id("A1", st), id("A2", "suggested"), g("Grant 1", "N-1"), g("Grant 2", "N-2"), g("Grant 3", "N-3", { iD: "only" }), g("Grant 4", "N-4", { paper: true }), { ...g("Grant 5", "N-5"), status: "chosen" }); return r; };
        const now = [g("Grant 2", "N-2")];
        const more = old();
        more.lines.push({ ...g("Grant 6", "N-6"), source: "orcid" }, { ...g("Grant 7", "N-7"), of: [url("A2")] }, { ...g("Grant 8", "N-8"), status: "rejected" }, g("Renamed since", "N-2"));
        const rest = () => JSON.stringify(more.lines.filter((l) => l.value !== "Grant 1")), before = rest();
        wvPpGrantsLost(more, now);
        expect(rest()).to.equal(before);
    });
    it("a refused country is no profile that still stands", () => {
        const url = (a: string) => "https://openalex.org/" + a, g = (value: string, no: string, more: object = {}) => ({ fact: "grant", value, source: "openalex", status: "suggested", url: "https://fund.example/" + no, grant: { by: "A Fund", no, ...more } }) as WvPpLine;
        const id = (value: string, status: string) => ({ fact: "openalex", value, source: "openalex", status, url: url(value) }) as WvPpLine;
        const old = (st = "rejected") => { const r = wvPpNewRecord("p1", "Ondarra", "Ute"); r.lines.push(id("A1", st), id("A2", "suggested"), g("Grant 1", "N-1"), g("Grant 2", "N-2"), g("Grant 3", "N-3", { iD: "only" }), g("Grant 4", "N-4", { paper: true }), { ...g("Grant 5", "N-5"), status: "chosen" }); return r; };
        const now = [g("Grant 2", "N-2")];
        const c = old("suggested");
        c.lines.push({ fact: "country", value: "SE", source: "orcid", status: "rejected" });
        wvPpGrantsLost(c, now);
        expect(c.lines.some((l) => l.of)).to.equal(false);
    });
});
