// The star of a followed researcher (MJT 2026-12-22 12:47: "Maybe a larger star would be easier to see? Keep same
// size everywhere it is used"): one drawing for the 16 px it is shown at, filled or in outline.
import { expect } from "chai";
import { WV_STAR_PATH, WV_STAR_SIZE, wvStarGlyphEl } from "../../src/lib/star-glyph";

type Fake = { tag: string; attrs: Record<string, string>; kids: Fake[]; setAttribute(k: string, v: string): void; appendChild(c: Fake): void };
const doc = { createElementNS(_ns: string, tag: string): Fake {
    const el: Fake = { tag, attrs: {}, kids: [], setAttribute(k, v) { el.attrs[k] = v; }, appendChild(c) { el.kids.push(c); } };
    return el;
} };
/** The outline's corners, from its M / L / H / V commands. */
function corners(): number[][] {
    const out: number[][] = [];
    let x = 0, y = 0;
    for (const m of WV_STAR_PATH.matchAll(/([MLHV])([^MLHVZ]*)/g)) {
        const n = m[2].trim().split(/[\s,]+/).map(Number);
        if (m[1] === "H") x = n[0];
        else if (m[1] === "V") y = n[0];
        else [x, y] = n;
        out.push([x, y]);
    }
    return out;
}

describe("the star glyph (lib/star-glyph.ts)", () => {
    it("ten corners, mirrored about the box's middle, the arms' upper edge on a half pixel (a 1-px line on whole pixels)", () => {
        const c = corners();
        expect(c).to.have.length(10);
        for (const [x, y] of c) expect(c.some(([a, b]) => Math.abs(a - (WV_STAR_SIZE - x)) < 1e-6 && b === y), x + "," + y + " has its mirror").to.equal(true);
        const arms = c.filter(([, y]) => y === 6.5);
        expect(arms, "both arms and the two corners between them and the top").to.have.length(4);
    });

    it("fills its 16-px box as the icons beside it (14 px wide), and stays inside it, centred within 0.5 px", () => {
        const c = corners(), xs = c.map((p) => p[0]), ys = c.map((p) => p[1]);
        const l = Math.min(...xs) - 0.5, r = Math.max(...xs) + 0.5, t = Math.min(...ys) - 0.5, b = Math.max(...ys) + 0.5;
        expect(r - l).to.be.at.least(14);
        expect(b - t).to.be.at.least(14);
        for (const v of [l, t]) expect(v).to.be.at.least(0);
        for (const v of [r, b]) expect(v).to.be.at.most(16);
        expect(Math.abs((l + r) / 2 - 8)).to.be.at.most(0.01);
        expect(Math.abs((t + b) / 2 - 8)).to.be.at.most(0.5);
    });

    it("followed: filled; not followed: the outline alone; the same shape, in the text's colour, 16 x 16", () => {
        const [on, off] = [true, false].map((f) => wvStarGlyphEl(doc, f) as unknown as Fake);
        for (const s of [on, off]) {
            expect(s.tag).to.equal("svg");
            expect([s.attrs.viewBox, s.attrs.width, s.attrs.height, s.attrs["aria-hidden"]]).to.deep.equal(["0 0 16 16", "16", "16", "true"]);
            expect(s.kids).to.have.length(1);
            expect([s.kids[0].attrs.d, s.kids[0].attrs.stroke, s.kids[0].attrs["stroke-width"]]).to.deep.equal([WV_STAR_PATH, "currentColor", "1"]);
        }
        expect([on.kids[0].attrs.fill, off.kids[0].attrs.fill]).to.deep.equal(["currentColor", "none"]);
    });
});
