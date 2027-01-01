// How the Library Overview's page shares its room (src/lib/libover-plan.ts): what the maintainer asked to compare, papers at the right and papers
// below, at his window and at the widths and heights around it. The heights are those of the page's sheet, looked at in a real Zotero.

import { expect } from "chai";
import { wvLoWidths, wvLoPlan, wvLoStop } from "../../src/lib/libover-plan";
import type { WvLoPlan, WvLoRoom } from "../../src/lib/libover-plan";

const ALL = ["au", "jo", "co", "tag"] as const;
/** A page `W` px wide in a window of `H`, 108 of them over and under it, as libover-view.ts measures it. */
function at(W: number, H: number, layout: WvLoRoom["layout"], o: Partial<WvLoRoom> = {}): WvLoPlan {
    const body = H - 108, part = layout === "right" ? 0.585 : layout === "left" ? 0.38 : 1, w = Math.round(W * part) - 20;
    return wvLoPlan({ layout, dense: false, w, up: layout === "left" ? W - Math.round(W * part) - 37 : w, h: body, body, drag: false, k: 1, row: 28, there: ALL, longest: 5000, third: "co", kinds: true, small: true, ...o });
}
/** The whole papers in sight under the overview. */
const papers = (p: WvLoPlan, H: number): number => Math.floor((H - 108 - 1 - (p.over || 0) - 37) / 28);

describe("The room of the Library Overview", () => {
    it("papers below, 1909 x 965: four lists of 6 names in one row, 7 types, 12 whole papers", () => {
        const p = at(1909, 965, "above");
        expect([p.cols, p.rows, p.types, p.kinds, p.rank, p.charts, p.cited]).to.deep.equal([4, 6, 7, "beside", true, true, true]);
        expect(papers(p, 965)).to.be.at.least(12);
        expect(p.wide, "as wide as the list under it").to.equal(Math.floor((1889 - 72) / 4));
    });
    it("papers at the right, 1909 x 965: 9 names in each of four lists, two by two, 7 types", () => {
        const p = at(1909, 965, "right");
        expect([p.cols, p.rows, p.types, p.kinds, p.wide, p.over, p.rank, p.charts]).to.deep.equal([2, 9, 7, "beside", 300, null, true, true]);
    });
    it("below, one row of four from a page of 860 px on; more names on a taller window, 10 at most", () => {
        for (const W of [860, 950, 1500]) expect([at(W, 965, "above").cols, at(W, 965, "above", { dense: true }).cols], String(W)).to.deep.equal([4, 4]);
        expect(at(1909, 1040, "above").rows).to.equal(9);
        expect(at(1909, 1400, "above").rows).to.equal(10);
        expect(papers(at(1909, 1040, "above"), 1040)).to.be.at.least(12);
    });
    it("a low window: five types and five names, both places without a cut", () => {
        for (const layout of ["above", "right"] as const) expect([at(1500, 740, layout).types, at(1500, 740, layout).rows], layout).to.deep.equal([5, 5]);
        expect(papers(at(1500, 740, "above"), 740)).to.equal(7);
    });
    it("a narrow list gives up its places first, then the small charts and Cited Here", () => {
        const of = (w: number): boolean[] => { const p = at(0, 965, "right", { w: 2 * w + 24, up: 2 * w + 24 }); return [p.rank, p.charts, p.cited]; };
        expect([of(380), of(379), of(320), of(319)]).to.deep.equal([[true, true, true], [false, true, true], [false, true, true], [false, false, false]]);
    });
    it("without 720 px the item types are the first of the lists, with the years as high as there is room for; at the left too", () => {
        const r = at(950, 965, "right"), l = at(950, 965, "left");
        expect([r.kinds, r.cols, r.rows, r.types]).to.deep.equal(["first", 2, 6, 7]);
        expect(r.years).to.be.within(150, 215);
        expect([l.kinds, l.cols]).to.deep.equal(["first", 1]);
        expect([at(1909, 965, "left").kinds, at(1500, 965, "left").kinds, at(1500, 965, "left").rows]).to.deep.equal(["beside", "beside", 5]);
    });
    it("Compact: the years and the item types as in All in View; collections over tags in the third column", () => {
        for (const W of [1909, 950]) for (const layout of ["right", "above", "left"] as const) { const a = at(W, 965, layout), d = at(W, 965, layout, { dense: true }); expect([Math.abs(d.years - a.years) < 2 ? a.years : d.years, d.types, d.wide, d.kinds], layout + W).to.deep.equal([a.years, a.types, a.wide, a.kinds]); }
        const p = at(1909, 965, "right", { dense: true });
        expect([p.cols, p.stack, p.rank, p.cited]).to.deep.equal([3, true, false, false]);
        expect(p.half).to.be.at.least(5);
        expect(at(420, 965, "above", { dense: true, third: "tag" }).which, "one column: the two names of one list").to.deep.equal(["au", "jo", "tag"]);
    });
    it("the line moved by hand: as many names as its height has, the types give two rows before the names go", () => {
        const of = (h: number): number[] => { const p = at(1909, 965, "above", { h, drag: true }); return [p.over === null ? 0 : 1, p.types, p.rows]; };
        expect(of(650)).to.deep.equal([0, 7, 13]);
        expect(of(400)).to.deep.equal([0, 5, 5]);
        expect(of(200)).to.deep.equal([0, 5, 3]);
    });
    it("dragged up, the line stops where three names are whole, then under the years: no list is cut between", () => {
        const s = at(1909, 965, "above").stops!;
        expect([s, wvLoStop(500, s), wvLoStop(s[1], s), wvLoStop(330, s), wvLoStop(210, s), wvLoStop(120, s)]).to.deep.equal([[189, 344], 500, 344, 344, 189, 189]);
        const p = at(1909, 965, "above", { h: s[1], drag: true });
        expect([p.rows, p.types]).to.deep.equal([3, 5]);
        expect([at(1909, 965, "right").stops, at(800, 965, "above").stops, wvLoStop(70, null)]).to.deep.equal([null, null, 70]);
    });
    it("short lists take no more than they have; without item types the years have the width; larger words, the same page", () => {
        expect(at(1909, 965, "above", { longest: 3 }).rows).to.equal(3);
        expect([at(1909, 965, "right", { kinds: false }).kinds, at(1909, 965, "right", { there: ["au", "jo"] }).which]).to.deep.equal(["", ["au", "jo"]]);
        expect([at(1909, 1200, "above", { k: 1.3, row: 34 }).cols, at(1909, 1200, "above", { k: 1.3, row: 34 }).rows]).to.deep.equal([4, 7]);
    });
    it("a line over the years (the facts folded): the overview is higher by it, or has as much less; its stops move with it", () => {
        const a = at(1909, 965, "above"), b = at(1909, 965, "above", { top: 30, body: 965 - 108 + 30 });
        expect([b.rows, b.over, b.years, b.stops]).to.deep.equal([a.rows, a.over! + 30, a.years, [a.stops![0] + 30, a.stops![1] + 30]]);
        const r = at(1909, 965, "right"), s = at(1909, 965, "right", { top: 30, h: 965 - 108 + 30, body: 965 - 108 + 30 });
        expect([s.rows, s.over, s.years]).to.deep.equal([r.rows, null, r.years]);
    });
});

describe("Library Overview: the columns of the papers", () => {
    const cols = (set: Record<string, number> = {}): Parameters<typeof wvLoWidths>[0] => [{ k: "mark", width: 18, least: 18 }, { k: "title", flex: 4, least: 200 }, { k: "creator", flex: 1.4, least: 110 }, { k: "year", width: 56, least: 56 }, { k: "pub", flex: 1.8, least: 130 }].map((c) => ({ ...c, set: set[c.k] }));
    it("none is the user's: Zotero shares them out", () => { expect(wvLoWidths(cols(), 984)).to.deep.equal({}); });
    it("one the user has set is as wide in every table, the title has what is left", () => {
        for (const room of [984, 974, 1400]) expect(wvLoWidths(cols({ creator: 221, pub: 144 }), room)).to.deep.equal({ title: room - 18 - 221 - 56 - 144, creator: 221, pub: 144 });
        expect(wvLoWidths(cols({ creator: 221, pub: 144 }), 500).title, "never less than it needs").to.equal(200);
    });
    it("one without a width, shown since, has its share with the title", () => { expect(wvLoWidths(cols({ creator: 221 }), 984)).to.deep.equal({ title: 475, creator: 221, pub: 213 }); });
});
