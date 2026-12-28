// Node-tier unit test for src/lib/pdf-outline-map.ts: Weavero's flat outline
// turned into the tree and the destinations of a PDF outline (issue #71, K2).
import { expect } from "chai";
import { wvPdfOutline, wvPdfRotation, wvPdfShownTopLeft, wvPdfTitle } from "../../src/lib/pdf-outline-map";
import type { WvOutlineEntry, WvPdfOutlineNode, WvPdfPage } from "../../src/lib/pdf-outline-map";

const A4: WvPdfPage = { view: [0, 0, 595, 842], rotate: 0 };
const e = (title: string, indentLevel: number, pageIndex = 0, rect = [72, 700, 200, 714]): WvOutlineEntry =>
    ({ title, indentLevel, position: { pageIndex, rects: [rect] } });
/** The tree as nested arrays of titles: ["A", ["A1", "A2"], "B"]. */
type Shape = Array<string | Shape>;
const shape = (items: WvPdfOutlineNode[]): Shape =>
    items.flatMap((n): Shape => n.items.length ? [n.title, shape(n.items)] : [n.title]);
const kinds = (entries: WvOutlineEntry[], pages = [A4]) => wvPdfOutline(entries, pages).fixes.map((f) => f.kind);

describe("pdf-outline-map: the tree", () => {
    it("turns levels into children, in order", () => {
        const o = wvPdfOutline([e("A", 0), e("A1", 1), e("A1a", 2), e("A2", 1), e("B", 0)], [A4]);
        expect(shape(o.items)).to.deep.equal(["A", ["A1", ["A1a"], "A2"], "B"]);
        expect(o.fixes).to.deep.equal([]);
        expect(o.count).to.equal(5);
    });
    it("lowers a skipped level and says so; equal stored levels stay siblings", () => {
        const o = wvPdfOutline([e("A", 0), e("x", 2), e("y", 2), e("z", 1), e("B", 0)], [A4]);
        expect(shape(o.items)).to.deep.equal(["A", ["x", "y", "z"], "B"]);
        expect(o.fixes).to.deep.equal([
            { kind: "level", index: 1, from: 2, to: 1 }, { kind: "level", index: 2, from: 2, to: 1 }]);
    });
    it("starts at the top level whatever the first entry says", () => {
        const o = wvPdfOutline([e("a", 3), e("b", 1), e("c", 0)], [A4]);
        expect(shape(o.items)).to.deep.equal(["a", "b", "c"]);
        expect(o.fixes.map((f) => f.index)).to.deep.equal([0, 1]);
    });
    it("reads a missing or senseless level as the top one", () => {
        const o = wvPdfOutline([{ ...e("a", 0), indentLevel: null }, e("b", -4), e("c", NaN)], [A4]);
        expect(shape(o.items)).to.deep.equal(["a", "b", "c"]);
    });
    it("holds a list of 5000 entries and a branch of 3000 levels", () => {
        const deep = Array.from({ length: 3000 }, (_, i) => e("d" + i, i));
        const flat = Array.from({ length: 5000 }, (_, i) => e("f" + i, 0));
        expect(wvPdfOutline(deep, [A4]).items).to.have.length(1);
        expect(wvPdfOutline(flat, [A4]).items).to.have.length(5000);
    });
    it("gives an empty tree for an empty outline", () => {
        expect(wvPdfOutline([], [A4])).to.deep.equal({ items: [], count: 0, fixes: [] });
    });
});

describe("pdf-outline-map: places", () => {
    const destOn = (rotate: number, position: WvOutlineEntry["position"], view = [0, 0, 600, 800]) =>
        wvPdfOutline([{ title: "t", indentLevel: 0, position }], [{ view, rotate }]);
    const rects = [[100, 200, 300, 220]];

    it("uses the corner of the box that is at the top left as the page is shown", () => {
        const at = (r: number) => { const d = destOn(r, { pageIndex: 0, rects }).items[0].dest; return d && [d.left, d.top]; };
        expect(at(0)).to.deep.equal([100, 220]);
        expect(at(90)).to.deep.equal([100, 200]);
        expect(at(180)).to.deep.equal([300, 200]);
        expect(at(270)).to.deep.equal([300, 220]);
    });
    it("agrees with a turned page worked out independently (the page's matrix)", () => {
        // Shown coordinates (x right, y down) of a user-space point, from the
        // rotation matrices of pdf.js PageViewport for a 600 x 800 page.
        const shown: Record<number, (x: number, y: number) => [number, number]> = {
            0: (x, y) => [x, 800 - y], 90: (x, y) => [y, x], 180: (x, y) => [600 - x, y], 270: (x, y) => [800 - y, 600 - x] };
        for (const r of [0, 90, 180, 270]) {
            const corners = [[100, 200], [100, 220], [300, 200], [300, 220]].map(([x, y]) => shown[r](x, y));
            const [x, y] = wvPdfShownTopLeft(rects[0], r);
            expect(shown[r](x, y), "rotation " + r)
                .to.deep.equal([Math.min(...corners.map((c) => c[0])), Math.min(...corners.map((c) => c[1]))]);
        }
    });
    it("reads any rotation a file may hold", () => {
        expect([0, 90, -90, 450, 360, 180, NaN].map(wvPdfRotation)).to.deep.equal([0, 90, 270, 90, 0, 180, 0]);
    });
    it("puts a page anchor at the edge of the VISIBLE page, not of the sheet", () => {
        const crop = [50, 60, 550, 760];
        const top = destOn(0, { pageIndex: 0, rects: [[0, 0, 0, 0]], anchor: "top" }, crop);
        expect(top.items[0].dest).to.deep.equal({ pageIndex: 0, left: 50, top: 760 });
        expect(top.fixes).to.deep.equal([]);   // the placeholder rect is not a place
        const bottom = destOn(0, { pageIndex: 0, rects: [[0, 0, 0, 0]], anchor: "bottom" }, crop);
        expect(bottom.items[0].dest).to.deep.equal({ pageIndex: 0, left: 50, top: 235 });   // 60 + 700 / 4
        expect(destOn(90, { pageIndex: 0, anchor: "bottom" }).items[0].dest).to.deep.equal({ pageIndex: 0, left: 450, top: 0 });
    });
    it("raises a pin to the top of its line, towards the top as shown", () => {
        const pin = { pageIndex: 0, rects: [[100, 200, 100, 200]], anchor: "point" };
        const at = (r: number) => { const d = destOn(r, pin).items[0].dest; return d && [d.left, d.top]; };
        expect([0, 90, 180, 270].map(at)).to.deep.equal([[100, 208], [92, 200], [100, 192], [108, 200]]);
    });
    it("keeps the point of an outline the PDF already had", () => {
        expect(destOn(0, { pageIndex: 0, rects: [[72, 665.972, 72, 665.972]] }).items[0].dest)
            .to.deep.equal({ pageIndex: 0, left: 72, top: 665.97 });
    });
    it("brings a point outside the visible page back to its edge, and says so", () => {
        const o = destOn(0, { pageIndex: 0, rects: [[10, 780, 90, 795]] }, [50, 60, 550, 760]);
        expect(o.items[0].dest).to.deep.equal({ pageIndex: 0, left: 50, top: 760 });
        expect(o.fixes).to.deep.equal([{ kind: "position", index: 0, from: "10,795", to: "50,760" }]);
    });
    it("prefers the place the entry was settled on", () => {
        const o = wvPdfOutline([{ title: "t", position: { pageIndex: 0, rects }, resolvedPosition: { pageIndex: 1, rects } }], [A4, A4]);
        expect(o.items[0].dest).to.deep.equal({ pageIndex: 1, left: 100, top: 220 });
    });
    it("sends a page outside the document to the top of the nearest one, and says so", () => {
        const o = wvPdfOutline([e("past", 0, 9), e("before", 0, -1), e("half", 0, 0.5)], [A4, A4]);
        expect(o.items.map((n) => n.dest)).to.deep.equal([
            { pageIndex: 1, left: 0, top: 842 }, { pageIndex: 0, left: 0, top: 842 }, { pageIndex: 0, left: 0, top: 842 }]);
        expect(o.fixes.map((f) => [f.kind, f.from, f.to])).to.deep.equal([["page", 9, 1], ["page", -1, 0], ["page", 0.5, 0]]);
    });
    it("goes to the top of the page when only the page is known, or the box is unreadable", () => {
        expect(destOn(0, { pageIndex: 0 }).items[0].dest).to.deep.equal({ pageIndex: 0, left: 0, top: 800 });
        expect(destOn(0, { pageIndex: 0, rects: [[1, NaN, 2, 3], []] }).items[0].dest).to.deep.equal({ pageIndex: 0, left: 0, top: 800 });
    });
    it("writes no destination for a document with no page", () => {
        expect(wvPdfOutline([e("a", 0)], []).items[0].dest).to.equal(null);
    });
    it("says so when a box is off the page to the side or a little above it; the bottom of a page turned by 270", () => {
        const fixes = (rect: number[]) => destOn(0, { pageIndex: 0, rects: [rect] }).fixes;
        expect(fixes([-30, 700, 90, 714])).to.deep.equal([{ kind: "position", index: 0, from: "-30,714", to: "0,714" }]);
        expect(fixes([72, 791, 200, 805])).to.deep.equal([{ kind: "position", index: 0, from: "72,805", to: "72,800" }]);
        expect(destOn(270, { pageIndex: 0, anchor: "bottom" }).items[0].dest).to.deep.equal({ pageIndex: 0, left: 150, top: 800 });   // 600 - 0.75 x 600
        expect(destOn(0, { pageIndex: 0, rects: [null as unknown as number[]] }).items[0].dest).to.deep.equal({ pageIndex: 0, left: 0, top: 800 });
        expect(wvPdfOutline([{ title: "part" }, { title: "bad", url: "javascript:alert(1)" }], [A4]).fixes).to.deep.equal([
            { kind: "no-place", index: 0, from: null, to: null }, { kind: "url", index: 1, from: "javascript:alert(1)", to: null }]);
    });
});

describe("pdf-outline-map: titles and links", () => {
    it("keeps every script as it is", () => {
        for (const t of ["Écoulement à surface libre", "气泡夹带", "تأثير القطرة", "Κύματα", "𝑅𝑒 ≫ 1", "👩‍🔬 lab", "e\u0301"]) {
            expect(wvPdfTitle(t)).to.equal(t);
            expect(kinds([e(t, 0)])).to.deep.equal([]);
        }
    });
    it("puts a title on one line and drops control characters, and says so", () => {
        const o = wvPdfOutline([e("2 Drop\n  impact\u0000", 0)], [A4]);
        expect(o.items[0].title).to.equal("2 Drop impact");
        expect(o.fixes.map((f) => f.kind)).to.deep.equal(["title"]);
    });
    it("replaces half a surrogate pair, which no PDF string can hold", () => {
        expect(wvPdfTitle("a\ud83d")).to.equal("a\ufffd");
    });
    it("names an empty entry instead of dropping it with its children", () => {
        const o = wvPdfOutline([e(" ", 0), e("child", 1)], [A4], { untitled: "Sans titre" });
        expect(shape(o.items)).to.deep.equal(["Sans titre", ["child"]]);
        expect(o.fixes.map((f) => f.kind)).to.deep.equal(["untitled"]);
    });
    it("keeps a web link, refuses a script, and keeps an entry with no place", () => {
        const o = wvPdfOutline([
            { title: "web", url: "https://example.org/a" }, { title: "bad", url: "javascript:alert(1)" }, { title: "part" }], [A4]);
        expect(o.items.map((n) => n.url)).to.deep.equal(["https://example.org/a", null, null]);
        expect(o.fixes.map((f) => [f.index, f.kind])).to.deep.equal([[1, "url"], [2, "no-place"]]);
    });
});
