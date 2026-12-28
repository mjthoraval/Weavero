// A rejected identifier says "this is somebody else": what that person's record gave is no longer shown, nor read anywhere,
// and is back when the identifier is (pplrej141, 2026-12-23): lib/people-record.ts wvPpLiveLines. Invented people.
import { expect } from "chai";
import { WV_PP_NAME_FACT, WvPpLine, WvPpRecord, wvPpAct, wvPpAge, wvPpGroups, wvPpIds, wvPpLiveLines, wvPpMerge, wvPpNameForms, wvPpNewRecord, wvPpNormalizeRecord, wvPpShown, wvPpMatchLines } from "../../src/lib/people-record";
import { wvPpConflicts, wvPpInfos, wvPpMergeInto } from "../../src/lib/people-list";
import { wvTrPeopleViews } from "../../src/lib/rel-people";
import { wvPpStoreFormat } from "../../src/lib/people-store";
import { wvPpGrantsFromAwards } from "../../src/lib/people-grants";
import { wvGhAwards } from "../../src/lib/people-holder";

const DAY = "2026-12-23", INS = "https://inspirehep.net/authors/1000001", IDR = "https://www.idref.fr/12345678X", OA = "https://openalex.org/", GS = "https://scholar.google.com/citations?user=AAAAAAAAAAAJ";
const line = (fact: string, value: string, source: WvPpLine["source"], url = "", more: Partial<WvPpLine> = {}): WvPpLine => ({ fact, value, source, status: "suggested", ...(url ? { url } : {}), ...more });
const rec = (...ls: WvPpLine[]): WvPpRecord => { const r = wvPpNewRecord("p1", "Ondarra", "Ute"); wvPpMerge(r, ls, DAY); return r; };
const shown = (r: WvPpRecord, fact: string) => wvPpShown(r, fact).map((s) => s.value);
const inspire = (more: WvPpLine[] = []) => rec(line("inspire", "U.Ondarra.1", "inspire", INS), line("institution", "Example U.", "inspire", INS), line("phd.year", "2007", "inspire", INS),
    line("link.advisor", "Otto Vale", "inspire", INS), line("wikidata", "Q99", "inspire", INS), line(WV_PP_NAME_FACT, "Ute Vale-Ondarra", "inspire", INS), ...more);

describe("lib/people-record -- what a rejected identifier's record gave", () => {
    it("goes with it everywhere a record is read, nothing erased; restored, it is back", () => {
        const r = inspire(), all = r.lines.length, copy = JSON.stringify(r.lines);
        expect(wvPpLiveLines(r), "nothing to leave out: the same list").to.equal(r.lines);
        wvPpAct(r, "inspire", "U.Ondarra.1", "reject");
        for (const f of ["institution", "phd.year", "link.advisor", "wikidata"]) expect(shown(r, f), f).to.deep.equal([]);
        expect(wvPpNameForms(r), "a form of the name").to.deep.equal([]);
        expect(wvPpIds(r, "wikidata"), "an identifier").to.deep.equal([]);
        expect(wvPpGroups(r, "inspire").map((g) => g[0].status), "the identifier itself stays, to be restored").to.deep.equal(["rejected"]);
        expect(wvTrPeopleViews([r])).to.deep.equal([]);
        const info = wvPpInfos([r]).get("p1")!;
        expect(JSON.stringify(info)).to.not.match(/Example U|Otto Vale/);
        expect(r.lines).to.have.length(all);
        wvPpAct(r, "inspire", "U.Ondarra.1", "restore");
        expect(JSON.stringify(r.lines)).to.equal(copy);
        expect(shown(r, "link.advisor")).to.deep.equal(["Otto Vale"]);
    });

    it("what the user kept or typed stays, and what another source gives too, by that source alone", () => {
        const r = inspire([line("institution", "Example U.", "scholar", GS), line("openalex", "A1", "openalex", OA + "A1")]);
        wvPpAct(r, "phd.year", "2007", "keep");
        r.lines.push(line("link.advisor", "Otto Vale", "me", "", { status: "chosen" }));
        wvPpAct(r, "inspire", "U.Ondarra.1", "reject");
        expect(shown(r, "phd.year")).to.deep.equal(["2007"]);
        expect(shown(r, "link.advisor")).to.deep.equal(["Otto Vale"]);
        expect(wvPpShown(r, "institution").map((s) => [s.value, s.sources])).to.deep.equal([["Example U.", ["scholar"]]]);
    });

    it("a value the user rejected stays rejected", () => {
        const r = inspire();
        wvPpAct(r, "institution", "Example U.", "reject");
        wvPpAct(r, "inspire", "U.Ondarra.1", "reject");
        wvPpMerge(r, [line("institution", "Example U.", "openalex", OA + "A1")], DAY);
        expect(shown(r, "institution")).to.deep.equal([]);
    });

    it("theses.fr goes with the IdRef number, HAL with the ORCID iD it is asked by; the others stay", () => {
        const r = rec(line("idref", "12345678X", "idref", IDR), line("phd.thesis", "On drops", "thesesfr", "https://theses.fr/12345678X"), line("birth.year", "1970", "idref", IDR),
            line("orcid", "0000-0002-1825-0097", "openalex"), line("position", "Reader", "orcid", "https://orcid.org/0000-0002-1825-0097"), line("hal", "ute-ondarra", "hal", "https://cv.hal.science/ute-ondarra"));
        wvPpAct(r, "idref", "12345678X", "reject");
        expect([shown(r, "phd.thesis"), shown(r, "birth.year"), shown(r, "position"), shown(r, "hal")]).to.deep.equal([[], [], ["Reader"], ["ute-ondarra"]]);
        wvPpAct(r, "orcid", "0000-0002-1825-0097", "reject");
        expect([shown(r, "position"), shown(r, "hal")]).to.deep.equal([[], []]);
    });

    it("another identifier beside it: only the rejected record's own values go, by their address", () => {
        const r = rec(line("openalex", "A1", "openalex", OA + "A1"), line("openalex", "A2", "openalex", OA + "A2"), line("institution", "Right U.", "openalex", OA + "A2"), line("country", "DE", "openalex", OA + "A1"));
        wvPpAct(r, "openalex", "A1", "reject");
        expect([live(r, "institution"), live(r, "country")]).to.deep.equal([["Right U."], []]);
        // INSPIRE's address is not made of the id: the id's own line tells it.
        const i = inspire([line("inspire", "U.Ondarra.2", "wikidata")]);
        wvPpAct(i, "inspire", "U.Ondarra.1", "reject");
        expect([shown(i, "inspire"), shown(i, "phd.year")]).to.deep.equal([["U.Ondarra.2"], []]);
        wvPpMerge(i, [line("inspire", "U.Ondarra.2", "inspire", INS + "2"), line("phd.year", "2007", "inspire", INS + "2")], DAY);
        expect(shown(i, "phd.year"), "the right record says the same year").to.deep.equal(["2007"]);
    });

    it("an identifier only the rejected record gave falls with it, and what stood by it", () => {
        const r = inspire([line("birth.year", "1971", "wikidata", "https://www.wikidata.org/wiki/Q99"), line("wikidata", "Q5", "me", "", { status: "rejected" })]);
        r.lines.find((l) => l.value === "Q5")!.status = "rejected";
        expect(shown(r, "birth.year")).to.deep.equal(["1971"]);
        wvPpAct(r, "inspire", "U.Ondarra.1", "reject");
        expect(shown(r, "birth.year")).to.deep.equal([]);
    });

    it("a look-up made meanwhile: that source's values stay away; another's are neither new nor a disagreement beside them", () => {
        const r = inspire();
        wvPpAct(r, "inspire", "U.Ondarra.1", "reject");
        wvPpMerge(r, [line("institution", "Example U.", "inspire", INS), line("link.lab", "Drops Lab", "inspire", INS), line("institution", "Right U.", "scholar", GS)], DAY);
        expect(wvPpShown(r, "institution").map((s) => [s.value, s.isNew, s.conflict])).to.deep.equal([["Right U.", false, false]]);
        expect(shown(r, "link.lab")).to.deep.equal([]);
        expect(wvPpConflicts(r)).to.deep.equal([]);
    });

    it("a grant OpenAlex found by the ORCID iD stays when the profile is rejected, and goes with the iD", () => {
        const award = (n: number) => ({ id: "https://openalex.org/G" + n, display_name: "Grant " + n, funder_award_id: "N-" + n, funder: { display_name: "A Fund" } });
        const r = rec(line("openalex", "A1", "openalex", OA + "A1"), line("orcid", "0000-0002-1825-0097", "orcid", "https://orcid.org/0000-0002-1825-0097"));
        wvPpMerge(r, wvPpGrantsFromAwards(wvGhAwards({ results: [award(1), award(3)] }, { results: [award(2), award(3)] }, r, []), []), DAY);
        const kept = wvPpNormalizeRecord(JSON.parse(JSON.stringify(r)))!;
        wvPpAct(kept, "openalex", "A1", "reject");
        expect(shown(kept, "grant").sort()).to.deep.equal(["Grant 2", "Grant 3"]);
        wvPpAct(kept, "orcid", "0000-0002-1825-0097", "reject");
        expect(shown(kept, "grant")).to.deep.equal([]);
        wvPpAct(kept, "openalex", "A1", "restore");
        expect(shown(kept, "grant").sort(), "the profile's, one of them found by the iD too").to.deep.equal(["Grant 1", "Grant 3"]);
    });

    it("a grant the ANR has with the ORCID iD goes with it; one it has under the name alone stays, unless the iD's laboratory was its only sign", () => {
        const g = (title: string, no: string, more: object = {}) => line("grant", title, "anr", "https://anr.fr/Project-" + no, { grant: { by: "Agence Nationale de la Recherche", no, ...more } });
        const r = rec(line("orcid", "0000-0002-1825-0097", "openalex"), g("Drops on walls", "ANR-19-CE30-0001"), g("Old drops", "ANR-07-JCJC-0046", { sign: "place" }), g("Older drops", "ANR-06-BLAN-0001", { sign: "lab" }), g("Kept drops", "ANR-15-CE08-0002"));
        wvPpAct(r, "grant", "Kept drops", "keep");
        expect(shown(r, "grant")).to.have.length(4);
        wvPpAct(r, "orcid", "0000-0002-1825-0097", "reject");
        expect(shown(r, "grant")).to.have.members(["Kept drops", "Old drops"]);
        wvPpAct(r, "orcid", "0000-0002-1825-0097", "restore");
        expect(shown(r, "grant")).to.have.length(4);
        expect(wvPpNormalizeRecord(JSON.parse(JSON.stringify(r)))!.lines.filter((l) => l.grant && l.grant.sign).map((l) => l.grant!.sign)).to.have.members(["place", "lab"]);
    });

    it("a line changed, added or taken away after a reading is seen at the next one", () => {
        const r = inspire();
        wvPpAct(r, "inspire", "U.Ondarra.1", "reject");
        const year = r.lines.find((l) => l.fact === "phd.year")!;
        expect(shown(r, "phd.year")).to.deep.equal([]);
        expect(wvPpLiveLines(r), "asked again: the same list").to.equal(wvPpLiveLines(r));
        year.status = "chosen";
        expect(shown(r, "phd.year")).to.deep.equal(["2007"]);
        year.status = "suggested";
        r.lines.push(line("inspire", "U.Ondarra.2", "me", "", { status: "chosen" }));
        year.url = INS + "2";
        expect(shown(r, "phd.year"), "another identifier, the value now from its record").to.deep.equal(["2007"]);
        year.url = INS;
        expect(shown(r, "phd.year")).to.deep.equal([]);
        r.lines.pop();
        r.lines = r.lines.filter((l) => l.fact !== "inspire");
        expect(shown(r, "phd.year"), "the rejection gone").to.deep.equal(["2007"]);
    });

    it("the file keeps its format, and every line", () => {
        const r = inspire(), v = wvPpStoreFormat([r]);
        wvPpAct(r, "wikidata", "Q99", "reject");
        const n = r.lines.length;
        expect(wvPpStoreFormat([r]), "a rejected Wikidata item").to.be.at.least(v);
        expect(wvPpNormalizeRecord(JSON.parse(JSON.stringify(r)))!.lines).to.have.length(n);
    });

    // ---- a line knows every profile that gave it (the review of 2026-12-23, j5 1 and 2) ----

    const profile = (id: string, ...ls: Array<[string, string]>) => [line("openalex", id, "openalex", OA + id), ...ls.map(([f, v]) => line(f, v, "openalex", OA + id))];
    const again = (r: WvPpRecord) => wvPpNormalizeRecord(JSON.parse(JSON.stringify(r)))!;
    const both: Array<[string, string]> = [["institution", "Both U."], ["country", "NO"], [WV_PP_NAME_FACT, "U. Ondarra-Both"]];
    /** With the institutions of papers, which are not shown: what they say of a grant goes with their profile too. */
    const live = (r: WvPpRecord, f: string) => wvPpMatchLines(r).filter((l) => l.fact === f && l.status !== "rejected").map((l) => l.value).sort();
    const said = (r: WvPpRecord) => ["institution", "country", WV_PP_NAME_FACT].map((f) => live(r, f).join("|"));

    it("an institution, a country and a name form two profiles give stay with the one that stands, whichever is rejected", () => {
        for (const no of ["A1", "A2"]) {
            const r = again(rec(...profile("A1", ...both, ["institution", "One U."]), ...profile("A2", ...both, ["institution", "Two U."])));
            wvPpAct(r, "openalex", no, "reject");
            expect(said(r), no + " rejected").to.deep.equal(["Both U.|" + (no === "A1" ? "Two U." : "One U."), "NO", "U. Ondarra-Both"]);
            expect(r.lines.filter((l) => l.value === "Both U.").map((l) => l.url), "its link is the standing profile's").to.deep.equal([OA + (no === "A1" ? "A2" : "A1")]);
            wvPpAct(r, "openalex", no === "A1" ? "A2" : "A1", "reject");
            expect(said(r), "both rejected").to.deep.equal(["", "", ""]);
            wvPpAct(r, "openalex", "A1", "restore");
            expect(live(r, "institution")).to.deep.equal(["Both U.", "One U."]);
        }
    });

    it("the user's kept value stays with nobody left to give it", () => {
        const r = rec(...profile("A1", ...both), ...profile("A2", ...both));
        wvPpAct(r, "institution", "Both U.", "keep");
        for (const a of ["A1", "A2"]) wvPpAct(r, "openalex", a, "reject");
        expect(shown(r, "institution")).to.deep.equal(["Both U."]);
    });

    it("two records merged: the line both had is of both profiles", () => {
        const r = rec(...profile("A1", ...both)), d = rec(...profile("A2", ...both));
        d.id = "p2";
        wvPpMergeInto(r, d);
        wvPpAct(r, "openalex", "A1", "reject");
        expect(said(r)).to.deep.equal(["Both U.", "NO", "U. Ondarra-Both"]);
        wvPpAct(r, "openalex", "A2", "reject");
        expect(said(r)).to.deep.equal(["", "", ""]);
    });

    it("a profile that says it no more is not one that gives it; a rejected one, not asked, still is", () => {
        const r = rec(...profile("A1", ...both), ...profile("A2", ...both), ...profile("A3", ...both));
        wvPpAct(r, "openalex", "A3", "reject");
        const now = [...profile("A1"), ...profile("A2", ...both)];
        wvPpMerge(r, now, DAY);
        wvPpAge(r, now, ["openalex"]);
        wvPpAct(r, "openalex", "A2", "reject");
        expect(live(r, "institution"), "A1 says it no more").to.deep.equal([]);
        wvPpAct(r, "openalex", "A3", "restore");
        expect(live(r, "institution")).to.deep.equal(["Both U."]);
    });

    const gr = (n: number, ...by: string[]) => ({ id: "https://openalex.org/G" + n, display_name: "Grant " + n, funder_award_id: "N-" + n, funder: { display_name: "A Fund" }, landing_page_url: "https://fund.example/" + n,
        lead_investigator: by[0] ? { author: { id: OA + by[0] } } : null, investigators: by.length > 1 ? by.slice(1).map((a) => ({ author: { id: OA + a } })) : null });
    const awards = (r: WvPpRecord, prof: unknown[], iD: unknown[] = []) => wvPpMerge(r, wvPpGrantsFromAwards(wvGhAwards({ results: prof }, { results: iD }, r, []), []), DAY);

    it("the grants a rejected profile holds go with it, those the other holds too stay", () => {
        const r0 = rec(...profile("A1"), ...profile("A2"));
        awards(r0, [gr(1, "A1"), gr(2, "A2"), gr(3, "A9", "A2", "A1")]);
        const r = again(r0);
        wvPpAct(r, "openalex", "A1", "reject");
        expect(shown(r, "grant").sort()).to.deep.equal(["Grant 2", "Grant 3"]);
        wvPpAct(r, "openalex", "A1", "restore");
        expect(shown(r, "grant").sort()).to.deep.equal(["Grant 1", "Grant 2", "Grant 3"]);
        wvPpAct(r, "grant", "Grant 1", "keep");
        wvPpAct(r, "openalex", "A1", "reject");
        expect(shown(r, "grant"), "the user's word").to.include("Grant 1");
    });

    it("a grant of the rejected profile found by the ORCID iD too stays while the iD does", () => {
        const r = rec(...profile("A1"), ...profile("A2"), line("orcid", "0000-0002-1825-0097", "orcid", "https://orcid.org/0000-0002-1825-0097"));
        awards(r, [gr(1, "A1"), gr(2, "A2")], [gr(1, "A1"), gr(2, "A2")]);
        wvPpAct(r, "openalex", "A1", "reject");
        expect(shown(r, "grant").sort()).to.deep.equal(["Grant 1", "Grant 2"]);
        wvPpAct(r, "orcid", "0000-0002-1825-0097", "reject");
        expect(shown(r, "grant")).to.deep.equal(["Grant 2"]);
    });

    it("one profile was asked, and the answer names nobody: the grants are its own", () => {
        const r = rec(...profile("A1"));
        awards(r, [gr(1)]);
        wvPpMerge(r, profile("A2"), DAY);
        wvPpAct(r, "openalex", "A1", "reject");
        expect(shown(r, "grant")).to.deep.equal([]);
    });

    // ---- what was not asked, or did not answer, takes nothing away (j6 5) ----

    const IDL = line("orcid", "0000-0002-1825-0097", "orcid", "https://orcid.org/0000-0002-1825-0097"), full = (g: unknown) => ({ meta: { count: 201 }, results: [g] });
    const asked = (r: WvPpRecord, prof: unknown, iD: unknown) => wvPpMerge(r, wvPpGrantsFromAwards(wvGhAwards(prof, iD, r, []), []), DAY);
    const yes = (...gs: unknown[]) => ({ results: gs });

    it("a grant the profile and the iD gave: the iD's answer missing or cut, it is still the iD's too; a whole answer without it says it is not", () => {
        for (const [what, iD, stays] of [["no answer", null, true], ["cut", full(gr(9)), true], ["whole, without it", yes(), false]] as const) {
            const r = rec(...profile("A1"), IDL);
            asked(r, yes(gr(1, "A1")), yes(gr(1, "A1")));
            asked(r, yes(gr(1, "A1")), iD);
            wvPpAct(r, "openalex", "A1", "reject");
            expect(shown(r, "grant").includes("Grant 1"), what).to.equal(stays);
        }
    });

    it("the profile's answer missing or cut: the grant is still the profile's too", () => {
        for (const [what, prof, stays] of [["not asked", null, true], ["cut", full(gr(9, "A1")), true], ["whole, without it", yes(), false]] as const) for (const first of [yes(gr(1, "A1")), yes()]) {
            const r = rec(...profile("A1"), IDL);
            asked(r, yes(gr(1, "A1")), first);
            asked(r, prof, yes(gr(1, "A1")));
            wvPpAct(r, "orcid", IDL.value, "reject");
            expect(shown(r, "grant").includes("Grant 1"), what).to.equal(stays);
            wvPpAct(r, "openalex", "A1", "reject");
            expect(shown(r, "grant"), what + ", both rejected").to.not.include("Grant 1");
        }
    });
    it("the address moves only from the rejected profile's; a value without one is not a typed identifier's", () => {
        const u: [string, string] = ["institution", "Both U."], url = (r: WvPpRecord) => r.lines.find((l) => l.value === "Both U.")!.url;
        const r = rec(...profile("A1", u), ...profile("A2", u));
        wvPpMerge(r, profile("A1", u), DAY);
        expect(url(r)).to.equal(OA + "A1");
        wvPpAct(r, "openalex", "A1", "reject");
        expect(url(r)).to.equal(OA + "A2");
        const s = rec(...profile("A1", u), ...profile("A2", u, ["institution", "Two U."]), ...profile("A3"));
        wvPpAct(s, "institution", "Two U.", "reject");
        wvPpAct(s, "openalex", "A3", "reject");
        expect(url(s)).to.equal(OA + "A2");
        const t = rec(line("openalex", "A1", "me"), line("openalex", "A2", "openalex", OA + "A2"), line("institution", "Left U.", "openalex"));
        wvPpAct(t, "openalex", "A1", "reject");
        expect(live(t, "institution")).to.deep.equal(["Left U."]);
    });
    it("an answer of several pages says itself if it is whole; a grant the iD alone had given is still the iD's once the profile gives it", () => {
        for (const [what, first, iD, stays] of [["pages, cut", yes(gr(1, "A1")), { results: [gr(9)], whole: false }, true], ["pages, all", yes(gr(1, "A1")), { results: [gr(9)], whole: true }, false], ["the iD's alone before", yes(), null, true]] as const) {
            const r = rec(...profile("A1"), IDL);
            asked(r, first, yes(gr(1, "A1")));
            asked(r, yes(gr(1, "A1")), iD);
            wvPpAct(r, "openalex", "A1", "reject");
            expect(shown(r, "grant").includes("Grant 1"), what).to.equal(stays);
        }
    });
});
