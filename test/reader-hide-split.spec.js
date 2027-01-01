/* global describe, it, before, after, afterEach, assert, Zotero, Components, PathUtils, IOUtils, wvT */

// "Hide Annotations in the Reader", then the PDF split in two: the new half showed them (review of 27 Dec 2026).

describe("Weavero — hidden annotations, the document split afterwards", function () {
    this.timeout(90000);
    let wv, att, reader;
    const ir = () => Components.utils.waiveXrays(reader._internalReader);
    const drawn = (v) => (v && v._annotations ? v._annotations.length : -1);
    const styled = (v) => !!(v && v._iframeWindow && v._iframeWindow.document.getElementById("wv-hide-annotations"));

    before(async function () {
        wv = wvT.plugin();
        wvT.method("_wvReaderApplyHideAnnotations");
        att = await wvT.createTestPDFItem("wv-hide-split");
        const a = /** @type {any} */ (new Zotero.Item("annotation"));
        a.libraryID = att.libraryID;
        a.parentID = att.id;
        a.annotationType = "highlight";
        a.annotationText = "WV-TEST";
        a.annotationColor = "#ffd400";
        a.annotationPageLabel = "1";
        a.annotationSortIndex = "00000|000001|00000";
        a.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[72, 700, 160, 712]] });
        await a.saveTx();
        reader = await wvT.openReaderTab(att.id);
        assert.isOk(await wvT.waitFor(() => ir()._primaryView && drawn(ir()._primaryView) === 1 && ir()._wvSplitTogglesWrapped, 30000, 50), "fixture: drawn");
    });
    // Whatever became of the case: one half, the annotations shown.
    afterEach(async function () {
        wv._wvReaderApplyHideAnnotations(reader, false);
        reader._internalReader.disableSplitView();
        await wvT.waitFor(() => !ir()._secondaryView, 5000, 20);
    });
    after(async function () {
        wvT.closeReaderTab(reader);
        await wvT.erase(att);
    });

    for (const way of ["toggleHorizontalSplit", "toggleVerticalSplit"]) {
        it(way + ": hidden in the new half too, and back in both when they are shown again", async function () {
            wv._wvReaderApplyHideAnnotations(reader, true);
            assert.strictEqual(drawn(ir()._primaryView), 0, "fixture: hidden");
            reader._internalReader[way](true);
            const second = await wvT.waitFor(() => ir()._secondaryView, 20000, 20);
            assert.isOk(second, "fixture: the new half");
            await second.initializedPromise;
            assert.isOk(await wvT.waitFor(() => drawn(second) === 0 && styled(second), 5000, 20), "hidden: " + drawn(second) + ", " + styled(second));
            await wvT.sleep(300); // fixed-wait: a drawing that must not come has nothing to wait for.
            assert.deepEqual([drawn(ir()._primaryView), drawn(second)], [0, 0]);
            wv._wvReaderApplyHideAnnotations(reader, false);
            assert.isOk(await wvT.waitFor(() => drawn(ir()._primaryView) === 1 && drawn(second) === 1, 5000, 20), "shown again: " + drawn(ir()._primaryView) + ", " + drawn(second));
            assert.isFalse(styled(second));
        });
    }
});

// The other new view the reader makes with the annotations: Reading Mode's text over a PDF. Turned on while they are hidden (91a4bedfe);
// hide-annotations-dom.spec.js has the other order, Reading Mode first. Read from the boxes on the page.
describe("Weavero — hidden annotations, Reading Mode turned on afterwards in a PDF", function () {
    this.timeout(180000);
    let wv, att, ann, reader;
    const LINES = ["Drops falling on soft solids spread, splash or bounce depending on the impact speed and the", "stiffness of the substrate. We study the first instants of the impact with high-speed imaging",
        "and compare the height of the rim with a balance of inertia and surface tension at the edge."];
    const ir = () => Components.utils.waiveXrays(reader._internalReader);
    const sdt = () => ir()._primarySDTView;
    const seen = () => {
        const v = sdt(), o = v && v._iframeDocument && v._iframeDocument.getElementById("annotation-overlay"), root = o && o.shadowRoot;
        return !!root && Array.from(root.querySelectorAll('[data-annotation-id="' + ann.key + '"]')).some((e) => e.getClientRects().length > 0);
    };
    const mode = async (on) => {
        await ir()._setReadingMode(true, on);
        assert.isOk(await wvT.waitFor(() => { const v = sdt(); return on ? !!(v && v._iframeDocument && v._iframeDocument.body && String(v._iframeDocument.body.textContent).includes("Drops falling")) : !v; }, 60000, 100), "fixture: Reading Mode " + (on ? "shows the text" : "off"));
    };
    function pdf() {
        const line = (font, x, y, size, t) => "BT /" + font + " " + size + " Tf " + x + " " + y + " Td (" + t + ") Tj ET\n";
        const page = line("F2", 72, 720, 14, "1. Introduction") + LINES.map((l, i) => line("F1", 72, 698 - 13 * i, 10, l)).join("");
        const o = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>",
            "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
            "<< /Length " + page.length + " >>\nstream\n" + page + "endstream"];
        let body = "%PDF-1.4\n", x = "xref\n0 " + (o.length + 1) + "\n0000000000 65535 f \n";
        o.forEach((s, i) => { x += String(body.length).padStart(10, "0") + " 00000 n \n"; body += (i + 1) + " 0 obj\n" + s + "\nendobj\n"; });
        return body + x + "trailer\n<< /Size " + (o.length + 1) + " /Root 1 0 R >>\nstartxref\n" + body.length + "\n%%EOF\n";
    }

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvReaderApplyHideAnnotations", "_wvReaderAnnotationsHidden"]) wvT.method(m);
        const path = PathUtils.join(PathUtils.tempDir, "wv-hide-rm-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, pdf());
        att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path) });
        await IOUtils.remove(path);
        ann = /** @type {any} */ (new Zotero.Item("annotation"));
        Object.assign(ann, { libraryID: att.libraryID, parentID: att.id, annotationType: "highlight", annotationText: "Drops falling on soft solids", annotationColor: "#ffd400", annotationPageLabel: "1",
            annotationSortIndex: "00000|000001|00000", annotationPosition: JSON.stringify({ pageIndex: 0, rects: [[72, 696, 196, 707]] }) });
        await ann.saveTx();
        reader = await wvT.openReaderTab(att.id);
        assert.isOk(await wvT.waitFor(() => { const v = ir()._primaryView; return v && v._annotations && v._annotations.length === 1 && ir()._wvSplitTogglesWrapped; }, 30000, 50), "fixture: the PDF and its highlight");
    });
    after(async function () {
        try { wv._wvReaderApplyHideAnnotations(reader, false); if (sdt()) await mode(false); } catch (e) {}
        wvT.closeReaderTab(reader);
        await wvT.sleep(300);   // fixed-wait: the reader leaves.
        await wvT.erase(att);
    });

    it("hidden in Reading Mode too, and there when they are shown again", async function () {
        await mode(true);
        assert.isOk(await wvT.waitFor(seen, 10000, 50), "fixture: Reading Mode shows the highlight when nothing is hidden");
        await mode(false);
        wv._wvReaderApplyHideAnnotations(reader, true);
        await mode(true);
        await wvT.waitFor(() => !seen(), 5000, 50);
        await wvT.sleep(700);   // fixed-wait: a drawing that must not come has nothing to wait for.
        assert.isFalse(seen(), "hidden before Reading Mode was turned on: not drawn in it");
        wv._wvReaderApplyHideAnnotations(reader, false);
        assert.isOk(await wvT.waitFor(seen, 5000, 50), "shown again");
    });
});
