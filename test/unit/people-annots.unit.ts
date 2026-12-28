// lib/people-annots.ts: the attachments, notes and annotations under each work of a researcher's Publications (annrows140,
// attrows140).
import { assert } from "chai";
import { WvPaKid, WvPaRow, wvPaCountSql, wvPaFind, wvPaGroup, wvPaKey, wvPaLines, wvPaMatch, wvPaOpenAt, wvPaOpenKids, wvPaParent, wvPaRowsSql, wvPaShown, wvPaStart, wvPaType, wvPaWords } from "../../src/lib/people-annots";

const ann = (id: number, o: Partial<WvPaRow> = {}): WvPaRow => ({ id, type: "highlight", text: "", comment: "", color: "#ffd400", page: "1", att: 1, item: 10, ...o });
const kid = (id: number, o: Partial<WvPaKid> = {}): WvPaKid => ({ id, item: 10, kind: "file", icon: "attachmentPDF", title: "", text: "", anns: [], ...o });

describe("people-annots", function () {
    it("the queries take whole positive ids only, once each; none without an id", () => {
        assert.strictEqual(wvPaCountSql([]), "");
        assert.strictEqual(wvPaRowsSql([0, -1, NaN, 1.5]), "");
        assert.match(wvPaCountSql([3, 3, 4]), /IN \(3,4\)/);
        assert.match(wvPaRowsSql([3]), /ORDER BY a\.parentItemID, a\.itemID, n\.sortIndex/);
        assert.match(wvPaCountSql([3]), /itemNotes/);
        assert.notMatch(wvPaRowsSql([3]) + wvPaCountSql([3]), /INSERT|UPDATE|DELETE /);
    });

    it("the types by Zotero's numbers", () => {
        assert.deepEqual([1, 2, 3, 4, 5, 6].map(wvPaType), ["highlight", "note", "image", "ink", "underline", "text"]);
    });

    it("a work held in two libraries lists both copies' children, in the work's order of copies, each file with its annotations", () => {
        const kids = [kid(1), kid(2, { item: 20 }), kid(3, { kind: "note" })];
        const got = wvPaGroup(kids, [ann(7, { att: 2, item: 20 }), ann(8, { att: 1 }), ann(9, { att: 1 })], [{ key: "W1", ids: [20, 10] }, { key: "W2", ids: null }]);
        assert.deepEqual((got.get("W1") || []).map((c) => [c.id, c.anns.map((a) => a.id)]), [[2, [7]], [1, [8, 9]], [3, []]]);
        assert.deepEqual(got.get("W2"), []);
    });

    it("the lines: a work, its children while open, a file's annotations while open; each one's parent one level up", () => {
        const kids = [{ c: kid(5, { kind: "note" }), anns: null, dim: false }, { c: kid(6), anns: [ann(1), ann(2)], dim: false }, { c: kid(7), anns: null, dim: true }];
        const lines = wvPaLines(["a", "b", "c"], (r) => (r === "b" ? kids : null));
        assert.deepEqual(lines.map((l) => wvPaKey(l, (r) => r)), ["a", "b", "#5", "#6", "#1", "#2", "#7", "c"]);
        assert.deepEqual(lines.map((_l, i) => wvPaParent(lines, i)), [-1, -1, 1, 1, 3, 3, 1, -1]);
        assert.strictEqual(wvPaParent(lines, 9), -1);
        assert.deepEqual(lines.map((_l, i) => wvPaOpenAt(lines, i)), [false, true, false, true, false, false, false, false]);
    });

    it("a search under a work: a title, a note's words, an annotation; the children's own words left out on request", () => {
        const kids = [kid(1, { title: "Élan supplement" }), kid(2, { kind: "note", title: "Reading", text: "the lamella rises" }), kid(3, { title: "Main", anns: [ann(9, { text: "lamella" })] })];
        const ids = (q: string, own = true) => { const m = wvPaFind(kids, wvPaWords(q), own); return m && [[...m.kids], [...m.anns]]; };
        assert.deepEqual(ids("elan"), [[1], []]);
        assert.deepEqual(ids("lamella"), [[2], [9]]);
        assert.deepEqual(ids("lamella", false), [[], [9]]);
        assert.isNull(ids("zebra"));
        assert.isNull(ids(" "));
    });

    it("what an open work shows: its files open; under a search the matches alone, the rest greyed and closed", () => {
        const kids = [kid(1, { anns: [ann(8), ann(9)] }), kid(2, { anns: [ann(7)] }), kid(3)];
        const show = (o: Partial<Parameters<typeof wvPaOpenKids>[1]>) => wvPaOpenKids(kids, { shut: new Set(), searching: false, m: null, held: false, hide: true, ...o }).map((k) => [k.anns && k.anns.map((a) => a.id), k.dim]);
        assert.deepEqual(show({}), [[[8, 9], false], [[7], false], [null, false]]);
        assert.deepEqual(show({ shut: new Set([1]) }), [[null, false], [[7], false], [null, false]]);
        const m = { kids: new Set([3]), anns: new Set([9]) };
        assert.deepEqual(show({ searching: true, held: true, m }), [[[9], true], [null, true], [null, false]]);
        assert.deepEqual(show({ searching: true, held: true, m, hide: false }), [[[8, 9], true], [null, true], [null, false]]);
        assert.deepEqual(show({ searching: true, m }), [[[8, 9], true], [[7], true], [null, false]]);
    });

    it("under the funnel's filter: the matches alone in a work opened by hand too; a file without one has nothing to open", () => {
        const kids = [kid(1, { anns: [ann(8), ann(9)] }), kid(2, { anns: [ann(7)] }), kid(3)];
        const m = { kids: new Set([9]), anns: new Set([9]) };
        const show = (o: Partial<Parameters<typeof wvPaOpenKids>[1]>) => wvPaOpenKids(kids, { shut: new Set(), searching: true, m, held: false, hide: true, filtered: true, ...o }).map((k) => [k.anns && k.anns.map((a) => a.id), !!k.none]);
        assert.deepEqual(show({}), [[[9], false], [null, true], [null, true]]);
        assert.deepEqual(show({ hide: false }), [[[8, 9], false], [[7], false], [null, false]]);
        assert.deepEqual(show({ hide: false, held: true }), [[[8, 9], false], [null, false], [null, false]]);
    });

    it("a search: every word, in the text or the comment, accents and case folded", () => {
        const rows = [ann(1, { text: "The bubble Rises" }), ann(2, { text: "bubble", comment: "élan du rebond" }), ann(3, { comment: "drop" })];
        assert.deepEqual(wvPaMatch(rows, wvPaWords("BUBBLE")).map((a) => a.id), [1, 2]);
        assert.deepEqual(wvPaMatch(rows, wvPaWords("elan bubble")).map((a) => a.id), [2]);
        assert.deepEqual(wvPaMatch(rows, wvPaWords("  ")), []);
        const rich = [ann(4, { text: "H<sub>2</sub>O vapour", comment: "a <b>bold</b> word" })];
        assert.deepEqual(["h2o", "h2o bold", "sub"].map((q) => wvPaMatch(rich, wvPaWords(q)).length), [1, 1, 0], "the tags are no words");
    });

    it("a row's words: a quote and its comment, else the comment, else its type's name", () => {
        assert.deepEqual(wvPaShown(ann(1, { text: "a <i>b</i>\n c", comment: "d" })), { quote: "a b c", note: "d", named: false });
        assert.deepEqual(wvPaShown(ann(1, { type: "image" })), { quote: "", note: "", named: true });
        assert.deepEqual(wvPaShown(ann(1, { type: "ink", comment: "sketch" })), { quote: "", note: "sketch", named: false });
        assert.deepEqual(wvPaShown(ann(1, { text: "x < y and y > z" })).quote, "x < y and y > z");
        assert.deepEqual(wvPaShown(ann(1, { text: "for a<b, c>d only, i<i + 1>j" })).quote, "for a<b, c>d only, i<i + 1>j");
        assert.deepEqual(wvPaShown(ann(1, { text: "<span style=\"font-variant: small-caps;\" class='x'>a</span><br/>b<BR />c</i >" })).quote, "abc");
    });

    it("where the lines under a work start: the arrow always one step in, the icons past the circle and the box", () => {
        assert.deepEqual(wvPaStart(false, false), { arrow: 16, gap: 0, ann: 52 });
        assert.deepEqual(wvPaStart(true, false), { arrow: 16, gap: 26, ann: 78 });
        assert.deepEqual(wvPaStart(true, true), { arrow: 16, gap: 45, ann: 97 });
    });
});
