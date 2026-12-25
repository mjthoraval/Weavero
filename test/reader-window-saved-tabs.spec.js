/* global describe, it, before, after, afterEach, assert, Zotero, Services, wvT */

// A reader window's further tabs, where a restore or a switch of the title bar lost them (found by the review of 1.3.10,
// 2026-12-22, Zotero 9/10):
//   - saved tabs of a library not loaded yet at start: Items.get throws, and each was dropped;
//   - "Hide Title Bar" switched off for reader windows with no main window open (macOS keeps Zotero open without one):
//     the tabs were closed and went nowhere.
// Zotero 11 has no reader windows (wvT.NATIVE_RETIRED).

describe("Weavero — no saved tab of a reader window is lost", function () {
    this.timeout(120000);
    const SLOW_MS = 5000, START_MS = 1200;
    const PREFS = ["weavero.enableTabsAndWindows", "weavero.compactTitleBar", "weavero.compactTitleBarReader", "weavero.noteOpenInDeckWindow"];
    let wv, win, A, B, C, note, saved, mine;
    const windowsOf = (type) => { const out = []; const en = Services.wm.getEnumerator(type); while (en.hasMoreElements()) out.push(en.getNext()); return out.filter((w) => !w.closed); };
    const itemsIn = (w) => (Zotero.Reader._readers || []).filter((r) => { try { return r._window === w; } catch (e) { return false; } }).map((r) => r.itemID);
    const newOnes = (type) => windowsOf(type).filter((w) => !mine.has(w));
    const tabOf = (id) => win.Zotero_Tabs._tabs.find((t) => t.data && t.data.itemID === id) || null;
    const tabs = () => win.Zotero_Tabs._tabs.map((t) => t.data && t.data.itemID).filter((id) => [A.id, B.id, C.id, note.id].includes(id)).sort();
    /** What each reader window opened here holds, tab by tab. */
    const deck = () => newOnes("zotero:reader").map((w) => ((w._wvWT && w._wvWT.tabs) || []).map((t) => t.itemID).sort());
    /** Waits until the state is the wanted one, then holds it a while; returns what it is. */
    const settled = async (read, wanted, ms = 20000) => {
        const w = JSON.stringify(wanted);
        await wvT.waitFor(() => JSON.stringify(read()) === w || null, ms, 200);
        await wvT.sleep(1200);   // fixed-wait: a late second window or a late closing would show here
        return read();
    };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        win = Zotero.getMainWindow();
        saved = {};
        for (const p of PREFS) saved[p] = Zotero.Prefs.get(p);
        for (const p of PREFS) Zotero.Prefs.set(p, true);
        A = await wvT.createTestPDFItem("wv-saved-tabs-A");
        B = await wvT.createTestPDFItem("wv-saved-tabs-B");
        C = await wvT.createTestPDFItem("wv-saved-tabs-C");
        note = new Zotero.Item("note");
        note.libraryID = Zotero.Libraries.userLibraryID;
        note.setNote("<p>WV-TEST saved tabs</p>");
        await note.saveTx();
        mine = new Set([...windowsOf("zotero:reader"), ...windowsOf("zotero:note")]);
    });

    afterEach(async function () {
        for (const w of [...newOnes("zotero:reader"), ...newOnes("zotero:note")]) { try { w.close(); } catch (e) {} }
        await wvT.waitFor(() => !newOnes("zotero:reader").length && !newOnes("zotero:note").length, 10000, 100);
        for (const it2 of [A, B, C, note]) { for (let t = tabOf(it2.id), i = 0; t && i < 5; t = tabOf(it2.id), i++) { try { win.Zotero_Tabs.close(t.id); } catch (e) {} } }
        try { wvT.purgeDeadReaders(); } catch (e) {}
        wv._wvWTKept = [];
        for (const b of win.document.querySelectorAll(".wv-notice-toast")) wvT.lib().wvNoticeClose(b);   // not in the middle of a later spec
        // What the strip going off moved to the main window would come back with it in the next case.
        await wvT.lib().wvStoreRemove(wv._wvMigrationStorePath());
    });

    after(async function () {
        if (saved) for (const p of PREFS) { if (saved[p] === undefined) { try { Zotero.Prefs.clear(p); } catch (e) {} } else Zotero.Prefs.set(p, saved[p]); }
        try { win.Zotero_Tabs.select("zotero-pane"); } catch (e) {}
        await wvT.erase(note, A, B, C);
    });

    const openWindow = async (item) => {
        await Zotero.Reader.open(item.id, null, { openInWindow: true, allowDuplicate: true });
        const w = await wvT.waitFor(() => newOnes("zotero:reader").find((x) => itemsIn(x).includes(item.id)) || null, 20000, 100);
        assert.isOk(w, "fixture: the reader window");
        await wvT.waitFor(() => (Zotero.Reader._readers || []).some((r) => r._window === w && r._internalReader) || null, 20000, 100);
        await wvT.sleep(1500);   // fixed-wait: Weavero's own wiring of the window
        return w;
    };

    /** Runs `fn` while `items` are as at start, their library not loaded yet: Items.get throws until getAsync loaded them. */
    const whileUnloaded = async (items, fn) => {
        const I = /** @type {any} */ (Zotero.Items), own = Object.prototype.hasOwnProperty, had = { get: own.call(I, "get"), getAsync: own.call(I, "getAsync") }, get = I.get, getAsync = I.getAsync;
        const out = new Set(items.map((i) => i.id));
        I.get = function (ids) { for (const id of [].concat(ids)) if (out.has(id)) throw new Error("WV-TEST: item " + id + " not yet loaded"); return get.apply(I, arguments); };
        I.getAsync = function (ids) { for (const id of [].concat(ids)) out.delete(id); return getAsync.apply(I, arguments); };
        try { return await fn(); }
        finally { for (const [k, f] of [["get", get], ["getAsync", getAsync]]) { if (had[k]) I[k] = f; else delete I[k]; } }
    };
    const restoring = async (map, fn) => {
        wv._wvWTRestoreMap = map;
        wv._wvWTRestoreActive = true;
        try { return await fn(); }
        finally { wv._wvWTRestoreMap = {}; wv._wvWTRestoreActive = false; }
    };
    const entry = (...items) => ({ extras: items.map((i) => ({ itemID: i.id, pinned: false, grp: null })), activeIndex: 0, nativePinned: false, nativeGrp: null, geom: null, sb: null });

    it("saved tabs of a library not loaded yet: the window has them all", async function () {
        const want = [[A.id, B.id, C.id].sort()];
        const got = await whileUnloaded([B, C], () => restoring({ [A.id]: entry(B, C) }, async () => { await openWindow(A); return settled(deck, want); }));
        assert.deepEqual(got, want);
    });

    it("a saved window whose first tab is a note, its library not loaded yet: the window comes back with its tabs", async function () {
        const was = { ids: wv._wvOrphanReaderItemIDs, ran: wv._wvOrphanRestored };
        const want = [[A.id, B.id, note.id].sort()];
        // Every document of the library: the window is opened on one of them first, whichever comes.
        const docs = (await Zotero.DB.columnQueryAsync("SELECT itemID FROM itemAttachments")).map((id) => ({ id }));
        let got;
        try {
            got = await whileUnloaded([note, ...docs], () => restoring({ [note.id]: entry(A, B) }, async () => {
                wv._wvOrphanReaderItemIDs = [note.id];
                wv._wvOrphanRestored = false;
                await wv._wvWindowStoreRestoreOrphanReaderWindows();
                return settled(deck, want);
            }));
        }
        finally { wv._wvOrphanReaderItemIDs = was.ids; wv._wvOrphanRestored = was.ran; }
        assert.deepEqual(got, want);
    });

    /** `note` as an item of a library not loaded yet: its text is not in memory either (getAsync brings the
     *  item, not its text), until the library is waited for; `load` is what that wait does first. The wait
     *  of Reader.open itself, before the window is there, is let through: the first document's library is
     *  another one in real use. */
    const whileNoteUnloaded = async (load, fn) => {
        const n = /** @type {any} */ (note), lib = /** @type {any} */ (Zotero.Libraries.get(note.libraryID));
        const text = note.getNote(), own = Object.prototype.hasOwnProperty.call(lib, "waitForDataLoad"), wait = lib.waitForDataLoad;
        const I = /** @type {any} */ (Zotero.Items), by = I.getByLibraryAndKey, ownBy = Object.prototype.hasOwnProperty.call(I, "getByLibraryAndKey");
        let loaded = false;
        const back = () => { loaded = true; n._noteText = text; n._loaded.note = true; };
        // The main window's item pane reads the selected note whenever it is drawn again: its text not in memory, Zotero 10
        // calls crash(), and no menu or window opens for the specs after this one (2026-12-23). Nothing selected meanwhile.
        win.ZoteroPane.itemsView.selection.clearSelection();
        await win.ZoteroPane.itemSelected();
        n._noteText = null; n._loaded.note = false;
        I.getByLibraryAndKey = function (_l, k) { if (!loaded && k === note.key) throw new Error("WV-TEST: not yet loaded"); return by.apply(I, arguments); };
        lib.waitForDataLoad = async function () { if (!newOnes("zotero:reader").length) return wait.apply(lib, arguments); await load(); back(); };
        try { return await fn(); }
        finally {
            back();
            if (own) lib.waitForDataLoad = wait; else delete lib.waitForDataLoad;
            if (ownBy) I.getByLibraryAndKey = by; else delete I.getByLibraryAndKey;
        }
    };
    const noteTab = (w) => ((w && w._wvWT && w._wvWT.tabs) || []).find((t) => t.itemID === note.id) || null;
    const keysIn = (w) => wv._wvTabSessionCaptureReaderWindow(w).tabs.map((t) => t.itemKey).sort();

    it("a saved note tab of a library not loaded yet comes back with its note, not as an empty editor", async function () {
        const want = [[A.id, B.id, note.id].sort()];
        await whileNoteUnloaded(() => wvT.sleep(60), () => restoring({ [A.id]: entry(note, B) }, async () => {
            const w = await openWindow(A);
            assert.deepEqual(await settled(deck, want), want);
            const ed = noteTab(w).noteEditor;
            assert.strictEqual(ed.item && ed.item.id, note.id, "the editor holds the note");
            assert.isOk(await wvT.waitFor(() => ed.getCurrentInstance && ed.getCurrentInstance(), 10000, 100), "and shows it");
        }));
    });

    it("while a library loads, the restore is not over and the window's records are whole", async function () {
        const want = [[A.id, B.id, note.id].sort()];
        let release = () => {};
        const gate = new Promise((r) => { release = () => r(undefined); });
        const I = /** @type {any} */ (Zotero.Items), getAsync = I.getAsync, own = Object.prototype.hasOwnProperty.call(I, "getAsync");
        I.getAsync = async function (ids) { if ([].concat(ids).includes(note.id)) await gate; return getAsync.apply(I, arguments); };
        try {
            await whileNoteUnloaded(() => gate, () => restoring({ [A.id]: entry(note, B) }, async () => {
                const w = await openWindow(A);
                assert.isNull(noteTab(w), "fixture: the note waits for its library");
                wv._wvWTRestoreMaybeDone();   // as when another window has its tabs back
                assert.isTrue(wv._wvWTRestoreActive, "this window is still being put back");
                assert.deepEqual(keysIn(w), [A.key, B.key, note.key].sort(), "the session's record");
                const e = wv._wvWindowStoreCaptureReaderWindow(w);
                assert.deepEqual(e.extras.map((x) => x.itemID).sort(), [B.id, note.id].sort(), "the window store's");
                assert.deepEqual([...e.order].sort(), want[0]);
                release();
                assert.deepEqual(await settled(deck, want), want);
                assert.isTrue(await wvT.waitFor(() => !wv._wvWTRestoreActive, 5000), "over now");
                assert.deepEqual(keysIn(w), [A.key, B.key, note.key].sort(), "nothing twice");
            }));
        }
        finally { release(); if (own) I.getAsync = getAsync; else delete I.getAsync; }
    });

    it("a library that does not load: no empty editor, and the tab stays in the window's records", async function () {
        const want = [[A.id, B.id].sort()];
        await whileNoteUnloaded(async () => { throw new Error("WV-TEST: the library does not load"); }, () => restoring({ [A.id]: entry(note, B) }, async () => {
            const w = await openWindow(A);
            assert.deepEqual(await settled(deck, want), want);
            assert.deepEqual(keysIn(w), [A.key, B.key, note.key].sort(), "the session's record");
            assert.include(wv._wvWindowStoreCaptureReaderWindow(w).extras.map((x) => x.itemID), note.id, "the window store's");
            assert.isFalse(wv._wvWTRestoreActive, "the restore is over");
        }));
    });

    it("the start's own limit leaves the entry of a session switched to just before", async function () {
        const stubs = { _wvWindowStoreRead: async () => ({ status: "ok", doc: { version: 1, windows: [{ kind: "reader", nativeItemID: A.id, extras: [], activeIndex: 0 }] } }),
            _wvEnforceAnchorSelectionFromStore: () => {}, _wvBootSelectionGuardStart: () => {}, _wvWTRestoreMs: 500 };
        const KEEP = ["_wvBootFocusedEntry", "_wvBootWindowStoreDoc", "_wvOrphanReaderItemIDs", "_wvWTRestoreLoadPromise", "_wvWTRestoreExpiryT"], kept = KEEP.map((k) => wv[k]);
        const real = {};
        for (const k of Object.keys(stubs)) { if (Object.prototype.hasOwnProperty.call(wv, k)) real[k] = wv[k]; wv[k] = stubs[k]; }
        try {
            wv._wvWTRestoreLoadPromise = null;
            await wv._wvWTLoadRestoreMap();
            assert.property(wv._wvWTRestoreMap, String(A.id), "fixture: the start's entry");
            const mine = wv._wvWTRestoreMap[B.id] = entry(C);
            await wvT.sleep(START_MS);   // fixed-wait: past the start's limit
            assert.notProperty(wv._wvWTRestoreMap, String(A.id), "the start's is dropped");
            assert.strictEqual(wv._wvWTRestoreMap[B.id], mine, "the session's is not");
            assert.isTrue(wv._wvWTRestoreActive, "its window is still waited for");
        }
        finally {
            for (const k of Object.keys(stubs)) { if (k in real) wv[k] = real[k]; else delete wv[k]; }
            KEEP.forEach((k, i) => { wv[k] = kept[i]; });
            wv._wvWTRestoreMap = {}; wv._wvWTRestoreActive = false;
        }
    });

    describe("a session's reader window, on a switch", () => {
        const rec = (i) => ({ type: "reader", title: "", libraryID: i.libraryID, itemKey: i.key, location: null });
        const R = /** @type {any} */ (Zotero.Reader);
        /** Runs `fn` with `open` in place of Reader.open and the limit at `ms`. */
        const withOpen = async (open, ms, fn) => {
            const real = R.open, own = Object.prototype.hasOwnProperty.call(R, "open");
            R.open = (...a) => open(() => real.apply(R, a), a[0]);
            wv._wvTabSessionEntryMs = ms;
            try { return await fn(); }
            finally { if (own) R.open = real; else delete R.open; delete wv._wvTabSessionEntryMs; wv._wvWTRestoreMap = {}; wv._wvWTRestoreActive = false; }
        };

        it("a first document slower to open than the limit: the window has all its tabs", async function () {
            const want = [[A.id, B.id, C.id].sort()];
            await withOpen(async (go) => { await wvT.sleep(SLOW_MS); return go(); }, 3000, async () => {
                await wv._wvTabSessionReconstructReaderWindow({ kind: "reader", tabs: [A, B, C].map(rec), geom: null });
                assert.deepEqual(await settled(deck, want), want);
            });
        });

        const notice = () => { const b = win.document.getElementById("wv-reader-not-open-toast"); return b ? String(b.textContent) : ""; };
        const inRecord = () => wv._wvTabSessionCaptureWindows().filter((x) => x.kind === "reader").map((x) => x.tabs.map((t) => t.itemKey).sort());
        const inStore = () => wv._wvWindowStoreCaptureReaderWindows().map((x) => (x.tabs || [{ itemID: x.nativeItemID }, ...x.extras]).map((e) => e.itemID).sort());
        for (const [how, first] of /** @type {Array<[string, () => Promise<any>]>} */ ([["is refused", async () => { throw new Error("WV-TEST: refused"); }], ["never opens", async () => {}]])) {
            it("its first document " + how + ": the others open, it stays in the records, and it is said once", async function () {
                const want = [[B.id, C.id].sort()];
                if (wv._wvWTNotOpenTold) wv._wvWTNotOpenTold.clear();
                await withOpen((go, id) => id === A.id ? first() : go(), 400, async () => {
                    await wv._wvTabSessionReconstructReaderWindow({ kind: "reader", tabs: [A, B, C].map(rec), geom: null });
                    assert.deepEqual(await settled(deck, want), want, "the window came with the others");
                    assert.isTrue(await wvT.waitFor(() => !wv._wvWTRestoreActive, 10000), "the tracking goes on");
                    assert.deepEqual(inRecord(), [[A.key, B.key, C.key].sort()], "the session's record");
                    assert.deepEqual(inStore(), [[A.id, B.id, C.id].sort()], "the window store's");
                    assert.include(notice(), "wv-saved-tabs-A", "the user is told which");
                    wvT.lib().wvNoticeClose(win.document.getElementById("wv-reader-not-open-toast"));
                    wv._wvWTNotOpenSay(A.id);
                    assert.strictEqual(notice(), "", "once");
                });
            });
        }

        it("none of its documents opens: the window stays in the records, until the next change of session", async function () {
            await withOpen(async () => { throw new Error("WV-TEST: refused"); }, 400, async () => {
                await wv._wvTabSessionReconstructReaderWindow({ kind: "reader", tabs: [A, B].map(rec), geom: null });
                assert.isTrue(await wvT.waitFor(() => !wv._wvWTRestoreActive, 10000), "the tracking goes on");
                assert.deepEqual([deck(), inRecord(), inStore()], [[], [[A.key, B.key].sort()], [[A.id, B.id].sort()]]);
            });
            wv._wvTabSessionTearDown();
            assert.deepEqual([inRecord(), inStore()], [[], []]);
        });

        it("two windows with the same first document: both come back with their tabs", async function () {
            const want = [[A.id, B.id].sort(), [A.id, C.id].sort()];
            await withOpen((go) => go(), 3000, async () => {
                for (const l of [[A, B], [A, C]]) await wv._wvTabSessionReconstructReaderWindow({ kind: "reader", tabs: l.map(rec), geom: null });
                assert.deepEqual((await settled(() => deck().sort((x, y) => Math.max(...x) - Math.max(...y)), want)), want);
                assert.strictEqual(notice(), "", "nothing to say");
            });
        });

        // The window is there and its first document takes longer than the limit: its other tabs were lost (2026-12-24).
        const LIMIT_MS = 800;
        const sorted = (l) => l.slice().sort((x, y) => Math.max(...x) - Math.max(...y));
        /** Runs `fn(release)` while A's file is not found yet: its window opens, its document waits. */
        const whileHeld = async (fn) => {
            const it1 = /** @type {any} */ (A), path = it1.getFilePathAsync, own = Object.prototype.hasOwnProperty.call(it1, "getFilePathAsync");
            let release = () => {};
            const gate = new Promise((r) => { release = () => r(undefined); });
            it1.getFilePathAsync = async function () { await gate; return path.apply(it1, arguments); };
            try { return await fn(release); }
            finally { release(); if (own) it1.getFilePathAsync = path; else delete it1.getFilePathAsync; }
        };
        /** The window of A, B (in a group) and C asked for by a session switch. */
        const bySwitch = (fn) => withOpen((go) => go(), LIMIT_MS, async () => {
            await wv._wvTabSessionReconstructReaderWindow({ kind: "reader", tabs: [rec(A), Object.assign(rec(B), { groupId: "wv-saved-tabs-g" }), rec(C)], geom: null });
            return fn();
        });
        /** The same by a start: from the window store, by the start's own reopening. */
        const byStart = async (fn) => {
            const doc = { version: 1, windows: [{ kind: "reader", nativeItemID: A.id, extras: [{ itemID: B.id, pinned: false, grp: "wv-saved-tabs-g" }, { itemID: C.id, pinned: false, grp: null }], activeIndex: 0, order: [A.id, B.id, C.id] }] };
            const stubs = { _wvWindowStoreRead: async () => ({ status: "ok", doc }), _wvWindowStoreReadText: async () => JSON.stringify(doc),
                _wvEnforceAnchorSelectionFromStore: () => {}, _wvBootSelectionGuardStart: () => {}, _wvWTRestoreMs: LIMIT_MS };
            const KEEP = ["_wvBootFocusedEntry", "_wvBootWindowStoreDoc", "_wvOrphanReaderItemIDs", "_wvWTRestoreLoadPromise", "_wvWTRestoreExpiryT", "_wvReaderPreemptRan"], kept = KEEP.map((k) => wv[k]);
            const real = {};
            for (const k of Object.keys(stubs)) { if (Object.prototype.hasOwnProperty.call(wv, k)) real[k] = wv[k]; wv[k] = stubs[k]; }
            try {
                wv._wvWTRestoreLoadPromise = null; wv._wvReaderPreemptRan = false;
                await wv._wvPreemptReaderWindowReopen();
                return await fn();
            }
            finally {
                for (const k of Object.keys(stubs)) { if (k in real) wv[k] = real[k]; else delete wv[k]; }
                KEEP.forEach((k, i) => { wv[k] = kept[i]; });
                wv._wvWTRestoreMap = {}; wv._wvWTRestoreActive = false;
            }
        };
        const loading = () => wvT.waitFor(() => newOnes("zotero:reader").find((w) => String(w.location) !== "about:blank" && w.document.readyState === "complete" && itemsIn(w).includes(A.id)) || null, 20000, 50);
        const pastLimit = async () => {
            assert.isOk(await wvT.waitFor(() => !wv._wvWTRestoreActive, 15000, 50), "the limit is past: the tracking goes on");
            assert.deepEqual(deck().flat(), [], "fixture: the first document still loads");
        };
        const ALL_KEYS = () => [[A.key, B.key, C.key].sort()], ALL_IDS = () => [[A.id, B.id, C.id].sort()];

        for (const [how, by] of /** @type {Array<[string, (fn: () => Promise<any>) => Promise<any>]>} */ ([["a session switch", bySwitch], ["a start", byStart]])) {
            it(how + ", its first document past the limit: its tabs stay in the records, and come when it is there", async function () {
                await whileHeld((release) => by(async () => {
                    assert.isOk(await loading(), "fixture: the window");
                    await pastLimit();
                    assert.deepEqual([inRecord(), inStore()], [ALL_KEYS(), ALL_IDS()], "the records, while it loads");
                    assert.isTrue(wv._wvTabGroupOpenAnywhere("wv-saved-tabs-g"), "a group of its tabs is not empty");
                    release();
                    assert.deepEqual(await settled(deck, ALL_IDS()), ALL_IDS());
                    assert.deepEqual(newOnes("zotero:reader")[0]._wvWT.tabs.map((t) => t.itemID), [A.id, B.id, C.id], "in their order");
                    assert.deepEqual([inRecord(), inStore()], [ALL_KEYS(), ALL_IDS()], "the records, after");
                    assert.strictEqual(notice(), "", "nothing to say");
                }));
            });

            for (const when of ["before", "at", "after"]) {
                it(how + ", the window closed " + when + " the limit, its first document not there: closed for good, with all its tabs", async function () {
                    const pushed = [], own = Object.prototype.hasOwnProperty.call(wv, "_wvClosedPush"), push = wv._wvClosedPush;
                    wv._wvClosedPush = function (e) { pushed.push(e); return push.apply(wv, arguments); };
                    try {
                        await whileHeld((release) => by(async () => {
                            const w = await loading();
                            assert.isOk(w, "fixture: the window");
                            if (when === "after") await pastLimit();
                            const waits = wv._wvWTRestoreMap[A.id];
                            w.close();
                            // The limit between the close and the window's unload, a few ms later: Recently Closed had nothing.
                            if (when === "at") {
                                assert.isTrue(w.closed && !!waits && !pushed.length, "fixture: closed, its unload still to come");
                                wv._wvWTEntryLimit(A.id, waits, async () => { throw new Error("WV-TEST: opened elsewhere"); });
                            }
                            assert.isTrue(await wvT.waitFor(() => !newOnes("zotero:reader").length, 10000, 50), "fixture: closed");
                            await wvT.sleep(LIMIT_MS + 700);   // fixed-wait: past the limit, where a window came back
                            assert.isFalse(wv._wvWTRestoreActive, "the tracking goes on");
                            assert.deepEqual([deck(), inRecord(), inStore()], [[], [], []], "it does not come back");
                            assert.deepEqual(pushed.filter((e) => e.kind === "readerWindow").map((e) => e.tabs.map((t) => t.itemID)), [[A.id, B.id, C.id]], "Recently Closed has them all");
                            release();
                            await openWindow(A);
                            assert.deepEqual(await settled(deck, [[A.id]]), [[A.id]], "the document opened again later: alone");
                        }));
                    }
                    finally { if (own) wv._wvClosedPush = push; else delete wv._wvClosedPush; }
                });
            }
        }

        it("another switch while the first document loads, past the limit: the session left has all, the next one its own", async function () {
            await whileHeld((release) => bySwitch(async () => {
                assert.isOk(await loading(), "fixture: the window");
                await pastLimit();
                assert.deepEqual(inRecord(), ALL_KEYS(), "recorded as the switch does");
                wv._wvTabSessionTearDown();
                assert.deepEqual([inRecord(), inStore()], [[], []], "nothing of it goes on");
                await wvT.waitFor(() => !newOnes("zotero:reader").length, 10000, 50);
                await wv._wvTabSessionReconstructReaderWindow({ kind: "reader", tabs: [A, C].map(rec), geom: null });
                release();
                const want = [[A.id, C.id].sort()];
                assert.deepEqual(await settled(deck, want), want);
            }));
        });

        it("a change of session that does not wait any more: a window still to open is in the record, and does not open later", async function () {
            await withOpen(async () => {}, LIMIT_MS, async () => {
                const done = wv._wvTabSessionReconstructReaderWindow({ kind: "reader", tabs: [A, B].map(rec), geom: null });
                assert.deepEqual(inRecord(), [[A.key, B.key].sort()]);
                wv._wvTabSessionTearDown();
                await done;   // it looks for the window for 3 s, over the limit
                assert.deepEqual([deck(), inRecord()], [[], []]);
            });
        });

        it("two windows with the same first document, which loads past the limit: each has its own tabs", async function () {
            const want = [[A.id, B.id].sort(), [A.id, C.id].sort()];
            await whileHeld((release) => withOpen((go) => go(), LIMIT_MS, async () => {
                for (const l of [[A, B], [A, C]]) await wv._wvTabSessionReconstructReaderWindow({ kind: "reader", tabs: l.map(rec), geom: null });
                await wvT.waitFor(() => !wv._wvWTRestoreActive, 15000, 50);
                assert.deepEqual(sorted(inStore()), want, "the records, while it loads");
                release();
                assert.deepEqual(await settled(() => sorted(deck()), want), want);
            }));
        });

        it("its first tab is a note: the window comes back with all its tabs", async function () {
            const want = [[A.id, B.id, note.id].sort()];
            await withOpen((go) => go(), 3000, async () => {
                await wv._wvTabSessionReconstructReaderWindow({ kind: "reader", tabs: [Object.assign(rec(note), { type: "note" }), rec(A), rec(B)], geom: null });
                assert.deepEqual(await settled(deck, want), want);
                assert.strictEqual(newOnes("zotero:reader")[0]._wvWT.tabs[0].itemID, note.id, "the note first");
            });
        });

        it("at a start, its first document was deleted: the window comes back with the others", async function () {
            const want = [[B.id, C.id].sort()], gone = 999999999, was = { ran: wv._wvUnclaimedReaderRestoreRan, heads: wv._wvOrphanReaderItemIDs, load: wv._wvWTRestoreLoadPromise };
            try {
                await restoring({ [gone]: entry(B, C) }, async () => {
                    wv._wvUnclaimedReaderRestoreRan = false; wv._wvOrphanReaderItemIDs = []; wv._wvWTRestoreLoadPromise = Promise.resolve(null);
                    await wv._wvWindowStoreRestoreUnclaimedReaderWindows();
                    assert.deepEqual(await settled(deck, want), want);
                    assert.strictEqual(notice(), "", "nothing to say: it is gone");
                });
            }
            finally { wv._wvUnclaimedReaderRestoreRan = was.ran; wv._wvOrphanReaderItemIDs = was.heads; wv._wvWTRestoreLoadPromise = was.load; }
        });

        it("a window that never comes: its entry is dropped at the limit, not before a disable stopped it", async function () {
            await withOpen(async () => {}, 400, async () => {
                await wv._wvTabSessionReconstructReaderWindow({ kind: "reader", tabs: [A].map(rec), geom: null });
                assert.isTrue(await wvT.waitFor(() => !wv._wvWTRestoreActive, 5000), "dropped: the tracking goes on");
                wv._wvTabSessionEntryMs = 1500;
                const again = wv._wvTabSessionReconstructReaderWindow({ kind: "reader", tabs: [A].map(rec), geom: null });
                await wvT.sleep(200);   // fixed-wait: the open has ended, the limit runs
                wv._wvTabSessionEntryTimersStop();   // as destroy() does
                await again;   // it looks for the window for 3 s, over the limit
                assert.isTrue(wv._wvWTRestoreActive, "nothing ran after it");
            });
        });
    });

    /** Runs `fn` with no main window, until Zotero.openMainWindow is called; returns how often it was. */
    const withoutMain = async (fn) => {
        const Z = /** @type {any} */ (Zotero), getMain = Z.getMainWindow, openMain = Z.openMainWindow;
        let opens = 0;
        Z.openMainWindow = () => { opens++; Z.getMainWindow = getMain; };
        Z.getMainWindow = () => null;
        try { await fn(); }
        finally { Z.getMainWindow = getMain; Z.openMainWindow = openMain; }
        return opens;
    };

    it("\"Hide Title Bar\" switched off with no main window: one opens, once, and the further tabs, a note's too, go there", async function () {
        const w = await openWindow(A);
        for (const i of [B, note]) assert.isOk(await wv._wvWTMountTab(w, i.id, { select: false, await: true }), "fixture: mounted in A's window");
        const want = { wins: [[A.id]], tabs: [B.id, note.id].sort() };
        let got;
        try {
            const opens = await withoutMain(async () => { Zotero.Prefs.set("weavero.compactTitleBarReader", false); got = await settled(() => ({ wins: newOnes("zotero:reader").map(itemsIn), tabs: tabs() }), want); });
            assert.strictEqual(opens, 1, "one main window opened");
            assert.deepEqual(got, want);
        }
        finally {
            // On again, it pulls the tabs back into A's window, a moment later: that was the next case's window.
            await wvT.lib().wvStoreRemove(wv._wvMigrationStorePath());
            Zotero.Prefs.set("weavero.compactTitleBarReader", true);
        }
    });
});
