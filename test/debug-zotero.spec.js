/* global wvT, Zotero, Services, assert */
"use strict";

// Weavero's routine debug lines follow ZOTERO's debug output (Help ->
// Troubleshooting -> Debug Output Logging, `Zotero.Debug.enabled`), read at
// call time: Weavero's own switch (Settings' Debug block, the pref
// `weavero.debug`) is gone, and a value set in its days is cleared at start
// (1.3.0-citetab.15, MJT 2026-12-07).
describe("Weavero — debug follows Zotero's debug output", () => {
    let wv;
    const KEY = "extensions.zotero.weavero.debug";
    before(function () {
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv) wvT.absent("!wv");
    });

    // Zotero.Debug.enabled is a plain field (xpcom/debug.js: set by init,
    // setStore, addListener...); set for the test, put back after.
    const withDebug = (on, fn) => {
        const was = Zotero.Debug.enabled;
        Zotero.Debug.enabled = on;
        try { return fn(); }
        finally { Zotero.Debug.enabled = was; }
    };

    it("_getDebug() reads Zotero.Debug.enabled at call time, whatever weavero.debug says", function () {
        const had = Services.prefs.prefHasUserValue(KEY);
        const old = had ? Services.prefs.getBoolPref(KEY) : null;
        try {
            for (const pref of [true, false]) {
                Services.prefs.setBoolPref(KEY, pref);
                assert.strictEqual(withDebug(true, () => wv._getDebug()), true, "Zotero debug on, weavero.debug " + pref);
                assert.strictEqual(withDebug(false, () => wv._getDebug()), false, "Zotero debug off, weavero.debug " + pref);
            }
        }
        finally {
            if (had) Services.prefs.setBoolPref(KEY, old);
            else Services.prefs.clearUserPref(KEY);
        }
    });

    it("_dbg() writes to Zotero's debug output only while it is on", function () {
        const seen = [];
        const realDebug = Zotero.debug;
        Zotero.debug = function (msg) { seen.push(String(msg)); };
        try {
            withDebug(false, () => wv._dbg("[Weavero] wv-dbg-probe off"));
            withDebug(true, () => wv._dbg("[Weavero] wv-dbg-probe on"));
        }
        finally { Zotero.debug = realDebug; }
        assert.deepEqual(seen.filter((m) => m.includes("wv-dbg-probe")), ["[Weavero] wv-dbg-probe on"]);
    });

    it("the start clears a weavero.debug value left from earlier versions, and registers no default for it", function () {
        const had = Services.prefs.prefHasUserValue(KEY);
        const old = had ? Services.prefs.getBoolPref(KEY) : null;
        try {
            Services.prefs.setBoolPref(KEY, true);
            wv._wvRegisterDefaultPrefs();
            assert.isFalse(Services.prefs.prefHasUserValue(KEY), "the user value is cleared");
            const branch = Services.prefs.getDefaultBranch("");
            assert.strictEqual(branch.getPrefType(KEY), branch.PREF_INVALID, "no registered default");
        }
        finally {
            if (had) Services.prefs.setBoolPref(KEY, old);
            else Services.prefs.clearUserPref(KEY);
        }
    });

    it("Settings has no Debug block and Weavero's locale no Debug messages", async function () {
        const rootURI = await wvT.rootURI();
        const src = await (await fetch(rootURI + "prefs.html")).text();
        assert.include(src, "weavero-pref-", "prefs.html was read");
        assert.notInclude(src, "extensions.zotero.weavero.debug", "no checkbox bound to the pref");
        for (const code of ["en-US", "fr-FR", "de", "es-ES", "zh-CN", "it-IT"]) {
            const ftl = await (await fetch(rootURI + "locale/" + code + "/weavero.ftl")).text();
            assert.include(ftl, "weavero-", code + " weavero.ftl was read");
            for (const id of ["weavero-pref-debug-title", "weavero-pref-debug-enable", "weavero-pref-debug-desc"]) {
                assert.notInclude(ftl, id + " =", code + ": " + id);
            }
        }
    });
});
