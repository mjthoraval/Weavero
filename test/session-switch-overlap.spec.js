/* global describe, it, before, after, afterEach, assert, Zotero, wvT */

// A session switch records the workspace it leaves, then takes it down (review
// 2026-12-23, r3-itempane findings 1 and 2):
//  - a tab whose group library is not loaded yet was left out of that record
//    (Zotero.Items.get throws for it), and the switch then closed it;
//  - a second switch, or New Session, asked during the first recorded the half-built
//    workspace into the session being left; on Zotero 10 the extra windows still to
//    come of the first joined the second's.

describe("Weavero — a session switch keeps every tab of the session it leaves", function () {
    this.timeout(150000);
    let wv, win, items = [], doc0, pins0;
    const native = () => !!wvT.nativeWindows();
    const Z = /** @type {any} */ (Zotero);
    const tabsOf = (w, id) => (w && !w.closed && w.Zotero_Tabs) ? w.Zotero_Tabs._tabs.filter(t => t.data && t.data.itemID === id) : [];
    const open = id => Zotero.getMainWindows().some(w => tabsOf(w, id).length > 0);
    const sess = id => wv._wvTabSessionList().find(s => s.id === id);
    const keysOf = s => (s.windows || []).flatMap(w => (w.tabs || []).map(t => t.itemKey)).sort();
    const K = (...n) => n.map(i => items[i].key).sort();
    const rec = i => ({ type: "reader", title: "t" + i, libraryID: items[i].libraryID, itemKey: items[i].key, location: null, selected: true });
    /** A session of one main window per entry of `wins` (item indexes). */
    const S = (id, wins, extra) => ({ id, name: id, created: 1, modified: 1, lastUsed: 1, tabGroups: [],
        windows: wins.map((l, n) => Object.assign({ kind: "main", tabs: l.map(rec) }, (extra && extra[n]) || {})) });

    async function store(sessions, active) {
        wv._wvTabSessionDoc = { version: 1, activeSessionId: active || null, zpin: 1, sessions };
        await wv._wvTabSessionPersist();
    }
    async function openDoc(i) {
        await Zotero.Reader.open(items[i].id, null, /** @type {any} */ (native() ? { window: win } : { openInBackground: false }));
        assert.isOk(await wvT.waitFor(() => tabsOf(win, items[i].id)[0], 15000), "document " + i + " open");
    }
    /** The workspace of session "a": documents 0 and 1 here. */
    async function here(others) {
        await store([S("a", [[0, 1]])].concat(others), "a");
        await openDoc(0);
        await openDoc(1);
    }
    /** Holds every rebuild where the old workspace is down and the new one half up (its
     *  main window's state is applied last): `reached` resolves there, `release` lets go. */
    function holdRebuild() {
        const real = wv._wvTabSessionApplyMainState;
        /** @type {(v?: any) => void} */
        let release = () => {};
        /** @type {(v?: any) => void} */
        let at = () => {};
        const gate = new Promise(r => { release = r; }), reached = new Promise(r => { at = r; });
        wv._wvTabSessionApplyMainState = async function (...a) { at(); await gate; return real.apply(this, a); };
        return { reached, release: () => { delete wv._wvTabSessionApplyMainState; release(); } };
    }
    /** `first` (a switch to b) held half-way, `second` asked then; both ended. */
    async function overlap(second) {
        const h = holdRebuild();
        let p1, p2;
        try {
            p1 = wv._wvTabSessionSwitch("b");
            await h.reached;
            assert.isFalse(open(items[1].id), "the first switch took the workspace down");
            assert.isTrue(!!wv._wvTabSessionSwitching, "and is not over");
            p2 = second();
            await wvT.sleep(500);   // fixed-wait: room for a second one that does not wait to record the half-built workspace
        }
        finally { h.release(); }
        await Promise.all([p1, p2]);
    }
    /** Extra windows of Zotero 10 still to come. */
    const pending = () => !!(wv._wvPendingDevWindow || (wv._wvDevSpawnQueue && wv._wvDevSpawnQueue.length)
        || Zotero.getMainWindows().some(w => /** @type {any} */ (w)._wvManagedWindow && !/** @type {any} */ (w)._wvDevInitDone));

    before(async function () {
        wv = wvT.plugin();
        if (!wv || !wv._wvTabSessionSwitch) wvT.absent("_wvTabSessionSwitch");
        win = Zotero.getMainWindows()[0];
        await wv._wvTabSessionInit();
        doc0 = JSON.stringify(wv._wvTabSessionDoc);
        pins0 = JSON.stringify(wv._pinnedTabsGet ? wv._pinnedTabsGet() : []);
        for (const n of ["a", "b", "c", "d", "e"]) items.push(await wvT.createTestPDFItem("wv-overlap-" + n));
    });

    afterEach(async function () {
        this.timeout(60000);
        await wvT.waitFor(() => !pending(), 15000);
        wv._wvDevSpawnQueue = [];
        wv._wvPendingDevWindow = false;
        for (const it of items) await Zotero.Items.getAsync(it.id);
        for (const w of Zotero.getMainWindows().slice(1)) { try { w.close(); } catch (e) {} }
        await wvT.waitFor(() => Zotero.getMainWindows().length === 1, 10000);
        win = Zotero.getMainWindows()[0];
        for (const it of items) for (const t of tabsOf(win, it.id)) { try { win.Zotero_Tabs.close(t.id); } catch (e) {} }
        if (wv._pinnedTabsSet) wv._pinnedTabsSet(JSON.parse(pins0));
        wv._wvTabSessionDoc = JSON.parse(doc0);
        await wv._wvTabSessionPersist();
        // A notice closes by itself after 15 s: in the middle of a later spec, whose window marks then changed.
        for (const b of win.document.querySelectorAll(".wv-notice-toast")) wvT.lib().wvNoticeClose(b);
        await wvT.sleep(300);   // fixed-wait: the closes above finish their tab-notifier work before the next test opens tabs
    });

    after(async function () {
        this.timeout(30000);
        for (const it of items) { try { await wvT.erase(it); } catch (e) {} }
    });

    it("a tab whose library is not loaded is in the record, of a main window and of a reader window", async () => {
        await openDoc(0);
        await openDoc(1);
        const id = items[0].id;
        const cache = Z.Items._objectCache, kept = cache[id];
        let main, wt, noteRec, threw = false;
        delete cache[id];   // as an item of a group library before its load: registered, not loaded
        try {
            try { Zotero.Items.get(id); } catch (e) { threw = true; }
            main = wv._wvTabSessionCaptureWindows();
            wt = wv._wvTabSessionRecordFromWTTab({ id: "x", itemID: id, type: "reader", pinned: true }, true);
            noteRec = wv._wvTabSessionRecordFromWTTab({ id: "y", itemID: id, type: "note" }, false);
        }
        finally { cache[id] = kept; }
        assert.isTrue(threw, "Zotero.Items.get throws for it");
        assert.deepEqual(keysOf({ windows: main }), K(0, 1), "both documents of the main window");
        assert.deepInclude(wt, { type: "reader", libraryID: items[0].libraryID, itemKey: items[0].key, selected: true, pinned: true });
        assert.deepInclude(noteRec, { type: "note", itemKey: items[0].key, selected: false });
    });

    it("a second switch asked while the first rebuilds: no session loses a tab, the last asked is the one open", async () => {
        await here([S("b", [[2]]), S("c", [[3]])]);
        await overlap(() => wv._wvTabSessionSwitch("c"));
        assert.deepEqual(keysOf(sess("a")), K(0, 1), "the session left first");
        assert.deepEqual(keysOf(sess("b")), K(2), "the session passed through");
        assert.deepEqual(keysOf(sess("c")), K(3));
        assert.strictEqual(wv._wvTabSessionGetActiveId(), "c");
        assert.isOk(await wvT.waitFor(() => open(items[3].id), 15000), "its document is open");
        for (const i of [0, 1, 2]) assert.isFalse(open(items[i].id), "document " + i + " is not");
    });

    it("the same session asked twice is opened once", async () => {
        await here([S("b", [[2]])]);
        const real = wv._wvTabSessionReconstruct;
        let n = 0;
        wv._wvTabSessionReconstruct = function (...a) { n++; return real.apply(this, a); };
        try { await Promise.all([wv._wvTabSessionSwitch("b"), wv._wvTabSessionSwitch("b")]); }
        finally { delete wv._wvTabSessionReconstruct; }
        assert.strictEqual(n, 1);
        assert.deepEqual(keysOf(sess("a")), K(0, 1));
        assert.deepEqual(keysOf(sess("b")), K(2));
        assert.strictEqual(wv._wvTabSessionGetActiveId(), "b");
    });

    it("New Session asked while a switch rebuilds: no session loses a tab", async () => {
        await here([S("b", [[2]])]);
        await overlap(() => wv._wvTabSessionNewEmpty(win));
        assert.deepEqual(keysOf(sess("a")), K(0, 1));
        assert.deepEqual(keysOf(sess("b")), K(2));
        assert.notInclude(["a", "b"], wv._wvTabSessionGetActiveId(), "the new session is the current one");
        for (const i of [0, 1, 2]) assert.isFalse(open(items[i].id), "document " + i + " closed");
    });

    it("a switch that fails does not hold the next one", async () => {
        await here([S("b", [[2]]), S("c", [[3]])]);
        wv._wvTabSessionReconstruct = async () => { delete wv._wvTabSessionReconstruct; throw new Error("wv-test"); };
        let err = null;
        const p1 = wv._wvTabSessionSwitch("b").catch(e => { err = e; });
        const p2 = wv._wvTabSessionSwitch("c");
        await Promise.all([p1, p2]);
        assert.isOk(err, "the first one's error reaches its caller");
        assert.strictEqual(wv._wvTabSessionGetActiveId(), "c");
        assert.isFalse(!!wv._wvTabSessionSwitching);
    });

    describe("on a Zotero whose extra windows Weavero opens (10 and older)", () => {
        it("a switch asked while the first's extra windows are still to come: that session keeps them, the new one gets none", async function () {
            if (native()) this.skip();   // version: Zotero 11 opens the windows itself and the switch waits for them
            await here([S("b", [[2], [3], [4]]), S("c", [[0]])]);
            await wv._wvTabSessionSwitch("b");
            assert.isTrue(pending(), "its extra windows are still to come");
            await wv._wvTabSessionSwitch("c");
            await wvT.waitFor(() => !pending(), 20000);
            await wvT.sleep(1500);   // fixed-wait: a window still to come would open, and the tracking (700 ms) would write
            assert.deepEqual(keysOf(sess("b")), K(2, 3, 4), "all three windows' documents");
            assert.lengthOf(sess("b").windows, 3);
            assert.deepEqual(keysOf(sess("c")), K(0));
            assert.lengthOf(Zotero.getMainWindows(), 1, "no window of the session left");
            for (const i of [2, 3, 4]) assert.isFalse(open(items[i].id), "document " + i + " is not open");
        });

        it("extra windows that never come: the session keeps its record, the next switch drops them", async function () {
            if (native()) this.skip();   // version: as above
            await here([S("b", [[2], [3], [4]]), S("c", [[0]])]);
            const real = Z.openMainWindow, ms = wv._wvTabSessionSettleMs;
            Z.openMainWindow = () => {};
            wv._wvTabSessionSettleMs = 1000;
            try {
                await wv._wvTabSessionSwitch("b");
                assert.isFalse(wv._wvTabSessionTrackingAllowed(), "a half-built workspace is not tracked");
                await wv._wvTabSessionSwitch("c");
            }
            finally { Z.openMainWindow = real; if (ms === undefined) delete wv._wvTabSessionSettleMs; else wv._wvTabSessionSettleMs = ms; }
            assert.deepEqual(keysOf(sess("b")), K(2, 3, 4));
            assert.lengthOf(wv._wvDevSpawnQueue, 0, "nothing of it waits for the next window opened");
        });
    });
});
