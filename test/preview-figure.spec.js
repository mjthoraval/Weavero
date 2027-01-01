/* global describe, it, before, after, assert, Zotero, Components, InspectorUtils, PathUtils, IOUtils, wvT */

// The preview of a link to a figure comes once, and soon (src/modules/preview-figure.ts, preview-live.ts; MJT 2026-12-30 22:14, "some flashing
// before landing on the final content of the popup"; 22:15, "a time delay when switching from the reference popup to the Figure popup").
//
// The PDF is written here: page 1 has a citation and a link to page 5's figure. Its place is handed over (_wvPrevFigObjs): how the text says it
// is another spec's affair. The pointer is moved by events in the PDF's page, so the reader's own delays count.

describe("Weavero — the preview of a figure comes once, and soon", function () {
    this.timeout(180000);
    const Cu = Components.utils, CITE = [149, 697, 164, 709], FIG = [239, 697, 268, 709], EMPTY = [300, 300, 310, 310], PLATE = 4, LIST = 6;
    let wv, reader, ir, pv, W, iw, idoc, att, ctxWas = null;

    function pdf() {
        const line = (x, y, size, text) => "BT /F1 " + size + " Tf " + x + " " + y + " Td (" + text.replace(/[()\\]/g, "\\$&") + ") Tj ET\n";
        const texts = Array.from({ length: 8 }, (_, i) => line(72, 740, 12, "WV-TEST preview of a figure, page " + (i + 1)));
        texts[0] += line(72, 700, 10, "Drops spread") + line(150, 700, 10, "[1]") + line(175, 700, 10, "and rise in") + line(240, 700, 10, "Fig. 1") + line(275, 700, 10, "for all plates.");
        for (let i = 0; i < 200; i++) texts[PLATE] += (100 + (i * 37) % 300) + " " + (420 + (i * 53) % 230) + " m " + (100 + (i * 41 + 7) % 300) + " " + (420 + (i * 59 + 11) % 230) + " l S\n";
        texts[PLATE] += line(72, 385, 10, "Fig. 1. A drop on a plate, seen from the side.");
        texts[LIST] += line(72, 720, 12, "References") + line(72, 695, 9, "[1]") + line(90, 695, 9, "Lund, A. 2012 Drops spreading on a cooled plate in dry air.") + line(90, 684, 9, "J. Test Mech. 701, 31-50.");
        const o = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Count 8 /Kids [" + texts.map((_, i) => (4 + 2 * i) + " 0 R").join(" ") + "] >>", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"];
        const go = "<< /Type /Annot /Subtype /Link /Rect [" + FIG.join(" ") + "] /Border [0 0 0] /Dest [" + (4 + 2 * PLATE) + " 0 R /XYZ 72 660 0] >>";
        texts.forEach((t, i) => {
            o.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents " + (5 + 2 * i) + " 0 R" + (i ? "" : " /Annots [" + go + "]") + " >>");
            o.push("<< /Length " + t.length + " >>\nstream\n" + t + "endstream");
        });
        let body = "%PDF-1.4\n", x = "xref\n0 " + (o.length + 1) + "\n0000000000 65535 f \n";
        o.forEach((s, i) => { x += String(body.length).padStart(10, "0") + " 00000 n \n"; body += (i + 1) + " 0 obj\n" + s + "\nendobj\n"; });
        return body + x + "trailer\n<< /Size " + (o.length + 1) + " /Root 1 0 R >>\nstartxref\n" + body.length + "\n%%EOF\n";
    }

    const state = () => ir._state.primaryViewOverlayPopup || null;
    /** Zotero 11: its hover has an opener, which asks for the picture (reader pdf-view.js _openOverlayPopup). */
    const opener = () => typeof W._openOverlayPopup === "function";
    function move(rect) {
        const r = Array.from(pv.getClientRect(Cu.cloneInto(Array.from(rect), iw), 0)).map(Number), x = (r[0] + r[2]) / 2, y = (r[1] + r[3]) / 2;
        (idoc.elementFromPoint(x, y) || idoc.body).dispatchEvent(new iw.PointerEvent("pointermove", Cu.cloneInto({ clientX: x, clientY: y, bubbles: true, cancelable: true, button: 0, buttons: 0, pointerType: "mouse", isPrimary: true, pointerId: 1 }, iw)));
    }
    /** What the reader's popup looks like: which, its place and size, its picture. "": none. */
    function look() {
        const p = reader._iframeWindow.document.querySelector(".citation-popup, .preview-popup");
        if (!p) return "";
        const r = p.getBoundingClientRect(), img = p.querySelector(".inner img"), at = [r.left, r.top, r.width, r.height].map(Math.round).join();
        return p.matches(".preview-popup") ? "picture " + at + " " + (img ? img.clientWidth + "x" + img.clientHeight + " " + String(img.getAttribute("src")).length : "") : "card";
    }
    /** Every frame's look, each time it differs, until `stop()`. */
    function film() {
        const w = reader._iframeWindow, seen = [];
        let on = true;
        const step = () => { if (!on) return; const s = look(); if (!seen.length || seen[seen.length - 1] !== s) seen.push(s); w.requestAnimationFrame(step); };
        w.requestAnimationFrame(step);
        return () => { on = false; return seen; };
    }
    async function away() {
        move(EMPTY);
        pv._onSetOverlayPopup(null);
        W._selectedOverlay = null;
        assert.ok(await wvT.waitFor(() => !state() && !look(), 5000, 20), "no popup");
        await wvT.sleep(700);   // fixed-wait: past the reader's 500 ms of closing
    }
    /** How often Zotero draws the page of a link while `fn` runs, and what the frames show. */
    async function during(fn) {
        const R = W._pdfRenderer, trim = R._trimCanvas, own = Object.prototype.hasOwnProperty.call(R, "_trimCanvas"), stop = film();
        let drawn = 0;
        R._trimCanvas = Cu.exportFunction((canvas, ctx, pad) => { drawn++; return trim.call(R, canvas, ctx, pad); }, reader._iframeWindow);
        try { await fn(); }
        finally { if (own) R._trimCanvas = trim; else delete R._trimCanvas; }
        return { drawn, seen: stop() };
    }

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPrevFig", "_wvPrevFigObjs"]) wvT.method(m);
        const mw = Zotero.getMainWindow();
        ctxWas = !!mw.ZoteroContextPane.collapsed;
        mw.ZoteroContextPane.collapsed = true;
        const path = PathUtils.join(PathUtils.tempDir, "wv-prevfig-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, pdf());
        att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path) });
        await IOUtils.remove(path);
        const o = { kind: "figure", num: "1", label: "Fig. 1", title: "", caption: "Fig. 1. A drop on a plate, seen from the side.", page: PLATE, rect: [72, 382, 290, 394], pic: { page: PLATE, rect: [100, 420, 400, 650] }, path: "", body: [], refs: [{ page: 0, rect: FIG, boxes: [[0, ...FIG]], text: "Fig. 1" }] };
        wv._wvPrevFigObjs = async () => ({ figures: [o], tables: [], equations: [] });
        reader = await wvT.openReaderTab(att.id);
        ir = Cu.waiveXrays(reader._internalReader);
        pv = await wvT.waitFor(() => { try { const v = ir._primaryView; return v && v._iframeWindow && v._iframeWindow.PDFViewerApplication.pdfViewer.pagesCount === 8 && v._pdfPages && v._pdfPages[0] && v._pdfRenderer && v._wvWraps && v._wvWraps._onSetOverlayPopup ? v : null; } catch (e) { return null; } }, 30000);
        assert.ok(pv, "the PDF view");
        W = Cu.waiveXrays(pv); iw = pv._iframeWindow; idoc = iw.document;
        await wvT.waitFor(() => { const dd = pv._documentData; return !dd || !dd._semanticPages || (dd._semanticDocument && dd._semanticPages[0] && !(dd._semanticEntries && dd._semanticEntries.size)); }, 60000, 50);
        await wvT.sleep(1000);   // fixed-wait: the opening's own work
        // The page's own areas, or the ones Zotero makes, put there by hand.
        const pg = pv._pdfPages[0], table = pv._processedPageOverlays, list = Array.from((table ? table[0] : pg.overlays) || []);
        const near = (x, r) => { const q = x.position && x.position.rects && x.position.rects[0]; return !!q && Math.abs((q[0] + q[2]) / 2 - (r[0] + r[2]) / 2) < 8 && Math.abs(q[1] - r[1]) < 8; }, add = [];
        const text = "[1] Lund, A. 2012 Drops spreading on a cooled plate in dry air. J. Test Mech. 701, 31-50.";
        if (!list.some((x) => x.type === "citation" && near(x, CITE))) add.push({ type: "citation", source: "sdt", position: { pageIndex: 0, rects: [CITE] }, references: [{ position: { pageIndex: LIST, rects: [[72, 693, 420, 703]] }, text, chars: Array.from(text, (c) => ({ c })) }] });
        if (!list.some((x) => x.type === "internal-link" && near(x, FIG))) add.push({ type: "internal-link", source: "annotation", position: { pageIndex: 0, rects: [FIG] }, destinationPosition: { pageIndex: PLATE, rects: [[72, 660, 72, 660]] } });
        if (add.length) {
            const all = Cu.cloneInto(add, iw).concat(...list);
            if (table) table[0] = all; else pg.overlays = all;
        }
    });
    after(async function () {
        for (const k of ["_wvPrevFigObjs", "_wvPrevFig", "_wvPrevFigDraw"]) delete wv[k];
        try { wvT.closeReaderTab(reader); } catch (e) { Zotero.logError(/** @type {Error} */ (e)); }
        try { if (ctxWas !== null) Zotero.getMainWindow().ZoteroContextPane.collapsed = ctxWas; } catch (e) { Zotero.logError(/** @type {Error} */ (e)); }
        await wvT.sleep(300);   // fixed-wait: the tab's own end
        await wvT.erase(att);
    });

    // MJT 2026-12-30 12:46, "the new popup appears on top of the mouse position"; review of the placing, the same evening.
    it("a citation's card is off its words in a pane narrower than two of it, and stays there", async function () {
        // Two elements have that name: the one the page is in, and the one its popups are in.
        const D = reader._iframeWindow.document, panes = /** @type {HTMLElement[]} */ (Array.from(D.querySelectorAll(".primary-view"))), pane = panes[panes.length - 1], was = panes.map((x) => x.getAttribute("style"));
        await away();
        try {
            for (const x of panes) x.style.cssText = "flex: 0 0 480px; width: 480px; max-width: 480px;";
            assert.ok(await wvT.waitFor(() => iw.innerWidth <= 480, 5000), "fixture: a narrow pane " + iw.innerWidth);
            await wvT.sleep(800);   // fixed-wait: the page takes the new width
            const says = [];
            for (const foot of [false, true]) {
                await away();
                if (foot) { iw.PDFViewerApplication.pdfViewer.container.scrollTop = 0; await wvT.sleep(300); /* fixed-wait: the view follows */ }
                move(CITE);
                assert.ok(await wvT.waitFor(() => look() === "card", 15000, 20), "the card");
                await wvT.sleep(600);   // fixed-wait: Zotero places it again, and what dresses it comes
                const r = Array.from(pv.getClientRect(Cu.cloneInto(CITE, iw), 0)).map(Number), f = pane.getBoundingClientRect(), b = D.querySelector(".citation-popup").getBoundingClientRect(), at = [r[0] + f.left, r[1] + f.top, r[2] + f.left, r[3] + f.top];
                says.push({ card: [b.left, b.top, b.right, b.bottom].map(Math.round), words: at.map(Math.round), pane: [f.left, f.right].map(Math.round) });
                assert.isFalse(b.left < at[2] && b.right > at[0] && b.top < at[3] && b.bottom > at[1], "off its words " + JSON.stringify(says));
                assert.isTrue(b.left >= f.left - 1 && b.right <= f.right + 1, "in the pane " + JSON.stringify(says));
            }
        }
        finally { panes.forEach((x, i) => { const s = was[i]; if (s === null) x.removeAttribute("style"); else x.setAttribute("style", s); }); await wvT.sleep(500); /* fixed-wait: the page takes its width again */ await away(); }
    });

    // Review of the placing, 2026-12-30: one sheet for every preview of the reader.
    it("in a split reader the preview of one half leaves the other's as it is", async function () {
        const D = reader._iframeWindow.document, place = (view, rect) => wv._wvPrevFigPlace(reader, view, Cu.cloneInto({ type: "internal-link", rect, position: { pageIndex: 0, rects: [FIG] }, width: 700, height: 5000, x: 300, y: 900 }, reader._iframeWindow));
        await away();
        ir.toggleHorizontalSplit(true);
        try {
            const second = await wvT.waitFor(() => { try { const v = ir._secondaryView; return v && v._iframeWindow && v._iframeWindow.PDFViewerApplication.pdfViewer.pagesCount === 8 ? v : null; } catch (e) { return null; } }, 30000);
            assert.ok(second, "fixture: the second half");
            const highs = () => [iw.innerHeight, second._iframeWindow.innerHeight];
            assert.ok(await wvT.waitFor(() => highs().every((h) => h > 150), 5000), "fixture: two halves " + highs());
            const log = Zotero.logError, said = [];
            // A stand-in for the popup each half has.
            const made = ["primary", "secondary"].map((half) => { const el = D.createElement("div"); el.className = "view-popup preview-popup"; D.querySelector("." + half + "-view").appendChild(el); return el; }), size = (el) => { const s = D.defaultView.getComputedStyle(el); return s.maxWidth + " " + s.maxHeight; };
            Zotero.logError = (e) => { said.push(String(e)); log.call(Zotero, e); };
            try {
                const H = iw.innerHeight, mid = iw.innerWidth / 2, plain = size(made[1]);   // in the middle: no room beside it for the whole
                place(pv, [mid - 30, H * 0.5, mid + 30, H * 0.5 + 12]);
                const one = size(made[0]);
                assert.notEqual(one, plain, "fixture: cut to its room, halves " + highs() + ", said " + said);
                assert.equal(size(made[1]), plain, "the other half's is not");
                place(second, [mid - 30, H * 0.3, mid + 30, H * 0.3 + 12]);
                assert.equal(size(made[0]), one, "nor does it lose its own to the other's");
                assert.notEqual(size(made[1]), plain, "which has one too");
                wv._wvPrevFigGone(reader, second);
                assert.deepEqual([size(made[0]), size(made[1])], [one, plain], "one goes, the other stays");
            }
            finally { Zotero.logError = log; for (const el of made) el.remove(); wv._wvPrevFigGone(reader); }
        }
        finally { ir.toggleHorizontalSplit(false); await wvT.waitFor(() => !ir._secondaryView, 10000); await wvT.sleep(500); /* fixed-wait: the view takes its height again */ }
    });

    it("the figure itself, once: Zotero's picture of the page, thrown away until then, is not drawn", async function () {
        await away();
        const { drawn, seen } = await during(async () => {
            move(FIG);
            assert.ok(await wvT.waitFor(() => { const s = state(); return s && s.image && look().startsWith("picture"); }, 15000, 20), "the preview");
            await wvT.sleep(600);   // fixed-wait: what would come after its first frame
        });
        const s = Cu.waiveXrays(state());
        assert.isTrue(!!s._wvFigure, "the figure, not its page");
        assert.equal(Number(s._wvPlPart.page), PLATE);
        // version: Zotero 10's hover draws the page within itself, before anyone is asked.
        if (opener()) assert.equal(drawn, 0, "pages drawn for it");
        assert.lengthOf(seen.filter((x) => x), 1, "one place, one size, one picture: " + JSON.stringify(seen));
        await away();
    });

    it("no figure to be drawn: Zotero's picture still comes, and the figure is asked for once", async function () {
        await away();
        let asked = 0;
        wv._wvPrevFig = async () => { asked++; return null; };
        try {
            const { drawn } = await during(async () => {
                move(FIG);
                assert.ok(await wvT.waitFor(() => { const s = state(); return s && s.image && look().startsWith("picture"); }, 15000, 20), "the preview");
            });
            assert.isNotOk(Cu.waiveXrays(state())._wvFigure, "the page");
            assert.isAbove(drawn, 0, "drawn by Zotero");
            assert.equal(asked, 1, "asked once");
        }
        finally { delete wv._wvPrevFig; await away(); }
    });

    it("a figure that takes longer than its wait, there by the time Zotero has drawn the page: the figure is shown", async function () {
        if (!opener()) this.skip();   // version: Zotero 10 opens within its hover, with nothing to hear it
        await away();
        const real = wv._wvPrevFig, arm = wv._wvPlArm;
        let free = () => {}, ready = null;
        const gate = new Promise((done) => { free = () => done(null); });
        wv._wvPrevFig = (...a) => { ready = gate.then(() => real.apply(wv, a)); return ready; };
        // The wait is over, Zotero is about to draw: the figure is ready now.
        wv._wvPlArm = async (...a) => { free(); await ready; return arm.apply(wv, a); };
        try {
            const { drawn } = await during(async () => {
                move(FIG);
                assert.ok(await wvT.waitFor(() => { const s = state(); return s && s.image && look().startsWith("picture"); }, 15000, 20), "the preview");
            });
            assert.isAbove(drawn, 0, "fixture: Zotero drew the page");
            assert.isTrue(!!Cu.waiveXrays(state())._wvFigure, "the figure, not its page");
        }
        finally { free(); delete wv._wvPrevFig; delete wv._wvPlArm; await away(); }
    });

    it("the pointer gone before the figure is ready: no preview, no page drawn, and the link answers again", async function () {
        await away();
        const real = wv._wvPrevFig;
        let asked = false, free = () => {};
        const gate = new Promise((done) => { free = () => done(null); });
        wv._wvPrevFig = async function (...a) { asked = true; await gate; return real.apply(this, a); };
        try {
            const { drawn, seen } = await during(async () => {
                move(FIG);
                assert.ok(await wvT.waitFor(() => asked, 10000, 10), "asked");
                move(EMPTY);
                free();
                await wvT.sleep(1200);   // fixed-wait: a late preview would be up
            });
            assert.isNull(state(), "no preview");
            assert.deepEqual(seen.filter((x) => x), [], "nor one for a frame");
            if (opener()) assert.equal(drawn, 0, "pages drawn for nothing");
        }
        finally { delete wv._wvPrevFig; }
        move(FIG);
        assert.ok(await wvT.waitFor(() => { const s = state(); return !!(s && Cu.waiveXrays(s)._wvFigure); }, 15000, 20), "the figure, the pointer back");
        await away();
    });

    /** The citation's card is up, then the pointer goes to the figure's link. */
    async function fromCard() {
        await away();
        move(CITE);
        assert.ok(await wvT.waitFor(() => look() === "card", 15000, 20), "fixture: the card");
        await wvT.sleep(300);   // fixed-wait: what dresses the card
        move(FIG);
    }
    const figure = () => { const s = state(); return !!(s && Cu.waiveXrays(s)._wvFigure) && look().startsWith("picture"); };

    // MJT 2026-12-30 22:15, the pointer on "Fig. 1", the card of [29] still open.
    it("the last link's card goes before a figure that takes its time, and the figure comes", async function () {
        if (!opener()) this.skip();   // version: Zotero 10 opens within its hover, with nothing to hear it
        const real = wv._wvPrevFig;
        let free = () => {};
        const gate = new Promise((done) => { free = () => done(null); });
        wv._wvPrevFig = async function (...a) { await gate; return real.apply(this, a); };
        try {
            await fromCard();
            const gone = await wvT.waitFor(() => !state() && !look(), 700, 10);
            free();
            assert.ok(gone, "gone while the figure is made");
            assert.ok(await wvT.waitFor(figure, 15000, 20), "then the figure");
        }
        finally { free(); delete wv._wvPrevFig; await away(); }
    });

    it("a figure that is ready takes the card's place at once: no frame without a popup", async function () {
        if (!opener()) this.skip();   // version: Zotero 10 opens within its hover, with nothing to hear it
        await away();
        move(FIG);
        assert.ok(await wvT.waitFor(figure, 15000, 20), "fixture: a figure's picture");
        const s = Cu.waiveXrays(state()), pic = { image: String(s.image), width: Number(s.width), height: Number(s.height), x: Number(s.x), y: Number(s.y), figure: true, part: { page: PLATE, rect: Array.from(s._wvPlPart.rect, Number), drawn: Array.from(s._wvPlPart.drawn, Number) } };
        wv._wvPrevFig = async () => pic;
        try {
            await fromCard();
            const stop = film();
            assert.ok(await wvT.waitFor(figure, 15000, 10), "the figure");
            await wvT.sleep(300);   // fixed-wait: what would come after its first frame
            const seen = stop();
            assert.deepEqual(seen.map((x) => x.split(" ")[0]), ["card", "picture"], JSON.stringify(seen));
        }
        finally { delete wv._wvPrevFig; await away(); }
    });

    it("a pointer that is in the card by then keeps it", async function () {
        if (!opener()) this.skip();   // version: Zotero 10 opens within its hover, with nothing to hear it
        const real = wv._wvPrevFig;
        let asked = false, free = () => {}, pop = null;
        const gate = new Promise((done) => { free = () => done(null); });
        wv._wvPrevFig = async function (...a) { asked = true; pop = reader._iframeWindow.document.querySelector(".citation-popup"); if (pop) InspectorUtils.addPseudoClassLock(pop, ":hover"); await gate; return real.apply(this, a); };
        try {
            await fromCard();
            assert.ok(await wvT.waitFor(() => asked, 10000, 10), "asked");
            assert.isOk(pop, "fixture: the card was up");
            await wvT.sleep(250);   // fixed-wait: it would be gone
            assert.equal(look(), "card");
        }
        finally { if (pop) InspectorUtils.removePseudoClassLock(pop, ":hover"); free(); delete wv._wvPrevFig; await away(); }
    });
});
