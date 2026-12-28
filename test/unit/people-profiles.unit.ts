// Node-tier unit tests for a researcher's profiles elsewhere (ids140, MJT 2026-12-22 11:36 "I had more profiles on my CV.
// Any of the missing ones could be added? I think that the French and Chinese communities have their own profiles"):
// lib/people-profiles.ts's table, what ORCID's external identifiers, Wikidata's eight properties and HAL's author
// reference give, the addresses pasted by hand, the record's rules and the file's format. Every name and id is invented.
import { expect } from "chai";
import * as PROF from "../../src/lib/people-profiles";
import * as REC from "../../src/lib/people-record";
import * as SRC from "../../src/lib/people-sources";
import { wvPpConflicts } from "../../src/lib/people-list";
import { wvPpStoreDoc } from "../../src/lib/people-store";
import type { WvPpLine, WvPpRecord } from "../../src/lib/people-record";

const D = "2026-12-22", ORCID = "0000-0002-1825-0097", OTHER = "0000-0000-0007-1010";
const GS = "AbCdEfGhIjKl", AM = "53f4aa11dabfaedd74d3bbcc";
const rec = (): WvPpRecord => REC.wvPpNewRecord("p1", "Ondarra", "Ute", new Date("2026-12-22T10:00:00Z"));
const some = (lines: readonly WvPpLine[]) => lines.filter((l) => PROF.WV_PP_PROFILE_KEYS.includes(l.fact)).map((l) => [l.fact, l.value, l.source, l.status]);
const ext = (type: string, value: string, url?: string, rel?: string) => ({ "external-id-type": type, "external-id-value": value,
    "external-id-url": url == null ? null : { value: url }, "external-id-relationship": rel || "self" });
const orcidRecord = (ids: unknown[], urls: string[] = []) => ({ person: { name: { "given-names": { value: "Ute" }, "family-name": { value: "Ondarra" } },
    "external-identifiers": { "external-identifier": ids }, "researcher-urls": { "researcher-url": urls.map((u) => ({ url: { value: u } })) } } });
const uri = (v: string) => ({ type: "uri", value: v }), lit = (v: string) => ({ type: "literal", value: v });
const wd = (...rows: Array<[string, string]>) => ({ results: { bindings: rows.map(([p, v]) => ({ p: uri("http://www.wikidata.org/entity/Q999"),
    idp: uri("http://www.wikidata.org/prop/direct/" + p), idv: lit(v) })) } });
const hal = (...docs: unknown[]) => ({ response: { numFound: docs.length, docs } });
const form = (o: { hal?: string; orcid?: string | string[]; idref?: string[]; name?: string }) => {
    const d: Record<string, unknown> = { fullName_s: o.name || "Ute Ondarra" };
    if (o.hal) d.idHal_s = o.hal;
    if (o.orcid) d.orcidId_s = (Array.isArray(o.orcid) ? o.orcid : [o.orcid]).map((x) => "https://orcid.org/" + x);
    if (o.idref) d.idrefId_s = o.idref.map((x) => "https://www.idref.fr/" + x);
    return d;
};

describe("lib/people-profiles -- the table", () => {
    it("the ten sites, each with its page, which reads back as itself", () => {
        const ids: Record<string, string> = { scholar: GS, researcherid: "A-1234-2015", scopus: "7001234567", hal: "ute-ondarra", zbmath: "ondarra.ute", researchgate: "Ute-Ondarra-3",
            aminer: AM, cnki: "000012345678", baidu: "CN-B1ABCDEF", scholarmate: "QbY3Ab" };
        expect(PROF.WV_PP_PROFILES.map((d) => d.key)).to.deep.equal(Object.keys(ids));
        for (const d of PROF.WV_PP_PROFILES) {
            expect(PROF.wvPpProfileId(d.key, ids[d.key]), d.key + " bare").to.equal(ids[d.key]);
            expect(PROF.wvPpProfileRead(d.web(ids[d.key])), d.key).to.deep.equal({ key: d.key, id: ids[d.key] });
        }
    });

    it("the addresses people copy", () => {
        const is = (a: string, key: string, id: string) => expect(PROF.wvPpProfileRead(a), a).to.deep.equal({ key, id });
        is("  https://www.researchgate.net/profile/Ute-Ondarra?ev=hdr_xprf ", "researchgate", "Ute-Ondarra");
        is("https://www.researchgate.net/profile/Ute-Ondarra/publications", "researchgate", "Ute-Ondarra");
        is("http://www.researcherid.com/rid/a-1234-2015", "researcherid", "A-1234-2015");
        is("https://www.webofscience.com/wos/author/record/A-1234-2015", "researcherid", "A-1234-2015");
        is("http://www.scopus.com/inward/authorDetails.url?authorID=7001234567&partnerID=MN8TOARS", "scopus", "7001234567");
        is("https://www.scopus.com/authid/detail.uri?origin=x&authorId=57001234567", "scopus", "57001234567");
        is("https://cv.archives-ouvertes.fr/Ute-Ondarra", "hal", "ute-ondarra");
        is("cv.hal.science/ute-ondarra/", "hal", "ute-ondarra");
        is("https://www.aminer.cn/profile/ute-ondarra/" + AM, "aminer", AM);
        is("https://aminer.org/profile/" + AM.toUpperCase(), "aminer", AM);
        is("https://kns.cnki.net/kcms/detail/knetsearch.aspx?dbcode=CJFQ&sfield=au&skey=x&code=000012345678&uid=y", "cnki", "000012345678");
        is("http://xueshu.baidu.com/scholarID/CN-B1ABCDEF", "baidu", "CN-B1ABCDEF");
        is("https://www.scholarmate.com/P/QbY3Ab", "scholarmate", "QbY3Ab");
        is("https://scholar.google.fr/citations?hl=fr&user=" + GS, "scholar", GS);
    });

    it("another page of a known site is said as such; another site, a sentence, a bare id are no address", () => {
        for (const [a, key] of [["https://www.researchgate.net/publication/12345_A_paper", "researchgate"], ["https://hal.science/hal-01234567", "hal"], ["https://www.webofscience.com/wos/author/record/1234567", "researcherid"],
            ["https://www.scopus.com/record/display.uri?eid=2-s2.0-1", "scopus"], ["https://kns.cnki.net/kcms2/author/detail?v=abcDEF", "cnki"], ["https://scholar.google.com/scholar?q=ute", "scholar"]] as const) {
            expect(PROF.wvPpProfileRead(a), a).to.deep.equal({ key, id: "" });
        }
        for (const a of ["", "https://example.org/profile/Ute-Ondarra", "see https://www.researchgate.net/profile/Ute-Ondarra", GS, "https://notresearchgate.net/profile/Ute", "https://example.org/?u=https://www.researchgate.net/profile/Ute", "researchgate.net.example.org/profile/Ute"]) {
            expect(PROF.wvPpProfileRead(a), a).to.equal(null);
        }
    });

    it("an id of the wrong shape is none", () => {
        for (const [k, v] of [["scopus", "123"], ["scopus", "0700123456"], ["researcherid", "A-1234-1815"], ["cnki", "12345"], ["baidu", "B1ABC"], ["aminer", "xyz"], ["hal", "12345"], ["hal", "ute ondarra"], ["researchgate", "Ute Ondarra"], ["nosite", "x"]]) {
            expect(PROF.wvPpProfileId(k, v), k + " " + v).to.equal("");
        }
    });
});

describe("lib/people-sources -- the profiles in ORCID's record", () => {
    it("ResearcherID and Scopus Author ID, confirmed: by their value, whatever their address", () => {
        const got = SRC.wvPpFromOrcid(orcidRecord([ext("ResearcherID", "A-1234-2015", "http://www.researcherid.com/rid/A-1234-2015"), ext("Scopus Author ID", "7001234567", "http://www.scopus.com/inward/authorDetails.url?authorID=7001234567&partnerID=X"), ext("Scopus Author ID", "57001234567")]), ORCID);
        expect(some(got)).to.deep.equal([["researcherid", "A-1234-2015", "orcid", "confirmed"], ["scopus", "7001234567", "orcid", "confirmed"], ["scopus", "57001234567", "orcid", "confirmed"]]);
        expect(got.filter((l) => l.fact === "scopus")[0].url, "read from ORCID's page").to.equal("https://orcid.org/" + ORCID);
    });

    it("another named one with its own page: its name, its id, its page; without a page, or not the person's own, none", () => {
        const got = SRC.wvPpFromOrcid(orcidRecord([ext("Loop profile", "12345", "https://loop.example.org/people/12345/overview"), ext("Ciência ID", "0A1B-2C3D-4E5F"), ext("Loop profile", "999", "https://loop.example.org/people/999", "part-of"),
            ext("GND", "GND 118540238", "https://d-nb.info/gnd/118540238"), ext("Trap", "1", "javascript:alert(1)")]), ORCID);
        expect(some(got)).to.deep.equal([["profile.other", "Loop profile 12345", "orcid", "confirmed"], ["profile.other", "GND 118540238", "orcid", "confirmed"]]);
        expect(got.find((l) => l.fact === "profile.other")).to.include({ page: "https://loop.example.org/people/12345/overview", url: "https://orcid.org/" + ORCID });
    });

    it("the person's own links that are a profile's address, beside their web page line", () => {
        const got = SRC.wvPpFromOrcid(orcidRecord([], ["https://www.researchgate.net/profile/Ute-Ondarra", "https://example.org/me", "https://cv.hal.science/ute-ondarra", "https://www.researchgate.net/publication/1_x"]), ORCID);
        expect(some(got)).to.deep.equal([["researchgate", "Ute-Ondarra", "orcid", "confirmed"], ["hal", "ute-ondarra", "orcid", "confirmed"]]);
        expect(got.filter((l) => l.fact === "web").length).to.equal(4);
    });

    it("a record without the block, or a broken one: nothing, no error", () => {
        for (const x of [undefined, null, {}, { "external-identifier": null }, { "external-identifier": [null, {}, { "external-id-type": "ResearcherID" }] }]) {
            expect(some(SRC.wvPpFromOrcid({ person: { "external-identifiers": x } }, ORCID))).to.deep.equal([]);
        }
    });
});

describe("lib/people-sources -- the profiles in Wikidata's answer", () => {
    it("one branch for the eight properties, so rows add up instead of multiplying", () => {
        const q = SRC.wvPpWikidataQuery({ orcid: ORCID })!;
        const line = q.split("\n").find((l) => l.includes("VALUES ?idp"))!;
        for (const p of ["P1960", "P1053", "P1153", "P2038", "P4450", "P10466", "P5647", "P5776"]) expect(line, p).to.include("wdt:" + p);
        expect(q).to.include("?p ?idp ?idv");
        expect(q.split("\n").find((l) => l.startsWith("SELECT"))).to.include("?idp ?idv");
        expect(q, "no OPTIONAL of its own").to.not.match(/OPTIONAL \{ \?p wdt:P1960/);
    });

    it("each property's id, suggested, from the item; a property or a shape it does not know is left out", () => {
        const got = SRC.wvPpFromWikidata(wd(["P1960", GS], ["P1053", "A-1234-2015"], ["P1153", "7001234567"], ["P2038", "Ute-Ondarra"], ["P4450", "ute-ondarra"], ["P10466", "000012345678"], ["P5647", "CN-B1ABCDEF"], ["P5776", AM], ["P1153", "12"], ["P9999", "x"], ["P1960", GS]))!;
        expect(some(got.lines)).to.deep.equal([["scholar", GS], ["researcherid", "A-1234-2015"], ["scopus", "7001234567"], ["researchgate", "Ute-Ondarra"], ["hal", "ute-ondarra"], ["cnki", "000012345678"], ["baidu", "CN-B1ABCDEF"], ["aminer", AM]]
            .map((x) => [...x, "wikidata", "suggested"]));
        expect(got.lines.find((l) => l.fact === "hal")!.url).to.include("Q999");
    });
});

describe("lib/people-sources -- HAL's author reference", () => {
    it("asked by the whole ORCID address: a bare iD finds nobody there", () => {
        const u = SRC.WV_PP_API.halAuthor(ORCID);
        expect(u.startsWith("https://api.archives-ouvertes.fr/ref/author/?")).to.equal(true);
        expect(decodeURIComponent(u)).to.include("orcidId_s:\"https://orcid.org/" + ORCID + "\"").and.to.include("idHal_s").and.to.include("idrefId_s");
    });

    it("the IdHAL and the IdRef, suggested, each once over the person's forms", () => {
        const got = SRC.wvPpFromHal(hal(form({ hal: "ute-ondarra", orcid: ORCID }), form({ hal: "ute-ondarra", orcid: ORCID, idref: ["123456789"], name: "U. Ondarra" })), ORCID);
        expect(got.map((l) => [l.fact, l.value, l.source, l.status, l.url])).to.deep.equal([["hal", "ute-ondarra", "hal", "suggested", "https://cv.hal.science/ute-ondarra"], ["idref", "123456789", "hal", "suggested", "https://cv.hal.science/ute-ondarra"]]);
    });

    it("only the forms with that ORCID; an IdRef without an IdHAL; an answer that is none", () => {
        expect(SRC.wvPpFromHal(hal(form({ hal: "someone-else", orcid: OTHER }), form({ hal: "no-orcid" })), ORCID)).to.deep.equal([]);
        const idref = SRC.wvPpFromHal(hal(form({ orcid: [OTHER, ORCID], idref: ["12345678X"] })), ORCID);
        expect(idref.map((l) => [l.fact, l.value, l.url])).to.deep.equal([["idref", "12345678X", undefined]]);
        for (const x of [null, {}, { response: {} }, { response: { docs: [null, {}] } }, { error: { msg: "x" } }]) expect(SRC.wvPpFromHal(x, ORCID)).to.deep.equal([]);
    });
});

describe("lib/people-record -- the profiles as facts", () => {
    it("rows after the identity keys, never a key of who someone is, and HAL a source in every order of preference", () => {
        expect([...REC.WV_PP_ID_ROWS]).to.deep.equal([...REC.WV_PP_ID_KEYS, "inspire", ...PROF.WV_PP_PROFILE_KEYS]);
        const r = rec();
        for (const [k, v] of [["scopus", "7001234567"], ["hal", "ute-ondarra"]]) REC.wvPpEdit(r, k, v, D);
        expect(Object.keys(REC.wvPpRefOf(r))).to.deep.equal(["openalexAll"]);
        expect(REC.wvPpRecordIs(r, { hal: "ute-ondarra" } as never)).to.equal(false);
        expect(REC.WV_PP_SOURCES).to.have.nested.property("hal.auto", "suggested");
        for (const k of Object.keys(REC.WV_PP_PREFER) as Array<keyof typeof REC.WV_PP_PREFER>) expect(REC.WV_PP_PREFER[k], k).to.include("hal");
    });

    it("typed as an address or bare, kept over every source; removed, it never comes back", () => {
        const r = rec(), upd = () => REC.wvPpMerge(r, [...SRC.wvPpFromHal(hal(form({ hal: "ute-ondarra", orcid: ORCID })), ORCID), ...SRC.wvPpFromWikidata(wd(["P4450", "ute-ondarra"], ["P2038", "Ute-Ondarra"]))!.lines], D);
        REC.wvPpEdit(r, "hal", "https://cv.hal.science/u-ondarra", D);
        upd();
        expect(REC.wvPpShown(r, "hal")[0]).to.include({ value: "u-ondarra", why: "chosen" });
        REC.wvPpAct(r, "researchgate", "ute-ondarra", "reject");
        upd();
        const back = REC.wvPpNormalizeRecord(JSON.parse(JSON.stringify(wvPpStoreDoc([r], null))).people[0])!;
        expect(REC.wvPpShown(back, "researchgate")).to.deep.equal([]);
        expect(REC.wvPpEdit(rec(), "scopus", "not an id", D), "no id: nothing written").to.equal(false);
    });

    it("two IdHALs disagree; two Scopus profiles from one source are both the person's", () => {
        const r = rec();
        REC.wvPpMerge(r, [...SRC.wvPpFromHal(hal(form({ hal: "ute-ondarra", orcid: ORCID }), form({ hal: "u-ondarra", orcid: ORCID })), ORCID),
            ...SRC.wvPpFromOrcid(orcidRecord([ext("Scopus Author ID", "7001234567"), ext("Scopus Author ID", "57001234567")]), ORCID)], D);
        expect(wvPpConflicts(r).map((c) => c.fact)).to.deep.equal(["hal"]);
        expect(REC.wvPpShown(r, "scopus").map((s) => s.value)).to.deep.equal(["7001234567", "57001234567"]);
    });

    it("another profile's page goes to the file and back; what is no web address does not", () => {
        const r = rec();
        REC.wvPpMerge(r, SRC.wvPpFromOrcid(orcidRecord([ext("Loop profile", "12345", "https://loop.example.org/people/12345")]), ORCID), D);
        const raw = JSON.parse(JSON.stringify(wvPpStoreDoc([r], null))).people[0] as { lines: Array<Record<string, unknown>> };
        expect(REC.wvPpNormalizeRecord(raw)!.lines.find((l) => l.fact === "profile.other")).to.have.property("page", "https://loop.example.org/people/12345");
        raw.lines.find((l) => l.fact === "profile.other")!.page = "javascript:alert(1)";
        expect(REC.wvPpNormalizeRecord(raw)!.lines.find((l) => l.fact === "profile.other")).to.not.have.property("page");
        // The page follows the source at the next update.
        REC.wvPpMerge(r, SRC.wvPpFromOrcid(orcidRecord([ext("Loop profile", "12345", "https://loop.example.org/new/12345")]), ORCID), D);
        expect(r.lines.find((l) => l.fact === "profile.other")).to.have.property("page", "https://loop.example.org/new/12345");
    });
});

describe("lib/people-store -- the file's format with the profiles", () => {
    it("found by themselves: the format as it was; the user's word on one, or on what HAL gave: format 3", () => {
        const auto = rec();
        REC.wvPpMerge(auto, [...SRC.wvPpFromHal(hal(form({ hal: "ute-ondarra", orcid: ORCID, idref: ["123456789"] })), ORCID), ...SRC.wvPpFromWikidata(wd(["P5647", "CN-B1ABCDEF"]))!.lines], D);
        expect(wvPpStoreDoc([auto], null).v).to.equal(1);
        for (const [fact, value, act] of [["hal", "ute-ondarra", "keep"], ["baidu", "CN-B1ABCDEF", "reject"], ["idref", "123456789", "reject"]] as const) {
            const r = REC.wvPpNormalizeRecord(JSON.parse(JSON.stringify(auto)))!;
            expect(REC.wvPpAct(r, fact, value, act)).to.equal(true);
            expect(wvPpStoreDoc([r], null).v, fact + " " + act).to.equal(3);
        }
        const typed = rec();
        REC.wvPpEdit(typed, "scholarmate", "https://www.scholarmate.com/P/QbY3Ab", D);
        expect(wvPpStoreDoc([typed], null).v).to.equal(3);
    });
    it("the advisors and the students: one link an item, its first ids, its English name; two namesakes are two", () => {
        const name = (value: string, lang: string) => ({ type: "literal", value, "xml:lang": lang });
        const row = (rel: string, q: string, more: object = {}) => ({ p: uri("http://www.wikidata.org/entity/Q999"), rel: uri("http://www.wikidata.org/prop/direct/" + rel), o: uri("http://www.wikidata.org/entity/" + q), ...more });
        const got = SRC.wvPpFromWikidata({ results: { bindings: [
            row("P184", "Q11", { oLabel: name("U. Veld", "mul"), oOrcid: lit(OTHER), oIdref: lit("12345678X"), oOa: lit("A5000000001") }),
            row("P184", "Q11", { oLabel: name("Una Veld", "en"), oOrcid: lit("0000-0001-2345-6789"), oIdref: lit("000000027"), oOa: lit("A5000000002") }),
            row("P184", "Q11", { oLabel: name("U. V.", "mul") }),
            row("P185", "Q12", { oLabel: name("Bo Lime", "en") }), row("P185", "Q13", { oLabel: name("Bo Lime", "en") }), row("P185", "Q14"),
        ] } })!;
        expect(got.lines.filter((l) => l.fact.startsWith("link.")).map((l) => [l.fact, l.value, l.ref])).to.deep.equal([
            ["link.advisor", "Una Veld", { wikidata: "Q11", orcid: OTHER, idref: "12345678X", openalex: "A5000000001" }],
            ["link.student", "Bo Lime", { wikidata: "Q12" }], ["link.student", "Bo Lime", { wikidata: "Q13" }], ["link.student", "Q14", { wikidata: "Q14" }]]);
        for (const none of [null, {}, { results: {} }]) expect(SRC.wvPpFromWikidata(none)).to.equal(null);
    });
    it("asked by the item, else by the ORCID iD; nothing to go by: no query", () => {
        expect(SRC.wvPpWikidataQuery({ qid: "Q999", orcid: ORCID })).to.include("VALUES ?p { wd:Q999 }");
        expect(SRC.wvPpWikidataQuery({ qid: "Q999" })).to.include("VALUES ?p { wd:Q999 }");
        expect(SRC.wvPpWikidataQuery({ orcid: ORCID })).to.include("?p wdt:P496 \"" + ORCID + "\"");
        for (const by of [{}, { qid: "", orcid: "" }, { orcid: "12" }]) expect(SRC.wvPpWikidataQuery(by)).to.equal(null);
    });
    it("each other profile has its own page; two addresses of one site stay as the person wrote them", () => {
        const got = SRC.wvPpFromOrcid(orcidRecord([ext("Loop profile", "12345", "https://loop.example.org/people/12345"), ext("GND", "GND 118540238", "https://d-nb.info/gnd/118540238")],
            ["https://example.org/ondarra", "http://www.example.org/ondarra/"]), ORCID);
        expect(got.filter((l) => l.fact === "profile.other").map((l) => l.page)).to.deep.equal(["https://loop.example.org/people/12345", "https://d-nb.info/gnd/118540238"]);
        expect(got.filter((l) => l.fact === "web").map((l) => l.value)).to.deep.equal(["https://example.org/ondarra", "http://www.example.org/ondarra/"]);
    });
    it("a record with holes gives what it has, no error", () => {
        const got = SRC.wvPpFromOrcid({ "activities-summary": { employments: { "affiliation-group": [{ summaries: [null, {}, { "employment-summary": { "role-title": "Reader", organization: null } }] }] } },
            person: { "researcher-urls": { "researcher-url": [null, { url: null }] } } }, ORCID);
        expect(got.map((l) => [l.fact, l.value])).to.deep.equal([["orcid", ORCID], ["position", "Reader"]]);
    });
    it("another site's address, an address with words after it, a known page under an unknown name, half an identifier", () => {
        const RG = "https://www.researchgate.net/profile/Ute-Ondarra", loop = "https://loop.example.org/1";
        expect(PROF.wvPpProfileId("hal", RG)).to.equal("");
        expect(PROF.wvPpProfileRead(RG + "/ (my page)")).to.equal(null);
        expect(PROF.wvPpProfileOfOrcid("ScholarMate", "x", "https://www.scholarmate.com/P/QbY3Ab")).to.deep.equal({ fact: "scholarmate", value: "QbY3Ab" });
        expect([PROF.wvPpProfileOfOrcid("Loop profile", "", loop), PROF.wvPpProfileOfOrcid("", "12345", loop)]).to.deep.equal([null, null]);
    });
});
