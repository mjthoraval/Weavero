/* global describe, it, before, after, assert, Zotero, Components, PathUtils, IOUtils, wvT */

// linkentry144 (MJT 2026-12-26, "After I click here, it does not highlight the reference in the target
// page"): a click on the PDF's own link on an author-year citation goes to its entry and marks it. The
// citation is set as Elsevier's PDFs do, the accent before its letter, and its link gives a height and no
// column (/FitH) on a two-column list: the link's text names the entry. A PDF of its own, one link on it;
// the numbered list, and the clicks that stay Zotero's: test/refs-cards.spec.js.

describe("Weavero — references: a click on an author-year citation's own PDF link marks its entry", function () {
    this.timeout(120000);
    const Cu = Components.utils;
    const LINK = [169, 697, 271, 709];
    const L = { text: "Alder, B., & Birch, C. (2011). Trees by the water. Test Res. 7, 12.", rects: [[1, 72, 500, 300, 529]] };
    const R = { text: "Oz\u0308 velt, H., Bakel, A., & Corvin, D. (2013). Drops and words. Test Res. 9, 1.", rects: [[1, 320, 512, 560, 528], [1, 332, 498, 500, 510]] };
    let wv, reader, pv, att;

    function pdf() {
        // \250: WinAnsi's spacing dieresis, which the reader's characters give apart from its letter.
        const p1 = "BT /F1 10 Tf 72 700 Td (Words were heard by) Tj ET\nBT /F1 10 Tf 170 700 Td (\\250Ozvelt et al. \\(2013\\)) Tj ET\nBT /F1 10 Tf 275 700 Td (too.) Tj ET\n";
        const p2 = "BT /F1 10 Tf 72 700 Td (The list's page.) Tj ET\n";
        const page = (c, a) => "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents " + c + " 0 R" + a + " >>";
        const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>",
            page(6, " /Annots [8 0 R]"), page(7, ""), "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
            "<< /Length " + p1.length + " >>\nstream\n" + p1 + "endstream", "<< /Length " + p2.length + " >>\nstream\n" + p2 + "endstream",
            "<< /Type /Annot /Subtype /Link /Rect [" + LINK.join(" ") + "] /Border [0 0 0] /Dest [4 0 R /FitH 530] >>"];
        let body = "%PDF-1.4\n";
        const offs = [];
        objs.forEach((o, i) => { offs.push(body.length); body += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
        const at = body.length;
        return body + "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n" + offs.map(o => String(o).padStart(10, "0") + " 00000 n \n").join("")
            + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + at + "\n%%EOF\n";
    }
    const link = () => Array.from(pv._pdfPages[0].overlays || []).find(o => o.type === "internal-link") || null;

    /** What the click goes through, in order, for the failure message: which step the mark was lost at. */
    const T = [], undo = [];
    let t0 = 0;
    const mark = (w) => { T.push(Math.round(performance.now() - t0) + " " + w); };
    const watch = (o, k, say) => {
        const own = Object.prototype.hasOwnProperty.call(o, k), orig = o[k];
        if (typeof orig !== "function") { mark("no " + k); return; }
        o[k] = function () {
            let r;
            try { r = orig.apply(this, arguments); }
            catch (e) { mark(k + " THROWS " + e); throw e; }
            try { mark(k + " " + say(r, arguments)); } catch (e) { mark(k + " (" + e + ")"); }
            return r;
        };
        undo.push(() => { if (own) o[k] = orig; else delete o[k]; });
    };
    /** Weavero's own click listener is on the view's window. */
    const layer = () => { const L = wvT.lib(); return typeof L.wvListenKeys === "function" ? L.wvListenKeys(pv._iframeWindow).some((k) => k.key === "citeClick:pointerup") : "?"; };
    const from = () => String(new Error().stack).split("\n").slice(2, 6).map((l) => l.replace(/@.*[/:](\w[\w.-]*:\d+):\d+$/, "@$1")).join(" < ");

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        const path = PathUtils.join(PathUtils.tempDir, "wv-linkentry-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, pdf());
        att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path) });
        try { await IOUtils.remove(path); } catch (e) {}
        reader = await wvT.openReaderTab(att.id);
        const ir = Cu.waiveXrays(reader._internalReader);
        pv = await wvT.waitFor(() => {
            try {
                const v = ir._primaryView;
                return v && v._iframeWindow.PDFViewerApplication.pdfViewer.pagesCount === 2 && v._pdfPages[0] && v._wvWraps && v._wvWraps._onSetOverlayPopup ? v : null;
            } catch (e) { return null; }
        }, 30000);
        assert.ok(pv, "the PDF view is up and wired");
        assert.ok(await wvT.waitFor(link, 20000, 100), "the PDF's link");
    });

    after(async function () {
        while (undo.length) { try { undo.pop()(); } catch (e) {} }
        try { if (wv._wvRefsEntriesNow) wv._wvRefsEntriesNow.delete(att.id); } catch (e) {}
        try { wvT.closeReaderTab(reader); } catch (e) {}
        await wvT.sleep(300);   // fixed-wait: the reader's own closing writes
        await wvT.erase(att);
    });

    it("the entry the link's text names, in the other column than the nearest by height; nothing of Zotero's", async function () {
        const W = Cu.waiveXrays(pv), iw = pv._iframeWindow, idoc = iw.document, app = iw.PDFViewerApplication;
        const o = link();
        assert.equal(Number(o.destinationPosition.rects[0][0]), 0, "fixture: no column in the link's destination");
        const cr = Array.from(pv.getClientRect(Cu.cloneInto(LINK, iw), 0)).map(Number);
        const x = (cr[0] + cr[2]) / 2, y = (cr[1] + cr[3]) / 2;
        const el = idoc.elementFromPoint(x, y) || idoc.body;
        // The paper's list as refs.ts keeps it, set right before the press: the reader's own read may replace it.
        if (!wv._wvRefsEntriesNow) wv._wvRefsEntriesNow = new Map();
        wv._wvRefsEntriesNow.set(att.id, [L, R]);
        W._highlightedPosition = null;
        t0 = performance.now(); T.length = 0;
        const box = idoc.getElementById("viewerContainer");
        watch(wv, "_wvRefsCiteClick", (r) => r + " (why: " + (wv._wvRefsCiteClickWhy || "-") + ")");
        watch(wv, "_wvRefsShowEntry", (r) => String(r));
        watch(wv, "_wvReaderLand", () => "asked");
        watch(wv, "_wvOutlineScrollToRect", (r) => r + ", top " + Math.round(box.scrollTop));
        watch(wv, "_wvRefsEntryMarkDraw", () => "marks " + idoc.querySelectorAll(".wv-refs-entryhl").length);
        watch(wv, "_wvRefsEntryMarkClear", () => "by " + from());
        mark("entries " + wv._wvRefsEntriesNow.get(att.id).length + ", press at " + Math.round(x) + "," + Math.round(y) + " on " + (el.className || el.localName)
            + ", pages " + app.pdfViewer._pages.map((q) => q.renderingState).join("/") + ", still the view " + (Cu.waiveXrays(reader._internalReader)._primaryView === pv) + ", heard " + layer());
        // A mouse's press reaches the view as `mousedown`, its release as `pointerup` (pdf-view.js).
        el.dispatchEvent(new iw.MouseEvent("mousedown", Cu.cloneInto({ clientX: x, clientY: y, bubbles: true, cancelable: true, button: 0, buttons: 1 }, iw)));
        el.dispatchEvent(new iw.PointerEvent("pointerup", Cu.cloneInto({ clientX: x, clientY: y, bubbles: true, cancelable: true, button: 0, buttons: 0, pointerType: "mouse", isPrimary: true, pointerId: 1 }, iw)));
        mark("clicked, pressed on " + (W.pointerDownPosition ? "a page" : "nothing"));
        const drawn = await wvT.waitFor(() => idoc.querySelector(".pdfViewer > .wv-refs-entryhl"), 5000, 50);
        assert.ok(drawn, "Weavero's entry mark (refused: " + (wv._wvRefsCiteClickWhy || "no") + "; Zotero's mark " + !!W._highlightedPosition + ", top " + Math.round(box.scrollTop) + "): " + T.join(" | "));
        assert.notOk(W._highlightedPosition, "no mark of Zotero's");
        const boxes = Array.from(drawn.querySelectorAll(".wv-refs-entryhl-box"));
        assert.equal(boxes.length, R.rects.length, "a box per box of the entry");
        const page = Cu.waiveXrays(app.pdfViewer)._pages[1], pr = page.div.getBoundingClientRect();
        R.rects.forEach((r, i) => {
            const a = page.viewport.convertToViewportPoint(r[1], r[2]), b = page.viewport.convertToViewportPoint(r[3], r[4]);
            const cx = pr.left + (a[0] + b[0]) / 2, cy = pr.top + (a[1] + b[1]) / 2, q = boxes[i].getBoundingClientRect();
            assert.isTrue(q.left < cx && cx < q.right && q.top < cy && cy < q.bottom, "box " + i + " over the entry's");
        });
        wv._wvRefsEntryMarkClear(idoc);
    });
});
