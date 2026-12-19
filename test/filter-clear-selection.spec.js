/* global describe, it, before, after, assert, Zotero, wvT */

// Clearing a Weavero filter keeps the selected item selected (filter.ts _wvSelectionOffFilter). The
// tree's selection holds the numbers of the rows shown; with the filter gone the same numbers named
// other items, and the item pane followed. Found 2026-12-18 while fixing selectItem under a filter
// (filter-select-item.spec.js).
describe("Weavero — the selection when the items-list filter is cleared", function () {
    this.timeout(120000);
    let wv, zp, iv, rp, sortWas = null;
    const made = [], hidden = [];
    let P, a1, T, V;
    const quiet = () => wvT.waitFor(() => (!wv._filterApplying && !(wv._suppressTreeObserverUntil > Date.now())) || null, 8000, 50);
    async function settle() {
        await quiet();
        await wvT.sleep(400);   // fixed-wait: an apply put off by the post-apply window lands (150 ms steps)
        await quiet();
    }
    async function filter(on) {
        await quiet();
        // A new item is let through every filter for a while: not these.
        if (wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear();
        const g = wv._emptyFilterGroup();
        if (on) g.hasAbstract = true;
        wv._filterState = { groups: [g], activeGroupIndex: 0 };
        wv._renderFilterBar();
        wv._applyItemsListFilter({ deliberate: true, cascade: true });
        await settle();
    }
    const title = (id) => { const it = typeof id === "number" && Zotero.Items.get(id); return it ? it.getDisplayTitle() : String(id); };
    const selected = () => Array.from(iv.selection.selected)
        .map(i => { const r = i < rp.getRowCount() ? rp.getRow(i) : null; return r && r.ref ? title(r.ref.id) : "row " + i + " is out of the list"; }).sort();
    const rowOf = (x) => { for (let i = 0; i < rp.getRowCount(); i++) { const r = rp.getRow(i); if (r && r.ref && r.ref.id === x.id) return i; } return -1; };
    /** Select the rows of `items` (all shown), as a click and Ctrl+clicks do. */
    function pick(...items) {
        items.forEach((x, n) => {
            const i = rowOf(x);
            assert.isAtLeast(i, 0, "fixture: shown: " + x.getDisplayTitle());
            if (n) iv.selection.toggleSelect(i);
            else iv.selection.select(i);
        });
    }
    /** The selections the tree announced while `fn` ran, as titles. */
    async function announced(fn) {
        const props = iv.tree.props, orig = props.onSelectionChange, seen = [];
        props.onSelectionChange = function (...args) { seen.push(selected().join(", ")); return orig.apply(this, args); };
        try { await fn(); }
        finally { props.onSelectionChange = orig; }
        return seen;
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_applyItemsListFilter", "_emptyFilterGroup", "_renderFilterBar", "_clearAllFilters"]) wvT.method(m);
        zp = Zotero.getMainWindow().ZoteroPane; iv = zp.itemsView; rp = iv.rowProvider;
        assert.ok(rp, "fixture: a row provider (Zotero 10 and later)");
        const book = async (t, abstractNote) => {
            const it = await wvT.createItem("book", abstractNote ? { title: t, abstractNote } : { title: t });
            made.push(it);
            return it;
        };
        // Hidden books (no abstract) above and between the shown ones: every number moves at the clear.
        hidden.push(await book("wvclr a hidden one"));
        hidden.push(await book("wvclr b hidden two"));
        P = await book("wvclr c parent", "an abstract");
        a1 = await Zotero.Attachments.linkFromURL({ url: "https://example.org/wvclr/1", parentItemID: P.id, title: "wvclr link" });
        T = await book("wvclr d target", "an abstract");
        hidden.push(await book("wvclr e hidden three"));
        V = await book("wvclr f last", "an abstract");
        await zp.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
        await wvT.waitFor(() => (rp._rowMap && rp._rowMap[V.id] !== undefined) || null, 15000);
        if (iv.getSortField() !== "title" || iv.getSortDirection() !== 1) {
            sortWas = { field: iv.getSortField(), dir: iv.getSortDirection() };
            await iv._handleColumnSort(iv._getColumns().findIndex(c => c.dataKey === "title"), 1);
            await wvT.waitFor(() => (iv.getSortField() === "title" && iv.getSortDirection() === 1) || null, 5000);
        }
    });

    after(async function () {
        this.timeout(30000);
        try { await filter(false); } catch (e) {}
        if (sortWas) {
            try { await iv._handleColumnSort(iv._getColumns().findIndex(c => c.dataKey === sortWas.field), sortWas.dir); } catch (e) {}
        }
        try { iv.selection.clearSelection(); } catch (e) {}
        await wvT.erase(a1, ...made);
    });

    for (const [what, open] of [["", false], [", with a container open", true]]) {
        it("one item selected: Clear keeps it selected, and no other one is announced" + what, async function () {
            await filter(true);
            for (const x of hidden) assert.strictEqual(rowOf(x), -1, "fixture: hidden: " + x.getDisplayTitle());
            const p = rowOf(P);
            if (rp.isContainerOpen(p) !== open) { await rp.toggleOpenState(p); await settle(); }
            pick(T);
            await settle();
            assert.deepEqual(selected(), ["wvclr d target"], "fixture: selected under the filter");
            const was = iv.selection.focused;
            const seen = await announced(async () => { wv._clearAllFilters(); await settle(); });
            assert.deepEqual(selected(), ["wvclr d target"]);
            assert.notStrictEqual(iv.selection.focused, was, "fixture: its number changed with the filter gone");
            assert.strictEqual(iv.selection.focused, rowOf(T), "the focus is on its row");
            assert.deepEqual(seen.filter(x => x !== "wvclr d target"), [], "no other item announced to the item pane");
            assert.deepEqual(zp.getSelectedItems().map(x => x.id), [T.id], "Zotero's selected item");
        });
    }

    it("several items selected: the same ones after Clear", async function () {
        await filter(true);
        pick(P, V);
        await settle();
        assert.deepEqual(selected(), ["wvclr c parent", "wvclr f last"], "fixture");
        wv._clearAllFilters();
        await settle();
        assert.deepEqual(selected(), ["wvclr c parent", "wvclr f last"]);
    });

    it("nothing selected: nothing after Clear", async function () {
        await filter(true);
        iv.selection.clearSelection();
        await settle();
        wv._clearAllFilters();
        await settle();
        assert.deepEqual(selected(), []);
    });
});
