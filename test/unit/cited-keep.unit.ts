// Node-tier unit tests for src/lib/cited-keep.ts: Citing Papers' answers kept on disk (the in-Zotero guard is
// test/cited-by.spec.js "kept 30 days").
import { expect } from "chai";
import { wvCkFile, wvCkFresh, wvCkDoc, wvCkRead, wvCkTidy, WvCkAnswer } from "../../src/lib/cited-keep";
import { wvBkClassify } from "../../src/lib/backup";

const DAY = 86400000, NOW = Date.UTC(2026, 11, 23, 8);
const work = (n: number, authors = ["Mette-Jane Thoranel"]) => ({ id: "W" + n, doi: "10.5555/wv-" + n, title: "Paper " + n, year: "2024", authors, pub: "Annals" });
const answer = (o: Partial<WvCkAnswer> = {}): WvCkAnswer => ({
    doi: "10.5555/wv-cited", at: NOW - 21 * DAY, date: "2026-12-02", wid: "W9", cited: 2, citedDate: "2026-12-02", count: 2, read: 2, listed: 2, pages: 1,
    next: "", capped: false, unknown: false, works: [work(1), work(2)], ...o,
});
const back = (a: WvCkAnswer, now = NOW, doi = a.doi) => wvCkRead(JSON.parse(JSON.stringify(wvCkDoc(a))), doi, now);

describe("lib/cited-keep — OpenAlex's answers kept", () => {
    it("a file name any system takes, one for each DOI, the same for its two letter cases", () => {
        const f = wvCkFile("10.1002/(SICI)1097-0363(19990115)29:1<1::AID>3.0.CO;2-#");
        expect(f).to.match(/^[0-9a-f]{16}\.jsonlz4$/);
        expect(wvCkFile("10.5555/ABC")).to.equal(wvCkFile("10.5555/abc"));
        const seen = new Set<string>();
        for (let i = 0; i < 20000; i++) seen.add(wvCkFile("10.5555/wv." + i));
        expect(seen.size).to.equal(20000);
    });
    it("written and read back whole, its day the day it was asked", () => {
        const a = answer({ next: "#2", count: 450, read: 200 });
        expect(back(a)).to.deep.equal(a);
    });
    it("volume, issue, pages and the kind of source are kept; an answer kept before they were asked for reads as it did", () => {
        const a = answer({ works: [{ ...work(1), volume: "12", issue: "3", pages: "45–67" }, { ...work(2), place: "repository" }, work(3)] });
        expect(back(a)).to.deep.equal(a);
        expect(back(answer({ works: [{ ...work(1), volume: { x: 1 } as unknown as string }] }))!.works[0]).to.deep.equal(work(1));
    });
    it("30 days, not a moment more; an answer with no citing paper, 7", () => {
        expect(back(answer({ at: NOW - 30 * DAY + 1 }))).to.not.equal(null);
        expect(back(answer({ at: NOW - 30 * DAY }))).to.equal(null);
        const none = { count: 0, cited: 0, works: [] };
        expect(back(answer({ ...none, at: NOW - 7 * DAY + 1 }))).to.not.equal(null);
        expect(back(answer({ ...none, at: NOW - 7 * DAY }))).to.equal(null);
        expect(back(answer({ ...none, wid: "", unknown: true, at: NOW - 7 * DAY }))).to.equal(null);
        expect(wvCkFresh({ at: NOW + 40 * DAY, unknown: false, count: 2 }, NOW)).to.equal(false);
        expect(wvCkFresh({ at: NaN, unknown: false, count: 2 }, NOW)).to.equal(false);
    });
    it("nothing of another paper's answer, of another version or of a damaged file", () => {
        expect(back(answer(), NOW, "10.5555/wv-other")).to.equal(null);
        for (const bad of [null, "x", [], {}, { ...wvCkDoc(answer()), v: 2 }, { ...wvCkDoc(answer()), works: [{ id: "x" }] }, { ...wvCkDoc(answer()), works: null }, { ...wvCkDoc(answer()), date: "" }, { ...wvCkDoc(answer()), wid: "" }]) {
            expect(wvCkRead(bad, "10.5555/wv-cited", NOW), JSON.stringify(bad)).to.equal(null);
        }
    });
    it("a thousand authors: the first fifty, which the relevance looks for among yours", () => {
        const a = back(answer({ works: [work(1, Array.from({ length: 1000 }, (_, i) => "Bo Lime" + i))] }));
        expect(a!.works[0].authors).to.have.length(50);
    });
    it("what an abstract gave to the relevance is kept, the abstract never; \"none at OpenAlex\" and \"not asked\" stay apart", () => {
        expect(back(answer({ works: [{ ...work(1), total: 12 }, { ...work(2), total: 0 }, work(3)] }))!.works.map((w) => w.total)).to.deep.equal([12, 0, undefined]);
        const works = [{ ...work(1), rel: 31.4 }, { ...work(2), rel: null }, work(3), { ...work(4), abs: "Drops bounce." }, { ...work(5), rel: 0 }];
        const doc = JSON.stringify(wvCkDoc(answer({ works })));
        expect(doc).to.not.include("bounce");
        expect(back(answer({ works }))!.works.map((w) => ("rel" in w ? w.rel : "not asked"))).to.deep.equal([31.4, null, "not asked", "not asked", 0]);
        const bad = JSON.parse(doc) as { works: Array<{ rel?: unknown }> };
        [-1, "9", {}, NaN].forEach((x, i) => { bad.works[i].rel = x; });
        expect(wvCkRead(bad, "10.5555/wv-cited", NOW)!.works.slice(0, 3).map((w) => "rel" in w)).to.deep.equal([false, false, false]);
    });
    it("an older Weavero reads the file: the same version, and of every work the six fields it takes, as it takes them", () => {
        const works = [{ ...work(1, Array.from({ length: 9 }, (_, i) => "Bo Lime" + i)), rel: 31.4 }, { ...work(2), rel: null }];
        const d = JSON.parse(JSON.stringify(wvCkDoc(answer({ works })))) as { v: number; works: Array<Record<string, unknown>> };
        expect(d.v).to.equal(1);
        for (const [i, w] of d.works.entries()) {
            for (const k of ["id", "doi", "title", "year", "pub"] as const) expect(w[k]).to.equal(works[i][k]);
            expect(w.authors).to.deep.equal(works[i].authors);
        }
    });
    it("the folder's limits: the old ones, then the oldest until the rest fits", () => {
        const f = (name: string, days: number, size = 10) => ({ name, size, at: NOW - days * DAY });
        expect(wvCkTidy([f("a", 1), f("b", 40), f("c", 3)], NOW)).to.deep.equal(["b"]);
        expect(wvCkTidy([f("a", 1), f("b", 2), f("c", 3)], NOW, 2)).to.deep.equal(["c"]);
        expect(wvCkTidy([f("c", 3), f("a", 1), f("b", 2)], NOW, 100, 25)).to.deep.equal(["c"]);
        expect(wvCkTidy([], NOW)).to.deep.equal([]);
        // A set of 5,000 papers, asked for by a press, keeps its answers (8 kB each).
        expect(wvCkTidy(Array.from({ length: 5000 }, (_x, i) => ({ name: "" + i, size: 8192, at: NOW - i * 1000 })), NOW)).to.deep.equal([]);
        // OpenAlex turned off: none for its age, still the oldest beyond the limits.
        expect(wvCkTidy([f("a", 1), f("b", 40), f("c", 90)], NOW, 2, 1000, true)).to.deep.equal(["c"]);
    });
    it("a cache: in no backup", () => {
        expect(wvBkClassify("cited-by/online/" + wvCkFile("10.5555/x"))).to.equal("cache");
    });
    it("a work with a title but no id, or none at all: not a kept answer; a paper OpenAlex does not have is kept as such", () => {
        for (const w of [{ ...work(1), id: "x" }, null]) expect(wvCkRead({ ...wvCkDoc(answer()), works: [w] }, "10.5555/wv-cited", NOW)).to.equal(null);
        const a = answer({ wid: "", unknown: true, count: 0, cited: -1, works: [], at: NOW - DAY });
        expect(back(a)).to.deep.equal(a);
    });
});
