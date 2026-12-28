/* global describe, it, before, after, assert, Zotero, wvT */

// A main window with a split of two pinned tabs, closed on purpose while another stays open and brought back from Recently
// Closed: its split is there, and the two pins go back to their places when it is ended. At once, and after the 20 s when
// the split leaves the record of the next start (split-window-closed.spec.js).
// A pin outside the split: Zotero 11 keeps it with the window. On Zotero 10 the pins are Weavero's own and go with the last
// tab of their paper (tabs.ts _applyPinnedTabs, "a closed pinned tab is forgotten"), a closed window's too.
describe("Weavero — a closed window comes back with its split", function () {
    this.timeout(240000);
    const PREF = "weavero.tabSplits";
    /** @type {any} */
    let wv;
    /** @type {any[]} */
    let mains;
    /** @type {any} */
    let had;
    /** @type {any[]} */
    let savedEntries = [];
    /** @type {any[]} */
    const docs = [];

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvRcReopen", "_wvRcShown", "_wvTabSplitCreate", "_wvTabSplitSeparate", "_wvTabSplits", "_applyPinnedTabs"]) wvT.method(m);
        await wvT.settleSecondaryWindows();
        mains = Zotero.getMainWindows();
        had = Zotero.Prefs.get(PREF);
        await wv._wvRcLoad();
        savedEntries = wv._wvRcDoc.entries.slice();
        for (const k of ["a", "b", "c", "d"]) docs.push(await wvT.createTestPDFItem("wv-swr-" + k));
    });
    after(async function () {
        await wvT.closeMainWindowsBut(mains);
        await wvT.closedMainWindowsGone();
        wv._wvTSplitPending = [];
        if (had === undefined) Zotero.Prefs.clear(PREF); else Zotero.Prefs.set(PREF, had);
        wv._wvRcDoc.entries = savedEntries;
        await wv._wvRcPersist();
        await wvT.erase(...docs);
    });

    const tabOf = (w, it) => w.Zotero_Tabs._tabs.find((t) => t.data && t.data.itemID === it.id);
    const letter = (id) => { const i = docs.findIndex((d) => d.id === id); return i < 0 ? "" : "abcd"[i]; };
    const pinned = (w) => w.Zotero_Tabs._tabs.filter((t) => wv._wvTabIsPinned(w, t)).map((t) => letter(t.data && t.data.itemID)).join("");
    const split = (w) => wv._wvTabSplits(w).filter((s) => s.right).map((s) => [s.left, s.right].map((id) => letter(((w.Zotero_Tabs._tabs.find((t) => t.id === id) || {}).data || {}).itemID)).join("+")).join();

    /** `pins`, and with them the pin outside the split (c) where Zotero keeps it. */
    const withC = (pins) => pins + (wvT.nativeWindows() ? "c" : "");

    /** A second window with a, b, c pinned, a split of a and b, and d; closed. Its Recently Closed entry. */
    async function closedOne(its) {
        wv._wvTSplitPending = [];
        wv._wvRcDoc.entries = [];
        const w = await wvT.openMainWindow();
        assert.isOk(w, "fixture: a second window");
        for (const it of its) w.Zotero_Tabs.add({ type: "reader-unloaded", title: it.getField("title"), data: { itemID: it.id }, select: false });
        for (const it of its.slice(0, 3)) {
            wv._wvSetTabPinned(w, tabOf(w, it), true);
            wv._applyPinnedTabs(w);   // Zotero 10: Weavero's own pins, as after its menu
            assert.isOk(await wvT.waitFor(() => wv._wvTabIsPinned(w, tabOf(w, it)), 5000), "fixture: pinned");
        }
        assert.isOk(wv._wvTabSplitCreate(w, tabOf(w, its[0]).id, tabOf(w, its[1]).id, { select: "left" }), "fixture: the split");
        const made = () => wv._wvTabSplits(w).length === 1 && !its.slice(0, 2).some((it) => wv._wvTabIsPinned(w, tabOf(w, it))) && wv._wvTabIsPinned(w, tabOf(w, its[2]));
        assert.isOk(await wvT.waitFor(made, 10000), "fixture: split, one pin left: " + pinned(w));
        w.close();   // as the user does: the helper's own close puts a window away, which Zotero 10 does not list
        await wvT.closedMainWindowsGone();
        const e = await wvT.waitFor(() => wv._wvRcShown(true)[0], 5000);
        assert.isOk(e, "fixture: listed in Recently Closed");
        return e;
    }
    /** Entry `e` reopened: its window, `its` all back. */
    async function reopened(e, its, byZotero) {
        if (byZotero) await mains[0].Zotero_Tabs.undoClose();
        else assert.isTrue(await wv._wvRcReopen(e.id, mains[0]), "reopened");
        const back = await wvT.waitFor(() => Zotero.getMainWindows().find((x) => !mains.includes(x) && x.Zotero_Tabs && its.every((d) => tabOf(x, d))), 30000);
        const all = (w) => ((w.Zotero_Tabs && w.Zotero_Tabs._tabs) || []).map((t) => (letter(t.data && t.data.itemID) || "-") + ":" + t.type).join(" ");
        assert.isOk(back, "its documents are back; listed: " + JSON.stringify(e.tabs.map((t) => letter(t.itemID))) + ", windows: " + JSON.stringify(Zotero.getMainWindows().map(all)));
        return back;
    }
    afterEach(async function () {
        await wvT.closeMainWindowsBut(mains);
        await wvT.closedMainWindowsGone();
    });

    for (const [when, ms] of /** @type {Array<[string, number]>} */ ([["at once", 0], ["after more than 20 s", 23000]])) {
        it("reopened " + when, async function () {
            const e = await closedOne(docs);
            if (ms) await wvT.sleep(ms);   // fixed-wait: the plugin's own 20 s
            const back = await reopened(e, docs);
            await wvT.waitFor(() => split(back) === "a+b", 15000);
            const got = [split(back), pinned(back)];
            const s = wv._wvTabSplits(back)[0];
            if (s) wv._wvTabSplitSeparate(back, s.id);
            await wvT.waitFor(() => pinned(back) === withC("ab"), 5000);
            assert.deepEqual([...got, pinned(back)], ["a+b", withC(""), withC("ab")], "[the split, the pins beside it, the pins once it is ended]");
        });
    }

    // Zotero's own reopen hands over the state alone: the entry, and its splits, are found by that very object.
    if (wvT.nativeWindows()) it("Zotero 11: reopened by Zotero's Reopen Closed Window", async function () {
        const e = await closedOne(docs);
        assert.strictEqual(/** @type {any} */ (Zotero).Session.getLastClosed().window, e.zState, "one object in both lists");
        const back = await reopened(e, docs, true);
        await wvT.waitFor(() => split(back) === "a+b", 15000);
        assert.deepEqual([split(back), pinned(back)], ["a+b", withC("")], "[the split, the pins beside it]");
        assert.lengthOf(wv._wvRcDoc.entries, 0, "off our list");
    });

    it("a document of the split deleted meanwhile: the window opens with the others, and the side left has its pin back", async function () {
        const gone = await wvT.createTestPDFItem("wv-swr-gone");
        const its = [docs[0], gone, docs[2]];
        const e = await closedOne(its);
        await wvT.erase(gone);
        const back = await reopened(e, [docs[0], docs[2]]);
        await wvT.sleep(3000);   // fixed-wait: a wrong split would be made by then (the first look is at 1.5 s)
        assert.strictEqual(split(back), "", "no split of one document");
        wv._wvTSplitPendingUntil = 0;   // the 90 s of its wait are over
        wv._wvTabSplitPending();
        await wvT.waitFor(() => pinned(back) === withC("a"), 5000);
        assert.strictEqual(pinned(back), withC("a"), "the pin of the side left, beside the other");
    });

    it("an entry of an older version, without the splits: the window opens as before", async function () {
        const e = await closedOne(docs);
        delete e.splits;
        const back = await reopened(e, docs);
        await wvT.sleep(3000);   // fixed-wait: a split would be made by then (the first look is at 1.5 s)
        assert.deepEqual([split(back), pinned(back)], ["", withC("")], "[no split, the pin outside it]");
        assert.deepEqual(wv._wvTabSplitPending(), [], "nothing waits for it");
    });
});
