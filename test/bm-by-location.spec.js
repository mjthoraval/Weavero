/* global describe, it, before, afterEach, assert, Zotero, Components, wvT */

// The reader's bookmarks sorted By Location (review of 27 Dec 2026): in an EPUB or a snapshot nothing moved, as only a place
// with a page and boxes counted; and the keys it sorts by were kept for good when made too early, or once moved.

describe("Weavero — the reader's bookmarks By Location", function () {
    this.timeout(120000);
    let wv, att, reader;

    before(() => {
        wv = wvT.plugin();
        for (const m of ["_wvBmSortNodesForDisplay", "_wvBackfillDomSortIndices", "_wvBackfillReaderSortIndices", "_wvBmNodeSortKey", "_wvReaderGetPageData"]) wvT.method(m);
    });

    afterEach(async () => {
        delete wv._wvReaderGetPageData;
        if (reader) wvT.closeReaderTab(reader);
        if (att) {
            try {
                for (const b of wv._bmReaderList(att.libraryID, att.key)) await wv._bmReaderRemove(att.libraryID, att.key, b.id);
                wv._wvUndoClear(wv._wvBmUndoScope("rb:" + att.libraryID + ":" + att.key));
            } catch (e) {}
            await wvT.erase(att);
        }
        reader = att = null;
    });

    const add = (rec) => wv._bmReaderAdd(att.libraryID, att.key, { type: "position", label: "WV-TEST", ...rec });
    const stored = (id) => wv._bmReaderList(att.libraryID, att.key).find((b) => b.id === id);
    const idle = () => wvT.waitFor(() => !wv._wvSortBackfillRunning || !wv._wvSortBackfillRunning.size, 20000, 20);

    /** The rows of This Document as they are drawn, by the names in `ids`. */
    async function shown(ids, dir) {
        const idoc = reader._iframeWindow.document;
        wv._wvReaderSetBmSort("local", "location", dir, reader);
        wv._wvReaderRenderBmList(reader, idoc);
        const rows = () => [...idoc.querySelectorAll(".wv-bm-grp-local .wv-bm-reader-row")].map((r) => Object.keys(ids).find((k) => ids[k] === r.getAttribute("data-wv-bm-id")));
        await wvT.waitFor(() => rows().length === Object.keys(ids).length, 5000, 20);
        return rows().join(" ");
    }
    async function openBookmarks() {
        const idoc = reader._iframeWindow.document;
        // Before its page is there a PDF has no text to give, and what was asked is asked again only at the next drawing.
        if (reader._type === "pdf") assert.isOk(await wvT.waitFor(() => { try { return wv._wvPdfPageViewReady(reader, 0); } catch (e) { return false; } }, 30000, 50), "fixture: the page");
        reader._internalReader.toggleSidebar(true);
        (await wvT.waitFor(() => idoc.querySelector(".wv-bm-reader-tab"), 20000, 20)).click();
        assert.isOk(await wvT.waitFor(() => idoc.querySelector(".wv-bm-reader-list"), 5000, 20), "fixture: the list");
    }
    /** The same four bookmarks in both kinds, stored out of order; one leads to a place that is gone. */
    async function placed(texts, recOf, gone) {
        reader = await wvT.openReaderTab(att.id);
        const view = await wvT.domViewOf(reader, texts.first);
        assert.isOk(view, "fixture: the view");
        await view.initializedPromise;
        for (const chapter of view.renderers || []) chapter.mount();   // an EPUB read by pages has only the chapter in sight
        const doc = view._iframeDocument;
        const recAt = (text) => {
            const p = [...doc.querySelectorAll("p")].find((e) => e.textContent.includes(text));
            assert.isOk(p, "fixture: " + text);
            const range = doc.createRange();
            range.selectNodeContents(p);
            return recOf(view, range);
        };
        const ids = {};
        ids.gone = (await add(gone)).id;
        ids.last = (await add(recAt(texts.last))).id;
        ids.first = (await add(recAt(texts.first))).id;
        ids.middle = (await add(recAt(texts.middle))).id;
        await openBookmarks();
        await wv._wvBackfillReaderSortIndices(reader);
        assert.isOk(await wvT.waitFor(() => ["first", "middle", "last"].every((k) => stored(ids[k]).sortIndex), 10000, 20), "fixture: the keys");
        assert.isNotOk(stored(ids.gone).sortIndex, "fixture: no key");
        return ids;
    }

    it("an EPUB: in the order of the book, reversed by Descending; a place that is gone stays last", async function () {
        att = await wvT.createTestEPUBItem("wv-by-location");
        const ids = await placed({ first: "chapter one, first", middle: "chapter one, second", last: "chapter two, first" },
            (view, range) => ({ viewType: "epub", location: { cfi: String(view.getCFI(range)) } }),
            { viewType: "epub", location: { cfi: "epubcfi(/6/98!/4/2/98)" } });
        assert.strictEqual(await shown(ids, "asc"), "first middle last gone");
        assert.strictEqual(await shown(ids, "desc"), "last middle first gone");
    });

    it("a snapshot: in the order of the page, reversed by Descending; a place that is gone stays last", async function () {
        att = await wvT.createTestSnapshotItem("wv-by-location");
        const ids = await placed({ first: "first paragraph", middle: "second paragraph", last: "third paragraph" },
            (view, range) => ({ viewType: "snapshot", position: JSON.parse(JSON.stringify(view.toSelector(range))) }),
            { viewType: "snapshot", position: { type: "CssSelector", value: "#wv-gone" } });
        assert.strictEqual(await shown(ids, "asc"), "first middle last gone");
        assert.strictEqual(await shown(ids, "desc"), "last middle first gone");
    });

    const becomes = async (ids, want) => {
        let now = "";
        for (let i = 0; i < 100 && now !== want; i++) { now = await shown(ids, "asc"); if (now !== want) await wvT.sleep(50); }
        assert.strictEqual(now, want);
    };

    it("a snapshot: a pin dragged further down goes after the others, and back once undone", async function () {
        att = await wvT.createTestSnapshotItem("wv-by-location");
        const ids = await placed({ first: "first paragraph", middle: "second paragraph", last: "third paragraph" },
            (view, range) => ({ viewType: "snapshot", position: JSON.parse(JSON.stringify(view.toSelector(range))) }),
            { viewType: "snapshot", position: { type: "CssSelector", value: "#wv-gone" } });
        assert.strictEqual(await shown(ids, "asc"), "first middle last gone");
        const was = JSON.stringify(stored(ids.first).position), scope = wv._wvBmUndoScope("rb:" + att.libraryID + ":" + att.key);
        wv._wvUndoClear(scope);
        const view = await wvT.domViewOf(reader, "first paragraph"), doc = view._iframeDocument, w = Components.utils.unwaiveXrays(view._iframeWindow);
        wv._wvNavigateReaderLocation(reader, stored(ids.first));
        const pin = () => w.document.querySelector(".wv-reader-pin");
        let last = "";
        assert.isOk(await wvT.waitFor(() => {
            if (!pin()) return false;
            const b = pin().getBoundingClientRect(), now = [b.left, b.top, b.width].join(), same = now === last;
            last = now;
            return same && b.width > 0;
        }, 10000, 100), "fixture: the pin, still");
        const b = pin().getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
        const dy = doc.getElementById("p3").getBoundingClientRect().top - doc.getElementById("p1").getBoundingClientRect().top;
        const send = (el, type, f) => el.dispatchEvent(new w.PointerEvent(type, { clientX: x + 60 * f, clientY: y + dy * f, button: 0, pointerId: 1, bubbles: true, cancelable: true }));
        send(pin(), "pointerdown", 0);
        for (const f of [0.4, 0.8, 1]) send(w.document, "pointermove", f);
        send(w.document, "pointerup", 1);
        assert.isOk(await wvT.waitFor(() => JSON.stringify(stored(ids.first).position) !== was, 8000, 20), "fixture: moved");
        await becomes(ids, "middle last first gone");
        assert.isOk(await wvT.waitFor(() => wv._wvUndoStacks().get(scope)?.undo.length, 3000, 20), "fixture: a step");
        await wv._wvUndo(scope);
        assert.strictEqual(JSON.stringify(stored(ids.first).position), was, "fixture: undone");
        await becomes(ids, "first middle last gone");
    });

    it("an EPUB: a bookmark whose place is changed is put where it now leads; one that leads nowhere any more goes last", async function () {
        att = await wvT.createTestEPUBItem("wv-by-location");
        const ids = await placed({ first: "chapter one, first", middle: "chapter one, second", last: "chapter two, first" },
            (view, range) => ({ viewType: "epub", location: { cfi: String(view.getCFI(range)) } }),
            { viewType: "epub", location: { cfi: "epubcfi(/6/98!/4/2/98)" } });
        assert.strictEqual(await shown(ids, "asc"), "first middle last gone");
        await wv._bmReaderUpdatePosition(att.libraryID, att.key, ids.first, { location: { cfi: stored(ids.last).location.cfi } });
        await becomes(ids, "middle last first gone");
        await wv._bmReaderUpdatePosition(att.libraryID, att.key, ids.last, { location: { cfi: "epubcfi(/6/98!/4/2/96)" } });
        await becomes(ids, "middle first gone last");
    });

    it("a place in another document: no key from this one's text or pages, and last, with those that have no place", async function () {
        const far = { srcLibraryID: 1, srcItemKey: "WVOTHER1" };
        const nodes = [{ id: "far", type: "position", sortIndex: "00000001", ...far }, { id: "mine", type: "position", sortIndex: "00000002", srcLibraryID: 1, srcItemKey: "WVTHIS01" }, { id: "url", type: "url" }];
        assert.strictEqual(wv._wvBmSortNodesForDisplay({ libraryID: 1, itemKey: "WVTHIS01" }, nodes, "location", "asc").map((n) => n.id).join(" "), "mine far url");
        for (const kind of ["snapshot", "pdf"]) {
            att = kind === "pdf" ? await wvT.createTestPDFItem("wv-by-location") : await wvT.createTestSnapshotItem("wv-by-location");
            const place = kind === "pdf" ? { viewType: "pdf", position: { pageIndex: 0, rects: [[72, 500, 72, 500]] } } : { viewType: "snapshot", position: { type: "CssSelector", value: "#p2" } };
            const mine = (await add(place)).id, theirs = (await add({ ...place, ...far, srcLibraryID: att.libraryID })).id;
            reader = await wvT.openReaderTab(att.id);
            await openBookmarks();
            await wv._wvBackfillReaderSortIndices(reader);
            assert.isOk(await wvT.waitFor(() => stored(mine).sortIndex, 10000, 20), "fixture: " + kind + ", its own has a key");
            await idle();
            assert.isUndefined(stored(theirs).sortIndex, kind);
            for (const id of [mine, theirs]) await wv._bmReaderRemove(att.libraryID, att.key, id);
            wvT.closeReaderTab(reader);
            await wvT.erase(att);
            reader = att = null;
        }
    });

    it("a PDF: as before, by the page, then by the place on it", function () {
        const at = (id, pageIndex, y) => ({ id, type: "position", position: { pageIndex, rects: [[10, y, 10, y]] } });
        const nodes = [{ id: "url", type: "url" }, at("c", 1, 700), at("b", 0, 100), at("a", 0, 700), { id: "p2", type: "page", position: { pageIndex: 1 } }];
        const order = (dir) => wv._wvBmSortNodesForDisplay(null, nodes, "location", dir).map((n) => n.id).join(" ");
        assert.deepEqual([order("asc"), order("desc")], ["a b p2 c url", "c p2 b a url"]);
    });

    it("a PDF page that could not be read: its bookmarks are tried again, the old key not taken as the new place's", async function () {
        att = await wvT.createTestPDFItem("wv-by-location");
        const at = (y) => ({ viewType: "pdf", position: { pageIndex: 0, rects: [[72, y, 72, y]] } });
        const none = (await add(at(700))).id, old = (await add({ ...at(500), sortIndex: "00000|000009|00009" })).id;
        reader = await wvT.openReaderTab(att.id);
        await idle();
        for (const id of [none, old]) for (const k of ["_sortIndexTried", "sortIndexPos", "sortIndexAlgo"]) delete stored(id)[k];
        delete stored(none).sortIndex;
        stored(old).sortIndex = "00000|000009|00009";
        let asked = 0;
        wv._wvReaderGetPageData = async () => { asked++; return null; };
        await wv._wvBackfillReaderSortIndices(reader);
        await wvT.waitFor(() => asked > 0, 5000, 20);
        await idle();
        assert.isAbove(asked, 0, "fixture: the page asked for");
        assert.deepEqual([stored(none)._sortIndexTried, stored(old)._sortIndexTried, stored(old).sortIndexPos], [undefined, undefined, undefined], "not marked as done");
        delete wv._wvReaderGetPageData;
        await wv._wvBackfillReaderSortIndices(reader);
        assert.isOk(await wvT.waitFor(() => stored(none)._sortIndexTried && stored(old)._sortIndexTried, 10000, 20), "tried again");
        assert.deepEqual(stored(old).sortIndexPos, [0, 72, 500]);
    });

    it("an EPUB still opening: its bookmarks are looked for once its view is ready", async function () {
        att = await wvT.createTestSnapshotItem("wv-by-location-early");
        const id = (await add({ viewType: "epub", location: { cfi: "epubcfi(/6/4!/4/2)" } })).id;
        let ready = () => {}, isReady = false;
        const view = {
            initializedPromise: new Promise((r) => { ready = () => { isReady = true; r(undefined); }; }),
            getRange: () => (isReady ? { toRange: () => ({}) } : null),
            _getSortIndex: () => "00004|00000001",
        };
        const done = wv._wvBackfillDomSortIndices({ itemID: att.id, _type: "epub", _internalReader: { _primaryView: view } });
        await wvT.sleep(50);
        assert.isUndefined(stored(id)._wvDomSortTried, "not marked while the book opens");
        ready();
        await done;
        assert.strictEqual(stored(id).sortIndex, "00004|00000001");
    });

    it("drawn twice while an EPUB opens: a key from before 1.4 whose place is not found is kept; one made for a place since changed goes", async function () {
        att = await wvT.createTestSnapshotItem("wv-by-location-twice");
        const OLD = "00003|00000007", id = (await add({ viewType: "epub", location: { cfi: "epubcfi(/6/98!/4/2/98)" } })).id;
        /** Two drawings of the list before the view is ready. */
        const twice = async () => {
            let ready = () => {};
            const view = { initializedPromise: new Promise((r) => { ready = () => r(undefined); }), getRange: () => null, _getSortIndex: () => { throw new Error("no place, no key"); } };
            // The same file in a tab and in a window, both lists By Location: each has its own to draw again.
            const readers = [0, 1].map(() => ({ itemID: att.id, _type: "epub", _internalReader: { _primaryView: view }, _iframeWindow: { document: {} } }));
            const drawn = [];
            wv._wvReaderBmSortMode = () => "location";
            wv._wvReaderRenderBmList = (r) => { drawn.push(readers.indexOf(r)); };
            try {
                const passes = readers.map((r) => wv._wvBackfillDomSortIndices(r));
                await wvT.sleep(50);
                ready();
                await Promise.all(passes);
            }
            finally { delete wv._wvReaderBmSortMode; delete wv._wvReaderRenderBmList; }
            return drawn.sort();
        };
        delete stored(id).sortIndexDom;
        stored(id).sortIndex = OLD;
        const drawn = await twice();
        assert.isOk(stored(id).sortIndexDom, "fixture: looked for");
        assert.strictEqual(stored(id).sortIndex, OLD, "the key kept");
        assert.deepEqual(drawn, [0, 1], "both lists drawn again");
        stored(id).location = { cfi: "epubcfi(/6/98!/4/2/96)" };
        await twice();
        assert.isUndefined(stored(id).sortIndex, "the key of the place it had");
    });

    it("an annotation that is moved: Zotero's own place for it again, and looked at once more", async function () {
        att = await wvT.createTestPDFItem("wv-by-location");
        const ann = /** @type {any} */ (new Zotero.Item("annotation"));
        ann.libraryID = att.libraryID;
        ann.parentID = att.id;
        ann.annotationType = "highlight";
        ann.annotationText = "WV-TEST";
        ann.annotationColor = "#ffd400";
        ann.annotationPageLabel = "1";
        ann.annotationSortIndex = "00000|009999|00780";
        ann.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[72, 700, 120, 710]] });
        await ann.saveTx();
        const bm = await wv._bmReaderAdd(att.libraryID, att.key, { type: "item", libraryID: att.libraryID, itemKey: ann.key, label: "WV-TEST" });
        reader = await wvT.openReaderTab(att.id);
        await openBookmarks();
        await wv._wvBackfillReaderSortIndices(reader);
        assert.isOk(await wvT.waitFor(() => stored(bm.id).sortIndexAnnFrom === "00000|009999|00780", 10000, 20), "looked at, for the place it had");
        await idle();
        const key = () => wv._wvBmNodeSortKey({ att }, stored(bm.id));
        stored(bm.id).sortIndexAnn = "00000|000000|00001";
        assert.strictEqual(key(), "00000|000000|00001", "a corrected key is used");
        ann.annotationSortIndex = "00000|000010|00050";
        await ann.saveTx();
        assert.strictEqual(key(), "00000|000010|00050", "not after a move");
        await wv._wvBackfillReaderSortIndices(reader);
        assert.isOk(await wvT.waitFor(() => stored(bm.id).sortIndexAnnFrom === "00000|000010|00050", 10000, 20), "looked at again");
    });
});
