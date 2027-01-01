/* global describe, it, before, beforeEach, afterEach, after, assert, Zotero, wvT */
// A filter on a collection or saved search that goes to the trash, or is erased, went on filtering with nothing to show it:
// the library looked empty (found by hand 2026-12-27 and 28). It leaves the filter now, and is not put back when restored.
describe("Weavero — a collection or saved search that is gone leaves the filter", function () {
    this.timeout(60000);
    let wv, win, inside, outside, coll, sub, search;
    const LIB = () => Zotero.Libraries.userLibraryID;
    const KEYS = ["collections", "collectionsExclude", "savedSearches", "savedSearchesExclude"];
    const lists = () => wv._wvWithFilterWin(win, () => KEYS.map((k) => (wv._filterState[k] || []).length).join(" "));
    const active = () => wv._wvWithFilterWin(win, () => wv._wvUserFilterActive(wv._filterState));
    const barShown = () => { const b = wv._wvWithFilterWin(win, () => wv._filterBar); return !!b && b.style.display !== "none"; };
    const shown = () => {
        const iv = win.ZoteroPane.itemsView, rp = iv.rowProvider || iv, out = [];
        for (let i = 0; i < rp.getRowCount(); i++) {
            const r = rp.getRow(i), id = r && r.ref && r.ref.id;
            if (id === inside.id) out.push("inside"); else if (id === outside.id) out.push("outside");
        }
        return out.sort().join(" ");
    };
    const settles = async (want, what) => { await wvT.waitFor(() => shown() === want, 8000, 50); assert.equal(shown(), want, what); };
    const quiet = () => wvT.waitFor(() => wv._wvWithFilterWin(win, () => !wv._filterApplying && !(wv._suppressTreeObserverUntil > Date.now())), 5000, 50);
    const filter = async (over) => {
        await quiet();
        if (wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear();
        const prev = wv._wvFilterWinOverride;
        wv._wvFilterWinOverride = win;
        try {
            wv._filterState = Object.assign({ groups: [wv._emptyFilterGroup()], activeGroupIndex: 0 }, over);
            await wv._refreshSavedSearchResults();
            wv._renderFilterBar();
            wv._applyItemsListFilter({ cascade: true });
        }
        finally { wv._wvFilterWinOverride = prev || null; }
    };
    const save = (o) => o.saveTx({ skipSelect: true });
    const trash = async (o, on) => { o.deleted = on; await save(o); };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_refreshSavedSearchResults", "_applyItemsListFilter", "_emptyFilterGroup", "_renderFilterBar", "_wvUserFilterActive", "_wvWithFilterWin"]) wvT.method(m);
        win = Zotero.getMainWindow();
        inside = await wvT.createItem("book", { title: "wvgone inside" });
        outside = await wvT.createItem("book", { title: "wvgone outside" });
        await win.ZoteroPane.collectionsView.selectLibrary(LIB());
    });
    beforeEach(async function () {
        coll = new Zotero.Collection({ name: "wvgone collection" });
        await save(coll);
        sub = new Zotero.Collection({ name: "wvgone sub", parentID: coll.id });
        await save(sub);
        await Zotero.DB.executeTransaction(async () => { await coll.addItems([inside.id]); await sub.addItems([inside.id]); });
        search = /** @type {any} */ (new Zotero.Search());
        search.name = "wvgone search"; search.libraryID = LIB();
        search.addCondition("title", "is", "wvgone inside");
        await save(search);
        await settles("inside outside", "fixture: the library's list");
    });
    afterEach(async function () {
        await filter({});
        for (const o of [search, sub, coll]) { try { await o.eraseTx(); } catch (e) {} }
        await wvT.sleep(400); // fixed-wait: the filter's data-change ladder starts 350 ms after the last edit
    });
    after(async function () { await wvT.erase(inside, outside); });

    const gone = async (what) => {
        await settles("inside outside", what + ": the whole list again");
        assert.equal(lists(), "0 0 0 0", what + ": out of the filter");
        assert.isFalse(active(), what + ": no filter is on");
        assert.isFalse(barShown(), what + ": the bar is gone");
    };
    /** @type {Array<[string, () => any, () => any]>} */
    const CASES = [
        ["a saved search", () => ({ savedSearches: [search.id] }), () => search],
        ["a collection", () => ({ collections: [coll.id] }), () => coll],
    ];
    for (const [name, over, what] of CASES) {
        it(name + " to the trash, then restored", async function () {
            await filter(over());
            await settles("inside", "fixture: the filter is on");
            await trash(what(), true);
            await gone("in the trash");
            await trash(what(), false);
            await wvT.sleep(800); // fixed-wait: nothing is to come back
            await gone("restored");
        });
        it(name + " erased", async function () {
            await filter(over());
            await settles("inside", "fixture: the filter is on");
            await what().eraseTx();
            await gone("erased");
        });
    }
    it("a collection whose parent goes to the trash", async function () {
        await filter({ collections: [sub.id] });
        await settles("inside", "fixture: the filter is on");
        await trash(coll, true);
        await gone("the parent in the trash");
    });
    it("an excluded one goes too, and the other picks stay", async function () {
        await filter({ collections: [coll.id], savedSearchesExclude: [search.id] });
        await settles("", "fixture: one takes what the other leaves");
        await trash(search, true);
        await settles("inside", "the collection still filters");
        assert.equal(lists(), "1 0 0 0");
        assert.isTrue(barShown());
    });
    it("one whose library is not loaded yet stays, in a library tab in the back; the one erased beside it goes", async function () {
        const had = win._wvFilterViewStates, cache = Zotero.Collections._objectCache, kept = { collections: [coll.id, sub.id], collectionsExclude: [coll.id] };
        const id = coll.id, other = new Zotero.Collection({ name: "wvgone other" });
        await save(other);
        kept.collections.push(other.id);
        win._wvFilterViewStates = new Map([["wv-test-gone", { state: kept }]]);
        try {
            // As Zotero has a collection of a library it has not read yet: its id known, its data not (dataObjects.js get()).
            delete cache[id];
            assert.throws(() => Zotero.Collections.get(id), /not yet loaded/, "fixture: not loaded");
            await other.eraseTx();
            await wvT.waitFor(() => (kept.collections.length < 3 ? true : null), 3000, 30);
        }
        finally { cache[id] = coll; win._wvFilterViewStates = had; }
        assert.deepEqual(kept, { collections: [id, sub.id], collectionsExclude: [id] }, "it and the one inside it stay, the erased one is out");
    });
    it("erased and made again with its key, as a sync may: out, as when restored; its new id is not the one that was picked", async function () {
        await filter({ collections: [coll.id] });
        await settles("inside", "fixture: the filter is on");
        const { id, key, name } = coll;
        await coll.eraseTx();
        // In the order of Zotero's sync (syncLocal.js): the library and the key first, then the data.
        coll = new Zotero.Collection();
        coll.libraryID = LIB(); coll.key = key;
        await coll.loadPrimaryData();
        coll.name = name;
        await save(coll);
        assert.strictEqual(coll.key, key, "fixture: the same key");
        assert.notEqual(coll.id, id, "fixture: another id");
        await gone("made again");
    });
});
