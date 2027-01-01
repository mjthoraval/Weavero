/* global describe, it, before, after, assert, Zotero, Components, wvT */
// A highlight deleted in the reader and brought back by Undo has a new key (annotation-manager.js undo: "Assign new id when
// undeleting to reduce sync conflicts"), and so has one brought back by Redo. Its bookmark kept the old one: a dead row for
// good (found by hand 2026-12-27).
describe("Weavero — a bookmark follows a highlight deleted and brought back", function () {
    this.timeout(90000);
    let wv, att, reader, inDoc, inLib;
    const Cu = Components.utils, TEXT = "wv-bmundo text";
    const ir = () => Cu.waiveXrays(reader._internalReader), am = () => ir()._annotationManager;
    const find = () => att.getAnnotations().find((a) => a.annotationText === TEXT);
    const doc = () => wv._bmReaderList(att.libraryID, att.key);
    const lib = () => wv._bmRootArray().find((b) => b.id === inLib);
    const gone = async () => assert.isOk(await wvT.waitFor(() => !find(), 10000), "fixture: the highlight is gone");
    const back = async (key) => {
        assert.isOk(await wvT.waitFor(() => find(), 10000), "fixture: the highlight is back");
        assert.notStrictEqual(find().key, key, "fixture: under a new key");
        return find();
    };
    const del = async () => { const key = find().key; ir().deleteAnnotations(Cu.cloneInto([key], reader._iframeWindow)); await gone(); return key; };
    const follows = async (now, when) => {
        await wvT.waitFor(() => doc()[0].itemKey === now.key && lib().itemKey === now.key, 5000);
        assert.deepEqual({ doc: doc().map((b) => b.itemKey), lib: lib().itemKey }, { doc: [now.key], lib: now.key }, when);
        assert.isFalse(wv._bmTargetMissing(lib()), when + ": no dead row");
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_bmReaderAdd", "_bmReaderList", "_bmRootArray", "_bmTargetMissing", "_wvReaderWrapAnnDelete", "_wvReaderUnwrapAnnDelete"]) wvT.method(m);
        att = await wvT.createTestPDFItem("wv-bmundo");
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
        inLib = "wv-bmundo-lib";
        wv._bmRootArray().push({ ...rec, id: inLib });
        await wv._bmPersistSilent();
        reader = await wvT.openReaderTab(att.id);
        assert.isOk(await wvT.waitFor(() => am()._annotations.length === 1 && am()._wvDeleteWrapTag, 15000), "fixture: the reader is wired");
    });
    after(async function () {
        try { if (reader) wvT.closeReaderTab(reader); } catch (e) {}
        await wvT.sleep(300); // fixed-wait: the reader's last save
        try { await wv._bmReaderRemove(att.libraryID, att.key, inDoc); } catch (e) {}
        try { await wv._bmRemove(inLib); } catch (e) {}
        await wvT.erase(...att.getAnnotations(), att);
    });

    it("Undo, Redo, Undo again", async function () {
        const first = await del();
        ir().undo();
        const second = await back(first);
        await follows(second, "undone");
        ir().redo();
        await gone();
        ir().undo();
        await follows(await back(second.key), "undone again");
    });
    it("a failure of Weavero's never reaches Zotero's Undo", async function () {
        const moved = wv._bmAnnMoved;
        let asked = 0;
        const key = await del();
        wv._bmAnnMoved = () => { asked++; throw new Error("wv-bmundo"); };
        try {
            assert.doesNotThrow(() => ir().undo());
            await back(key);
        }
        finally { wv._bmAnnMoved = moved; }
        assert.strictEqual(asked, 1, "it was asked, and threw");
    });
    it("the wrap goes with the reader's others, and leaves Zotero's own function", function () {
        const own = () => Object.prototype.hasOwnProperty.call(am(), "remapHistory");
        assert.isTrue(own(), "wrapped");
        wv._wvReaderUnwrapAnnDelete(reader);
        try { assert.isFalse(own(), "Zotero's, from its class"); }
        finally { wv._wvReaderWrapAnnDelete(reader); }
        assert.isTrue(own(), "wrapped again");
    });
});
