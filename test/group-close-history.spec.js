/* global describe, it, before, beforeEach, afterEach, after, assert, Zotero, wvT */
// A closed tab group is remembered once: by its record (Weavero's), not by Zotero's list of closed tabs as well.
// Ctrl+Shift+T brought the group back, then opened each of its tabs a second time. What the record does not hold
// (a library tab, a second copy, everything when the record fails) stays on Zotero's list.
describe("Weavero — a closed tab group comes back once", function () {
    this.timeout(120000);
    const Z = /** @type {any} */ (Zotero), pdfs = [];
    let wv, win, ZT, first, before0;
    const mine = () => ZT._tabs.filter((t) => t.data && pdfs.some((p) => p.id === t.data.itemID));
    /** The test's tabs by letter, "*" in a group, in no order: "A* B* C". */
    const show = () => mine().map((t) => "ABC"[pdfs.findIndex((p) => p.id === t.data.itemID)] + (wv._wvTabGroupStamp(t) ? "*" : "")).sort().join(" ");
    /** What Zotero's own list would reopen. */
    const zoteroHas = () => (Array.isArray(ZT._history) ? ZT._history.length : (Z.Session.getLastClosed() ? 1 : 0));
    const forget = () => {
        wv._wvClosedStack = [];
        if (Array.isArray(ZT._history)) ZT._history.length = 0;
        else for (let i = 0; i < 200 && Z.Session.getLastClosed(); i++) Z.Session.takeLastClosed();
    };
    const press = () => win.document.documentElement.dispatchEvent(new win.KeyboardEvent("keydown",
        { key: "T", code: "KeyT", ctrlKey: !Z.isMac, metaKey: Z.isMac, shiftKey: true, bubbles: true, cancelable: true }));
    const comes = async (want, msg) => {
        await wvT.waitFor(() => show() === want, 10000).catch(() => {});
        assert.equal(show(), want, msg);
    };
    const nothingMore = async () => {
        const was = show(), n = ZT._tabs.length;
        press();
        await wvT.sleep(1500);   // fixed-wait: nothing may open, there is no event to wait for
        assert.equal(show(), was, "one more Ctrl+Shift+T opens nothing");
        assert.equal(ZT._tabs.length, n);
    };
    const open = async (p) => {
        const had = new Set(ZT._tabs.map((t) => t.id));
        await Z.Reader.open(p.id, null, { openInBackground: true, allowDuplicate: true });
        return wvT.waitFor(() => ZT._tabs.find((t) => !had.has(t.id) && t.data && t.data.itemID === p.id), 10000);
    };
    const group = async (...ps) => {
        const g = wv._tabGroupCreate("WV once", wv._wvTabGroupNextColor());
        for (const p of ps) { const t = await open(p); wv._wvTabGroupAddTab(win, t.id, g.id); }
        wv._wvTabGroupApplyEverywhere();
        return g;
    };

    before(async () => {
        wv = wvT.plugin(); win = Zotero.getMainWindow(); ZT = win.Zotero_Tabs; first = ZT.selectedID;
        for (const n of "ABC") pdfs.push(await wvT.createTestPDFItem("wv-once-" + n));
    });
    beforeEach(() => { forget(); before0 = new Set(ZT._tabs.map((t) => t.id)); });
    afterEach(async () => {
        delete wv._wvClosedPush;
        // In one call: one by one, each close shows the next tab, whose item pane then stays (test/group-close-panes.spec.js).
        const came = ZT._tabs.filter((x) => !before0.has(x.id)).map((t) => t.id);
        if (came.length) ZT.close(came);
        for (const g of wv._tabGroupsGet().filter((x) => x.name === "WV once")) wv._tabGroupDelete(g.id);
        await wvT.waitFor(() => !mine().length, 5000);
        forget();
    });
    after(async () => { try { ZT.select(first); } catch (e) {} await wvT.erase(...pdfs); });

    for (const [name, how] of [["Close", "_wvTabGroupCloseTabs"], ["Save and Close", "_wvTabGroupSaveAndClose"]]) {
        it(name + ": the group comes back, and its tabs not a second time", async () => {
            const g = await group(pdfs[0], pdfs[1]);
            wv[how](win, g.id);
            await comes("", "closed");
            assert.equal(zoteroHas(), 0, "none of its tabs on Zotero's list");
            press();
            await comes("A* B*", "the group");
            await nothingMore();
        });

        it(name + ": a record that fails leaves every tab on Zotero's list", async () => {
            const g = await group(pdfs[0], pdfs[1]);
            wv._wvClosedPush = () => { throw new Error("test: no record"); };
            wv[how](win, g.id);
            await comes("", "closed");
            press();
            await wvT.waitFor(() => mine().length === 1, 10000);
            press();
            await wvT.waitFor(() => mine().length === 2, 10000);
            assert.equal(show().replace(/\*/g, ""), "A B");
        });

        it(name + ": a tab closed before the group and one closed after it are still brought back", async () => {
            const b = await open(pdfs[1]), c = await open(pdfs[2]), g = await group(pdfs[0]);
            ZT.close(b.id);
            wv[how](win, g.id);
            ZT.close(c.id);
            await comes("", "closed");
            press();
            await comes("C", "the tab closed after it, the last closed");
            press();
            await comes("A* C", "the group");
            press();
            await comes("A* B C", "the tab closed before it");
            await nothingMore();
        });
    }

    // ChatGPT review 07-02A 7, 2026-12-31: the tab of the other group was put out of it, without colour nor chip.
    it("a saved group reopened while its document is open in another group: that tab stays in its own", async () => {
        const g = await group(pdfs[0]);
        wv._wvTabGroupSaveAndClose(win, g.id);
        await comes("", "closed");
        const other = await group(pdfs[0]);
        const t = mine()[0];
        await wv._wvTabGroupReopen(win, g.id);
        await comes("A* A*", "both");
        await wvT.waitFor(() => win.document.getElementById("wv-tgchip-" + g.id), 5000);
        assert.notOk(t._wvGroupExcluded, "not kept out");
        assert.equal(wv._wvTabGroupStamp(t), other.id);
        assert.equal(wv._wvTabGroupOpenCount(other.id), 1, "the other group has its tab");
        assert.equal(wv._wvTabGroupOpenCount(g.id), 1, "the reopened one has its own");
        assert.isOk(win.document.getElementById("wv-tgchip-" + other.id), "the other group's chip");
    });

    it("a second copy of a document in the group stays on Zotero's list", async () => {
        const g = await group(pdfs[0], pdfs[0]);
        assert.equal(show(), "A* A*");
        wv._wvTabGroupCloseTabs(win, g.id);
        await comes("", "closed");
        press();
        await comes("A*", "the group holds a document once");
        press();
        await wvT.waitFor(() => mine().length === 2, 10000);
        await nothingMore();
    });

    // ChatGPT review 07-02A 5, 2026-12-31: the saved list held a document once, and the second tab was gone.
    it("Save and Close with two tabs of one document: both come back, and nothing a second time", async () => {
        const g = await group(pdfs[0], pdfs[0], pdfs[1]);
        wv._wvTabGroupSaveAndClose(win, g.id);
        await comes("", "closed");
        assert.lengthOf(wv._tabGroupsGet().find((x) => x.id === g.id).members, 3, "one entry a tab");
        assert.equal(zoteroHas(), 0, "none of its tabs on Zotero's list");
        press();
        await comes("A* A* B*", "the group, both tabs of the document in it");
        assert.equal(wv._wvTabGroupOpenCount(g.id), 3, "all three counted in it");
        await nothingMore();
    });

    it("Save and Close with two tabs of one document, the group deleted since: Ctrl+Shift+T brings both", async () => {
        const g = await group(pdfs[0], pdfs[0]);
        wv._wvTabGroupSaveAndClose(win, g.id);
        await comes("", "closed");
        wv._tabGroupDelete(g.id);
        press();
        await comes("A* A*", "the group made again, both tabs in it");
    });

    /** A reader window of Zotero 10 on `pdfs[2]`, closed after `fn`. */
    const inReaderWindow = async (fn) => {
        const w = await wv._wvOpenItemsInNewReaderWindow([{ itemID: pdfs[2].id, isNote: false }]);
        assert.isOk(w && await wvT.waitFor(() => w._wvWT && w._wvWT.tabs.length === 1, 20000, 100), "fixture: a reader window");
        try { await fn(w, (id) => w._wvWT.tabs.filter((t) => wv._wvTabGroupStamp(t) === id)); }
        finally { if (!w.closed) w.close(); }
    };

    it("a reader window closed with a group of two tabs of one document: the saved group holds both (Zotero 10)", async function () {
        if (wvT.nativeWindows()) this.skip();   // version: Zotero 11 has no reader windows
        await inReaderWindow(async (w, inIt) => {
            const g = wv._tabGroupCreate("WV once", wv._wvTabGroupNextColor());
            for (let n = 0; n < 2; n++) {
                const id = await wv._wvWTMountTab(w, pdfs[0].id, { allowDuplicate: true, select: false, await: true });
                w._wvWT.tabs.find((t) => String(t.id) === String(id)).wvGroupId = g.id;
            }
            assert.lengthOf(inIt(g.id), 2, "fixture: two tabs in the group");
            wv._wvTabGroupParkClosingWindowGroups(w);
            const kept = wv._tabGroupsGet().find((x) => x.id === g.id);
            assert.isTrue(kept.saved, "saved");
            assert.lengthOf(kept.members, 2, "one entry a tab");
        });
    });

    // ChatGPT review 07-02A 4, 2026-12-31: the second was closed with the first, and not opened again.
    it("a group with two tabs of one document moved to a reader window and back: both go with it (Zotero 10)", async function () {
        if (wvT.nativeWindows()) this.skip();   // version: Zotero 11 moves the tabs themselves
        await inReaderWindow(async (w, inIt) => {
            const g = await group(pdfs[0], pdfs[1], pdfs[0]);
            await wv._wvTabGroupMigrateGroup(win, w, g.id, 1e6);
            assert.isOk(await wvT.waitFor(() => inIt(g.id).length === 3, 15000, 100), "three tabs there: " + inIt(g.id).length);
            assert.deepEqual(inIt(g.id).map((t) => "ABC"[pdfs.findIndex((p) => p.id === t.itemID)]), ["A", "B", "A"], "in their order");
            assert.equal(show(), "", "none left behind");
            await wv._wvTabGroupMigrateGroup(w, win, g.id, 1e6);
            await comes("A* A* B*", "back, all three");
        });
    });

    // Review of 2026-12-31: Ctrl+Shift+T brought the closed window back with the group's tabs a second time.
    it("a reader window's group opened in a new window: the closed window comes back without it (Zotero 10)", async function () {
        if (wvT.nativeWindows()) this.skip();   // version: Zotero 11 has no reader windows
        await inReaderWindow(async (w) => {
            const g = wv._tabGroupCreate("WV once", wv._wvTabGroupNextColor());
            const id = await wv._wvWTMountTab(w, pdfs[0].id, { allowDuplicate: true, select: false, await: true });
            w._wvWT.tabs.find((t) => String(t.id) === String(id)).wvGroupId = g.id;
            wv._tabGroupAddKey(g.id, { libraryID: pdfs[0].libraryID, itemKey: pdfs[0].key });
            const entry = () => (wv._wvClosedStack || []).filter((e) => e.kind === "readerWindow").pop();
            const was = entry();
            w.close();
            assert.isOk(await wvT.waitFor(() => (entry() !== was && entry()) || null, 8000), "fixture: the closed window is on the list");
            assert.sameMembers(entry().tabs.map((t) => t.itemID), [pdfs[2].id, pdfs[0].id], "fixture: with the group's tab");
            assert.isTrue(wv._tabGroupsGet().find((x) => x.id === g.id).saved, "fixture: the group is parked");
            await wv._wvTabGroupMoveToNewWindow(win, g.id);
            assert.isOk(await wvT.waitFor(() => wv._wvTabGroupOpenCount(g.id) === 1 || null, 15000, 100), "the group is open in a new window");
            const home = wv._wvTabGroupHomeWin(g.id);
            try { assert.deepEqual(entry().tabs.map((t) => t.itemID), [pdfs[2].id], "the other tab alone is still to come back"); }
            finally { if (home && home !== win) home.close(); }
        });
    });

    it("a library tab in the group stays on Zotero's list (Zotero 11)", async function () {
        if (!wvT.nativeWindows() || typeof win.ZoteroPane.newLibraryTab !== "function") this.skip();
        const g = await group(pdfs[0]), had = new Set(ZT._tabs.map((t) => t.id));
        await win.ZoteroPane.newLibraryTab();
        const lib = await wvT.waitFor(() => ZT._tabs.find((t) => !had.has(t.id)), 10000);
        wv._wvTabGroupAddTab(win, lib.id, g.id);
        assert.equal(wv._wvTabGroupStamp(lib), g.id, "in the group");
        const n = ZT._tabs.length;
        wv._wvTabGroupCloseTabs(win, g.id);
        await wvT.waitFor(() => ZT._tabs.length === n - 2, 5000);
        assert.equal(zoteroHas(), 1, "the library tab");
        press();
        await comes("A*", "the group");
        press();
        await wvT.waitFor(() => ZT._tabs.length === n, 10000);
        assert.equal(show(), "A*", "the library tab came, no second copy");
        await nothingMore();
    });
});
