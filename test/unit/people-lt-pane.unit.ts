// The page's latest trainees (lib/people-tree.ts wvLtLastYear, wvLtLatest; ltpane140, MJT 2026-12-22 16:37).
import { assert } from "chai";
import { wvLtFitBoth } from "../../src/lib/people-tree-fit";
import { wvLtLastYear, wvLtLatest, wvLtDate, wvLtWhen } from "../../src/lib/people-tree";

describe("the latest trainees", () => {
    it("the last year of a link: its end, else its start; the latest of a person's kinds; none", () => {
        assert.strictEqual(wvLtLastYear({ type: "phd", years: "2006" }), 2006);
        assert.strictEqual(wvLtLastYear({ type: "postdoc", years: "2008–2010" }), 2010);
        assert.strictEqual(wvLtLastYear({ type: "postdoc", years: "2019–" }), 2019);
        assert.strictEqual(wvLtLastYear({ type: "phd", years: "2013-10-24" }), 2013);
        assert.strictEqual(wvLtLastYear({ type: "phd", years: "2006", also: [{ mentor: "a", trainee: "b", type: "postdoc", years: "2007–2009", src: "people" }] }), 2009);
        assert.strictEqual(wvLtLastYear({ type: "phd" }), -Infinity);
    });
    it("the latest three, the latest first; a year unknown comes after all; one alone is never left out", () => {
        const y = (n: number) => n;
        assert.deepEqual(wvLtLatest([2001, 2020, 2005, 2024, 2010], y, 3), { shown: [2024, 2020, 2010], left: 2 });
        assert.deepEqual(wvLtLatest([1, 2, 3, 4], y, 3), { shown: [4, 3, 2, 1], left: 0 });
        assert.deepEqual(wvLtLatest([-Infinity, 5, -Infinity, 6, -Infinity], y, 3), { shown: [6, 5, -Infinity], left: 2 });
        assert.deepEqual(wvLtLatest([] as number[], y, 3), { shown: [], left: 0 });
    });
});

describe("the person the tree has just left, beside the one it is on", () => {
    const a = { x: 500, y: 200, w: 200, h: 50 }, at = { scale: 1, tx: -200, ty: 0 };
    it("both in sight: nothing moves; one out of it: moved no more than needed; no room for the two: as it was", () => {
        assert.deepEqual(wvLtFitBoth(at, 800, 400, a, { x: 250, y: 100, w: 200, h: 50 }), at);
        assert.deepEqual(wvLtFitBoth(at, 800, 400, a, { x: 900, y: 100, w: 200, h: 50 }), { scale: 1, tx: -306, ty: 0 }, "800 - 6 - 1100");
        assert.deepEqual(wvLtFitBoth(at, 800, 400, a, { x: 50, y: 100, w: 200, h: 50 }), { scale: 1, tx: -44, ty: 0 }, "6 - 50");
        assert.deepEqual(wvLtFitBoth(at, 800, 400, a, { x: 1200, y: 100, w: 200, h: 50 }), at, "900 wide in 800");
        assert.deepEqual(wvLtFitBoth({ scale: 0.5, tx: 100, ty: 0 }, 800, 400, a, { x: 1200, y: 100, w: 200, h: 50 }), { scale: 0.5, tx: 94, ty: 0 }, "a smaller zoom has the room");
    });
});

describe("the dates of a link", () => {
    it("a date as fine as its source gives it; the tree's 00 and 0000 are no month, day or year", () => {
        assert.deepEqual(["2005", "2005-00-00", "2005-06", "2005-06-00", "2013-10-24", "0000-00-00", "in 2005"].map((s) => wvLtDate(s)),
            ["2005", "2005", "2005-06", "2005-06", "2013-10-24", "", ""]);
    });
    it("a range, one end, a single date: a PhD's is its end, a postdoc's is not known", () => {
        const w = (type: "phd" | "postdoc", years: string, end?: boolean) => { const x = wvLtWhen({ type, years, end }); return [x.kind, x.from, x.to]; };
        assert.deepEqual(w("postdoc", "1993–1995"), ["range", "1993", "1995"]);
        assert.deepEqual(w("postdoc", "1995–1995"), ["end", "", "1995"]);
        assert.deepEqual(w("postdoc", "1993–"), ["from", "1993", ""]);
        assert.deepEqual(w("postdoc", "–1995"), ["until", "", "1995"]);
        assert.deepEqual(w("phd", "–1995"), ["end", "", "1995"]);
        assert.deepEqual(w("phd", "1993"), ["end", "", "1993"]);
        assert.deepEqual(w("postdoc", "1993"), ["unknown", "1993", ""]);
        assert.deepEqual(w("postdoc", "1993", true), ["until", "", "1993"]);
    });
});
