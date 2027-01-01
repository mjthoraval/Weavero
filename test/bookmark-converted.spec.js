/* global describe, it, before, after, assert, Zotero, Components, wvT */
// Convert to Underline / Highlight makes another annotation under a new key and erases the first; so does the Undo of it
// (annotation-convert-related.spec.js). A bookmark of the annotation kept the erased key: a dead row, in the document's list
// and in the library's (found by hand 2026-12-27).
describe("Weavero — a bookmark of a highlight follows its conversion", function () {
    this.timeout(90000);
    let wv, att, reader, inDoc, inLib;
    const Cu = Components.utils, TEXT = "wv-bmconv text";
    const ir = () => Cu.waiveXrays(reader._internalReader);
    const find = () => att.getAnnotations().find((a) => a.annotationText === TEXT);
    const doc = () => wv._bmReaderList(att.libraryID, att.key);
    const lib = () => wv._bmRootArray().find((b) => b.id === inLib);
    /** The annotation once it is another one than `key`. */
    const other = async (key) => {
        assert.isOk(await wvT.waitFor(() => { const a = find(); return a && a.key !== key; }, 10000), "fixture: another annotation");
        return find();
    };
    const convert = async (type) => {
        const key = find().key;
        ir().convertAnnotations(Cu.cloneInto([key], reader._iframeWindow), type);
        return other(key);
    };
    const follows = async (now, when) => {
        await wvT.waitFor(() => doc()[0].itemKey === now.key && lib().itemKey === now.key, 5000);
        assert.deepEqual({ doc: doc().map((b) => b.itemKey), lib: lib().itemKey }, { doc: [now.key], lib: now.key }, when);
        assert.isFalse(wv._bmTargetMissing(lib()), when + ": no dead row");
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_bmReaderAdd", "_bmReaderList", "_bmRootArray", "_bmTargetMissing", "_wvUndo"]) wvT.method(m);
        att = await wvT.createTestPDFItem("wv-bmconv");
        const a = /** @type {any} */ (new Zotero.Item("annotation"));
        a.libraryID = att.libraryID;
        a.parentID = att.id;
        a.annotationType = "highlight";
        a.annotationText = TEXT;
        a.annotationColor = "#ffd400";
        a.annotationPageLabel = "1";
        a.annotationSortIndex = "00000|000400|00000";
        a.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[100, 390, 400, 402]] });
        await a.saveTx();
        await wv._bmInit();
        const rec = { type: "item", libraryID: att.libraryID, itemKey: a.key, label: TEXT };
        inDoc = (await wv._bmReaderAdd(att.libraryID, att.key, { ...rec })).id;
        inLib = "wv-bmconv-lib";
        wv._bmRootArray().push({ ...rec, id: inLib });
        await wv._bmPersistSilent();
        reader = await wvT.openReaderTab(att.id);
        assert.isOk(await wvT.waitFor(() => ir()._annotationManager._annotations.length === 1 && ir()._annotationManager._wvDeleteWrapTag, 15000), "fixture: the reader is wired");
    });
    after(async function () {
        try { if (reader) wvT.closeReaderTab(reader); } catch (e) {}
        await wvT.sleep(300); // fixed-wait: the reader's last save
        try { await wv._bmReaderRemove(att.libraryID, att.key, inDoc); } catch (e) {}
        try { await wv._bmRemove(inLib); } catch (e) {}
        await wvT.erase(...att.getAnnotations(), att);
    });

    it("converted: both bookmarks are on the new annotation", async function () {
        await follows(await convert("underline"), "converted");
    });
    it("the conversion undone: they follow again", async function () {
        const key = find().key;
        ir().undo();
        await follows(await other(key), "undone");
    });
    it("a bookmark deleted before a conversion comes back on the annotation of now", async function () {
        const scope = "bookmarks:" + att.libraryID + ":" + att.key;
        await wv._bmReaderRemove(att.libraryID, att.key, inDoc);
        assert.lengthOf(doc(), 0, "fixture: deleted");
        const now = await convert("underline");
        await wvT.waitFor(() => lib().itemKey === now.key, 5000);
        assert.isOk(await wv._wvUndo(scope), "fixture: undone");
        await follows(now, "brought back");
    });
});
