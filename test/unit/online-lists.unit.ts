// Node-tier unit tests for src/lib/online-lists.ts: the reference lists OpenAlex gives of the user's papers without a PDF, for the map of
// the Connections window (the in-Zotero guard is test/connections-lists.spec.js). Invented works only.
import { expect } from "chai";
import { wvOlByTitle, wvOlDoc, wvOlFresh, wvOlNext, wvOlNone, wvOlOne, wvOlReadDoc, wvOlReadLists, wvOlReadWorks, wvOlWhole } from "../../src/lib/online-lists";
import { WV_PP_API } from "../../src/lib/people-sources";
import { wvRefIndexNew, wvRefIndexPut } from "../../src/lib/ref-match";
import { wvWtGroups } from "../../src/lib/work-totals";

const NOW = Date.UTC(2026, 11, 26, 12), day = (ago: number): string => new Date(NOW - ago * 86400000).toISOString().slice(0, 10), W = (n: number): string => "https://openalex.org/W" + n;
const work = (n: number): object => ({ id: W(n), doi: "https://doi.org/10.5555/WV-" + n, display_name: "Falling drops in case " + n, publication_year: 1990 + n, authorships: ["A. One", "B. Two", "C. Three", "D. Four"].map((x) => ({ author: { display_name: x } })) });

describe("lib/online-lists — reference lists from OpenAlex", () => {
    it("the requests: 100 papers in one, the fields needed alone, no key, no email", () => {
        const all = Array.from({ length: 95 }, (_x, i) => "10.5555/wv-" + i);
        expect(wvWtGroups(all, WV_PP_API.openalexRefs)).to.deep.equal([all]);
        expect(WV_PP_API.openalexRefs(["10.5555/a"])).to.equal("https://api.openalex.org/works?filter=doi:10.5555/a&per_page=100&select=id,doi,referenced_works");
        expect(WV_PP_API.openalexNamesById(["W1", "W2"])).to.equal("https://api.openalex.org/works?filter=ids.openalex:W1|W2&per_page=100&select=id,doi,display_name,publication_year,authorships");
    });
    it("the lists: each id once, none for a paper without a list or not there, the longer of two records of one DOI; not a list: null", () => {
        const got = wvOlReadLists({ results: [{ doi: "https://doi.org/10.5555/A", referenced_works: [W(1), W(2), W(1), "x"] }, { doi: "https://doi.org/10.5555/a", referenced_works: [] }, { doi: "https://doi.org/10.5555/b", referenced_works: [] }, null, { doi: "https://doi.org/10.5555/z", referenced_works: [W(9)] }] }, ["10.5555/a", "10.5555/b", "10.5555/c"]);
        expect(Array.from(got!)).to.deep.equal([["10.5555/a", ["W1", "W2"]], ["10.5555/b", []], ["10.5555/c", []]]);
        expect(wvOlReadLists({ error: "x" }, ["10.5555/a"])).to.equal(null);
        expect(wvOlReadLists(null, [])).to.equal(null);
    });
    it("an answer that was cut off: nothing is said of a paper it lacks; one there without a list has none", () => {
        const json = { meta: { count: 3 }, results: [{ doi: "https://doi.org/10.5555/a", referenced_works: [W(1)] }, { doi: "https://doi.org/10.5555/b", referenced_works: [] }] };
        expect(Array.from(wvOlReadLists(json, ["10.5555/a", "10.5555/b", "10.5555/c"])!)).to.deep.equal([["10.5555/a", ["W1"]], ["10.5555/b", []]]);
    });
    it("one list for a paper: its PDFs', else the one clicked for, else one of OpenAlex's, though two copies have a DOI each", () => {
        const clicked = (a: number): boolean => a === -7;
        expect([[4, -7, 5], [-6, -7], [-6, -8], [-6], []].map((l) => wvOlOne(l, clicked))).to.deep.equal([[4, 5], [-7], [-6], [-6], []]);
    });
    it("the works: three authors at most; one the answer lacks is known not to be there", () => {
        const got = wvOlReadWorks({ results: [work(1)] }, ["W1", "W2"])!;
        expect(got.get("W1")).to.deep.include({ doi: "10.5555/wv-1", year: "1991", title: "Falling drops in case 1" });
        expect(got.get("W1")!.authors).to.have.length(3);
        expect(got.get("W2")).to.equal(null);
        expect(wvOlReadWorks("no", ["W1"])).to.equal(null);
    });
    it("a list counts once every work is known; the works to ask, of the nearest paper first, each once", () => {
        const all = wvOlNone();
        all.papers.set("a", { day: day(0), refs: ["W1", "W2"] });
        all.papers.set("b", { day: day(0), refs: ["W2", "W3", "W4"] });
        expect(wvOlNext(all, ["b", "a", "c"])).to.deep.equal(["W2", "W3", "W4", "W1"]);
        expect(wvOlNext(all, ["a", "b"], 3)).to.deep.equal(["W1", "W2", "W3"]);
        all.works.set("W1", null);
        expect(wvOlWhole(all, all.papers.get("a")!)).to.equal(false);
        all.works.set("W2", null);
        expect(wvOlWhole(all, all.papers.get("a")!)).to.equal(true);
        expect(wvOlNext(all, ["a"])).to.deep.equal([]);
    });
    it("kept 30 days, 7 without a list; a day of the future is not believed", () => {
        expect([29, 31].map((d) => wvOlFresh({ day: day(d), refs: ["W1"] }, NOW))).to.deep.equal([true, false]);
        expect([6, 8].map((d) => wvOlFresh({ day: day(d), refs: [] }, NOW))).to.deep.equal([true, false]);
        expect(wvOlFresh({ day: day(-9), refs: ["W1"] }, NOW)).to.equal(false);
    });
    it("written and read back; the oldest papers go first, with the works that they alone cite; a broken file is nothing", () => {
        const all = wvOlNone();
        all.papers.set("old", { day: day(20), refs: ["W1", "W2"] });
        all.papers.set("new", { day: day(1), refs: ["W2", "W3"] });
        for (const [id, w] of wvOlReadWorks({ results: [work(1), work(2)] }, ["W1", "W2", "W3"])!) all.works.set(id, w);
        const back = wvOlReadDoc(JSON.parse(JSON.stringify(wvOlDoc(all))));
        expect(back.papers).to.deep.equal(new Map([["new", all.papers.get("new")!], ["old", all.papers.get("old")!]]));
        expect(Array.from(back.works.keys())).to.have.members(["W1", "W2", "W3"]);
        expect(back.works.get("W2")).to.deep.equal(all.works.get("W2"));
        expect(back.works.get("W3")).to.equal(null);
        expect(Array.from(wvOlReadDoc(wvOlDoc(all, 1)).works.keys())).to.have.members(["W2", "W3"]);
        for (const bad of [null, "x", { v: 9 }, { v: 1, papers: 3, works: [] }, { v: 1, papers: [null, ["a", "yesterday", []], [1, day(1), []]], works: [null, [3]] }]) expect(wvOlReadDoc(bad)).to.deep.equal(wvOlNone());
    });
    it("by its title: the same title, the first author named, a year apart at most; not when both have a DOI, nor a short title", () => {
        const ix = wvRefIndexNew(), title = "Thin rims known by their title alone", r = { doi: "10.5555/x", title, author: "Jan Lindqvist", year: "1988" };
        wvRefIndexPut(ix, { id: 1, lib: 1, title, first: "Lindqvist", date: "1987" });
        wvRefIndexPut(ix, { id: 2, lib: 1, title: "Drops", first: "Lindqvist", date: "1987" });
        expect(wvOlByTitle(ix, r)).to.deep.equal([1]);
        expect(wvOlByTitle(ix, { ...r, author: "Lindqvist, J. & Sandoval, K." })).to.deep.equal([1]);
        for (const no of [{ author: "Jan Sandoval" }, { author: "" }, { year: "1990" }, { title: "Drops" }, { title: title + " again" }]) expect(wvOlByTitle(ix, { ...r, ...no })).to.deep.equal([]);
        // The whole name: "Li" is not in "Williams"; a name of several words is one.
        wvRefIndexPut(ix, { id: 3, lib: 1, title: "Rims on a very thin film", first: "Li", date: "1987" });
        wvRefIndexPut(ix, { id: 4, lib: 1, title: "Drops on a very thin film", first: "van der Berg", date: "1987" });
        const of = (id: number, author: string): number[] => wvOlByTitle(ix, { ...r, title: id === 3 ? "Rims on a very thin film" : "Drops on a very thin film", author });
        expect([of(3, "Ann Williams"), of(3, "Wei Li"), of(3, "Li, W."), of(4, "Jan van der Berg"), of(4, "Jan Berg")]).to.deep.equal([[], [3], [3], [4], []]);
        wvRefIndexPut(ix, { id: 1, lib: 1, title, first: "Lindqvist", date: "1987", DOI: "10.5555/other" });
        expect(wvOlByTitle(ix, r)).to.deep.equal([]);
        expect(wvOlByTitle(ix, { ...r, doi: "" })).to.deep.equal([1]);
    });
});
