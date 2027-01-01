// The words of a link preview that act as on the page (src/lib/preview-live.ts) -- plain Node via `npm run test:unit`, no Zotero.
import { assert } from "chai";
import { wvPlCut, wvPlFailed, wvPlOnPicture, wvPlPlace, wvPlPlaceClear, wvPlRectFor, wvPlText, wvPlWords, wvPlZones } from "../../src/lib/preview-live";

const ov = (type: string, page: number, rects: number[][], nextPageRects?: number[][]) => ({ type, position: { pageIndex: page, rects, nextPageRects } });

describe("preview-live: the areas of a page", () => {
    it("citations and internal links alone, the smallest last (on top)", () => {
        const z = wvPlZones([
            ov("internal-link", 3, [[10, 10, 20, 20]]),
            ov("external-link", 3, [[0, 0, 5, 5]]),
            ov("citation", 3, [[10, 10, 60, 20]]),
            ov("reference", 3, [[0, 0, 500, 500]]),
            null,
        ], 3);
        assert.deepEqual(z, [{ i: 2, rect: [10, 10, 60, 20] }, { i: 0, rect: [10, 10, 20, 20] }]);
    });
    it("an overlay on two lines is one, by its whole size: over a smaller one of a single longer line", () => {
        const z = wvPlZones([ov("citation", 0, [[0, 0, 30, 10], [0, 20, 30, 30]]), ov("internal-link", 0, [[0, 0, 40, 10]])], 0);
        assert.deepEqual(z.map((x) => x.i), [0, 0, 1]);
    });
    it("a citation that goes on from the page before has its part on this one; another page's has none", () => {
        assert.deepEqual(wvPlZones([ov("citation", 1, [[0, 0, 9, 9]], [[5, 700, 50, 710]])], 2), [{ i: 0, rect: [5, 700, 50, 710] }]);
        assert.deepEqual(wvPlZones([ov("citation", 1, [[0, 0, 9, 9]])], 2), []);
    });
    it("a box written from its other corner is turned round; an empty or broken one is left out", () => {
        assert.deepEqual(wvPlZones([ov("citation", 0, [[20, 30, 10, 5]]), ov("citation", 0, [[5, 5, 5, 9]]), ov("citation", 0, [[1, 2, NaN, 4]])], 0), [{ i: 0, rect: [10, 5, 20, 30] }]);
    });
});

describe("preview-live: a box of the page on the picture", () => {
    // A page 1000 x 1400 in the viewport's units, trimmed to 100..900 by 200..1200, shown 400 x 500.
    const crop = [100, 200, 900, 1200];
    it("moved by the trim and scaled each way", () => {
        assert.deepEqual(wvPlOnPicture([300, 400, 500, 420], crop, 400, 500), { left: 100, top: 100, width: 100, height: 10 });
    });
    it("cut at the picture's edge, and nothing outside it", () => {
        assert.deepEqual(wvPlOnPicture([50, 200, 300, 300], crop, 400, 500), { left: 0, top: 0, width: 100, height: 50 });
        assert.isNull(wvPlOnPicture([0, 0, 90, 90], crop, 400, 500));
    });
    it("only what is drawn of it, where the picture has a blank margin (an equation's)", () => {
        assert.deepEqual(wvPlCut([10, 10, 50, 30], [0, 20, 100, 90]), [10, 20, 50, 30]);
        assert.deepEqual(wvPlCut([10, 30, 50, 40], [0, 20, 100, 90]), [10, 30, 50, 40]);
        assert.isNull(wvPlCut([10, 5, 50, 20], [0, 20, 100, 90]), "the line left out");
        assert.isNull(wvPlCut([10, NaN, 50, 20], [0, 0, 100, 90]));
    });
});

describe("preview-live: the colours the letters could not take", () => {
    const a = { rect: [1, 2, 3, 4], color: "#245e91" }, b = { rect: [5, 6, 7, 8], color: "#b5305f" };
    it("those asked and not done", () => {
        assert.deepEqual(wvPlFailed([a, b], [{ rect: [1, 2, 3, 4], color: "#245e91" }]), [b]);
        assert.deepEqual(wvPlFailed([a, b], []), [a, b]);
        assert.deepEqual(wvPlFailed([a], [a, b]), []);
    });
});

describe("preview-live: a reference's text", () => {
    const chars = (s: string, more = {}) => Array.from(s, (c) => ({ c, ...more }));
    it("spaces where the reader puts them, no hidden hyphen, the address apart", () => {
        const list = [...chars("Doe"), { c: ",", spaceAfter: true }, ...chars("flu"), { c: "-", ignorable: true, lineBreakAfter: true }, ...chars("id"), { c: ".", lineBreakAfter: true }, ...chars("doi.org/1", { url: "https://doi.org/1" })];
        assert.deepEqual(wvPlText(list), [{ text: "Doe, fluid. ", url: "" }, { text: "doi.org/1", url: "https://doi.org/1" }]);
    });
    it("no space at the very end; nothing for nothing", () => {
        assert.deepEqual(wvPlText([{ c: "a", lineBreakAfter: true }]), [{ text: "a", url: "" }]);
        assert.deepEqual(wvPlText(null), []);
    });
});

describe("preview-live: the popup over a preview, never over its words", () => {
    type P = ReturnType<typeof wvPlPlaceClear>;
    const over = (p: { left: number; top: number }, w: number, h: number, r: number[]) => p.left < r[2] && p.left + w > r[0] && p.top < r[3] && p.top + h > r[1];
    it("MJT's case: a wide figure for words near the left side, room over them alone (measured 2026-12-30, the view's corner at 480, 41)", () => {
        const words = [133, 682, 276, 704], was = wvPlPlace(words, 925, 415, 1017, 911);
        assert.deepEqual(was, { left: 82, top: 485.5, side: "right" }, "where it was seen");
        assert.isTrue(over(was, 925, 415, words), "over the words");
        assert.deepEqual(wvPlPlaceClear(words, 925, 415, 1017, 911, true), { left: 10, top: 257, side: "top", arrow: -268, w: 925, h: 415, scale: 1 });
    });
    it("under them first, its arrow at them; beside them where neither has room", () => {
        const whole = { w: 800, h: 400, scale: 1 };
        assert.deepEqual(wvPlPlaceClear([20, 100, 120, 120], 800, 400, 900, 700, true), { left: 10, top: 130, side: "bottom", arrow: -340, ...whole });
        assert.deepEqual(wvPlPlaceClear([780, 100, 880, 120], 800, 400, 900, 700, true), { left: 90, top: 130, side: "bottom", arrow: 340, ...whole });
        assert.deepEqual(wvPlPlaceClear([480, 340, 700, 360], 400, 600, 1000, 700, true), { left: 70, top: 50, side: "left", arrow: 0, w: 400, h: 600, scale: 1 });
    });
    it("of the sides where it fits whole, the one that hides the fewest words of the popups below", () => {
        const words = [450, 340, 550, 360], under = [[400, 420, 480, 440]], both = [[400, 420, 480, 440], [400, 200, 480, 220]];
        assert.equal(wvPlPlaceClear(words, 300, 200, 1000, 700, false).side, "bottom");
        assert.equal(wvPlPlaceClear(words, 300, 200, 1000, 700, false, under).side, "top");
        assert.equal(wvPlPlaceClear(words, 300, 200, 1000, 700, false, both).side, "right");
        assert.equal(wvPlPlaceClear(words, 900, 600, 1000, 700, true, under).side, "bottom", "no side has room: the one with the most");
    });
    it("one that grows under the pointer keeps its side, cut to its room; else the side is free", () => {
        const words = [450, 500, 550, 522], grown = [1017, 911, false] as const;
        assert.equal(wvPlPlaceClear(words, 400, 300, ...grown).side, "bottom");
        assert.equal(wvPlPlaceClear(words, 400, 420, ...grown).side, "top", "no more room under them");
        assert.deepEqual(wvPlPlaceClear(words, 400, 420, ...grown, [], "bottom"), { left: 300, top: 532, side: "bottom", arrow: 0, w: 400, h: 369, scale: 1 });
        assert.equal(wvPlPlaceClear([450, 5, 550, 27], 400, 420, ...grown, [], "top").side, "bottom", "a side with no room at all is not kept");
    });
    it("a tall card goes beside them", () => {
        assert.deepEqual(wvPlPlaceClear([450, 340, 550, 360], 400, 650, 1000, 700, false), { left: 560, top: 25, side: "right", arrow: 0, w: 400, h: 650, scale: 1 });
    });
    it("no room at its size: a figure is smaller, a page or a card is cut", () => {
        const words = [450, 340, 550, 360], fig = wvPlPlaceClear(words, 900, 600, 1000, 700, true), page = wvPlPlaceClear(words, 900, 600, 1000, 700, false);
        assert.deepEqual([fig.side, fig.left, fig.top, fig.w, fig.h], ["bottom", 260, 370, 480, 320]);
        assert.deepEqual([page.side, page.left, page.top, page.w, page.h, page.scale], ["bottom", 50, 370, 900, 320, 1]);
    });
    it("neither under nor over them: cut on the side with more room, never beside, where it does not fit whole", () => {
        // A narrow preview, words near the side: beside them there is more room, but not enough.
        const p = wvPlPlaceClear([20, 300, 120, 320], 600, 690, 700, 700, false);
        assert.deepEqual([p.side, p.top, p.h], ["bottom", 330, 360]);
        assert.deepEqual((({ side, top, h }) => [side, top, h])(wvPlPlaceClear([20, 400, 120, 420], 600, 690, 700, 700, false)), ["top", 10, 380]);
    });
    it("words on two lines: off both, its arrow at the first of them", () => {
        const p = wvPlPlaceClear([72, 300, 700, 340], 400, 200, 1000, 700, false, [], null, [640, 300, 700, 318]);
        assert.deepEqual([p.side, p.left, p.top, p.arrow], ["bottom", 470, 350, 0]);
    });
    it("a figure is never under half its size: the rest scrolls", () => {
        const p = wvPlPlaceClear([100, 140, 200, 160], 900, 700, 320, 300, true);
        assert.equal(p.scale, 0.5);
        assert.isTrue(p.w <= 300 && p.h <= 120);
    });
    it("words anywhere, edges and corners, any popup, any view, narrow ones too: off the words and in the view", () => {
        let n = 0;
        for (const [vw, vh] of [[1017, 911], [1500, 900], [560, 900], [420, 380], [1000, 300]]) for (const [w, h] of [[925, 415], [400, 200], [360, 640], [1200, 540], [120, 40]]) for (const shrink of [true, false]) {
            for (let x = 0; x <= 10; x++) for (let y = 0; y <= 10; y++) {
                const l = (vw - 143) * x / 10, t = (vh - 22) * y / 10, r = [l, t, l + 143, t + 22], p: P = wvPlPlaceClear(r, w, h, vw, vh, shrink), at = JSON.stringify({ vw, vh, w, h, r, p });
                assert.isFalse(over(p, p.w, p.h, r), at);
                assert.isTrue(p.left >= 10 && p.top >= 10 && p.left + p.w <= vw - 9.999 && p.top + p.h <= vh - 9.999, at);
                assert.isTrue(p.w <= w && p.h <= h && p.w > 0 && p.h > 0, at);
                n++;
            }
        }
        assert.equal(n, 5 * 5 * 2 * 121);
    });
    it("the first popup, which Zotero places: told where the words are so that its own rule puts it there, words anywhere", () => {
        const seen = new Set<string>();
        for (const [vw, vh] of [[1017, 911], [1500, 900], [560, 900], [420, 380], [1000, 300], [1800, 420]]) for (const [w, h] of [[925, 415], [400, 200], [360, 640], [1200, 540], [120, 40], [300, 390]]) {
            for (let x = 0; x <= 10; x++) for (let y = 0; y <= 10; y++) {
                const l = (vw - 143) * x / 10, t = (vh - 22) * y / 10, r = [l, t, l + 143, t + 22], p = wvPlPlaceClear(r, w, h, vw, vh, false), z = wvPlPlace(wvPlRectFor(p, r, vw, vh), p.w, p.h, vw, vh), at = JSON.stringify({ vw, vh, w, h, r, p, z });
                assert.equal(z.side, p.side, at);
                assert.closeTo(z.left, p.left, 0.01, at);
                assert.closeTo(z.top, p.top, 0.01, at);
                assert.isFalse(over(z, p.w, p.h, r), at);
                seen.add(z.side);
            }
        }
        assert.sameMembers([...seen], ["bottom", "top", "left", "right"]);
    });
    it("MJT's case on the page: a preview higher than the room over and under, words near the left, was put on them (2026-12-30 22:19)", () => {
        const words = [160, 440, 640, 462], was = wvPlPlace(words, 895, 575, 1120, 958), p = wvPlPlaceClear(words, 895, 575, 1120, 958, false);
        assert.isTrue(over(was, 895, 575, words), "Zotero's own: over the words");
        assert.isFalse(over(p, p.w, p.h, words));
        assert.deepEqual([p.side, p.w, p.h], ["bottom", 895, 476]);
    });
});

describe("preview-live: where a popup goes (Zotero's own placing)", () => {
    const V: [number, number] = [1000, 700];
    it("under the words, else over them, else beside", () => {
        assert.deepEqual(wvPlPlace([450, 100, 550, 120], 400, 200, ...V), { left: 300, top: 130, side: "bottom" });
        assert.deepEqual(wvPlPlace([450, 600, 550, 620], 400, 200, ...V), { left: 300, top: 390, side: "top" });
        assert.deepEqual(wvPlPlace([300, 340, 350, 360], 400, 600, ...V), { left: 360, top: 50, side: "right" });
        assert.deepEqual(wvPlPlace([600, 340, 650, 360], 400, 600, ...V), { left: 190, top: 50, side: "left" });
    });
    it("beside them where it would cross the view's side", () => {
        assert.deepEqual(wvPlPlace([20, 300, 60, 320], 400, 200, ...V), { left: 70, top: 210, side: "right" });
        assert.deepEqual(wvPlPlace([940, 300, 980, 320], 400, 200, ...V), { left: 530, top: 210, side: "left" });
    });
    it("never out of the view", () => {
        assert.deepEqual(wvPlPlace([20, 5, 60, 25], 400, 200, ...V), { left: 70, top: 10, side: "right" });
        assert.deepEqual(wvPlPlace([20, 680, 60, 700], 400, 200, ...V), { left: 70, top: 490, side: "right" });
    });
});

describe("preview-live: the words a popup stands clear of", () => {
    const foot = [60, 500, 200, 512], head = [320, 40, 420, 52];
    it("two lines that follow each other are one", () => { assert.deepEqual(wvPlWords([[150, 100, 280, 112], [40, 114, 90, 126]], 0), [40, 100, 280, 126]); });
    it("the foot of a column and the head of the next: the part under the pointer alone", () => {
        assert.deepEqual(wvPlWords([foot, head], 0), foot);
        assert.deepEqual(wvPlWords([foot, head], 1), head);
    });
    it("three lines, the last in the next column", () => { assert.deepEqual(wvPlWords([[100, 486, 200, 498], foot, head], 0), [60, 486, 200, 512]); });
});
