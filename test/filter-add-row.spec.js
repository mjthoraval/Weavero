/* global describe, it, before, beforeEach, after, assert, Zotero, wvT */

// A paper added while a filter hides rows is in the list. Zotero puts a new top-level row at getRowCount(), and under a
// filter that is the FILTERED count: the row went in the middle of an open paper's rows and was lost with them. The paper
// was in the library and not in its list, even with the filter off (Zotero 11.0 and 10, v1.3.11, 2026-12-27).
describe("Weavero — a paper added while a filter hides rows is in the list", function () {
    this.timeout(120000);
    const GREEN = "#5fb236";
    let wv, win, ZP, coll, match;
    const made = [];
    const rp = () => ZP.itemsView.rowProvider;
    const raw = () => rp()._rows.map((r) => r.level + ":" + r.ref.id);
    const filter = (color) => {
        wv._filterState = { groups: [Object.assign(wv._emptyFilterGroup(), color ? { annotationColor: [color] } : {})], activeGroupIndex: 0 };
        wv._renderFilterBar(); wv._applyItemsListFilter({ cascade: true });
    };
    const paper = async (title, opts, type) => {
        const it = new Zotero.Item(type || "journalArticle");
        it.libraryID = coll.libraryID; it.setField("title", title); it.addToCollection(coll.id);
        await it.saveTx(opts); made.push(it);
        return it;
    };
    /** Every paper of the collection once, at the top level, and no child row without its paper above it. */
    const whole = () => {
        const top = rp()._rows.filter((r) => !r.level).map((r) => r.ref.id).sort((a, b) => a - b);
        assert.deepEqual(top, made.map((x) => x.id).sort((a, b) => a - b), "every paper is in the list once: " + raw().join(" "));
        assert.strictEqual(new Set(rp()._rows.map((r) => r.ref.id)).size, rp()._rows.length, "no row twice: " + raw().join(" "));
        let parent = null;
        for (const r of rp()._rows) {
            if (!r.level) parent = r.ref;
            else assert.strictEqual(r.ref.topLevelItem.id, parent && parent.id, "a child under its own paper: " + raw().join(" "));
        }
    };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        win = wvT.win(); ZP = win.ZoteroPane;
        coll = new Zotero.Collection(); coll.name = "WV add row"; coll.libraryID = Zotero.Libraries.userLibraryID;
        await coll.saveTx();
        for (const t of ["a hidden", "b hidden"]) await paper("wv " + t, { skipSelect: true });
        match = await paper("wv m match", { skipSelect: true }, "book");
        await paper("wv x hidden", { skipSelect: true });
        const pdf = await wvT.createTestPDFItem("wv-add-row", { parentItemID: match.id });
        for (const n of [1, 2]) {
            const a = new Zotero.Item("annotation");
            a.libraryID = pdf.libraryID; a.parentID = pdf.id; a.annotationType = "highlight"; a.annotationText = "h" + n; a.annotationColor = GREEN;
            a.annotationSortIndex = "00000|00000" + n + "|00100"; a.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[200, 400, 400, 410]] });
            await a.saveTx();
        }
        await ZP.collectionsView.selectCollection(coll.id);
        await ZP.itemsView.waitForLoad();
    });
    beforeEach(async function () {
        // The paper of the case before stays in the list while it is selected (filter-fresh.ts).
        filter(null);
        ZP.itemsView.selection.clearSelection();
        if (wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear();
        await wvT.sleep(800);   // fixed-wait: the re-applies of the case before are over
        filter(GREEN);
        await wvT.sleep(300);   // fixed-wait: an apply of the case before may still turn this one away
        filter(GREEN);
        assert.isOk(await wvT.waitFor(() => (rp().getRowCount() === 4 && rp()._rows.length > 4) || null, 10000, 100), "fixture: the match and its 3 rows, the others hidden");
        await wvT.sleep(800);   // fixed-wait: the filter's own re-applies are over
    });
    after(async function () {
        try { wv._clearAllFilters(); } catch (e) { /* ignored: nothing set */ }
        await ZP.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
        for (const it of made) await wvT.erase(it);
        if (coll) await coll.eraseTx();
    });

    it("added without being selected: in the list, shown while it is new, there with the filter off", async function () {
        const p = await paper("wv zz one", { skipSelect: true });
        await wvT.sleep(1500);   // fixed-wait: the add's own re-applies are over
        whole();
        assert.isTrue(Array.from({ length: rp().getRowCount() }, (_, i) => rp().getRow(i).ref.id).includes(p.id), "shown while it is new");
        filter(null);
        await wvT.sleep(800);   // fixed-wait: the filter's own re-applies are over
        whole();
    });

    it("added the usual way: in the list, and selected", async function () {
        const p = await paper("wv zz two");
        await wvT.sleep(1500);   // fixed-wait: the add's own re-applies are over
        whole();
        assert.deepEqual(ZP.getSelectedItems().map((x) => x.id), [p.id], "Zotero selects it");
    });

    // The ways people add that lost the paper on v1.3.11 (New Item and Add by Identifier got it back by Zotero's next
    // "modify"), with the match's rows open, and with no row open: then it was never lost.
    const WAYS = {
        "the browser connector": async () => {
            const E = /** @type {any} */ (Zotero.Server.Endpoints["/connector/saveItems"]), id = "wv" + Date.now();
            const res = await new E().init({ headers: { "x-zotero-connector-api-version": "3" }, data: { sessionID: id, uri: "http://example.com/wv", items: [
                { id, itemType: "journalArticle", title: "wv zz connector", creators: [], tags: [], notes: [], seeAlso: [], attachments: [] }] } });
            assert.strictEqual(res[0], 201, "fixture: saved");
        },
        "put in from another collection": async () => {
            const it = new Zotero.Item("journalArticle"); it.libraryID = coll.libraryID; it.setField("title", "wv zz elsewhere");
            await it.saveTx({ skipSelect: true });
            await Zotero.DB.executeTransaction(async () => { await coll.addItems([it.id]); });
        },
        "a sync's download": async () => {
            const key = /** @type {any} */ (Zotero).DataObjectUtilities.generateKey();
            const res = await Zotero.Sync.Data.Local.processObjectsFromJSON("item", coll.libraryID, [{ key, version: 5, library: { type: "user", id: 1 },
                data: { key, version: 5, itemType: "journalArticle", title: "wv zz synced", creators: [], tags: [], collections: [coll.key], relations: {}, dateAdded: "2026-01-01T00:00:00Z", dateModified: "2026-01-01T00:00:00Z" } }], {});
            assert.isTrue(res.length === 1 && res[0].processed, "fixture: taken in");
        },
    };
    for (const open of [true, false]) for (const way of Object.keys(WAYS)) it(way + (open ? ", a match's rows open" : ", no row open"), async function () {
        if (!open) {
            filter(null);
            wv._filterState = { groups: [Object.assign(wv._emptyFilterGroup(), { itemType: ["book"] })], activeGroupIndex: 0 };
            wv._renderFilterBar(); wv._applyItemsListFilter({ cascade: true });
            await wvT.sleep(1200);   // fixed-wait: the filter's own re-applies are over
            assert.strictEqual(rp().getRowCount(), 1, "fixture: the match alone, the tree gets the filtered count");
        }
        assert.isBelow(rp().getRowCount(), rp()._rows.length, "fixture: rows are hidden");
        const old = new Set(made.map((x) => x.id));
        await WAYS[way]();
        for (const it of coll.getChildItems()) if (!old.has(it.id)) made.push(it);
        assert.lengthOf(made, old.size + 1, "fixture: one paper more in the collection");
        await wvT.sleep(1500);   // fixed-wait: the add's own re-applies are over
        whole();
        // The connector's save switched the filter off until 1.4: Zotero selects the paper, and a hidden one cleared it.
        assert.isTrue(wv._isFilterActive(wv._filterState), "the filter is still on");
        const top = Array.from({ length: rp().getRowCount() }, (_, i) => rp().getRow(i)).filter((r) => !r.level).map((r) => r.ref.id);
        assert.sameMembers(top, [match.id, made[made.length - 1].id], "the match and the new paper, none that does not match");
        const view = rp()._wvFilterView;
        assert.strictEqual(rp().getRowCount(), view ? view.keep.length : rp()._rows.length, "the count Zotero gets is that of the rows shown");
        if (view) assert.isBelow(rp().getRowCount(), rp()._rows.length, "the filter still hides rows");
    });

    it("a top-level row put at the front stays at the front, and a child row where it is put", function () {
        const p = rp(), before = p._rows.slice(), shown = p.getRowCount();
        assert.isTrue(shown > 1 && shown < before.length, "fixture: the filter hides rows");
        const front = { level: 0, ref: { id: -1 } }, child = { level: 1, ref: { id: -2 } }, last = { level: 0, ref: { id: -3 } };
        try {
            p._addRow(front, 0, true);
            assert.strictEqual(p._rows.indexOf(front), 0, "another plugin's row, at 0");
            p._rows.splice(0, 1);
            p._addRow(child, shown, true);
            assert.strictEqual(p._rows.indexOf(child), shown, "a child row, at a place that is also the filtered count");
            p._rows.splice(shown, 1);
            p._addRow(last, shown, true);
            assert.strictEqual(p._rows.indexOf(last), before.length, "Zotero's append, at the real end");
        }
        finally { p._rows.splice(0, p._rows.length, ...before); }
    });

    it("several added at once: all in the list", async function () {
        await Zotero.DB.executeTransaction(async () => {
            for (const t of ["wv 0 three", "wv n four", "wv zz five"]) {
                const it = new Zotero.Item("journalArticle"); it.libraryID = coll.libraryID; it.setField("title", t); it.addToCollection(coll.id);
                await it.save({ skipSelect: true }); made.push(it);
            }
        });
        await wvT.sleep(1500);   // fixed-wait: the add's own re-applies are over
        whole();
    });
});
