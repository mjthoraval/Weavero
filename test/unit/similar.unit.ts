// Node-tier unit tests for src/lib/similar.ts: the papers OpenAlex finds similar to one (the in-Zotero guard is
// test/connections-similar.spec.js). Invented works only.
import { expect } from "chai";
import { wvSiAsk, wvSiAskIds, wvSiAskWorks, wvSiDoc, wvSiIds, wvSiNewest, wvSiRead, wvSiSplit, wvSiWorks } from "../../src/lib/similar";
import type { WvSiKept } from "../../src/lib/similar";
import { wvCkDoc, wvCkRead } from "../../src/lib/cited-keep";
import type { WvCkAnswer } from "../../src/lib/cited-keep";
import { WV_PP_API } from "../../src/lib/people-sources";

const raw = (n: number, o: object = {}) => ({
    id: "https://openalex.org/W" + n, doi: "https://doi.org/10.5555/WV-" + n, display_name: "Paper " + n, publication_year: 2000 + n, is_retracted: false,
    primary_location: { source: { display_name: "Annals of Tests" } }, authorships: [{ author: { display_name: "Mette-Jane Thoranel" } }], abstract_inverted_index: { Drops: [0], "bounce.": [1] }, ...o,
});
const work = (n: number, year = String(2000 + n)) => ({ id: "W" + n, doi: "10.5555/wv-" + n, title: "Paper " + n, year, authors: ["Mette-Jane Thoranel"], pub: "Annals of Tests" });

describe("lib/similar — the papers OpenAlex finds similar", () => {
    it("their ids, from the work's own record: once each, none that is no work, never the paper itself", () => {
        expect(wvSiIds({ id: "https://openalex.org/W9", related_works: ["https://openalex.org/W1", "https://openalex.org/W2", "https://openalex.org/W1", "https://openalex.org/W9", "x", null, 7] })).to.deep.equal(["W1", "W2"]);
        for (const none of [null, {}, { related_works: null }, { related_works: "W1" }, { related_works: [] }]) expect(wvSiIds(none), JSON.stringify(none)).to.deep.equal([]);
        expect(wvSiIds({ id: "W0", related_works: Array.from({ length: 150 }, (_x, i) => "W" + (i + 1)) })).to.have.length(100);
    });
    it("their words, from the one list: those asked for, once each, with their abstract; a retracted one is left out", () => {
        const got = wvSiWorks({ results: [raw(1), raw(2, { is_retracted: true }), raw(3, { abstract_inverted_index: null }), raw(1), raw(8), null] }, ["W1", "W2", "W3", "W4"]);
        expect(got).to.deep.equal([{ ...work(1), abs: "Drops bounce." }, work(3)]);
        expect(wvSiWorks({ error: "x" }, ["W1"])).to.equal(null);
        expect(wvSiWorks({ results: [] }, ["W1"])).to.deep.equal([]);
    });
    it("one request for all of them, without a key or an email", () => {
        const url = WV_PP_API.openalexWorksById(["W1", "W2", "W3"]);
        expect(url).to.match(/^https:\/\/api\.openalex\.org\/works\?filter=ids\.openalex:W1\|W2\|W3&per_page=100&select=/);
        expect(url).to.include("is_retracted").and.to.include("abstract_inverted_index");
        expect(url).to.not.match(/mailto|api_key/);
        expect(WV_PP_API.openalexWorkId("10.5555/x")).to.equal("https://api.openalex.org/works/doi:10.5555/x?select=id,doi,cited_by_count,related_works");
    });
    it("what is asked next: the ids, then the words, then nothing", () => {
        expect(wvSiAsk(undefined)).to.equal("ids");
        expect(wvSiAsk({ ids: ["W1"], works: null })).to.equal("works");
        expect(wvSiAsk({ ids: [], works: null })).to.equal("");
        expect(wvSiAsk({ ids: ["W1"], works: [] })).to.equal("");
    });
    it("asked for through the getter given: the ids of one paper, then the words of any number, 100 a request", async () => {
        const urls: string[] = [], get = async (url: string) => {
            urls.push(url);
            const l = /ids\.openalex:([W\d|]+)/.exec(url);
            return l ? { results: l[1].split("|").filter((x) => x !== "W7").map((x) => raw(Number(x.slice(1)))) } : { id: "W999", related_works: ["https://openalex.org/W1", "https://openalex.org/W2"] };
        };
        expect(await wvSiAskIds(get, "10.5555/x")).to.deep.equal(["W1", "W2"]);
        expect(urls).to.deep.equal([WV_PP_API.openalexWorkId("10.5555/x")]);
        urls.length = 0;
        const ids = Array.from({ length: 230 }, (_x, i) => "W" + (i + 1));
        const got = await wvSiAskWorks(get, [...ids, "W1"]);
        expect(urls.map((u) => u.split("|").length)).to.deep.equal([100, 100, 30]);
        expect(got.map((w) => w.id)).to.deep.equal(ids.filter((x) => x !== "W7"));
        urls.length = 0;
        expect(await wvSiAskWorks(get, [])).to.deep.equal([]);
        expect(urls).to.have.length(0);
        for (const bad of [async () => ({ error: "x" }), async () => { throw new Error("HTTP 500"); }]) {
            let threw = false;
            await wvSiAskWorks(bad, ["W1"]).catch(() => { threw = true; });
            expect(threw).to.equal(true);
        }
    });
    it("written and read back whole, the abstracts too; a damaged part is no answer, never an error", () => {
        const k: WvSiKept = { ids: ["W1", "W2"], works: [{ ...work(1), abs: "Drops bounce." }, work(2)] };
        const back = (o: unknown) => wvSiRead(JSON.parse(JSON.stringify(o)));
        expect(back(wvSiDoc(k))).to.deep.equal(k);
        const where = { ids: ["W1"], works: [{ ...work(1), volume: "12", issue: "3", pages: "45–67", place: "conference" }] };
        expect(back(wvSiDoc(where)), "where it is").to.deep.equal(where);
        expect(back(wvSiDoc({ ids: ["W1"], works: null }))).to.deep.equal({ ids: ["W1"], works: null });
        const long = back(wvSiDoc({ ids: ["W1"], works: [{ ...work(1), authors: Array.from({ length: 900 }, (_x, i) => "Bo Lime" + i) }] }))!;
        expect(long.works![0].authors).to.have.length(50);
        for (const bad of [undefined, null, "x", 3, {}, { ids: "W1" }, { ids: ["x"] }]) expect(wvSiRead(bad), String(JSON.stringify(bad))).to.equal(undefined);
        // The ids are good, the words are not: only the words are asked for again.
        expect(wvSiRead({ ids: ["W1"], works: [{ id: "x" }] })).to.deep.equal({ ids: ["W1"], works: null });
    });
    it("kept in the file of the citing papers' answer, for as long; one written before has none", () => {
        const now = Date.UTC(2026, 11, 26, 8);
        const a: WvCkAnswer = { doi: "10.5555/wv-c", at: now - 86400000, date: "2026-12-25", wid: "W9", cited: 1, citedDate: "2026-12-25", count: 1, read: 1, listed: 1, pages: 1, next: "", capped: false, unknown: false, works: [work(1)] };
        const back = (x: WvCkAnswer) => wvCkRead(JSON.parse(JSON.stringify(wvCkDoc(x))), x.doi, now);
        expect(back(a)).to.deep.equal(a);
        expect(back(a)).to.not.have.property("sim");
        const sim: WvSiKept = { ids: ["W2"], works: [{ ...work(2), abs: "Drops bounce." }] };
        expect(back({ ...a, sim })).to.deep.equal({ ...a, sim });
        expect(back({ ...a, sim, at: now - 31 * 86400000 })).to.equal(null);
    });
    it("newest first, those of one year by their title; OpenAlex's own order says nothing", () => {
        const l = [work(3, "2019"), { ...work(2, "2021"), title: "Zeolites" }, { ...work(1, "2021"), title: "air films" }, work(5, "")];
        const want = ["W1", "W2", "W3", "W5"];
        expect(wvSiNewest(l, "en").map((w) => w.id)).to.deep.equal(want);
        expect(wvSiNewest(l.slice().reverse(), "en").map((w) => w.id)).to.deep.equal(want);
    });
    it("each in one part: a citation first, then the user's own, the rest is similar", () => {
        const mine = new Set(["W2", "W4"]), cites = new Set(["W1", "W2"]);
        const got = wvSiSplit([work(1), work(2), work(3), work(4), work(5)], (w) => mine.has(w.id), (w) => cites.has(w.id));
        const ids = (l: Array<{ id: string }>) => l.map((w) => w.id);
        expect([ids(got.others), ids(got.mine), ids(got.cited)]).to.deep.equal([["W3", "W5"], ["W4"], ["W1", "W2"]]);
    });
    it("a work without a good id, or none at all: the words are asked for again", () => {
        for (const bad of [{ id: "x", title: "Paper 1" }, null]) expect(wvSiRead({ ids: ["W1"], works: [bad] })).to.deep.equal({ ids: ["W1"], works: null });
    });
    it("the year, then the title, before the id", () => {
        const l = [work(1, "2019"), { ...work(5, "2021"), title: "Zeolites" }, { ...work(9, "2021"), title: "Air films" }];
        expect(wvSiNewest(l, "en").map((w) => w.id)).to.deep.equal(["W9", "W5", "W1"]);
    });
});
