import { assert } from "chai";
import { wvAcrossBack, wvAcrossLeft } from "../../src/lib/split-across";

/** A view 1,000 px across at most: what it is told, and how often its place is read or set. */
function view(x: number, y: number) {
    let at = x;
    const v = { touched: 0, scroll: { lastX: x, lastY: y }, container: { scrollTop: y, get scrollLeft() { v.touched++; return at; }, set scrollLeft(n: number) { v.touched++; at = Math.min(n, 1000); } } };
    return v;
}
const reader = (...v: unknown[]) => { const of = (o: unknown) => o && { _iframeWindow: { PDFViewerApplication: { pdfViewer: o } } }; return { _internalReader: { _primaryView: of(v[0]), _secondaryView: of(v[1]) } }; };

describe("lib/split-across -- a zoomed PDF's place across, in a side of a split", () => {
    it("put back in each view, once", () => {
        const a = view(300, 50), b = view(120, 9), r = reader(a, b), panel = {};
        wvAcrossLeft(panel, r);
        a.container.scrollLeft = 0; b.container.scrollLeft = 0; a.scroll.lastX = 0; b.scroll.lastX = 0;
        wvAcrossBack(panel, r);
        assert.deepEqual([a.container.scrollLeft, b.container.scrollLeft, a.scroll.lastX, b.scroll.lastX], [300, 120, 300, 120]);
        a.container.scrollLeft = 40;
        wvAcrossBack(panel, r);
        assert.strictEqual(a.container.scrollLeft, 40, "drawn again: the reader's own place since");
    });
    it("not moved across: the page is not even read", () => {
        const a = view(0, 50), r = reader(a), panel = {};
        wvAcrossLeft(panel, r); wvAcrossBack(panel, r);
        assert.strictEqual(a.touched, 0);
    });
    it("moved up or down meanwhile, or shown alone: left as it is", () => {
        const a = view(300, 50), r = reader(a), panel = {};
        wvAcrossLeft(panel, r); a.container.scrollLeft = 0; a.container.scrollTop = 700;
        wvAcrossBack(panel, r);
        assert.strictEqual(a.container.scrollLeft, 0, "a jump");
        a.container.scrollTop = 50; wvAcrossLeft(panel, r); wvAcrossBack(panel, null); wvAcrossBack(panel, r);
        assert.strictEqual(a.container.scrollLeft, 0, "shown alone");
    });
    it("no PDF, no reader: nothing", () => {
        const panel = {};
        for (const r of [null, undefined, {}, reader(), reader({})]) { wvAcrossLeft(panel, r); wvAcrossBack(panel, r); }
        wvAcrossBack(null, null);
    });
});
