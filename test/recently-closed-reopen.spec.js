/* global describe, it, before, after, beforeEach, afterEach, assert, Zotero, wvT */

// Reopening from Recently Closed / Ctrl+Shift+T, with real windows and with openings that fail:
//   - an entry stays until its window is there: it left the list (and the disk) before the window was
//     opened, so a document that did not open took the whole list of tabs with it (Ctrl+Shift+T did the
//     same in 1.3.10, on a list in memory);
//   - after the upgrade to Zotero 11, which has no reader windows, a reader window closed on Zotero 10
//     opens whole, as a window of tabs: its first document opened and the others were lost; and a main
//     window closed on Zotero 10 is listed and opens too;
//   - asked twice while it opens, a window opens once;
//   - a session switch (Zotero 10) puts its windows away, it does not close them: they are neither listed
//     nor taken for windows closed by a quit that follows;
//   - at a quit (Zotero 10), a window closed just before leaves the list only when the next start brings it
//     back: one sharing a document with an open window was in neither place;
//   - what was reopened from the list, removed from it or cleared does not come back with Ctrl+Shift+T,
//     Weavero's or Zotero's;
//   - a group reopened by itself leaves the closed windows of an earlier run too;
//   - Weavero started again in the same Zotero (an update) is not a restart of Zotero.

describe("Weavero -- Recently Closed: an entry goes only once its window is there", function () {
    this.timeout(60000);
    let wv, win, a, b, savedEntries, savedStack;
    const undo = [];
    const NAME = "wv-rcreopen-group";
    const native = wvT.nativeWindows();

    const stub = (o, k, fn) => {
        const had = Object.prototype.hasOwnProperty.call(o, k), prev = o[k];
        o[k] = fn;
        undo.push(() => { if (had) o[k] = prev; else delete o[k]; });
        return prev;
    };
    const entries = () => wv._wvRcDoc.entries;
    const readerEntry = (over) => Object.assign({ kind: "readerWindow", groupIds: [], name: "",
        tabs: [{ itemID: a.id, isNote: false, grp: null }, { itemID: b.id, isNote: false, grp: null }] }, over);
    const listed = (stack) => wv._wvRcAdd("reader", "", [{ itemID: a.id, title: "A", isNote: false }, { itemID: b.id, title: "B", isNote: false }], { stack });
    const parkedGroup = () => {
        const g = wv._tabGroupCreate(NAME, "blue");
        for (const it of [a, b]) wv._tabGroupAddKey(g.id, { libraryID: it.libraryID, itemKey: it.key });
        const all = wv._tabGroupsGet();
        all.find((x) => x.id === g.id).saved = true;
        wv._tabGroupsSet(all);
        return g.id;
    };
    const group = (id) => wv._tabGroupsGet().find((x) => x.id === id);
    const itemsOf = (w) => w.Zotero_Tabs._tabs.map((t) => t.data && t.data.itemID).filter((id) => id === a.id || id === b.id).sort();
    const both = () => [a.id, b.id].sort();
    const readerWins = () => Array.from(Services.wm.getEnumerator("zotero:reader"));
    // No window comes: a document that does not open (Zotero 10), nothing left to open (Zotero 11).
    const nothingOpens = () => {
        if (native) stub(wv, "_wvOpenStoredWindow", async () => null);
        else stub(Zotero.Reader, "open", async () => { throw new Error("wv-test: does not open"); });
    };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        win = wvT.win();
        await wv._wvRcLoad();
        savedEntries = entries().slice();
        savedStack = wv._wvClosedStack;
        a = await wvT.createTestPDFItem("wv-rcreopen-a");
        b = await wvT.createTestPDFItem("wv-rcreopen-b");
    });

    beforeEach(() => { wv._wvRcDoc.entries = []; wv._wvClosedStack = []; });

    afterEach(async function () {
        while (undo.length) undo.pop()();
        for (const w of wvT.lib().wvMainWins()) { if (w !== win) { try { w.close(); } catch (e) {} } }
        for (const w of readerWins()) { try { w.close(); } catch (e) {} }
        await wvT.waitFor(() => !readerWins().length && Zotero.getMainWindows().length === 1, 10000);
        const ids = win.Zotero_Tabs._tabs.filter((t) => t.data && [a.id, b.id].includes(t.data.itemID)).map((t) => t.id);
        if (ids.length) win.Zotero_Tabs.close(ids);
        wv._tabGroupsSet(wv._tabGroupsGet().filter((g) => g.name !== NAME));
    });

    after(async function () {
        wv._wvClosedStack = savedStack;
        wv._wvRcDoc.entries = savedEntries || [];
        await wv._wvRcPersist();
        await wvT.erase(a, b);
    });

    it("no window comes: the entry stays in the list and on the stack, its group stays saved", async () => {
        const gid = parkedGroup();
        const s = readerEntry({ groupIds: [gid] });
        wv._wvClosedStack = [s];
        const e = listed(s);
        nothingOpens();
        assert.isFalse(await wv._wvRcReopen(e.id, win), "it says so");
        assert.isOk(entries().find((x) => x.id === e.id), "still listed: a second try is possible");
        assert.include(wv._wvClosedStack, s, "Ctrl+Shift+T has it too");
        assert.isTrue(group(gid) && group(gid).saved === true, "the group it had parked is parked again");
    });

    it("no window comes from Ctrl+Shift+T: the entry goes back where it was", async () => {
        const s = readerEntry({});
        wv._wvClosedStack = [s];
        const e = listed(s);
        nothingOpens();
        assert.isTrue(wv._wvClosedReopenLast(win), "the key is Weavero's");
        assert.isOk(await wvT.waitFor(() => wv._wvClosedStack.includes(s), 8000), "back on the stack");
        assert.isOk(entries().find((x) => x.id === e.id), "and in the list");
    });

    it("asked twice while it opens: opened once", async () => {
        const s = readerEntry({});
        const e = listed(s);
        let n = 0;
        stub(wv, "_wvClosedReopenEntry", async () => { n++; await wvT.sleep(80); return true; });
        await Promise.all([wv._wvRcReopen(e.id, win), wv._wvRcReopen(e.id, win)]);
        assert.strictEqual(n, 1);
        assert.notOk(entries().find((x) => x.id === e.id), "it left the list");
    });

    it("removed from the list, or cleared: Ctrl+Shift+T does not bring it back", async () => {
        const s1 = readerEntry({}), s2 = readerEntry({}), s3 = readerEntry({});
        wv._wvClosedStack = [s1, s2, s3];
        const e1 = listed(s1);
        listed(s2);
        await wv._wvRcRemoveEntry(e1.id);
        assert.notInclude(wv._wvClosedStack, s1, "the one removed");
        assert.include(wv._wvClosedStack, s2, "the others stay");
        await wv._wvRcClear();
        assert.notInclude(wv._wvClosedStack, s2, "the ones cleared");
        assert.include(wv._wvClosedStack, s3, "one the list did not show is not touched");
    });

    it("a group reopened by itself leaves the closed windows kept from an earlier run", () => {
        const gid = parkedGroup();
        const s = readerEntry({ groupIds: [gid] });
        s.tabs[0].grp = gid;
        const only = readerEntry({ groupIds: [gid], tabs: [{ itemID: a.id, isNote: false, grp: gid }] });
        const e = listed(s), eOnly = listed(only);
        wv._wvClosedForgetGroup(gid);
        assert.deepEqual(s.tabs.map((t) => t.itemID), [b.id], "the window reopens without the group's document");
        assert.notInclude(s.groupIds, gid);
        assert.deepEqual(entries().find((x) => x.id === e.id).tabs.map((t) => t.itemID), [b.id], "nor is it listed under it");
        assert.notOk(entries().some((x) => x.id === eOnly.id), "a window that held only the group goes");
    });

    it("Weavero started again in the same Zotero: the same run", async () => {
        const e = listed(readerEntry({}));
        const run = wv._wvRcDoc.run;
        await wv._wvRcPersist();
        wv._wvRcInitP = null;
        await wv._wvRcLoad();
        assert.isOk(entries().some((x) => x.id === e.id), "read back from the file");
        assert.strictEqual(wv._wvRcDoc.run, run, "its windows were not closed before a quit");
    });

    if (!native) {
        it("Zotero 10: a main window asked for twice while it loads: opened once", async () => {
            const tabs = [{ type: "library", title: "My Library", data: {}, selected: true }, { type: "reader", title: "A", data: { itemID: a.id } }];
            const e = wv._wvRcAdd("main", "", [{ itemID: a.id, title: "A", isNote: false }], { saved: { kind: "main", tabs, count: 1, geom: null, glyph: null, name: "", named: false } });
            let n = 0;
            stub(wv, "_wvSpawnMainWindowStart", () => { n++; return {}; });
            stub(wv, "_wvSavedMainDress", async () => { await wvT.sleep(80); });
            const first = wv._wvRcReopen(e.id, win);
            await wvT.sleep(20);
            await Promise.all([first, wv._wvRcReopen(e.id, win)]);
            assert.strictEqual(n, 1, "one window");
            assert.notOk(entries().find((x) => x.id === e.id), "it left the list");
        });

        it("Zotero 10: the first document does not open, the window comes with the next one", async () => {
            const e = listed(readerEntry({}));
            const open = stub(Zotero.Reader, "open", async (id, ...rest) => {
                if (id === a.id) throw new Error("wv-test: does not open");
                return open.call(Zotero.Reader, id, ...rest);
            });
            assert.isTrue(await wv._wvRcReopen(e.id, win));
            const rw = /** @type {any} */ (readerWins()[0]);
            assert.isOk(rw, "a reader window");
            assert.isOk(await wvT.waitFor(() => rw._wvWT && rw._wvWT.tabs.some((t) => t.itemID === b.id), 10000), "with the document that opens");
            assert.notOk(entries().find((x) => x.id === e.id));
        });

        // Reader.open gives back the window a document has of its own: none came, and after 30 s the entry
        // was back on top, so Ctrl+Shift+T stayed on it as long as that window was open (2026-12-23).
        it("Zotero 10: its first document has a window of its own meanwhile: the window comes all the same", async () => {
            await Zotero.Reader.open(a.id, null, /** @type {any} */ ({ openInWindow: true }));
            const tabsIn = () => readerWins().map((w) => ((/** @type {any} */ (w))._wvWT || { tabs: [] }).tabs.map((t) => t.itemID).sort());
            assert.isOk(await wvT.waitFor(() => (tabsIn()[0] || []).length === 1, 15000), "fixture: its own window");
            const s = readerEntry({});
            wv._wvClosedStack = [s];
            assert.isTrue(wv._wvClosedReopenLast(win));
            assert.isOk(await wvT.waitFor(() => wv._wvReopenBusy().size === 0, 12000), "it is over soon");
            assert.sameDeepMembers(tabsIn(), [[a.id], both()]);
            assert.lengthOf(wv._wvClosedStack, 0);
        });

        it("Zotero 10: a window of one document, open again meanwhile, does not keep Ctrl+Shift+T from the older ones", async () => {
            await Zotero.Reader.open(a.id, null, /** @type {any} */ ({ openInWindow: true }));
            assert.isOk(await wvT.waitFor(() => readerWins().some((w) => (/** @type {any} */ (w))._wvWT), 15000), "fixture: its own window");
            const one = (i) => readerEntry({ tabs: [{ itemID: i.id, isNote: false, grp: null }] });
            wv._wvClosedStack = [one(b), one(a)];
            for (let i = 0; i < 2; i++) {
                assert.isTrue(wv._wvClosedReopenLast(win));
                assert.isOk(await wvT.waitFor(() => wv._wvReopenBusy().size === 0, 12000), "it is over soon");
            }
            assert.lengthOf(wv._wvClosedStack, 0, "both are done");
            assert.lengthOf(readerWins(), 2, "the older one came, the other was there");
        });

        it("Zotero 10: a session switch lists none of the windows it puts away", async () => {
            const spawn = wv._wvSpawnMainWindowStart({ tabs: [{ type: "library", title: "My Library", data: {}, selected: true }, { type: "reader", title: "A", data: { itemID: a.id } }] });
            const mw = await wv._wvSpawnMainWindowWait(spawn, { wait: "init", timeoutMs: 20000 });
            assert.isOk(mw, "a second main window");
            await Zotero.Reader.open(b.id, null, /** @type {any} */ ({ openInWindow: true }));
            assert.isOk(await wvT.waitFor(() => { const w = /** @type {any} */ (readerWins()[0]); return w && w._wvWT && w._wvWT.tabs.length; }, 15000), "a reader window");
            const series = wv._wvClosedInSeries;
            wv._wvClosedInSeries = [];
            try {
                wv._wvTabSessionTearDown();
                assert.isOk(await wvT.waitFor(() => mw.closed && !readerWins().length, 10000), "both are gone");
                await wvT.sleep(50);
                assert.lengthOf(entries(), 0, "nothing in Recently Closed");
                assert.lengthOf(wv._wvClosedStack, 0, "nothing for Ctrl+Shift+T");
                assert.lengthOf(wv._wvClosedInSeries, 0, "a quit right after does not bring them into this session");
            }
            finally { wv._wvClosedInSeries = series; }
        });

        it("Zotero 10: at a quit, a window just closed stays listed unless the next start brings it back", () => {
            const doc = (id) => ({ type: "reader", title: "T", data: { itemID: id } });
            const closed = (ids) => ({ kind: "main-dev", tabs: [{ type: "library", data: {} }, ...ids.map(doc)], wvWinId: null });
            const list = (ids) => wv._wvRcAdd("main", "", ids.map((itemID) => ({ itemID, title: "T", isNote: false })), { saved: { kind: "main", tabs: closed(ids).tabs } });
            const keep = {};
            for (const k of ["_wvClosedInSeries", "_wvWindowStoreFrozen", "_wvQuitting"]) keep[k] = wv[k];
            const ns = /** @type {any} */ (Zotero.Weavero);
            const nsKeep = { q: ns._quitting, f: ns._storeFrozen };
            let written = null;
            stub(wv, "_wvWindowStoreCaptureAnchor", () => null);
            stub(wv, "_wvWindowStoreCaptureDevWindows", () => [closed([b.id])]);
            stub(wv, "_wvWindowStoreCaptureReaderWindows", () => []);
            stub(wv, "_wvWindowStoreWrite", (d) => { written = d; });
            stub(wv, "_wvPinAnchorLastViewed", () => {});
            try {
                const shares = list([a.id, b.id]);   // b is open in another window too
                const alone = list([a.id]);
                const now = Date.now();
                wv._wvClosedInSeries = [[a.id, b.id], [a.id]].map((ids) => ({ t: now, entry: closed(ids), parkedGroupIds: [] }));
                wv._wvWindowStoreQuitFlush();
                if (wv._wvRcQuitObs) wv._wvRcQuitObs.observe(null, "quit-application-granted");
                const stored = written.windows.map((w) => (w.tabs || []).filter((t) => t.data && t.data.itemID).length);
                const back = (n) => stored.includes(n);
                assert.isOk(back(2) || entries().some((e) => e.id === shares.id), "in the next start's windows or in the list; stored: " + JSON.stringify(stored));
                assert.notOk(entries().some((e) => e.id === alone.id), "one the next start brings back is not listed as well");
            }
            finally {
                Object.assign(wv, keep);
                ns._quitting = nsKeep.q; ns._storeFrozen = nsKeep.f;
            }
        });
    }
    else {
        it("Zotero 11: a reader window closed on Zotero 10 opens with all its documents, name and group", async () => {
            const gid = parkedGroup();
            const s = readerEntry({ groupIds: [gid], name: "wv-rcreopen window" });
            for (const t of s.tabs) t.grp = gid;
            const e = listed(s);
            assert.isTrue(wv._wvRcShown(true).some((x) => x.id === e.id), "listed");
            assert.isTrue(await wv._wvRcReopen(e.id, win));
            const w = wvT.lib().wvMainWins().find((x) => x !== win);
            assert.isOk(w, "a window of its own");
            assert.deepEqual(itemsOf(w), both(), "every document");
            assert.isOk(await wvT.waitFor(() => w._wvWindowTitle === "wv-rcreopen window", 10000), "its name");
            assert.strictEqual(wv._wvTabGroupOpenCount(gid), 2, "its group, whole");
            assert.notOk(group(gid).saved);
            assert.notOk(entries().find((x) => x.id === e.id), "and it left the list");
        });

        it("Zotero 11: reopened, removed or cleared, a window leaves Zotero's own list too, whatever its place", async () => {
            const S = /** @type {any} */ (Zotero).Session;
            const state = () => ({ type: "pane", tabs: [{ type: "library", title: "My Library", data: {}, selected: true }] });
            const [w1, w2, w3, w4, w5] = [1, 2, 3, 4, 5].map(state);
            const before = S.getLastClosed();
            const tabsClosed = [{ index: 1, data: {}, title: "T", type: "reader" }];
            stub(Zotero, "openMainWindow", () => null);
            const id = (w) => entries().find((x) => x.zState === w).id;
            for (const w of [w1, w2]) S.addClosedWindow(w);
            S.addClosedTabs("wv-rcreopen", tabsClosed);
            for (const w of [w3, w4]) S.addClosedWindow(w);
            await wv._wvRcReopen(id(w1), win);
            await wv._wvRcRemoveEntry(id(w4));
            assert.strictEqual(S.getLastClosed().window, w3, "the removed one is not what comes next");
            assert.strictEqual(S.takeLastClosed().window, w3);
            assert.notOk(entries().some((x) => x.zState === w3), "taken by Zotero, off the list");
            assert.strictEqual(S.takeLastClosed().tabs, tabsClosed, "closed tabs keep their place");
            assert.strictEqual(S.takeLastClosed().window, w2);
            assert.strictEqual(S.getLastClosed(), before, "the reopened one is not there");
            S.addClosedWindow(w5);
            await wv._wvRcClear();
            assert.strictEqual(S.getLastClosed(), before, "nor the cleared one");
        });

        it("Zotero 11: a main window closed on Zotero 10 is listed and opens", async () => {
            const tab = (it) => ({ type: "reader", title: "T", data: { itemID: it.id } });
            const saved = { kind: "main", tabs: [{ type: "library", title: "My Library", data: {}, selected: true }, tab(a), tab(b)], count: 2, geom: null, glyph: null, name: "", named: false };
            const e = wv._wvRcAdd("main", "", [{ itemID: a.id, title: "A", isNote: false }], { saved });
            assert.isTrue(wv._wvRcShown(true).some((x) => x.id === e.id), "listed");
            assert.isTrue(await wv._wvRcReopen(e.id, win));
            const w = wvT.lib().wvMainWins().find((x) => x !== win);
            assert.isOk(w, "a window");
            assert.deepEqual(itemsOf(w), both());
            assert.notOk(entries().find((x) => x.id === e.id), "it left the list");
        });
    }
});
