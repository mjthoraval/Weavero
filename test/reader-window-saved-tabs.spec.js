/* global describe, it, before, after, afterEach, assert, Zotero, Services, wvT */

// Two saved reader windows that have the same document come back both, each with its tabs (Zotero 9/10).
// Zotero 11 has no reader windows (wvT.NATIVE_RETIRED).

describe("Weavero — no saved tab of a reader window is lost", function () {
    this.timeout(120000);
    const PREFS = ["weavero.enableTabsAndWindows", "weavero.compactTitleBar", "weavero.compactTitleBarReader", "weavero.noteOpenInDeckWindow"];
    let wv, win, A, B, C, note, saved, mine;
    const windowsOf = (type) => { const out = []; const en = Services.wm.getEnumerator(type); while (en.hasMoreElements()) out.push(en.getNext()); return out.filter((w) => !w.closed); };
    const itemsIn = (w) => (Zotero.Reader._readers || []).filter((r) => { try { return r._window === w; } catch (e) { return false; } }).map((r) => r.itemID);
    const newOnes = (type) => windowsOf(type).filter((w) => !mine.has(w));
    const tabOf = (id) => win.Zotero_Tabs._tabs.find((t) => t.data && t.data.itemID === id) || null;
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
        wvT.lib().wvClearTimeout(wv._wvWTRestoreExpiryT);   // the 30 s limit of the plugin's own start: it would empty a case's map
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
        for (const b of win.document.querySelectorAll(".wv-notice-toast")) wvT.lib().wvNoticeClose(b);   // not in the middle of a later spec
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
                finally {
                    // The start's own 30 s limit empties the whole map: one left running did so in the middle of a later case.
                    wvT.lib().wvClearTimeout(wv._wvWTRestoreExpiryT);
                    wv._wvWTRestoreMap = {}; wv._wvWTRestoreActive = false;
                }
            });
        const closeAll = async () => {
            for (const w of newOnes("zotero:reader")) w.close();
            // Off the list too: one closed and still listed counts as there.
            assert.isTrue(await wvT.waitFor(() => ![...Services.wm.getEnumerator("zotero:reader")].some((w) => !mine.has(w)), 10000, 50), "fixture: closed");
            wvT.purgeDeadReaders();
        };
        const mount = async (w, ...items) => { for (const i of items) assert.isOk(await wv._wvWTMountTab(w, i.id, { allowDuplicate: true, select: false, await: true }), "fixture: mounted"); };
        const backAs = async (doc, want) => {
            await start(doc, async () => {
                assert.deepEqual(await settled(strips, want), want);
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
        for (const [what, windows, want, closed] of /** @type {Array<[string, () => any[], () => string[], () => string[]]>} */ ([
            ["AB and ABC", () => [anchored(A, B), anchored(A, B, C)], () => ids([A, B], [A, B, C]), () => ids([B], [A, B, C])],
            ["AB and AB", () => [anchored(A, B), orphan(A, B)], () => ids([A, B], [A, B]), () => ids([B], [A, B])],
            ["AB and BC, not the same first", () => [anchored(A, B), anchored(B, C)], () => ids([A, B], [B, C]), () => ids([B], [B, C])],
        ])) for (const close of [false, true]) it("the second is slow to open (" + what + ")" + (close ? ", the first one's own tab closed meanwhile" : "") + ": the file has both, and it comes with its tabs", async function () {
            const open = R.open, had = own(R, "open"), all = close ? closed() : want(), first = ids([A, B])[0];
            let release = () => {};
            const gate = new Promise((r) => { release = () => r(undefined); });
            R.open = async function (id) { if (id === B.id) await gate; return open.apply(R, arguments); };
            try {
                await start({ version: 4, windows: windows() }, async () => {
                    assert.isTrue(await wvT.waitFor(() => strips().join() === first, 15000, 50), "fixture: the first is there alone: " + strips());
                    await wvT.sleep(500);   // fixed-wait: what the start's look for missing windows would drop is dropped
                    if (close) { const w = newOnes("zotero:reader")[0]; wv._wvWTCloseTab(w, w._wvWT.tabs.find((t) => t.native).id); }
                    const got = { quit: inDoc(await quit()) };
                    release();
                    got.back = await settled(strips, all);
                    assert.isTrue(await wvT.waitFor(() => !wv._wvWTRestoreActive, 10000), "the restore is over");
                    got.save = inDoc({ windows: wv._wvWindowStoreCaptureReaderWindows() });
                    assert.deepEqual(got, { quit: all, back: all, save: all });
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
                assert.deepEqual(await settled(all, want), want, "windows: " + strips());
                assert.isTrue(await wvT.waitFor(() => !wv._wvWTRestoreActive, 10000), "the restore is over");
            }));
        });
    });
});
