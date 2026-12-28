/* global describe, it, before, after, assert, Zotero, wvT */
// A window with a split of a pinned tab, closed for good while another window stays open: its record stayed in the pref when no
// other window had a split, and at the next start the pin it kept went to the same paper's tab in another window (the review of
// dev.349, G23). The record goes 20 s after the close: a quit closes its windows one by one, and those are to come back.
describe("Weavero — a window closed for good takes its split's record with it", function () {
    this.timeout(180000);
    const PREF = "weavero.tabSplits";
    let wv, win, mains, had, a, b, other = null, mine = null;
    const recs = () => JSON.parse(String(Zotero.Prefs.get(PREF) || "[]")).filter(r => !r.dock);
    const add = (w, it) => { w.Zotero_Tabs.add({ type: "reader-unloaded", title: it.getField("title"), data: { itemID: it.id }, select: false }); return w.Zotero_Tabs._tabs.find(t => t.data && t.data.itemID === it.id); };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvTabSplitPersist", "_wvTabSplitPending", "_wvTabSplitCreate"]) wvT.method(m);
        await wvT.settleSecondaryWindows();
        win = Zotero.getMainWindow();
        mains = Zotero.getMainWindows();
        had = Zotero.Prefs.get(PREF);
        a = await wvT.createTestPDFItem("wv-swc-a");
        b = await wvT.createTestPDFItem("wv-swc-b");
    });
    after(async function () {
        await wvT.closeMainWindowsBut(mains);
        await wvT.closedMainWindowsGone();
        if (mine) { if (wv._wvTabIsPinned(win, mine)) wv._wvSetTabPinned(win, mine, false); win.Zotero_Tabs.close(mine.id); }
        wv._wvTSplitPending = [];
        if (had === undefined) Zotero.Prefs.clear(PREF); else Zotero.Prefs.set(PREF, had);
        await wvT.erase(a, b);
    });

    it("the other window's tab of the same paper is not pinned at the next start", async function () {
        wv._wvTSplitPending = [];
        mine = add(win, a);
        other = await wvT.openMainWindow();
        const ta = add(other, a), tb = add(other, b);
        wv._wvSetTabPinned(other, ta, true);
        assert.isOk(await wvT.waitFor(() => wv._wvTabIsPinned(other, ta), 5000), "fixture: pinned there");
        // Zotero 10 keeps a pin by paper: this window's tab of the paper takes it too, at its next redraw. Only the record is
        // asked for there.
        if (wvT.nativeWindows()) assert.isFalse(!!wv._wvTabIsPinned(win, mine), "fixture: not here");
        assert.isOk(wv._wvTabSplitCreate(other, ta.id, tb.id, { select: "left" }), "fixture: the split");
        assert.isOk(await wvT.waitFor(() => { wv._wvTabSplitPersist(); return recs().some(r => r.pin); }, 10000), "fixture: its record keeps the pin");
        await wvT.closeMainWindowsBut(mains);
        await wvT.closedMainWindowsGone();
        // Zotero 10 closes a window's tabs with it: its splits end there and then.
        if (wvT.nativeWindows()) assert.lengthOf(recs(), 1, "kept at first: a quit closes its windows one by one");
        const left = await wvT.waitFor(() => !recs().length, 30000, 500);
        // The next start: the pref read again, and the wait for the window over.
        wv._wvTSplitPending = null;
        wv._wvTabSplitPending();
        wv._wvTSplitPendingUntil = Date.now() - 1;
        wv._wvTabSplitPending();
        await wvT.sleep(500);   // fixed-wait: a pin that must not come
        if (wvT.nativeWindows()) assert.isFalse(!!wv._wvTabIsPinned(win, mine), "this window's tab stays unpinned");
        assert.isOk(left, "the record went with its window");
    });
});
