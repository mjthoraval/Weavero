/* global describe, it, before, beforeEach, afterEach, after, assert, Zotero, wvT */
// A tab group lives in one window. One document of it moved alone to another window (scan of 31 Dec 2026, finding C3): Zotero 11
// moves a loaded reader with a copy of its tab's data (xpcom/reader.js moveToWindow), the group's mark in it. Weavero does not move
// it then, and nothing took the mark off: the group stood in both windows, and Save and Close Group closed the tab moved away too
// (lib/group-one-window.ts). Real readers, real windows; what was seen is in the log: "[wv-test] group in one window".
describe("Weavero — a document of a tab group moved alone leaves the group (Zotero 11)", function () {
    this.timeout(120000);
    const NAME = "WV one window";
    const pdfs = [];
    let wv, win, ZT, first, was, g;
    const tabOf = (w, p) => w.Zotero_Tabs._tabs.find((t) => t.data && t.data.itemID === p.id) || null;
    const chips = (w) => w.document.querySelectorAll("#wv-tgchip-" + g.id).length;
    const marked = (w) => pdfs.filter((p) => { const t = tabOf(w, p); return t && wv._wvTabGroupStamp(t) === g.id; }).length;

    before(async function () {
        if (!wvT.nativeWindows()) this.skip();
        wv = wvT.plugin(); win = Zotero.getMainWindow(); ZT = win.Zotero_Tabs; first = ZT.selectedID;
        for (const m of ["_wvTabGroupStamp", "_wvTabGroupAddTab", "_wvTabGroupSaveAndClose", "_wvTabGroupApplyEverywhere"]) wvT.method(m);
        for (const n of "ABC") pdfs.push(await wvT.createTestPDFItem("wv-one-window-" + n));
    });
    beforeEach(async () => {
        was = Zotero.getMainWindows();
        g = wv._tabGroupCreate(NAME, wv._wvTabGroupNextColor());
        for (const p of pdfs) {
            const r = await wvT.openReaderTab(p.id);
            assert.isOk(r && r._window === win && await wvT.waitFor(() => r.canMoveToWindow(), 15000), "fixture: loaded, in the first window");
            wv._wvTabGroupAddTab(win, r.tabID, g.id);
        }
        wv._wvTabGroupApplyEverywhere();
        assert.isOk(await wvT.waitFor(() => chips(win) === 1 && marked(win) === 3, 5000), "fixture: the group of three");
    });
    afterEach(async () => {
        if (!was) return;
        await wvT.closeMainWindowsBut(was);
        const ids = pdfs.map((p) => tabOf(win, p)).filter(Boolean).map((t) => t.id);
        if (ids.length) ZT.close(ids);
        for (const x of wv._tabGroupsGet().filter((y) => y.name === NAME)) wv._tabGroupDelete(x.id);
        await wvT.waitFor(() => !pdfs.some((p) => tabOf(win, p)), 8000);
    });
    after(async () => {
        if (!pdfs.length) return;
        try { ZT.select(first); } catch (e) {}
        await wvT.erase(...pdfs);
    });

    /** The first document in its new window, the groups drawn again there. */
    async function arrived(how) {
        const w = await wvT.waitFor(() => Zotero.getMainWindows().find((x) => x !== win && x.Zotero_Tabs && tabOf(x, pdfs[0])), 30000);
        assert.isOk(w, "fixture: moved");
        await wvT.sleep(1500);   // fixed-wait: that nothing more is drawn has no event
        const line = "[wv-test] group in one window | " + how + " | " + JSON.stringify({ first: { chips: chips(win), marked: marked(win) }, other: { chips: chips(w), marked: marked(w) } });
        Zotero.debug(line);
        try { if (typeof globalThis.debug === "function") globalThis.debug(line); } catch (e) {}
        return w;
    }
    const alone = (w) => {
        assert.deepEqual([chips(win), marked(win)], [1, 2], "the group is in the first window, with its two others");
        assert.deepEqual([chips(w), marked(w)], [0, 0], "and not in the other");
    };

    it("moved into a window that is open", async () => {
        const to = await wvT.openMainWindow();
        assert.isOk(to, "fixture: a second window");
        await ZT.moveToWindow(tabOf(win, pdfs[0]).id, to);
        alone(await arrived("into an open window"));
    });

    it("dragged out: its own window; Save and Close Group leaves it open", async () => {
        ZT._onTabTearOff(tabOf(win, pdfs[0]).id, win.screenX + 60, win.screenY + 60);
        const w = await arrived("dragged out");
        wv._wvTabGroupSaveAndClose(win, g.id);
        assert.isOk(await wvT.waitFor(() => !tabOf(win, pdfs[1]) && !tabOf(win, pdfs[2]), 8000), "the two of the group are closed");
        await wvT.sleep(500);   // fixed-wait: a tab that stays has no event
        assert.isTrue(!w.closed && !!tabOf(w, pdfs[0]), "the one moved away is still open");
    });

    // Several selected, Move Tab > the other window: one after the other (_wvMoveTabsInSequence).
    it("all of them selected and moved, a note among them: the group goes along", async () => {
        const note = /** @type {any} */ (new Zotero.Item("note"));
        note.libraryID = Zotero.Libraries.userLibraryID;
        note.setNote("<p>WV-TEST one window</p>");
        await note.saveTx({ skipSelect: true });
        try {
            await win.ZoteroPane.openNote(note.id, { openInWindow: false });
            const n = await wvT.waitFor(() => tabOf(win, note), 15000);
            assert.isOk(n, "fixture: the note's tab");
            wv._wvTabGroupAddTab(win, n.id, g.id);
            const to = await wvT.openMainWindow();
            assert.isOk(to, "fixture: a second window");
            wv._wvMoveTabsInSequence(win, [...pdfs, note].map((p) => tabOf(win, p).id), { win: to, isReader: false });
            assert.isOk(await wvT.waitFor(() => [...pdfs, note].every((p) => tabOf(to, p)), 30000), "fixture: all four moved");
            assert.isOk(await wvT.waitFor(() => !wv._wvReopeningGroups().has(g.id), 5000), "the group is held no longer");
            await wvT.sleep(500);   // fixed-wait: that nothing more is drawn has no event
            assert.deepEqual([chips(win), chips(to), marked(to), wv._wvTabGroupStamp(tabOf(to, note))], [0, 1, 3, g.id], "[drawn here, drawn there, the documents, the note]");
        }
        finally {
            for (const w of Zotero.getMainWindows()) { const t = tabOf(w, note); if (t) w.Zotero_Tabs.close(t.id); }
            await wvT.erase(note);
        }
    });

    it("two of the three selected and moved: both leave the group, which stays with the third", async () => {
        const to = await wvT.openMainWindow();
        assert.isOk(to, "fixture: a second window");
        wv._wvMoveTabsInSequence(win, pdfs.slice(0, 2).map((p) => tabOf(win, p).id), { win: to, isReader: false });
        assert.isOk(await wvT.waitFor(() => tabOf(to, pdfs[0]) && tabOf(to, pdfs[1]), 30000), "fixture: both moved");
        await wvT.sleep(1500);   // fixed-wait: that nothing more is drawn has no event
        assert.deepEqual([chips(win), marked(win), chips(to), marked(to)], [1, 1, 0, 0], "[drawn here, marked here, drawn there, marked there]");
    });

    it("the whole group moved: a group there, with all of them", async () => {
        const to = await wvT.openMainWindow();
        assert.isOk(to, "fixture: a second window");
        await wv._wvTabGroupMoveNative(win, to, g.id, null);
        assert.isOk(await wvT.waitFor(() => chips(to) === 1 && marked(to) === 3 && !chips(win), 8000), "all three, " + marked(to) + " there, " + marked(win) + " here");
    });
});
