/* global describe, it, before, after, assert, Zotero, Components, wvT */

// Delete / Backspace in a reader takes the deleted annotation's badge off at once, before Zotero's notice comes. It took
// the last clicked and the last edited annotations' badges too, though another one was selected, and kept them off for
// up to 60 s; the badge of an annotation Zotero did not delete (read-only) stayed away as long (review of dev.349, G50).
describe("Weavero — Delete in a reader takes the selected annotation's badge only", function () {
    this.timeout(120000);
    /** @type {any} */
    let wv;
    /** @type {any} */
    let pdf = null;
    /** @type {any} */
    let reader = null;
    /** @type {any} */
    let idoc = null;
    /** @type {Record<string, any>} */
    const ann = {};

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_makeProactiveDeleteKeydown", "_findSelectedAnnotationKeys"]) wvT.method(m);
        pdf = await wvT.createTestPDFItem("wv-delete-badge");
        for (const [k, y] of /** @type {Array<[string, number]>} */ ([["A", 140], ["B", 60]])) {
            const a = ann[k] = new Zotero.Item("annotation");
            a.libraryID = pdf.libraryID;
            a.parentID = pdf.id;
            a.annotationType = "highlight";
            a.annotationText = "word " + k;
            a.annotationComment = "https://example.com/" + k;
            a.annotationColor = "#ffd400";
            a.annotationSortIndex = "00000|00000" + (k === "A" ? 0 : 1) + "|00000";
            a.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[30, y, 90, y + 12]] });
            await a.saveTx();
        }
        reader = await wvT.openReaderTab(pdf.id);
        const pv = await wvT.waitFor(() => reader._internalReader && reader._internalReader._primaryView && reader._internalReader._primaryView._iframeWindow, 20000, 100);
        assert.isOk(pv, "the PDF view");
        idoc = pv.document;
    });
    after(async function () {
        try { if (reader) await wvT.closeReaderTab(reader); } catch (e) {}
        await wvT.erase(pdf);
    });

    const drawn = () => ["A", "B"].filter((k) => idoc.querySelector('.wv-marker-badge[data-wv-for="' + ann[k].key + '"]')).join("");
    const selected = () => [...(reader._internalReader._state.selectedAnnotationIDs || [])];
    const select = async (/** @type {string[]} */ keys) => {
        reader._internalReader.setSelectedAnnotations(Components.utils.cloneInto(keys, reader._iframeWindow));
        await wvT.waitFor(() => selected().join() === keys.join(), 5000);
        assert.deepEqual(selected(), keys, "fixture: selected");
    };
    /** Weavero's own part of the key press; Zotero deletes nothing, as with a read-only annotation. */
    const press = () => wv._makeProactiveDeleteKeydown(reader, "test")({ key: "Delete", target: null });
    const bothDrawn = async () => assert.isOk(await wvT.waitFor(() => drawn() === "AB", 20000, 100), "fixture: both badges, not " + drawn());

    it("A clicked before, B selected: only B's badge goes; and it comes back, B not being deleted", async () => {
        await bothDrawn();
        const b = idoc.querySelector('.wv-marker-badge[data-wv-for="' + ann.A.key + '"]');
        b.dispatchEvent(new idoc.defaultView.MouseEvent("mousedown", { bubbles: true, composed: true }));
        assert.strictEqual(wv._readerObservers.get(reader).lastClickedAnnotationKey, ann.A.key, "fixture: A is the last clicked");
        await select([ann.B.key]);
        press();
        const left = drawn();
        const back = await wvT.waitFor(() => drawn() === "AB", 10000, 100);
        assert.deepEqual([left, !!back], ["A", true], "[the badges left, all back once nothing was deleted]");
    });

    it("nothing selected: Delete takes no badge", async () => {
        wv._recentlyDeletedKeys.clear();
        wv._processNoteAnnotationOverlays(idoc, reader);
        await bothDrawn();
        await select([]);
        press();
        assert.strictEqual(drawn(), "AB");
    });

    it("the selected one really deleted: its badge goes at once and stays away", async () => {
        wv._recentlyDeletedKeys.clear();
        wv._processNoteAnnotationOverlays(idoc, reader);
        await bothDrawn();
        await select([ann.B.key]);
        press();
        assert.strictEqual(drawn(), "A", "at once");
        await ann.B.eraseTx();
        await wvT.sleep(4000);   // fixed-wait: past the moment a badge not deleted comes back
        assert.strictEqual(drawn(), "A", "and it stays away");
    });
});
