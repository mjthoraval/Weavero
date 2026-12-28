import { assert } from "chai";
import { wvOrderWhole, wvOrderMove } from "../../src/lib/order-keep";

describe("order-keep: a manual order edited with some rows hidden", () => {
    it("hidden keys keep their slots", () => {
        assert.deepEqual(wvOrderWhole(["D", "B", "A", "E", "C"], ["D", "A", "C"]), ["D", "B", "A", "E", "C"]);
    });
    it("the list's own order wins for the visible keys", () => {
        assert.deepEqual(wvOrderWhole(["A", "h", "B", "C"], ["C", "A", "B"]), ["C", "h", "A", "B"]);
    });
    it("a visible key the base does not know goes after the visible one before it, or first", () => {
        assert.deepEqual(wvOrderWhole(["A", "B"], ["A", "x", "y", "B"]), ["A", "x", "y", "B"]);
        assert.deepEqual(wvOrderWhole(["h", "A"], ["x", "A"]), ["x", "h", "A"]);
        assert.deepEqual(wvOrderWhole([], ["B", "A"]), ["B", "A"]);
    });
    it("no key twice", () => {
        assert.deepEqual(wvOrderWhole(["A", "B", "A"], ["B", "B"]), ["A", "B"]);
    });
    it("a move goes next to its target, and does nothing without both", () => {
        assert.deepEqual(wvOrderMove(["A", "B", "C"], "C", "A", true), ["C", "A", "B"]);
        assert.deepEqual(wvOrderMove(["A", "B", "C"], "A", "B", false), ["B", "A", "C"]);
        assert.deepEqual(wvOrderMove(["A", "B"], "A", "A", true), ["A", "B"]);
        assert.deepEqual(wvOrderMove(["A", "B"], "z", "A", true), ["A", "B"]);
        assert.deepEqual(wvOrderMove(["A", "B"], "A", "z", true), ["A", "B"]);
        assert.deepEqual(wvOrderMove(["A", "B", "C"], "A", "A", true), ["A", "B", "C"]);
        assert.deepEqual(wvOrderMove(["A", "B", "C"], "C", "C", false), ["A", "B", "C"]);
    });
});
