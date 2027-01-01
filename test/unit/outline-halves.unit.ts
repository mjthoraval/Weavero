// A jump from one half of a split, and the outline's figures when the PDF changes (modules/outline-rows.ts, outline-objects.ts): faults
// of the review of 2026-12-29.
import { expect } from "chai";
import { outlineObjectsMethods } from "../../src/modules/outline-objects";
import { OutlineRowsMixin } from "../../src/modules/outline-rows";
import { readerPanelsMethods } from "../../src/modules/reader-panels";

describe("the outline's figures: halves, and another file", () => {
    it("Ctrl+click goes to the other half than the one it is asked from", () => {
        const ir = { _primaryView: {}, _secondaryView: {}, _primarySDTView: {}, _secondarySDTView: {} }, from: boolean[] = [];
        const me = { _wvOlvRmIr: () => ir, _wvHalf: () => ({ view: ir._primaryView, rm: false, second: false }), _wvCtrlNavigate: async (_r: unknown, first: boolean) => { from.push(first); } };
        for (const view of [undefined, ir._primaryView, ir._primarySDTView, ir._secondaryView, ir._secondarySDTView]) OutlineRowsMixin.prototype._wvOlvJump.call(me as unknown as OutlineRowsMixin, {} as never, { page: 1, rect: [0, 0, 1, 1] }, "beside", undefined, view);
        expect(from).to.deep.equal([true, true, true, false, false]);
    });
    it("a page deleted: the figures go until the new data is there, and no caption stays unfolded on another figure", async () => {
        const st = { loading: false, none: false, view: { isConnected: true }, objs: {}, stamp: "old", folds: { full: new Set(["figure2"]) } };
        let asked = 0, drawn = 0;
        const me = { _wvDestroyed: false, _wvReaderAtt: () => ({ att: { id: 1 } }), _wvOutlineSdtStamp: async () => "", _wvOutlineSdtRequest: (r: { _wvOutlineSdtPending?: boolean }) => { asked++; r._wvOutlineSdtPending = true; }, _wvOlvDraw: () => { drawn++; } };
        (outlineObjectsMethods as unknown as { _wvOlvLoad: { value: (reader: unknown, st: unknown) => void } })._wvOlvLoad.value.call(me, {}, st);
        for (let i = 0; i < 5; i++) await Promise.resolve();
        expect([st.objs, asked, drawn]).to.deep.equal([null, 1, 1]);
        expect([...st.folds.full]).to.deep.equal([]);
    });
    // The answer is there before the look that asked is over: looked at once more, never without end.
    for (const [what, closed, looks, none] of [["the tab closed meanwhile", true, 2, false], ["the tab open, a PDF Zotero cannot read", false, 2, true], ["the tab closed while the file is looked at", null, 1, false]] as const) it("asked and answered in one look: " + what, async () => {
        const st = { loading: false, none: false, view: { isConnected: true }, objs: null, stamp: "", folds: { full: new Set() } }, reader: { _wvOutlineSdtPending?: boolean } = {};
        let looked = 0, asked = 0;
        const me: Record<string, unknown> = {
            _wvDestroyed: false, _wvReaderAtt: () => ({ att: { id: 1 } }), _wvOlvDraw: () => {},
            _wvOutlineSdtStamp: async () => { if (++looked > 20) throw new Error("without end"); if (closed === null) st.view.isConnected = false; return ""; },
            // The answer comes right behind the question, as this look ends.
            _wvOutlineSdtRequest: () => { if (asked++) return; reader._wvOutlineSdtPending = true; Promise.resolve().then(() => { reader._wvOutlineSdtPending = false; if (closed) st.view.isConnected = false; }); },
        };
        const load = (outlineObjectsMethods as unknown as { _wvOlvLoad: { value: (reader: unknown, st: unknown) => void } })._wvOlvLoad.value;
        me._wvOlvLoad = load;
        load.call(me, reader, st);
        for (let i = 0; i < 200; i++) await Promise.resolve();
        expect([looked, st.none, st.loading]).to.deep.equal([looks, none, false]);
    });
    // The structure data came while the outline was looked at (review of 2026-12-30): three tiles went away and came back, or stayed away.
    type Method = { value: (...a: unknown[]) => void };
    const load = (outlineObjectsMethods as unknown as { _wvOlvLoad: Method })._wvOlvLoad.value, turns = async () => { for (let i = 0; i < 50; i++) await Promise.resolve(); };
    const look = () => ({ loading: false, none: false, view: { isConnected: true }, objs: null, stamp: "", folds: { full: new Set() } });
    it("a look begun before Zotero's answer and ended after it: not taken for a PDF that gives none, and looked at again", async () => {
        const st = look(), reader = { _wvOutlineSdtPending: true }, drawn: boolean[] = [];
        let looked = 0, read = 0;
        const me: Record<string, unknown> = {
            _wvDestroyed: false, _wvReaderAtt: () => ({ att: { id: 1 } }), _wvOlvDraw: () => { drawn.push(st.none); }, _wvOutlineSdtRequest: () => {},
            _wvOutlineSdtStamp: async () => { if (++looked > 1) return "new"; reader._wvOutlineSdtPending = false; return ""; },
            _wvDocKnown: () => { read++; return { objs: new Promise(() => {}), lay: new Promise(() => {}) }; }, _wvOlvLoad: load,
        };
        load.call(me, reader, st);
        await turns();
        expect({ drawn, none: st.none, looked, read }).to.deep.equal({ drawn: [], none: false, looked: 2, read: 1 });
    });
    it("a look while the answer is still being checked: the tiles wait; then the outline is told, once", async () => {
        const g = globalThis as unknown as { Zotero?: unknown }, had = g.Zotero;
        const st = look(), reader: Record<string, unknown> = { itemID: 1 }, drawn: boolean[] = [];
        let checked: (stamp: string) => void = () => {}, first = true, told = 0;
        const me: Record<string, unknown> = {
            _wvDestroyed: false, _wvReaderAtt: () => ({ att: { id: 1 } }), _wvOlvDraw: () => { drawn.push(st.none); }, _wvOutlineSdtRefresh: () => {}, _wvOlvLoad: load,
            _wvOutlineSdtRequest: (readerPanelsMethods as unknown as { _wvOutlineSdtRequest: Method })._wvOutlineSdtRequest.value, _wvOlvPack: () => { told++; },
            _wvOutlineSdtStamp: () => { if (!first) return Promise.resolve(""); first = false; return new Promise<string>((ok) => { checked = ok; }); },
        };
        g.Zotero = { debug: () => {}, logError: () => {}, SDT: { getPack: async () => ({ ok: true }) }, Weavero: { plugin: me },
            getMainWindow: () => ({ require: (what: string) => (what === "pako" ? {} : { openStructuredDocumentTextPack: () => {} }) }) };
        try {
            (me._wvOutlineSdtRequest as (r: unknown) => void)(reader);
            await turns();
            expect([first, told], "Zotero answered, its data being checked").to.deep.equal([false, 0]);
            load.call(me, reader, st);
            await turns();
            expect({ drawn, none: st.none, told }).to.deep.equal({ drawn: [], none: false, told: 0 });
            checked("new");
            await turns();
            expect([reader._wvOutlineSdtPending, reader._wvOutlineSdtAsked, told]).to.deep.equal([false, false, 1]);
        }
        finally { g.Zotero = had; }
    });
});
