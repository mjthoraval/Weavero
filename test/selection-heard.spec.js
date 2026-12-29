/* global describe, it, before, after, assert, Zotero, wvT */

// The paper selected in a window is the one a filter change keeps selected, in a window opened later too. Zotero's list is
// given its selection handler when it is drawn (itemTree.jsx, `render`): Weavero's own handler, put on after that, was not
// heard until the next drawing, and the filter then put back a paper selected before (Zotero 11.0, 2026-12-28).
describe("Weavero — a filter change keeps the paper that is selected, in each window", function () {
    this.timeout(120000);
    let wv, A, B, coll; const made = [], ID = {};
    const L = () => Zotero.Libraries.userLibraryID;
    const paper = async (title) => {
        const it = new Zotero.Item("book"); it.libraryID = L(); it.setField("title", title); it.setField("abstractNote", "x");
        it.addToCollection(coll.id); await it.saveTx({ skipSelect: true }); made.push(it);
        return it.id;
    };
    const selected = (w) => w.ZoteroPane.getSelectedItems().map((x) => x.id);
    const apply = (w) => wv._wvWithFilterWin(w, () => {
        wv._filterState = { groups: [Object.assign(wv._emptyFilterGroup(), { hasAbstract: true })], activeGroupIndex: 0 };
        wv._wvLastApplySig = null;
        wv._renderFilterBar(); wv._applyItemsListFilter({ cascade: true });
    });

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        wvT.method("_wvPatchSelectionChangeForCapture");
        A = wvT.win();
        coll = new Zotero.Collection(); coll.name = "WV selection heard"; coll.libraryID = L(); await coll.saveTx();
        for (const n of ["one", "two"]) ID[n] = await paper("wv " + n);
        await A.ZoteroPane.collectionsView.selectCollection(coll.id);
        await A.ZoteroPane.itemsView.waitForLoad();
        B = await wvT.openMainWindow();
        assert.isOk(B, "fixture: a second window");
        assert.isOk(await wvT.waitFor(() => (B.ZoteroPane.itemsView && B.ZoteroPane.collectionsView && B._wvFilterTreeObserver) || null, 20000), "fixture: its filter is wired");
        await B.ZoteroPane.collectionsView.waitForLoad();
        assert.isOk(await wvT.waitFor(() => typeof B.ZoteroPane.collectionsView.getRowIndexByID("L" + L()) === "number" || null, 20000), "fixture: its collections are listed");
        await B.ZoteroPane.collectionsView.selectCollection(coll.id);
        await B.ZoteroPane.itemsView.waitForLoad();
    });
    after(async function () {
        if (B && !B.closed) { B._wvSavedParkClose = true; B.close(); }
        await wvT.waitFor(() => Zotero.getMainWindows().length === 1, 8000);
        try { wv._wvWithFilterWin(A, () => wv._clearAllFilters()); } catch (e) { /* ignored: nothing set */ }
        await A.ZoteroPane.collectionsView.selectLibrary(L());
        for (const x of made) if (Zotero.Items.exists(x.id)) await x.eraseTx();
        if (coll) await coll.eraseTx();
    });

    for (const [name, win] of /** @type {[string, () => any][]} */ ([["the second window", () => B], ["the first", () => A]])) {
        it(name + ": Weavero comes after the last drawing of the list, a paper is selected, the filter applied again", async function () {
            const w = win();
            w.focus();
            apply(w);
            await wvT.sleep(3400);   // fixed-wait: every pass of the ladder is over
            const iv = w.ZoteroPane.itemsView;
            wv._wvUnpatchSelectionChangeForCapture(iv);
            iv.forceUpdate();   // the list as it is when Weavero comes after its last drawing
            await wvT.sleep(600);   // fixed-wait: that drawing is over
            wv._wvPatchSelectionChangeForCapture(iv);
            await w.ZoteroPane.selectItem(ID.one);
            await wvT.sleep(600);   // fixed-wait: Zotero tells of a selection 100 ms later
            wv._wvNoteSafeSelection([ID.one], 1, iv);   // the note a save of the selected paper leaves
            for (const n of ["two", "one", "two"]) {
                await w.ZoteroPane.selectItem(ID[n]);
                await wvT.sleep(600);   // fixed-wait: Zotero tells of a selection 100 ms later
                assert.deepEqual(wv._wvWithFilterWin(w, () => wv._captureSelectedItemIDs()), [ID[n]], n + ": known as the one selected");
            }
            apply(w);
            await wvT.sleep(3400);   // fixed-wait: every pass of the ladder is over
            assert.deepEqual(selected(w), [ID.two], "still the one selected");
        });
    }
});
