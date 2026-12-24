// Node-tier unit tests for outline rules no test reached (outline6 P1, 2026-12-19; outlinefix140 A5,
// 2026-12-20): rule 16's numbered reference lists, rule 13's second clause, rule 14's italic lead-ins,
// rule 17's web addresses, rule 19's skipped and placed bookmarks, and "Embedded first" on its true side.
// Each test fails when its rule is cut (checked on cut copies of the lib, outlinefix140 REPORT.md).
// Synthetic documents: a few short made-up lines and their boxes, the shapes the rules read. Of these
// cases, rule 16 (numbered lists starting at 1), rule 14's italic lead-ins and rule 19's anchor names,
// missing destinations and back matter occur in real packs (685 measured); rule 13's second clause,
// rule 17's web addresses, rule 19's bare label line and "Embedded first" did not, and are shaped on the code.
import { assert } from "chai";
import { wvOutlineBuild, wvOlRefListStart, wvOlRunIns, wvOlLostSpaces } from "../../src/lib/outline-build";
import type { WvOlBlock, WvOlNode } from "../../src/lib/outline-build";
import { wvOutlineFromSdt } from "../../src/lib/outline-sdt";

const pagesOf = (n: number) => Array.from({ length: n }, () => ({ viewRect: [0, 0, 612, 792] }));
const flat = (tree: WvOlNode[]): Array<[string, number]> => {
    const o: Array<[string, number]> = [];
    const w = (l: WvOlNode[], d: number) => { for (const n of l) { o.push([n.title, d]); w(n.items, d + 1); } };
    w(tree, 0);
    return o;
};
const titles = (tree: WvOlNode[]) => flat(tree).map((e) => e[0]);
const BODY = "Body text of the paper, long enough to be a paragraph of it and nothing else.";

/** Summary blocks in reading order: [type, text, page, y] (y: the line's bottom, from the page's bottom). */
const doc = (rows: Array<[string, string, number, number?]>): WvOlBlock[] =>
    rows.map(([type, text, page, y = 300], i) => ({ i, type, text, pageRects: [[page, 72, y, type === "heading" ? 300 : 540, y + 12]] }));

describe("outline rule 16: a numbered reference list with no title gets a References entry", function () {
    const ref = (n: number) => "[" + n + "] A. Author" + n + ", J. Fluid Mech. " + (10 + n) + ", " + (100 + n) + " (19" + (70 + n) + ").";
    const paper = (first: number): WvOlBlock[] => doc([
        ["heading", "1 Introduction", 0, 700], ["paragraph", BODY, 0], ["paragraph", BODY, 1], ["paragraph", BODY, 2],
        ["heading", "2 Conclusions", 3, 700], ["paragraph", BODY, 3], ["paragraph", BODY, 3, 200], ["paragraph", BODY, 4, 600],
        ...[0, 1, 2, 3, 4].map((k): [string, string, number, number] => ["paragraph", ref(first + k), 4, 500 - 40 * k]),
    ]);

    it("a list starting at [1]: its first entry, and a References entry there", function () {
        const blocks = paper(1);
        assert.strictEqual(wvOlRefListStart(blocks), blocks[8]);
        const t = wvOutlineBuild([], blocks, pagesOf(5), {});
        assert.deepEqual(titles(t), ["1 Introduction", "2 Conclusions", "References"]);
        assert.deepEqual(t[2].position, { pageIndex: 4, rects: [[72, 512, 72, 512]] });
    });

    it("a list starting at [5] (a list's later part): no References entry", function () {
        const blocks = paper(5);
        assert.isNull(wvOlRefListStart(blocks));
        assert.deepEqual(titles(wvOutlineBuild([], blocks, pagesOf(5), {})), ["1 Introduction", "2 Conclusions"]);
    });

    it("one list block, \"1.\" labels: found when it starts at 1, not at 7", function () {
        const items = (first: number) => [0, 1, 2, 3, 4].map((k) => (first + k) + ". B. Writer" + k + ", Phys. Fluids " + (3 + k) + ", " + (40 + k) + " (200" + k + ").").join(" ");
        const mk = (first: number) => doc([["heading", "1 Introduction", 0, 700], ["paragraph", BODY, 0], ["paragraph", BODY, 1], ["list", items(first), 2, 400]]);
        const a = mk(1);
        assert.strictEqual(wvOlRefListStart(a), a[3]);
        assert.isNull(wvOlRefListStart(mk(7)));
    });
});

describe("outline rule 13 (second clause): an unnumbered entry with a year after the references heading", function () {
    const LINE = "Smith J. 1999 Bubbles in flow";

    it("after \"References\": left out", function () {
        const blocks = doc([["heading", "1 Introduction", 0, 700], ["paragraph", BODY, 0], ["heading", "2 Results", 1, 700], ["paragraph", BODY, 1],
            ["heading", "References", 2, 700], ["heading", LINE, 2, 600], ["paragraph", BODY, 2, 500]]);
        assert.deepEqual(titles(wvOutlineBuild([], blocks, pagesOf(3), {})), ["1 Introduction", "2 Results", "References"]);
    });

    it("the same line before the references heading stays (the clause is what drops it)", function () {
        const blocks = doc([["heading", "1 Introduction", 0, 700], ["paragraph", BODY, 0], ["heading", LINE, 1, 700], ["paragraph", BODY, 1],
            ["heading", "References", 2, 700], ["paragraph", BODY, 2, 500]]);
        assert.include(titles(wvOutlineBuild([], blocks, pagesOf(3), {})), LINE);
    });
});

describe("outline rule 14: italic lead-ins are run-in headings when a document has no bold ones", function () {
    const para = (i: number, page: number, lead: string, style: string): WvOlBlock => ({
        i, type: "paragraph", text: lead + " " + BODY, pageRects: [[page, 72, 300, 540, 340]],
        lead, leadStyle: style, line: [page, 72, 328, 540, 340],
    });

    it("two italic lead-ins: both", function () {
        const r = wvOlRunIns([para(0, 0, "Bubble formation.", "i"), para(1, 1, "Jet breakup.", "i")], undefined, undefined, pagesOf(4));
        assert.deepEqual(r.map((x) => x.title), ["Bubble formation", "Jet breakup"]);
    });

    it("one italic lead-in alone: none (an emphasis, not a scheme)", function () {
        assert.deepEqual(wvOlRunIns([para(0, 0, "Bubble formation.", "i")], undefined, undefined, pagesOf(4)), []);
    });

    it("bold lead-ins present: those, not the italic ones", function () {
        const r = wvOlRunIns([para(0, 0, "Bubble formation.", "i"), para(1, 1, "Jet breakup.", "i"), para(2, 2, "Drop impact.", "b")], undefined, undefined, pagesOf(4));
        assert.deepEqual(r.map((x) => x.title), ["Drop impact"]);
    });
});

describe("outline rule 17: a lost space is never found inside a web address", function () {
    /** A heading whose text layer gives each word's first letter a 3-pt gap (the word space) and the
     *  character at `at` (an index among the non-space characters) a 2-pt gap: a lost space's shape. */
    const heading = (text: string, at: number) => {
        const items: Array<number | number[]> = [];
        let k = 0, sp = false;
        for (const ch of text) {
            if (ch === " ") { sp = true; continue; }
            items.push(sp ? [3, 5] : k === at ? [2, 5] : 5);
            sp = false; k++;
        }
        return { type: "heading", content: [{ text, anchor: { textMap: [[0, 0, 72, 600, 400, 612, ...items]] } }] };
    };
    const at = (text: string, ch: string) => text.replace(/\s/g, "").indexOf(ch);

    it("the gap inside a plain word is a lost space (the fixture's control)", function () {
        const t = "See the archive bubblejets now";
        assert.deepEqual(wvOlLostSpaces(heading(t, at(t, "j"))), { lost: [at(t, "j")], strong: true });
    });

    it("the same gap inside www.<name>.org: none", function () {
        const t = "See the archive www.bubblejets.org now";
        assert.deepEqual(wvOlLostSpaces(heading(t, at(t, "j"))), { lost: [], strong: false });
    });
});

describe("outline rule 19: good bookmarks as Extracted's skeleton", function () {
    const bm = (title: string, pageIndex: number, y = 700) => ({ title, source: "native", target: { position: { pageIndex, rect: [72, y + 12, 72, y + 12] } }, children: [] });
    /** Ten pages: each title a heading at the top of its page, and a body paragraph on every page. */
    const tenPages = (heads: Array<[string, number, number?]>): WvOlBlock[] => {
        const rows: Array<[string, string, number, number?]> = [];
        for (let p = 0; p < 10; p++) {
            for (const [t, hp, y] of heads) if (hp === p) rows.push(["heading", t, p, y || 700]);
            rows.push(["paragraph", BODY, p, 300]);
        }
        return doc(rows);
    };
    const SECTIONS: Array<[string, number]> = [["Introduction", 0], ["Theory", 2], ["Methods", 4], ["Results", 6], ["Discussion", 8], ["Conclusions", 9]];

    it("a bookmark named like an anchor (\"s12\") is left out", function () {
        const items = SECTIONS.map(([t, p]) => bm(t, p));
        items.splice(2, 0, bm("s12", 3));
        const notes: string[] = [];
        const t = wvOutlineBuild(items, tenPages(SECTIONS), pagesOf(10), {}, notes);
        assert.deepEqual(titles(t), SECTIONS.map((s) => s[0]), notes.join("; "));
    });

    it("a bookmark without a destination in the document is left out", function () {
        const items = SECTIONS.map(([t, p]) => bm(t, p)).concat([bm("Supplementary data", 99)]);
        assert.deepEqual(titles(wvOutlineBuild(items, tenPages(SECTIONS), pagesOf(10), {})), SECTIONS.map((s) => s[0]));
    });

    it("an appendix heading after the References bookmark goes beside it, not under it", function () {
        const S: Array<[string, number]> = [["Introduction", 0], ["Methods", 3], ["Results", 5], ["References", 8]];
        const items = S.map(([t, p]) => bm(t, p));
        const t = wvOutlineBuild(items, tenPages([...S, ["Appendix A. Derivation", 9]]), pagesOf(10), {});
        assert.deepEqual(flat(t), [["Introduction", 0], ["Methods", 0], ["Results", 0], ["References", 0], ["Appendix A. Derivation", 0]]);
    });

    it("a file-name bookmark takes its heading with the bare number line before it", function () {
        const items = [bm("01.0_pp_1_4_Introduction", 0), bm("02.0_pp_5_9_Fluid_statics", 2), bm("03.0_pp_10_14_Fluid_dynamics", 5), bm("04.0_pp_15_20_Waves", 8)];
        const blocks = tenPages([["Introduction", 0], ["2", 2, 720], ["Fluid statics", 2, 690], ["Fluid dynamics", 5], ["Waves", 8]]);
        assert.deepEqual(titles(wvOutlineBuild(items, blocks, pagesOf(10), {})), ["Introduction", "2 Fluid statics", "Fluid dynamics", "Waves"]);
    });
});

describe("outline2.13: Embedded first, when Extracted disagrees with good bookmarks", function () {
    // Raw SDT blocks for wvOutlineFromSdt (outline-build-213.unit.ts's reader shape).
    const raw = (type: string, text: string, page: number, y: number) => ({ type, anchor: { pageRects: [[page, 72, y, 400, y + 12]] }, content: [{ text }] });
    const reader = (outline: unknown[], blocks: unknown[], pages: unknown[]) => ({
        getCatalog: async () => ({ outline, pages }), getTopLevelBlockCount: () => blocks.length, getBlocks: async (a: number, b: number) => blocks.slice(a, b + 1),
    });
    const blocks = [
        raw("heading", "Cover", 0, 700), raw("paragraph", BODY, 0, 300), raw("paragraph", BODY, 1, 300),
        raw("heading", "Chapter One", 2, 700), raw("paragraph", BODY, 2, 300), raw("paragraph", BODY, 3, 300),
        raw("heading", "Chapter Two", 4, 700), raw("paragraph", BODY, 4, 300), raw("paragraph", BODY, 5, 300),
        raw("heading", "Chapter Three", 6, 700), raw("paragraph", BODY, 6, 300), raw("paragraph", BODY, 7, 300),
        raw("paragraph", BODY, 8, 300), raw("heading", "Index", 9, 700), raw("paragraph", BODY, 9, 300),
    ];
    const at = (title: string, pageIndex: number, ref?: number) => ({ title, source: "native", target: { position: { pageIndex } }, ref: ref == null ? undefined : [ref], children: [] });

    it("most bookmarks' destinations broken (their headings found): Embedded is shown first", async function () {
        // The chapters' destinations point past the end; Zotero found their headings (ref). Extracted keeps the
        // bookmarks with a destination (rule 8) and fills nothing under the Cover: 2 of 5 on their page.
        const outline = [at("Cover", 0), at("Chapter One", 99, 3), at("Chapter Two", 99, 6), at("Chapter Three", 99, 9), at("Index", 9)];
        const d = await wvOutlineFromSdt(reader(outline, blocks, pagesOf(10)), {});
        assert.deepEqual(titles(d.embedded), ["Cover", "Chapter One", "Chapter Two", "Chapter Three", "Index"]);
        assert.deepEqual(titles(d.extracted), ["Cover", "Index"]);
        assert.isTrue(d.embeddedFirst);
        assert.include(d.notes, "embedded first: 2 of 5 bookmarks have an Extracted entry on their page");
    });

    it("the same bookmarks with their destinations: Extracted agrees, Embedded is not first", async function () {
        const outline = [at("Cover", 0), at("Chapter One", 2, 3), at("Chapter Two", 4, 6), at("Chapter Three", 6, 9), at("Index", 9)];
        const d = await wvOutlineFromSdt(reader(outline, blocks, pagesOf(10)), {});
        assert.isFalse(d.embeddedFirst);
    });
});
