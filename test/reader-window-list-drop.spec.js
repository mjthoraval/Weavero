/* global describe, it, before, after, assert, Zotero */

// List All Tabs of a Zotero 10 reader window: a tab dropped at another place of its own window's list. The place is
// counted in the list as it stands, the dragged tab in it. Dropped after the last tab it came one before it (review of
// 2026-12-31).

describe("Weavero — a tab dropped in a reader window's list of tabs (Zotero 10)", function () {
    this.timeout(wvT.budget(60000));
    let wv, w = null;
    const pdfs = [];

    before(async function () {
        if (wvT.nativeWindows()) return;
        wv = wvT.plugin();
        for (const n of ["a", "b", "c"]) pdfs.push(await wvT.createTestPDFItem("wv-list-drop-" + n));
        w = await wv._wvOpenItemsInNewReaderWindow(pdfs.map((p) => ({ itemID: p.id, isNote: false })));
        assert.isOk(w && await wvT.waitFor(() => (w._wvWT && w._wvWT.tabs.length === 3) || null, 20000, 100), "fixture: a reader window with three tabs");
    });
    after(async () => {
        if (w && !w.closed) { w.close(); await wvT.waitFor(() => w.closed || null, 8000); }
        wvT.purgeDeadReaders();
        await wvT.erase(...pdfs);
    });

    const shown = () => w._wvWT.tabs.map((t) => "ABC"[pdfs.findIndex((p) => p.id === t.itemID)]).join("");
    const drop = (name, index) => {
        const t = w._wvWT.tabs.find((x) => x.itemID === pdfs["ABC".indexOf(name)].id);
        return wv._wvMoveTabToTarget(w, t.id, { win: w, isReader: true, groupId: null, index });
    };

    it("after the last tab, before it, and back to the front", async function () {
        if (wvT.nativeWindows()) this.skip();   // version: Zotero 11 has no reader windows
        assert.strictEqual(shown(), "ABC", "fixture");
        await drop("A", 3);
        assert.strictEqual(shown(), "BCA", "after the last");
        await drop("B", 2);
        assert.strictEqual(shown(), "CBA", "between the two others");
        await drop("A", 0);
        assert.strictEqual(shown(), "ACB", "first");
        await drop("B", 3);
        assert.strictEqual(shown(), "ACB", "the last one, dropped after itself, stays");
    });
});
