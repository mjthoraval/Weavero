// Node-tier tests for src/lib/number-field.ts -- what a number field of Settings holds when it is left.
import { expect } from "chai";
import { wvNumberTyped } from "../../src/lib/number-field";

describe("lib/number-field -- the number typed in a field of Settings", () => {
    it("an empty field, or one without a number, is no answer: never the smallest number", () => {
        for (const t of ["", " ", "abc", "-", "NaN"]) expect(wvNumberTyped(t, 1, 60), JSON.stringify(t)).to.equal(null);
    });
    it("a number out of range is brought to the nearest end", () => {
        expect(["0", "-3", "61", "9999"].map((t) => wvNumberTyped(t, 1, 60))).to.deep.equal([1, 1, 60, 60]);
        expect(wvNumberTyped("1", 2, 10)).to.equal(2);
    });
    it("a number in the range stays, a fraction loses what follows the point", () => {
        expect(["1", "7", "60", " 12 ", "3.9", "1e1"].map((t) => wvNumberTyped(t, 1, 60))).to.deep.equal([1, 7, 60, 12, 3, 10]);
    });
});
