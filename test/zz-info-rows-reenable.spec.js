/* global describe, it, before, after, assert, Zotero, wvT, ChromeUtils */
// Issue #92 (WV-TEMP-INFOROWS in src/modules/upstream-fixes.ts), the user's path: Weavero
// DISABLED and ENABLED again in one session (an update does the same: the old instance goes,
// the new one starts). test/info-rows-move.spec.js checks the layer through the plugin's own
// teardown and wire calls; here the add-on manager does it for real: the disable's give-back,
// a move while Weavero is off (Zotero's own bug: the row goes), then the enable -- Weavero
// registers its item-pane sections, which re-orders the panes -- and a move after it: a
// plugin's Info row is there each time. A zz- file: it disables the plugin, as
// zz-stale-instance-calls.spec.js does, so it runs after the specs that need it on.
describe("Weavero — #92: plugins' Info rows across a real disable and enable of Weavero", function () {
    this.timeout(180000);
    let win, ZT, M, addon = null, key = null, A = null, B = null, order0 = null;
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
    const paneIDs = () => det().getPanes().map(e => e.dataset.pane);
    /** The Info box class's layers on destroy(), as "layer@tag" -- read from the class itself
     *  (lib/wrap.ts's table), so it also answers while Weavero is off; plus "stub" when the
     *  slot still holds a function of Weavero's (`_wvTag`). */
    const layers = () => {
        const p = /** @type {any} */ (win.customElements.get("info-box")).prototype;
        const T = Object.prototype.hasOwnProperty.call(p, "_wvWraps") ? p._wvWraps : null;
        const e = T && T.destroy;
        const out = e && e.recs ? Array.from(e.recs).map(r => /** @type {any} */ (r).layer + "@" + /** @type {any} */ (r).tag) : [];
        let stub = false;
        try { stub = typeof p.destroy === "function" && typeof p.destroy._wvTag === "string"; } catch (er) {}
        if (stub) out.push("stub");
        return out;
    };
    /** What a failure message needs: layers, Zotero's mark and the rows' update id, rows, panes. */
    const diag = () => {
        const b = box();
        let upd = null;
        try { upd = M.customInfoRowData.updateID; } catch (er) {}
        return "layers=" + (layers().join("+") || "none") + " mark=" + JSON.stringify(b && b._lastUpdateCustomRows) + " updateID=" + JSON.stringify(upd)
            + " rows=" + rowsOf(key).length + " panes=" + paneIDs().slice(0, 4).join(",");
    };
    /** Select the item the Info box does NOT show (selecting the shown one draws nothing), and
     *  wait until the box shows it. Read from the box, never assumed.
     *  First wait out a refresh of the items list under way: Zotero's refreshAndMaintainSelection
     *  (itemTree.jsx) holds select events back, reads the selection, awaits the refresh and puts back
     *  what it read, so a selection made inside it is undone and the Info box stays on the old item.
     *  The enable starts one (an "itemtree" refresh notification -- a plugin's column registration
     *  sends one) and `_weaveroReady` can rise before it ends: measured 2026-12-17 in the suite's
     *  order, the refresh started 16 ms before "ready" and put the old item back 128-134 ms after a
     *  selection made at "ready", on Zotero 10 and 11 (alone, the refresh had ended first). */
    async function selectOther() {
        const iv = /** @type {any} */ (win.ZoteroPane).itemsView;
        await wvT.waitFor(() => !(iv && iv.selection && iv.selection.selectEventsSuppressed) || null, 10000, 20);
        const cur = box() && box().item;
        const it = cur && cur.id === A.id ? B : A;
        await win.ZoteroPane.selectItem(it.id);
        assert.ok(await wvT.waitFor(() => (box() && box().item && box().item.id === it.id) || null, 5000, 50),
            "fixture: the Info box shows the item selected (" + it.id + ", shown: " + (box() && box().item && box().item.id) + ")");
        // fixed-wait: the item pane renders the Info box after the selection settles
        await sleep(300);
    }
    async function rowsSettle(k, n, ms = 5000) {
        if (n > 0) await wvT.waitFor(() => rowsOf(k).length >= n || null, ms, 50);
        // fixed-wait: a late row would land within this
        else await sleep(1000);
        return rowsOf(k).length;
    }
    /** Zotero's re-order as a plugin's section registration makes it (itemDetails.js notify). */
    function zoteroReorder() {
        const ids = paneIDs();
        const rest = ids.filter(p => p !== "info" && p !== "abstract");
        det().initPaneOrder(["abstract", "info", ...rest]);
    }
    async function restoreOrder() {
        try { if (order0 && paneIDs().join() !== order0.join()) det().initPaneOrder(order0); } catch (er) {}
    }
    async function enableBack() {
        try {
            if (addon && !addon.isActive) {
                /** @type {any} */ (Zotero)._weaveroReady = false;
                await addon.enable();
                await wvT.waitFor(() => /** @type {any} */ (Zotero)._weaveroReady === true || null, 60000, 100);
            }
        } catch (er) {}
    }

    before(async function () {
        if (!wvT.plugin()) wvT.absent("plugin");
        win = Zotero.getMainWindow(); ZT = win.Zotero_Tabs;
        M = Zotero.ItemPaneManager;
        if (!M || typeof M.registerInfoRow !== "function") wvT.absent("Zotero.ItemPaneManager.registerInfoRow");
        const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
        addon = await AddonManager.getAddonByID("weavero@mjthoraval");
        if (!addon) wvT.absent("the Weavero add-on in AddonManager");
        A = await wvT.createItem("book", { title: "WV-92 re-enable A" });
        B = await wvT.createItem("book", { title: "WV-92 re-enable B" });
        ZT.select(libTab().id);
        await win.ZoteroPane.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
        await win.ZoteroPane.itemsView.waitForLoad();
        key = M.registerInfoRow({
            rowID: "wv92re", pluginID: PID, label: { l10nID: "wv-test-92-re" },
            position: "start", editable: false, onGetData: ({ item }) => "WV92RE-" + item.id,
        });
        assert.ok(key, "fixture: the Info row is registered");
        await selectOther();
        assert.equal(await rowsSettle(key, 1), 1, "fixture: the row is drawn before the disable");
        order0 = paneIDs();
    });

    after(async function () {
        await enableBack();
        await restoreOrder();
        try { if (key) M.unregisterInfoRow(key); } catch (er) {}
        try { await wvT.erase(A, B); } catch (er) {}
    });

    it("disabled, a move loses the row (Zotero's bug); enabled again, the row is back, and a move after it keeps it", async function () {
        // Not asserted: on a Weavero without the fix there is no layer, and the test must fail
        // at a row (the disable's own re-order loses it), not at a fixture.
        const tag0 = layers();
        const trace = ["layers before the disable: " + (tag0.join() || "none")];
        try {
            await addon.disable();
            await wvT.waitFor(() => !(/** @type {any} */ (Zotero).Weavero) || null, 10000, 100);
            assert.notOk(/** @type {any} */ (Zotero).Weavero, "fixture: Weavero is off");
            assert.deepEqual(layers(), [], "the disable leaves no layer on the Info box class");
            await selectOther();
            assert.equal(await rowsSettle(key, 1), 1, "after the disable, the row is still drawn (the give-back's reset)");
            zoteroReorder();
            await selectOther();
            // Zotero's own bug while Weavero is off (info-rows-move.spec.js's tripwire asserts it):
            // recorded, not asserted, so that a Zotero fix does not turn this test red.
            trace.push("rows after a move while off: " + await rowsSettle(key, 0));
            await restoreOrder();
            /** @type {any} */ (Zotero)._weaveroReady = false;
            await addon.enable();
            assert.ok(await wvT.waitFor(() => /** @type {any} */ (Zotero)._weaveroReady === true || null, 60000, 100), "fixture: Weavero is ready again");
            await selectOther();
            // The enable's section registration re-orders the panes on Zotero's own schedule.
            assert.equal(await rowsSettle(key, 1, 10000), 1, "after the enable, the row is back (" + trace.join("; ") + "; " + diag() + ")");
            const box1 = box(), before = diag();
            zoteroReorder();
            const moved = diag() + " same box=" + (box() === box1);
            await selectOther();
            assert.equal(await rowsSettle(key, 1), 1, "after a move with Weavero enabled again, the row is there [before: " + before + "] [after the move: " + moved + "] [after the selection: " + diag() + "]");
            // After the row checks: on a Weavero without the fix the test fails at a row first.
            const tag1 = layers();
            assert.lengthOf(tag1.filter(l => l.startsWith("infoRows@")), 1, "the enable puts the layer back: " + tag1.join());
            assert.notDeepEqual(tag1, tag0, "the layer is the new instance's");
            await restoreOrder();
            await selectOther();
            assert.equal(await rowsSettle(key, 1), 1, "and after the move back");
            assert.equal(rowsOf(key).length, 1, "never doubled");
        }
        finally {
            await enableBack();
            await restoreOrder();
        }
    });
});
