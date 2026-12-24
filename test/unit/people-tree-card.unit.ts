// Node-tier unit tests for a family tree card's lines and height (src/lib/people-tree-card.ts) and for the rows they give
// the tree (src/lib/people-tree.ts) -- plain Node via `npm run test:unit`. The drawn cards: test/people-lineage.spec.js.
import { expect } from "chai";
import { wvLtCardPlan, wvLtCardRoom, wvLtCutTo, wvLtRowStarts, type WvLtCardIn } from "../../src/lib/people-tree-card";
import { wvLtDedupe, wvLtLayout, wvLtSuggestLayout, wvLtYearAbove, type WvLtEdge } from "../../src/lib/people-tree";

// 7 px a letter of the name, 6 of the rest.
const M = (t: string, kind: string) => t.length * (kind === "name" ? 7 : 6);
const card = (o: Partial<WvLtCardIn>) => wvLtCardPlan({ name: "Ostrander, W.", inst: "", year: "", w: 220, act: 24, foot: 0, ...o }, M);

describe("lib/people-tree-card -- wvLtCardPlan()", () => {
    it("a name alone: the initials' height and the padding", () => {
        expect(card({})).to.deep.equal({ name: ["Ostrander, W."], cut: false, one: false, year: "", meta: 0, text: 15, h: 28 + 16, act: 24 });
    });
    it("the institution and the PhD year on one line when they fit, else one each", () => {
        const one = card({ inst: "Fictional ETH", year: "PhD 1995" });
        expect([one.one, one.meta, one.h]).to.deep.equal([true, 1, 16 + 15 + 1 + 14]);
        const two = card({ inst: "Imaginary Institute of Flows", year: "PhD 1995" });
        expect([two.one, two.meta, two.h]).to.deep.equal([false, 2, 16 + 15 + 1 + 28]);
        expect([card({ year: "PhD 1995" }).meta, card({ inst: "Fictional ETH" }).meta]).to.deep.equal([1, 1]);
    });
    it("a long name goes on to a second line, under the action; the lines joined are the name", () => {
        // First line: 220 - 54 = 166, less 2 and the action's 24: 140 px, 20 letters.
        const p = card({ name: "Vasquez-Thorne, Imelda" });
        expect(p.name).to.deep.equal(["Vasquez-Thorne, ", "Imelda"]);
        expect([p.cut, p.h]).to.deep.equal([false, 16 + 30]);
        expect(card({ name: "Vasquez-Thorne, Imelda", act: 0 }).name, "no action: one line").to.have.lengthOf(1);
        expect(card({ name: "Vasquez-Thorne, Imelda", inst: "Imaginary Institute of Flows", year: "PhD 1995" }).h).to.equal(16 + 30 + 1 + 28);
    });
    it("a first word longer than the line breaks at its hyphen; without one it is cut; so is a name longer than two lines", () => {
        expect(card({ name: "Featherstonehaugh-Cholmondeley, A" }).name).to.deep.equal(["Featherstonehaugh-", "Cholmondeley, A"]);
        const w = card({ name: "Wolfeschlegelsteinhausen, A" });
        expect([w.name, w.cut]).to.deep.equal([["Wolfeschlegelsteinhausen, ", "A"], true]);
        const l = card({ name: "Vasquez-Thorne, Imelda Maria Consolacion" });
        expect([l.name.length, l.cut, l.name.join("")]).to.deep.equal([2, true, "Vasquez-Thorne, Imelda Maria Consolacion"]);
    });
    it("a line under the text (the Suggested links) counts", () => {
        expect(card({ act: 0, foot: 24 }).h).to.equal(16 + 15 + 24);
    });
    it("cut to a width: whole when it fits, else as many letters as fit and an ellipsis", () => {
        expect(wvLtCutTo("Imaginary Institute", 200, "meta", M)).to.equal("Imaginary Institute");
        expect(wvLtCutTo("Imaginary Institute", 66, "meta", M)).to.equal("Imaginary…");
        expect(wvLtCardRoom(220)).to.equal(166);
    });
});

describe("lib/people-tree-card -- wvLtRowStarts()", () => {
    it("names alone stand in the middle of the initials; beside a fuller card every text starts at the top", () => {
        const name = card({}), full = card({ inst: "Fictional ETH", year: "PhD 1995" }), two = card({ name: "Vasquez-Thorne, Imelda" });
        expect(Array.from(wvLtRowStarts([{ row: 0, plan: name }, { row: 1, plan: name }, { row: 1, plan: full }, { row: 2, plan: name }, { row: 2, plan: name }, { row: 3, plan: two }])))
            .to.deep.equal([[0, 6.5], [1, 0], [2, 6.5], [3, 0]]);
    });
});

describe("lib/people-tree -- wvLtYearAbove(): the line above a card says the end of its PhD", () => {
    const E = (mentor: string, trainee: string, o: Partial<WvLtEdge>): WvLtEdge => ({ mentor, trainee, type: "phd", src: "people", ...o });
    const edges = [E("G", "A", { years: "1960" }), E("A", "F", { years: "1986–1990" }), E("B", "F", { type: "postdoc", years: "1991" }), E("F", "S", { years: "2005-06-30" }),
        E("F", "T", {}), E("F", "U", { co: true, years: "2008" }), E("F", "V", { type: "postdoc", years: "2010" }), E("F", "V", { years: "2007" })];
    const of = (es: WvLtEdge[], up: number) => wvLtLayout({ mentorsOf: (k) => es.filter((e) => e.trainee === k), traineesOf: (k) => es.filter((e) => e.mentor === k) }, "F", { up, down: 2, w: 220, gx: 18, gy: 48, h: 0 });
    const says = (k: string, y: string) => wvLtYearAbove(of(edges, 3).edges, k, y);
    it("a year, a range's end, a date's year; a PhD beside a postdoc", () => {
        expect([says("A", "1960"), says("F", "1990"), says("S", "2005"), says("V", "2007")]).to.deep.equal([true, true, true, true]);
    });
    it("not another year, a range's start, a postdoc's, a co-advisor's, a line without a date, a card without a year, the top of the tree", () => {
        expect([says("A", "1961"), says("F", "1986"), says("F", "1991"), says("V", "2010"), says("U", "2008"), says("T", "2006"), says("T", ""), says("G", "1930")]).to.deep.equal(Array(8).fill(false));
    });
    it("nor a line that goes up: its mentor stands lower in the tree", () => {
        // One generation up: A's own mentor S stands where the other direction met them, under F.
        const lay = of([...edges, E("S", "A", { years: "1999" })], 1), up = lay.edges.find((e) => e.mentor === "S" && e.trainee === "A")!;
        expect([up.y1 > up.y2, wvLtYearAbove(lay.edges, "A", "1999")]).to.deep.equal([true, false]);
    });
});

describe("lib/people-tree -- wvLtDedupe(): a co-advisor", () => {
    const E = (mentor: string, o: Partial<WvLtEdge>): WvLtEdge => ({ mentor, trainee: "F", type: "phd", src: "people", ...o });
    const says = (es: WvLtEdge[]) => wvLtDedupe(es, "mentor").map((e) => [e.mentor, e.type, !!e.co, e.years || ""]);
    it("the same person's PhD link in the Academic Family Tree is that link", () => {
        expect(says([E("A", { co: true }), E("A", { src: "aft", years: "2008" })])).to.deep.equal([["A", "phd", false, "2008"]]);
    });
    // safe140 (review140 area 2, minor, 2026-12-22): the postdoc was taken for the same link, and went.
    it("a postdoc with the co-advisor is another link, in either order", () => {
        const co = E("A", { co: true, years: "2008" }), post = E("A", { type: "postdoc", years: "2009–2011" });
        expect(says([co, post])).to.deep.equal([["A", "phd", true, "2008"], ["A", "postdoc", false, "2009–2011"]]);
        expect(says([post, co])).to.deep.equal([["A", "postdoc", false, "2009–2011"], ["A", "phd", true, "2008"]]);
    });
});

describe("lib/people-tree -- a generation as high as its fullest card", () => {
    const E = (mentor: string, trainee: string): WvLtEdge => ({ mentor, trainee, type: "phd", src: "people" });
    const edges = [E("G", "A"), E("A", "F"), E("B", "F"), E("F", "S"), E("F", "T")];
    const graph = { mentorsOf: (k: string) => edges.filter((e) => e.trainee === k), traineesOf: (k: string) => edges.filter((e) => e.mentor === k) };
    const H: Record<string, number> = { G: 44, A: 46, B: 75, F: 60, S: 44, T: 44 };
    const lay = wvLtLayout(graph, "F", { up: 3, down: 2, w: 220, gx: 18, gy: 48, h: (k) => H[k] });
    const at = (k: string) => lay.nodes.find((n) => n.key === k)!;
    it("the rows follow each other, one gap apart", () => {
        expect(["G", "A", "B", "F", "S", "T"].map((k) => [at(k).y, at(k).h])).to.deep.equal([[-75 - 48 - 48 - 44, 44], [-75 - 48, 75], [-75 - 48, 75], [0, 60], [108, 44], [108, 44]]);
        expect([lay.minY, lay.maxY]).to.deep.equal([-215, 152]);
    });
    it("a line leaves its mentor's bottom, crosses in the middle of the gap", () => {
        const e = lay.edges.find((x) => x.mentor === "A" && x.trainee === "F")!;
        expect([e.y1, e.ym, e.y2]).to.deep.equal([-48, -24, 0]);
    });
    it("one height for every card: rows evenly apart, as before", () => {
        const l = wvLtLayout(graph, "F", { up: 3, down: 2, w: 220, gx: 18, gy: 64, h: 96 });
        for (const n of l.nodes) expect(n.y).to.equal(n.gen * 160 + 0);
    });
    it("the Suggested links picture: each row its own height, at the width the cards get", () => {
        const seen = new Set<number>();
        const p = wvLtSuggestLayout("F", [{ key: "A", band: "up" }, { key: "B", band: "up" }, { key: "S", band: "down" }],
            { width: 900, w: 240, minW: 168, gx: 18, gy: 48, rail: 16, maxCols: 4, label: 18, h: (k, w) => { seen.add(w); return H[k]; } });
        expect(p.cards.map((c) => [c.key, c.y, c.h])).to.deep.equal([["A", 0, 75], ["B", 0, 75], ["F", 123, 60], ["S", 231, 44]]);
        expect(p.height).to.equal(275);
        expect(Array.from(seen)).to.deep.equal([240]);
    });
});
