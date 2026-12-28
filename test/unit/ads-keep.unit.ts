// How long NASA ADS's answers are kept on the disk (src/lib/ads-keep.ts): 30 days, 7 for one with nothing to give, and 0, the
// one-line change that takes them all off. The papers are made up.
import { expect } from "chai";
import { WV_AD_KEEP_DAYS } from "../../src/lib/ads";
import { wvAkDoc, wvAkFresh, wvAkListFresh, wvAkListsDoc, wvAkListsRead, wvAkRead, wvAkTidy } from "../../src/lib/ads-keep";
import type { WvCoWork } from "../../src/lib/cited-online";

const DAY = 86400000, NOW = Date.parse("2026-12-26T12:00:00Z"), DOI = "10.5555/wv.star";
const W = (n: number): WvCoWork => ({ id: "ads:2020Made..." + n, doi: "", title: "A made up paper about stars " + n, year: "2020", authors: ["Mette Thoranel"], pub: "Invented Letters" });
const A = (ago: number, cited: number, works: WvCoWork[] = []) => ({ at: NOW - ago * DAY, day: "2026-12-01", cited, works });
const read = (a: ReturnType<typeof A>, days?: number) => wvAkRead(JSON.parse(JSON.stringify(wvAkDoc(DOI, a))), DOI, NOW, days);

describe("lib/ads-keep -- how long NASA ADS's answers stay on the disk", () => {
    it("30 days: a list, and a count that adds nothing", () => {
        expect(WV_AD_KEEP_DAYS).to.equal(30);
        for (const a of [A(29.9, 5, [W(1), W(2)]), A(29.9, 5)]) expect(read(a)).to.deep.equal(a);
        for (const a of [A(30, 5, [W(1)]), A(30, 5)]) expect(read(a)).to.equal(null);
    });
    it("7 days: a paper nothing cites, and one ADS does not have", () => {
        for (const cited of [0, -1]) {
            expect(read(A(6.9, cited)), String(cited)).to.deep.equal(A(6.9, cited));
            expect(read(A(7, cited)), String(cited)).to.equal(null);
        }
    });
    it("0 days: nothing is used, however new, and every file is to go", () => {
        for (const a of [A(0, 5, [W(1)]), A(0, 0)]) expect(read(a, 0)).to.equal(null);
        expect(wvAkFresh(NOW, false, NOW, 0)).to.equal(false);
        expect(wvAkListFresh({ day: "2026-12-26", refs: ["ads:a"] }, NOW, 0)).to.equal(false);
        expect(wvAkTidy([{ name: "a", size: 1, at: NOW }, { name: "b", size: 1, at: NOW - DAY }], NOW, 0)).to.have.members(["a", "b"]);
    });
    it("a shorter time than 7 holds for both", () => {
        expect(wvAkFresh(NOW - 2 * DAY, true, NOW, 1)).to.equal(false);
        expect(wvAkFresh(NOW - DAY / 2, true, NOW, 1)).to.equal(true);
    });
    it("another paper's file, one of the future, and what is no answer are not used", () => {
        const doc = wvAkDoc(DOI, A(1, 5, [W(1)])) as Record<string, unknown>;
        expect(wvAkRead(doc, "10.5555/wv.other", NOW)).to.equal(null);
        expect(read(A(-2, 5))).to.equal(null);
        for (const bad of [null, {}, [], { ...doc, v: 2 }, { ...doc, works: [{ id: "W12", title: "x" }] }, { ...doc, works: [null] }, { ...doc, day: "" }]) expect(wvAkRead(bad, DOI, NOW)).to.equal(null);
    });
    it("reference lists: 30 and 7 days, and only those whose works are all named", () => {
        const w = W(1), all = { papers: new Map([["a", { day: "2026-12-01", refs: [w.id] }], ["none", { day: "2026-12-20", refs: [] }], ["part", { day: "2026-12-26", refs: [w.id, "ads:unknown"] }]]), works: new Map([[w.id, w]]) };
        const at = (day: string, days?: number) => Array.from(wvAkListsRead(JSON.parse(JSON.stringify(wvAkListsDoc(all))), Date.parse(day), days).papers.keys());
        expect(at("2026-12-26")).to.have.members(["a", "none"]);
        expect(at("2026-12-27")).to.deep.equal(["a"]);
        expect(at("2026-12-31")).to.deep.equal([]);
        expect(at("2026-12-26", 0)).to.deep.equal([]);
    });
    it("the folder: files past 30 days are to go, the others stay", () => {
        expect(wvAkTidy([{ name: "new", size: 1, at: NOW - 29 * DAY }, { name: "old", size: 1, at: NOW - 30 * DAY }], NOW)).to.deep.equal(["old"]);
    });
});
