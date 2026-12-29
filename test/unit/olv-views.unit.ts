// Node-tier unit tests for src/lib/olv-views.ts (the Outline tab's list of sections, figures, tables
// and equations: its filter tiles, its order, its columns and its keys) -- plain Node via
// `npm run test:unit`, no Zotero.
import { expect } from "chai";
import { wvOlvAside, wvOlvCaption, wvOlvCols, wvOlvKept, wvOlvLines, wvOlvMerge, wvOlvModesParse, wvOlvModesText, wvOlvNear, wvOlvOutlineBack, wvOlvParse, wvOlvPlaces, wvOlvRuns, wvOlvShareOf, wvOlvShown, wvOlvSize, wvOlvSizesOn, wvOlvSnip, wvOlvStep, wvOlvText, wvOlvToggle, wvOlvWheel, wvOlvWhole } from "../../src/lib/olv-views";
import type { WvOlvMode, WvOlvView } from "../../src/lib/olv-views";
import type { WvDocObject, WvDoKind, WvDoRect } from "../../src/lib/doc-objects";

/** What a paper has, as the panel says it (outline-objects.ts hasOf): Sections always. */
const only = (...kinds: WvOlvView[]) => (v: WvOlvView) => v === "section" || kinds.includes(v);
const ALL = only("figure", "table", "equation");
/** The views shown and the tiles' state, for a kept value. */
const show = (kept: string, has = ALL) => { const s = wvOlvShown(wvOlvParse(kept), has); return s.views.join() + " | " + wvOlvText(s.pick); };
/** Clicks in turn, "-kind" an Alt+click. */
const click = (kept: string, tiles: string[], has = ALL) => wvOlvText(tiles.reduce((p, t) => wvOlvToggle(p, t.replace("-", "") as WvOlvView, t.startsWith("-"), has), wvOlvParse(kept)));

describe("olv-views: the filter tiles", () => {
    it("a kept value, an old one too; what is none is Sections", () => {
        for (const v of ["section", "figure", "table", "equation", "section,figure", "-table", "-section,equation", "all"]) expect(wvOlvText(wvOlvParse(v)), v).to.equal(v);
        for (const v of ["", "nonsense", "-", undefined, null, 3]) expect(wvOlvText(wvOlvParse(v)), String(v)).to.equal("section");
    });
    it("a click adds and takes away a kind, none on is everything", () => {
        expect(click("section", ["figure"])).to.equal("section,figure");
        expect(click("section", ["figure", "section"])).to.equal("figure");
        expect(click("section", ["section"])).to.equal("all");
        expect(show("all")).to.equal("section,figure,table,equation | all");
        expect(click("all", ["table"])).to.equal("table");
    });
    it("Alt+click hides and shows the others; the other gesture clears the first", () => {
        expect(click("section", ["-equation"])).to.equal("-equation");
        expect(show("-equation")).to.equal("section,figure,table | -equation");
        expect(click("-equation", ["-table"])).to.equal("-table,equation");
        expect(click("-equation", ["-equation"])).to.equal("all");
        expect(click("-table,equation", ["figure"])).to.equal("figure");
    });
    it("a kind the paper lacks is passed over, not forgotten", () => {
        const has = only("figure");
        expect(show("equation", has)).to.equal("section | section");
        expect(show("figure,equation", has)).to.equal("figure | figure");
        expect(show("-table", has)).to.equal("section,figure | all");
        expect(click("figure,equation", ["section"], has)).to.equal("section,figure,equation");
        // Sections is what the tiles show there: a click on Figures adds them to it.
        expect(click("equation", ["figure"], has)).to.equal("section,figure");
        // The last tile in sight switched off is everything, not the greyed one alone.
        expect(click("figure,equation", ["figure"], has)).to.equal("all");
    });
    it("every kind hidden: nothing shown; a paper with an outline alone always shows it", () => {
        expect(show("-section,figure,table,equation")).to.equal(" | -section,figure,table,equation");
        for (const v of ["all", "figure", "-section", "-section,figure,table,equation"]) expect(show(v, only()).split(" ")[0], v).to.equal("section");
        expect(show("-section", only())).to.equal("section | section");
    });
    it("Sections shown for want of the kinds picked: said, so that a click there changes no other paper", () => {
        const fell = (kept: string, has = ALL) => wvOlvShown(wvOlvParse(kept), has).fell;
        expect([fell("figure", only("table")), fell("-section", only()), fell("figure", only())]).to.deep.equal([true, true, true]);
        expect([fell("section"), fell("figure"), fell("figure,equation", only("figure")), fell("-section,figure,table,equation"), fell("all", only()), fell("-table", only())]).to.deep.equal([false, false, false, false, false, false]);
        // From what the tiles show.
        expect(click("-section", ["section"], only())).to.equal("all");
        expect(click("figure", ["table"], only("table"))).to.equal("section,table");
    });
});

describe("olv-views: text and graphical", () => {
    const read = (v: unknown) => wvOlvModesText(wvOlvModesParse(v));
    it("a new user: text shows Sections, graphical Figures", () => {
        for (const v of [undefined, null, "", "section", "nonsense", 3]) expect(read(v), String(v)).to.equal("text|section|figure");
    });
    it("a value kept by an earlier build: the outline, or the pictures with its tiles", () => {
        expect(["figure", "section,figure", "-table", "all", "-section,equation"].map(read)).to.deep.equal(
            ["graph|section|figure", "graph|section|section,figure", "graph|section|-table", "graph|section|all", "graph|section|-section,equation"]);
    });
    it("each mode keeps its own tiles; what cannot be read of one leaves the other", () => {
        for (const v of ["text|section,figure|-equation", "graph|all|table", "text|-section|section"]) expect(read(v), v).to.equal(v);
        expect(read("graph|?|?")).to.equal("graph|section|figure");
        expect(read("what|table|all")).to.equal("text|table|all");
        expect(read("graph|table")).to.equal("graph|table|figure");
    });
    it("graphical without the kind chosen: what else has a picture; with nothing, Sections; what the user hid stays hidden", () => {
        const graph = (kept: string, has: (v: WvOlvView) => boolean) => { const s = wvOlvShown(wvOlvParse(kept), has, "graph"); return s.views.join() + " " + s.fell; };
        expect(graph("figure", only("table", "equation"))).to.equal("table,equation true");
        expect(graph("figure", only("figure", "table"))).to.equal("figure false");
        expect(graph("figure", only())).to.equal("section true");
        expect(graph("section,figure", only("table"))).to.equal("section false");
        expect(graph("-section,table", only("table"))).to.equal(" false");
        // A click starts from the tiles as they show.
        expect(wvOlvText(wvOlvToggle(wvOlvParse("figure"), "table", false, only("table", "equation"), "graph"))).to.equal("equation");
    });
    it("what is kept for new documents: the mode always; not the tiles of a mode that stood in for a kind the paper lacks", () => {
        const was = "graph|section|figure", now = { mode: "graph" as const, graph: wvOlvParse("section,equation") };
        const kept = (change: Parameters<typeof wvOlvKept>[1], ...apart: WvOlvMode[]) => wvOlvModesText(wvOlvKept(wvOlvModesParse(was), change, (m) => apart.includes(m)));
        expect(kept(now)).to.equal("graph|section|section,equation");
        expect(kept(now, "graph")).to.equal(was);
        expect(kept({ mode: "text" }, "graph")).to.equal("text|section|figure");
        expect(kept({ mode: "text", text: wvOlvParse("all") }, "graph")).to.equal("text|all|figure");
    });
    it("what stands for an entry in the other list: itself, a section's first figure, a figure's section", () => {
        expect(wvOlvNear([0, 3, 5], 3, true)).to.equal(1);
        expect(wvOlvNear([1, 4, 6], 3, true)).to.equal(1);
        expect(wvOlvNear([0, 3, 5], 4, false)).to.equal(1);
        expect(wvOlvNear([1, 4], 5, true)).to.equal(1);
        expect(wvOlvNear([3, 5], 2, false)).to.equal(0);
        // The lines of a folded section stand in another order than the document's.
        expect(wvOlvNear([0, 4, 2, 7], 3, false)).to.equal(2);
        expect(wvOlvNear([], 3, true)).to.equal(-1);
    });
    it("what the user puts in the outline: text, with the lines that were there, or Sections alone", () => {
        const back = (v: string, has = ALL) => wvOlvModesText(wvOlvOutlineBack(wvOlvModesParse(v), has));
        expect(back("graph|section|figure")).to.equal("text|section|figure");
        expect(back("graph|section,figure|all")).to.equal("text|section,figure|all");
        expect(back("text|all|figure")).to.equal("text|all|figure");
        expect(back("text|figure,table|figure")).to.equal("text|section|figure");
        expect(back("text|-section|figure")).to.equal("text|section|figure");
        // Sections stand there for want of figures.
        expect(back("text|figure|figure", only())).to.equal("text|figure|figure");
    });
});

const obj = (kind: WvDoKind, num: string, page: number, rect: WvDoRect): WvDocObject => ({ kind, num, label: num, title: "", caption: "", page, rect, pic: null, path: "0", body: [], refs: [] });

describe("olv-views: the list", () => {
    it("several kinds in the document's order: one column, two columns, what spans both", () => {
        const f = [obj("figure", "F1", 0, [50, 500, 550, 600]), obj("figure", "F2", 1, [320, 600, 550, 700])], e = [obj("equation", "E1", 0, [50, 650, 550, 670]), obj("equation", "E2", 0, [50, 100, 550, 120])];
        expect(wvOlvMerge([f, [], e], () => null).map((o) => o.num).join()).to.equal("E1,F1,E2,F2");
        const two = [obj("figure", "wide", 0, [50, 600, 550, 700]), obj("figure", "right", 0, [320, 450, 550, 550])];
        const eq = [obj("equation", "left", 0, [50, 100, 280, 120]), obj("equation", "right2", 0, [320, 200, 550, 220])];
        expect(wvOlvMerge([two, eq], () => 300).map((o) => o.num).join()).to.equal("wide,left,right,right2");
        // Between the text of the two columns above it and below it.
        const mid = [obj("figure", "mid", 0, [50, 300, 550, 400])], around = [obj("equation", "a", 0, [50, 600, 280, 620]), obj("equation", "b", 0, [320, 600, 550, 620]), obj("equation", "c", 0, [50, 100, 280, 120])];
        expect(wvOlvMerge([mid, around], () => 300).map((o) => o.num).join()).to.equal("a,b,mid,c");
    });
    it("one kind keeps its own order", () => {
        const l = [obj("figure", "2", 1, [0, 0, 9, 9]), obj("figure", "1", 0, [0, 0, 9, 9])];
        expect(wvOlvMerge([l, []], () => null)).to.deep.equal(l);
    });
    const lines = (...a: Parameters<typeof wvOlvLines>) => wvOlvLines(...a).map((x) => x.what[0] + x.i + (x.dim ? "~" : "")).join(" ");
    it("light headings: of the sections that hold something, once in a row", () => {
        expect(lines([-1, 0, 0, 3], null)).to.equal("i0 h0 i1 i2 h3 i3");
    });
    it("sections as rows: all of them, each with what is under it", () => {
        const s = [0, 0, 1, 0].map((level) => ({ level, hit: true }));
        expect(lines([-1, 2, 2], s)).to.equal("i0 s0 s1 s2 i1 i2 s3");
        expect(lines([], s)).to.equal("s0 s1 s2 s3");
    });
    it("a search: the sections it finds, those that hold what it finds, and what they stand in", () => {
        const s = [[0, false], [1, false], [2, true], [0, false], [0, false], [1, false]].map(([level, hit]) => ({ level: level as number, hit: hit as boolean }));
        expect(lines([4], s)).to.equal("s0~ s1~ s2 s4 i0");
    });
    it("a search: a section found deeper down does not keep one that does not hold it", () => {
        const s = [[0, false], [1, false], [0, false], [1, false], [1, true]].map(([level, hit]) => ({ level: level as number, hit: hit as boolean }));
        expect(lines([], s)).to.equal("s2~ s4");
    });
    it("runs: how many stand side by side", () => {
        const T = true, F = false;
        expect(wvOlvRuns([F, T, T, F, T, F, F, T, T, T])).to.deep.equal([0, 2, 2, 0, 1, 0, 0, 3, 3, 3]);
        expect(wvOlvRuns([])).to.deep.equal([]);
    });
    it("columns: one in a narrow pane, then about 300 px each", () => {
        expect([180, 240, 439, 440, 700, 899, 900, 960, 1200, 2400].map((w) => wvOlvCols(w))).to.deep.equal([1, 1, 1, 2, 2, 2, 3, 3, 4, 4]);
    });
});

describe("olv-views: the size of the pictures", () => {
    it("a kept size, else the usual one; the sizes on from it, nearest first", () => {
        expect([150, "150", 0, 90, undefined, "x"].map(wvOlvSize)).to.deep.equal([150, 150, 100, 100, 100, 100]);
        expect(wvOlvSizesOn(100, true)).to.deep.equal([125, 150, 200, 250, 300]);
        expect(wvOlvSizesOn(100, false)).to.deep.equal([80, 65, 50]);
        expect(wvOlvSizesOn(300, true)).to.deep.equal([]);
    });
    it("a notch is a step, up is larger; a touchpad's px add up, a turn starts anew", () => {
        expect(wvOlvWheel({ deltaMode: 1, deltaY: -3 }, 0)).to.deep.equal({ way: 1, left: 0 });
        expect(wvOlvWheel({ deltaMode: 1, deltaY: 3 }, 0)).to.deep.equal({ way: -1, left: 0 });
        expect(wvOlvWheel({ deltaMode: 0, deltaY: -30 }, 0)).to.deep.equal({ way: 0, left: -30 });
        expect(wvOlvWheel({ deltaMode: 0, deltaY: -15 }, -30)).to.deep.equal({ way: 1, left: 0 });
        expect(wvOlvWheel({ deltaMode: 0, deltaY: 5 }, -30)).to.deep.equal({ way: 0, left: 5 });
    });
    it("larger pictures never have more columns; every number of columns divides the twelve of the grid", () => {
        for (let w = 200; w < 2600; w += 37) {
            const cols = [50, 65, 80, 100, 125, 150, 200, 250, 300].map((s) => wvOlvCols(w, s));
            expect(cols, String(w)).to.deep.equal(cols.slice().sort((a, b) => b - a));
            for (const c of cols) for (let run = 0; run < 9; run++) expect(12 % wvOlvShareOf(c, run), c + " " + run).to.equal(0);
        }
        expect([wvOlvCols(770), wvOlvCols(770, 200), wvOlvCols(770, 50)]).to.deep.equal([2, 1, 4]);
    });
});

describe("olv-views: where the page goes for a figure", () => {
    it("a jump goes sideways only to what is out of sight", () => {
        expect(wvOlvAside(100, 200, 0, 800)).to.equal(0);
        expect(wvOlvAside(900, 1000, 0, 800)).to.equal(550);
        expect(wvOlvAside(100, 200, 500, 800)).to.equal(0);
        expect(wvOlvAside(600, 1600, 0, 800)).to.equal(592);
        expect(wvOlvAside(900, 1000, 300, 800)).to.equal(300);
    });
    it("a quarter down; further as shows the whole; its top at the view's when it is taller", () => {
        expect(wvOlvWhole(5000, 5300, 1000)).to.equal(4750);
        expect(wvOlvWhole(5000, 5900, 1000)).to.equal(4908);
        expect(wvOlvWhole(5000, 5984, 1000)).to.equal(4992);
        expect(wvOlvWhole(5000, 5985, 1000)).to.equal(4992);
        expect(wvOlvWhole(5000, 7000, 1000)).to.equal(4992);
        expect(wvOlvWhole(100, 300, 1000)).to.equal(0);
    });
});

describe("olv-views: words", () => {
    it("the caption runs on after its label, which is not said again", () => {
        expect(wvOlvCaption({ kind: "figure", title: "(a) One.", caption: "Figure 1. (a) One. (b) Two." })).to.equal("(a) One. (b) Two.");
        expect(wvOlvCaption({ kind: "table", title: "Early phase", caption: "TABLE 1 | Early phase" })).to.equal("Early phase");
        expect(wvOlvCaption({ kind: "figure", title: "Aufbau", caption: "words without a label" })).to.equal("Aufbau");
        expect(wvOlvCaption({ kind: "equation", title: "", caption: "a = b (2.1)" })).to.equal("");
    });
    it("a mention that comes late in its sentence is brought near its start, at a word", () => {
        const cut = (t: string, w: string) => { const a = t.indexOf(w), s = wvOlvSnip(t, [a, a + w.length]); return s.before + "[" + s.hit + "]" + s.after; };
        expect(cut("As figure 3 shows, it spreads.", "figure 3")).to.equal("As [figure 3] shows, it spreads.");
        expect(cut("The first instants of the impact on a soft solid are those of figure 3 of this paper.", "figure 3")).to.equal("…on a soft solid are those of [figure 3] of this paper.");
        expect(cut("在软固体上的液滴撞击的最初瞬间与时间的平方根成正比这一点可以从软固体上的液滴撞击的图3看出", "图3")).to.match(/^….{36}\[图3\]看出$/u);
    });
});

describe("olv-views: the arrow keys", () => {
    // s0 across; 1 2 3 on one line, 4 5 on the next; 6 across.
    const at = (c: number, top: number) => ({ left: c * 100, right: c * 100 + 90, top });
    const wide = (top: number) => ({ left: 0, right: 290, top });
    const boxes = [wide(0), at(0, 20), at(1, 20), at(2, 20), at(0, 120), at(1, 120), wide(300)];
    const go = (i: number, k: string, rtl = false) => wvOlvStep(boxes, i, ("Arrow" + k) as "ArrowUp", rtl);
    it("up and down by visual row", () => {
        expect([0, 1, 2, 3, 4, 6].map((i) => go(i, "Down"))).to.deep.equal([1, 4, 5, 5, 6, -1]);
        expect([6, 5, 4, 3, 0].map((i) => go(i, "Up"))).to.deep.equal([4, 2, 1, 0, -1]);
    });
    it("left and right along it, and no further", () => {
        expect([1, 2, 3].map((i) => go(i, "Right"))).to.deep.equal([2, 3, -1]);
        expect([1, 2, 3, 0].map((i) => go(i, "Left"))).to.deep.equal([-1, 1, 2, -1]);
    });
    it("right to left: a row across goes down to the one at the right", () => {
        const three = [wide(0), at(2, 20), at(1, 20), at(0, 20)];
        expect(wvOlvStep(three, 0, "ArrowDown", true)).to.equal(1);
        expect(wvOlvStep(three, 1, "ArrowLeft", true)).to.equal(2);
    });
});

describe("olv-views: the mentions as places", () => {
    it("the page's label, the mention's own boxes, the sentence in three", () => {
        const boxes = [[7, 60, 100, 90, 110], [7, 50, 88, 58, 98]];
        const refs = [{ page: 7, rect: [50, 100, 300, 110] as WvDoRect, text: "As figure 1 shows.", at: [3, 11] as [number, number], boxes, spans: [] }];
        expect(wvOlvPlaces(refs, (p) => "S" + p)).to.deep.equal([{ page: 7, label: "S7", rects: boxes, pre: "As ", cite: "figure 1", post: " shows." }]);
    });
});
