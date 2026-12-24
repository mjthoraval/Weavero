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
    // The hooks that must be in before Zotero's own startup chain come first, whatever the
    // start (2026-12-23). Then the G5 Settings migration (2026-12-09), awaited only on the
    // one start that has switches to write, BEFORE anything reads a switch.
    const PHASES = [
        P("_wvInitEarlyHooks", false, "_wvWireEarlyRestoreTracing"),
        P("_wvInitSettingsG5", true, "_wvSettingsG5Migrate"),
        P("_wvInitEarly", false, "_wvRegisterDefaultPrefs"),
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
        assert.strictEqual(phaseAwaits, 4, "init awaits the three phases that awaited before (open readers, main windows, the Settings pane) and the G5 migration");
        assert.match(src, wvT.code("const g5 = this._wvSettingsG5Pending();"), "whether the migration has switches to write, asked without a wait");
        assert.match(src, /if \(g5\d*\) \{\s*await this\._wvInitSettingsG5\(\);/, "the migration awaited only while it has some");
        assert.strictEqual((src.match(/\bawait bmReady\d*;/g) || []).length, 1, "and the bookmark store's bounded read, once");
        assert.strictEqual(awaits, phaseAwaits + 1, "and nothing else: " + awaits + " awaits in init");
        assert.strictEqual((src.match(/if \(gone\d*\(\)\) return;/g) || []).length, awaits, "and stops after each await when the instance was destroyed meanwhile");
        assert.notInclude(src, "try {", "init itself does nothing but call its phases");
        assert.notInclude(src, "registerEventListener");
    });

    it("the startup settled through them", () => {
        assert.isTrue(Z._weaveroReady, "ready");
        assert.isNotOk(Z._weaveroInitError, "no init error: " + Z._weaveroInitError);
        assert.isOk(wv._notifierIDs && wv._notifierIDs.length, "the reader notifiers registered");
        assert.isOk(wv._pollInterval, "the polling fallback armed");
    });

    // The one start of a 1.3.x profile with a section off: init waits for the migration's
    // saved copy, and Zotero opens its windows meanwhile (review of dev.163, 2026-12-23).
    // A stand-in on the plugin's prototype: the real init and the real window hooks, the
    // phases and the wiring recorded only.
    const standIn = (pending) => {
        const log = [];
        const p = Object.create(Object.getPrototypeOf(wv));
        const def = (n, f) => Object.defineProperty(p, n, { value: f, writable: true, configurable: true });
        for (const { name, awaited } of PHASES) {
            if (name === "_wvInitSettingsG5") continue;
            def(name, () => { log.push(name); return awaited ? Promise.resolve() : undefined; });
        }
        let release;
        const held = new Promise((r) => { release = r; });
        def("_wvSettingsG5Pending", () => pending);
        def("_wvInitSettingsG5", async () => { log.push("migration"); await held; log.push("migrated"); });
        def("_bmInit", () => Promise.resolve());
        def("_wvWireMainWindow", (w) => { log.push("wire " + w.name); });
        def("_wvLibraryViewLoaded", (w, v) => { log.push("view " + w.name + v.id); });
        def("_wvLibraryViewUnloaded", (w, v) => { log.push("view gone " + w.name + v.id); });
        def("_wvMainWindowTeardown", (w) => { log.push("teardown " + w.name); });
        // No real window is to be touched: the sweep over the open ones.
        def("_wvG5SweepWindows", () => { log.push("sweep"); });
        return { p, log, release: () => release() };
    };
    const winOf = (name) => ({ name, closed: false, addEventListener() {}, removeEventListener() {} });

    it("a window that loads while the Settings migration waits is set up after it, with the early hooks in before", async () => {
        const { p, log, release } = standIn(true);
        const a = winOf("a"), b = winOf("b"), c = winOf("c");
        const v = { id: 1 }, v2 = { id: 2 };
        const done = p.init();
        assert.deepEqual(log, ["_wvInitEarlyHooks", "migration"], "the start-up protections are in before the wait");
        p.onMainWindowLoad(a);
        p.onLibraryViewLoad(a, v);
        p.onLibraryViewLoad(a, v2);
        p.onLibraryViewUnload(a, v2);
        p.onMainWindowLoad(b);
        b.closed = true;              // closed without a word
        p.onMainWindowLoad(c);
        p.onMainWindowUnload(c);      // closed, Zotero says so
        await Promise.resolve();
        assert.deepEqual(log.filter((x) => /^(wire|view a)/.test(x)), [], "nothing wired with the old switches");
        release();
        await done;
        const at = (x) => log.indexOf(x);
        assert.isAbove(at("_wvInitEarly"), at("migrated"), "the switches are read after the migration");
        assert.isAbove(at("sweep"), at("_wvInitReaderPolling"));
        assert.isAbove(at("wire a"), at("sweep"), "the window wired as on any start, after the phases that wait for nothing");
        assert.strictEqual(at("view a1"), at("wire a") + 1, "then its library view");
        assert.isAbove(at("_wvInitOpenReaders"), at("view a1"));
        assert.strictEqual(log.filter((x) => x === "wire a").length, 1, "once");
        assert.notInclude(log, "wire b");
        assert.notInclude(log, "wire c");
        assert.notInclude(log, "view a2", "a view that went meanwhile");
        p.onMainWindowLoad(winOf("d"));
        assert.include(log, "wire d", "after the start the hook wires at once");
    });

    it("a start without a migration holds nothing back", async () => {
        const { p, log } = standIn(false);
        const done = p.init();
        p.onMainWindowLoad(winOf("a"));
        assert.include(log, "wire a", "wired at once");
        await done;
        assert.notInclude(log, "migration");
        assert.notInclude(log, "sweep");
        assert.strictEqual(log.filter((x) => x === "wire a").length, 1);
    });

    it("the early window hooks read no switch while the migration waits, and catch up after", () => {
        const p = Object.create(Object.getPrototypeOf(wv));
        const seen = [];
        const def = (n, f) => Object.defineProperty(p, n, { value: f, writable: true, configurable: true });
        const READERS = ["_wvEarlyHideTitleBar", "_wvAdvSearchWindowOpening", "_wvWinStateOpened", "_wvGfWrapWindowClass"];
        for (const n of READERS) def(n, (w) => { if (w === Zotero.getMainWindow()) seen.push(n); });
        def("_wvWireRestoreTracing", (w) => { if (w === Zotero.getMainWindow()) seen.push("restore"); });
        def("_wvWireTag", () => wv._wvWireTag());
        p._wvG5Held = [];
        try {
            p._wvWireEarlyRestoreTracing();
            assert.deepEqual(seen, ["restore"], "the restore is guarded, no switch read");
            p._wvG5Held = null;
            p._wvG5SweepWindows();
            assert.sameMembers(seen, ["restore", ...READERS], "each once, after");
        }
        finally { p._wvUnwireEarlyRestoreTracing(); }
    });
});
