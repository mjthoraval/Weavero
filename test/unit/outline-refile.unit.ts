import { assert } from "chai";
import { wvOlPlaced, wvOlRefileLevel } from "../../src/lib/outline-refile";

describe("outline-refile: the level of an entry whose place was edited", () => {
    it("back at its place: its own level, whatever is around", () => {
        assert.strictEqual(wvOlRefileLevel(0, 1, 0, true), 0);      // "5" after "4.2": it became "4.3"
        assert.strictEqual(wvOlRefileLevel(1, 2, 0, true), 1);
        assert.strictEqual(wvOlRefileLevel(0, null, null, true), 0);
        assert.strictEqual(wvOlRefileLevel(2, 0, 3, true), 2);      // an outline that skips levels stays as it is
    });
    it("moved: its own level where the outline allows it", () => {
        assert.strictEqual(wvOlRefileLevel(0, 1, 0, false), 0);     // a chapter after another one's sections
        assert.strictEqual(wvOlRefileLevel(1, 0, 0, false), 1);     // a section after a chapter without any
        assert.strictEqual(wvOlRefileLevel(1, 2, 1, false), 1);
        assert.strictEqual(wvOlRefileLevel(1, 1, null, false), 1);  // the last of all
    });
    it("at most one deeper than the entry above; first of all, the top level", () => {
        assert.strictEqual(wvOlRefileLevel(3, 0, 0, false), 1);
        assert.strictEqual(wvOlRefileLevel(2, null, 0, false), 0);
    });
    it("never above the entry below it, which keeps its parent", () => {
        assert.strictEqual(wvOlRefileLevel(0, 1, 1, false), 1);     // a chapter between two sections
        assert.strictEqual(wvOlRefileLevel(0, 0, 1, false), 1);     // between a chapter and its first section
        assert.strictEqual(wvOlRefileLevel(0, 0, 2, false), 2);     // the same, a level skipped
    });
});

describe("outline-refile: the place of an entry for the reading order", () => {
    it("a page alone: above, or below, all that is on it", () => {
        assert.deepEqual(wvOlPlaced({ pageIndex: 3, anchor: "top" }), { pageIndex: 3, rects: [[0, 100000, 0, 100000]] });
        assert.deepEqual(wvOlPlaced({ pageIndex: 3 }), { pageIndex: 3, rects: [[0, 100000, 0, 100000]] });
        assert.deepEqual(wvOlPlaced({ pageIndex: 0, rects: [], anchor: "bottom" }), { pageIndex: 0, rects: [[0, 0, 0, 0]] });
    });
    it("a place on the page, a web page's selector, none: as they are", () => {
        const spot = { pageIndex: 3, rects: [[1, 2, 3, 4]], anchor: "bottom" }, css = { type: "CssSelector", value: "#a", anchor: "point" };
        assert.strictEqual(wvOlPlaced(spot), spot);
        assert.strictEqual(wvOlPlaced(css), css);
        assert.isNull(wvOlPlaced(null));
    });
});
