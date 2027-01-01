// The line numbers a manuscript prints in its margin (lib/ref-line-numbers.ts), and the list read without them (lib/ref-list.ts).
import { expect } from "chai";
import { wvWithoutLineNumbers } from "../../src/lib/ref-line-numbers";
import { wvRefList } from "../../src/lib/ref-list";

const LEFT = 134, RIGHT = 477;
/** A run of the text, on one line at height `y`; a number of the margin is small and ends at x 124. */
const run = (text: string, page: number, y: number, x = LEFT) => ({ text, anchor: { textMap: JSON.stringify([[0, page, x, y, RIGHT, y + 9]]) } });
const mark = (n: number, page: number, y: number, x2 = 124, h = 4.7) => ({ text: String(n), anchor: { textMap: JSON.stringify([[0, page, x2 - 8, y, x2, y + h]]) } });
const gap = { text: " " };
const block = (type: string, page: number, y: number, content: object[], more: object = {}) => ({ type, anchor: { pageRects: [[page, content.length > 1 && /^\d+$/.test((content[0] as { text: string }).text) ? 116 : LEFT, y, RIGHT, y + 20]] }, content, ...more });
const textOf = (n: any): string => (typeof n.text === "string" ? n.text : (n.content || []).map(textOf).join(""));
/** The body of an invented manuscript, five pages, a number at every fifth line: 5 ... 80. */
const body = (marks = (n: number, page: number, y: number) => mark(n, page, y)) => Array.from({ length: 16 }, (_, k) => {
    const page = Math.floor(k / 4), y = 600 - 100 * (k % 4);
    return block("paragraph", page, y, [run("The drops of the invented rain fall on the ", page, y + 12), gap, marks(5 * (k + 1), page, y), gap, run("quiet pond, again and again.", page, y)]);
});
const entry = (n: number) => `[${n}]A. Raindrop, B. Puddle, The splash number ${n}, Journal of Invented Rain ${n} (20${10 + n}) 1${n}–2${n}.`;

describe("the line numbers of a manuscript's margin", () => {
    it("go out of the text, inside a sentence and inside a word; what they stood in keeps its place", () => {
        const s = { content: [...body(), block("paragraph", 4, 600, [run("We rain", 4, 612), mark(85, 4, 600), gap, run("bow a new pond.", 4, 600)])] };
        const before = JSON.stringify(s), out = wvWithoutLineNumbers(s);
        expect(textOf(out.content[0]).replace(/\s+/g, " ")).to.equal("The drops of the invented rain fall on the quiet pond, again and again.");
        expect(textOf(out.content[16])).to.equal("We rainbow a new pond.");
        expect(out.content[16].content.length).to.equal(4);
        expect(JSON.stringify(s), "the structure itself is not changed").to.equal(before);
    });
    it("the paragraph a number opens starts where its text does", () => {
        const s = { content: [...body(), block("paragraph", 4, 600, [mark(85, 4, 600), gap, run("A paragraph.", 4, 600)])] };
        expect((wvWithoutLineNumbers(s).content[16] as any).anchor.pageRects[0]).to.deep.equal([4, LEFT, 600, RIGHT, 620]);
    });
    it("one beside a last line stands elsewhere across the page, and one or two may be lost", () => {
        const s = { content: body((n, page, y) => (n === 40 ? gap as any : mark(n, page, y, n === 30 ? 252 : 124))) };
        expect(textOf(wvWithoutLineNumbers(s))).to.not.match(/\d/);
    });
    it("a number of the text's own size stays, also where the chain has the same one: a citation, a value", () => {
        const s = { content: [...body(), block("paragraph", 4, 600, [run("As in [", 4, 600), mark(85, 4, 600, 200, 9), run("], a pond.", 4, 600)])] };
        expect(textOf(wvWithoutLineNumbers(s).content[16])).to.equal("As in [85], a pond.");
    });
    it("fewer of them, on one page (a table's column, an axis), or that begin later, change nothing", () => {
        const few = { content: body().slice(0, 9) }, one = { content: body((n, _page, y) => mark(n, 0, y)) }, late = { content: body((n, page, y) => mark(n + 1900, page, y)) };
        for (const s of [few, one, late]) expect(wvWithoutLineNumbers(s)).to.equal(s);
    });
    it("nor do a list's own numbers, each a run of its own: as tall as the text, or with 1, 2, 3, 4 at the same place", () => {
        const tall = { content: body((n, page, y) => mark(n, page, y, 124, 9)) };
        const own = { content: body().flatMap((b, k) => [b, ...[1, 2, 3, 4].map((d) => block("paragraph", Math.floor(k / 4), 500, [mark(5 * k + d, Math.floor(k / 4), 500), gap, run("A. Raindrop, On rain.", Math.floor(k / 4), 500)]))]) };
        for (const s of [tall, own]) expect(wvWithoutLineNumbers(s)).to.equal(s);
    });
    it("nor do numbers that do not follow each other, or every line's", () => {
        const mixed = { content: body((n, page, y) => mark((n * 35) % 100 || 5, page, y)) }, ones = { content: body((n, page, y) => mark(n / 5, page, y)) };
        for (const s of [mixed, ones]) expect(wvWithoutLineNumbers(s)).to.equal(s);
    });
});

describe("a manuscript's numbered list, its lines numbered in the margin", () => {
    // Entry 3 is cut by the number 90: the item it opens was joined to entry 4. 5 has a number before its label.
    const list = () => {
        const p = 4, at = (y: number) => 640 - 40 * y, item = (y: number, content: object[], more: object) => block("listitem", p, at(y), content, more);
        return { content: [...body(), block("heading", p, 660, [run("References", p, 660)]), { type: "list", content: [
            item(1, [run(entry(1), p, at(1))], { reference: true, backRefs: [[0, 0]] }),
            item(2, [run(entry(2), p, at(2))], { reference: true }),
            item(3, [run("[3]C. Cloud, A long title about the", p, at(3))], { reference: true }),
            item(4, [mark(85, p, at(4)), gap, run("315 ponds of the plain, Journal of Invented Rain 3 (2013) 13–23.", p, at(4))], { reference: true, nextPart: [17, 4], backRefs: [[18, 1]] }),
            item(5, [run(entry(4), p, at(5))], { previousPart: [17, 3], reference: true }),
            item(6, [mark(90, p, at(6)), gap, run(entry(5), p, at(6))], { reference: true }),
            item(7, [run(entry(6), p, at(7))], { reference: true }),
        ] }, block("paragraph", 5, 600, [run("as in [", 5, 600), { text: "4", refs: [[17, 3]], anchor: { textMap: JSON.stringify([[0, 5, 200, 600, 204, 609]]) } }, run("].", 5, 600)])] };
    };
    it("each entry is read whole, under its own number", () => {
        const got = wvRefList(list()).entries.map((e) => e.text);
        expect(got.map((t) => /^\[(\d+)\]/.exec(t)?.[1])).to.deep.equal(["1", "2", "3", "4", "5", "6"]);
        expect(got[2]).to.equal("[3] C. Cloud, A long title about the 315 ponds of the plain, Journal of Invented Rain 3 (2013) 13–23.");
        expect(got[3]).to.match(/^\[4\] A\. Raindrop, .* 14–24\.$/);
        expect(got[4]).to.match(/^\[5\] A\. Raindrop, /);
    });
    /** The list with these blocks after its item `k` (the list closed there and opened again), entry 3 linked by Zotero straight to 4 when `far`. */
    const withBlocks = (k: number, more: object[], far = false) => {
        const s: any = list(), [body16, items] = [s.content.slice(0, 17), s.content[17].content];
        s.content = [...body16, { type: "list", content: items.slice(0, k) }, ...more, { type: "list", content: items.slice(k) }, s.content[18]];
        const at = (i: number) => (i < k ? [17, i] : [18 + more.length, i - k]);
        items[3].nextPart = far ? undefined : at(4); items[4].previousPart = far ? at(2) : at(3);
        if (far) items[2].nextPart = at(4);
        return s;
    };
    const third = "[3] C. Cloud, A long title about the 315 ponds of the plain, Journal of Invented Rain 3 (2013) 13–23.";
    it("a caption or the thanks after the list, their first line numbered, are not its last entry's, as a paragraph or as an item", () => {
        for (const type of ["paragraph", "listitem"]) {
            const s = list(), after = [95, 100].map((n, i) => block(type, 4, 300 - 40 * i, [mark(n, 4, 300 - 40 * i), gap, run("Figure 1. The drops of the invented rain, seen from above.", 4, 300 - 40 * i)]));
            s.content.splice(18, 0, ...(type === "paragraph" ? after : [{ type: "list", content: after }]) as any[]);
            expect(wvRefList(s).entries[5].text, type).to.equal(entry(6).replace("]A", "] A"));
        }
    });
    it("the last entry goes on after a line number where it has not ended", () => {
        const s: any = list(), items = s.content[17].content;
        items[6] = block("listitem", 4, 360, [run("[6]A. Raindrop, The splash of the", 4, 360)], { reference: true });
        items.push(block("listitem", 4, 320, [mark(95, 4, 320), gap, run("Northern ponds, Journal of Invented Rain 6 (2016) 16–26.", 4, 320)], { reference: true }));
        expect(wvRefList(s).entries[5].text).to.equal("[6] A. Raindrop, The splash of the Northern ponds, Journal of Invented Rain 6 (2016) 16–26.");
    });
    it("a running head between the two parts of an entry does not keep them apart", () => {
        const got = wvRefList(withBlocks(3, [block("paragraph", 4, 500, [run("Invented manuscript of the rain", 4, 500)])])).entries.map((e) => e.text);
        expect(got[2]).to.equal(third);
        expect(got.length).to.equal(6);
    });
    it("nor does Zotero's own link from its first part to the next entry", () => {
        const got = wvRefList(withBlocks(3, [], true)).entries.map((e) => e.text);
        expect(got[2]).to.equal(third);
        expect(got[3]).to.match(/^\[4\] A\. Raindrop, .* 14–24\.$/);
    });
    it("where the text cites the joined two goes to the one whose number it prints", () => {
        const l = (wvWithoutLineNumbers(list()).content[17] as any).content;
        expect([l[3].backRefs, l[4].backRefs]).to.deep.equal([[], [[18, 1]]]);
        expect([l[2].nextPart, l[3].previousPart, l[3].nextPart, l[4].previousPart]).to.deep.equal([[17, 3], [17, 2], undefined, undefined]);
    });
});
