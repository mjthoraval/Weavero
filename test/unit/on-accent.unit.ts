import { expect } from "chai";
import { WV_ACCENT_FILL, WV_ACCENT_INK, WV_ACCENT_TINT, WV_ACCENT_HOVER, wvOnAccent } from "../../src/lib/on-accent";

// Text on the accent (lib/on-accent.ts): readable on every accent a system can have. As Zotero draws it: test/on-accent.spec.js.

function lum(h: string): number {
	const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a: string, b: string): number => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

describe("text on the accent", function () {
	it("is 4.5:1 or more on every accent, on the ground and on the patch that has text", function () {
		const two = (v: number) => v.toString(16).padStart(2, "0"), low: string[] = [];
		for (let r = 0; r < 256; r += 15) for (let g = 0; g < 256; g += 15) for (let b = 0; b < 256; b += 15) {
			const accent = "#" + two(r) + two(g) + two(b), on = wvOnAccent(accent);
			if (Math.min(contrast(on.ink, on.fill), contrast(on.ink, on.tint)) < 4.5) low.push(accent);
		}
		expect(low).to.deep.equal([]);
	});

	it("a button on it is as readable under the pointer", function () {
		const two = (v: number) => v.toString(16).padStart(2, "0"), low: string[] = [];
		for (let r = 0; r < 256; r += 15) for (let g = 0; g < 256; g += 15) for (let b = 0; b < 256; b += 15) {
			const accent = "#" + two(r) + two(g) + two(b), on = wvOnAccent(accent);
			const [x, y] = [lum(on.ink), lum(on.fill) * WV_ACCENT_HOVER].sort((m, n) => n - m);
			if ((x + 0.05) / (y + 0.05) < 4.5) low.push(accent);
		}
		expect(low).to.deep.equal([]);
	});

	it("keeps white on Zotero's blue, hardly darkened; black on the cyan and the accent as it is", function () {
		const blue = wvOnAccent("#4072e5"), part = (h: string, i: number) => parseInt(h.slice(i, i + 2), 16);
		expect(contrast("#ffffff", "#4072e5"), "why the blue itself is not enough").to.be.below(4.5);
		expect(blue.ink).to.equal("#ffffff");
		for (const i of [1, 3, 5]) expect(Math.abs(part(blue.fill, i) - part("#4072e5", i))).to.be.at.most(8);
		expect(wvOnAccent("#e95420").ink).to.equal("#ffffff");
		expect(wvOnAccent("#00ddff")).to.include({ fill: "#00ddff", ink: "#000000" });
	});

	it("the stylesheet's colors are made from the accent in force", function () {
		for (const c of [WV_ACCENT_FILL, WV_ACCENT_INK, WV_ACCENT_TINT]) expect(c).to.match(/^color\(from var\(--color-accent, /);
	});
});
