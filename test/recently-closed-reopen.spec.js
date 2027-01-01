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

        // Seeded with its first document, it never opened again, without a word (2026-12-26).
        it("Zotero 10: a saved window whose first document was erased opens with the others", async () => {
            await wv._wvSavedWindowsInit();
            const id = "swin-wv-rcreopen-erased";
            wv._wvSavedWinDoc.windows.push({ id, name: NAME, kind: "reader", count: 3, glyph: null, geom: null,
                tabs: [{ itemID: 99999999, isNote: false, title: "gone" }, { itemID: a.id, isNote: false, title: a.getDisplayTitle() }, { itemID: b.id, isNote: false, title: b.getDisplayTitle() }] });
            try {
                await wv._wvSavedWindowReopen(id);
                assert.lengthOf(readerWins(), 1, "its window is back");
                const tabs = readerWins()[0]._wvWT.tabs.map((t) => t.itemID).sort();
                assert.deepEqual(tabs, both(), "with the documents that exist");
                assert.deepEqual(wv._wvSavedWindowsList().find((e) => e.id === id).tabs.map((t) => t.title), ["gone"], "only what is not found is still saved");
                wv._wvSavedWinDoc.windows = wv._wvSavedWindowsList().filter((e) => e.id !== id);
                // None left: said, and it stays parked.
                const saw = [];
                stub(Zotero, "alert", (_w, _t, m) => { saw.push(String(m)); });
                wv._wvSavedWinDoc.windows.push({ id, name: NAME, kind: "reader", count: 1, glyph: null, geom: null, tabs: [{ itemID: 99999999, isNote: false, title: "gone" }] });
                await wv._wvSavedWindowReopen(id);
                assert.deepEqual(saw, [wvT.lib().wvStr("weavero-savedwin-reopen-gone")], "said");
                assert.lengthOf(readerWins(), 1, "no other window");
                assert.ok(wv._wvSavedWindowsList().some((e) => e.id === id), "still parked");
            }
            finally { wv._wvSavedWinDoc.windows = wv._wvSavedWindowsList().filter((e) => e.id !== id); }
        });

        it("Zotero 10: a session switch lists none of the windows it puts away", async () => {
            const spawn = wv._wvSpawnMainWindowStart({ tabs: [{ type: "library", title: "My Library", data: {}, selected: true }, { type: "reader", title: "A", data: { itemID: a.id } }] });
            const mw = await wv._wvSpawnMainWindowWait(spawn, { wait: "init", timeoutMs: 20000 });
            assert.isOk(mw, "a second main window");
            await Zotero.Reader.open(b.id, null, /** @type {any} */ ({ openInWindow: true }));
            assert.isOk(await wvT.waitFor(() => { const w = /** @type {any} */ (readerWins()[0]); return w && w._wvWT && w._wvWT.tabs.length; }, 15000), "a reader window");
            const series = wv._wvClosedInSeries;
            wv._wvClosedInSeries = [{ t: Date.now(), entry: { kind: "main-dev", tabs: [] }, parkedGroupIds: [] }];   // closed just before the switch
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

        it("Zotero 10: a main window closed is listed with its documents, and they come back", async () => {
            const w = await wvT.openMainWindow();
            assert.isOk(w, "fixture: a second main window");
            for (const it of [a, b]) w.Zotero_Tabs.add({ type: "reader-unloaded", title: it.getField("title"), data: { itemID: it.id }, select: false });
            const its = Cu.getGlobalForObject(w.Zotero_Tabs._tabs), notes = wv._wvClosedInSeries && wv._wvClosedInSeries.length || 0;
            // A page in it unloads, as a reader's first one: the window has not closed (28 Dec 2026).
            const f = w.document.createXULElement("browser");
            f.setAttribute("type", "content"); f.setAttribute("src", "about:blank");
            w.document.documentElement.appendChild(f);
            f.contentWindow.dispatchEvent(new f.contentWindow.Event("unload"));
            w.document.documentElement.dispatchEvent(new w.Event("unload"));   // it does not bubble: Zotero's own listener would close the tabs
            f.remove();
            assert.lengthOf(entries(), 0, "not listed while it is open");
            assert.lengthOf(wv._wvClosedInSeries || [], notes, "nor noted");
            w.close();
            await wvT.closedMainWindowsGone();
            const e = await wvT.waitFor(() => entries().find((x) => x.kind === "main"), 5000);
            assert.isOk(e, "listed");
            assert.deepEqual(e.tabs.map((t) => t.itemID).sort(), both(), "with its documents: Zotero closes the tabs as the window goes");
            // A list the window made would keep the whole window alive.
            const series = wv._wvClosedInSeries.at(-1);
            assert.lengthOf(series.entry.tabs, 3, "and noted, for a quit under way: the library and both");
            for (const list of [e.saved.tabs, series.entry.tabs]) assert.isFalse(Cu.getGlobalForObject(list) === its, "a copy of its own");
            assert.isTrue(await wv._wvRcReopen(e.id, win), "reopened");
            const back = await wvT.waitFor(() => Zotero.getMainWindows().find((x) => x !== win && x.Zotero_Tabs && itemsOf(x).length === 2), 20000);
            assert.isOk(back, "both documents are back");
            assert.notInclude(wv._wvClosedInSeries, series, "its note is gone: closed again before a quit, it came back twice");
        });

        /** A second main window with both documents, as the first one is: not one that Weavero opened. */
        const firstLike = async () => {
            const w = await wvT.openMainWindow();
            assert.isOk(w, "fixture: a second main window");
            w._wvSpawned = false;
            for (const it of [a, b]) w.Zotero_Tabs.add({ type: "reader-unloaded", title: it.getField("title"), data: { itemID: it.id }, select: false });
            return w;
        };
        const mainsListed = () => entries().filter((x) => x.kind === "main");
        const closeIt = async (w) => { w.close(); await wvT.closedMainWindowsGone(); await wvT.sleep(200); };   // fixed-wait: its teardown.
        const reopenedWith = (n) => wvT.waitFor(() => Zotero.getMainWindows().find((x) => x !== win && !x.closed && x.Zotero_Tabs && itemsOf(x).length === n), 20000);

        // G-20261228-58: only the windows that Weavero opened were recorded.
        it("Zotero 10: the first main window, closed with another still open, is listed too, once", async () => {
            await closeIt(await firstLike());
            assert.lengthOf(mainsListed(), 1);
            assert.deepEqual(mainsListed()[0].tabs.map((t) => t.itemID).sort(), both());
            assert.isTrue(await wv._wvRcReopen(mainsListed()[0].id, win), "reopened");
            assert.isOk(await reopenedWith(2), "with both documents");
        });

        it("Zotero 10: the first main window closed before Zotero put its tabs back is not listed with half of them", async () => {
            const w = await firstLike(), pane = w.ZoteroPane, was = pane.progressWindow;
            assert.isTrue("progressWindow" in pane && was !== false, "fixture: Zotero's own sign that the tabs came");
            pane.progressWindow = false;   // as until its tabs come (lib/windows.ts wvTabsToCome)
            w.addEventListener("unload", () => { pane.progressWindow = was; });
            await closeIt(w);
            assert.lengthOf(mainsListed(), 0);
        });

        // G-20261228-60: Weavero's list for Ctrl+Shift+T held reader windows and groups only.
        it("Zotero 10: Ctrl+Shift+T brings a closed main window back, whichever it was, and it leaves the list", async () => {
            for (const open of [firstLike, () => wvT.openMainWindow()]) {   // one at a time: each round closes every other window
                const w = await open();
                if (!itemsOf(w).length) for (const it of [a, b]) w.Zotero_Tabs.add({ type: "reader-unloaded", title: it.getField("title"), data: { itemID: it.id }, select: false });
                const spawned = w._wvSpawned;
                for (const x of Zotero.getMainWindows()) if (x !== win && x !== w) { x._wvNoClosedPush = true; await closeIt(x); }
                await closeIt(w);
                assert.lengthOf(mainsListed(), 1, "fixture: listed, opened by Weavero: " + spawned);
                assert.deepEqual(wv._wvClosedTopL10n(win), { id: "weavero-menu-tab-reopen-closed-window", args: { count: 2 } }, "the menu says so");
                assert.isTrue(wv._wvClosedReopenLast(win), "the key is Weavero's");
                assert.isOk(await reopenedWith(2), "both documents are back");
                assert.isOk(await wvT.waitFor(() => !mainsListed().length && !wv._wvReopenBusy().size, 8000), "it left the list");
                assert.isNull(wv._wvClosedPeek(), "nothing left for the key");
            }
        });

        it("Zotero 10: a main window reopened or removed from the list does not come again with Ctrl+Shift+T; one that does not open stays", async () => {
            const tabs = [{ type: "library", title: "My Library", data: {}, selected: true }, { type: "reader", title: "A", data: { itemID: a.id } }];
            const listedMain = () => { wv._wvRcRecordManagedMain({ Zotero_Tabs: { getState: () => tabs }, closed: true }); return mainsListed()[0]; };
            let n = 0, comes = true;
            stub(wv, "_wvWindowGeom", () => null);
            stub(wv, "_wvTabSessionCaptureMainState", () => undefined);
            stub(wv, "_wvTabSplitRecords", () => []);
            stub(wv, "_wvSpawnMainWindowStart", () => { n++; return comes ? {} : null; });
            stub(wv, "_wvSavedMainDress", async () => {});
            assert.isTrue(await wv._wvRcReopen(listedMain().id, win), "from the list");
            assert.isFalse(wv._wvClosedReopenLast(win), "the key has nothing");
            await wv._wvRcRemoveEntry(listedMain().id);
            assert.isFalse(wv._wvClosedReopenLast(win), "nor after Remove");
            assert.strictEqual(n, 1);
            comes = false;
            listedMain();
            assert.isTrue(wv._wvClosedReopenLast(win));
            assert.isOk(await wvT.waitFor(() => wv._wvClosedPeek(), 5000), "no window came: back on the stack");
            assert.lengthOf(mainsListed(), 1, "and in the list");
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
                wv._wvClosedInSeries = [[a.id, b.id], [a.id]].map((ids) => ({ t: now, entry: { kind: "reader", nativeItemID: ids[0], extras: ids.slice(1).map((itemID) => ({ itemID })) }, parkedGroupIds: [] }));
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
            // Closed as Zotero closes one; the object both lists hold for it.
            const close = () => { S.addClosedWindow(state()); return S.getLastClosed().window; };
            const before = S.getLastClosed();
            const tabsClosed = [{ index: 1, data: {}, title: "T", type: "reader" }];
            stub(Zotero, "openMainWindow", () => null);
            const id = (w) => entries().find((x) => x.zState === w).id;
            const w1 = close(), w2 = close();
            S.addClosedTabs("wv-rcreopen", tabsClosed);
            const w3 = close(), w4 = close();
            await wv._wvRcReopen(id(w1), win);
            await wv._wvRcRemoveEntry(id(w4));
            assert.strictEqual(S.getLastClosed().window, w3, "the removed one is not what comes next");
            assert.strictEqual(S.takeLastClosed().window, w3);
            assert.notOk(entries().some((x) => x.zState === w3), "taken by Zotero, off the list");
            assert.deepEqual(JSON.parse(JSON.stringify(S.takeLastClosed().tabs)), tabsClosed, "closed tabs keep their place");
            assert.strictEqual(S.takeLastClosed().window, w2);
            assert.strictEqual(S.getLastClosed(), before, "the reopened one is not there");
            close();
            await wv._wvRcClear();
            assert.strictEqual(S.getLastClosed(), before, "nor the cleared one");
        });

        // ZoteroPane.getState() makes the state in the closing window, and Zotero keeps that object: every
        // closed window stayed in memory (10 of 10, 11.0, 2026-12-27; register entry 54). Weavero gives it a copy.
        it("Zotero 11: a closed window leaves memory while both lists keep it", async () => {
            const S = /** @type {any} */ (Zotero).Session;
            const refs = [];
            // In a function of its own: nothing of the window stays in this test's scope.
            const openAndClose = async (tabFirst) => {
                const w = await wvT.openMainWindow();
                assert.isOk(w, "fixture: a second main window");
                w.Zotero_Tabs.add({ type: "reader-unloaded", title: "A", data: { itemID: a.id }, select: false });
                if (tabFirst) w.Zotero_Tabs.close(w.Zotero_Tabs.add({ type: "reader-unloaded", title: "B", data: { itemID: b.id }, select: false }).id);
                refs.push(Cu.getWeakReference(w));
                w.close();
                assert.isTrue(await wvT.closedMainWindowsGone(), "fixture: closed");
            };
            await openAndClose(false);
            await openAndClose(true);
            assert.lengthOf(entries().filter((e) => e.zState), 2, "both listed");
            assert.strictEqual(S.getLastClosed().window, entries()[1].zState, "and Zotero's list has the last one");
            const inMemory = () => refs.filter((r) => r.get()).length;
            // A zotero-plugin-toolkit plugin keeps closed main windows itself (reader-leak.spec.js).
            if (!(/** @type {any} */ (Zotero)._toolkitGlobal)) {
                // Asked for after a whole round only: a weak reference's get() keeps the window until the next collection.
                let left = refs.length;
                for (const end = Date.now() + 20000; left && Date.now() < end;) {
                    for (let i = 0; i < 6; i++) {
                        await new Promise((res) => Cu.schedulePreciseGC(() => res(true)));
                        Cu.forceCC();
                    }
                    left = inMemory();
                }
                assert.strictEqual(left, 0, "closed windows still in memory");
            }
            assert.isOk(S.takeLastClosed().window);
            assert.strictEqual(S.takeLastClosed().tabs[0].data.itemID, b.id, "and the tab closed first");
            assert.isOk(S.takeLastClosed().window);
        });

        // Zotero 11.0 records no pin for a closed tab: a pinned one comes back after the pins (tabs.js close, undoClose, add).
        it("Zotero 11: a closed tab comes back at its place; one closed before its window, once the window is back", async () => {
            const S = /** @type {any} */ (Zotero).Session;
            const before = S.getLastClosed();
            const w = await wvT.openMainWindow();
            const T = w.Zotero_Tabs;
            const add = (it, more) => T.add(Object.assign({ type: "reader-unloaded", title: "T", data: { itemID: it.id }, select: false }, more)).id;
            const items = (x) => x.Zotero_Tabs._tabs.map((t) => (t.data && t.data.itemID) || 0);
            add(a); const mid = add(b); add(a);
            assert.deepEqual(items(w), [0, a.id, b.id, a.id], "fixture");
            T.close(mid);
            assert.deepEqual(items(w), [0, a.id, a.id]);
            assert.notStrictEqual(S.getLastClosed().tabs, before && before.tabs, "Zotero kept it");
            await T.undoClose();
            assert.deepEqual(items(w), [0, a.id, b.id, a.id], "back at its place");
            assert.strictEqual(S.getLastClosed(), before, "off Zotero's list");

            const pin = add(b, { pinned: true });
            T.close(pin);
            await T.undoClose();
            assert.deepEqual(items(w), [b.id, 0, a.id, b.id, a.id], "a pinned one, first again");
            T.close(T._tabs[0].id);

            // The tab above, then its window: the window comes back first, the tab next, in the window asked from.
            w.close();
            assert.isTrue(await wvT.closedMainWindowsGone());
            await win.Zotero_Tabs.undoClose();
            const w2 = await wvT.waitFor(() => {
                const x = wvT.lib().wvMainWins().find((y) => y !== win);
                return wvT.paneViewsReady(x) && items(x).length === 4 ? x : null;
            }, 25000);
            assert.isOk(w2, "the window is back");
            assert.deepEqual(items(w2), [0, a.id, b.id, a.id], "with the tabs it had");
            await w2.Zotero_Tabs.undoClose();
            assert.deepEqual(items(w2), [0, a.id, b.id, a.id, b.id], "the tab closed before it: at the end, as from any other window");
            assert.strictEqual(S.getLastClosed(), before);
        });

        it("Zotero 11: a window comes back with its tabs, pinned ones, place and panes, from Zotero's list and from ours", async () => {
            const S = /** @type {any} */ (Zotero).Session;
            const before = S.getLastClosed();
            const second = () => wvT.waitFor(() => {
                const w = wvT.lib().wvMainWins().find((x) => x !== win);
                return wvT.paneViewsReady(w) && itemsOf(w).length === 2 ? w : null;
            }, 25000);
            const said = (w) => {
                const s = w.ZoteroPane.getState();
                // Weavero's own note on the window, written while it is open (window-state.ts), not the state's.
                // No pinned section is "" (Weavero's) or null (Zotero's, once the item pane is drawn): one value here.
                const prefs = Object.assign({}, s.settings.prefs, { "weavero.windowState": "", pinnedPane: s.settings.prefs.pinnedPane || "" });
                return JSON.parse(JSON.stringify({ geometry: s.geometry, prefs, columns: s.settings.itemTreeColumns,
                    tabs: s.tabs.map((t) => ({ type: t.type, title: t.title, item: t.data && t.data.itemID, pinned: !!t.pinned, selected: !!t.selected })) }));
            };
            // Zotero's own fault (11.0, on Linux with a window manager): it saves the outer size and sets it before the
            // new window has its frame, so the window comes back larger by exactly that frame, again at each reopening.
            // Only that is let through; without a frame the size must be the same. To remove once Zotero repairs it.
            const back = (w, was) => {
                const now = said(w), g = now.geometry, z = was.geometry;
                if (g.width === z.width + w.outerWidth - w.innerWidth && g.height === z.height + w.outerHeight - w.innerHeight) {
                    g.width = z.width; g.height = z.height;
                }
                return now;
            };
            const w0 = await wvT.openMainWindow();
            w0.Zotero_Tabs.add({ type: "reader-unloaded", title: "A", data: { itemID: a.id }, select: false, pinned: true });
            w0.Zotero_Tabs.add({ type: "reader-unloaded", title: "B", data: { itemID: b.id }, select: false });
            w0.ZoteroPane.setWindowSetting("wvtest.rcreopen", "kept");
            w0.resizeTo(1010, 640);
            await wvT.waitFor(() => (w0.outerWidth === 1010 && w0.document.documentElement.getAttribute("sizemode")) || null, 10000);
            // In the middle of the screen: at an edge, a window that comes back larger (below) is moved by the window manager to fit.
            const mid = ["Width", "Height"].map((k) => Math.max(0, Math.round((w0.screen["avail" + k] - w0["outer" + k]) / 2)));
            w0.moveTo(w0.screen.availLeft + mid[0], w0.screen.availTop + mid[1]);
            await wvT.waitFor(() => Math.abs(w0.screenX - w0.screen.availLeft - mid[0]) + Math.abs(w0.screenY - w0.screen.availTop - mid[1]) < 60 || null, 5000);
            const want = said(w0);
            assert.strictEqual(want.prefs["wvtest.rcreopen"], "kept", "fixture: a setting of this window alone");
            assert.isTrue(want.tabs.some((t) => t.item === a.id && t.pinned), "fixture: a pinned tab");
            w0.close();
            assert.isTrue(await wvT.closedMainWindowsGone());
            assert.lengthOf(entries(), 1);

            // Zotero's Reopen Closed Window: ours goes with it.
            await win.Zotero_Tabs.undoClose();
            const w1 = await second();
            assert.isOk(w1, "back from Zotero's list");
            assert.deepEqual(back(w1, want), want, "as it was closed (Zotero's list)");
            const want2 = Object.assign({}, want, { geometry: said(w1).geometry });
            assert.lengthOf(entries(), 0, "off our list");
            w1.close();
            assert.isTrue(await wvT.closedMainWindowsGone());

            // Ours: Zotero's list does not bring it a second time.
            assert.isTrue(await wv._wvRcReopen(entries()[0].id, win));
            const w2 = await second();
            assert.isOk(w2, "back from Recently Closed");
            assert.deepEqual(back(w2, want2), want2, "as it was closed (Recently Closed)");
            assert.lengthOf(entries(), 0);
            assert.strictEqual(S.getLastClosed(), before, "and out of Zotero's list");
            Zotero.Prefs.clear("wvtest.rcreopen");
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
