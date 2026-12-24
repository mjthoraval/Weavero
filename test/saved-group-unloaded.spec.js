/* global describe, it, before, after, afterEach, assert, Zotero, wvT */

// A saved tab group reopened while a member's library is not loaded yet. Zotero.Items.get THROWS for an
// item it knows but has not loaded (xpcom/data/dataObjects.js `get`), and the reopen skipped the member:
// it did not open, and the group's list was then cut down to the tabs that had -- the member was out of
// the group for good; with every member in that library, the whole group was gone. The same in 1.3.10.
//
// "Not loaded" is stubbed (Items.get throws for one id until its library is waited for), as in
// tabs-menu-unloaded.spec.js: never made by touching a real group.

describe("Weavero -- a saved tab group whose library is not loaded keeps its members", function () {
    this.timeout(45000);
    let wv, win, a, b, unstub = null;
    const NAME = "wv-unloaded-group";
    const native = wvT.nativeWindows();
    const Items = /** @type {any} */ (Zotero.Items);
    const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
    const restoreOwn = (o, k, had, prev) => { if (had) o[k] = prev; else delete o[k]; };

    /** Items.get throws for `id` until its library is waited for (`fail`: that wait rejects). */
    const stubUnloaded = (item, fail) => {
        const lib = /** @type {any} */ (Zotero.Libraries.get(item.libraryID));
        let loaded = false;
        const hadGet = own(Items, "get"), get = Items.get;
        const hadWait = own(lib, "waitForDataLoad"), wait = lib.waitForDataLoad;
        const st = { waits: 0 };
        Items.get = function (ids) {
            if (!loaded && (Array.isArray(ids) ? ids : [ids]).some((x) => Number(x) === item.id)) {
                throw new (/** @type {any} */ (Zotero)).Exception.UnloadedDataException("Item " + item.id + " not yet loaded");
            }
            return get.apply(this, arguments);
        };
        lib.waitForDataLoad = async function () {
            st.waits++;
            await wvT.sleep(60);
            if (fail) throw new Error("wv-test: the library does not load");
            loaded = true;
        };
        unstub = () => {
            restoreOwn(Items, "get", hadGet, get);
            restoreOwn(lib, "waitForDataLoad", hadWait, wait);
            unstub = null;
        };
        return st;
    };

    const group = (id) => wv._tabGroupsGet().find((g) => g.id === id);
    const keys = (id) => ((group(id) || {}).members || []).map((m) => m.itemKey).sort();
    const mkSaved = (items) => {
        const g = wv._tabGroupCreate(NAME, "blue");
        for (const it of items) wv._tabGroupAddKey(g.id, { libraryID: it.libraryID, itemKey: it.key });
        const all = wv._tabGroupsGet();
        all.find((x) => x.id === g.id).saved = true;
        wv._tabGroupsSet(all);
        return g.id;
    };
    const mainTabs = (id) => win.Zotero_Tabs._tabs.filter((t) => wv._wvTabGroupStamp(t) === id);
    // The passes that follow a reopen (60 ms, 220 ms) are the ones that cut the group down.
    // fixed-wait: the check is that nothing leaves the group in that time.
    const settle = async () => { await wvT.sleep(600); wv._wvTabGroupApplyEverywhere(); };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvTabGroupReopen", "_wvTabGroupReopenInReader", "_wvTabGroupMoveToNewWindow", "_wvClosedEntryLive"]) wvT.method(m);
        win = wvT.win();
        a = await wvT.createTestPDFItem("wv-unloaded-group-a");
        b = await wvT.createTestPDFItem("wv-unloaded-group-b");
    });

    afterEach(async function () {
        if (unstub) unstub();
        for (const w of wvT.lib().wvMainWins()) {
            if (w !== win) { try { w.close(); } catch (e) {} continue; }
            const ids = w.Zotero_Tabs._tabs.filter((t) => t.data && [a.id, b.id].includes(t.data.itemID)).map((t) => t.id);
            if (ids.length) w.Zotero_Tabs.close(ids);
        }
        for (const w of Array.from(Services.wm.getEnumerator("zotero:reader"))) { try { w.close(); } catch (e) {} }
        await wvT.waitFor(() => !Services.wm.getEnumerator("zotero:reader").hasMoreElements() && Zotero.getMainWindows().length === 1, 10000);
        wv._tabGroupsSet(wv._tabGroupsGet().filter((g) => g.name !== NAME));
    });

    after(async function () { await wvT.erase(a, b); });

    it("open, with a member's library not loaded: no pass takes it out, Save and Close keeps both", async () => {
        const id = mkSaved([a, b]);
        await wv._wvTabGroupReopen(win, id, { noFocus: true });
        await settle();
        assert.lengthOf(mainTabs(id), 2, "fixture: an open group of two");
        stubUnloaded(b, true);
        await settle();
        assert.deepEqual(keys(id), [a.key, b.key].sort(), "after a pass");
        wv._wvTabGroupSaveAndClose(win, id);
        assert.isTrue(group(id).saved === true);
        assert.deepEqual(keys(id), [a.key, b.key].sort(), "saved");
    });

    it("a deleted group from Ctrl+Shift+T whose library does not load: its entry stays, no empty group is left", async () => {
        const top = { kind: "group", groupID: "wv-gone", name: NAME, color: "blue", members: [a, b].map((i) => ({ libraryID: i.libraryID, itemKey: i.key })), seq: 1 };
        const stack = wv._wvClosedStack;
        const named = () => wv._tabGroupsGet().filter((g) => g.name === NAME);
        wv._wvClosedStack = [top];
        try {
            stubUnloaded(b, true);
            assert.isTrue(wv._wvClosedReopenLast(win), "the key is Weavero's");
            await settle();
            assert.include(wv._wvClosedStack, top, "it can be tried again");
            assert.lengthOf(named(), 0);
            if (unstub) unstub();
            stubUnloaded(b, false);
            assert.isTrue(wv._wvClosedReopenLast(win));
            await settle();
            assert.notInclude(wv._wvClosedStack, top, "reopened: the entry is used");
            assert.lengthOf(named(), 1);
            assert.lengthOf(mainTabs(named()[0].id), 2);
        }
        finally { wv._wvClosedStack = stack; }
    });

    it("reopened in the main window: both documents open, both stay members", async () => {
        const id = mkSaved([a, b]);
        const st = stubUnloaded(b, false);
        await wv._wvTabGroupReopen(win, id, { noFocus: true });
        await settle();
        assert.lengthOf(mainTabs(id), 2, "the document not loaded opens too");
        assert.deepEqual(keys(id), [a.key, b.key].sort(), "nobody left the group");
        assert.notOk(group(id).saved, "it is open now");
        assert.isAtLeast(st.waits, 1);
    });

    it("every member in the library not loaded: the group opens, it does not disappear", async () => {
        const id = mkSaved([b]);
        stubUnloaded(b, false);
        await wv._wvTabGroupReopen(win, id, { noFocus: true });
        await settle();
        assert.isOk(group(id), "the group is still there");
        assert.lengthOf(mainTabs(id), 1);
    });

    it("a library that does not load: nothing opens and the group stays saved, whole", async () => {
        const id = mkSaved([a, b]);
        stubUnloaded(b, true);
        await wv._wvTabGroupReopen(win, id, { noFocus: true });
        await settle();
        assert.lengthOf(mainTabs(id), 0, "no half of it is opened");
        assert.isTrue(group(id).saved === true, "still saved: it can be tried again");
        assert.deepEqual(keys(id), [a.key, b.key].sort());
    });

    it("asked twice while the library loads: one set of tabs", async () => {
        const id = mkSaved([a, b]);
        stubUnloaded(b, false);
        await Promise.all([wv._wvTabGroupReopen(win, id, { noFocus: true }), wv._wvTabGroupReopen(win, id, { noFocus: true })]);
        await settle();
        assert.lengthOf(mainTabs(id), 2);
    });

    it("moved to a new window: both documents open there, both stay members", async () => {
        const id = mkSaved([a, b]);
        stubUnloaded(b, false);
        await wv._wvTabGroupMoveToNewWindow(win, id);
        await wvT.waitFor(() => wv._wvTabGroupOpenCount(id) === 2, 10000);
        await settle();
        assert.strictEqual(wv._wvTabGroupOpenCount(id), 2);
        assert.lengthOf(mainTabs(id), 0, "in the new window, not in this one");
        assert.deepEqual(keys(id), [a.key, b.key].sort());
    });

    it("moved to a new window, a library that does not load: still saved, nothing opened", async () => {
        const id = mkSaved([a, b]);
        stubUnloaded(b, true);
        await wv._wvTabGroupMoveToNewWindow(win, id);
        await settle();
        assert.strictEqual(wv._wvTabGroupOpenCount(id), 0);
        assert.isTrue(group(id).saved === true);
        assert.deepEqual(keys(id), [a.key, b.key].sort());
    });

    if (native) {
        it("Zotero 11: moved to a new window that does not come: still saved, whole", async () => {
            const id = mkSaved([a, b]);
            const had = own(wv, "_wvOpenStoredWindow"), prev = wv._wvOpenStoredWindow;
            wv._wvOpenStoredWindow = async () => null;
            try { await wv._wvTabGroupMoveToNewWindow(win, id); }
            finally { restoreOwn(wv, "_wvOpenStoredWindow", had, prev); }
            await settle();
            assert.isTrue(group(id) && group(id).saved === true);
            assert.deepEqual(keys(id), [a.key, b.key].sort());
        });
    }

    if (!native) {
        it("reopened in a reader window (Zotero 10): both documents open, both stay members", async () => {
            const host = await wvT.createTestPDFItem("wv-unloaded-group-host");
            try {
                await Zotero.Reader.open(host.id, null, /** @type {any} */ ({ openInWindow: true }));
                const rw = await wvT.waitFor(() => {
                    const w = /** @type {any} */ (Services.wm.getMostRecentWindow("zotero:reader"));
                    return w && w._wvWT && w._wvWT.tabs.length ? w : null;
                }, 15000);
                assert.isOk(rw, "a reader window");
                const id = mkSaved([a, b]);
                stubUnloaded(b, false);
                await wv._wvTabGroupReopenInReader(rw, id, { noFocus: true });
                await settle();
                assert.lengthOf(rw._wvWT.tabs.filter((t) => wv._wvTabGroupStamp(t) === id), 2);
                assert.deepEqual(keys(id), [a.key, b.key].sort());
                assert.notOk(group(id).saved);
                rw.close();
                await wvT.waitFor(() => rw.closed, 5000);
            }
            finally { await wvT.erase(host); }
        });

        it("reopened in a reader window, asked again while its tabs come: one set of tabs; none came: still saved", async () => {
            const host = await wvT.createTestPDFItem("wv-unloaded-group-host2");
            const had = own(wv, "_wvWTMountTab"), mount = wv._wvWTMountTab;
            try {
                await Zotero.Reader.open(host.id, null, /** @type {any} */ ({ openInWindow: true }));
                const rw = await wvT.waitFor(() => {
                    const w = /** @type {any} */ (Services.wm.getMostRecentWindow("zotero:reader"));
                    return w && w._wvWT && w._wvWT.tabs.length ? w : null;
                }, 15000);
                assert.isOk(rw, "a reader window");
                const id = mkSaved([a, b]);
                const n = () => rw._wvWT.tabs.filter((t) => wv._wvTabGroupStamp(t) === id).length;
                wv._wvWTMountTab = async () => null;
                await wv._wvTabGroupReopenInReader(rw, id, { noFocus: true });
                await settle();
                assert.isTrue(group(id) && group(id).saved === true, "nothing opened: it can be tried again");
                assert.deepEqual(keys(id), [a.key, b.key].sort());
                let again = null;
                wv._wvWTMountTab = async function (...x) {
                    if (!again) again = wv._wvTabGroupReopenInReader(rw, id, { noFocus: true });   // the second click
                    return mount.apply(wv, x);
                };
                await wv._wvTabGroupReopenInReader(rw, id, { noFocus: true });
                await again;
                await settle();
                assert.strictEqual(n(), 2);
                assert.notOk(group(id).saved);
                rw.close();
                await wvT.waitFor(() => rw.closed, 5000);
            }
            finally { restoreOwn(wv, "_wvWTMountTab", had, mount); await wvT.erase(host); }
        });
    }

    it("Ctrl+Shift+T: a closed group of a library not loaded is still there to reopen", () => {
        stubUnloaded(b, false);
        const entry = (key) => ({ kind: "group", groupID: "wv-none", members: [{ libraryID: b.libraryID, itemKey: key }] });
        assert.isTrue(wv._wvClosedEntryLive(entry(b.key)), "known to Zotero: it can be reopened");
        assert.isFalse(wv._wvClosedEntryLive(entry("ZZZZZZZZ")), "a deleted document's is not");
    });
});
