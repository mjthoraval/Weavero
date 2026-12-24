// Node-tier unit tests for a researcher's name in Chinese characters (nsfc140): lib/people-han.ts, and what the record, the
// library index, the co-authors, the quick search's strip and Wikidata's query make of it. Every person here is made up.
import { expect } from "chai";
import { wvHanName, wvHanSplits, wvNamesIn } from "../../src/lib/people-han";
import {
    WV_PP_NAME_FACT, WvPpLine, WvPpRecord, wvPpAct, wvPpDisplayName, wvPpEdit, wvPpFormKey, wvPpMerge, wvPpNameAs, wvPpNameForms, wvPpNameMatch, wvPpNameTextAs,
    wvPpNewRecord, wvPpNormalizeRecord, wvPpRejectedForms, wvPpSplitName,
} from "../../src/lib/people-record";
import { wvPpDuplicates, wvPpFindLinked, wvPpInfos, wvPpLibFormsOf, wvPpLibIndexBuild, wvPpLibStatOf } from "../../src/lib/people-list";
import { wvPwPeople } from "../../src/lib/people-works";
import { wvScAuthors } from "../../src/lib/people-scope";
import { wvPsMatch, wvPsQueryWords } from "../../src/lib/people-strip";
import { wvPpFromOrcid, wvPpFromWikidata, wvPpWikidataQuery } from "../../src/lib/people-sources";

const NOW = new Date("2026-12-22T22:00:00Z");
const ada = (): WvPpRecord => wvPpNewRecord("p1", "Quillfeather", "Ada", NOW);
const L = (value: string, source: WvPpLine["source"] = "orcid", status: WvPpLine["status"] = "confirmed"): WvPpLine => ({ fact: WV_PP_NAME_FACT, value, source, status });
const names = (r: WvPpRecord) => r.lines.filter((l) => l.fact === WV_PP_NAME_FACT).map((l) => [l.value, l.source, l.status].join("|"));
const both = "Quillfeather, Ada (奎艾达)";

describe("lib/people-han -- names in characters", () => {
    const strings: Array<[string, string[]]> = [
        [both, ["Quillfeather, Ada", "奎艾达"]],
        ["Ada Quillfeather（奎艾达）", ["Ada Quillfeather", "奎艾达"]],
        ["奎艾达 (Ada Quillfeather)", ["奎艾达", "Ada Quillfeather"]],
        ["Ada Quillfeather 奎艾达", ["Ada Quillfeather", "奎艾达"]],
        ["奎艾达 Ada Quillfeather", ["奎艾达", "Ada Quillfeather"]],
        ["Ada Quillfeather / 奎 艾达", ["Ada Quillfeather", "奎 艾达"]],
        ["Ada Quillfeather (奎艾达, 奎艾達)", ["Ada Quillfeather", "奎艾达", "奎艾達"]],
        ["Zverev, Ivo (Зверев, Иво)", ["Zverev, Ivo", "Зверев, Иво"]],
        // One name.
        ["Lostrel, D. (Dorvin)", ["Lostrel, D. (Dorvin)"]],
        ["Smith (Jr)", ["Smith (Jr)"]],
        ["Quillfeather, Ada (2024)", ["Quillfeather, Ada (2024)"]],
        ["奎艾达", ["奎艾达"]],
        ["奎艾达 (奎艾達)", ["奎艾达 (奎艾達)"]],
        ["Ada Quillfeather", ["Ada Quillfeather"]],
        ["", []],
    ];
    for (const [s, want] of strings) it("wvNamesIn(" + JSON.stringify(s) + ")", () => expect(wvNamesIn(s)).to.deep.equal(want));

    it("a name in characters, its spaces and dots aside", () => {
        expect(["奎艾达", "奎 艾达", "奎·艾达", "Ada", "奎 Ada", "", "きのした"].map(wvHanName)).to.deep.equal(["奎艾达", "奎艾达", "奎艾达", "", "", "", ""]);
    });

    const cuts: Array<[string, string[]]> = [
        ["奎艾", ["奎+艾"]],
        ["奎艾达", ["奎+艾达"]],
        ["欧阳艾达", ["欧阳+艾达"]],
        ["歐陽艾達", ["歐陽+艾達"]],
        // The characters do not tell: both.
        ["夏侯艾", ["夏侯+艾", "夏+侯艾"]],
        ["奎林艾达", ["奎+林艾达", "奎林+艾达"]],
        // A space tells; the given name first, too.
        ["奎林 艾达", ["奎林+艾达"]],
        ["奎 艾达", ["奎+艾达"]],
        ["艾达 奎", ["奎+艾达"]],
        ["欧阳 艾", ["欧阳+艾"]],
        ["Ada Quillfeather", []],
    ];
    for (const [s, want] of cuts) it("wvHanSplits(" + s + ")", () => expect(wvHanSplits(s).map((x) => x.last + "+" + x.first)).to.deep.equal(want));
});

describe("lib/people-record -- a name in characters is a name of its own", () => {
    it("a source's \"Latin (characters)\" gives both; the researcher's own name is not said again", () => {
        const r = ada();
        wvPpMerge(r, [L(both), L("Quillfeather, A. (奎艾达)", "openalex", "suggested")], "2026-12-22");
        expect(names(r)).to.deep.equal(["奎艾达|orcid|confirmed", "Quillfeather, A.|openalex|suggested", "奎艾达|openalex|suggested"]);
        expect(wvPpNameForms(r)).to.deep.equal(["奎艾达", "Quillfeather, A."]);
    });

    it("a record saved with the two in one is read as two, one removed stays out, and an update brings nothing back", () => {
        const raw = { ...ada(), lines: [L(both, "orcid", "rejected"), L("A Quillfeather", "openalex", "suggested")] };
        const r = wvPpNormalizeRecord(JSON.parse(JSON.stringify(raw)))!;
        expect(names(r)).to.deep.equal(["奎艾达|orcid|rejected", "A Quillfeather|openalex|suggested"]);
        wvPpMerge(r, [L(both), L("奎 艾达", "openalex", "suggested")], "2026-12-23");
        expect(wvPpNameForms(r)).to.deep.equal(["A Quillfeather"]);
        expect(wvPpRejectedForms(r)).to.deep.equal(["奎艾达"]);
        // A second reading changes nothing.
        expect(names(wvPpNormalizeRecord(JSON.parse(JSON.stringify(r)))!)).to.deep.equal(names(r));
    });

    it("saved with the two in one, neither their own name: rejected, both stay rejected; typed by the user, both stay the user's", () => {
        const load = (l: ReturnType<typeof L>) => wvPpNormalizeRecord(JSON.parse(JSON.stringify({ ...ada(), lines: [l] })))!;
        const no = load(L("Bramblewood, Ada (奎艾达)", "openalex", "rejected"));
        expect(names(no)).to.deep.equal(["Bramblewood, Ada|openalex|rejected", "奎艾达|openalex|rejected"]);
        wvPpMerge(no, [L("Bramblewood, Ada (奎艾达)", "openalex", "suggested"), L("奎艾达")], "2026-12-23");
        expect(wvPpNameForms(no)).to.deep.equal([]);
        expect(wvPpRejectedForms(no)).to.have.members(["Bramblewood, Ada", "奎艾达"]);
        const mine = load(L("Bramblewood, Ada (奎艾达)", "me", "chosen"));
        expect(names(mine)).to.deep.equal(["Bramblewood, Ada|me|chosen", "奎艾达|me|chosen"]);
        wvPpMerge(mine, [L("奎艾达", "openalex", "suggested")], "2026-12-23");
        expect(names(mine).slice(0, 2)).to.deep.equal(["Bramblewood, Ada|me|chosen", "奎艾达|me|chosen"]);
    });

    it("the user's own: typed in one string, both theirs, whatever a source says after", () => {
        const r = ada();
        expect(wvPpEdit(r, WV_PP_NAME_FACT, "Ada Q. Bramblewood (奎艾达)", "2026-12-22")).to.equal(true);
        wvPpMerge(r, [L("奎艾達")], "2026-12-23");
        expect(names(r)).to.deep.equal(["Ada Q. Bramblewood|me|chosen", "奎艾达|me|chosen", "奎艾達|orcid|confirmed"]);
        // One of them edited: the old one goes, the other stays.
        wvPpEdit(r, WV_PP_NAME_FACT, "奎爱达", "2026-12-23", { replace: "奎艾达" });
        expect(wvPpNameForms(r)).to.deep.equal(["Ada Q. Bramblewood", "奎艾達", "奎爱达"]);
        wvPpAct(r, WV_PP_NAME_FACT, "奎艾達", "reject");
        expect(wvPpNameForms(r)).to.deep.equal(["Ada Q. Bramblewood", "奎爱达"]);
    });

    it("compared whole: where a source cuts it makes no difference; never by initials", () => {
        expect(wvPpSplitName("奎艾达")).to.deep.equal({ last: "奎", first: "艾达" });
        expect(wvPpSplitName("欧阳艾达")).to.deep.equal({ last: "欧阳", first: "艾达" });
        for (const s of ["奎 艾达", "奎, 艾达", "艾达 奎"]) expect(wvPpFormKey(s), s).to.equal(wvPpFormKey("奎艾达"));
        expect(wvPpNameMatch("奎", "艾达", "奎艾达", "")).to.equal("exact");
        expect(wvPpNameMatch("奎艾", "达", "奎", "艾达")).to.equal("exact");
        expect(wvPpNameMatch("奎", "艾", "奎", "艾达")).to.equal(null);
        expect(wvPpNameMatch("奎", "", "奎", "艾达")).to.equal(null);
        expect(wvPpNameMatch("Quillfeather", "Ada", "奎", "艾达")).to.equal(null);
    });

    it("written as such: no comma, the family name first", () => {
        const n = { last: "奎", first: "艾达" };
        expect([wvPpNameAs(n, "last"), wvPpNameAs(n, "first"), wvPpDisplayName(n), wvPpNameTextAs("奎艾达", "last")]).to.deep.equal(["奎艾达", "奎艾达", "奎艾达", "奎艾达"]);
        expect(wvPpNameAs({ last: "Quillfeather", first: "Ada" }, "last")).to.equal("Quillfeather, Ada");
    });
});

describe("a name in characters, wherever names are used", () => {
    const withHan = (): WvPpRecord => { const r = ada(); wvPpMerge(r, [L(both)], "2026-12-22"); return r; };

    it("the library's items: the author in two fields or in one, not a namesake of the family name", () => {
        const creators = [{ id: 1, last: "Quillfeather", first: "Ada" }, { id: 2, last: "奎", first: "艾达" }, { id: 3, last: "奎艾达", first: "" }, { id: 4, last: "奎", first: "艾" }, { id: 5, last: "奎", first: "明" }];
        const ix = wvPpLibIndexBuild(creators, creators.map((c) => ({ cid: c.id, item: 10 + c.id, authored: true, thesis: false })));
        const r = withHan();
        expect((wvPpLibStatOf(r, ix).items || []).sort()).to.deep.equal([11, 12, 13]);
        expect(wvPpLibFormsOf(r, ix)).to.deep.equal(["Quillfeather, Ada", "奎, 艾达"]);
        wvPpAct(r, WV_PP_NAME_FACT, "奎艾达", "reject");
        expect(wvPpLibStatOf(r, ix).items).to.deep.equal([11]);
    });

    it("a link written in characters names them; two records of one name are offered as one person", () => {
        const r = withHan();
        const student = wvPpNewRecord("p2", "Ziegenhals", "Clara", NOW);
        student.lines.push({ fact: "link.advisor", value: "奎 艾达", source: "wikidata", status: "suggested" });
        expect(wvPpFindLinked([student, r], "奎艾达")).to.equal(r);
        expect(wvPpInfos([student, r]).get("p1")!.student).to.equal(true);
        const twin = wvPpNewRecord("p3", "奎艾达", "", NOW);
        expect(wvPpDuplicates([r, twin]).map((d) => d.reasons)).to.deep.equal([["form"]]);
    });

    it("never their own co-author, and one co-author however the name is cut", () => {
        const self = [{ last: "Quillfeather", first: "Ada" }, wvPpSplitName("奎艾达")];
        const people = wvPwPeople([[{ last: "奎艾达", first: "" }, { last: "林", first: "小满" }], [{ last: "奎", first: "艾达" }, { last: "林小满", first: "" }]], self);
        expect(people.map((p) => [p.last + p.first, p.works.size])).to.deep.equal([["林小满", 2]]);
        const authors = wvScAuthors([{ oa: [{ name: "林小满", id: "A9" }], copies: [[{ last: "林小满", first: "" }]] }], new Set());
        expect(authors[0].length).to.equal(1);
    });

    it("the quick search's strip: typed whole, with a space, or not finished", () => {
        const people = [{ key: "r1", last: "Quillfeather", first: "Ada", forms: [wvPpSplitName("奎艾达")] }, { key: "r2", last: "奎", first: "明" }];
        const hit = (q: string) => wvPsMatch(wvPsQueryWords(q), people).map((h) => h.key + ":" + h.level);
        expect(hit("奎艾达")).to.deep.equal(["r1:exact"]);
        expect(hit("奎 艾达")).to.deep.equal(["r1:exact"]);
        expect(hit("奎明")).to.deep.equal(["r2:exact"]);
        expect(hit("奎艾")).to.deep.equal(["r1:likely"]);
        expect(hit("奎")).to.deep.equal([]);
        expect(hit("艾达")).to.deep.equal([]);
    });

    it("the sources: ORCID's other names, Wikidata's label in Chinese", () => {
        const orcid = { person: { name: { "given-names": { value: "Ada" }, "family-name": { value: "Quillfeather" } }, "other-names": { "other-name": [{ content: both }] } } };
        const r = ada();
        wvPpMerge(r, wvPpFromOrcid(orcid, "0000-0002-0000-0011"), "2026-12-22");
        expect(wvPpNameForms(r)).to.deep.equal(["奎艾达"]);
        expect(wvPpWikidataQuery({ orcid: "0000-0002-1825-0097" })).to.include("STRSTARTS(LANG(?pName), \"zh\")");
        // Kept however many aliases come before it.
        const row = (value: string, lang: string) => ({ p: { value: "http://www.wikidata.org/entity/Q1" }, pName: { value, "xml:lang": lang } });
        const rows = [...Array.from({ length: 40 }, (_x, i) => row("Ada " + String.fromCharCode(65 + (i % 26), 97 + i % 7) + "x Quillfeather", "en")), row("奎艾达", "zh-hans")];
        const wd = wvPpFromWikidata({ results: { bindings: rows } })!;
        expect(wd.lines.filter((l) => l.fact === WV_PP_NAME_FACT).map((l) => l.value)).to.include("奎艾达");
    });
});
