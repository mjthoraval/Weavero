// The half of a split that the sidebar's jumps go to and whose place it shows (modules/reader-panels.ts _wvHalf): the one last used.
import { expect } from "chai";
import { OutlineRowsMixin } from "../../src/modules/outline-rows";
import { readerPanelsMethods } from "../../src/modules/reader-panels";

describe("a split: the half last used", () => {
    it("from the sidebar: the half last used moves, and with Ctrl the other one; a split closed again: the first", () => {
        const one = { _iframeWindow: {} }, two = { _iframeWindow: {} }, ir: Record<string, unknown> = { _primaryView: one, _secondaryView: two, _state: { primary: false } }, from: boolean[] = [];
        const panes = (readerPanelsMethods as unknown as Record<string, { value: (...a: unknown[]) => unknown }>), g = globalThis as unknown as { Components?: unknown }, had = g.Components;
        g.Components = { utils: { waiveXrays: (x: unknown) => x } };
        const me = { _wvOlvRmIr: () => ir, _wvOlvPdfView: () => one, _wvReaderPanes: panes._wvReaderPanes.value, _wvHalf() { return panes._wvHalf.value.call(this, { _internalReader: ir }); }, _wvCtrlNavigate: async (_r: unknown, first: boolean) => { from.push(first); } } as unknown as OutlineRowsMixin;
        const moves = () => (OutlineRowsMixin.prototype._wvOlvPdfFor.call(me, {} as never).view as unknown) === two ? "second" : "first";
        const beside = () => OutlineRowsMixin.prototype._wvOlvJump.call(me, {} as never, { page: 1, rect: [0, 0, 1, 1] }, "beside");
        const got = [moves()];
        beside();
        ir._state = { primary: true };
        got.push(moves());
        beside();
        ir._state = { primary: false };
        ir._secondaryView = null;
        got.push(moves());
        g.Components = had;
        expect([got, from]).to.deep.equal([["second", "first", "first"], [false, true]]);
    });
    // Second reader, 2026-12-31: Reading Mode on in the first half and still loading in the second, the half in use.
    it("Reading Mode still loading in the half in use: the page is that half's, and no jump goes to the other one's Reading Mode", () => {
        const g = globalThis as unknown as { Components?: unknown }, had = g.Components;
        const pdf = (page: number) => ({ _iframeWindow: { PDFViewerApplication: { pdfViewer: { currentPageNumber: page } } } });
        const block = { getBoundingClientRect: () => ({ top: 0, bottom: 10 }) }, range = { selectNodeContents: () => {} };
        const sdt = { _iframeWindow: { innerHeight: 100, document: { querySelectorAll: () => [block], createRange: () => range } }, toSelector: () => ({ pageIndex: 5 }) };
        const ir: Record<string, unknown> = { _primaryView: pdf(6), _secondaryView: pdf(9), _primarySDTView: sdt, _secondarySDTView: null };
        const me = Object.defineProperties({}, readerPanelsMethods as unknown as PropertyDescriptorMap) as Record<string, (r: unknown) => unknown>;
        const look = (state: unknown) => { ir._state = state; return [me._wvOutlineCurrentPageIndex({ _internalReader: ir }), me._wvOutlineRmView({ _internalReader: ir }) === sdt]; };
        g.Components = { utils: { waiveXrays: (x: unknown) => x } };
        try {
            expect({
                loading: look({ primary: false, primaryReadingModeEnabled: true, readingModeLoading: true }),
                enabledNotThere: look({ primary: false, primaryReadingModeEnabled: true, secondaryReadingModeEnabled: true }),
                firstInUse: look({ primary: true, primaryReadingModeEnabled: true, readingModeLoading: true }),
                // A row whose only place is in Reading Mode goes there from the other half.
                secondWithout: look({ primary: false, primaryReadingModeEnabled: true }),
            }).to.deep.equal({ loading: [8, false], enabledNotThere: [8, false], firstInUse: [5, true], secondWithout: [8, true] });
        }
        finally { g.Components = had; }
    });
});
