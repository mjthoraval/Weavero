/* global describe, it, before, after, assert, Zotero, wvT */

// The filter "in another library" answers for the library LOOKED AT (review, 2026-12-26): its list was made for one
// library and kept over a change of library -- the linked items of the new one were not found, and with the excluded
// form shown as in no other library --, and two windows on two libraries shared it.
describe("Weavero — the filter 'in another library' follows the library", function () {
    this.timeout(150000);
    let wv, A, B, G, mine, mineAlone, theirs, theirsAlone;
    const L = () => Zotero.Libraries.userLibraryID;
    const rp = (w) => w.ZoteroPane.itemsView.rowProvider || w.ZoteroPane.itemsView;
    const shown = (w) => {
        const p = rp(w), n = p.getRowCount ? p.getRowCount() : p.rowCount, out = [];
        for (let i = 0; i < n; i++) { const r = p.getRow(i); if (r && r.ref) out.push(r.ref.id); }
        return out;
    };
    const names = () => ({ mine, mineAlone, theirs, theirsAlone });
    const which = (w) => { const s = shown(w), o = names(); return Object.keys(o).filter((k) => s.includes(o[k].id)).join(" "); };
    // Bound for the call alone: held over an await, whatever else ran meanwhile would take this window for its own.
    const bound = async (w, fn) => wv._wvWithFilterWin(w, fn);
    const setFilter = (w, v) => bound(w, () => {
        const g = wv._emptyFilterGroup();
        g.inOtherLibrary = v;
        wv._filterState = { groups: [g], activeGroupIndex: 0 };
        wv._renderFilterBar();
        wv._applyItemsListFilter({ cascade: true });
    });
    const go = async (w, id) => {
        await w.ZoteroPane.collectionsView.selectLibrary(id);
        await wvT.waitFor(() => (rp(w).collectionTreeRows || []).every((r) => r.ref.libraryID === id) || null, 10000, 50);
    };
    /** The fixture items the window shows are these: reached, and still so once the list is at rest. */
    const shows = async (w, want, what) => {
        await wvT.waitFor(() => which(w) === want || null, 8000, 50);
        await wvT.sleep(700);   // fixed-wait: a late re-apply (300 ms windows) would change it now
        assert.equal(which(w), want, what);
    };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        A = wvT.win();
        G = /** @type {any} */ (new Zotero.Group());
        // A made-up id below 1,000,000: never one of the maintainer's real groups.
        G.id = Zotero.Utilities.rand(100000, 1000000); G.name = "WV invented group"; G.description = "";
        G.editable = true; G.filesEditable = true; G.version = 1; G.archived = false;
        await G.saveTx();
        const mk = async (title, lib) => { const it = new Zotero.Item("book"); it.libraryID = lib; it.setField("title", title); await it.saveTx(); return it; };
        mine = await mk("wv linked, mine", L()); mineAlone = await mk("wv alone, mine", L());
        theirs = await mk("wv linked, theirs", G.libraryID); theirsAlone = await mk("wv alone, theirs", G.libraryID);
        await theirs.addLinkedItem(mine);
        await go(A, L());
        if (wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear();
        wv._linkedLibMaps = null;
    });
    after(async function () {
        try { await bound(A, () => wv._clearAllFilters()); } catch (e) { /* ignored: nothing set */ }
        if (B && !B.closed) { B.close(); await wvT.waitFor(() => Zotero.getMainWindows().length === 1 || null, 10000, 50); }
        await go(A, L());
        await wvT.erase(mine, mineAlone);
        if (G) await G.eraseTx();
    });

    it("asked before the list of linked items is there: they show once it is", async function () {
        await go(A, L());
        await setFilter(A, null);
        await shows(A, "mine mineAlone", "no filter");
        const collect = wv._wvCollectLinkedLibraries;
        let give;
        const held = new Promise((r) => { give = r; });
        wv._wvCollectLinkedLibraries = async function (id) { await held; return collect.call(this, id); };
        try {
            wv._linkedLibMaps = null; wv._cachedLinkedLibraries = null;
            await setFilter(A, true);
            await wvT.sleep(1000);   // fixed-wait: the rows are judged without the list, as on a slow disk
            give();
            await shows(A, "mine", "the list is there");
        }
        finally { give(); wv._wvCollectLinkedLibraries = collect; }
    });

    it("a list that cannot be made is one error in the log, not one per row", async function () {
        await go(A, L());
        await setFilter(A, null);
        await shows(A, "mine mineAlone", "no filter: two rows at least");
        const collect = wv._wvCollectLinkedLibraries, log = Zotero.logError, WHY = "WV invented failure";
        let fail, builds = 0, logged = 0;
        const held = new Promise((r) => { fail = r; });
        wv._wvCollectLinkedLibraries = async function () { builds++; await held; throw new Error(WHY); };
        Zotero.logError = function (e) { if (String(e).includes(WHY)) logged++; else log.call(Zotero, e); };
        try {
            wv._linkedLibMaps = null;
            await setFilter(A, true);
            await wvT.sleep(1000);   // fixed-wait: the filter's own re-applies are over
            assert.equal(builds, 1, "one build, whatever the number of rows and applies");
            fail();
            await wvT.waitFor(() => logged || null, 5000, 50);
            await wvT.sleep(300);   // fixed-wait: every row's error would be there
            assert.equal(logged, builds, "each failed build logged once");
        }
        finally { fail(); wv._wvCollectLinkedLibraries = collect; Zotero.logError = log; }
    });

    it("after a change of library, the new library's linked items are found", async function () {
        await setFilter(A, true);
        await shows(A, "mine", "My Library: the linked item only");
        await go(A, G.libraryID);
        await shows(A, "theirs", "the group: its linked item only");
        await setFilter(A, false);
        await shows(A, "theirsAlone", "the group, excluded: the item that is alone");
        await go(A, L());
        await shows(A, "mineAlone", "back in My Library, excluded");
    });

    it("two windows on two libraries each have their own answer", async function () {
        await go(A, L());
        await setFilter(A, true);
        await shows(A, "mine", "the first window, My Library");
        B = await wvT.openMainWindow(30000);
        assert.isOk(B, "fixture: a second main window");
        await go(B, G.libraryID);
        await setFilter(B, true);
        await shows(B, "theirs", "the second window, the group");
        await bound(A, () => wv._applyItemsListFilter({ cascade: true }));
        await shows(A, "mine", "the first window again");
        await bound(B, () => wv._applyItemsListFilter({ cascade: true }));
        await shows(B, "theirs", "the second window again");
    });
});
