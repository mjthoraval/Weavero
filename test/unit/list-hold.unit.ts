// The items list's look held while another list loads (jumpone143, MJT 2026-12-25 19:28).
import { expect } from "chai";
import { WvHolds } from "../../src/lib/list-hold";

describe("lib/list-hold", () => {
    const list = {};
    it("the one that took it lets it go, once", () => {
        const H = new WvHolds<{ look: string }>();
        const a = H.take(list, () => ({ look: "old" }))!;
        expect(H.drop(list, a)).to.deep.equal({ look: "old" });
        expect(H.drop(list, a)).to.equal(null);
    });
    it("a second jump keeps the look the user still sees, and only it can let go", () => {
        const H = new WvHolds<{ look: string }>();
        const a = H.take(list, () => ({ look: "old" }))!;
        const b = H.take(list, () => ({ look: "half loaded" }))!;
        expect(b.what.look).to.equal("old");
        expect(H.drop(list, a)).to.equal(null);
        expect(H.drop(list, b)!.look).to.equal("old");
        expect(H.take(list, () => ({ look: "new" }))!.what.look).to.equal("new");
    });
    it("nothing to hold, and one list does not hold another", () => {
        const H = new WvHolds<{ look: string }>();
        expect(H.take(list, () => null)).to.equal(null);
        const a = H.take(list, () => ({ look: "a" }))!, other = {};
        expect(H.take(other, () => ({ look: "b" }))!.what.look).to.equal("b");
        expect(H.drop(list, a)!.look).to.equal("a");
    });
    it("says whether something is held", () => {
        const H = new WvHolds<{ look: string }>();
        expect(H.has(list)).to.equal(false);
        const a = H.take(list, () => ({ look: "old" }))!;
        expect(H.has(list)).to.equal(true);
        H.drop(list, a);
        expect(H.has(list)).to.equal(false);
    });
});
