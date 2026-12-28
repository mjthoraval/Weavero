/* global describe, it, before, after, assert, Zotero, wvT */

// Zotero 11: the collections and saved searches of a filter belong to one library, and are dropped when another one is
// chosen. What the list showed last was kept once a WINDOW: a tab of another library visited in between, and the tab
// come back to lost its collections and searches, picked and excluded (rolling review of 2026-12-27, 12271924-2 I1).
describe("Weavero — a library tab keeps the collections of its filter while a tab of another library is visited", function () {
    this.timeout(120000);
    let wv, w, T, first, second, group, mine, theirs;
    const LIB = () => Zotero.Libraries.userLibraryID;
    const KEYS = ["collections", "savedSearches", "collectionsExclude", "savedSearchesExclude"];
    const inW = (fn) => wv._wvWithFilterWin(w, fn);
    const lists = () => inW(() => KEYS.map((k) => (wv._filterState[k] || []).join(",")).join(" | "));
    const want = (x) => [x.pick.id, x.search.id, x.not.id, x.notSearch.id].join(" | ");
    const NONE = " |  |  | ";
    const quiet = () => wvT.waitFor(() => inW(() => !wv._filterApplying && !(wv._suppressTreeObserverUntil > Date.now())), 8000, 50);
    const libShown = () => wv._wvSelectedLibraryID(w);

    async function fixtures(libraryID) {
        const coll = async (n) => { const c = /** @type {any} */ (new Zotero.Collection()); c.libraryID = libraryID; c.name = "wv tab " + n; await c.saveTx({ skipSelect: true }); return c; };
        const search = async (n) => { const s = /** @type {any} */ (new Zotero.Search()); s.libraryID = libraryID; s.name = "wv tab " + n; s.addCondition("title", "contains", "wv"); await s.saveTx({ skipSelect: true }); return s; };
        return { pick: await coll("picked"), not: await coll("excluded"), search: await search("picked"), notSearch: await search("excluded") };
    }
    async function show(id) {
        T.select(id);
        const v = await wvT.waitFor(() => { const v = w.ZoteroPane.getLibraryView(id); return v && v.loaded && w._wvFilterViewTab === id ? v : null; }, 15000);
        assert.isOk(v, "fixture: tab " + id + " on screen, the filter with it");
        await quiet();
    }
    async function choose(libraryID) {
        await w.ZoteroPane.collectionsView.selectLibrary(libraryID);
        assert.isOk(await wvT.waitFor(() => libShown() === libraryID, 10000), "fixture: library " + libraryID + " shown");
        await quiet();
    }
    const apply = () => inW(() => { wv._applyItemsListFilter({ cascade: true }); });
    async function filterBy(x) {
        await quiet();
        inW(() => {
            wv._filterState = { groups: [wv._emptyFilterGroup()], activeGroupIndex: 0, collections: [x.pick.id], savedSearches: [x.search.id], collectionsExclude: [x.not.id], savedSearchesExclude: [x.notSearch.id] };
            wv._renderFilterBar();
        });
        apply();
        await quiet();
        assert.equal(lists(), want(x), "fixture: the four lists set");
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        if (!wvT.nativeWindows()) this.skip();
        let id;
        do { id = Zotero.Utilities.rand(100000, 1000000); } while (Zotero.Groups.getLibraryIDFromGroupID(id));   // made up; the runner never syncs
        const g = /** @type {any} */ (new Zotero.Group());
        Object.assign(g, { id, name: "WV-TEST tab library", description: "", editable: true, filesEditable: true, version: Zotero.Utilities.rand(1000, 10000), archived: false });
        await g.saveTx();
        group = g;
        mine = await fixtures(LIB()); theirs = await fixtures(g.libraryID);
        w = await wvT.openMainWindow();
        T = w.Zotero_Tabs;
        assert.isOk(await wvT.waitFor(() => w.document.getElementById("wv-filter-bar"), 15000), "fixture: the filter's bar");
        first = T.selectedID;
        await w.ZoteroPane.newLibraryTab();
        const t = await wvT.waitFor(() => T._tabs.find((x) => x.id !== first && x.type.startsWith("library")), 10000);
        assert.isOk(t, "fixture: a second library tab");
        second = t.id;
    });
    after(async function () {
        this.timeout(30000);
        if (w) { try { w.close(); } catch (e) {} await wvT.waitFor(() => !Zotero.getMainWindows().includes(w), 8000); }
        if (mine) for (const o of Object.values(mine)) await o.eraseTx();
        if (group) await group.eraseTx();
    });
    /** The first tab on My Library, the second on the group, each with its own four lists. */
    async function bothFiltered() {
        await show(first); await choose(LIB()); await filterBy(mine);
        await show(second); await choose(group.libraryID); await filterBy(theirs);
    }

    it("there and back, twice: each tab keeps what it picks and what it excludes", async () => {
        await bothFiltered();
        for (const round of [1, 2]) {
            await show(first);
            assert.equal(lists(), want(mine), "My Library's tab, round " + round);
            await show(second);
            assert.equal(lists(), want(theirs), "the group's tab, round " + round);
        }
    });

    it("another library chosen in one tab empties that tab's lists, the other tab's stay", async () => {
        await bothFiltered();
        await choose(LIB());
        apply();
        assert.isOk(await wvT.waitFor(() => lists() === NONE, 5000, 50), "the second tab, now on My Library: " + lists());
        await show(first);
        assert.equal(lists(), want(mine), "the first tab");
        await choose(group.libraryID);
        apply();
        assert.isOk(await wvT.waitFor(() => lists() === NONE, 5000, 50), "the first tab, now on the group: " + lists());
    });

    it("an apply while the tab on screen has not got its filter yet leaves the lists of the tab before", async () => {
        await bothFiltered();
        await show(first);
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvFilterViewShown"), had = wv._wvFilterViewShown;
        wv._wvFilterViewShown = () => {};   // as while a view loads: the tab is on screen, its filter not (_wvLibraryViewSync)
        try {
            T.select(second);
            assert.isOk(await wvT.waitFor(() => w.ZoteroPane.libraryView.tabID === second && libShown() === group.libraryID, 10000), "fixture: the second tab on screen");
            assert.equal(w._wvFilterViewTab, first, "fixture: the filter is still the first tab's");
            await quiet();
            apply();
            assert.equal(lists(), want(mine));
        }
        finally { if (own) wv._wvFilterViewShown = had; else delete wv._wvFilterViewShown; }
        wv._wvFilterViewShown(w, w.ZoteroPane.libraryView);
        await quiet();
        assert.equal(lists(), want(theirs), "the second tab's own");
        await show(first);
        assert.equal(lists(), want(mine), "the first tab's");
    });

    it("an apply while the list has no library yet empties nothing", async () => {
        await bothFiltered();
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvSelectedLibraryID"), had = wv._wvSelectedLibraryID;
        wv._wvSelectedLibraryID = () => null;   // as while a view loads
        try { apply(); assert.equal(lists(), want(theirs)); }
        finally { if (own) wv._wvSelectedLibraryID = had; else delete wv._wvSelectedLibraryID; }
        await quiet();
        apply();
        assert.equal(lists(), want(theirs), "the library back, the same one");
    });
});
