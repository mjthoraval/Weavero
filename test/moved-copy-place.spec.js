/* global describe, it, before, after, assert, Zotero */

// Zotero 10: a tab dragged to another main window where its document is open already. The new tab goes to the place of the
// drop; the tab that was there keeps its place and its id (review of 2026-12-31: the first tab of the document was taken).

describe("Weavero — a document moved to a window that has it already (Zotero 10)", function () {
    this.timeout(wvT.budget(90000));
    let wv, win, w2, pdf, other, mains;

    before(async function () {
        if (wvT.nativeWindows()) return;
        wv = wvT.plugin();
        win = Zotero.getMainWindow();
        mains = Zotero.getMainWindows();
        pdf = await wvT.createTestPDFItem("wv-moved-copy");
        other = await wvT.createTestPDFItem("wv-moved-other");
        w2 = await wvT.openMainWindow();
        assert.isOk(w2, "fixture: a second main window");
    });
    after(async () => {
        if (!mains) return;
        for (const t of win.Zotero_Tabs._tabs.slice()) { if (t.data && t.data.itemID === pdf.id) win.Zotero_Tabs.close(t.id); }
        await wvT.closeMainWindowsBut(mains);
        await wvT.closedMainWindowsGone();
        wvT.purgeDeadReaders();
        await wvT.erase(pdf, other);
    });

    it("the new tab takes the place of the drop, the one that was there stays", async function () {
        if (wvT.nativeWindows()) this.skip();   // version: Zotero 11 moves the tab itself
        const add = (w, item) => w.Zotero_Tabs.add({ type: "reader-unloaded", title: "wv", data: { itemID: item.id }, select: false }).id;
        const there = add(w2, pdf), beside = add(w2, other), moved = add(win, pdf);
        const order = () => w2.Zotero_Tabs._tabs.slice(1).map((t) => t.id);
        assert.deepEqual(order(), [there, beside], "fixture");
        wv._wvClassicMoveTabBetweenMains(win, w2, { itemID: pdf.id, sourceTabId: moved, readerType: "pdf", tabType: "reader-unloaded" }, 2, 0);
        assert.isOk(await wvT.waitFor(() => (order().length === 3 && order()[1] === moved) || null, 15000), "the moved tab between the two: " + JSON.stringify([order(), { there, beside, moved }]));
        assert.deepEqual(order(), [there, moved, beside]);
    });
});
