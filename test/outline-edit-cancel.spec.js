/* global describe, it, before, beforeEach, afterEach, assert, Zotero, wvT */

// Opening an outline editor and cancelling it changes nothing (review 2026-12-23). Edit Region, Edit
// Position (page and pin), re-pinning by a click and re-anchoring on a text selection each made the
// "Edited" copy of the PDF's outline BEFORE they opened: after a cancel the copy stayed in
// outlines.json, was preferred at the next draw, had no undo step, and the original view refused every
// further edit without a word. The copy is now made at Save, as the rename editor does since 2026-07-24.
//
// A stand-in reader over the real store, with a throw-away document key: the editors' own code runs, the
// surface each one opens (a dialog, a pin, an armed click) is a stand-in that is saved or left alone.
// The two region editors are also opened for real: Cancel clicked, and a page without text.

describe("Weavero — an outline editor that is cancelled leaves the outline alone", function () {
    this.timeout(30000);
    let wv, att, scope, reader, idoc, opened, notes, stubs, n = 0;

    const pos = (p, y) => ({ pageIndex: p, rects: [[50, y, 200, y + 12]] });
    const tree = () => [
        { title: "1 Introduction", position: pos(0, 700), items: [{ title: "1.1 Samples", position: pos(1, 500), items: [] }] },
        { title: "2 Methods", position: pos(2, 300), items: [] },
    ];
    const INDEX = 2;   // "2 Methods" in the drawn order
    const row = () => reader._wvOutlineCache.tree[1];
    const has = () => wv._wvOutlineHasCurated(att.libraryID, att.itemKey);
    const entries = () => { const d = wv._wvOutlineDoc(att.libraryID, att.itemKey); return (d && d.entries) || []; };
    const byTitle = (t) => entries().find(e => e.title === t);
    const stub = (name, fn) => { stubs.push(name); wv[name] = fn; };

    before(function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvOutlineEditRegion", "_wvOutlineEditPosition", "_wvOutlineEditPinPosition", "_wvOutlineBeginManualPin",
            "_wvOutlineBeginSelectRegion", "_wvOutlineHasCurated", "_wvOutlineUndoScope", "_wvRegionEditorOpen", "_wvDomRegionEditorOpen"]) wvT.method(m);
    });

    beforeEach(function () {
        att = { libraryID: 1, itemKey: "WVCNL" + Date.now().toString(36).slice(-2).toUpperCase() + (n++) };
        scope = wv._wvOutlineUndoScope(att);
        idoc = Zotero.getMainWindow().document.implementation.createHTMLDocument("wv-outline-cancel");
        reader = { _type: "pdf", _internalReader: { _primaryView: {} }, _wvOutlineCache: { source: "embedded", tree: tree(), sdtStamp: "" } };
        opened = []; notes = []; stubs = [];
        stub("_wvReaderAtt", () => att);
        stub("_wvReaderRenderOutline", async () => {});
        stub("_wvOutlineNavigate", () => {});
        stub("_wvOutlineScrollToRect", () => {});
        stub("_wvOutlineShowEntryPin", () => {});
        stub("_wvBmPageLabelFor", (_a, i) => String(i + 1));
        stub("_wvReaderPanelNote", (_d, t) => { notes.push(t); });
        stub("_wvPdfPageViewReady", () => true);
    });
    afterEach(async function () {
        for (const s of stubs) delete wv[s];
        await wv._wvOutlineRevert(att.libraryID, att.itemKey);
        wv._wvUndoClear(scope);
    });

    const NEW = pos(3, 640);
    // How each editor is opened, with a stand-in surface; `save` is what its Save (Done, OK, click) calls.
    const EDITORS = {
        "Edit Region": { method: "_wvOutlineEditRegion", arm() { stub("_wvRegionEditorOpen", async (_r, _d, _b, o) => { opened.push(() => o.onCommit(NEW, null)); }); } },
        "Edit Position (pin)": { method: "_wvOutlineEditPinPosition", arm() { stub("_wvReaderShowPin", (_r, _p, _x, o) => { opened.push(() => { o.onMove(NEW); return o.approve.onClick(); }); }); } },
        "re-pin by a click": { method: "_wvOutlineBeginManualPin", arm() { stub("_wvOutlineArmPinPlacement", (_r, _d, placed) => { opened.push(() => placed(3, 50, 640, 4)); }); } },
        "re-anchor on a selection": { method: "_wvOutlineBeginSelectRegion", arm() { stub("_wvOutlineArmSelectRegion", (_r, _d, sel) => { opened.push(() => sel({ position: NEW })); }); } },
    };

    for (const [name, ed] of Object.entries(EDITORS)) {
        it(name + ": cancelled, no edited copy and it opens again; saved, the copy with that edit, one undo step", async () => {
            ed.arm();
            await wv[ed.method](reader, idoc, row(), INDEX, false);
            assert.equal(opened.length, 1, "opened");
            assert.isFalse(has(), "opening it makes no copy");
            // Cancelled: its surface went, nothing was called. The same row again.
            await wv[ed.method](reader, idoc, row(), INDEX, false);
            assert.equal(opened.length, 2, "it opens a second time");
            await opened[1]();
            assert.ok(await wvT.waitFor(() => { const e = byTitle("2 Methods"); return e && e.resolvedPosition; }, 5000, 10), "saved");
            assert.equal(byTitle("2 Methods").resolvedPosition.pageIndex, 3, "on the entry it was opened for");
            assert.equal(entries().length, 3, "the whole outline copied");
            assert.equal(entries().filter(e => e.resolvedPosition).length, 1, "no other entry changed");
            assert.ok(await wvT.waitFor(() => wv._wvUndoPeek(scope).undo, 5000, 10), "an undo step");
            await wv._wvUndo(scope);
            assert.isFalse(has(), "one undo: back to the PDF's own outline");
            assert.isNotOk(wv._wvUndoPeek(scope).undo, "one step only");
        });
    }

    it("Edit Position (page): Cancel makes no copy; OK does, with the page", async () => {
        let answer = null;
        stub("_wvOutlineEditPositionDialog", async () => { opened.push(1); return answer; });
        await wv._wvOutlineEditPosition(reader, idoc, row(), INDEX, false);
        assert.equal(opened.length, 1);
        assert.isFalse(has(), "cancelled: no copy");
        answer = { page: 4, bottom: false };
        await wv._wvOutlineEditPosition(reader, idoc, row(), INDEX, false);
        assert.equal(opened.length, 2, "it opens a second time");
        assert.deepEqual(byTitle("2 Methods").resolvedPosition, { pageIndex: 3, anchor: "top" });
    });

    it("the real region editor on a page (EPUB, snapshot): its Cancel button, then no copy", async () => {
        const d = Zotero.getMainWindow().document.implementation.createHTMLDocument("wv-region");
        d.body.textContent = "The quick brown fox jumps over the lazy dog again";
        const range = d.createRange();
        range.setStart(d.body.firstChild, 4); range.setEnd(d.body.firstChild, 19);
        reader._type = "snapshot";
        reader._internalReader._primaryView = {
            _iframeWindow: { document: d, scrollX: 0, scrollY: 0, innerHeight: 800, scrollTo() {} },
            toDisplayedRange: () => range,
        };
        await wv._wvOutlineEditRegion(reader, idoc, row(), INDEX, false);
        const cancel = /** @type {any} */ ([...d.querySelectorAll(".wv-epub-region-editor button")].find(b => b.textContent === "Cancel"));
        assert.isOk(cancel, "the editor is open");
        cancel.click();
        assert.isNull(d.querySelector(".wv-epub-region-editor"), "closed");
        assert.isFalse(has(), "no copy");
    });

    it("a PDF page without selectable text: the note only, no copy", async () => {
        reader._internalReader._primaryView = { _iframeWindow: { document: idoc, PDFViewerApplication: { pdfViewer: { _pages: [] } } } };
        stub("_wvReaderGetPageData", async () => ({ chars: [] }));
        await wv._wvOutlineEditRegion(reader, idoc, row(), INDEX, false);
        assert.equal(notes.length, 1, "the note");
        assert.isFalse(has(), "no copy");
    });

    it("another edit made the copy while the editor was open: Save lands on the same heading", async () => {
        EDITORS["Edit Region"].arm();
        await wv._wvOutlineEditRegion(reader, idoc, row(), INDEX, false);
        await wv._wvOutlineEnsureCurated(att.libraryID, att.itemKey, "embedded", tree());
        await wv._wvOutlineDeleteEntry(att.libraryID, att.itemKey, byTitle("1.1 Samples").id);
        await opened[0]();
        assert.equal(byTitle("2 Methods").resolvedPosition.pageIndex, 3);
        assert.isNotOk(byTitle("1 Introduction").resolvedPosition);
    });

    it("the outline was extracted again while the editor was open: Save lands on the same heading", async () => {
        EDITORS["Edit Region"].arm();
        await wv._wvOutlineEditRegion(reader, idoc, row(), INDEX, false);
        reader._wvOutlineCache = { source: "extracted", sdtStamp: "new", tree: [{ title: "Abstract", position: pos(0, 760), items: [] }, ...tree()] };
        await opened[0]();
        assert.equal(byTitle("2 Methods").resolvedPosition.pageIndex, 3);
        assert.equal(entries().filter(e => e.resolvedPosition).length, 1);
    });
});
