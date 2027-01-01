/* global describe, it, before, after, assert, Zotero, wvT */

// With a filter on, the keys that jump stay in the list: in one shorter than the window Page Down went to another paper, read in
// the whole list by a number past the end of the one shown; no row was lit, and Delete took that paper (1.3.16 and 1.4 beta 5, 2027-01-01).
describe("Weavero — with a filter on, Page Down, Page Up, End and Home stay in the list shown", function () {
    this.timeout(180000);
    const N = 72;
    let wv, win, zp, iv, rp, coll, unpinSort = null;
    const papers = [], all = Array.from({ length: N }, (_x, i) => i);
    // Six books, far apart, and sixty-six articles.
    const LISTS = { short: all.filter((i) => i % 12 === 0), long: all.filter((i) => i % 12) };
    const rest = async () => {
        await wvT.waitFor(() => (!wv._filterApplying && !(wv._suppressTreeObserverUntil > Date.now())) || null, 8000, 50);
        await wvT.sleep(1200);   // fixed-wait: the list's own re-applies are over
    };
    const filter = async (/** @type {string} */ type) => {
        const g = wv._emptyFilterGroup(); g.itemType = [type];
        wv._filterState = { groups: [g], activeGroupIndex: 0 };
        wv._renderFilterBar();
        wv._applyItemsListFilter({ deliberate: true, cascade: true });
        await rest();
    };
    const named = (/** @type {number[]} */ l) => l.sort((x, y) => x - y).join(" + ") || "nothing";
    const chosen = () => named(zp.getSelectedItems().map((x) => papers.findIndex((p) => p.id === x.id)));
    const lit = () => named(Array.from(iv.domEl.querySelectorAll(".row.selected")).map((r) => Number((/Wv page (\d+)/.exec(r.textContent) || [0, -1])[1])));
    const say = (/** @type {string} */ x) => { if (typeof globalThis.debug === "function") globalThis.debug("[wv-test] page-down " + x); };
    const press = async (/** @type {string} */ key, how = {}) => {
        (iv.domEl.querySelector(".virtualized-table") || iv.domEl).dispatchEvent(new win.KeyboardEvent("keydown", Object.assign({ key, code: key, bubbles: true, cancelable: true }, how)));
        await wvT.sleep(150);   // fixed-wait: Zotero steps in the next frame
    };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_applyItemsListFilter", "_emptyFilterGroup", "_renderFilterBar", "_clearAllFilters"]) wvT.method(m);
        win = Zotero.getMainWindow(); zp = win.ZoteroPane;
        coll = new Zotero.Collection(); coll.name = "Wv page"; coll.libraryID = Zotero.Libraries.userLibraryID;
        await coll.saveTx();
        await Zotero.DB.executeTransaction(async () => {
            for (const i of all) {
                const p = new Zotero.Item(i % 12 ? "journalArticle" : "book"); p.libraryID = coll.libraryID;
                p.setField("title", "Wv page " + String(i).padStart(2, "0")); p.addToCollection(coll.id);
                await p.save({ skipSelect: true }); papers.push(p);
            }
        });
        await zp.collectionsView.selectCollection(coll.id);
        iv = zp.itemsView; rp = iv.rowProvider;
        assert.isOk(rp, "fixture: a row provider (Zotero 10 and later)");
        assert.isOk(await wvT.waitFor(() => rp._rows.length === N || null, 30000, 100), "fixture: the papers are in the list");
        unpinSort = await wvT.pinTitleSort(iv);
        if (wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear();
    });
    after(async function () {
        try { wv._clearAllFilters(); await rest(); if (unpinSort) await unpinSort(); }
        catch (e) { Zotero.logError(/** @type {Error} */ (e)); }
        await zp.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
        await wvT.erase(...papers);
        if (coll) await coll.eraseTx();
    });

    for (const [name, key, how] of /** @type {[string, string, any?][]} */ ([["Page Down", "PageDown"], ["Page Up", "PageUp"], ["End", "End"], ["Home", "Home"], ["Shift and Page Down", "PageDown", { shiftKey: true }]])) {
        for (const size of /** @type {("short" | "long")[]} */ (["short", "long"])) {
            it(name + ", a " + size + " list", async function () {
                if (Zotero.isMac && key.startsWith("Page")) this.skip();   // there they scroll only
                const list = LISTS[size];
                await filter(size === "short" ? "book" : "journalArticle");
                iv.tree.scrollToRow(0); iv.selection.select(3);
                await rest();
                assert.deepEqual([rp.getRowCount(), chosen()], [list.length, named([list[3]])], "fixture: the list, its fourth one selected");
                const fits = iv.tree._jsWindow.getLastVisibleRow(), to = key === "End" ? list.length - 1 : key === "PageDown" ? Math.min(fits, list.length - 1) : 0;
                assert.equal(fits >= list.length, size === "short", "fixture: " + fits + " is the last row that fits");
                const want = named(how ? list.slice(3, to + 1) : [list[to]]);
                await press(key, how);
                say(name + ", " + size + ": selected " + chosen() + ", lit " + lit() + ", wanted " + want + ", focused " + iv.selection.focused + ", fits " + fits);
                assert.deepEqual([chosen(), lit()], [want, want], "selected, lit");
                await rest();
                assert.deepEqual([chosen(), lit()], [want, want], "later too");
                if (size === "long") return;
                try {
                    await Zotero.Items.trashTx(zp.getSelectedItems().map((x) => x.id));   // what Move to Trash acts on
                    assert.equal(named(all.filter((i) => papers[i].deleted)), want, "what Move to Trash takes");
                }
                finally { for (const p of papers) if (p.deleted) { p.deleted = false; await p.saveTx({ skipSelect: true }); } }
            });
        }
    }

    // Zotero goes to number 0 all the same: the whole list's first paper was selected, hidden, and Delete took it (the same builds).
    it("an empty list: no key selects anything", async function () {
        await filter("letter");
        assert.equal(rp.getRowCount(), 0, "fixture: nothing is shown");
        for (const key of ["ArrowDown", "ArrowUp", "End", "Home", "PageDown", "PageUp", " "]) {
            await press(key);
            say("empty, " + key + ": selected " + chosen());
            assert.equal(chosen(), "nothing", key);
        }
    });
});
