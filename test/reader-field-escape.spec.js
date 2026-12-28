/* global describe, it, afterEach, assert, Zotero, Components, wvT */

// A name begun in the reader's side pane just after Escape in another field: Weavero's own timer gave the focus to the pane,
// and the name closed, saved half typed. Found 27 Dec 2026, behind a red of undo-gestures.spec.js. src/lib/field-keep.ts.

describe("Weavero — a field begun after Escape in another keeps the focus", function () {
    this.timeout(120000);
    let wv, att, reader, bm;

    const doc = () => reader._iframeWindow.document;
    const row = () => doc().querySelector(".wv-bm-reader-row[data-wv-bm-id='" + bm.id + "']");
    const field = () => /** @type {any} */ (doc().querySelector(".wv-bm-rename-input"));
    const name = () => wv._bmReaderList(att.libraryID, att.key).find((b) => b.id === bm.id).label;
    const key = (el, k) => el.dispatchEvent(new (doc().defaultView.KeyboardEvent)("keydown", { key: k, bubbles: true, cancelable: true }));

    /** Closes what `open` opened. */
    async function close() {
        if (reader) wvT.closeReaderTab(reader);
        if (att) {
            try { await wv._bmReaderRemove(att.libraryID, att.key, bm.id); wv._wvUndoClear(wv._wvBmUndoScope("rb:" + att.libraryID + ":" + att.key)); } catch (e) {}
            await wvT.erase(att);
        }
        reader = att = bm = null;
    }
    /** A PDF opened, its page ready, its Bookmarks tab in front with one bookmark. */
    async function open() {
        wv = wvT.plugin();
        att = await wvT.createTestPDFItem("wv-field-escape");
        bm = await wv._bmReaderAdd(att.libraryID, att.key, { type: "url", url: "https://example.org/wv-test-field-escape", label: "WV-TEST name" });
        reader = await wvT.openReaderTab(att.id);
        assert.isOk(reader, "fixture: the reader");
        // Zotero gives the focus to the page once its view is ready: before all else.
        const view = await wvT.waitFor(() => Components.utils.waiveXrays(reader._internalReader)._primaryView, 20000, 5);
        await view.initializedPromise;
        await new Promise((done) => reader._iframeWindow.setTimeout(done, 0));
        reader._internalReader.toggleSidebar(true);
        const tab = await wvT.waitFor(() => doc().querySelector(".wv-bm-reader-tab"), 20000, 5);
        tab.click();
        assert.isOk(await wvT.waitFor(() => doc().querySelector(".wv-bm-reader-list"), 5000, 5), "fixture: the list");
        wv._wvReaderRenderBmList(reader, doc());
        assert.isOk(await wvT.waitFor(row, 5000, 5), "fixture: the row");
    }
    const rename = () => {
        wv._wvBmStartInlineRename(reader, doc(), row(), { att: { libraryID: att.libraryID, itemKey: att.key }, entry: wv._bmReaderList(att.libraryID, att.key).find((b) => b.id === bm.id) });
        field().value = "WV-TEST half ty";
        field().setSelectionRange(3, 5);
    };

    afterEach(close);

    // Weavero gives the focus to the side pane a moment after an Escape in one of its fields (150 ms, 270 ms in the Outline):
    // a name begun in between closed, saved half typed.
    it("Escape in one name, the next one begun at once: it stays open", async function () {
        await open();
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
            await open();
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
});
