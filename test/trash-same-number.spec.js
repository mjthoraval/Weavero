/* global describe, it, before, after, assert, Zotero, wvT */

// The Trash lists papers, collections and saved searches together. Zotero numbers each kind by itself, from low numbers
// up, so a deleted collection can have a deleted paper's number. The pass that drops repeated rows (filter.ts,
// _patchRefreshForChevrons) compared the number alone: only the first of the two was listed (rolling review of
// 2026-12-27, 12271931-1 I1). Zotero's own key of a row, treeViewID, tells them apart: 57, "C57", "S57".
describe("Weavero — the Trash lists a paper, a collection and a saved search that have the same number", function () {
    this.timeout(60000);
    let wv, win, cv, was;
    const LIB = () => Zotero.Libraries.userLibraryID;
    const made = [];
    const rp = () => win.ZoteroPane.itemsView.rowProvider;
    const keys = () => rp()._rows.map((r) => r.ref && r.ref.treeViewID);
    const listed = (set) => { const k = keys(); return set.map((o) => k.filter((x) => x === o.treeViewID).length); };

    /** One of each kind, all numbered `n`, named so that they sort as `order` says, then moved to the Trash. The number is
     *  given by standing in for Zotero.ID.get while they are saved: a profile's own numbers meet by chance only. */
    async function sameNumber(n, order) {
        const ID = /** @type {any} */ (Zotero).ID, get = ID.get, own = Object.prototype.hasOwnProperty.call(ID, "get");
        const title = (kind) => "wv same " + n + " " + order.indexOf(kind);
        const out = [];
        ID.get = function (table) { return ["items", "collections", "savedSearches"].includes(table) ? n : get.apply(this, arguments); };
        try {
            const it = /** @type {any} */ (new Zotero.Item("book")); it.libraryID = LIB(); it.setField("title", title("item"));
            const c = /** @type {any} */ (new Zotero.Collection()); c.libraryID = LIB(); c.name = title("collection");
            const s = /** @type {any} */ (new Zotero.Search()); s.libraryID = LIB(); s.name = title("search"); s.addCondition("title", "contains", "wv");
            for (const o of [it, c, s]) { await o.saveTx({ skipSelect: true }); made.push(o); out.push(o); }
        }
        finally { if (own) ID.get = get; else delete ID.get; }
        assert.deepEqual(out.map((o) => o.id), [n, n, n], "fixture: one number for the three");
        for (const o of out) { o.deleted = true; await o.saveTx({ skipSelect: true }); }
        return out;
    }
    async function free() {
        for (;;) {
            const n = Zotero.Utilities.rand(700000, 900000);
            const used = await Zotero.DB.valueQueryAsync("SELECT (SELECT COUNT(*) FROM items WHERE itemID=?) + (SELECT COUNT(*) FROM collections WHERE collectionID=?) + (SELECT COUNT(*) FROM savedSearches WHERE savedSearchID=?)", [n, n, n]);
            if (!Number(used)) return n;
        }
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        if (typeof wv._patchRefreshForChevrons !== "function") wvT.absent("plugin._patchRefreshForChevrons");
        win = Zotero.getMainWindow(); cv = win.ZoteroPane.collectionsView;
        was = cv.selectedTreeRow && cv.selectedTreeRow.id;
    });
    after(async function () {
        for (const o of made) { try { await o.eraseTx(); } catch (e) {} }
        if (cv) { if (was) await cv.selectByID(was); else await cv.selectLibrary(LIB()); }
    });
    async function openTrash(set) {
        await cv.selectLibrary(LIB());
        await cv.selectTrash(LIB());
        await wvT.waitFor(() => win.ZoteroPane.itemsView.collectionTreeRows.some((r) => r.isTrash()) && listed(set).some((n) => n), 10000);
        assert.isOk(rp()._wvOrigRefreshForChevronCompute, "fixture: Weavero's pass is on this list");
    }

    for (const order of [["item", "collection", "search"], ["search", "collection", "item"]]) {
        it("sorted as " + order.join(", ") + ": all three are listed", async () => {
            const set = await sameNumber(await free(), order);
            await openTrash(set);
            assert.deepEqual(listed(set), [1, 1, 1], "the item, the collection, the search");
        });
    }

    it("a row really repeated is still dropped, of each kind", async () => {
        // The paper last: with the paper first, Zotero's own second refresh leaves the other two out (_refresh asks its
        // set for row.ref.id and puts treeViewID in it), before our pass sees the rows.
        const set = await sameNumber(await free(), ["search", "collection", "item"]);
        await openTrash(set);
        const p = rp(), orig = p._wvOrigRefreshForChevronCompute;
        let doubled = null;
        p._wvOrigRefreshForChevronCompute = async function (...a) {
            const r = await orig.apply(this, a), mine = this._rows.filter((x) => x.ref && set.some((o) => o.treeViewID === x.ref.treeViewID));
            this._rows = this._rows.concat(mine);
            doubled = mine.length;
            return r;
        };
        try {
            wv._patchRefreshForChevrons(p, win);   // puts itself around what is named there
            await p._refresh();
            assert.equal(doubled, 3, "fixture: the three rows came twice");
            assert.deepEqual(listed(set), [1, 1, 1], "each listed once");
        }
        finally { p._wvOrigRefreshForChevronCompute = orig; wv._patchRefreshForChevrons(p, win); }
    });
});
