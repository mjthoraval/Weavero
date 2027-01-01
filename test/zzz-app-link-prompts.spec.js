/* global describe, it, before, after, beforeEach, assert, Zotero, Services, Components, ChromeUtils, wvT */

// App links' "skip the confirmation" sets network.protocol-handler.warn-external.<scheme> to false for the schemes
// Weavero opens (url.ts _applyAppLinkConfirmPref). Every start with the skip off and every stop, a quit included, then
// cleared EVERY false found there, the user's own too: their "do not ask" lasted until the next start (rolling review
// 2026-12-27, M2). Now Weavero lists the schemes it set (weavero.appLinkPromptsSkipped) and clears only those.
// Named zzz-: it turns Weavero off and on.
describe("Weavero — app-link prompts: a user's own \"do not ask\" stays", function () {
    this.timeout(180000);
    const Z = /** @type {any} */ (Zotero), LIST = "weavero.appLinkPromptsSkipped";
    const pref = (scheme) => "network.protocol-handler.warn-external." + scheme;
    // The user's own, and one that Weavero sets.
    const OWN = pref("zoommtg"), OURS = pref("slack");
    const KEYS = ["weavero.enableAppLinks", "weavero.enableAppLinksSkipConfirm", "weavero.enableZoomScheme", "weavero.enableSlackScheme"];
    const off = (p) => Services.prefs.prefHasUserValue(p) && Services.prefs.getBoolPref(p, true) === false;
    const listed = () => String(Zotero.Prefs.get(LIST) || "").split(",").filter(Boolean);
    let addon, saved, listAtStart;

    /** The skip on or off, the two schemes on. The observer's own late run finds nothing left to do. */
    const settings = (skip) => {
        for (const k of KEYS) Zotero.Prefs.set(k, k === "weavero.enableAppLinksSkipConfirm" ? skip : true);
        wvT.plugin()._applyAppLinkConfirmPref();
    };
    const clearPrompts = () => { for (const p of [OWN, OURS]) if (Services.prefs.prefHasUserValue(p)) Services.prefs.clearUserPref(p); };

    async function stop() {
        await addon.disable();
        assert.isOk(await wvT.waitFor(() => !Z.Weavero || null, 15000), "Weavero is off");
        await wvT.sleep(2500);   // fixed-wait: the disable's deferred part comes 1.5 s after it (tabs.ts _wvDisableCloseExtraWindows)
        await wvT.waitFor(() => !Z._wvStoreChains || null, 15000);
    }
    async function start() {
        Z._weaveroReady = false;
        await addon.enable();
        assert.isOk(await wvT.waitFor(() => (Z._weaveroReady === true && wvT.plugin()) || null, 60000), "Weavero is on");
    }

    before(async function () {
        const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
        addon = await AddonManager.getAddonByID("weavero@mjthoraval");
        if (!addon || !wvT.plugin()) wvT.absent("Weavero as an installed plugin");
        saved = KEYS.map((k) => Zotero.Prefs.get(k));
        listAtStart = Zotero.Prefs.get("weavero.appLinkHandlersSkipped");
        // The profile may have the skip on (the run of the last case): what it set goes first.
        settings(false);
        clearPrompts();
        for (const p of [OWN, OURS]) assert.isTrue(Services.prefs.getBoolPref(p, true), p + ": Zotero asks unless told otherwise");
    });

    // Nothing of Weavero's is set, and its list is kept (a profile that has run this version).
    beforeEach(async () => {
        if (!wvT.plugin()) await start();
        settings(false);
        clearPrompts();
        Zotero.Prefs.set(LIST, "");
    });

    after(async () => {
        if (!saved) return;
        if (!wvT.plugin()) await start();
        clearPrompts();
        Zotero.Prefs.set(LIST, "");
        KEYS.forEach((k, i) => Zotero.Prefs.set(k, saved[i]));
        wvT.plugin()._applyAppLinkConfirmPref();
    });

    it("the skip off: the user's own stays", () => {
        Services.prefs.setBoolPref(OWN, false);
        wvT.plugin()._applyAppLinkConfirmPref();
        assert.isTrue(off(OWN), "the user's own \"do not ask\"");
    });

    it("the skip on, then off: Weavero's is taken back, the user's own stays", () => {
        Services.prefs.setBoolPref(OWN, false);
        settings(true);
        assert.isTrue(off(OURS), "the skip works");
        assert.include(listed(), "slack", "Weavero's is listed");
        assert.notInclude(listed(), "zoommtg", "the user's own is not");
        settings(false);
        assert.isFalse(Services.prefs.prefHasUserValue(OURS), "Weavero's is taken back");
        assert.isTrue(off(OWN), "the user's own stays");
        assert.deepEqual(listed(), [], "nothing left listed");
        settings(true);
        assert.include(listed(), "slack", "listed again");
    });

    it("Weavero stopped and started: Weavero's is taken back and set again, the user's own stays", async () => {
        Services.prefs.setBoolPref(OWN, false);
        settings(true);
        assert.isTrue(off(OURS), "the skip works");
        await stop();
        // Read while it is off, judged once it is on again: the next cases need it.
        const stopped = { ours: Services.prefs.prefHasUserValue(OURS), own: off(OWN) };
        await start();
        assert.isFalse(stopped.ours, "stopped: Weavero's is taken back");
        assert.isTrue(stopped.own, "stopped: the user's own stays");
        assert.isTrue(off(OURS), "started: the skip works again");
        assert.isTrue(off(OWN), "started: the user's own stays");
        assert.notInclude(listed(), "zoommtg", "and is still not Weavero's");
    });

    // An earlier version that did not stop properly (a crash) leaves its own false, in no list.
    it("the first start with a list: what the skip still asks for is Weavero's, the rest is the user's", () => {
        Services.prefs.setBoolPref(OWN, false);
        Zotero.Prefs.clear(LIST);
        wvT.plugin()._applyAppLinkConfirmPref();
        assert.isTrue(off(OWN), "the skip off: left as the user's");
        assert.strictEqual(Zotero.Prefs.get(LIST), "", "the list is kept from now on, empty");
        Services.prefs.setBoolPref(OURS, false);
        for (const k of KEYS) Zotero.Prefs.set(k, true);
        Zotero.Prefs.clear(LIST);
        wvT.plugin()._applyAppLinkConfirmPref();
        assert.includeMembers(listed(), ["slack", "zoommtg"], "the skip on: counted as Weavero's");
        settings(false);
        assert.isFalse(Services.prefs.prefHasUserValue(OURS), "and taken back with the skip");
    });

    it("a file link always asks: an old \"do not ask\" goes at the first start with a list, a later one is the user's", () => {
        const FILE = pref("file"), had = off(FILE), D = Services.prefs.getDefaultBranch("");
        if (had) Services.prefs.clearUserPref(FILE);
        // Linux ships it false, and a user's false is then no value of its own: true for this case.
        const shipped = Services.prefs.getBoolPref(FILE, true);
        if (!shipped) D.setBoolPref(FILE, true);
        try {
            Services.prefs.setBoolPref(FILE, false);
            assert.isTrue(off(FILE), "fixture: a false of its own");
            Zotero.Prefs.clear(LIST);
            wvT.plugin()._applyAppLinkConfirmPref();
            assert.isFalse(Services.prefs.prefHasUserValue(FILE), "no list yet: cleared");
            Services.prefs.setBoolPref(FILE, false);
            wvT.plugin()._applyAppLinkConfirmPref();
            assert.isTrue(off(FILE), "a list, and not in it: the user's own stays");
        }
        finally {
            if (Services.prefs.prefHasUserValue(FILE)) Services.prefs.clearUserPref(FILE);
            if (!shipped) D.setBoolPref(FILE, false);
            if (had) Services.prefs.setBoolPref(FILE, false);
        }
    });

    // A guard, not the proof of a repair: this list is cleared when it becomes empty, and it was only suspected that
    // Gecko would then refuse to write it again in the same session. Both Zoteros wrote it (28 Dec 2026), with the list
    // in the profile at the start and the skip on too: WV_TEST_PREFS, each name under extensions.zotero.weavero.:
    //   appLinkHandlersSkipped "slack"; enableAppLinks, enableSlackScheme and enableAppLinksSkipConfirm true
    it("the list of handlers Weavero set, emptied and filled again in the same session", () => {
        const HANDLERS = "weavero.appLinkHandlersSkipped", ext = Components.classes["@mozilla.org/uriloader/external-protocol-service;1"]
            .getService(Components.interfaces.nsIExternalProtocolService);
        const hs = Components.classes["@mozilla.org/uriloader/handler-service;1"].getService(Components.interfaces.nsIHandlerService);
        const inList = () => String(Zotero.Prefs.get(HANDLERS) || "").split(",").includes("slack");
        const hi = ext.getProtocolHandlerInfo("slack"), ask = hi.alwaysAskBeforeHandling;
        hi.alwaysAskBeforeHandling = true;
        hs.store(hi);
        try {
            for (const time of ["first", "second"]) {
                settings(true);
                assert.isTrue(inList(), time + " time: listed (the list as the suite began: " + listAtStart + ")");
                settings(false);
                assert.isFalse(inList(), time + " time: emptied");
                assert.isTrue(ext.getProtocolHandlerInfo("slack").alwaysAskBeforeHandling, time + " time: it asks again");
            }
        }
        finally { const h = ext.getProtocolHandlerInfo("slack"); h.alwaysAskBeforeHandling = ask; hs.store(h); }
    });
});
