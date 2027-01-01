/* global describe, it, before, after, beforeEach, afterEach, assert, IOUtils, Zotero, Services, wvT */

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
        await wvT.collectReaderWindows();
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

    // A second reading of 1.4.0, 2026-12-31 (02-13A n. 4): the note as a further tab of a window this start has already
    // brought back is not the saved window that begins with it.
    it("a saved window whose first tab is a note that another window, back before it, has too: both come back", async function () {
        const was = { ids: wv._wvOrphanReaderItemIDs, ran: wv._wvOrphanRestored }, want = [[A.id, note.id].sort(), [B.id, note.id].sort()];
        const w = await openWindow(A);
        assert.isOk(await wv._wvWTMountTab(w, note.id, { allowDuplicate: true, select: false, await: true }), "fixture: the note in the first window");
        try {
            await restoring({ [note.id]: entry(B) }, async () => {
                wv._wvOrphanReaderItemIDs = [note.id];
                wv._wvOrphanRestored = false;
                await wv._wvWindowStoreRestoreOrphanReaderWindows();
                await settled(deck, want);
            });
        }
        finally { wv._wvOrphanReaderItemIDs = was.ids; wv._wvOrphanRestored = was.ran; }
        assert.deepEqual(deck(), want);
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

    for (const loads of [false, true]) {
        it("closed with a tab that could not come back: Recently Closed has it too; reopened, " + (loads ? "it comes" : "it still cannot, and stays in the records"), async function () {
            const ids = (list) => list.map((t) => Number(t.itemID)).sort();
            const two = [[A.id, B.id].sort()], three = [[A.id, B.id, note.id].sort()];
            let fails = true;
            await whileNoteUnloaded(async () => { if (fails) throw new Error("WV-TEST: the library does not load"); }, () => restoring({ [A.id]: entry(note, B) }, async () => {
                const w = await openWindow(A);
                assert.deepEqual(await settled(deck, two), two, "fixture: the window without the note");
                w.close();
                assert.isTrue(await wvT.waitFor(() => !newOnes("zotero:reader").length, 10000, 100), "fixture: closed");
                const top = wv._wvClosedStack[wv._wvClosedStack.length - 1];
                assert.deepEqual(ids(top.tabs), three[0], "Reopen Closed Window's entry");
                const doc = await wv._wvRcLoad();
                const rc = await wvT.waitFor(() => doc.entries.find((e) => e.stack === top) || null, 5000, 100);
                assert.deepEqual(ids(rc.tabs), three[0], "Recently Closed's");
                fails = !loads;
                assert.isTrue(await wv._wvRcReopen(rc.id, win), "reopened");
                const want = loads ? three : two;
                assert.deepEqual(await settled(deck, want), want, loads ? "with the note" : "no empty editor");
                assert.deepEqual(keysIn(newOnes("zotero:reader")[0]), [A.key, B.key, note.key].sort(), "the session's record");
            }));
        });
    }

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
        const bySwitch = (fn, ms = LIMIT_MS) => withOpen((go) => go(), ms, async () => {
            await wv._wvTabSessionReconstructReaderWindow({ kind: "reader", tabs: [rec(A), Object.assign(rec(B), { groupId: "wv-saved-tabs-g" }), rec(C)], geom: null });
            return fn();
        });
        /** The same by a start: from the window store, by the start's own reopening. */
        const byStart = async (fn, ms = LIMIT_MS) => {
            const doc = { version: 1, windows: [{ kind: "reader", nativeItemID: A.id, extras: [{ itemID: B.id, pinned: false, grp: "wv-saved-tabs-g" }, { itemID: C.id, pinned: false, grp: null }], activeIndex: 0, order: [A.id, B.id, C.id] }] };
            const stubs = { _wvWindowStoreRead: async () => ({ status: "ok", doc }), _wvWindowStoreReadText: async () => JSON.stringify(doc),
                _wvEnforceAnchorSelectionFromStore: () => {}, _wvBootSelectionGuardStart: () => {}, _wvWTRestoreMs: ms };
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

        for (const [how, by] of /** @type {Array<[string, (fn: () => Promise<any>, ms?: number) => Promise<any>]>} */ ([["a session switch", bySwitch], ["a start", byStart]])) {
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
                        // "at" passes the limit by hand: the real one, before a window slow to load was there, left nothing to test.
                        }, when === "at" ? 5000 : LIMIT_MS));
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

        // A named session's reader window had no colour in its record: each switch gave it another (2026-12-26).
        const colour = (x) => [x._wvTitleGlyphIdx ?? x.glyph, !!(x._wvGlyphPicked ?? x.glyphPicked)];
        const readerRecs = () => wv._wvTabSessionCaptureWindows().filter((x) => x.kind === "reader");
        for (const [what, items] of /** @type {Array<[string, () => any[]]>} */ ([["with its tabs", () => [A, B]], ["with one document", () => [A]], ["that starts with a note", () => [note, A]]])) {
            it("a window " + what + " has its colour back", async function () {
                const w = await openWindow(A);
                for (const i of items()) if (i !== A) assert.isOk(await wv._wvWTMountTab(w, i.id, { select: false, await: true }), "fixture: mounted");
                w._wvTitleGlyphIdx = 5; w._wvGlyphPicked = true;
                const got = readerRecs()[0], order = items().map((i) => i.key);
                got.tabs.sort((x, y) => order.indexOf(x.itemKey) - order.indexOf(y.itemKey));
                assert.deepEqual(colour(got), [5, true], "the session's record");
                wv._wvTabSessionTearDown();
                assert.isTrue(await wvT.waitFor(() => !newOnes("zotero:reader").length, 10000, 50), "fixture: closed");
                const want = [items().map((i) => i.id).sort()];
                await withOpen((go) => go(), 3000, async () => {
                    await wv._wvTabSessionReconstructReaderWindow(JSON.parse(JSON.stringify(got)));
                    assert.deepEqual(await settled(deck, want), want);
                    assert.isTrue(await wvT.waitFor(() => !wv._wvWTRestoreActive, 10000), "the tracking goes on");
                    assert.deepEqual([colour(newOnes("zotero:reader")[0]), colour(readerRecs()[0])], [[5, true], [5, true]]);
                });
            });
        }

        it("one document, and no tab strip: the window has its colour back", async function () {
            const strip = wv._getCompactTitleBarReader, had = Object.prototype.hasOwnProperty.call(wv, "_getCompactTitleBarReader");
            wv._getCompactTitleBarReader = () => false;
            try { await withOpen((go) => go(), 3000, () => wv._wvTabSessionReconstructReaderWindow({ kind: "reader", tabs: [rec(A)], geom: null, glyph: 5, glyphPicked: true })); }
            finally { if (had) wv._getCompactTitleBarReader = strip; else delete wv._getCompactTitleBarReader; }
            assert.deepEqual(newOnes("zotero:reader").map(colour), [[5, true]]);
        });

        it("a window still to come, and one that does not come: the record keeps its colour", async function () {
            const saved1 = { kind: "reader", tabs: [A, B].map(rec), geom: null, glyph: 5, glyphPicked: true };
            await whileHeld((release) => withOpen((go) => go(), 5000, async () => {
                await wv._wvTabSessionReconstructReaderWindow(saved1);
                assert.isOk(await loading(), "fixture: the window");
                assert.deepEqual(readerRecs().map(colour), [[5, true]], "while its first document loads");
                release();
                await settled(deck, [[A.id, B.id].sort()]);
            }));
            wv._wvTabSessionTearDown();
            await wvT.waitFor(() => !newOnes("zotero:reader").length, 10000, 50);
            await withOpen(async () => { throw new Error("WV-TEST: refused"); }, 400, async () => {
                await wv._wvTabSessionReconstructReaderWindow(saved1);
                assert.isTrue(await wvT.waitFor(() => !wv._wvWTRestoreActive, 10000), "the tracking goes on");
                assert.deepEqual(readerRecs().map(colour), [[5, true]], "it did not come");
            });
        });

        it("the user opens another document during the switch: the saved place and size go to the saved window", async function () {
            let user = null, before = null;
            const size = (w) => [w.outerWidth, w.outerHeight];
            await withOpen(async (go, id) => {
                const r = await go();
                if (id === A.id && !user) { user = await openWindow(C); before = size(user); }
                return r;
            }, 3000, async () => {
                await wv._wvTabSessionReconstructReaderWindow({ kind: "reader", tabs: [rec(A)], geom: { x: 40, y: 40, w: 640, h: 480 } });
                await settled(deck, [[A.id], [C.id]]);
                const mineNow = newOnes("zotero:reader").find((w) => itemsIn(w).includes(A.id));
                assert.deepEqual({ user: size(user), saved: size(mineNow) }, { user: before, saved: [640, 480] });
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

        it("and with its sidebar as it was saved", async function () {
            const want = [[B.id, C.id].sort()], gone = 999999999;
            const sidebar = () => newOnes("zotero:reader").map((w) => { const r = w._wvWT && (w._wvWT.tabs.find((t) => t.native) || {}).reader; return r && r._internalReader ? wv._wvWTReaderSidebar(r) : null; })[0] || {};
            for (const sb of [{ open: true, width: 311 }, { open: false, width: 288 }]) {
                await restoring({ [gone]: Object.assign(entry(B, C), { sb }) }, async () => {
                    await wv._wvWTWindowWithoutHead(gone, wv._wvWTRestoreMap[gone]);
                    assert.deepEqual(await settled(deck, want), want, "fixture: the window is back");
                    await wvT.waitFor(() => sidebar().open === sb.open && sidebar().width === sb.width, 5000);
                    assert.deepEqual(sidebar(), sb);
                });
                for (const w of newOnes("zotero:reader")) w.close();
                await wvT.waitFor(() => !newOnes("zotero:reader").length, 10000);
            }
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

    // The start keeps what it reads under each window's first document: of two windows with the same one, the second took the
    // place of the first, which never came back, and the next save dropped it from the file (2026-12-24, found by reading).
    describe("two reader windows with the same first document, over a quit and a start", () => {
        const R = /** @type {any} */ (Zotero.Reader), ns = () => /** @type {any} */ (Zotero.Weavero);
        const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
        const byText = (l) => l.map((x) => JSON.stringify(x)).sort();
        /** Each window's documents in the order of its tabs. */
        const strips = () => byText(newOnes("zotero:reader").map((w) => ((w._wvWT && w._wvWT.tabs) || []).map((t) => t.itemID)));
        const inDoc = (doc) => byText(doc.windows.filter((e) => /^reader/.test(e.kind)).map((e) => e.order || (e.tabs || [{ itemID: e.nativeItemID }, ...e.extras]).map((t) => t.itemID)));
        const ids = (...lists) => byText(lists.map((l) => l.map((i) => i.id)));
        const tab = (i) => ({ itemID: i.id, pinned: false, grp: null });
        const orphan = (...items) => ({ kind: "reader-orphan", tabs: items.map(tab), activeIndex: 0, geom: null, sb: null });
        const anchored = (first, ...items) => ({ kind: "reader", nativeItemID: first.id, extras: items.map(tab), activeIndex: 0, nativePinned: false, nativeGrp: null, order: [first, ...items].map((i) => i.id), geom: null, sb: null });
        const stubbed = async (stubs, keep, fn) => {
            const real = {}, was = keep.map((k) => wv[k]);
            for (const k of Object.keys(stubs)) { if (own(wv, k)) real[k] = wv[k]; wv[k] = stubs[k]; }
            try { return await fn(); }
            finally {
                for (const k of Object.keys(stubs)) { if (k in real) wv[k] = real[k]; else delete wv[k]; }
                keep.forEach((k, i) => { wv[k] = was[i]; });
            }
        };
        /** What a quit now writes (tabs.ts, at quit-application-granted). */
        const quit = async () => {
            let written = null;
            const was = [ns()._quitting, ns()._storeFrozen];
            try {
                await stubbed({ _wvWindowStoreWrite: (d) => { written = d; }, _wvPinAnchorLastViewed: () => {}, _wvRcQuitDrop: () => {}, _wvClosedInSeries: [] }, ["_wvQuitting", "_wvWindowStoreFrozen"], () => wv._wvWindowStoreQuitFlush());
            }
            finally { [ns()._quitting, ns()._storeFrozen] = was; }
            return JSON.parse(JSON.stringify(written));
        };
        /** A start on that file: its steps for reader windows, in index.ts's order; then `fn`. */
        const start = (doc, fn, { opens = true, late = false } = {}) => stubbed({ _wvWindowStoreRead: async () => ({ status: "ok", doc }), _wvWindowStoreReadText: async () => JSON.stringify(doc), _wvEnforceAnchorSelectionFromStore: () => {}, _wvBootSelectionGuardStart: () => {} },
            ["_wvBootFocusedEntry", "_wvBootWindowStoreDoc", "_wvOrphanReaderItemIDs", "_wvWTRestoreLoadPromise", "_wvWTRestoreExpiryT", "_wvReaderPreemptRan", "_wvOrphanRestored", "_wvUnclaimedReaderRestoreRan"], async () => {
                wv._wvWTRestoreLoadPromise = null; wv._wvReaderPreemptRan = wv._wvOrphanRestored = wv._wvUnclaimedReaderRestoreRan = false;
                try {
                    await wv._wvWTLoadRestoreMap();
                    if (!opens) return await fn();
                    void wv._wvPreemptReaderWindowReopen();
                    void wv._wvWindowStoreRestoreOrphanReaderWindows();
                    await wvT.sleep(1500);   // fixed-wait: the start's own, before it looks for windows that did not come
                    const look = wv._wvWindowStoreRestoreUnclaimedReaderWindows();
                    if (!late) await look;   // `late`: an open the case holds back
                    return await fn();
                }
                finally { wv._wvWTRestoreMap = {}; wv._wvWTRestoreActive = false; }
            });
        const closeAll = async () => {
            for (const w of newOnes("zotero:reader")) w.close();
            // Off the list too: one closed and still listed counts as there.
            assert.isTrue(await wvT.waitFor(() => ![...Services.wm.getEnumerator("zotero:reader")].some((w) => !mine.has(w)), 10000, 50), "fixture: closed");
            wvT.purgeDeadReaders();
        };
        /** The documents of `want` that `record` does not hold, as often as wanted, whatever window has them there. */
        const notIn = (record, want) => { const have = record.flatMap((l) => JSON.parse(l)); return want.flatMap((l) => JSON.parse(l)).filter((i) => { const at = have.indexOf(i); if (at >= 0) have.splice(at, 1); return at < 0; }); };
        const record = () => inDoc({ windows: wv._wvWindowStoreCaptureReaderWindows() });
        /** The log says what each window should hold and what it holds, with what it keeps as missing and what the start still
         *  waits for, then the same after up to 30 s more: a tab late, never there, or lost, that is in no record (GitHub's
         *  macOS, Zotero 10, 2026-12-28: its log did not say which). */
        const told = async (what, want, got, before) => {
            const say = (s) => { const l = "[wv-test] saved tabs (" + what + "): " + s; try { Zotero.debug(l); } catch (e) {} try { if (typeof globalThis.debug === "function") globalThis.debug(l); } catch (e) {} };
            const id = (t) => t.itemID;
            const now = () => {
                const rec = record(), lost = notIn(rec, want), waiting = Object.entries(wv._wvWTRestoreMap || {}).map(([k, e]) => [Number(k), ...(e.extras || []).map(id)]);
                return JSON.stringify({ windows: newOnes("zotero:reader").map((w) => { const d = w._wvWT || {}; return { tabs: (d.tabs || []).map(id), missing: (d.missing || []).map(id) }; }), waiting, record: rec })
                    + (lost.length ? (waiting.length ? "; a window still waited for, not in the record yet: " : "; LOST, in no record: ") + JSON.stringify(lost) : "; every document is in the record");
            };
            const t0 = Date.now();
            say("A, B, C = " + [A, B, C].map((x) => x.id).join(", ") + "; open before the start " + JSON.stringify(before) + "; expected " + JSON.stringify(want) + "; found " + JSON.stringify(got));
            say("then: " + now());
            const came = await wvT.waitFor(() => (strips().join() === want.join() ? true : null), 30000, 200);
            say((came ? "all there" : "not all there") + " " + ((Date.now() - t0) / 1000).toFixed(1) + " s later: " + now());
        };
        const mount = async (w, ...items) => { for (const i of items) assert.isOk(await wv._wvWTMountTab(w, i.id, { allowDuplicate: true, select: false, await: true }), "fixture: mounted"); };
        const backAs = async (doc, want, ms = 20000) => {
            await start(doc, async () => {
                assert.deepEqual(await settled(strips, want, ms), want);
                assert.isTrue(await wvT.waitFor(() => !wv._wvWTRestoreActive, 10000), "the restore is over");
                assert.deepEqual(inDoc({ windows: wv._wvWindowStoreCaptureReaderWindows() }), want, "the next save has both");
            });
        };

        it("as a user makes them: the quit writes both, the start brings both back", async function () {
            const w1 = await openWindow(C);
            await mount(w1, A, B);
            wv._wvWTCloseTab(w1, w1._wvWT.tabs.find((t) => t.native).id);   // the tab the window was opened on
            await R.open(A.id, null, { openInWindow: true, allowDuplicate: true });
            const w2 = await wvT.waitFor(() => newOnes("zotero:reader").find((w) => w !== w1 && w._wvWT && w._wvWT.tabs.some((t) => t.native && t.reader && t.reader._internalReader)) || null, 20000, 100);
            assert.isTrue(!!w2, "fixture: a second window");
            await mount(w2, C);
            const want = ids([A, B], [A, C]);
            assert.deepEqual(strips(), want, "fixture: the same document first");
            const doc = await quit();
            assert.deepEqual(inDoc(doc), want, "in the file");
            await closeAll();
            await backAs(doc, want);
        });

        it("a start with the window still there, its own first tab closed (an update of the plugin): not opened a second time", async function () {
            const w = await openWindow(C), want = ids([A, B]), real = R.open, had = own(R, "open"), opened = [];
            await mount(w, A, B);
            wv._wvWTCloseTab(w, w._wvWT.tabs.find((t) => t.native).id);
            const doc = await quit();
            assert.deepEqual([strips(), inDoc(doc), doc.windows.filter((e) => /^reader/.test(e.kind)).map((e) => e.kind)], [want, want, ["reader-orphan"]], "fixture: one window, without its own first tab");
            R.open = function (id) { opened.push(id); return real.apply(R, arguments); };
            try {
                await start(doc, async () => {
                    assert.deepEqual({ strips: await settled(strips, want), opened }, { strips: want, opened: [] });
                    assert.isTrue(await wvT.waitFor(() => !wv._wvWTRestoreActive, 10000), "the restore is over");
                });
            }
            finally { if (had) R.open = real; else delete R.open; }
        });

        for (const [how, windows, want] of /** @type {Array<[string, () => any[], () => string[]]>} */ ([
            ["", () => [orphan(A, B), anchored(A, C)], () => ids([A, B], [A, C])],
            [", one with only that document", () => [anchored(A, B), orphan(A)], () => ids([A, B], [A])],
            [", which is a note", () => [orphan(note, A), orphan(note, B)], () => ids([note, A], [note, B])],
        ])) it("a quit before the start has brought them back" + how + ": the file still has both, and the next start too", async function () {
            const doc = await start({ version: 4, windows: windows() }, quit, { opens: false });
            assert.deepEqual(inDoc(doc), want());
            await backAs(doc, want());
        });

        // The one that comes second waits under another of its documents, or its own first one is a further tab of the first:
        // that was taken for the second's window, and the closing of the first's own tab hid the second (2026-12-25).
        // Weavero waits 30 s for a window, then keeps what did not come in the records. On a machine so slow that the document
        // held back here opens after that, the windows may differ: every document must be in the record all the same.
        for (const [what, windows, want, closed] of /** @type {Array<[string, () => any[], () => string[], () => string[]]>} */ ([
            ["AB and ABC", () => [anchored(A, B), anchored(A, B, C)], () => ids([A, B], [A, B, C]), () => ids([B], [A, B, C])],
            ["AB and AB", () => [anchored(A, B), orphan(A, B)], () => ids([A, B], [A, B]), () => ids([B], [A, B])],
            ["AB and BC, not the same first", () => [anchored(A, B), anchored(B, C)], () => ids([A, B], [B, C]), () => ids([B], [B, C])],
        ])) for (const close of [false, true]) it("the second is slow to open (" + what + ")" + (close ? ", the first one's own tab closed meanwhile" : "") + ": the file and the session have both, and it comes with its tabs", async function () {
            this.timeout(180000);
            const open = R.open, had = own(R, "open"), all = close ? closed() : want(), first = ids([A, B])[0], before = strips();
            const t0 = Date.now(), LIMIT = typeof wv._wvWTRestoreMs === "number" ? wv._wvWTRestoreMs : 30000, name = what + (close ? ", its own tab closed" : "");
            let asked = false, opened = 0;   // the open held back: whether it was asked for, when it had ended
            let release = () => {};
            const gate = new Promise((r) => { release = () => r(undefined); });
            R.open = async function (id) {
                if (id !== B.id) return open.apply(R, arguments);
                asked = true;
                await gate;
                try { return await open.apply(R, arguments); }
                finally { opened = opened || Date.now(); }
            };
            const session = () => byText(wv._wvTabSessionCaptureWindows().filter((w) => w.kind === "reader").map((w) => w.tabs.map((t) => Zotero.Items.getIDFromLibraryAndKey(t.libraryID, t.itemKey))));
            try {
                await start({ version: 4, windows: windows() }, async () => {
                    const got = /** @type {any} */ ({});
                    try {
                        assert.isTrue(await wvT.waitFor(() => strips().join() === first, 15000, 50), "fixture: the first is there alone: " + strips());
                        await wvT.sleep(500);   // fixed-wait: what the start's look for missing windows would drop is dropped
                        if (close) { const w = newOnes("zotero:reader")[0]; wv._wvWTCloseTab(w, w._wvWT.tabs.find((t) => t.native).id); }
                        Object.assign(got, { quit: inDoc(await quit()), session: session() });
                        release();
                        got.back = await settled(strips, all, LIMIT + 15000);
                        assert.isTrue(await wvT.waitFor(() => !wv._wvWTRestoreActive, 10000), "the restore is over");
                        got.save = record();
                        if (got.back.join() !== all.join() && asked && (!opened || opened - t0 > LIMIT)) {
                            await told(name + ", a machine slower than Weavero's limit", all, got, before);
                            assert.deepEqual({ quit: got.quit, session: got.session, lost: notIn(got.save, all) }, { quit: all, session: all, lost: [] });
                            return;
                        }
                        assert.deepEqual(got, { quit: all, session: all, back: all, save: all });
                    }
                    catch (e) { release(); await told(name, got.quit ? all : want(), got, before).catch(() => {}); throw e; }
                }, { late: true });
            }
            finally { release(); if (had) R.open = open; else delete R.open; }
        });

        for (const [what, windows, want] of /** @type {Array<[string, () => any[], () => string[]]>} */ ([
            ["one of them has only that document", () => [anchored(A, B), orphan(A)], () => ids([A, B], [A])],
            ["the other document of one is a note", () => [anchored(A, B), orphan(A, note)], () => ids([A, B], [A, note])],
            ["that document is a note", () => [orphan(note, A), orphan(note, B)], () => ids([note, A], [note, B])],
        ])) it(what + ": both come back", async function () { await backAs({ version: 4, windows: windows() }, want()); });

        // reader.ts _wvWindowStoreRestoreOrphanReaderWindows took any window with that document as its own tab for the saved one.
        for (const quick of [true, false]) it("the user opens its first document in a window before it comes" + (quick ? ", still loading" : "") + ": none of its tabs is lost", async function () {
            const NAME = "_wvWindowStoreRestoreOrphanReaderWindows", real = wv[NAME];
            await stubbed({ [NAME]: async function () {
                const opening = R.open(A.id, null, { openInWindow: true });
                if (!quick) { await opening; await wvT.waitFor(() => strips().length || null, 10000, 50); await wvT.sleep(1500); }   // fixed-wait: Weavero's own wiring of the window
                else await wvT.waitFor(() => newOnes("zotero:reader").length || null, 10000, 10);
                return real.apply(wv, arguments);
            } }, [], () => start({ version: 4, windows: [orphan(A, B, C)] }, async () => {
                const all = () => Array.from(new Set(newOnes("zotero:reader").flatMap((w) => ((w._wvWT && w._wvWT.tabs) || []).map((t) => t.itemID)))).sort();
                const want = [A, B, C].map((i) => i.id).sort();
                // On a slow Mac (1.3.17, 2027-01-01) the window stood there with no tab at all: how far it had come, and whether the records have its tabs.
                const far = () => JSON.stringify({ windows: newOnes("zotero:reader").map((w) => ({ at: String(w.location), ready: w.document.readyState, strip: !!w._wvWT, waits: !!wv._wvWTComingOf(w), readers: (R._readers || []).filter((x) => x._window === w).map((x) => [x.itemID, !!x._iframe, x._iframe === w.document.getElementById("reader"), !!x._internalReader]) })), records: inDoc({ windows: wv._wvWindowStoreCaptureReaderWindows() }) });
                const got = await settled(all, want);
                assert.deepEqual(got, want, "windows: " + strips() + (JSON.stringify(got) === JSON.stringify(want) ? "" : " " + far()));
                assert.isTrue(await wvT.waitFor(() => !wv._wvWTRestoreActive, 10000), "the restore is over");
            }));
        });

        // The second one was put into the first one's window: one window came back, at the second's place (review of dev.341,
        // 2026-12-26). It takes a window before it in the list, during which the first gets its note: held here.
        it("the first tab of the second is a note the first has already: each has its own tabs, place, groups and pins, and what is missing from the first stays in the records", async function () {
            const I = /** @type {any} */ (Zotero.Items), getAsync = I.getAsync, had = own(I, "getAsync"), groups = wv._tabGroupsGet();
            let release = () => {}, held = false;
            const gate = new Promise((r) => { release = () => r(undefined); });
            I.getAsync = async function (id) { if (id === note.id && !held) { held = true; await gate; } return getAsync.apply(I, arguments); };
            const places = [];
            try {
                const g1 = wv._tabGroupCreate("WV-TEST first", "blue").id, g2 = wv._tabGroupCreate("WV-TEST second", "red").id;
                const stamped = (i, grp, pinned = false) => ({ itemID: i.id, pinned, grp });
                const doc = { version: 4, windows: [
                    Object.assign(anchored(A, note), { extras: [stamped(note, g1)], geom: { x: 11, y: 11, w: 700, h: 500 } }),
                    Object.assign(orphan(note, B), { tabs: [stamped(note, null, true), stamped(B, g2)], geom: { x: 22, y: 22, w: 700, h: 500 } }) ] };
                const tabsOf = (w) => w._wvWT.tabs.map((t) => [t.itemID, t.wvGroupId || null, !!t.pinned]);
                await stubbed({ _wvApplyWindowGeom: (w, g) => { if (g) places.push([w, g.x]); } }, [], () => start(doc, async () => {
                    assert.isTrue(await wvT.waitFor(() => strips().join() === ids([A, note]).join(), 20000, 50), "fixture: the first has the note: " + strips());
                    assert.isTrue(held, "fixture: the second still waits");
                    const w1 = newOnes("zotero:reader")[0];
                    w1._wvWT.missing = [stamped(C, null)];   // as a document that could not come back
                    release();
                    const want = ids([A, note], [note, B]);
                    assert.deepEqual(await settled(strips, want, 30000), want);
                    assert.isTrue(await wvT.waitFor(() => !wv._wvWTRestoreActive, 10000), "the restore is over");
                    const w2 = newOnes("zotero:reader").find((w) => w !== w1);
                    assert.deepEqual(tabsOf(w1), [[A.id, null, false], [note.id, g1, false]], "the first's groups and pins");
                    assert.deepEqual(tabsOf(w2), [[note.id, null, true], [B.id, g2, false]], "the second's");
                    assert.deepEqual([w1, w2].map((w) => places.filter((p) => p[0] === w).map((p) => p[1])), [[11], [22]], "each at its place");
                    assert.deepEqual(inDoc({ windows: wv._wvWindowStoreCaptureReaderWindows() }), ids([A, note, C], [note, B]), "the next save has both, and what is missing");
                }));
            }
            finally { release(); if (had) I.getAsync = getAsync; else delete I.getAsync; places.length = 0; wv._tabGroupsSet(groups); }
        });

        // Zotero opens no reader window on a note: one whose first tab is a note is opened on another document, its helper,
        // which closes once the note is there. When the helper did not come up, the saved window was dropped and the
        // helper's own window stayed (review of dev.341, 2026-12-26).
        describe("the first tab is a note, and the document that helps open the window", () => {
            const HELPER_MS = 45000;   // the wait for a helper that does not come up, twice at most
            let gone, stack;
            before(async () => {
                gone = await wvT.createTestPDFItem("wv-saved-tabs-gone");
                await IOUtils.remove(await gone.getFilePathAsync());
            });
            beforeEach(() => { stack = (wv._wvClosedStack || []).length; if (wv._wvDeckHelperFailed) wv._wvDeckHelperFailed.clear(); });
            after(() => wvT.erase(gone));
            /** Runs `fn` with these documents chosen to help, one after the other, then none. */
            const helpedBy = (items, fn) => { const left = items.slice(); return stubbed({ _wvPickNoteDeckAnchor: async () => { const i = left.shift(); return i ? i.id : null; } }, [], fn); };
            /** Runs `fn` while Reader.open of `item` takes `ms` more. */
            const slow = async (item, ms, fn) => {
                const open = R.open, had = own(R, "open");
                R.open = async function (id) { if (id === item.id) await wvT.sleep(ms); return open.apply(R, arguments); };
                try { return await fn(); }
                finally { if (had) R.open = open; else delete R.open; }
            };
            const nothingElse = () => {
                assert.lengthOf(newOnes("zotero:note"), 0, "no note window besides");
                assert.lengthOf(wv._wvClosedStack || [], stack, "the helper's window is not one the user closed");
            };

            it("it does not come up: the window comes back on its other documents, with the note", async function () {
                await helpedBy([gone], () => backAs({ version: 4, windows: [orphan(note, A, B)] }, ids([note, A, B]), HELPER_MS));
                nothingElse();
            });

            it("it does not come up, and the window has only the note: another document helps", async function () {
                await helpedBy([gone, C], () => backAs({ version: 4, windows: [orphan(note)] }, ids([note]), HELPER_MS));
                nothingElse();
            });

            it("no document helps, and the window has only the note: in Zotero's own note window, and it stays in the records", async function () {
                await helpedBy([gone], () => start({ version: 4, windows: [orphan(note)] }, async () => {
                    assert.isTrue(await wvT.waitFor(() => newOnes("zotero:note").length === 1 && !newOnes("zotero:reader").length, HELPER_MS, 200), "the note is shown, and nothing else stands");
                    assert.isTrue(await wvT.waitFor(() => !wv._wvWTRestoreActive, 10000), "the restore is over");
                    assert.deepEqual(inDoc({ windows: wv._wvWindowStoreCaptureReaderWindows() }), ids([note]), "the next save has it");
                }));
            });

            it("it takes long to open: the window comes all the same, and nothing else stands", async function () {
                await slow(C, 6000, () => helpedBy([C], () => backAs({ version: 4, windows: [orphan(note, A)] }, ids([note, A]), HELPER_MS)));
                nothingElse();
            });

            it("it takes longer than the start's limit: the window comes once", async function () {
                await slow(C, 4000, () => helpedBy([C], () => stubbed({ _wvWTRestoreMs: 1000 }, [], () => backAs({ version: 4, windows: [orphan(note, A)] }, ids([note, A]), HELPER_MS))));
                nothingElse();
            });

            // Zotero 10 has one reader window for a document: asked for meanwhile, the helper's window is the user's too. It
            // was closed, or its document was, with no record (master's reading of 0667ee5904, 2026-12-26).
            for (const [when, how] of /** @type {Array<[string, (user: () => Promise<any>, go: () => Promise<any>) => Promise<any>]>} */ ([
                ["before it opens", async (user, go) => { await user(); return go(); }],
                ["just after it opened", async (user, go) => { const r = await go(); await user(); return r; }],
                ["while it takes longer than the wait", async (user, go) => {
                    await user();
                    await wvT.sleep(31000);   // fixed-wait: past the 30 s a helper has to open
                    return go();
                }],
            ])) it("the user opens it in a window " + when + ": that window stays, and the saved one comes besides", async function () {
                const open = R.open, had = own(R, "open"), want = ids([C], [note, A]);
                let first = true;
                R.open = async function (id) {
                    if (id !== C.id || !first) return open.apply(R, arguments);
                    first = false;
                    return how(() => open.call(R, C.id, null, { openInWindow: true }), () => open.apply(R, arguments));
                };
                try {
                    await helpedBy([C], () => backAs({ version: 4, windows: [orphan(note, A)] }, want, HELPER_MS));
                    await wvT.sleep(4000);   // fixed-wait: a helper that comes late would close it here
                    assert.deepEqual(strips(), want, "later too");
                    assert.isFalse(newOnes("zotero:reader").some((w) => w.document.documentElement.style.visibility === "hidden"), "each is shown");
                }
                finally { if (had) R.open = open; else delete R.open; }
                nothingElse();
            });

            it("the user opens it while the note goes into its window: the document stays, beside the note", async function () {
                const mountTab = wv._wvWTMountTab;
                let asked = false;
                await helpedBy([C], () => stubbed({ _wvWTMountTab: async function () {
                    if (arguments[1] === note.id && !asked) { asked = true; await R.open(C.id, null, {}); }
                    return mountTab.apply(wv, arguments);
                } }, [], () => backAs({ version: 4, windows: [orphan(note, A)] }, ids([C, note, A]), HELPER_MS)));
                assert.isTrue(asked, "fixture: asked for");
                nothingElse();
            });

            for (const [what, helpers] of /** @type {Array<[string, () => any[]]>} */ ([["comes up", () => [C]], ["does not come up", () => [gone]]])) it("it " + what + ": the window has its colour back", async function () {
                const saved = Object.assign(orphan(note, A), { glyph: 5, glyphPicked: true });
                await helpedBy(helpers(), () => start({ version: 4, windows: [saved] }, async () => {
                    assert.deepEqual(await settled(strips, ids([note, A]), HELPER_MS), ids([note, A]));
                    assert.isTrue(await wvT.waitFor(() => !wv._wvWTRestoreActive, 10000), "the restore is over");
                    const w = newOnes("zotero:reader")[0], e = wv._wvWindowStoreCaptureReaderWindows()[0];
                    assert.deepEqual({ window: [w._wvTitleGlyphIdx, !!w._wvGlyphPicked], saved: [e.glyph, !!e.glyphPicked] }, { window: [5, true], saved: [5, true] });
                }));
            });
        });
    });

    // Zotero 10 has one reader window for a document, and Reader.open gives it back whatever `allowDuplicate` says: what moved
    // tabs to a "new" window took the one the user had (2026-12-26, master's review of notehead145).
    describe("tabs moved to a new window, and the user's own windows", () => {
        const R = /** @type {any} */ (Zotero.Reader), own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
        const Z = () => win.Zotero_Tabs;
        let note2;
        before(async () => {
            note2 = new Zotero.Item("note");
            note2.libraryID = Zotero.Libraries.userLibraryID;
            note2.setNote("<p>WV-TEST saved tabs 2</p>");
            await note2.saveTx();
        });
        beforeEach(() => { if (wv._wvDeckHelperFailed) wv._wvDeckHelperFailed.clear(); });
        afterEach(async () => {
            await wvT.closeMainWindowsBut([win]);
            for (const i of [note, note2]) { const t = tabOf(i.id); if (t) Z().close(t.id); }
        });
        after(() => wvT.erase(note2));
        const sets = (...lists) => lists.map((l) => l.map((i) => i.id).sort()).sort((x, y) => JSON.stringify(x) < JSON.stringify(y) ? -1 : 1);
        const decks = () => deck().sort((x, y) => JSON.stringify(x) < JSON.stringify(y) ? -1 : 1);
        const notesOpen = () => newOnes("zotero:note").map((w) => w.name).sort();
        /** `item` in a tab of main window `w`, its page loaded or not. */
        const tabIn = async (w, item, live) => {
            const { id } = w.Zotero_Tabs.add({ type: item.isNote() ? "note-unloaded" : "reader-unloaded", title: "WV", data: { itemID: item.id }, select: false });
            if (live) {
                w.Zotero_Tabs.select(id);
                assert.isOk(await wvT.waitFor(() => (R._readers || []).find((r) => { try { return r.tabID === id && r._window === w && r._internalReader && r._iframeWindow; } catch (e) { return false; } }) || null, 20000, 100), "fixture: the tab is live");
            }
            return id;
        };
        /** The user's window of A, and what is theirs in it. */
        const usersA = async () => {
            const w = await openWindow(A), r = R._readers.find((x) => x._window === w), page = r._iframe.contentWindow;
            w._wvTitleGlyphIdx = 5; w._wvGlyphPicked = true;
            const state = () => ({ open: !w.closed, listed: R._readers.includes(r), page: !w.closed && r._iframe.contentWindow === page,
                colour: w._wvTitleGlyphIdx, place: w.closed ? null : [w.screenX, w.screenY, w.outerWidth, w.outerHeight] });
            return { w, state, was: state() };
        };
        const moveToNewWindow = (id) => { const t = Z()._tabs.find((x) => x.id === id); return Z().tabHooks.moveToNewWindow.reader(t, Z()._tabs.indexOf(t)); };

        it("a tab of a document that has a window: the tab goes, that window is left as it was", async function () {
            const id = await tabIn(win, A, true), user = await usersA();
            await moveToNewWindow(id);
            assert.deepEqual(await settled(decks, sets([A])), sets([A]));
            assert.isNull(tabOf(A.id), "the tab went");
            assert.deepEqual(user.state(), user.was);
        });

        it("several tabs, the first of a document that has a window: a new window has them, that one is left as it was", async function () {
            const ids = [await tabIn(win, A, true), await tabIn(win, B, true)], user = await usersA();
            wv._wvMainTearOffTabs(win, ids);
            assert.deepEqual(await settled(decks, sets([A], [A, B])), sets([A], [A, B]));
            assert.deepEqual(tabs(), [], "the tabs went");
            assert.deepEqual(user.state(), user.was);
        });

        it("the user opens the document in a window while a slow one comes for its tab: that window stays", async function () {
            const id = await tabIn(win, A, true), open = R.open, had = own(R, "open");
            let given = null, first = true;
            R.open = async function (itemID) {
                const r = await open.apply(R, arguments);
                if (itemID !== A.id || !first) return r;
                first = false;
                // Its window shell is not ready for 13 s, over the 90 looks of 120 ms.
                let v = r._popupset;
                Object.defineProperty(r, "_popupset", { configurable: true, get: () => undefined, set: (x) => { v = x; } });
                void wvT.sleep(13000).then(() => { delete r._popupset; r._popupset = v; });   // fixed-wait: over the tear-off's own limit
                void wvT.sleep(1000).then(/* fixed-wait: while the tear-off waits */ async () => { given = (await open.call(R, A.id, null, { openInWindow: true }))._window; });
                return r;
            };
            try {
                await moveToNewWindow(id);
                await wvT.sleep(14000);   // fixed-wait: past the time a slow window has, where it was closed
            }
            finally { if (had) R.open = open; else delete R.open; }
            assert.isOk(given, "fixture: the user was given a window");
            assert.isFalse(given.closed, "it is still there");
            assert.deepEqual([decks(), tabOf(A.id)], [sets([A]), null]);
        });

        for (const live of [false, true]) {
            const how = live ? " (its page loaded)" : "";
            it("a main window made a reader window" + how + ", its first document has a window: that one is left as it was", async function () {
                const user = await usersA(), M = await wvT.openMainWindow();
                assert.isOk(M, "fixture: a second main window");
                await tabIn(M, A, live); await tabIn(M, B, false);
                await wv._wvConvertMainWindowToReader(M);
                assert.deepEqual(await settled(decks, sets([A], [A, B])), sets([A], [A, B]));
                assert.isTrue(M.closed, "the main window went");
                assert.deepEqual(user.state(), user.was);
            });

            it("a main window made a reader window" + how + ", each document has a window: its note goes there, and it keeps its place and colour", async function () {
                const user = await usersA(), M = await wvT.openMainWindow();
                assert.isOk(M, "fixture: a second main window");
                await tabIn(M, A, live); await tabIn(M, note, false);
                await wv._wvConvertMainWindowToReader(M);
                assert.deepEqual(await settled(decks, sets([A, note])), sets([A, note]));
                assert.isTrue(M.closed, "the main window went");
                assert.deepEqual(user.state(), user.was);
            });
        }

        /** Runs `fn` while `item`'s file is found 7 s later: its window opens, its page and tab strip wait. */
        const lateFile = async (item, fn) => {
            const path = item.getFilePathAsync, had = own(item, "getFilePathAsync");
            item.getFilePathAsync = async function () { await wvT.sleep(7000); return path.apply(item, arguments); };   // fixed-wait: over the 4 s the strip had
            try { return await fn(); }
            finally { if (had) item.getFilePathAsync = path; else delete item.getFilePathAsync; }
        };

        // It stopped half-way: the first document in the new window, the others still in the main one (a slow disk, 2026-12-26).
        it("a main window made a reader window, its first document slow to load: all its tabs come, and it goes", async function () {
            const M = await wvT.openMainWindow();
            assert.isOk(M, "fixture: a second main window");
            for (const i of [A, B, note]) await tabIn(M, i, false);
            await lateFile(A, async () => {
                await wv._wvConvertMainWindowToReader(M);
                assert.deepEqual(await settled(decks, sets([A, B, note])), sets([A, B, note]));
                assert.isTrue(M.closed, "the main window went");
            });
        });

        const helper = async (item, fn) => {
            const pick = wv._wvPickNoteDeckAnchor, had = own(wv, "_wvPickNoteDeckAnchor");
            wv._wvPickNoteDeckAnchor = async () => item.id;
            try { return await fn(); }
            finally { if (had) wv._wvPickNoteDeckAnchor = pick; else delete wv._wvPickNoteDeckAnchor; }
        };

        it("notes only, and the user opens a document meanwhile: the notes have a window of their own", async function () {
            const ids = [await tabIn(win, note, false), await tabIn(win, note2, false)], open = R.open, had = own(R, "open");
            R.open = async function (id) { if (id === B.id) await wvT.sleep(3000); return open.apply(R, arguments); };   // fixed-wait: the note's window is slow to come
            try {
                await helper(B, async () => {
                    wv._wvMainTearOffTabs(win, ids);
                    await open.call(R, C.id, null, { openInWindow: true });
                    assert.deepEqual(await settled(decks, sets([C], [note, note2])), sets([C], [note, note2]));
                });
            }
            finally { if (had) R.open = open; else delete R.open; }
        });

        it("notes only, the first is in a window already: the others join it, none is lost", async function () {
            const w = await openWindow(A);
            assert.isOk(await wv._wvWTMountTab(w, note.id, { select: false, await: true }), "fixture: mounted");
            const ids = [await tabIn(win, note, false), await tabIn(win, note2, false)];
            await helper(B, async () => {
                wv._wvMainTearOffTabs(win, ids);
                assert.deepEqual(await settled(decks, sets([A, note, note2]), 40000), sets([A, note, note2]));
            });
        });

        it("notes only, in Zotero's own note windows: each has one, none is lost", async function () {
            const ids = [await tabIn(win, note, false), await tabIn(win, note2, false)];
            Zotero.Prefs.set("weavero.noteOpenInDeckWindow", false);
            try {
                wv._wvMainTearOffTabs(win, ids);
                const want = [note, note2].map((i) => "zotero-note-" + i.id).sort();
                assert.deepEqual(await settled(notesOpen, want), want);
            }
            finally { Zotero.Prefs.set("weavero.noteOpenInDeckWindow", true); }
        });

        it("a document slow to open, and the user opens a note window meanwhile: the tabs all come", async function () {
            const ids = [await tabIn(win, A, false), await tabIn(win, B, false)], open = R.open, had = own(R, "open");
            R.open = async function (id) { if (id === A.id) await wvT.sleep(8000); return open.apply(R, arguments); };   // fixed-wait: over the 6 s a note window had
            try {
                wv._wvMainTearOffTabs(win, ids);
                await wv._wvNotesOpenStock()(note.id, undefined, { openInWindow: true });
                assert.deepEqual(await settled(decks, sets([A, B])), sets([A, B]));
            }
            finally { if (had) R.open = open; else delete R.open; }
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
