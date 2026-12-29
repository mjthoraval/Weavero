// A jump from one half of a split, and the outline's figures when the PDF changes (modules/outline-rows.ts, outline-objects.ts): faults
// of the review of 2026-12-29.
import { expect } from "chai";
import { outlineObjectsMethods } from "../../src/modules/outline-objects";
import { OutlineRowsMixin } from "../../src/modules/outline-rows";

describe("the outline's figures: halves, and another file", () => {
    it("Ctrl+click goes to the other half than the one it is asked from", () => {
        const ir = { _primaryView: {}, _secondaryView: {}, _primarySDTView: {}, _secondarySDTView: {} }, from: boolean[] = [];
        const me = { _wvOlvRmIr: () => ir, _wvCtrlNavigate: async (_r: unknown, first: boolean) => { from.push(first); } };
        for (const view of [undefined, ir._primaryView, ir._primarySDTView, ir._secondaryView, ir._secondarySDTView]) OutlineRowsMixin.prototype._wvOlvJump.call(me as unknown as OutlineRowsMixin, {} as never, { page: 1, rect: [0, 0, 1, 1] }, "beside", undefined, view);
        expect(from).to.deep.equal([true, true, true, false, false]);
    });
    it("a page deleted: the figures go until the new data is there, and no caption stays unfolded on another figure", async () => {
        const st = { loading: false, view: { isConnected: true }, objs: {}, stamp: "old", folds: { full: new Set(["figure2"]) } };
        let asked = 0, drawn = 0;
        const me = { _wvDestroyed: false, _wvReaderAtt: () => ({ att: { id: 1 } }), _wvOutlineSdtStamp: async () => "", _wvOutlineSdtRequest: () => { asked++; }, _wvOlvDraw: () => { drawn++; } };
        (outlineObjectsMethods as unknown as { _wvOlvLoad: { value: (reader: unknown, st: unknown) => void } })._wvOlvLoad.value.call(me, {}, st);
        for (let i = 0; i < 5; i++) await Promise.resolve();
        expect([st.objs, asked, drawn]).to.deep.equal([null, 1, 1]);
        expect([...st.folds.full]).to.deep.equal([]);
    });
});
