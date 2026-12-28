import { assert } from "chai";
import { wvSplitFocusLate, WV_SPLIT_LATE_S } from "../../src/lib/split-focus";

describe("lib/split-focus -- a focus landing in a side by itself", () => {
    it("late: just left, nobody pressed anything", () => {
        assert.isTrue(wvSplitFocusLate("focusin", false, 100, 100));
        assert.isTrue(wvSplitFocusLate("focusin", false, 100, 100 + WV_SPLIT_LATE_S));
    });
    it("the user's own: a press, a key, however soon", () => {
        assert.isFalse(wvSplitFocusLate("mousedown", true, 100, 100));
        assert.isFalse(wvSplitFocusLate("mousedown", false, 100, 100));
        assert.isFalse(wvSplitFocusLate("focusin", true, 100, 100));
    });
    it("a side never selected, or left long ago", () => {
        assert.isFalse(wvSplitFocusLate("focusin", false, undefined, 100));
        assert.isFalse(wvSplitFocusLate("focusin", false, 100, 101 + WV_SPLIT_LATE_S));
    });
});
