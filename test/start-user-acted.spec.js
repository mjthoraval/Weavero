/* global describe, it, before, after, beforeEach, afterEach, assert, Zotero, wvT */

// The start's last repair comes 3 to 35 s after the windows on Zotero 10 (tabs.ts _wvReconcileManagedWindows). It put the
// saved tab back over the one the person had chosen meanwhile, and opened again a tab they had closed (review of
// 2026-12-27). Driven on stand-in windows with a saved file of their own; the presses in a real window.
describe("Weavero — the end of the start leaves what the person did", function () {
    this.timeout(60000);
    const Z = /** @type {any} */ (Zotero);
    const FIELDS = ["_wvBootWindowStoreDoc", "_wvManagedReconciled", "_wvBootUserActed", "_wvIsAnchorWindow", "_wvTabGroupStabilize", "_applyTabGroups", "_wvDeferSelect", "_wvStartupReason", "_wvAnchorReconciled", "_wvBootSelGuardOn"];
    let wv, a, b, kept, mains, deferred;

    before(async () => {
        wv = wvT.plugin();
        for (const m of ["_wvReconcileManagedWindows", "_wvBootSelectionGuardStart", "_wvReaddDroppedTabs"]) wvT.method(m);
        a = await wvT.createTestPDFItem("wv-acted-a");
        b = await wvT.createTestPDFItem("wv-acted-b");
    });
    after(async () => { for (const it of [a, b]) { if (it) await wvT.erase(it); } });
    beforeEach(() => {
        kept = FIELDS.map((k) => [k, Object.prototype.hasOwnProperty.call(wv, k), wv[k]]);
        mains = Object.getOwnPropertyDescriptor(Z, "getMainWindows");
        deferred = [];
    });
    afterEach(() => {
        for (const [k, had, v] of kept) { if (had) wv[k] = v; else delete wv[k]; }
        if (mains) Object.defineProperty(Z, "getMainWindows", mains); else delete Z.getMainWindows;
    });

    const lib = (selected) => ({ id: "zotero-pane", type: "library", data: {}, selected: !!selected });
    const doc = (it, selected) => ({ type: "reader", title: "T", data: { itemID: it.id }, selected: !!selected });
    /** A stand-in window holding `tabs`, tab `at` selected. */
    function windowOf(tabs, at, more) {
        const _tabs = tabs.map((t, i) => ({ id: t.id || "t" + i, type: t.type, data: t.data }));
        const T = { _tabs, selectedID: _tabs[at].id, select(id) { T.selectedID = id; },
            add(o) { const t = { id: "new" + _tabs.length, type: o.type, data: o.data }; _tabs.splice(o.index, 0, t); return t; } };
        return Object.assign({ Zotero_Tabs: T }, more);
    }
    const docs = (w) => w.Zotero_Tabs._tabs.map((t) => t.data.itemID).filter(Boolean);
    async function lastRepair(wins, windows) {
        Z.getMainWindows = () => wins;
        Object.assign(wv, { _wvBootWindowStoreDoc: { windows }, _wvManagedReconciled: false, _wvBootUserActed: false, _wvIsAnchorWindow: (w) => !!w.anchor,
            _wvTabGroupStabilize: () => {}, _applyTabGroups: () => {}, _wvDeferSelect: (_w, id, at) => { deferred.push([id, at]); } });
        await wv._wvReconcileManagedWindows();
    }
    const KINDS = /** @type {Array<[string, object, object]>} */ ([["the main window", { anchor: true }, { kind: "main-anchor" }], ["a further window", { _wvManagedWindow: true, _wvWindowId: "wv-t2" }, { kind: "main-dev", wvWinId: "wv-t2" }]]);

    for (const [name, mark, entry] of KINDS) {
        it(name + ": the tab chosen since stays, and a tab closed since stays closed", async () => {
            // Both documents were there at the last press; b was closed by it, and a chosen.
            const w = windowOf([lib(), doc(a)], 1, { ...mark, _wvUserActed: new Map([[a.id, 1], [b.id, 1]]) });
            await lastRepair([w], [{ ...entry, tabs: [lib(true), doc(a), doc(b)] }]);
            assert.deepEqual(docs(w), [a.id]);
            assert.strictEqual(w.Zotero_Tabs.selectedID, "t1");
            assert.deepEqual(deferred, []);
            assert.notProperty(w, "_wvUserActed", "the start is over");
        });

        it(name + ": a tab that had not come back yet at the press does", async () => {
            const w = windowOf([lib(), doc(a)], 1, { ...mark, _wvUserActed: new Map([[a.id, 1]]) });
            await lastRepair([w], [{ ...entry, tabs: [lib(true), doc(a), doc(b)] }]);
            assert.deepEqual(docs(w), [a.id, b.id]);
            assert.strictEqual(w.Zotero_Tabs.selectedID, "t1");
        });

        it(name + ": nothing done in it: the saved tabs and the saved choice", async () => {
            const w = windowOf([lib(), doc(a)], 1, mark);
            await lastRepair([w], [{ ...entry, tabs: [lib(true), doc(a), doc(b)] }]);
            assert.deepEqual(docs(w), [a.id, b.id]);
            assert.strictEqual(w.Zotero_Tabs.selectedID, "zotero-pane");
        });
    }

    it("a document open twice: the copy that was selected, in the last repair and at a quit before the window is looked at", async () => {
        const w = windowOf([lib(), doc(a), doc(b), doc(a)], 0, { _wvManagedWindow: true, _wvWindowId: "wv-t2" });
        await lastRepair([w], [{ kind: "main-dev", wvWinId: "wv-t2", tabs: [lib(), doc(a), doc(b), doc(a, true)] }]);
        assert.deepEqual(deferred, [[a.id, 3]]);
        const chosen = (at, tabs) => wv._wvApplyDeferredSelectionToState({ _wvDeferredSelectItemID: a.id, _wvDeferredSelectIndex: at }, tabs).findIndex((t) => t.selected);
        assert.strictEqual(chosen(3, [lib(true), doc(a), doc(b), doc(a)]), 3);
        assert.strictEqual(chosen(2, [lib(true), doc(a), doc(b), doc(a)]), 1, "another document is there now");
        assert.strictEqual(chosen(null, [lib(true), doc(a), doc(b), doc(a)]), 1);
    });

    it("a press in one window is not one in the other", async () => {
        const w1 = windowOf([lib(), doc(a)], 1, { anchor: true, _wvUserActed: new Map([[a.id, 1]]) });
        const w2 = windowOf([lib(), doc(b)], 1, { _wvManagedWindow: true, _wvWindowId: "wv-t2" });
        await lastRepair([w1, w2], [{ kind: "main-anchor", tabs: [lib(true), doc(a)] }, { kind: "main-dev", wvWinId: "wv-t2", tabs: [lib(true), doc(b)] }]);
        assert.deepEqual([w1.Zotero_Tabs.selectedID, w2.Zotero_Tabs.selectedID], ["t1", "zotero-pane"]);
    });

    it("a press after the selection guard has ended is noted too, with the documents open just before", async () => {
        const win = Zotero.getMainWindow(), T = win.Zotero_Tabs;
        Object.assign(wv, { _wvStartupReason: 1, _wvBootWindowStoreDoc: { windows: [] }, _wvBootUserActed: false, _wvAnchorReconciled: false, _wvBootSelGuardOn: false });
        let id = null;
        try {
            wv._wvBootSelectionGuardStart();
            wv._wvAnchorReconciled = true;
            assert.isOk(await wvT.waitFor(() => wv._wvBootSelGuardOn === false, 5000), "the guard has ended");
            id = T.add({ type: "reader-unloaded", title: "wv-acted", data: { itemID: a.id }, select: false }).id;
            win.dispatchEvent(new win.MouseEvent("mousedown", { bubbles: true }));
            assert.isTrue(wv._wvBootUserActed);
            assert.strictEqual(win._wvUserActed.get(a.id), 1);
        }
        finally {
            if (id) T.close(id);
            Object.assign(wv, { _wvManagedReconciled: false, _wvBootWindowStoreDoc: { windows: [] } });
            await wv._wvReconcileManagedWindows();
        }
        assert.isUndefined(win._wvUserActed);
        win.dispatchEvent(new win.MouseEvent("mousedown", { bubbles: true }));
        assert.isUndefined(win._wvUserActed, "no longer listened for");
    });
});
