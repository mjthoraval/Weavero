// Node-tier unit tests for src/lib/reader-theme.ts (the library's picture of a cited place, in the
// colours the reader would show the page in) -- plain Node via `npm run test:unit`, no Zotero.
import { expect } from "chai";
import { wvFromLab, wvHexRgb, wvLab, wvReaderTheme, wvThemeIsDark, wvThemePixels } from "../../src/lib/reader-theme";
import type { WvPageTheme } from "../../src/lib/reader-theme";

const DARK = { background: "#2E3440", foreground: "#D8DEE9" }, SEPIA = { background: "#F4ECD8", foreground: "#5B4636" };
const px = (theme: WvPageTheme, ...c: number[]): number[] => {
    const d = new Uint8ClampedArray([...c, 255]);
    wvThemePixels(d, theme);
    expect(d[3], "opaque").to.equal(255);
    return Array.from(d.slice(0, 3));
};
const near = (a: ArrayLike<number>, b: ArrayLike<number>, by: number, what = "") => {
    for (let i = 0; i < 3; i++) expect(Math.abs(a[i] - b[i]), what + " " + Array.from(a) + " / " + Array.from(b)).to.be.at.most(by);
};
const hue = (c: ArrayLike<number>) => { const l = wvLab(c); return Math.atan2(l[2], l[1]) * 180 / Math.PI; };
const turn = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

describe("reader-theme: which theme", () => {
    it("a built-in one by its id; none, or one that is gone: the white page", () => {
        expect(wvReaderTheme("dark", null)).to.deep.equal(DARK);
        expect(wvReaderTheme("sepia", [])).to.deep.equal(SEPIA);
        for (const id of ["", false, undefined, "custom-9"]) expect(wvReaderTheme(id, [])).to.equal(null);
    });
    it("one of the user's; one whose colours cannot be read: the white page", () => {
        const own = [{ id: "custom1", label: "Mine", background: "#102030", foreground: "#ffeecc" }, { id: "custom2", background: "teal" }, null];
        expect(wvReaderTheme("custom1", own)).to.deep.equal({ background: "#102030", foreground: "#ffeecc" });
        expect(wvReaderTheme("custom2", own)).to.equal(null);
    });
    it("dark or light by its colours", () => {
        expect(["dark", "black", "snow", "sepia"].map((id) => wvThemeIsDark(wvReaderTheme(id, null) as WvPageTheme))).to.deep.equal([true, true, false, false]);
    });
});

describe("reader-theme: the pixels", () => {
    it("Lab there and back", () => {
        near(wvLab([255, 255, 255]), [100, 0, 0], 0.01);
        for (const c of [[0, 0, 0], [255, 255, 255], [12, 200, 90], [0, 0, 255], [250, 3, 77]]) near(wvFromLab(wvLab(c)), c, 0.1);
    });
    it("paper is the background, black ink the foreground, a letter's soft edge between them as laid on that paper", () => {
        for (const t of [DARK, SEPIA]) {
            const bg = wvHexRgb(t.background) as number[], fg = wvHexRgb(t.foreground) as number[];
            near(px(t, 255, 255, 255), bg, 0);
            near(px(t, 0, 0, 0), fg, 1);
            for (const a of [0.25, 0.5, 0.75]) {
                const g = Math.round(255 * (1 - a));
                near(px(t, g, g, g), bg.map((v, i) => v + (fg[i] - v) * a), 1.5);
            }
        }
    });
    it("in a dark theme a coloured ink keeps its hue and is light enough to read; its soft edge goes to the paper", () => {
        const bg = wvHexRgb(DARK.background) as number[];
        for (const c of [[0, 0, 200], [200, 0, 0], [0, 110, 0], [120, 0, 120], [0, 90, 140]]) {
            const got = px(DARK, ...c), L = wvLab(got)[0];
            expect(L - wvLab(bg)[0], "readable: " + c + " -> " + got).to.be.at.least(40);   // a pure red is cut to what a screen shows: 44
            expect(turn(hue(got), hue(c)), "hue of " + c + " -> " + got).to.be.at.most(25);
            const half = px(DARK, ...c.map((v) => Math.round((v + 255) / 2)));
            near(half, got.map((v, i) => (v + bg[i]) / 2), 6, "half of " + c);
        }
    });
    it("in a light theme a coloured ink stays itself", () => near(px(SEPIA, 0, 0, 200), [0, 0, 200], 4));
    it("no step between grey and slightly coloured ink", () => {
        let last = px(DARK, 100, 100, 100);
        for (let b = 101; b <= 200; b++) {
            const now = px(DARK, 100, 100, b);
            near(now, last, 14, "at " + b);
            last = now;
        }
    });
    it("letters smoothed by the screen's red, green and blue parts: black ink stays grey, a blue word blue", () => {
        // A black stem as the PDF worker draws one (tracemonkey.pdf, 2026-12-23), then the same coverage in blue ink.
        const stem = [[255, 255, 255], [255, 255, 247], [191, 111, 31], [15, 47, 87], [119, 159, 207], [239, 247, 215], [255, 255, 255], [255, 255, 255]];
        const bg = wvHexRgb(DARK.background) as number[], fg = wvHexRgb(DARK.foreground) as number[];
        const run = (row: number[][]) => {
            const d = new Uint8ClampedArray([...row, ...row].flatMap((c) => [...c, 255]));
            wvThemePixels(d, DARK, row.length);
            expect(Array.from(d.slice(0, 4 * row.length)), "a row does not see the next").to.deep.equal(Array.from(d.slice(4 * row.length)));
            return row.map((_, i) => Array.from(d.slice(4 * i, 4 * i + 3)));
        };
        const black = run(stem);
        near(black[3], bg.map((v, c) => v + (fg[c] - v) * (1 - stem[3][c] / 255)), 12, "each part by its own thickness");
        // No part of a letter is brighter than the ink itself, and the row's colours even out.
        for (const c of black) for (let i = 0; i < 3; i++) expect(c[i]).to.be.at.most(fg[i] + 1);
        const sum = [0, 1, 2].map((c) => black.reduce((n, v) => n + (v[c] - bg[c]) / (fg[c] - bg[c]), 0));
        expect(Math.max(...sum) - Math.min(...sum), "even: " + sum).to.be.at.most(0.35);
        const ink = [30, 60, 190], blue = run(stem.map((c) => c.map((v, i) => Math.round(255 - (255 - v) * (255 - ink[i]) / 255))));
        for (const i of [2, 3, 4]) expect(turn(hue(blue[i]), hue(px(DARK, ...ink))), "blue at " + i + ": " + blue[i]).to.be.at.most(40);
    });
    it("a theme whose colours cannot be read changes nothing", () => near(px({ background: "x", foreground: "y" }, 9, 8, 7), [9, 8, 7], 0));
    const line = (...cs: number[][]): number[][] => {
        const d = new Uint8ClampedArray(cs.flatMap((c) => [...c, 255]));
        wvThemePixels(d, DARK, cs.length);
        return cs.map((_, i) => Array.from(d.slice(4 * i, 4 * i + 3)));
    };
    it("two coloured inks side by side: each its own", () => {
        const inks = [[0, 0, 200], [0, 0, 200], [200, 0, 200], [200, 0, 200]];
        line(...inks).forEach((c, i) => near(c, px(DARK, ...inks[i]), 1, "pixel " + i));
    });
    it("a grey pixel between coloured ones stays grey ink", () => near(line([0, 0, 200], [120, 120, 120], [0, 0, 200])[1], [136, 142, 153], 1));
    it("a thin black stem whose edge colours even out exactly", () => {
        const [a, b] = line([255, 191, 127], [127, 191, 255]);
        near(a, [46, 95, 149], 1);
        near(b, [131, 95, 64], 1);
    });
});
