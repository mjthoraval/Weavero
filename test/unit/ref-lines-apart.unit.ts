// The second lines of an old scan's references, listed after a run of first lines (lib/ref-lines-apart.ts, lib/ref-list.ts).
import { expect } from "chai";
import { wvLinesTogether } from "../../src/lib/ref-lines-apart";
import { wvRefList } from "../../src/lib/ref-list";

const LEFT = 52, IN = 70, HIGH = 9, PITCH = 11;
const item = (text: string, x: number, y: number, more: object = {}) => ({ type: "listitem", anchor: { pageRects: [[4, x, y, 430, y + HIGH]] }, content: [{ text, anchor: { textMap: JSON.stringify([[0, 4, x, y, 430, y + HIGH, ...[...text.replace(/\s/g, "")].map(() => 4)]]) } }], ...more });
const ENTRIES = [
    ["ALDER, A. & BIRCH, B. 1961 The rain on six ponds of the north. Part 2: The ponds after a drop-", "formed ring. Rain J. 27, 853–856."],
    ["CLOUD, C. 1967 The snow on the roofs of the town and what the wind makes of it. J. Invented", "Snow 29, 177–185."],
    ["DROP, D. 1968 Hail on the quay. Rain J. 11, 877–879."],
    ["ELM, E. & FIR, F. 1970 A survey of the frost on the windows of the north, a winter long, in", "the houses by the quay. Rain J. 31, 654–667."],
    ["GALE, G. 1972 Wind on the hills. In The Winter Book (ed. H. Hoar), second printing, revised,", "pp. 131–150. Quay Press."],
    ["IVY, I. 1974 Fog over the ponds. J. Invented Snow 38, 98–107."],
];
/** The list as Zotero reads the scan: every first line, then every second one; `inOrder`: each under its first. */
const scan = (entries = ENTRIES, { inOrder = false, first = LEFT, rest = IN } = {}) => {
    let y = 600;
    const at = entries.map((e) => e.map((text, k) => { y -= PITCH; return item(text, k ? rest : first, y, { reference: true }); }));
    const items = inOrder ? at.flat() : [...at.map((e) => e[0]), ...at.flatMap((e) => e.slice(1))];
    return { content: [{ type: "heading", anchor: { pageRects: [[4, 207, 620, 279, 629]] }, content: [{ text: "REFERENCES" }] }, { type: "list", content: items as any[] }] };
};
const texts = (s: any) => wvRefList(s).entries.map((e) => e.text);
const WHOLE = ENTRIES.map((e) => e.join(" ").replace("drop- formed", "drop-formed"));

describe("the second lines of a scan's references, listed after the first ones", () => {
    it("each goes back under its reference", () => {
        expect(texts(scan())).to.deep.equal(WHOLE);
    });
    it("in the structure, a copy: the text, the boxes and the places that cite it go over, the item stays, empty", () => {
        const s = scan();
        s.content[1].content[6].backRefs = [[0, 3]];
        s.content[1].content[0].backRefs = [[0, 1]];
        const before = JSON.stringify(s), list = wvLinesTogether(s).content[1].content as any[];
        expect(JSON.stringify(s)).to.equal(before);
        expect(list).to.have.length(10);
        expect(list[0].backRefs).to.deep.equal([[0, 1], [0, 3]]);
        expect(list[0].anchor.pageRects).to.deep.equal([[4, LEFT, 589, 430, 598], [4, IN, 578, 430, 587]]);
        expect([list[6].content[0].text, list[6].reference, list[6].backRefs]).to.deep.equal(["", undefined, undefined]);
        expect(list[2]).to.equal(s.content[1].content[2]);
    });
    it("what Zotero joined by the order of the items is undone, and a part on the next page kept", () => {
        const s = scan(), list = s.content[1].content;
        list[5].nextPart = [1, 6]; list[6].previousPart = [1, 5]; list[9].nextPart = [3, 0];
        const got = wvLinesTogether(s).content[1].content as any[];
        expect([got[5].nextPart, got[6].previousPart, got[4].nextPart]).to.deep.equal([undefined, undefined, [3, 0]]);
    });
    it("a part of the same list, on the next page, whose earlier line has moved: it goes on from the reference that took the line", () => {
        const s = scan(), list = s.content[1].content;
        // The fifth reference's second line goes on at the top of the next page; another part there followed a line that ends.
        list[9].nextPart = [1, 10];
        list.push({ ...item("second printing.", IN, 600, { previousPart: [1, 9] }), anchor: { pageRects: [[5, IN, 600, 430, 609]] } } as any);
        list.push({ ...item("Rain Office.", IN, 560, { previousPart: [1, 8] }), anchor: { pageRects: [[5, IN, 560, 430, 569]] } } as any);
        const got = wvLinesTogether(s).content[1].content as any[];
        expect([got[4].nextPart, got[10].previousPart]).to.deep.equal([[1, 10], [1, 4]]);
        expect(got[11].previousPart, "its line did not go on with it").to.equal(undefined);
    });
    it("a word cut at the line's end stays one word: an accented letter before the hyphen, or first on the next line", () => {
        const joined = (a: string, b: string) => {
            const e = ENTRIES.map((x) => x.slice());
            e[1] = [e[1][0] + " " + a, b + " 29, 177–185."];
            return (wvLinesTogether(scan(e)).content[1].content[1] as any).content.map((r: any) => r.text).join("").slice(e[1][0].length - a.length);
        };
        expect(joined("Caf\u00e9-", "house"), "one character").to.equal("Caf\u00e9-house 29, 177–185.");
        expect(joined("Cafe\u0301-", "house"), "the accent a character of its own").to.equal("Cafe\u0301-house 29, 177–185.");
        expect(joined("Pr\u00e9-", "\u00e9tude"), "after it too").to.equal("Pr\u00e9-\u00e9tude 29, 177–185.");
        expect(joined("Pre-", "\u00e9tude"), "after it alone").to.equal("Pre-\u00e9tude 29, 177–185.");
        expect(joined("Caf\u00e9-", "\u00c9tude"), "a capital begins a word of its own").to.equal("Caf\u00e9- \u00c9tude 29, 177–185.");
    });
    it("a third line goes there too", () => {
        const three = ENTRIES.map((e) => e.slice());
        three[1] = ["CLOUD, C. 1967 The snow on the roofs of the town and what the wind makes of it, seen from", "the quay in a long winter, with the maps of the Rain Office. J. Invented", "Snow 29, 177–185."];
        expect(texts(scan(three))[1]).to.equal(three[1].join(" "));
    });
    it("a reference that stands in a little, under one of a single line, stays its own", () => {
        const s = scan();
        s.content[1].content[3].anchor.pageRects[0][1] += 9;
        expect(texts(s)).to.deep.equal(WHOLE);
    });
    it("nothing changes: in their order, fewer than three, or a list that sets its first lines in", () => {
        const right = scan(ENTRIES, { inOrder: true });
        expect(wvLinesTogether(right)).to.equal(right);
        const two = scan(ENTRIES.map((e, i) => (i < 3 ? e : [e.join(" ")])));
        expect(wvLinesTogether(two)).to.equal(two);
        // The first lines in by 18, listed after the others.
        const first = scan(ENTRIES, { first: IN, rest: LEFT });
        first.content[1].content = [...first.content[1].content.slice(6), ...first.content[1].content.slice(0, 6)];
        expect(wvLinesTogether(first)).to.equal(first);
    });
    it("a line in the next column, or further down, is not its", () => {
        const s = scan(), list = s.content[1].content;
        for (const x of list.slice(6)) { x.anchor.pageRects[0][1] += 400; x.anchor.pageRects[0][3] += 400; }
        expect(wvLinesTogether(s)).to.equal(s);
        const far = scan();
        for (const x of far.content[1].content.slice(6)) { x.anchor.pageRects[0][2] -= 500; x.anchor.pageRects[0][4] -= 500; }
        expect(wvLinesTogether(far)).to.equal(far);
    });
});
