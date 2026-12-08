// Node-tier unit tests for src/lib/outline-build.ts (Weavero's extracted
// outline) and the pure parts of the document layer (src/lib/doc-layer.ts,
// src/lib/doc-layer-pl.ts) -- plain Node via `npm run test:unit`, no Zotero.
// The in-Zotero outline-build*.spec.js keep the other documents of the test
// base and the panel; doc-layer.spec.js the worker and the files.
import { expect } from "chai";
import {
    wvOutlineBuild, wvOlNorm, wvOlFixOcr, wvOlNumbering, wvOlIsSectionWord, wvOlSameTree, wvOlCutGarble, wvOlFileLabel, wvOlIdLabel,
    wvOlCleanLabel, wvOlGoodBookmarks, wvOlPosFromPageRects, wvOlBlockText,
} from "../../src/lib/outline-build";
import type { WvOlNode, WvOlBlock, WvOlMeta } from "../../src/lib/outline-build";
import { wvDlFlatten, wvDlUnflatten, wvDlStale, wvDlChainFps, wvDlMetaSig, wvDlGone, WV_DL_FORMAT, WV_DL_V } from "../../src/lib/doc-layer";
import type { WvDlNow } from "../../src/lib/doc-layer";
import { wvDlLabelRepairs, wvDlPageLabels } from "../../src/lib/doc-layer-pl";

const flat = (tree: WvOlNode[]): Array<[string, number]> => { const o: Array<[string, number]> = []; const w = (l: WvOlNode[], d: number) => { for (const n of l || []) { o.push([n.title, d]); w(n.items, d + 1); } }; w(tree, 0); return o; };
const node = (title: string, items: WvOlNode[] = [], page: number | null = null): WvOlNode => ({ title, url: null, position: page == null ? null : { pageIndex: page, rects: [[1, 2, 3, 4]] }, href: null, items });

describe("lib/outline-build -- helpers", () => {
    it("wvOlNorm: lower case, accents off, letters and digits, single spaces; idempotent", () => {
        const rows: Array<[string, string]> = [["  Écoulement -- de  Stokes!", "ecoulement de stokes"], ["参考文献", "参考文献"], ["", ""]];
        for (const [s, want] of rows) {
            expect(wvOlNorm(s)).to.equal(want);
            expect(wvOlNorm(wvOlNorm(s))).to.equal(want);
        }
    });
    it("wvOlFixOcr: \"part\" / \"Fart\" before a Roman numeral reads Part", () => {
        expect(wvOlFixOcr("Fart III--Cryogens")).to.equal("Part III--Cryogens");
        expect(wvOlFixOcr("part ii. Theory")).to.equal("Part II. Theory");
        expect(wvOlFixOcr("Partial wetting")).to.equal("Partial wetting");
        expect(wvOlFixOcr("Fart 3")).to.equal("Fart 3");
    });
    const nums: Array<[string, string[]]> = [["2.1 Methods", ["2", "1"]], ["IV. Results", ["IV"]], ["A Appendix", ["A"]], ["3-2: x", ["3", "2"]],
        ["Introduction", []], ["Results 2", []], ["MCMLXX big", []]];
    for (const [t, want] of nums) it("wvOlNumbering(" + JSON.stringify(t) + ")", () => expect(wvOlNumbering(t)).to.deep.equal(want));
    it("wvOlIsSectionWord, numbering aside, in several languages", () => {
        expect(["Introduction", "5. Conclusions", "B. Results and discussion", "Références bibliographiques", "Zusammenfassung", "参考文献", "Список литературы"].map(wvOlIsSectionWord))
            .to.deep.equal([true, true, true, true, true, true, true]);
        expect(["Drop impact", "5. Experiments on drops", ""].map(wvOlIsSectionWord)).to.deep.equal([false, false, false]);
    });
    // The numbering wvOlIsSectionWord strips includes Roman numerals of several letters, as wvOlNumbering reads them.
    it("a Roman numeral of two letters or more before a section word (olroman)", () => {
        expect(["IV. Conclusions", "II Results and discussion"].map(wvOlIsSectionWord)).to.deep.equal([true, true]);
    });
    it("bookmark labels: file names and internal anchors (rule 19)", () => {
        expect([wvOlFileLabel("07.0_pp_28_63_Dimensions_dimensional_analysis"), wvOlFileLabel("_Cover"), wvOlFileLabel("A title"), wvOlFileLabel("")]).to.deep.equal([true, true, false, false]);
        expect(["s1", "s3B1", "f2", "datalink4", "temp:book:Section1", "abc"].map(wvOlIdLabel)).to.deep.equal([true, true, true, true, true, true]);
        expect(["Introduction", "Part 2 of it", "x_y", ""].map(wvOlIdLabel)).to.deep.equal([false, false, false, false]);
        expect(wvOlCleanLabel("07.0_pp_28_63_Dimensions_dimensional_analysis_and_similarity")).to.equal("Dimensions dimensional analysis and similarity");
        expect(wvOlCleanLabel("__Cover")).to.equal("Cover");
    });
    it("wvOlCutGarble: an OCR formula after three words goes; real words and formulas in parentheses stay", () => {
        expect(wvOlCutGarble("Heat transfer coefficient rrJ'cR 0• 1•2 x")).to.equal("Heat transfer coefficient");
        expect(wvOlCutGarble("Meaning of the (ω • ∇)u term")).to.equal("Meaning of the (ω • ∇)u term");
        expect(wvOlCutGarble("Drop impact on films")).to.equal("Drop impact on films");
        expect(wvOlCutGarble("Ab • c")).to.equal("Ab • c");
    });
    it("wvOlPosFromPageRects: the rects on the first valid page only", () => {
        expect(wvOlPosFromPageRects([[9, 1, 2, 3, 4], [1, 10, 20, 30, 40], [1, 11, 21, 31, 41], [2, 5, 5, 6, 6]], 5)).to.deep.equal({ pageIndex: 1, rects: [[10, 20, 30, 40], [11, 21, 31, 41]] });
        expect(wvOlPosFromPageRects([[0, 1, 2, "x", 4]], 5)).to.equal(null);
        expect(wvOlPosFromPageRects(null, 5)).to.equal(null);
    });
    it("wvOlBlockText joins a block's text nodes", () => {
        expect(wvOlBlockText({ content: [{ text: "Drop " }, { content: [{ text: " impact\n" }] }] })).to.equal("Drop impact");
    });
    it("wvOlSameTree: titles (spaces collapsed), nesting, places", () => {
        const a = [node("A  b", [node("c", [], 1)])];
        expect(wvOlSameTree(a, [node("A b", [node("c", [], 1)])])).to.equal(true);
        expect(wvOlSameTree(a, [node("A b", [node("c", [], 2)])])).to.equal(false);
        expect(wvOlSameTree(a, [node("A b"), node("c", [], 1)])).to.equal(false);
    });
    it("wvOlGoodBookmarks: usable, in page order, covering the document", () => {
        const bm = (title: string, page: number) => ({ title, source: "native", target: { position: { pageIndex: page } } });
        expect(wvOlGoodBookmarks([bm("Intro", 0), bm("Methods", 3), bm("Results", 6), bm("Refs", 9)], 10)).to.equal(true);
        expect(wvOlGoodBookmarks([bm("Intro", 0), bm("Methods", 1)], 10), "covers too little").to.equal(false);
        expect(wvOlGoodBookmarks([bm("Intro", 9), bm("Methods", 6), bm("Results", 3), bm("Refs", 0)], 10), "out of order").to.equal(false);
        expect(wvOlGoodBookmarks([bm("Same", 0), bm("Same", 9)], 10), "one label").to.equal(false);
        expect(wvOlGoodBookmarks([bm("s1", 0), bm("s2", 5), bm("Refs", 9)], 10), "anchors").to.equal(false);
        expect(wvOlGoodBookmarks([{ title: "x", source: "zotero" }], 10)).to.equal(false);
        expect(wvOlGoodBookmarks([], 10)).to.equal(false);
    });
});

describe("lib/outline-build -- wvOutlineBuild(): Baumeister & Simon 1973 (IH8CQQBV, from outline-build.spec.js)", () => {
    const PAGES = Array.from({ length: 8 }, () => ({ viewRect: [0, 0, 612, 792] }));
    const META: WvOlMeta = {
        title: "Leidenfrost Temperature—Its Correlation for Liquid Metals, Cryogens, Hydrocarbons, and Water",
        creators: [{ lastName: "Baumeister", firstName: "K. J." }, { lastName: "Simon", firstName: "F. F." }],
    };
    const H: Record<number, [string, number, number]> = {
        0: ["K. J. BAUMEISTER", 0, 700], 2: ["F. F. SIMON", 0, 700],
        7: ["Leidenfrost Temperature--Its Correlation for Lipid Metals, Cryogens, Hydrocarbons,", 0, 640],
        8: ["and Water", 0, 620], 10: ["Introduction", 0, 500], 11: ["L", 0, 480],
        27: ["part I--Surface Temperature Criteria", 1, 600], 83: ["Part II--Liquid Metals", 3, 650],
        98: ["Fart III--Cryogens", 3, 300], 113: ["Part IV--Correlation of the Isothermal Leidenfrost Temperature", 4, 700],
        160: ["Conclusions", 6, 600], 163: ["References", 6, 300],
    };
    const blocks = (): WvOlBlock[] => Array.from({ length: 170 }, (_, i) => {
        const h = H[i];
        return h ? { i, type: "heading", text: h[0], pageRects: [[h[1], 72, h[2], 400, h[2] + 12]] }
            : { i, type: "paragraph", text: "Body text " + i + " of the paper, long enough to be a paragraph.", pageRects: [[Math.min(7, Math.floor(i / 22)), 72, 300, 540, 340]] };
    });
    const CATALOG = [
        { title: "K. J. BAUMEISTER", ref: [0] },
        { title: "F. F. SIMON", ref: [2], children: [
            { title: "Leidenfrost Temperature--Its Correlation for Lipid Metals, Cryogens, Hydrocarbons,", ref: [7] },
            { title: "and Water", ref: [8], children: [{ title: "Introduction", ref: [10] }] },
        ] },
        { title: "Part II--Liquid Metals", ref: [83] },
        { title: "Fart III--Cryogens", ref: [98] },
        { title: "Part IV--Correlation of the Isothermal Leidenfrost Temperature", ref: [113], children: [{ title: "Conclusions", ref: [160] }] },
        { title: "References", ref: [163] },
    ];
    const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));

    it("no bylines, no title lines, Part I restored, Part III's OCR fixed, every section at the top level", () => {
        expect(flat(wvOutlineBuild(clone(CATALOG), blocks(), PAGES, META))).to.deep.equal([
            ["Introduction", 0], ["Part I--Surface Temperature Criteria", 0], ["Part II--Liquid Metals", 0], ["Part III--Cryogens", 0],
            ["Part IV--Correlation of the Isothermal Leidenfrost Temperature", 0], ["Conclusions", 0], ["References", 0],
        ]);
    });
    it("positions are Zotero's heading boxes, the restored entry's too", () => {
        const t = wvOutlineBuild(clone(CATALOG), blocks(), PAGES, META);
        expect((t.find((n) => n.title.startsWith("Part I--")) as WvOlNode).position).to.deep.equal({ pageIndex: 1, rects: [[72, 600, 400, 612]] });
        expect(t[0].position).to.deep.equal({ pageIndex: 0, rects: [[72, 500, 400, 512]] });
    });
    it("without the creators, the bylines stay", () => {
        expect(flat(wvOutlineBuild(clone(CATALOG), blocks(), PAGES, { title: META.title, creators: [] })).slice(0, 2)).to.deep.equal([["K. J. BAUMEISTER", 0], ["F. F. SIMON", 0]]);
    });
    it("the same input gives the same outline (no state kept between builds)", () => {
        const a = wvOutlineBuild(clone(CATALOG), blocks(), PAGES, META);
        const b = wvOutlineBuild(clone(CATALOG), blocks(), PAGES, META);
        expect(wvOlSameTree(a, b)).to.equal(true);
    });
    it("nothing in, nothing out", () => {
        expect(wvOutlineBuild([], [], PAGES, {})).to.deep.equal([]);
    });
});

describe("lib/doc-layer -- the outline flat and back", () => {
    it("flatten then unflatten is the same tree, extra fields and odd positions included", () => {
        const odd = { pageIndex: 2, rects: [[1, 1, 2, 2]], extra: 1 } as unknown as WvOlNode["position"];
        const tree: WvOlNode[] = [
            node("Intro", [], 0),
            { ...node("Part I", [node("1.1", [node("1.1.1", [], 3)], 2)], 1), url: "https://x.org", href: "#p" },
            { ...node("Odd"), position: odd },
            Object.assign(node("With extra"), { custom: { a: 1 } }),
        ];
        const f = wvDlFlatten(tree);
        expect(f.map((e) => [e.t, e.l])).to.deep.equal([["Intro", 1], ["Part I", 1], ["1.1", 2], ["1.1.1", 3], ["Odd", 1], ["With extra", 1]]);
        expect(wvDlUnflatten(f)).to.deep.equal(tree);
        expect(wvDlFlatten(wvDlUnflatten(f))).to.deep.equal(f);
    });
    it("a level that skips is clamped under the last parent", () => {
        expect(flat(wvDlUnflatten([{ t: "a", l: 1 }, { t: "b", l: 5 }, { t: "c", l: 0 }]))).to.deep.equal([["a", 0], ["b", 1], ["c", 0]]);
        expect(wvDlUnflatten([])).to.deep.equal([]);
    });
});

describe("lib/doc-layer -- staleness", () => {
    const fp = wvDlChainFps({ q: "q1", tx: "t1", pl: "p1", ol: "o1" });
    const now = (o: Partial<WvDlNow> = {}): WvDlNow => ({ pack: { size: 10, mtime: 1 }, pdf: { size: 20, mtime: 2 }, format: { pack: 3, schema: "2.1" }, meta: "m", lang: "en", fp, ...o });
    const doc = () => ({ format: WV_DL_FORMAT, v: WV_DL_V, src: { pack: { size: 10, mtime: 1, packVersion: 3, schema: "2.0" }, pdf: { size: 20, mtime: 2 }, meta: "m", lang: "en" },
        fp: { pl: fp.pl, ol: fp.ol }, pageLabels: { same: true }, outline: {} });
    it("fresh when nothing moved (a schema's minor version aside)", () => expect(wvDlStale(doc(), now())).to.deep.equal([]));
    it("everything when the file, the pack, the PDF or the pack's format changed", () => {
        expect(wvDlStale(null, now())).to.deep.equal(["pl", "ol"]);
        expect(wvDlStale({ ...doc(), v: WV_DL_V + 1 }, now())).to.deep.equal(["pl", "ol"]);
        expect(wvDlStale(doc(), now({ pack: { size: 11, mtime: 1 } }))).to.deep.equal(["pl", "ol"]);
        expect(wvDlStale(doc(), now({ pdf: { size: 20, mtime: 3 } }))).to.deep.equal(["pl", "ol"]);
        expect(wvDlStale(doc(), now({ format: { pack: 3, schema: "3.0" } }))).to.deep.equal(["pl", "ol"]);
        expect(wvDlStale(doc(), now({ pack: { size: 10, mtime: 2 } }))).to.deep.equal(["pl", "ol"]);
        expect(wvDlStale(doc(), now({ pdf: { size: 21, mtime: 2 } }))).to.deep.equal(["pl", "ol"]);
        expect(wvDlStale(doc(), now({ format: { pack: 4, schema: "2.1" } }))).to.deep.equal(["pl", "ol"]);
    });
    it("the outline alone when its code, an input's code, the metadata or the UI word moved", () => {
        expect(wvDlStale(doc(), now({ fp: wvDlChainFps({ q: "q1", tx: "t1", pl: "p1", ol: "o2" }) }))).to.deep.equal(["ol"]);
        // tx feeds ol: a change to tx's code moves ol's fingerprint, not pl's.
        expect(wvDlStale(doc(), now({ fp: wvDlChainFps({ q: "q1", tx: "t2", pl: "p1", ol: "o1" }) }))).to.deep.equal(["ol"]);
        expect(wvDlStale(doc(), now({ meta: "m2" }))).to.deep.equal(["ol"]);
        expect(wvDlStale(doc(), now({ lang: "fr" }))).to.deep.equal(["ol"]);
        expect(wvDlStale(doc(), now({ fp: wvDlChainFps({ q: "q1", tx: "t1", pl: "p2", ol: "o1" }) }))).to.deep.equal(["pl", "ol"]);
    });
    it("fingerprints chain through inputs; the metadata signature reads title and creators", () => {
        const a = wvDlChainFps({ q: "x" }), b = wvDlChainFps({ q: "y" });
        expect([a.pl === b.pl, a.tx === b.tx, a.ol === b.ol]).to.deep.equal([true, false, false]);
        expect(wvDlMetaSig({ title: "T", creators: [{ lastName: "A" }] })).to.not.equal(wvDlMetaSig({ title: "T", creators: [{ lastName: "B" }] }));
        expect(wvDlMetaSig(null)).to.equal(wvDlMetaSig({}));
    });
});

describe("lib/doc-layer -- what a deletion takes out (safety-7)", () => {
    // Review 2026-12-02: the layer files of a PDF deleted for good, or of a group left,
    // were never removed. The notifier's own shapes (dataObject.js, group.js).
    const segOf = (lib: number) => (lib === 1 ? "u" : lib === 5 ? "g4242" : null);
    it("an item erased: its file, in its library's folder", () => {
        expect(wvDlGone("delete", "item", [11, 12], { 11: { libraryID: 1, key: "ABCD2345" }, 12: { libraryID: 5, key: "WXYZ6789" } }, segOf))
            .to.deep.equal({ files: [["u", "ABCD2345"], ["g4242", "WXYZ6789"]], segs: [] });
    });
    it("a move to the trash, a modify: nothing", () => {
        expect(wvDlGone("trash", "item", [11], { 11: { libraryID: 1, key: "ABCD2345" } }, segOf)).to.deep.equal({ files: [], segs: [] });
        expect(wvDlGone("modify", "item", [11], { 11: { libraryID: 1, key: "ABCD2345" } }, segOf)).to.deep.equal({ files: [], segs: [] });
    });
    it("a library without layer files, a missing or odd key: nothing", () => {
        expect(wvDlGone("delete", "item", [11, 12, 13], { 11: { libraryID: 9, key: "ABCD2345" }, 12: { libraryID: 1 }, 13: { libraryID: 1, key: "../../x" } }, segOf).files).to.deep.equal([]);
    });
    it("a group left or deleted: its folder", () => {
        expect(wvDlGone("delete", "group", [4242], { 4242: { libraryID: 5 } }, segOf)).to.deep.equal({ files: [], segs: ["g4242"] });
        expect(wvDlGone("modify", "group", [4242], {}, segOf).segs).to.deep.equal([]);
    });
});

describe("lib/doc-layer-pl -- rule pl1 (page labels)", () => {
    const rows: Array<[string, string[], Array<[number, string, string]>]> = [
        // A year printed on the first page taken for its label.
        ["a year on the first page", ["2024", "2", "3", "4", "5", "6"], [[0, "1", "2024"]]],
        ["a page count on the last page", ["101", "102", "103", "104", "105", "8"], [[5, "106", "8"]]],
        ["a label off the offset in the middle stays", ["1", "2", "99", "4", "5", "6", "7"], []],
        ["non-numeric labels never touched", ["-", "ii", "1", "2", "3", "4"], []],
        ["too few numeric labels", ["2024", "2", "x"], []],
        ["no clear offset", ["1", "2", "30", "31", "50", "51"], []],
        ["a repaired number below 1 is not made", ["7", "1", "2", "3", "4"], []],
    ];
    for (const [name, labels, want] of rows) {
        it(name, () => expect(wvDlLabelRepairs(labels).map((c) => [c.i, c.to, c.was])).to.deep.equal(want));
    }
    it("the component: the changed pages only, or same", () => {
        // 5 numeric labels, 4 on the offset: 4 >= 0.8 x 5 = 4 (with 4 labels, 3 < 0.8 x 4 = 3.2: none).
        expect(wvDlPageLabels(["2024", "2", "3", "4", "5"].map((label) => ({ label })))).to.deep.equal({ changes: [{ i: 0, to: "1", was: "2024", pv: "pl1" }] });
        expect(wvDlPageLabels(["2024", "2", "3", "4"].map((label) => ({ label })))).to.deep.equal({ same: true });
        expect(wvDlPageLabels([{ label: "1" }, {}, null])).to.deep.equal({ same: true });
    });
});
