/* global describe, it, before, after, afterEach, assert, Zotero, wvT */

// A file or note deleted from a paper that was kept: the Trash lists the paper as the row that holds it. The filter
// asked the paper for its children without the deleted ones, so a filter the deleted file satisfies dropped the paper: the
// file stood alone, under no paper, or was not found when the paper was closed (rolling review of 2026-12-27, 12271924-2 I2). Outside the Trash they do not count.
describe("Weavero — in the Trash a filter finds a file or note deleted from a paper that was kept", function () {
    this.timeout(90000);
    const LIB = () => Zotero.Libraries.userLibraryID;
    let wv, win, cv, was, coll, X, Y, xPDF, xLink, yNote, Z, zPDF;
    const rp = () => win.ZoteroPane.itemsView.rowProvider;
    const inW = (fn) => wv._wvWithFilterWin(win, fn);
    const quiet = () => wvT.waitFor(() => inW(() => !wv._filterApplying && !(wv._suppressTreeObserverUntil > Date.now())), 8000, 50);
    /** This spec's rows, a child behind a "-". */
    const listed = () => {
        const p = rp(), out = [], mine = new Set([X, Y, Z, xPDF, xLink, yNote, zPDF].map((i) => i.id));
        for (let i = 0; i < p.getRowCount(); i++) { const r = p.getRow(i); if (r.ref && mine.has(r.ref.id) && r.ref.treeViewID === r.ref.id) out.push("-".repeat(r.level) + r.ref.getDisplayTitle()); }
        return out;
    };
    const rows = async (want, why) => { await wvT.waitFor(() => listed().join() === want.join(), 6000, 50); assert.deepEqual(listed(), want, why); };
    const filter = async (more) => {
        inW(() => {
            const g = Object.assign(wv._emptyFilterGroup(), more);
            wv._filterState = { groups: [g], activeGroupIndex: 0 };
            wv._renderFilterBar();
            wv._applyItemsListFilter({ cascade: true, deliberate: true });
        });
        await quiet();
    };
    const trash = async () => {
        await cv.selectTrash(LIB());
        assert.isOk(await wvT.waitFor(() => win.ZoteroPane.itemsView.collectionTreeRows.some((r) => r.isTrash()), 10000), "fixture: the Trash shown");
        await quiet();
    };
    const PDF = { attachmentFileType: ["attachmentPDF"] };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        win = Zotero.getMainWindow(); cv = win.ZoteroPane.collectionsView;
        was = cv.selectedTreeRow && cv.selectedTreeRow.id;
        coll = /** @type {any} */ (new Zotero.Collection()); coll.libraryID = LIB(); coll.name = "wv trash children"; await coll.saveTx({ skipSelect: true });
        const paper = async (title) => { const p = await wvT.createItem("book", { title }); p.addToCollection(coll.id); await p.saveTx(); return p; };
        X = await paper("wvtc X"); Y = await paper("wvtc Y"); Z = await paper("wvtc Z");
        xPDF = await wvT.createTestPDFItem("wvtc-x", { parentItemID: X.id, title: "x pdf" });
        zPDF = await wvT.createTestPDFItem("wvtc-z", { parentItemID: Z.id, title: "z pdf" });
        xLink = await Zotero.Attachments.linkFromURL({ url: "https://example.org/wvtc", parentItemID: X.id, title: "x link" });
        yNote = /** @type {any} */ (new Zotero.Item("note")); yNote.libraryID = LIB(); yNote.parentID = Y.id; yNote.setNote("y note"); await yNote.saveTx();
        // X keeps its paper and loses both files, Y its note; Z goes with its file.
        for (const i of [xPDF, xLink, yNote, Z]) { i.deleted = true; await i.saveTx(); }
        wv._wvRecentlyAddedItemIDs = null;   // a paper added in the last 10 s is shown whatever the filter says (filter-fresh.ts)
        await trash();
        await rows(["wvtc X", "-x link", "-x pdf", "wvtc Y", "-y note", "wvtc Z", "-z pdf"], "fixture: the Trash as Zotero opens it");
    });
    after(async function () {
        await filter({});
        if (cv) { if (was) await cv.selectByID(was); else await cv.selectLibrary(LIB()); }
        await wvT.erase(xPDF, xLink, yNote, zPDF, X, Y, Z);
        if (coll) await coll.eraseTx();
    });
    afterEach(async () => { await filter({}); });

    it("a deleted PDF: its paper stays, opened on it, and the chevron counts the other deleted file", async () => {
        await filter(PDF);
        await rows(["wvtc X", "-x pdf", "wvtc Z", "-z pdf"], "PDF");
        assert.equal(wv._wvApplyViewStOf(rp()).hiddenCounts?.get(X.id), 1, "hidden under X: its link");
    });

    it("the same with every paper of the Trash closed first", async () => {
        const p = rp();
        for (let i = p.getRowCount() - 1; i >= 0; i--) if (p.isContainer(i) && p.isContainerOpen(i)) await p.toggleOpenState(i);
        await quiet();
        wv._wvApplyViewStOf(p).userClosedIDs = null;   // as a list that comes closed; a paper closed by hand stays so
        await rows(["wvtc X", "wvtc Y", "wvtc Z"], "fixture: closed");
        await filter(PDF);
        await rows(["wvtc X", "-x pdf", "wvtc Z", "-z pdf"], "PDF");
    });

    it("a deleted note: its paper stays, opened on it", async () => {
        await filter({ itemNote: true });
        await rows(["wvtc Y", "-y note"], "Item notes");
    });

    it("outside the Trash, before and after it, the deleted file does not count", async () => {
        const inColl = async (why) => {
            await cv.selectCollection(coll.id);
            assert.isOk(await wvT.waitFor(() => { const r = win.ZoteroPane.itemsView.collectionTreeRows?.[0]; return r && r.ref && r.ref.id === coll.id; }, 10000), "fixture: the collection shown");
            await quiet();
            await filter(PDF);
            await rows([], why);
        };
        await inColl("the collection");
        await trash(); await filter(PDF);
        await rows(["wvtc X", "-x pdf", "wvtc Z", "-z pdf"], "the Trash after the collection");
        await inColl("the collection after the Trash");
    });
});
