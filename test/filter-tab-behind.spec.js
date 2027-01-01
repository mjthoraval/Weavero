/* global describe, it, before, after, assert, Zotero, wvT */

// Two library tabs in one window (Zotero 11). The list behind is made anew too when a paper changes, a search on. At the second change its own numbers were out
// of date, and what was selected in it was asked of the list in front: the paper selected there was then selected here (2027-01-01).
describe("Weavero — a list in a library tab behind another keeps its own paper selected (Zotero 11)", function () {
    this.timeout(180000);
    const WORD = "wvbehind", Z = /** @type {any} */ (Zotero), MODE = "search.quicksearch-mode";
    let wv, win, ZT, ZP, first, second, coll, modeBack;
    const papers = [];
    const iv = () => ZP.itemsView, rp = () => iv().rowProvider, picked = () => ZP.getSelectedItems().map((x) => papers.indexOf(x)).sort().join("+") || "nothing";
    const place = (p) => { for (let i = 0, n = rp().getRowCount(); i < n; i++) if (rp().getRow(i).ref.id === p.id) return i; return -1; };
    const show = async (id) => {
        ZT.select(id);
        const v = await wvT.waitFor(() => { const x = ZP.libraryView; return ZT.selectedID === id && x && x.loaded && x.itemsView && x._wvViewWireTag ? x : null; }, 20000);
        assert.isOk(v, "fixture: the library tab is on screen");
        await v.waitForLibraryTabState(); await iv().waitForLoad();
    };
    const filter = (patch) => wv._wvWithFilterWin(win, () => {
        if (!patch) { wv._clearAllFilters(); return; }
        wv._filterState = { groups: [Object.assign(wv._emptyFilterGroup(), patch)], activeGroupIndex: 0 }; wv._renderFilterBar(); wv._applyItemsListFilter({ cascade: true, deliberate: true });
    });
    const search = async (text) => { wvT.lib().wvViewEl(win.document, "zotero-tb-search").value = text; await ZP.search(true); await wvT.sleep(1500); };   // fixed-wait: the search's last pass is over

    before(async function () {
        if (!wvT.nativeWindows()) this.skip();   // an older Zotero has one list a window
        wv = wvT.plugin(); win = Zotero.getMainWindow(); ZT = win.Zotero_Tabs; ZP = win.ZoteroPane;
        for (const m of ["_emptyFilterGroup", "_applyItemsListFilter", "_clearAllFilters", "_wvWithFilterWin"]) wvT.method(m);
        modeBack = Z.Prefs.getForWindow(win, MODE); Z.Prefs.setForWindow(win, MODE, "fields");
        coll = new Zotero.Collection({ name: "Wv behind", libraryID: Zotero.Libraries.userLibraryID }); await coll.saveTx({ skipSelect: true });
        for (let i = 0; i < 12; i++) { const p = await wvT.createItem(i % 2 ? "book" : "journalArticle", { title: "Wv behind " + String(i).padStart(2, "0") + " " + WORD }); p.addToCollection(coll.id); await p.saveTx(); papers.push(p); }
        first = ZT.selectedID;
        const had = ZT._tabs.map((t) => t.id);
        ZT.addLibraryTab({ select: true });
        second = (await wvT.waitFor(() => ZT._tabs.find((t) => !had.includes(t.id)), 8000)).id;
        await show(second);
    });
    after(async function () {
        if (!win) return;
        try { if (second) { await show(second); filter(null); await search(""); } } catch (e) { Zotero.logError(/** @type {Error} */ (e)); }
        try { if (first) await show(first); if (second) ZT.close(second); } catch (e) { Zotero.logError(/** @type {Error} */ (e)); }
        Z.Prefs.setForWindow(win, MODE, modeBack);
        await wvT.erase(...papers); if (coll) await coll.eraseTx();
        await wvT.sleep(3500);   // fixed-wait: every pass after the erased ones is over
    });

    const twice = async () => { for (const k of ["one", "two"]) { papers[2].addTag("wv behind " + k + " " + papers[2].getTags().length); await papers[2].saveTx(); await wvT.sleep(1500); } };   // fixed-wait: both lists are made anew, with their passes
    for (const [what, act, lost] of /** @type {[string, () => Promise<void>, boolean?][]} */ ([
        ["the paper selected in front changes twice", twice], ["the paper selected in front changes twice, and Weavero's note of the tab behind is gone", twice, true],
        ["a sync brings two changes, one after the other", async () => { for (const n of [4, 10]) { await Zotero.DB.executeTransaction(async () => { papers[n].addTag("wv behind sync " + papers[n].getTags().length); await papers[n].save({ skipSelect: true }); }); await wvT.sleep(1500); } }],   // fixed-wait: the same
    ])) it("a search and a filter in the tab behind, " + what + (lost ? ": no other paper is selected there" : ": its own paper is selected there"), async function () {
        await show(second);
        await ZP.collectionsView.selectCollection(coll.id); await iv().waitForLoad();
        await search(WORD); filter({ itemType: ["journalArticle"] }); await wvT.sleep(1500);   // fixed-wait: its passes are over
        iv().selection.select(place(papers[8])); await wvT.sleep(600);   // fixed-wait: the pane follows
        assert.equal(picked(), "8", "fixture: selected in the tab behind");
        const behind = iv();

        await show(first);
        assert.notStrictEqual(iv(), behind, "fixture: another list is in front");
        await ZP.collectionsView.selectCollection(coll.id); await iv().waitForLoad();
        iv().selection.select(place(papers[2])); await wvT.sleep(600);   // fixed-wait: the pane follows
        assert.equal(picked(), "2", "fixture: selected in front");
        if (lost) wv._wvSafeSelMap().delete(behind);
        await act();
        assert.equal(picked(), "2", "in front it stays");
        const there = behind.getSelectedItems().map((x) => papers.indexOf(x)).join("+") || "nothing";

        await show(second);
        const seen = new Set(); for (const end = Date.now() + 2500; Date.now() < end;) { seen.add(picked()); await wvT.sleep(40); }
        if (lost) assert.deepEqual([there, ...seen].filter((x) => x !== "8" && x !== "nothing"), [], "its own paper, or none");
        else assert.deepEqual([there, ...seen], ["8", "8"], "selected in the tab behind: while it was behind, and back in front");
    });
});
