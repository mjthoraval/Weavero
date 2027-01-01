/* global describe, it, before, after, assert, Zotero, Components, PathUtils, IOUtils, wvT */

// The words of a link's preview act as on the page (src/modules/preview-live.ts; MJT 2026-12-30 11:22, "the coloring and popups do not work
// in the popups produced by Zotero"): their colours, their own popup over the preview, their click, and nothing of it left behind.
//
// The PDF is written here: page 1 has a link to page 8, never drawn; page 8 names a citation, a section, and a web address. The citation's
// area is put in the page's data by hand, in Zotero's own shape (reader semantic-overlays.mjs): whether Zotero reads one in a made-up PDF
// is its affair. The popups are opened as a hover does, the pointer moved by events in the reader's page.

describe("Weavero — the words of a link preview act as on the page", function () {
    this.timeout(180000);
    const Cu = Components.utils, URL_ = "https://doi.org/10.1234/wv.prevlive";
    const LINK = [72, 697, 140, 709], ON = [72, 597, 140, 609], CITE = [72, 597, 170, 609], SECTION = [72, 557, 140, 569], WEB = [72, 517, 260, 529];
    let wv, reader, ir, pv, att;

    function pdf() {
        const line = (x, y, size, text) => "BT /F1 " + size + " Tf " + x + " " + y + " Td (" + text.replace(/[()\\]/g, "\\$&") + ") Tj ET\n";
        const N = 9, texts = Array.from({ length: N }, (_, i) => line(72, 740, 14, "WV-TEST preview words, page " + (i + 1)));
        texts[0] += line(72, 700, 10, "Appendix A holds the details.");
        texts[7] += line(72, 600, 10, "Doe & Roe (2017) measured it first.") + line(72, 560, 10, "Appendix B goes further.") + line(72, 520, 10, URL_);
        // Page 9 leads to page 7, and that one back to page 8: as many popups as one likes.
        texts[8] += line(72, 600, 10, "Appendix C is next.");
        texts[6] += line(72, 600, 10, "Appendix A again.");
        const o = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Count " + N + " /Kids [" + texts.map((_, i) => (4 + 2 * i) + " 0 R").join(" ") + "] >>", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"];
        const go = (rect, page, y) => "<< /Type /Annot /Subtype /Link /Rect [" + rect.join(" ") + "] /Border [0 0 0] /Dest [" + (4 + 2 * page) + " 0 R /XYZ 72 " + y + " 0] >>";
        const annots = { 0: [go(LINK, 7, 640)], 8: [go(ON, 6, 640)], 6: [go(ON, 7, 640)], 7: [go(SECTION, 8, 700), "<< /Type /Annot /Subtype /Link /Rect [" + WEB.join(" ") + "] /Border [0 0 0] /A << /S /URI /URI (" + URL_ + ") >> >>"] };
        texts.forEach((t, i) => {
            o.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents " + (5 + 2 * i) + " 0 R /Annots [" + (annots[i] || []).join(" ") + "] >>");
            o.push("<< /Length " + t.length + " >>\nstream\n" + t + "endstream");
        });
        let body = "%PDF-1.4\n", x = "xref\n0 " + (o.length + 1) + "\n0000000000 65535 f \n";
        o.forEach((s, i) => { x += String(body.length).padStart(10, "0") + " 00000 n \n"; body += (i + 1) + " 0 obj\n" + s + "\nendobj\n"; });
        return body + x + "trailer\n<< /Size " + (o.length + 1) + " /Root 1 0 R >>\nstartxref\n" + body.length + "\n%%EOF\n";
    }

    const idoc = () => reader._iframeWindow.document;
    const state = () => ir._state.primaryViewOverlayPopup || null;
    const second = () => idoc().querySelector(".wv-prevlive-second");
    const overs = () => Array.from(idoc().querySelectorAll(".wv-prevlive-second"));
    const zones = () => Array.from(idoc().querySelectorAll(".preview-popup:not(.wv-prevlive-second) .wv-prevlive-zone"));
    const dd = () => pv._documentData;
    const known = (i) => !!(dd() && dd()._pageValidation && dd()._pageValidation.has(i));
    const native = () => !!pv._iframeWindow.PDFViewerApplication.pdfViewer._pages[0].setTextColorRegions;
    const DEST = { pageIndex: 7, rects: [[72, 640, 72, 640]] };

    async function close() {
        pv._onSetOverlayPopup(null);
        assert.ok(await wvT.waitFor(() => !state() && !idoc().querySelector(".preview-popup"), 5000), "the preview closed");
    }
    /** The preview of page 1's link, as a hover leaves it: its picture asked of Zotero's renderer, handed to the reader's popup. */
    async function open() {
        await close();
        // A citation an earlier test put there (cite) stays in that table on Zotero 10.
        const left = pv._processedPageOverlays && pv._processedPageOverlays[7];
        if (left && Array.from(left).some((x) => x.type === "citation")) pv._processedPageOverlays[7] = Cu.cloneInto([], pv._iframeWindow).concat(...Array.from(left).filter((x) => x.type !== "citation"));
        // Zotero 10 has the links of every page in a table of its own; none, maybe, of a made-up PDF.
        for (const [i, r, to, y] of [[7, SECTION, 8, 700], [8, ON, 6, 640], [6, ON, 7, 640]]) if (pv._processedPageOverlays && !(pv._processedPageOverlays[/** @type {number} */ (i)] || []).length) pv._processedPageOverlays[/** @type {number} */ (i)] = Cu.cloneInto([{ type: "internal-link", source: "annotation", position: { pageIndex: i, rects: [r] }, destinationPosition: { pageIndex: to, rects: [[72, y, 72, y]] } }], pv._iframeWindow);
        const rwin = reader._iframeWindow, d = Cu.cloneInto(DEST, rwin), pic = Cu.waiveXrays(await pv._pdfRenderer.renderPreviewPage(d));
        const rect = Array.from(pv.getClientRect(Cu.cloneInto(LINK, rwin), 0)).map(Number);
        pv._onSetOverlayPopup(Cu.cloneInto({ type: "internal-link", source: "annotation", position: { pageIndex: 0, rects: [LINK] }, destinationPosition: DEST, rect, image: String(pic.image), width: pic.width, height: pic.height, x: pic.x, y: pic.y }, rwin));
        assert.ok(await wvT.waitFor(() => zones().length > 0, 15000), "areas over the preview");
        return pic;
    }
    /** Zotero's citation of page 8, in its data. */
    function cite() {
        const pg = pv._pdfPages[7], table = pv._processedPageOverlays;
        assert.ok(pg || table, "page 8 is known while its preview shows");
        const text = "Doe, J. and Roe, R. (2017) An invented paper. Journal of Tests 1, 1-9.";
        const o = Cu.cloneInto({ type: "citation", source: "sdt", position: { pageIndex: 7, rects: [CITE] }, references: [{ position: { pageIndex: 8, rects: [[72, 690, 400, 700]] }, text, chars: Array.from(text, (c) => ({ c })) }] }, pv._iframeWindow);
        const list = Cu.cloneInto([], pv._iframeWindow).concat(o, ...Array.from(pg ? pg.overlays : table[7]).filter((x) => x.type !== "citation"));
        if (pg) pg.overlays = list;
        else table[7] = list;
    }
    async function openWithCitation() {
        await open();
        const was = wv._wvPlLoad;
        cite();
        // The areas laid again, from the data as it is now.
        const inner = idoc().querySelector(".preview-popup .inner");
        inner.removeAttribute("data-wv-zones");
        wv._wvPreviewInjectZones(reader, pv, state(), 0, pv._wvPrevZonesSeq);
        assert.ok(await wvT.waitFor(() => zones().length >= 2, 8000), "the citation's area too: " + zones().length);
        assert.equal(wv._wvPlLoad, was);
    }
    const middle = (el) => { const b = el.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; };
    function send(el, type, more) {
        const w = reader._iframeWindow, [x, y] = middle(el), T = type.startsWith("pointer") ? w.PointerEvent : w.MouseEvent;
        el.dispatchEvent(new T(type, Cu.cloneInto(Object.assign({ clientX: x, clientY: y, bubbles: true, cancelable: true, composed: true, button: 0, buttons: 0, pointerType: "mouse", isPrimary: true, pointerId: 1 }, more), w)));
    }
    const hover = (el, on) => InspectorUtils[on ? "addPseudoClassLock" : "removePseudoClassLock"](el, ":hover");
    const leave = (el) => { const w = reader._iframeWindow; el.dispatchEvent(new w.PointerEvent("pointerleave", Cu.cloneInto({ bubbles: false, pointerType: "mouse" }, w))); };
    /** Escape, trusted (built outside the page), as the reader hears it: from the PDF's frame. */
    function escape() { const w = Cu.unwaiveXrays(pv._iframeWindow); w.document.body.dispatchEvent(new w.KeyboardEvent("keydown", Cu.cloneInto({ key: "Escape", code: "Escape", bubbles: true, cancelable: true, composed: true }, w))); }
    const wordOf = (el) => el.querySelector(".wv-prevlive-zone");
    /** `n` popups of Weavero's over the preview, each from the word of the one before, the pointer moved as by hand. */
    async function climb(n) {
        if (!state()) await open();
        for (let k = overs().length; k < n; k++) {
            const from = k ? overs()[k - 1] : idoc().querySelector(".preview-popup:not(.wv-prevlive-second)");
            const word = await wvT.waitFor(() => wordOf(from), 15000), im = from.querySelector("img"), kinds = (l) => (l ? Array.from(l).map((x) => x.type + ">" + (x.destinationPosition && x.destinationPosition.pageIndex) + "@" + Array.from(x.position.rects[0]).map((n) => Math.round(Number(n)))) : null);
            const seen = word ? "" : JSON.stringify({ img: im && [im.clientWidth, im.clientHeight, im.complete, im.naturalWidth], box: !!from.querySelector(".wv-preview-linkzones"), table: [6, 7, 8].map((i) => kinds((pv._processedPageOverlays || {})[i])), pages: [6, 7, 8].map((i) => kinds(pv._pdfPages[i] && pv._pdfPages[i].overlays)) });
            assert.ok(word, "a word that acts in popup " + (k + 1) + " " + seen);
            if (k) send(from, "pointermove");
            send(wordOf(from), "pointermove");
            assert.ok(await wvT.waitFor(() => overs().length === k + 1, 15000), "popup " + (k + 2) + ": " + overs().length);
        }
        assert.ok(await wvT.waitFor(() => wordOf(overs()[n - 1]), 15000), "its own word acts");
        return overs();
    }
    /** The area whose left edge and height stand for the page-8 rect `r`: they are laid out in the page's order. */
    function zoneAt(r) {
        const all = zones().map((z) => ({ z, top: parseFloat(z.style.top), w: parseFloat(z.style.width) })).sort((a, b) => a.top - b.top);
        const order = [CITE, SECTION].filter((q) => q === r || all.length > 1);
        return all[Math.max(0, order.indexOf(r))].z;
    }

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPlWire", "_wvPlFill", "_wvPlShut", "_wvPlClick", "_wvPreviewInjectZones"]) wvT.method(m);
        const path = PathUtils.join(PathUtils.tempDir, "wv-prevlive-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, pdf());
        att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path) });
        await IOUtils.remove(path);
        reader = await wvT.openReaderTab(att.id);
        ir = Cu.waiveXrays(reader._internalReader);
        assert.ok(await wvT.waitFor(() => { try { return ir._primaryView._iframeWindow.PDFViewerApplication.pdfViewer.pagesCount === 9; } catch (e) { return false; } }, 30000), "the PDF");
        pv = ir._primaryView;
        assert.ok(await wvT.waitFor(() => !!(pv._pdfPages && pv._pdfPages[0] && pv._pdfRenderer), 30000), "page 1's data");
        // Zotero 10 fills its table of links once, when it has read the whole PDF (pdf-view.js _initProcessedData): over the citation a
        // test had put there, one run in four. Asked again, the answer comes after its own.
        if (pv._processedPageOverlays) await Cu.waiveXrays(pv._iframeWindow.PDFViewerApplication).pdfDocument.getProcessedData();
        wv._wvPlWire(reader, pv);   // the tests ask the renderer itself, with no hover before
    });
    after(async function () {
        try { wvT.closeReaderTab(reader); } catch (e) { Zotero.logError(/** @type {Error} */ (e)); }
        await wvT.erase(att);
    });

    it("Zotero's drawing gets the page's colours: the words come out in them, and a failure leaves Zotero's picture", async function () {
        if (!native()) this.skip();   // version: Zotero 10's pdf.js colours no letters
        const win = Zotero.getMainWindow(), was = pv._getPageTextColorRegions, own = Object.prototype.hasOwnProperty.call(pv, "_getPageTextColorRegions");
        const draw = async () => String(Cu.waiveXrays(await pv._pdfRenderer.renderPreviewPage(Cu.cloneInto(DEST, reader._iframeWindow))).image);
        const pixels = async (src) => {
            const im = new win.Image();
            im.src = src;
            await im.decode();
            const c = /** @type {HTMLCanvasElement} */ (win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas"));
            c.width = im.naturalWidth; c.height = im.naturalHeight;
            const ctx = c.getContext("2d");
            ctx.drawImage(im, 0, 0);
            return { size: c.width + " x " + c.height, d: ctx.getImageData(0, 0, c.width, c.height).data };
        };
        /** Of the pixels of Zotero's own picture that are another colour in `b`: how many, and how many of them are clearly redder. Not how many
         *  are the red given: with the page zoomed out (the item pane open) the letters are thin and hardly one is, though all are seen red. */
        const redder = (a, b) => {
            let all = 0, red = 0;
            assert.equal(b.size, a.size, "one picture's size");
            for (let i = 0; i < a.d.length; i += 4) {
                const [r, g, bl] = [0, 1, 2].map((k) => b.d[i + k] - a.d[i + k]);
                if (r || g || bl) all++;
                if (r - Math.max(g, bl) > 30) red++;
            }
            return { all, red };
        };
        const set = (fn) => { pv._getPageTextColorRegions = Cu.exportFunction(fn, pv._iframeWindow); };
        const viewer = Cu.waiveXrays(pv._iframeWindow).PDFViewerApplication.pdfViewer, zoom = viewer.currentScaleValue;
        try {
            // Zotero draws the preview at the page's own zoom: that of a narrow view, and the page's size.
            for (const scale of [0.7, 1]) {
                viewer.currentScale = scale;
                set(() => Cu.cloneInto([], pv._iframeWindow));
                const plain = await pixels(await draw());
                set(() => Cu.cloneInto([{ rect: [70, 595, 175, 611], color: "#990000" }], pv._iframeWindow));
                const got = redder(plain, await pixels(await draw())), says = "at " + scale + ": " + JSON.stringify(got);
                assert.isAbove(got.red, 50, "the citation's letters in the colour given, " + says);
                assert.isAbove(got.red / got.all, 0.5, "and nothing else, " + says);
                set(() => Cu.cloneInto([], pv._iframeWindow));
                assert.equal(redder(plain, await pixels(await draw())).all, 0, "no region, no colour: Zotero's own picture again, at " + scale);
            }
            set(() => { throw new pv._iframeWindow.Error("wv-test"); });
            assert.match(await draw(), /^data:image\/png/, "Zotero's own picture");
            const page = Cu.waiveXrays(await pv._iframeWindow.PDFViewerApplication.pdfDocument.getPage(8));
            assert.isFalse(Object.prototype.hasOwnProperty.call(page, "render"), "the page's own render is back");
        }
        finally {
            viewer.currentScaleValue = zoom;
            if (own) pv._getPageTextColorRegions = was;
            else delete pv._getPageTextColorRegions;
        }
    });

    // MJT 2026-12-30 22:15, on the time a preview takes.
    it("a page still being read holds no picture: its colours are laid over it once known, and nothing moves", async function () {
        if (!native() || !dd() || !dd().ensurePage) this.skip();   // version: Zotero 10's pdf.js colours no letters
        await close();
        if (pv._trimPageBuffer) pv._trimPageBuffer(0);
        assert.ok(await wvT.waitFor(() => !pv.getPageByIndex(7), 10000), "fixture: page 8 is not on screen");
        const data = dd(), was = data.ensurePage, own = Object.prototype.hasOwnProperty.call(data, "ensurePage"), rwin = Cu.waiveXrays(reader._iframeWindow);
        const colours = pv._getPageTextColorRegions, ownColours = Object.prototype.hasOwnProperty.call(pv, "_getPageTextColorRegions");
        let free = () => {}, read = false;
        const gate = new Promise((done) => { free = () => { read = true; done(null); }; });
        data.ensurePage = Cu.exportFunction((i, p) => (i !== 7 ? was.call(data, i, p) : new rwin.Promise(Cu.exportFunction((done, no) => { gate.then(() => was.call(data, i, p)).then(done, no); }, rwin))), rwin);
        pv._getPageTextColorRegions = Cu.exportFunction(() => Cu.cloneInto(read ? [{ rect: CITE, color: "#990000" }] : [], pv._iframeWindow), pv._iframeWindow);
        const box = () => { const p = idoc().querySelector(".preview-popup"), i = p && p.querySelector(".inner img"); if (!p || !i || !i.clientWidth) return ""; const r = p.getBoundingClientRect(); return [r.left, r.top, r.width, r.height, i.clientWidth, i.clientHeight, p.querySelector(".inner").scrollTop].map(Math.round).join(); };
        try {
            assert.equal(await Promise.race([wv._wvPlRegions(pv, 7).then(() => "drawn at once"), wvT.sleep(100).then(() => "held")]), "drawn at once");   // fixed-wait: what it is raced against
            const opened = open();
            const before = await wvT.waitFor(box, 10000, 10);
            assert.ok(before, "the preview, its page still being read");
            assert.isFalse(read);
            assert.isNull(idoc().querySelector(".wv-prevlive-letters"), "fixture: no colour yet");
            free();
            await opened;
            assert.ok(await wvT.waitFor(() => idoc().querySelector(".wv-prevlive-letters canvas, .wv-prevlive-letters > *"), 8000), "the citation's colour, laid after");
            assert.equal(box(), before, "nothing moved, nothing resized");
        }
        finally {
            free();
            if (own) data.ensurePage = was; else delete data.ensurePage;
            if (ownColours) pv._getPageTextColorRegions = colours; else delete pv._getPageTextColorRegions;
            await close();
        }
    });

    it("a view wired before its first page is drawn: Zotero has no renderer yet, and the next preview sees to it", async function () {
        if (!native()) this.skip();   // version: nothing wrapped on Zotero 10
        const r = pv._pdfRenderer, wrapped = () => Object.prototype.hasOwnProperty.call(r, "renderPreviewPage");
        wv._wvPlEnd(reader);
        try {
            pv._pdfRenderer = null;
            wv._wvPlWire(reader, pv);
            pv._pdfRenderer = r;
            assert.isFalse(wrapped(), "fixture: not wrapped");
            // As a hover opens it, for a link the view does not hold: whatever Zotero answers.
            try { await pv._openOverlayPopup(Cu.cloneInto({ type: "citation", position: { pageIndex: 0, rects: [LINK] }, references: [] }, pv._iframeWindow)); }
            catch (e) { Zotero.debug("[wv-test] preview-live: " + e); }
            assert.isTrue(wrapped());
        }
        finally { pv._pdfRenderer = r; wv._wvPlWire(reader, pv); }
        await close();
    });

    it("a preview Zotero closes in the reader's state alone (Escape, the other half, a reload) takes the card and its page with it", async function () {
        await openWithCitation();
        send(zoneAt(CITE), "pointermove");
        assert.ok(await wvT.waitFor(() => second(), 5000), "the card");
        ir._updateState(Cu.cloneInto({ primaryViewOverlayPopup: null }, reader._iframeWindow));
        assert.ok(await wvT.waitFor(() => !idoc().querySelector(".preview-popup"), 5000), "the preview closed");
        assert.ok(await wvT.waitFor(() => !second(), 3000), "the card too");
        if (dd() && !pv.getPageByIndex(7)) assert.isFalse(known(7), "page 8 released");
        await close();
    });

    it("the way to a card over another word: that word opens nothing", async function () {
        await openWithCitation();
        send(zoneAt(CITE), "pointermove");
        const card = await wvT.waitFor(() => second(), 5000);
        assert.ok(card, "the card");
        send(zoneAt(SECTION), "pointermove");
        send(card, "pointermove");
        await wvT.sleep(400);   // fixed-wait: what must not come
        assert.isTrue(second() === card, "the same card");
        await close();
    });

    it("a citation in the preview has its card, over the preview; Escape closes the card first", async function () {
        await openWithCitation();
        send(zoneAt(CITE), "pointermove");
        assert.ok(await wvT.waitFor(() => second(), 5000), "the card");
        assert.isTrue(second().classList.contains("citation-popup"));
        assert.include(second().textContent, "An invented paper");
        assert.isOk(state(), "the preview is still there");
        assert.lengthOf(second().querySelectorAll(".wv-prevlive-zone"), 0, "one level");
        const b = second().getBoundingClientRect(), h = second().parentElement.getBoundingClientRect();
        assert.isTrue(b.left >= h.left && b.top >= h.top && b.right <= h.right + 1 && b.bottom <= h.bottom + 1, "in the view");
        // As the reader hears it: from the PDF's frame, whose own capture listener would close the preview.
        // Built outside the page, so trusted: the listener, on the reader's own frame, hears no other.
        const w = Cu.unwaiveXrays(pv._iframeWindow), key = () => w.document.body.dispatchEvent(new w.KeyboardEvent("keydown", Cu.cloneInto({ key: "Escape", code: "Escape", bubbles: true, cancelable: true, composed: true }, w)));
        key();
        assert.isNull(second(), "the card is gone");
        assert.isOk(state(), "the preview stays");
        await close();
    });

    it("the card stays while the pointer is in it, and goes a moment after it is elsewhere in the preview", async function () {
        await openWithCitation();
        send(zoneAt(CITE), "pointermove");
        assert.ok(await wvT.waitFor(() => second(), 5000), "the card");
        const img = idoc().querySelector(".preview-popup:not(.wv-prevlive-second) .inner");
        send(img, "pointermove");
        await wvT.sleep(200);   // fixed-wait: less than the half second after which it goes
        send(second(), "pointermove");
        await wvT.sleep(700);   // fixed-wait: more than that half second
        assert.isOk(second(), "the pointer came to it in time");
        send(img, "pointermove");
        assert.ok(await wvT.waitFor(() => !second(), 3000), "gone");
        assert.isOk(state(), "the preview is not");
        await close();
    });

    it("a popup that opens under a still pointer stays; the pointer gone from it, it goes, and does not come again", async function () {
        const root = () => idoc().querySelector(".preview-popup:not(.wv-prevlive-second)");
        for (const area of [CITE, SECTION]) {
            await openWithCitation();
            send(zoneAt(area), "pointermove");
            const el = await wvT.waitFor(() => second(), 15000);
            assert.ok(el, "it opened");
            // It covers the word: the preview is left, and no move comes on the popup.
            hover(el, true);
            try {
                leave(root());
                await wvT.sleep(1200);   // fixed-wait: more than the half second after which it would go
                assert.isTrue(second() === el, "still there");
            }
            finally { hover(el, false); }
            leave(el);
            assert.ok(await wvT.waitFor(() => !second(), 3000), "gone once the pointer is out of it");
            await wvT.sleep(700);   // fixed-wait: what must not come
            assert.isNull(second(), "and it does not come again by itself");
            assert.isOk(state(), "the preview is not touched");
            await close();
        }
    });

    it("a card whose menu is open stays, the pointer in the menu; the menu gone, it goes", async function () {
        await openWithCitation();
        send(zoneAt(CITE), "pointermove");
        const card = await wvT.waitFor(() => second(), 5000);
        assert.ok(card, "the card");
        // As refs.ts marks the button of an open menu (_wvRefsCopyAsMenu); the menu itself is in the main window.
        const btn = idoc().createElement("button");
        btn.setAttribute("aria-haspopup", "menu");
        btn.setAttribute("aria-expanded", "true");
        card.querySelector(".inner").appendChild(btn);
        leave(card);
        await wvT.sleep(1300);   // fixed-wait: more than twice the half second after which it would go
        assert.isTrue(second() === card, "still there");
        btn.setAttribute("aria-expanded", "false");
        assert.ok(await wvT.waitFor(() => !second(), 3000), "gone after its menu");
        assert.isOk(state(), "the preview is not touched");
        await close();
    });

    it("a card that grows under the pointer keeps its side, off its word; with the pointer elsewhere it is free", async function () {
        await openWithCitation();
        const zone = zoneAt(CITE);
        send(zone, "pointermove");
        const card = await wvT.waitFor(() => second(), 5000);
        assert.ok(card, "the card");
        await wvT.sleep(300);   // fixed-wait: a card has what it says
        const SIDES = ["top", "bottom", "left", "right"], side = () => SIDES.find((s) => card.classList.contains("page-popup-" + s + "-center"));
        const put = (s) => SIDES.forEach((x) => card.classList.toggle("page-popup-" + x + "-center", x === s));
        const word = zone.getBoundingClientRect(), view = card.parentElement.getBoundingClientRect(), more = idoc().createElement("div");
        more.style.width = "10px";
        card.querySelector(".inner").appendChild(more);
        // On the side with less room: the one it would leave.
        const less = word.top - view.top < view.bottom - word.bottom ? "top" : "bottom";
        assert.isAbove(less === "top" ? word.top - view.top : view.bottom - word.bottom, 60, "fixture: some room on that side");
        hover(card, true);
        try {
            put(less);
            more.style.height = "2000px";
            await wvT.sleep(300);   // fixed-wait: the size observer's turn
            assert.equal(side(), less, "under the pointer");
            const b = card.getBoundingClientRect(), a = zone.getBoundingClientRect();
            assert.isTrue(b.bottom <= a.top || b.top >= a.bottom, "off the word");
            assert.isTrue(b.top >= view.top && b.bottom <= view.bottom + 1, "in the view");
        }
        finally { hover(card, false); }
        // Small first: cut to its room, it would not change size again.
        more.style.height = "1px";
        await wvT.sleep(300);   // fixed-wait: the size observer's turn
        put(less);
        more.style.height = "2000px";
        await wvT.sleep(300);   // fixed-wait: the size observer's turn
        assert.notEqual(side(), less, "free");
        await close();
    });

    it("a page made known too late for its popup is released; one a picture is waiting for is not", async function () {
        if (!dd() || !dd().registerPage) this.skip();   // version: Zotero 10 makes no page known for a preview
        const app = pv._iframeWindow.PDFViewerApplication, FAR = 4, load = async () => wv._wvPlLoad(pv, FAR, Cu.waiveXrays(await app.pdfDocument.getPage(FAR + 1)));
        if (pv._trimPageBuffer) pv._trimPageBuffer(0);
        assert.ok(await wvT.waitFor(() => !pv.getPageByIndex(FAR), 10000), "fixture: page 5 is not on screen");
        await open();
        await load();
        assert.isTrue(known(FAR), "fixture: page 5 is known");
        wv._wvPlTidy(reader, pv);
        assert.deepEqual([known(FAR), known(7)], [false, true], "released, the preview's own page is not");
        await close();
        await load();
        assert.isTrue(known(FAR), "again");
        wv._wvPlTidy(reader, pv);
        assert.isFalse(known(FAR), "with no preview at all");
        // A level closes while the next picture waits for its page.
        const data = dd(), was = data.ensurePage, own = Object.prototype.hasOwnProperty.call(data, "ensurePage");
        let during = null;
        data.ensurePage = Cu.exportFunction(function (i, p) { const job = was.call(data, i, p); if (i === FAR) { wv._wvPlTidy(reader, pv); during = known(FAR); } return job; }, pv._iframeWindow);
        try { await wv._wvPlRegions(pv, FAR); }
        finally {
            if (own) data.ensurePage = was;
            else delete data.ensurePage;
        }
        assert.isTrue(during, "kept while it is waited for");
        wv._wvPlTidy(reader, pv);
        assert.isFalse(known(FAR), "then released");
        // Zotero's popup, held for Weavero's picture, closes; the picture's page is made known only then.
        const rwin = reader._iframeWindow, held = Cu.waiveXrays(Cu.cloneInto({ type: "internal-link", source: "annotation", position: { pageIndex: 0, rects: [LINK] }, destinationPosition: DEST }, rwin));
        let shown = 0, late = null;
        const stubs = {
            _wvPrevHlSelfLinkAlt: () => null, _wvPrevHlFigure: () => null, _wvPrevHlWanted: () => true, _wvPrevHlObjLinkMissed: async () => false,
            _wvPrevHlBuild: async () => { pv._onSetOverlayPopup(null); await load(); late = known(FAR); return null; },
        };
        Object.assign(wv, stubs);
        try {
            wv._wvPrevHlHold(reader, pv, held, pv._wvPrevHlSeq, () => { shown++; });
            assert.ok(await wvT.waitFor(() => late !== null && !known(FAR), 3000), "released after a close that came first: " + late);
        }
        finally { for (const k of Object.keys(stubs)) delete wv[k]; }
        assert.deepEqual([late, shown], [true, 0], "it was known, and nothing was shown");
    });

    it("closed by Escape with the pointer on its word, it opens again only once the pointer has left the word", async function () {
        await openWithCitation();
        const zone = zoneAt(CITE), img = idoc().querySelector(".preview-popup .inner");
        send(zone, "pointermove");
        const el = await wvT.waitFor(() => second(), 5000);
        assert.ok(el, "the card");
        send(el, "pointermove");
        const w = Cu.unwaiveXrays(pv._iframeWindow);
        w.document.body.dispatchEvent(new w.KeyboardEvent("keydown", Cu.cloneInto({ key: "Escape", code: "Escape", bubbles: true, cancelable: true, composed: true }, w)));
        assert.isNull(second(), "closed");
        send(zone, "pointermove");
        await wvT.sleep(500);   // fixed-wait: what must not come
        assert.isNull(second(), "no loop");
        send(img, "pointermove");
        send(zone, "pointermove");
        assert.ok(await wvT.waitFor(() => second(), 5000), "come back to: it opens");
        await close();
    });

    it("the popup is never over its word, a card, a preview, and a figure too large for the view", async function () {
        const apart = (el, zone, what) => {
            const a = zone.getBoundingClientRect(), b = el.getBoundingClientRect(), h = el.parentElement.getBoundingClientRect(), say = what + " " + JSON.stringify({ word: a, popup: b, view: h });
            assert.isTrue(b.width > 0 && b.height > 0, say);
            assert.isFalse(b.left < a.right && b.right > a.left && b.top < a.bottom && b.bottom > a.top, "over the word: " + say);
            assert.isTrue(b.left >= h.left && b.top >= h.top && b.right <= h.right + 1 && b.bottom <= h.bottom + 1, "out of the view: " + say);
            this.test.title += " [" + what + " " + Math.round(b.width) + " x " + Math.round(b.height) + " in " + Math.round(h.width) + " x " + Math.round(h.height) + "]";
        };
        for (const area of [CITE, SECTION]) {
            await openWithCitation();
            const zone = zoneAt(area);
            send(zone, "pointermove");
            const el = await wvT.waitFor(() => second(), 15000);
            assert.ok(el, "it opened");
            await wvT.sleep(300);   // fixed-wait: a card has what it says
            apart(el, zone, area === CITE ? "card" : "preview");
            if (area === CITE) {
                // It grows: no place is kept that would then be over the word.
                const more = idoc().createElement("div");
                more.style.cssText = "height: 260px; width: 10px;";
                el.querySelector(".inner").appendChild(more);
                await wvT.sleep(300);   // fixed-wait: the size observer's turn
                apart(el, zone, "card grown");
            }
            else {
                // The same picture as a figure's, larger than the view.
                const img = el.querySelector("img");
                img.setAttribute("data-wv-size", "1600 900");
                el.setAttribute("data-wv-figure", "");
                img.width = 1600; img.height = 900;
                el.style.width = "auto";
                const more = idoc().createElement("div");
                more.style.height = "1px";
                el.appendChild(more);
                await wvT.sleep(300);   // fixed-wait: the size observer's turn
                apart(el, zone, "figure");
            }
            await close();
        }
    });

    it("levels: three popups by the pointer, none over its word; Escape closes one a press, each with its page", async function () {
        const list = await climb(2), roots = [idoc().querySelector(".preview-popup:not(.wv-prevlive-second)"), ...list];
        for (let k = 1; k < roots.length; k++) {
            const a = wordOf(roots[k - 1]).getBoundingClientRect(), b = roots[k].getBoundingClientRect();
            assert.isFalse(b.left < a.right && b.right > a.left && b.top < a.bottom && b.bottom > a.top, "popup " + (k + 1) + " is over its word");
        }
        const pages = dd() && dd().registerPage;
        if (pages) assert.deepEqual([known(7), known(8), known(6)], [true, true, true], "the pages of the three");
        escape();
        assert.lengthOf(overs(), 1, "the third closed alone");
        if (pages) assert.deepEqual([known(7), known(8), known(6)], [true, true, false], "its page with it");
        escape();
        assert.lengthOf(overs(), 0, "then the second");
        if (pages) assert.deepEqual([known(7), known(8)], [true, false]);
        assert.isOk(state(), "the preview is still there");
        escape();
        assert.ok(await wvT.waitFor(() => !state(), 3000), "then the preview");
        if (pages) assert.ok(await wvT.waitFor(() => !known(7), 3000), "nothing known is left");
        await close();
    });

    it("levels: a still pointer in the third keeps the three; back in the first, the others go; out of all, too", async function () {
        const [two, three] = await climb(2), first = idoc().querySelector(".preview-popup:not(.wv-prevlive-second)");
        hover(three, true);
        try {
            leave(first); leave(two);
            await wvT.sleep(1200);   // fixed-wait: more than the half second after which they would go
            assert.lengthOf(overs(), 2, "still there");
        }
        finally { hover(three, false); }
        leave(three);
        send(two, "pointermove");
        assert.ok(await wvT.waitFor(() => overs().length === 1, 3000), "in the second: the third goes");
        await wvT.sleep(700);   // fixed-wait: what must not come
        assert.isTrue(overs()[0] === two, "the second stays");
        await climb(2);
        leave(overs()[1]);
        send(first.querySelector(".inner"), "pointermove");
        assert.ok(await wvT.waitFor(() => !overs().length, 3000), "in the first: both go");
        assert.isOk(state());
        await climb(2);
        leave(overs()[1]);
        assert.ok(await wvT.waitFor(() => !overs().length, 3000), "out of all: both go");
        await close();
    });

    it("levels: a click in the third goes where it goes on the page, and closes all", async function () {
        const three = (await climb(2))[1], box = pv._iframeWindow.PDFViewerApplication.pdfViewer.container, from = box.scrollTop;
        send(wordOf(three), "click");
        assert.ok(await wvT.waitFor(() => !state() && !overs().length, 3000), "all closed");
        assert.ok(await wvT.waitFor(() => box.scrollTop > from + 100, 5000), "the view moved: " + from + " -> " + box.scrollTop);
        box.scrollTop = 0;
        assert.ok(await wvT.waitFor(() => !!pv._pdfPages[0], 10000), "page 1 again");
    });

    it("levels: a chain that comes back to its own pages stops at six popups; all go at once", async function () {
        const list = await climb(5);
        send(list[4], "pointermove");
        send(wordOf(list[4]), "pointermove");
        await wvT.sleep(700);   // fixed-wait: what must not come
        assert.lengthOf(overs(), 5, "six with the preview, no more");
        await close();
        assert.lengthOf(overs(), 0);
        if (dd() && dd().registerPage) for (const i of [6, 7, 8]) if (!pv.getPageByIndex(i)) assert.isFalse(known(i), "page " + (i + 1) + " released");
    });

    it("a link in the preview has the preview of where it leads; a click goes there and closes both", async function () {
        await openWithCitation();
        send(zoneAt(SECTION), "pointermove");
        assert.ok(await wvT.waitFor(() => second() && second().querySelector("img"), 15000), "a second preview");
        assert.isTrue(second().classList.contains("preview-popup"));
        const box = pv._iframeWindow.PDFViewerApplication.pdfViewer.container, from = box.scrollTop;
        send(zoneAt(SECTION), "click");
        assert.ok(await wvT.waitFor(() => !state() && !second(), 3000), "both closed");
        assert.ok(await wvT.waitFor(() => box.scrollTop > from + 100, 5000), "the view moved: " + from + " -> " + box.scrollTop);
        box.scrollTop = 0;
        assert.ok(await wvT.waitFor(() => !!pv._pdfPages[0], 10000), "page 1 again");
        assert.ok(await wvT.waitFor(() => !pv.getPageByIndex(7) || known(7), 10000));
    });

    it("the web links of the preview are still there, over the rest", async function () {
        await open();
        const web = await wvT.waitFor(() => Array.from(idoc().querySelectorAll(".preview-popup .wv-preview-linkzone")).find((z) => z.title === URL_), 8000);
        assert.isOk(web, "the address");
        assert.isTrue(!!(zones()[0].compareDocumentPosition(web) & 4), "after the areas: on top");
        await close();
    });

    it("the settings: no areas without the links of previews, no second popup without the previews", async function () {
        await openWithCitation();   // before: Zotero 10 opens none once they are off
        await wvT.withPref("weavero.readerPagePreviews", false, async () => {
            if ("citationAndLinkPreviewsEnabled" in ir._state) return;   // version: Zotero's own switch stands for it
            send(zoneAt(CITE), "pointermove");
            await wvT.sleep(500);   // fixed-wait: what must not come
            assert.isNull(second());
            await close();
        });
        await wvT.withPref("weavero.previewLinkZones", false, async () => {
            await close();
            const rwin = reader._iframeWindow, pic = Cu.waiveXrays(await pv._pdfRenderer.renderPreviewPage(Cu.cloneInto(DEST, rwin)));
            pv._onSetOverlayPopup(Cu.cloneInto({ type: "internal-link", position: { pageIndex: 0, rects: [LINK] }, destinationPosition: DEST, rect: Array.from(pv.getClientRect(Cu.cloneInto(LINK, rwin), 0)).map(Number), image: String(pic.image), width: pic.width, height: pic.height, x: pic.x, y: pic.y }, rwin));
            assert.ok(await wvT.waitFor(() => idoc().querySelector(".preview-popup img"), 5000), "the preview");
            await wvT.sleep(500);   // fixed-wait: what must not come
            assert.lengthOf(zones(), 0);
            // Closed in the reader's state alone: its page, known for its colours, is released all the same.
            ir._updateState(Cu.cloneInto({ primaryViewOverlayPopup: null }, rwin));
            assert.ok(await wvT.waitFor(() => !idoc().querySelector(".preview-popup"), 5000), "closed");
            if (dd() && !pv.getPageByIndex(7)) assert.ok(await wvT.waitFor(() => !known(7), 3000), "page 8 released");
            await close();
        });
    });

    it("nothing is left once it closes: the page released, no element, no entry of the listeners' registry", async function () {
        const reg = () => wvT.lib().wvListenRegistry().wids.length;
        if (pv._trimPageBuffer) pv._trimPageBuffer(0);
        assert.ok(await wvT.waitFor(() => !pv.getPageByIndex(7), 10000), "fixture: page 8 is not on screen");
        await close();
        const before = reg();
        for (let i = 0; i < 3; i++) {
            await openWithCitation();
            if (dd() && dd().registerPage) assert.isTrue(known(7), "known while it shows");
            send(zoneAt(CITE), "pointermove");
            assert.ok(await wvT.waitFor(() => second(), 5000), "the card");
            await close();
            assert.isNull(second(), "the card went with the preview");
            assert.isFalse(known(7), "page 8 released");
            assert.isNotOk(pv._pdfPages[7], "and its data");
        }
        assert.equal(reg(), before, "no listener kept");
        assert.isNull(idoc().querySelector(".wv-prevlive-zone, .wv-prevlive-letters, .wv-prevlive-tints"));
    });

    it("closed while the page is still being read: what comes late is not kept", async function () {
        if (!dd() || !dd().registerPage) this.skip();   // version: Zotero 10 makes no page known for a preview
        if (pv._trimPageBuffer) pv._trimPageBuffer(0);
        assert.ok(await wvT.waitFor(() => !pv.getPageByIndex(7), 10000), "fixture: page 8 is not on screen");
        await close();
        const ends = [], was = dd().ensurePage, own = Object.prototype.hasOwnProperty.call(dd(), "ensurePage"), data = dd();
        data.ensurePage = Cu.exportFunction(function (i, p) { const job = was.call(data, i, p); ends.push(job); if (i === 7) pv._onSetOverlayPopup(null); return job; }, pv._iframeWindow);
        try { await pv._pdfRenderer.renderPreviewPage(Cu.cloneInto(DEST, reader._iframeWindow)); }
        finally {
            if (own) data.ensurePage = was;
            else delete data.ensurePage;
        }
        assert.isAbove(ends.length, 0, "fixture: the page was being read");
        await Promise.all(ends);
        await wvT.sleep(500);   // fixed-wait: what must not come (the links' places, the structure)
        assert.isFalse(known(7), "not known");
        assert.isNotOk(pv._pdfPages[7], "no data");
    });

    it("a page on screen is never released", async function () {
        const app = pv._iframeWindow.PDFViewerApplication, box = app.pdfViewer.container;
        box.scrollTop = app.pdfViewer._pages[7].div.offsetTop;
        assert.ok(await wvT.waitFor(() => !!pv.getPageByIndex(7) && !!pv._pdfPages[7], 15000), "page 8 drawn");
        await open();
        await close();
        assert.isOk(pv._pdfPages[7], "its data stays");
        box.scrollTop = 0;
    });

    it("what it costs (a record, no limit)", async function () {
        const go = async (page) => { const t = Date.now(); await pv._pdfRenderer.renderPreviewPage(Cu.cloneInto({ pageIndex: page, rects: [[72, 640, 72, 640]] }, reader._iframeWindow)); return Date.now() - t; };
        const native0 = Object.getPrototypeOf(pv._pdfRenderer).renderPreviewPage, plain = async (page) => { const t = Date.now(); await native0.call(pv._pdfRenderer, Cu.cloneInto({ pageIndex: page, rects: [[72, 640, 72, 640]] }, reader._iframeWindow)); return Date.now() - t; };
        const mid = (a) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)];
        await go(0); await plain(0);
        const loaded = [], loaded0 = [], far = [], far0 = [];
        for (let i = 0; i < 7; i++) { loaded0.push(await plain(0)); loaded.push(await go(0)); }
        for (let i = 0; i < 7; i++) { far0.push(await plain(7)); pv._onSetOverlayPopup(null); far.push(await go(7)); pv._onSetOverlayPopup(null); }
        // The picture with the entry's tint, held at most 1500 ms (WV_PREVHL_HOLD_MS), of a page not loaded: without the colours, then with them.
        const dest = { pageIndex: 7, rects: [CITE] }, tint = async (on) => {
            pv._onSetOverlayPopup(null);
            if (!on) wv._wvPlRegions = async () => null;
            try {
                const rwin = reader._iframeWindow;
                await pv._pdfRenderer.renderPreviewPage(Cu.cloneInto(dest, rwin));
                const t = Date.now(), got = await wv._wvPrevHlBuild(reader, pv, Cu.cloneInto({ type: "internal-link", source: "annotation", position: { pageIndex: 0, rects: [LINK] }, destinationPosition: dest }, rwin));
                return { ms: Date.now() - t, got: !!got };
            }
            finally { if (!on) delete wv._wvPlRegions; }
        };
        const held0 = [], held = [];
        for (let i = 0; i < 7; i++) { held0.push(await tint(false)); held.push(await tint(true)); }
        pv._onSetOverlayPopup(null);
        const say = (a) => mid(a.map((x) => x.ms)) + " (longest " + Math.max(...a.map((x) => x.ms)) + ", made " + a.filter((x) => x.got).length + "/" + a.length + ", late " + a.filter((x) => x.ms > 1500).length + ")";
        this.test.title += " [the tint, not loaded: " + say(held0) + " -> " + say(held) + " ms]";
        Zotero.debug("[wv-test] preview-live cost, ms (Zotero's alone -> with the colours): loaded page " + mid(loaded0) + " -> " + mid(loaded) + "; page not loaded " + mid(far0) + " -> " + mid(far));
        this.test.title += " [loaded " + mid(loaded0) + " -> " + mid(loaded) + " ms; not loaded " + mid(far0) + " -> " + mid(far) + " ms]";
        assert.isBelow(mid(loaded) - mid(loaded0), 60, "a loaded page waits for nothing");
    });

    it("destroy gives Zotero's renderer back", function () {
        if (!native()) this.skip();   // version: nothing wrapped on Zotero 10
        assert.isTrue(Object.prototype.hasOwnProperty.call(pv._pdfRenderer, "renderPreviewPage"), "wrapped");
        const layers = () => wvT.lib().wvWrapLayers(pv, "_openOverlayPopup").map((l) => l.layer);
        assert.include(layers(), "previewLive");
        wv._wvPlEnd(reader);
        assert.isFalse(Object.prototype.hasOwnProperty.call(pv._pdfRenderer, "renderPreviewPage"), "Zotero's own again");
        assert.notInclude(layers(), "previewLive", "nor what sees to it");
        assert.isNull(idoc().getElementById("wv-prevlive-style"));
        wv._wvPlWire(reader, pv);
    });
});
