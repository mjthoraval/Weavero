/* global describe, it, before, after, assert, Zotero, Components, PathUtils, IOUtils, wvT */

// In Reading Mode, "Add Selected Text to Outline" stores the text selected there. It stored the text selected in the PDF
// before Reading Mode was turned on, at that one's place (2026-12-27). Selections here are
// real presses on real text, Reading Mode's set by script; the words are invented.
describe("Weavero — Reading Mode: the outline takes the text selected there", function () {
    this.timeout(180000);
    const Cu = Components.utils;
    const LINES = ["Alphaword opens the first line", "Betaword opens the second line", "Gammaword opens the third line"];
    let wv, pdf = null, reader = null, ir = null;

    /** One page, three lines of 24 pt, wide apart. */
    function textPDF() {
        const page = LINES.map((t, i) => "BT /F1 24 Tf 60 " + (700 - 60 * i) + " Td (" + t + ") Tj ET\n").join("");
        const objs = [null,
            "<< /Type /Catalog /Pages 2 0 R >>",
            "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
            "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
            "<< /Length " + page.length + " >>\nstream\n" + page + "endstream"];
        let body = "%PDF-1.4\n";
        const offs = [];
        for (let i = 1; i < objs.length; i++) { offs[i] = body.length; body += i + " 0 obj\n" + objs[i] + "\nendobj\n"; }
        const xref = body.length;
        let x = "xref\n0 " + objs.length + "\n0000000000 65535 f \n";
        for (let i = 1; i < objs.length; i++) x += String(offs[i]).padStart(10, "0") + " 00000 n \n";
        return body + x + "trailer\n<< /Size " + objs.length + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
    }

    const waived = (o) => Cu.waiveXrays(o);
    /** A trusted press sequence at (x, y) of window `w`; `held` runs while the button is down for the last time. */
    function mouse(w, x, y, clicks, held) {
        // The reader's views give their window waived, as the page sees it: without what is chrome's alone.
        w = Cu.unwaiveXrays(w);
        const u = w.windowUtils;
        assert.isOk(u, "fixture: the window's own utilities");
        for (let n = 1; n <= clicks; n++) {
            for (const t of ["mousedown", "mouseup"]) {
                if (typeof u.sendMouseEvent === "function") u.sendMouseEvent(t, x, y, 0, n, 0);
                else w.synthesizeMouseEvent(t, x, y, { button: 0, clickCount: n });
                if (held && n === clicks && t === "mousedown") held();
            }
        }
    }
    /** The box of `word` in the text shown by document `d`, or null. */
    function boxOf(d, word) {
        const walk = d.createTreeWalker(d.body, 4 /* text */);
        for (let n = walk.nextNode(); n; n = walk.nextNode()) {
            const at = String(n.data).indexOf(word);
            if (at < 0) continue;
            const r = d.createRange();
            r.setStart(n, at); r.setEnd(n, at + word.length);
            const b = r.getBoundingClientRect();
            if (b.width > 5 && b.height > 5) return b;
        }
        return null;
    }
    /** The user double-clicks `word` in `view`. */
    async function pick(view, word) {
        const w = view._iframeWindow;
        const b = await wvT.waitFor(() => boxOf(w.document, word), 15000, 100);
        assert.isOk(b, "fixture: the word " + word + " is shown");
        w.focus();
        await wvT.sleep(150);   // fixed-wait: the reader's focus handling, which names the pane.
        mouse(w, b.left + b.width / 2, b.top + b.height / 2, 2);
        await wvT.sleep(250);   // fixed-wait: the reader settles the selection, an armed mode takes it.
    }
    /** The same in Reading Mode's view: the button goes down on the word and up again as the user's, the word is selected by
     *  script in between. Without a shown window a double click sent there selects nothing (Zotero 11 and 10.0.11, 2026-12-28). */
    async function pickThere(view, word) {
        const w = waived(view._iframeWindow), d = w.document;
        const b = await wvT.waitFor(() => boxOf(d, word), 15000, 100);
        assert.isOk(b, "fixture: the word " + word + " is shown");
        w.focus();
        await wvT.sleep(150);   // fixed-wait: the reader's focus handling, which names the pane.
        mouse(w, b.left + b.width / 2, b.top + b.height / 2, 1, () => {
            const walk = d.createTreeWalker(d.body, 4 /* text */), sel = w.getSelection(), r = d.createRange();
            let n = walk.nextNode();
            while (n && String(n.data).indexOf(word) < 0) n = walk.nextNode();
            const at = String(n.data).indexOf(word);
            r.setStart(n, at); r.setEnd(n, at + word.length);
            sel.removeAllRanges(); sel.addRange(r);
        });
        assert.equal(String(w.getSelection()), word, "fixture: the word is selected");
        await wvT.sleep(250);   // fixed-wait: the reader settles the selection, an armed mode takes it.
    }
    const ready = (v) => { try { const a = waived(v._iframeWindow).PDFViewerApplication; return !!(a.pdfViewer._pages[0].pdfPage && boxOf(v._iframeWindow.document, "Alphaword")); } catch (e) { return false; } };
    const menu = () => {
        const items = [];
        wv._wvReaderViewContextMenu({ reader, params: {}, append: (...l) => items.push(...l) });
        return items;
    };
    const entryOf = (items, label) => { const it = items.find((i) => i && i.label === label); assert.isOk(it, "the menu has \"" + label + "\": " + items.map((i) => i && i.label).join(" | ")); return it; };
    const OUTLINE = "Add Selected Text to Outline";
    /** What the store of outlines is given while `run` runs: `{title, position}`. */
    async function kept(run, ms) {
        const m = "_wvOutlineInsertEntry", got = [], own = Object.prototype.hasOwnProperty.call(wv, m), was = wv[m];
        wv[m] = function (_lib, _key, rec) { got.push({ title: rec.title, position: rec.position }); return Promise.resolve(null); };
        try {
            await run();
            await wvT.waitFor(() => (got.length ? true : null), ms || 20000, 50);
        }
        finally { if (own) wv[m] = was; else delete wv[m]; }
        return got;
    }
    async function readingMode(on) {
        await ir._setReadingMode(true, on);
        if (!on) { await wvT.waitFor(() => (!wv._wvReadingModeActive(reader) ? true : null), 10000, 100); return null; }
        const v = await wvT.waitFor(() => {
            const s = ir._state, sdt = waived(ir)._primarySDTView;
            return s.primaryReadingModeEnabled && !s.readingModeLoading && sdt && sdt._iframeWindow && boxOf(sdt._iframeWindow.document, "Alphaword") ? sdt : null;
        }, 60000, 200);
        assert.isOk(v, "fixture: Reading Mode shows the text");
        await wvT.sleep(500);   // fixed-wait: its layout.
        return v;
    }

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvReaderViewContextMenu", "_wvOutlineAddFromSelection", "_wvOutlineInsertEntry", "_wvReadingModeActive", "_wvReaderApplyHideAnnotations"]) wvT.method(m);
        const path = PathUtils.join(PathUtils.tempDir, "wv-sel-pane-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, textPDF());
        pdf = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path) });
        try { await IOUtils.remove(path); } catch (e) {}
        reader = await wvT.openReaderTab(pdf.id);
        ir = await wvT.waitFor(() => (reader._internalReader && ready(reader._internalReader._primaryView) ? reader._internalReader : null), 30000, 100);
        assert.isOk(ir, "fixture: the PDF and its text");
        assert.isOk(await wvT.waitFor(() => (ir._wvSplitTogglesWrapped ? true : null), 10000, 50), "fixture: Weavero stands behind the buttons");
    });
    after(async function () {
        try { if (reader) await wvT.closeReaderTab(reader); } catch (e) {}
        await wvT.erase(pdf);
    });

    it("without Reading Mode: the word selected is the one kept", async function () {
        await pick(ir._primaryView, "Alphaword");
        const got = await kept(() => entryOf(menu(), OUTLINE).onCommand());
        assert.deepEqual(got.map((g) => g.title), ["Alphaword"]);
        assert.approximately(got[0].position.rects[0][1], 700, 12, "the first line's height on the page");
    });

    // Weavero stands between the reader's buttons and these steps: what a button says must reach them.
    it("the reader's own Reading Mode button turns it on and off", async function () {
        const press = (on) => waived(ir)._handleReadingModeEnabledChange(on);
        try {
            await press(true);
            assert.isOk(await wvT.waitFor(() => (waived(ir)._primarySDTView ? true : null), 60000, 100), "on");
            await readingMode(true);   // it is on: this waits for its text, a view closed while it is made throws in Zotero
            await press(false);
            assert.isOk(await wvT.waitFor(() => (!waived(ir)._primarySDTView ? true : null), 10000, 100), "off");
        }
        finally { await readingMode(false); }
    });
    it("a split chosen again stays", function () {
        try {
            for (const how of ["vertical", "horizontal"]) {
                const step = how === "vertical" ? "toggleVerticalSplit" : "toggleHorizontalSplit";
                ir[step](true);
                assert.equal(ir._state.splitType, how);
                ir[step](true);
                assert.equal(ir._state.splitType, how, how + ", chosen again");
            }
        }
        finally { ir.disableSplitView(); }
        assert.isNotOk(ir._state.splitType);
    });

    // The reader makes Reading Mode's view with the annotations; the box said hidden, and they were seen.
    it("annotations hidden before Reading Mode is turned on: hidden there too, and shown again", async function () {
        const a = /** @type {any} */ (new Zotero.Item("annotation"));
        a.libraryID = pdf.libraryID;
        a.parentID = pdf.id;
        a.annotationType = "highlight";
        a.annotationText = "Alphaword";
        a.annotationColor = "#ffd400";
        a.annotationPageLabel = "1";
        a.annotationSortIndex = "00000|000001|00000";
        a.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[60, 696, 170, 722]] });
        await a.saveTx();
        const held = (v) => (v && v._annotations ? v._annotations.length : -1);
        const comes = (v, n) => wvT.waitFor(() => (held(v) === n ? true : null), 10000, 50);
        try {
            assert.isOk(await comes(waived(ir)._primaryView, 1), "fixture: drawn on the page");
            assert.isOk(await comes(await readingMode(true), 1), "fixture: and in Reading Mode");
            await readingMode(false);
            wv._wvReaderApplyHideAnnotations(reader, true);
            const sdt = await readingMode(true);
            assert.isOk(await comes(sdt, 0), "hidden in Reading Mode: " + held(sdt));
            await wvT.sleep(300);   // fixed-wait: a drawing that must not come has nothing to wait for.
            assert.equal(held(sdt), 0);
            wv._wvReaderApplyHideAnnotations(reader, false);
            assert.isOk(await comes(sdt, 1), "shown again: " + held(sdt));
        }
        finally {
            wv._wvReaderApplyHideAnnotations(reader, false);
            await readingMode(false);
            await a.eraseTx();
        }
    });

    describe("Reading Mode turned on after that", function () {
        let sdt = null;
        before(async function () {
            await pick(ir._primaryView, "Alphaword");   // the older selection, under Reading Mode
            sdt = await readingMode(true);
        });
        after(async function () { await readingMode(false); });

        it("the word selected in Reading Mode is kept, at its own place, not the older one", async function () {
            await pickThere(sdt, "Gammaword");
            const got = await kept(() => entryOf(menu(), OUTLINE).onCommand());
            assert.deepEqual(got.map((g) => g.title), ["Gammaword"]);
            assert.equal(got[0].position.pageIndex, 0);
            assert.approximately(got[0].position.rects[0][1], 580, 12, "the third line's height on the page");
        });

        // The same overlay holds what a search found and the line read aloud.
        it("Hide Annotations leaves Reading Mode's drawing over a PDF, without the annotations", function () {
            const d = waived(sdt._iframeWindow).document, over = d.getElementById("annotation-overlay");
            const display = () => d.defaultView.getComputedStyle(over).display;
            assert.isOk(over, "fixture: Reading Mode's overlay");
            const was = display();
            assert.notEqual(was, "none", "fixture");
            wv._wvReaderApplyHideAnnotations(reader, true);
            try {
                assert.isOk(d.getElementById("wv-hide-annotations"), "Weavero's marks are hidden there");
                assert.equal(display(), was);
                assert.isOk(sdt._wvOrigSetAnnotations, "no annotation is drawn there");
            }
            finally { wv._wvReaderApplyHideAnnotations(reader, false); }
            assert.isNotOk(sdt._wvOrigSetAnnotations);
        });

        it("nothing selected there: the older one is not taken instead", async function () {
            waived(sdt._iframeWindow).getSelection().removeAllRanges();
            const got = await kept(() => wv._wvOutlineAddFromSelection(reader), 1500);
            assert.deepEqual(got.map((g) => g.title), []);
        });
    });

    // G-20261227-68: the point clicked was measured on the PDF's pages, hidden behind Reading Mode's text.
    describe("a position is not offered over Reading Mode's text, the page is", function () {
        /** A point of the first page, in the reader's own coordinates, as its menu gives a click. */
        const pointOf = (view) => {
            const f = view._iframe.getBoundingClientRect(), b = boxOf(view._iframeWindow.document, "Betaword");
            return { x: f.left + b.left + b.width / 2, y: f.top + b.top + b.height / 2 };
        };
        /** The labels of the reader's menu opened at `c`, and whether its links hold a point. */
        const menuAt = (c) => {
            const items = [], links = [], build = wv._wvBuildSelectionPosLink;
            wv._wvReaderViewContextMenu({ reader, params: { x: c.x, y: c.y }, append: (...l) => items.push(...l) });
            wv._wvBuildSelectionPosLink = function (_base, sel) { links.push(sel); return build.apply(this, arguments); };
            try { wv._viewContextHandlerImpl({ reader, params: { x: c.x, y: c.y }, append: (...l) => items.push(...l) }); }
            finally { wv._wvBuildSelectionPosLink = build; }
            const labels = items.map((i) => String(i && i.label));
            return { positions: labels.filter((l) => /position/i.test(l)), pages: labels.filter((l) => /page/i.test(l)), pins: links.filter((l) => l.position && l.position.anchor === "point").length };
        };
        const taken = (c) => [wv._wvClickPointToPdf(reader, { params: c }), wv._wvCaptureReaderPosition(reader, { x: c.x, y: c.y, position: null })];
        let without, at;

        before(function () {
            for (const m of ["_wvClickPointToPdf", "_wvCaptureReaderPosition", "_viewContextHandlerImpl", "_wvBuildSelectionPosLink"]) wvT.method(m);
            // The word of the cases above, which the reader holds itself: with one the menu offers it instead of the position.
            waived(ir._primaryView).clearSelection();
            assert.isNotOk((wv._wvOutlineReadSelection(reader) || {}).text, "fixture: nothing is selected");
            at = pointOf(ir._primaryView);
            without = menuAt(at);
            assert.isAtLeast(without.positions.length, 3, "fixture: without Reading Mode the bookmark, the outline's entry and the link are offered: " + JSON.stringify(without));
            assert.equal(without.pins, 1);
            assert.isTrue(taken(at).every(Boolean), "fixture: and the point is taken");
        });
        after(async function () {
            await readingMode(false);
            try { ir.disableSplitView(); } catch (e) {}
        });

        it("Reading Mode on: no position, the page's entries stay; off again: as before", async function () {
            const sdt = await readingMode(true);
            for (const c of [at, pointOf(sdt)]) {
                assert.deepEqual(taken(c), [null, null], "no point is taken");
                assert.deepEqual(menuAt(c), { positions: [], pages: without.pages, pins: 0 });
            }
            await readingMode(false);
            assert.deepEqual(menuAt(pointOf(ir._primaryView)), without);
        });

        it("a split reader with Reading Mode in one pane: the other pane still offers it", async function () {
            ir.toggleHorizontalSplit(true);
            assert.isOk(await wvT.waitFor(() => (ir._secondaryView && ready(ir._secondaryView) && ir._secondaryView._iframe.getBoundingClientRect().height > 50 ? true : null), 20000, 100), "fixture: the second pane");
            const sdt = await readingMode(true);
            assert.deepEqual(menuAt(pointOf(sdt)).positions, [], "the pane in Reading Mode");
            const c = pointOf(ir._secondaryView);
            assert.isTrue(taken(c).every(Boolean), "the other pane: the point is taken");
            assert.deepEqual(menuAt(c).positions, without.positions, "the other pane");
        });
    });

    describe("a web page: a position is not offered over Reading Mode's text either", function () {
        let page = null, shown = null, base = null, inner = null;
        const WORDS = "WV-TEST first paragraph";
        const pointOf = (view) => {
            const f = view._iframe.getBoundingClientRect(), b = boxOf(view._iframeWindow.document, WORDS);
            return { x: f.left + b.left + b.width / 2, y: f.top + b.top + b.height / 2 };
        };
        const positions = (c) => {
            const items = [];
            wv._wvReaderViewContextMenu({ reader: shown, params: { x: c.x, y: c.y }, append: (...l) => items.push(...l) });
            return items.map((i) => String(i && i.label)).filter((l) => /position/i.test(l));
        };
        before(async function () {
            wvT.method("_wvDomPointToAnchor");
            // A page saved from the web: Zotero makes Reading Mode's text for no other (item.js isSnapshotAttachment).
            page = await Zotero.Attachments.importFromSnapshotContent({ url: "https://example.com/wv-rm-snap.html", snapshotContent: wvT.minimalSnapshotHTML("wv-rm-snap") });
            shown = await wvT.openReaderTab(page.id);
            base = await wvT.domViewOf(shown, WORDS);
            assert.isOk(base, "fixture: the page is shown");
            inner = waived(shown._internalReader);
        });
        after(async function () {
            try { if (inner) await inner._setReadingMode(true, false); } catch (e) {}
            try { if (shown) await wvT.closeReaderTab(shown); } catch (e) {}
            await wvT.erase(page);
        });

        it("Reading Mode on: no position, none taken; off again: as before", async function () {
            const at = pointOf(base), without = positions(at);
            assert.lengthOf(without, 2, "fixture: the bookmark and the outline's entry are offered without it: " + without.join(" | "));
            assert.isOk(wv._wvDomPointToAnchor(shown, at), "fixture: and the point is taken");
            await inner._setReadingMode(true, true);
            const sdt = await wvT.waitFor(() => { const v = inner._primarySDTView; return v && v._iframeWindow && v._iframeWindow.document.body && boxOf(v._iframeWindow.document, WORDS) ? v : null; }, 60000, 200);
            assert.isOk(sdt, "fixture: Reading Mode shows the text");
            await wvT.sleep(500);   // fixed-wait: its layout.
            for (const c of [at, pointOf(sdt)]) {
                assert.isNull(wv._wvDomPointToAnchor(shown, c), "no point is taken");
                assert.deepEqual(positions(c), []);
            }
            await inner._setReadingMode(true, false);
            assert.isOk(await wvT.waitFor(() => (!inner._primarySDTView ? true : null), 10000, 100), "fixture: Reading Mode is off");
            assert.deepEqual(positions(pointOf(base)), without);
        });
    });
});
