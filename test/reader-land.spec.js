/* global describe, it, before, after, beforeEach, afterEach, assert, Zotero, wvT, PathUtils, IOUtils, Components */
// A place opened in a PDF that was not open (citeland141, MJT 2026-12-23 12:09, on "p. 4" of a reference's card in the
// library: "This button does not seem to go to the right place when opening the PDF file"). Zotero's reader scrolls to
// the PDF's saved place at its start, waits for every page, and scrolls there AGAIN (reader pdf-view.js _setState,
// Zotero 10 and 11): a jump made between the two was lost. The place must be a quarter down the view, whatever the
// PDF's saved place and zoom, its pages' sizes, its tab.
describe("Weavero — a place opened from outside lands a quarter down the view, after the reader has put its own place back", function () {
    this.timeout(120000);
    let wv, win, T;
    const made = [], out = [];
    const PAGES = 40;

    /** A PDF of PAGES pages; `mixed`: of three sizes. */
    function pdfBytes(mixed) {
        const sizes = mixed ? [[612, 792], [842, 595], [420, 1000]] : [[612, 792]];
        const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
        const kids = [];
        for (let i = 0; i < PAGES; i++) {
            const [w, h] = sizes[i % sizes.length];
            let s = "BT /F1 10 Tf 14 TL 60 " + (h - 60) + " Td\n";
            for (let k = 0; k < Math.floor((h - 120) / 14); k++) s += "(Page " + (i + 1) + ", line " + (k + 1) + ": drops on a made-up surface, as shown before [55].) Tj T*\n";
            s += "ET";
            const p = objs.length + 1;
            kids.push(p + " 0 R");
            objs.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + w + " " + h + "] /Contents " + (p + 1) + " 0 R /Resources << /Font << /F1 3 0 R >> >> >>");
            objs.push("<< /Length " + s.length + " >>\nstream\n" + s + "\nendstream");
        }
        objs[1] = "<< /Type /Pages /Count " + PAGES + " /Kids [" + kids.join(" ") + "] >>";
        let b = "%PDF-1.4\n";
        const at = [];
        objs.forEach((o, i) => { at.push(b.length); b += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
        const x = b.length;
        b += "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n" + at.map((n) => String(n).padStart(10, "0") + " 00000 n \n").join("");
        return b + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + x + "\n%%EOF";
    }
    async function paper(mixed, state) {
        const path = PathUtils.join(PathUtils.tempDir, "wv-land-" + Date.now() + "-" + Math.floor(Math.random() * 1e6) + ".pdf");
        await IOUtils.writeUTF8(path, pdfBytes(mixed));
        const it = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), libraryID: Zotero.Libraries.userLibraryID });
        it.attachmentContentType = "application/pdf";
        await it.saveTx();
        await IOUtils.remove(path);
        made.push(it);
        // What the reader wrote when it was last closed (reader.js _setState).
        if (state) await IOUtils.writeJSON(PathUtils.join(Zotero.Attachments.getStorageDirectory(it).path, ".zotero-reader-state"), state);
        return it;
    }
    const readerOf = (id) => Zotero.Reader._readers.find((r) => r.itemID === id);
    const viewOf = (id) => { const r = readerOf(id); return r ? wv._wvRefsViewOf(r) : null; };
    /** Where `rect` of page `p` is: px from the quarter line (0: on it), once the reader is still. */
    async function landed(id, p, rect) {
        const v = await wvT.waitFor(() => { const x = viewOf(id); return x && x._iframeWindow && x._iframeWindow.PDFViewerApplication ? x : null; }, 20000, 20);
        assert.isOk(v, "the reader's view");
        await v.initializedPromise;
        const iw = v._iframeWindow, viewer = iw.PDFViewerApplication.pdfViewer;
        await viewer.pagesPromise;
        const cont = iw.document.getElementById("viewerContainer");
        let last = -1, same = 0;
        for (let i = 0; i < 60 && same < 10; i++) { await wvT.sleep(60); same = cont.scrollTop === last ? same + 1 : 0; last = cont.scrollTop; }
        const pg = viewer._pages[p];
        const y = pg.div.offsetTop + (pg.viewport.viewBox[3] - rect[3]) * pg.viewport.scale;
        const max = cont.scrollHeight - cont.clientHeight;
        const want = Math.max(0, Math.min(max, y - cont.clientHeight / 4));
        return { off: Math.round(cont.scrollTop - want), page: viewer.currentPageNumber, zoom: String(viewer.currentScaleValue), scrollTop: Math.round(cont.scrollTop), want: Math.round(want), h: cont.clientHeight };
    }

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvRefsShowEntry", "_wvOutlineScrollToRect", "_wvHighlightAfterOpen", "_wvRefsViewOf", "_bmOpenInReader"]) wvT.method(m);
        win = Zotero.getMainWindow(); T = win.Zotero_Tabs;
    });
    const closeAll = async () => {
        T.select("zotero-pane");
        for (const t of T._tabs.filter((x) => x.data && made.some((m) => m.id === x.data.itemID))) T.close(t.id);
        await wvT.waitFor(() => !Zotero.Reader._readers.some((r) => made.some((m) => m.id === r.itemID)), 8000);
        wvT.purgeDeadReaders();
    };
    afterEach(closeAll);
    after(async function () {
        if (out.length) Zotero.debug("[wv-land]\n" + out.join("\n"));
        await wvT.erase(...made);
    });

    const P = 24, RECT = [60, 289, 300, 294.6];
    const STATES = [
        ["never opened", false, null, "page-width"],
        ["saved on another page, page-width", false, { pageIndex: 6, top: 500, left: 0, scale: "page-width", scrollMode: 0, spreadMode: 0 }, "page-width"],
        ["saved on another page, auto", false, { pageIndex: 6, top: 500, left: 0, scale: "auto", scrollMode: 0, spreadMode: 0 }, "auto"],
        ["saved on another page, 150 %", false, { pageIndex: 6, top: 500, left: 0, scale: 150, scrollMode: 0, spreadMode: 0 }, "1.5"],
        ["pages of three sizes, never opened", true, null, "page-width"],
        ["pages of three sizes, saved on another page", true, { pageIndex: 6, top: 300, left: 0, scale: "page-width", scrollMode: 0, spreadMode: 0 }, "page-width"],
    ];
    const OPENERS = {
        "a reference's place, from the library": (it) => wv._wvRefsShowEntry({ wvLib: true, itemID: it.id, _window: win, tabID: null, type: "pdf" }, { text: "[55]", rects: [[P, ...RECT]], cite: true }),
        "a link to a text": async (it) => {
            const position = { pageIndex: P, rects: [RECT.slice()] };
            await Zotero.Reader.open(it.id, { position });
            wv._wvHighlightAfterOpen(it.id, position, 0, "text");
        },
        "a bookmark of a text": (it) => wv._bmOpenInReader({ type: "text", srcLibraryID: it.libraryID, srcItemKey: it.key, position: { pageIndex: P, rects: [RECT.slice()] } }, false),
    };
    for (const [name, open] of Object.entries(OPENERS)) {
        for (const unloaded of [false, true]) {
            for (const [what, mixed, state, zoom] of STATES) {
                it(name + ": " + what + (unloaded ? ", its tab restored but not loaded" : ""), async function () {
                    const pdf = await paper(mixed, state);
                    if (unloaded) T.add({ type: "reader-unloaded", title: "WV land", data: { itemID: pdf.id }, select: false });
                    await open(pdf);
                    const at = await landed(pdf.id, P, RECT);
                    out.push([name, what, unloaded, JSON.stringify(at)].join(" | "));
                    assert.closeTo(at.off, 0, 3, "a quarter down: " + JSON.stringify(at));
                    if (name.startsWith("a reference")) assert.strictEqual(at.zoom, zoom, "its zoom kept");
                });
            }
        }
    }

    // The same landing with the reader's end of start held by the test, on a loaded reader: what
    // Zotero scrolls late, what the user does meanwhile, and a second landing.
    describe("while the reader is starting", function () {
        let pdf, reader, box, release, view, marks;
        const quarter = () => {
            const pg = view._iframeWindow.PDFViewerApplication.pdfViewer._pages[P];
            return pg.div.offsetTop + (pg.viewport.viewBox[3] - RECT[3]) * pg.viewport.scale - box.clientHeight / 4;
        };
        const land = () => wv._wvReaderLand(reader, { pageIndex: P, rect: RECT }, () => { marks++; }, { view });
        beforeEach(async function () {
            pdf = await paper(false, null);
            await Zotero.Reader.open(pdf.id);
            await landed(pdf.id, P, RECT);
            reader = readerOf(pdf.id);
            box = viewOf(pdf.id)._iframeWindow.document.getElementById("viewerContainer");
            view = { _iframeWindow: viewOf(pdf.id)._iframeWindow, initializedPromise: new Promise((r) => { release = r; }) };
            marks = 0;
            box.scrollTop = 0;
        });

        it("lands at once, and again after Zotero's own late scroll; marked both times", async function () {
            const p = land();
            await wvT.waitFor(() => Math.abs(box.scrollTop - quarter()) <= 3, 3000, 10);
            assert.closeTo(box.scrollTop, quarter(), 3, "at once");
            box.scrollTop = 900;
            release();
            assert.isTrue(await p);
            assert.closeTo(box.scrollTop, quarter(), 3, "the last word");
            assert.equal(marks, 2);
        });

        for (const kind of ["wheel", "mousedown", "keydown"]) {
            it("a user who moves the view meanwhile (" + kind + ") keeps it; the place is still marked", async function () {
                const p = land();
                await wvT.waitFor(() => marks === 1, 3000, 10);
                const w = view._iframeWindow;
                // Trusted, as the user's own: a listener of the plugin's on the reader's page
                // hears no other.
                Components.utils.unwaiveXrays(w).windowUtils.dispatchDOMEventViaPresShellForTesting(w.document.body, new w.Event(kind, { bubbles: true }));
                box.scrollTop = 900;
                release();
                assert.isTrue(await p);
                assert.closeTo(box.scrollTop, 900, 1, "theirs");
                assert.equal(marks, 2, "marked");
            });
        }

        it("a newer landing ends the one before", async function () {
            const p = land();
            const p2 = wv._wvReaderLand(reader, { pageIndex: 3, rect: RECT }, null, { view });
            release();
            await Promise.all([p, p2]);
            const pg = view._iframeWindow.PDFViewerApplication.pdfViewer._pages[3];
            assert.closeTo(box.scrollTop, pg.div.offsetTop + (pg.viewport.viewBox[3] - RECT[3]) * pg.viewport.scale - box.clientHeight / 4, 3);
        });
    });

    // A PDF that comes after the landing has stopped looking (20 s; here 0.4 s, `_wvLandMs`): a slow disk held the
    // database 25 s (2026-12-24, both Zoteros), the landing gave up, and the page stayed where Zotero centres, 136 px off.
    describe("in a PDF that comes later than the wait", function () {
        let was, real, go;
        const SS = /** @type {any} */ (Zotero).SyncedSettings;
        before(() => { wvT.method("_wvReadersLate"); });
        beforeEach(function () {
            was = wv._wvLandMs; wv._wvLandMs = 400;
            // The first thing a reader reads (reader.js _open), held as a held database holds it.
            real = SS.loadAll;
            const gate = new Promise((r) => { go = r; });
            SS.loadAll = async function (...a) { await gate; return real.apply(this, a); };
        });
        afterEach(function () { go(); SS.loadAll = real; wv._wvLandMs = was; });

        for (const [name, open] of Object.entries(OPENERS)) {
            for (const unloaded of [false, true]) {
                it(name + (unloaded ? ", its tab restored but not loaded" : ""), async function () {
                    const pdf = await paper(false, STATES[1][2]);
                    if (unloaded) T.add({ type: "reader-unloaded", title: "WV land", data: { itemID: pdf.id }, select: false });
                    const done = open(pdf);
                    // The link's own tries take 9 s.
                    await wvT.sleep(name.startsWith("a link") ? 11000 : 2000);   // fixed-wait: longer than the wait under test
                    assert.isNotOk(viewOf(pdf.id), "the PDF is not there yet");
                    go();
                    await done;
                    let at = await landed(pdf.id, P, RECT);
                    for (let i = 0; i < 20 && Math.abs(at.off) > 3; i++) { await wvT.sleep(90); at = await landed(pdf.id, P, RECT); }
                    out.push(["late", name, unloaded, JSON.stringify(at)].join(" | "));
                    assert.closeTo(at.off, 0, 3, "a quarter down: " + JSON.stringify(at));
                });
            }
        }

        it("a restored tab closed before its reader comes: nothing waits for it", async function () {
            const pdf = await paper(false, null);
            const { id } = T.add({ type: "reader-unloaded", title: "WV land", data: { itemID: pdf.id }, select: false });
            let got = "waits";
            wv._wvReaderOpened(null, pdf.id).then((r) => { got = r; });
            await wvT.sleep(1200);   // fixed-wait: longer than the wait under test
            assert.equal(got, "waits");
            T.close(id);
            await wvT.waitFor(() => got !== "waits", 5000);
            assert.isNull(got);
        });

        it("the same PDF opened again: the first one no longer waits", async function () {
            const pdf = await paper(false, null);
            T.add({ type: "reader-unloaded", title: "WV land", data: { itemID: pdf.id }, select: false });
            let got = "waits";
            wv._wvReaderOpened(null, pdf.id).then((r) => { got = r; });
            await wvT.sleep(1200);   // fixed-wait: longer than the wait under test
            wv._wvReaderOpened(null, pdf.id);
            await wvT.waitFor(() => got !== "waits", 5000);
            assert.isNull(got);
        });
    });

    // The same, step by step: a real page, its reader's start in the test's hands.
    describe("placed once in a PDF that comes late, unless the user was first", function () {
        let pdf, was, box, iw, viewer, begin, end, view, reader, marks, frame;
        const quarter = () => {
            const pg = viewer._pages[P];
            return pg.div.offsetTop + (pg.viewport.viewBox[3] - RECT[3]) * pg.viewport.scale - box.clientHeight / 4;
        };
        const heard = () => /** @type {any} */ (Components).classes["@mozilla.org/eventlistenerservice;1"].getService(Components.interfaces.nsIEventListenerService).getListenerInfoFor(frame).length;
        before(() => { wvT.method("_wvReadersLate"); });
        beforeEach(async function () {
            pdf = await paper(false, null);
            await Zotero.Reader.open(pdf.id);
            await landed(pdf.id, P, RECT);
            const r = readerOf(pdf.id);
            iw = viewOf(pdf.id)._iframeWindow; viewer = iw.PDFViewerApplication.pdfViewer;
            box = iw.document.getElementById("viewerContainer");
            frame = r._iframe;
            let started = false;
            view = { _iframeWindow: iw, _lastNavigationTime: 0, initializedPromise: new Promise((x) => { end = x; }) };
            reader = { itemID: pdf.id, _iframe: frame, _iframeWindow: r._iframeWindow, get _internalReader() { return started ? { _primaryView: view } : null; } };
            reader._initPromise = new Promise((x) => { begin = () => { started = true; x(true); }; });
            marks = 0; box.scrollTop = 0;
            was = wv._wvLandMs; wv._wvLandMs = 200;
        });
        afterEach(() => { wv._wvLandMs = was; });
        const land = (to) => wv._wvReaderLand(reader, to || { pageIndex: P, rect: RECT }, () => { marks++; });
        const late = async () => { await wvT.sleep(700); };   // fixed-wait: longer than the wait under test

        it("placed and marked once, after Zotero's own last scroll", async function () {
            const n = heard(), p = land();
            await late(); begin(); await wvT.sleep(90);
            assert.closeTo(box.scrollTop, 0, 1, "not before the reader has finished");
            box.scrollTop = 900; end(true);
            assert.isTrue(await p);
            assert.closeTo(box.scrollTop, quarter(), 3);
            assert.equal(marks, 1);
            assert.equal(heard(), n, "no listener left");
        });
        for (const kind of ["wheel", "mousedown", "keydown"]) {
            it("a " + kind + " in the PDF first: the view stays, the place is marked", async function () {
                const p = land();
                await late(); begin(); await wvT.sleep(50);
                Components.utils.unwaiveXrays(iw).windowUtils.dispatchDOMEventViaPresShellForTesting(iw.document.body, new iw.Event(kind, { bubbles: true }));
                box.scrollTop = 900; end(true);
                assert.isTrue(await p);
                assert.closeTo(box.scrollTop, 900, 1, "theirs");
                assert.equal(marks, 1);
            });
        }
        for (const [what, move] of Object.entries({
            "the page": () => { viewer.currentPageNumber = 9; },
            "the zoom": () => { viewer.currentScaleValue = "0.8"; },
            "the place (a jump of Zotero's)": () => { view._lastNavigationTime = Date.now(); },
        })) {
            it(what + " changed meanwhile: the view stays", async function () {
                let found;
                const p = land(() => new Promise((x) => { found = x; }));
                await late(); begin(); end(true);
                assert.isOk(await wvT.waitFor(() => found, 5000), "asked for the place");
                move(); await wvT.sleep(90);
                const at = box.scrollTop;
                found({ pageIndex: P, rect: RECT });
                assert.isTrue(await p);
                assert.closeTo(box.scrollTop, at, 1, "theirs");
            });
        }
        it("a newer landing ends it; so does a reader closed before its end", async function () {
            const n = heard(), p = land();
            await late();
            const p2 = wv._wvReaderLand(reader, { pageIndex: 3, rect: RECT }, null);
            await late(); begin(); await wvT.sleep(50); end(false);
            assert.isFalse(await p); assert.isFalse(await p2);
            assert.equal(marks, 0);
            assert.closeTo(box.scrollTop, 0, 1);
            assert.equal(heard(), n, "no listener left");
        });
    });
});
