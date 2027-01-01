// The figure shown in the preview of a link to it: which one, and how large (modules/preview-figure.ts).
import { wvPrevHlLate } from "../../src/modules/preview-highlight";
import { assert } from "chai";
import { wvPfEquationAt, wvPfFind, wvPfNamed, wvPfRoom, wvPfZoom } from "../../src/modules/preview-figure";
import { wvPlPlaceClear, wvPlRectFor } from "../../src/lib/preview-live";
import type { WvDocObject, WvDocObjects } from "../../src/lib/doc-objects";

const o = (kind: "figure" | "table", num: string, page: number, pic = true): WvDocObject => ({
    kind, num, label: num, title: "", caption: "", page, rect: [0, 0, 1, 1], pic: pic ? { page, rect: [0, 1, 1, 2] } : null, path: "0", body: [], refs: [],
});
const paper: WvDocObjects = { figures: [o("figure", "1", 2), o("figure", "2", 4), o("figure", "S:1", 9), o("figure", "3", 6, false)], tables: [o("table", "II", 5)], equations: [] };

describe("the figure in a link's preview", () => {
    it("a wide popup stands under or over the words, its arrow at them", () => {
        // The words end at the left of a view 1000 wide: centred, 800 px would cross its side.
        const at = (r: number[], w: number, h: number) => { const p = wvPlPlaceClear(r, w, h, 1000, 700, false), z = wvPlRectFor(p, r, 1000, 700); return [p.side, z[0], p.arrow, p.h]; };
        assert.deepEqual(at([100, 200, 200, 220], 800, 100), ["bottom", 410, -260, 100]);
        assert.deepEqual(at([900, 200, 960, 220], 800, 100), ["bottom", 590, 340, 100]);
        assert.deepEqual(at([0, 200, 20, 220], 400, 100), ["bottom", 210, -184, 100], "never off its corner");
        assert.deepEqual(at([450, 200, 550, 220], 800, 100), ["bottom", 500, 0, 100], "fits as it is");
        assert.deepEqual(at([100, 300, 200, 320], 800, 400), ["bottom", 410, -260, 360], "no room over nor under: as high as the room");
    });
    it("the room round it stops at the page's header and at the next line", () => {
        const all: [number, number, number, number] = [50, 100, 400, 300];
        assert.deepEqual(wvPfRoom(all, 6, []), [6, 6]);
        assert.deepEqual(wvPfRoom(all, 6, [[60, 305.7, 10, 200], [60, 80, 10, 390]]).map((n) => Math.round(n * 10) / 10), [3, 6]);
        assert.deepEqual(wvPfRoom(all, 6, [[60, 90, 10, 390], [60, 200, 10, 390], [500, 301, 10, 560]]).map((n) => Math.round(n * 10) / 10), [6, 1.5]);
        assert.deepEqual(wvPfRoom(all, 6, [[60, 298, 10, 200]]), [0, 6], "its letters reach into the figure");
    });
    it("an equation by the place of its mention, not far from where the link leads", () => {
        const eq = (num: string, page: number, boxes: number[][]) => ({ kind: "equation", num, label: "(" + num + ")", title: "", caption: "", page, rect: [0, 0, 1, 1], pic: { page, rect: [0, 0, 1, 1] }, refs: [{ boxes }] }) as unknown as WvDocObject;
        const objs: WvDocObjects = { figures: [], tables: [], equations: [eq("2.1", 3, [[4, 204, 134, 270, 142]]), eq("2.4", 4, [[4, 204, 134, 270, 142], [4, 270, 134, 339, 142]])] };
        assert.equal(wvPfEquationAt(objs, 4, [[320, 134, 340, 142]], 4), objs.equations[1]);
        assert.equal(wvPfEquationAt(objs, 4, [[204, 134, 270, 142]], 3), objs.equations[0], "the one that ends there");
        assert.isNull(wvPfEquationAt(objs, 4, [[320, 134, 340, 142]], 9), "leads elsewhere");
        assert.isNull(wvPfEquationAt(objs, 4, [[320, 160, 340, 168]], 4), "another line");
    });
    it("the one the link's words name, of its own series and kind", () => {
        assert.equal(wvPfFind(paper, { kind: "figure", n: "2" }, 4, true), paper.figures[1]);
        assert.equal(wvPfFind(paper, { kind: "figure", n: "1", series: "S" }, 9, true), paper.figures[2]);
        assert.equal(wvPfFind(paper, { kind: "table", n: "ii" }, 5, true), paper.tables[0]);
        assert.isNull(wvPfFind(paper, { kind: "table", n: "2" }, 4, true));
        assert.isNull(wvPfFind(paper, { kind: "figure", n: "3" }, 6, true), "no picture");
    });
    it("an appendix's number with a point or none; a part with a caption of its own, else the whole figure", () => {
        const app: WvDocObjects = { figures: [o("figure", "A.1", 8), o("figure", "3a", 5), o("figure", "3b", 5), o("figure", "4", 6)], tables: [o("table", "B2", 9)], equations: [] };
        assert.equal(wvPfFind(app, { kind: "figure", n: "A.1" }, 8, true), app.figures[0]);
        assert.equal(wvPfFind(app, { kind: "figure", n: "A1" }, 8, true), app.figures[0]);
        assert.equal(wvPfFind(app, { kind: "table", n: "B.2" }, 9, true), app.tables[0]);
        assert.equal(wvPfFind(app, { kind: "figure", n: "3", part: "b" }, 5, true), app.figures[2]);
        assert.isNull(wvPfFind(app, { kind: "figure", n: "3" }, 5, true), "which, the words do not say");
        assert.equal(wvPfFind(app, { kind: "figure", n: "4", part: "b" }, 6, true), app.figures[3]);
    });
    it("none far from where the PDF's own link leads; Zotero's matched link may be wrong", () => {
        assert.equal(wvPfFind(paper, { kind: "figure", n: "2" }, 3, true), paper.figures[1], "the page before");
        assert.isNull(wvPfFind(paper, { kind: "figure", n: "2" }, 12, true));
        assert.equal(wvPfFind(paper, { kind: "figure", n: "2" }, 12, false), paper.figures[1]);
    });
    it("the same number in each chapter: the nearest", () => {
        const book: WvDocObjects = { figures: [o("figure", "1", 3), o("figure", "1", 40)], tables: [], equations: [] };
        assert.equal(wvPfFind(book, { kind: "figure", n: "1" }, 39, false), book.figures[1]);
        assert.equal(wvPfFind(book, { kind: "figure", n: "1" }, 4, false), book.figures[0]);
        const lost: WvDocObjects = { figures: [], tables: [o("table", "1", 3), o("table", "1", 40, false)], equations: [] };
        assert.isNull(wvPfFind(lost, { kind: "table", n: "1" }, 40, false), "the right one has no picture: not another chapter's");
    });
    it("what the words name: of a list in the link itself the first, else its own number", () => {
        const n = (before: string, inside: string) => { const r = wvPfNamed(before, inside); return r && [r.kind[0], r.series, r.n + (r.part ? "/" + r.part : "")].filter(Boolean).join(" "); };
        for (const [b, i, want] of [
            ["as in ", "Figs. 2–4", "f 2"], ["", "Figs. 2 and 3", "f 2"], ["Figs. 2 and ", "3", "f 3"], ["", "Fig. 1(b)–1(d)", "f 1"], ["see ", "Fig. 3(b)", "f 3/b"], ["", "Fig. 3a", "f 3/a"], ["(Fig. ", "3a)", "f 3/a"], ["Fig. ", "3", "f 3"],
            ["", "Table II", "t II"], ["Tables I and ", "II", "t II"], ["", "Tables I–III", "t I"], ["", "Tables 1 and 2", "t 1"],
            ["", "Figure 2.3", "f 2.3"], ["", "Fig. A1", "f A1"], ["Figure ", "2.3(b)", "f 2.3/b"], ["Figure ", "A.1", "f A.1"], ["Table ", "B-2", "t B-2"], ["Supplementary ", "Fig. 1", "f S 1"],
            ["", "Section 2.3", null], ["", "Eq. (3)", null], ["shown by ", "12", null], ["Table ", "of contents", null],
        ] as const) assert.equal(n(b, i), want, b + "[" + i + "]");
    });
    it("as large as Zotero's preview, less to fit, its caption still readable", () => {
        assert.equal(wvPfZoom(250, 200, 1.8, [1200, 600]), 1.8);
        assert.equal(wvPfZoom(250, 400, 1.8, [1200, 600]), 1.5);
        assert.equal(wvPfZoom(250, 700, 1.8, [1200, 350]), 1, "scrolls");
        assert.equal(wvPfZoom(500, 300, 0.6, [1200, 600]), 1, "a page shown small");
        assert.equal(wvPfZoom(500, 300, 1.8, [250, 600]), 0.5, "never wider than the room");
    });
});

describe("preview-highlight: a preview that comes after the page has moved", () => {
    it("dropped once its link stands elsewhere (a click while Zotero drew it); an unmoved one, a card, one without a picture are shown", () => {
        const popup = { type: "internal-link", image: "data:", rect: [100, 200, 140, 212], position: { pageIndex: 3, rects: [[1, 2, 3, 4]] } };
        const at = (x: number, y: number) => ({ getClientRect: () => [x, y, x + 40, y + 12] });
        assert.isFalse(wvPrevHlLate(at(100, 200), popup));
        assert.isFalse(wvPrevHlLate(at(101, 199), popup), "a rounding");
        assert.isTrue(wvPrevHlLate(at(100, -971), popup));
        assert.isTrue(wvPrevHlLate(at(60, 200), popup), "sideways");
        assert.isFalse(wvPrevHlLate(at(100, -971), { ...popup, type: "citation" }));
        assert.isFalse(wvPrevHlLate(at(100, -971), { ...popup, image: undefined }));
        assert.isFalse(wvPrevHlLate({}, popup));
    });
});
