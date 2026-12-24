/* global describe, it, before, after, assert, Zotero, Components, wvT */

// Weavero's link badge stayed at its unrotated spot when the reader view was rotated (Shift+R), on blank page away
// from its highlight (G-20261222-1, GUI campaign S09, Zotero 11.0-beta.14). Checked against pdf.js itself: the
// badge's top-left is where the page's own viewport puts the annotation's start, at each of the four rotations.
// Red before the fix: the 90, 180 and 270 degree steps.
describe("Weavero — a link badge follows its highlight in a rotated view (G-20261222-1)", function () {
    this.timeout(120000);
    let pdf = null, reader = null, ann = null, app = null, idoc = null;
    const RECT = [30, 140, 90, 152];

    before(async function () {
        if (!wvT.plugin()) wvT.absent("plugin");
        pdf = await wvT.createTestPDFItem("wv-badge-rotation");
        ann = new Zotero.Item("annotation");
        ann.libraryID = pdf.libraryID;
        ann.parentID = pdf.id;
        ann.annotationType = "highlight";
        ann.annotationText = "word";
        ann.annotationComment = "https://example.com/x";
        ann.annotationColor = "#ffd400";
        ann.annotationSortIndex = "00000|000000|00000";
        ann.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [RECT] });
        await ann.saveTx();
        reader = await wvT.openReaderTab(pdf.id);
        const pv = await wvT.waitFor(() => reader._internalReader && reader._internalReader._primaryView && reader._internalReader._primaryView._iframeWindow, 20000, 100);
        assert.isOk(pv, "the PDF view");
        idoc = pv.document;
        app = await wvT.waitFor(() => { const a = Components.utils.waiveXrays(pv).PDFViewerApplication; return a && a.pdfViewer && a.pdfViewer._pages && a.pdfViewer._pages[0] && a.pdfViewer._pages[0].pdfPage ? a : null; }, 20000, 100);
        assert.isOk(app, "pdf.js");
    });

    after(async function () {
        try { if (reader) await wvT.closeReaderTab(reader); } catch (e) {}
        await wvT.erase(pdf);
    });

    const badge = () => idoc.querySelector('.wv-marker-badge[data-wv-for="' + ann.key + '"]');
    /** The badge's top-left less pdf.js's own place of the annotation's start, in unscaled page points. */
    const off = () => {
        const b = badge();
        if (!b) return null;
        const pg = app.pdfViewer._pages[0], s = pg.viewport.scale;
        const pr = pg.div.getBoundingClientRect(), br = b.getBoundingClientRect();
        const v = pg.viewport.convertToViewportPoint(RECT[0], RECT[3]);
        return [(br.left - pr.left - pg.div.clientLeft - v[0]) / s, (br.top - pr.top - pg.div.clientTop - v[1]) / s];
    };

    it("at 0, 90, 180, 270 and 0 degrees the badge is at the highlight's start", async function () {
        assert.isOk(await wvT.waitFor(badge, 20000, 100), "the badge is drawn");
        for (const rot of [0, 90, 180, 270, 0]) {
            app.pdfViewer.pagesRotation = rot;
            // Within 12 points: the badge's own offsets (1.25 and 5) and half its size.
            const near = () => { const o = off(); return !!o && Math.abs(o[0]) < 12 && Math.abs(o[1]) < 12; };
            await wvT.waitFor(near, 5000, 100);
            const o = off();
            assert.strictEqual(app.pdfViewer._pages[0].viewport.rotation, rot, "fixture: turned");
            assert.isTrue(near(), rot + " degrees: the badge is off by " + (o ? o.map((x) => Math.round(x)).join(", ") : "nothing drawn") + " points");
        }
    });
});
