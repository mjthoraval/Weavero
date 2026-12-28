/* global describe, it, before, after, assert, Zotero, wvT */

// ZoteroPane.selectItem(id) while a Weavero filter hides rows selects THAT item (filter.ts, the
// "filterParity" layer on selectItems). The tree's selection holds FILTERED row numbers; Zotero's
// selectItems takes them from `_rowMap`, the row numbers of the whole list. With Has Annotations on
// in a library of 118 rows, 14 of the 39 items shown gave ANOTHER item, and the item pane followed:
// the user could edit the wrong one (found 2026-12-18 in the Collection Explorer check; filter.ts is
// the same in 1.3.7). Show in Library, Backlinks, the reference card, the bookmarks and
// zotero://select links all end in this call.
describe("Weavero — selectItem under the items-list filter", function () {
    this.timeout(120000);
    let wv, win, zp, iv, rp, sortWas = null;
    const made = [];
    let N1, N2, N3, P, a1, T, U, V;
    /** The ids the list shows, through the filter's translation. */
    const shown = () => {
        const out = [], n = rp.getRowCount();
        for (let i = 0; i < n; i++) { const r = rp.getRow(i); out.push(r && r.ref ? r.ref.id : null); }
        return out;
    };
    const quiet = () => wvT.waitFor(() => (!wv._filterApplying && !(wv._suppressTreeObserverUntil > Date.now())) || null, 8000, 50);
    const group = (f) => { const g = wv._emptyFilterGroup(); f(g); return { groups: [g], activeGroupIndex: 0 }; };
    const abstractFilter = () => group((g) => { g.hasAbstract = true; });
    const none = () => ({ groups: [wv._emptyFilterGroup()], activeGroupIndex: 0 });
    const filterOn = () => wv._isFilterActive(wv._filterState);
    async function apply(state) {
        await quiet();
        wv._filterState = state;
        wv._renderFilterBar();
        wv._applyItemsListFilter({ deliberate: true, cascade: true });
        await quiet();
        await wvT.sleep(300);   // fixed-wait: the post-apply suppression window
        if (wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear();
    }
    /** What the tree has selected, by identity, through the translation; "out of the list" for a
     *  number past its end. */
    const selectedIDs = () => Array.from(iv.selection.selected)
        .map(i => { const r = i < rp.getRowCount() ? rp.getRow(i) : null; return r && r.ref ? r.ref.id : "row " + i + " is out of the list"; })
        .sort((x, y) => x - y);
    const ids = (...items) => items.map(x => x.id).sort((x, y) => x - y);
    /** Run `fn` and give back every selection the tree announced meanwhile, as item ids. */
    async function announced(fn) {
        const props = iv.tree.props, orig = props.onSelectionChange, seen = [];
        props.onSelectionChange = function (...args) { seen.push(selectedIDs()); return orig.apply(this, args); };
        try { await fn(); }
        finally { props.onSelectionChange = orig; }
        return seen;
    }
    const titles = (list) => list.map(id => { const it = typeof id === "number" && Zotero.Items.get(id); return it ? it.getDisplayTitle() : String(id); });

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_applyItemsListFilter", "_emptyFilterGroup", "_renderFilterBar", "_isFilterActive"]) wvT.method(m);
        win = Zotero.getMainWindow(); zp = win.ZoteroPane; iv = zp.itemsView;
        rp = iv.rowProvider;
        assert.ok(rp, "fixture: a row provider (Zotero 10 and later)");
        const book = async (title, abstractNote) => {
            const it = await wvT.createItem("book", abstractNote ? { title, abstractNote } : { title });
            made.push(it);
            return it;
        };
        // By title: hidden books (no abstract) above and between the shown ones, so a shown book's
        // row number in the whole list is another shown book's number in the filtered one.
        N1 = await book("wvsel a hidden one");
        N2 = await book("wvsel b hidden two");
        P = await book("wvsel c parent", "an abstract");
        a1 = await Zotero.Attachments.linkFromURL({ url: "https://example.org/wvsel/1", parentItemID: P.id, title: "wvsel link one" });
        T = await book("wvsel d target", "an abstract");
        N3 = await book("wvsel e hidden three");
        U = await book("wvsel f other", "an abstract");
        V = await book("wvsel g last", "an abstract");
        await zp.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
        await wvT.waitFor(() => (rp._rowMap && rp._rowMap[V.id] !== undefined) || null, 15000);
        sortWas = { field: iv.getSortField(), dir: iv.getSortDirection() };
        if (sortWas.field !== "title" || sortWas.dir !== 1) {
            await iv._handleColumnSort(iv._getColumns().findIndex(c => c.dataKey === "title"), 1);
            await wvT.waitFor(() => (iv.getSortField() === "title" && iv.getSortDirection() === 1) || null, 5000);
        }
        else sortWas = null;
        if (wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear();
    });

    after(async function () {
        this.timeout(30000);
        try { await apply(none()); } catch (e) {}
        if (sortWas) {
            try { await iv._handleColumnSort(iv._getColumns().findIndex(c => c.dataKey === sortWas.field), sortWas.dir); } catch (e) {}
        }
        try { iv.selection.clearSelection(); } catch (e) {}
        await wvT.erase(a1, ...made);
    });

    it("every item shown, asked in turn, is the one selected, in the list and for the item pane", async function () {
        await wvT.withPref("weavero.showContextAttachmentRows", false, async () => {
            await apply(abstractFilter());
            const s = shown();
            for (const x of [P, T, U, V]) assert.include(s, x.id, "fixture: shown");
            for (const x of [N1, N2, N3]) assert.notInclude(s, x.id, "fixture: hidden");
            assert.notStrictEqual(rp._rowMap[T.id], s.indexOf(T.id), "fixture: the whole list numbers the target otherwise");
            const wrong = [];
            for (const x of [P, T, U, V, P]) {
                const seen = await announced(() => zp.selectItem(x.id));
                const tree = selectedIDs(), pane = zp.getSelectedItems().map(y => y.id);
                if (tree.join() !== String(x.id) || pane.join() !== String(x.id)) {
                    wrong.push(x.getDisplayTitle() + " gave [" + titles(tree).join(", ") + "], pane [" + titles(pane).join(", ") + "]");
                }
                const strays = seen.filter(l => l.join() !== String(x.id));
                if (strays.length) wrong.push(x.getDisplayTitle() + " went through [" + strays.map(l => titles(l).join(", ")).join("] [") + "]");
                assert.isTrue(filterOn(), "the filter stays on");
            }
            assert.deepEqual(wrong, [], "each item asked is the one selected");
        });
    });

    it("the item pane shows the item asked, and its row is in view", async function () {
        await apply(abstractFilter());
        await zp.selectItem(P.id);
        await zp.selectItem(U.id);
        const pane = (zp.libraryView && zp.libraryView.itemPane) || zp.itemPane;
        assert.ok(await wvT.waitFor(() => (pane.data && pane.data.length === 1 && pane.data[0].id === U.id) || null, 5000, 50),
            "the pane holds [" + titles((pane.data || []).map(x => x.id)).join(", ") + "]");
        const f = shown().indexOf(U.id);
        assert.strictEqual(iv.selection.focused, f, "its row has the focus");
        assert.isTrue(iv.tree.rowIsVisible(f), "and is in view");
    });

    it("an item whose number in the whole list is the selected row's: the selection still moves to it", async function () {
        // Zotero compares the numbers first and stops when they are selected already.
        await apply(abstractFilter());
        const s = shown();
        const pair = [P, T, U, V].map(x => ({ x, other: s[rp._rowMap[x.id]] })).find(p => p.other && p.other !== p.x.id);
        assert.ok(pair, "fixture: an item whose whole-list number is another shown item's: " + JSON.stringify([P, T, U, V].map(x => [rp._rowMap[x.id], s.indexOf(x.id)])));
        iv.selection.select(s.indexOf(pair.other));
        assert.deepEqual(selectedIDs(), [pair.other], "fixture: the other one selected");
        await zp.selectItem(pair.x.id);
        assert.deepEqual(titles(selectedIDs()), titles([pair.x.id]));
    });

    it("several items: selectItems selects exactly these", async function () {
        await apply(abstractFilter());
        const n = await iv.selectItems([T.id, P.id, V.id]);
        assert.deepEqual(titles(selectedIDs()), titles(ids(P, T, V)));
        assert.strictEqual(n, 3, "and answers how many, as Zotero's does");
        assert.isTrue(filterOn(), "the filter stays on");
    });

    it("a matching child under a closed parent: the parent opens, the child is selected, the rows stay whole", async function () {
        const linkFilter = () => group((g) => { g.attachmentFileType = ["attachmentWebLink"]; });
        await apply(linkFilter());
        const at = shown().indexOf(P.id);
        assert.isAtLeast(at, 0, "fixture: the parent of a link shown");
        if (rp.isContainerOpen(at)) { await rp.toggleOpenState(at); await quiet(); await wvT.sleep(400); }   // fixed-wait: the re-apply after a toggle
        assert.isUndefined(rp._rowMap[a1.id], "fixture: the parent closed");
        await zp.selectItem(a1.id);
        await quiet();
        assert.deepEqual(titles(selectedIDs()), titles([a1.id]));
        // Zotero's expansion ran on whole-list numbers: every child row sits under its own parent.
        const astray = [];
        rp._rows.forEach((r, i) => {
            if (!r.level) return;
            let k = i - 1;
            while (k >= 0 && rp._rows[k].level >= r.level) k--;
            if (!rp._rows[k] || rp._rows[k].ref.id !== r.ref.parentItemID) astray.push(r.ref.getDisplayTitle());
        });
        assert.deepEqual(astray, [], "no child under another item");
    });

    it("an item the filter hides: the filter goes, the item is selected, no other one on the way", async function () {
        await apply(abstractFilter());
        await zp.selectItem(T.id);
        const seen = await announced(() => zp.selectItem(N3.id));
        assert.isFalse(filterOn(), "the filter is cleared, as Zotero clears a search");
        assert.deepEqual(titles(selectedIDs()), titles([N3.id]));
        const strays = seen.filter(l => l.length && ![String(N3.id), String(T.id)].includes(l.join()));
        assert.deepEqual(strays.map(titles), [], "no other item was selected on the way");
        await quiet();
    });

    it("an item the filter hides, asked right after another apply: the same", async function () {
        // Within 300 ms of an apply the next one is put off (filter.ts, the post-apply window), the
        // clear's too: the list was still filtered when the item was asked for again.
        await apply(abstractFilter());
        await zp.selectItem(T.id);
        wv._suppressTreeObserverUntil = Date.now() + 1500;
        await zp.selectItem(N3.id);
        assert.isFalse(filterOn(), "the filter is cleared");
        assert.deepEqual(titles(selectedIDs()), titles([N3.id]));
        await quiet();
        await wvT.sleep(400);   // fixed-wait: the put-off apply lands (150 ms steps)
        assert.deepEqual(titles(selectedIDs()), titles([N3.id]), "and stays selected once the put-off apply has run");
        assert.strictEqual(rp.getRowCount(), rp._rows.length, "the whole list shows");
    });

    it("the selected item's title changed, so that it moves in the list: the filter stays on, the item stays selected", async function () {
        await apply(abstractFilter());
        const before = titles(shown()).length;
        await zp.selectItem(V.id);
        for (const title of ["wvsel a0 moved up", "wvsel g last"]) {
            V.setField("title", title);
            await V.saveTx();
            await wvT.sleep(1200);   // fixed-wait: Zotero's sort and its selection, and the applies after them
            await quiet();
            assert.isTrue(filterOn(), "the filter stays on: " + title);
            assert.lengthOf(shown(), before, "as many items shown");
            for (const x of [N1, N2, N3]) assert.notInclude(shown(), x.id, "the hidden ones stay hidden");
            assert.deepEqual(titles(selectedIDs()), titles([V.id]));
        }
    });

    it("with no filter nothing changes (Zotero's own, the control)", async function () {
        await apply(none());
        for (const x of [T, N1, V]) {
            await zp.selectItem(x.id);
            assert.deepEqual(titles(selectedIDs()), titles([x.id]));
        }
        assert.strictEqual(await iv.selectItems([T.id, N1.id]), 2);
        assert.deepEqual(selectedIDs(), ids(T, N1));
    });
});
