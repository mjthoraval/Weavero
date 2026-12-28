// src/modules/people-map-legend.ts: what a line of the family is, seen from the center, from several seeds, or from nobody.
import { expect } from "chai";
import { wvPmLineKind } from "../../src/modules/people-map-legend";

describe("modules/people-map-legend -- before, after, or neither", () => {
    // 1 mentored 0; 0 mentored the center (-1); the center mentored 2, who mentored 3; 0 mentored 4 too.
    const lines = [{ from: 1, to: 0 }, { from: 0, to: -1 }, { from: -1, to: 2 }, { from: 2, to: 3 }, { from: 0, to: 4 }], kinds = (from: number[], of = lines) => of.map((l) => wvPmLineKind({ lines } as never, from, l));
    it("from the center: the mentors and theirs before it, the students and theirs after it; another student of a mentor, neither", () => {
        expect(kinds([-1])).to.deep.equal(["references", "references", "citing", "citing", "kin"]);
    });
    it("from two seeds: between them, neither", () => {
        expect(kinds([0, 2], [{ from: 0, to: 2 }])).to.deep.equal(["kin"]);
        expect(kinds([0, 2])).to.deep.equal(["references", "citing", "references", "citing", "citing"]);
    });
    it("in a whole library nobody is looked from", () => {
        expect(kinds([])).to.deep.equal(["kin", "kin", "kin", "kin", "kin"]);
    });
});
