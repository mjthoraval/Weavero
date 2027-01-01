/* global describe, it, afterEach, assert, Zotero, Components, wvT */

// A field of Weavero's in the reader's side pane, typed in while the document opens. Zotero gives the focus to the page once
// its view is ready (reader.js _createView): a bookmark's name being typed closed, saved half typed, and the next keys went
// to the page. Found 27 Dec 2026, behind a red of undo-gestures.spec.js. src/lib/field-keep.ts.

describe("Weavero — a field typed in while the document opens keeps the focus", function () {
    this.timeout(120000);
    let wv, att, reader, bm, ready, letGo = null;

    const doc = () => reader._iframeWindow.document;
    const row = () => doc().querySelector(".wv-bm-reader-row[data-wv-bm-id='" + bm.id + "']");
    const field = () => /** @type {any} */ (doc().querySelector(".wv-bm-rename-input"));
    const search = () => /** @type {any} */ (doc().querySelector(".wv-bm-search-input"));
    const name = () => wv._bmReaderList(att.libraryID, att.key).find((b) => b.id === bm.id).label;
    const key = (el, k) => el.dispatchEvent(new (doc().defaultView.KeyboardEvent)("keydown", { key: k, bubbles: true, cancelable: true }));
    const isReady = () => { if (letGo) letGo(); return wvT.waitFor(() => ready, 30000, 10); };

    /** Closes what `open` opened. */
    async function close() {
        if (letGo) letGo();
        letGo = null;
        if (reader) wvT.closeReaderTab(reader);
        if (att) {
            try { await wv._bmReaderRemove(att.libraryID, att.key, bm.id); wv._wvUndoClear(wv._wvBmUndoScope("rb:" + att.libraryID + ":" + att.key)); } catch (e) {}
            await wvT.erase(att);
        }
        reader = att = bm = null;
    }
    /** The view of the PDF, as soon as there is one. Not by wvT.openReaderTab, which looks every 150 ms: a fast computer has the
     *  page ready by then (GitHub's Mac, 2027-01-01, every time). */
    async function viewOf(id) {
        const find = () => /** @type {any[]} */ (Zotero.Reader._readers).find((r) => r.itemID === id && !r._isTabClosed && r._internalReader && r._iframeWindow);
        void (async () => { try { await Zotero.Reader.open(id, null, { allowDuplicate: false }); } catch (e) { Zotero.logError(/** @type {Error} */ (e)); } })();
        return wvT.waitFor(() => { reader = find() || null; return reader && Components.utils.waiveXrays(reader._internalReader)._primaryView; }, 30000, 1);
    }
    /** The view says that it is ready (pdf-view.js `_resolveInitializedPromise`) once `letGo` is called, by `isReady`: what is done
     *  before is before, however fast the PDF comes. */
    function hold(view) {
        const say = view._resolveInitializedPromise;
        if (typeof say !== "function") return;   // ready already
        const gate = new Promise((done) => { letGo = () => done(null); });
        view._resolveInitializedPromise = Components.utils.exportFunction((v) => { void gate.then(() => say.call(view, v)).catch(() => {}); }, reader._iframeWindow);
    }
    /** A PDF opened, its Bookmarks tab in front, and `start` done before the page's view is ready: another one is opened when
     *  the view was ready before it could be held. No `start`: ready or not. */
    async function open(start) {
        wv = wvT.plugin();
        for (let i = 0; i < 4; i++) {
            await close();
            att = await wvT.createTestPDFItem("wv-field-keep");
            bm = await wv._bmReaderAdd(att.libraryID, att.key, { type: "url", url: "https://example.org/wv-test-field-keep", label: "WV-TEST name" });
            ready = false;
            const view = await viewOf(att.id);
            assert.isOk(view, "fixture: the reader");
            if (start) hold(view);
            void (async () => { await view.initializedPromise; ready = true; })();
            reader._internalReader.toggleSidebar(true);
            const tab = await wvT.waitFor(() => doc().querySelector(".wv-bm-reader-tab"), 20000, 5);
            tab.click();
            assert.isOk(await wvT.waitFor(() => doc().querySelector(".wv-bm-reader-list"), 5000, 5), "fixture: the list");
            wv._wvReaderRenderBmList(reader, doc());
            assert.isOk(await wvT.waitFor(row, 5000, 5), "fixture: the row");
            if (!start) return;
            start();
            if (!ready) return;
        }
        assert.fail("fixture: the view was ready before it could be held, four times");
    }
    const rename = () => {
        wv._wvBmStartInlineRename(reader, doc(), row(), { att: { libraryID: att.libraryID, itemKey: att.key }, entry: wv._bmReaderList(att.libraryID, att.key).find((b) => b.id === bm.id) });
        field().value = "WV-TEST half ty";
        field().setSelectionRange(3, 5);
    };

    afterEach(close);

    it("a bookmark's name: still open once the page is ready, its text and caret as they were; Enter saves it", async function () {
        await open(rename);
        const input = field();
        assert.strictEqual(doc().activeElement, input, "fixture: the focus in it");
        assert.isOk(await isReady());
        assert.isOk(await wvT.waitFor(() => doc().activeElement === input, 2000, 10), "the focus is in the field");
        assert.deepEqual([input.isConnected, input.value, input.selectionStart, input.selectionEnd, name()], [true, "WV-TEST half ty", 3, 5, "WV-TEST name"]);
        input.value = "WV-TEST whole name";
        key(input, "Enter");
        assert.isOk(await wvT.waitFor(() => !field() && name() === "WV-TEST whole name", 5000, 10), "saved: " + name());
    });

    it("Escape before the page is ready: the name as it was, the field closed for good", async function () {
        await open(rename);
        key(field(), "Escape");
        assert.isOk(await isReady());
        await wvT.sleep(200); // fixed-wait: a field that must not come back has nothing to wait for.
        assert.deepEqual([!!field(), name()], [false, "WV-TEST name"]);
    });

    it("left by the user before the page is ready: closed and saved at once", async function () {
        // The page is held: one that becomes ready between the leaving and the field's being told of it, one task later, gives the
        // focus back to the name, what was typed still in it (2 of 160 tries, 2026-12-31; nothing is lost).
        await open(() => { rename(); search().closest(".wv-bm-search-row").style.display = "flex"; search().focus(); });
        assert.isOk(await wvT.waitFor(() => !field() && name() === "WV-TEST half ty", 5000, 10), "saved: " + name());
        assert.isFalse(ready, "fixture: before the page was ready");
    });

    it("the bookmarks' search, opened and still empty: it stays, with the focus", async function () {
        await open(() => doc().querySelector(".wv-bm-search-btn").click());
        assert.strictEqual(doc().activeElement, search(), "fixture: the focus in it");
        assert.isOk(await isReady());
        assert.isOk(await wvT.waitFor(() => doc().activeElement === search(), 2000, 10), "the focus is in the search");
        await wvT.sleep(100); // fixed-wait: a search that must not close has nothing to wait for.
        assert.isAbove(search().getBoundingClientRect().width, 0, "still shown");
    });

    // Weavero gives the focus to the side pane a moment after an Escape in one of its fields (150 ms, 270 ms in the Outline):
    // a name begun in between closed, saved half typed.
    it("Escape in one name, the next one begun at once: it stays open", async function () {
        await open(null);
        assert.isOk(await isReady());
        rename();
        key(field(), "Escape");
        assert.isOk(await wvT.waitFor(() => !field(), 5000, 5), "fixture: the first one closed");
        await new Promise((done) => reader._iframeWindow.setTimeout(done, 0));   // Zotero's own Escape gives the page the focus
        rename();
        const input = field();
        await wvT.sleep(400); // fixed-wait: a field that must not close has nothing to wait for.
        assert.deepEqual([field() === input, doc().activeElement === input, name()], [true, true, "WV-TEST name"]);
    });

    for (const tab of ["Bookmarks", "Outline"]) {
        it("Escape in a field of the " + tab + " tab: the pane has the keys, unless another field was begun", async function () {
            await open(null);
            assert.isOk(await isReady());
            if (tab === "Outline") {
                doc().getElementById("viewOutline").click();
                assert.isOk(await wvT.waitFor(() => doc().querySelector("#sidebarContainer.wv-outline-tab-on .wv-outline-reader-view"), 10000, 10), "fixture: the Outline");
            }
            const pane = () => doc().getElementById("sidebarContainer"), add = (id) => { const i = doc().createElement("input"); i.id = id; pane().appendChild(i); return i; };
            const one = add("wv-test-one"), two = add("wv-test-two");
            try {
                one.focus();
                assert.strictEqual(doc().activeElement, one, "fixture: the focus in the first");
                key(one, "Escape");
                assert.isOk(await wvT.waitFor(() => { const a = doc().activeElement; return a !== one && pane().contains(a); }, 5000, 10), "the pane");
                one.focus();
                key(one, "Escape");
                await new Promise((done) => reader._iframeWindow.setTimeout(done, 0));
                two.focus();
                assert.strictEqual(doc().activeElement, two, "fixture: the focus in the second");
                await wvT.sleep(600); // fixed-wait: a focus that must not move has nothing to wait for.
                assert.strictEqual(doc().activeElement, two);
            }
            finally { one.remove(); two.remove(); }
        });
    }

    it("once the page is ready a field that loses the focus closes at once", async function () {
        await open(null);
        assert.isOk(await isReady());
        await wvT.waitFor(() => doc().activeElement && doc().activeElement.localName === "iframe", 2000, 10);
        rename();
        field().blur();
        assert.isOk(await wvT.waitFor(() => !field() && name() === "WV-TEST half ty", 5000, 10), "saved: " + name());
    });
});
