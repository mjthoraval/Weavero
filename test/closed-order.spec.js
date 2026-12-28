/* global describe, it, before, beforeEach, afterEach, after, assert, Zotero, wvT */
// Ctrl+Shift+T brings back what was closed last, whatever it was -- a tab, a tab group, a window -- as Firefox and
// Chrome do. Weavero's groups and reader windows are on its own list, tabs (and Zotero 11's windows) on Zotero's: until
// 1.4.0-dev.351 Weavero's list went first, so a group closed long before came back in place of the tab just closed.
describe("Weavero — Ctrl+Shift+T: the last closed comes back first", function () {
    this.timeout(120000);
    const Z = /** @type {any} */ (Zotero), pdfs = [], undo = [];
    let wv, win, ZT, first, before0;
    const mine = () => ZT._tabs.filter((t) => t.data && pdfs.some((p) => p.id === t.data.itemID));
    /** The test's tabs by letter, "*" in a group, sorted: "A* C". */
    const show = () => mine().map((t) => "ABCD"[pdfs.findIndex((p) => p.id === t.data.itemID)] + (wv._wvTabGroupStamp(t) ? "*" : "")).sort().join(" ");
    const forget = () => {
        wv._wvClosedStack = [];
        if (Array.isArray(ZT._history)) ZT._history.length = 0;
        else for (let i = 0; i < 200 && Z.Session.getLastClosed(); i++) Z.Session.takeLastClosed();
    };
    const press = (w) => (w || win).document.documentElement.dispatchEvent(new (w || win).KeyboardEvent("keydown",
        { key: "T", code: "KeyT", ctrlKey: !Z.isMac, metaKey: Z.isMac, shiftKey: true, bubbles: true, cancelable: true }));
    const comes = async (want, msg) => {
        press();
        await wvT.waitFor(() => show() === want, 8000).catch(() => {});
        assert.equal(show(), want, msg);
    };
    const open = async (p) => {
        const had = new Set(ZT._tabs.map((t) => t.id));
        await Z.Reader.open(p.id, null, { openInBackground: true, allowDuplicate: true });
        return wvT.waitFor(() => ZT._tabs.find((t) => !had.has(t.id) && t.data && t.data.itemID === p.id), 10000);
    };
    const newGroup = () => wv._tabGroupCreate("WV order", wv._wvTabGroupNextColor());
    const group = async (...ps) => {
        const g = newGroup();
        for (const p of ps) { const t = await open(p); wv._wvTabGroupAddTab(win, t.id, g.id); }
        wv._wvTabGroupApplyEverywhere();
        return g;
    };
    const swap = (o, k, f) => {
        const own = Object.prototype.hasOwnProperty.call(o, k), was = o[k];
        o[k] = f;
        undo.push(() => { if (own) o[k] = was; else delete o[k]; });
    };

    before(async () => {
        wv = wvT.plugin(); win = Zotero.getMainWindow(); ZT = win.Zotero_Tabs; first = ZT.selectedID;
        for (const n of "ABCD") pdfs.push(await wvT.createTestPDFItem("wv-order-" + n));
    });
    beforeEach(() => { forget(); before0 = new Set(ZT._tabs.map((t) => t.id)); });
    afterEach(async () => {
        while (undo.length) undo.pop()();
        // In one call: one by one, each close shows the next tab, whose item pane then stays (test/group-close-panes.spec.js).
        const came = ZT._tabs.filter((x) => !before0.has(x.id)).map((t) => t.id);
        if (came.length) ZT.close(came);
        for (const g of wv._tabGroupsGet().filter((x) => x.name === "WV order")) wv._tabGroupDelete(g.id);
        await wvT.waitFor(() => !mine().length, 5000);
        forget();
    });
    after(async () => { try { ZT.select(first); } catch (e) {} await wvT.erase(...pdfs); });

    for (const [name, how] of [["closed", "_wvTabGroupCloseTabs"], ["saved and closed", "_wvTabGroupSaveAndClose"]]) {
        it("a group " + name + ", then a tab: the tab, then the group", async () => {
            const c = await open(pdfs[2]), g = await group(pdfs[0]);
            wv[how](win, g.id);
            ZT.close(c.id);
            await comes("C", "the tab, closed last");
            await comes("A* C", "then the group");
        });
    }

    it("two groups with two tabs closed between them: each in its turn", async () => {
        const c = await open(pdfs[2]), d = await open(pdfs[3]), g1 = await group(pdfs[0]), g2 = await group(pdfs[1]);
        wv._wvTabGroupCloseTabs(win, g1.id);
        ZT.close(c.id);
        ZT.close(d.id);
        wv._wvTabGroupCloseTabs(win, g2.id);
        await comes("B*", "the second group");
        await comes("B* D", "the second tab");
        await comes("B* C D", "the first tab");
        await comes("A* B* C D", "the first group");
    });

    it("a tab closed, reopened and closed again after a group is the last closed", async () => {
        const c = await open(pdfs[2]), g = await group(pdfs[0]);
        ZT.close(c.id);
        wv._wvTabGroupCloseTabs(win, g.id);
        await comes("A*", "the group");
        await comes("A* C", "the tab");
        wv._wvTabGroupCloseTabs(win, wv._wvTabGroupStamp(mine().find((t) => t.data.itemID === pdfs[0].id)));
        ZT.close(mine().find((t) => t.data.itemID === pdfs[2].id).id);
        await comes("C", "the tab, closed last");
        await comes("A* C", "then the group");
    });

    it("a reader window on Weavero's list, then a tab: the tab, then the window", async () => {
        const c = await open(pdfs[2]), came = [], entry = { kind: "readerWindow", tabs: [{ itemID: pdfs[0].id }], groupIds: [], name: "" };
        swap(wv, "_wvClosedReopenEntry", (e) => { came.push(e); return Promise.resolve(true); });
        wv._wvClosedPush(entry);
        ZT.close(c.id);
        await comes("C", "the tab, closed last");
        assert.lengthOf(came, 0, "not the window yet");
        press();
        assert.deepEqual(came, [entry], "then the window");
    });

    it("a group, then a main window: the window, then the group (Zotero 11)", async function () {
        if (!wvT.nativeWindows()) this.skip();
        const g = await group(pdfs[0]), came = [], state = { type: "pane", tabs: [{ type: "reader-unloaded", title: "x", data: { itemID: pdfs[1].id } }] };
        swap(Z, "openMainWindow", (o) => { came.push(o && o.sessionState); });
        wv._wvTabGroupCloseTabs(win, g.id);
        Z.Session.addClosedWindow(state);
        press();
        await wvT.waitFor(() => came.length, 5000).catch(() => {});
        // By content: Zotero holds a copy of the state, not the object it was handed (recently-closed.ts).
        assert.equal(JSON.stringify(came[0]), JSON.stringify(state), "the window, closed last");
        assert.equal(show(), "");
        await comes("A*", "then the group");
        assert.lengthOf(came, 1);
    });

    describe("a reader window's own closed tabs (Zotero 10)", () => {
        let rw, had;
        const readerWins = () => Array.from(Services.wm.getEnumerator("zotero:reader")).filter((w) => !w.closed);
        const deck = () => rw._wvWT.tabs.map((t) => "ABCD"[pdfs.findIndex((p) => p.id === t.itemID)] + (wv._wvTabGroupStamp(t) ? "*" : "")).sort().join(" ");
        const deckComes = async (want, msg) => {
            press(rw);
            await wvT.waitFor(() => deck() === want, 8000).catch(() => {});
            assert.equal(deck(), want, msg);
        };
        const tabOf = (i) => rw._wvWT.tabs.find((t) => t.itemID === pdfs[i].id).id;
        beforeEach(async function () {
            if (wvT.nativeWindows()) this.skip();
            had = new Set(readerWins());
            rw = await wv._wvOpenItemsInNewReaderWindow(pdfs.map((p) => ({ itemID: p.id })));
            // The key too: a window gets it when its reader is drawn, after its tabs are there.
            assert.isOk(await wvT.waitFor(() => rw && rw._wvWT && rw._wvWT.tabs.length === 4 && rw._wvListen && rw._wvListen.reopenClosedKey, 30000), "the window, its tabs and its key");
            forget();
        });
        afterEach(async () => {
            if (!had) return;
            const came = readerWins().filter((w) => !had.has(w));
            for (const w of came) { w._wvNoClosedPush = true; w.close(); }
            await wvT.waitFor(() => came.every((w) => w.closed), 5000);
        });

        for (const [name, how] of [["closed", "_wvTabGroupCloseTabs"], ["saved and closed", "_wvTabGroupSaveAndClose"]]) {
            it("a group " + name + " there comes back once", async () => {
                const g = newGroup();
                for (const i of [0, 1]) wv._wvTabGroupAddDeckTab(rw, tabOf(i), g.id);
                wv[how](rw, g.id);
                await wvT.waitFor(() => deck() === "C D", 5000);
                await deckComes("A* B* C D", "the group");
                press(rw);
                await Zotero.Promise.delay(1500);   // fixed-wait: a tab that must not come has no event to wait for
                assert.equal(deck(), "A* B* C D", "once more: no tab a second time");
                assert.lengthOf(rw._wvWT.tabs, 4);
            });
        }

        for (const [name, how] of [["closed", "_wvTabGroupCloseTabs"], ["saved and closed", "_wvTabGroupSaveAndClose"]]) {
            it("a group that holds every tab there, " + name + ": it comes back once, in one window", async () => {
                /** Each window's tabs of the test, the windows without one left out. */
                const all = () => [show(), ...readerWins().filter((w) => w._wvWT).map((w) => { rw = w; return deck(); })].filter(Boolean);
                const g = newGroup(), w = rw;
                for (const i of [0, 1, 2, 3]) wv._wvTabGroupAddDeckTab(rw, tabOf(i), g.id);
                // `closed` is true before the window's unload has recorded it (seen on 10.0.11): pressed then, the key missed the fault.
                let gone = false;
                w.addEventListener("unload", () => { win.setTimeout(() => { gone = true; }, 0); });
                wv[how](rw, g.id);
                assert.isOk(await wvT.waitFor(() => gone && w.closed, 8000), "its last tab closes the window");
                assert.deepEqual(wv._wvClosedStack.map((e) => e.kind), ["group"], "remembered once");
                assert.deepEqual(all(), []);
                press();
                await wvT.waitFor(() => all().join() === "A* B* C* D*", 15000).catch(() => {});
                assert.deepEqual(all(), ["A* B* C* D*"], "the group, whole");
                press();
                await Zotero.Promise.delay(2500);   // fixed-wait: a tab or window that must not come has no event to wait for
                assert.deepEqual(all(), ["A* B* C* D*"], "once more: nothing a second time");
            });
        }

        it("the tab the window was opened on comes back, and where a note alone is left too", async () => {
            const note = new Zotero.Item("note");
            note.setNote("<p>wv-order note</p>");
            await note.saveTx();
            try {
                wv._wvWTCloseTab(rw, tabOf(0));
                await deckComes("A B C D", "with other documents there");
                assert.isOk(await wv._wvWTMountTab(rw, note.id, { select: true, await: true }), "fixture: the note's tab");
                for (const i of [1, 2, 3, 0]) wv._wvWTCloseTab(rw, tabOf(i));
                assert.lengthOf(rw._wvWT.tabs, 1, "fixture: the note alone");
                await wvT.waitFor(() => !Z.Reader._readers.some((r) => r._window === rw), 5000);
                press(rw);
                assert.isOk(await wvT.waitFor(() => rw._wvWT.tabs.some((t) => t.itemID === pdfs[0].id), 8000), "beside the note");
            }
            finally { await wvT.erase(note); }
        });

        it("a group, then a tab of the window: the tab, then the group", async () => {
            const g = newGroup();
            wv._wvTabGroupAddDeckTab(rw, tabOf(0), g.id);
            wv._wvTabGroupCloseTabs(rw, g.id);
            wv._wvWTCloseTab(rw, tabOf(2));
            await wvT.waitFor(() => deck() === "B D", 5000);
            await deckComes("B C D", "the tab, closed last");
            await deckComes("A* B C D", "then the group");
        });
    });
});
