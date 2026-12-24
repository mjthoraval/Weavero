/* global describe, it, before, after, assert, Zotero, ChromeUtils, wvT */

// The selected tab after an update, a reload or an enable of the plugin (tabreload141, 2026-12-23). At Zotero's START, on
// Zotero 9 and 10, Weavero puts the tab selected at the last quit back every 250 ms until its repair of the session has run
// (tabs.ts _wvBootSelectionGuardStart). That repair runs at Zotero's start only, the guard ran at an update too: for 15 s any
// tab selected by code went back to the one windows.json named -- the Researchers tab to the library, when the file read was
// older than its selection ("an install of another version" of zz-people-tab-reload.spec.js, red now and then). Zotero 11 puts
// its own tabs back: no guard there, and the first two cases held before the repair too. Runs late (zz-): it reloads the plugin.
describe("Weavero — the selected tab after an update of the plugin", function () {
    this.timeout(180000);
    const isPp = (t) => /^wvpeople(-|$)/.test(String((t && t.type) || ""));
    let main, Z, pdf, addon;
    const nameOf = (id) => { const t = Z._tabs.find((x) => x.id === id); return t ? t.type.replace(/-(unloaded|loading)$/, "") : String(id); };

    before(async function () {
        if (!wvT.plugin()._wvPeopleOn()) wvT.absent("enablePeople on by default");
        main = Zotero.getMainWindow();
        Z = main.Zotero_Tabs;
        const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
        addon = await AddonManager.getAddonByID("weavero@mjthoraval");
        if (!addon) wvT.absent("the Weavero add-on in AddonManager");
        pdf = await wvT.createTestPDFItem("wv-update-selection");
        await Zotero.Reader.open(pdf.id);
        assert.isOk(await wvT.waitFor(() => Z._tabs.some((t) => t.data && t.data.itemID === pdf.id), 10000, 50), "fixture: a PDF's tab");
    });

    after(async function () {
        const wv = wvT.plugin();
        for (const w of Zotero.getMainWindows()) wv._wvPeopleTabClose(w);
        const ids = Z._tabs.filter((x) => x.data && x.data.itemID === pdf.id).map((x) => x.id);
        if (ids.length) Z.close(ids);
        wv._wvPeopleTabsPersist(true);
        await wvT.erase(pdf);
    });

    async function reload() {
        const old = wvT.plugin();
        /** @type {any} */ (Zotero)._weaveroReady = false;
        await addon.reload();
        assert.isOk(await wvT.waitFor(() => (/** @type {any} */ (Zotero)._weaveroReady === true && wvT.plugin() !== old ? true : null), 60000, 50), "the new instance ready");
        const lp = wvT.plugin();
        assert.notStrictEqual(lp._wvStartupReason, 1, "fixture: not Zotero's start");
        // windows.json read (nothing reads it on Zotero 11).
        await lp._wvWTLoadRestoreMap();
        return lp;
    }
    /** The selection does not leave `id` for 1.2 s: the guard came back every 250 ms. */
    async function stays(id, what) {
        const until = wvT.budget(1200), seen = [];
        while (!until.over()) {
            if (Z.selectedID !== id) { seen.push(nameOf(Z.selectedID)); break; }
            await wvT.sleep(20);   // fixed-wait: watches that nothing changes
        }
        assert.deepEqual(seen, [], what);
    }

    it("a tab opened by code just after stays (a paper opened from another window)", async function () {
        Z.select("zotero-pane");
        await wvT.waitFor(() => Z.selectedID === "zotero-pane", 5000, 20);
        await reload();
        const t = Z._tabs.find((x) => x.data && x.data.itemID === pdf.id);
        assert.isOk(t, "the PDF's tab is still there");
        Z.select(t.id);
        await wvT.waitFor(() => Z.selectedID === t.id, 5000, 5);
        await stays(t.id, "not put back to the library, selected before the update");
    });

    it("the Researchers tab, selected before: selected after, whatever an older windows.json says", async function () {
        const wv = wvT.plugin();
        // The new instance can read windows.json before the old one's last write of it is done. Here that write never comes.
        Z.select("zotero-pane");
        wv._wvWindowStoreSaveSync();
        await wv._wvWindowStoreWriteChain;
        wv._wvWindowStoreFrozen = true;
        assert.isOk(wv._wvPeopleTabOpen(main, { index: 1, select: true }), "fixture: the tab");
        assert.isTrue(isPp(Z._tabs.find((x) => x.id === Z.selectedID)), "fixture: selected");
        await reload();
        const t = await wvT.waitFor(() => { const x = Z._tabs.find(isPp); return x && Z.selectedID === x.id ? x : null; }, 10000, 5);
        assert.isOk(t, "the tab back, selected; now: " + nameOf(Z.selectedID));
        await stays(t.id, "it stays the selected tab");
    });

    it("at Zotero's own start the saved selection is put back, as before", function () {
        const wv = wvT.plugin();
        const keep = [wv._wvStartupReason, wv._wvBootWindowStoreDoc, wv._wvBootUserActed];
        const t = Z._tabs.find((x) => x.data && x.data.itemID === pdf.id);
        try {
            wv._wvBootUserActed = false;
            wv._wvBootWindowStoreDoc = { windows: [{ kind: "main-anchor", tabs: Z.getState().map((s) => ({ ...s, selected: !!(s.data && s.data.itemID === pdf.id) })) }] };
            Z.select("zotero-pane");
            wv._wvStartupReason = 5;
            wv._wvEnforceAnchorSelectionFromStore("test");
            const atUpdate = Z.selectedID;
            wv._wvStartupReason = 1;
            wv._wvEnforceAnchorSelectionFromStore("test");
            assert.deepEqual([nameOf(atUpdate), Z.selectedID], ["library", t.id], "[at an update, at Zotero's start]");
        } finally { [wv._wvStartupReason, wv._wvBootWindowStoreDoc, wv._wvBootUserActed] = keep; }
    });
});
