import { expect } from "chai";
// Node's own modules: tsconfig types the Zotero runner's world, without @types/node.
// @ts-ignore
import { readFileSync } from "node:fs";
// @ts-ignore
import { inflateRawSync } from "node:zlib";
import { wvInkContrast, wvInkTinted, wvLetterInk } from "../../src/lib/letter-ink";

const drawn: { pictures: Record<string, { w: number; h: number; rgb: string; words: Array<[string, number, number, number, number]> }> } = JSON.parse(readFileSync(new URL("./letter-ink.fixture.json", import.meta.url), "utf8"));

/** A word's box 40 by 16: strokes 2 wide with a half-covered edge on each side, every 8 pixels, of the colour `letters` on `paper`. */
type C = [number, number, number];
const W = 40, H = 16;
function word(paper: C, letters: C, more: (x: number, y: number) => C | null = () => null): Uint8ClampedArray {
    const px = new Uint8ClampedArray(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const s = x % 8, t = y > 2 && y < 13 ? (s === 3 || s === 4 ? 1 : s === 2 || s === 5 ? 0.5 : 0) : 0, own = more(x, y) || paper.map((v, i) => v + t * (letters[i] - v));
        for (let i = 0; i < 3; i++) px[(y * W + x) * 4 + i] = own[i];
        px[(y * W + x) * 4 + 3] = 255;
    }
    return px;
}
const at = (px: Uint8ClampedArray, x: number, y: number) => Array.from(px.slice((y * W + x) * 4, (y * W + x) * 4 + 4));
const all = [0, 0, W, H], WHITE: C = [255, 255, 255], BLACK: C = [0, 0, 0], AMBER = "#8a5a00";

describe("letter-ink: a word's letters in another colour, over its own picture", () => {
    it("the finished pixels, paper and colour mixed; nothing where there is no letter", () => {
        const px = word(WHITE, BLACK);
        expect(wvLetterInk(px, W, all, [AMBER])).to.equal(true);
        expect(at(px, 3, 8)).to.deep.equal([138, 90, 0, 255]);
        const edge = at(px, 2, 8);
        [197, 173, 128].forEach((v, i) => expect(edge[i]).to.be.closeTo(v, 2));
        expect(edge[3], "whole: no dark letter shows through").to.equal(255);
        expect([at(px, 0, 8)[3], at(px, 3, 0)[3]], "the paper").to.deep.equal([0, 0]);
    });
    it("on any even paper, from any black, white or link's blue", () => {
        const papers: Array<[C, C, string]> = [[[244, 236, 216], [91, 70, 54], "#b5305f"], [[46, 52, 64], [216, 222, 233], "#fbbf24"], [[210, 225, 250], BLACK, "#6a2fb5"], [WHITE, [0, 0, 255], AMBER], [WHITE, [36, 94, 145], AMBER], [[46, 52, 64], [213, 139, 255], "#fbbf24"]];
        for (const [paper, letters, ink] of papers) {
            const px = word(paper, letters), to = [1, 3, 5].map((i) => parseInt(ink.slice(i, i + 2), 16));
            expect(wvLetterInk(px, W, all, [ink]), ink + " on " + paper).to.equal(true);
            expect(at(px, 4, 8)).to.deep.equal([...to, 255]);
            expect(at(px, 0, 8)[3]).to.equal(0);
        }
    });
    it("not sure: the word stays, nothing is laid", () => {
        const no = (px: Uint8ClampedArray, ink: string, why: string) => {
            expect(wvLetterInk(px, W, all, [ink]), why).to.equal(false);
            for (let i = 3; i < px.length; i += 4) if (px[i]) throw new Error(why + ": a pixel is laid");
        };
        no(word(WHITE, [200, 30, 30]), AMBER, "the author's red");
        no(word(WHITE, [0, 128, 0]), AMBER, "the author's green");
        no(word([46, 52, 64], BLACK), AMBER, "a colour that cannot be read there");
        no(word(WHITE, [235, 235, 235]), AMBER, "no letters");
        no(word(WHITE, BLACK, (x) => (x > 26 ? [40, 90, 200] : null)), AMBER, "a picture beside it");
        no(word(WHITE, BLACK, (x, y) => (x > 26 && y > 5 && y < 13 ? [90, 90, 90] : null)), AMBER, "a piece of a picture in it");
        no(word(WHITE, BLACK, (x, y) => { const v = 120 + ((x * 37 + y * 91) % 130); return [v, v, v]; }), AMBER, "a picture behind");
        no(word(WHITE, WHITE, (x) => { const v = 255 - 5 * x; return [v, v, v]; }), AMBER, "a shade");
    });
    it("the faint colours a screen's smoothing leaves at a letter's edge go; a scan's grain stays", () => {
        const px = word(WHITE, BLACK, (x, y) => (x === 6 && y === 8 ? [246, 250, 255] : null));
        expect(wvLetterInk(px, W, all, [AMBER])).to.equal(true);
        const [r, g, b, a] = at(px, 6, 8);
        expect(a).to.equal(255);
        expect(b, "no blue left").to.be.at.most(Math.min(r, g));
        const grain = word([244, 244, 244], BLACK, (x, y) => { const v = 240 + ((x * 37 + y * 91) % 9), s = x % 8; return y > 2 && y < 13 && s > 1 && s < 6 ? null : [v, v, v]; });
        expect(wvLetterInk(grain, W, all, [AMBER])).to.equal(true);
        expect(at(grain, 0, 8)[3]).to.equal(0);
    });
    it("on tight lines, what comes in from the line above or below keeps its colour; a letter of the word that reaches the edge does not", () => {
        const px = word(WHITE, BLACK, (x, y) => ((x > 9 && x < 13 && y < 2) || (x === 30 && y > 13) ? BLACK : x === 20 && y > 5 ? BLACK : null));
        expect(wvLetterInk(px, W, [0, 1, W, H - 2], [AMBER], undefined, [1, 1])).to.equal(true);
        expect([at(px, 11, 1)[3], at(px, 30, 14)[3]], "the next lines").to.deep.equal([0, 0]);
        expect(at(px, 20, 14), "the word's own").to.deep.equal([138, 90, 0, 255]);
    });
    it("a box cut exactly at the word's own small pieces: the dot of an i, an accent, a full stop, a comma have the colour too", () => {
        // In the box's first row or its last, nothing beyond it.
        const pieces: Array<[string, (x: number, y: number) => boolean]> = [["a dot", (x, y) => x > 15 && x < 18 && y > 0 && y < 3], ["an accent", (x, y) => x === 14 + y && y > 0 && y < 5], ["a full stop", (x, y) => x > 22 && x < 25 && y > 12 && y < 15], ["a comma", (x, y) => x > 21 && x < 24 && y > 11 && y < 15]];
        for (const [what, is] of pieces) {
            const px = word(WHITE, BLACK, (x, y) => (is(x, y) ? BLACK : x > 12 && x < 27 ? WHITE : null)), box = [0, 1, W, H - 2];
            expect(wvLetterInk(px, W, box, [AMBER], undefined, [1, 1]), what).to.equal(true);
            for (let y = 1; y < H - 1; y++) for (let x = 0; x < W; x++) if (is(x, y)) expect(at(px, x, y), what + " " + x + "," + y).to.deep.equal([138, 90, 0, 255]);
        }
    });
    it("the word's own small pieces that go a row over the box have the colour; what comes in from the next line keeps its own", () => {
        // The box is the rows 4 to 11, three rows beyond it each way: [what, the piece, is it the word's].
        const pieces: Array<[string, (x: number, y: number) => boolean, boolean]> = [
            ["an accent, a row over", (x, y) => x === 14 + y && y > 2 && y < 6, true], ["a comma, a row under", (x, y) => x > 21 && x < 24 && y > 9 && y < 13, true],
            ["a comma of the line above", (x, y) => x > 21 && x < 24 && y > 1 && y < 5, false], ["a letter's foot from above", (x, y) => x > 21 && x < 24 && y < 6, false], ["a letter's head from below", (x, y) => x > 21 && x < 24 && y > 9, false]];
        for (const [what, is, its] of pieces) {
            const px = word(WHITE, BLACK, (x, y) => (is(x, y) ? BLACK : (x > 12 && x < 27) || y < 5 || y > 10 ? WHITE : null)), box = [0, 4, W, H - 8];
            expect(wvLetterInk(px, W, box, [AMBER], undefined, [3, 3]), what).to.equal(true);
            for (let y = 4; y < H - 4; y++) for (let x = 0; x < W; x++) if (is(x, y)) expect(at(px, x, y)[3], what + " " + x + "," + y).to.equal(its ? 255 : 0);
            // And beyond the box: its tip has the colour (GitHub's Windows, 2027-01-01: the accent's top stayed dark), nothing else is laid there.
            for (let y = 1; y < H - 1; y++) if (y < 4 || y > H - 5) for (let x = 0; x < W; x++) expect(at(px, x, y), what + ", beyond the box " + x + "," + y).to.satisfy((v: number[]) => (its && is(x, y) ? v.join() === "138,90,0,255" : v[3] === 0));
        }
    });
    it("a letter of the word that goes over the box has the colour to its end; where its end is not seen, it may touch the next line: not there", () => {
        // The box is the rows 4 to 11, three rows beyond it; a stroke of the whole box that goes two rows over it, or as far as can be seen.
        for (const [top, its] of [[2, true], [1, false]] as Array<[number, boolean]>) {
            const px = word(WHITE, BLACK, (x, y) => (x === 20 && y >= top && y < 11 ? BLACK : (x > 12 && x < 27) || y < 5 || y > 10 ? WHITE : null));
            expect(wvLetterInk(px, W, [0, 4, W, H - 8], [AMBER], undefined, [3, 3])).to.equal(true);
            expect(at(px, 20, 6), "in the box").to.deep.equal([138, 90, 0, 255]);
            expect([1, 2, 3].map((y) => at(px, 20, y)[3]), "from the row " + top).to.deep.equal(its ? [0, 255, 255] : [0, 0, 0]);
        }
    });
    it("beside a letter the paper is laid too, as it is, where that is asked; never the next line's ink", () => {
        // The word's strokes in the rows 4 to 11, a foot of the line above that ends in the box's second row.
        const draw = () => word(WHITE, BLACK, (x, y) => (x > 12 && x < 27 ? (x > 20 && x < 24 && y < 6 ? BLACK : WHITE) : y < 6 || y > 9 ? WHITE : null)), box = [0, 4, W, H - 8], plain = draw(), px = draw();
        expect(wvLetterInk(plain, W, box, [AMBER], undefined, [3, 3])).to.equal(true);
        expect(wvLetterInk(px, W, box, [AMBER], undefined, [3, 3], true)).to.equal(true);
        expect([at(plain, 1, 7)[3], at(px, 1, 7)], "one beside the letter").to.deep.equal([0, [255, 255, 255, 255]]);
        expect(at(px, 0, 7)[3], "two beside it").to.equal(0);
        expect([at(px, 22, 4)[3], at(px, 22, 5)[3], at(px, 20, 5)[3]], "the next line's, and beside that").to.deep.equal([0, 0, 0]);
        for (let i = 0; i < px.length; i += 4) if (plain[i + 3]) expect(Array.from(px.slice(i, i + 4))).to.deep.equal(Array.from(plain.slice(i, i + 4)));
    });
    it("a word that stays as it is: nothing is laid beyond its box either", () => {
        const px = word(WHITE, [200, 30, 30]);
        expect(wvLetterInk(px, W, [0, 4, W, H - 8], [AMBER], undefined, [3, 3])).to.equal(false);
        for (let y = 1; y < H - 1; y++) for (let x = 0; x < W; x++) expect(at(px, x, y)[3]).to.equal(0);
    });
    it("small letters as Zotero drew them, with a screen's colored fringes and without: black gets the color, an author's color stays", () => {
        // Blue is a link's and is replaced, as ever; a muted brown (92, 64, 51) is too near to black for a rule, and none is asked of it here.
        const wants: Record<string, boolean | undefined> = { black: true, blue: true, brown: false, red: false, green: false, sienna: false }, wrong: string[] = [];
        let read = 0;
        for (const [name, p] of Object.entries(drawn.pictures)) {
            const rgb: Uint8Array = inflateRawSync(Uint8Array.from(atob(p.rgb), (c) => c.charCodeAt(0))), px = new Uint8ClampedArray(p.w * p.h * 4).fill(255);
            for (let i = 0; i < p.w * p.h; i++) for (let k = 0; k < 3; k++) px[4 * i + k] = rgb[3 * i + k];
            for (const [word, ...box] of p.words) {
                const want = wants[word.split(" ")[0]];
                if (want === undefined) continue;
                read++;
                if (wvLetterInk(px.slice(), p.w, box, ["#6a2fb5", "#c4a5ff"], undefined, [1, 1]) !== want) wrong.push(name + ": " + word);
            }
        }
        expect(read, "the words read").to.equal(9 * 24 + 1);
        expect(wrong).to.deep.equal([]);
    });
    it("letters nearly as pale as their even paper are letters", () => {
        expect(wvLetterInk(word([179, 200, 235], [216, 222, 233]), W, all, ["#6a2fb5"])).to.equal(true);
    });
    it("under Zotero 11's tint of a link: the colour is to be read there too", () => {
        // As measured in 11.0 (2026-12-30): the paper #2b303b shown as #486b89, the letters #f58fb0 as #f5a5cf, 2.99:1.
        expect(wvInkTinted([43, 48, 59], true).map(Math.round)).to.deep.equal([73, 108, 137]);
        const dark = word([43, 48, 59], [216, 222, 233]), light = word([244, 244, 244], [32, 32, 32]);
        expect(wvLetterInk(dark, W, all, ["#f58fb0", "#b5305f"], (c) => wvInkTinted(c, true))).to.equal(false);
        expect(wvLetterInk(light, W, all, ["#b5305f", "#f58fb0"], (c) => wvInkTinted(c, false))).to.equal(true);
    });
    it("a dark page's picture with its light paper: the colour that can be read on it", () => {
        const px = word([244, 242, 238], [40, 40, 40]);
        expect(wvLetterInk(px, W, all, ["#fbbf24", AMBER])).to.equal(true);
        expect(at(px, 4, 8)).to.deep.equal([138, 90, 0, 255]);
    });
    it("a part of a larger picture; the rest is not touched", () => {
        const px = word(WHITE, BLACK), was = at(px, 3, 8);
        wvLetterInk(px, W, [16, 0, 24, H], [AMBER]);
        expect(at(px, 3, 8)).to.deep.equal(was);
        expect(at(px, 19, 8)).to.deep.equal([138, 90, 0, 255]);
    });
    it("the contrast is WCAG's", () => { expect(wvInkContrast([0, 0, 0], [255, 255, 255])).to.equal(21); expect(wvInkContrast([138, 90, 0], [255, 255, 255])).to.be.closeTo(5.93, 0.01); });
});
