/* global describe, it, before, after, beforeEach, afterEach, assert, Zotero, Components, PathUtils, IOUtils, wvT */

// The text an outline entry, a bookmark or a link is made from is the text the user has selected, in the pane they
// are in: the second pane of a split reader's was not seen, and Reading Mode's gave way to an older one (rolling
// review 12271405-1, I1 to I3, M3 to M5; 2026-12-27). Selections here are real presses on real text, Reading
// Mode's set by script; the words are invented.
describe("Weavero — the selection is the user's, in the pane they are in", function () {
    this.timeout(180000);
    const Cu = Components.utils;
    const LINES = ["Alphaword opens the first line", "Betaword opens the second line", "Gammaword opens the third line"];
    let wv, pdf = null, reader = null, ir = null, idoc = null;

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
    const rangesOf = (v) => { const r = v && v._selectionRanges; return r && r.length && !r[0].collapsed ? String(r[0].text || "") : ""; };
    const clearAll = () => { for (const v of [ir._primaryView, ir._secondaryView]) { try { if (v) v.clearSelection(); } catch (e) {} } };
    const menu = () => {
        const items = [];
        wv._wvReaderViewContextMenu({ reader, params: {}, append: (...l) => items.push(...l) });
        return items;
    };
    const entryOf = (items, label) => { const it = items.find((i) => i && i.label === label); assert.isOk(it, "the menu has \"" + label + "\": " + items.map((i) => i && i.label).join(" | ")); return it; };
    const OUTLINE = "Add Selected Text to Outline", BOOKMARK = "Add Selected Text to Bookmarks";
    /** What the store of outlines or bookmarks is given while `run` runs: `{title, position}`. */
    async function kept(what, run, ms) {
        const m = what === "outline" ? "_wvOutlineInsertEntry" : "_bmReaderAdd";
        const got = [], own = Object.prototype.hasOwnProperty.call(wv, m), was = wv[m];
        wv[m] = function (_lib, _key, rec) { got.push({ title: rec.title || rec.label, position: rec.position, pageLabel: rec.pageLabel }); return Promise.resolve(null); };
        try {
            await run();
            await wvT.waitFor(() => (got.length ? true : null), ms || (what === "outline" ? 20000 : 5000), 50);
        }
        finally { if (own) wv[m] = was; else delete wv[m]; }
        return got;
    }
    const masked = () => idoc.querySelectorAll("#wv-outline-sel-suppress").length;
    const escape = () => { try { idoc.dispatchEvent(new idoc.defaultView.KeyboardEvent("keydown", { key: "Escape", bubbles: true })); } catch (e) {} };
    async function split() {
        ir.toggleHorizontalSplit(true);
        assert.isOk(await wvT.waitFor(() => (ready(ir._secondaryView) && ready(ir._primaryView) ? true : null), 30000, 100), "fixture: two panes with their text");
        await wvT.sleep(800);   // fixed-wait: both panes laid out again.
    }
    async function unsplit() {
        try { ir.disableSplitView(); } catch (e) {}
        await wvT.waitFor(() => (!ir._secondaryView ? true : null), 5000, 50);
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
        for (const m of ["_wvOutlineReadSelection", "_wvReaderViewContextMenu", "_wvOutlineAddFromSelection", "_wvReaderAddSelectedText", "_wvOutlineArmSelectRegion",
            "_wvOutlineArmPinPlacement", "_wvBmAddWithSelection", "_wvOutlineEditPositionDialog", "_wvOutlineInsertEntry", "_bmReaderAdd"]) wvT.method(m);
        const path = PathUtils.join(PathUtils.tempDir, "wv-sel-pane-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, textPDF());
        pdf = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path) });
        try { await IOUtils.remove(path); } catch (e) {}
        reader = await wvT.openReaderTab(pdf.id);
        ir = await wvT.waitFor(() => (reader._internalReader && ready(reader._internalReader._primaryView) ? reader._internalReader : null), 30000, 100);
        assert.isOk(ir, "fixture: the PDF and its text");
        idoc = reader._iframeWindow.document;
    });
    after(async function () {
        try { if (reader) await wvT.closeReaderTab(reader); } catch (e) {}
        await wvT.erase(pdf);
    });
    beforeEach(() => { clearAll(); });
    afterEach(() => { escape(); clearAll(); for (const el of Array.from(idoc.querySelectorAll("#wv-outline-sel-suppress"))) el.remove(); });

    it("one pane: the word selected is the one kept", async function () {
        await pick(ir._primaryView, "Betaword");
        const got = await kept("outline", () => entryOf(menu(), OUTLINE).onCommand());
        assert.deepEqual(got.map((g) => g.title), ["Betaword"]);
        assert.isAbove(got[0].position.rects.length, 0);
    });

    describe("a reader split in two", function () {
        before(split);
        after(unsplit);

        // Not Weavero's: a press in one pane chooses no annotation, and Zotero says so to both, which drops the text
        // selected in each (reader.js setSelectedAnnotations, pdf-view.js setSelectedAnnotationIDs). If Zotero one day
        // keeps it, this says so and the cases below still hold.
        it("Zotero drops the first pane's selection when the user selects in the second", async function () {
            await pick(ir._primaryView, "Alphaword");
            assert.equal(rangesOf(ir._primaryView), "Alphaword", "the first pane's");
            await pick(ir._secondaryView, "Gammaword");
            assert.equal(rangesOf(ir._secondaryView), "Gammaword", "the second pane's");
            assert.isFalse(ir._state.primary, "the user is in the second pane");
            assert.equal(rangesOf(ir._primaryView), "", "the first pane's is gone");
        });

        it("the outline, the bookmark and the link take the second pane's text when the user is there", async function () {
            await pick(ir._primaryView, "Alphaword");
            await pick(ir._secondaryView, "Gammaword");
            const o = await kept("outline", () => entryOf(menu(), OUTLINE).onCommand());
            const b = await kept("bookmark", () => entryOf(menu(), BOOKMARK).onCommand());
            const links = [], build = wv._wvBuildSelectionPosLink;
            wv._wvBuildSelectionPosLink = function (_base, sel) { links.push(sel && sel.text); return build.apply(this, arguments); };
            try { wv._viewContextHandlerImpl({ reader, params: { x: 0, y: 0 }, append: () => {} }); }
            finally { wv._wvBuildSelectionPosLink = build; }
            assert.deepEqual([o.map((g) => g.title), b.map((g) => g.title), links[0]], [["Gammaword"], ["Gammaword"], "Gammaword"], "outline, bookmark, link");
        });

        it("and the first pane's when they go back to it", async function () {
            await pick(ir._secondaryView, "Gammaword");
            await pick(ir._primaryView, "Betaword");
            const o = await kept("outline", () => entryOf(menu(), OUTLINE).onCommand());
            assert.deepEqual(o.map((g) => g.title), ["Betaword"]);
        });

        for (const [name, which, word] of [["first", "_primaryView", "Alphaword"], ["second", "_secondaryView", "Gammaword"]]) {
            it("\"Select text…\" takes a selection made in the " + name + " pane", async function () {
                const got = await kept("bookmark", async () => { wv._wvBmAddWithSelection(reader, idoc); await pick(ir[which], word); });
                assert.deepEqual(got.map((g) => g.title), [word]);
                assert.isOk(await wvT.waitFor(() => (masked() === 0 ? true : null), 4000, 100), "the highlight popup may show again");
            });
            it("a pin is dropped by a click in the " + name + " pane", async function () {
                const at = [];
                wv._wvOutlineArmPinPlacement(reader, idoc, (pageIndex, x, y) => at.push([pageIndex, x, y]));
                const w = ir[which]._iframeWindow, b = boxOf(w.document, word);
                w.focus();
                mouse(w, b.left + 2, b.top + b.height / 2, 1);
                await wvT.waitFor(() => (at.length ? true : null), 3000, 50);
                assert.lengthOf(at, 1, "one pin");
                assert.equal(at[0][0], 0, "page 1");
                assert.approximately(at[0][1], 62, 6, "where the word begins");
                for (const v of [ir._primaryView, ir._secondaryView]) assert.isNull(v._iframeWindow.document.querySelector(".wv-pin-ghost"), "no pin left at the pointer");
            });
        }
    });

    describe("one mode at a time (M3)", function () {
        it("a pin asked for ends \"Select text…\": the double-click after it adds no bookmark", async function () {
            let pins = 0;
            const got = await kept("bookmark", async () => {
                wv._wvBmAddWithSelection(reader, idoc);
                assert.equal(masked(), 1, "fixture: the popup is hidden while the text is awaited");
                wv._wvOutlineArmPinPlacement(reader, idoc, () => { pins++; });
                assert.equal(masked(), 0, "the popup is back when the mode ends");
                await pick(ir._primaryView, "Betaword");
            }, 800);
            assert.deepEqual([pins, got.length], [1, 0], "pins, bookmarks");
        });
        it("\"Select text…\" asked for ends the pin", async function () {
            let pins = 0;
            const got = await kept("bookmark", async () => {
                wv._wvOutlineArmPinPlacement(reader, idoc, () => { pins++; });
                wv._wvBmAddWithSelection(reader, idoc);
                assert.isNull(ir._primaryView._iframeWindow.document.querySelector(".wv-pin-ghost"), "no pin at the pointer");
                await pick(ir._primaryView, "Betaword");
            });
            assert.deepEqual([pins, got.map((g) => g.title)], [0, ["Betaword"]], "pins, bookmarks");
        });
    });

    it("a pin asked for right after a selection was taken does not keep the popup away", async function () {
        await kept("bookmark", async () => { wv._wvBmAddWithSelection(reader, idoc); await pick(ir._primaryView, "Betaword"); });
        wv._wvOutlineArmPinPlacement(reader, idoc, () => {});
        assert.isOk(await wvT.waitFor(() => (masked() === 0 ? true : null), 4000, 100), "the popup may show again");
    });

    describe("Reading Mode", function () {
        let sdt = null;
        before(async function () {
            await pick(ir._primaryView, "Alphaword");   // the older selection, under Reading Mode
            sdt = await readingMode(true);
        });
        after(async function () { await readingMode(false); });

        it("the outline and the bookmark take Reading Mode's text, not the one selected before it (I1)", async function () {
            await pickThere(sdt, "Gammaword");
            const o = await kept("outline", () => entryOf(menu(), OUTLINE).onCommand());
            const b = await kept("bookmark", () => entryOf(menu(), BOOKMARK).onCommand());
            assert.deepEqual([o.map((g) => g.title), b.map((g) => g.title)], [["Gammaword"], ["Gammaword"]], "outline, bookmark");
            for (const g of [o[0], b[0]]) {
                assert.equal(g.position.pageIndex, 0);
                assert.approximately(g.position.rects[0][1], 580, 12, "the third line's height on the page");
            }
        });

        it("Bookmarks, \"Select text…\" takes a selection of Reading Mode's, and the popup comes back (I3)", async function () {
            try { waived(sdt._iframeWindow).getSelection().removeAllRanges(); } catch (e) {}
            await wvT.sleep(200);   // fixed-wait: the reader hears that nothing is selected.
            const got = await kept("bookmark", async () => { wv._wvBmAddWithSelection(reader, idoc); await pickThere(sdt, "Betaword"); });
            assert.deepEqual(got.map((g) => g.title), ["Betaword"]);
            assert.approximately(got[0].position.rects[0][1], 640, 12, "the second line's height on the page");
            assert.isOk(await wvT.waitFor(() => (masked() === 0 ? true : null), 4000, 100), "the highlight popup may show again");
        });

        it("Escape in Reading Mode's text ends it, and the popup comes back (I3)", async function () {
            try { waived(sdt._iframeWindow).getSelection().removeAllRanges(); } catch (e) {}
            wv._wvBmAddWithSelection(reader, idoc);
            assert.equal(masked(), 1, "fixture: the mode waits");
            // Sent to the text itself: without a shown window it has no focus, and a real key goes where that is.
            const w = waived(sdt._iframeWindow);
            const ev = new w.KeyboardEvent("keydown", Cu.cloneInto({ key: "Escape", bubbles: true, cancelable: true }, w));
            assert.deepEqual([ev.key, ev.bubbles], ["Escape", true], "fixture: the page can read the key");
            let heard = 0;
            const hear = () => { heard++; }, d = Cu.unwaiveXrays(w).document;   // heard as Weavero hears it
            d.addEventListener("keydown", hear, true);
            w.document.body.dispatchEvent(ev);
            d.removeEventListener("keydown", hear, true);
            assert.equal(heard, 1, "fixture: the text's document hears it");
            await wvT.waitFor(() => (masked() === 0 ? true : null), 1500, 50);
            assert.equal(masked(), 0);
        });
    });

    describe("a web page: a selection the user has let go (M4)", function () {
        let snap = null, r2 = null, v2 = null, d2 = null;
        before(async function () {
            snap = await wvT.createTestSnapshotItem("wv-sel-gone");
            r2 = await wvT.openReaderTab(snap.id);
            v2 = await wvT.waitFor(() => { const v = r2._internalReader && r2._internalReader._primaryView; return v && v._iframeDocument && v._iframeDocument.body && String(v._iframeDocument.body.textContent).trim() ? v : null; }, 20000, 100);
            assert.isOk(v2, "fixture: the web page");
            d2 = r2._iframeWindow.document;
            await wvT.sleep(600);   // fixed-wait: Weavero's listeners on the page (they retry every 250 ms).
        });
        after(async function () { try { if (r2) await wvT.closeReaderTab(r2); } catch (e) {} await wvT.erase(snap); });
        /** Select the page's first text; returns the selection. */
        async function select() {
            const d = v2._iframeDocument, walk = d.createTreeWalker(d.body, 4);
            let n = walk.nextNode();
            while (n && String(n.data).trim().length < 4) n = walk.nextNode();
            assert.isOk(n, "fixture: a text");
            const s = v2._iframeWindow.getSelection(), r = d.createRange();
            r.selectNodeContents(n);
            s.removeAllRanges(); s.addRange(r);
            await wvT.sleep(500);   // fixed-wait: the 300 ms after which the selection is remembered.
            return s;
        }

        it("\"Select text…\" waits for a new one", async function () {
            (await select()).removeAllRanges();
            await wvT.sleep(200);   // fixed-wait: the page says it is gone.
            const taken = [];
            wv._wvOutlineArmSelectRegion(r2, d2, (s) => taken.push(s && s.text));
            try { assert.deepEqual(taken, [], "nothing is taken before the user selects"); }
            finally { d2.dispatchEvent(new d2.defaultView.KeyboardEvent("keydown", { key: "Escape", bubbles: true })); }
        });
        it("a selection still there is taken at once", async function () {
            await select();
            const taken = [];
            wv._wvOutlineArmSelectRegion(r2, d2, (s) => taken.push(s && s.text));
            assert.lengthOf(taken, 1);
            assert.isOk(taken[0]);
        });
        it("the one the right-click on an entry has just cleared is the entry's, an older one is not", async function () {
            wvT.method("_wvSelectionAtMenu");
            const s = await select(), text = String(s).replace(/\s+/g, " ").trim();
            s.removeAllRanges();
            await wvT.sleep(100);   // fixed-wait: the page says it is gone.
            const now = wv._wvSelectionAtMenu(r2);
            assert.equal(now && now.text, text, "just cleared");
            await wvT.sleep(1800);   // fixed-wait: past the 1.5 s a right-click may take.
            assert.isNull(wv._wvSelectionAtMenu(r2), "let go a while ago");
        });
    });

    describe("a web page in Reading Mode", function () {
        const WORD = "paragraph";
        let page = null, shown = null, base = null, inner = null, sdt = null;
        before(async function () {
            // A page saved from the web: Zotero makes Reading Mode's text for no other (item.js isSnapshotAttachment).
            page = await Zotero.Attachments.importFromSnapshotContent({ url: "https://example.com/wv-sel-rm.html", snapshotContent: wvT.minimalSnapshotHTML("wv-sel-rm") });
            shown = await wvT.openReaderTab(page.id);
            base = await wvT.domViewOf(shown, "WV-TEST first paragraph");
            assert.isOk(base, "fixture: the page is shown");
            inner = waived(shown._internalReader);
            await inner._setReadingMode(true, true);
            sdt = await wvT.waitFor(() => { const v = inner._primarySDTView; return v && !inner._state.readingModeLoading && v._iframeWindow && v._iframeWindow.document.body && boxOf(v._iframeWindow.document, WORD) ? v : null; }, 60000, 200);
            assert.isOk(sdt, "fixture: Reading Mode shows the text");
            await wvT.sleep(500);   // fixed-wait: its layout.
        });
        after(async function () {
            try { if (inner) await inner._setReadingMode(true, false); } catch (e) {}
            try { if (shown) await wvT.closeReaderTab(shown); } catch (e) {}
            await wvT.erase(page);
        });

        it("the text selected is offered to the outline and the bookmarks, with its place in the page", async function () {
            await pickThere(sdt, WORD);
            const items = [];
            wv._wvReaderViewContextMenu({ reader: shown, params: {}, append: (...l) => items.push(...l) });
            const o = await kept("outline", () => entryOf(items, OUTLINE).onCommand());
            const b = await kept("bookmark", () => entryOf(items, BOOKMARK).onCommand());
            assert.deepEqual([o.map((g) => g.title), b.map((g) => g.title)], [[WORD], [WORD]], "outline, bookmark");
            for (const g of [o[0], b[0]]) {
                assert.isOk(g.position && g.position.type, "a place a web page can find again");
                const r = waived(base).toDisplayedRange(Cu.cloneInto(g.position, waived(shown._iframeWindow)));
                assert.equal(String(r), WORD, "the page itself, without Reading Mode, finds the same word there");
            }
        });
    });

    describe("the Edit Position window's keys (M5)", function () {
        const open = async (el, key) => {
            let answer = /** @type {any} */ ("open");
            wv._wvOutlineEditPositionDialog(idoc, 1, false, 1).then((r) => { answer = r; });
            const dlg = await wvT.waitFor(() => idoc.querySelector(".wv-bm-url-dialog"), 3000, 50);
            assert.isOk(dlg, "fixture: the window");
            const t = el(dlg);
            t.focus();
            wvT.realKey(idoc.defaultView, key);
            await wvT.waitFor(() => (answer !== "open" ? true : null), 2000, 50);
            const left = idoc.querySelector(".wv-bm-url-dialog-backdrop");
            if (left) left.remove();
            return answer;
        };
        const button = (ok) => (dlg) => [...dlg.querySelectorAll(".wv-bm-url-dialog-btns button")].find((b) => b.classList.contains("wv-bm-url-dialog-btn-primary") === ok);
        it("Enter on Cancel cancels", async function () { assert.isNull(await open(button(false), "Enter")); });
        it("Enter on OK, and in the page's field, saves", async function () {
            assert.deepEqual(await open(button(true), "Enter"), { page: 1, bottom: false }, "on OK");
            assert.deepEqual(await open((d) => d.querySelector("input"), "Enter"), { page: 1, bottom: false }, "in the field");
        });
    });
});
