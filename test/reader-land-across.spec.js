/* global describe, it, before, after, afterEach, assert, Zotero, Components, PathUtils, IOUtils, wvT */

// Horizontal Scrolling (pages side by side), or zoomed in on the other column: a click in the outline, a bookmark, a reference
// or a link set the height alone, and the view stayed on its page (found by reading, 2026-12-27). The place is read on the drawn
// text, not computed. The other layouts keep their sideways place.
describe("Weavero — a landing in a PDF goes to its place across, too", function () {
    this.timeout(120000);
    const Cu = Components.utils, W = 612, H = 792, PAGES = 10, TURNED = 4;
    const X = { Left: 60, Right: 400 }, DOWN = 470, name = (side, i) => side + " " + (i + 1);
    let wv, win, reader, att, idoc, iwin, file;
    /** The seen place in the PDF's own axes: page TURNED is stored turned by 90 degrees. */
    const box = (side, i) => (i === TURNED ? [DOWN - 11, X[side], DOWN + 3, X[side] + 60] : [X[side], H - DOWN - 3, X[side] + 60, H - DOWN + 11]);
    function pdf() {
        const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [" + Array.from({ length: PAGES }, (_, i) => (4 + 2 * i) + " 0 R").join(" ") + "] /Count " + PAGES + " >>",
            "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
        for (let i = 0; i < PAGES; i++) {
            const text = Object.keys(X).map((side) => "BT /F1 14 Tf " + (i === TURNED ? "0 1 -1 0 " + DOWN + " " + X[side] : "1 0 0 1 " + X[side] + " " + (H - DOWN)) + " Tm (" + name(side, i) + ") Tj ET").join("\n");
            objs.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + W + " " + H + "]" + (i === TURNED ? " /Rotate 90" : "") + " /Resources << /Font << /F1 3 0 R >> >> /Contents " + (5 + 2 * i) + " 0 R >>");
            objs.push("<< /Length " + text.length + " >>\nstream\n" + text + "\nendstream");
        }
        let out = "%PDF-1.4\n";
        const at = objs.map((o, i) => { const p = out.length; out += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; return p; });
        const xref = out.length;
        return out + "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n" + at.map((p) => String(p).padStart(10, "0") + " 00000 n \n").join("")
            + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
    }
    const view = () => Cu.waiveXrays(reader._internalReader)._primaryView;
    const viewer = () => view()._iframeWindow.PDFViewerApplication.pdfViewer;
    const container = () => view()._iframeWindow.document.getElementById("viewerContainer");
    /** The drawn text, in the window? [across, down from the top in shares of its height]; null: not drawn. */
    function seen(side, i) {
        const span = Array.from(viewer()._pages[i].div.querySelectorAll(".textLayer span")).find((s) => s.textContent === name(side, i));
        if (!span) return null;
        const r = span.getBoundingClientRect(), c = container().getBoundingClientRect();
        return { across: r.left >= c.left - 1 && r.right <= c.left + container().clientWidth + 1, down: (r.top - c.top) / container().clientHeight };
    }
    async function layout(scroll, spread, scale, page) {
        viewer().spreadMode = spread; viewer().scrollMode = scroll; viewer().currentScaleValue = String(scale);
        viewer().currentPageNumber = page + 1;
        await wvT.sleep(500); // fixed-wait: the pages laid out anew, and still
    }
    async function there(side, i, what) {
        await wvT.waitFor(() => { const s = seen(side, i); return s && s.across && s.down >= 0 && s.down < 1; }, 5000, 50);
        await wvT.sleep(200); // fixed-wait: nothing moves it after
        const s = seen(side, i);
        assert.isNotNull(s, what + ": its page in sight, drawn");
        assert.isTrue(s.across, what + ": in the window across");
        assert.isTrue(s.down >= 0 && s.down < 1, what + ": in the window down");
    }
    /** A press on the entry's row in the outline. */
    function click(title) {
        const row = Array.from(idoc.querySelectorAll(".wv-outline-row")).find((r) => r._wvOl && r._wvOl.entry && r._wvOl.entry.title === title);
        assert.isOk(row, "fixture: the row " + title + ", among " + JSON.stringify(Array.from(idoc.querySelectorAll(".wv-outline-row")).map((r) => (r._wvOl && r._wvOl.entry && r._wvOl.entry.title) || r.textContent.trim().slice(0, 20)))
            + ", the view " + JSON.stringify(Array.from(idoc.querySelectorAll("#sidebarContent > *")).map((e) => e.id + "." + e.className)));
        row.scrollIntoView({ block: "center" });
        const r = row.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, u = iwin.windowUtils;
        for (const type of ["mousemove", "mousedown", "mouseup"]) {
            const n = type === "mousemove" ? 0 : 1;
            if (typeof u.sendMouseEvent === "function") u.sendMouseEvent(type, x, y, 0, n, 0);
            else iwin.synthesizeMouseEvent(type, x, y, { button: 0, clickCount: n });
        }
    }

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvOutlineScrollToRect", "_wvReaderLand", "_wvOutlineNavPageTop", "_wvOutlineNavPageBottom", "_wvOutlineEnsureCurated", "_wvReaderRenderOutline"]) wvT.method(m);
        win = Zotero.getMainWindow();
        file = PathUtils.join(PathUtils.tempDir, "wv-across-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(file, pdf());
        att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(file) });
        // The outline is made before the paper opens: made after, a slow first redraw could put its empty list over it.
        const tree = [];
        for (let i = 0; i < PAGES; i++) for (const side of Object.keys(X)) {
            const b = box(side, i), last = i === PAGES - 1;   // the last page's: bare points, whose heading is searched for by its text
            tree.push({ title: name(side, i), position: { pageIndex: i, rects: [last ? [b[0], b[1], b[0], b[1]] : b] }, items: [] });
        }
        tree.push({ title: "Top of 8", position: { pageIndex: 7, rects: [[0, H, 0, H]], anchor: "top" }, items: [] });
        await wv._wvOutlineEnsureCurated(att.libraryID, att.key, "embedded", tree);
        reader = await wvT.openReaderTab(att.id);
        iwin = reader._iframeWindow; idoc = iwin.document;
        assert.isOk(await wvT.waitFor(() => { try { return wv._wvPdfPageViewReady(reader, 1); } catch (e) { return false; } }, 30000, 100), "fixture: the pages");
        try { reader._internalReader.toggleSidebar(true); } catch (e) {}
        assert.isOk(await wvT.waitFor(() => idoc.getElementById("viewOutline") && idoc.querySelector(".wv-outline-reader-view"), 20000, 50), "fixture: the outline's view");
        idoc.getElementById("viewOutline").click();
        await wv._wvReaderRenderOutline(reader, idoc);
        assert.isOk(await wvT.waitFor(() => { const r = idoc.querySelector(".wv-outline-row"); return r && r.getBoundingClientRect().width > 0; }, 8000, 50), "fixture: the outline in sight");
    });
    after(async function () {
        try { await wv._wvOutlineRevert(att.libraryID, att.key); } catch (e) {}
        wvT.closeReaderTab(reader);
        await wvT.erase(att);
        await IOUtils.remove(file, { ignoreAbsent: true });
        wvT.pointerAway(win);   // left where the last press was
    });

    describe("Horizontal Scrolling", function () {
        it("a click in the outline, on a page far to the right, then back on one to the left", async function () {
            await layout(1, 0, "page-fit", 0);
            click(name("Left", 7)); await there("Left", 7, "to the right");
            click(name("Right", 1)); await there("Right", 1, "to the left");
        });
        it("a reference, a bookmark or a link (_wvReaderLand), and Back to the page left", async function () {
            await layout(1, 0, "page-fit", 0);
            await view().navigateToPosition(Cu.cloneInto({ pageIndex: 1, rects: [box("Left", 1)] }, view()._iframeWindow));
            await wvT.sleep(400); // fixed-wait: the place left, settled
            let marks = 0;
            assert.isTrue(await wv._wvReaderLand(reader, { pageIndex: 8, rect: box("Left", 8) }, () => { marks++; }));
            await there("Left", 8, "the landing");
            assert.strictEqual(marks, 1, "marked once");
            view().navigateBack();
            await there("Left", 1, "Back");
        });
        it("the top and the bottom of a page", async function () {
            for (const m of ["_wvOutlineNavPageTop", "_wvOutlineNavPageBottom"]) {
                await layout(1, 0, "page-fit", 0);
                wv[m](reader, view(), 6);
                await there("Left", 6, m);
            }
        });
        it("a place on the page that is there: nothing moves across", async function () {
            await layout(1, 0, "page-fit", 3);
            wv._wvOutlineScrollToRect(view(), 3, box("Left", 3));
            const x = container().scrollLeft;
            wv._wvOutlineScrollToRect(view(), 3, box("Right", 3));
            assert.strictEqual(container().scrollLeft, x);
        });
    });

    describe("zoomed in, Vertical Scrolling", function () {
        for (const [i, what] of /** @type {[number, string][]} */ ([[2, "an upright page"], [TURNED, "a page stored turned"]])) {
            it("the right column, then the left one, on " + what, async function () {
                await layout(0, 0, 5, i);
                container().scrollLeft = 0;
                click(name("Right", i)); await there("Right", i, "right");
                click(name("Left", i)); await there("Left", i, "left");
            });
        }
        it("a place in the window already: the sideways place stays as the user left it", async function () {
            await layout(0, 0, 5, 2);
            const pg = viewer()._pages[2], x = pg.div.offsetLeft + X.Left * pg.viewport.scale - 40;
            container().scrollLeft = x;
            const was = container().scrollLeft;
            click(name("Left", 7)); await there("Left", 7, "the same column, further down");
            assert.strictEqual(container().scrollLeft, was);
        });
    });

    // The mark of a page's top comes 260 ms late, and took the place of a newer click; an older search took the place of the top.
    describe("two quick clicks, one on the top of a page: the last one wins", function () {
        let search;
        before(function () { wvT.method("_wvOutlineRecoverRect"); search = wv._wvOutlineRecoverRect; });
        const slow = (ms) => { wv._wvOutlineRecoverRect = async function () { await wvT.sleep(ms); return search.apply(this, arguments); }; };   // fixed-wait: a slow page
        afterEach(function () { delete wv._wvOutlineRecoverRect; });
        it("the top of a page, then an entry searched for by its title", async function () {
            await layout(0, 0, "page-fit", 0);
            slow(500);
            click("Top of 8"); click(name("Right", PAGES - 1));
            await there("Right", PAGES - 1, "the last one");
        });
        it("an entry searched for by its title, then the top of a page", async function () {
            await layout(0, 0, "page-fit", 0);
            slow(100);
            click(name("Left", PAGES - 1)); click("Top of 8");
            await wvT.sleep(800); // fixed-wait: the search, over by then
            await there("Left", 7, "the last one");
        });
    });

    describe("the layouts where a page is always across the window: as before", function () {
        for (const [what, scroll, spread, scale] of /** @type {[string, number, number, number|string][]} */ ([["Vertical Scrolling", 0, 0, "page-width"], ["Wrapped Scrolling", 2, 0, 0.4], ["two-page spreads, odd", 0, 1, "page-fit"], ["two-page spreads, even", 0, 2, "page-fit"]])) {
            it(what, async function () {
                await layout(scroll, spread, scale, 0);
                const x = container().scrollLeft, c = container(), pg = viewer()._pages[6];
                for (const side of Object.keys(X)) {
                    assert.isTrue(wv._wvOutlineScrollToRect(view(), 6, box(side, 6)));
                    const y = pg.div.offsetTop + (DOWN - 11) * pg.viewport.scale - c.clientHeight / 4;
                    assert.closeTo(c.scrollTop, Math.max(0, Math.min(y, c.scrollHeight - c.clientHeight)), 1);
                    assert.strictEqual(c.scrollLeft, x, side);
                }
            });
        }
    });
});
