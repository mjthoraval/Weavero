/* global describe, it, before, after, assert, Zotero, wvT */

// A selection of more than 500 papers, changed by one after an edit, is what a filter click keeps (review of dev.349,
// 2026-12-26). The kept copy was trusted for having the same NUMBER of rows, and above 500 a change neither made a new
// copy nor dropped the old one: the papers of before were selected again, and the next tag or trash went to a wrong one.
describe("Weavero — a large selection changed by one is kept as it is", function () {
    this.timeout(180000);
    const N = 503;
    let wv, win, iv, coll, ids = [];
    const selected = () => win.ZoteroPane.getSelectedItems().map((x) => x.id).sort((a, b) => a - b);
    const idAt = (i) => iv().getRow(i).ref.id;

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        win = wvT.win();
        iv = () => win.ZoteroPane.itemsView;
        coll = new Zotero.Collection(); coll.name = "WV large selection"; coll.libraryID = Zotero.Libraries.userLibraryID;
        await coll.saveTx();
        await Zotero.DB.executeTransaction(async () => {
            for (let i = 0; i < N; i++) {
                const it = new Zotero.Item("book"); it.libraryID = coll.libraryID;
                it.setField("title", "wv large " + String(i).padStart(3, "0")); it.addToCollection(coll.id);
                ids.push(await it.save());
            }
        });
        await win.ZoteroPane.collectionsView.selectCollection(coll.id);
        assert.isOk(await wvT.waitFor(() => (iv().getRowCount ? iv().getRowCount() : iv().rowCount) === N || null, 30000, 100), "fixture: " + N + " papers in the list");
        if (wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear();
    });
    after(async function () {
        try { wv._clearAllFilters(); } catch (e) { /* ignored: nothing set */ }
        await win.ZoteroPane.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
        if (ids.length) await Zotero.Items.erase(ids);
        if (coll) await coll.eraseTx();
    });

    // A filter first: Weavero follows the view's selection from the first one on. Without it there is no old copy, and the
    // case passed on the unrepaired code too (2026-12-26).
    it("a filter on, one paper taken out and another put in: the next filter click keeps that selection", async function () {
        wv._activeGroup().itemType = ["book"];
        wv._renderFilterBar();
        wv._applyItemsListFilter({ cascade: true });
        await wvT.sleep(1200);   // fixed-wait: the filter's own re-applies are over
        const sel = iv().selection;
        sel.rangedSelect(0, N - 2);
        // A paper edited: Zotero copies the selection before it changes the rows, and Weavero keeps that copy. (A plain
        // refresh of the rows copies nothing: with it the case passed on the unrepaired code.)
        const it = /** @type {any} */ (Zotero.Items.get(ids[5]));
        it.setField("title", it.getField("title") + " b"); await it.saveTx();
        await wvT.sleep(1200);   // fixed-wait: the edit's own re-applies are over
        assert.lengthOf(selected(), N - 1, "fixture: all but the last, after the edit too");
        const out = idAt(0), put = idAt(N - 1);
        sel.toggleSelect(0); sel.toggleSelect(N - 1);
        const want = selected();
        assert.lengthOf(want, N - 1, "fixture: as many as before");
        assert.isFalse(want.includes(out), "fixture: the first taken out"); assert.isTrue(want.includes(put), "fixture: the last put in");
        wv._activeGroup().itemType = ["book", "journalArticle"];
        wv._renderFilterBar();
        wv._applyItemsListFilter({ cascade: true });
        await wvT.sleep(1200);   // fixed-wait: the filter's own re-applies are over
        const got = selected();
        assert.isFalse(got.includes(out), "the paper taken out is not selected again");
        assert.isTrue(got.includes(put), "the paper put in is still selected");
        assert.deepEqual(got, want, "the whole selection");
    });
});
