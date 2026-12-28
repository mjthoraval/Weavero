// Node-tier unit tests for src/lib/cite-box.ts (a citation's box found on its page's text, plan
// row AD) -- plain Node via `npm run test:unit`, no Zotero. Pages in PDF space (points, y up);
// a word's characters share its width evenly.
import { expect } from "chai";
import { wvCiteBoxes, wvCiteRects, wvCbNorm } from "../../src/lib/cite-box";
import type { WvCbChar } from "../../src/lib/cite-box";
import { wvCpCrop } from "../../src/lib/cite-preview";
import type { WvCpSeg } from "../../src/lib/cite-preview";

/** The characters of `text` from x1 to x2 on the line whose box is y1..y2 (as `inlineRect`). */
const word = (text: string, x1: number, x2: number, y1: number, y2: number = y1 + 13): WvCbChar[] => {
    const w = (x2 - x1) / text.length;
    return Array.from(text, (c, i) => ({ c, inlineRect: [x1 + i * w, y1, x1 + (i + 1) * w, y2] }));
};
const near = (a: number[][] | null, b: number[][]) => {
    expect(a, "found").to.not.equal(null);
    expect(a!.length).to.equal(b.length);
    a!.forEach((r, i) => r.forEach((v, k) => expect(v).to.be.closeTo(b[i][k], 0.01)));
};

describe("cite-box: a citation found on its page", () => {
    // Josserand 2016 p. 775 (MJT 2026-12-02 ~22:03): "Josserand & Thoroddsen 2016" is printed at
    // x 210.7-346.3; Zotero's structure data stores 202.0-333.2 (8.7 pt left at its start, 13.1 at
    // its end: the spaces before the blue years dropped, 4.4 pt each).
    const Y = 600;
    const line = [
        ...word("reviewed", 120, 160, Y), ...word("by", 164, 175, Y),
        ...word("Josserand", 210.7, 252, Y), ...word("&", 256, 262, Y),
        ...word("Thoroddsen", 266, 318, Y), ...word("2016", 322.5, 346.3, Y),
        ...word("for", 350, 365, Y),
    ];
    const above = word("Theprevious line holds Josserand & Thoroddsen 2016 too", 72, 540, Y + 14);

    it("Josserand 2016 p. 775: the printed words, not the stored box", () => {
        near(wvCiteBoxes("Josserand & Thoroddsen 2016", [[202.0, Y, 333.2, Y + 13]], line.concat(above)), [[210.7, Y, 346.3, Y + 13]]);
    });
    it("the same as a place's [page, ...] boxes; the stored ones when the text does not spell it", () => {
        const stored = [[0, 202.0, Y, 333.2, Y + 13]];
        near(wvCiteRects("Josserand & Thoroddsen 2016", stored, () => line), [[0, 210.7, Y, 346.3, Y + 13]]);
        expect(wvCiteRects("Josserand & Zaleski 2003", stored, () => line)).to.equal(stored);
        // The page's text not known.
        expect(wvCiteRects("Josserand & Thoroddsen 2016", stored, () => null)).to.equal(stored);
        // A citation on two pages: each part's text is not known, the stored boxes stay.
        const two = [[0, 500, Y, 540, Y + 13], [1, 72, 700, 100, 713]];
        expect(wvCiteRects("Josserand & Thoroddsen 2016", two, () => line)).to.equal(two);
    });
    it("of two places spelling it on the line, the one nearest the stored start", () => {
        const twice = [...word("Smith2001", 100, 150, Y), ...word("and", 154, 170, Y), ...word("Smith2001", 300, 350, Y)];
        near(wvCiteBoxes("Smith 2001", [[290, Y, 338, Y + 13]], twice), [[300, Y, 350, Y + 13]]);
        near(wvCiteBoxes("Smith 2001", [[95, Y, 142, Y + 13]], twice), [[100, Y, 150, Y + 13]]);
    });
    it("a citation on two lines, cut by a hyphen: one box per line", () => {
        const l1 = [...word("as", 400, 410, Y), ...word("in", 414, 424, Y), ...word("Thor-", 470, 540, Y)];
        const l2 = [...word("oddsen", 72, 110, Y - 14), ...word("2002,", 114, 140, Y - 14), ...word("who", 144, 165, Y - 14)];
        near(wvCiteBoxes("Thoroddsen 2002", [[462, Y, 540, Y + 13], [72, Y - 14, 132, Y - 1]], l1.concat(l2)),
            [[470, Y, 540, Y + 13], [72, Y - 14, 140 - 26 / 5, Y - 1]]);
    });
    it("two columns: the next column's text on the same line never comes in between", () => {
        const l1 = [...word("see", 200, 215, Y), ...word("Klaseboer,", 220, 296, Y), ...word("Other", 316, 350, Y), ...word("column", 354, 400, Y)];
        const l2 = [...word("Manica", 54, 90, Y - 14), ...word("&", 94, 100, Y - 14), ...word("Chan2014", 104, 150, Y - 14), ...word("right", 316, 340, Y - 14)];
        near(wvCiteBoxes("Klaseboer, Manica & Chan 2014", [[215, Y, 296, Y + 13], [54, Y - 14, 146, Y - 1]], l1.concat(l2)),
            [[220, Y, 296, Y + 13], [54, Y - 14, 150, Y - 1]]);
    });
    it("a ligature, dashes and quotes as the citation writes them", () => {
        expect(wvCbNorm("ﬁ – ’")).to.equal("fi-'");
        // "Griffith" printed with the "ﬁ" ligature, its years with an en dash.
        const lig = [...word("Grif", 100, 120, Y), { c: "ﬁ", inlineRect: [120, Y, 127, Y + 13] }, ...word("th", 127, 135, Y), ...word("1990–1991", 139, 180, Y)];
        near(wvCiteBoxes("Griffith 1990-1991", [[96, Y, 175, Y + 13]], lig), [[100, Y, 180, Y + 13]]);
    });
    it("nothing to read: null", () => {
        expect(wvCiteBoxes("", [[0, Y, 10, Y + 13]], line)).to.equal(null);
        expect(wvCiteBoxes("Josserand", [], line)).to.equal(null);
        expect(wvCiteBoxes("Josserand", [[0, Y, 10, Y + 13]], [])).to.equal(null);
        // A line elsewhere on the page.
        expect(wvCiteBoxes("Josserand & Thoroddsen 2016", [[202, 100, 333, 113]], line)).to.equal(null);
    });
    it("the citation starts on its first stored line, the nearest place wins, every word is spelled", () => {
        const l1 = [...word("see", 440, 460, Y), ...word("Kelner", 470, 540, Y)];
        const l2 = [...word("2012,andinthesameway", 72, 455, Y - 14), ...word("Kelner2012", 460, 520, Y - 14)];
        const want = [[470, Y, 540, Y + 13], [72, Y - 14, 72 + 4 * (455 - 72) / 20, Y - 1]];
        near(wvCiteBoxes("Kelner 2012", [[462, Y, 540, Y + 13], [72, Y - 14, 100, Y - 1]], l1.concat(l2)), want);
        near(wvCiteRects("Kelner 2012", [[3, 462, Y, 540, Y + 13], [3, 72, Y - 14, 100, Y - 1]], () => l1.concat(l2)), want.map((b) => [3, ...b]));
        const run = [...word("Kelner2012", 100, 150, Y), ...word("andlaterin", 154, 204, Y), ...word("Kelner2012", 208, 258, Y)];
        near(wvCiteBoxes("Kelner 2012", [[95, Y, 142, Y + 13]], run), [[100, Y, 150, Y + 13]]);
        const one = [[100, Y, 200, Y + 13]];
        expect(wvCiteBoxes("Kelner 2012", one, word("KelnerandBrand2010,2012", 100, 215, Y)), "words between").to.equal(null);
        expect(wvCiteBoxes("Kelner 2012", one, word("Kel-ner2012", 100, 155, Y)), "a hyphen inside the line").to.equal(null);
        expect(wvCiteBoxes("Kelner 2012", [...one, [72, Y - 14, 100, Y - 1]], [...word("Kelner/", 100, 135, Y), ...word("2012", 72, 92, Y - 14)]), "a line's end that is no hyphen").to.equal(null);
    });
    it("two pages: the stored boxes even where one page spells it all; two stored boxes of one line: one box; figures of a private font; a ligature at the end", () => {
        const two = [[0, 202, Y, 333.2, Y + 13], [1, 72, 700, 100, 713]];
        expect(wvCiteRects("Josserand & Thoroddsen 2016", two, () => line)).to.equal(two);
        near(wvCiteBoxes("Kelner 2012", [[98, Y, 148, Y + 13], [162, Y, 182, Y + 13]], [...word("Kelner", 100, 150, Y), ...word("2012", 164, 184, Y)]), [[100, Y, 184, Y + 13]]);
        expect(wvCbNorm("\uf732\uf730\uf731\uf732 \uf761")).to.equal("2012a");
        near(wvCiteBoxes("Orlof", [[100, Y, 125, Y + 13]], [...word("Orlo", 100, 120, Y), { c: "\ufb00", inlineRect: [120, Y, 127, Y + 13] }]), [[100, Y, 127, Y + 13]]);
    });
});

describe("cite-box: the picture's crop once the box is found", () => {
    // View space (y down), lines 10 points high, 12 apart, a column 72-540.
    const seg = (x1: number, y: number, x2: number): WvCpSeg => ({ rect: [x1, y, x2, y + 10], fs: 10, rot: 0 });
    const page = Array.from({ length: 50 }, (_, i) => seg(72, 60 + 12 * i, 540));
    it("a citation at the column's start: the stored box 8.7 pt left widened the crop past the column, the found one does not", () => {
        const y = 60 + 12 * 20;
        const found = wvCpCrop(page, [[72, y, 150, y + 10]], [], [612, 792])!.crop;
        expect(found[0]).to.equal(64);
        const stored = wvCpCrop(page, [[72 - 8.7, y, 150 - 13.1, y + 10]], [], [612, 792])!.crop;
        expect(stored[0]).to.be.closeTo(64 - 8.7, 0.01);
    });
});

describe("cite-box: an accent that is a character of its own", () => {
    it("belongs to the letter before it: the citation is found", () => {
        const page = (t: string) => {
            const out: Array<{ c: string; rect: number[] }> = [];
            let x = 60;
            for (const c of Array.from(t)) {
                if (c !== " ") out.push({ c, rect: c === "\u0301" ? [x - 5, 100, x, 110] : [x, 100, x + 5, 110] });
                if (c !== "\u0301") x += 5;
            }
            return out;
        };
        for (const t of ["Kelne\u0301r 2012", "Kelner\u0301 2012"]) for (const say of [t, t.normalize("NFC")])
            expect(wvCiteBoxes(say, [[50, 100, 100, 110]], page(t)), say).to.deep.equal([[60, 100, 115, 110]]);
    });
});
