// lib/people-tree.ts wvLtPlaceLabels -- the family tree's edge labels, none over another.
// Ported to 1.3.0-beta.3 from the dev line's a6c6a619 (its test/unit/people-suggest.unit.ts block,
// which beta.3 does not have). The drawn screen: test/people-page.spec.js.
import { expect } from "chai";
import { wvLtPlaceLabels } from "../../src/lib/people-tree";

// The family tree's edge labels (item M, 2026-12-02): placed by the sizes MEASURED on screen, where given.
// On Linux the system font is wider than the 5.9 px per character the placement assumed, and "PhD 1992 ·
// Postdoc 1993–1995" was drawn over "PhD 1985" (test/people-page.spec.js); with a larger font the line is
// taller than 15 px too.
describe("wvLtPlaceLabels: measured widths and line", () => {
    const long = "PhD 1992 · Postdoc 1993–1995";
    it("a measured width wider than the estimate moves the label it would run over", () => {
        // 28 characters x 5.9 = 165 px estimated: a label 170 px further is clear of it.
        const items = [{ x: 0, y: 50, text: long, dir: 1 as const }, { x: 170, y: 50, text: "PhD 1985", dir: 1 as const }];
        expect(wvLtPlaceLabels(items).map((p) => p.y), "estimated: side by side").to.deep.equal([50, 50]);
        // Drawn 190 px wide: the second label goes a line down.
        const w = [190, 50];
        expect(wvLtPlaceLabels(items.map((it, i) => Object.assign({ w: w[i] }, it))).map((p) => p.y), "measured").to.deep.equal([50, 65]);
    });
    it("a measured line: the step is the drawn line's, the boxes reach as far as the drawn text", () => {
        const two = [{ x: 0, y: 50, text: "PhD 1955", dir: 1 as const, w: 60 }, { x: 10, y: 50, text: "1948", dir: 1 as const, w: 30 }];
        // A 20-px font: 18 above the baseline, 5 below, one line = 24.
        expect(wvLtPlaceLabels(two, { top: 18, bottom: 5, line: 24 }).map((p) => p.y)).to.deep.equal([50, 74]);
        // A label 20 px under another, at that font, overlaps it (18 + 5 > 20): moved; at the estimate's 15-px box, not.
        const near = [{ x: 0, y: 50, text: "PhD 1955", dir: 1 as const, w: 60 }, { x: 0, y: 70, text: "1948", dir: 1 as const, w: 30 }];
        expect(wvLtPlaceLabels(near).map((p) => p.y), "the estimate").to.deep.equal([50, 70]);
        expect(wvLtPlaceLabels(near, { top: 18, bottom: 5, line: 24 }).map((p) => p.y), "measured").to.deep.equal([50, 94]);
    });
    it("no measure: the estimate as before (a 15-px line, 5.9 px per character)", () => {
        const at = wvLtPlaceLabels([{ x: 10, y: 50, text: "PhD 1955", dir: 1 }, { x: 12, y: 50, text: "1948", dir: 1 }, { x: 300, y: 50, text: "Postdoc 1930", dir: -1 }]);
        expect(at).to.deep.equal([{ x: 10, y: 50 }, { x: 10 + 2, y: 65 }, { x: 300, y: 50 }]);
    });
});
