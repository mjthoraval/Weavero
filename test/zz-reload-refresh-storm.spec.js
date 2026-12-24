/* global describe, it, before, after, assert, Zotero, ChromeUtils, wvT */

// A plugin reload refreshes every items list once, not once per Weavero column (MJT on 1.3.0-citetab.11,
// 2026-12-07: "The loading time of Weavero is very slow", "the button appear one by one").
//
// Zotero's plugin API sends one notification per call: each `ItemTreeManager.registerColumn` /
// `unregisterColumn` triggers `refresh` / `itemtree` (pluginAPIBase.mjs register / unregister -> _refresh), and
// each one makes EVERY items tree reset its columns and refresh its rows (itemTree.jsx notify: _resetColumns +
// refreshAndMaintainSelection, through the view's serial queue). The item pane's sections do the same with
// `refresh` / `itempane` (every item pane re-renders). Weavero took its eight columns off one by one at shutdown
// and put them back one by one at startup: on MJT's Zotero (42,538 items, two library views) a reload ran 16
// `itemtree` refreshes x 2 views = 32 full refreshes of the library, 0.6-3 s of frozen main thread each, ~60 s
// in all (probes of 2026-12-07, D:/tmp/wv-reload-probe-2026-12-07.json: every refresh logged is one of them).
// Since loadfx.1 the registrations and removals of init and destroy go through `wvPluginApiBatch`
// (lib/plugin-api-batch.ts): one notification per manager.
//
// The check: a notifier observer of the spec's own (it outlives the plugin's instances) counts the `refresh`
// notifications of types `itemtree` and `itempane` from the reload's start until the plugin is ready again and
// its late passes have run. At most 2 of each: one at the shutdown, one at the startup.
// FAILS on 1.3.0-citetab.12 (one per column and per section, both ways).
// RUNS LATE (zz-): the reload re-initializes the plugin for every spec after it.

describe("Weavero — a plugin reload refreshes the items lists once, not once per column", function () {
    this.timeout(180000);
    let addon = null;

    before(async function () {
        if (!wvT.plugin()) wvT.absent("plugin");
        const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
        addon = await AddonManager.getAddonByID("weavero@mjthoraval");
        if (!addon) wvT.absent("the Weavero add-on in AddonManager");
    });

    after(async function () {
        // Leave the plugin ready for the specs after this one, whatever the test did.
        await wvT.waitFor(() => /** @type {any} */ (Zotero)._weaveroReady === true, 60000, 50);
    });

    // The helper itself (lib/plugin-api-batch.ts), on throwaway columns of the plugin's id: one notification per
    // batch, and Zotero's `_refresh` given back -- also when the batch's function throws (master, 2026-12-07).
    describe("wvPluginApiBatch", function () {
        const PID = "weavero@mjthoraval";
        const cm = () => /** @type {any} */ (Zotero).ItemTreeManager._columnManager;
        // The counter runs behind a slow observer (priority 1: Zotero's notifier calls observers in priority order
        // and awaits each, notifier.js trigger), as it does behind a long items-tree refresh after a heavy run of
        // specs: the merge rehearsal of 2026-12-08 saw "received 0" on Zotero 10 at a fixed 300 ms, green alone.
        const counter = () => {
            const c = { n: 0, stop: () => {} };
            const slowID = Zotero.Notifier.registerObserver({ notify: async () => { await wvT.sleep(1000); } }, ["itemtree"], "wv-test-batch-slow", 1);   // fixed-wait: the slow observer ahead of the counter
            const id = Zotero.Notifier.registerObserver({ notify(ev, type) { if (ev === "refresh" && type === "itemtree") c.n++; } }, ["itemtree"], "wv-test-batch");
            c.stop = () => { try { Zotero.Notifier.unregisterObserver(id); } catch (e) {} try { Zotero.Notifier.unregisterObserver(slowID); } catch (e) {} };
            return c;
        };
        const col = (k) => ({ dataKey: "wvBatchTest" + k, label: "wv batch test " + k, pluginID: PID, dataProvider: () => "" });
        // Waits until the observer has seen `n` notifications (bounded; wvT.waitFor adds the machine's lag), then
        // lets a duplicate arrive: the exact-count assertions after it stay as strict. Zotero's notifier calls its
        // observers one after another with an await between them and holds a notification while a DB transaction
        // is open, so after a heavier run of specs the first one came later than a fixed 300 ms (merge rehearsal
        // 2026-12-08, Zotero 10: "received 0" in both tests, green alone).
        const settle = async (c, n) => {
            await wvT.waitFor(() => c.n >= n, 10000, 50);
            await wvT.sleep(300);   // fixed-wait: a second notification, if any, follows the first within it
        };
        let lib;

        before(function () {
            lib = wvT.lib();
            if (!lib || typeof lib.wvPluginApiBatch !== "function") wvT.absent("lib.wvPluginApiBatch");
            assert.isAbove(lib.wvPluginApiBatchManagers(), 0, "fixture: this Zotero has the plugin-API managers the batch holds");
        });

        it("several registrations and removals in one batch: one itemtree notification each way; _refresh given back", async function () {
            const c = counter();
            let keys = [];
            try {
                lib.wvPluginApiBatch(() => { keys = ["A", "B", "C"].map(k => Zotero.ItemTreeManager.registerColumn(col(k))); });
                assert.isFalse(Object.prototype.hasOwnProperty.call(cm(), "_refresh"), "_refresh is Zotero's again after the batch");
                await settle(c, 1);
                assert.equal(c.n, 1, "one notification for three registrations");
                lib.wvPluginApiBatch(() => { for (const k of keys) Zotero.ItemTreeManager.unregisterColumn(k); });
                keys = [];
                await settle(c, 2);
                assert.equal(c.n, 2, "one notification for three removals");
            }
            finally {
                for (const k of keys) { try { Zotero.ItemTreeManager.unregisterColumn(k); } catch (e) {} }
                c.stop();
            }
        });

        it("an exception inside the batch: _refresh given back, the notification still sent, the next call notifies alone", async function () {
            const c = counter();
            let key = null;
            try {
                let threw = false;
                try { lib.wvPluginApiBatch(() => { key = Zotero.ItemTreeManager.registerColumn(col("X")); throw new Error("wv batch test"); }); }
                catch (e) { threw = String(e && /** @type {any} */ (e).message) === "wv batch test"; }
                assert.isTrue(threw, "the exception reaches the caller");
                assert.isFalse(Object.prototype.hasOwnProperty.call(cm(), "_refresh"), "_refresh is Zotero's again");
                await settle(c, 1);
                assert.equal(c.n, 1, "the registration made before the exception was announced");
                Zotero.ItemTreeManager.unregisterColumn(key);
                key = null;
                await settle(c, 2);
                assert.equal(c.n, 2, "outside a batch Zotero notifies by itself again");
            }
            finally {
                if (key) { try { Zotero.ItemTreeManager.unregisterColumn(key); } catch (e) {} }
                c.stop();
            }
        });
    });

    it("one reload: at most one itemtree and one itempane refresh each way (shutdown, startup)", async function () {
        const p0 = wvT.plugin();
        // The fixture: Weavero has columns registered, else the test proves nothing.
        const keys0 = (p0 && p0._weaveroColumnKeys) || [];
        assert.isAbove(keys0.length, 1, "fixture: Weavero has several items-list columns registered (" + keys0.join(", ") + ")");
        const counts = { itemtree: 0, itempane: 0 };
        const at = { itemtree: [], itempane: [] };
        let t0 = Date.now();
        const obsID = Zotero.Notifier.registerObserver({
            notify(event, type) {
                if (event !== "refresh" || !(type in counts)) return;
                counts[type]++;
                at[type].push(Date.now() - t0);
            },
        }, ["itemtree", "itempane"], "wv-test-reload-storm");
        let tReady = null;
        try {
            t0 = Date.now();
            /** @type {any} */ (Zotero)._weaveroReady = false;
            await addon.reload();
            for (let k = 0; k < 1200 && /** @type {any} */ (Zotero)._weaveroReady !== true; k++) await wvT.sleep(50);   // fixed-wait: polls readiness, bounded at 60 s
            tReady = Date.now() - t0;
            // The plugin API's notification leaves after a microtask; the late passes after readiness (feeds,
            // cited by, people) register within a few seconds when they do.
            await wvT.sleep(3000);   // fixed-wait: the late registrations after readiness
        }
        finally {
            try { Zotero.Notifier.unregisterObserver(obsID); } catch (e) {}
        }
        assert.strictEqual(/** @type {any} */ (Zotero)._weaveroReady, true, "the plugin is back");
        const p1 = wvT.plugin();
        const keys1 = (p1 && p1._weaveroColumnKeys) || [];
        assert.sameMembers(keys1, keys0, "the same columns registered after the reload");
        Zotero.debug("[wv-test] reload refresh storm: ready " + tReady + " ms; itemtree " + counts.itemtree + " at " + at.itemtree.join(",")
            + "; itempane " + counts.itempane + " at " + at.itempane.join(","));
        assert.isAtMost(counts.itemtree, 2, "itemtree refreshes during one reload (each refreshes every items list): " + counts.itemtree + " at " + at.itemtree.join(", ") + " ms");
        assert.isAtMost(counts.itempane, 2, "itempane refreshes during one reload: " + counts.itempane + " at " + at.itempane.join(", ") + " ms");
    });

    // Alignment study 2026-12-23, cleanup 1: the columns' removal at the turn-off followed the user's picks with new
    // listeners on the main window, from a Weavero already off (lib/select-keep.ts); one under way was not stopped.
    it("Weavero's end leaves none of its mouse and key listeners on the window, though a refresh runs", async function () {
        const p0 = wvT.plugin(), lib = wvT.lib(), win = /** @type {any} */ (Zotero.getMainWindow());
        assert.isOk(win.ZoteroPane.itemsView && win.ZoteroPane.itemsView.tree, "fixture: a list drawn");
        const v = win.ZoteroPane.itemsView, refresh = v.refresh;
        const add = win.addEventListener, rem = win.removeEventListener, known = ["mouseup", "contextmenu", "keydown"];
        const on = [], late = [];
        let ending = false, before = -1, left = -1, key;
        /** @this {any} */
        win.addEventListener = function (t, f) { if (known.includes(t)) { on.push([t, f]); if (ending) late.push(t); } return add.apply(this, arguments); };
        /** @this {any} */
        win.removeEventListener = function (t, f) { const i = on.findIndex((x) => x[0] === t && x[1] === f); if (i >= 0) on.splice(i, 1); return rem.apply(this, arguments); };
        /** @this {any} */
        v.refresh = async function () { await wvT.sleep(1500); return refresh.apply(this, arguments); };   // fixed-wait: a large library's refresh, still running at the end
        const destroy = p0.destroy;
        /** @this {any} */
        p0.destroy = function () {
            before = on.length; ending = true;
            try { return destroy.apply(this, arguments); }
            finally { ending = false; left = on.length; }
        };
        try {
            // During a transaction Zotero queues the refresh, and nothing is followed (notifier.js trigger).
            assert.isOk(await wvT.waitFor(() => !Zotero.DB.inTransaction(), 20000, 10), "fixture: no transaction open");
            lib.wvPluginApiBatch(() => { key = Zotero.ItemTreeManager.registerColumn({ dataKey: "wvKeepEnd", label: "wv keep end", pluginID: "weavero@mjthoraval", dataProvider: () => "" }); });
            /** @type {any} */ (Zotero)._weaveroReady = false;
            await addon.reload();
            assert.isOk(await wvT.waitFor(() => /** @type {any} */ (Zotero)._weaveroReady === true, 60000, 50), "the plugin is back");
        }
        finally {
            v.refresh = refresh;
            delete win.addEventListener; delete win.removeEventListener;
            delete p0.destroy;
            if (key) { try { Zotero.ItemTreeManager.unregisterColumn(key); } catch (e) {} }
        }
        assert.isAtLeast(before, 3, "fixture: a refresh was being followed when the end came");
        assert.deepEqual(late, [], "listeners added by the end itself");
        assert.equal(left, 0, "listeners left by the end");
        await wvT.sleep(3000);   // fixed-wait: the late registrations after readiness
    });
});
