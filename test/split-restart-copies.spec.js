/* global describe, it, before, afterEach, after, assert, Zotero */

// A split and a locked tab after a restart, in a window with several tabs that show the same: copies of a document, or
// (Zotero 11) several library tabs. Their records named each tab by what it shows only, and the first such tab was taken
// (review of 2026-12-31). Each case leaves what a restart leaves: the tabs back, nothing in memory, the record read.

describe("Weavero — a split or a locked tab after a restart, among tabs that show the same", function () {
    this.timeout(wvT.budget(60000));
    const PREF = "weavero.tabSplits";
    let wv, win, ZT, pdf, other, had, pref0;
    /** @type {string[]} */ let opened = [];

    const recs = () => JSON.parse(String(Zotero.Prefs.get(PREF) || "[]"));
    const places = () => ZT._tabs.map(t => t.id);
    const add = (item) => { const id = ZT.add({ type: "reader-unloaded", title: "wv-copy", data: { itemID: item.id }, select: false }).id; opened.push(id); return id; };
    /** One more library tab of Zotero 11, at the end of its strip's library tabs or wherever Zotero puts it. */
    async function addLibrary() {
        const before = new Set(places());
        ZT.addLibraryTab({ select: false });
        const id = await wvT.waitFor(() => places().find(x => !before.has(x)) || null, 5000, 20);
        assert.isOk(id, "fixture: one more library tab");
        opened.push(id);
        return id;
    }
    const libraries = () => ZT._tabs.filter(t => String(t.type).startsWith("library")).map(t => t.id);
    const pair = () => { const s = (win._wvTSplits || []).find(x => !x.dock && x.right); return s ? [s.left, s.right] : null; };
    function clear() {
        try { wv._wvTabDockEnd(win); } catch (e) {}
        for (const s of (win._wvTSplits || []).slice()) { try { wv._wvTabSplitSeparate(win, s.id); } catch (e) {} }
        wv._wvTSplitPending = [];
    }
    /** The record as it is now (or as `edit` leaves it), the memory gone, the record read again. */
    async function restart(edit) {
        wv._wvTabSplitPersist();
        const all = recs();
        assert.lengthOf(all, 1, "fixture: one record: " + JSON.stringify(all));
        if (edit) edit(all[0]);
        delete win._wvTDock;
        win._wvTSplits = [];
        wv._wvTabSplitSync(win);
        assert.isNull(pair(), "fixture: no split left");
        assert.isNotOk(wv._wvTabDockLib(win), "fixture: no lock left");
        Zotero.Prefs.set(PREF, JSON.stringify(all));
        wv._wvTSplitPending = null;
        wv._wvTabSplitRestore(win);
        return all[0];
    }

    before(async function () {
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        win = Zotero.getMainWindow();
        ZT = win && win.Zotero_Tabs;
        if (!wv || !ZT || !wv._wvTabSplitOn()) wvT.absent("!wv || !ZT || the split view is off");
        pref0 = Zotero.Prefs.get(PREF);
        had = ZT.selectedID;
        pdf = await wvT.createTestPDFItem("wv-copies");
        other = await wvT.createTestPDFItem("wv-copies-other");
        clear();
    });
    afterEach(() => {
        clear();
        if (!ZT) return;
        if (places().includes(had)) ZT.select(had);
        for (const id of opened) { if (places().includes(id)) { try { ZT.close(id); } catch (e) {} } }
        opened = [];
    });
    after(async () => {
        if (!ZT) return;
        Zotero.Prefs.set(PREF, pref0 || "[]");
        await wvT.erase(pdf, other);
    });

    it("the second copy of a document is the locked one: it is again", async () => {
        const [a, b] = [add(pdf), add(pdf)];
        assert.isTrue(wv._wvTabDockSet(win, b, { side: "left" }), "fixture: locked");
        await restart();
        assert.strictEqual(wv._wvTabDockLib(win), b, "the second copy, not the first (" + a + ")");
    });

    it("three copies of a document, the second and third side by side: they are again", async () => {
        const ids = [add(pdf), add(pdf), add(pdf)];
        assert.isOk(wv._wvTabSplitCreate(win, ids[1], ids[2], { select: "none" }), "fixture: the split");
        await restart();
        assert.deepEqual(pair(), [ids[1], ids[2]]);
    });

    it("the second copy moved before the first, no tab opened or closed since: the record follows", async () => {
        const [a, b] = [add(pdf), add(pdf)];
        assert.isTrue(wv._wvTabDockSet(win, b, { side: "left" }), "fixture: locked");
        ZT.move(b, places().indexOf(a));
        assert.isBelow(places().indexOf(b), places().indexOf(a), "fixture: moved");
        assert.isOk(await wvT.waitFor(() => { const r = recs()[0]; return (r && r.k === 0) || null; }, 6000), "recorded at its new place: " + JSON.stringify(recs()));
        await restart();
        assert.strictEqual(wv._wvTabDockLib(win), b);
    });

    it("a record of an older version, with no place: the first copies are taken, as before", async () => {
        const ids = [add(pdf), add(pdf), add(other)];
        assert.isTrue(wv._wvTabDockSet(win, ids[1], { side: "left" }), "fixture: locked");
        await restart(r => { delete r.k; delete r.ck; });
        assert.strictEqual(wv._wvTabDockLib(win), ids[0], "a locked tab");
        clear();
        const three = [add(pdf), add(pdf)];
        assert.isOk(wv._wvTabSplitCreate(win, three[0], three[1], { select: "none" }), "fixture: the split");
        await restart(r => { delete r.lk; delete r.rk; });
        assert.deepEqual(pair(), [ids[0], ids[1]], "a split");
    });

    it("a recorded copy closed since: the split comes back on those that are there", async () => {
        const ids = [add(pdf), add(pdf), add(other)];
        assert.isOk(wv._wvTabSplitCreate(win, ids[1], ids[2], { select: "none" }), "fixture: the split");
        await restart(r => { r.lk = 7; });
        assert.deepEqual(pair(), [ids[1], ids[2]]);
    });

    it("three library tabs, the second and third side by side: they are again", async function () {
        if (!wvT.nativeWindows()) this.skip();   // version: Zotero 10 has one library tab
        await addLibrary(); await addLibrary();
        const [, second, third] = libraries().slice(-3);
        assert.isOk(wv._wvTabSplitCreate(win, second, third, { select: "none" }), "fixture: the split");
        assert.strictEqual(libraries().indexOf(second), libraries().length - 2, "fixture: the last two");
        await restart();
        assert.deepEqual(pair(), [second, third]);
    });

    it("the second library tab was beside the locked document: it is again", async function () {
        if (!wvT.nativeWindows()) this.skip();   // version: Zotero 10 has one library tab
        const lib = await addLibrary(), doc = add(pdf);
        assert.isAbove(libraries().indexOf(lib), 0, "fixture: not the first library tab");
        ZT.select(lib);
        assert.isTrue(wv._wvTabDockSet(win, doc, { side: "left" }), "fixture: locked");
        const beside = () => { const d = win._wvTDock; return d && d.last; };
        assert.isOk(await wvT.waitFor(() => beside() === lib || null, 5000), "fixture: the second library tab beside it");
        ZT.select(doc);
        await wvT.sleep(500);   // fixed-wait: the select's own drawing, before the memory is taken away
        assert.strictEqual(beside(), lib, "fixture: still beside it, the document selected");
        await restart();
        wv._wvTabSplitSync(win);
        assert.isOk(await wvT.waitFor(() => beside() || null, 5000), "a tab is beside it");
        assert.strictEqual(beside(), lib);
    });
});
