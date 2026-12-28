// Node-tier unit tests for src/lib/cite-preview.ts (the picture beside "Cited on p. 775": which
// part of the page it shows, what is tinted, where it goes) -- plain Node via `npm run
// test:unit`, no Zotero. Pages are drawn here in view space (points, y down): lines of text
// given as [x1, y (top), x2], 10 points high.
import { expect } from "chai";
import { wvCpToView, wvCpRot, wvCpSegs, wvCpCrop, wvCpScale, wvCpPlace, wvCpBand, wvCpInkCrop, WV_CP_LINES } from "../../src/lib/cite-preview";
import type { WvCpChar, WvCpSeg } from "../../src/lib/cite-preview";

const PAGE: [number, number] = [612, 792];
const seg = (x1: number, y: number, x2: number, rot = 0): WvCpSeg => ({ rect: [x1, y, x2, y + 10], fs: 10, rot });
/** `n` lines of a column, 12 points apart, from `y`. */
const col = (x1: number, x2: number, y: number, n: number): WvCpSeg[] => Array.from({ length: n }, (_, i) => seg(x1, y + 12 * i, x2));
const box = (x1: number, y: number, x2: number) => [x1, y, x2, y + 10];

describe("cite-preview: PDF to view space", () => {
    it("an upright page flips y; a page turned 90 degrees reads as shown", () => {
        // pdf.js's transforms at scale 1: rotation 0 of a 612 x 792 page, then rotation 90.
        expect(wvCpToView([72, 700, 100, 710], [1, 0, 0, -1, 0, 792])).to.deep.equal([72, 82, 100, 92]);
        expect(wvCpToView([72, 700, 100, 710], [0, 1, 1, 0, 0, 0])).to.deep.equal([700, 72, 710, 100]);
    });
    it("a character's direction as seen", () => {
        const up = [1, 0, 0, -1, 0, 792], turned = [0, 1, 1, 0, 0, 0];
        expect([0, 90, 180, 270].map((r) => wvCpRot(r, up))).to.deep.equal([0, 270, 180, 90]);
        // Text written upwards on a page shown turned 90 degrees clockwise reads left to right.
        expect(wvCpRot(90, turned)).to.equal(0);
    });
});

describe("cite-preview: the lines of a page", () => {
    const ch = (x: number, y: number, end = false, rot = 0): WvCpChar => ({ rect: [x, y, x + 5, y + 10], fs: 10, rot, end });
    it("cuts a line at a gutter, not at a word space; a line end ends it", () => {
        const s = wvCpSegs([ch(0, 0), ch(5, 0), ch(15, 0), ch(60, 0), ch(65, 0, true), ch(0, 12, true)]);
        expect(s.map((x) => x.rect)).to.deep.equal([[0, 0, 20, 10], [60, 0, 70, 10], [0, 12, 5, 22]]);
    });
    it("a sideways text is a run of its own", () => {
        expect(wvCpSegs([ch(0, 0), ch(5, 0, false, 270), ch(10, 0)]).map((x) => x.rot)).to.deep.equal([0, 270, 0]);
    });
    it("a very short last line is a line of its own", () => {
        expect(wvCpSegs([ch(0, 0), ch(5, 0, true), ch(0, 12, true)]).map((x) => x.rect)).to.deep.equal([[0, 0, 10, 10], [0, 12, 5, 22]]);
    });
});

describe("cite-preview: what is drawn", () => {
    const linesIn = (segs: WvCpSeg[], crop: number[]) => segs.filter((s) => s.rect[1] >= crop[1] && s.rect[3] <= crop[3] && s.rect[0] >= crop[0] && s.rect[2] <= crop[2]).length;

    it("one column: the whole text width, 4 lines above and below, whole lines", () => {
        const page = col(72, 540, 60, 50);
        const c = wvCpCrop(page, [box(300, 60 + 12 * 20, 340)], [], PAGE);
        expect(c).to.not.equal(null);
        const crop = c!.crop;
        expect(crop[0]).to.equal(64);
        expect(crop[2]).to.equal(548);
        expect(linesIn(page, crop)).to.equal(2 * WV_CP_LINES + 1);
        // The lines just outside stay out whole.
        expect(crop[1]).to.be.greaterThan(60 + 12 * 15 + 10);
        expect(crop[3]).to.be.lessThan(60 + 12 * 25);
        expect(c!.at).to.deep.equal([320, 305]);
    });

    it("two columns: the citation's own column, never the other's text", () => {
        const left = col(54, 296, 80, 50), right = col(316, 558, 80, 50);
        const inLeft = wvCpCrop(left.concat(right), [box(100, 80 + 12 * 10, 130)], [], PAGE)!.crop;
        expect([inLeft[0], inLeft[2]]).to.deep.equal([46, 304]);
        const inRight = wvCpCrop(left.concat(right), [box(400, 80 + 12 * 10, 430)], [], PAGE)!.crop;
        expect([inRight[0], inRight[2]]).to.deep.equal([308, 566]);
        // A narrow gutter: half of it at most (296 -> 304, (304 - 296) / 2 = 4).
        const tight = wvCpCrop(left.concat(col(304, 546, 80, 50)), [box(100, 80 + 12 * 10, 130)], [], PAGE)!.crop;
        expect(tight[2]).to.equal(300);
    });

    it("a list whose long and short lines alternate keeps the column's width (Riboux & Gordillo 2014)", () => {
        // Around the citation's line (the 11th) six short lines and five long ones.
        const page = Array.from({ length: 20 }, (_, i) => i % 2 || i === 16 ? seg(72, 80 + 12 * i, i % 4 === 1 ? 100 : 153) : seg(54, 80 + 12 * i, 299));
        const crop = wvCpCrop(page, [box(125, 80 + 12 * 11, 153)], [], PAGE)!.crop;
        expect([crop[0], crop[2]]).to.deep.equal([46, 307]);
    });

    it("a narrow column whose justified words stand far apart (its lines cut, each elsewhere) keeps its width", () => {
        // The right column's lines in three pieces 18 points apart, the cuts elsewhere on each line.
        const loose = (y: number, n: number): WvCpSeg[] => Array.from({ length: n }, (_, i) => {
            const a = 350 + 23 * (i % 4), b = a + 60 + 11 * (i % 3);
            return [seg(316, y + 12 * i, a), seg(a + 18, y + 12 * i, b), seg(b + 18, y + 12 * i, 558)];
        }).flat();
        const page = col(54, 298, 80, 40).concat(loose(80, 40));
        const crop = wvCpCrop(page, [box(330, 80 + 12 * 20, 345)], [], PAGE)!.crop;
        expect([crop[0], crop[2]]).to.deep.equal([308, 566]);
        // The left column beside it is still its own, the gutter never crossed.
        const left = wvCpCrop(page, [box(100, 80 + 12 * 20, 130)], [], PAGE)!.crop;
        expect([left[0], left[2]]).to.deep.equal([46, 306]);
    });

    it("a line alone on its row under both columns (a copyright line) does not widen the column (Chen 2013 p. 3)", () => {
        // MJT 2026-12-04: Nat Commun 4:2652 p. 3 showed both columns. The publisher's centred
        // line crossed the gutter once and was counted twice.
        const left = col(54, 296, 80, 40), right = col(316, 558, 80, 40);
        const one = wvCpCrop(left.concat(right, [seg(230, 80 + 12 * 41, 400)]), [box(100, 80 + 12 * 38, 130)], [], PAGE)!.crop;
        expect([one[0], one[2]]).to.deep.equal([46, 304]);
        // Two such lines, one under the other.
        const two = wvCpCrop(left.concat(right, [seg(230, 80 + 12 * 41, 400), seg(250, 80 + 12 * 42, 380)]), [box(100, 80 + 12 * 38, 130)], [], PAGE)!.crop;
        expect([two[0], two[2]]).to.deep.equal([46, 304]);
    });

    // A line across the gutter whose other piece on its row stands far off is not cut at a loose
    // gap: review of 711d526d (2026-12-04), where any other piece on the row made it "cut" and
    // the page-wide line then joined the two columns.
    describe("a line across the gutter with another piece far off on its row", () => {
        const left = col(54, 296, 80, 40), right = col(316, 558, 80, 40), y = 80 + 12 * 41;
        const eq = left.concat(right, [seg(250, y, 362), seg(540, y, 558)]);
        it("a page-wide equation, its number at the margin, does not widen the column", () => {
            const crop = wvCpCrop(eq, [box(100, 80 + 12 * 38, 130)], [], PAGE)!.crop;
            expect([crop[0], crop[2]]).to.deep.equal([46, 304]);
        });
        it("the same, the citation in the right column", () => {
            const crop = wvCpCrop(eq, [box(400, 80 + 12 * 38, 430)], [], PAGE)!.crop;
            expect([crop[0], crop[2]]).to.deep.equal([308, 566]);
        });
        it("a centred footer with the page number on its baseline does not widen the column", () => {
            const crop = wvCpCrop(left.concat(right, [seg(230, y, 400), seg(550, y, 558)]), [box(100, 80 + 12 * 38, 130)], [], PAGE)!.crop;
            expect([crop[0], crop[2]]).to.deep.equal([46, 304]);
        });
    });

    // Lines between the column's rows that reach past the next column's edge (cp2col layouts,
    // 2026-12-04): touching the paragraph, they joined its rows and widened the column over it.
    describe("a line between the column's rows reaching into the next column", () => {
        const eqy = 80 + 12 * 20 + 6;
        const blocks = col(54, 296, 80, 20).concat(col(316, 558, 80, 20), col(54, 296, eqy + 18, 20), col(316, 558, eqy + 18, 20));
        it("a page-wide equation between two blocks, its number at the margin (EQ2)", () => {
            const page = blocks.concat([seg(240, eqy, 372), seg(540, eqy, 558)]);
            const above = wvCpCrop(page, [box(100, 80 + 12 * 18, 130)], [], PAGE)!.crop;
            expect([above[0], above[2]]).to.deep.equal([46, 304]);
            const below = wvCpCrop(page, [box(100, eqy + 30, 130)], [], PAGE)!.crop;
            expect([below[0], below[2]]).to.deep.equal([46, 304]);
            const right = wvCpCrop(page, [box(400, 80 + 12 * 18, 430)], [], PAGE)!.crop;
            expect([right[0], right[2]]).to.deep.equal([308, 566]);
        });
        it("the same equation in three pieces (EQ3): no text of the other column is drawn", () => {
            // The pieces at 300 and 350 are the equation's: the side white stops half way to the
            // one at 300 (296 -> 298), and in the right column the picture begins at it.
            const page = blocks.concat([seg(240, eqy, 280), seg(300, eqy, 330), seg(350, eqy, 372)]);
            const left = wvCpCrop(page, [box(100, 80 + 12 * 18, 130)], [], PAGE)!.crop;
            expect([left[0], left[2]]).to.deep.equal([46, 298]);
            const right = wvCpCrop(page, [box(400, 80 + 12 * 18, 430)], [], PAGE)!.crop;
            expect(right[0]).to.be.greaterThan(296);
            expect(right[2]).to.equal(566);
        });
        it("a table under the columns, a cell across the gutter (TB)", () => {
            const ty = 300 + 12 * 20 + 6;
            const cells = Array.from({ length: 4 }, (_, i) => [seg(54, ty + 12 * i, 140), seg(200, ty + 12 * i, 330), seg(420, ty + 12 * i, 558)]).flat();
            const page = col(54, 296, 300, 20).concat(col(316, 558, 300, 20), cells);
            const left = wvCpCrop(page, [box(100, 300 + 12 * 18, 130)], [], PAGE)!.crop;
            expect([left[0], left[2]]).to.deep.equal([46, 304]);
            const right = wvCpCrop(page, [box(400, 300 + 12 * 18, 430)], [], PAGE)!.crop;
            expect([right[0], right[2]]).to.deep.equal([308, 566]);
        });
    });

    it("a reference list's labels hanging in the gutter are drawn, the column before is not (HL)", () => {
        // Every third row a label at 306-314, the entries at 318: the picture begins half way
        // between the left column (296) and the labels (306 -> 301).
        const refs = Array.from({ length: 30 }, (_, i) => i % 3 === 0 ? [seg(306, 80 + 12 * i, 314), seg(318, 80 + 12 * i, 558)] : [seg(318, 80 + 12 * i, 558)]).flat();
        const page = col(54, 296, 80, 30).concat(refs);
        for (const row of [10, 9]) {
            const crop = wvCpCrop(page, [box(400, 80 + 12 * row, 430)], [], PAGE)!.crop;
            expect([crop[0], crop[2]], `citation on row ${row}`).to.deep.equal([301, 566]);
        }
        const left = wvCpCrop(page, [box(100, 80 + 12 * 10, 130)], [], PAGE)!.crop;
        expect([left[0], left[2]]).to.deep.equal([46, 301]);
        // An equation's number at the end of the left column's line is no label of the right one.
        const eqNo = col(54, 296, 80, 20).concat([seg(120, 80 + 12 * 20, 240), seg(286, 80 + 12 * 20, 296)], col(54, 296, 80 + 12 * 21, 19), col(316, 558, 80, 40));
        const crop = wvCpCrop(eqNo, [box(400, 80 + 12 * 20, 430)], [], PAGE)!.crop;
        expect([crop[0], crop[2]]).to.deep.equal([308, 566]);
    });

    // Review of the HL fix (2026-12-04): a short piece at the end of the left column's line, short
    // of its longest lines, took the whole page as one column.
    it("the left column's short pieces near the gutter are no labels of the right one", () => {
        const right = col(316, 558, 80, 40);
        // Ragged right: lines end between 262 and 296, an equation's number at 286-296.
        const ends = [296, 270, 288, 262, 291, 279, 296, 268, 284, 275];
        const ragged = Array.from({ length: 40 }, (_, i) => seg(54, 80 + 12 * i, ends[i % 10]))
            .filter((_, i) => i !== 20).concat([seg(130, 80 + 12 * 20, 230), seg(286, 80 + 12 * 20, 296)]);
        for (const row of [20, 22]) {
            const crop = wvCpCrop(ragged.concat(right), [box(400, 80 + 12 * row, 430)], [], PAGE)!.crop;
            expect([crop[0], crop[2]], `ragged, citation on row ${row}`).to.deep.equal([308, 566]);
        }
        // Loosely justified: every other line ends in a short last word at 280-296.
        const loose = Array.from({ length: 40 }, (_, i) => {
            const y = 80 + 12 * i;
            return i % 2 ? [seg(54, y, 296)] : [seg(54, y, 150 + (i % 5) * 9), seg(172 + (i % 5) * 9, y, 262), seg(280, y, 296)];
        }).flat();
        const crop = wvCpCrop(loose.concat(right), [box(400, 80 + 12 * 20, 430)], [], PAGE)!.crop;
        expect([crop[0], crop[2]]).to.deep.equal([308, 566]);
    });

    it("a page-wide equation beside a right column whose lines begin at two places stays out of the left one", () => {
        // Alternate rows at 316 and 320: the next column's edge is the nearer, 316.
        const eqy = 80 + 12 * 20 + 6;
        const alt = (y: number, n: number) => Array.from({ length: n }, (_, i) => seg(i % 2 ? 320 : 316, y + 12 * i, 558));
        const page = col(54, 296, 80, 20).concat(alt(80, 20), [seg(240, eqy, 372), seg(540, eqy, 558)], col(54, 296, eqy + 18, 20), alt(eqy + 18, 20));
        const crop = wvCpCrop(page, [box(100, 80 + 12 * 18, 130)], [], PAGE)!.crop;
        expect([crop[0], crop[2]]).to.deep.equal([46, 304]);
    });

    it("a caption's short last line across the gutter, and a footer with it, do not widen the column", () => {
        const cols = col(54, 296, 300, 30).concat(col(316, 558, 300, 30));
        const caption = col(54, 558, 250, 2).concat([seg(54, 274, 330)]);
        const crop = wvCpCrop(cols.concat(caption), [box(100, 300 + 12 * 2, 130)], [], PAGE)!.crop;
        expect([crop[0], crop[2]]).to.deep.equal([46, 304]);
        const footer = wvCpCrop(cols.concat(caption, [seg(230, 300 + 12 * 31, 400)]), [box(100, 300 + 12 * 3, 130)], [], PAGE)!.crop;
        expect([footer[0], footer[2]]).to.deep.equal([46, 304]);
    });

    it("a narrow gutter with a centred page number under it keeps the column (Physical Review)", () => {
        const page = col(54, 300, 80, 40).concat(col(310, 558, 80, 40), [seg(296, 80 + 12 * 41, 316)]);
        const crop = wvCpCrop(page, [box(100, 80 + 12 * 38, 130)], [], PAGE)!.crop;
        expect([crop[0], crop[2]]).to.deep.equal([46, 305]);
    });

    it("a lone paragraph of two loose lines, each cut elsewhere, keeps its column's width", () => {
        const lone = [seg(316, 300, 380), seg(398, 300, 558), seg(316, 312, 450), seg(468, 312, 520)];
        const crop = wvCpCrop(col(54, 298, 80, 40).concat(lone), [box(330, 300, 345)], [], PAGE)!.crop;
        expect([crop[0], crop[2]]).to.deep.equal([308, 566]);
    });

    it("a paragraph's short last line keeps the column's width", () => {
        const page = col(72, 540, 60, 10).concat([seg(72, 60 + 120, 200)], col(84, 540, 60 + 132, 1), col(72, 540, 60 + 144, 10));
        const crop = wvCpCrop(page, [box(150, 60 + 120, 180)], [], PAGE)!.crop;
        expect([crop[0], crop[2]]).to.deep.equal([64, 548]);
    });

    it("a caption across both columns near the citation does not widen its column", () => {
        const left = col(54, 296, 300, 30), right = col(316, 558, 300, 30), caption = col(54, 558, 250, 3);
        const crop = wvCpCrop(caption.concat(left, right), [box(100, 300 + 12, 130)], [], PAGE)!.crop;
        expect([crop[0], crop[2]]).to.deep.equal([46, 304]);
        // ... nor one that touches its first line.
        const touching = wvCpCrop(col(54, 558, 262, 3).concat(left, right), [box(100, 300 + 12, 130)], [], PAGE)!.crop;
        expect([touching[0], touching[2]]).to.deep.equal([46, 304]);
        // A citation in that caption gets the caption's own width.
        const cap = wvCpCrop(caption.concat(left, right), [box(100, 250 + 12, 130)], [], PAGE)!.crop;
        expect([cap[0], cap[2]]).to.deep.equal([46, 566]);
    });

    it("the first line of the page: nothing above it, its lines below", () => {
        const page = col(72, 540, 60, 50);
        const crop = wvCpCrop(page, [box(100, 60, 130)], [], PAGE)!.crop;
        expect(crop[1]).to.be.within(50, 60);
        expect(linesIn(page, crop)).to.equal(WV_CP_LINES + 1);
    });

    it("a citation on two lines: 4 lines above the first, 4 below the second, both tinted", () => {
        const page = col(72, 540, 60, 50);
        const t = [box(500, 60 + 12 * 20, 540), box(72, 60 + 12 * 21, 100)];
        const c = wvCpCrop(page, t, [], PAGE)!;
        expect(linesIn(page, c.crop)).to.equal(2 * WV_CP_LINES + 2);
        expect(c.tints).to.deep.equal(t);
    });

    it("a citation going on in the next column: its first column, that part tinted", () => {
        const left = col(54, 296, 80, 50), right = col(316, 558, 80, 50);
        const t = [box(270, 80 + 12 * 49, 296), box(316, 80, 340)];
        const c = wvCpCrop(left.concat(right), t, [], PAGE)!;
        expect([c.crop[0], c.crop[2]]).to.deep.equal([46, 304]);
        expect(c.tints).to.deep.equal([t[0]]);
    });

    it("the entry's other citations on the page: tinted inside the picture only, once each", () => {
        const page = col(72, 540, 60, 50);
        const t = box(300, 60 + 12 * 20, 340), near = box(100, 60 + 12 * 22, 130), far = box(100, 60 + 12 * 40, 130);
        expect(wvCpCrop(page, [t], [t, near, far], PAGE)!.tints).to.deep.equal([t, near]);
    });

    it("a figure above the citation's paragraph: the lines stop at it", () => {
        const page = col(72, 540, 60, 5).concat(col(72, 540, 400, 20));
        const crop = wvCpCrop(page, [box(100, 400 + 12, 130)], [], PAGE)!.crop;
        expect(crop[1]).to.be.within(390, 400);
    });

    it("no text under the citation (a sideways table): the page's text width, the same height", () => {
        const page = col(72, 540, 60, 5).map((s) => ({ ...s, rot: 270 }));
        const crop = wvCpCrop(page, [box(300, 300, 340)], [], PAGE)!.crop;
        expect([crop[0], crop[2]]).to.deep.equal([64, 548]);
        expect(crop[3] - crop[1]).to.equal(10 + 2 * WV_CP_LINES * 14);
    });

    it("no text at all still gives a picture; no box gives none", () => {
        expect(wvCpCrop([], [box(300, 300, 340)], [], PAGE)!.crop[2]).to.be.greaterThan(500);
        expect(wvCpCrop([], [], [], PAGE)).to.equal(null);
    });
    /** The left and right edges of the picture drawn for the citation `t`. */
    const sides = (page: WvCpSeg[], t: number[]) => { const c = wvCpCrop(page, [t], [], PAGE)!.crop; return [c[0], c[2]]; };
    it("narrow lines beside a figure, full lines above or below: the narrow lines' width", () => {
        const down = col(72, 300, 80, 10).concat(col(72, 540, 200, 30));
        expect(sides(down, box(100, 80 + 12 * 7, 130)), "three full lines within five rows").to.deep.equal([64, 308]);
        expect(sides(down, box(100, 80 + 12 * 3, 130)), "the full lines six rows down and more").to.deep.equal([64, 308]);
        const up = col(72, 540, 80, 30).concat(col(72, 300, 440, 10));
        expect(sides(up, box(100, 440 + 12 * 6, 130)), "above").to.deep.equal([64, 308]);
    });
    it("an indented quotation and a short line alone get the column's width; a heading a little wider than a narrow column does not widen it", () => {
        const quote = col(72, 540, 60, 10).concat(col(84, 528, 192, 4), col(72, 540, 252, 10));
        expect(sides(quote, box(150, 204, 180))).to.deep.equal([64, 548]);
        const alone = col(72, 540, 60, 10).concat([seg(72, 196, 200)], col(72, 540, 224, 10));
        expect(sides(alone, box(150, 196, 180))).to.deep.equal([64, 548]);
        expect(sides(col(72, 192, 80, 20).concat([seg(72, 336, 220)]), box(100, 284, 130))).to.deep.equal([64, 200]);
    });
    it("an equation without a number, just past the next column's edge, stays out", () => {
        const y = 326, right = col(316, 558, 80, 20).concat(col(316, 558, y + 18, 20));
        const left = col(54, 296, 80, 20).concat(col(54, 296, y + 18, 20));
        expect(sides(left.concat(right, [seg(120, y, 322)]), box(100, 296, 130))).to.deep.equal([46, 304]);
        const cut = left.flatMap((s) => [seg(54, s.rect[1], 150), seg(168, s.rect[1], 296)]);
        expect(sides(cut.concat(right, [seg(240, y, 372)]), box(400, 296, 430))).to.deep.equal([308, 566]);
        const ragged = left.map((s, i) => seg(54, s.rect[1], i % 2 ? 290 : 296));
        expect(sides(ragged.concat(right, [seg(292, y, 420)]), box(400, 296, 430))).to.deep.equal([308, 566]);
    });
    it("an equation overhanging the column, no text beside it, does not widen it", () => {
        const L = col(54, 296, 80, 20), R = col(316, 558, 80, 20);
        expect(sides(L.concat([seg(150, 336, 330)]), box(100, 296, 130))).to.deep.equal([46, 304]);
        expect(sides(R.concat([seg(280, 336, 460)]), box(400, 296, 430))).to.deep.equal([308, 566]);
        expect(sides(L.concat([seg(250, 330, 330), seg(350, 330, 360)]), box(100, 260, 130))).to.deep.equal([46, 304]);
        expect(sides(R.concat([seg(282, 330, 362), seg(252, 330, 262)]), box(400, 260, 430))).to.deep.equal([308, 566]);
    });
    it("loose gaps are crossed to the left too; not by a line with a piece on another row, nor by a page-wide abstract", () => {
        const loose = Array.from({ length: 40 }, (_, i) => {
            const a = 350 + 23 * (i % 4), b = a + 60 + 11 * (i % 3), y = 80 + 12 * i;
            return [seg(316, y, a), seg(a + 18, y, b), seg(b + 18, y, 558)];
        }).flat();
        expect(sides(col(54, 298, 80, 40).concat(loose), box(535, 320, 555))).to.deep.equal([308, 566]);
        const two = col(54, 296, 80, 40).concat(col(316, 558, 80, 40));
        expect(sides(two.concat([seg(230, 572, 400), seg(420, 596, 440)]), box(100, 536, 130))).to.deep.equal([46, 304]);
        const abs = [250, 262].flatMap((y) => [seg(54, y, 420), seg(438, y, 558)]);
        expect(sides(abs.concat(col(54, 296, 300, 30), col(316, 558, 300, 30)), box(100, 324, 130))).to.deep.equal([46, 304]);
    });
    it("line numbers, labels on every row, an equation's number by a narrow gutter, a stray mark", () => {
        const nums = Array.from({ length: 40 }, (_, i) => seg(40, 60 + 12 * i, 50));
        expect(sides(col(72, 540, 60, 40).concat(nums), box(100, 300, 130)), "line numbers are not drawn").to.deep.equal([64, 548]);
        const labels = Array.from({ length: 30 }, (_, i) => [seg(306, 80 + 12 * i, 314), seg(318, 80 + 12 * i, 558)]).flat();
        expect(sides(col(54, 296, 80, 30).concat(labels), box(400, 200, 430)), "labels are drawn").to.deep.equal([301, 566]);
        const ends = [296, 270, 288, 262, 291, 279, 296, 268, 284, 275];
        const ragged = Array.from({ length: 40 }, (_, i) => seg(54, 80 + 12 * i, ends[i % 10])).filter((_, i) => i !== 20).concat([seg(130, 320, 230), seg(286, 320, 296)]);
        expect(sides(ragged.concat(col(310, 558, 80, 40)), box(400, 320, 430)), "number").to.deep.equal([303, 566]);
        const gap = col(316, 558, 80, 40).filter((_, i) => i !== 18);
        expect(sides(col(54, 296, 80, 40).concat(gap, [seg(306, 80 + 12 * 18, 314)]), box(400, 200, 430)), "mark").to.deep.equal([308, 566]);
    });
    it("the height: from the paragraph's own line step, half the white kept, the column's own rows", () => {
        const list = Array.from({ length: 16 }, (_, k) => col(72, 540, 60 + 40 * k, 2)).flat();
        for (const y of [380, 392]) {
            const c = wvCpCrop(list, [box(100, y, 130)], [], PAGE)!.crop;
            expect(c[1], "top, line at " + y).to.be.closeTo(335.8, 0.01);
            expect(c[3], "bottom, line at " + y).to.be.closeTo(446.2, 0.01);
        }
        expect(wvCpCrop(col(72, 540, 60, 50), [box(300, 300, 340)], [], PAGE)!.crop).to.deep.equal([64, 251, 548, 359]);
        const c = wvCpCrop(col(54, 296, 400, 20).concat(col(316, 558, 80, 47)), [box(100, 412, 130)], [], PAGE)!.crop;
        expect(c[1]).to.be.closeTo(395.8, 0.01);
    });
    it("the citation's parts elsewhere, the other column's citation, sideways text, a box off the page, a running head", () => {
        const t = [box(270, 300, 296), box(316, 312, 340)];
        expect(wvCpCrop(col(54, 296, 80, 19).concat(col(316, 558, 312, 20)), t, [], PAGE)!.tints, "next column, one line lower").to.deep.equal([t[0]]);
        const f = [box(500, 192, 540), box(72, 500, 100)];
        expect(wvCpCrop(col(72, 540, 60, 12).concat(col(72, 540, 500, 20)), f, [], PAGE)!.crop[3], "a figure between its two lines").to.be.lessThan(500);
        const up = [box(100, 700, 130), box(400, 80, 430)];
        expect(wvCpCrop(col(72, 540, 60, 5).map((s) => ({ ...s, rot: 270 })), up, [], PAGE)!.tints).to.deep.equal([up[0]]);
        const two = col(54, 296, 80, 40).concat(col(316, 558, 80, 40)), a = box(100, 200, 130);
        expect(wvCpCrop(two, [a], [box(400, 200, 430)], PAGE)!.tints).to.deep.equal([a]);
        const side = Array.from({ length: 20 }, (_, i): WvCpSeg => ({ rect: [100 + 12 * i, 100, 110 + 12 * i, 700], fs: 10, rot: 270 }));
        expect(wvCpCrop(side, [[160, 300, 170, 340]], [], PAGE)!.crop).to.deep.equal([92, 244, 346, 396]);
        expect(wvCpCrop([], [box(300, 900, 340)], [], PAGE)).to.equal(null);
        expect(wvCpCrop(col(700, 900, 60, 20), [box(750, 180, 780)], [], PAGE)).to.equal(null);
        expect(sides(col(72, 540, 80, 50).concat([seg(60, 30, 552)]), box(100, 440, 130))).to.deep.equal([64, 548]);
        expect(sides(col(54, 296, 80, 50).concat([seg(300, 30, 400)]), box(100, 320, 130))).to.deep.equal([46, 304]);
    });
});

describe("cite-preview: the band of the page drawn", () => {
    it("the crop's height and a pixel each way, never past the page", () => {
        expect(wvCpBand([0, 100, 300, 160], 2, 1584)).to.deep.equal([199, 321]);
        expect(wvCpBand([0, 0, 300, 60], 2, 1584)).to.deep.equal([0, 121]);
        expect(wvCpBand([0, 700, 300, 792], 2, 1584)).to.deep.equal([1399, 1584]);
        // Rounding: a fractional crop is covered whole.
        expect(wvCpBand([0, 10.3, 300, 20.6], 1.5, 1188)).to.deep.equal([14, 32]);
    });
});

describe("cite-preview: the scale", () => {
    const crop = [0, 0, 400, 120];
    for (const [name, onScreen, maxW, maxH, want] of [
        ["the size on the screen", 1.4, 800, 420, 1.4],
        ["zoomed out: still readable", 0.6, 800, 420, 1.25],
        ["zoomed in: at most twice", 4, 1200, 420, 2],
        ["a wide column fitted", 2, 500, 420, 1.25],
        ["never under 1.1: cut instead", 2, 300, 420, 1.1],
        ["an unknown zoom", NaN, 800, 420, 1.25],
    ] as Array<[string, number, number, number, number]>) {
        it(name, () => { expect(wvCpScale(onScreen, crop, maxW, maxH)).to.equal(want); });
    }
});

describe("cite-preview: where the picture goes", () => {
    const view = [8, 8, 1592, 892];
    const size = { w: 500, h: 180 };
    const over = (p: { x: number; y: number; w: number; h: number }, a: number[]) => p.x < a[2] && p.x + p.w > a[0] && p.y < a[3] && p.y + p.h > a[1];

    it("beside the menu on the end side, at the number's height", () => {
        const menu = [300, 200, 720, 620];
        const p = wvCpPlace(size, [menu], [400, 600], view, false)!;
        expect(p).to.deep.equal({ side: "right", x: 728, y: 510, w: 500, h: 180 });
    });
    it("no room there: the other side; right to left begins on the left", () => {
        expect(wvCpPlace(size, [[1000, 200, 1420, 620]], [1100, 600], view, false)!.side).to.equal("left");
        expect(wvCpPlace(size, [[600, 200, 1020, 620]], [700, 600], view, true)!.side).to.equal("left");
    });
    it("neither side: below, else above; never over the menu", () => {
        const narrow = [8, 8, 792, 892];
        const menu = [200, 60, 620, 500];
        const p = wvCpPlace(size, [menu], [300, 480], narrow, false)!;
        expect(p.side).to.equal("below");
        expect(over(p, menu)).to.equal(false);
        const low = [200, 400, 620, 880];
        const q = wvCpPlace(size, [low], [300, 860], narrow, false)!;
        expect(q.side).to.equal("above");
        expect(over(q, low)).to.equal(false);
    });
    it("stays on the screen: clamped at the top and the bottom", () => {
        expect(wvCpPlace(size, [[300, 700, 720, 900]], [400, 890], view, false)!.y).to.equal(892 - 180);
        expect(wvCpPlace(size, [[300, 0, 720, 100]], [400, 10], view, false)!.y).to.equal(8);
    });
    it("the item pane on the right: at its left, over the reader; a pane as wide as the window: the row alone is kept clear", () => {
        const pane = [1200, 40, 1592, 892], row = [1220, 300, 1580, 340];
        const p = wvCpPlace(size, [pane, row], [1400, 320], view, false)!;
        expect([p.side, p.x + p.w]).to.deep.equal(["left", 1192]);
        const wide = [8, 40, 1592, 892], row2 = [20, 300, 1580, 340];
        const q = wvCpPlace(size, [wide, row2], [800, 320], view, false)!;
        expect(q.side).to.equal("below");
        expect(over(q, row2)).to.equal(false);
    });
    it("cut at its sides when nothing else fits, but not under 240 px", () => {
        const small = [8, 8, 792, 400];
        const menu = [8, 8, 420, 392];
        const p = wvCpPlace(size, [menu], [100, 300], small, false)!;
        expect([p.side, p.x, p.w]).to.deep.equal(["right", 428, 364]);
        expect(wvCpPlace(size, [[8, 8, 600, 392]], [100, 300], small, false)).to.equal(null);
    });
    it("a menu and the list opened from it: never over either, wherever there is room (MJT 2026-12-26 23:01, his picture's places)", () => {
        // The card 440-974, its list 967-1483, in a window 1631 wide: the picture went left of the list, behind the card.
        const card = [440, 233, 974, 516], list = [967, 366, 1483, 478], both = [440, 233, 1483, 516], all = [card, list];
        const p = wvCpPlace({ w: 640, h: 190 }, [both, ...all], [1230, 410], [8, 8, 1623, 651], false, all)!;
        for (const b of all) expect(over(p, b)).to.equal(false);
        // Without the boxes to keep clear of, it is over the card: what this guards.
        expect(over(wvCpPlace({ w: 640, h: 190 }, [list], [1230, 410], [8, 8, 1623, 651], false)!, card)).to.equal(true);
        // No room beside, over or under them: none.
        expect(wvCpPlace({ w: 640, h: 190 }, [[8, 8, 1500, 640]], [700, 300], [8, 8, 1623, 651], false, [[8, 8, 1500, 640]])).to.equal(null);
    });
    it("a small window: beside the list and under the menu it was opened from, before no picture at all", () => {
        // Measured 2026-12-26 23:12, window 1000 x 600: there was room under the menu, left of its list, and no picture came.
        const menu = [242, 182, 650, 315], list = [645, 218, 1112, 552], both = [242, 182, 1112, 552], all = [menu, list];
        for (const w of [600, 641]) {
            const p = wvCpPlace({ w, h: 167 }, [both, ...all], [870, 340], [8, 8, 992, 592], false, all)!;
            for (const b of all) expect(over(p, b)).to.equal(false);
            expect([p.y, p.w]).to.deep.equal([323, Math.min(w, 629)]);
        }
    });
    it("a picture taller than the window is as tall as the window", () => {
        expect(wvCpPlace({ w: 300, h: 2000 }, [[300, 200, 720, 620]], [400, 600], view, false)!.h).to.equal(884);
    });
    it("a window narrower than the picture: below, cut to the window; of two cut sides the wider", () => {
        expect(wvCpPlace(size, [[20, 60, 380, 300]], [100, 200], [8, 8, 408, 892], false)).to.deep.equal({ side: "below", x: 8, y: 308, w: 400, h: 180 });
        const p = wvCpPlace(size, [[300, 8, 520, 392]], [400, 200], [8, 8, 900, 400], false)!;
        expect([p.side, p.x, p.w]).to.deep.equal(["right", 528, 372]);
    });
});

describe("cite-preview: the crop of a band known by its pixels (the library's picture)", () => {
    // A band 612 px wide, 1 px a point; a line is ink from y to y + 8, with a white word gap of
    // 3 px every 30 px, shifted from line to line.
    const W = 612, H = 120;
    const band = (lines: Array<[number, number, number]>) => {
        const ink = new Uint8Array(W * H);
        lines.forEach(([x1, y, x2], n) => {
            for (let yy = Math.max(0, y); yy < Math.min(H, y + 8); yy++) for (let x = x1; x < x2; x++) if ((x + 7 * n) % 30 > 2) ink[yy * W + x] = 1;
        });
        return ink;
    };
    const column = (x1: number, x2: number): Array<[number, number, number]> => Array.from({ length: 10 }, (_, i) => [x1, -5 + 13 * i, x2]);
    it("two columns: the citation's own, up to the gutter; the line cut by the band's edge goes", () => {
        const ink = band(column(50, 296).concat(column(314, 560)));
        const right = wvCpInkCrop(ink, W, H, [400, 60, 415, 68], 1);
        expect([right[0], right[2]]).to.deep.equal([310, 563]);
        const left = wvCpInkCrop(ink, W, H, [100, 60, 115, 68], 1);
        expect(left[0]).to.be.within(45, 50);
        expect(left[2]).to.be.within(296, 300);
        // Lines at -5 (cut at the top) and at 112 (up against the bottom) are left out.
        expect([right[1], right[3]]).to.deep.equal([3, 112]);
    });
    it("one column: the whole of it, short last lines and all", () => {
        const c = wvCpInkCrop(band(column(72, 540).slice(0, 6).concat([[72, 73, 180]])), W, H, [100, 73, 112, 81], 1);
        expect(c[0]).to.be.within(66, 72);
        expect(c[2]).to.be.within(540, 546);
    });
    it("a table's narrow cell is no column: the whole width of what is there", () => {
        const cells = [60, 200, 340, 480].flatMap((x) => column(x, x + 40));
        const c = wvCpInkCrop(band(cells), W, H, [345, 60, 355, 68], 1);
        expect(c[0]).to.be.within(54, 62);
        expect(c[2]).to.be.within(518, 526);
    });
    it("nothing drawn: the citation and the whole height", () => {
        expect(wvCpInkCrop(new Uint8Array(W * H), W, H, [100, 60, 115, 68], 1)).to.deep.equal([96, 0, 119, H]);
    });
    it("one line in each column: its word gaps are no gutter; a dark scan keeps the whole height", () => {
        const c = wvCpInkCrop(band([[50, 56, 296], [314, 56, 560]]), W, H, [400, 56, 415, 64], 1);
        expect([c[0], c[2]]).to.deep.equal([310, 563]);
        expect(wvCpInkCrop(new Uint8Array(W * H).fill(1), W, H, [100, 60, 115, 68], 1)).to.deep.equal([0, 0, W, H]);
    });
});
