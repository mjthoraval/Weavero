/* global describe, it, before, after, beforeEach, afterEach, assert, Zotero, IOUtils, wvT */

// Save and Close Window, and Move Window to a session, close the window only once its record
// is on disk (stores review of 2026-12-23, finding 1). Before: the first closed it without
// looking at the write, the second awaited a write that never says it failed, so with a file
// that could not be read at start, or not be written, the window and its tabs were gone at
// the next start. Now the window stays, its record is taken back, and the window says why.
// A write is refused by a folder standing where its temporary file goes.

// How long a close, or a refused one, may take: about 4 s each on GitHub's macOS machines (2026-12-24), a moment here.
const WV_WSC_SLOW = 30000;

describe("Weavero — a window is closed only once its record is saved", function () {
    this.timeout(60000);
    /** @type {any} */ let wv;
    /** @type {any} */ let w;
    /** @type {any} */ let att;
    /** @type {any} */ let att2;
    /** @type {string} */ let sessions0;
    const TARGET = "wv-keep-target";

    const target = (/** @type {any} */ d) => (d.sessions.find((/** @type {any} */ s) => s.id === TARGET).windows || []).slice(1);
    const COMMANDS = [
        {
            name: "Save and Close Window", toast: "wv-swin-unsaved-toast", title: "Saved Windows",
            run: (/** @type {any} */ x, reader = false) => wv._wvSaveAndCloseWindow(x, reader),
            path: () => wv._wvSavedWindowsPath(),
            readOnly: (/** @type {boolean} */ v) => { wv._wvSavedWinReadOnly = v; },
            held: () => wv._wvSavedWindowsList(),
            disk: (/** @type {any} */ d) => d.windows,
        },
        {
            name: "Move Window to", toast: "wv-sessions-unsaved-toast", title: "Tab sessions",
            run: (/** @type {any} */ x, reader = false) => wv._wvMoveWindowToSession(x, reader, TARGET),
            path: () => wv._wvTabSessionPath(),
            readOnly: (/** @type {boolean} */ v) => { wv._wvTabSessionReadOnly = v; },
            held: () => target(wv._wvTabSessionDoc),
            disk: target,
        },
    ];
    const withDoc = (/** @type {any[]} */ l, a = att) => l.filter(e => (e.tabs || []).some((/** @type {any} */ t) => t.itemKey === a.key || t.itemID === a.id || (t.data && t.data.itemID === a.id)));

    before(async () => {
        wv = wvT.plugin();
        for (const m of ["_wvSaveAndCloseWindow", "_wvMoveWindowToSession", "_wvSavedWindowsInit", "_wvTabSessionInit"]) wvT.method(m);
        await wv._wvSavedWindowsInit();
        await wv._wvTabSessionInit();
        sessions0 = JSON.stringify(wv._wvTabSessionDoc);
        att = await wvT.createTestPDFItem("wv-keep-window");
        att2 = await wvT.createTestPDFItem("wv-keep-window-2");
    });

    after(async () => { for (const a of [att, att2]) if (a) await wvT.erase(a); });

    beforeEach(async () => {
        wv._wvUnsavedTold = null;
        wv._wvTabSessionDoc = { version: 1, activeSessionId: null, zpin: 1, sessions: [
            { id: TARGET, name: "Target", created: 1, modified: 1, lastUsed: 1, tabGroups: [], windows: [{ kind: "main", tabs: [] }] }] };
        await wv._wvTabSessionPersist();
        await wv._wvSavedWindowsPersist();
        w = null;
    });

    afterEach(async () => {
        for (const c of COMMANDS) { c.readOnly(false); await IOUtils.remove(c.path() + ".tmp", { recursive: true, ignoreAbsent: true }); }
        if (w && !w.closed) { w._wvSavedParkClose = true; w.close(); await wvT.waitFor(() => w.closed, WV_WSC_SLOW); }
        for (const c of COMMANDS) { const t = Zotero.getMainWindow().document.getElementById(c.toast); if (t) t.click(); }
        wv._wvUnsavedTold = null;
        wv._wvSavedWinDoc.windows = wv._wvSavedWindowsList().filter((/** @type {any} */ e) => !withDoc([e]).length && !withDoc([e], att2).length);
        await wv._wvSavedWindowsPersist();
        wv._wvTabSessionDoc = JSON.parse(sessions0);
        await wv._wvTabSessionPersist();
    });

    /** A second main window with one document tab. */
    const open = async () => {
        w = await wvT.openMainWindow();
        assert.ok(w, "fixture: a main window of its own");
        w.Zotero_Tabs.add({ type: "reader-unloaded", title: "wv-keep-window", data: { itemID: att.id }, select: false });
    };
    const bytes = async (/** @type {string} */ p) => Array.from(await IOUtils.read(p)).join(",");

    for (const c of COMMANDS) {
        describe(c.name, () => {
            const stays = async (/** @type {string} */ words) => {
                const had = await bytes(c.path());
                await c.run(w);
                assert.isFalse(w.closed, "the window stays open");
                const t = w.document.getElementById(c.toast);
                assert.ok(t, "and says why");
                assert.include(t.textContent, words);
                assert.include(t.textContent, c.title, "it names the list");
                assert.lengthOf(withDoc(c.held()), 0, "its record is taken back");
                assert.strictEqual(await bytes(c.path()), had, "fixture: the file is as it was");
                assert.isNotTrue(w._wvSavedParkClose, "a later close is an ordinary one");
                t.click();
                await c.run(w);
                assert.ok(w.document.getElementById(c.toast), "said each time: a command that does nothing must answer");
            };
            const closes = async () => {
                await c.run(w);
                assert.isOk(await wvT.waitFor(() => w.closed, WV_WSC_SLOW), "closed");
                assert.lengthOf(withDoc(c.disk(JSON.parse(await IOUtils.readUTF8(c.path())))), 1, "its record is in the file, once");
            };

            it("the file could not be read at start: the window stays, and says why", async () => {
                await open();
                c.readOnly(true);
                await stays("could not read");
            });

            it("the file cannot be written: the window stays, and says why; once it can, the window is saved and closes", async () => {
                await open();
                await IOUtils.makeDirectory(c.path() + ".tmp");
                await stays("as it was before");
                await IOUtils.remove(c.path() + ".tmp", { recursive: true });
                await closes();
            });

            it("asked twice while the write waits, the window is saved once", async () => {
                await open();
                await IOUtils.makeDirectory(c.path() + ".tmp");
                const one = c.run(w), two = c.run(w);
                await IOUtils.remove(c.path() + ".tmp", { recursive: true });   // a refused write tries again for 1.4 s
                await Promise.all([one, two]);
                assert.isOk(await wvT.waitFor(() => w.closed, WV_WSC_SLOW), "closed");
                assert.lengthOf(withDoc(c.disk(JSON.parse(await IOUtils.readUTF8(c.path())))), 1);
            });

            // Zotero ignores close() on a window with a dialog open (review j5-sessions, 2026-12-23): it stayed
            // open, on Zotero 10 in no record any more, and the command did nothing when asked again.
            it("a window with a dialog open closes once the dialog is answered, and is saved once", async () => {
                await open();
                w.windowUtils.enterModalState();   // what a dialog of this window does
                let modal = true;
                wv._wvTabSessionLeftMs = 600;
                try {
                    await c.run(w);
                    await wvT.sleep(1500);   // fixed-wait: more than the limit of a window without a dialog
                    assert.isFalse(w.closed, "Zotero ignores its close()");
                    await c.run(w);
                    w.windowUtils.leaveModalState(); modal = false;
                    assert.isOk(await wvT.waitFor(() => w.closed, WV_WSC_SLOW), "closed");
                }
                finally { delete wv._wvTabSessionLeftMs; if (modal) w.windowUtils.leaveModalState(); }
                assert.lengthOf(withDoc(c.disk(JSON.parse(await IOUtils.readUTF8(c.path())))), 1, "its record is in the file, once");
            });

            // Review j7-rest 1, 2026-12-24: the waiting window was still offered as a place for a tab, and took it with it.
            it("while it waits for its dialog, no tab can be moved into it", async () => {
                await open();
                const home = Zotero.getMainWindow(), H = home.Zotero_Tabs;
                const id = H.add({ type: "reader-unloaded", title: "wv-keep-window-2", data: { itemID: att2.id }, select: false }).id;
                const offered = () => wv._wvOpenInTargetWindows().some((/** @type {any} */ t) => t.win === w);
                assert.isTrue(offered(), "fixture: a window like any other is offered");
                const target = { win: w, isReader: false };
                w.windowUtils.enterModalState();
                let modal = true;
                try {
                    await c.run(w);
                    assert.isFalse(w.closed, "fixture: it waits");
                    assert.isFalse(offered(), "not offered any more");
                    await wv._wvMoveTabToTarget(home, id, target);   // a menu drawn before
                    assert.isOk(H._tabs.find((/** @type {any} */ t) => t.id === id), "the tab stays in its window");
                    w.windowUtils.leaveModalState(); modal = false;
                    assert.isOk(await wvT.waitFor(() => w.closed, WV_WSC_SLOW), "closed");
                }
                finally {
                    if (modal) w.windowUtils.leaveModalState();
                    if (H._tabs.some((/** @type {any} */ t) => t.id === id)) H.close(id);
                }
            });

            it("a tab that gets there all the same keeps the window open", async () => {
                await open();
                const flags = () => [!!w._wvNoClosedPush, !!w._wvSavedParkClose, !!w._wvRecordKept];
                w.windowUtils.enterModalState();
                let modal = true;
                try {
                    await c.run(w);
                    w.Zotero_Tabs.add({ type: "reader-unloaded", title: "wv-keep-window-2", data: { itemID: att2.id }, select: false });
                    w.windowUtils.leaveModalState(); modal = false;
                    assert.isOk(await wvT.waitFor(() => w.closed || !flags().includes(true), WV_WSC_SLOW), "decided");
                    assert.isFalse(w.closed, "its new tab is in no record: it stays");
                    assert.isOk(w.document.getElementById("wv-window-stays-toast"), "and says so");
                    assert.lengthOf(withDoc(c.held()), 1, "what was saved is kept");
                }
                finally { if (modal) w.windowUtils.leaveModalState(); }
            });

            // Review j7-rest 2, 2026-12-24: the other window was closed while this one waited, then this one too.
            it("the last main window left stays open once its dialog is answered", async () => {
                await open();
                const flags = () => [!!w._wvNoClosedPush, !!w._wvSavedParkClose, !!w._wvRecordKept];
                const mains = Zotero.getMainWindows;
                w.windowUtils.enterModalState();
                let modal = true;
                try {
                    await c.run(w);
                    Zotero.getMainWindows = () => [w];   // the runner's own window cannot be closed
                    w.windowUtils.leaveModalState(); modal = false;
                    assert.isOk(await wvT.waitFor(() => w.closed || !flags().includes(true), WV_WSC_SLOW), "decided");
                    assert.isFalse(w.closed, "Zotero keeps a main window");
                }
                finally { Zotero.getMainWindows = mains; if (modal) w.windowUtils.leaveModalState(); }
            });

            it("a window that does not close is a window like any other again and says so; asked again, it closes, saved once", async () => {
                await open();
                const close = w.close, flags = () => [!!w._wvNoClosedPush, !!w._wvSavedParkClose, !!w._wvRecordKept];
                wv._wvTabSessionLeftMs = 600;
                w.close = () => {};
                try {
                    await c.run(w);
                    assert.isOk(await wvT.waitFor(() => !flags().includes(true), WV_WSC_SLOW), "in the records again: " + flags());
                    assert.isFalse(w.closed);
                    const t = w.document.getElementById("wv-window-stays-toast");
                    assert.ok(t, "it says so");
                    assert.include(t.textContent, "could not be closed");
                    assert.lengthOf(withDoc(c.held()), 1, "what was saved is kept");
                }
                finally { w.close = close; delete wv._wvTabSessionLeftMs; }
                await closes();
            });

            // Review j6-rest 4, 2026-12-23: the second record took the first one's place whatever it held.
            describe("a window that did not close, asked again", function () {
                this.timeout(120000);   // Zotero 11: 4 s for each close that does nothing
                const refused = async () => {
                    const close = w.close, flags = () => [!!w._wvNoClosedPush, !!w._wvSavedParkClose, !!w._wvRecordKept];
                    wv._wvTabSessionLeftMs = 600;
                    w.close = () => {};
                    try { await c.run(w); assert.isOk(await wvT.waitFor(() => !flags().includes(true), WV_WSC_SLOW), "fixture: it stays"); }
                    finally { w.close = close; delete wv._wvTabSessionLeftMs; }
                };
                const NAME = { name: "Mette-Jane's window", named: true };   // as Rename Saved Window leaves it

                it("with the same documents: one record, with the name the user gave it", async () => {
                    await open();
                    await refused();
                    Object.assign(withDoc(c.held())[0], NAME);
                    await closes();
                    assert.deepInclude(withDoc(c.held())[0], NAME);
                });

                it("with other documents: a record of its own, the first one stays as it was", async () => {
                    await open();
                    await refused();
                    Object.assign(withDoc(c.held())[0], NAME);
                    const Z = w.Zotero_Tabs;
                    Z.add({ type: "reader-unloaded", title: "wv-keep-window-2", data: { itemID: att2.id }, select: false });
                    Z.close(Z._tabs.find((/** @type {any} */ t) => t.data && t.data.itemID === att.id).id);
                    await closes();   // the first one is in the file, once
                    const disk = c.disk(JSON.parse(await IOUtils.readUTF8(c.path())));
                    assert.lengthOf(withDoc(disk, att2), 1, "the second one too");
                    assert.deepInclude(withDoc(disk)[0], NAME);
                    assert.notDeepInclude(withDoc(disk, att2)[0], NAME);
                });
            });

            // No reader windows where Zotero has its own windows.
            if (!wvT.nativeWindows()) it("a reader window stays too, and says it itself", async () => {
                const r = /** @type {any} */ (await Zotero.Reader.open(att.id, null, { openInWindow: true, allowDuplicate: true }));
                w = r._window;
                try { await r._initPromise; } catch (e) {}
                await wvT.waitFor(() => w._wvWT && w._wvWT.tabs && w._wvWT.tabs.length, 15000);
                c.readOnly(true);
                await c.run(w, true);
                assert.isFalse(w.closed, "open");
                assert.ok(w.document.getElementById(c.toast), "said in the reader window");
                assert.lengthOf(withDoc(c.held()), 0);
            });
        });
    }

    if (!wvT.nativeWindows()) for (const never of [false, true]) {
        it("the last tab of a reader window moved to a session: " + (never ? "a window that does not close is one like any other again and says so" : "with a dialog open, it closes once the dialog is answered"), async () => {
            const r = /** @type {any} */ (await Zotero.Reader.open(att.id, null, { openInWindow: true, allowDuplicate: true }));
            w = r._window;
            try { await r._initPromise; } catch (e) {}
            await wvT.waitFor(() => w._wvWT && w._wvWT.tabs && w._wvWT.tabs.length, 15000);
            const close = w.close, flags = () => [!!w._wvNoClosedPush, !!w._wvSavedParkClose];
            wv._wvTabSessionLeftMs = 600;
            let modal = !never;
            if (never) w.close = () => {}; else w.windowUtils.enterModalState();
            try {
                const res = await wv._wvMoveTabsToSession(w, [w._wvWT.tabs[0].id], TARGET, { isReader: true });
                assert.strictEqual(res.moved, 1);
                if (never) {
                    assert.isOk(await wvT.waitFor(() => !flags().includes(true), WV_WSC_SLOW), "in the records again");
                    assert.ok(w.document.getElementById("wv-window-stays-toast"), "it says so");
                }
                else {
                    await wvT.sleep(1500);   // fixed-wait: more than the limit of a window without a dialog
                    assert.isFalse(w.closed, "Zotero ignores its close()");
                    w.windowUtils.leaveModalState(); modal = false;
                    assert.isOk(await wvT.waitFor(() => w.closed, WV_WSC_SLOW), "closed");
                }
            }
            finally { delete wv._wvTabSessionLeftMs; if (modal) w.windowUtils.leaveModalState(); if (never) w.close = close; }
        });
    }
});
