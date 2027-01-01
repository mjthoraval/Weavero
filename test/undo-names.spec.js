/* global describe, it, before, beforeEach, afterEach, assert, Zotero, wvT */

// What Weavero writes in the library can be undone from Zotero's Edit > Undo, and takes no earlier step with it
// (scan of 31 Dec 2026, finding E1). Zotero keeps a step only for a save that names one (undoHistory.js stageAction). A save
// without a name leaves the step before it out of date: the next Undo finds other collections or tags than it recorded,
// declines, and empties the whole history. Each case: an earlier step on the same paper, Weavero's action, then Undo twice.
describe("Weavero — its changes to the library are steps of Zotero's Undo", function () {
    this.timeout(60000);
    const UH = () => /** @type {any} */ (Zotero).UndoHistory;
    let wv, item, X, Y, made;

    const collection = async (name) => {
        const c = /** @type {any} */ (new Zotero.Collection());
        c.name = name;
        c.libraryID = Zotero.Libraries.userLibraryID;
        await c.saveTx({ skipSelect: true });
        made.push(c);
        return c;
    };
    /** The step before: Zotero's own drop of the paper on X (collectionTree.jsx onDrop). */
    const inX = () => Zotero.DB.executeTransaction(async () => {
        await X.addItems([item.id]);
        UH().stageAction("undo-action-add-to-collection", { count: 1 });
    });
    const names = () => UH()._undoStack.map((/** @type {any} */ e) => e.action);

    before(function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        assert.isAbove(Number(UH()._maxSteps), 0, "fixture: Zotero's undo is on");
    });
    beforeEach(async () => {
        made = [];
        item = await wvT.createItem("journalArticle", { title: "WV-TEST undo names" });
        X = await collection("WV-TEST X");
        Y = await collection("WV-TEST Y");
        UH().clear();
    });
    afterEach(async () => {
        for (const c of made) { try { await c.eraseTx(); } catch (e) {} }
        await wvT.erase(item);
        UH().clear();
    });

    /** Undo twice: ours goes and the step before stays, then that one goes. */
    const twice = async (what, act, isDone, name) => {
        await inX();
        await act();
        assert.isTrue(isDone(), "fixture: " + what);
        assert.deepEqual(names(), ["undo-action-add-to-collection", name], what + ": a step of its own, with Zotero's name");
        assert.isTrue(await UH().undo(), what + ": undone");
        assert.isFalse(isDone(), what + ": taken back");
        assert.isTrue(X.hasItem(item.id), "the step before is still done");
        assert.isTrue(await UH().undo(), "and can still be undone");
        assert.isFalse(X.hasItem(item.id), "the step before, taken back");
    };

    it("a paper filed in a collection from a list, or dropped from another window", async () => {
        await twice("filed in Y", () => wv._wvDropItemsIntoCollections(null, [item.id], [Y.id]), () => Y.hasItem(item.id), "undo-action-add-to-collection");
    });

    it("a paper taken out of a collection from the list it was filed from", async () => {
        await Zotero.DB.executeTransaction(async () => { await Y.addItems([item.id]); });
        await twice("taken out of Y", () => wv._wvSlTakeOut({ id: item.id, made: null }, { id: Y.id, lib: Y.libraryID }, new Map()),
            () => !Y.hasItem(item.id), "undo-action-remove-from-collection");
    });

    describe("Open by Default", () => {
        let a, b;
        const TAG = "WV-TEST undo tag";
        const isDef = (x) => wv._wvIsDefaultChild(x);
        /** The step before: a tag of the user's on the same file. */
        const tagged = async () => {
            b.addTag(TAG);
            await b.saveTx({ undoAction: "undo-action-add-tag", undoActionArgs: { count: 1 } });
        };
        beforeEach(async () => {
            a = await wvT.createTestPDFItem("wv-undo-def-a", { parentItemID: item.id });
            b = await wvT.createTestPDFItem("wv-undo-def-b", { parentItemID: item.id });
            assert.isTrue(await wv._wvSetDefaultChild(a), "fixture: the first file is the default");
            UH().clear();
        });
        afterEach(() => wvT.erase(a, b));

        it("another file chosen: one step, undone whole, and the file that opens is the first again", async () => {
            await tagged();
            await wv._wvSetDefaultChild(b);
            assert.isTrue(isDef(b) && !isDef(a), "fixture: the second file is the default");
            assert.strictEqual((await item.getBestAttachmentState()).key, b.key, "fixture: the paper's file is the second");
            assert.deepEqual(names(), ["undo-action-add-tag", "undo-action-add-tag"], "one step for the two files");
            assert.isTrue(await UH().undo(), "undone");
            assert.isTrue(isDef(a) && !isDef(b), "the first file is the default again");
            assert.isOk(await wvT.waitFor(() => !item._bestAttachmentState || item._bestAttachmentState.key === a.key, 5000), "what Zotero kept of the paper's file is asked again");
            assert.strictEqual((await item.getBestAttachmentState()).key, a.key, "the paper's file is the first");
            assert.isTrue(b.hasTag(TAG), "the step before is still done");
            assert.isTrue(await UH().undo(), "and can still be undone");
            assert.isFalse(b.hasTag(TAG), "the step before, taken back");
        });

        it("the default cleared", async () => {
            await wv._wvSetDefaultChild(b);
            UH().clear();
            await tagged();
            await wv._wvClearDefaultChild(b);
            assert.isFalse(isDef(b), "fixture: cleared");
            assert.isTrue(await UH().undo(), "undone");
            assert.isTrue(isDef(b), "the default again");
            assert.isTrue(await UH().undo(), "the step before can still be undone");
            assert.isFalse(b.hasTag(TAG), "taken back");
        });
    });

    // Zotero 10's drop on a collection of the Bookmarks pane; Zotero 11 has its own, but the function is the same there.
    for (const [effect, name] of [["copy", "undo-action-add-to-collection"], ["move", "undo-action-move-to-collection"]]) {
        it("a paper dropped on a collection of the Bookmarks pane: " + effect, async () => {
            const DD = /** @type {any} */ (Zotero).DragDrop, Z = await collection("WV-TEST Z");
            await Zotero.DB.executeTransaction(async () => { await Z.addItems([item.id]); });
            const dt = new (/** @type {any} */ (wvT.win())).DataTransfer();
            dt.setData("zotero/item", String(item.id));
            try {
                await twice("dropped on Y", async () => {
                    DD.currentDragSource = { isCollection: () => true, ref: Z };
                    assert.isTrue(await wv._wvBmpAddItemsZ10(Y, dt, effect), "fixture: dropped");
                }, () => Y.hasItem(item.id) && Z.hasItem(item.id) === (effect === "copy"), name);
            }
            finally { DD.currentDragSource = null; }
            assert.isTrue(Z.hasItem(item.id), "back where it was dragged from");
        });
    }
});
