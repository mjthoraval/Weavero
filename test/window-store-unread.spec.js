/* global describe, it, before, afterEach, assert, Zotero, IOUtils, PathUtils, wvT */

// windows.json held by another program while Zotero starts (review j7-upgrade 1 and 3, 2026-12-24).
// A read that failed was "no store": the first save replaced the file, and every window that had not
// come back was lost for good; a months-old session.json was opened in its place; and on a Zotero with
// its own windows the one transfer was marked as done. Synthetic files, in a folder of their own.
describe("Weavero — a windows.json that cannot be read at the start", () => {
    const wv = wvT.plugin(), Z = /** @type {any} */ (Zotero), F = Z.File;
    const PREF = "weavero.windowsTransferred";
    const FIELDS = ["_wvWTRestoreLoadPromise", "_wvWTRestoreMap", "_wvWTRestoreActive", "_wvBootWindowStoreDoc", "_wvBootFocusedEntry", "_wvOrphanReaderItemIDs",
        "_wvWTRestoreExpiryT", "_wvWindowStoreUnread", "_wvWindowStoreUnreadGroups", "_wvWindowStoreLast", "_wvWindowStoreReading", "_wvWindowStoreOwed", "_wvUnsavedTold", "_wvStartupReason", "_wvWindowStoreFrozen",
        "_wvWindowStoreDir", "_wvWindowStorePath", "_wvToast", "_wvEnforceAnchorSelectionFromStore", "_wvBootSelectionGuardStart", "_wvWindowsTransfer", "_wvWindowsSettled",
        "_wvTabSessionCaptureWindows", "_wvTabSessionDoc", "_wvTabSessionInitPromise", "_wvTabSessionPersist",
        "_wvGetEnableTabSessions", "_wvTabSessionSwitching", "_wvDevWindowsPending", "_wvTabGroupRestoreGuard", "_wvQuitting"];
    const STORE = JSON.stringify({ version: 4, windows: [{ kind: "main-dev", tabs: [{ type: "library", title: "WV-TEST" }] }] });
    let dir, path, kept, known, failing = 0, real = null, told, mark;

    before(async () => {
        dir = PathUtils.join(PathUtils.tempDir, "wv-win-unread-" + Date.now());
        await IOUtils.makeDirectory(dir);
        path = PathUtils.join(dir, "windows.json");
        for (const m of ["_wvWTLoadRestoreMap", "_wvWindowStoreLoad", "_wvWindowStoreWrite", "_wvWindowsTransferOnce", "_wvTabSessionTrackingAllowed", "_wvTabSessionTrackingFlush"]) wvT.method(m);
    });

    /** A start on the files of `dir`; `reads` failed reads of windows.json first. */
    const setup = async (reads, files) => {
        kept = FIELDS.map((k) => [k, Object.prototype.hasOwnProperty.call(wv, k), wv[k]]);
        known = Z._wvWindowsKnown; delete Z._wvWindowsKnown;
        mark = Zotero.Prefs.get(PREF);
        for (const n of ["windows.json", "session.json"]) {
            await IOUtils.remove(PathUtils.join(dir, n), { ignoreAbsent: true });
            if (files[n]) await IOUtils.writeUTF8(PathUtils.join(dir, n), files[n]);
        }
        told = []; failing = reads;
        Object.assign(wv, { _wvWTRestoreLoadPromise: null, _wvBootWindowStoreDoc: null, _wvBootFocusedEntry: null, _wvWindowStoreUnread: false, _wvWindowStoreUnreadGroups: null, _wvWindowStoreLast: undefined, _wvWindowStoreReading: 0, _wvWindowStoreOwed: false,
            _wvUnsavedTold: null, _wvWindowStoreFrozen: true,   // the runner's own saves stay away
            _wvWindowStoreDir: () => dir, _wvWindowStorePath: () => path, _wvToast: (_t, m) => { told.push(m.join(" ")); return true; },
            _wvEnforceAnchorSelectionFromStore: () => {}, _wvBootSelectionGuardStart: () => {} });
        real = F.getContentsAsync;
        F.getContentsAsync = async function (p, ...rest) {
            if (String(p) === path && failing > 0) { failing--; throw new Error("EBUSY (simulated)"); }
            return real.call(this, p, ...rest);
        };
    };
    /** Zotero 11 has windows of its own: there the reader windows' map is not loaded, the other reader is asked. */
    const native = typeof Z.Prefs.setForWindow === "function" || typeof (Z.Session || {}).addClosedWindow === "function";
    const start = () => native ? wv._wvWindowStoreLoad() : wv._wvWTLoadRestoreMap();
    afterEach(() => {
        if (real) { F.getContentsAsync = real; real = null; }
        for (const [k, had, v] of kept || []) { if (had) wv[k] = v; else delete wv[k]; }
        kept = null;
        if (known === undefined) delete Z._wvWindowsKnown; else Z._wvWindowsKnown = known;
        Zotero.Prefs.set(PREF, mark || "");
    });
    const onDisk = () => IOUtils.readUTF8(path);
    const write = async (doc) => { await wv._wvWindowStoreWrite(doc); await wvT.lib().wvStoreChain(path); };

    it("its windows stay in the file: no save writes over it, and the user is told", async function () {
        this.timeout(30000);
        await setup(99, { "windows.json": STORE });
        await start();
        assert.deepEqual(await wv._wvWindowStoreLoad(), [], "nothing to open");
        await write({ version: 4, windows: [] });
        assert.strictEqual(await onDisk(), STORE, "the last run's windows are still there");
        assert.lengthOf(told, 1, "said once");
        Object.assign(wv, { _wvGetEnableTabSessions: () => true, _wvTabSessionSwitching: false, _wvDevWindowsPending: () => false, _wvTabGroupRestoreGuard: false, _wvQuitting: false, _wvWTRestoreActive: false,
            _wvTabSessionDoc: { version: 1, activeSessionId: "wv-t1", sessions: [{ id: "wv-t1", windows: [] }] } });
        assert.isFalse(wv._wvTabSessionTrackingAllowed(), "nor is the session recorded without them");
        wv._wvWindowStoreUnread = false;
        assert.isTrue(wv._wvTabSessionTrackingAllowed(), "fixture: that is the reason");
    });

    it("held for a moment only: read, and written as ever", async function () {
        this.timeout(30000);
        await setup(3, { "windows.json": STORE });
        await start();
        assert.deepEqual(await wv._wvWindowStoreLoad(), JSON.parse(STORE).windows);
        assert.lengthOf(told, 0);
        await write({ version: 4, windows: [] });
        assert.deepEqual(JSON.parse(await onDisk()).windows, []);
    });

    it("a save asked for while it is being read does not pass the read", async function () {
        this.timeout(30000);
        await setup(2, { "windows.json": STORE });
        const load = start();
        await wvT.waitFor(() => failing < 2);
        await write({ version: 4, windows: [] });
        const got = await load;
        assert.deepEqual(native ? got : (wv._wvBootWindowStoreDoc || {}).windows, JSON.parse(STORE).windows, "what the last run left was read");
    });

    it("an old session.json is not opened in its place, and still is when there is no windows.json", async function () {
        this.timeout(30000);
        const OLD = JSON.stringify({ version: 1, windows: [{ kind: "main-dev", tabs: [{ type: "library", title: "WV-OLD" }] }] });
        await setup(99, { "windows.json": STORE, "session.json": OLD });
        assert.deepEqual(await wv._wvWindowStoreLoad(), []);
        wv._wvWindowStoreUnread = false;
        await IOUtils.remove(path);
        assert.deepEqual(await wv._wvWindowStoreLoad(), JSON.parse(OLD).windows);
    });

    it("after a reload every window is open already: nothing is held", async function () {
        this.timeout(30000);
        await setup(99, { "windows.json": STORE });
        Z._wvWindowsKnown = true;
        await start();
        await write({ version: 4, windows: [] });
        assert.deepEqual(JSON.parse(await onDisk()).windows, []);
    });

    it("the second read of the same start fails: what the first one had is given, and the windows are not dropped", async function () {
        this.timeout(30000);
        await setup(0, { "windows.json": STORE });
        await start();
        failing = 99;
        assert.deepEqual(await wv._wvWindowStoreLoad(), JSON.parse(STORE).windows);
        assert.isNotOk(wv._wvWindowStoreUnread, "nothing to hold");
    });

    it("Weavero turned off closes its windows: on again while the file cannot be read, it is held, not written over", async function () {
        this.timeout(30000);
        await setup(0, { "windows.json": STORE });
        await start();
        assert.isTrue(Z._wvWindowsKnown, "fixture: read");
        // The disable's own step, on a window of its own that Weavero manages.
        const marker = PathUtils.join(dir, "disable-closed.json"), W = Z.Weavero, live = W.plugin, mains = Z.getMainWindows;
        let closed = 0;
        const own = wv._wvDisableCloseMarkerPath, had = Object.prototype.hasOwnProperty.call(wv, "_wvDisableCloseMarkerPath");
        const fake = /** @type {any} */ ({ _wvManagedWindow: true, close: () => { closed++; } });
        wv._wvDisableCloseMarkerPath = () => marker;
        Z.getMainWindows = () => [fake];
        try {
            W.plugin = null;
            wv._wvDisableCloseExtraWindows();
            assert.ok(await wvT.waitFor(() => closed > 0, 6000, 20), "fixture: the window closed");
        }
        finally {
            W.plugin = live;
            Z.getMainWindows = mains;
            if (had) wv._wvDisableCloseMarkerPath = own; else delete wv._wvDisableCloseMarkerPath;
        }
        // On again: a new instance has read nothing.
        wv._wvWindowStoreLast = undefined;
        failing = 99;
        assert.deepEqual(await wv._wvWindowStoreLoad(), []);
        await write({ version: 4, windows: [] });
        assert.strictEqual(await onDisk(), STORE, "the closed windows are still in the file");
        assert.lengthOf(told, 1, "and the user is told");
    });

    it("a change of session: the one left keeps what did not come back, and the store is written again", async function () {
        this.timeout(30000);
        const t = (k, selected) => ({ type: "reader", title: k, libraryID: 1, itemKey: k, selected: !!selected });
        await setup(99, { "windows.json": STORE });
        await start();
        const sess = { id: "wv-t1", name: "WV-TEST", windows: [{ kind: "main", tabs: [t("AAAAAAA1", true), t("AAAAAAA2")] }, { kind: "reader", tabs: [t("BBBBBBB1", true)] }, { kind: "main", tabs: [t("AAAAAAA3")] }] };
        Object.assign(wv, { _wvTabSessionDoc: { version: 1, activeSessionId: "wv-t1", sessions: [sess] }, _wvTabSessionInitPromise: Promise.resolve(), _wvTabSessionPersist: async () => {},
            _wvTabSessionCaptureWindows: () => [{ kind: "main", tabs: [t("AAAAAAA1", true), t("AAAAAAA3")] }] });
        Zotero.Prefs.set(PREF, "");
        await wv._wvTabSessionTrackingFlush({ force: true });
        assert.deepEqual(sess.windows.map((w) => w.kind + ":" + w.tabs.map((x) => x.itemKey).join()), ["main:AAAAAAA1,AAAAAAA3,AAAAAAA2", "reader:BBBBBBB1"]);
        assert.lengthOf(sess.windows[0].tabs.filter((x) => x.selected), 1, "one selected tab");
        await wv._wvWindowStoreUnreadOver();
        await write({ version: 4, windows: [] });
        assert.deepEqual(JSON.parse(await onDisk()).windows, [], "written again");
        const copies = (await IOUtils.getChildren(dir)).filter((p) => p.includes("windows.json.corrupt-"));
        // Zotero 11 does not write this store any more: its file is marked as done with instead.
        assert.lengthOf(copies, native ? 0 : 1, "a copy of the last run's windows stays");
        if (native) assert.isOk(Zotero.Prefs.get(PREF));
        else assert.strictEqual(await IOUtils.readUTF8(copies[0]), STORE);
    });

    it("the update to Zotero's own windows: tried again at the next start", async function () {
        this.timeout(30000);
        await setup(99, { "windows.json": STORE });
        const calls = [], own = typeof Z.Prefs.setForWindow === "function";
        Zotero.Prefs.set(PREF, "");
        Object.assign(wv, { _wvStartupReason: 1, _wvWindowsSettled: async () => {}, _wvWindowsTransfer: async (d) => { calls.push(d); } });
        if (!own) Z.Prefs.setForWindow = () => {};
        try {
            await wv._wvWindowsTransferOnce();
            assert.lengthOf(calls, 0);
            assert.isNotOk(Zotero.Prefs.get(PREF), "not marked as done");
            failing = 0; wv._wvWindowStoreUnread = false;   // the next start
            await wv._wvWindowsTransferOnce();
            assert.lengthOf(calls, 1);
            assert.isOk(Zotero.Prefs.get(PREF));
        }
        finally { if (!own) delete Z.Prefs.setForWindow; }
    });
});
