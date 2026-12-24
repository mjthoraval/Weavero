/* global describe, it, before, after, assert, Zotero, wvT */

// "Restrict Quick Search to" with a row kind unchecked emptied the whole list once the search field was empty
// (G-20261220-13, GUI campaigns S07 on Zotero 11.0-beta.11 and 10.0.11): the narrowed scope counted as an active
// filter with no search typed, while the matching code applies it to a search only, so no row matched.
// The rule: no text, no restriction (the button's own tooltip); the choice stays and applies to the next search.
// Red before the fix: the first and the third case.
describe("Weavero — the quick search's row kinds count only while a search is typed (G-20261220-13)", function () {
    this.timeout(90000);
    let wv, win, ZP, iv, sb, item, rnd;
    // The FILTERED rows: iv.rowCount and iv.getRow bypass the filter's patch.
    const count = () => iv.rowProvider.getRowCount();
    const has = (id) => { const rp = iv.rowProvider; for (let i = 0, n = rp.getRowCount(); i < n; i++) { const r = rp.getRow(i); if (r && r.ref && r.ref.id === id) return true; } return false; };
    const barShown = () => { const b = wv._filterBar; return !!b && b.style.display !== "none"; };
    /** Types `text` in the toolbar's quick search and runs it, as Zotero's own command does. */
    const search = async (text) => { sb.value = text; await ZP.search(true); };

    before(async function () {
        wv = wvT.plugin();
        if (!wv || typeof wv._wvGroupActiveEff !== "function") wvT.absent("plugin._wvGroupActiveEff");
        win = Zotero.getMainWindow(); ZP = win.ZoteroPane;
        await ZP.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
        iv = ZP.itemsView;
        await iv.waitForLoad();
        sb = wvT.lib().wvViewEl(win.document, "zotero-tb-search");
        assert.isOk(sb, "the quick search box");
        rnd = "wvqs" + Zotero.Utilities.randomString(6).toLowerCase();
        item = await wvT.createItem("book", { title: "Scope " + rnd });
        assert.isOk(await wvT.waitFor(() => has(item.id), 8000, 100), "the book is listed");
    });

    after(async function () {
        try { wv._clearAllFilters(); } catch (e) {}
        try { await search(""); } catch (e) {}
        await wvT.erase(item);
    });

    const narrow = async () => {
        const g = wv._emptyFilterGroup();
        g.quickSearchScope = { parent: false, attachment: true, note: true, annotation: true };
        wv._filterState = { groups: [g], activeGroupIndex: 0 };
        wv._renderFilterBar();
        await wv._applyItemsListFilter({ deliberate: true, cascade: true });
    };

    it("Parent unchecked with an empty search: the list keeps its rows, no filter shows as on", async function () {
        const n = count();
        assert.isAbove(n, 0, "fixture: rows");
        await narrow();
        await wvT.sleep(700);   // fixed-wait: a late apply would empty the list, nothing to wait on when none comes
        assert.equal(count(), n, "every row stays");
        assert.isFalse(barShown(), "no chip bar");
        assert.isFalse(wv._isFilterActive(wv._filterState), "not an active filter");
    });

    it("the choice applies to the next search: the book matches by its title and is left out", async function () {
        await search(rnd);
        assert.isOk(await wvT.waitFor(() => !has(item.id), 8000, 100), "Parent unchecked: the book is left out of the results");
        assert.isOk(await wvT.waitFor(barShown, 5000, 100), "the filter shows as on");
    });

    it("the search cleared: the list comes back whole, the choice stays stored", async function () {
        await search("");
        assert.isOk(await wvT.waitFor(() => has(item.id), 8000, 100), "the book is back, rows " + count());
        assert.isOk(await wvT.waitFor(() => !barShown(), 5000, 100), "no chip bar");
        assert.strictEqual(wv._filterState.groups[0].quickSearchScope.parent, false, "the choice is kept");
    });

    it("an OR group holding only the choice is not dropped as empty", function () {
        const a = Object.assign(wv._emptyFilterGroup(), { hasDOI: true });
        const b = Object.assign(wv._emptyFilterGroup(), { quickSearchScope: { parent: false, attachment: true, note: true, annotation: true } });
        const saved = wv._filterState;
        try {
            wv._filterState = { groups: [a, b, wv._emptyFilterGroup()], activeGroupIndex: 0 };
            wv._pruneEmptyGroups();
            assert.lengthOf(wv._filterState.groups, 2, "the empty group goes, the stored choice stays");
        } finally { wv._filterState = saved; }
    });
});
