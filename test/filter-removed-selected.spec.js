/* global describe, it, before, after, beforeEach, assert, Zotero, wvT */

// With a filter on, the selected paper goes and the filter hides the one just below: Zotero selects that one by itself.
// It counted as a hidden paper asked for, and the whole filter was taken off, for good, whenever the filter's next pass
// came before the end of Zotero's selection: every time a paper was trashed or erased otherwise than by the Delete key,
// and with the key when the deletion took longer than about 300 ms (Zotero 11.0 and 10.0.11, 2026-12-27;
// src/modules/filter-own-select.ts). A hidden paper that IS asked for still takes the filter off.
describe("Weavero — a filter stays on when the selected paper goes", function () {
    this.timeout(90000);
    let wv, win, zp, coll, was, n = 0;
    const made = [];
    const iv = () => zp.itemsView, rp = () => iv().rowProvider;
    const quiet = () => wvT.waitFor(() => !wv._filterApplying && !(wv._suppressTreeObserverUntil > Date.now()), 8000, 50);
    const shown = () => { const p = rp(), out = []; for (let i = 0; i < p.getRowCount(); i++) { const r = p.getRow(i); if (r && r.ref) out.push(r.ref.getDisplayTitle()); } return out; };
    const rowOf = (x) => shown().indexOf(x.getDisplayTitle());
    const filterOn = () => wv._isFilterActive(wv._filterState);
    const book = async (title, abstractNote) => {
        const it = new Zotero.Item("book"); it.setField("title", title); if (abstractNote) it.setField("abstractNote", abstractNote);
        it.addToCollection(coll.id); await it.saveTx({ skipSelect: true }); made.push(it);
        return it;
    };
    /** The filter's passes and Zotero's selection are over, and nothing more comes. */
    const settled = async () => {
        await wvT.waitFor(() => iv().selection && !iv().selection.selectEventsSuppressed, 8000, 50);
        await wvT.sleep(900);   // fixed-wait: a filter taken off shows only once Zotero's selection and our pass (0.6 s seen) are both over
        await quiet();
    };
    let A, B, below, C;

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        win = wvT.win(); zp = win.ZoteroPane;
        was = zp.collectionsView.selectedTreeRow && zp.collectionsView.selectedTreeRow.id;
        coll = /** @type {any} */ (new Zotero.Collection()); coll.libraryID = Zotero.Libraries.userLibraryID; coll.name = "wv removed selected"; await coll.saveTx({ skipSelect: true });
        await zp.collectionsView.selectCollection(coll.id);
    });
    after(async function () {
        wv._filterState = { groups: [wv._emptyFilterGroup()], activeGroupIndex: 0 };
        wv._renderFilterBar(); wv._applyItemsListFilter({ deliberate: true });
        await quiet();
        if (was) await zp.collectionsView.selectByID(was); else await zp.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
        for (const i of made) if (await Zotero.Items.getAsync(i.id)) await i.eraseTx();
        await coll.eraseTx();
    });
    beforeEach(async () => {
        const t = "wvrs " + (++n) + " ";
        A = await book(t + "a", "x"); B = await book(t + "b", "x"); below = await book(t + "c hidden"); C = await book(t + "d", "x");
        wv._wvRecentlyAddedItemIDs = new Map();   // a paper added in the last 10 s is shown whatever the filter says (filter-fresh.ts)
        wv._filterState = { groups: [Object.assign(wv._emptyFilterGroup(), { hasAbstract: true })], activeGroupIndex: 0 };
        wv._renderFilterBar(); wv._applyItemsListFilter({ cascade: true, deliberate: true });
        assert.isOk(await wvT.waitFor(() => rowOf(A) >= 0 && rowOf(B) >= 0 && rowOf(C) >= 0 && rowOf(below) < 0 && !wv._filterApplying, 10000), "fixture: filtered");
        await quiet();
        iv().selection.select(rowOf(B));
        assert.isOk(await wvT.waitFor(() => iv().getSelectedItems().map((i) => i.id).join() === String(B.id), 5000), "fixture: B selected");
        await quiet();
    });
    const stays = (gone) => {
        assert.isTrue(filterOn(), "the filter is on");
        assert.isBelow(rowOf(below), 0, "the paper below is still hidden");
        assert.isAtLeast(rowOf(C), 0, "the others are listed");
        if (gone) assert.isBelow(rowOf(B), 0, "the paper went");
        assert.deepEqual(iv().getSelectedItems().map((i) => i.getDisplayTitle()), [], "nothing hidden stays selected");
    };

    it("moved to the Trash", async () => {
        B.deleted = true; await B.saveTx();
        await settled();
        stays(true);
    });

    it("erased", async () => {
        await B.eraseTx(); made.splice(made.indexOf(B), 1);
        await settled();
        stays(true);
    });

    it("moved to the Trash by Zotero's own command, on a slow disk", async () => {
        const DB = /** @type {any} */ (Zotero.DB), run = DB.executeTransaction;
        DB.executeTransaction = async function (...args) {
            await wvT.sleep(500);   // fixed-wait: the slow disk
            return run.apply(this, args);
        };
        try { await iv().deleteSelection(true); }
        finally { DB.executeTransaction = run; }
        assert.isTrue(B.deleted, "fixture: in the Trash");
        await settled();
        stays(true);
    });

    it("the selected paper changed so that it no longer matches: it leaves, the filter stays", async () => {
        B.setField("abstractNote", ""); await B.saveTx();
        await settled();
        stays(true);
    });

    it("a hidden paper asked for still takes the filter off", async () => {
        await zp.selectItem(below.id);
        assert.isFalse(filterOn(), "asked for: the filter is off");
        assert.deepEqual(iv().getSelectedItems().map((i) => i.id), [below.id]);
    });
});
