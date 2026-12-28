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
