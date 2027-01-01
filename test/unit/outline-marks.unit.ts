// Node-tier unit tests for the pure parts of src/modules/outline-marks.ts (the marks beside the figures in the page).
import { expect } from "chai";
import { wvOlvDrawnWith, wvOlvDarkPage, wvOlvGiven, wvOlvJoined, wvOlvLinked, wvOlvMarkAt, wvOlvMentionAt, wvOlvNumberLine, wvOlvRegions, wvOlvWords } from "../../src/modules/outline-marks";
import { WV_OBJ_PAGE } from "../../src/modules/constants";
import type { WvDocObject } from "../../src/lib/doc-objects";

const obj = (label: string, boxes: number[][][]) => ({ label, refs: boxes.map((b) => ({ boxes: b })) }) as unknown as WvDocObject;

describe("outline-marks", () => {
    it("a jump to a mention lights its words, not their line; a place without words, its box", () => {
        const line: [number, number, number, number] = [50, 498, 500, 512];
        expect(wvOlvWords({ page: 3, rect: line, boxes: [[3, 100, 500, 130, 510], [3, 133, 500, 150, 510]] })).to.deep.equal([[100, 500, 150, 510]]);
        expect(wvOlvWords({ page: 3, rect: line, boxes: [[3, 470, 500, 500, 510], [3, 50, 486, 60, 496]] })).to.deep.equal([[470, 500, 500, 510], [50, 486, 60, 496]]);
        expect(wvOlvWords({ page: 3, rect: line, boxes: [[3, 470, 60, 500, 70], [4, 50, 700, 60, 710]] })).to.deep.equal([[470, 60, 500, 70]]);
        expect(wvOlvWords({ page: 3, rect: line, boxes: [] })).to.deep.equal([[50, 498, 500, 512]]);
        expect(wvOlvWords({ page: 3, rect: line })).to.deep.equal([[50, 498, 500, 512]]);
    });
    it("an equation's words get their own colour on a dark page, the others none", () => {
        expect(["#6a2fb5", "#b5305f", "#33691e"].map((c) => wvOlvGiven(c, true))).to.deep.equal(["#4a3ac6", "#b5305f", "#33691e"]);
        expect(wvOlvGiven("#6a2fb5", false)).to.equal("#6a2fb5");
    });
    it("each kind's words have a colour the reader takes: 4.5:1 or more on white", () => {
        const light = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
        for (const [kind, [c]] of Object.entries(WV_OBJ_PAGE)) expect(1.05 / (light(c) + 0.05), kind).to.be.at.least(4.5);
        expect(wvOlvRegions([{ kind: "section", refs: [{ boxes: [[2, 100, 50, 150, 60]] }] } as unknown as WvDocObject]).get(2)).to.deep.equal([{ rect: [99.5, 49, 150.5, 61], color: "#ad4a00" }]);
    });
    it("a section's words on Zotero's light pages: 4.5:1 or more on each, and told from a figure's", () => {
        const lin = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
        const light = (c: string) => lin(c).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0), section = WV_OBJ_PAGE.section[0];
        for (const [page, c] of [["white", "#ffffff"], ["Sepia", "#f4ecd8"], ["Snow", "#eceff4"]]) expect((light(c) + 0.05) / (light(section) + 0.05), page).to.be.at.least(4.5);
        // CIEDE2000, checked on two pairs of its published test table.
        const lab = (c: string): number[] => {
            const [r, g, b] = lin(c), f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (t * 24389 / 27 + 16) / 116);
            const x = f((0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047), y = f(0.2126729 * r + 0.7151522 * g + 0.072175 * b), z = f((0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883);
            return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
        };
        const apart = ([L1, a1, b1]: number[], [L2, a2, b2]: number[]): number => {
            const rad = Math.PI / 180, p7 = (v: number) => Math.sqrt(v ** 7 / (v ** 7 + 25 ** 7)), g = 1.5 - 0.5 * p7((Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2);
            const c1 = Math.hypot(a1 * g, b1), c2 = Math.hypot(a2 * g, b2), h1 = (Math.atan2(b1, a1 * g) / rad + 360) % 360, h2 = (Math.atan2(b2, a2 * g) / rad + 360) % 360;
            const dh = ((h2 - h1 + 540) % 360) - 180, h = h1 + dh / 2, L = (L1 + L2) / 2, c = (c1 + c2) / 2, cos = (k: number, o: number) => Math.cos((k * h + o) * rad);
            const t = 1 - 0.17 * cos(1, -30) + 0.24 * cos(2, 0) + 0.32 * cos(3, 6) - 0.2 * cos(4, -63), far = (L - 50) ** 2;
            const l = (L2 - L1) / (1 + 0.015 * far / Math.sqrt(20 + far)), k = (c2 - c1) / (1 + 0.045 * c), s = 2 * Math.sqrt(c1 * c2) * Math.sin(dh / 2 * rad) / (1 + 0.015 * c * t);
            return Math.sqrt(l * l + k * k + s * s - Math.sin(60 * Math.exp(-(((((h + 360) % 360) - 275) / 25) ** 2)) * rad) * 2 * p7(c) * k * s);
        };
        expect(apart([50, 2.6772, -79.7751], [50, 0, -82.7485])).to.be.closeTo(2.0425, 0.0001);
        expect(apart([50, 2.5, 0], [73, 25, -18])).to.be.closeTo(27.1492, 0.0001);
        expect(apart(lab(section), lab(WV_OBJ_PAGE.figure[0])), "from a figure's").to.be.at.least(25);
    });
    it("the mention pressed: by its own words, on its page", () => {
        const a = obj("Figure 1", [[[0, 100, 500, 140, 510]], [[2, 100, 500, 140, 510], [2, 50, 488, 60, 498]]]), b = obj("Figure 2", [[[0, 150, 500, 190, 510]]]);
        expect(wvOlvMentionAt([a, b], 0, 120, 505)).to.deep.equal({ o: a, n: 0 });
        expect(wvOlvMentionAt([a, b], 2, 55, 490)).to.deep.equal({ o: a, n: 1 });
        expect(wvOlvMentionAt([a, b], 0, 170, 505)).to.deep.equal({ o: b, n: 0 });
        expect(wvOlvMentionAt([a, b], 1, 120, 505)).to.equal(null);
        expect(wvOlvMentionAt([a, b], 0, 145, 505)).to.equal(null);
    });
    it("a link on the words of several goes to the one its end is at; between two as near, none", () => {
        const words = [[0, 100, 500, 160, 510]];
        const eq = (num: string, top: number, page = 3) => ({ num, kind: "equation", page, rect: [60, top - 20, 500, top], pic: null, refs: [{ boxes: words }] }) as unknown as WvDocObject;
        const a = eq("2.2", 600), b = eq("2.3", 560), c = eq("2.4", 700, 4), end = (y: number, pageIndex = 3) => ({ pageIndex, rects: [[60, y, 60, y]] });
        const go = (y: number, page?: number, objs = [a, b, c]) => wvOlvLinked(objs, 0, 150, 505, end(y, page));
        expect([go(572), go(560), go(612), go(600)].map((o) => o && o.num)).to.deep.equal(["2.3", "2.3", "2.2", "2.2"]);
        expect(go(580)).to.equal(null);
        expect(go(100, 4)).to.equal(c);
        expect(go(100, 7)).to.equal(null);
        expect(wvOlvLinked([a, b], 0, 150, 505, { pageIndex: 3 })).to.equal(null);
        expect(wvOlvLinked([a, b], 0, 300, 505, end(600))).to.equal(null);
        // By the picture's top or the caption's, whichever is nearer.
        const f = (num: string, top: number) => ({ num, kind: "figure", page: 3, rect: [60, top - 220, 500, top - 200], pic: { page: 3, rect: [60, top - 195, 500, top] }, refs: [{ boxes: words }] }) as unknown as WvDocObject;
        const two = f("3", 750), three = f("4", 400);
        expect([750, 548, 402, 199].map((y) => go(y, 3, [two, three])?.num)).to.deep.equal(["3", "3", "4", "4"]);
    });
    it("a dark page by its background; none is white", () => {
        expect(["#1e1e1e", "#2E3440", "#F4ECD8", "#ffffff", "", null, undefined, "null"].map(wvOlvDarkPage)).to.deep.equal([true, true, false, false, false, false, false, false]);
    });
    it("the mark: before a caption's first line, after an equation's number, never off the page", () => {
        expect(wvOlvMarkAt("figure", [72, 100, 300, 140], 600)).to.deep.equal([63.5, 106]);
        expect(wvOlvMarkAt("table", [72, 100, 300, 110], 600)).to.deep.equal([63.5, 105]);
        expect(wvOlvMarkAt("figure", [3, 100, 300, 110], 600)).to.deep.equal([5.5, 105]);
        expect(wvOlvMarkAt("section", [72, 100, 300, 114], 600), "a heading").to.deep.equal([63.5, 107]);
        expect(wvOlvMarkAt("equation", [200, 100, 530, 120], 600)).to.deep.equal([538.5, 110]);
        expect(wvOlvMarkAt("equation", [200, 100, 598, 120], 600)).to.deep.equal([594.5, 110]);
    });
    it("the words of a mention: one box on a line, two over a line's end", () => {
        expect(wvOlvJoined([[0, 100, 50, 115, 60], [0, 118, 50, 124, 60]])).to.deep.equal([[0, 100, 50, 124, 60]]);
        expect(wvOlvJoined([[0, 280, 50, 300, 60], [0, 50, 38, 56, 48]])).to.have.length(2);
        expect(wvOlvJoined([[0, 100, 50, 115, 60], [1, 118, 50, 124, 60]])).to.have.length(2);
    });
    it("an equation's number: beside it, or under its last sign", () => {
        const box = [60, 40, 454, 80];
        expect(wvOlvNumberLine(box, [[62, 60, 10, 300], [430, 58, 10, 452], [100, 20, 10, 450]])).to.deep.equal({ base: 58, size: 10 });
        expect(wvOlvNumberLine(box, [[62, 70, 10, 300], [440, 70, 10, 453], [425, 48, 10, 447]])).to.deep.equal({ base: 48, size: 10 });
        expect(wvOlvNumberLine(box, [])).to.equal(null);
    });
    it("the places the reader colours: by page, one box for the words on a line, the colour of the kind", () => {
        const f = { ...obj("Fig. 1", [[[0, 100, 50, 115, 60], [0, 118, 50, 124, 60]], [[2, 10, 50, 40, 60]]]), kind: "figure" }, t = { ...obj("Table 1", [[[0, 200, 50, 230, 60]]]), kind: "table" };
        const got = wvOlvRegions([f, t] as unknown as WvDocObject[]);
        expect([...got.keys()]).to.deep.equal([0, 2]);
        expect((got.get(0) || []).map((g) => g.rect)).to.deep.equal([[99.5, 49, 124.5, 61], [199.5, 49, 230.5, 61]]);
        expect((got.get(0) || []).map((g) => g.color)).to.deep.equal(["#b5305f", "#33691e"]);
        const e = { ...obj("(2.1)", [[[0, 100, 50, 124, 60]]]), kind: "equation" };
        expect((wvOlvRegions([e] as unknown as WvDocObject[]).get(0) || []).map((g) => g.color)).to.deep.equal(["#6a2fb5"]);
    });
});

describe("outline-marks: when the letters could not be coloured", () => {
    const ours = [{ rect: [1, 2, 3, 4] }, { rect: [5, 6, 7, 8] }], cites = [{ rect: [9, 9, 10, 10] }, { rect: [11, 9, 12, 10] }, { rect: [13, 9, 14, 10] }];
    it("nothing is said before the page was drawn with these places, however many others it has", () => {
        expect(wvOlvDrawnWith(cites, ours)).to.equal(false);
        expect(wvOlvDrawnWith([...cites, ours[0]], ours)).to.equal(false);
        expect(wvOlvDrawnWith([...ours, ...cites], ours)).to.equal(true);
    });
});
