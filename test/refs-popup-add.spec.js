/* global describe, it, before, after, afterEach, assert, Zotero, Services, PathUtils, IOUtils, Cu, InspectorUtils, wvT */

// The citation popup's Add button (MJT 2026-12-31 06:36, "Build A & B", on the page of every place where a paper can be added): beside
// the globe, on the row of a reference none of your libraries has, as in References. The popup stays as calm as it was: nothing new is
// shown at rest, a press leaves it open, and what the button adds is read once, when its row is drawn. What Zotero looks up is answered
// here: nothing goes online.

describe("Weavero — the citation popup: Add beside the globe", function () {
    this.timeout(90000);
    const DARK = "ui.systemUsesDarkTheme";
    const DOI = (k) => "10.5555/wv-pa-" + k;
    const ENTRIES = [
        ["Tavenor, A. 2004 Falling films at high speed.", "J. Imagined Flow 51, 483. doi:" + DOI("have")],
        ["Hollis, B. & Quistram, C. 2002 Drop impact on soft substrates.", "Invented Letters 8, 101. doi:" + DOI("lack")],
        ["Zellerby, D. 2009 Wetting of rough walls.", "Fluid Tales 3, 7. arXiv:2101.09931."],
    ];
    const N = ENTRIES.length;
    let wv, win, doc, citing, citingAtt, reader, origSearch, origFind, unroom;
    const made = [], looked = [];
    const plain = (s) => String(s || "").replace(/[\u2068\u2069]/g, "");
    const panel = (w) => (w || win).document.getElementById("wv-am-panel");

    /** Zotero's lookup of an identifier, answered at once: the record of that DOI or arXiv number. */
    class FakeSearch {
        setIdentifier(id) { this.id = id; }
        async getTranslators() { return [{ label: "WV-TEST pa fake translator" }]; }
        setTranslator() {}
        async translate() {
            const v = this.id.DOI || this.id.arXiv;
            looked.push(v);
            return [{ itemType: this.id.arXiv ? "preprint" : "journalArticle", title: "WV-TEST pa added " + v, DOI: this.id.DOI || "10.48550/arXiv." + v, creators: [], tags: [], notes: [], attachments: [] }];
        }
    }

    function fixturePDF() {
        const esc = (s) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
        const put = (x, y, size, t) => "BT /F1 " + size + " Tf " + x + " " + y + " Td (" + esc(t) + ") Tj ET\n";
        let p1 = put(72, 740, 14, "WV-TEST popup add"), y = 700;
        for (const t of ["Films were studied before [1], and drops fall on gels [2].", "Rough walls are wet slowly [3].", "All three agree [1, 2, 3]."]) { p1 += put(72, y, 10, t); y -= 14; }
        let p2 = put(72, 740, 12, "References");
        y = 715;
        ENTRIES.forEach(([a, c], i) => { p2 += put(72, y, 9, "[" + (i + 1) + "]") + put(90, y, 9, a); y -= 11; p2 += put(90, y, 9, c); y -= 15; });
        const page = (k) => "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents " + k + " 0 R >>";
        const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>", page(6), page(7),
            "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
            "<< /Length " + p1.length + " >>\nstream\n" + p1 + "endstream", "<< /Length " + p2.length + " >>\nstream\n" + p2 + "endstream"];
        let body = "%PDF-1.4\n";
        const offs = [];
        objs.forEach((o, i) => { offs.push(body.length); body += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
        const xref = body.length;
        return body + "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n" + offs.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("")
            + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
    }
    async function article(fields, last) {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = Zotero.Libraries.userLibraryID;
        for (const k of Object.keys(fields)) it.setField(k, fields[k]);
        it.setCreators([{ creatorType: "author", lastName: last, firstName: "A." }]);
        await it.saveTx();
        made.push(it);
        return it;
    }

    /** The citation popup of reader `rd`, as test/refs.spec.js opens it. */
    async function popupOf(rd) {
        // In a window of its own, Zotero 10 gives the reader before it is made.
        assert.isOk(await wvT.waitFor(() => (rd._internalReader ? true : null), 30000, 50), "the reader made");
        const ir = Cu.waiveXrays(rd._internalReader);
        const pv = await wvT.waitFor(() => { try { const v = ir._primaryView; return v && v._iframeWindow.PDFViewerApplication.pdfViewer.pagesCount === 2 && v._pdfPages[0] ? v : null; } catch (e) { return null; } }, 30000);
        assert.isOk(pv, "the PDF opened");
        const p = {
            ir, pv, el: () => rd._iframeWindow.document.querySelector(".citation-popup"),
            state: () => { try { return ir._state.primaryViewOverlayPopup || null; } catch (e) { return null; } },
            rows: () => { const e = p.el(); return e ? Array.from(e.querySelectorAll(".reference-row")) : []; },
            row: (k) => { const st = p.state(), rs = p.rows(); if (!st) return null; for (let i = 0; i < st.references.length; i++) if (String(st.references[i].text).includes(ENTRIES[k][0].slice(0, 14))) return rs[i]; return null; },
            acts: (k) => Array.from(p.row(k).querySelectorAll(":scope > .wv-refs-ctl .wv-refs-btn")).map((b) => b.getAttribute("data-wv-refs-act")),
            btn: (k, act) => p.row(k).querySelector(':scope > .wv-refs-ctl .wv-refs-btn[data-wv-refs-act="' + act + '"]'),
            kind: (k) => { const m = p.row(k).querySelector(":scope > .wv-refs-row-mark"); return m && m.getAttribute("data-wv-refs-kind"); },
            overlay: (is) => wvT.waitFor(() => { try { return Array.from(pv._pdfPages[0].overlays).find((o) => o && o.type === "citation" && o.references && is(o.references)) || null; } catch (e) { return null; } }, 30000, 200),
            close: async () => { try { pv._onSetOverlayPopup(null); } catch (e) {} await wvT.waitFor(() => !p.state() && !p.el(), 5000, 50); },
            /** Opened and drawn; again when Zotero 11 closed it because it composed the page again. `is`: which citation. */
            open: async (is, n) => {
                const end = Date.now() + 20000;
                for (;;) {
                    await p.close();
                    const o = await p.overlay(is);
                    assert.isOk(o, "fixture: the citation");
                    if (typeof pv._openOverlayPopup === "function") await pv._openOverlayPopup(o);
                    else {
                        const Wx = Cu.waiveXrays(rd._iframeWindow), popup = Wx.Object.assign(new Wx.Object(), o);
                        popup.rect = Cu.cloneInto(Array.from(pv.getClientRect(o.position.rects[0], o.position.pageIndex)), Wx);
                        pv._selectedOverlay = o;
                        pv._onSetOverlayPopup(popup);
                    }
                    const got = await wvT.waitFor(() => (p.rows().length === n && p.rows().every((r) => r.querySelector(".wv-refs-ctl, .wv-refs-row-mark, .wv-refs-pcard")) ? true : null), 6000, 30);
                    if (got) return;
                    assert.isBelow(Date.now(), end, "the popup drawn: " + p.rows().length + " rows");
                }
            },
            all: () => p.open((r) => r.length === N, N),
            one: (k) => p.open((r) => r.length === 1 && String(r[0].text).includes(ENTRIES[k][0].slice(0, 14)), 1),
            press: (b) => { const iw = rd._iframeWindow, PE = iw.PointerEvent || iw.MouseEvent; b.dispatchEvent(new PE("pointerdown", Cu.cloneInto({ bubbles: true, cancelable: true, button: 0, pointerType: "mouse" }, iw))); },
        };
        return p;
    }
    let P;

    /** The Add popup of window `w`, over: its paper saved. */
    const saved = (n, w) => wvT.waitFor(() => (looked.length === n && panel(w) && /Saved to/.test(plain(panel(w).textContent)) ? true : null), 20000, 50);
    async function clean() {
        try { await P.close(); } catch (e) {}
        const p = panel();
        if (p) { p.hidePopup(); p.remove(); }
        // The same paper is added again by the next case: not to be taken for the browser's copy of this one's.
        wv._wvAmFoldReset();
        const s = /** @type {any} */ (new Zotero.Search());
        s.libraryID = Zotero.Libraries.userLibraryID;
        s.addCondition("title", "contains", "WV-TEST pa added");
        for (const it of await /** @type {any} */ (Zotero.Items).getAsync(await s.search())) await it.eraseTx();
        looked.length = 0;
        if (wv._wvRefsIx) { await wvT.waitFor(() => (wv._wvRefsFlushT || (wv._wvRefsPending && wv._wvRefsPending.size) ? true : null), 1500, 20); await wv._wvRefsFlush(); }
    }

    before(async function () {
        made.length = 0;   // a rerun alone runs this again: the first pass's are erased
        wv = wvT.plugin();
        for (const m of ["_wvRefsDecorate", "_wvRefsAddIds", "_wvAmAdd", "_wvAmRowButton", "_wvRefsEntries"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        unroom = await wvT.room(win, 1500, 1000);
        await win.ZoteroPane.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
        origSearch = Zotero.Translate.Search;
        Zotero.Translate.Search = FakeSearch;
        origFind = Zotero.Attachments.addAvailableFile;
        Zotero.Attachments.addAvailableFile = async () => false;
        citing = await article({ title: "WV-TEST popup add", date: "2026" }, "Hollinsworth");
        await article({ title: "Falling films at high speed", date: "2004", DOI: DOI("have"), publicationTitle: "J. Imagined Flow" }, "Tavenor");
        const path = PathUtils.join(PathUtils.tempDir, "wv-pa-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, fixturePDF());
        citingAtt = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: citing.id });
        made.push(citingAtt);
        await IOUtils.remove(path);
        if (wv._wvRefsIx) await wv._wvRefsFlush();
        reader = await wvT.openReaderTab(citingAtt.id);
        P = await popupOf(reader);
        assert.lengthOf(await wv._wvRefsEntries(citingAtt.id), N, "fixture: the reference list");
    });
    after(async function () {
        try { await clean(); } catch (e) {}
        try { wvT.closeReaderTab(reader); } catch (e) {}
        if (origSearch) Zotero.Translate.Search = origSearch;
        if (origFind) Zotero.Attachments.addAvailableFile = origFind;
        try { wv._wvAmFoldReset(); Services.prefs.clearUserPref(DARK); } catch (e) {}
        await wvT.erase(...made.slice().reverse());
        try { if (unroom) await unroom(); } catch (e) {}
        try { win.Zotero_Tabs.select("zotero-pane"); } catch (e) {}
    });
    afterEach(clean);

    async function shots(name) {
        if (!Services.env.exists("WV_TEST_OUT")) return;
        const dir = PathUtils.join(Services.env.get("WV_TEST_OUT"), "popupadd");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        try {
            for (const dark of [0, 1]) {
                Services.prefs.setIntPref(DARK, dark);
                await wvT.sleep(500);   // fixed-wait: the theme settles before the picture.
                const f = reader._iframe.getBoundingClientRect(), r = P.el().getBoundingClientRect(), bmp = await wvT.picture(win, new win.DOMRect(f.left + r.left - 8, f.top + r.top - 8, r.width + 16, r.height + 16), 2);
                const c = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
                c.width = bmp.width; c.height = bmp.height;
                c.getContext("2d").drawImage(bmp, 0, 0);
                const blob = await new Promise((res) => c.toBlob(res, "image/png"));
                await IOUtils.write(PathUtils.join(dir, name + (dark ? "-dark" : "-light") + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), new Uint8Array(await blob.arrayBuffer()));
            }
        }
        finally { Services.prefs.clearUserPref(DARK); }
    }

    it("the two references you do not have: Add, then the globe, over the end of the line on hover only; the one you have keeps its own buttons", async function () {
        await P.all();
        assert.deepEqual([P.acts(1), P.acts(2)], [["add", "web"], ["add", "web"]]);
        assert.notInclude(P.acts(0), "add");
        const b = P.btn(1, "add"), g = P.btn(1, "web"), row = P.row(1), view = row.ownerDocument.defaultView, ctl = b.parentElement;
        assert.equal(plain(b.getAttribute("title")), "Add to “My Library”", "References' words");
        assert.isOk(b.querySelector("svg"), "its icon");
        assert.equal(b.getAttribute("role"), "button");
        assert.equal(view.getComputedStyle(ctl).opacity, "0", "nothing seen at rest");
        const h0 = row.getBoundingClientRect().height, popH = P.el().offsetHeight;
        InspectorUtils.addPseudoClassLock(row, ":hover");
        try {
            assert.equal(view.getComputedStyle(ctl).opacity, "1");
            const [a, w, r, i] = [b, g, row, b.querySelector("svg")].map((x) => x.getBoundingClientRect());
            assert.isAtMost(a.right, w.left + 0.5, "Add before the globe");
            assert.isAtMost(w.right, r.right + 0.5, "inside the row");
            assert.approximately(a.top, w.top, 0.5, "on one line");
            assert.approximately(a.height, w.height, 0.5);
            assert.isAtMost(Math.abs((a.left + a.right) / 2 - (i.left + i.right) / 2), 0.5, "the icon in the middle of its button");
            assert.isAtMost(Math.abs((a.top + a.bottom) / 2 - (i.top + i.bottom) / 2), 0.5);
            assert.deepEqual([row.getBoundingClientRect().height, P.el().offsetHeight], [h0, popH], "nothing moves");
            await shots("several");
        }
        finally { InspectorUtils.removePseudoClassLock(row, ":hover"); }
    });

    it("a press adds that paper: the popup stays, the Add popup is Zotero's window's, and the row becomes one you have", async function () {
        await P.all();
        P.press(P.btn(1, "add"));
        assert.isOk(await saved(1), "added: " + plain(panel() && panel().textContent));
        assert.deepEqual(looked, [DOI("lack")]);
        assert.isOk(P.state(), "the citation popup is still there");
        assert.isOk(await wvT.waitFor(() => (P.row(1) && P.kind(1) === "nopdf" ? true : null), 10000, 50), "its mark: " + P.kind(1));
        assert.notInclude(P.acts(1), "add");
        assert.deepEqual(P.acts(2), ["add", "web"], "its neighbour is as it was");
    });

    it("two quick presses add it once", async function () {
        await P.all();
        const b = P.btn(2, "add");
        P.press(b);
        P.press(b);
        assert.isOk(await saved(1), "added");
        await wvT.sleep(300);   // fixed-wait: a second lookup would start at once.
        assert.deepEqual(looked, ["2101.09931"]);
    });

    it("a citation of one reference you do not have: the same two buttons", async function () {
        await P.one(1);
        assert.deepEqual(P.acts(1), ["add", "web"]);
        InspectorUtils.addPseudoClassLock(P.row(1), ":hover");
        try { await shots("one"); }
        finally { InspectorUtils.removePseudoClassLock(P.row(1), ":hover"); }
        P.press(P.btn(1, "add"));
        assert.isOk(await saved(1), "added");
    });

    it("by the keyboard: Tab enters the popup, the arrows reach Add, Enter adds", async function () {
        await P.one(2);
        const rdoc = P.row(2).ownerDocument, iw = rdoc.defaultView;
        const key = (k) => (rdoc.activeElement || rdoc.body).dispatchEvent(new iw.KeyboardEvent("keydown", Cu.cloneInto({ key: k, bubbles: true, cancelable: true }, iw)));
        rdoc.querySelector("#primary-view > iframe").focus();
        key("Tab");
        for (let i = 0; i < 4 && rdoc.activeElement !== P.btn(2, "add"); i++) key("ArrowRight");
        assert.equal(rdoc.activeElement, P.btn(2, "add"), "the focus is on Add");
        key("Enter");
        assert.isOk(await saved(1), "added");
        assert.deepEqual(looked, ["2101.09931"]);
    });

    it("what the button adds is read once for a row, not at each look at an open popup; the time to draw the popup", async function () {
        // The popup's rows alone: the References section beside it reads its own.
        const proto = Object.getPrototypeOf(wv);
        let n = 0, elsewhere = 0, inRow = 0;
        wv._wvRefsRowSet = function (...a) { inRow++; try { return proto._wvRefsRowSet.apply(this, a); } finally { inRow--; } };
        wv._wvRefsAddIds = function (...a) { if (inRow) n++; else elsewhere++; return proto._wvRefsAddIds.apply(this, a); };
        try {
            await P.all();
            assert.isAtMost(n, 2 * 2, "two rows, drawn at most twice (before and after the list is known); elsewhere " + elsewhere);
            const was = n;
            for (let i = 0; i < 10; i++) wv._wvRefsDecorate(reader, P.el());
            assert.equal(n, was, "ten more looks read nothing again");
            const times = [];
            for (let i = 0; i < 20; i++) {
                for (const c of P.el().querySelectorAll(".wv-refs-ctl")) c.remove();
                const t = win.performance.now();
                wv._wvRefsDecorate(reader, P.el());
                times.push(win.performance.now() - t);
            }
            times.sort((a, b) => a - b);
            this.test.title += " [" + times[10].toFixed(1) + " ms in the middle, " + times[19].toFixed(1) + " at most, of 20]";
        }
        finally { delete wv._wvRefsAddIds; delete wv._wvRefsRowSet; }
    });

    it("in a reader's own window: the button, and the Add popup over that window", async function () {
        // A document that no tab holds: for one that is open, Zotero 11 answers with its tab, in the main window.
        const path = PathUtils.join(PathUtils.tempDir, "wv-pa-own-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, fixturePDF());
        const other = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: citing.id });
        made.push(other);
        await IOUtils.remove(path);
        const rd = /** @type {any} */ (await Zotero.Reader.open(other.id, null, { openInWindow: true }));
        const w = rd._window;
        assert.isTrue(!!w && w !== win, "fixture: a window that is not the main one");
        try {
            const p2 = await popupOf(rd);
            await p2.all();
            assert.deepEqual(p2.acts(1), ["add", "web"]);
            p2.press(p2.btn(1, "add"));
            assert.isOk(await saved(1, w), "added");
            assert.notOk(panel(), "not over the main window: " + plain(panel() && panel().textContent));
            await p2.close();
        }
        finally {
            try { rd.close(); } catch (e) {}
            await wvT.waitFor(() => (w.closed ? true : null), 8000, 50);
        }
    });
});
