// Moved unchanged from test/outline-build-213.spec.js (Zotero tier) to the Node unit tier: plain data into the outline
// libs, no Zotero (outline6 P2, outlinefix140 A4, 2026-12-20). The tests that need the plugin's UI stay in test/outline-build-213.spec.js.
import { assert, wvT, Zotero } from "./outline-spec-shim";

// outline2.13 (MJT 2026-11-24 on a book: "the Extracted outline
// is worse than the Embedded one. Is it possible to prevent this from
// happening?"; on another: "The extracted outline looks quite bad
// on this one"). Rule 19: GOOD bookmarks (in page order, covering the
// document, not all one label) are Extracted's skeleton at their own
// destinations; a file-name label takes the heading at its destination that
// says the same, else its words; Weavero's headings fill in each bookmark's
// pages only -- none in front or back matter, none repeating the bookmark's
// title or a piece of it. Rule 20: a heading line that goes on with the one
// above is joined to it. Lone connectors ("or") and a chapter's running header
// ("0. Introduction" at the top of two pages) are no entries. The chip:
// Extracted identical to Embedded shows Embedded; the safety net's
// Embedded-first line.

describe("Weavero — outline2.13: good bookmarks are Extracted's skeleton", function () {
    let lib;
    const pagesOf = (n?) => Array.from({ length: n }, () => ({ viewRect: [0, 0, 612, 792] }));
    const flat = (tree, d = 0, o = []) => { for (const n of tree || []) { o.push({ title: n.title, level: d, position: n.position }); flat(n.items, d + 1, o); } return o; };
    const heading = (page?, y?, text?) => ({ type: "heading", anchor: { pageRects: [[page, 72, y, 400, y + 12]] }, content: [{ text }] });
    const body = (page?) => ({ type: "paragraph", anchor: { pageRects: [[page, 72, 300, 540, 340]] }, content: [{ text: "Body text of the book, long enough to be a paragraph of it, written on this page of the document." }] });
    const reader = (outline?, blocks?, pages?) => ({ getCatalog: async () => ({ outline, pages }), getTopLevelBlockCount: () => blocks.length, getBlocks: async (a, b) => blocks.slice(a, b + 1) });
    const bm = (title?, pageIndex?) => ({ title, source: "native", target: { position: { pageIndex } } });
    const TOP = [0, 792, 0, 792];
    /** An 80-page book: `at` maps a page to its headings ([y, text]); every page a paragraph too. */
    const book = (at?) => {
        const b = [];
        for (let p = 0; p < 80; p++) { for (const [y, t] of at[p] || []) b.push(heading(p, y, t)); b.push(body(p)); }
        return b;
    };

    before(function () {
        lib = Zotero.Weavero && Zotero.Weavero.lib;
        if (!lib || typeof lib.wvOutlineFromSdt !== "function") wvT.absent("Zotero.Weavero.lib.wvOutlineFromSdt");
    });

    // The first book: the publisher's file-name bookmarks and the book's headings.
    const yx7Own = () => [bm("_Cover", 0), bm("01.0_pp_i_iv_Frontmatter", 1), bm("06.0_pp_1_27_Introduction", 10),
        bm("07.0_pp_28_63_Dimensions_dimensional_analysis_and_similarity", 30), bm("21.0_pp_383_386_Index", 70)];
    const yx7Blocks = () => book({
        1: [[700, "Cambridge Texts in Applied Mathematics"], [600, "EDITORIAL BOARD"]],
        10: [[650, "Introduction"], [500, "0.1 Dimensional analysis and physical similarity"]],
        12: [[760, "0. Introduction"]], 14: [[760, "0. Introduction"]],
        16: [[400, "0.2 Assumptions underlying dimensional analysis"]], 18: [[300, "or"]],
        30: [[650, "Dimensions, Dimensional Analysis and Similarity"], [500, "1.1 Dimensions"]],
        35: [[600, "1.2 Dimensional Analysis"]], 70: [[700, "Index"]],
    });
    const YX7_META = { title: "Scaling, self-similarity, and intermediate asymptotics" };

    it("YX7EPSV9's form: file-name bookmarks titled from their headings, sections inside, no front-matter noise, no running header, no lone 'or'", async function () {
        const own = yx7Own();
        const blocks = yx7Blocks();
        const d = await lib.wvOutlineFromSdt(reader(own, blocks, pagesOf(80)), YX7_META);
        const f = flat(d.extracted);
        assert.deepEqual(f.map((e) => [e.level, e.title]), [
            [0, "Cover"], [0, "Frontmatter"],
            [0, "Introduction"], [1, "0.1 Dimensional analysis and physical similarity"], [1, "0.2 Assumptions underlying dimensional analysis"],
            [0, "Dimensions, Dimensional Analysis and Similarity"], [1, "1.1 Dimensions"], [1, "1.2 Dimensional Analysis"],
            [0, "Index"]], JSON.stringify(f.map((e) => [e.level, e.title])) + " " + JSON.stringify(d.notes));
        // The chapter sits on its heading's box; a bookmark without one on its page's top.
        assert.deepEqual(f[5].position, { pageIndex: 30, rects: [[72, 650, 400, 662]] });
        assert.deepEqual(f[0].position, { pageIndex: 0, rects: [TOP] });
        // The PDF's own outline stays exactly the file's.
        assert.deepEqual(d.embedded.map((n) => n.title), own.map((b) => b.title));
        assert.ok(!d.embeddedFirst, "Extracted agrees with the bookmarks");
    });

    // Guards 8d941760: Zotero 10.0.8's worker stores no destination with the PDF's own entries,
    // only the block it found for each (`ref`); the bookmark's page is that block's. Before the fix
    // no bookmark had a page there (wvOlGoodBookmarks: fewer than two), so good bookmarks were no
    // skeleton and Extracted came from the headings alone ("Cambridge Texts in Applied
    // Mathematics" and "EDITORIAL BOARD" for Cover and Frontmatter).
    it("Zotero 10.0.8's shape: good bookmarks without a destination, only the block Zotero found for each, give the outline the destinations give", async function () {
        const own = yx7Own();
        const blocks = yx7Blocks();
        // The block Zotero found: the first one of the bookmark's page (its heading where the page opens with one).
        const firstOf = (p?) => blocks.findIndex((b) => b.anchor.pageRects[0][0] === p);
        const z10 = own.map((b) => ({ title: b.title, source: "native", ref: [firstOf(b.target.position.pageIndex)] }));
        assert.ok(z10.every((b) => b.ref[0] >= 0 && !("target" in b)), "fixture: refs only " + JSON.stringify(z10));
        const withDest = await lib.wvOutlineFromSdt(reader(own, blocks, pagesOf(80)), YX7_META);
        const d = await lib.wvOutlineFromSdt(reader(z10, blocks, pagesOf(80)), YX7_META);
        const f = flat(d.extracted);
        const shape = (l?) => l.map((e) => [e.level, e.title, e.position && e.position.pageIndex]);
        assert.deepEqual(shape(f), shape(flat(withDest.extracted)), "the same entries, levels and pages as with destinations: " + JSON.stringify(shape(f)) + " " + JSON.stringify(d.notes));
        assert.ok(d.notes.some((n) => /^bookmarks: 5 as the skeleton/.test(n)), "the bookmarks are the skeleton: " + JSON.stringify(d.notes));
        // The chapter on its heading's box, as with a destination; a bookmark without a heading of
        // its own on the block Zotero found, on its page.
        assert.deepEqual(f[5].position, { pageIndex: 30, rects: [[72, 650, 400, 662]] });
        assert.deepEqual(f.slice(0, 2).map((e) => [e.title, e.position.pageIndex]), [["Cover", 0], ["Frontmatter", 1]]);
        assert.deepEqual(d.embedded.map((n) => n.title), own.map((b) => b.title), "the PDF's own outline stays the file's");
        assert.ok(!d.embeddedFirst, "Extracted agrees with the bookmarks");
    });

    it("QCTQJ9ZR's form: chapter titles split over two lines are the bookmark's own; sections nested; nothing under Title page", async function () {
        const own = [bm("Title page", 0), bm("Contents", 2), bm("Chapter 1: A Brief History of Caffeine in Sport", 10),
            bm("Chapter 2: How Caffeine Works", 20), bm("Index", 60)];
        const blocks = book({
            0: [[700, "Human Kinetics"]], 2: [[700, "Contents"]],
            10: [[650, "A Brief History"], [630, "of Caffeine in Sport"]], 11: [[600, "History of Caffeine Use"]],
            20: [[650, "How Caffeine"], [630, "Works"]], 21: [[600, "Metabolism of Caffeine"]], 60: [[700, "Index"]],
        });
        const d = await lib.wvOutlineFromSdt(reader(own, blocks, pagesOf(80)), { title: "Caffeine for sports performance" });
        const f = flat(d.extracted);
        assert.deepEqual(f.map((e) => [e.level, e.title]), [
            [0, "Title page"], [0, "Contents"],
            [0, "Chapter 1: A Brief History of Caffeine in Sport"], [1, "History of Caffeine Use"],
            [0, "Chapter 2: How Caffeine Works"], [1, "Metabolism of Caffeine"],
            [0, "Index"]], JSON.stringify(f.map((e) => [e.level, e.title])) + " " + JSON.stringify(d.notes));
        assert.ok(d.notes.includes("joined heading lines: A Brief History of Caffeine in Sport"), JSON.stringify(d.notes));
    });

    it("rule 20 without bookmarks: 'Finding Caffeine' / 'in Our Diets' joined, both lines lit; not across a size change or a label", async function () {
        const blocks = [heading(0, 700, "Caffeine and the Athlete"), body(0),
            heading(1, 650, "Finding Caffeine"), heading(1, 630, "in Our Diets"), body(1),
            heading(2, 650, "Methods for"), { type: "heading", anchor: { pageRects: [[2, 72, 620, 400, 640]] }, content: [{ text: "the Analysis" }] }, body(2),
            heading(3, 650, "Effects of"), heading(3, 630, "2.1 Noise"), body(3), body(4), body(5)];
        const d = await lib.wvOutlineFromSdt(reader([], blocks, pagesOf(6)), {});
        const f = flat(d.extracted);
        const joined = f.find((e) => e.title === "Finding Caffeine in Our Diets");
        assert.ok(joined, JSON.stringify(f.map((e) => e.title)));
        assert.deepEqual(joined.position, { pageIndex: 1, rects: [[72, 650, 400, 662], [72, 630, 400, 642]] });
        for (const t of ["Methods for", "the Analysis", "Effects of", "2.1 Noise"]) assert.ok(f.some((e) => e.title === t), t + " stays apart: " + JSON.stringify(f.map((e) => e.title)));
    });

    it("bookmarks with nothing to fill in: Extracted is the PDF's own outline (the chip then shows Embedded, not an amber copy)", async function () {
        const own = [bm("Introduction", 0), bm("Methods", 3), bm("Results", 5), bm("References", 9)];
        const d = await lib.wvOutlineFromSdt(reader(own, book({}).filter((b) => b.anchor.pageRects[0][0] < 10), pagesOf(10)), {});
        assert.ok(lib.wvOlSameTree(d.extracted, d.embedded), JSON.stringify([d.extracted, d.embedded]));
    });

    // Review of 1.4.0-trial369.8 (2026-12-31): "Part Two" was missing, its chapters under the last one of Part One.
    for (const [rule, n] of [["the skeleton (rule 19)", 10], ["the list where the PDF has no heading (rule 15)", 40]] as const) it("a bookmark that only groups others, without a place: kept at its first one's, " + rule, async function () {
        const group = (title, ...children) => ({ title, source: "native", children });
        const own = [bm("Overview", 0), group("Part One", bm("Rims", 1), bm("Sheets", 3)), group("Part Two", group("Slow", bm("Threads", 5)), bm("Drops", 9)), group("Nowhere", { title: "Lost", source: "native" }), group("Bare")];
        const d = await lib.wvOutlineFromSdt(reader(own, book({}).filter((b) => b.anchor.pageRects[0][0] < n), pagesOf(n)), {});
        assert.deepEqual(flat(d.extracted).map((e) => [e.level, e.title, e.position && e.position.pageIndex]), [
            [0, "Overview", 0], [0, "Part One", 1], [1, "Rims", 1], [1, "Sheets", 3], [0, "Part Two", 5], [1, "Slow", 5], [2, "Threads", 5], [1, "Drops", 9]]);
    });

    // A page with the part's title alone, a blank one, then its first chapter: the title stands once, at its own page.
    for (const title of ["Part Two", "Part Two: Falling sheets", "Falling sheets"]) it("a grouping bookmark whose title has a page of its own before its first chapter: " + title, async function () {
        const group = (t, ...children) => ({ title: t, source: "native", children });
        const own = [bm("Overview", 0), group("Part One", bm("Rims", 1), bm("Drops", 3)), group(title, bm("Threads", 7), bm("Waves", 9))];
        const heads = { 0: [[600, "Overview"]], 1: [[600, "Rims"]], 3: [[600, "Drops"]], 5: [[400, title]], 7: [[600, "Threads"]], 9: [[600, "Waves"]] };
        const d = await lib.wvOutlineFromSdt(reader(own, book(heads).filter((b) => b.anchor.pageRects[0][0] < 10), pagesOf(10)), {});
        assert.deepEqual(flat(d.extracted).map((e) => [e.level, e.title, e.position && e.position.pageIndex]), [
            [0, "Overview", 0], [0, "Part One", 1], [1, "Rims", 1], [1, "Drops", 3], [0, title, 5], [1, "Threads", 7], [1, "Waves", 9]]);
    });

    // The title page reads "Part Two / Falling sheets", the bookmark one of the two: its page all the same, and once.
    for (const title of ["Falling sheets", "Part Two"]) it("a grouping bookmark whose title page says more than it: " + title, async function () {
        const group = (t, ...children) => ({ title: t, source: "native", children });
        const own = [bm("Overview", 0), group("Part One", bm("Rims", 1), bm("Drops", 3)), group(title, bm("Threads", 7), bm("Waves", 9))];
        const heads = { 0: [[600, "Overview"]], 1: [[600, "Rims"]], 3: [[600, "Drops"]], 5: [[400, "Part Two: Falling sheets"]], 7: [[600, "Threads"]], 9: [[600, "Waves"]] };
        const d = await lib.wvOutlineFromSdt(reader(own, book(heads).filter((b) => b.anchor.pageRects[0][0] < 10), pagesOf(10)), {});
        assert.deepEqual(flat(d.extracted).map((e) => [e.level, e.title, e.position && e.position.pageIndex]), [
            [0, "Overview", 0], [0, "Part One", 1], [1, "Rims", 1], [1, "Drops", 3], [0, title, 5], [1, "Threads", 7], [1, "Waves", 9]]);
    });

    // Never the heading of the bookmark before it, nor one above that on the same page.
    for (const [what, page3] of [["the bookmark before it has the same title", [[600, "Results"]]], ["the title stands above the bookmark before it", [[700, "Results"], [500, "Drops"]]]]) it("a grouping bookmark, " + what + ": it goes to its first chapter", async function () {
        const group = (t, ...children) => ({ title: t, source: "native", children });
        const before = page3.length > 1 ? bm("Drops", 3) : bm("Results", 3);
        const own = [bm("Overview", 0), before, group("Results", bm("Threads", 5), bm("Waves", 9))];
        const heads = { 0: [[600, "Overview"]], 3: page3, 5: [[600, "Threads"]], 9: [[600, "Waves"]] };
        const d = await lib.wvOutlineFromSdt(reader(own, book(heads).filter((b) => b.anchor.pageRects[0][0] < 10), pagesOf(10)), {});
        const got = flat(d.extracted).map((e) => [e.level, e.title, e.position && e.position.pageIndex]);
        assert.deepEqual(got.slice(-4).map((e) => e[1] + " " + e[2]).filter((e) => e !== "Overview 0").slice(-3), ["Results 5", "Threads 5", "Waves 9"]);
        assert.deepEqual(got.filter((e) => e[0] === 0).map((e) => e[1] + " " + e[2]), ["Overview 0", page3.length > 1 ? "Drops 3" : "Results 3", "Results 5"]);
    });

    // Of the set of papers (2026-12-31): the title with its number on the page, the bookmark without it.
    it("a grouping bookmark without the number its heading has: once, with the number, at the heading's page", async function () {
        const group = (t, ...children) => ({ title: t, source: "native", children });
        const own = [bm("1. Overview", 0), bm("2. Rims", 3), group("Falling sheets", bm("3.1 Threads", 7), bm("3.2 Waves", 9))];
        const heads = { 0: [[600, "1. Overview"]], 3: [[600, "2. Rims"]], 5: [[600, "3. Falling sheets"]], 7: [[600, "3.1 Threads"]], 9: [[600, "3.2 Waves"]] };
        const d = await lib.wvOutlineFromSdt(reader(own, book(heads).filter((b) => b.anchor.pageRects[0][0] < 10), pagesOf(10)), {});
        assert.deepEqual(flat(d.extracted).map((e) => [e.level, e.title, e.position && e.position.pageIndex]), [
            [0, "1. Overview", 0], [0, "2. Rims", 3], [0, "3. Falling sheets", 5], [1, "3.1 Threads", 7], [1, "3.2 Waves", 9]]);
    });

    it("a grouping bookmark over chapters named by a number alone stays", async function () {
        const own = [bm("Overview", 0), { title: "Falling sheets", source: "native", children: [bm("I", 4), bm("II", 7)] }];
        const heads = { 0: [[600, "Overview"]], 4: [[600, "Rims"]], 7: [[600, "Drops"]] };
        const d = await lib.wvOutlineFromSdt(reader(own, book(heads).filter((b) => b.anchor.pageRects[0][0] < 10), pagesOf(10)), {});
        assert.deepEqual(flat(d.extracted).filter((e) => e.level === 0).map((e) => [e.title, e.position && e.position.pageIndex]), [["Overview", 0], ["Falling sheets", 4]]);
    });

    // Of the set of papers (2026-12-31): the chapter's title stands in two headings, its first section has no destination either.
    for (const two of [true, false]) it("grouping bookmarks one in another, the chapter's title " + (two ? "in two headings" : "nowhere") + ": each at its own page", async function () {
        const group = (t, ...children) => ({ title: t, source: "native", children });
        const own = [bm("1 Overview", 0), bm("2 Rims", 2), group("3 Drops at late times: loss of similarity", group("3.2 A model of late times", bm("3.2.3 Waves", 8)))];
        const heads = { 0: [[600, "1 Overview"]], 2: [[600, "2 Rims"]], 5: two ? [[640, "Drops at late times:"], [600, "loss of similarity"]] : [], 6: [[600, "3.2 A model of late times"]], 8: [[600, "3.2.3 Waves"]] };
        const d = await lib.wvOutlineFromSdt(reader(own, book(heads).filter((b) => b.anchor.pageRects[0][0] < 10), pagesOf(10)), {});
        assert.deepEqual(flat(d.extracted).map((e) => [e.level, e.title, e.position && e.position.pageIndex]), [
            [0, "1 Overview", 0], [0, "2 Rims", 2], [0, "3 Drops at late times: loss of similarity", two ? 5 : 6], [1, "3.2 A model of late times", 6], [2, "3.2.3 Waves", 8]]);
    });

    // The contents page prints the part's title too, as a heading; its chapters as headings or as plain lines (second reader, 2026-12-31).
    for (const mark of [true, false]) for (const own2 of [true, false]) for (const lines of ["headings", "plain lines"]) it("a part's title on the contents page, " + (mark ? "with" : "without") + " a Contents bookmark, " + (own2 ? "a page of its own" : "no page of its own") + ", the chapters there as " + lines + ": never the contents page", async function () {
        const group = (t, ...children) => ({ title: t, source: "native", children });
        const own = [bm("Cover", 0), ...(mark ? [bm("Contents", 1)] : []), group("Part One Foundations", bm("Rims of sheets", 4), bm("Drops of glass", 6)), bm("Waves at last", 8)];
        const heads = { 0: [[600, "Cover"]], 1: [[700, "Contents"], [660, "Part One Foundations"], ...(lines === "headings" ? [[640, "Rims of sheets"], [620, "Drops of glass"]] : [])], ...(own2 ? { 3: [[400, "Part One Foundations"]] } : {}),
            4: [[600, "Rims of sheets"]], 6: [[600, "Drops of glass"]], 8: [[600, "Waves at last"]] };
        const blocks = book(heads).filter((b) => b.anchor.pageRects[0][0] < 10);
        if (lines !== "headings") blocks.splice(blocks.findIndex((b) => b.anchor.pageRects[0][0] === 2), 0, { type: "paragraph", anchor: { pageRects: [[1, 72, 600, 400, 612]] }, content: [{ text: "Rims of sheets ..... 5 Drops of glass ..... 7" }] });
        const d = await lib.wvOutlineFromSdt(reader(own, blocks, pagesOf(10)), {});
        const got = flat(d.extracted), parts = got.filter((e) => e.title === "Part One Foundations" && e.level === 0);
        assert.deepEqual(parts.map((e) => e.position && e.position.pageIndex), [own2 ? 3 : 4], JSON.stringify(got.map((e) => [e.level, e.title, e.position && e.position.pageIndex])));
    });

    const FORMS: Array<[string, (i: number) => string]> = [["p. 23", (i) => "p. " + (23 + i)], ["p.433, [unnumbered]", (i) => (i < 3 ? "p." + (433 + i) : "[unnumbered]")],
        ["p. [31]", (i) => "p. [" + (31 + i) + "]"], ["2310", (i) => String(2310 + i)], ["2310, two of them on the first page", (i) => String(2310 + i)]];
    for (const [form, name] of FORMS) it("a line of the file's supplier over the names of the pages stays left out: " + form, async function () {
        const secs = ["Rims", "Drops", "Waves", "Threads", "Sheets", "Films", "Jets", "Rings"];
        const own = [{ title: "Article Contents", source: "native", children: Array.from({ length: 10 }, (_x, i) => bm(name(i), form.includes("two of them") ? Math.max(0, i - 1) : i)) }, ...secs.map((t, i) => bm(t, i + 1))];
        const heads = Object.fromEntries(secs.map((t, i) => [i + 1, [[600, t]]]));
        const d = await lib.wvOutlineFromSdt(reader(own, book(heads).filter((b) => b.anchor.pageRects[0][0] < 10), pagesOf(10)), {});
        assert.ok(d.notes.some((n) => n.includes("as the skeleton")), "fixture: the bookmarks count " + JSON.stringify(d.notes));
        assert.notInclude(flat(d.extracted).map((e) => e.title), "Article Contents");
    });

    // Review of 2026-12-23: on a page in two columns a heading at the top of the right one is higher than a bookmark
    // low in the left one, and went under the bookmark before it.
    describe("rule 19 on a page in two columns", function () {
        const LEFT = [72, 280], RIGHT = [320, 540], ACROSS = [72, 500], CENTRED = [200, 420];
        const at = (x, type, page, y, text) => ({ type, anchor: { pageRects: [[page, x[0], y, x[1], y + 12]] }, content: [{ text }] });
        /** A 12-page paper: `special` gives a page's blocks, in the text's order. Each bookmark's destination is a
         *  point just above its heading, as in a publisher's file. */
        const paper = async (special) => {
            const page = { 0: [at(LEFT, "heading", 0, 500, "1 Introduction")], 3: [at(LEFT, "heading", 3, 150, "2 Methods")],
                6: [at(LEFT, "heading", 6, 600, "3 Results")], 9: [at(LEFT, "heading", 9, 600, "4 Conclusions")], ...special };
            const blocks = [];
            for (let p = 0; p < 12; p++) blocks.push(...(page[p] || []), body(p));
            const own = [["1 Introduction", 0], ["2 Methods", 3], ["3 Results", 6], ["4 Conclusions", 9]].map(([title, pageIndex]) => {
                const [, x, , , y] = blocks.find((b) => b.content[0].text === title).anchor.pageRects[0];
                return { title, source: "native", target: { position: { pageIndex, rect: [x, y + 3, x, y + 3] } } };
            });
            const d = await lib.wvOutlineFromSdt(reader(own, blocks, pagesOf(12)), { title: "Drops in an invented tank" });
            return flat(d.extracted).map((e) => [e.level, e.title]);
        };

        it("a heading at the top of the right column goes under the bookmark low in the left one", async function () {
            assert.deepEqual(await paper({ 3: [at(LEFT, "heading", 3, 150, "2 Methods"), at(RIGHT, "heading", 3, 700, "2.1 Samples")] }),
                [[0, "1 Introduction"], [0, "2 Methods"], [1, "2.1 Samples"], [0, "3 Results"], [0, "4 Conclusions"]]);
        });

        it("a heading low in the left column stays under the bookmark before the one at the top of the right column", async function () {
            assert.deepEqual(await paper({ 3: [at(LEFT, "heading", 3, 150, "1.4 Outline of the work"), at(RIGHT, "heading", 3, 700, "2 Methods")] }),
                [[0, "1 Introduction"], [1, "1.4 Outline of the work"], [0, "2 Methods"], [0, "3 Results"], [0, "4 Conclusions"]]);
        });

        it("a box across both columns between the two in the text: its words stay out of the section below it", async function () {
            assert.deepEqual(await paper({ 3: [at(LEFT, "heading", 3, 150, "2 Methods"), at(ACROSS, "paragraph", 3, 640, "The abstract of the paper, set in a box across the page."),
                at(RIGHT, "heading", 3, 500, "Key messages")] }),
                [[0, "1 Introduction"], [1, "Key messages"], [0, "2 Methods"], [0, "3 Results"], [0, "4 Conclusions"]]);
        });

        it("a line in the middle at the top of the page, last in the text: not a section of the bookmark below it", async function () {
            assert.deepEqual(await paper({ 0: [at(LEFT, "heading", 0, 500, "1 Introduction"), at(CENTRED, "heading", 0, 760, "Invented Letters on Drops")] }),
                [[0, "1 Introduction"], [0, "2 Methods"], [0, "3 Results"], [0, "4 Conclusions"]]);
        });
        it("body text of each column between the two headings, and the title again as a line of the page", async function () {
            assert.deepEqual(await paper({ 3: [at(LEFT, "heading", 3, 150, "2 Methods"), at(LEFT, "paragraph", 3, 100, "The tank was filled with still water."),
                at(RIGHT, "paragraph", 3, 720, "The pump was then turned off for a day."), at(RIGHT, "heading", 3, 600, "2.1 Samples"), at(CENTRED, "paragraph", 3, 760, "2 Methods")] }),
                [[0, "1 Introduction"], [0, "2 Methods"], [1, "2.1 Samples"], [0, "3 Results"], [0, "4 Conclusions"]]);
        });
    });
});
