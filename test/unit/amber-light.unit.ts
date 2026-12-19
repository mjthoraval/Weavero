// The light theme's Weavero amber (constants.ts WV_AMBER_LIGHT) among Zotero's own section icons
// in the item pane's side navigation (MJT 2026-12-10 16:23, on #b45309 beside the Related icon:
// "A bit more yellow would be better in light mode"):
//  - its hue is at least 15 degrees further toward yellow than Zotero's Tags (--accent-orange
//    #ff794c) and Related (--accent-wood #cc7a52) icons, zotero scss/themes/_light.scss;
//  - it keeps at least 3:1 against the light side pane (--color-sidepane #f2f2f2), the
//    non-text contrast an icon needs.
// The value is read from the source text: constants.ts imports modules that need Zotero.
import { expect } from "chai";
// Node's own modules: tsconfig types the Zotero runner's world, without @types/node
// (as refs-online-claim.unit.ts).
// @ts-ignore
import { readFileSync } from "node:fs";
// @ts-ignore
import { join } from "node:path";
// @ts-ignore
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));

function rgb(hex: string): number[] {
	let h = hex.replace("#", "");
	return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
}

function hue(hex: string): number {
	let [r, g, b] = rgb(hex);
	let max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
	if (d === 0) {
		return 0;
	}
	let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
	return (h * 60 + 360) % 360;
}

function lum(hex: string): number {
	let [r, g, b] = rgb(hex).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
	let [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
}

describe("light amber (WV_AMBER_LIGHT)", function () {
	let src = readFileSync(join(ROOT, "src", "modules", "constants.ts"), "utf8");
	let m = /export const WV_AMBER_LIGHT = "(#[0-9a-fA-F]{6})"/.exec(src);

	it("is a six-digit hex colour in constants.ts", function () {
		expect(m, "WV_AMBER_LIGHT not found").to.not.equal(null);
	});

	for (let [name, ref] of [["Tags, --accent-orange", "#ff794c"], ["Related, --accent-wood", "#cc7a52"]]) {
		it(`sits at least 15 degrees of hue toward yellow from Zotero's ${name} ${ref}`, function () {
			let amber = m![1];
			expect(hue(amber) - hue(ref), `${amber} hue ${hue(amber).toFixed(1)} vs ${hue(ref).toFixed(1)}`).to.be.at.least(15);
		});
	}

	it("keeps 3:1 against the light side pane #f2f2f2", function () {
		let amber = m![1];
		expect(contrast(amber, "#f2f2f2"), amber).to.be.at.least(3);
	});
});
