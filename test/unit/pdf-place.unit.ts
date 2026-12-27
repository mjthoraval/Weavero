import { expect } from "chai";
import { wvPdfNotePlace } from "../../src/lib/pdf-place";

describe("pdf-place: pdf.js told where a hidden PDF view is", () => {
    const viewOf = (hidden: boolean) => { const v = { n: 0, update() { this.n++; } }; return { v, view: { _iframeWindow: { document: { hidden }, PDFViewerApplication: { pdfViewer: v } } } }; };
    it("hidden: noted at once, and again once the navigation has ended, well or not", async () => {
        const a = viewOf(true);
        expect(wvPdfNotePlace(a.view)).to.equal(true);
        expect(a.v.n).to.equal(1);
        for (const end of [Promise.resolve(), Promise.reject(new Error("closed"))]) {
            const b = viewOf(true);
            wvPdfNotePlace(b.view, end);
            await new Promise((r) => { setTimeout(r, 0); });
            expect(b.v.n).to.equal(2);
        }
    });
    it("shown, or no PDF view, or not there yet: left alone", () => {
        const a = viewOf(false);
        expect(wvPdfNotePlace(a.view, Promise.resolve())).to.equal(false);
        expect(a.v.n).to.equal(0);
        const document = { hidden: true };
        for (const v of [null, undefined, {}, { _iframeWindow: { document } }, { _iframeWindow: { document, PDFViewerApplication: {} } }, { _iframeWindow: { document, PDFViewerApplication: { pdfViewer: {} } } }]) expect(wvPdfNotePlace(v)).to.equal(false);
    });
});
