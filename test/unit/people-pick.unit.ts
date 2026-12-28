// Show in Library's items for several selected publications (lib/people-pick.ts, popwin140 cut 2, issue #86):
// Zotero's selectItems shows one library, so the library holding the most of the rows wins (My Library on a tie),
// one copy per row.
import { expect } from "chai";
import { wvPpLibPick } from "../../src/lib/people-pick";

const LIB: Record<number, number> = { 1: 1, 2: 1, 3: 7, 4: 7, 5: 7, 6: 9 };
const libOf = (id: number): number | null => (id in LIB ? LIB[id] : null);

describe("wvPpLibPick: one library's items for the selected rows", function () {
    it("one copy per row, in My Library when every row has one there", function () {
        expect(wvPpLibPick([{ ids: [1, 3] }, { ids: [2] }], libOf, 1)).to.deep.equal([1, 2]);
    });
    it("the library holding the most rows wins over My Library", function () {
        expect(wvPpLibPick([{ ids: [3] }, { ids: [4] }, { ids: [1, 5] }], libOf, 1)).to.deep.equal([3, 4, 5]);
    });
    it("a tie: My Library", function () {
        expect(wvPpLibPick([{ ids: [1] }, { ids: [3] }], libOf, 1)).to.deep.equal([1]);
    });
    it("rows with no copy (OpenAlex's alone) and unknown items are skipped; none at all: nothing", function () {
        expect(wvPpLibPick([{ ids: null }, { ids: [99] }, { ids: [6] }], libOf, 1)).to.deep.equal([6]);
        expect(wvPpLibPick([{ ids: null }, { ids: [] }], libOf, 1)).to.deep.equal([]);
    });
    it("two copies in one library count once; unknown items are no library; the order of the rows does not decide", function () {
        expect(wvPpLibPick([{ ids: [1, 2] }], libOf, 1)).to.deep.equal([1]);
        expect(wvPpLibPick([{ ids: [6] }, { ids: [99] }, { ids: [98] }], libOf, 1)).to.deep.equal([6]);
        expect(wvPpLibPick([{ ids: [1] }, { ids: [3] }, { ids: [4] }], libOf, 1)).to.deep.equal([3, 4]);
        expect(wvPpLibPick([{ ids: [3] }, { ids: [1] }], libOf, 1)).to.deep.equal([1]);
    });
});
