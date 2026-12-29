/* global describe, it, before, after, assert, Zotero, Components, PathUtils, IOUtils, wvT */

// A click in the outline on a page that is stored turned (/Rotate, a landscape table) or turned by Zotero's Rotate Right: the
// text it names lands at a quarter of the view, as on any page (J15, found by reading 2026-12-26: its height was counted as if
// the page were upright, and the view went elsewhere). An invented PDF; the place is read on the drawn text, not computed.
describe("Weavero — an outline click lands on a turned page", function () {
    this.timeout(120000);
    const Cu = Components.utils, W = 612, H = 792;
    // The pages, a blank one before and after so that every place can come to a quarter of the view.
    const TURNS = [null, 0, 90, 180, 270, null];
    // Where the texts are on the page as it is SEEN: from its left, from its top.
    const SPOTS = [["high", 60, 90], ["low", 60, 470]];
    const name = (turn, spot) => "Heading " + spot + " " + turn;
    let wv, win, reader, att, idoc, iwin, file;

    /** The seen place (sx, sy) in the PDF's own axes, and the direction of a text that reads upright there. */
    const inPdf = (turn, sx, sy) => ({ 0: [sx, H - sy, 1, 0], 90: [sy, sx, 0, 1], 180: [W - sx, sy, -1, 0], 270: [W - sy, H - sx, 0, -1] })[turn];
    /** The box of a 14-point text of `w` points there. */
    function box(turn, sx, sy, w) {
        const [x, y, dx, dy] = inPdf(turn, sx, sy), pts = [[0, -3], [w, 11]].map(([a, u]) => [x + a * dx - u * dy, y + a * dy + u * dx]);
        return [Math.min(pts[0][0], pts[1][0]), Math.min(pts[0][1], pts[1][1]), Math.max(pts[0][0], pts[1][0]), Math.max(pts[0][1], pts[1][1])];
    }
    function pdf() {
        const objs = ["<< /Type /Catalog /Pages 2 0 R >>",
            "<< /Type /Pages /Kids [" + TURNS.map((_t, i) => (4 + 2 * i) + " 0 R").join(" ") + "] /Count " + TURNS.length + " >>",
            "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
        TURNS.forEach((turn, i) => {
            const text = turn === null ? "" : SPOTS.map(([spot, sx, sy]) => {
                const [x, y, dx, dy] = inPdf(turn, sx, sy);
                return "BT /F1 14 Tf " + [dx, dy, -dy, dx, x, y].join(" ") + " Tm (" + name(turn, spot) + ") Tj ET";
            }).join("\n");
            objs.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + W + " " + H + "]" + (turn ? " /Rotate " + turn : "") + " /Resources << /Font << /F1 3 0 R >> >> /Contents " + (5 + 2 * i) + " 0 R >>");
            objs.push("<< /Length " + text.length + " >>\nstream\n" + text + "\nendstream");
        });
        let out = "%PDF-1.4\n";
        const at = objs.map((o, i) => { const p = out.length; out += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; return p; });
        const xref = out.length;
        return out + "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n" + at.map((p) => String(p).padStart(10, "0") + " 00000 n \n").join("")
            + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
    }
    const view = () => Cu.waiveXrays(reader._internalReader)._primaryView;
    const pageOf = (turn) => TURNS.indexOf(turn);
    const container = () => view()._iframeWindow.document.getElementById("viewerContainer");
    const pageDiv = (i) => view()._iframeWindow.PDFViewerApplication.pdfViewer._pages[i].div;
    /** How far below a quarter of the view the drawn text is, in pixels; null: not drawn. */
    function off(title, i) {
        const span = Array.from(pageDiv(i).querySelectorAll(".textLayer span")).find((s) => s.textContent === title);
        if (!span) return null;
        const c = container();
        return span.getBoundingClientRect().top - c.getBoundingClientRect().top - c.clientHeight / 4;
    }
    /** Another place first, then a press on the entry's row; how far off it landed. */
    async function click(title, i) {
        container().scrollTop = i > 2 ? 0 : container().scrollHeight;
        await wvT.sleep(150); // fixed-wait: the view elsewhere, and settled
        const row = Array.from(idoc.querySelectorAll(".wv-outline-row")).find((r) => r._wvOl && r._wvOl.entry && r._wvOl.entry.title === title);
        const seen = idoc.querySelector(".wv-outline-reader-view");
        assert.isOk(row, "fixture: the row " + title + "; in the panel: " + (seen ? seen.textContent.slice(0, 300) + " | " + seen.className + " | " + Array.from(seen.children).map((c) => c.className + ":" + c.childElementCount + (c.hidden ? " hidden" : "")).join(", ") : "none") + " | view " + Zotero.Prefs.get("weavero.outlineView"));
        row.scrollIntoView({ block: "center" });
        const r = row.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, u = iwin.windowUtils;
        for (const type of ["mousemove", "mousedown", "mouseup"]) {
            const n = type === "mousemove" ? 0 : 1;
            if (typeof u.sendMouseEvent === "function") u.sendMouseEvent(type, x, y, 0, n, 0);
            else iwin.synthesizeMouseEvent(type, x, y, { button: 0, clickCount: n });
        }
        await wvT.waitFor(() => { const d = off(title, i); return d !== null && Math.abs(d) < 8; }, 6000, 50);
        await wvT.sleep(200); // fixed-wait: nothing moves it after
        return off(title, i);
    }
    const near = (d, what) => { assert.isNotNull(d, what + ": its page in sight, drawn"); assert.closeTo(d, 0, 8, what + ": pixels from a quarter of the view"); };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvOutlineScrollToRect", "_wvOutlineEnsureCurated", "_wvReaderRenderOutline"]) wvT.method(m);
        win = Zotero.getMainWindow();
        file = PathUtils.join(PathUtils.tempDir, "wv-turned-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(file, pdf());
        att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(file) });
        reader = await wvT.openReaderTab(att.id);
        iwin = reader._iframeWindow; idoc = iwin.document;
        assert.isOk(await wvT.waitFor(() => { try { return wv._wvPdfPageViewReady(reader, 1); } catch (e) { return false; } }, 30000, 100), "fixture: the pages");
        try { reader._internalReader.toggleSidebar(true); } catch (e) {}
        assert.isOk(await wvT.waitFor(() => idoc.getElementById("viewOutline") && idoc.querySelector(".wv-outline-reader-view"), 20000, 50), "fixture: the outline's view");
        const tree = [];
        for (const turn of [0, 90, 180, 270]) for (const [spot, sx, sy] of SPOTS) {
            tree.push({ title: name(turn, spot), position: { pageIndex: pageOf(turn), rects: [box(turn, sx, sy, 100)] }, items: [] });
        }
        await wv._wvOutlineEnsureCurated(att.libraryID, att.key, "embedded", tree);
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

    for (const turn of [0, 90, 180, 270]) for (const [spot] of SPOTS) {
        it("a page stored turned by " + turn + " degrees, a text " + spot + " on it", async function () {
            near(await click(name(turn, spot), pageOf(turn)), name(turn, spot));
        });
    }

    it("the upright page: the very same scroll as before", function () {
        const i = pageOf(0), c = container(), page = view()._iframeWindow.PDFViewerApplication.pdfViewer._pages[i];
        for (const r of [box(0, 60, 90, 100), box(0, 60, 470, 100)]) {
            assert.isTrue(wv._wvOutlineScrollToRect(view(), i, r));
            assert.closeTo(c.scrollTop, page.div.offsetTop + (page.viewport.viewBox[3] - r[3]) * page.viewport.scale - c.clientHeight / 4, 1);
        }
    });

    for (const turn of [0, 90, 180, 270]) {
        it("a pin in the middle of a line, on a page turned by " + turn + " degrees: the line's top at a quarter of the view", async function () {
            const i = pageOf(turn), b = box(turn, 60, 470, 100), x = (b[0] + b[2]) / 2, y = (b[1] + b[3]) / 2, title = name(turn, "low");
            container().scrollTop = i > 2 ? 0 : container().scrollHeight;
            await wvT.sleep(150); // fixed-wait: the view elsewhere, and settled
            wv._wvOutlineScrollToRect(view(), i, [x, y, x, y]);
            await wvT.waitFor(() => { const d = off(title, i); return d !== null && Math.abs(d) < 5; }, 6000, 50);
            await wvT.sleep(200); // fixed-wait: nothing moves it after
            const d = off(title, i);
            assert.isNotNull(d, "its page in sight, drawn");
            assert.closeTo(d, 0, 5 * Math.max(1, view()._iframeWindow.PDFViewerApplication.pdfViewer.currentScale), "pixels from a quarter of the view");
        });
    }

    /** The mark of a page's top or bottom: where its tip stands from the page's left, and from that side of the page. */
    async function mark(i, bottom) {
        const doc = view()._iframeWindow.document;
        wv._wvPinRemove(doc, { force: true });
        if (bottom) wv._wvOutlineNavPageBottom(reader, view(), i); else wv._wvOutlineNavPageTop(reader, view(), i);
        const pin = await wvT.waitFor(() => doc.querySelector(".wv-reader-pin"), 5000, 30);
        assert.isOk(pin, "the mark is drawn");
        const p = pin.getBoundingClientRect(), d = pageDiv(i).getBoundingClientRect();
        return [p.left + p.width / 2 - d.left, bottom ? d.bottom - p.bottom : p.bottom - d.top];
    }
    const SIDES = [["top", false], ["bottom", true]], upright = {};
    /** Where it was on the upright page: 26 points in, at the scale of the page now (in a low window a turned page is drawn smaller). */
    function marked(got, side, what, s) {
        for (const k of [0, 1]) assert.closeTo(got[k], upright[side][k] + 26 * (s - upright.scale), 2, what + ", the mark of its " + side + " [from the left, from the " + side + "]: " + got.map(Math.round) + ", on the upright page " + upright[side].map(Math.round));
    }
    for (const turn of [0, 90, 180, 270]) for (const [side, bottom] of SIDES) {
        it("the mark of the page's " + side + ", on a page turned by " + turn + " degrees: at the left of its " + side, async function () {
            const got = await mark(pageOf(turn), bottom), s = view()._iframeWindow.PDFViewerApplication.pdfViewer._pages[pageOf(turn)].viewport.scale;
            if (!turn) { upright[side] = got; upright.scale = s; for (const v of got) assert.closeTo(v, 26 * s, 12, "26 points in, as ever"); }
            marked(got, side, "turned by " + turn, s);
        });
    }

    // The region editor drew its region as a line 1 px wide at the text's far edge, its handles without a bar (review 2026-12-27).
    for (const turn of [0, 90, 180, 270]) {
        it("Edit Region on a page turned by " + turn + " degrees: the region is on the text, a handle at each end", async function () {
            const i = pageOf(turn), title = name(turn, "low"), b = box(turn, 60, 470, 100), doc = view()._iframeWindow.document;
            wv._wvOutlineScrollToRect(view(), i, b);
            assert.isOk(await wvT.waitFor(() => off(title, i) !== null, 6000, 50), "fixture: the text is drawn");
            await wv._wvRegionEditorOpen(reader, idoc, { pageIndex: i, rects: [b] }, { editorId: "wv-turned", onCommit() {} });
            try {
                assert.isOk(await wvT.waitFor(() => doc.querySelector(".wv-region-editor .wv-region-hl"), 5000, 50), "the editor is open");
                await wvT.sleep(300); // fixed-wait: the view has settled
                const of = (el) => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
                const text = of(Array.from(pageDiv(i).querySelectorAll(".textLayer span")).find((s) => s.textContent === title));
                const hl = Array.from(doc.querySelectorAll(".wv-region-editor .wv-region-hl")).filter((e) => e.style.display !== "none").map(of);
                const all = [0, 1, 2, 3].map((k) => Math[k < 2 ? "min" : "max"](...hl.map((r) => r[k])));
                const near4 = 8 * Math.max(1, view()._iframeWindow.PDFViewerApplication.pdfViewer.currentScale);
                const say = " (the text " + text.map(Math.round) + ", the region " + all.map(Math.round) + ")";
                for (const k of [0, 1, 2, 3]) assert.closeTo(all[k], text[k], near4, "the region's " + ["left", "top", "right", "bottom"][k] + say);
                const [start, end] = Array.from(doc.querySelectorAll(".wv-region-editor .wv-region-handle")).map(of);
                for (const what of ["first", "last"]) {
                    const h = what === "first" ? start : end, k = what === "first" ? 0 : 2;
                    assert.closeTo((h[0] + h[2]) / 2, text[k], near4, "the " + what + " handle" + say);
                    assert.closeTo(h[1], text[1], near4, "the top of the " + what + " handle's bar" + say);
                    assert.closeTo(h[3], text[3], near4, "the bottom of the " + what + " handle's bar" + say);
                }
                const bar = of(doc.querySelector(".wv-region-editor .wv-region-bar"));
                assert.closeTo(bar[0], text[0], near4, "the buttons, from the text's left" + say);
                assert.isAtMost(bar[3], text[1] + near4, "the buttons, above the text" + say);
            }
            finally { if (view()._wvRegionEditor) view()._wvRegionEditor.destroy(); }
        });
    }

    describe("turned by Zotero's Rotate Right", function () {
        const rotation = () => view()._iframeWindow.PDFViewerApplication.pdfViewer.pagesRotation;
        before(async function () {
            view().rotateRight();
            assert.isOk(await wvT.waitFor(() => rotation() === 90, 5000, 50), "fixture: turned");
            await wvT.sleep(500); // fixed-wait: the pages laid out anew
        });
        // Not turned back: Zotero 10 crashed there in 4 runs, headless, in Firefox's drawing (webrender picture.rs:2269), with and
        // without the repair; ten rounds without it, no crash (2026-12-27). The tab closes next, and the turn goes with it.
        for (const turn of [0, 270]) for (const [spot] of SPOTS) {
            it("the page stored turned by " + turn + " degrees, a text " + spot + " on it", async function () {
                near(await click(name(turn, spot), pageOf(turn)), name(turn, spot));
            });
        }
        for (const turn of [0, 270]) for (const [side, bottom] of SIDES) {
            it("the mark of the " + side + " of the page stored turned by " + turn + " degrees", async function () {
                const got = await mark(pageOf(turn), bottom);
                marked(got, side, "stored turned by " + turn, view()._iframeWindow.PDFViewerApplication.pdfViewer._pages[pageOf(turn)].viewport.scale);
            });
        }
    });
});
