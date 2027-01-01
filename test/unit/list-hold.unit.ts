// The items list's look held while another list loads (jumpone143, MJT 2026-12-25 19:28).
import { expect } from "chai";
import { LIST_HOLD_MAX_MS, LIST_HOLD_MS, WvHolds, wvHoldStays } from "../../src/lib/list-hold";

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
    it("the cap: past it the copy stays only while the panes under it are of two places, and not for ever", () => {
        const yes = () => true, no = () => false;
        const rows: [number, () => boolean, boolean][] = [
            [LIST_HOLD_MS - 1, no, true], [LIST_HOLD_MS, no, false], [LIST_HOLD_MS, yes, true],
            [LIST_HOLD_MAX_MS - 1, yes, true], [LIST_HOLD_MAX_MS, yes, false],
        ];
        for (const [ms, apart, stays] of rows) expect(wvHoldStays(ms, apart), ms + " ms").to.equal(stays);
    });
    it("the panes are looked at before the cap too: what is seen there counts after it", () => {
        let n = 0;
        wvHoldStays(0, () => { n++; return false; });
        expect(n).to.equal(1);
    });
    it("let go by a press, whoever holds it: the one that took it has nothing left to let go", () => {
        const H = new WvHolds<{ look: string }>();
        const a = H.take(list, () => ({ look: "old" }))!;
        expect(H.end(list)!.look).to.equal("old");
        expect([H.end(list), H.drop(list, a), H.has(list)]).to.deep.equal([null, null, false]);
    });
});
