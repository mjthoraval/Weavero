// lib/closed-order.ts: which of two closed entries came last, Weavero's or Zotero's (Ctrl+Shift+T).
import { assert } from "chai";
import { wvClosedMark, wvClosedIsLast, wvClosedPop } from "../../src/lib/closed-order";

describe("closed-order: the last closed of the two lists", () => {
    it("an entry of Zotero's closed before ours is older, one closed after it newer", () => {
        const plugin = { _wvClosedSeq: 0 }, before = {}, after = {};
        wvClosedMark(plugin, [before]);
        const ours = { seq: plugin._wvClosedSeq = 1 };
        wvClosedMark(plugin, [after]);
        for (const added of [true, false]) {
            assert.isTrue(wvClosedIsLast(ours, before, added));
            assert.isFalse(wvClosedIsLast(ours, after, added));
        }
    });

    it("a mark stays as it was first given", () => {
        const e = {};
        wvClosedMark({ _wvClosedSeq: 0 }, [e]);
        wvClosedMark({ _wvClosedSeq: 5 }, [e]);
        assert.isTrue(wvClosedIsLast({ seq: 1 }, e, false));
    });

    it("without a mark: older where Zotero's are marked as they are added, else closed since", () => {
        assert.isTrue(wvClosedIsLast({ seq: 1 }, {}, true));
        assert.isFalse(wvClosedIsLast({ seq: 1 }, {}, false));
    });

    it("nothing on Zotero's list, or no place on ours: ours", () => {
        for (const added of [true, false]) {
            for (const none of [null, undefined]) assert.isTrue(wvClosedIsLast({ seq: 1 }, none, added));
            assert.isTrue(wvClosedIsLast({}, {}, added));
        }
        wvClosedMark({}, [null, undefined, 3]);
    });

    it("a reader window's closed tab: the last whose document is still there", () => {
        const list = [{ itemID: 1 }, { itemID: 2 }, { itemID: 3 }, {}], there = (id: number) => id < 3;
        assert.deepEqual(wvClosedPop(list, there), { itemID: 2 });
        assert.deepEqual(list, [{ itemID: 1 }]);
        assert.isNull(wvClosedPop(list, () => false));
        assert.deepEqual(list, []);
        assert.isNull(wvClosedPop(list, there));
    });
});
