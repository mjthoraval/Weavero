// The index of the Library Overview (src/lib/libover-index.ts) and what the rows of the database become (libover-rows.ts). Invented papers only.
import { expect } from "chai";
import { wvLoDay } from "../../src/lib/libover-index";
import { WV_LO_PAGE, WvLoGather, wvLoCitesSteps, wvLoPage, wvLoSql } from "../../src/lib/libover-rows";
import type { WvLoEnv, WvLoField } from "../../src/lib/libover-rows";
import { WV_LO_FLAG, WV_LO_JO } from "../../src/lib/libover-types";
import type { WvLoIndex } from "../../src/lib/libover-types";
import { wvStepsNow } from "../../src/lib/steps";
import { index } from "./libover-fixture";

const whoOf = (ix: WvLoIndex, p: number): string[] => Array.from(ix.who.v.slice(ix.who.at[p], ix.who.at[p + 1]), (i) => ix.people[i].name);
const tagsOf = (ix: WvLoIndex, p: number): string[] => Array.from(ix.tag.v.slice(ix.tag.at[p], ix.tag.at[p + 1]), (i) => ix.tags[i].name).sort();
const flags = (ix: WvLoIndex, p: number): string[] => Object.entries(WV_LO_FLAG).filter(([, f]) => ix.flag[p] & f).map(([k]) => k);

describe("Library Overview: the papers", () => {
    it("the copies of one paper are one, the user's own first; what it lacks is another copy's", () => {
        const ix = index([
            { id: 4, lib: 7, title: "Slow gels", year: 2011, doi: "10.1234/a", by: ["Okuwa, Rin"], jo: "Foam Physics", added: "2019-03-01 12:00:00", modified: "2019-03-02 12:00:00", tags: ["gel"] },
            { id: 6, lib: 1, title: "Slow <i>gels</i>  again", doi: "10.1234/a", added: "2021-03-01 12:00:00", modified: "2021-04-02 12:00:00", tags: ["Gel", "foam"] },
            { id: 9, lib: 8, title: "Slow gels", year: 2011, doi: "10.1234/A", pdf: true, by: ["Vexholm, Ada"], added: "2022-03-01 12:00:00" },
        ], { libs: [1, 7, 8] });
        expect(ix.n).to.equal(1);
        expect(ix.ids).to.deep.equal([[6, 4, 9]]);
        expect([ix.title[0], ix.year[0], ix.pub[0], ix.creator[0], ix.added[0], ix.modified[0]]).to.deep.equal(["Slow gels again", 2011, "Foam Physics", "Okuwa", 20190301, 20210402]);
        expect(flags(ix, 0)).to.deep.equal([]);
        expect(whoOf(ix, 0)).to.deep.equal(["Rin Okuwa"]);
        expect(tagsOf(ix, 0)).to.deep.equal(["Gel", "foam"].sort());
    });
    it("somebody kept in Researchers counts when any of the copies names them, never as the last", () => {
        const papers = [{ title: "Slow gels", doi: "10.1234/a", by: ["Okuwa, Rin", "Vexholm, Ada"] }, { lib: 7, title: "Slow gels", doi: "10.1234/a", by: ["Okuwa, Rin", "Thoranel, Mette", "Halden, Bo", "Vexholm, Ada"] }];
        expect(whoOf(index(papers, { kept: [{ id: "m", last: "Thoranel", first: "Mette" }] }), 0)).to.deep.equal(["Rin Okuwa", "Mette Thoranel", "Ada Vexholm"]);
        expect(whoOf(index(papers), 0)).to.deep.equal(["Rin Okuwa", "Ada Vexholm"]);
    });
    it("first and last by the paper's own places: an institution or a missing name has one, and is nobody's", () => {
        const said = (by: string[]): Array<string | number> => { const ix = index([{ title: "a", by }]); return [...whoOf(ix, 0).map((n, i) => n + " " + ["between", "first", "last"][ix.end[i]]), ix.authors[0]]; };
        expect(said(["Okuwa Institute", "Vexholm, Ada", "Halden, Bo"])).to.deep.equal(["Ada Vexholm between", "Bo Halden last", 3]);
        expect(said(["Vexholm, Ada", "Halden, Bo", "Foam Collaboration"])).to.deep.equal(["Ada Vexholm first", "Bo Halden between", 3]);
        expect(said(["Okuwa Institute", "Vexholm, Ada"])).to.deep.equal(["Ada Vexholm last", 2]);
        expect(said(["Vexholm, Ada"])).to.deep.equal(["Ada Vexholm first", 1]);
        expect(said(["Okuwa Institute"])).to.deep.equal([1]);
    });
    it("somebody named by another copy alone is neither the first nor the last, however few this one names", () => {
        const full = { lib: 7, title: "Slow gels", doi: "10.1234/a", by: ["Okuwa, Rin", "Thoranel, Mette", "Halden, Bo", "Vexholm, Ada"] }, kept = [{ id: "m", last: "Thoranel", first: "Mette" }];
        const said = (by: string[]): string[] => { const ix = index([{ title: "Slow gels", doi: "10.1234/a", by }, full], { kept }); return whoOf(ix, 0).map((n, i) => n + " " + ["between", "first", "last"][ix.end[i]]); };
        expect(said(["Okuwa, Rin"])).to.deep.equal(["Rin Okuwa first", "Mette Thoranel between"]);
        expect(said(["Okuwa, Rin", "Vexholm, Ada"])).to.deep.equal(["Rin Okuwa first", "Mette Thoranel between", "Ada Vexholm last"]);
        expect(said(["Okuwa Institute"])).to.deep.equal(["Mette Thoranel between"]);
    });
    it("a talk is not the paper of the same title", () => {
        expect(index([{ title: "Slow gels", year: 2011 }, { title: "Slow gels", year: 2011, type: "presentation" }]).n).to.equal(2);
    });
    it("years: none, one to come, next year's", () => {
        expect(Array.from(index([{ title: "a" }, { title: "b", year: 2204 }, { title: "c", year: 2027 }, { title: "d", year: 1880 }]).year)).to.deep.equal([0, 0, 2027, 1880]);
    });
    it("days are the user's own", () => {
        const d = new Date(Date.UTC(2020, 11, 31, 23, 30));
        expect(wvLoDay("2020-12-31 23:30:00")).to.equal(d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate());
        expect(wvLoDay("")).to.equal(0);
    });
    it("who, as the Creator column says it, in the user's language", () => {
        const by = (l: string[], and?: string): string => index([{ title: "a", by: l }], { and }).creator[0];
        expect([by([]), by(["Okuwa, Rin"]), by(["Okuwa, Rin", "Vexholm, Ada"]), by(["Okuwa, Rin", "Vexholm, Ada", "Halden, Bo"]), by(["Okuwa Institute"])]).to.deep.equal(["", "Okuwa", "Okuwa and Vexholm", "Okuwa et al.", "Okuwa Institute"]);
        expect(by(["Okuwa, Rin", "$S, Ada"], "%1$S et %2$S")).to.equal("Okuwa et $S");
    });
    it("what is missing: of an article its DOI and journal; an edited book has its editors", () => {
        const ix = index([
            { title: "a", pdf: true }, { title: "b", type: "preprint", year: 2001, by: ["Okuwa, Rin"] }, { title: "c", type: "book", year: 2001, eds: ["Okuwa, Rin"] },
            { title: "d", jo: "arXiv", year: 2001, by: ["Okuwa, Rin"] }, { title: "e", jo: "Foam Physics", year: 2001, by: ["Okuwa Institute"] },
        ]);
        expect([0, 1, 2, 3, 4].map((p) => flags(ix, p))).to.deep.equal([["noDoi", "noYear", "noAuthor", "noJournal"], ["noPdf"], ["noPdf"], ["noPdf"], ["noPdf", "noDoi"]]);
        expect(Array.from(ix.journal)).to.deep.equal([WV_LO_JO.none, WV_LO_JO.pre, WV_LO_JO.other, WV_LO_JO.pre, 0]);
        // The institution is no person: a paper of nobody's, not one without an author.
        expect(whoOf(ix, 4)).to.deep.equal([]);
    });
    it("a talk and the article it became: the article says the type and the journal; annotated when one copy is", () => {
        const ix = index([{ title: "Slow gels", type: "conferencePaper", jo: "Proceedings", doi: "10.1234/a", by: ["Okuwa, Rin"] }, { title: "Slow gels", doi: "10.1234/a", jo: "Foam Physics", ann: true }]);
        expect([ix.n, ix.types[ix.type[0]], ix.pub[0], ix.journals[ix.journal[0]].name, ix.creator[0], flags(ix, 0).includes("annotated")]).to.deep.equal([1, "journalArticle", "Foam Physics", "Foam Physics", "Okuwa", true]);
    });
    it("a book and its chapters have one number, two books two", () => {
        const ix = index([
            { title: "Slow gels, a handbook", type: "book" }, { title: "Chapter 1", type: "bookSection", jo: "Slow Gels: A Handbook" }, { title: "Chapter 2", type: "bookSection", jo: "Slow Gels: A Handbook" },
            { title: "Foams", type: "book" }, { title: "Chapter 9", type: "bookSection", jo: "Bubbles" }, { title: "Slow gels, a handbook" }, { title: "Untitled part", type: "bookSection" },
        ]);
        expect(Array.from(ix.book)).to.deep.equal([0, 0, 0, 3, 4, 5, 6]);
    });
    it("tags once a paper, own where one copy has it from the user, with their color", () => {
        const ix = index([{ title: "a", tags: ["Foams"], auto: ["foam"] }, { title: "b", auto: ["foam"] }, { title: "c", auto: ["gel"] }], { colors: { foam: "#ff0000" } });
        expect(ix.tags.map((t) => [t.name, t.own, t.color, t.forms])).to.deep.equal([["foam", 1, "#ff0000", [["foam", 2], ["Foams", 1]]], ["gel", 0, "", [["gel", 1]]]]);
        expect([0, 1, 2].map((p) => tagsOf(ix, p))).to.deep.equal([["foam"], ["foam"], ["gel"]]);
        expect([Array.from(ix.tagOwn), ix.autos], "at each place, the user's or not").to.deep.equal([[1, 0, 0], true]);
    });
    it("collections in depth; one whose parent is gone is at the top; a ring is opened", () => {
        const ix = index([{ title: "a", colls: [1, 2] }, { title: "b", colls: [2, 99] }, { title: "c", colls: [3] }],
            { colls: [{ id: 1, name: "A" }, { id: 2, name: "B", up: 1 }, { id: 3, name: "C", up: 77 }, { id: 4, name: "D", up: 6 }, { id: 5, name: "E", up: 4 }, { id: 6, name: "F", up: 5 }, { id: 7, name: "G", up: 5 }, { id: 8, name: "H", up: 8 }] });
        expect(ix.colls.map((c) => [c.key, c.up, Array.from(c.own)])).to.deep.equal([["1/KEY1", -1, [0]], ["1/KEY2", 0, [0, 1]], ["1/KEY3", -1, [2]], ["1/KEY4", -1, []], ["1/KEY5", 3, []], ["1/KEY6", 4, []], ["1/KEY7", 4, []], ["1/KEY8", -1, []]]);
    });
    it("cited by papers, not by items, a paper never by itself, nor by one of another library", () => {
        const ix = index([
            { id: 1, title: "a", doi: "10.1234/a", cites: [3, 4, 1] }, { id: 2, lib: 7, title: "a", doi: "10.1234/a", cites: [3, 1] },
            { id: 3, title: "b", doi: "10.1234/b" }, { id: 4, lib: 7, title: "b", doi: "10.1234/b" }, { id: 5, title: "c", cites: [3, 1, 88] },
        ]);
        expect(ix.ids).to.deep.equal([[1, 2], [3, 4], [5]]);
        expect(Array.from(ix.cited!)).to.deep.equal([1, 2, 0]);
        expect(index([{ title: "a" }], { cited: false }).cited).to.equal(null);
    });
});

describe("Library Overview: the rows of the database", () => {
    const FIELD: Record<number, WvLoField> = { 1: "title", 2: "date", 3: "publicationTitle", 4: "publisher", 5: "ISSN", 6: "DOI", 7: "extra", 8: "publicationTitle" };
    const env: WvLoEnv = { skip: [1, 3], fields: [1, 2, 3, 4, 5, 6, 7, 8], extra: 7, author: 1, columns: [2, 3, 4], typeName: (t) => (t === 5 ? "bookSection" : t === 6 ? "film" : "journalArticle"), fieldOf: (t, f) => (f === 8 && t !== 5 ? undefined : FIELD[f]), primaryOf: (t) => (t === 6 ? 9 : 1) };
    const rest = { sig: "s", libs: [1], user: 1, now: 2026, and: "%S and %S", etAl: "et al.", autos: true, colors: new Map<string, string>(), kept: [], cites: null };

    it("become items: base fields, the DOI of Extra, authors and those of the Creator column", () => {
        const g = new WvLoGather(env);
        g.item([1, 4, 1, "2020-01-01 00:00:00", "2020-01-02 00:00:00"]);
        g.item([2, 5, 1, "", ""]);
        g.item([3, 6, 1, "", ""]);
        for (const r of [[1, 1, " Slow gels "], [1, 7, "PMID: 7\nDOI: 10.1234/x y"], [1, 8, "not of an article"], [2, 8, "Handbook"], [2, 6, "10.1234/z"], [2, 7, "DOI: 10.1234/other"], [77, 1, "of no item here"]]) g.field(r);
        for (const r of [[1, 10, 1], [1, 11, 2], [2, 12, 2], [2, 13, 3], [3, 14, 1], [3, 15, 9]]) g.creator(r);
        g.doc([1]);
        g.mark([2]);
        g.tag([1, "gel", 1]);
        g.inside([5, 1]);
        for (const p of g.pages()) g.done(p);
        for (let c = 9; c < 17; c++) g.name([c, "L" + c, null]);
        g.coll([5, "ABCD", 1, null, "Gels"]);
        const raw = g.rest(rest);
        expect(raw.items.map((i) => [i.type, i.title, i.pub, i.doi, i.who, i.by, i.doc, i.ann])).to.deep.equal([["journalArticle", "Slow gels", "", "10.1234/x", [10], [10], true, false], ["bookSection", "", "Handbook", "10.1234/z", [], [12], false, true], ["film", "", "", "", [14, 15], [15], false, false]]);
        expect(Array.from(raw.creators.keys())).to.deep.equal([10, 12, 14, 15]);
        expect([raw.tags, raw.inColl, raw.colls]).to.deep.equal([[{ item: 1, name: "gel", auto: true }], [{ coll: 5, item: 1 }], [{ id: 5, key: "ABCD", lib: 1, up: 0, name: "Gels" }]]);
    });
    it("the queries read only, within Zotero's limits", () => {
        const all = [wvLoSql.items([1, 2], env), wvLoSql.colls([1]), wvLoSql.names, wvLoSql.fields(env), wvLoSql.creators, wvLoSql.docs, wvLoSql.marked, wvLoSql.tags(true), wvLoSql.tags(false), wvLoSql.inColls];
        for (const q of all) { expect(q).to.match(/^SELECT /); expect(q).not.to.match(/\b(INSERT|UPDATE|DELETE|REPLACE|LIKE|ATTACH|PRAGMA|DROP|CREATE)\b/); expect(q.split("?").length - 1).to.be.at.most(999); }
        expect(wvLoPage([7, 8]).length).to.equal(WV_LO_PAGE);
        expect(wvLoSql.items(["1); DROP TABLE items" as unknown as number, 2], env)).to.contain("IN (2)");
    });
    it("citations: of the items there alone, each pair once, none that several works fit", () => {
        const recs = [{ s: "", src: "ft", p: 1, l: 1, g: 1, c: [[0, 2, 3], [1, 2], [2, 4], [3, 99], [4, 99, 3]], u: [2] }, { s: "", src: "ft", p: 0, l: 1, g: 1, c: [[0, 2]] }, { s: "", src: "ft", p: 98, l: 1, g: 1, c: [[0, 2]] }] as never[];
        expect(Array.from(wvStepsNow(wvLoCitesSteps(recs, (id) => id < 10)))).to.deep.equal([1, 2, 1, 3]);
    });
});
