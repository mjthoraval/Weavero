// Node-tier unit tests for asideReadings (src/lib/cite-find.ts; capcite369, 2026-12-30): a citation in the text beside
// the body (a caption, a table, its notes) that no link stands on is added as in the body. All names, titles and
// journals are invented.
import { expect } from "chai";
import { wvCfMatchPage, wvCfPrepare, wvCfStyle } from "../../src/lib/cite-find";
import type { WvCfChar, WvCfEntry, WvCfOverlay } from "../../src/lib/cite-find";

type Line = string | [string, "auxiliary" | "excluded"];
/** Lines of characters, 5 points each, a space 3; "^{12}" raised. */
function page(lines: Line[]): WvCfChar[] {
    const out: WvCfChar[] = [];
    lines.forEach((l, k) => {
        const [s, flow] = typeof l === "string" ? [l, undefined] : l, y = 700 - 14 * k;
        let x = 50, up = false;
        for (let i = 0; i < s.length; i++) {
            const c = s[i];
            if (c === "^" && s[i + 1] === "{") { up = true; i++; continue; }
            if (up && c === "}") { up = false; continue; }
            if (c === " ") { out[out.length - 1].spaceAfter = true; x += 3; continue; }
            out.push({ c, rect: up ? [x, y + 4, x + 3, y + 11] : [x, y, x + 5, y + 10], sup: up, sub: false, fontName: "F", fontSize: up ? 7 : 10, spaceAfter: false, lineBreakAfter: false, ...(flow ? { flowClass: flow } : {}) });
            x += up ? 3 : 5;
        }
        out[out.length - 1].lineBreakAfter = true;
    });
    return out;
}
function box(chars: WvCfChar[], part: string, nth = 0): number[] {
    const p = part.replace(/ /g, ""), s = chars.map((c) => c.c).join("");
    let i = -1;
    for (let k = 0; k <= nth; k++) i = s.indexOf(p, i + 1);
    if (i < 0) throw new Error("no " + part);
    const a = chars[i].rect as number[], b = chars[i + p.length - 1].rect as number[];
    return [a[0], a[1], b[2], b[3]];
}
const at = (k: number) => [[9, 50, 700 - 30 * k, 500, 710 - 30 * k]];
const AY: WvCfEntry[] = ["Orbel, A. & Tamsin, B. 2015 Beads in a tray. J. Trays 1, 1–9.", "Fenwick, D., Orbel, A. & Yates, F. 2016 Trays of beads. J. Trays 2, 1–9.",
    "Quill, C. 2018 Wet trays. J. Trays 6, 1–9."].map((text, k) => ({ text, rects: at(k) }));
const NUM: WvCfEntry[] = ["A. Orbel, Beads in a tray, J. Trays 1 (2015) 1.", "D. Fenwick, Trays of beads, J. Trays 2 (2016) 1.", "C. Quill, Wet trays, J. Trays 6 (2018) 1."]
    .map((text, k) => ({ label: "[" + (k + 1) + "]", text: "[" + (k + 1) + "] " + text, rects: at(k) }));
const run = (es: WvCfEntry[], chars: WvCfChar[], ovs: WvCfOverlay[] = []) => wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(es, wvCfStyle(es)), ovs);
const texts = (es: WvCfEntry[], lines: Line[]) => run(es, page(lines)).add.map((a) => [a.text, a.entryIndexes, !!a.aside]);

describe("cite-aside: a citation in the text beside the body", function () {
    it("a caption's citation is added whole, as the body's; the two told apart", function () {
        expect(texts(AY, ["As in Orbel & Tamsin (2015) here.", ["Figure 1. Data of Orbel & Tamsin (2015).", "auxiliary"]]))
            .to.deep.equal([["Orbel & Tamsin (2015)", [0], false], ["Orbel & Tamsin (2015)", [0], true]]);
        expect(texts(NUM, ["As in [2] here.", ["Figure 1. Data of Ref. [1] and of [2, 3].", "auxiliary"]]))
            .to.deep.equal([["[2]", [1], false], ["[1]", [0], true], ["[2, 3]", [1, 2], true]]);
    });
    it("the PDF's own link on the year does not stop it", function () {
        const c = page(["The body.", ["Figure 1. Data of Orbel & Tamsin (2015).", "auxiliary"]]);
        const own: WvCfOverlay = { type: "internal-link", source: "annotation", rects: [box(c, "2015")], dest: { pageIndex: 9, rects: [[50, 710, 50, 710]] } };
        const r = run(AY, c, [own]);
        expect(r.add.map((a) => [a.text, a.entryIndexes])).to.deep.equal([["Orbel & Tamsin (2015)", [0]]]);
        expect(r.hide).to.deep.equal([]);
    });
    it("a page of captions and tables alone: its citations too", function () {
        expect(texts(AY, [["Table 1. Trays, after Quill (2018).", "auxiliary"], ["a From Fenwick et al. 2016.", "auxiliary"]]))
            .to.deep.equal([["Quill (2018)", [2], true], ["Fenwick et al. 2016", [1], true]]);
    });
    it("a link of Zotero's there stays, and nothing is added over it", function () {
        const c = page(["The body.", ["Figure 1. Data of Orbel & Tamsin (2015).", "auxiliary"]]);
        const r = run(AY, c, [{ type: "citation", source: "sdt", rects: [box(c, "Orbel & Tamsin (2015")], refTexts: [AY[0].text] }]);
        expect([r.add, r.hide]).to.deep.equal([[], []]);
    });
    it("a sentence of the body goes on after the caption; the caption takes no name of the body's", function () {
        expect(texts(AY, ["The beads roll, as Orbel &", ["Figure 1. A tray of 2015.", "auxiliary"], "Tamsin (2015) have shown."]))
            .to.deep.equal([["Orbel & Tamsin (2015)", [0], false]]);
        expect(texts(AY, ["The beads roll, says Quill", ["(2018) is no caption's.", "auxiliary"]])).to.deep.equal([]);
    });
    it("the page's furniture stays unread", function () {
        expect(texts(AY, ["The body.", ["Orbel & Tamsin (2015)", "excluded"]])).to.deep.equal([]);
    });
    it("raised numbers: after a word, a name, a year; an equation's exponent is none", function () {
        const es: WvCfEntry[] = NUM.map((e, k) => ({ label: (k + 1) + ".", text: (k + 1) + ". " + e.text.replace(/^\[\d\] /, ""), rects: at(k) }));
        const style = { ...wvCfStyle(es), kind: "superscript" as const, superscript: true, brackets: false };
        const got = (l: string) => wvCfMatchPage({ pageIndex: 1, chars: page(["The body.", [l, "auxiliary"]]) }, wvCfPrepare(es, style), []).add.map((a) => a.text);
        expect(got("Figure 1. The tray of Tamsin and Orbel^{1} and of others.^{2,3}")).to.deep.equal(["1", "2,3"]);
        expect(got("From Orbel et al.^{1} and from Quill (2018)^{3} too")).to.deep.equal(["1", "3"]);
        expect(got("as shown in (h).^{2} The tray is wet.^{3}")).to.deep.equal(["2", "3"]);
        expect(got("Institute of Trays, France. ^{2}Department of Beads"), "an address's mark").to.deep.equal([]);
        expect(got("C = Area Perimeter^{2} and tan^{1} q"), "a quantity, a function").to.deep.equal([]);
        expect(got("p = We h^{3} + Wer^{2} q and Pf^{1} = Ro^{2}")).to.deep.equal([]);
    });
    it("brackets in raised type, in a paper that cites so: any word before them", function () {
        expect(texts(NUM, ["The body.", ["Fig 4 Four trays by Kuh model ^{[3]}", "auxiliary"]])).to.deep.equal([["[3]", [2], true]]);
    });
    it("an equation's number in square brackets, in a paper whose list is not labelled so", function () {
        const es: WvCfEntry[] = NUM.map((e, k) => ({ label: (k + 1) + ".", text: (k + 1) + ". " + e.text.replace(/^\[\d\] /, ""), rects: at(k) }));
        expect(texts(es, ["The body.", ["R = c V / 8 , [2]", "auxiliary"], ["dR = q h . [3]", "auxiliary"]])).to.deep.equal([]);
        expect(texts(es, ["The body.", ["Figure 1. The tray of Fenwick et al [2]", "auxiliary"], ["from [3] with leave", "auxiliary"]])).to.deep.equal([["[2]", [1], true], ["[3]", [2], true]]);
        // After values alone nothing says that it cites (capfix369, 2026-12-30: "7.1 [5, 15]" is an interval as often); a column's head does:
        // cite-aside-stands.unit.ts.
        expect(texts(NUM, ["The body.", ["Tray 0.259 18.4 [2]", "auxiliary"]]), "a table's cell, in the others").to.deep.equal([]);
        expect(texts(NUM, ["The body.", ["0.259 18.4 Tray [2]", "auxiliary"]])).to.deep.equal([["[2]", [1], true]]);
    });
    it("the label of an entry, its own words after it, is no citation of it", function () {
        expect(texts(NUM, ["The body.", ["[2] D. Fenwick, Trays of beads, J. Trays 2 (2016) 1.", "auxiliary"]])).to.deep.equal([]);
        expect(texts(NUM, ["The body.", ["[2] D. Fenwick has shown", "auxiliary"]])).to.deep.equal([["[2]", [1], true]]);
    });
    it("one number in round brackets: a table's count, or after its entry's author", function () {
        const es: WvCfEntry[] = NUM.map((e, k) => ({ label: (k + 1) + ".", text: (k + 1) + ". " + e.text.replace(/^\[\d\] /, ""), rects: at(k) }));
        const style = { ...wvCfStyle(es), kind: "paren" as const, parens: true, single: true, brackets: false };
        const got = (l: string) => wvCfMatchPage({ pageIndex: 1, chars: page(["The body.", [l, "auxiliary"]]) }, wvCfPrepare(es, style), []).add.map((a) => a.text);
        expect(got("Surface trays (2) Wet trays (3) Levels")).to.deep.equal([]);
        expect(got("Data of Fenwick et al. (2) and more")).to.deep.equal(["(2)"]);
    });
    it("no citation: a name of another work, an unlisted number, a matrix's index", function () {
        expect(texts(AY, ["The body.", ["Figure 1. Data of Marlo & Tamsin (2015), in 2016.", "auxiliary"]])).to.deep.equal([]);
        expect(texts(NUM, ["The body.", ["Figure 1. Values of A[2] and of [7], x = [1, 2].", "auxiliary"]])).to.deep.equal([]);
    });
});
