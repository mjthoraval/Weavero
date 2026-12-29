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
        for (const m of ["_wvReaderViewContextMenu", "_wvOutlineAddFromSelection", "_wvOutlineInsertEntry", "_wvReadingModeActive"]) wvT.method(m);
        const path = PathUtils.join(PathUtils.tempDir, "wv-sel-pane-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, textPDF());
        pdf = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path) });
        try { await IOUtils.remove(path); } catch (e) {}
        reader = await wvT.openReaderTab(pdf.id);
        ir = await wvT.waitFor(() => (reader._internalReader && ready(reader._internalReader._primaryView) ? reader._internalReader : null), 30000, 100);
        assert.isOk(ir, "fixture: the PDF and its text");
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

        it("nothing selected there: the older one is not taken instead", async function () {
            waived(sdt._iframeWindow).getSelection().removeAllRanges();
            const got = await kept(() => wv._wvOutlineAddFromSelection(reader), 1500);
            assert.deepEqual(got.map((g) => g.title), []);
        });
    });
});
