/* global describe, it, before, beforeEach, after, afterEach, assert, Zotero, IOUtils, wvT */
// The Researchers tab ("wvpeople", people.ts) at a start (MJT 2026-12-03: "The Researcher
// tab took a long time to appear"). It waited for the tab groups' guard, lifted 3 s after
// the windows were back. On a Zotero with its own windows it now comes back while the
// START's guard is still on, as soon as Zotero has put every saved tab back (each goes to
// its saved number: a tab put in before the end shifts the ones after it) -- never during a
// session switch, never in a window whose restore still runs or without the session filter.
// Zotero 9 and 10: the guard is waited for, as before.
describe("Weavero — the Researchers tab at a start", function () {
    this.timeout(120000);
    let wv, lib, w, T, pdf, note, saved;
    const S = /** @type {any} */ (Zotero).Session;
    const isPp = (t) => /^wvpeople(-|$)/.test(String((t && t.type) || ""));
    const pp = (win) => win.Zotero_Tabs._tabs.find(isPp) || null;
    const ids = () => T._tabs.filter((t) => !isPp(t)).map((t) => t.id);
    const FIELDS = ["_wvTabGroupRestoreGuard", "_wvStartupGuard", "_wvTabSessionSwitching", "_wvPpTabsPending", "_wvPpTabsUntil", "_wvPpTabsRead", "_wvStartupReason"];

    /** The record Weavero keeps of window `win`'s Researchers tab, closed after. */
    function recordOf(win, opts) {
        const t = wv._wvPeopleTabOpen(win, { select: !!(opts && opts.select), index: opts && opts.index });
        assert.ok(t, "fixture: the tab");
        if (opts && opts.pin && typeof win.Zotero_Tabs.setPinned === "function") win.Zotero_Tabs.setPinned(t.id, true);
        wv._wvPpTabsRead = true;
        wv._wvPpTabsPending = [];
        wv._wvPpTabsLast = null;
        wv._wvPeopleTabsPersist(true);
        const i = win.Zotero_Tabs._tabs.indexOf(t);
        const recs = JSON.parse(wv._wvPpTabsLast).tabs;
        const rec = recs.find((r) => r.i === i && r.w.length === win.Zotero_Tabs._tabs.length - 1);
        assert.ok(rec, "fixture: its record: " + wv._wvPpTabsLast);
        wv._wvPeopleTabClose(win);
        assert.isNull(pp(win), "fixture: closed");
        return rec;
    }
    /** The state of a start: these records to bring back, the start's guard on. `reason`:
     *  the bootstrap reason, APP_STARTUP (1) unless given (a reload: 3, 5, 7...). */
    function starting(recs, reason) {
        wv._wvPpTabsPending = recs;
        wv._wvPpTabsUntil = Date.now() + 60000;
        wv._wvTabGroupRestoreGuard = true;
        wv._wvStartupGuard = true;
        wv._wvTabSessionSwitching = false;
        wv._wvStartupReason = reason === undefined ? 1 : reason;
    }
    const stopTimer = () => { try { lib.wvClearTimeout(wv._wvPpTabsRestoreT); } catch (e) {} wv._wvPpTabsRestoreT = null; };
    /** One try, its own timer stopped: what the next try sees is this test's to set. */
    const tryNow = () => { wv._wvPeopleTabsRestoreAll(); stopTimer(); };
    async function withPending(list, fn) {
        const own = Object.prototype.hasOwnProperty.call(S, "getPendingPaneStates");
        const orig = S.getPendingPaneStates;
        S.getPendingPaneStates = () => list.slice();
        try { return await fn(); }
        finally { if (own) S.getPendingPaneStates = orig; else delete S.getPendingPaneStates; }
    }

    before(async function () {
        wv = wvT.plugin();
        lib = wvT.lib();
        if (!wv || !lib) wvT.absent("plugin");
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvPeopleTabsPersist", "_wvPeopleTabsRestoreAll", "_wvPeopleTabsLoad", "_wvPatchTabsGetState"]) wvT.method(m);
        if (!wv._wvPeopleOn()) wvT.absent("enablePeople on by default");
        saved = {};
        for (const k of FIELDS) saved[k] = wv[k];
        for (const x of Zotero.getMainWindows()) wv._wvPeopleTabClose(x);
        pdf = await wvT.createTestPDFItem("wv-people-startup");
        note = new Zotero.Item("note");
        note.libraryID = Zotero.Libraries.userLibraryID;
        note.setNote("<p>WV-TEST people startup</p>");
        await note.saveTx();
        w = await wvT.openMainWindow();
        assert.ok(w, "a second main window");
        T = w.Zotero_Tabs;
        T.add({ type: "reader-unloaded", title: "WV pdf", data: { itemID: pdf.id }, select: false });
        T.add({ type: "note-unloaded", title: "WV note", data: { itemID: note.id }, select: false });
        // fixed-wait: the split view's own first look in a new window (1.5 s), counted below.
        await wvT.sleep(2000);
    });

    beforeEach(function () { stopTimer(); });

    afterEach(function () {
        stopTimer();
        for (const k of FIELDS) wv[k] = saved[k];
        wv._wvPpTabsPending = [];
        for (const x of Zotero.getMainWindows()) { try { wv._wvPeopleTabClose(x); } catch (e) {} }
    });

    after(async function () {
        if (w) { w.close(); await wvT.waitFor(() => w.closed, 8000); }
        await wvT.erase(note);
        await wvT.erase(pdf);
        if (wv) wv._wvPeopleTabsPersist(true);
    });

    it("the recorded tab is looked for as soon as the record is read, not 1.5 s later; its 90 s start then", async function () {
        wv._wvPeopleTabOpen(w, { select: false });
        wv._wvPpTabsRead = true;
        wv._wvPpTabsPending = [];
        wv._wvPpTabsLast = null;
        wv._wvPeopleTabsPersist(true);
        const path = wv._wvPeopleTabsPath();
        for (let i = 0; i < 50; i++) {
            let txt = "";
            try { txt = await IOUtils.readUTF8(path); } catch (e) {}
            if (txt === wv._wvPpTabsLast) break;
            await wvT.sleep(100);   // fixed-wait: polls the file (waitFor takes no async check)
        }
        wv._wvPeopleTabClose(w);
        const proto = Object.getPrototypeOf(wv);
        let calls = 0;
        // The records gone with the first try: no later one in the middle of another test.
        wv._wvPeopleTabsRestoreAll = function () { calls++; wv._wvPpTabsPending = []; };
        try {
            wv._wvPpTabsPending = null;
            const t0 = Date.now();
            await wv._wvPeopleTabsLoad();
            assert.ok(await wvT.waitFor(() => calls > 0, 1000, 10), "a first try within a second of the read");
            assert.isBelow(wv._wvPpTabsUntil - t0, 90000 + 20000, "the 90 s run from that try");
            assert.isAbove(wv._wvPpTabsUntil - t0, 89000);
        }
        finally {
            delete wv._wvPeopleTabsRestoreAll;
            assert.strictEqual(wv._wvPeopleTabsRestoreAll, proto._wvPeopleTabsRestoreAll);
            wv._wvPpTabsPending = [];
        }
    });

    it("a window is known by its tabs whether their items are loaded or not", function () {
        const rec = recordOf(w);
        assert.lengthOf(rec.w, 3, "fixture: the library, the PDF, the note: " + rec.w);
        const orig = Zotero.Items.get;
        /** @type {any} */ (Zotero.Items).get = function (id) {
            if (id === pdf.id) throw new Error("not loaded");
            return orig.apply(this, [id]);
        };
        try { assert.deepEqual(recordOf(w).w, rec.w, "the same with the PDF's item not loaded"); }
        finally { Zotero.Items.get = orig; }
    });

    it("the record is kept when the tab cannot be opened", function () {
        const rec = recordOf(w);
        starting([rec]);
        wv._wvTabGroupRestoreGuard = false;
        wv._wvPeopleTabOpen = () => null;
        try { tryNow(); }
        finally { delete wv._wvPeopleTabOpen; }
        assert.deepEqual(wv._wvPpTabsPending, [rec], "kept for a later try");
        tryNow();
        assert.ok(pp(w), "and back then");
        assert.lengthOf(wv._wvPpTabsPending, 0);
    });

    // safe140 (2026-12-22): two windows with the same tabs, a Researchers tab in each: both records went to the first.
    it("two windows holding the same, a Researchers tab in each: each gets its own back", async function () {
        const w2 = await wvT.openMainWindow();
        assert.ok(w2, "a third main window");
        try {
            w2.Zotero_Tabs.add({ type: "reader-unloaded", title: "WV pdf", data: { itemID: pdf.id }, select: false });
            w2.Zotero_Tabs.add({ type: "note-unloaded", title: "WV note", data: { itemID: note.id }, select: false });
            const rec = recordOf(w);
            wv._wvPeopleTabClose(w);
            starting([rec, JSON.parse(JSON.stringify(rec))], 7);
            wv._wvTabGroupRestoreGuard = false;
            wv._wvStartupGuard = false;
            tryNow();
            assert.ok(pp(w), "one in the first");
            assert.ok(pp(w2), "one in the second");
            assert.lengthOf(wv._wvPpTabsPending, 0);
            // A tab the user opened meanwhile is that window's own: none is added to the other one.
            wv._wvPeopleTabClose(w);
            wv._wvPeopleTabClose(w2);
            starting([rec], 7);
            wv._wvTabGroupRestoreGuard = false;
            wv._wvStartupGuard = false;
            wv._wvPeopleTabOpen(w, { select: false });
            tryNow();
            assert.isNull(pp(w2), "the user's own tab is enough");
        }
        finally { stopTimer(); w2.close(); await wvT.waitFor(() => w2.closed, 8000); }
    });

    it("Zotero 9 and 10: the guard is waited for", function () {
        if (wvT.nativeWindows()) this.skip(); // version: Zotero 11 does not wait for it (below)
        const rec = recordOf(w);
        starting([rec]);
        tryNow();
        assert.isNull(pp(w), "held");
        assert.deepEqual(wv._wvPpTabsPending, [rec]);
        wv._wvTabGroupRestoreGuard = false;
        tryNow();
        assert.ok(pp(w), "back with the guard's end");
    });

    // ptab140 (MJT 2026-12-20, "The Researchers tab is taking some time to appear after a reload
    // of the plugin"): at a reload no saved window is put back; Zotero 10 waited 4-5 s for the guard.
    it("a reload (any reason but APP_STARTUP): the start's guard holds nothing, on any Zotero", async function () {
        const rec = recordOf(w, { index: 1, select: true });
        starting([rec], 7);
        // Zotero 11's list of saved windows still to restore is not what a reload waits on.
        await withPending([{ type: "pane" }], () => tryNow());
        const t = pp(w);
        assert.ok(t, "back with the guard on");
        assert.strictEqual(T._tabs.indexOf(t), rec.i, "at its place");
        assert.strictEqual(T.selectedID, t.id, "selected as it was");
        assert.isTrue(wv._wvTabGroupRestoreGuard, "the group guard untouched");
    });

    it("a reload: a session switch still holds it", function () {
        const rec = recordOf(w);
        starting([rec], 3);
        wv._wvTabSessionSwitching = true;
        tryNow();
        assert.isNull(pp(w), "held during a session switch");
        assert.deepEqual(wv._wvPpTabsPending, [rec]);
    });

    it("the session filter put on: the held tab comes back a task later, not at the next 250 ms try", async function () {
        const rec = recordOf(w);
        starting([rec], 7);
        lib.wvUnwrap(T, "getState", "normalize");
        try {
            tryNow();
            assert.isNull(pp(w), "held without the filter");
        }
        finally { wv._wvPatchTabsGetState(w); }
        stopTimer();
        // What the "tabs-getstate" wiring entry does after the wrap (window-wiring.ts).
        wv._wvPeopleTabsFilterOn(w);
        assert.isNull(pp(w), "not inside the wiring entry");
        assert.ok(await wvT.waitFor(() => !!pp(w), 200, 5), "back a task later: " + JSON.stringify(wv._wvPpTabsPending));
        assert.isFalse(T.getState().some(isPp), "left out of what Zotero saves");
    });

    // Zotero.Notifier.trigger awaits each observer in turn (notifier.js), so the notice of a tab added just before can
    // reach Weavero's observer after the filter is on. Its "look again in 1 s" took the place of the return a task
    // later, and the tab came back a second later. Here Weavero's answer to that notice is held until the filter is on.
    it("a tab's late \"added\" notice does not put the held tab off by a second", async function () {
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvPeopleTabsRestoreSoon"), orig = wv._wvPeopleTabsRestoreSoon;
        const held = [];
        try {
            wv._wvPeopleTabsRestoreSoon = function (ms) { if (ms === 1000) held.push(ms); else orig.call(this, ms); };
            const rec = recordOf(w);
            assert.ok(await wvT.waitFor(() => held.length > 0, 5000, 5), "fixture: the notice of the added tab reached Weavero");
            if (own) wv._wvPeopleTabsRestoreSoon = orig; else delete wv._wvPeopleTabsRestoreSoon;
            starting([rec], 7);
            wv._wvPeopleTabsFilterOn(w);
            assert.isNull(pp(w), "fixture: not back yet");
            wv._wvPeopleTabsRestoreSoon(held[0]);
            assert.ok(await wvT.waitFor(() => !!pp(w), 200, 5), "back a task later");
        }
        finally { if (own) wv._wvPeopleTabsRestoreSoon = orig; else delete wv._wvPeopleTabsRestoreSoon; }
    });

    describe("on a Zotero with its own windows, the start's guard on", function () {
        before(function () {
            if (!wvT.nativeWindows()) this.skip(); // version: Zotero.Session.getPendingPaneStates is Zotero 11's
        });

        it("every saved window restored: the tab is back at its place, pinned, selected; the guard, the groups and the other tabs as they were", async function () {
            // Each tab brought back asks for its split once the guard is off, looking every 500 ms. The looks the cases
            // before left would ask during this one: twice between two looks at the count (0, then 2), or in its place.
            wv._wvTabGroupRestoreGuard = false;
            // fixed-wait: one look (500 ms) with the guard off ends them all.
            await wvT.sleep(700);
            const rec = recordOf(w, { index: 1, pin: true, select: true });
            const order = ids();
            const groups = JSON.stringify(wv._tabGroupsGet());
            T.select(order[0]);
            starting([rec]);
            const asked = [];
            wv._wvTabSplitRestore = (win) => { asked.push(win); };
            try {
                await withPending([], () => tryNow());
                const t = pp(w);
                assert.ok(t, "back with the guard on");
                assert.strictEqual(T._tabs.indexOf(t), rec.i, "at its place");
                assert.strictEqual(!!t.pinned, !!rec.pin, "pinned as it was");
                assert.isTrue(!!rec.pin, "fixture: pinned");
                assert.strictEqual(T.selectedID, t.id, "selected as it was");
                assert.deepEqual(ids(), order, "the other tabs in their order");
                assert.isTrue(wv._wvTabGroupRestoreGuard, "the group guard untouched");
                assert.strictEqual(JSON.stringify(wv._tabGroupsGet()), groups, "the groups too");
                assert.isFalse(T.getState().some(isPp), "never in what Zotero saves");
                assert.lengthOf(wv._wvPpTabsPending, 0);
                assert.lengthOf(asked, 0, "its split waits for the guard");
                wv._wvTabGroupRestoreGuard = false;
                assert.ok(await wvT.waitFor(() => asked.includes(w), 5000, 50), "and forms after it");
            }
            finally { delete wv._wvTabSplitRestore; }
        });

        it("a saved window still to restore: held, then back", async function () {
            const rec = recordOf(w);
            starting([rec]);
            await withPending([{ type: "pane" }], () => tryNow());
            assert.isNull(pp(w), "held");
            assert.deepEqual(wv._wvPpTabsPending, [rec], "the record kept");
            await withPending([], () => tryNow());
            assert.ok(pp(w), "back");
        });

        it("a restore that runs in the window: the tab waits for its end, and the other tabs keep their order", async function () {
            const rec = recordOf(w);
            const TYPE = "wvtestslow";
            const x = await wvT.openMainWindow();
            let gate = null;
            try {
                const Tx = x.Zotero_Tabs;
                assert.ok(Tx.tabHooks && Tx.tabHooks.restoreState, "fixture: the restore hooks");
                const held = new Promise((r) => { gate = r; });
                Tx.tabHooks.restoreState[TYPE] = async () => { await held; return { itemID: null }; };
                // The second window restores the same three tabs, the first one closed out of
                // the way: the record is then its window's.
                const run = Tx.restoreState([
                    { type: "reader", title: "WV pdf", data: { itemID: pdf.id } },
                    { type: TYPE, title: "Slow" },
                    { type: "note", title: "WV note", data: { itemID: note.id } },
                ]);
                // What the window holds so far, as its record.
                assert.isOk(await wvT.waitFor(() => Tx._tabs.some((t) => t.data && t.data.itemID === pdf.id), 5000, 20), "fixture: the PDF's tab back, the restore still running");
                const part = Object.assign({}, rec, { w: rec.w.filter((d) => !d.startsWith("note")), i: 1 });
                starting([part]);
                await withPending([], () => tryNow());
                assert.isNull(pp(x), "not while the restore runs");
                gate(null);
                await run;
                const order = Tx._tabs.map((t) => t.id);
                starting([rec]);
                wv._wvPeopleTabClose(w);
                T.close(T._tabs.filter((t) => t.data && t.data.itemID).map((t) => t.id));
                await withPending([], () => tryNow());
                assert.ok(pp(x), "back once it ended: " + JSON.stringify(wv._wvPpTabsPending));
                assert.deepEqual(Tx._tabs.filter((t) => !isPp(t)).map((t) => t.id), order, "the others in their order");
            }
            finally {
                if (gate) gate(null);
                x.close();
                await wvT.waitFor(() => x.closed, 8000);
                for (const t of T._tabs.filter((z) => z.data && z.data.itemID)) T.close(t.id);
                T.add({ type: "reader-unloaded", title: "WV pdf", data: { itemID: pdf.id }, select: false });
                T.add({ type: "note-unloaded", title: "WV note", data: { itemID: note.id }, select: false });
            }
        });

        it("a session switch, or a guard that is not the start's: held", async function () {
            const rec = recordOf(w);
            starting([rec]);
            wv._wvTabSessionSwitching = true;
            await withPending([], () => tryNow());
            assert.isNull(pp(w), "held during a session switch");
            wv._wvTabSessionSwitching = false;
            wv._wvStartupGuard = false;
            await withPending([], () => tryNow());
            assert.isNull(pp(w), "held by a guard that is not the start's");
            assert.deepEqual(wv._wvPpTabsPending, [rec]);
            wv._wvTabGroupRestoreGuard = false;
            tryNow();
            assert.ok(pp(w), "back with that guard's end");
        });

        it("no session filter on the window: no tab", async function () {
            const rec = recordOf(w);
            starting([rec]);
            lib.wvUnwrap(T, "getState", "normalize");
            try {
                await withPending([], () => tryNow());
                assert.isNull(pp(w), "held");
                assert.deepEqual(wv._wvPpTabsPending, [rec]);
            }
            finally { wv._wvPatchTabsGetState(w); }
            await withPending([], () => tryNow());
            assert.ok(pp(w), "back with the filter");
            assert.isFalse(T.getState().some(isPp), "left out of what Zotero saves");
        });

        it("two windows, each with its own: each tab back in its window, once", async function () {
            const x = await wvT.openMainWindow();
            let n2 = null;
            try {
                n2 = new Zotero.Item("note");
                n2.libraryID = Zotero.Libraries.userLibraryID;
                n2.setNote("<p>WV-TEST people startup, the other window</p>");
                await n2.saveTx();
                x.Zotero_Tabs.add({ type: "note-unloaded", title: "WV n2", data: { itemID: n2.id }, select: false });
                const a = recordOf(w), b = recordOf(x);
                starting([a, b]);
                await withPending([], () => { tryNow(); tryNow(); });
                assert.strictEqual(T._tabs.filter(isPp).length, 1, "the first window's");
                assert.strictEqual(x.Zotero_Tabs._tabs.filter(isPp).length, 1, "the second window's");
                assert.lengthOf(wv._wvPpTabsPending, 0);
            }
            finally {
                x.close();
                await wvT.waitFor(() => x.closed, 8000);
                await wvT.erase(n2);
            }
        });
    });
});
