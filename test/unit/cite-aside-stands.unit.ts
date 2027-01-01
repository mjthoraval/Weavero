// Node-tier unit tests for src/lib/cite-aside.ts (capfix369, 2026-12-30): beside the body a number is a citation only with a reason for it.
// Each row has the form of a place on a real page; names, titles, journals and values are invented.
import { expect } from "chai";
import { wvCfMatchPage, wvCfPrepare, wvCfStyle } from "../../src/lib/cite-find";
import type { WvCfChar, WvCfEntry } from "../../src/lib/cite-find";

/** Cells of text beside the body, [x, y, words] each, in the order the PDF has them: 5 points a letter, 3 a space. */
type Cell = [number, number, string];
function cells(list: Cell[]): WvCfChar[] {
    const out: WvCfChar[] = [];
    for (const [x0, y, s] of list) {
        let x = x0;
        for (const c of s) {
            if (c === " ") { out[out.length - 1].spaceAfter = true; x += 3; continue; }
            out.push({ c, rect: [x, y, x + 5, y + 10], sup: false, sub: false, fontName: "F", fontSize: 10, spaceAfter: false, lineBreakAfter: false, flowClass: "auxiliary" });
            x += 5;
        }
        out[out.length - 1].lineBreakAfter = true;
    }
    return out;
}
const WHO = ["Orbel", "Fenwick", "Quill", "Tamsin", "Yates", "Brandvold", "Idowu", "Lunt", "Marsk", "Pell", "Rusk", "Stave"];
const at = (k: number) => [[9, 50, 700 - 30 * k, 500, 710 - 30 * k]];
const LIST: WvCfEntry[] = WHO.map((w, k) => ({ label: "[" + (k + 1) + "]", text: "[" + (k + 1) + "] A. " + w + ", Beads in a tray, J. Trays " + (k + 1) + " (2015) 1.", rects: at(k) }));
const ROUND: WvCfEntry[] = WHO.map((w, k) => ({ label: "(" + (k + 1) + ")", text: "(" + (k + 1) + ") A. " + w + ", Beads in a tray, J. Trays " + (k + 1) + " (2015) 1.", rects: at(k) }));
const read = (es: WvCfEntry[], list: Cell[]) => wvCfMatchPage({ pageIndex: 1, chars: cells(list) }, wvCfPrepare(es, wvCfStyle(es)), []).add.map((a) => a.text);
const line = (s: string): Cell[] => [[50, 700, s]];
const table = (rows: string[][], xs = [50, 200, 350]): Cell[] => rows.flatMap((r, i) => r.map((s, k): Cell => [xs[k], 700 - 14 * i, s]));

describe("cite-aside: a number beside the body, with a reason to be a citation or without", function () {
    const YES: Array<[string, Cell[], string[]]> = [
        ["after a word", line("Figure 1. The spread of a bead on wax [3]"), ["[3]"]],
        ["after \"Ref.\", its accent set apart too", [...line("Beads of 3 mm, ref \u0301. [4]"), [50, 680, "after 2 s, d\u2019apr`e s [5] 7"]], ["[4]", "[5]"]],
        ["after \"et al.\"", line("7.2 Rusken et al. [6] 0.4"), ["[6]"]],
        ["after a name's year", line("Sorbel (1977) [7] 0.4"), ["[7]"]],
        ["after its own author, a value between", line("Quill 0.4 [3] 0.7"), ["[3]"]],
        ["its author in another cell of the row", table([["Fenwick", "0.4", "[2]"], ["0.1", "0.5", "0.2"]]), ["[2]"]],
        ["after a name in capitals and digits", line("0.3 GX150914 [8] 0.4"), ["[8]"]],
        ["after a Chinese word", line("\u6a21\u578b [9] 0.4"), ["[9]"]],
        ["a value that closes a sentence", line("Beads on a tray at an angle of 13 [10]. The tray is wet"), ["[10]"]],
        ["beside a citation already taken", line("Wax trays [1], [2] and [5] 7"), ["[1]", "[2]", "[5]"]],
        ["a column of references", table([["Tray", "Size", "Ref."], ["0.1", "0.5", "[11]"], ["0.2", "0.6", "[4, 5]"]]), ["[11]", "[4, 5]"]],
        ["alone under the words of its cell", [[50, 700, "wet glass beads"], [70, 688, "[12]"], [200, 700, "0.4"]], ["[12]"]],
        ["a letter after one number is no unit", line("Sorbeln [7] K 2100"), ["[7]"]],
        ["nor is a letter that a formula starts with", line("Sorbeln [7, 8] K = 2100"), ["[7, 8]"]],
        ["its author at the end of the line before", [[50, 700, "0.3 Quill"], [50, 686, "0.6 [3] 7"]], ["[3]"]],
        ["first on its line, where the sentence stops", [[50, 700, "as others have seen on trays"], [50, 686, "[3]. The tray is wet"]], ["[3]"]],
        ["after a small word", line("7.1 as in [3] 0.4"), ["[3]"]],
        ["a value, a comma and the sentence goes on", line("Beads on a wet tray at an angle of 13 [10], then the wax"), ["[10]"]],
    ];
    for (const [what, list, want] of YES) it("a citation: " + what, function () { expect(read(LIST, list)).to.deep.equal(want); });

    const NO: Array<[string, Cell[]]> = [
        ["intervals in a column of values", table([["Tray", "Height"], ["0.4", "[2 - 9]"], ["0.5", "[4 - 12]"]])],
        ["an interval times a power of ten, after a word", line("Rolling number [5, 11] \u00b7 103 here")],
        ["an interval with its unit, after a word", line("The speeds were [5, 11] km here")],
        ["an interval with a unit of one letter", line("The delays were [5, 11] s here")],
        ["after \"range\"", line("The trays in the range [5, 11] here")],
        ["a prior in a table", line("7.1 U [2, 10] 0.4")],
        ["a list of settings", line("512] [3,6,12] 7 9")],
        ["a step's label, and the jump to it", [[50, 700, "the tray is wet"], [50, 686, "[1] roll the beads"], [50, 672, "go to [1]"], [50, 658, "aller en [2]"]]],
        ["an equation's number", line("a = b + c 0. [11]")],
        ["an equation's number under the end of words", [[50, 700, "where the tray is wet"], [400, 688, "[11]"]]],
        ["an index in a formula", line("X = Zk [1] Yk [2] + 7")],
        ["a formula that goes on after it, words in it", line("where these beads give A \u2192 A \u2737 [1], beta = 7")],
        ["a direction, a code", line("Beads along the [001] direction and corner [010] here")],
        ["a unit's cell", line("u [1] Control of the tray")],
        ["after a unit", line("30 kPa [2] 0.4")],
        ["values alone before it, a stop after it", line("0.4 0.5 [3]. 7")],
        ["under a sentence that says \"works\", no column's head", [[50, 700, "This tray works for everybody who wets the beads before noon"], [150, 686, "0.4 [3] 7"]]],
        ["the label of another list", [[50, 700, "trays at beads.example"], [50, 686, "[1] P. Donner, Matters of trays"]]],
        ["a factor before a bracket", line("The tray 0.5 roll [3](1 - x)")],
    ];
    for (const [what, list] of NO) it("no citation: " + what, function () { expect(read(LIST, list)).to.deep.equal([]); });

    it("a list in round brackets: pairs of values are none, after a word they are", function () {
        expect(read(ROUND, line("The trays used here are (a, b) = (5, 9), (5, 7), (1, 4), and more of them"))).to.deep.equal([]);
        expect(read(ROUND, line("Beads on a tray, as others have shown (5, 7) here"))).to.deep.equal(["(5, 7)"]);
    });
    it("a small word with a year is no author, though a line of the list starts with it", function () {
        const es: WvCfEntry[] = ["In TRW, during 1961\u20132012, 2019 three trays were warm.", "Orbel, A. 2015 Beads in a tray. J. Trays 1, 1\u20139.", "Quill, C. 2018 Wet trays. J. Trays 6, 1\u20139."].map((text, k) => ({ text, rects: at(k) }));
        expect(read(es, line("In 2019, the trays were wet."))).to.deep.equal([]);
        expect(read(es, line("Beads of Quill 2018, in a tray."))).to.deep.equal(["Quill 2018"]);
    });
});
