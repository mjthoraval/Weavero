// Node-tier unit tests for outline rules no test reached (outline6 P1, 2026-12-19; outlinefix140 A5,
// 2026-12-20): rule 16's numbered reference lists, rule 13's second clause, rule 14's italic lead-ins,
// rule 17's web addresses, rule 19's skipped and placed bookmarks, and "Embedded first" on its true side.
// Each test fails when its rule is cut (checked on cut copies of the lib, outlinefix140 REPORT.md).
// Synthetic documents: a few short made-up lines and their boxes, the shapes the rules read. Of these
// cases, rule 16 (numbered lists starting at 1), rule 14's italic lead-ins and rule 19's anchor names,
// missing destinations and back matter occur in real packs (685 measured); rule 13's second clause,
// rule 17's web addresses, rule 19's bare label line and "Embedded first" did not, and are shaped on the code.
import { assert } from "chai";
import { wvOlNumbering, wvOutlineBuild, wvOlRefListStart, wvOlRunIns, wvOlLostSpaces, wvOlRefListStartOf } from "../../src/lib/outline-build";
import type { WvOlBlock, WvOlNode } from "../../src/lib/outline-build";
import { wvOutlineFromSdt, wvOlNameFromHeadings, wvOlReadAllBlocks } from "../../src/lib/outline-sdt";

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
    it("References before an appendix; never from a footer; never twice", function () {
        const two: Array<[string, string, number, number?]> = [["heading", "1 Introduction", 0, 700], ["paragraph", BODY, 0], ["heading", "2 Results", 1, 700], ["paragraph", BODY, 1]];
        const t = (more: Array<[string, string, number, number?]>) => titles(wvOutlineBuild([], doc([...two, ...more]), pagesOf(6), {}));
        const APP: [string, string, number, number] = ["heading", "Appendix A. Tables", 4, 700];
        assert.deepEqual(t([["paragraph", "References", 2, 400], ["paragraph", BODY, 2], APP]), ["1 Introduction", "2 Results", "References", "Appendix A. Tables"]);
        assert.deepEqual(t([["paragraph", BODY, 2], ["paragraph", BODY, 2], ...[1, 2, 3, 4, 5].map((k): [string, string, number, number] => ["paragraph", ref(k), 3, 600 - 40 * k]), APP]),
            ["1 Introduction", "2 Results", "References", "Appendix A. Tables"]);
        assert.deepEqual(t([["paragraph", "References", 2, 10]]), ["1 Introduction", "2 Results"]);
        assert.deepEqual(t([["heading", "References", 2, 700], ["paragraph", BODY, 2], ["paragraph", "References", 3, 400]]), ["1 Introduction", "2 Results", "References"]);
    });
    it("captions, a list in the first half, scattered footnotes, a procedure: no list; references without initials: one", function () {
        type R = [string, string, number, number?];
        const body = (n: number): R[] => Array.from({ length: n }, (): R => ["paragraph", BODY, 1]);
        const refs = (f: (k: number) => string, type = "paragraph"): R[] => [1, 2, 3, 4, 5].map((k): R => [type, f(k), 2, 600 - 40 * k]);
        const start = (rows: R[]) => wvOlRefListStart(doc([["heading", "1 Introduction", 0, 700], ...rows]));
        assert.isNull(start([...body(6), ...refs((k) => "Fig. " + k + ". Data of A. Winter, J. Drops 1" + k + ", 10" + k + " (197" + k + ").", "caption")]));
        assert.isNull(start([...refs(ref), ...body(8)]));
        assert.isNull(start([...body(18), ...[1, 2, 3, 4].flatMap((k): R[] => [["paragraph", ref(k), 2], ...body(3)])]));
        assert.isNull(start([...body(2), ["list", "1. Clean the plate. 2. Fill the syringe. 3. Release the drop. 4. Record the impact.", 2]]));
        const found = start([...body(7), ...refs((k) => "[" + k + "] Drop Institute, Handbook of invented drops, 199" + k + ".")]);
        assert.strictEqual(found && found.i, 8);
    });

    it("second reading: the block is the one in the first entry's column, on its page", function () {
        const at = (i: number, type: string, box: number[]): WvOlBlock => ({ i, type, text: BODY, pageRects: [box] });
        const blocks = [at(0, "paragraph", [0, 50, 300, 290, 690]), at(1, "paragraph", [1, 50, 300, 290, 690]), at(2, "paragraph", [3, 50, 300, 290, 690]), at(3, "list", [3, 310, 380, 550, 500])];
        const es = [1, 2, 3, 4].map((k) => ({ text: k + " A. Winter 199" + k, rects: [[3, 310, 500 - 20 * k, 550, 520 - 20 * k]] }));
        assert.deepEqual(wvOlRefListStartOf(es, blocks), { i: 3, box: [3, 310, 480, 550, 500] });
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
    // A scan's text layer loses spaces and letters, and the bookmarks were read from it apart: each section was there twice.
    it("a bookmark and its heading that lost their spaces at other places are one entry", function () {
        const items = [bm("1.1. Colours of mil lwater", 0), bm("1.2. Weights ofthe largest stones", 2), bm("1.3. Divisio Innto equal parts", 4), bm("1. 4. Results of the tests", 6), bm("1.5. Summary", 8), bm("1. 5.1 Weirs", 9)];
        const heads: Array<[string, number]> = [["1.1. Coloursof mill water", 0], ["1.2. Weightsof the largeststones", 2], ["1.3. Division Into equal parts", 4], ["1.4. Results of the tests", 6], ["1.5. Summary", 8], ["1.5.1 Weirs", 9]];
        assert.deepEqual(flat(wvOutlineBuild(items, tenPages(heads), pagesOf(10), {})).map((e) => e[0]), items.map((i) => i.title));
    });
    it("a heading alike but with another number, or with no number and other letters, is a section of its own", function () {
        const items = [bm("1.1. Impact of drops", 0), bm("1.2. Films", 3), bm("1.3. Results", 6), bm("1.4. Summary", 8)];
        const heads: Array<[string, number, number?]> = [["1.1. Impact of drops", 0], ["1.1.1. Impact of drop", 0, 500], ["1.2. Films", 3], ["Thin flat films", 3, 500], ["Thin fast films", 3, 400], ["1.3. Results", 6], ["1.4. Summary", 8]];
        assert.deepEqual(titles(wvOutlineBuild(items, tenPages(heads), pagesOf(10), {})), ["1.1. Impact of drops", "1.1.1. Impact of drop", "1.2. Films", "Thin flat films", "Thin fast films", "1.3. Results", "1.4. Summary"]);
    });
    it("a web link among the bookmarks is left out", function () {
        const items: any[] = SECTIONS.map(([t, p]) => bm(t, p));
        items.push({ title: "Journal home page", source: "native", target: { url: "https://example.org/" }, children: [] });
        assert.deepEqual(titles(wvOutlineBuild(items, tenPages(SECTIONS), pagesOf(10), {})), SECTIONS.map((s) => s[0]));
    });

    it("a bookmark takes its heading's number, and keeps the publisher's own letter case", function () {
        const heads: Array<[string, number]> = [["INTRODUCTION", 0], ["2. Theory", 2], ...SECTIONS.slice(2)];
        assert.deepEqual(titles(wvOutlineBuild(SECTIONS.map(([t, p]) => bm(t, p)), tenPages(heads), pagesOf(10), {})),
            ["Introduction", "2. Theory", "Methods", "Results", "Discussion", "Conclusions"]);
    });

    it("a heading named like a far bookmark is filled in; a heading of the reference list is not", function () {
        const S: Array<[string, number]> = [["Introduction", 0], ["Methods", 2], ["Results", 4], ["Discussion", 6], ["References", 8]];
        const t = wvOutlineBuild(S.map(([x, p]) => bm(x, p)), tenPages([...S, ["Discussion", 3], ["Journal articles", 9]]), pagesOf(10), {});
        assert.deepEqual(flat(t), [["Introduction", 0], ["Methods", 0], ["Discussion", 1], ["Results", 0], ["Discussion", 0], ["References", 0]]);
    });

    it("run-in headings are not added to usable bookmarks (rule 14)", function () {
        const blocks = tenPages(SECTIONS).map((b) => (b.type === "paragraph" && (b.pageRects as number[][])[0][0] === 4
            ? { ...b, text: "Sample preparation. " + BODY, lead: "Sample preparation.", leadStyle: "b", line: [4, 72, 303, 540, 312] } : b));
        assert.deepEqual(titles(wvOutlineBuild(SECTIONS.map(([t, p]) => bm(t, p)), blocks, pagesOf(10), {})), SECTIONS.map((s) => s[0]));
    });

    it("file-name bookmarks: a short title, a longer heading, and a title found on two pages", function () {
        const LONG = "Splash of drops on films: a survey of fifty years of careful work";
        const items = [bm("01.0_pp_1_4_Introduction", 0), bm("02.0_pp_5_9_Splash_of_drops_on_films", 2), bm("03.0_pp_10_14_Jets", 5), bm("04.0_pp_15_20_Summary", 8)];
        const blocks = tenPages([["Introduction", 0], ["Summary", 1], [LONG, 2], ["3", 5, 720], ["Jets", 5, 690], ["Summary", 8]]);
        const t = wvOutlineBuild(items, blocks, pagesOf(10), {});
        assert.deepEqual(flat(t), [["Introduction", 0], ["Summary", 1], [LONG, 0], ["3 Jets", 0], ["Summary", 0]]);
        assert.equal(t[3].position!.pageIndex, 8);
    });

    it("a single top bookmark goes only when it is the paper's title, and only when it is alone", function () {
        const T = "Drops in an invented tank";
        const kids = SECTIONS.map(([t, p]) => bm(t, p));
        const under = SECTIONS.map(([t]): [string, number] => [t, 1]);
        assert.deepEqual(flat(wvOutlineBuild([{ ...bm("Report 12", 0), children: kids }], tenPages(SECTIONS), pagesOf(10), { title: T })), [["Report 12", 0], ...under]);
        assert.deepEqual(flat(wvOutlineBuild([{ ...bm(T, 0), children: kids }, bm("Supplement", 9)], tenPages(SECTIONS), pagesOf(10), { title: T })),
            [[T, 0], ...under, ["Supplement", 0]]);
    });

    it("rule 15: bookmarks of the first pages only, no section heading: theirs, without the title", function () {
        const T = "Drops in an invented tank";
        const items = [{ ...bm(T, 0), children: [bm("Slow impact", 1), bm("Fast impact", 2)] }];
        assert.deepEqual(flat(wvOutlineBuild(items, tenPages([[T, 0]]), pagesOf(10), {})), [["Slow impact", 0], ["Fast impact", 0]]);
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
    it("the places of the PDF's own bookmarks; one bookmark alone keeps its title", async function () {
        const own = (title: string, position?: unknown, ref?: number) => ({ title, source: "native", target: position ? { position } : undefined, ref: ref == null ? undefined : [ref], children: [] });
        const bl = [raw("heading", "1 Introduction", 0, 700), raw("paragraph", BODY, 1, 300), { type: "paragraph", content: [{ text: BODY }] }, raw("paragraph", BODY, 2, 300)];
        const d = await wvOutlineFromSdt(reader([own("Point", { pageIndex: 0, rect: [72, 500, 72, 500] }), own("Half a point", { pageIndex: 0, rect: [72, 500] }),
            own("Past the end", { pageIndex: 9, rect: [72, 500, 72, 500] }), own("Paragraph", undefined, 1), own("Paragraph and point", { pageIndex: 1, rect: [72, 600, 72, 600] }, 1)], bl, pagesOf(3)), {});
        assert.deepEqual(d.embedded.map((n) => n.position), [{ pageIndex: 0, rects: [[72, 500, 72, 500]] }, { pageIndex: 0, rects: [[0, 792, 0, 792]] }, null,
            { pageIndex: 1, rects: [[72, 312, 72, 312]] }, { pageIndex: 1, rects: [[72, 600, 72, 600]] }]);
        const one = await wvOutlineFromSdt(reader([own("Cover sheet", { pageIndex: 0 })], bl, pagesOf(3)), {});
        assert.deepEqual(titles(one.embedded), ["Cover sheet"]);
    });
    it("the bookmarks' pages come from the blocks Zotero found when they have no destination; page marks never go first", async function () {
        const found = (title: string, ref: number) => ({ title, source: "native", ref: [ref], children: [] });
        const outline = [found("Cover", 0), at("Chapter One", 99, 3), at("Chapter Two", 99, 6), at("Chapter Three", 99, 9), found("Index", 13)];
        assert.isTrue((await wvOutlineFromSdt(reader(outline, blocks, pagesOf(10)), {})).embeddedFirst);
        const marks = Array.from({ length: 10 }, (_, i) => at("Page " + (i + 2), i));
        assert.isFalse((await wvOutlineFromSdt(reader(marks, blocks.slice(0, 13), pagesOf(10)), {})).embeddedFirst);
    });
});

describe("outline2.10: the heading a bookmark is named from (wvOlNameFromHeadings)", function () {
    const PAGE = { viewRect: [0, 0, 600, 800] };
    const blk = (type: string, page: number, x: number, y: number, text: string) => ({ type, anchor: { pageRects: [[page, x, y, x + 180, y + 12]] }, content: [{ text }] });
    const at = (pageIndex: number, x = 0, y = 800) => ({ pageIndex, rects: [[x, y, x, y]] });
    const named = (dests: Array<WvOlNode["position"]>, blocks: unknown[], pages: unknown[] = [PAGE, PAGE]) => {
        const nodes: WvOlNode[] = dests.map((position) => ({ title: "One label", url: null, position, href: null, items: [] }));
        return { ok: wvOlNameFromHeadings(nodes, blocks, pages), titles: nodes.map((n) => n.title), nodes };
    };

    it("the heading of its own page and column, before any numbered line, never the page's furniture", function () {
        const two = [blk("heading", 0, 72, 600, "1 Introduction"), blk("heading", 1, 72, 600, "2 Methods")];
        assert.deepEqual(named([at(1)], two).titles, ["2 Methods"]);
        assert.deepEqual(named([at(0)], [blk("paragraph", 0, 72, 650, "1. A numbered line"), blk("heading", 0, 72, 600, "Results")]).titles, ["Results"]);
        assert.deepEqual(named([at(0, 320, 500)], [blk("heading", 0, 72, 400, "Left, lower"), blk("heading", 0, 320, 480, "Right column")]).titles, ["Right column"]);
        // Only the page is known: the first in reading order, even with a heading at the page's edge.
        assert.deepEqual(named([at(0)], [blk("heading", 0, 200, 650, "Centred title"), blk("heading", 0, 20, 500, "Margin heading")]).titles, ["Centred title"]);
        const furniture = [blk("heading", 0, 72, 770, "Invented Journal 12"), blk("heading", 0, 72, 700, "View Online"), two[0], blk("heading", 1, 72, 700, "View Online"), two[1]];
        assert.deepEqual(named([at(0), at(1)], furniture).titles, ["1 Introduction", "2 Methods"]);
        assert.deepEqual(named([at(0), at(1)], two, [{}, {}]).titles, ["1 Introduction", "2 Methods"], "pages without their size");
    });
    // test 7 goes here
    it("a block without a usable box is left out; a bookmark without a place names nothing", function () {
        const head = blk("heading", 0, 72, 600, "1 Introduction");
        const odd = [{ type: "heading", content: [{ text: "No box" }] }, { type: "heading", anchor: { pageRects: [[0, 72, NaN, 200, 700]] }, content: [{ text: "Bad box" }] },
            blk("heading", 9, 72, 600, "Past the end"), head];
        assert.deepEqual(named([at(0)], odd).titles, ["1 Introduction"]);
        const none = named([at(0), null], odd);
        assert.deepEqual([none.ok, none.titles], [false, ["One label", "One label"]]);
    });

    it("a page with no heading gives its numbered or bold line; the entry sits on the heading's box, or on the lead-in's own letters", function () {
        const got = named([at(0)], [blk("caption", 0, 72, 700, "A Figure of drops"), blk("paragraph", 0, 72, 600, "2. Methods of the tank")]);
        assert.deepEqual([got.ok, got.titles], [true, ["2. Methods of the tank"]]);
        const map = (lines: unknown[]) => ({ textMap: JSON.stringify(lines) });
        const w = (n: number) => Array.from({ length: n }, () => 10);
        const head = { type: "heading", anchor: { pageRects: [[0, 72, 600, 252, 612]] }, content: [{ text: "Method", anchor: map([[0, 1, 80, 601, 140, 611, ...w(6)]]) }] };
        assert.deepEqual(named([at(0)], [head]).nodes[0].position, { pageIndex: 0, rects: [[72, 600, 252, 612]] });
        // A bold lead-in that goes on over the page's end: its letters on the first page only.
        const lead = { type: "paragraph", anchor: { pageRects: [[0, 50, 100, 300, 112], [1, 50, 700, 300, 712]] }, content: [
            { text: "Experimental setup.", style: { bold: true }, anchor: map([[0, 1, 50, 100, 300, 112, ...w(12)], [1, 1, 50, 700, 300, 712, ...w(6)]]) }, { text: " The drops fall from a needle." }] };
        const l = named([at(0)], [lead]).nodes[0];
        assert.deepEqual([l.title, l.position], ["Experimental setup", { pageIndex: 0, rects: [[50, 100, 170, 112]] }]);
    });
});

describe("the structure data's blocks, one chunk at a time (wvOlReadAllBlocks)", function () {
    it("reads each chunk of the index in order, and nothing from an empty pack", async function () {
        const asked: number[][] = [], all = ["a", "b", "c", "d", "e"];
        const getBlocks = async (a: number, b: number) => { asked.push([a, b]); return all.slice(a, b + 1); };
        assert.deepEqual(await wvOlReadAllBlocks({ index: { chunkBlockStarts: [0, 2, 5] }, getBlocks }), all);
        assert.deepEqual(asked, [[0, 1], [2, 4]]);
        assert.deepEqual(await wvOlReadAllBlocks({ getTopLevelBlockCount: () => 0, getBlocks }), []);
        assert.lengthOf(asked, 2);
    });
});

describe("outline: the article \"A\" at a title's start is no section number", function () {
    it("a second line starting with it is joined, a sentence starting with it is left out", function () {
        const H = "heading", P = "paragraph";
        assert.deepEqual(titles(wvOutlineBuild([], doc([[H, "Impact of a drop on", 1, 650], [H, "a heated plate", 1, 630], [P, BODY, 1],
            [H, "A small drop falls slowly through the warm oil.", 2, 600], [P, BODY, 2], [H, "A Thin films", 3, 600], [P, BODY, 3]]), pagesOf(5), {})),
            ["Impact of a drop on a heated plate", "A Thin films"]);
        assert.deepEqual(["A small drop", "a heated plate", "A Thin films", "A. small drops", "A"].map(wvOlNumbering), [[], [], ["A"], ["A"], ["A"]]);
    });
});

describe("outline rule 20: a heading on three lines", function () {
    it("is one entry, all three lines lit", function () {
        const H = "heading";
        const t = wvOutlineBuild([], doc([[H, "Motion of the drops", 1, 650], [H, "of water on", 1, 630], [H, "heated plates", 1, 610], ["paragraph", BODY, 1]]), pagesOf(4), {});
        assert.deepEqual(titles(t), ["Motion of the drops of water on heated plates"]);
        assert.lengthOf(t[0].position!.rects, 3);
    });
});

describe("outline rule 9: one heading of the sequence lost", function () {
    const lv = (t: string[]) => flat(wvOutlineBuild([], doc(t.map((x, p): [string, string, number, number] => ["heading", x, p, 600])), pagesOf(12), {})).map((e) => e[1]);
    it("a Roman one: the letters after the next stay under it", function () {
        assert.deepEqual(lv(["I. DROPS", "II. FILMS", "A. Thin", "B. Thick", "IV. SPRAYS", "A. Cold", "B. Hot"]), [0, 0, 1, 1, 0, 1, 1]);
    });
    it("a letter: the next one stays under its section", function () {
        assert.deepEqual(lv(["I. DROPS", "A. Thin", "C. Thick", "D. Wide", "II. SPRAYS"]), [0, 1, 1, 1, 0]);
    });
});

describe("outline rule 15: a bookmark past the end of the file", function () {
    it("gives no entry", function () {
        const bm = (title: string, pageIndex: number) => ({ title, source: "native", target: { position: { pageIndex } }, children: [] });
        assert.deepEqual(titles(wvOutlineBuild([bm("Slow impact", 1), bm("Fast impact", 2), bm("Lost part", 99)], doc([["paragraph", BODY, 0]]), pagesOf(10), {})), ["Slow impact", "Fast impact"]);
    });
});

describe("outline rules 20 and 3: which heading lines make one title", function () {
    const H = "heading", P = "paragraph";
    it("joined just below, in lower case; not a credit line, another column or another page", function () {
        const t = titles(wvOutlineBuild([], doc([[H, "1 Introduction", 0, 600], [P, BODY, 0],
            [H, "Finding bubbles", 1, 650], [H, "inside small tanks", 1, 630], [P, BODY, 1],
            [H, "Bulles de savon", 2, 650], [H, "r\u00e9alis\u00e9 avec Rose Winter", 2, 630], [P, BODY, 2],
            [H, "Methods for", 3, 100], [H, "the wide drops", 3, 690], [P, BODY, 3],
            [H, "Effects of", 4, 650], [H, "the old pump", 5, 630], [P, BODY, 5]]), pagesOf(7), {}));
        assert.deepEqual(t, ["1 Introduction", "Finding bubbles inside small tanks", "Bulles de savon", "r\u00e9alis\u00e9 avec Rose Winter",
            "Methods for", "the wide drops", "Effects of", "the old pump"]);
    });
    it("the third line of a heading is never lost", function () {
        const t = titles(wvOutlineBuild([], doc([[H, "Motion of the drops", 1, 650], [H, "of water on", 1, 630], [H, "heated plates", 1, 610], [P, BODY, 1]]), pagesOf(4), {}));
        assert.include(t.join(" "), "heated plates");
    });
    it("only a bare chapter label takes the next heading, on its own page", function () {
        const blocks = doc([[H, "Concluding remarks", 0, 700], [H, "Notes on tanks", 0, 600], [P, BODY, 0], [H, "Chapter 1 Results", 1, 700], [H, "Wide tanks", 1, 600], [P, BODY, 1],
            [H, "CHAPTER THREE", 2, 700], [H, "DEEP TANKS", 3, 700], [P, BODY, 3], [H, "Chapter 4 Films", 4, 700]]);
        assert.deepEqual(titles(wvOutlineBuild([{ title: "Chapter 4 Films", ref: [9] }], blocks, pagesOf(6), {})),
            ["Concluding remarks", "Chapter 1 Results", "CHAPTER THREE", "Chapter 4 Films"]);
    });
});

describe("outline rules 1 and 2: the title's lines and the authors, on the first two pages only", function () {
    it("the title's second line goes; short, late or spaced headings stay", function () {
        const P: [string, string, number] = ["paragraph", BODY, 0];
        const blocks = doc([["heading", "Impact of drops", 0, 700], ["heading", "Invented Tank", 0, 660], P, ["heading", "摘 要", 0, 500], P, P,
            ["heading", "Invented tank", 1, 600], ["paragraph", BODY, 1], ["heading", "Drops in the invented tank", 4, 600], ["paragraph", BODY, 4],
            ["heading", "Rose Winter", 5, 600], ["paragraph", BODY, 5]]);
        assert.deepEqual(titles(wvOutlineBuild([], blocks, pagesOf(8), { title: "Impact of drops in an invented tank", creators: [{ lastName: "Winter", firstName: "Rose" }] })),
            ["摘 要", "Invented tank", "Drops in the invented tank", "Rose Winter"]);
    });
});

describe("outline rules 12 and 13: headings that only look like a sentence or a reference", function () {
    const build = (heads: string[]) => wvOutlineBuild([], doc(heads.flatMap((t, p): Array<[string, string, number, number]> => [["heading", t, p, 600], ["paragraph", BODY, p, 300]])), pagesOf(12), {});
    it("an ellipsis, title case with a period, a numbered sentence, a name with a year", function () {
        const keep = ["What happens when the drop falls ...", "The Breakup of Liquid Sheets in Spray Booths.", "3.2 The drops then spread over the whole plate.", "The splashes of Winter, A. B. in 1908"];
        assert.deepEqual(titles(build(keep)), keep);
    });
    it("the references region goes on after an unnumbered heading in it", function () {
        assert.deepEqual(titles(build(["1 Introduction", "References", "Books", "Winter J. 1999 Bubbles in flow"])), ["1 Introduction", "References", "Books"]);
    });
    it("\"Section N.M\" is one level under \"Section N\"", function () {
        assert.deepEqual(flat(build(["Section 1 Drops", "Section 1.1 Slow drops", "Section 2 Films"])), [["Section 1 Drops", 0], ["Section 1.1 Slow drops", 1], ["Section 2 Films", 0]]);
    });
});

describe("outline rule 10: out of sequence, missing, or neither", function () {
    const H = "heading", P = "paragraph";
    const run = (rows: Array<[string, string]>, n = 12, notes: string[] = []) => titles(wvOutlineBuild([], doc(rows.map(([k, t], p): [string, string, number, number] => [k, t, p, 600])), pagesOf(n), {}, notes));
    const heads = (...t: string[]) => t.map((x): [string, string] => [H, x]);
    it("strays inside and after the sequence go, by the letter case of most sections", function () {
        const notes: string[] = [];
        assert.deepEqual(run(heads("1. INTRODUCTION", "2. EXPERIMENTAL", "3. THEORY", "1. Silver vessel", "4. RESULTS", "2. Glass vessel"), 12, notes),
            ["1. INTRODUCTION", "2. EXPERIMENTAL", "3. THEORY", "4. RESULTS"]);
        assert.deepEqual(notes, []);
        assert.deepEqual(run(heads("1. Introduction", "2. METHODS", "3. RESULTS", "4. DISCUSSION", "2. Silver vessel")), ["1. Introduction", "2. METHODS", "3. RESULTS", "4. DISCUSSION"]);
    });
    it("a book and a Roman document number again: nothing goes", function () {
        const book = ["1. OUTER FIELD", "2. INNER FIELD", "3. FAR FIELD", "1. Small scales"];
        assert.deepEqual(run(heads(...book), 80), book);
        const roman = ["I. DROPS", ...book.slice(0, 3), "II. FILMS", "1. Small scales"];
        assert.deepEqual(run(heads(...roman)), roman);
    });
    it("a missing number comes back only from a short line between its neighbours", function () {
        const W: [string, string] = [P, "2. Wash the glass tank"];
        assert.deepEqual(run([[H, "1. Introduction"], W, [H, "3. Results"]]), ["1. Introduction", "2. Wash the glass tank", "3. Results"], "control");
        assert.deepEqual(run([[P, "1. Wash the glass tank"], [H, "3. Results"]]), ["3. Results"], "one number is no sequence");
        assert.deepEqual(run([[H, "1. Introduction"], W, [H, "5. Results"]]), ["1. Introduction", "5. Results"], "a gap of three");
        assert.deepEqual(run([[H, "1. Introduction"], W, [H, "4. Tanks"], [H, "7. Results"]]), ["1. Introduction", "4. Tanks", "7. Results"], "four missing");
        assert.deepEqual(run([W, [H, "1. Introduction"], [H, "3. Results"]]), ["1. Introduction", "3. Results"], "before its neighbours");
        assert.deepEqual(run([[H, "1. Introduction"], [P, "2. We set the tank on a low table near the old door"], [H, "3. Results"]]), ["1. Introduction", "3. Results"], "13 words");
    });
});

describe("outline rules 6 and 9: levels", function () {
    const T = "Impact of drops in an invented tank";
    const heads = (t: string[]) => doc(t.map((x, p): [string, string, number, number] => ["heading", x, p, 600]));
    const build = (t: string[], cat: any[] = [], meta = {}) => wvOutlineBuild(cat, heads(t), pagesOf(12), meta);
    it("the sections Zotero put under the dropped title are siblings", function () {
        const t = [T, "Thin films on glass", "Thick films on steel"];
        const cat = [{ title: T, ref: [0], children: [{ title: t[1], ref: [1] }, { title: t[2], ref: [2] }] }];
        assert.deepEqual(flat(build(t, cat, { title: T })), [[t[1], 0], [t[2], 0]]);
    });
    it("a letter label alone keeps Zotero's nesting", function () {
        const cat = [{ title: "3 Results", ref: [0], children: [{ title: "A. Drops of oil", ref: [1] }] }];
        assert.deepEqual(flat(build(["3 Results", "A. Drops of oil"], cat)), [["3 Results", 0], ["A. Drops of oil", 1]]);
    });
    it("Roman, letter, number; an unnumbered heading ends the lettered part", function () {
        assert.deepEqual(flat(build(["I. DROPS", "A. Slow impact", "1. On glass", "2. On steel", "II. FILMS", "A. Thin films", "APPENDIX ON UNITS", "1. Length", "2. Mass"])),
            [["I. DROPS", 0], ["A. Slow impact", 1], ["1. On glass", 2], ["2. On steel", 2], ["II. FILMS", 0], ["A. Thin films", 1], ["APPENDIX ON UNITS", 0], ["1. Length", 1], ["2. Mass", 1]]);
    });
    it("labels that are right stay as printed", function () {
        for (const t of [["I. DROPS", "1. Set-up", "II. FILMS"], ["I) Drops at rest", "A) Slow impact", "a. On glass", "Remarks", "b. On steel", "II) Films at rest"]]) assert.deepEqual(titles(build(t)), t);
        assert.deepEqual(titles(build([T, "II. METHODS", "III. RESULTS"], [], { title: T })), ["II. METHODS", "III. RESULTS"]);
    });
});

describe("outline rule 17: gaps that are no lost space", function () {
    /** Word spaces of `space`, a gap before the non-space characters of `gaps`, `rest` before all others. */
    const lay = (text: string, gaps: Record<number, number> = {}, space = 3, rest = 0) => {
        const items: Array<number | number[]> = [];
        let k = 0, sp = false;
        for (const ch of text) {
            if (ch === " ") { sp = true; continue; }
            items.push(sp ? [space, 5] : k in gaps ? [gaps[k], 5] : k && rest ? [rest, 5] : 5);
            sp = false; k++;
        }
        return { text, anchor: { textMap: [[0, 0, 72, 600, 400, 612, ...items]] } };
    };
    const of = (...runs: unknown[]) => wvOlLostSpaces({ type: "heading", content: runs });
    const T = "Splashing liquid drops";      // liquid: characters 9 to 14
    const rows: Array<[string, unknown, number[]]> = [
        ["spaces without a gap", lay("Drop impact on films", {}, 0), []],
        ["a kerning pair", lay("NAVAL WAKE FLOWS", { 2: -1 }), []],
        ["before a hyphen", lay("Semi-empirical drop models", { 4: -1.5 }), []],
        ["after a hyphen", lay("Semi-empirical drop models", { 5: -1.5 }), []],
        ["a letter-spaced line", lay(T, { 12: 1 }, 3, 0.4), []],
        ["two small gaps, and a third gap elsewhere", lay(T, { 4: 0.6, 12: 0.6, 6: 0.2 }), []],
        ["one small gap alone", lay(T, { 12: 0.6 }), []],
        ["two tiny gaps", lay(T, { 4: 0.1, 12: 0.1 }), []],
        ["a piece of one letter", lay(T, { 10: 1 }), []],
        ["two small gaps: found, not strong", lay(T, { 4: 0.6, 12: 0.6 }), [4, 12]],
        ["a third of a word space: found, not strong", lay(T, { 12: 1 }), [12]],
    ];
    for (const [name, run, lost] of rows) it(name, function () { assert.deepEqual(of(run), { lost, strong: false }); });
    it("a blank run between two others is a space", function () {
        assert.deepEqual(of(lay("See"), { text: " " }, lay("the archive bubblejets now", { 16: 2 })), { lost: [19], strong: true });
    });
});
