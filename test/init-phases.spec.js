/* global describe, it, before, assert, Zotero */

// init() as a driver over named phases (index.ts; survey 2026-10-06 §4, the
// large-method splits, 2026-10-21): the bodies moved verbatim into one method
// each, called in the old order, the Settings-pane registration the only
// awaited one. The startup itself is exercised by every other spec (the
// runner waits for Zotero._weaveroReady); this locks the shape.

describe("Weavero — init() is a driver over its phases", () => {
    let wv;
    const Z = /** @type {any} */ (Zotero);
    const P = (name, awaited, marker) => ({ name, awaited, marker });
    const PHASES = [
        P("_wvInitEarly", false, "_wvWireEarlyRestoreTracing"),
        P("_wvInitPrefMigration", false, "enablePdfReader"),
        P("_wvInitStyles", false, "injectStyles"),
        P("_wvInitReaderEvents", false, "registerEventListener"),
        P("_wvInitReaderNotifier", false, "Zotero.Notifier.registerObserver"),
        P("_wvInitReaderPolling", false, "setInterval"),
        P("_wvInitOpenReaders", true, "Zotero.Reader"),
        P("_wvInitMainWindows", true, "encodeIcon"),
        P("_wvInitPrefPane", true, "_registerPrefPane"),
        P("_wvInitPrefObserver", false, "Zotero.Prefs.registerObserver"),
    ];

    before(function () {
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv) wvT.absent("!wv");
    });

    it("the phases exist, each carries its own work, and init() calls them in order with the Settings pane awaited", () => {
        const src = String(wv.init);
        let last = -1;
        for (const { name, awaited, marker } of PHASES) {
            assert.isFunction(wv[name], name);
            assert.include(String(wv[name]), marker, name + " holds its work (" + marker + ")");
            const call = (awaited ? "await " : "") + "this." + name + "();";
            const at = src.indexOf(call);
            assert.isAbove(at, last, name + " called " + (awaited ? "awaited " : "") + "after the previous phase");
            last = at;
        }
        // The awaits by name: the three phases that awaited before, and one wait that is not a phase -- the
        // bookmark store's bounded read, started before phase 6 and awaited before the windows' wiring, so the
        // left bar's pins come in the bar's own pass on a reload (loadfx 8b8e4921 / d2f96c17, MJT 2026-12-07
        // "Pins with bars"). Any other await in init is a change of shape this spec must be told about.
        const awaits = (src.match(/\bawait\b/g) || []).length;
        const phaseAwaits = (src.match(/\bawait this\._wvInit\w+\(\);/g) || []).length;
        assert.strictEqual(phaseAwaits, 3, "init awaits the three phases that awaited before (open readers, main windows, the Settings pane)");
        assert.strictEqual((src.match(/\bawait bmReady;/g) || []).length, 1, "and the bookmark store's bounded read, once");
        assert.strictEqual(awaits, phaseAwaits + 1, "and nothing else: " + awaits + " awaits in init");
        assert.strictEqual((src.match(/if \(gone\(\)\) return;/g) || []).length, awaits, "and stops after each await when the instance was destroyed meanwhile");
        assert.notInclude(src, "try {", "init itself does nothing but call its phases");
        assert.notInclude(src, "registerEventListener");
    });

    it("the startup settled through them", () => {
        assert.isTrue(Z._weaveroReady, "ready");
        assert.isNotOk(Z._weaveroInitError, "no init error: " + Z._weaveroInitError);
        assert.isOk(wv._notifierIDs && wv._notifierIDs.length, "the reader notifiers registered");
        assert.isOk(wv._pollInterval, "the polling fallback armed");
    });
});
