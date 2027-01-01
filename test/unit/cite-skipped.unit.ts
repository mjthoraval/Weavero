// Node-tier unit tests for src/lib/cite-fit.ts and its use in cite-find.ts (wrongwork364, 2026-12-30): an
// author-year citation in text the finder skips (a caption, a table), whose name Zotero links to every work with
// that name. All names, titles and journals are invented.
import { expect } from "chai";
import { wvCfMatchPage, wvCfPrepare, wvCfStyle } from "../../src/lib/cite-find";
import type { WvCfChar, WvCfEntry, WvCfOverlay } from "../../src/lib/cite-find";
import { wvOnBoxLine } from "../../src/lib/cite-fit";

/** Lines of characters, 5 points each, a space 3; `h` high, `step` apart. `flow`: the skipped lines. */
function page(lines: string[], flow: number[] = [], h = 10, step = 14): WvCfChar[] {
    const out: WvCfChar[] = [];
    lines.forEach((s, k) => {
        let x = 50;
        for (const c of s) {
            if (c === " ") { out[out.length - 1].spaceAfter = true; x += 3; continue; }
            out.push({ c, rect: [x, 700 - step * k, x + 5, 700 - step * k + h], sup: false, sub: false, fontName: "F", fontSize: h, spaceAfter: false, lineBreakAfter: false, ...(flow.includes(k) ? { flowClass: "auxiliary" } : {}) });
            x += 5;
        }
        out[out.length - 1].lineBreakAfter = true;
    });
    return out;
}
/** The box of the `nth` `part`, `up` points higher than its letters. */
function box(chars: WvCfChar[], part: string, nth = 0, up = 0): number[] {
    const p = part.replace(/ /g, ""), s = chars.map((c) => c.c).join("");
    let i = -1;
    for (let k = 0; k <= nth; k++) i = s.indexOf(p, i + 1);
    if (i < 0) throw new Error("no " + part);
    const a = chars[i].rect as number[], b = chars[i + p.length - 1].rect as number[];
    return [a[0], a[1], b[2], b[3] + up];
}
const LIST = [
    "Orbel, A., Tamsin, B. & Quill, C. 2015 Beads in a tray. J. Trays 1, 1–9.",      // 0
    "Fenwick, D., Orbel, A. & Yates, F. 2016 Trays of beads. J. Trays 2, 1–9.",      // 1
    "Orbel, A., Marlo, E. & Dunmore, I. 2017 Slow beads. J. Trays 3, 1–9.",          // 2
    "Orbel, A., Marlo, E. & Wessel, H. 2018a Beads that roll. J. Trays 4, 1–9.",     // 3
    "Orbel, A., Marlo, E. & Yates, F. 2018b Beads that stop. J. Trays 5, 1–9.",      // 4
    "Tamsin, B. & Quill, C. 2018 Wet trays. J. Trays 6, 1–9.",                       // 5
];
const es: WvCfEntry[] = LIST.map((text, k) => ({ text, rects: [[9, 50, 700 - 30 * k, 500, 710 - 30 * k]] }));
type Z = [part: string, works: number[], nth?: number, up?: number];
function shown(chars: WvCfChar[], zotero: Z[]): Array<[string, number[]]> {
    const ovs: WvCfOverlay[] = zotero.map(([part, ks, nth, up]) => ({ type: "citation", source: "sdt", rects: [box(chars, part, nth, up)], refTexts: ks.map((k) => LIST[k]) }));
    const r = wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(es, wvCfStyle(es)), ovs);
    return zotero.filter((_z, i) => !r.hide.includes(i)).map(([part, ks]): [string, number[]] => ["Z " + part, ks])
        .concat(r.add.map((a): [string, number[]] => [a.text, a.entryIndexes]));
}
const BODY = "The beads are slow here.";

describe("cite-skipped: a citation in a caption or a table, its name linked to every work with that name", function () {
    it("a caption: the one work of these names and this year takes the place of all", function () {
        const c = page([BODY, "Figure 2. Beads, from Orbel et al. (2015) with leave."], [1]);
        expect(shown(c, [["Orbel", [0, 1, 2, 3, 4]], ["2015", [0]]])).to.deep.equal([["Orbel et al. (2015)", [0]]]);
        expect(shown(c, [["Orbel", [0, 1, 2]]])).to.deep.equal([["Orbel et al. (2015)", [0]]]);
        const d = page([BODY, "Figure 2. From Orbel et al. (2018b)."], [1]);
        expect(shown(d, [["Orbel", [3, 4]]])).to.deep.equal([["Orbel et al. (2018b)", [4]]]);
    });
    it("a run of years after one name: each year its work, also where Zotero links the name only", function () {
        const c = page([BODY, "Figure 2. From Orbel et al. (2015, 2017), with leave."], [1]);
        const both = [["Orbel et al. (2015", [0]], ["2017)", [2]]];
        expect(shown(c, [["Orbel", [0, 1, 2, 3, 4]]]).map(([t, k]) => [t.replace(/[,)]$/, ""), k])).to.deep.equal(both.map(([t, k]) => [String(t).replace(/[,)]$/, ""), k]));
        const d = page([BODY, "From Orbel et al. (2015) and Tamsin & Quill (2018)."], [1]);
        // (The second one has no link of Zotero's: added too since capcite369, 2026-12-30, test/unit/cite-aside.unit.ts.)
        expect(shown(d, [["Orbel", [0, 1, 2]]]), "the next citation is no year of the run").to.deep.equal([["Orbel et al. (2015)", [0]], ["Tamsin & Quill (2018)", [5]]]);
    });
    it("a page of a table alone", function () {
        const c = page(["12 North tray Orbel et al. (2015) 620", "13 South tray Orbel et al. (2017) 621"], [0, 1]);
        expect(shown(c, [["Orbel", [0, 1, 2]], ["Orbel", [0, 1, 2], 1]])).to.deep.equal([["Orbel et al. (2015)", [0]], ["Orbel et al. (2017)", [2]]]);
    });
    it("tight rows, Zotero's boxes reaching into the row above: each row its own", function () {
        const c = page(["Orbel et al. (2015) 620", "Orbel et al. (2017) 621", "Orbel et al. (2018a) 622"], [0, 1, 2], 5, 7);
        expect(shown(c, [["Orbel", [0, 1, 2, 3], 0, 5], ["Orbel", [0, 1, 2, 3], 1, 5], ["Orbel", [0, 1, 2, 3], 2, 5]]))
            .to.deep.equal([["Orbel et al. (2015)", [0]], ["Orbel et al. (2017)", [2]], ["Orbel et al. (2018a)", [3]]]);
    });
    it("a page turned by 90 degrees: its rows cannot be told by height, nothing changes", function () {
        const turn = (r: number[]) => [710 - r[3], r[0], 710 - r[1], r[2]];   // up the page, the next row to the right
        for (const up of [0, 5]) {
            const c = page(["12 Orbel et al. (2015) 620", "13 Orbel et al. (2017) 621", "14 Orbel et al. (2018a) 622"], [0, 1, 2], 5, 7);
            const boxes = [0, 1, 2].map((n) => turn(box(c, "Orbel", n, up)));
            c.forEach((ch) => { ch.rect = turn(ch.rect as number[]); });
            const r = wvCfMatchPage({ pageIndex: 1, chars: c }, wvCfPrepare(es, wvCfStyle(es)), boxes.map((q): WvCfOverlay => ({ type: "citation", source: "sdt", rects: [q], refTexts: [0, 1, 2, 3].map((k) => LIST[k]) })));
            expect([r.hide, r.add.map((x) => x.text)], "boxes " + up + " wider").to.deep.equal([[], []]);
        }
    });
    it("no one work agrees, or none of Zotero's: its link stays as it is", function () {
        const at = (s: string) => page([BODY, s], [1]);
        expect(shown(at("From Orbel et al. (2018)."), [["Orbel", [3, 4]]]), "two of 2018").to.deep.equal([["Z Orbel", [3, 4]]]);
        expect(shown(at("From Orbel et al. (2009)."), [["Orbel", [0, 1, 2]]]), "a year the list misses").to.deep.equal([["Z Orbel", [0, 1, 2]]]);
        expect(shown(at("From Orbel et al. (2015)."), [["Orbel", [1, 2]]]), "the work is not among Zotero's").to.deep.equal([["Z Orbel", [1, 2]]]);
        expect(shown(at("From Orbel et al., with leave."), [["Orbel", [0, 1, 2]]]), "no year").to.deep.equal([["Z Orbel", [0, 1, 2]]]);
    });
    // Until capcite369 (2026-12-30) nothing was added where Zotero links nothing: a caption counted as the page's furniture.
    it("where Zotero links nothing it is added as in the body; where it links one right work, that link stays", function () {
        const c = page([BODY, "From Orbel et al. (2015) and Tamsin & Quill (2018)."], [1]);
        expect(shown(c, [])).to.deep.equal([["Orbel et al. (2015)", [0]], ["Tamsin & Quill (2018)", [5]]]);
        for (const part of ["Orbel et al. (2015)", "Orbel", "2015"]) expect(shown(c, [[part, [0]]])).to.deep.equal([["Z " + part, [0]], ["Tamsin & Quill (2018)", [5]]]);
    });
    it("a neighbour that stays keeps Weavero's reading out, and then nothing is hidden", function () {
        const c = page([BODY, "From Orbel et al. (2015) with leave."], [1]);
        expect(shown(c, [["Orbel", [0, 1, 2]], ["al. (2015) with", [5]]])).to.deep.equal([["Z Orbel", [0, 1, 2]], ["Z al. (2015) with", [5]]]);
    });
});

describe("cite-fit: the line a box stands on", function () {
    it("the row whose letters it holds best, the lower one of two alike", function () {
        // In reading order: two letters of the row above, the row's three, one of the row below.
        const rows = [[0, 20, 5, 25], [5, 20, 10, 25], [0, 13, 5, 18], [5, 13, 10, 18], [10, 13, 15, 18], [10, 6, 15, 11]];
        expect(wvOnBoxLine(rows, [0, 13, 15, 23])).to.deep.equal([2, 3, 4]);
        expect(wvOnBoxLine(rows, [0, 13, 15, 25])).to.deep.equal([2, 3, 4]);
        expect(wvOnBoxLine([], [0, 0, 1, 1])).to.deep.equal([]);
        expect(wvOnBoxLine([[0, 0, 5, 5], [0, 5, 5, 10], [0, 10, 5, 15]], [0, 0, 5, 15]), "a turned line").to.deep.equal([]);
        expect(wvOnBoxLine([[0, 7, 5, 12], [5, 7, 10, 12], [0, 0, 5, 5], [5, 0, 10, 5]], [0, 0, 10, 10]), "two rows of two letters").to.deep.equal([2, 3]);
    });
});
