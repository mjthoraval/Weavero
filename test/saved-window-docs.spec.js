/* global describe, it, before, after, afterEach, assert, Zotero, Services, wvT */

// A saved window named its documents by their number, which is one computer's own: with the file put back
// on another computer, or after a new data folder, another document was shown, and opened (independent
// review, 2026-12-26). Its library and key are stored beside the number now, and decide.

describe("Weavero — a saved window opens its own documents, or says they are not found", function () {
    this.timeout(60000);
    const ID = "swin-wv-docs";
    let wv, win, a, b, parent, child, spare, stubs = [];
    const entry = () => wv._wvSavedWindowsList().find(e => e.id === ID);
    const titleOf = it => it.getDisplayTitle();
    const key = it => ({ lib: "u", key: it.key });
    const wins = () => Zotero.getMainWindows().slice(spare).concat(/** @type {any} */ (Array.from(Services.wm.getEnumerator("zotero:reader"))));
    const docsIn = w => (w._wvWT ? w._wvWT.tabs.map(t => t.itemID) : w.Zotero_Tabs ? w.Zotero_Tabs._tabs.map(t => t.data && t.data.itemID) : []).filter(Boolean).sort();
    const stub = (o, k, f) => { const own = Object.prototype.hasOwnProperty.call(o, k), was = o[k]; o[k] = f; stubs.push(() => { if (own) o[k] = was; else delete o[k]; }); };

    function park(tabs, more) {
        wv._wvSavedWinDoc.windows.push(Object.assign({ id: ID, name: "WV-TEST docs", named: true, kind: "reader", tabs, count: tabs.length, geom: null, glyph: null,
            sessionId: wv._wvTabSessionGetActiveId(), savedAt: 1 }, more || {}));
    }
    const rows = () => {
        const sec = wv._wvSavedWindowsSections(wv._wvTabSessionGetActiveId()).find(s => s.savedId === ID);
        return sec ? sec.tabs : [];
    };

    before(async function () {
        wv = wvT.plugin();
        if (!wv || !wv._wvSavedWindowReopen) wvT.absent("_wvSavedWindowReopen");
        win = Zotero.getMainWindows()[0];
        spare = Zotero.getMainWindows().length;
        await wv._wvTabSessionInit();
        await wv._wvSavedWindowsInit();
        a = await wvT.createTestPDFItem("wv-saveddoc-a");
        b = await wvT.createTestPDFItem("wv-saveddoc-b");
        parent = await wvT.createItem("journalArticle", { title: "WV-TEST <i>drop</i> impact", date: "2021" });
        parent.setCreators([{ firstName: "Ada", lastName: "Wvtest", creatorType: "author" }]);
        await parent.saveTx();
        child = await wvT.createTestPDFItem("wv-saveddoc-child", { parentItemID: parent.id });
    });

    afterEach(async function () {
        this.timeout(30000);
        for (const f of stubs.splice(0)) f();
        for (const w of wins()) { try { w.close(); } catch (e) {} }
        await wvT.waitFor(() => wins().length === 0, 10000);
        wv._wvSavedWinDoc.windows = wv._wvSavedWindowsList().filter(e => e.id !== ID && !(e.tabs || []).some(t => t.data && [a.id, b.id].includes(t.data.itemID)));
        await wv._wvSavedWindowsPersist(true);
    });

    after(async function () {
        this.timeout(30000);
        for (const it of [a, b, parent]) { if (it) await wvT.erase(it); }
    });

    it("Save and Close Window writes the library and the key beside the number", async () => {
        const w = await wvT.openMainWindow();
        w.Zotero_Tabs.add({ type: "reader-unloaded", title: titleOf(a), data: { itemID: a.id }, select: false });
        await wv._wvSaveAndCloseWindow(w, false);
        const saved = wv._wvSavedWindowsList().find(e => (e.tabs || []).some(t => t.data && t.data.itemID === a.id));
        assert.isOk(saved, "fixture: saved");
        const t = saved.tabs.find(x => x.data && x.data.itemID === a.id);
        assert.deepEqual([t.lib, t.key], ["u", a.key]);
        assert.equal(t.data.itemID, a.id, "the number, for an older Weavero");
        const lib = saved.tabs.find(x => String(x.type).startsWith("library"));
        assert.isOk(lib);
        assert.notProperty(lib, "key");
    });

    it("the key decides, whatever the number: in the list, and at Reopen", async () => {
        park([{ itemID: b.id, isNote: false, title: "whatever", ...key(a) }]);
        assert.deepEqual(rows().map(r => r.item && r.item.id), [a.id]);
        await wv._wvSavedWindowReopen(ID);
        assert.lengthOf(wins(), 1);
        assert.deepEqual(docsIn(wins()[0]), [a.id]);
        assert.isUndefined(entry(), "no longer saved");
    });

    it("a key that is not here, or in a library that is not: not found, said, nothing opened, and it stays", async () => {
        park([{ itemID: b.id, isNote: false, title: "Elsewhere", lib: "u", key: "WVNOSUCH" }, { itemID: b.id, isNote: false, title: "In a group", lib: "g999999999", key: b.key }]);
        const r = rows();
        assert.lengthOf(r, 2, "both have a row");
        for (const [i, name] of [[0, "Elsewhere"], [1, "In a group"]]) {
            assert.notOk(r[i].item, "no document of its own");
            assert.include(r[i].title, name);
            assert.notEqual(r[i].title, name, "and it is said");
        }
        const said = [], opened = [];
        stub(Zotero, "alert", (_w, _t, m) => { said.push(String(m)); });
        stub(Zotero.Reader, "open", async id => { opened.push(id); });
        const doc = win.document, row = wv._wvTabsMenuTabRow(doc, r[0], { hidePopup() {} }, "wv-savedwin-tabrow");
        row.click();
        await wv._wvSavedWindowReopen(ID);
        assert.deepEqual(said, [wvT.lib().wvStr("weavero-savedwin-reopen-gone")]);
        assert.deepEqual(opened, []);
        assert.lengthOf(wins(), 0);
        assert.lengthOf(entry().tabs, 2);
        r[0].onClose();
        assert.deepEqual(entry().tabs.map(t => t.title), ["In a group"], "its ✕ takes it off");
    });

    it("saved before the keys: by its number only when the title agrees", async () => {
        park([{ itemID: a.id, isNote: false, title: titleOf(a) }, { itemID: b.id, isNote: false, title: "Another document altogether" }]);
        assert.deepEqual(rows().map(r => (r.item ? r.item.id : null)), [a.id, null]);
        await wv._wvSavedWindowReopen(ID);
        assert.lengthOf(wins(), 1);
        assert.deepEqual(docsIn(wins()[0]), [a.id]);
        assert.deepEqual(entry().tabs.map(t => t.title), ["Another document altogether"], "what is not found stays saved");
        assert.equal(entry().count, 1);
    });

    // Review b4read D1 (2026-12-27): a paper renamed since was "not found" on its own computer.
    const renamed = () => [{ itemID: a.id, isNote: false, title: titleOf(a) }, { itemID: child.id, isNote: false, title: titleOf(parent) }, { itemID: b.id, isNote: false, title: "Its title before" }];
    // The window saved 5 s from now, b saved again 10 s from now: no wait. `parent` and `child`, made after b, are the higher numbers.
    const changedAt = (ms) => Zotero.DB.queryAsync("UPDATE items SET clientDateModified = ? WHERE itemID = ?", [Zotero.Date.dateToSQL(new Date(ms), true), b.id]);
    it("saved before the keys, its document renamed since: it opens, with the others", async () => {
        const at = Date.now() + 5000;
        await changedAt(at + 5000);
        park(renamed(), { savedAt: at });
        await wv._wvSavedWindowReopen(ID);
        assert.lengthOf(wins(), 1);
        assert.isOk(await wvT.waitFor(() => docsIn(wins()[0]).length === 3, 20000), "all three");
        assert.deepEqual(docsIn(wins()[0]), [a.id, b.id, child.id].sort());
        assert.isUndefined(entry(), "no longer saved");
    });

    it("the same in List All Tabs: the row is the document's once it is checked", async () => {
        const at = Date.now() + 5000;
        await changedAt(at + 5000);
        park(renamed(), { savedAt: at });
        assert.isTrue(await wv._wvSavedKeyRest());
        assert.deepEqual(rows().map(r => r.item && r.item.id), [a.id, child.id, b.id]);
    });

    it("its document not saved here since: its title cannot have changed, the window is another computer's: not found", async () => {
        const at = Date.now() + 5000;
        await changedAt(at - 5000);
        park(renamed(), { savedAt: at });
        await wv._wvSavedKeyRest();
        assert.deepEqual(rows().map(r => (r.item ? r.item.id : null)), [a.id, child.id, null]);
    });

    it("a file put back from a backup can be another computer's: not found, however many agree; and a window is asked once", async () => {
        const at = Date.now() + 5000, ids = () => rows().map(r => (r.item ? r.item.id : null));
        await changedAt(at + 5000);
        park(renamed(), { savedAt: at, putBack: true });
        assert.isFalse(await wv._wvSavedKeyRest(), "nothing to write");
        assert.deepEqual(ids(), [a.id, child.id, null]);
        delete entry().putBack;
        entry().renamesAsked = true;
        assert.isFalse(await wv._wvSavedKeyRest());
        assert.deepEqual(ids(), [a.id, child.id, null]);
        delete entry().renamesAsked;
        assert.isTrue(await wv._wvSavedKeyRest());
        assert.deepEqual(ids(), [a.id, child.id, b.id]);
        assert.isTrue(entry().renamesAsked);
    });

    it("only one other tab of its window agrees: that can be chance, not found", async () => {
        const at = Date.now() + 5000;
        await changedAt(at + 5000);
        park(renamed().filter(t => t.itemID !== child.id), { savedAt: at });
        await wv._wvSavedKeyRest();
        assert.deepEqual(rows().map(r => (r.item ? r.item.id : null)), [a.id, null]);
    });

    it("the number can be another item's since (none that high was here when it was saved): not found", async () => {
        park(renamed(), { savedAt: 1000 });
        await wv._wvSavedKeyRest();
        assert.deepEqual(rows().map(r => (r.item ? r.item.id : null)), [a.id, child.id, null]);
        await wv._wvSavedWindowReopen(ID);
        assert.isOk(await wvT.waitFor(() => docsIn(wins()[0]).length === 2, 20000), "the two");
        assert.deepEqual(docsIn(wins()[0]), [a.id, child.id].sort());
        assert.lengthOf(entry().tabs, 1);
    });

    it("saved before the keys, a main window: the same", async () => {
        park([{ type: "library", title: "L", data: {}, selected: true }, { type: "reader", title: "Another", data: { itemID: b.id } }, { type: "reader", title: titleOf(a), data: { itemID: a.id } }], { kind: "main", count: 2 });
        assert.deepEqual(rows().map(r => (r.item ? r.item.id : null)), [null, a.id]);
        await wv._wvSavedWindowReopen(ID);
        assert.isOk(await wvT.waitFor(() => wins().length === 1 && docsIn(wins()[0]).length > 0, 20000), "its window");
        assert.deepEqual(docsIn(wins()[0]), [a.id]);
        assert.deepEqual(entry().tabs.map(t => t.title), ["L", "Another"]);
    });

    it("a first document that has a window of its own: a window beside it, the tabs in their order", async function () {
        if (wvT.nativeWindows()) this.skip();
        await Zotero.Reader.open(a.id, null, { openInWindow: true });
        assert.isOk(await wvT.waitFor(() => wins().length === 1 && docsIn(wins()[0]).length === 1, 20000), "fixture: a's own window");
        const own = wins()[0];
        park([{ itemID: a.id, isNote: false, title: titleOf(a), ...key(a) }, { itemID: b.id, isNote: false, title: titleOf(b), ...key(b) }]);
        await wv._wvSavedWindowReopen(ID);
        assert.deepEqual(docsIn(own), [a.id], "the open window is left as it was");
        assert.lengthOf(wins(), 2);
        const saved = wins().find(w => w !== own);
        assert.deepEqual(saved._wvWT.tabs.map(t => t.itemID), [a.id, b.id], "in the order they were saved");
        assert.isUndefined(entry(), "no longer saved");
    });

    it("every document has a window of its own: said, nothing opened, and it stays saved", async function () {
        if (wvT.nativeWindows()) this.skip();
        await Zotero.Reader.open(a.id, null, { openInWindow: true });
        assert.isOk(await wvT.waitFor(() => wins().length === 1 && docsIn(wins()[0]).length === 1, 20000), "fixture: a's own window");
        park([{ itemID: a.id, isNote: false, title: titleOf(a), ...key(a) }]);
        const said = [];
        stub(Zotero, "alert", (_w, _t, m) => { said.push(String(m)); });
        await wv._wvSavedWindowReopen(ID);
        assert.deepEqual(said, [wvT.lib().wvStr("weavero-savedwin-reopen-open")]);
        assert.lengthOf(wins(), 1);
        assert.lengthOf(entry().tabs, 1);
    });

    it("Zotero refuses the document, or opens no window: said, and it stays saved", async function () {
        if (wvT.nativeWindows()) this.skip();
        const said = [];
        stub(Zotero, "alert", (_w, _t, m) => { said.push(String(m)); });
        park([{ itemID: a.id, isNote: false, title: titleOf(a), ...key(a) }]);
        let refuse = true;
        stub(Zotero.Reader, "open", async () => { if (refuse) throw new Error("wv-test refused"); return null; });
        await wv._wvSavedWindowReopen(ID);
        refuse = false;
        await wv._wvSavedWindowReopen(ID);
        const text = wvT.lib().wvStr("weavero-savedwin-reopen-failed");
        assert.deepEqual(said, [text, text]);
        assert.lengthOf(entry().tabs, 1);
    });

    it("saved before the keys: they are added once the document is sure", async () => {
        park([{ itemID: a.id, isNote: false, title: titleOf(a) }, { itemID: b.id, isNote: false, title: "Another" }]);
        const doc = win.document, list = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        wv._wvSavedWindowsMenuSection({ ownerDocument: doc, _tabsList: list, querySelector: () => null });
        assert.deepEqual(entry().tabs.map(t => [t.lib, t.key]), [["u", a.key], [undefined, undefined]]);
        assert.include(list.textContent, "Another");
        assert.lengthOf(list.querySelectorAll("[data-wv-missing]"), 1);
        await wv._wvSavedWinWriteChain;
        const file = JSON.parse(await IOUtils.readUTF8(wv._wvSavedWindowsPath()));
        assert.equal(file.windows.find(e => e.id === ID).tabs[0].key, a.key);
    });

    it("whatever Settings shows a tab as, its title is known for its document's", async () => {
        wvT.method("_wvSavedLook");
        const PREF = "tabs.title.reader", had = Zotero.Prefs.get(PREF);
        try {
            for (const v of ["titleCreatorYear", "creatorYearTitle", "title", "filename"]) {
                Zotero.Prefs.set(PREF, v);
                const t = await child.getTabTitle();
                park([{ itemID: child.id, isNote: false, title: t }]);
                assert.deepEqual(rows().map(r => r.item && r.item.id), [child.id], v + ": " + t);
                wv._wvSavedWinDoc.windows = wv._wvSavedWindowsList().filter(e => e.id !== ID);
            }
        }
        finally { Zotero.Prefs.set(PREF, had); }
    });
});
