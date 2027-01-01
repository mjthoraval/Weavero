/* global describe, it, before, after, assert, Zotero, Services, Components, PathUtils, IOUtils, wvT */

// A PDF split in two, and the reader's sidebar (review of 1.4.0-trial369.8, 2026-12-31): every row of the Outline and of the
// Bookmarks moved the first half, also while one read in the second, and the place shown was always the first half's. The rule
// is Zotero's own sidebar's (reader.js _lastView): the half last used. One case per kind of row, split both ways; where a pin or
// a page's mark is drawn, it is in that half alone; with Ctrl the other half goes. The figures' rows: outline-objects.spec.js.
describe("Weavero — the sidebar in a PDF split in two", function () {
    this.timeout(180000);
    const Cu = Components.utils, W = 612, H = 792, PAGES = 7;
    const TOP = [72, 740, 200, 754];   // each page's heading, near its top
    const rectOf = (y) => [72, y, 200, y + 14];
    let wv, win, reader, att, ann, idoc, file;

    function pdf() {
        const objs = ["<< /Type /Catalog /Pages 2 0 R >>",
            "<< /Type /Pages /Kids [" + Array.from({ length: PAGES }, (_x, i) => (4 + 2 * i) + " 0 R").join(" ") + "] /Count " + PAGES + " >>",
            "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
        for (let i = 0; i < PAGES; i++) {
            const text = "BT /F1 14 Tf 72 743 Td (Heading " + (i + 1) + ") Tj ET\nBT /F1 14 Tf 72 403 Td (A line of page " + (i + 1) + ") Tj ET";
            objs.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + W + " " + H + "] /Resources << /Font << /F1 3 0 R >> >> /Contents " + (5 + 2 * i) + " 0 R >>");
            objs.push("<< /Length " + text.length + " >>\nstream\n" + text + "\nendstream");
        }
        let out = "%PDF-1.4\n";
        const at = objs.map((o, i) => { const p = out.length; out += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; return p; });
        const xref = out.length;
        return out + "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n" + at.map((p) => String(p).padStart(10, "0") + " 00000 n \n").join("")
            + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
    }

    const ir = () => Cu.waiveXrays(reader._internalReader);
    const halves = () => [ir()._primaryView, ir()._secondaryView];
    const docOf = (v) => v._iframeWindow.document;
    const box = (v) => docOf(v).getElementById("viewerContainer");
    const pagesOf = (v) => { const a = v && v._iframeWindow && v._iframeWindow.PDFViewerApplication; return (a && a.pdfViewer && a.pdfViewer._pages) || []; };
    const laid = (v) => { const p = pagesOf(v); return p.length === PAGES && !!p[PAGES - 1].viewport && !!p[1].div && p[1].div.offsetTop > 100; };
    /** The page a quarter down the view of a half, from 1: where a jump puts what it goes to. */
    const pageIn = (v) => { const c = box(v), y = c.scrollTop + c.clientHeight / 4 + 4; let n = 1; pagesOf(v).forEach((p, i) => { if (p.div.offsetTop <= y) n = i + 1; }); return n; };
    const at = () => halves().map(pageIn);
    const pins = () => halves().map((v) => docOf(v).querySelectorAll(".wv-reader-pin").length);
    const row = (title) => { const r = [...idoc.querySelectorAll(".wv-outline-list .wv-outline-row")].find((x) => x._wvOl && x._wvOl.entry && x._wvOl.entry.title === title); assert.isOk(r, "fixture: the row " + title); return r; };
    /** The place the sidebar shows. */
    const current = () => { const r = idoc.querySelector(".wv-outline-list .wv-outline-row.wv-outline-current"); return r ? r._wvOl.entry.title : "none"; };
    const NAMES = ["the first half", "the second half"], CTRL = () => (Zotero.isMac ? { button: 0, metaKey: true } : { button: 0, ctrlKey: true });

    /** Half `i` used last: the focus of its window, which is how the reader itself knows (pdf-view.js, dom-view.tsx -> reader.js
     *  onFocus). A window that is not in front gets no such event of its own. */
    function use(i) {
        const w = Cu.unwaiveXrays(halves()[i]._iframeWindow);
        w.dispatchEvent(new w.FocusEvent("focus"));
        assert.strictEqual(ir()._state.primary, i === 0, "fixture: the half in use");
    }
    /** What Weavero keeps on the reader of a closed page: its window, its view, what stands in it, or what is dead already (which
     *  only a closed page can be here, and any question to it throws). */
    function kept(w, d, v) {
        const obj = (a) => !!a && typeof a === "object", dead = (a) => obj(a) && Cu.isDeadWrapper(a);
        const same = (a, b) => obj(a) && !dead(a) && !dead(b) && Cu.unwaiveXrays(a) === Cu.unwaiveXrays(b);
        const one = (x) => dead(x) || same(x, w) || same(x, d) || same(x, v);
        const of = (x) => one(x) || (obj(x) && [x.ownerDocument, x.view, x.startContainer].some((y) => one(y) || (obj(y) && one(y.ownerDocument))));
        return Object.keys(reader).filter((k) => k.startsWith("_wv")).filter((k) => { const x = reader[k]; return of(x) || (obj(x) && typeof x.forEach === "function" && typeof x.set === "function" && [...x.values()].some(of)); });
    }
    /** Both halves on page 1, no pin left, half `i` used last. */
    async function start(i) {
        use(i);
        await wvT.sleep(350);   // fixed-wait: a page's mark of the jump before comes 260 ms after it.
        for (const v of halves()) {
            for (const p of docOf(v).querySelectorAll(".wv-reader-pin, .wv-reader-pin-caret")) p.remove();
            box(v).scrollTop = 0;
        }
        assert.isOk(await wvT.waitFor(() => at().join() === "1,1", 5000, 20), "fixture: both on page 1, not " + at());
    }
    /** After `go()` with each half used last in turn: the page of both halves, and their pins. */
    async function each(go, page) {
        const got = {};
        for (const i of [1, 0]) {
            await start(i);
            await go();
            await wvT.waitFor(() => at().includes(page), 8000, 20);
            await wvT.sleep(400);   // fixed-wait: a late mark, and that the other half does not follow.
            got[NAMES[i]] = { pages: at(), pins: pins() };
        }
        return got;
    }
    const want = (page, pin) => ({ "the second half": { pages: [1, page], pins: [0, pin] }, "the first half": { pages: [page, 1], pins: [pin, 0] } });

    before(async function () {
        wv = wvT.plugin();
        win = wvT.win();
        for (const m of ["_wvOutlineEnsureCurated", "_wvOutlineSetEntryPosition", "_wvReaderRenderOutline", "_wvNavigateReaderBookmark"]) wvT.method(m);
        file = PathUtils.join(PathUtils.tempDir, "wv-split-half-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(file, pdf());
        att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(file) });
        ann = await Zotero.Annotations.saveFromJSON(att, /** @type {any} */ ({ key: /** @type {any} */ (Zotero).DataObjectUtilities.generateKey(), type: "highlight", color: "#ffd400", text: "invented", comment: "", pageLabel: "5", tags: [],
            sortIndex: "00004|000001|00388", position: { pageIndex: 4, rects: [rectOf(400)] } }));
        reader = await wvT.openReaderTab(att.id);
        assert.isOk(reader, "fixture: the reader");
        idoc = reader._iframeWindow.document;
        assert.isOk(await wvT.waitFor(() => laid(ir()._primaryView), 30000, 100), "fixture: the pages");
        ir().toggleSidebar(true);
        assert.isOk(await wvT.waitFor(() => idoc.getElementById("viewOutline") && idoc.querySelector(".wv-outline-reader-view"), 20000, 50), "fixture: the outline's view");
        const entry = (title, pageIndex, rect) => ({ title, position: { pageIndex, rects: [rect] }, items: [] });
        await wv._wvOutlineEnsureCurated(att.libraryID, att.key, "embedded", [entry("Start", 0, TOP), entry("Pinned", 1, [100, 400, 100, 400]), entry("Boxed", 2, rectOf(400)), entry("Whole page", 3, [0, 792, 0, 792]), entry("End", 6, TOP)]);
        idoc.getElementById("viewOutline").click();
        await wv._wvReaderRenderOutline(reader, idoc);
        // As Set Target stores them.
        for (const [title, pos] of [["Pinned", { pageIndex: 1, rects: [[100, 400, 100, 400]], anchor: "point" }], ["Whole page", { pageIndex: 3, rects: [[0, 792, 0, 792]], anchor: "top" }]]) {
            await wv._wvOutlineSetEntryPosition(att.libraryID, att.key, row(title)._wvOl.entry.id, pos, title);
        }
        await wv._wvReaderRenderOutline(reader, idoc);
        assert.isOk(await wvT.waitFor(() => { const r = idoc.querySelector(".wv-outline-row"); return r && r.getBoundingClientRect().width > 0; }, 8000, 50), "fixture: the outline in sight");
    });
    after(async function () {
        try { await wv._wvOutlineRevert(att.libraryID, att.key); } catch (e) {}
        if (reader) wvT.closeReaderTab(reader);
        if (att) await wvT.erase(att);
        if (file) await IOUtils.remove(file, { ignoreAbsent: true });
        try { wvT.pointerAway(win); } catch (e) {}
    });

    for (const [way, how] of [["toggleHorizontalSplit", "one above the other"], ["toggleVerticalSplit", "side by side"]]) describe(how, function () {
        before(async () => {
            ir()[way](true);
            assert.isOk(await wvT.waitFor(() => laid(ir()._secondaryView) && laid(ir()._primaryView), 30000, 100), "fixture: two halves");
            await wvT.sleep(300);   // fixed-wait: a half just opened goes to its own first place.
        });
        after(async () => { ir().disableSplitView(); await wvT.waitFor(() => !ir()._secondaryView, 8000); });

        it("a heading of the Outline", async () => { assert.deepEqual(await each(() => row("Boxed").click(), 3), want(3, 0)); });
        it("an entry that goes to a page's top: its mark too", async () => { assert.deepEqual(await each(() => row("Whole page").click(), 4), want(4, 1)); });
        it("an entry with a pin: the pin too", async () => { assert.deepEqual(await each(() => row("Pinned").click(), 2), want(2, 1)); });

        const go = (bm, e) => () => wv._wvNavigateReaderBookmark(reader, bm, e || { button: 0 });
        const POINT = { id: "wv-TestSh1", type: "position", viewType: "pdf", label: "WV-TEST", location: { pageIndex: 1 }, position: { pageIndex: 1, rects: [[100, 400, 100, 400]] } };
        const TEXT = { id: "wv-TestSh2", type: "text", viewType: "pdf", label: "WV-TEST", location: { pageIndex: 2 }, position: { pageIndex: 2, rects: [rectOf(400)] } };
        it("a bookmark of a place: its pin too", async () => { assert.deepEqual(await each(go(POINT), 2), want(2, 1)); });
        it("a bookmark of a text", async () => { assert.deepEqual(await each(go(TEXT), 3), want(3, 0)); });
        it("a bookmark of a page: its mark too", async () => { assert.deepEqual(await each(go({ id: "wv-TestSh3", type: "page", viewType: "pdf", label: "WV-TEST", location: { pageIndex: 3 }, position: { pageIndex: 3 } }), 4), want(4, 1)); });
        it("a bookmark of an annotation", async () => { assert.deepEqual(await each(go({ id: "wv-TestSh4", type: "item", libraryID: att.libraryID, itemKey: ann.key, label: "WV-TEST" }), 5), want(5, 0)); });

        // What a row's menu opens on the page: drawn, dragged and saved in one half.
        const editing = async (title, method, page, there) => {
            const got = {}, stop = () => { for (const v of halves()) { if (v._wvRegionEditor) v._wvRegionEditor.destroy(); wv._wvPinRemove(docOf(v), { force: true }); } };
            for (const i of [1, 0]) {
                await start(i);
                const r = row(title);
                try {
                    await wv[method](reader, idoc, r._wvOl.entry, r._wvOl.index, r._wvOl.curatedView);
                    await wvT.waitFor(() => at().includes(page) && halves().some(there), 8000, 20);
                    got[NAMES[i]] = { pages: at(), there: halves().map((v) => !!there(v)) };
                }
                finally { stop(); }
            }
            assert.deepEqual(got, { "the second half": { pages: [1, page], there: [false, true] }, "the first half": { pages: [page, 1], there: [true, false] } });
        };
        it("Edit Position of an entry with a pin: the pin to drag, with its Done", () => editing("Pinned", "_wvOutlineEditPinPosition", 2, (v) => docOf(v).querySelector(".wv-reader-pin-approve")));
        it("Edit Region of a heading: its handles", () => editing("Boxed", "_wvOutlineEditRegion", 3, (v) => v._wvRegionEditor));

        it("a press in the other half while a pin waits for its page: the pin is in the half of its click", async () => {
            await start(1);
            let waits = 0;
            const real = wv._wvPdfPageViewReady;
            wv._wvPdfPageViewReady = function (...a) { return ++waits > 2 && real.apply(this, a); };
            try {
                row("Pinned").click();
                use(0);
                await wvT.waitFor(() => pins().join() !== "0,0", 5000, 20);
            }
            finally { delete wv._wvPdfPageViewReady; }
            assert.isAbove(waits, 2, "fixture: it waited");
            assert.deepEqual(pins(), [0, 1]);
        });
        it("Edit Position in one half, a press in the other, then on the pin: it is drawn again where it was", async () => {
            await start(1);
            const r = row("Pinned"), d = () => docOf(halves()[1]);
            try {
                await wv._wvOutlineEditPinPosition(reader, idoc, r._wvOl.entry, r._wvOl.index, r._wvOl.curatedView);
                const pin = await wvT.waitFor(() => d().querySelector(".wv-reader-pin"), 8000, 20);
                assert.isOk(pin, "fixture: the pin");
                use(0);
                const w = Cu.unwaiveXrays(halves()[1]._iframeWindow), b = pin.getBoundingClientRect();
                const send = (el, type) => Cu.unwaiveXrays(el).dispatchEvent(new w.PointerEvent(type, { clientX: b.left + b.width / 2, clientY: b.top + 8, button: 0, pointerId: 1, bubbles: true, cancelable: true }));
                send(pin, "pointerdown"); send(d(), "pointerup");
                await wvT.waitFor(() => d().querySelector(".wv-reader-pin") !== pin, 3000, 20);
                await wvT.sleep(200);   // fixed-wait: that none comes in the first half.
                assert.deepEqual(pins(), [0, 1]);
            }
            finally { for (const v of halves()) wv._wvPinRemove(docOf(v), { force: true }); }
        });

        it("a bookmark of the page one reads, made without a click on the page: that half's page", async () => {
            const got = {};
            for (const i of [1, 0]) {
                await start(i);
                halves()[i]._iframeWindow.PDFViewerApplication.pdfViewer.currentPageNumber = 6;
                got[NAMES[i]] = wv._wvCaptureReaderLocation(reader).location.pageIndex;
            }
            assert.deepEqual(got, { "the second half": 5, "the first half": 5 });
        });

        it("with Ctrl the other half goes, the one last used stays", async () => {
            const got = await each(go(TEXT, CTRL()), 3);
            assert.deepEqual(got["the second half"].pages, [3, 1], "the second one used last");
            assert.deepEqual(got["the first half"].pages, [1, 3], "the first one used last");
        });

        it("the place shown in the Outline: the half last used, by a press alone, by a scroll in it, after a click", async () => {
            const shown = async (title) => { await wvT.waitFor(() => current() === title, 4000, 20); return current(); };
            await start(0);
            const two = halves()[1], page3 = pagesOf(two)[2].div;
            box(two).scrollTop = page3.offsetTop + 0.6 * page3.offsetHeight - box(two).clientHeight / 4;   // where one reads: on page 3, under its line
            reader._wvOutlineNavTime = 0;
            await wvT.sleep(300);   // fixed-wait: a scroll in the half not in use says nothing.
            const got = [await shown("Start")];
            use(1);
            got.push(await shown("Boxed"));
            use(0);
            got.push(await shown("Start"));
            use(1);
            box(halves()[1]).scrollTop = pagesOf(halves()[1])[PAGES - 1].div.offsetTop + 300;
            got.push(await shown("End"));
            row("Boxed").click();
            await wvT.sleep(1900);   // fixed-wait: the place is looked at again 1.6 s after a click.
            got.push(current());
            assert.deepEqual(got, ["Start", "Boxed", "Start", "End", "Boxed"]);
        });
    });

    it("one real press in a half, no scroll: its place; and back", async () => {
        ir().toggleHorizontalSplit(true);
        try {
            assert.isOk(await wvT.waitFor(() => laid(ir()._secondaryView), 30000, 100), "fixture: two halves");
            await wvT.sleep(300);   // fixed-wait: a half just opened goes to its own first place.
            await start(0);
            reader._wvOutlineNavTime = 0;
            box(halves()[1]).scrollTop = pagesOf(halves()[1])[PAGES - 1].div.offsetTop + 300;
            win.focus();
            const front = await wvT.waitFor(() => (Services.focus.activeWindow === win ? true : null), 5000, 25), got = [];
            assert.isOk(front, "fixture: the window in front");
            for (const i of [1, 0, 1]) {
                const w = Cu.unwaiveXrays(halves()[i]._iframeWindow);
                for (const t of ["mousedown", "mouseup"]) {
                    if (typeof w.windowUtils.sendMouseEvent === "function") w.windowUtils.sendMouseEvent(t, 12, w.innerHeight / 2, 0, 1, 0);
                    else w.synthesizeMouseEvent(t, 12, w.innerHeight / 2, { button: 0, clickCount: 1 });
                }
                assert.isOk(await wvT.waitFor(() => ir()._state.primary === (i === 0) || null, 3000, 20), "fixture: Zotero took the press in " + NAMES[i]);
                await wvT.waitFor(() => current() === (i ? "End" : "Start"), 3000, 20);
                got.push(current());
            }
            assert.deepEqual(got, ["End", "Start", "End"]);
        }
        finally { ir().disableSplitView(); await wvT.waitFor(() => !ir()._secondaryView, 8000); }
    });

    it("the split closed: the first half's place again", async () => {
        ir().toggleHorizontalSplit(true);
        assert.isOk(await wvT.waitFor(() => laid(ir()._secondaryView), 30000, 100), "fixture: two halves");
        await wvT.sleep(300);   // fixed-wait: a half just opened goes to its own first place.
        await start(1);
        reader._wvOutlineNavTime = 0;
        box(halves()[1]).scrollTop = pagesOf(halves()[1])[PAGES - 1].div.offsetTop + 300;
        assert.isOk(await wvT.waitFor(() => current() === "End", 4000, 20), "fixture: the second half's place, not " + current());
        ir().disableSplitView();
        assert.isOk(await wvT.waitFor(() => !ir()._secondaryView, 8000), "fixture: closed");
        assert.isOk(await wvT.waitFor(() => current() === "Start", 5000, 20), "not " + current());
    });

    for (const second of [false, true]) it("Reading Mode " + (second ? "in the second half, the split closed" : "turned off") + ": the reader keeps nothing of its page", async () => {
        const key = second ? "_secondarySDTView" : "_primarySDTView", k = second ? "rm2" : "rm";
        try {
            if (second) {
                ir().toggleHorizontalSplit(true);
                assert.isOk(await wvT.waitFor(() => laid(ir()._secondaryView), 30000, 100), "fixture: two halves");
            }
            await ir()._setReadingMode(!second, true);
            assert.isOk(await wvT.waitFor(() => { const x = ir()[key]; return !ir()._state.readingModeLoading && x && x._iframeWindow && x._iframeWindow.document.querySelector("#sdt-content > [data-ref-path]"); }, 60000, 100), "fixture: Reading Mode");
            const v = ir()[key], w = v._iframeWindow, d = w.document;
            wv._wvOutlineSpyWire(reader, idoc);
            assert.isFunction(reader["_wvOlSpyHandler_" + k], "fixture: it is listened to");
            if (second) ir().disableSplitView();
            else await ir()._setReadingMode(true, false);
            assert.isOk(await wvT.waitFor(() => !ir()[key], 8000), "fixture: closed");
            await wvT.waitFor(() => !kept(w, d, v).length, 3000, 20);
            assert.deepEqual(kept(w, d, v), []);
        }
        finally {
            if (ir()._primarySDTView) await ir()._setReadingMode(true, false);
            ir().disableSplitView();
            await wvT.waitFor(() => !ir()._secondaryView && !wv._wvReadingModeActive(reader), 8000);
        }
    });

    // A mode that waits for a gesture listens in both halves (_wvArmBegin): the closed one's page stayed in memory with it.
    for (const [what, begin, hears] of /** @type {Array<[string, (done: () => void) => void, ((v: any) => number) | null]>} */ ([
        ["Pin a Spot", (done) => wv._wvOutlineArmPinPlacement(reader, idoc, done), (v) => docOf(v).querySelectorAll(".wv-pin-ghost").length],
        ["Select Text", (done) => wv._wvOutlineArmSelectRegion(reader, idoc, done), null],
    ])) describe(what + " waiting while the split closes", () => {
        const split = async () => {
            ir().toggleHorizontalSplit(true);
            assert.isOk(await wvT.waitFor(() => laid(ir()._secondaryView), 30000, 100), "fixture: two halves");
            await wvT.sleep(300);   // fixed-wait: a half just opened goes to its own first place.
        };
        const close = async () => {
            ir().disableSplitView();
            assert.isOk(await wvT.waitFor(() => !ir()._secondaryView, 8000), "fixture: closed");
            await wvT.sleep(600);   // fixed-wait: Weavero looks 150 ms after a closing.
        };
        after(async () => { if (reader._wvArmEnd) reader._wvArmEnd(); ir().disableSplitView(); if (ir()._primarySDTView) await ir()._setReadingMode(true, false); await wvT.waitFor(() => !ir()._secondaryView && !wv._wvReadingModeActive(reader), 8000); });

        // That nothing of the closed half is kept: test/unit/one-shot.unit.ts (its page is dead by then, and cannot be asked).
        it("in both halves: it goes on in the first, where Escape ends it", async () => {
            await split();
            begin(() => {});
            try {
                assert.isFunction(reader._wvArmEnd, "fixture: it waits");
                if (hears) assert.deepEqual(halves().map(hears), [1, 1], "fixture: its marker in each half");
                await close();
                assert.isFunction(reader._wvArmEnd, "it still waits");
                if (hears) assert.strictEqual(hears(ir()._primaryView), 1, "its marker");
                const d = docOf(ir()._primaryView), w = d.defaultView;
                d.dispatchEvent(new w.KeyboardEvent("keydown", Cu.cloneInto({ key: "Escape", bubbles: true }, w)));
                assert.isNotOk(reader._wvArmEnd, "ended by Escape");
                if (hears) assert.strictEqual(hears(ir()._primaryView), 0, "its marker gone");
            }
            finally { if (reader._wvArmEnd) reader._wvArmEnd(); }
        });
        if (hears) for (const again of [false, true]) it("in the second alone, Reading Mode on in the first" + (again ? ", another half opened at once" : "") + ": it ends", async () => {
            if (ir()._primarySDTView) await ir()._setReadingMode(true, false);
            await split();
            await ir()._setReadingMode(true, true);
            assert.isOk(await wvT.waitFor(() => { const x = ir()._primarySDTView; return !ir()._state.readingModeLoading && x && x._iframeWindow && x._iframeWindow.document.querySelector("#sdt-content > [data-ref-path]"); }, 60000, 100), "fixture: Reading Mode");
            begin(() => {});
            assert.isFunction(reader._wvArmEnd, "fixture: it waits");
            const second = ir()._secondaryView;
            if (again) {
                ir().disableSplitView();
                ir().toggleHorizontalSplit(true);
                assert.isOk(await wvT.waitFor(() => ir()._secondaryView !== second && laid(ir()._secondaryView), 30000, 100), "fixture: another second half");
                await wvT.waitFor(() => !reader._wvArmEnd, 5000);
            }
            else await close();
            assert.isNotOk(reader._wvArmEnd, "ended");
        });
    });

    // Their views are other classes: a web page by a selector, a book by its CFI.
    for (const [what, kind, paged] of /** @type {Array<[string, string, boolean]>} */ ([["a web page", "snapshot", false], ["a book (EPUB) that scrolls", "epub", false], ["a book (EPUB) in pages, as Zotero opens it", "epub", true]])) describe(what, function () {
        let item, was;
        const N = 12, name = (i) => "Section " + i, doc2 = (v) => v && v._iframeDocument;
        const heading = (v, i) => [...doc2(v).querySelectorAll("h2")].find((h) => h.textContent === name(i));
        const body = Array.from({ length: N }, (_x, i) => "<h2 id=\"s" + (i + 1) + "\">" + name(i + 1) + "</h2>" + Array.from({ length: 14 }, () => "<p>An invented line of text.</p>").join("")).join("\n");
        const sees = (v, i) => { const r = heading(v, i).getBoundingClientRect(), w = v._iframeWindow; return r.width > 0 && r.bottom > 0 && r.top < w.innerHeight && r.right > 0 && r.left < w.innerWidth; };
        const spot = (v) => { const r = heading(v, 1).getBoundingClientRect(); return Math.round(r.left) + "," + Math.round(r.top); };
        const home = (v) => { if (paged) v.flow.navigateToFirstPage(); else v._iframeWindow.scrollTo(0, 0); };
        const scrollTo = (v, i) => { const w = v._iframeWindow; if (paged) v.flow.scrollIntoView(heading(v, i)); else w.scrollTo(0, w.scrollY + heading(v, i).getBoundingClientRect().top - w.innerHeight / 8); };
        const flow = async (v) => {
            if (kind !== "epub") return;
            v.setFlowMode(paged ? "paginated" : "scrolled");
            assert.isOk(await wvT.waitFor(() => doc2(v).body.classList.contains("flow-mode-paginated") === paged, 5000, 20), "fixture: the book's way of moving");
        };

        before(async () => {
            was = { reader, idoc };
            if (kind === "epub") {
                const real = wvT.minimalEPUBParts;
                wvT.minimalEPUBParts = (t) => real.call(wvT, t).map((p) => (p[0] === "OEBPS/ch1.xhtml" ? [p[0], p[1].replace("</section>", body + "</section>"), p[2]] : p));
                try { item = await wvT.createTestEPUBItem("wv-split-half"); }
                finally { wvT.minimalEPUBParts = real; }
            }
            else {
                const path = PathUtils.join(PathUtils.tempDir, "wv-split-half-" + Date.now() + ".html");
                await IOUtils.writeUTF8(path, "<!DOCTYPE html><html><head><meta charset=\"utf-8\"><title>WV-TEST</title></head><body>" + body + "</body></html>");
                try { item = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path) }); }
                finally { await IOUtils.remove(path); }
            }
            reader = await wvT.openReaderTab(item.id);
            const v = await wvT.domViewOf(reader, name(N));
            assert.isOk(v, "fixture: the page");
            await v.initializedPromise;
            await flow(v);
            idoc = reader._iframeWindow.document;
            ir().toggleSidebar(true);
            assert.isOk(await wvT.waitFor(() => idoc.getElementById("viewOutline") && idoc.querySelector(".wv-outline-reader-view"), 20000, 50), "fixture: the outline's view");
            assert.isOk(heading(v, N), "fixture: the headings");
            const tree = [];
            for (let i = 1; i <= N; i++) tree.push({ title: name(i), position: place(v, i), items: [] });
            await wv._wvOutlineEnsureCurated(item.libraryID, item.key, "embedded", tree);
            idoc.getElementById("viewOutline").click();
            await wv._wvReaderRenderOutline(reader, idoc);
            ir().toggleHorizontalSplit(true);
            assert.isOk(await wvT.waitFor(() => { const x = ir()._secondaryView; return x && doc2(x) && doc2(x).body && heading(x, N) ? true : null; }, 30000, 100), "fixture: two halves");
            await ir()._secondaryView.initializedPromise;
            await flow(ir()._secondaryView);
            await wvT.sleep(500);   // fixed-wait: a half just opened goes to its own first place.
        });
        after(async () => {
            try { ir().disableSplitView(); } catch (e) {}
            try { await wv._wvOutlineRevert(item.libraryID, item.key); } catch (e) {}
            if (reader && reader !== was.reader) wvT.closeReaderTab(reader);
            if (item) await wvT.erase(item);
            reader = was.reader; idoc = was.idoc;
        });
        function place(v, i) {
            if (kind === "snapshot") return { type: "CssSelector", value: "#s" + i };
            const r = doc2(v).createRange();
            r.selectNodeContents(heading(v, i));
            return { type: "FragmentSelector", conformsTo: "http://www.idpf.org/epub/linking/cfi/epub-cfi.html", value: v.getCFI(r).toString() };
        }
        async function go2(go, to) {
            const got = {};
            for (const i of [1, 0]) {
                const mine = halves()[i], other = halves()[1 - i];
                for (const v of [mine, other]) home(v);
                assert.isOk(await wvT.waitFor(() => !sees(mine, to) && !sees(other, to), 3000, 20), "fixture: both at the start");
                const was2 = spot(other);
                use(i);
                go();
                await wvT.waitFor(() => sees(mine, to), 6000, 20);
                await wvT.sleep(300);   // fixed-wait: that the other half does not follow.
                got[NAMES[i]] = [sees(mine, to) ? "there" : "not there", spot(other) === was2 ? "stayed" : "moved"];
            }
            assert.deepEqual(got, { "the second half": ["there", "stayed"], "the first half": ["there", "stayed"] });
        }
        it("a heading of the Outline", () => go2(() => row(name(7)).click(), 7));
        it("a bookmark of a text", () => { const p = place(halves()[0], 8); return go2(() => wv._wvNavigateReaderBookmark(reader, { id: "wv-TestSh9", type: "text", viewType: kind, label: "WV-TEST", position: p, location: kind === "epub" ? { cfi: p.value } : {} }, { button: 0 }), 8); });
        it("the place shown: by a press alone and by a scroll, in each half", async () => {
            // In pages the place is what the page begins with: the end of the section before, when the heading is further down on it.
            const shown = async (i) => { const ok = () => current() === name(i) || (paged && current() === name(i - 1)); await wvT.waitFor(ok, 4000, 20); return ok() ? i : current(); };
            reader._wvOutlineNavTime = 0;
            use(0); scrollTo(halves()[0], 3); scrollTo(halves()[1], 9);
            const got = [await shown(3)];
            use(1); got.push(await shown(9));
            scrollTo(halves()[1], 5); got.push(await shown(5));
            use(0); got.push(await shown(3));
            scrollTo(halves()[0], 10); got.push(await shown(10));
            assert.deepEqual(got, [3, 9, 5, 3, 10]);
        });
        it("the split closed: the reader keeps nothing of the second half", async () => {
            const v = halves()[1], w = v._iframeWindow, d = w.document;
            use(1);
            wv._wvOutlineSpyWire(reader, idoc);
            wv._wvOutlineSpyUpdate(reader, idoc);
            if (kind === "epub") assert.isNotEmpty(kept(w, d, v), "fixture: its page is watched");
            assert.isFunction(reader._wvOlSpyHandler_win2, "fixture: it is listened to");
            ir().disableSplitView();
            assert.isOk(await wvT.waitFor(() => !ir()._secondaryView, 8000), "fixture: closed");
            await wvT.waitFor(() => !reader._wvOlSpyHandler_win2 && !kept(w, d, v).length, 5000, 20);
            assert.deepEqual([kept(w, d, v), Object.keys(reader).filter((k) => k.endsWith("_win2"))], [[], []]);
            if (kind === "epub") assert.isOk(reader._wvOlSpyBodyEl && reader._wvOlSpyBodyEl.isConnected, "the first half is watched again");
        });
    });
});
