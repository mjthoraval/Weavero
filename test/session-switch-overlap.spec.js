/* global describe, it, before, after, beforeEach, afterEach, assert, Zotero, wvT */

// A session switch records the workspace it leaves, then takes it down (review
// 2026-12-23, r3-itempane findings 1, 2 and 6):
//  - a tab whose group library is not loaded yet was left out of that record
//    (Zotero.Items.get throws for it), and the switch then closed it;
//  - a second switch, or New Session, asked during the first recorded the half-built
//    workspace into the session being left; on Zotero 10 the extra windows still to
//    come of the first joined the second's;
//  - on Zotero 10 an extra window came back without its colour and pane sizes.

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
        items.length = 0;   // a rerun alone runs this again: the first pass's are erased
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

    for (const [what, ask] of /** @type {Array<[string, () => Promise<void>]>} */ ([["a switch", () => wv._wvTabSessionSwitch("b")], ["New Session", () => wv._wvTabSessionNewEmpty(win)]])) {
        it(what + " with a sessions file that could not be read: the user is told before the tabs are closed", async () => {
            await here([S("b", [[2]])]);
            const box = () => win.document.getElementById("wv-sessions-unsaved-toast");
            if (wv._wvUnsavedTold) wv._wvUnsavedTold.delete("sessions");
            let said = null;
            const real = wv._wvTabSessionReconstruct;   // what closes them, on both Zoteros
            wv._wvTabSessionReconstruct = function (...a) { said = { text: box() ? String(box().textContent) : "", tabs: open(items[0].id) && open(items[1].id) }; return real.apply(this, a); };
            // An automatic record under way would end after the notice, and close it: none left, nor one begun during the wait.
            for (let last; last !== wv._wvTabSessionWriteChain;) { wv._wvTabSessionTrackingCancel(); last = wv._wvTabSessionWriteChain; await last; }
            wv._wvTabSessionReadOnly = true;
            try {
                await ask();
                assert.isOk(said, "the tabs were closed");
                assert.isTrue(said.tabs, "both still open when it is said");
                assert.include(said.text, "tab sessions");
                assert.isOk(box(), "still there after it");
                assert.deepEqual(keysOf(sess("a")), K(0, 1), "kept in memory");
            }
            finally {
                delete wv._wvTabSessionReconstruct;
                wv._wvTabSessionReadOnly = false;
                if (box()) box().remove();
                if (wv._wvUnsavedTold) wv._wvUnsavedTold.delete("sessions");
            }
        });
    }

    it("Weavero turned off while a switch or New Session waits: its instance rebuilds and records nothing", async () => {
        await here([S("b", [[2]])]);
        const before = JSON.stringify(wv._wvTabSessionDoc);
        let built = 0;
        /** The instance that is gone: `wv`, turned off while it waits. */
        const gone = () => Object.assign(Object.create(wv), {
            _wvTabSessionSettled: async function () { /** @type {any} */ (this)._wvDestroyed = true; return true; },
            _wvTabSessionReconstruct: async () => { built++; },
        });
        await gone()._wvTabSessionSwitchNow("b");
        await gone()._wvTabSessionNewEmptyNow();
        assert.strictEqual(built, 0, "no window touched");
        assert.strictEqual(JSON.stringify(wv._wvTabSessionDoc), before);
        const off = Object.assign(Object.create(wv), { _wvDestroyed: true, _wvTabSessionTrackTimer: null, _wvTabSessionTrackingAllowed: () => true, _wvTabSessionTrackingFlush: async () => {} });
        off._wvTabSessionTrackingUpdate();
        assert.isNull(off._wvTabSessionTrackTimer, "no capture is scheduled");
    });

    /** What the notice of a change of session that waits, or did not happen, says. */
    const notice = () => { const b = win.document.getElementById("wv-session-wait-toast"); return b ? String(b.textContent) : ""; };
    /** A switch asked while `on()` says something is still coming back; `off()` ends that. */
    async function whileComing(on, off) {
        await here([S("b", [[2]])]);
        let p;
        on();
        try {
            p = wv._wvTabSessionSwitch("b");
            await wvT.sleep(1500);   // fixed-wait: a switch that does not wait has closed the tabs by then
            assert.isTrue(open(items[0].id) && open(items[1].id), "nothing closed yet");
            assert.include(notice(), "still coming back", "the user is told");
        }
        finally { off(); await p; }
        assert.strictEqual(wv._wvTabSessionGetActiveId(), "b", "then it goes through");
        assert.deepEqual(keysOf(sess("a")), K(0, 1));
        assert.strictEqual(notice(), "", "the notice is gone");
    }

    it("a switch asked during Zotero's start waits for all of it", async () => {
        await whileComing(() => { wv._wvStartupGuard = true; }, () => { wv._wvStartupGuard = false; });
    });

    it("a switch asked while a window's tabs are being put back waits for them", async () => {
        const Tabs = win.Zotero_Tabs, hooks = Tabs.tabHooks.restoreState, real = hooks.reader;
        let release = () => {}, done = null;
        const gate = new Promise(r => { release = () => r(undefined); });
        await whileComing(() => {
            hooks.reader = async () => { await gate; return {}; };
            done = Tabs.restoreState([{ type: "reader", title: "", data: {} }]);
        }, () => { release(); hooks.reader = real; });
        await done;
    });

    it("Zotero 11: a switch waits for the windows Zotero has still to restore", async function () {
        if (!native()) this.skip();   // version: Zotero 10 has no such list
        const Ses = Z.Session, own = Object.prototype.hasOwnProperty.call(Ses, "getPendingPaneStates"), real = Ses.getPendingPaneStates;
        await whileComing(() => { Ses.getPendingPaneStates = () => [{}]; }, () => { if (own) Ses.getPendingPaneStates = real; else delete Ses.getPendingPaneStates; });
    });

    // The start's last repair (tabs.ts _wvReconcileManagedWindows) loads each document that did not come back, then opens
    // its tab. A switch asked meanwhile left the session without it, and the tab came back in the next one (2026-12-27).
    describe("a tab the start has still to put back", () => {
        const FIELDS = ["_wvBootWindowStoreDoc", "_wvManagedReconciled", "_wvIsAnchorWindow", "_wvStartRepair", "_wvStartRepairMs"];
        const docOf = i => ({ type: "reader", title: "t" + i, data: { itemID: items[i].id } });
        const lib = { type: "library", title: "", data: {} };
        const everywhere = i => Zotero.getMainWindows().reduce((n, w) => n + tabsOf(w, items[i].id).length, 0);
        let kept;
        beforeEach(() => { kept = FIELDS.map(k => [k, Object.prototype.hasOwnProperty.call(wv, k), wv[k]]); });
        afterEach(() => { for (const [k, had, v] of kept) { if (had) wv[k] = v; else delete wv[k]; } });

        /** Document 1 is missing from `w`, whose saved tabs are `saved`; `load` stands for the load of document 1. The
         *  repair starts, `ask` is called, and `end` runs once that is over, or has waited a second and a half. */
        async function during(w, saved, load, ask, end) {
            const own = Object.getOwnPropertyDescriptor(Zotero.Items, "getAsync"), real = Zotero.Items.getAsync;
            Object.assign(wv, { _wvBootWindowStoreDoc: { windows: [{ kind: "main-anchor", tabs: saved }] }, _wvManagedReconciled: false, _wvIsAnchorWindow: x => x === w });
            Zotero.Items.getAsync = /** @type {any} */ (async function (id, ...a) {
                if (id === items[1].id) await load();
                return /** @type {any} */ (real).call(Zotero.Items, id, ...a);
            });
            try {
                const repair = wv._wvReconcileManagedWindows(), asked = ask();
                await Promise.race([asked, wvT.sleep(1500)]);   // fixed-wait: a change of session that does not wait is over by then, or far into it
                end();
                await Promise.all([repair, asked]);
            }
            finally {
                end();
                if (own) Object.defineProperty(Zotero.Items, "getAsync", own); else delete (/** @type {any} */ (Zotero.Items)).getAsync;
            }
            await wvT.waitFor(() => !pending(), 15000);
        }
        const gate = () => { let go = () => {}; const p = new Promise(r => { go = () => r(undefined); }); return { load: () => p, go }; };

        for (const [what, ask] of /** @type {Array<[string, () => Promise<void>]>} */ ([["a switch", () => wv._wvTabSessionSwitch("b")], ["New Session", () => wv._wvTabSessionNewEmpty(win)]])) {
            it(what + ": the tab is in the session left, once, at its place, and in no other", async () => {
                await store([S("a", [[1, 0]]), S("b", [[2]])], "a");
                await openDoc(0);
                const g = gate();
                await during(win, [lib, docOf(1), docOf(0)], g.load, ask, g.go);
                assert.deepEqual(sess("a").windows.flatMap(w => w.tabs.map(t => t.itemKey)), [items[1].key, items[0].key]);
                assert.deepEqual(keysOf(sess("b")), K(2));
                assert.notStrictEqual(wv._wvTabSessionGetActiveId(), "a");
                assert.strictEqual(everywhere(1), 0, "not in the windows of the session opened");
            });
        }

        it("of a window the switch closes: the same", async () => {
            await store([S("a", [[0], [3]]), S("b", [[2]])], null);
            await wv._wvTabSessionSwitch("a");
            assert.isOk(await wvT.waitFor(() => !pending() && open(items[3].id) && !wv._wvTabSessionDoc.switchingTo, 25000), "both windows are there");
            const w2 = Zotero.getMainWindows().find(w => tabsOf(w, items[3].id).length);
            assert.notStrictEqual(w2, win);
            const g = gate();
            await during(w2, [lib, docOf(3), docOf(1)], g.load, () => wv._wvTabSessionSwitch("b"), g.go);
            assert.deepEqual(sess("a").windows.map(w => w.tabs.map(t => t.itemKey)), [[items[0].key], [items[3].key, items[1].key]]);
            assert.deepEqual(keysOf(sess("b")), K(2));
            assert.strictEqual(everywhere(1), 0);
        });

        it("no change of session: a record made meanwhile has the tab, once, at its place, and so has the next", async () => {
            await store([S("a", [[0]])], "a");
            await openDoc(0);
            const g = gate(), recorded = async () => { await wv._wvTabSessionTrackingFlush(); return sess("a").windows.flatMap(w => w.tabs.map(t => t.itemKey)); };
            await during(win, [lib, docOf(1), docOf(0)], g.load, async () => {
                assert.deepEqual(await recorded(), [items[1].key, items[0].key]);
                assert.strictEqual(everywhere(1), 0, "fixture: recorded before it was back");
                g.go();
            }, g.go);
            assert.strictEqual(everywhere(1), 1, "put back");
            assert.deepEqual(await recorded(), [items[1].key, items[0].key]);
        });

        it("a repair longer than its time: the switch goes on, and the session left has the tab", async () => {
            await store([S("a", [[0, 1]]), S("b", [[2]])], "a");
            await openDoc(0);
            wv._wvStartRepairMs = 300;
            const g = gate();
            await during(win, [lib, docOf(0), docOf(1)], g.load, async () => {
                await wv._wvTabSessionSwitch("b");
                assert.strictEqual(wv._wvTabSessionGetActiveId(), "b", "with the document still loading");
                g.go();
            }, () => {});
            assert.deepEqual(keysOf(sess("a")), K(0, 1));
            assert.deepEqual(keysOf(sess("b")), K(2));
            assert.strictEqual(everywhere(1), 0, "nor put back after it");
        });

        it("a repair that fails: the session left has the tab", async () => {
            await store([S("a", [[0, 1]]), S("b", [[2]])], "a");
            await openDoc(0);
            await during(win, [lib, docOf(0), docOf(1)], async () => { throw new Error("wv-test"); }, () => wv._wvTabSessionSwitch("b"), () => {});
            assert.deepEqual(keysOf(sess("a")), K(0, 1));
            assert.deepEqual(keysOf(sess("b")), K(2));
            assert.strictEqual(everywhere(1), 0);
        });
    });

    it("something that never ends does not hold the sessions for good", async () => {
        await here([S("b", [[2]])]);
        const ms = wv._wvTabSessionSettleMs;
        wv._wvTabSessionSettleMs = 300;
        wv._wvStartupGuard = true;
        try {
            await wv._wvTabSessionSwitch("b");
            assert.strictEqual(wv._wvTabSessionGetActiveId(), "a", "refused");
            assert.isFalse(!!wv._wvTabSessionSwitching);
            wv._wvTabSessionStuckAt = Date.now() - 61000;
            await wv._wvTabSessionSwitch("b");
            assert.strictEqual(wv._wvTabSessionGetActiveId(), "b", "a minute later it goes through");
            assert.deepEqual(keysOf(sess("a")), K(0, 1));
        }
        finally { wv._wvStartupGuard = false; if (ms === undefined) delete wv._wvTabSessionSettleMs; else wv._wvTabSessionSettleMs = ms; }
    });

    it("a sessions file that cannot be written: the automatic record of the tabs says nothing, the switch says so, and the write that succeeds closes the notice", async () => {
        await here([S("b", [[2]])]);
        const box = () => win.document.getElementById("wv-sessions-unsaved-toast");
        const tmp = wv._wvTabSessionPath() + ".tmp";
        if (box()) box().remove();
        wv._wvUnsavedTold = null;
        let said = null;
        const real = wv._wvTabSessionReconstruct;
        wv._wvTabSessionReconstruct = function (...a) { said = { text: box() ? String(box().textContent) : "", tabs: open(items[0].id) && open(items[1].id) }; return real.apply(this, a); };
        try {
            await IOUtils.makeDirectory(tmp, { ignoreExisting: true });   // the write's own temporary file cannot be made
            const was = sess("a").modified;
            wv._wvTabSessionTrackingAllowed = () => true;   // whatever the specs before left waiting: an own property over the method
            try { await wv._wvTabSessionTrackingFlush(); } finally { delete wv._wvTabSessionTrackingAllowed; }
            assert.notStrictEqual(sess("a").modified, was, "fixture: the tabs are recorded");
            assert.isNull(box(), "the automatic record says nothing");
            await wv._wvTabSessionSwitch("b");
            assert.isOk(said, "the switch went on");
            assert.isTrue(said.tabs, "both still open when it is said");
            assert.include(said.text, "Tab sessions");
            assert.include(said.text, "could not save");
            assert.deepEqual(keysOf(sess("a")), K(0, 1), "kept in memory");
            await IOUtils.remove(tmp, { recursive: true });
            await wv._wvTabSessionPersist(true);
            assert.isNull(box(), "on disk again: the notice is gone");
        }
        finally {
            delete wv._wvTabSessionReconstruct;
            await IOUtils.remove(tmp, { recursive: true, ignoreAbsent: true });
            if (box()) box().remove();
            wv._wvUnsavedTold = null;
        }
    });

    // Until a rebuild's windows are back no tab group is deleted as empty (`_wvTabGroupRestoreGuard`). Each switch let go
    // of that 2.5 s after its rebuild: the first one's ran out while the second still waited for its windows (2026-12-25).
    const G = "wvg-overlap", grouped = () => {
        const s = S("c", [[], [3, 4]]);
        for (const t of s.windows[1].tabs) t.groupId = G;
        s.tabGroups = [{ id: G, name: "WV-TEST overlap", color: "blue", members: [3, 4].map(i => ({ libraryID: items[i].libraryID, itemKey: items[i].key })) }];
        return s;
    };
    const hasGroup = () => wv._tabGroupsGet().some(g => g.id === G);
    const inGroup = () => Zotero.getMainWindows().flatMap(w => [3, 4].flatMap(i => tabsOf(w, items[i].id))).filter(t => wv._wvTabGroupStamp(t) === G).length;
    const held = () => !!wv._wvTabGroupRestoreGuard;
    /** Session "c" opened once, its group seen in its second window, then left for "a" a while ago. */
    async function groupSeen() {
        await here([S("b", [[2]]), grouped()]);
        await wv._wvTabSessionSwitch("c");
        assert.isOk(await wvT.waitFor(() => inGroup() === 2 && !held() && !pending(), 20000), "fixture: the group is open");
        await wvT.waitFor(() => wv._wvGroupSeenOpen && wv._wvGroupSeenOpen.has(G), 5000);
        await wv._wvTabSessionSwitch("a");
        assert.isOk(await wvT.waitFor(() => !held() && !pending(), 20000), "fixture: back in the first session");
    }
    /** What protects a group for 20 s after a window or a tab closed is over. */
    const longAgo = () => { wv._wvMainWindowClosingAt = 0; Z._wvGroupPendingClose = {}; };
    /** The step after which the session's second window comes. */
    const beforeWindows = () => native() ? "_wvWindowsTransfer" : "_wvTabSessionApplyMainState";

    it("a switch whose rebuild fails: the hold on the tab groups ends all the same", async () => {
        const groups0 = JSON.stringify(wv._tabGroupsGet()), step = native() ? "_wvTabSessionTearDownNative" : "_wvTabSessionTearDown";
        try {
            await here([S("b", [[2]])]);
            assert.isOk(await wvT.waitFor(() => !held() && !pending(), 20000), "fixture: no switch before it under way");
            let err = null;
            wv[step] = () => { throw new Error("wv-test"); };
            try { await wv._wvTabSessionSwitch("b"); } catch (e) { err = e; }
            finally { delete wv[step]; }
            assert.isOk(err, "fixture: it failed");
            assert.isFalse(held(), "nothing is coming back: over with the switch");
        }
        finally { wv._wvTabGroupRestoreGuard = false; wv._tabGroupsSet(JSON.parse(groups0)); }
    });

    it("two switches in quick succession: a tab group whose window is still to come stays, and the hold ends with the last switch", async () => {
        const groups0 = JSON.stringify(wv._tabGroupsGet()), step = beforeWindows();
        try {
            await groupSeen();
            longAgo();
            await wv._wvTabSessionSwitch("b");
            const real = wv[step];
            wv[step] = async function (...a) { await wvT.sleep(4000); return real.apply(this, a); };   // fixed-wait: a slow machine, longer than the first switch's hold
            try { await wv._wvTabSessionSwitch("c"); }
            finally { delete wv[step]; }
            assert.isOk(await wvT.waitFor(() => open(items[3].id) && open(items[4].id), 20000), "its tabs are open");
            assert.isTrue(hasGroup(), "the group is there");
            assert.strictEqual(inGroup(), 2, "with its tabs");
            for (const w of Zotero.getMainWindows().slice(1)) w.close();
            assert.isOk(await wvT.waitFor(() => !held(), 10000), "the hold ends, a window closed meanwhile or not");
        }
        finally { wv._tabGroupsSet(JSON.parse(groups0)); }
    });

    it("Weavero turned off while the hold waits: its instance draws nothing any more", async () => {
        let n = 0;
        const hold = {}, off = Object.assign(Object.create(wv), { _wvDestroyed: false, _wvTabSessionHold: hold, _wvTabSessionComing: () => true,
            _wvTabGroupApplyEverywhere: () => { n++; }, _applyPinnedTabs: () => { n++; } });
        const p = off._wvTabSessionHoldEnd(hold);
        off._wvDestroyed = true;
        await p;
        assert.strictEqual(n, 0);
    });

    // A session saved before it recorded its tab groups has no hold on them, which kept its pins too. The first switch's
    // 15 s for the pins ended the second one's: a pinned tab whose window came later was unpinned (2026-12-25).
    it("two switches in quick succession: a pinned tab whose window is still to come stays pinned", async () => {
        const step = beforeWindows(), old = S("c", [[], [3]]);
        delete old.tabGroups;
        old.windows[1].tabs[0].pinned = true;
        const isPinned = () => wvT.lib().wvZoteroPinsTabs()
            ? Zotero.getMainWindows().some(w => tabsOf(w, items[3].id).some(t => t.pinned))
            : wv._pinnedTabsGet().some(p => p.itemKey === items[3].key);
        await here([S("b", [[2]]), old]);
        await wv._wvTabSessionSwitch("b");
        const real = wv[step];
        wv[step] = async function (...a) { await wvT.sleep(16000); return real.apply(this, a); };   // fixed-wait: longer than the first switch's 15 s
        try { await wv._wvTabSessionSwitch("c"); }
        finally { delete wv[step]; }
        assert.isOk(await wvT.waitFor(() => open(items[3].id) && !pending(), 20000), "its tab is open");
        assert.isOk(await wvT.waitFor(isPinned, 5000), "and pinned");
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

    it("Zotero closes in the middle of a switch: the next start finishes it, and no session loses a tab", async () => {
        await here([S("b", [[2]])]);
        const h = holdRebuild();
        let p, file;
        try {
            p = wv._wvTabSessionSwitch("b");
            await h.reached;
            await wv._wvTabSessionWriteChain;
            file = JSON.parse(await IOUtils.readUTF8(wv._wvTabSessionPath()));   // what the next start reads
        }
        finally { h.release(); await p; }
        // That start: the workspace is what the switch had got to, here one tab of the session being left.
        for (const t of tabsOf(win, items[2].id)) win.Zotero_Tabs.close(t.id);
        await openDoc(0);
        wv._wvTabSessionTrackingCancel();
        wv._wvTabSessionDoc = file;
        await wv._wvTabSessionTrackingFlush();   // the first capture after a start
        assert.deepEqual(keysOf(sess("a")), K(0, 1), "the session being left keeps its tabs");
        assert.deepEqual(keysOf(sess("b")), K(2), "and the one being opened");
        await wv._wvTabSessionResume();   // as the start does once its windows are back (index.ts)
        assert.strictEqual(wv._wvTabSessionGetActiveId(), "b");
        assert.isOk(await wvT.waitFor(() => open(items[2].id), 15000), "its document is open");
        assert.isFalse(open(items[0].id), "what was open is not left in it");
        assert.isOk(await wvT.waitFor(() => wv._wvTabSessionTrackingAllowed(), 8000), "and it is tracked again");
        assert.deepEqual([keysOf(sess("a")), keysOf(sess("b"))], [K(0, 1), K(2)]);
    });

    // A quit does not stop the switch: it went on while Zotero closed, named the session it opened as the current one,
    // and the next start recorded the few windows that had come into it (2026-12-23, real quits on both Zoteros).
    for (const fails of [false, true]) {
        it("Zotero is closing when the rebuild " + (fails ? "fails" : "ends") + ": the switch stays marked as under way; a quit called off goes on", async () => {
            await here([S("b", [[2]])]);
            const h = holdRebuild(), quitting = wv._wvQuitting, tabs = wv._wvTabSessionReconstructTabs;
            let p, over = false;
            try {
                if (fails) wv._wvTabSessionReconstructTabs = async function (...a) { await tabs.apply(this, a); throw new Error("wv-test"); };
                p = wv._wvTabSessionSwitch("b").catch(() => {}).then(() => { over = true; });
                await h.reached;
                wv._wvQuitting = true;   // tabs.ts, at Zotero's quit-application-requested
                h.release();
                await wvT.sleep(1200);   // fixed-wait: a switch that does not look at the quit has ended by then
                assert.isFalse(over, "it waits");
                await wv._wvTabSessionWriteChain;
                const file = JSON.parse(await IOUtils.readUTF8(wv._wvTabSessionPath()));
                assert.deepEqual([file.activeSessionId, file.switchingTo], ["a", "b"], "what the next start reads");
            }
            finally { h.release(); wv._wvQuitting = quitting; await p; delete wv._wvTabSessionReconstructTabs; }
            assert.strictEqual(wv._wvTabSessionGetActiveId(), fails ? null : "b");
            assert.isUndefined(wv._wvTabSessionDoc.switchingTo);
            assert.deepEqual([keysOf(sess("a")), keysOf(sess("b"))], [K(0, 1), K(2)]);
        });
    }

    it("Zotero closes in the middle of New Session: it stays marked as under way, the next start finishes it, and no tab of the old session is in the new one", async () => {
        await here([]);
        const quitting = wv._wvQuitting, inFile = async () => { await wv._wvTabSessionWriteChain; return JSON.parse(await IOUtils.readUTF8(wv._wvTabSessionPath())); };
        const real = wv._wvTabSessionReconstruct;
        let p, file, over = false;
        try {
            wv._wvTabSessionReconstruct = async function (...a) {
                delete wv._wvTabSessionReconstruct;
                const r = await real.apply(this, a);
                wv._wvQuitting = true;   // tabs.ts, at Zotero's quit-application-requested
                return r;
            };
            p = wv._wvTabSessionNewEmpty(win).then(() => { over = true; });
            assert.isOk(await wvT.waitFor(() => over || (wv._wvQuitting && !open(items[0].id) && !open(items[1].id)), 20000), "the old session's tabs are closed");
            await wvT.sleep(1200);   // fixed-wait: one that does not look at the quit has ended by then
            file = await inFile();   // what the next start reads
            assert.isFalse(over, "it waits");
        }
        finally { delete wv._wvTabSessionReconstruct; wv._wvQuitting = quitting; await p; }
        const id = wv._wvTabSessionGetActiveId();
        assert.notInclude([null, "a"], id, "a quit called off goes on");
        assert.isUndefined(wv._wvTabSessionDoc.switchingTo);
        assert.deepEqual([file.activeSessionId, file.switchingTo], [id, id]);
        // That start: one tab of the old session is still there.
        await openDoc(0);
        wv._wvTabSessionTrackingCancel();
        wv._wvTabSessionDoc = file;
        await wv._wvTabSessionTrackingFlush({ force: true });   // the first capture after a start
        assert.deepEqual([keysOf(sess("a")), keysOf(sess(id))], [K(0, 1), []]);
        await wv._wvTabSessionResume();
        assert.strictEqual(wv._wvTabSessionGetActiveId(), id);
        assert.isFalse(open(items[0].id), "closed");
        assert.isOk(await wvT.waitFor(() => wv._wvTabSessionTrackingAllowed(), 8000), "tracked again");
        await wv._wvTabSessionTrackingFlush();
        assert.deepEqual([keysOf(sess("a")), keysOf(sess(id))], [K(0, 1), []]);
        assert.isUndefined((await inFile()).switchingTo);
    });

    // Zotero 11, a quit that is not announced first ("quit-application-requested" is File > Quit's own): the windows that
    // closed were recorded, one by one, as the open session's, which ended with no tab in its record (2026-12-23, real quits).
    it("Zotero 11: at a quit that was not announced, the windows that close are not recorded as the session's", async function () {
        if (!native()) this.skip();   // version: Zotero 10's quit flush freezes the store of the run
        await here([S("b", [[2]])]);
        assert.isOk(await wvT.waitFor(() => wv._wvTabSessionTrackingAllowed(), 10000), "tracked");   // not within 2.5 s of a switch
        const was = [wv._wvQuitting, Z.Weavero._quitting];
        try {
            wv._wvQuitting = false;
            wv._wvWindowStoreQuitFlush();   // tabs.ts, at quit-application-granted
            assert.isFalse(wv._wvTabSessionTrackingAllowed());
        }
        finally { [wv._wvQuitting, Z.Weavero._quitting] = was; }
        assert.isTrue(wv._wvTabSessionTrackingAllowed());
    });

    // Zotero writes its own windows five minutes after the last change (session.js): killed before that, it started with
    // those of the session left, which were then recorded into the one opened (2026-12-23, real kills).
    it("the mark of a switch goes once Zotero's own windows are on the disk, and a later start has nothing to finish", async () => {
        await here([S("b", [[2]])]);
        const real = Z.Session.save, inFile = async () => { await wv._wvTabSessionWriteChain; return JSON.parse(await IOUtils.readUTF8(wv._wvTabSessionPath())); };
        const seen = [];
        Z.Session.save = async function (...a) { const f = await inFile(); seen.push(f.activeSessionId + " " + f.switchingTo); return real.apply(this, a); };
        try { await wv._wvTabSessionSwitch("b"); }
        finally { Z.Session.save = real; }
        assert.include(seen, "b b", "saved while the switch is still marked as under way");
        assert.isOk(await wvT.waitFor(() => !wv._wvTabSessionDoc.switchingTo, 15000), "then its mark goes");
        const file = await inFile();
        assert.deepEqual([file.activeSessionId, file.switchingTo], ["b", undefined]);
        let n = 0;
        const rebuild = wv._wvTabSessionReconstruct;
        wv._wvTabSessionReconstruct = function (...a) { n++; return rebuild.apply(this, a); };
        try { await wv._wvTabSessionResume(); }
        finally { delete wv._wvTabSessionReconstruct; }
        assert.strictEqual(n, 0, "nothing is rebuilt");
        assert.strictEqual(wv._wvTabSessionGetActiveId(), "b");
    });

    it("a switch cut short, then a document of neither session opened: nothing is closed, no session changes", async () => {
        await here([S("b", [[2]])]);
        await openDoc(3);
        // The automatic record can have run while the documents opened: "a" then has what was open at that moment (2026-12-23).
        // In one step with the mark, after which nothing is recorded any more.
        wv._wvTabSessionTrackingCancel();
        wv._wvTabSessionDoc = { version: 1, activeSessionId: "a", zpin: 1, sessions: [S("a", [[0, 1]]), S("b", [[2]])], switchingTo: "b" };
        await wv._wvTabSessionPersist();
        await wv._wvTabSessionTrackingFlush({ force: true });
        await wv._wvTabSessionResume();
        assert.isTrue([0, 1, 3].every((i) => open(items[i].id)), "all still open");
        assert.isNull(wv._wvTabSessionGetActiveId(), "of no session");
        assert.deepEqual([keysOf(sess("a")), keysOf(sess("b"))], [K(0, 1), K(2)]);
    });

    it("a switch that fails half-way: the workspace goes into neither session", async () => {
        await here([S("b", [[2]]), S("c", [[3]])]);
        const real = wv._wvTabSessionReconstruct;
        wv._wvTabSessionReconstruct = async function (...a) { delete wv._wvTabSessionReconstruct; await real.apply(this, a); throw new Error("wv-test"); };
        await wv._wvTabSessionSwitch("b").catch(() => {});
        await wv._wvTabSessionTrackingFlush();
        await wv._wvTabSessionSwitch("c");
        assert.strictEqual(wv._wvTabSessionGetActiveId(), "c");
        assert.deepEqual([keysOf(sess("a")), keysOf(sess("b")), keysOf(sess("c"))], [K(0, 1), K(2), K(3)]);
    });

    // Review j5-sessions, 2026-12-23: the mark of a switch under way (`switchingTo`) outlived its session, deleted
    // or given another id while the last windows were coming back. Nothing was recorded any more, and the next change of
    // session closed the open tabs without recording them.
    describe("a mark that outlives its session, and tabs that are not recorded", () => {
        const AUTO = "__wv_autosave__";
        const CHANGES = /** @type {Array<[string, () => Promise<void>]>} */ ([["a switch", () => wv._wvTabSessionSwitch("c")], ["New Session", () => wv._wvTabSessionNewEmpty(win)]]);
        const all = () => wv._wvTabSessionList().flatMap(keysOf);
        const tracked = async () => {
            assert.isOk(await wvT.waitFor(() => !wv._wvTabSessionDoc.switchingTo, 10000), "no switch is marked as under way");
            assert.isOk(await wvT.waitFor(() => wv._wvTabSessionTrackingAllowed(), 10000), "tracked again");
        };
        /** A switch to `id` held at its very end, its tabs back and still marked as under way; `during` runs then. */
        async function half(id, during) {
            /** @type {(v?: any) => void} */
            let release = () => {};
            /** @type {(v?: any) => void} */
            let at = () => {};
            const gate = new Promise(r => { release = r; }), reached = new Promise(r => { at = r; });
            wv._wvTabSessionWindowsSave = async () => { at(); await gate; };
            const p = wv._wvTabSessionSwitch(id);
            try {
                await reached;
                assert.deepEqual([wv._wvTabSessionGetActiveId(), wv._wvTabSessionDoc.switchingTo], [id, id], "fixture: under way");
                await during();
            }
            finally { delete wv._wvTabSessionWindowsSave; release(); await p; }
            await wvT.sleep(300);   // fixed-wait: the end of a switch that had returned already (Zotero 10)
        }

        for (const [what, go] of CHANGES) {
            it("the session opened is deleted before the switch is over: " + what + " records what is open then", async () => {
                await here([S("b", [[2]]), S("c", [[3]])]);
                await half("b", () => wv._wvTabSessionDelete("b"));
                assert.isNull(wv._wvTabSessionGetActiveId());
                await openDoc(4);
                await go();
                assert.isFalse(open(items[4].id), "closed");
                assert.includeMembers(all(), K(2, 4), "both documents are in a session");
                assert.deepEqual(keysOf(sess("a")), K(0, 1));
                await tracked();
            });

            it("the automatic session is bookmarked before the switch to it is over: it is recorded, and " + what + " records it too", async () => {
                await wv._bmInit();
                const bm0 = JSON.stringify(wv._bmDoc);
                try {
                    await here([S(AUTO, [[2]]), S("c", [[3]])]);
                    await half(AUTO, async () => assert.isTrue(await wv._wvSessBmAdd(AUTO)));
                    const id = wv._wvTabSessionGetActiveId();
                    assert.notInclude([null, AUTO], id, "it has an id of its own");
                    await tracked();
                    await openDoc(4);
                    await go();
                    assert.isFalse(open(items[4].id), "closed");
                    assert.deepEqual([keysOf(sess("a")), keysOf(sess(id))], [K(0, 1), K(2, 4)]);
                    await tracked();
                }
                finally { wv._bmDoc = JSON.parse(bm0); await wv._bmPersist(); }
            });

            it("the open tabs cannot be recorded: " + what + " closes nothing and says so", async () => {
                await here([S("b", [[2]]), S("c", [[3]])]);
                const before = JSON.stringify(wv._wvTabSessionDoc.sessions);
                wv._wvTabSessionTrackingCancel();
                wv._wvTabSessionCaptureWindows = () => { throw new Error("wv-test"); };
                try { await go(); }
                finally { delete wv._wvTabSessionCaptureWindows; }
                assert.isTrue(open(items[0].id) && open(items[1].id), "still open");
                assert.include(notice(), "othing was closed", "and it says so");
                assert.strictEqual(wv._wvTabSessionGetActiveId(), "a", "the same session");
                assert.deepEqual(JSON.parse(JSON.stringify(wv._wvTabSessionDoc.sessions)).map(s => [s.id, keysOf(s)]), JSON.parse(before).map(s => [s.id, keysOf(s)]), "none made, none changed");
                await tracked();
                await go();
                assert.isFalse(open(items[0].id), "asked again, it goes through");
                assert.deepEqual(keysOf(sess("a")), K(0, 1));
            });

            it("one of the open tabs is left out of the record: " + what + " closes nothing and says so", async () => {
                await here([S("c", [[3]])]);
                wv._wvTabSessionTrackingCancel();
                const real = wv._wvTabSessionRecordFromMainTab;
                wv._wvTabSessionRecordFromMainTab = function (t, ...a) { return t.data && t.data.itemID === items[1].id ? null : real.call(this, t, ...a); };
                try { await go(); }
                finally { delete wv._wvTabSessionRecordFromMainTab; }
                assert.isTrue(open(items[0].id) && open(items[1].id), "still open");
                assert.include(notice(), "othing was closed", "and it says so");
                assert.deepEqual(wv._wvTabSessionList().map(s => s.id), ["a", "c"], "no session made");
                await tracked();
                await go();
                assert.isFalse(open(items[1].id), "asked again, it goes through");
                assert.deepEqual(keysOf(sess("a")), K(0, 1));
            });

            it("a mark left over, whatever left it: " + what + " records the open tabs that are in no session", async () => {
                await here([S("b", [[2]]), S("c", [[3]])]);
                wv._wvTabSessionTrackingCancel();
                wv._wvTabSessionDoc.switchingTo = "wv-gone";
                await openDoc(4);
                await go();
                assert.isFalse(open(items[4].id), "closed");
                assert.includeMembers(all(), K(0, 1, 4));
                await tracked();
            });
        }

        it("the workspace is saved as a new session before the switch is over: that one is recorded", async () => {
            await here([S("b", [[2]])]);
            let id;
            await half("b", async () => { id = (await wv._wvTabSessionSaveAs("wv-overlap-new")).id; });
            assert.strictEqual(wv._wvTabSessionGetActiveId(), id);
            await tracked();
            await openDoc(4);
            await wv._wvTabSessionTrackingFlush();
            assert.deepEqual([keysOf(sess("b")), keysOf(sess(id))], [K(2), K(2, 4)]);
        });

        it("the session being opened is deleted during the rebuild: what is open is of no session, and is recorded at the next change", async () => {
            await here([S("b", [[2]]), S("c", [[3]])]);
            await overlap(() => wv._wvTabSessionDelete("b"));
            assert.isNull(wv._wvTabSessionGetActiveId());
            assert.isUndefined(wv._wvTabSessionDoc.switchingTo);
            await wv._wvTabSessionSwitch("c");
            assert.includeMembers(all(), K(0, 1, 2));
        });

        it("no session is current: a switch to the automatic one records the open tabs too", async () => {
            await store([S("a", [[0]]), S(AUTO, [[2]])], null);
            await openDoc(1);
            await wv._wvTabSessionSwitch(AUTO);
            assert.isTrue(open(items[2].id) && !open(items[1].id), "switched");
            assert.include(all(), items[1].key);
        });

        it("a second switch refused while the first one ends: the first one's mark goes all the same", async () => {
            await here([S("b", [[2]]), S("c", [[3]])]);
            const back = wv._wvTabSessionAllBack;
            let coming = false, p2;
            /** @type {(v?: any) => void} */
            let refuse = () => {};
            /** @type {(v?: any) => void} */
            let asked = () => {};
            const waited = new Promise(r => { refuse = r; }), waits = new Promise(r => { asked = r; });
            /** @type {(v?: any) => void} */
            let release = () => {};
            /** @type {(v?: any) => void} */
            let at = () => {};
            const gate = new Promise(r => { release = r; }), reached = new Promise(r => { at = r; });
            wv._wvTabSessionAllBack = function () { delete wv._wvTabSessionAllBack; coming = true; return back.call(this); };
            wv._wvTabSessionWindowsSave = async () => { at(); await gate; };
            wv._wvTabSessionComing = () => coming;
            try {
                await wv._wvTabSessionSwitch("b");   // returned: windows are still to come
                coming = false;
                await reached;
                // The second one's wait, held until the first one is over: refused then, as after its 20 s.
                wv._wvTabSessionSettled = async () => { asked(); await waited; return false; };
                p2 = wv._wvTabSessionSwitch("c");
                await waits;
                assert.isTrue(wv._wvTabSessionSwitching, "fixture: the second one waits");
                delete wv._wvTabSessionWindowsSave;
                release();
                assert.isOk(await wvT.waitFor(() => !wv._wvTabSessionBacking, 10000), "fixture: the first one is over");
                assert.strictEqual(wv._wvTabSessionDoc.switchingTo, "b", "fixture: and left its mark to the second one");
                refuse();
                await p2;
                assert.strictEqual(wv._wvTabSessionGetActiveId(), "b", "refused");
            }
            finally {
                coming = false; release(); refuse();
                for (const k of ["_wvTabSessionAllBack", "_wvTabSessionWindowsSave", "_wvTabSessionComing", "_wvTabSessionSettled"]) delete wv[k];
            }
            await tracked();
        });

        it("a start that finishes a switch: a document opened while it waits for the windows is not closed", async () => {
            await here([S("b", [[2]])]);
            // Both documents in the record: the tracking may have written it (700 ms) between the two openings.
            await wv._wvTabSessionTrackingFlush({ force: true });
            wv._wvTabSessionTrackingCancel();
            assert.deepEqual(keysOf(sess("a")), K(0, 1), "fixture: recorded");
            wv._wvTabSessionDoc.switchingTo = "b";
            let coming = true;
            wv._wvTabSessionComing = () => coming;
            try {
                const p = wv._wvTabSessionResume();
                assert.isOk(await wvT.waitFor(() => wv._wvTabSessionSwitching, 5000), "fixture: it waits");
                await openDoc(3);
                coming = false;
                await p;
            }
            finally { delete wv._wvTabSessionComing; }
            assert.isTrue([0, 1, 3].every((i) => open(items[i].id)), "all still open");
            assert.isNull(wv._wvTabSessionGetActiveId(), "of no session");
            assert.isUndefined(wv._wvTabSessionDoc.switchingTo);
            assert.deepEqual([keysOf(sess("a")), keysOf(sess("b"))], [K(0, 1), K(2)]);
        });
    });

    // Review j6-rest 1, 2026-12-23: a window that waits for its dialog to close (Move Window to, Save and Close) was the
    // one the next session was built in, being the oldest; it closed with that session's tabs once the dialog was answered.
    describe("a window on its way out, held by a dialog", () => {
        const COMMANDS = /** @type {Array<[string, (w: any) => Promise<void>]>} */ ([
            ["Move Window to", (w) => wv._wvMoveWindowToSession(w, false, "t")],
            ["Save and Close Window", (w) => wv._wvSaveAndCloseWindow(w, false)]]);
        const put = (w, i) => w.Zotero_Tabs.add({ type: "reader-unloaded", title: "t" + i, data: { itemID: items[i].id }, select: false });
        const marks = (w) => ["_wvNoClosedPush", "_wvSavedParkClose", "_wvRecordKept"].filter((k) => w[k]);
        const over = async () => {
            await wvT.waitFor(() => !pending(), 20000);
            assert.isOk(await wvT.waitFor(() => !wv._wvTabSessionDoc.switchingTo && wv._wvTabSessionTrackingAllowed(), 40000), "over, and tracked");
        };
        /** @type {any} */ let real;

        before(() => { real = Z.getMainWindows; return wv._wvSavedWindowsInit(); });
        afterEach(async () => {
            Z.getMainWindows = real;
            delete wv._wvTabSessionLeftMs;
            const ids = items.map((i) => i.id);
            wv._wvSavedWinDoc.windows = wv._wvSavedWindowsList().filter((e) => !(e.tabs || []).some((t) => t.data && ids.includes(t.data.itemID)));
            await wv._wvSavedWindowsPersist();
        });

        for (const [cmd, run] of COMMANDS) {
            for (const next of ["a switch", "New Session"]) {
                it(cmd + ", then " + next + ": the next session is not built in it, and stays when it closes", async () => {
                    await here([S("t", [[4]]), S("b", [[2], [4]])]);
                    const w = /** @type {any} */ (await wvT.openMainWindow());
                    assert.isOk(w, "fixture: a second main window");
                    put(w, 3);
                    // The oldest one: closing the runner's own first window for that would end the run.
                    Z.getMainWindows = function () { const l = real.call(this); return l.includes(w) ? [w, ...l.filter((x) => x !== w)] : l; };
                    if (!native()) { delete w._wvManagedWindow; win._wvManagedWindow = win._wvDevInitDone = true; }   // version: Weavero's marks of all but the oldest
                    await wv._wvTabSessionTrackingFlush({ force: true });
                    const close = w.close;
                    let ok = false;
                    wv._wvTabSessionLeftMs = 600;
                    w.windowUtils.enterModalState();   // what a dialog of this window does
                    try {
                        await run(w);
                        assert.isFalse(w.closed, "fixture: it waits");
                        await (next === "a switch" ? wv._wvTabSessionSwitch("b") : wv._wvTabSessionNewEmpty(win));
                        await over();
                        assert.notStrictEqual(wv._wvTabSessionGetActiveId(), "a", "fixture: not refused");
                        const id = wv._wvTabSessionGetActiveId(), docs = next === "a switch" ? [2, 4] : [2];
                        if (next !== "a switch") put(win, 2);
                        assert.isFalse(win.closed, "the other window stays");
                        assert.lengthOf(tabsOf(win, items[2].id), 1, "and has the session's first tabs");
                        for (const i of docs) assert.lengthOf(tabsOf(w, items[i].id), 0, "document " + i + " is not in the one on its way out");
                        await wv._wvTabSessionTrackingFlush({ force: true });
                        assert.deepEqual(keysOf(sess(id)), K(...docs), "recorded, without the window on its way out");
                        ok = true;
                        w.windowUtils.leaveModalState();
                        assert.isOk(await wvT.waitFor(() => w.closed, 10000), "closed once its dialog is answered");
                        await wvT.sleep(1000);   // fixed-wait: the tracking (700 ms) that follows a window's close
                        await wv._wvTabSessionTrackingFlush({ force: true });
                        assert.isTrue(docs.every((i) => open(items[i].id)), "the session is still open");
                        assert.deepEqual(keysOf(sess(id)), K(...docs), "and in its record");
                        assert.includeMembers(keysOf(sess("a")), K(0, 1));
                    }
                    finally {
                        if (!ok) {   // the session may be in it: it must not close, and end the run
                            w.close = () => {};
                            w.windowUtils.leaveModalState();
                            await wvT.sleep(1500);   // fixed-wait: the end of its close
                            w.close = close;
                        }
                        if (!native()) {
                            delete win._wvManagedWindow; delete win._wvDevInitDone;
                            // The switch gave the window marked so a pin and section states of its own, which only a managed window
                            // has: Zotero's again, else window-pane-prefs.spec.js fails after this one (final300, 2026-12-23).
                            wv._wvTeardownWindowPanePrefs();
                            for (const x of Zotero.getMainWindows()) wv._wvWireWindowPanePrefs(x);
                        }
                    }
                });
            }

            it(cmd + ", and no other window left: a switch uses it, and it closes no more", async () => {
                await here([S("t", [[4]]), S("b", [[2]])]);
                const w2 = /** @type {any} */ (await wvT.openMainWindow());
                assert.isOk(w2, "fixture: a second main window");
                const close = win.close;
                let asked = 0, modal = true;
                wv._wvTabSessionLeftMs = 600;
                win.windowUtils.enterModalState();
                win.close = () => { asked++; };
                try {
                    await run(win);
                    assert.isNotEmpty(marks(win), "fixture: it waits");
                    w2.close();
                    assert.isOk(await wvT.waitFor(() => Zotero.getMainWindows().length === 1, 10000), "fixture: the only one");
                    await wv._wvTabSessionSwitch("b");
                    await over();
                    assert.lengthOf(tabsOf(win, items[2].id), 1, "the session is in it");
                    assert.isEmpty(marks(win), "a window like any other");
                    asked = 0;
                    win.windowUtils.leaveModalState(); modal = false;
                    await wvT.sleep(1500);   // fixed-wait: more than the limit of its close
                    assert.strictEqual(asked, 0, "not closed when its dialog is answered");
                    assert.isNull(win.document.getElementById("wv-window-stays-toast"), "nothing to say");
                    put(win, 3);
                    await wv._wvTabSessionTrackingFlush({ force: true });
                    assert.deepEqual(keysOf(sess("b")), K(2, 3), "recorded");
                }
                finally { if (modal) win.windowUtils.leaveModalState(); await wvT.sleep(1500); win.close = close; }   // fixed-wait: the end of its close
            });
        }
    });

    describe("on a Zotero whose extra windows Weavero opens (10 and older)", () => {
        /** The extra windows open and stay empty until the function returned is called. After it asked for them a switch
         *  still writes the sessions file: on a slow disk they were back before it ended (2026-12-25). */
        function windowsWait() {
            const IN = "_wvInitDevMainWindow", real = wv[IN];
            /** @type {(v?: any) => void} */
            let go = () => {};
            const gate = new Promise(r => { go = r; });
            wv[IN] = function (...a) { void gate.then(() => real.apply(wv, a)); };
            return () => { delete wv[IN]; go(); };
        }
        it("one switch, its second window slower than the hold: the tab group in it stays", async function () {
            if (native()) this.skip();   // version: Zotero 11 has them before the switch ends
            const groups0 = JSON.stringify(wv._tabGroupsGet()), IN = "_wvInitDevMainWindow", real = wv[IN];
            try {
                await groupSeen();
                longAgo();
                wv[IN] = function (...a) { setTimeout(() => real.apply(wv, a), 4000); };   // the window there, its tabs late
                try {
                    await wv._wvTabSessionSwitch("c");
                    assert.isOk(await wvT.waitFor(() => inGroup() === 2, 20000), "its tabs are open");
                }
                finally { delete wv[IN]; }
                assert.isTrue(hasGroup(), "the group is there");
                assert.isOk(await wvT.waitFor(() => !held(), 10000), "the hold ends");
                assert.isTrue(hasGroup(), "and it stays");
            }
            finally { wv._tabGroupsSet(JSON.parse(groups0)); }
        });

        // Zotero 10 restores the first window's saved tabs into every main window, at the end of its init, behind both
        // trees; the switch's own save of Zotero's session gave it that list again (GitHub's slow row, 2026-12-25).
        it("the new window's collections come late: it gets its own tabs only, in the window and in the record", async function () {
            if (native()) this.skip();   // version: Zotero 11 opens the windows itself, each with its own tabs
            await here([S("b", [[2], [4]])]);
            const IN = "_wvSuppressNativePaneRestore", real = wv[IN];
            /** @type {any} */ let zoteros;
            wv[IN] = function (w) {
                const P = w.ZoteroPane, trees = P.initCollectionsTree;
                P.initCollectionsTree = async function (...a) {
                    await wvT.waitFor(() => !pending() && wv._wvTabSessionDoc.switchingTo === undefined, 20000);   // the switch is over
                    await wvT.sleep(2500);   // fixed-wait: past the window's own clean-up, 1.6 s after its init, which closes what came before it
                    const r = await trees.apply(this, a);
                    zoteros = Zotero.Session.state.windows.find(x => x.type === "pane");
                    return r;
                };
                return real.call(this, w);
            };
            try {
                await wv._wvTabSessionSwitch("b");
                assert.isOk(await wvT.waitFor(() => zoteros, 30000), "Zotero restores its saved tabs now");
                assert.include(zoteros.tabs.map(t => t.data && t.data.itemID), items[2].id, "fixture: the first window's");
            }
            finally { delete wv[IN]; }
            await wvT.sleep(1000);   // fixed-wait: room for tabs that must not come
            const w = Zotero.getMainWindows().find(x => x !== win);
            assert.deepEqual(w.Zotero_Tabs._tabs.filter(t => t.type !== "library").map(t => t.data.itemID), [items[4].id], "the second window's own tab");
            await wv._wvTabSessionTrackingFlush({ force: true });
            assert.deepEqual(keysOf(sess("b")), K(2, 4), "each once in the record");
        });

        it("a switch asked while the first's extra windows are still to come: that session keeps them, the new one gets none", async function () {
            if (native()) this.skip();   // version: Zotero 11 opens the windows itself and the switch waits for them
            await here([S("b", [[2], [3], [4]]), S("c", [[0]])]);
            const come = windowsWait();
            let next;
            try {
                await wv._wvTabSessionSwitch("b");
                assert.isTrue(pending(), "its extra windows are still to come");
                next = wv._wvTabSessionSwitch("c");
            }
            finally { come(); }
            await next;
            await wvT.waitFor(() => !pending(), 20000);
            await wvT.sleep(1500);   // fixed-wait: a window still to come would open, and the tracking (700 ms) would write
            assert.deepEqual(keysOf(sess("b")), K(2, 3, 4), "all three windows' documents");
            assert.lengthOf(sess("b").windows, 3);
            assert.deepEqual(keysOf(sess("c")), K(0));
            assert.lengthOf(Zotero.getMainWindows(), 1, "no window of the session left");
            for (const i of [2, 3, 4]) assert.isFalse(open(items[i].id), "document " + i + " is not open");
        });

        it("extra windows that never come: the next switch is refused and says so; later it goes through, and the session has them all", async function () {
            if (native()) this.skip();   // version: as above
            await here([S("b", [[2], [3], [4]]), S("c", [[0]])]);
            const real = Z.openMainWindow, ms = wv._wvTabSessionSettleMs;
            Z.openMainWindow = () => {};
            wv._wvTabSessionSettleMs = 1000;
            try {
                await wv._wvTabSessionSwitch("b");
                assert.isFalse(wv._wvTabSessionTrackingAllowed(), "a half-built workspace is not tracked");
                await openDoc(1);   // opened meanwhile: in no record yet
                await wv._wvTabSessionSwitch("c");
                assert.strictEqual(wv._wvTabSessionGetActiveId(), "b", "not switched");
                assert.isTrue(open(items[1].id) && open(items[2].id), "nothing closed");
                assert.include(notice(), "Nothing was closed", "and it says so");
                assert.deepEqual(keysOf(sess("b")), K(2, 3, 4), "its record as it was");
                wv._wvDevSpawnAt = Date.now() - 36000;   // the windows' own limit is over
                await wv._wvTabSessionSwitch("c");
                assert.strictEqual(wv._wvTabSessionGetActiveId(), "c");
            }
            finally { Z.openMainWindow = real; if (ms === undefined) delete wv._wvTabSessionSettleMs; else wv._wvTabSessionSettleMs = ms; }
            assert.deepEqual(keysOf(sess("b")), K(1, 2, 3, 4), "with the document opened meanwhile");
            assert.lengthOf(sess("b").windows, 3, "and the windows that never came");
            assert.lengthOf(wv._wvDevSpawnQueue, 0, "nothing of it waits for the next window opened");
        });

        /** Switches to "b" with no window coming, and quits: the windows of the store that quit writes. */
        async function quitAfterSwitch() {
            const real = Z.openMainWindow, ns = /** @type {any} */ (Zotero.Weavero), R = Z.Reader, ownOpen = Object.prototype.hasOwnProperty.call(R, "open"), realOpen = R.open;
            const was = { q: wv._wvQuitting, f: wv._wvWindowStoreFrozen, c: wv._wvClosedInSeries, nq: ns._quitting, nf: ns._storeFrozen };
            let written = null;
            Z.openMainWindow = () => {};
            R.open = async function (...a) { return a[2] && a[2].openInWindow ? undefined : realOpen.apply(R, a); };
            wv._wvClosedInSeries = [];
            wv._wvWindowStoreWrite = (d) => { written = d; };
            wv._wvPinAnchorLastViewed = () => {};
            wv._wvRcQuitDrop = () => {};
            try {
                await wv._wvTabSessionSwitch("b");
                wv._wvWindowStoreQuitFlush();
            }
            finally {
                Z.openMainWindow = real;
                if (ownOpen) R.open = realOpen; else delete R.open;
                for (const k of ["_wvWindowStoreWrite", "_wvPinAnchorLastViewed", "_wvRcQuitDrop"]) delete wv[k];
                wv._wvQuitting = was.q; wv._wvWindowStoreFrozen = was.f; wv._wvClosedInSeries = was.c;
                ns._quitting = was.nq; ns._storeFrozen = was.nf;
                wv._wvDevSpawnQueue = []; wv._wvPendingDevWindow = false;
                wv._wvWTRestoreMap = {}; wv._wvWTRestoreActive = false;
                if (wv._wvTabSessionEntryTimersStop) wv._wvTabSessionEntryTimersStop();
            }
            return written.windows;
        }
        it("Zotero quits while a switch's extra windows are still to come: the next start has them", async function () {
            if (native()) this.skip();   // version: as above
            await here([S("b", [[2], [3], [4]])]);
            const ids = (await quitAfterSwitch()).filter((w) => w.kind === "main-dev").flatMap((w) => w.tabs).map((t) => t.data && t.data.itemID);
            // The first extra window is asked for already (its own record: the queue's head until it opens).
            assert.includeMembers(ids, [items[3].id, items[4].id], "both windows are in what the next start reads");
        });
        it("the switch stays marked as under way until its last window is back", async function () {
            if (native()) this.skip();   // version: as above
            await here([S("b", [[2], [3], [4]])]);
            const come = windowsWait();
            try {
                await wv._wvTabSessionSwitch("b");
                assert.isTrue(pending(), "its extra windows are still to come");
                await wv._wvTabSessionWriteChain;
                const file = JSON.parse(await IOUtils.readUTF8(wv._wvTabSessionPath()));
                assert.deepEqual([file.activeSessionId, file.switchingTo], ["b", "b"], "a start now finishes it");
            }
            finally { come(); }
            assert.isOk(await wvT.waitFor(() => !wv._wvTabSessionDoc.switchingTo, 30000), "then its mark goes");
            assert.isFalse(pending(), "with every window back");
            assert.isOk(await wvT.waitFor(() => wv._wvTabSessionTrackingAllowed(), 8000), "and it is tracked");
            assert.deepEqual([keysOf(sess("a")), keysOf(sess("b"))], [K(0, 1), K(2, 3, 4)]);
        });
        it("Zotero quits while a switch's reader windows are still to come: the next start has them, with their documents", async function () {
            if (native()) this.skip();   // version: Zotero 11 has no reader windows
            const b = S("b", [[]]);
            b.windows.push(Object.assign(S("", [[2, 3]]).windows[0], { kind: "reader" }), Object.assign(S("", [[4]]).windows[0], { kind: "reader" }));
            await here([b]);
            const got = (await quitAfterSwitch()).filter((w) => w.kind === "reader").map((w) => [w.nativeItemID, ...w.extras.map((x) => x.itemID)]);
            assert.deepEqual(got.sort((x, y) => x[0] - y[0]), [[items[2].id, items[3].id], [items[4].id]]);
        });
        // Zotero ignores close() on a window with a dialog open.
        for (const never of [false, true]) {
            it("windows of the session left that " + (never ? "never close are open windows like any other" : "ignore their close: asked again, and in no other record meanwhile"), async function () {
                if (native()) this.skip();   // version: Zotero 11's switch closes its windows another way (_wvCloseQuietly)
                const m = S("m", [[0], [1]]);
                m.windows.push(Object.assign(S("", [[2, 3]]).windows[0], { kind: "reader" }));
                await here([m, S("b", [[4]])]);
                const done = async (what) => assert.isOk(await wvT.waitFor(() => !wv._wvTabSessionDoc.switchingTo && wv._wvTabSessionTrackingAllowed(), 40000), what + " is open and tracked");
                await wv._wvTabSessionSwitch("m");
                await done("m");
                // Over after 30 s even while the window's first document still loads, its other tabs still to come: left then, they
                // are in the record of "m", and in no window (a slow Mac, 2026-12-25).
                const whole = () => [...Services.wm.getEnumerator("zotero:reader")].some((w) => !w.closed && /** @type {any} */ (w)._wvWT && /** @type {any} */ (w)._wvWT.tabs.length === 2);
                assert.isOk(await wvT.waitFor(whole, 60000), "fixture: the reader window has its two documents");
                const extra = /** @type {any[]} */ ([...Zotero.getMainWindows().slice(1), ...Services.wm.getEnumerator("zotero:reader")]);
                assert.lengthOf(extra, 2);
                const closes = extra.map((w) => w.close);   // the window's own: deleted, it has none
                try {
                    if (never) wv._wvTabSessionLeftMs = 600;
                    for (const w of extra) w.close = () => {};
                    const p = wv._wvTabSessionSwitch("b");
                    if (!never) {
                        assert.isOk(await wvT.waitFor(() => wv._wvTabSessionGetActiveId() === "b", 20000));
                        assert.deepEqual([wv._wvWindowStoreCaptureDevWindows(), wv._wvWindowStoreCaptureReaderWindows()], [[], []], "what the next start opens");
                        assert.deepEqual(keysOf({ windows: wv._wvTabSessionCaptureWindows() }), K(4), "what the session would record");
                        assert.strictEqual(wv._wvTabSessionDoc.switchingTo, "b", "the switch is not over");
                        extra.forEach((w, i) => { w.close = closes[i]; });
                        assert.isOk(await wvT.waitFor(() => extra.every((w) => w.closed), 15000), "closed");
                    }
                    await p;
                    await done("b");
                    await wv._wvTabSessionTrackingFlush();
                    assert.deepEqual(keysOf(sess("m")), K(0, 1, 2, 3), "the session left");
                    // the switch closes the tabs of a main window itself: only the reader window still has its documents
                    assert.deepEqual(keysOf(sess("b")), never ? K(2, 3, 4) : K(4), "the session opened");
                }
                finally { delete wv._wvTabSessionLeftMs; extra.forEach((w, i) => { try { w.close = closes[i]; w.close(); } catch (e) {} }); }
                assert.isOk(await wvT.waitFor(() => extra.every((w) => w.closed), 15000), "closed");
            });
        }
        it("a window of the session left with a dialog open closes once the dialog is answered, however long it takes", async function () {
            const m = S("m", [[0]]);
            m.windows.push(Object.assign(S("", [[2, 3]]).windows[0], { kind: "reader" }));
            await here([m, S("b", [[4]])]);
            const over = async (what) => assert.isOk(await wvT.waitFor(() => !wv._wvTabSessionDoc.switchingTo && wv._wvTabSessionTrackingAllowed(), 40000), what + " is open and tracked");
            await wv._wvTabSessionSwitch("m");
            await over("m");
            const [w] = /** @type {any[]} */ (native() ? Zotero.getMainWindows().filter((x) => !(x.ZoteroPane && x.ZoteroPane.libraryView)) : [...Services.wm.getEnumerator("zotero:reader")]);
            assert.isOk(w, "m's second window");
            wv._wvTabSessionLeftMs = 600;
            w.windowUtils.enterModalState();   // what a dialog of this window does
            let modal = true;
            try {
                await wv._wvTabSessionSwitch("b");
                await over("b");
                await wvT.sleep(1500);   // fixed-wait: more than the limit of a window without a dialog
                assert.isFalse(w.closed, "Zotero ignores its close()");
                await wv._wvTabSessionTrackingFlush();
                assert.deepEqual([keysOf(sess("m")), keysOf(sess("b"))], [K(0, 2, 3), K(4)], "in its own session only");
                w.windowUtils.leaveModalState(); modal = false;
                for (const t = Date.now(); Date.now() - t < 1000;);   // a stalled computer: the whole limit is gone before the next round
                assert.isOk(await wvT.waitFor(() => w.closed, 10000), "closed");
            }
            finally { delete wv._wvTabSessionLeftMs; if (modal) w.windowUtils.leaveModalState(); try { w.close(); } catch (e) {} }
        });
        for (const [what, go] of /** @type {Array<[string, () => Promise<void>]>} */ ([["a switch", () => wv._wvTabSessionSwitch("b")], ["New Session", () => wv._wvTabSessionNewEmpty(win)]])) {
            it(what + ": Zotero's own windows are saved once those of the session left are gone, not only closed", async function () {
                const m = S("m", [[0]]);
                m.windows.push(Object.assign(S("", [[2, 3]]).windows[0], { kind: "reader" }));
                await here([m, S("b", [[4]])]);
                const over = async () => assert.isOk(await wvT.waitFor(() => !wv._wvTabSessionDoc.switchingTo && wv._wvTabSessionTrackingAllowed(), 40000), "over");
                await wv._wvTabSessionSwitch("m");
                await over();
                const [w] = /** @type {any[]} */ (native() ? Zotero.getMainWindows().filter((x) => !(x.ZoteroPane && x.ZoteroPane.libraryView)) : [...Services.wm.getEnumerator("zotero:reader")]);
                assert.isOk(w, "m's second window");
                const listed = () => [...Services.wm.getEnumerator(null)].includes(w), close = w.close, save = Z.Session.save, seen = [];
                if (!native()) {   // version: Zotero 11's own session file says which window had the focus
                    const kind = () => (wv._wvWindowStoreFocusDescriptor() || {}).kind;
                    assert.isOk(await wvT.waitFor(() => { w.focus(); return kind() === "reader"; }, 10000), "it has the focus");
                    w._wvNoClosedPush = true;
                    assert.strictEqual(kind(), "anchor", "put away, it is not the window the next start gives the focus to");
                    w._wvNoClosedPush = false;
                }
                // A slow unload: closed at once, gone a second and a half later.
                w.close = () => {
                    w.close = () => {};
                    Object.defineProperty(w, "closed", { configurable: true, value: true });
                    setTimeout(() => { delete w.closed; w.close = close; w.close(); }, 1500);
                };
                Z.Session.save = function (...a) { seen.push(listed()); return save.apply(this, a); };
                try { await go(); await over(); }
                finally { Z.Session.save = save; }
                assert.isNotEmpty(seen, "saved");
                assert.notInclude(seen, true, "never with that window");
                assert.isFalse(listed());
            });
        }
        it("no session is active and extra windows are still to come: New Session closes and records nothing", async function () {
            if (native()) this.skip();   // version: as above
            await store([S("c", [[0]])], null);
            await openDoc(1);
            const ms = wv._wvTabSessionSettleMs;
            wv._wvTabSessionSettleMs = 600;
            wv._wvDevSpawnQueue = [{ kind: "main-dev", tabs: wv._wvTabSessionToGetStateTabs([rec(2)]) }];
            wv._wvPendingDevWindow = true;
            wv._wvDevSpawnAt = Date.now();
            try {
                await wv._wvTabSessionNewEmpty(win);
                assert.isTrue(open(items[1].id), "the document stays open");
                assert.lengthOf(wv._wvDevSpawnQueue, 1, "the window is still to come");
                assert.deepEqual(wv._wvTabSessionList().map(s => s.id), ["c"], "no session made, none written");
            }
            finally { wv._wvDevSpawnQueue = []; wv._wvPendingDevWindow = false; if (ms === undefined) delete wv._wvTabSessionSettleMs; else wv._wvTabSessionSettleMs = ms; }
        });

        it("an extra window comes back with its colour and pane sizes", async function () {
            if (native()) this.skip();   // version: Zotero 11 takes the other path (_wvTabSessionStoredWindow), which has them
            const real = wv._wvTabSessionApplyMainState;
            const seen = [];
            wv._wvTabSessionApplyMainState = function (w, entry) { seen.push({ extra: !!(w && w._wvManagedWindow), entry }); return real.call(this, w, entry); };
            const sizes = wv._wvPaneSizesCapture(win) || {};
            try {
                await here([S("b", [[2], [3]], [{}, { glyph: 5, glyphPicked: true, paneSizes: sizes }])]);
                await wv._wvTabSessionSwitch("b");
                assert.isOk(await wvT.waitFor(() => !pending() && open(items[3].id), 25000), "the extra window is there");
            }
            finally { delete wv._wvTabSessionApplyMainState; }
            const w2 = Zotero.getMainWindows().find(w => tabsOf(w, items[3].id).length);
            assert.deepEqual(wv._wvGlyphFields(w2), { glyph: 5, glyphPicked: true }, "its colour");
            const e = seen.filter(s => s.extra);
            assert.lengthOf(e, 1);
            assert.deepEqual(e[0].entry.paneSizes, sizes, "its pane sizes");
        });
    });
});
