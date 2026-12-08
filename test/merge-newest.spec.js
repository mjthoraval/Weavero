/* global describe, it, before, after, assert, Zotero, Services, wvT */

// Merging duplicates: the most recently added item first, and the master item
// (src/modules/merge-order.ts, src/lib/merge-order.ts; WV-TEMP-3884, zotero/zotero#3884;
// MJT 2026-12-03, his forum post forums.zotero.org/discussion/111331).
//
// Zotero's merge pane (elements/duplicatesMergePane.js) sorts the items by Date Added,
// oldest first, lists their dates in that order and makes the first one the master
// item. With `weavero.mergeNewestFirst` on (the default) the newest comes first and is
// the master; off, Zotero's own order. Both ways in go through the pane's setItems: a
// selection in Duplicate Items and Merge Items on a selection in the items list.
//
// Nothing here merges: the merge button is never pressed (Zotero's merge() is
// untouched; what it acts on is `_masterItem` / `_otherItems`, checked here).

describe("Weavero — merging duplicates: the newest item first and the master item (WV-TEMP-3884)", function () {
    this.timeout(240000);
    const PREF = "weavero.mergeNewestFirst";
    const LAYER = "mergeNewest";
    /** @type {any} */ let wv = null;
    /** @type {any} */ let lib = null;
    /** @type {any} */ let win = null;
    /** @type {any[]} */ const made = [];
    /** @type {any} */ let A = null, B = null, C = null, X = null, Y = null;
    let dupPrefHad = /** @type {any} */ (undefined);
    const nonce = "WV-MERGE " + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    const libID = () => Zotero.Libraries.userLibraryID;

    /** A journal article added at `date` (SQL, UTC): one title per set, the pages
     *  differ so the merge pane shows its master-item list. */
    async function article(title, pages, date) {
        const it = /** @type {any} */ (new Zotero.Item("journalArticle"));
        it.libraryID = libID();
        it.setField("title", title);
        it.setField("pages", pages);
        it.dateAdded = date;
        await it.saveTx();
        made.push(it);
        return it;
    }
    /** The item pane of a window's active library view (one per library tab on
     *  zotero#6035). */
    const itemPaneOf = (w) => {
        const ZP = /** @type {any} */ (w.ZoteroPane);
        const lv = ZP && ZP.libraryView;
        return /** @type {any} */ ((lv && lv.itemPane) || ZP.itemPane);
    };
    const mergePaneOf = (w) => {
        const ip = itemPaneOf(w);
        return /** @type {any} */ (ip && (ip._duplicatesPane || ip.querySelector("duplicates-merge-pane")));
    };
    const protoOf = (w) => {
        const C_ = w.customElements && w.customElements.get("duplicates-merge-pane");
        return C_ ? C_.prototype : null;
    };
    const layered = (w) => {
        const p = protoOf(w);
        return !!p && lib.wvWrapLayers(p, "setItems").some((l) => l.layer === LAYER);
    };
    const dateLabel = (it) => {
        const d = Zotero.Date.sqlToDate(it.dateAdded, true);
        return d ? d.toLocaleString() : String(it.dateAdded);
    };
    const listOf = (pane) => pane.querySelector("#zotero-duplicates-merge-original-date");
    const rowLabels = (pane) => Array.from(listOf(pane).querySelectorAll("richlistitem")).map((r) => {
        const l = /** @type {any} */ (r).querySelector("label");
        return l ? (l.getAttribute("value") || l.textContent) : /** @type {any} */ (r).textContent;
    });
    const ids = (arr) => (arr || []).map((i) => i.id);
    const pagesOf = (it) => it.getField("pages");

    /** The pane's state against `order` (the first is the master): Zotero's items,
     *  master, others, the master-item list, the row selected, the fields shown. */
    async function expectOrder(pane, order, what) {
        assert.deepEqual(ids(pane._items), ids(order), what + ": the order (pages " + (pane._items || []).map(pagesOf).join(", ") + ")");
        assert.strictEqual(pane._masterItem && pane._masterItem.id, order[0].id, what + ": the master item");
        assert.deepEqual(ids(pane._otherItems), ids(order.slice(1)), what + ": the items merged into it");
        const vs = pane.querySelector("#zotero-duplicates-merge-version-select");
        assert.isFalse(!!vs.hidden, what + ": the master-item list is shown (the items differ)");
        assert.deepEqual(rowLabels(pane), order.map(dateLabel), what + ": the master-item list, row by row");
        // Zotero's zero timeout selects row 0 (its select calls setMaster(0) again).
        const sel = await wvT.waitFor(() => listOf(pane).selectedIndex === 0, 3000);
        assert.isOk(sel, what + ": row 0 selected, got " + listOf(pane).selectedIndex);
        await wvT.sleep(50);
        assert.strictEqual(pane._masterItem && pane._masterItem.id, order[0].id, what + ": still the master after the row's select");
        const shown = pane._infoBox && pane._infoBox.item;
        assert.strictEqual(shown && shown.getField("pages"), order[0].getField("pages"), what + ": the fields shown are the master's");
    }

    /** The collection tree rows selected in a window's active view: Zotero 11 has the
     *  plural only (getCollectionTreeRow() THROWS "was removed" on its beta, dev and
     *  source builds, collectionTree.jsx _requireSingleSelection). */
    const rowsOf = (w) => {
        const ZP = /** @type {any} */ (w.ZoteroPane);
        if (typeof ZP.getCollectionTreeRows === "function") return ZP.getCollectionTreeRows();
        const r = ZP.getCollectionTreeRow && ZP.getCollectionTreeRow();
        return r ? [r] : [];
    };
    /** What a window shows and has selected, for a failure message. */
    const stateOf = (w) => {
        const ZP = /** @type {any} */ (w.ZoteroPane), T = /** @type {any} */ (w.Zotero_Tabs);
        let s = "";
        try { s += "tab " + (T && T.selectedID) + " (" + (T && T.selectedType) + ")"; } catch (e) { s += "tab ?"; }
        try { const lv = ZP.libraryView; s += lv ? ", view tab " + lv.tabID + (lv.loaded ? " loaded" : " NOT loaded") : ", no libraryView"; } catch (e) {}
        try { s += ", rows " + rowsOf(w).map((r) => r.id).join("+"); } catch (e) { s += ", rows ?"; }
        try { s += ", selected " + pagesOfIDs(ZP.getSelectedItems(true)); } catch (e) { s += ", selected ?"; }
        return s;
    };
    const pagesOfIDs = (idList) => (idList || []).map((id) => { const it = Zotero.Items.get(id); return it ? it.getField("pages") || id : id; }).join(" ");
    /** Select `items` in a window's active library view, where Merge Items reads them:
     *  on Zotero 11 through that view itself (ZoteroPane.selectItems picks a view of
     *  its own, zoteroPane.js openLibraryViewForLibrary), elsewhere ZoteroPane's. */
    async function selectIn(w, items, where) {
        const ZP = /** @type {any} */ (w.ZoteroPane);
        const lv = ZP.libraryView;
        // A new window's (or tab's) view restores its saved state after it reports
        // loaded -- rows reselected, the list refreshed -- and that drops a selection
        // made before (libraryView.js _restoreLibraryTabState): wait for it, as
        // Zotero's own waitForLibraryView does (zoteroPane.js). Seen on Zotero 11:
        // selectItems answered true and the selection was empty 8 s later.
        if (lv && typeof lv.waitForLibraryTabState === "function") await lv.waitForLibraryTabState();
        let r;
        if (lv && typeof lv.selectItems === "function") r = await lv.selectItems(ids(items));
        else r = await ZP.selectItems(ids(items));
        const want = ids(items).slice().sort().join(",");
        const ok = await wvT.waitFor(() => ZP.getSelectedItems(true).slice().sort().join(",") === want, 8000);
        assert.isOk(ok, where + ": the items are selected (selectItems answered " + r + "; " + stateOf(w) + ")");
    }

    /** Merge Items on a selection in My Library (zoteroPane.js mergeSelectedItems). */
    async function mergeItems(w, items, where = "main window") {
        const ZP = /** @type {any} */ (w.ZoteroPane);
        assert.isFunction(ZP.mergeSelectedItems, "Zotero's Merge Items");
        // The view's state restore first (see selectIn), or it reselects its own rows.
        if (ZP.libraryView && typeof ZP.libraryView.waitForLibraryTabState === "function") await ZP.libraryView.waitForLibraryTabState();
        await ZP.collectionsView.selectLibrary(libID());
        await selectIn(w, items, where);
        ZP.mergeSelectedItems();
        const pane = mergePaneOf(w);
        assert.isOk(pane, "the merge pane");
        assert.strictEqual(itemPaneOf(w).mode, "duplicates", "the item pane shows the merge");
        return pane;
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvMergeOrderWire", "_wvMergeOrderApply", "_wvMergeOrderUnwire", "_wvMergeOrderPrefChanged", "_wvUnwireMainEntry", "_wvWireMainEntry"]) wvT.method(m);
        lib = wvT.lib();
        if (!lib || typeof lib.wvWrapLayers !== "function") wvT.absent("Zotero.Weavero.lib.wvWrapLayers");
        win = Zotero.getMainWindow();
        dupPrefHad = Zotero.Prefs.get("duplicateLibraries");
        // Created out of order: Zotero sorts by Date Added, not by creation.
        B = await article(nonce, "20-29", "2023-11-20 17:45:12");
        C = await article(nonce, "30-39", "2026-12-03 21:10:00");
        A = await article(nonce, "10-19", "2019-03-04 08:00:00");
        X = await article(nonce + " tie", "40-49", "2024-05-05 10:00:00");
        Y = await article(nonce + " tie", "50-59", "2024-05-05 10:00:00");
    });

    after(async function () {
        try { const ZP = /** @type {any} */ (win.ZoteroPane); await ZP.collectionsView.selectLibrary(libID()); } catch (e) {}
        try { if (Zotero.Prefs.get("duplicateLibraries") !== dupPrefHad && dupPrefHad !== undefined) Zotero.Prefs.set("duplicateLibraries", dupPrefHad); } catch (e) {}
        await wvT.erase(...made);
    });

    it("is on by default, and its layer is on the window's merge pane class", function () {
        const D = Services.prefs.getDefaultBranch("extensions.zotero.");
        assert.isTrue(D.getBoolPref(PREF), "default on");
        assert.isOk(protoOf(win), "Zotero's duplicates-merge-pane class");
        assert.isTrue(layered(win), "the " + LAYER + " layer on its setItems");
    });

    it("Merge Items: the newest first, the master item, the list and the fields shown", async function () {
        await wvT.withPref(PREF, true, async () => {
            const pane = await mergeItems(win, [B, C, A]);
            await expectOrder(pane, [C, B, A], "on");
        });
    });

    it("Duplicate Items: the same", async function () {
        const ZP = /** @type {any} */ (win.ZoteroPane);
        assert.isFunction(ZP.setVirtual, "Zotero's setVirtual");
        await wvT.withPref(PREF, true, async () => {
            await ZP.setVirtual(libID(), "duplicates", true, true);
            const isDup = await wvT.waitFor(() => {
                const rows = rowsOf(win);
                return rows.length === 1 && rows[0].isDuplicates();
            }, 10000);
            assert.isOk(isDup, "Duplicate Items is selected (" + stateOf(win) + ")");
            const listed = await wvT.waitFor(() => ZP.itemsView && ZP.itemsView.getRowIndexByID && ZP.itemsView.getRowIndexByID(A.id) !== false, 15000);
            assert.isOk(listed, "Duplicate Items lists the set (" + stateOf(win) + ")");
            const pane = mergePaneOf(win);
            // The previous test leaves these three in the pane: only a fresh setItems
            // from Duplicate Items may fill it again.
            pane._items = [];
            await selectIn(win, [A, B, C], "Duplicate Items");
            assert.isTrue(rowsOf(win)[0].isDuplicates(), "still in Duplicate Items (" + stateOf(win) + ")");
            const ready = await wvT.waitFor(() => itemPaneOf(win).mode === "duplicates"
                && Array.isArray(pane._items) && pane._items.length === 3
                && ids([A, B, C]).every((id) => ids(pane._items).includes(id)), 10000);
            assert.isOk(ready, "the merge pane holds the three: " + (pane._items || []).map(pagesOf).join(", "));
            await expectOrder(pane, [C, B, A], "Duplicate Items, on");
        }).finally(() => ZP.collectionsView.selectLibrary(libID()));
    });

    it("the setting off gives Zotero's order: the oldest first and the master", async function () {
        await wvT.withPref(PREF, false, async () => {
            const pane = await mergeItems(win, [B, C, A]);
            await expectOrder(pane, [A, B, C], "off");
        });
    });

    it("the same Date Added keeps Zotero's order among them; all the same date: left alone", async function () {
        await wvT.withPref(PREF, true, async () => {
            const pane = await mergeItems(win, [B, C, A]);
            // X and Y share their Date Added, newer than A: Zotero's order among the
            // tied ones (its sort is stable on the order given) is kept, so the master
            // is the one Zotero itself would take first among them.
            assert.notStrictEqual(pane.setItems([A, X, Y]), false);
            await expectOrder(pane, [X, Y, A], "tie X, Y");
            assert.notStrictEqual(pane.setItems([Y, A, X]), false);
            await expectOrder(pane, [Y, X, A], "tie Y, X");
            assert.notStrictEqual(pane.setItems([Y, X]), false);
            await expectOrder(pane, [Y, X], "all the same date");
        });
    });

    it("turning the setting off and on applies to the merge pane already open", async function () {
        await wvT.withPref(PREF, true, async () => {
            const pane = await mergeItems(win, [B, C, A]);
            await expectOrder(pane, [C, B, A], "open, on");
            Zotero.Prefs.set(PREF, false);
            const off = await wvT.waitFor(() => pane._items[0] === A && pane._masterItem === A, 5000);
            assert.isOk(off, "switched off: Zotero's order, got pages " + pane._items.map(pagesOf).join(", "));
            await expectOrder(pane, [A, B, C], "open, switched off");
            Zotero.Prefs.set(PREF, true);
            const on = await wvT.waitFor(() => pane._items[0] === C && pane._masterItem === C, 5000);
            assert.isOk(on, "switched on again: the newest first, got pages " + pane._items.map(pagesOf).join(", "));
            await expectOrder(pane, [C, B, A], "open, switched on again");
        });
    });

    it("the window's undo gives Zotero's order back, to the open pane and to the next merge", async function () {
        await wvT.withPref(PREF, true, async () => {
            const pane = await mergeItems(win, [B, C, A]);
            await expectOrder(pane, [C, B, A], "before the undo");
            try {
                wv._wvUnwireMainEntry(win, "merge-newest");
                assert.isFalse(layered(win), "no " + LAYER + " layer left on setItems");
                await expectOrder(pane, [A, B, C], "the open pane, after the undo");
                const again = await mergeItems(win, [B, C, A]);
                await expectOrder(again, [A, B, C], "a merge after the undo");
            }
            finally {
                wv._wvWireMainEntry(win, "merge-newest");
            }
            assert.isTrue(layered(win), "wired again");
            const back = await mergeItems(win, [B, C, A]);
            await expectOrder(back, [C, B, A], "wired again");
        });
    });

    it("a second main window (and, with Zotero's own windows, a second library tab) gets it too", async function () {
        this.timeout(120000);
        const w = await wvT.openMainWindow();
        assert.isOk(w, "a second main window");
        try {
            w.focus();
            const hasClass = await wvT.waitFor(() => !!protoOf(w) && layered(w), 15000);
            assert.isOk(hasClass, "the " + LAYER + " layer on the second window's own class");
            assert.notStrictEqual(protoOf(w), protoOf(win), "each window has its own class");
            await wvT.withPref(PREF, true, async () => {
                const pane = await mergeItems(w, [B, C, A], "second window");
                await expectOrder(pane, [C, B, A], "second window");
                if (wvT.nativeWindows() && typeof w.ZoteroPane.newLibraryTab === "function") {
                    const T = w.Zotero_Tabs;
                    const before = T._tabs.map((t) => t.id);
                    w.ZoteroPane.newLibraryTab();
                    const tab = await wvT.waitFor(() => T._tabs.find((t) => !before.includes(t.id) && t.type.startsWith("library")), 10000);
                    assert.isOk(tab, "a second library tab");
                    const view = await wvT.waitFor(() => {
                        const lv = w.ZoteroPane.libraryView;
                        return lv && lv.loaded && lv.tabID === T.selectedID && lv !== pane.closest("library-view") && w.ZoteroPane.collectionsView
                            && typeof w.ZoteroPane.collectionsView.selectLibrary === "function" ? lv : null;
                    }, 15000);
                    assert.isOk(view, "its library view, loaded and on screen (" + stateOf(w) + ")");
                    const pane2 = await mergeItems(w, [B, C, A], "second library tab");
                    assert.notStrictEqual(pane2, pane, "the second view's own merge pane");
                    await expectOrder(pane2, [C, B, A], "second library tab");
                }
            });
        }
        finally {
            try { w.close(); } catch (e) {}
            await wvT.waitFor(() => w.closed, 8000);
            try { win.focus(); } catch (e) {}
        }
    });
});
