// Node-tier unit tests for src/lib/ref-mark-lanes.ts: the lane geometry of the reference
// circles (column-aware lane, MJT 2026-11-29, "The circles are crowded"; moved out of
// refs.ts by the "Yes to all" tidy-up of the same day, work/TODO.md). Every expected value
// is what refsMarkLanes in refs.ts gave at 1.4.0-dev.24 (58e7ffd2f), the function run as it
// was before the move; the arithmetic beside each is the rule that gives it. The cases:
// refs.spec.js "B2: lanes" (made-up pages with the JASA page's geometry), Franz 1959 p.1080
// (J. Acoust. Soc. Am. 31; the 8.0-point gutter, 260.1 to 268.1, that the refslane probe
// measured), the refslane report's 8.16-point gutter with a badge (3.97 points), and the
// rule's edges.
import { expect } from "chai";
import { wvRefMarkLanes, WvRefTextItem } from "../../src/lib/ref-mark-lanes";

type Mark = { box0: number[]; y: number; badge?: boolean };
const EPS = 1e-9;

function expectLanes(got: Array<{ x: number; s: number }>, want: Array<[number, number]>) {
    expect(got).to.have.length(want.length);
    got.forEach((p, i) => {
        expect(p.x, "x of mark " + i).to.be.closeTo(want[i][0], EPS);
        expect(p.s, "size of mark " + i).to.be.closeTo(want[i][1], EPS);
    });
}

// refs.spec.js "B2: lanes": left column text from 30 (continuation lines) or 38 (a first
// line after its number) to 259; right column from 268 (continuation) or 276: a 9-point gutter.
const L1: Mark = { box0: [0, 38, 100, 250, 108], y: 104.6 };      // one line, after its number
const L2: Mark = { box0: [0, 30, 86, 251, 98], y: 94.6 };         // a box over two lines
const L3: Mark = { box0: [0, 42, 78, 200, 84], y: 80.6 };         // a box after a superscript
const R1: Mark = { box0: [0, 276, 100, 500, 108], y: 104.6 };
const R2: Mark = { box0: [0, 268, 86, 500, 98], y: 94.6 };
const SPEC_TEXT: WvRefTextItem[] = [
    [38, 102, 8, 250], [30, 92, 8, 259], [30, 84, 8, 251], [42, 78, 8, 200],
    [276, 102, 8, 500], [268, 92, 8, 500], [268, 84, 8, 480],
    // A label hanging 6 points left of the right column: not the left column's text.
    [262, 92, 6, 266],
];

// Franz 1959 p.1080: two columns of 8-point footnotes, an 8.25-point pitch; the left
// column's lines end at 260.1 at most, the right column's text starts at 268.1. Three
// entries per column, each a first line indented after its number and two continuation
// lines; the right column's middle entry has a library badge.
function franz(): { marks: Mark[]; text: WvRefTextItem[] } {
    const text: WvRefTextItem[] = [];
    const marks: Mark[] = [];
    for (let k = 0; k < 3; k++) {
        const base = 700 - 3 * 8.25 * k;
        text.push([60, base, 8, 260.1], [52, base - 8.25, 8, 258.7], [52, base - 16.5, 8, 241.3]);
        text.push([276.3, base, 8, 470], [268.1, base - 8.25, 8, 470], [268.1, base - 16.5, 8, 402.2]);
        marks.push({ box0: [0, 60, base - 18, 260.1, base + 8], y: base + 2.64 });
        marks.push({ box0: [0, 268.1, base - 18, 470, base + 8], y: base + 2.64, badge: k === 1 });
    }
    return { marks, text };
}

// One right-column mark beside a left column whose lines end at `end`.
const RN: Mark = { box0: [0, 268, 495, 470, 508], y: 502.64 };
const beside = (end: number): WvRefTextItem[] => [[52, 500, 8, end], [268, 500, 8, 470]];

describe("lib/ref-mark-lanes -- the reference circles' lanes (wvRefMarkLanes)", () => {
    describe("refs.spec.js B2's two-column page (a 9-point gutter)", () => {
        it("one x per printed column; the right column centred in its gutter, full size without a badge", () => {
            // Left: 30 - 8 = 22 (the page's margin is no gutter). Right: (259 + 268) / 2.
            expectLanes(wvRefMarkLanes([L1, L2, L3, R1, R2], SPEC_TEXT), [[22, 6], [22, 6], [22, 6], [263.5, 6], [263.5, 6]]);
        });
        it("a badge in the right column makes that whole column smaller, the left column keeps 6", () => {
            const s = (9 / 2 - 0.5) / 0.9;   // 4.444: the dot's half and the badge's 0.9 reach, 0.5 clear
            expectLanes(wvRefMarkLanes([L1, L2, L3, { ...R1, badge: true }, R2], SPEC_TEXT), [[22, 6], [22, 6], [22, 6], [263.5, s], [263.5, s]]);
        });
        it("without the page's text: columns from the boxes alone, 8 points left of each", () => {
            expectLanes(wvRefMarkLanes([L1, L2, L3, R1, R2]), [[22, 6], [22, 6], [22, 6], [260, 6], [260, 6]]);
        });
        it("a part starting mid-line (ref-list.ts boxesFrom) stays in its column", () => {
            const got = wvRefMarkLanes([{ box0: [0, 50, 100, 500, 108], y: 104.6 }, { box0: [0, 300, 92, 500, 98], y: 94.6 }]);
            expectLanes(got, [[42, 6], [42, 6]]);
        });
        it("two parts sharing one box: the second one dot and a fifth to the left, the next entry back in the column", () => {
            const B = [0, 30, 100, 250, 108];
            const got = wvRefMarkLanes([{ box0: B, y: 104.6 }, { box0: B, y: 104.6 }, { box0: [0, 30, 90, 250, 98], y: 94.6 }]);
            expectLanes(got, [[22, 6], [22 - 1.2 * 6, 6], [22, 6]]);
        });
        it("three marks on one spot fan out to the left, each 1.2 dots further", () => {
            const B = [0, 30, 100, 250, 108];
            const got = wvRefMarkLanes([{ box0: B, y: 104.6 }, { box0: B, y: 104.6 }, { box0: B, y: 104.4 }], null);
            expectLanes(got, [[22, 6], [22 - 1.2 * 6, 6], [22 - 2 * 1.2 * 6, 6]]);
        });
    });

    describe("Franz 1959 p.1080 (the 8.0-point gutter, 260.1 to 268.1)", () => {
        it("the right column's dots in the gutter's middle, the whole column fitted to its one badge", () => {
            const { marks, text } = franz();
            const s = (8 / 2 - 0.5) / 0.9;   // 3.889
            const mid = (260.1 + 268.1) / 2; // 264.1
            expectLanes(wvRefMarkLanes(marks, text), [[52, 6], [mid, s], [52, 6], [mid, s], [52, 6], [mid, s]]);
        });
        it("without a badge a 6-point dot fits the 8-point gutter", () => {
            const { marks, text } = franz();
            const plain = marks.map((m) => ({ box0: m.box0, y: m.y }));
            expectLanes(wvRefMarkLanes(plain, text), [[52, 6], [264.1, 6], [52, 6], [264.1, 6], [52, 6], [264.1, 6]]);
        });
    });

    describe("the rule's edges", () => {
        it("an 8.16-point gutter with a badge: 3.978 points (the refslane report's 3.97, 66 %)", () => {
            const text: WvRefTextItem[] = [[52, 500, 8, 260.0], [268.16, 500, 8, 470]];
            const got = wvRefMarkLanes([{ box0: [0, 268.16, 495, 470, 508], y: 502.64, badge: true }, { box0: [0, 52, 495, 260, 508], y: 502.64 }], text);
            expectLanes(got, [[260 + 8.16 / 2, (8.16 / 2 - 0.5) / 0.9], [44, 6]]);
        });
        it("a 2-point gutter: the marks stop at 3 points", () => {
            expectLanes(wvRefMarkLanes([{ ...RN, badge: true }], beside(266)), [[267, 3]]);
        });
        it("a gutter of 12 points or more is left alone: 8 points left of the column", () => {
            expectLanes(wvRefMarkLanes([RN], beside(256)), [[260, 6]]);
        });
        it("text items without a right end, or of size 0, find no gutter", () => {
            const blind: WvRefTextItem[] = [[52, 500, 8], [52, 500, 0, 263], [268, 500, 8, 470]];
            expectLanes(wvRefMarkLanes([RN], blind), [[260, 6]]);
        });
        it("a box written right to left (x2 before x1) takes its smaller x", () => {
            expectLanes(wvRefMarkLanes([{ box0: [0, 250, 100, 38, 108], y: 104.6 }], null), [[30, 6]]);
        });
        it("no marks, no lanes", () => {
            expect(wvRefMarkLanes([], SPEC_TEXT)).to.deep.equal([]);
        });
    });
});
