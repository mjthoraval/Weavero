import { assert } from "chai";
import { wvHiddenUnselect } from "../../src/lib/hidden-unselect";

const reader = (...ids: string[]) => { const told: string[][] = []; return { told, _internalReader: { _state: { selectedAnnotationIDs: ids }, _updateState: (s: { selectedAnnotationIDs: string[] }) => { told.push(s.selectedAnnotationIDs); } } }; };

describe("lib/hidden-unselect -- what the filter hides leaves the reader's selection", () => {
    it("the hidden ones go, the others stay, in their order", () => {
        const r = reader("C", "A", "B");
        wvHiddenUnselect(r, ["A", "X"]);
        assert.deepEqual(r.told, [["C", "B"]]);
    });
    it("none of them selected, or nothing selected: the reader is told nothing", () => {
        for (const r of [reader("A"), reader()]) { wvHiddenUnselect(r, ["X"]); assert.deepEqual(r.told, []); }
    });
    it("a reader not ready, or none: nothing", () => {
        for (const r of [null, undefined, {}, { _internalReader: {} }]) wvHiddenUnselect(r, ["A"]);
    });
});
