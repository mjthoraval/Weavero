/* global describe, it, before, afterEach, assert, Zotero, wvT */
// The People tab ("wvpeople", people.ts) and Zotero's own session (MJT, 2026-12-03,
// Zotero 11.0-beta.7: 29 tabs lost at start). Zotero's restoreState destructures what
// a tab type's hook answers, and the hook of a type it does not know is a no-op
// (tabs.js _getHook), so ONE such record in its session ends the restore of every tab
// after it. Beta.7 (zotero#6101) calls onMainWindowUnload inside ZoteroPane.destroy(),
// before destroy() reads the window's state: Weavero's close-time unwire took its
// session filter off first, and the People tab went into the session.
//   - U1: the filter stays through the window's close (window-wiring.ts keepAtClose);
//     only a disable or a reload takes it off.
//   - U2: Zotero gets a restoreState hook for Weavero's tab types (lib/tab-session.ts),
//     so a session file that already holds one restores every other tab.
//   - U3: when Zotero's loop stopped before Weavero started, the startup repair puts
//     back what it never reached (tabs.ts _wvRepairStoppedRestore).
describe("Weavero — People tab in Zotero's session", function () {
    this.timeout(120000);
    let wv, lib;
    // Zotero 11's closed-window record (session.js), not in zotero-types yet.
    const S = /** @type {any} */ (Zotero).Session;
    const isPp = (t) => /^wvpeople(-|$)/.test(String((t && t.type) || ""));
    const normalizeOn = (w) => lib.wvWrapLayers(w.Zotero_Tabs, "getState").some((l) => l.layer === "normalize");

    before(function () {
        wv = wvT.plugin();
        lib = wvT.lib();
        if (!wv || !lib) wvT.absent("plugin");
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvPeopleOn", "_wvUnwireMainWindow", "_wvUnwireMainEntry", "_wvWireMainEntry"]) wvT.method(m);
        if (!wv._wvPeopleOn()) wvT.absent("enablePeople on by default");
    });

    // Would have failed before the fix: the close-time unwire ran every `unwire: "auto"`
    // entry, the session filter's included.
    it("the session filter stays on a closing window, and goes at a disable", async function () {
        const w = await wvT.openMainWindow();
        assert.ok(w, "a second main window");
        try {
            const t = wv._wvPeopleTabOpen(w, { select: false });
            assert.ok(t && isPp(t), "the People tab there");
            assert.isTrue(w.Zotero_Tabs._tabs.some(isPp), "fixture: the tab is in Zotero's list");
            assert.isFalse(w.Zotero_Tabs.getState().some(isPp), "left out of what Zotero saves");
            // What _wvMainWindowTeardown runs at the window's close.
            wv._wvUnwireMainWindow(w, { close: true });
            assert.isTrue(normalizeOn(w), "the filter is still on after the close-time unwire");
            assert.isFalse(w.Zotero_Tabs.getState().some(isPp), "so destroy()'s getState leaves the People tab out (zotero#6101)");
            // A disable or a reload (destroy()) takes it off, entry by entry.
            assert.isTrue(wv._wvUnwireMainEntry(w, "tabs-getstate"), "the entry declares its undo");
            assert.isFalse(normalizeOn(w), "a disable's unwire takes it off");
            wv._wvWireMainEntry(w, "tabs-getstate");
        }
        finally {
            try { wv._wvPeopleTabClose(w); } catch (e) {}
            w.close();
            await wvT.waitFor(() => w.closed, 8000);
        }
    });

    // U2: a session file written before the fix still holds the People tab. Zotero's
    // own loop, with no Weavero layer on restoreState (the boot window can restore
    // before Weavero has started): before the fix it threw at the People record and
    // restored nothing after it.
    it("a session holding a People tab restores every other tab (Zotero's own loop)", async function () {
        const hooks = /** @type {any} */ (Zotero.getMainWindow().Zotero_Tabs).tabHooks;
        if (!hooks || !hooks.restoreState) wvT.absent("Zotero_Tabs.tabHooks.restoreState");
        const w = await wvT.openMainWindow();
        assert.ok(w, "a second main window");
        const T = w.Zotero_Tabs;
        let pdf = null, note = null;
        try {
            pdf = await wvT.createTestPDFItem("wv-people-session");
            note = new Zotero.Item("note");
            note.libraryID = Zotero.Libraries.userLibraryID;
            note.setNote("<p>WV-TEST people session</p>");
            await note.saveTx();
            assert.isTrue(lib.wvTabSessionHooksAre(w), "Weavero's hook for every one of its tab types: " + lib.WV_ONLY_TAB_TYPES.join(","));
            // Zotero's loop alone: every layer off restoreState (the trace layer would
            // skip the record by itself and hide the bug).
            lib.wvUnwrap(T, "restoreState");
            assert.deepEqual(lib.wvWrapLayers(T, "restoreState"), [], "fixture: Zotero's own restoreState");
            const n0 = T._tabs.length;
            let err = null;
            try {
                await T.restoreState([
                    { type: "wvpeople", title: "People", data: { icon: "wvpeople" } },
                    { type: "reader", title: "WV pdf", data: { itemID: pdf.id } },
                    { type: "note", title: "WV note", data: { itemID: note.id } },
                ]);
            }
            catch (e) { err = e; }
            assert.isNull(err, "Zotero's restoreState went through: " + err);
            assert.ok(T._tabs.find((t) => t.data && t.data.itemID === pdf.id), "the reader after the People record came back");
            assert.ok(T._tabs.find((t) => t.data && t.data.itemID === note.id), "and the note");
            assert.isFalse(T._tabs.some(isPp), "the People record itself restores nothing (Weavero brings its tab back)");
            assert.strictEqual(T._tabs.length, n0 + 2, "two tabs added");
            // The give-back: a disable or a reload takes the hook off, the table puts it back.
            assert.isTrue(wv._wvUnwireMainEntry(w, "tab-session-hooks"), "the entry declares its undo");
            assert.isFalse(lib.wvTabSessionHooksAre(w), "given back");
            assert.notOk(T.tabHooks.restoreState.wvpeople, "nothing of Weavero's left in Zotero's hooks");
            assert.isTrue(wv._wvWireMainEntry(w, "tab-session-hooks"));
            assert.isTrue(lib.wvTabSessionHooksAre(w), "and back");
        }
        finally {
            w.close();
            await wvT.waitFor(() => w.closed, 8000);
            await wvT.erase(note);
            await wvT.erase(pdf);
        }
    });

    // U3: the start found Zotero's loop already stopped (Weavero not started in time).
    // A stand-in of the saved state: the window kept its library tab only, as MJT's.
    it("the startup repair puts back what Zotero's stopped restore never reached, once", async function () {
        wvT.method("_wvRepairStoppedRestore");
        const w = await wvT.openMainWindow();
        assert.ok(w, "a second main window");
        const T = w.Zotero_Tabs;
        let pdf = null, note = null;
        try {
            pdf = await wvT.createTestPDFItem("wv-people-repair");
            note = new Zotero.Item("note");
            note.libraryID = Zotero.Libraries.userLibraryID;
            note.setNote("<p>WV-TEST people repair</p>");
            await note.saveTx();
            assert.isTrue(T._tabs.some((t) => String(t.type).startsWith("library")), "fixture: the window's library tab");
            const n0 = T._tabs.length;
            const snap = {
                ref: {},   // not one of Zotero's pending states: the repair does not wait
                tabs: [
                    { type: "library", title: "My Library", data: {} },
                    { type: "wvpeople", title: "People", data: { icon: "wvpeople" } },
                    { type: "reader", title: "WV pdf", data: { itemID: pdf.id } },
                    { type: "note", title: "WV note", data: { itemID: note.id } },
                ],
            };
            await wv._wvRepairStoppedRestore(w, snap);
            const ids = T._tabs.map((t) => (t.data && t.data.itemID) || t.type);
            assert.strictEqual(T._tabs.length, n0 + 2, "the reader and the note put back: " + ids.join(","));
            const iR = T._tabs.findIndex((t) => t.data && t.data.itemID === pdf.id);
            const iN = T._tabs.findIndex((t) => t.data && t.data.itemID === note.id);
            assert.isAbove(iR, -1, "the reader");
            assert.isAbove(iN, iR, "then the note, in saved order");
            assert.isFalse(T._tabs.some(isPp), "never the People record through Zotero's hooks");
            // Once: a second pass finds the records there and adds nothing.
            await wv._wvRepairStoppedRestore(w, snap);
            assert.strictEqual(T._tabs.length, n0 + 2, "nothing doubled");
            // Left alone: with one record after the stop there, the loop went past it.
            T.close(T._tabs[iN].id);
            await wvT.waitFor(() => !T._tabs.some((t) => t.data && t.data.itemID === note.id), 5000);
            await wv._wvRepairStoppedRestore(w, snap);
            assert.isFalse(T._tabs.some((t) => t.data && t.data.itemID === note.id), "a tab the user closed stays closed");
        }
        finally {
            w.close();
            await wvT.waitFor(() => w.closed, 8000);
            await wvT.erase(note);
            await wvT.erase(pdf);
        }
    });

    // The user opens one of the lost documents before the repair gets there: it stays the
    // one tab it is, and the others come back (until 2026-12-03 the repair took it for a
    // restore that had gone past the People record, and gave up). Then the other side:
    // a restore that DID go past it, its tabs closed since, is left alone.
    it("the startup repair brings the others back when the user opened one of them, and leaves a complete restore alone", async function () {
        wvT.method("_wvRepairStoppedRestore");
        const w = await wvT.openMainWindow();
        assert.ok(w, "a second main window");
        const T = w.Zotero_Tabs;
        let a = null, b = null, w2 = null;
        const countOf = (Z, id) => Z._tabs.filter((t) => t.data && t.data.itemID === id).length;
        try {
            a = await wvT.createTestPDFItem("wv-people-repair-a");
            b = await wvT.createTestPDFItem("wv-people-repair-b");
            const tabs = [
                { type: "library", title: "My Library", data: {} },
                { type: "wvpeople", title: "People", data: { icon: "wvpeople" } },
                { type: "reader", title: "WV a", data: { itemID: a.id } },
                { type: "reader", title: "WV b", data: { itemID: b.id } },
            ];
            // As the user's own open leaves it: a loaded tab type, never "-unloaded".
            T.add({ type: "reader", title: "WV b", data: { itemID: b.id }, select: false });
            await wv._wvRepairStoppedRestore(w, { ref: {}, tabs });
            assert.strictEqual(countOf(T, a.id), 1, "the one the user did not open is back");
            assert.strictEqual(countOf(T, b.id), 1, "the one the user opened, still once");
            w2 = await wvT.openMainWindow();
            assert.ok(w2, "a third main window");
            assert.isTrue(lib.wvTabSessionHooksAre(w2), "fixture: Weavero's hook in place");
            await w2.Zotero_Tabs.restoreState(tabs.slice(1));
            assert.strictEqual(countOf(w2.Zotero_Tabs, a.id) + countOf(w2.Zotero_Tabs, b.id), 2, "fixture: a complete restore");
            for (const t of w2.Zotero_Tabs._tabs.filter((x) => x.data && x.data.itemID)) w2.Zotero_Tabs.close(t.id);
            await wvT.waitFor(() => !w2.Zotero_Tabs._tabs.some((x) => x.data && x.data.itemID), 5000);
            await wv._wvRepairStoppedRestore(w2, { ref: {}, tabs });
            assert.strictEqual(countOf(w2.Zotero_Tabs, a.id) + countOf(w2.Zotero_Tabs, b.id), 0, "tabs closed after a complete restore stay closed");
        }
        finally {
            for (const x of [w, w2]) if (x) { x.close(); await wvT.waitFor(() => x.closed, 8000); }
            await wvT.erase(a);
            await wvT.erase(b);
        }
    });

    // Another plugin's tab with a restoreState hook of its own: Zotero's loop goes past it,
    // and Weavero's hook, never called, says nothing. The repair took it for the record the
    // loop had stopped at, and opened again a note the user had closed (2026-12-03). The
    // first window restores through Weavero's layer on restoreState (it never stops), the
    // second through Zotero's loop alone (a start Weavero was late for).
    it("the startup repair leaves a tab closed after a restore that went past another plugin's tab", async function () {
        wvT.method("_wvRepairStoppedRestore");
        const TYPE = "wvtestother";
        const notes = [], wins = [];
        const has = (Z, n) => Z._tabs.some((t) => t.data && t.data.itemID === n.id);
        try {
            for (let i = 0; i < 2; i++) {
                const n = new Zotero.Item("note");
                n.libraryID = Zotero.Libraries.userLibraryID;
                n.setNote("<p>WV-TEST other plugin's tab " + i + "</p>");
                await n.saveTx();
                notes.push(n);
            }
            for (const layered of [true, false]) {
                const name = layered ? "Weavero's layer: " : "Zotero's loop alone: ";
                const w = await wvT.openMainWindow();
                assert.ok(w, "a main window");
                wins.push(w);
                const T = w.Zotero_Tabs;
                if (!T.tabHooks || !T.tabHooks.restoreState) wvT.absent("Zotero_Tabs.tabHooks.restoreState");
                T.tabHooks.restoreState[TYPE] = async () => ({ itemID: null });
                if (!layered) lib.wvUnwrap(T, "restoreState");
                const ref = { type: "pane", tabs: [
                    { type: TYPE, title: "Theirs" },
                    ...notes.map((n) => ({ type: "note", title: "WV note", data: { itemID: n.id } })),
                ] };
                await T.restoreState(ref.tabs);
                assert.deepEqual(notes.map((n) => has(T, n)), [true, true], name + "fixture: a complete restore");
                // Loaded, as the selected tab is: "note", and no reader in the list.
                for (const t of T._tabs) if (t.type === "note-unloaded") t.type = "note";
                const gone = T._tabs.find((t) => t.data && t.data.itemID === notes[1].id);
                T.close(gone.id);
                await wvT.waitFor(() => !has(T, notes[1]), 5000);
                await wv._wvRepairStoppedRestore(w, { ref, tabs: JSON.parse(JSON.stringify(ref.tabs)) });
                assert.deepEqual(notes.map((n) => has(T, n)), [true, false], name + "the closed note stays closed");
            }
        }
        finally {
            for (const x of wins) { x.close(); await wvT.waitFor(() => x.closed, 8000); }
            for (const n of notes) await wvT.erase(n);
        }
    });

    describe("on a Zotero with its own windows", function () {
        before(function () {
            if (!wvT.nativeWindows()) this.skip(); // version: Zotero.Session.addClosedWindow is Zotero 11's
        });
        afterEach(() => wvT.closeMainWindowsBut([Zotero.getMainWindows()[0]]));   // failed before its own close()

        // The real close: ZoteroPane.destroy() records the closed window's state
        // (Session.addClosedWindow, zoteroPane.js destroy) after the unload hook on
        // 11.0-beta.7. On beta.4-6 the hook ran after destroy(), so this passed there
        // before the fix too: run it on beta.7 or later.
        it("closing a window by its X with the People tab open records no People tab", async function () {
            const w = await wvT.openMainWindow();
            assert.ok(w, "a second main window");
            const t = wv._wvPeopleTabOpen(w, { select: true });
            assert.ok(t && isPp(t), "the People tab, selected");
            const before = S.getLastClosed();
            w.close();
            await wvT.waitFor(() => w.closed, 8000);
            const last = await wvT.waitFor(() => {
                const x = S.getLastClosed();
                return x && x !== before && x.window ? x : null;
            }, 5000);
            assert.ok(last, "Zotero recorded the closed window");
            try {
                const tabs = last.window.tabs || [];
                assert.isAbove(tabs.length, 0, "with its tabs");
                assert.isFalse(tabs.some(isPp), "and no People tab: " + tabs.map((x) => x.type).join(","));
            }
            finally {
                if (S.getLastClosed() === last) S.takeLastClosed();
            }
        });
    });
});
