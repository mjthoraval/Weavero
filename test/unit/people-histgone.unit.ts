// Node-tier unit tests for lib/people-tree.ts wvLtHistGone (pplrev141).
import { expect } from "chai";
import { wvLtHistGone, wvLtHistGo } from "../../src/lib/people-tree";

describe("lib/people-tree -- wvLtHistGone()", () => {
    const cases: Array<[string, string[], number, string | null, string[] | null, number]> = [
        ["a step before the focus", ["r:a", "r:x", "r:b"], 2, null, ["r:a", "r:b"], 1],
        ["the focus: the step before it", ["r:a", "r:x", "r:b"], 1, null, ["r:a", "r:b"], 0],
        ["the first and the focus: the next one", ["r:x", "r:b"], 0, null, ["r:b"], 0],
        ["between the same focus twice: one step", ["r:a", "r:x", "r:a"], 2, null, ["r:a"], 0],
        ["merged into another", ["r:a", "r:x", "a:9"], 1, "r:b", ["r:a", "r:b", "a:9"], 1],
        ["merged into the one beside it", ["r:a", "r:x", "a:9"], 2, "r:a", ["r:a", "a:9"], 1],
        ["nothing left", ["r:x"], 0, null, null, 0],
        ["not there", ["r:a", "a:9"], 1, null, ["r:a", "a:9"], 1],
    ];
    for (const [name, list, at, to, want, wantAt] of cases) {
        it(name, () => expect(wvLtHistGone({ list, at }, "r:x", to)).to.deep.equal(want ? { list: want, at: wantAt } : null));
    }
});

describe("lib/people-tree -- wvLtHistGo()", () => {
    it("the same focus again changes nothing, what is ahead is kept", () => {
        expect(wvLtHistGo({ list: ["r:a", "r:b"], at: 0 }, "r:a")).to.deep.equal({ list: ["r:a", "r:b"], at: 0 });
    });
});
