/* global describe, it, before, after, assert, Zotero, wvT, Services */
// Issue #92 (Better BibTeX's Citation Key row gone from the Info section; WV-TEMP-INFOROWS in
// src/modules/upstream-fixes.ts). Zotero's Info box keeps its "custom rows up to date" mark
// (itemBox.js `_lastUpdateCustomRows`) across a redraw from scratch: when the Info section is
// MOVED in the item pane (itemDetails.initPaneOrder / changePaneOrder re-insert it, base.js's
// disconnectedCallback empties it, connectedCallback builds an empty table), the next render
// sees the mark equal to the current rows' update id and adds no row -- every plugin's Info
// row is gone until a row is registered or unregistered, or Zotero restarts. A plugin that
// registers an item-pane section while the Info box is drawn makes Zotero re-order the panes
// (Weavero at its start, enable or update). This spec registers an Info row of its own (no
// Better BibTeX), so it shows the bug with any plugin. Zotero's own re-order all through: src/lib/section-order.ts, which
// leaves the Info section in its place, is taken off here (test/section-order.spec.js has it).
describe("Weavero — #92: plugins' Info rows survive a move of the Info section", function () {
    this.timeout(120000);
    let wv, win, ZT, M, key = null, key2 = null, A = null, B = null, order0 = null;
    const sleep = (ms) => wvT.sleep(ms);
    const PID = "wv-test-probe@weavero.invalid";
    const libTab = () => ZT._tabs.find(t => String(t.type).startsWith("library"));
    const det = () => {
        let d = null;
        try { const lv = /** @type {any} */ (win.ZoteroPane).libraryView; if (lv) d = lv.querySelector("item-details"); } catch (er) {}
        return /** @type {any} */ (d || win.document.querySelector("#zotero-item-pane item-details"));
    };
    const box = () => /** @type {any} */ (det().querySelector("info-box"));
    const table = () => { const b = box(); return b && (b._infoTable || b.querySelector("#info-table")); };
    const rowsOf = (k) => { const t = table(); return t ? Array.from(t.querySelectorAll(".meta-row[data-custom-row-id]")).filter(r => r.dataset.customRowId === k) : []; };
    /** The row's place among the table's rows (its position "start" kept). */
    const placeOf = (k) => { const t = table(), r = rowsOf(k)[0]; return t && r ? Array.from(t.querySelectorAll(".meta-row")).indexOf(r) : -1; };
    const paneIDs = () => det().getPanes().map(e => e.dataset.pane);
    async function select(it) {
        await win.ZoteroPane.selectItem(it.id);
        // fixed-wait: the item pane renders the Info box after the selection settles
        await sleep(300);
    }
    /** Wait for the row's state after a selection: `n` copies (a short wait for 0, so a late row still counts). */
    async function rowsSettle(k, n) {
        if (n > 0) await wvT.waitFor(() => rowsOf(k).length >= n || null, 5000, 50);
        // fixed-wait: a second copy, or a late row, would land within this
        else await sleep(1000);
        return rowsOf(k).length;
    }
    /** Zotero's re-order as a plugin's section registration makes it (itemDetails.js notify). */
    function zoteroReorder() {
        const d = det();
        const ids = paneIDs();
        const rest = ids.filter(p => p !== "info" && p !== "abstract");
        d.initPaneOrder(["abstract", "info", ...rest]);
    }
    /** The user's Move Section Down, then Up (itemDetails.changePaneOrder). */
    async function userMove() {
        const d = det();
        const i = paneIDs().indexOf("info");
        await d.changePaneOrder("info", i + 1);
        await d.changePaneOrder("info", i);
    }
    async function restoreOrder() {
        try {
            const d = det();
            if (order0 && paneIDs().join() !== order0.join()) d.initPaneOrder(order0);
        } catch (er) {}
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        win = Zotero.getMainWindow(); ZT = win.Zotero_Tabs;
        assert.isTrue(wv._wvUnwireMainEntry(win, "section-order"), "fixture: Zotero's own re-order");
        M = Zotero.ItemPaneManager;
        if (!M || typeof M.registerInfoRow !== "function") wvT.absent("Zotero.ItemPaneManager.registerInfoRow");
        A = await wvT.createItem("book", { title: "WV-92 info rows A" });
        B = await wvT.createItem("book", { title: "WV-92 info rows B" });
        ZT.select(libTab().id);
        await win.ZoteroPane.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
        await win.ZoteroPane.itemsView.waitForLoad();
        key = M.registerInfoRow({
            rowID: "wv92row", pluginID: PID, label: { l10nID: "wv-test-92-label" },
            position: "start", editable: false, onGetData: ({ item }) => "WV92-" + item.id,
        });
        assert.ok(key, "fixture: the Info row is registered");
        await select(A);
        assert.equal(await rowsSettle(key, 1), 1, "fixture: the row is drawn once before any move");
        order0 = paneIDs();
        assert.include(order0, "info", "fixture: an Info section");
    });

    after(async function () {
        await restoreOrder();
        if (wv && win) wv._wvWireMainEntry(win, "section-order");
        try { if (key) M.unregisterInfoRow(key); } catch (er) {}
        try { if (key2) M.unregisterInfoRow(key2); } catch (er) {}
        try { if (A) await A.eraseTx(); } catch (er) {}
        try { if (B) await B.eraseTx(); } catch (er) {}
    });

    it("Zotero re-orders the panes (as a plugin's section registration does), then a selection: the row is there once, in its place", async function () {
        await select(A);
        await rowsSettle(key, 1);
        const place0 = placeOf(key);
        assert.isAtLeast(place0, 0, "fixture: the row's place before the move");
        try {
            zoteroReorder();
            assert.notEqual(paneIDs().join(), order0.join(), "fixture: the panes moved");
            await select(B);
            assert.equal(await rowsSettle(key, 1), 1, "the row after the move, on the next item (0: Zotero's mark kept across the redraw)");
            assert.equal(placeOf(key), place0, "the row keeps its place (position start)");
            const v = /** @type {any} */ (rowsOf(key)[0].querySelector(".custom-row-value"));
            assert.ok(await wvT.waitFor(() => String((v && v.value) || "") === "WV92-" + B.id || null, 3000, 50),
                "the row shows the selected item's value: " + String(v && v.value));
            await select(A);
            assert.equal(await rowsSettle(key, 1), 1, "and on the first item again");
        }
        finally { await restoreOrder(); }
    });

    it("the user's Move Section Down / Up, several times: the row stays, never doubled, in its place", async function () {
        // Another item first: the previous test's order restore was a move, drawn on no selection since.
        await select(B);
        await select(A);
        assert.equal(await rowsSettle(key, 1), 1, "the row before the moves");
        const place0 = placeOf(key);
        for (let n = 0; n < 3; n++) {
            await userMove();
            await select(n % 2 ? A : B);
            assert.equal(await rowsSettle(key, 1), 1, "one row after move " + (n + 1));
            assert.equal(placeOf(key), place0, "its place after move " + (n + 1));
        }
        // fixed-wait: a late duplicate would show within this
        await sleep(500);
        assert.equal(rowsOf(key).length, 1, "no duplicate after the moves");
        await restoreOrder();
    });

    it("a row unregistered before the move does not come back; the registered one stays", async function () {
        key2 = M.registerInfoRow({
            rowID: "wv92gone", pluginID: PID, label: { l10nID: "wv-test-92-gone" },
            position: "end", editable: false, onGetData: () => "WV92-GONE",
        });
        assert.ok(key2, "fixture: a second row is registered");
        await select(B);
        assert.equal(await rowsSettle(key2, 1), 1, "fixture: the second row is drawn");
        M.unregisterInfoRow(key2);
        const gone = key2;
        key2 = null;
        await select(A);
        assert.equal(await rowsSettle(gone, 0), 0, "fixture: the second row went with its unregistration");
        try {
            zoteroReorder();
            await select(B);
            assert.equal(await rowsSettle(key, 1), 1, "the registered row after the move");
            assert.equal(await rowsSettle(gone, 0), 0, "the unregistered row stays gone");
        }
        finally { await restoreOrder(); }
    });

    it("the layer sits on every open window's Info box class, the reader context pane's included (it is the main window's)", async function () {
        if (typeof wv._wvWireInfoRowsFix !== "function") wvT.absent("plugin._wvWireInfoRowsFix");
        const lib = wvT.lib();
        const wins = Array.from(Services.wm.getEnumerator(null)).filter(w => !w.closed && w.customElements && w.customElements.get("info-box"));
        assert.isAbove(wins.length, 0, "fixture: a window with an Info box class");
        const missing = wins.filter(w => !lib.wvWrapLayers(w.customElements.get("info-box").prototype, "destroy").some(l => l.layer === "infoRows"))
            .map(w => String(w.location && w.location.href));
        assert.deepEqual(missing, [], "windows whose info-box class has no infoRows layer");
    });

    it("wired again, the layer repairs a box that lost its row while it was off, without a move (an enable or update); a box with its row is left as it is", async function () {
        if (typeof wv._wvTeardownInfoRowsFix !== "function") wvT.absent("plugin._wvTeardownInfoRowsFix");
        if (typeof wv._wvWireInfoRowsFix !== "function") wvT.absent("plugin._wvWireInfoRowsFix");
        const wireAll = () => { for (const w of Array.from(Services.wm.getEnumerator(null))) { try { if (!w.closed) wv._wvWireInfoRowsFix(w); } catch (er) {} } };
        await select(B);
        await select(A);
        await rowsSettle(key, 1);
        wv._wvTeardownInfoRowsFix();
        let wired = false;
        try {
            // The give-back clears the mark once: one render sets Zotero's mark again first.
            await select(B);
            assert.equal(await rowsSettle(key, 1), 1, "fixture: the row drawn once more after the give-back");
            // Two moves without the layer (Zotero's bug), the order back as it was.
            zoteroReorder();
            await restoreOrder();
            await select(A);
            assert.equal(await rowsSettle(key, 0), 0, "fixture: without the layer the moves lost the row");
            const t0 = table();
            wireAll();
            wired = true;
            // On Zotero 10.0.10 Weavero's enable re-ordered no pane (measured 2026-12-17): the box drawn
            // during the off time is the one shown after it (a move rebuilds its table).
            assert.strictEqual(table(), t0, "fixture: the box not rebuilt since the wire");
            await select(B);
            assert.equal(await rowsSettle(key, 1), 1, "the wire repairs the box drawn now: the row is back at the next selection, with no move (0: Zotero's mark kept from the off time)");
            await select(A);
            assert.equal(await rowsSettle(key, 1), 1, "and on the other item");
            // A box that has its row: a wire again (each section registration wires) leaves it whole.
            wireAll();
            assert.equal(rowsOf(key).length, 1, "a wire leaves a drawn row in place");
            await select(B);
            assert.equal(await rowsSettle(key, 1), 1, "one row after a wire on a box that had it");
            const v = /** @type {any} */ (rowsOf(key)[0].querySelector(".custom-row-value"));
            assert.ok(await wvT.waitFor(() => String((v && v.value) || "") === "WV92-" + B.id || null, 3000, 50),
                "the row shows the selected item's value: " + String(v && v.value));
            // fixed-wait: a late duplicate would show within this
            await sleep(500);
            assert.equal(rowsOf(key).length, 1, "never doubled");
        }
        finally {
            if (!wired) wireAll();
            await restoreOrder();
        }
    });

    it("torn down, the row is lost after the move (tripwire: fails once Zotero fixes it -- retire WV-TEMP-INFOROWS)", async function () {
        if (typeof wv._wvTeardownInfoRowsFix !== "function") wvT.absent("plugin._wvTeardownInfoRowsFix");
        await select(B);
        await select(A);
        await rowsSettle(key, 1);
        wv._wvTeardownInfoRowsFix();
        try {
            // The give-back clears the mark of the boxes drawn then (a move landing after a
            // disable still redraws once): one render sets Zotero's mark again first.
            await select(B);
            assert.equal(await rowsSettle(key, 1), 1, "fixture: the row drawn once more after the give-back");
            zoteroReorder();
            await select(B);
            await select(A);
            assert.equal(await rowsSettle(key, 0), 0, "no row after the move without the fix (if one shows, Zotero resets its mark now: retire WV-TEMP-INFOROWS)");
        }
        finally {
            for (const w of Array.from(Services.wm.getEnumerator(null))) { try { if (!w.closed) wv._wvWireInfoRowsFix(w); } catch (er) {} }
            await restoreOrder();
            // The torn-down redraw kept Zotero's mark: a move with the fix back redraws the rows.
            // B, not A: A is the item shown, and selecting it again draws nothing.
            try { zoteroReorder(); await restoreOrder(); await select(B); } catch (er) {}
        }
        assert.equal(await rowsSettle(key, 1), 1, "the fix back, a move brings the row back");
    });
});
