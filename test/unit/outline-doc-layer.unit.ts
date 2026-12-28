// Node-tier unit tests for src/lib/outline-build.ts (Weavero's extracted
// outline) and the pure parts of the document layer (src/lib/doc-layer.ts,
// src/lib/doc-layer-pl.ts) -- plain Node via `npm run test:unit`, no Zotero.
// The in-Zotero outline-build*.spec.js keep the other documents of the test
// base and the panel; doc-layer.spec.js the worker and the files.
import { expect } from "chai";
import {
    wvOutlineBuild, wvOlNorm, wvOlFixOcr, wvOlOcrWords, wvOlNumbering, wvOlIsSectionWord, wvOlSameTree, wvOlCutGarble, wvOlFileLabel, wvOlIdLabel,
    wvOlCleanLabel, wvOlGoodBookmarks, wvOlPageMarkBookmarks, wvOlPosFromPageRects, wvOlBlockText, wvOlContents, wvOlCloseSpaces, wvOlRunningHeaders,
} from "../../src/lib/outline-build";
import type { WvOlNode, WvOlBlock, WvOlMeta } from "../../src/lib/outline-build";
import { wvDlFlatten, wvDlUnflatten, wvDlStale, wvDlChainFps, wvDlMetaSig, wvDlGone, WV_DL_FORMAT, WV_DL_V, wvDlAssemble, wvDlComputeParts, wvDlOpenPack, wvDlOutlineOf, wvDlOutlineSdt } from "../../src/lib/doc-layer";
import type { WvDlNow } from "../../src/lib/doc-layer";
import { wvOutlineFromSdt } from "../../src/lib/outline-sdt";
import { wvDlLabelRepairs, wvDlPageLabels } from "../../src/lib/doc-layer-pl";

const flat = (tree: WvOlNode[]): Array<[string, number]> => { const o: Array<[string, number]> = []; const w = (l: WvOlNode[], d: number) => { for (const n of l || []) { o.push([n.title, d]); w(n.items, d + 1); } }; w(tree, 0); return o; };
const node = (title: string, items: WvOlNode[] = [], page: number | null = null): WvOlNode => ({ title, url: null, position: page == null ? null : { pageIndex: page, rects: [[1, 2, 3, 4]] }, href: null, items });

describe("the outline's links: only addresses an outline opens reach the tree", () => {
    const item = (title: string, url: string, source: string) => ({ title, source, target: { url }, children: [] as any[] });
    const urls = (tree: WvOlNode[]) => { const o: Array<[string, string | null]> = []; const w = (l: WvOlNode[]) => { for (const n of l || []) { o.push([n.title, n.url]); w(n.items); } }; w(tree); return o; };
    it("the PDF's own outline (outline-sdt)", async () => {
        const outline = [item("Journal", "https://example.org/j", "native"), item("Local", "file:///tmp/a.html", "native"), item("App", "example-app://run", "native")];
        const rd = {
            getCatalog: async () => ({ outline, pages: [{ viewRect: [0, 0, 600, 800] }], contentLength: 0 }),
            getBlockCount: () => 0, getBlocks: async () => [] as any[], getContentLength: () => 0, getContent: async () => [] as any[],
        };
        const r: any = await wvOutlineFromSdt(rd);
        expect(urls(r.embedded)).to.deep.equal([["Journal", "https://example.org/j"], ["Local", null], ["App", null]]);
    });
    it("Weavero's outline over Zotero's generated one (outline-build)", () => {
        const kid = (t: string, i: number) => ({ title: t, source: "generated", ref: [i], target: null as any, children: [] as any[] });
        const cat = [Object.assign(item("Site", "file:///tmp/a.html", "generated"), { children: [kid("Methods", 0)] }),
            Object.assign(item("Shop", "https://example.org/s", "generated"), { children: [kid("Results", 1)] })];
        const block = (i: number, text: string) => ({ i, type: "heading", text, pageRects: [[0, 50, 700 - 100 * i, 200, 715 - 100 * i]] }) as unknown as WvOlBlock;
        const tree = wvOutlineBuild(cat, [block(0, "Methods"), block(1, "Results")], [{ viewRect: [0, 0, 600, 800] }], {} as WvOlMeta);
        for (const [t, u] of urls(tree)) expect(u === null || /^https:/.test(u), t + ": " + u).to.equal(true);
    });
});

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
    it("wvOlFixOcr: a glued section number gets its space, a doubled period is one (refkeys K3)", () => {
        expect(wvOlFixOcr("1.2.2.1Tunica intima")).to.equal("1.2.2.1 Tunica intima");
        expect(wvOlFixOcr("2.1Fluid-structure interaction")).to.equal("2.1 Fluid-structure interaction");
        expect(wvOlFixOcr("3.2.Results")).to.equal("3.2. Results");
        expect(wvOlFixOcr("1.2.. Vérification expérimentale.")).to.equal("1.2. Vérification expérimentale.");
        expect(wvOlFixOcr("2.13.1.. Cas d'un faisceau large")).to.equal("2.13.1. Cas d'un faisceau large");
        // not numbers glued to a heading word
        expect(wvOlFixOcr("3D printing")).to.equal("3D printing");
        expect(wvOlFixOcr("2.5Ga crust")).to.equal("2.5Ga crust");
        expect(wvOlFixOcr("1.2kV pulses")).to.equal("1.2kV pulses");
        expect(wvOlFixOcr("1Introduction")).to.equal("1Introduction");
        expect(wvOlFixOcr("2.1 Methods")).to.equal("2.1 Methods");
        expect(wvOlFixOcr("Section 1.2.. see")).to.equal("Section 1.2.. see");
    });
    it("wvOlOcrWords: OCR letter swaps in a capital heading, read back against the paragraphs (refkeys K3)", () => {
        const vocab = new Map<string, number>([["creek", 12], ["mud", 9], ["jefferson", 4], ["analyses", 5], ["district", 6], ["columbia", 3],
            ["adsorption", 3], ["plane", 4], ["place", 5], ["camas", 7], ["lake", 20]]);
        expect(wvOlOcrWords("CAMAS CHEEK", vocab)).to.equal("CAMAS CREEK");
        expect(wvOlOcrWords("WATER TABLE NORTH OF MTJD LAKE", vocab)).to.equal("WATER TABLE NORTH OF MUD LAKE");
        expect(wvOlOcrWords("JEFFEKSON RESERVOIR ADDITION", vocab)).to.equal("JEFFERSON RESERVOIR ADDITION");
        expect(wvOlOcrWords("DISTRICT OP COLUMBIA", vocab)).to.equal("DISTRICT OF COLUMBIA");
        expect(wvOlOcrWords("ANALYSES FOB PUBLIC SURVEYS", vocab)).to.equal("ANALYSES FOR PUBLIC SURVEYS");
        expect(wvOlOcrWords("ADSOBPTION OF BASE AND ACID", vocab)).to.equal("ADSORPTION OF BASE AND ACID");
        // letters not alike in a scan: a real word stays ("contiguous" is no "continuous", "joint" no "point")
        const v2 = new Map<string, number>([["continuous", 9], ["point", 30]]);
        expect(wvOlOcrWords("CONTIGUOUS GROUND WATER", v2)).to.equal("CONTIGUOUS GROUND WATER");
        expect(wvOlOcrWords("JOINT TEMPORAL TRANSFORM", v2)).to.equal("JOINT TEMPORAL TRANSFORM");
        // a token with a digit in it is no word ("PL0WING" never gives "WIND"); punctuation around a word is kept
        const v3 = new Map<string, number>([["wind", 9], ["creek", 5]]);
        expect(wvOlOcrWords("TOTAL DISCHARGE OP PL0WING", v3)).to.equal("TOTAL DISCHARGE OF PL0WING");
        expect(wvOlOcrWords("CAMAS (CHEEK).", v3)).to.equal("CAMAS (CREEK).");
        // two words one letter away ("plane", "place"): none taken
        expect(wvOlOcrWords("FLAT PLATE", vocab)).to.equal("FLAT PLATE");
        // a word the paragraphs use, mixed case, an empty vocabulary: as it is
        expect(wvOlOcrWords("CAMAS LAKE", vocab)).to.equal("CAMAS LAKE");
        expect(wvOlOcrWords("Camas Cheek", vocab)).to.equal("Camas Cheek");
        expect(wvOlOcrWords("DISTRICT OP COLUMBIA", new Map())).to.equal("DISTRICT OP COLUMBIA");
    });
    it("wvOlOcrWords: an acronym the paragraphs use, \"OP.\", and capitals without their accents stay (K3 review)", () => {
        const vocab = new Map<string, number>([["thf", 15], ["eor", 20], ["the", 400], ["for", 90], ["étude", 9], ["elude", 3], ["régime", 4]]);
        expect(wvOlOcrWords("SYNTHESIS IN THF", vocab)).to.equal("SYNTHESIS IN THF");
        expect(wvOlOcrWords("EOR PILOT RESULTS", vocab)).to.equal("EOR PILOT RESULTS");
        expect(wvOlOcrWords("PIANO SONATA OP. 109", vocab)).to.equal("PIANO SONATA OP. 109");
        expect(wvOlOcrWords("ETUDE DU REGIME", vocab)).to.equal("ETUDE DU REGIME");
        const seen = new Set<string>();
        wvOlOcrWords("CAMAS CHEEK OP MTJD", new Map([["creek", 5], ["mud", 4]]), seen);
        expect([...seen].sort()).to.deep.equal(["CHEEK", "MTJD"]);
    });
    it("rule 21b: only in a scan that shows two letter swaps or more, after the drops and the lost spaces (K3 review)", () => {
        const PAGES = Array.from({ length: 6 }, () => ({ viewRect: [0, 0, 612, 792] }));
        const para = (i: number, p: number, text: string): WvOlBlock => ({ i, type: "paragraph", text, pageRects: [[p, 100, 100, 500, 300]] });
        const h = (i: number, p: number, text: string, y = 500, extra: any = {}): WvOlBlock => ({ i, type: "heading", text, pageRects: [[p, 100, y, 400, y + 15]], ...extra });
        // A born-digital paper: one capital heading one letter away from a word of its text stays.
        const one = flat(wvOutlineBuild([], [h(0, 0, "INTRODUCTION"), h(1, 1, "INTEGRALS OVER CONES"), para(2, 1, "it comes as it comes and comes and comes and comes")], PAGES, {}, [])).map(([t]) => t);
        expect(one, JSON.stringify(one)).to.include("INTEGRALS OVER CONES");
        // A scan: two swaps or more; its running header and its byline are dropped as they read, its lost space comes back.
        const scan = flat(wvOutlineBuild([], [
            h(0, 0, "R. HILL", 650), h(1, 0, "CAMAS CHEEK", 500), h(2, 1, "MTJD LAKEAND RIVER", 500, { lost: [8] }),
            h(3, 2, "ANALYSES OP WATER", 765), h(4, 3, "ANALYSES OP WATER", 765), h(5, 4, "ANALYSES OP WATER", 765),
            h(6, 5, "JEFFEKSON RESERVOIR", 500),
            para(7, 1, "the creek creek creek the mud mud mud the mill mill mill jefferson jefferson jefferson lake river camas"),
        ], PAGES, { creators: [{ lastName: "Hill", firstName: "R." }] }, [])).map(([t]) => t);
        expect(scan, JSON.stringify(scan)).to.include.members(["CAMAS CREEK", "MUD LAKE AND RIVER", "JEFFERSON RESERVOIR"]);
        expect(scan.filter((t) => /ANALYSES|HILL|MILL/.test(t)), JSON.stringify(scan)).to.deep.equal([]);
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
    // refkeys K3 (2026-12-15): a scan's bookmarks that name its pages ("Page 2", ...; a file name ending in the
    // page's number) or sit on nearly every paragraph are no outline (made-up labels, the shapes of the keyed scans).
    it("page and block marks are no bookmarks (refkeys K3)", () => {
        const bm = (title: string, page: number) => ({ title, source: "native", target: { position: { pageIndex: page } } });
        const pageOf = (it: any) => it.target.position.pageIndex;
        const pages = Array.from({ length: 12 }, (_, i) => bm("Page " + (i + 2), i));
        const files = Array.from({ length: 12 }, (_, i) => bm("jrnlv9n2p_" + (101 + i), i));
        const blocks = Array.from({ length: 150 }, (_, i) => bm("The samples were dried in air for one to several days " + i, Math.floor(i / 12.5)));
        for (const [name, l] of [["Page N", pages], ["file name + page number", files], ["a mark on every paragraph", blocks]] as Array<[string, any[]]>) {
            expect(wvOlPageMarkBookmarks(l, 12, pageOf), name).to.equal(true);
            expect(wvOlGoodBookmarks(l, 12), name).to.equal(false);
        }
        // Real sections stay good: chapters whose titles end in a number, not their page's.
        const real = [bm("Chapter 1", 0), bm("Chapter 2", 3), bm("Chapter 3", 6), bm("Appendix 1", 9), bm("Appendix 2", 11)];
        expect(wvOlPageMarkBookmarks(real, 12, pageOf)).to.equal(false);
        expect(wvOlGoodBookmarks(real, 12)).to.equal(true);
        // A short paper with many real bookmarks (2.5 a page) is no block mark.
        const dense = Array.from({ length: 30 }, (_, i) => bm("Section " + String.fromCharCode(65 + (i % 26)) + " of the paper", Math.floor(i / 2.5)));
        expect(wvOlPageMarkBookmarks(dense, 12, pageOf)).to.equal(false);
    });
    it("page marks: Extracted reads the headings instead (refkeys K3)", () => {
        const PAGES = Array.from({ length: 6 }, () => ({ viewRect: [0, 0, 612, 792] }));
        const marks = Array.from({ length: 6 }, (_, i) => ({ title: "Page " + (i + 2), source: "native", target: { position: { pageIndex: i } }, children: [] }));
        const H: Array<[string, number]> = [["SUMMARY", 0], ["INTRODUCTION", 1], ["RESULTS", 3], ["REFERENCES", 5]];
        const blocks: WvOlBlock[] = H.map(([t, p], i) => ({ i, type: "heading", text: t, pageRects: [[p, 100, 600, 300, 620]] }));
        const out = flat(wvOutlineBuild(marks, blocks, PAGES, {}, []));
        expect(out.some(([t]) => /^Page \d/.test(t)), JSON.stringify(out)).to.equal(false);
        expect(out.map(([t]) => t)).to.include.members(["SUMMARY", "INTRODUCTION", "RESULTS", "REFERENCES"]);
    });
    // Review of the K3 rounds (2026-12-15, adversarial workflow): numbered units set one a page, a poster's
    // sections and a tree copied from a Contents with its page numbers are real bookmarks, not page marks.
    it("page marks: only a page word or a file name before the number, a density mark only on 10 pages or more (K3 review)", () => {
        const bm = (title: string, page: number) => ({ title, source: "native", target: { position: { pageIndex: page } } });
        const pageOf = (it: any) => it.target.position.pageIndex;
        const si = [bm("Supplementary Information", 0)].concat(Array.from({ length: 12 }, (_, i) => bm("Figure S" + (i + 1), i + 1)));
        expect(wvOlPageMarkBookmarks(si, 13, pageOf), "one figure a page").to.equal(false);
        const problems = Array.from({ length: 4 }, (_, i) => bm("Problem " + (i + 1), i));
        expect(wvOlPageMarkBookmarks(problems, 5, pageOf), "one problem a page").to.equal(false);
        const poster = ["Abstract", "Introduction", "Methods", "Results", "Discussion", "Conclusions", "References"].map((t) => bm(t, 0));
        expect(wvOlPageMarkBookmarks(poster, 1, pageOf), "a one-page poster").to.equal(false);
        const toc = Array.from({ length: 200 }, (_, i) => bm(["Fluid statics, ", "Waves (p. ", "2.3 Energy ..... "][i % 3] + (13 + i) + (i % 3 === 1 ? ")" : ""), 26 + i));
        expect(wvOlPageMarkBookmarks(toc, 300, pageOf), "a Contents' page numbers").to.equal(false);
        const nbs = Array.from({ length: 12 }, (_, i) => bm("jresv59n4p " + (261 + i), i));
        expect(wvOlPageMarkBookmarks(nbs, 12, pageOf), "a file name, a space, the page").to.equal(true);
    });
    it("a chapter numbered X.0 stays a chapter once its glued number is spaced (K3 review)", () => {
        const PAGES = Array.from({ length: 4 }, () => ({ viewRect: [0, 0, 612, 792] }));
        const H: Array<[string, number]> = [["1.0Introduction", 0], ["1.1 Background", 0], ["2.0Methods", 1], ["2.1 Sample preparation", 1], ["2.1.0 Cleaning", 1], ["3.0Results", 2]];
        const blocks: WvOlBlock[] = H.map(([t, p], i) => ({ i, type: "heading", text: t, pageRects: [[p, 100, 500 - 40 * i, 400, 515 - 40 * i]] }));
        const out = flat(wvOutlineBuild([], blocks, PAGES, {}, []));
        // (a third part 0 is a level of its own: r5old-158's "2.11.0. -- Le canon a electrons")
        expect(out, JSON.stringify(out)).to.deep.equal([["1.0 Introduction", 0], ["1.1 Background", 1], ["2.0 Methods", 0], ["2.1 Sample preparation", 1],
            ["2.1.0 Cleaning", 2], ["3.0 Results", 0]]);
    });
    it("a running header with a glued number is still a running header (K3 review)", () => {
        // (12 pages: 3 of them with the text is under wvOlRunningHeaders' 30 %, so the band rule alone decides.)
        const PAGES = Array.from({ length: 12 }, () => ({ viewRect: [0, 0, 612, 792] }));
        const blocks: WvOlBlock[] = [
            { i: 0, type: "heading", text: "1 Introduction", pageRects: [[0, 100, 600, 400, 620]] },
            { i: 1, type: "heading", text: "2.1Fluid-structure interaction", pageRects: [[2, 100, 400, 400, 425]] },
            { i: 2, type: "heading", text: "2.1Fluid-structure interaction", pageRects: [[3, 100, 760, 400, 772]] },
            { i: 3, type: "heading", text: "2.1Fluid-structure interaction", pageRects: [[4, 100, 760, 400, 772]] },
            { i: 4, type: "heading", text: "3 Results", pageRects: [[5, 100, 600, 400, 620]] },
        ];
        const out = flat(wvOutlineBuild([], blocks, PAGES, {}, []));
        expect(out.filter(([t]) => /Fluid-structure/.test(t)).length, JSON.stringify(out)).to.equal(1);
    });
    it("lost spaces come back after a doubled period or a glued number is repaired (K3 review)", () => {
        const PAGES = Array.from({ length: 2 }, () => ({ viewRect: [0, 0, 612, 792] }));
        const para = (i: number, text: string): WvOlBlock => ({ i, type: "paragraph", text, pageRects: [[1, 100, 100, 500, 300]] });
        const blocks: WvOlBlock[] = [
            { i: 0, type: "heading", text: "1.2.. Vérificationdu modèle", lost: [17], pageRects: [[0, 100, 600, 400, 620]] } as any,
            { i: 1, type: "heading", text: "2.1Phase R esponse of the system", spaceGaps: [2, 9, 2, 2, 2], pageRects: [[1, 100, 600, 400, 620]] } as any,
            para(2, "the response of the response to a response with response and response of the system"),
        ];
        const out = flat(wvOutlineBuild([], blocks, PAGES, {}, [])).map(([t]) => t);
        expect(out, JSON.stringify(out)).to.include("1.2. Vérification du modèle");
        // the wide gap after "R" (9 against 2) is a real space: the heading's own gaps still count
        expect(out, JSON.stringify(out)).to.include("2.1 Phase R esponse of the system");
    });

    it("a Contents whose page offset drifts lands the late chapters on their headings nearby (refkeys K3 round 4)", () => {
        // A 120-page book: chapters 1-5 sit 6 pages after their printed page,
        // 6 and 7 9 pages after (plates left out of the numbering), 8 18 after.
        const PAGES = Array.from({ length: 120 }, () => ({ viewRect: [0, 0, 612, 792] }));
        const CH: Array<[string, number, number]> = [
            ["Introduction to capillary waves", 1, 6], ["Linear theory of drops", 12, 6], ["Surface tension and wetting", 25, 6],
            ["Bubbles rising in liquids", 38, 6], ["Splashing on solid surfaces", 50, 6], ["Drop impact on deep pools", 63, 9],
            ["Jets and their breakup", 75, 9], ["Coalescence of sessile drops", 88, 18],
        ];
        const blocks: WvOlBlock[] = [{ i: 0, type: "heading", text: "Contents", pageRects: [[2, 100, 700, 300, 720]] }];
        CH.forEach(([t, p], k) => blocks.push({ i: blocks.length, type: "paragraph", text: (k + 1) + " " + t + " " + p, pageRects: [[2, 100, 650 - 30 * k, 500, 665 - 30 * k]] }));
        // Nearer than chapter 6's heading: its title as a paragraph, and a heading numbered 9.
        blocks.push({ i: blocks.length, type: "paragraph", text: "Drop impact on deep pools", pageRects: [[69, 100, 400, 500, 415]] });
        blocks.push({ i: blocks.length, type: "heading", text: "9 Drop impact on deep pools", pageRects: [[70, 100, 600, 400, 620]] });
        CH.forEach(([t, p, off], k) => blocks.push({ i: blocks.length, type: "heading", text: (k + 1) + " " + t, pageRects: [[p - 1 + off, 100, 600, 400, 620]] }));
        blocks.sort((a, b) => (a.pageRects as any[])[0][0] - (b.pageRects as any[])[0][0]).forEach((b, i) => { b.i = i; });
        const toc = wvOlContents(blocks, PAGES);
        expect(toc, "a Contents").to.not.equal(null);
        expect(toc!.mapping).to.equal("offset 6");
        expect(toc!.pass, JSON.stringify(toc!.entries.map((e) => [e.title, e.pageIndex, e.landed]))).to.equal(true);
        const at = (n: number) => toc!.entries.find((e) => e.title.startsWith(n + " "))!;
        expect([at(5).landed, at(5).pageIndex]).to.deep.equal([true, 55]);
        // On the heading three pages on, never the paragraph or the heading numbered 9 nearer.
        expect([at(6).landed, at(6).pageIndex, at(6).position && at(6).position!.pageIndex]).to.deep.equal([true, 71, 71]);
        expect([at(7).landed, at(7).pageIndex]).to.deep.equal([true, 83]);
        // Twelve pages off: more than 10, not landed.
        expect(at(8).landed).to.equal(false);
    });
    it("a Contents whose page numbers are all wrong lands nothing nearby: one entry on the best offset is no support (M23V7W4X's gate)", () => {
        // 80 pages; every entry printed "40", the chapters' headings two pages apart from index 30:
        // each offset lands one entry, so the best offset stands for nothing and the 60 % gate must hold.
        const PAGES = Array.from({ length: 80 }, () => ({ viewRect: [0, 0, 612, 792] }));
        const CH = ["Introduction to capillary waves", "Linear theory of drops", "Surface tension and wetting", "Bubbles rising in liquids",
            "Splashing on solid surfaces", "Drop impact on deep pools", "Jets and their breakup", "Coalescence of sessile drops"];
        const blocks: WvOlBlock[] = [{ i: 0, type: "heading", text: "Contents", pageRects: [[2, 100, 700, 300, 720]] }];
        CH.forEach((t, k) => blocks.push({ i: blocks.length, type: "paragraph", text: (k + 1) + " " + t + " 40", pageRects: [[2, 100, 650 - 30 * k, 500, 665 - 30 * k]] }));
        CH.forEach((t, k) => blocks.push({ i: blocks.length, type: "heading", text: (k + 1) + " " + t, pageRects: [[30 + 2 * k, 100, 600, 400, 620]] }));
        const toc = wvOlContents(blocks, PAGES);
        expect(toc, "a Contents").to.not.equal(null);
        const got = toc!.entries.map((e) => [e.title, e.pageIndex, e.landed]);
        expect(toc!.landed, JSON.stringify(got)).to.equal(1);
        expect(toc!.pass, JSON.stringify(got)).to.equal(false);
    });
    it("bookmark labels and page marks, at the limits", () => {
        const bm = (title: string, page: number, source = "native") => ({ title, source, target: { position: { pageIndex: page } } });
        const pageOf = (it: any) => it.target.position.pageIndex;
        expect(wvOlFileLabel("Drag coefficient C_D")).to.equal(false);
        expect(["ch01_Introduction", "temp:book:Preface"].map(wvOlIdLabel)).to.deep.equal([false, true]);
        expect(wvOlPageMarkBookmarks([bm("Page 1", 0), bm("Page 2", 1)], 2, pageOf), "two are too few").to.equal(false);
        expect(wvOlPageMarkBookmarks(Array.from({ length: 12 }, (_, i) => bm("Panel " + String.fromCharCode(65 + i), 0)), 1, pageOf), "a poster of 12 panels").to.equal(false);
        expect(wvOlPageMarkBookmarks([10, 20, 30, 40].map((n) => bm("Page " + n, n - 1)), 100, pageOf), "four pages of 100").to.equal(false);
        expect(wvOlGoodBookmarks([bm("Intro", 0, "zotero"), bm("Methods", 3, "zotero"), bm("Results", 9, "zotero")], 10), "not the file's own").to.equal(false);
        expect(wvOlGoodBookmarks([bm("Methods", 4), bm("Results", 6), bm("Refs", 9)], 10), "starts too late").to.equal(false);
    });
    it("OCR repairs leave right words alone", () => {
        const V = (o: Record<string, number>) => new Map(Object.entries(o));
        const ocr: Array<[string, Record<string, number>, string]> = [
            ["LAKE BED", { lake: 5, red: 5 }, "LAKE BED"], ["MOIST AIR", { air: 5, must: 5 }, "MOIST AIR"], ["BOAT RAMP", { ramp: 5, mat: 5 }, "BOAT RAMP"],
            ["FILRN FLOW", { film: 5, flow: 5 }, "FILM FLOW"], ["THF", { film: 5 }, "THF"], ["PIANO SONATA OP 109", { film: 5 }, "PIANO SONATA OP 109"],
            ["Flow near the FOB terminal", { film: 5 }, "Flow near the FOB terminal"], ["ETUOE DES FILMS", { "étude": 2, etude: 2, films: 3 }, "ETUDE DES FILMS"],
        ];
        for (const [t, v, want] of ocr) expect(wvOlOcrWords(t, V(v)), t).to.equal(want);
        const spaces: Array<[string, Record<string, number>]> = [["Group B Lock Tests", { block: 3 }], ["Water fall heights", { waterfall: 3, water: 1 }], ["Drift of the n values", { the: 5, then: 2 }]];
        for (const [t, v] of spaces) expect(wvOlCloseSpaces(t, null, V(v))).to.equal(t);
        expect(wvOlCutGarble("Heat flux over the plate rrJ'cR 2dt")).to.equal("Heat flux over the plate");
        expect(wvOlCutGarble("Heat flux over the plate 2dt 0•")).to.equal("Heat flux over the plate");
        expect(wvOlCutGarble("Residence Time , 'c"), "two words before it").to.equal("Residence Time , 'c");
    });
});

describe("lib/outline-build -- the OCR letters pass counts the document's words only for a title in capitals (review of the K3 rounds)", () => {
    // Every paragraph's text read through a counter: the word count reads each one once more.
    const reads = (title: string): number => {
        let n = 0;
        const blocks: WvOlBlock[] = [];
        for (let i = 0; i < 40; i++) {
            if (i === 1 || i === 20) { blocks.push({ i, type: "heading", text: i === 1 ? "Introduction" : title, pageRects: [[i < 20 ? 0 : 1, 72, 600, 540, 612]] }); continue; }
            const b: any = { i, type: "paragraph", pageRects: [[i < 20 ? 0 : 1, 72, 300, 540, 340]] };
            const text = "Body text " + i + " of the paper, which goes on well past forty characters as a paragraph does.";
            Object.defineProperty(b, "text", { get: () => { n++; return text; }, enumerable: true });
            blocks.push(b);
        }
        wvOutlineBuild([], blocks, [{ viewRect: [0, 0, 612, 792] }, { viewRect: [0, 0, 612, 792] }], {});
        return n;
    };
    it("a mixed-case title with a word in capitals reads the paragraphs no more than one without", () => {
        expect(reads("Flow over the DDES mesh")).to.equal(reads("Flow over the Ddes mesh"));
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
    it("a file of another format, without its stamps, or without one component", () => {
        expect(wvDlStale({ ...doc(), format: "another-layer" }, now())).to.deep.equal(["pl", "ol"]);
        for (const src of [undefined, { pdf: doc().src.pdf }, { pack: doc().src.pack }]) expect(wvDlStale({ ...doc(), src }, now()), JSON.stringify(src)).to.deep.equal(["pl", "ol"]);
        expect(wvDlStale({ ...doc(), pageLabels: undefined }, now())).to.deep.equal(["pl"]);
        const sig = (firstName: string) => wvDlMetaSig({ title: "T", creators: [{ lastName: "Writer", firstName }] });
        expect(sig("Ann")).to.not.equal(sig("Bea"));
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
    it("a deleted collection or search takes nothing out, nor does a group id that is none", () => {
        for (const type of ["collection", "search"]) expect(wvDlGone("delete", type, [11], { 11: { libraryID: 1, key: "ABCD2345" } }, segOf), type).to.deep.equal({ files: [], segs: [] });
        expect(wvDlGone("delete", "group", [0, -3, 1.5, "x"], {}, segOf).segs).to.deep.equal([]);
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
        ["Roman front matter does not count against the offset", ["i", "ii", "iii", "1", "2", "3", "4", "5", "12"], [[8, "6", "12"]]],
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

describe("lib/doc-layer -- the parts computed and the file made of them", () => {
    it("the outline component gives back what the builder made, other fields included", () => {
        const o = { embedded: [node("Own", [node("Sub", [], 1)], 0)], zotero: [] as WvOlNode[], extracted: [node("Mine", [], 2)], notes: ["a note"], embeddedFirst: true };
        expect(wvDlOutlineSdt(wvDlOutlineOf(o))).to.deep.equal(o);
    });
    it("a pack is computed only when it is this PDF's, in this Zotero's format", async () => {
        const rd = { header: { packVersion: 3, schemaVersion: "2.4" }, getMetadata: async () => ({ processor: { type: "pdf", version: 7 }, source: { hash: "h1" } }),
            getCatalog: async () => ({ pages: ["2024", "2", "3", "4", "5"].map((label) => ({ label })) }) };
        const input = (o = {}) => ({ want: ["pl" as const], meta: {}, hash: "h1", format: { pack: 3, schema: "2.1" }, ...o });
        let t = 0;
        expect(await wvDlComputeParts(rd, input(), () => (t += 5))).to.deep.equal({ pack: { packVersion: 3, schema: "2.4", processor: 7, hash: "h1" },
            pageLabels: { changes: [{ i: 0, to: "1", was: "2024", pv: "pl1" }] }, ms: 5 });
        expect(await wvDlComputeParts(null, input())).to.deep.equal({ unusable: "no pack" });
        expect(await wvDlComputeParts(rd, input({ hash: "h2" }))).to.deep.equal({ unusable: "another file's pack" });
        expect(await wvDlComputeParts(rd, input({ format: { pack: 4, schema: "2.1" } }))).to.deep.equal({ unusable: "pack format 3/2.4" });
        expect(await wvDlComputeParts({ ...rd, getMetadata: async () => ({ processor: { type: "epub" } }) }, input())).to.deep.equal({ unusable: "not a PDF's pack" });
    });
    it("the new file keeps the component not computed, with its own fingerprint, unless the old file has another format", () => {
        const outline = { entries: [], zotero: [], embedded: [] };
        const prev: any = { format: WV_DL_FORMAT, v: WV_DL_V, fp: { pl: "pl:old", ol: "ol:old" }, pageLabels: { same: true }, outline };
        const ctx: any = { doc: { lib: "u", key: "ABCD2345", att: 1 }, src: {}, fp: { q: "q:new", tx: "tx:new", pl: "pl:new", ol: "ol:new" }, by: "test", trigger: "test" };
        const d = wvDlAssemble(prev, { pageLabels: { changes: [] }, ms: 12.4 }, ctx);
        expect([d.pageLabels, d.outline, d.fp, d.built.ms]).to.deep.equal([{ changes: [] }, outline, { q: "q:new", tx: "tx:new", pl: "pl:new", ol: "ol:old" }, 12]);
        expect(wvDlAssemble({ ...prev, v: WV_DL_V + 1 }, { pageLabels: { same: true } }, ctx).outline).to.equal(undefined);
    });
    it("a pack is opened on its own bytes, wherever they start in their buffer", async () => {
        const mod = { openStructuredDocumentTextPack: (source: any, o: any) => ({ source, o }) }, pako = { inflateRaw: (b: any) => ["raw", b] };
        const part = new Uint8Array([9, 1, 2, 3, 4, 9]).subarray(1, 5);
        for (const b of [part, part.slice().buffer]) {
            const r = await wvDlOpenPack(mod, pako, b);
            expect(r.source.byteLength).to.equal(4);
            expect([...new Uint8Array(await r.source.read(1, 2))]).to.deep.equal([2, 3]);
            expect(r.o.inflate("x")).to.deep.equal(["raw", "x"]);
        }
    });
});

describe("lib/outline-build -- a Contents line and its page (rule 18, Roman letters)", () => {
    const read = (lines: string[]) => {
        const rows = ["Contents", ...lines].map((text, k) => ({ i: k, type: k ? "paragraph" : "heading", text, pageRects: [[2, 72, 700 - 14 * k, 400, 712 - 14 * k]] }));
        return wvOlContents(rows, Array.from({ length: 100 }, () => ({ viewRect: [0, 0, 612, 792] })))!.entries;
    };
    const of = (lines: string[]) => read(lines).map((e) => [e.title, e.printed]);
    it("stays in the title", () => {
        expect(of(["1 Drops 5", "3.2 Derivative with respect to x ........ 57", "4 Numero di Reynolds 60", "5 Works of civil Engineering 70"])).to.deep.equal(
            [["1 Drops", "5"], ["3.2 Derivative with respect to x", "57"], ["4 Numero di Reynolds", "60"], ["5 Works of civil Engineering", "70"]]);
        expect(of(["1 Derivative with respect to x ........ 5", "2 Films 20", "3 Sprays 40"])[0]).to.deep.equal(["1 Derivative with respect to x", "5"]);
    });
    it("front matter keeps its Roman pages, alone or two on a line", () => {
        expect(of(["Preface xi Acknowledgements xiii", "Notation xv 1 Drops 1", "2 Films 20"])).to.deep.equal(
            [["Preface", "xi"], ["Acknowledgements", "xiii"], ["Notation", "xv"], ["1 Drops", "1"], ["2 Films", "20"]]);
    });
});

describe("lib/outline-build -- a Contents line and its page (rule 18, back matter after Parts)", () => {
    const read = (lines: string[]) => {
        const rows = ["Contents", ...lines].map((text, k) => ({ i: k, type: k ? "paragraph" : "heading", text, pageRects: [[2, 72, 700 - 14 * k, 400, 712 - 14 * k]] }));
        return wvOlContents(rows, Array.from({ length: 100 }, () => ({ viewRect: [0, 0, 612, 792] })))!.entries;
    };
    it("the bibliography and the index at the top; an unnumbered chapter stays in its Part", () => {
        expect(read(["Part I Water 3", "1 Drops 5", "Part II Oil 40", "2 Jets 200", "Remarks on oil 250", "Bibliography 300", "Index 310"]).map((e) => e.level))
            .to.deep.equal([0, 1, 0, 1, 1, 0, 0]);
        expect(read(["Part I Water 3", "Drops 5", "References 30", "Part II Oil 40", "Jets 60", "References 90"]).map((e) => e.level)).to.deep.equal([0, 1, 2, 0, 1, 2]);
    });
});

describe("lib/outline-build -- a Contents line and its page (rule 18, a label glued to its title)", () => {
    const read = (lines: string[]) => {
        const rows = ["Contents", ...lines].map((text, k) => ({ i: k, type: k ? "paragraph" : "heading", text, pageRects: [[2, 72, 700 - 14 * k, 400, 712 - 14 * k]] }));
        return wvOlContents(rows, Array.from({ length: 100 }, () => ({ viewRect: [0, 0, 612, 792] })))!.entries;
    };
    it("only a whole numeral before a capital is set apart", () => {
        expect(read(["Part II Oil 5", "Chapter III Films 8", "Particle flows 10", "Partial wetting 20", "PARTICLE FLOWS 25", "CHAPTER 4FORMATION OF DROPS 30", "CHAPTER VDRYING 40"]).map((e) => e.title)).to.deep.equal(
            ["Part II Oil", "Chapter III Films", "Particle flows", "Partial wetting", "PARTICLE FLOWS", "CHAPTER 4 FORMATION OF DROPS", "CHAPTER V DRYING"]);
    });
});

describe("lib/outline-build -- page furniture", () => {
    const PAGES = (n: number) => Array.from({ length: n }, () => ({ viewRect: [0, 0, 612, 792] }));
    const mk = (rows: Array<[string, number, number]>): WvOlBlock[] => rows.map(([text, p, y], i) => ({ i, type: "heading", text, pageRects: [[p, 100, y, 400, y + 12]] }));
    it("a header on 30 % of the pages, a stamp anywhere on half of them", () => {
        const rows: Array<[string, number, number]> = [1, 5, 9].map((p) => ["Journal of Invented Drops " + p, p, 760]);
        for (let p = 0; p < 5; p++) rows.push(["Copy of the author", p, 400]);
        for (let p = 0; p < 4; p++) rows.push(["Samples", p, 300]);
        expect([...wvOlRunningHeaders(mk(rows), PAGES(10))].sort()).to.deep.equal(["copy of the author", "journal of invented drops"]);
    });
    it("a section at its page's top stays; a footer on two pages goes", () => {
        const got = flat(wvOutlineBuild([], mk([["1 Introduction", 0, 600], ["Samples", 2, 740], ["Samples", 3, 400], ["Invented Letters", 5, 20], ["Invented Letters", 6, 20], ["Open questions", 8, 740]]), PAGES(12), {}));
        expect(got.map(([t]) => t)).to.deep.equal(["1 Introduction", "Samples", "Samples", "Open questions"]);
    });
});

describe("lib/outline-build -- rule 18: a Contents page's lines, levels and landing", () => {
    type Row = [number, string, string?, number?];      // page, text, type, y
    const PG = (label?: (k: number) => string) => Array.from({ length: 100 }, (_, k) => ({ viewRect: [0, 0, 612, 792], ...(label ? { label: label(k) } : {}) }));
    const LONG = "The drops of this invented book fall from a needle into a wide tank of still water, and the reader may watch them from the side of the tank for as long as the pump is off and the lamp is on.";
    /** "Contents" on page index 2, its lines one paragraph each, then `rest`. */
    const book = (lines: string[], rest: Row[] = []): WvOlBlock[] => {
        const rows: Row[] = [[2, "Contents", "heading", 740], ...lines.map((t, k): Row => [2, t, "paragraph", 700 - 14 * k]), ...rest];
        return rows.map(([p, text, type = "heading", y = 600], i) => ({ i, type, text, pageRects: [[p, 72, y, 400, y + 12]] }));
    };
    const read = (lines: string[], rest: Row[] = [], pages: any[] = PG()) => wvOlContents(book(lines, rest), pages)!;

    const levels: Array<[string, string[], number[]]> = [
        ["Roman, letters (C. after B.), numbers", ["I. Drops 5", "A. Impact 6", "B. Splash 9", "C. Rebound 12", "1. Height 13", "II. Films 20", "A. Draining 21", "III. Sprays 40"], [0, 1, 1, 1, 2, 0, 1, 0]],
        ["letters under a section", ["1 Drops 5", "1.2 Impact 6", "a. Slow drops 7", "b. Fast drops 8", "2 Films 20"], [0, 1, 2, 2, 0]],
        ["numbers under chapters", ["Chapter 1 Drops 5", "1. Impact 5", "2. Splash 9", "Chapter 2 Films 20", "1. Draining 20"], [0, 1, 1, 0, 1]],
        ["Roman under chapters", ["Chapter 1 Drops 5", "I. Impact 5", "II. Splash 9", "Chapter 2 Films 20", "I. Draining 20"], [0, 1, 1, 0, 1]],
        ["section signs", ["Chapter 1 Drops 5", "§ 1. Impact 5", "§ 2. Splash 9", "Chapter 2 Films 20", "§ 3. Draining 20"], [0, 1, 1, 0, 1]],
        ["parts", ["Part I Water 3", "1 Drops 5", "1.1 Impact 6", "Part II Oil 40", "2 Films 41"], [0, 1, 2, 0, 1]],
        ["appendices", ["1 Drops 5", "2 Films 20", "3 Sprays 40", "Appendices 90", "A. Tables of data 90", "B. Invented constants 94"], [0, 0, 0, 0, 1, 1]],
        ["a lettered appendix without a dot", ["1 Drops 5", "1.1 Impact 6", "B Comparison of tanks 80", "B.1 Water 80", "Notes on glycerol 82", "B.2 Oil 84"], [0, 1, 0, 1, 1, 1]],
        ["unnumbered lines in a chapter", ["1 Drops 5", "1.1 Impact 6", "Summary of impact 10", "1.2 Splash 11", "Problems 15", "2 Films 20", "2.1 Draining 21", "Problems 30", "3 Sprays 40"], [0, 1, 1, 1, 1, 0, 1, 1, 0]],
        ["numbers from 1 again", ["DROPS AT REST 4", "1. Impact 5", "2. Splash 9", "FILMS AT REST 20", "1. Draining 20", "2. Rupture 25", "SPRAYS AT REST 40", "1. Nozzles 40", "2. Angles 45"], [0, 1, 1, 0, 1, 1, 0, 1, 1]],
        ["a number before the first chapter", ["1 How to read this book 1", "Chapter 1 Drops 5", "Chapter 2 Films 20"], [0, 0, 0]],
    ];
    for (const [name, lines, want] of levels) it("levels: " + name, () => expect(read(lines).entries.map((e) => e.level)).to.deep.equal(want));
    // ... tests 14 to 18 here
    const lineCases: Array<[string, string[], string[]]> = [
        ["a label and its title, two paragraphs", ["Chapter 1", "Drops at rest 5", "Chapter 2", "Films at rest 20", "Sprays at rest 40"], ["Chapter 1 Drops at rest 5", "Chapter 2 Films at rest 20", "Sprays at rest 40"]],
        ["a chapter without a page", ["Chapter 3 Kinematics", "3.1 Rigid motion 50", "Chapter 4 Dynamics 60", "4.1 Forces 61"], ["Chapter 3 Kinematics 50", "3.1 Rigid motion 50", "Chapter 4 Dynamics 60", "4.1 Forces 61"]],
        ["an unnumbered line without a page", ["1 Drops 5", "Remarks on the invented tank", "2 Films 20", "3 Sprays 40"], ["1 Drops 5", "2 Films 20", "3 Sprays 40"]],
        ["a paragraph of text", ["1 Drops 5", LONG, "Films at rest 20", "Sprays at rest 40"], ["1 Drops 5", "Films at rest 20", "Sprays at rest 40"]],
        ["the page's own number", ["1 Drops 5", "7", "Films at rest 20", "Sprays at rest 40"], ["1 Drops 5", "Films at rest 20", "Sprays at rest 40"]],
        ["a line of numbers", ["1 Drops 5", "4 17", "Films at rest 20", "Sprays at rest 40"], ["1 Drops 5", "Films at rest 20", "Sprays at rest 40"]],
        ["a list of figures under its title", ["1 Drops 5", "2 Films 20", "3 Sprays 40", "List of Figures", "1.1 Drop on a plate 45"], ["1 Drops 5", "2 Films 20", "3 Sprays 40"]],
        ["a list that starts low again", ["1 Drops 5", "2 Films 20", "3 Sprays 40", "4 Jets 60", "5 Waves 80", "1 A drop on a plate 7", "2 A film on a wire 9"], ["1 Drops 5", "2 Films 20", "3 Sprays 40", "4 Jets 60", "5 Waves 80"]],
    ];
    for (const [name, lines, want] of lineCases) it("lines: " + name, () => expect(read(lines).entries.map((e) => e.title + " " + e.printed)).to.deep.equal(want));
    it("lines: a word of Roman letters that is no numeral is no page", () => {
        expect(read(["1 Drops 5", "2 Works of civil Engineering 20", "3 Sprays 40"]).entries.map((e) => e.printed)).to.not.include("civil");
    });
    it("pages: a second page is read, body text and a later table are not, nor a Contents in the middle of the book", () => {
        const four = ["1 Drops 5", "2 Films 20", "3 Sprays 40", "4 Jets 60"];
        const P = "paragraph";
        expect(read(four.slice(0, 3), [[3, "4 Jets 60", P], [3, "5 Waves 80", P]]).parsed).to.equal(5);
        expect(read(four, [[3, LONG, P], [4, LONG, P], [5, LONG, P], [8, "Water 998", P], [8, "Glycerol 1260", P], [8, "Ethanol 789", P]]).parsed).to.equal(4);
        expect(read(four, [[3, "We saw it first in 1987", P], [3, LONG, P], [3, LONG, P], [3, LONG, P], [4, LONG, P]]).parsed).to.equal(4);
        expect(wvOlContents(book(four).map((b) => ({ ...b, pageRects: [[40, ...(b.pageRects as number[][])[0].slice(1)]] })), PG())).to.equal(null);
    });
    it("landing: the heading before the running head, a title inside a paragraph, never on a part of a title", () => {
        const lines = ["1 Impact of drops 10", "2 Breakup of liquid sheets 20", "3 On the use of the balance 30", "4 Drops 40", "5 Splash of rain 50", "6 Invented tables 400"];
        const rest: Row[] = [[15, "Impact of drops", "paragraph", 760], [15, "1 Impact of drops"], [25, "Part two of this book: breakup of liquid sheets in still air. " + LONG, "paragraph"],
            [35, "On the use of a pump"], [45, "We then saw drops fall", "paragraph"], [55, "5 Splash of rain"]];
        const e = read(lines, rest).entries;
        expect(e.map((x) => x.landed)).to.deep.equal([true, true, false, false, true, false]);
        expect(e[0].position).to.deep.equal({ pageIndex: 15, rects: [[72, 600, 400, 612]] });
        expect(e[1].position, "no first line: the page's top").to.deep.equal({ pageIndex: 25, rects: [[0, 792, 0, 792]] });
        expect(e[5].pageIndex, "past the end").to.equal(null);
        const withLine = book(lines, rest).map((b) => ((b.pageRects as number[][])[0][0] === 25 ? { ...b, line: [25, 72, 700, 540, 712] } : b));
        expect(wvOlContents(withLine, PG())!.entries[1].position).to.deep.equal({ pageIndex: 25, rects: [[72, 700, 540, 712]] });
    });
    it("landing: labels that begin again count once, the first time; wrong labels lose to the offset", () => {
        const lines = ["1 Impact of drops 10", "2 Breakup of sheets 20", "3 Draining of films 30", "4 Splash of rain 50"];
        const heads: Row[] = [[15, "1 Impact of drops"], [25, "2 Breakup of sheets"], [35, "3 Draining of films"], [55, "4 Splash of rain"]];
        const twice = read(lines, heads, PG((k) => (k < 6 ? "" : String(k < 80 ? k - 5 : k - 79))));
        expect([twice.mapping, twice.landed]).to.deep.equal(["page labels", 4]);
        const wrong = read(lines, [[9, "Impact of drops", "paragraph"], ...heads], PG((k) => String(k + 1)));
        expect([wrong.mapping, wrong.landed]).to.deep.equal(["offset 6", 4]);
    });
    it("drift: the nearest heading of the same title, numbered or not; none on two entries' support", () => {
        const lines = ["1 Impact of drops 10", "2 Breakup of sheets 20", "3 Draining of films 40", "4 Splash of rain 60", "5 Waves in canals 80"];
        const ok = read(lines, [[15, "1 Impact of drops"], [25, "2 Breakup of sheets"], [45, "3 Draining of films"], [63, "Splash of rain"], [67, "4 Splash of rain"], [88, "The shape of jets"]]);
        expect([ok.mapping, ok.landed, ok.entries[3].pageIndex, ok.entries[4].landed]).to.deep.equal(["offset 6", 4, 63, false]);
        const weak = read(lines.slice(0, 4), [[15, "1 Impact of drops"], [25, "2 Breakup of sheets"], [48, "3 Draining of films"], [70, "4 Splash of rain"]]);
        expect([weak.landed, weak.pass]).to.deep.equal([2, false]);
    });
    const tree = (lines: string[], at: Array<[number, string]>) => flat(wvOutlineBuild([], book(lines, at.map(([p, t]): Row => [p, t, "paragraph"])), PG(), {}));
    it("tree: a Part and a section that did not land", () => {
        expect(tree(["Part I Water 3", "1 Drops at rest 5", "1.1 Slow drops 6", "1.2 Fast drops 8", "2 Films at rest 20", "Part II Oil 40", "3 Sprays at rest 41"],
            [[10, "1 Drops at rest"], [13, "1.2 Fast drops"], [25, "2 Films at rest"], [45, "Part II Oil"], [46, "3 Sprays at rest"]]))
            .to.deep.equal([["1 Drops at rest", 0], ["1.2 Fast drops", 1], ["2 Films at rest", 0], ["Part II Oil", 0], ["3 Sprays at rest", 1]]);
    });
    it("tree: numbers begin again under each letter; Roman chapters are the numbered ones", () => {
        const at: Array<[number, string]> = [[10, "I. Drops at rest"], [11, "A. Slow impact"], [12, "1. On glass"], [13, "2. On steel"], [15, "B. Fast impact"], [16, "1. On paper"], [25, "II. Films at rest"], [26, "A. Thin films"], [45, "III. Sprays at rest"]];
        expect(tree([...at.map(([p, t]) => t + " " + (p - 5)), "Sources of pictures 50", "Makers of tanks 52", "Names of ships 54"], at))
            .to.deep.equal(at.map(([, t], k) => [t, [0, 1, 2, 2, 1, 2, 0, 1, 0][k]]));
    });
    it("tree: sections of a chapter the Contents lacks go up", () => {
        const at: Array<[number, string]> = [[9, "DROPS AT REST"], [10, "1. Impact on glass"], [14, "2. Impact on steel"], [25, "1. Draining of films"], [30, "2. Rupture of films"], [45, "1. Nozzles at work"], [50, "2. Angles of sprays"]];
        expect(tree(at.map(([p, t]) => t + " " + (p - 5)), at)).to.deep.equal(at.map(([, t], k) => [t, [0, 1, 1, 0, 0, 0, 0][k]]));
    });
    it("tree: chapters Zotero nested under the first one are not Extracted's chapters", () => {
        const T = ["Impact of drops", "Breakup of sheets", "Draining of films"];
        const blocks = book(T.map((t, k) => t + " " + 10 * (k + 1)), T.map((t, k): Row => [15 + 10 * k, t]));
        const n = blocks.length;
        for (const b of blocks.slice(n - 2)) (b.pageRects as number[][])[0][4] = 609;      // smaller: rule 7 leaves them nested
        const cat = [{ title: T[0], ref: [n - 3], children: [{ title: T[1], ref: [n - 2] }, { title: T[2], ref: [n - 1] }] }];
        expect(flat(wvOutlineBuild(cat, blocks, PG(), {}))).to.deep.equal(T.map((t) => [t, 0]));
    });
    it("blocks with no box break nothing", () => {
        const b = (i: number, type: string, text: string, pageRects: any[]): WvOlBlock => ({ i, type, text, pageRects });
        const blocks = [b(0, "heading", "1 Introduction", [[0, 72, 600, 400, 612]]), b(1, "heading", "Open questions", []), b(2, "heading", "Slow drops", []),
            b(3, "paragraph", LONG, []), b(4, "paragraph", "References", [])];
        expect(flat(wvOutlineBuild([], blocks, PG().slice(0, 5), {})).map(([t]) => t)).to.deep.equal(["1 Introduction", "Open questions", "Slow drops", "References"]);
        const lines = book(["1 Drops 5", "2 Films 20", "3 Sprays 40"]);
        expect(wvOlContents([...lines, b(lines.length, "paragraph", "Ghost drops 12", [])], PG())!.parsed).to.equal(3);
    });
});
