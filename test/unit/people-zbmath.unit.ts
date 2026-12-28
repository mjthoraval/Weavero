// Node-tier unit tests for zbMATH Open as a source of the Researchers (srcmore140; MJT 2026-12-22 17:11 "Can you also search
// for more country dependant sources ... as well as community sources", 18:02 "Ok" to looking researchers up there): what
// its author record gives (lib/people-sources.ts wvPpFromZbmath), its id among the profiles, and the file's format 5. The
// shapes were recorded from api.zbmath.org on 2026-12-22; every name and id here is invented.
import { expect } from "chai";
// @ts-ignore -- Node's own module, without @types/node (as zotero10-minimum.unit.ts)
import { readFileSync } from "node:fs";
import * as PROF from "../../src/lib/people-profiles";
import * as REC from "../../src/lib/people-record";
import * as SRC from "../../src/lib/people-sources";
import { WV_PS_LOOKUP } from "../../src/lib/people-srcstat";
import { WV_PP_STORE_V_MAX, wvPpStoreDoc, wvPpStoreReadOnly } from "../../src/lib/people-store";
import type { WvPpLine, WvPpRecord } from "../../src/lib/people-record";

const D = "2026-12-22", ORCID = "0000-0002-1825-0097", OTHER = "0000-0000-0007-1010";
const rec = (): WvPpRecord => REC.wvPpNewRecord("p1", "Ondarra", "Ute", new Date("2026-12-22T10:00:00Z"));
const ext = (type: string, external_id: string) => ({ external_id, type });
const field = (f: string, percent: number) => ({ count: 1, field: f, percent: String(percent), percentile: String(percent) });
const author = (more: Record<string, unknown> = {}) => ({ code: "ondarra.ute", name: "Ondarra, Ute", aliases: [], awards: [], external_ids: [ext("orcid", ORCID)],
    further_spellings: [], main_fields: [], spellings: [{ count: 9, name: "Ondarra, Ute" }], zbmath_url: "https://zbmath.org/authors/ondarra.ute", ...more });
const found = (...a: unknown[]) => ({ result: a, status: { status_code: 200 } });
const short = (ls: WvPpLine[]) => ls.map((l) => [l.fact, l.value]);

describe("lib/people-sources -- wvPpFromZbmath()", () => {
    it("the author's id, the other ids, the name in characters, the page, the main fields in words: each suggested, with its page", () => {
        const ls = SRC.wvPpFromZbmath(found(author({
            external_ids: [ext("orcid", ORCID), ext("mgp", "265000"), ext("wikidata", "Q999"), ext("homepage", "https://ondarra.example.org/"), ext("dblp", "171/3000"),
                ext("google_scholar", "AbCdEfGhIjKl"), ext("gnd", "1200000000"), ext("idref", "12345678X")],
            further_spellings: [{ charset: "cmn", name: "翁達拉" }, { charset: "lat", name: "Ondarra, U.-M." }],
            main_fields: [field("76", 49.6), field("68", 12.4), field("37", 4.9)],
        })), { orcid: ORCID });
        expect(short(ls)).to.deep.equal([["zbmath", "ondarra.ute"], ["orcid", ORCID], ["wikidata", "Q999"], ["web", "https://ondarra.example.org/"], ["profile.other", "DBLP 171/3000"],
            ["scholar", "AbCdEfGhIjKl"], ["idref", "12345678X"], ["name.other", "翁達拉"], ["topics", "Fluid mechanics"], ["topics", "Computer science"]]);
        for (const l of ls) expect([l.source, l.status, l.url], l.fact).to.deep.equal(["zbmath", "suggested", "https://zbmath.org/authors/ondarra.ute"]);
        expect(ls.find((l) => l.fact === "profile.other")!.page).to.equal("https://dblp.org/pid/171/3000");
    });

    it("only a record that carries this very ORCID iD; never one by its name alone", () => {
        const other = author({ code: "ondarra.ute.2", external_ids: [ext("orcid", OTHER)] }), bare = author({ code: "ondarra.ute.3", external_ids: [] });
        expect(SRC.wvPpFromZbmath(found(other, bare), { orcid: ORCID })).to.deep.equal([]);
        expect(short(SRC.wvPpFromZbmath(found(other, author(), bare), { orcid: ORCID }))[0]).to.deep.equal(["zbmath", "ondarra.ute"]);
        expect(SRC.wvPpFromZbmath(found(author()), {}), "nothing to go by").to.deep.equal([]);
    });

    it("by the id the user kept: that record, unless it says another ORCID iD", () => {
        const one = (a: unknown) => ({ result: a });
        const bare = author({ external_ids: [] });
        expect(short(SRC.wvPpFromZbmath(one(bare), { code: "ondarra.ute" }))).to.deep.equal([["zbmath", "ondarra.ute"]]);
        expect(short(SRC.wvPpFromZbmath(one(bare), { code: "ondarra.ute", orcid: ORCID }))).to.deep.equal([["zbmath", "ondarra.ute"]]);
        expect(SRC.wvPpFromZbmath(one(author({ external_ids: [ext("orcid", OTHER)] })), { code: "ondarra.ute", orcid: ORCID })).to.deep.equal([]);
        expect(SRC.wvPpFromZbmath(one(bare), { code: "someone.else" })).to.deep.equal([]);
    });

    it("a record the user said is not them gives nothing", () => {
        expect(SRC.wvPpFromZbmath(found(author({ main_fields: [field("76", 90)] })), { orcid: ORCID, not: ["ondarra.ute"] })).to.deep.equal([]);
    });

    it("the main fields: at most five, each a tenth of their works or more; an unknown class or \"General\" is left out", () => {
        const f = ["76", "74", "35", "65", "82", "80", "00", "02"].map((c, i) => field(c, 20 - i));
        expect(SRC.wvPpFromZbmath(found(author({ main_fields: f })), { orcid: ORCID }).filter((l) => l.fact === "topics").map((l) => l.value))
            .to.deep.equal(["Fluid mechanics", "Mechanics of deformable solids", "Partial differential equations", "Numerical analysis", "Statistical mechanics"]);
        expect(SRC.wvPpFromZbmath(found(author({ main_fields: [field("00", 60), field("02", 30), field("76", 9.9)] })), { orcid: ORCID }).filter((l) => l.fact === "topics")).to.deep.equal([]);
    });

    // The words the record keeps are English; the page writes them by the class (weavero-people-msc). en-US's are the same
    // words, and every locale has a name for each class.
    it("each main field has its words in every locale file, by its class", () => {
        const names = (loc: string) => {
            const ftl = readFileSync(new URL("../../src/locale/" + loc + "/weavero.ftl", import.meta.url), "utf8");
            const at = ftl.indexOf("\nweavero-people-msc =\n"), body = ftl.slice(at, ftl.indexOf("\n    }\n", at));
            return new Map([...body.matchAll(/^\s+\*?\[c(\d\d)\] (.+)$/gm)].map((m) => [m[1], m[2]]));
        };
        const en = names("en-US");
        expect(en.size).to.equal(62);
        for (const [code, name] of en) {
            expect(SRC.wvPpMscCode(name), name).to.equal(code);
            const ls = SRC.wvPpFromZbmath(found(author({ main_fields: [field(code, 90)] })), { orcid: ORCID });
            expect(ls.filter((l) => l.fact === "topics").map((l) => l.value), code).to.deep.equal([name]);
        }
        expect(SRC.wvPpMscCode("Falling pebbles")).to.equal("");
        for (const loc of ["de", "es-ES", "fr-FR", "it-IT", "zh-CN"]) {
            const n = names(loc);
            expect([...n.keys()], loc).to.deep.equal([...en.keys()]);
            expect(new Set(n.values()).size, loc + ": no name twice").to.equal(62);
        }
    });

    it("nobody, or an answer of another shape: nothing, and nothing thrown", () => {
        const bad: unknown[] = [null, {}, { result: null }, "x", 3, { result: [null, 5, "a", {}] }, found({ code: 7, external_ids: "no" }),
            found(author({ external_ids: [null, { type: "orcid" }, ext("orcid", ORCID), { type: "homepage", external_id: "javascript:alert(1)" }], further_spellings: "x", main_fields: [null, { field: 76 }] }))];
        for (const b of bad.slice(0, -1)) expect(SRC.wvPpFromZbmath(b, { orcid: ORCID }), JSON.stringify(b)).to.deep.equal([]);
        expect(short(SRC.wvPpFromZbmath(bad[bad.length - 1], { orcid: ORCID }))).to.deep.equal([["zbmath", "ondarra.ute"], ["orcid", ORCID]]);
    });

    it("the two requests: by the ORCID iD, by the author's id; no name in either", () => {
        expect(SRC.WV_PP_API.zbmathByOrcid(ORCID)).to.equal("https://api.zbmath.org/v1/author/_search?search_string=en%3A" + ORCID + "&page=0&results_per_page=10");
        expect(SRC.WV_PP_API.zbmathAuthor("ondarra.ute")).to.equal("https://api.zbmath.org/v1/author/ondarra.ute");
        expect(WV_PS_LOOKUP).to.include("zbmath");
    });
});

describe("lib/people-profiles -- zbMATH Open", () => {
    it("the page reads back as its id, in both of its forms", () => {
        const web = PROF.wvPpProfile("zbmath")!.web("ondarra.ute");
        expect(web).to.equal("https://zbmath.org/authors/ondarra.ute");
        for (const a of [web, "https://zbmath.org/authors/?q=ai:ondarra.ute", "https://www.zbmath.org/authors/?q=ai%3AOndarra.ute", "https://zbmath.org/authors/ondarra.ute/"])
            expect(PROF.wvPpProfileRead(a), a).to.deep.equal({ key: "zbmath", id: "ondarra.ute" });
        expect(PROF.wvPpProfileRead("https://zbmath.org/authors/?q=ai:ito.kazuo.2"), "a numbered namesake").to.deep.equal({ key: "zbmath", id: "ito.kazuo.2" });
        expect(PROF.wvPpProfileRead("https://zbmath.org/1234.56789"), "another page there").to.deep.equal({ key: "zbmath", id: "" });
    });

    it("Wikidata's own property for it is in the one query", () => {
        expect(SRC.wvPpWikidataQuery({ orcid: ORCID })).to.include("wdt:P1556");
    });
});

describe("lib/people-store -- format 5 (srcmore140)", () => {
    const line = (o: Partial<WvPpLine>): WvPpLine => ({ fact: "topics", value: "Fluid mechanics", source: "zbmath", status: "suggested", date: D, ...o } as WvPpLine);
    const doc = (l: WvPpLine) => { const r = rec(); r.lines.push(l); return wvPpStoreDoc([r], null); };

    it("what zbMATH alone gave leaves the format as it was; the user's word on it writes 5", () => {
        expect(doc(line({})).v).to.equal(1);
        for (const l of [line({ status: "chosen" }), line({ status: "rejected" }), line({ fact: "zbmath", value: "ondarra.ute", source: "wikidata", status: "chosen" }),
            line({ fact: "zbmath", value: "ondarra.ute", source: "me", status: "chosen" })]) {
            const d = doc(l);
            expect(d.v, JSON.stringify(l)).to.equal(5);
            expect(wvPpStoreReadOnly({ status: "ok", doc: d })).to.equal("");
            expect(REC.wvPpNormalizeRecord(JSON.parse(JSON.stringify(d.people[0])))!.lines).to.deep.equal([l]);
        }
        expect(WV_PP_STORE_V_MAX).to.equal(7);
    });

    it("formats 3 and 4 keep their own rule: neither claims the new fact", () => {
        const r = rec();
        r.lines.push(line({ fact: "zbmath", value: "ondarra.ute", source: "me", status: "chosen" }));
        expect([REC.wvPpRecordIsV3(r), REC.wvPpRecordIsV4(r), REC.wvPpRecordIsV5(r)]).to.deep.equal([false, false, true]);
    });
    it("a homepage that is a profile's address is that profile; another kind's address is no page; an id twice is one", () => {
        const a = author({ external_ids: [ext("orcid", ORCID), ext("wikidata", "Q999"), ext("wikidata", "Q999"), ext("homepage", "https://cv.hal.science/ute-ondarra"), ext("mgp", "https://genealogy.example.org/id.php?id=265000")] });
        expect(short(SRC.wvPpFromZbmath(found(a), { orcid: ORCID }))).to.deep.equal([["zbmath", "ondarra.ute"], ["orcid", ORCID], ["wikidata", "Q999"], ["hal", "ute-ondarra"]]);
        expect(SRC.wvPpFromZbmath(found(author({ external_ids: [ext("isni", ORCID)] })), { orcid: ORCID }), "the number under another kind").to.deep.equal([]);
    });
});
