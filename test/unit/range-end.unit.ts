// The words of a list or a range are those of several entries: which one the pointer means, asked at each of the places that ask it
// (lib/doc-mentions.ts wvDoMeant): the link in the page, a press there, the preview, Reading Mode. The five sentences of the review of
// 2026-12-29: "(2.3)" in "(2.1)-(2.3)" led to (2.2).
import { expect } from "chai";
import type { WvDocObject, WvDocObjects } from "../../src/lib/doc-objects";
import { wvOlvUnlinked } from "../../src/modules/outline-links";
import { wvOlvMentionAt } from "../../src/modules/outline-marks";
import { outlineReadingMethods } from "../../src/modules/outline-reading";
import { wvPfEquationAt } from "../../src/modules/preview-figure";

type Kind = "figure" | "equation";
/** A sentence: its entries in the document's order, each with where its words end; they all start at 100. The pointer, and the one it is on. */
const SAID: Array<[string, Kind, Array<[string, number]>, number, string]> = [
    ["Combining (2.1)\u2013(2.3)", "equation", [["2.1", 130], ["2.2", 170], ["2.3", 170]], 160, "2.3"],
    ["Figures 2\u20134", "figure", [["2", 130], ["3", 145], ["4", 145]], 142, "4"],
    ["Combining (3.2) and (2.1)", "equation", [["2.1", 190], ["3.2", 130]], 115, "3.2"],
    ["Figs. 4 and 2", "figure", [["2", 160], ["4", 125]], 122, "4"],
    ["Combining (2.1) and (3.2)", "equation", [["2.1", 130], ["3.2", 190]], 180, "3.2"],
    ["the start of (2.1)\u2013(2.3)", "equation", [["2.1", 130], ["2.2", 170], ["2.3", 170]], 115, "2.1"],
];
const make = (kind: Kind, list: Array<[string, number]>): WvDocObjects => {
    const os = list.map(([num, x2], i) => ({ kind, num, label: num, page: 1, rect: [60, 500 - 60 * i, 400, 520 - 60 * i], refs: [{ boxes: [[4, 100, 50, x2, 60]] }] }) as unknown as WvDocObject);
    return { figures: kind === "figure" ? os : [], tables: [], equations: kind === "equation" ? os : [] };
};
const all = (o: WvDocObjects) => [...o.figures, ...o.equations];
const size = (r: number[]) => (r[2] - r[0]) * (r[3] - r[1]);

describe("the end of a range, and each number of a list", () => {
    for (const [text, kind, list, x, want] of SAID) {
        it(text + ": " + want, () => {
            const objs = make(kind, list);
            // The reader takes the smallest link under the pointer, the first of equal ones (reader.js _getSelectableOverlay).
            const on = wvOlvUnlinked(objs, 4, []).filter((l) => l.rects.some((r) => x >= r[0] && x <= r[2])).sort((a, b) => size(a.rects[0]) - size(b.rects[0]));
            expect(on[0]?.o.num, "the link").to.equal(want);
            expect(wvOlvMentionAt(all(objs), 4, x, 55)?.o.num, "a press").to.equal(want);
            if (kind === "equation") expect(wvPfEquationAt(objs, 4, on[0].rects, 1)?.num, "the preview").to.equal(want);
            // Reading Mode: the letters of a run instead of places on a page.
            const was = (globalThis as { Components?: unknown }).Components;
            (globalThis as { Components?: unknown }).Components = { utils: { waiveXrays: (v: unknown) => v } };
            try {
                const run = { closest: (s: string) => (s === "[data-text-index]" ? run : null) };
                const hits = list.map(([num, x2]) => ({ o: { num }, n: 0, k: 0, size: x2 - 100, range: { getClientRects: () => [{ left: 100, right: x2, top: 50, bottom: 60 }], toString: () => "x".repeat(x2 - 100) } }));
                const hit = (outlineReadingMethods as unknown as { _wvOlvRmHit: { value: (st: unknown, e: unknown) => { o: { num: string } } | null } })._wvOlvRmHit.value.call({}, { hits: new Map([[run, hits]]) }, { target: run, originalTarget: run, clientX: x, clientY: 55 });
                expect(hit?.o.num, "Reading Mode").to.equal(want);
            }
            finally { (globalThis as { Components?: unknown }).Components = was; }
        });
    }
});
