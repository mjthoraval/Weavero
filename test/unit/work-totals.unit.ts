// Node-tier unit tests for src/lib/work-totals.ts: OpenAlex's total number of citations of a paper, for the size of the dots and the
// order of the list in the Connections window (the in-Zotero guard is test/connections-totals.spec.js). Invented works only.
import { expect } from "chai";
import { WV_WT_MOST, wvWtDay, wvWtDoc, wvWtFresh, wvWtGroups, wvWtNewer, wvWtPages, wvWtRadius, wvWtRead, wvWtReadDoc, wvWtUrl, wvWtLinkDoi } from "../../src/lib/work-totals";
import type { WvWtKnown } from "../../src/lib/work-totals";
import { wvCvRadius } from "../../src/lib/conn-scale";
import { wvCvRead, wvCvSet, wvCvView, wvCvWrite } from "../../src/lib/conn-view";

const DAY = 86400000, NOW = Date.UTC(2026, 11, 26, 12), day = (ago: number): string => new Date(NOW - ago * DAY).toISOString().slice(0, 10);
const known = (n: number, ago = 0): WvWtKnown => ({ n, day: day(ago) });
const doi = (n: number): string => "10.5555/wv-" + n;

describe("lib/work-totals — OpenAlex's total number of citations", () => {
    it("600 papers with a DOI are 6 requests of 100 each, every paper once", () => {
        const all = Array.from({ length: 600 }, (_x, i) => doi(i)), g = wvWtGroups([...all, ...all]);
        expect(g.map((l) => l.length)).to.deep.equal([100, 100, 100, 100, 100, 100]);
        expect(g.flat()).to.deep.equal(all);
        expect(WV_WT_MOST).to.equal(100);
    });
    it("DOIs and OpenAlex's ids go in requests of their own", () => {
        expect(wvWtGroups([doi(1), "W7", doi(2), "W8"])).to.deep.equal([[doi(1), doi(2)], ["W7", "W8"]]);
        expect(wvWtGroups([])).to.deep.equal([]);
    });
    it("no address is longer than OpenAlex takes (8,190 bytes), whatever the DOIs", () => {
        const long = Array.from({ length: 100 }, (_x, i) => "10.5555/(sici)" + "<é>".repeat(12) + i), g = wvWtGroups(long);
        expect(g.length).to.be.above(1);
        expect(g.flat()).to.deep.equal(long);
        for (const l of g) expect(wvWtUrl(l).length).to.be.at.most(8000);
    });
    it("the request: the three fields alone, no key, no email; a DOI with a comma is quoted, or OpenAlex takes it for another filter", () => {
        expect(wvWtUrl([doi(1), doi(2)])).to.equal("https://api.openalex.org/works?filter=doi:10.5555/wv-1|10.5555/wv-2&per_page=100&select=id,doi,cited_by_count");
        expect(wvWtUrl(["W1", "W2"])).to.equal("https://api.openalex.org/works?filter=ids.openalex:W1|W2&per_page=100&select=id,doi,cited_by_count");
        expect(wvWtUrl(["10.5555/a,b|c", "10.5555/x<1:y>2.0.co;2-#"])).to.equal("https://api.openalex.org/works?filter=doi:%2210.5555/a%2Cb%7Cc%22|10.5555/x%3C1:y%3E2.0.co%3B2-%23&per_page=100&select=id,doi,cited_by_count");
    });
    it("the answer, in any order and any case; one OpenAlex does not have is -1, never 0; 0 stays 0", () => {
        const json = { results: [{ id: "https://openalex.org/W3", doi: "https://doi.org/10.5555/WV-3", cited_by_count: 0 }, { id: "https://openalex.org/W1", doi: "https://doi.org/10.5555/wv-1", cited_by_count: 1833 }, null, { id: "https://openalex.org/W9", doi: null, cited_by_count: 5 }] };
        expect(Array.from(wvWtRead(json, [doi(1), doi(2), doi(3)])!)).to.deep.equal([[doi(1), 1833], [doi(2), -1], [doi(3), 0]]);
        expect(Array.from(wvWtRead(json, ["W9", "W1", "W4"])!)).to.deep.equal([["W9", 5], ["W1", 1833], ["W4", -1]]);
    });
    it("two works under one DOI: the one cited most", () => {
        const w = (n: number, cited: unknown): object => ({ id: "https://openalex.org/W" + n, doi: "https://doi.org/" + doi(1), cited_by_count: cited });
        expect(wvWtRead({ results: [w(1, 3), w(2, 90), w(3, 12)] }, [doi(1)])!.get(doi(1))).to.equal(90);
        // Without a number it is no answer.
        expect(wvWtRead({ results: [w(1, null), w(2, "7"), w(3, -4), w(4, NaN)] }, [doi(1)])!.get(doi(1))).to.equal(-1);
    });
    it("100 DOIs, 101 works (one has two records), a page of 100: the next page is read; without it nothing is said of the last paper", async () => {
        const all = Array.from({ length: 100 }, (_x, i) => doi(i)), works = [all[0], ...all].map((d, i) => ({ id: "https://openalex.org/W" + (i + 1), doi: "https://doi.org/" + d, cited_by_count: 50 }));
        const page = (n: number): object => ({ meta: { count: 101 }, results: works.slice(100 * (n - 1), 100 * n) }), asked: string[] = [];
        const cut = wvWtRead(page(1), all)!;
        expect(cut.size).to.equal(99);
        expect(cut.has(all[99])).to.equal(false);
        const ask = async (u: string): Promise<unknown> => { asked.push(u); return page(Number((/&page=(\d+)$/.exec(u) || ["", "1"])[1])); };
        expect(wvWtRead(await wvWtPages(ask, wvWtUrl(all), () => true), all)!.get(all[99])).to.equal(50);
        expect(asked).to.deep.equal([wvWtUrl(all), wvWtUrl(all) + "&page=2"]);
        // Stopped, or a page that is no list: what came counts, nothing is said of the others. A whole answer: one request.
        asked.length = 0;
        expect(wvWtRead(await wvWtPages(ask, "u", () => false), all)!.has(all[99])).to.equal(false);
        expect(asked).to.deep.equal(["u"]);
        expect(wvWtRead(await wvWtPages(async (u) => (/page=/.test(u) ? null : page(1)), "u", () => true), all)!.size).to.equal(99);
        expect(wvWtRead({ meta: { count: 1 }, results: [works[1]] }, [all[0], all[1]])!.get(all[1])).to.equal(-1);
        expect(await wvWtPages(async () => "no", "u", () => true)).to.equal("no");
    });
    it("what is no list is no answer", () => { for (const j of [null, {}, { results: null }, "x", { error: "x" }]) expect(wvWtRead(j, [doi(1)]), JSON.stringify(j)).to.equal(null); });

    it("kept 30 days, 7 when OpenAlex does not have it", () => {
        expect(wvWtFresh(known(4, 29), NOW)).to.equal(true);
        expect(wvWtFresh(known(4, 31), NOW)).to.equal(false);
        expect(wvWtFresh(known(-1, 6), NOW)).to.equal(true);
        expect(wvWtFresh(known(-1, 8), NOW)).to.equal(false);
        // The computer's clock was wrong.
        expect(wvWtFresh(known(4, -3), NOW)).to.equal(false);
    });
    it("of two answers the newer; a number before none of the same day", () => {
        expect(wvWtNewer(known(4, 5), known(6, 1))).to.deep.equal(known(6, 1));
        expect(wvWtNewer(known(4, 1), known(6, 5))).to.deep.equal(known(4, 1));
        expect(wvWtNewer(undefined, known(6))).to.deep.equal(known(6));
        expect(wvWtNewer(known(6), undefined)).to.deep.equal(known(6));
        expect(wvWtNewer(known(-1), known(6))).to.deep.equal(known(6));
        expect(wvWtNewer(undefined, undefined)).to.equal(undefined);
    });
    it("written and read back; the oldest go first when there are too many; what is no store is empty", () => {
        const all = new Map([[doi(1), known(4, 9)], ["W7", known(-1, 2)], [doi(3), known(0, 5)]]);
        expect(Array.from(wvWtReadDoc(JSON.parse(JSON.stringify(wvWtDoc(all)))))).to.have.deep.members(Array.from(all));
        expect(Array.from(wvWtReadDoc(wvWtDoc(all, 2)).keys())).to.have.members(["W7", doi(3)]);
        for (const none of [null, {}, { v: 2, works: [] }, { v: 1, works: "x" }]) expect(wvWtReadDoc(none).size).to.equal(0);
        expect(Array.from(wvWtReadDoc({ v: 1, works: [[doi(1), 4, "2026-12-01"], [7, 4, "2026-12-01"], [doi(2), "4", "2026-12-01"], [doi(3), 4, "x"], null, [doi(4), 1.5, "2026-12-01"]] }).keys())).to.deep.equal([doi(1)]);
    });

    it("a dot grows by the same step from 1 to 10, 100, 1,000 and 10,000, and no more after the top number", () => {
        const r = [9, 99, 999, 9999].map((n) => wvWtRadius(n, 9999));
        for (let k = 1; k < 4; k++) expect(r[k] - r[k - 1]).to.be.closeTo(1.775, 1e-9);
        expect(wvWtRadius(0, 5000)).to.equal(2.4);
        expect(wvWtRadius(5000, 5000)).to.equal(9.5);
        expect(wvWtRadius(400000, 5000)).to.equal(9.5);
    });
    it("not known is neither 0 nor much: the size of “All the same”", () => {
        expect(wvWtRadius(-1, 5000)).to.equal(wvCvRadius(0, { size: "same", top: 1 }));
        expect(wvCvRadius(-1, { size: "total", top: 5000 })).to.equal(4);
        expect(wvWtRadius(-1, 5000)).to.be.above(wvWtRadius(0, 5000));
    });
    it("a size of the menu: chosen by hand, kept in the setting; no view opens with it, so none asks OpenAlex by itself", () => {
        const c = wvCvSet(wvCvView("missing"), "size", "total");
        expect(c).to.deep.equal({ view: "", size: "total", dist: "ways", pos: "linked" });
        expect(wvCvRead(wvCvWrite(c))).to.deep.equal(c);
        for (const v of ["matters", "time", "missing", "worked"] as const) expect(wvCvView(v).size).to.not.equal("total");
    });
    it("the day it was read, short: its year only when it is not this one", () => {
        expect(wvWtDay("2026-12-26", "2026-12-28", "en-US")).to.equal("Dec 26");
        expect(wvWtDay("2026-12-26", "2026-12-28", "fr-FR")).to.equal("26 déc.");
        expect(wvWtDay("2025-12-26", "2026-01-03", "en-US")).to.equal("Dec 26, 2025");
        expect(wvWtDay("x", "2026-01-03", "en-US")).to.equal("x");
    });
    it("a publisher's link on a printed reference gives its DOI, escaped or not; another address none", () => {
        const l = ["https://doi.org/10.1017%2Fjfm.2014.1", "http://dx.doi.org/10.1103/PhysRevLett.94.184505", "https://doi.org/10.1002/(SICI)1097%3C1::AID-X%3E3.0.CO;2-T", "https://doi.org/10.1000/caf%C3%A9", "https://doi.org/10", "https://scholar.google.com/x?doi=10.1017/jfm.1"].map(wvWtLinkDoi);
        expect(l.slice(0, 2)).to.deep.equal(["10.1017/jfm.2014.1", "10.1103/physrevlett.94.184505"]);
        expect(l[2]).to.match(/^10\.1002\/\(sici\)1097<1::aid-x>/);
        expect(l[3]).to.match(/^10\.1000\/caf/);
        expect(l.slice(4)).to.deep.equal(["", ""]);
    });
});
