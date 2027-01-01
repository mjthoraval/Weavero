// The papers a page remembers, in another reading of the libraries (src/lib/libover-same.ts).
import { expect } from "chai";
import { wvLoSame } from "../../src/lib/libover-same";

const was = { ids: [[1, 5], [2], [3, 4, 7]] };

describe("Library Overview: the same papers in another reading", () => {
    it("a paper whose first copy went, or that has a new first one, is told by the one it has now", () => {
        expect(wvLoSame(was, { ids: [[5], [2], [3, 4, 7]] }, [1, 2])).to.deep.equal([5, 2], "the first copy in the trash, or merged into the other");
        expect(wvLoSame(was, { ids: [[1, 5], [9, 2]] }, [2])).to.deep.equal([9], "a copy in My Library comes first");
        expect(wvLoSame(null, { ids: [[1, 5]] }, [5])).to.deep.equal([1], "taken along, without the reading it was chosen in");
        expect(wvLoSame(null, { ids: [[5], [8]] }, [1, 5])).to.include(5, "chosen in all libraries, then in the group that has the other copy: all its copies are given");
    });
    it("one that is gone keeps its own; two that became one are one; one that became two is the one it was told by", () => {
        expect(wvLoSame(was, { ids: [[2]] }, [1, 2])).to.deep.equal([1, 2]);
        expect(wvLoSame(was, { ids: [[1, 2, 5]] }, [1, 2])).to.deep.equal([1]);
        expect(wvLoSame(was, { ids: [[4, 7], [3]] }, [3])).to.deep.equal([3]);
        expect(wvLoSame(was, { ids: [[3], [4, 7]] }, [3])).to.deep.equal([3]);
        expect(wvLoSame(was, { ids: [[1]] }, [])).to.deep.equal([]);
    });
});
