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

    // Zotero empties the field itself, with no typing event, when another collection is chosen and on Escape: the arrow
    // stayed over an empty field and took 26 px of it (2026-12-31).
    it("the arrow goes with the text, whoever empties the field", async function () {
        const shown = () => { const a = sb.querySelector(".wv-qs-scope-btn"); return !!a && a.style.display !== "none"; };
        const typed = async () => {
            await search(rnd);
            sb.dispatchEvent(new win.Event("input", { bubbles: true }));
            assert.isTrue(shown(), "fixture: the arrow beside a typed text");
        };
        const gone = async () => !!(await wvT.waitFor(() => !shown(), 5000, 100));
        wv._clearAllFilters();
        const coll = new Zotero.Collection({ name: "Wv arrow", libraryID: Zotero.Libraries.userLibraryID });
        await coll.saveTx({ skipSelect: true });   // Zotero chooses a new collection by itself: choosing it again would change nothing
        try {
            await ZP.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
            await iv.waitForLoad();
            await typed();
            sb.value = ""; await ZP.search();   // what Zotero does on Escape in the field
            const escape = await gone();
            await typed();
            await ZP.collectionsView.selectCollection(coll.id);
            assert.isOk(await wvT.waitFor(() => sb.value === "", 8000, 50), "fixture: Zotero emptied the field");
            assert.deepEqual({ escape, collection: await gone() }, { escape: true, collection: true }, "the arrow is gone");
        }
        finally {
            await ZP.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
            await iv.waitForLoad();
            await coll.eraseTx();
        }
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

    // Two library tabs, each search box with its arrow: the first of the window was taken for the one on screen (rolling
    // review of 2026-12-27, 12271931-2 M1).
    it("Zotero 11: the arrow of the search box on screen follows, the other tab's does not", async function () {
        if (!wvT.nativeWindows()) this.skip();
        const T = win.Zotero_Tabs, first = T.selectedID;
        await ZP.newLibraryTab();
        const t = await wvT.waitFor(() => T._tabs.find((x) => x.id !== first && x.type.startsWith("library")), 10000);
        try {
            T.select(t.id);
            assert.isOk(await wvT.waitFor(() => win._wvFilterViewTab === t.id && ZP.libraryView.tabID === t.id, 15000), "fixture: the second tab on screen");
            wv._installQuickSearchScopeButton(win.document, () => {});   // as the filter panel's opening does
            const arrow = (id) => /** @type {any} */ (ZP.getLibraryView(id).getElement("zotero-tb-search").querySelector(".wv-qs-scope-btn"));
            const look = (id) => ({ shown: arrow(id).style.display !== "none", narrowed: arrow(id).hasAttribute("data-modified") });
            assert.isOk(arrow(first) && arrow(t.id), "fixture: an arrow in each search box");
            wv._filterState = { groups: [wv._emptyFilterGroup()], activeGroupIndex: 0 };
            wv._refreshQuickSearchScopeButtonState(arrow(first)); wv._refreshQuickSearchScopeButtonState(arrow(t.id));
            const before = look(first);
            assert.deepEqual([before, look(t.id)], [{ shown: false, narrowed: false }, { shown: false, narrowed: false }], "fixture: both at rest");
            ZP.libraryView.getElement("zotero-tb-search").value = rnd;
            wv._renderFilterBar();
            assert.deepEqual([look(first), look(t.id)], [before, { shown: true, narrowed: false }], "a text in the second tab's box");
            arrow(t.id).click();
            const box = /** @type {any} */ (win.document.querySelector("panel.wv-qs-scope-panel input"));
            assert.isOk(box, "fixture: its menu");
            box.click();
            assert.deepEqual([look(first), look(t.id)], [before, { shown: true, narrowed: true }], "a kind unticked under it");
        }
        finally {
            for (const p of win.document.querySelectorAll("panel.wv-qs-scope-panel")) p.remove();
            T.select(first);
            await wvT.waitFor(() => win._wvFilterViewTab === first, 15000);
            T.close(t.id);
        }
    });
});
