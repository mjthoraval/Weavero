/* global describe, it, before, after, assert, Zotero, Components, PathUtils, IOUtils, wvT */

// The marks beside the figures, equations and sections of a PDF are made for the pages one sees (modules/outline-marks.ts _wvOlvMarksIn;
// opening374, 2026-12-31). Before, a long PDF had those of all its pages made as it opened, and the text of each page read for their height. What
// must hold however a page is reached: its marks are there with it, at the height they had before, once.
//
// The PDF is written here, 40 pages; what the text names is made up and handed over, a figure on each page, named on the next one.

describe("Weavero \u2014 the marks of a long PDF: for the pages one sees", function () {
    this.timeout(240000);
    const Cu = Components.utils, PAGES = 40, SIZE = 12, FOOT = 400;
    let wv, att, reader, ir, objs, texts;

    function pdf() {
        const o = ["<< /Type /Catalog /Pages 2 0 R >>", "", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"], kids = [];
        for (let p = 0; p < PAGES; p++) {
            const s = "BT /F1 " + SIZE + " Tf 100 " + FOOT + " Td (Figure " + (p + 1) + ". The set-up of run " + (p + 1) + ".) Tj ET\nBT /F1 " + SIZE + " Tf 100 600 Td (Drops bounce, as in figure " + (p || PAGES) + ".) Tj ET\n";
            kids.push(o.length + 1);
            o.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents " + (o.length + 2) + " 0 R >>", "<< /Length " + s.length + " >>\nstream\n" + s + "endstream");
        }
        o[1] = "<< /Type /Pages /Count " + PAGES + " /Kids [" + kids.map((k) => k + " 0 R").join(" ") + "] >>";
        let body = "%PDF-1.4\n", x = "xref\n0 " + (o.length + 1) + "\n0000000000 65535 f \n";
        o.forEach((s, i) => { x += String(body.length).padStart(10, "0") + " 00000 n \n"; body += (i + 1) + " 0 obj\n" + s + "\nendobj\n"; });
        return body + x + "trailer\n<< /Size " + (o.length + 1) + " /Root 1 0 R >>\nstartxref\n" + body.length + "\n%%EOF\n";
    }
    /** What the text names: `sections` as well once they are read. */
    const named = (sections) => {
        const one = (kind, p, y) => ({ kind, num: String(p + 1), label: kind + " " + (p + 1), title: "", caption: "", page: p, rect: [100, y - 3, 280, y + 9], pic: null, refs: [{ page: (p + 1) % PAGES, rect: [205, 597, 265, 609], boxes: [[(p + 1) % PAGES, 205, 597, 265, 609]], text: "" }] });
        return Object.assign({ figures: Array.from({ length: PAGES }, (_x, p) => one("figure", p, FOOT)), tables: [], equations: [] }, sections ? { sections: [Object.assign(one("section", 20, 600), { refs: [] }), one("section", 21, 600)] } : {});
    };
    const views = () => [ir._primaryView, ir._secondaryView].filter((v) => v && v._iframeWindow && v._iframeWindow.PDFViewerApplication);
    const app = (v = ir._primaryView) => v._iframeWindow.PDFViewerApplication, pages = (v) => Array.from(app(v).pdfViewer._pages), doc = (v = ir._primaryView) => v._iframeWindow.document;
    const marks = (v) => Array.from(doc(v).querySelectorAll(".pdfViewer > .wv-olv-marks .wv-olv-mark"));
    const onPage = (v, p) => marks(v).filter((m) => m._wvOlvO && m._wvOlvO.page === p && m._wvOlvO.kind === "figure");
    const layer = (v) => doc(v).querySelector(".pdfViewer > .wv-olv-marks");
    const drawn = (v) => pages(v).filter((pg) => pg.renderingState === 3).map((pg) => pg.id - 1);
    /** The pages drawn without their one mark in sight at its height: over the foot of its line by a third of its letters. */
    const wrong = (v) => drawn(v).filter((p) => {
        const m = onPage(v, p), pg = pages(v)[p];
        if (m.length !== 1 || m[0].style.visibility === "hidden") return true;
        const r = m[0].getBoundingClientRect(), d = pg.div.getBoundingClientRect(), at = pg.viewport.convertToViewportPoint(0, FOOT + 0.33 * SIZE);
        return Math.abs((r.top + r.bottom) / 2 - (d.top + pg.div.clientTop + at[1])) > 2.5;
    });
    const right = async (what, v) => {
        const ok = await wvT.waitFor(() => drawn(v).length > 0 && !wrong(v).length, 15000, 25);
        assert.ok(ok, what + ": without its mark, or not at its height: " + JSON.stringify(wrong(v)) + ", drawn " + JSON.stringify(drawn(v)));
    };
    const there = (p, v) => wvT.waitFor(() => drawn(v).includes(p), 20000, 10);
    const go = (p) => { ir._primaryView.navigate(Cu.cloneInto({ pageIndex: p }, reader._iframeWindow)); };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvPrevFigObjs", "_wvOlvMarks", "_wvOlvMarksIn", "_wvRefsPageText"]) wvT.method(m);
        const path = PathUtils.join(PathUtils.tempDir, "wv-near-" + Date.now() + ".pdf"), text = wv._wvRefsPageText;
        await IOUtils.writeUTF8(path, pdf());
        att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path) });
        await IOUtils.remove(path);
        objs = named(false);
        texts = [];
        wv._wvPrevFigObjs = async () => objs;
        wv._wvRefsPageText = function (a, p) { texts.push(p); return text.call(this, a, p); };
        reader = await wvT.openReaderTab(att.id);
        ir = Cu.waiveXrays(reader._internalReader);
        assert.ok(await wvT.waitFor(() => { try { return app().pdfViewer.pagesCount === PAGES && drawn().includes(0); } catch (e) { return false; } }, 30000), "the PDF");
        await wv._wvOlvMarks(reader);
    });
    after(async function () {
        delete wv._wvPrevFigObjs; delete wv._wvRefsPageText;
        try { wvT.closeReaderTab(reader); } catch (e) { Zotero.logError(/** @type {Error} */ (e)); }
        await wvT.erase(att);
    });

    it("as it opens: the marks of the first pages alone, and no other page's text is read; all of them are known", async function () {
        await right("the first page");
        await wvT.sleep(500);   // fixed-wait: that no other comes
        const far = marks().map((m) => m._wvOlvO.page).filter((p) => p > 6);
        assert.deepEqual(far, [], "marks far from the page in sight");
        assert.deepEqual(texts.filter((p) => p > 6), [], "pages whose text was read");
        assert.lengthOf(layer()._wvOlvM.marked, PAGES);
    });

    it("a jump to a far page, there and back: its mark is there with it, one alone", async function () {
        const late = [];
        for (const p of [29, 12, 38, 29, 0]) {
            go(p);
            assert.ok(await there(p), "fixture: page " + p + " is drawn");
            const t0 = Date.now();
            await right("a jump to " + p);
            late.push(Date.now() - t0);
        }
        this.test.title += " (ms after its page: " + late.join(", ") + ")";
        assert.isBelow(Math.max(...late), 1000, "ms after the page: " + late.join(", "));
    });

    it("a slow scroll: the marks wait for the page, never the page for them", async function () {
        go(15);
        await there(15);
        await right("page 15");
        assert.ok(await wvT.waitFor(() => [13, 14, 16, 17].every((p) => onPage(undefined, p).length === 1 && onPage(undefined, p)[0].style.visibility !== "hidden"), 10000), "two before and two after are ready");
    });

    it("the words of a page drawn at a jump have their colour (Zotero 11: the reader's; 10: letters laid)", async function () {
        go(33);
        assert.ok(await there(33), "fixture");
        const pg = () => pages()[33], own = () => (pg().setTextColorRegions ? Array.from(pg().coloredTextRegions || []).length > 0 : !!pg().div.querySelector(".wv-olv-letters[data-wv-of]"));
        assert.ok(await wvT.waitFor(own, 15000), "coloured");
    });

    it("many pages in sight, two side by side, wrapped: each drawn page has its mark", async function () {
        const v = app().pdfViewer, had = [v.currentScale, v.spreadMode, v.scrollMode];
        try {
            go(10);
            await there(10);
            // Side by side in rows: more pages at once than have their marks ready (two on either side).
            v.currentScale = 0.2;
            v.scrollMode = 2;
            assert.ok(await wvT.waitFor(() => drawn().length >= 8, 20000), "fixture: many are drawn, " + drawn().length);
            await right("zoomed out");
            v.scrollMode = 0;
            v.currentScale = 0.6;
            v.spreadMode = 1;
            // pdf.js empties the viewer for it: the marks are back before anything is painted, one layer alone.
            assert.lengthOf(doc().querySelectorAll(".pdfViewer > .wv-olv-marks"), 1, "side by side: the marks stay");
            await wvT.sleep(300);   // fixed-wait: the layout
            await right("two side by side");
            v.spreadMode = 0;
            assert.lengthOf(doc().querySelectorAll(".pdfViewer > .wv-olv-marks"), 1, "one by one again: the marks stay");
            v.scrollMode = 2;
            await wvT.sleep(300);   // fixed-wait: the layout
            await right("wrapped");
        }
        finally { v.scrollMode = had[2]; v.spreadMode = had[1]; v.currentScale = had[0]; }
        await right("as before");
    });

    it("a page let go and drawn again keeps its one mark", async function () {
        go(5);
        await there(5);
        await right("page 5");
        const pg = pages()[5];
        pg.reset();
        app().pdfViewer.update();
        assert.ok(await there(5), "fixture: drawn again");
        await right("drawn again");
        assert.lengthOf(onPage(undefined, 5), 1);
    });

    it("the sections come: the marks that stood there stay, and the pages reached later have both", async function () {
        go(20);
        await there(20);
        await right("page 20");
        const top = onPage(undefined, 20)[0].style.top;
        objs = named(true);
        const pass = wv._wvOlvMarks(reader);
        let gone = 0;
        const over = pass.then(() => true);
        while (!(await Promise.race([over, wvT.sleep(5).then(() => false)]))) if (!onPage(undefined, 20).length) gone++;
        assert.equal(gone, 0, "times the mark was not there");
        assert.equal(onPage(undefined, 20)[0].style.top, top, "at once at its height");
        const kinds = (p) => marks().filter((m) => m._wvOlvO.page === p).map((m) => m._wvOlvO.kind).sort();
        assert.ok(await wvT.waitFor(() => kinds(21).length === 2, 10000), "the section's too: " + kinds(21));
        assert.deepEqual(kinds(21), ["figure", "section"]);
        assert.deepEqual(kinds(20), ["figure"], "nothing names that section");
    });

    it("the ring shows where one came to, on a page whose mark was not there yet", async function () {
        go(1);
        await there(1);
        const o = layer()._wvOlvM.marked.find((x) => x.kind === "figure" && x.page === 25);
        // Page 25 may have been near before: a new pass, with nothing of it.
        wv._wvOlvMarksClearIn(doc());
        await wv._wvOlvMarks(reader);
        assert.lengthOf(onPage(undefined, 25), 0, "fixture: not made yet");
        wv._wvOlvFrom(reader, { o, n: 0 });
        go(25);
        assert.ok(await there(25), "fixture");
        await right("page 25");
        assert.isTrue(onPage(undefined, 25)[0].hasAttribute("data-wv-came"));
        assert.lengthOf(marks().filter((m) => m.hasAttribute("data-wv-came")), 1);
    });

    it("the ring lasts five seconds from the press: a page reached later has its mark without it", async function () {
        const o = layer()._wvOlvM.marked.find((x) => x.kind === "figure" && x.page === 32);
        wv._wvOlvMarksClearIn(doc());
        await wv._wvOlvMarks(reader);
        assert.lengthOf(onPage(undefined, 32), 0, "fixture: not made yet");
        wv._wvOlvFrom(reader, { o, n: 0 });
        await wvT.sleep(5200);   // fixed-wait: the ring's own time
        go(32);
        assert.ok(await there(32), "fixture");
        await right("page 32");
        assert.isFalse(onPage(undefined, 32)[0].hasAttribute("data-wv-came"));
    });

    it("split view: each half has the marks of its own pages", async function () {
        ir.toggleHorizontalSplit(true);
        try {
            assert.ok(await wvT.waitFor(() => views().length === 2 && drawn(ir._secondaryView).length > 0, 30000), "fixture: the second half");
            await wv._wvOlvMarks(reader);
            await right("the second half", ir._secondaryView);
            app(ir._secondaryView).pdfViewer.currentPageNumber = 36;
            assert.ok(await there(35, ir._secondaryView), "fixture: page 35 there");
            await right("the second half, further on", ir._secondaryView);
            await right("the first half");
        }
        finally { ir.toggleHorizontalSplit(false); await wvT.sleep(300); }   // fixed-wait: the half closes
    });

    it("the marks taken away: none comes back with a page", async function () {
        wv._wvOlvMarksClear(reader);
        go(37);
        assert.ok(await there(37), "fixture");
        await wvT.sleep(300);   // fixed-wait: that none comes
        assert.lengthOf(marks(), 0);
        await wv._wvOlvMarks(reader);
        await right("again");
    });
});
