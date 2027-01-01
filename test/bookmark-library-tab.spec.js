/* global describe, it, before, beforeEach, after, afterEach, assert, Zotero, wvT */

// Zotero 11 has several library tabs. A bookmark of a group's collection, clicked in a PDF, went to the library tab used
// last: My Library's tab then showed the group's collection, and the group was in two tabs. It goes to the tab that
// already shows the bookmark's library, as Zotero's own links do (MJT 2026-12-31, "Ok"). In a library tab's own list of
// bookmarks a click still acts in that tab. The links: link-library-tab.spec.js.
describe("Weavero — a bookmark clicked in a PDF goes to the library tab that already shows its library", function () {
    this.timeout(120000);
    const U = Zotero.Libraries.userLibraryID;
    let wv, win, T, zp, G, coll, item, search, pdf, reader, first, second = null, third = null;
    const view = (id) => (typeof zp.getLibraryView === "function" ? zp.getLibraryView(id) : zp);
    const row = (id) => { const cv = view(id).collectionsView, r = cv && cv.getRow(cv.selection.focused); return r ? r.id : null; };
    const until = async (fn, what, ms) => { const v = await wvT.waitFor(() => { try { return fn() || null; } catch (e) { return null; } }, ms || 15000, 30); assert.isOk(v, what); };
    const show = async (tab, id) => { await view(tab).collectionsView.selectByID(id); await until(() => row(tab) === id, "fixture: " + tab + " on " + id); };
    const go = async (tab) => { if (T.selectedID !== tab) T.select(tab); await until(() => T.selectedID === tab, "fixture: in " + tab); };
    const bmColl = () => ({ id: "wv-blt-c", type: "collection", libraryID: G.libraryID, collectionKey: coll.key, label: "c" });
    // As a row of the reader's lists does (reader-panels.ts): no main window named.
    const click = (bm) => wv._bmActivateBookmark(bm, {}, undefined);
    const newTab = async () => {
        const had = new Set(T._tabs.map((t) => t.id));
        let id = null;
        zp.newLibraryTab();
        await until(() => { const t = T._tabs.find((x) => !had.has(x.id)); id = t && t.id; return id && view(id) && view(id).loaded; }, "fixture: another library tab");
        await zp.waitForLibraryView(id);
        return id;
    };

    before(async () => {
        wv = wvT.plugin(); win = Zotero.getMainWindow(); T = win.Zotero_Tabs; zp = win.ZoteroPane; first = T._tabs[0].id;
        // A made-up group in the throwaway profile (app-link-once.spec.js).
        let id;
        do { id = Zotero.Utilities.rand(100000, 1000000); } while (Zotero.Groups.getLibraryIDFromGroupID(id));
        G = /** @type {any} */ (new Zotero.Group());
        Object.assign(G, { id, name: "WV-TEST bookmarks", description: "", editable: true, filesEditable: true, version: Zotero.Utilities.rand(1000, 10000), archived: false });
        await G.saveTx();
        coll = new Zotero.Collection({ name: "WV-TEST bookmarks coll", libraryID: G.libraryID });
        await coll.saveTx({ skipSelect: true });
        item = new Zotero.Item("journalArticle");
        item.libraryID = G.libraryID;
        item.setField("title", "WV-TEST bookmarks item");
        await item.saveTx({ skipSelect: true });
        search = new Zotero.Search({ name: "WV-TEST bookmarks search", libraryID: G.libraryID });
        search.addCondition("title", "contains", "WV-TEST bookmarks");
        await search.saveTx({ skipSelect: true });
        await go(first);
        await until(() => view(first).collectionsView.getRowIndexByID("L" + G.libraryID) !== false, "fixture: the group's row");
        if (wvT.nativeWindows()) { second = await newTab(); third = await newTab(); }
        pdf = await wvT.createTestPDFItem("wv-bm-library-tab");
        reader = await wvT.openReaderTab(pdf.id);
        assert.isOk(reader, "fixture: the PDF is open");
    });
    // The group in the second tab, My Library in the third and in the first, which is used last; the PDF on screen.
    beforeEach(async () => {
        if (second) {
            await go(second); await show(second, "L" + G.libraryID);
            await go(third); await show(third, "L" + U);
        }
        await go(first); await show(first, "L" + U);
        await go(reader.tabID);
    });
    afterEach(() => { if (T.selectedID !== first) T.select(first); });
    after(async () => {
        if (reader) wvT.closeReaderTab(reader);
        for (const id of [second, third]) if (id) { T.close(id); await until(() => !T._tabs.some((t) => t.id === id), "the library tab closed"); }
        try { await zp.collectionsView.selectByID("L" + U); } catch (e) {}
        if (pdf) await pdf.eraseTx();
        if (G) await G.eraseTx();
    });
    const it11 = (/** @type {string} */ title, /** @type {() => Promise<void>} */ body) => it(title, async function () { if (!wvT.nativeWindows()) { assert.isNull(second, "one library tab before Zotero 11"); return; } await body(); });
    const untouched = (tabs) => assert.deepEqual(tabs.map(row), tabs.map(() => "L" + U), "the other tabs, untouched");

    for (const [what, bm, there] of /** @type {[string, () => object, () => string][]} */ ([
        ["a collection", bmColl, () => "C" + coll.id],
        ["a saved search", () => ({ id: "wv-blt-s", type: "treerow", rowID: "S" + search.id, libraryID: G.libraryID, label: "s" }), () => "S" + search.id],
        ["the Trash", () => ({ id: "wv-blt-t", type: "treerow", rowID: "T" + G.libraryID, libraryID: G.libraryID, label: "t" }), () => "T" + G.libraryID],
        ["a library", () => ({ id: "wv-blt-l", type: "library", libraryID: G.libraryID, label: "l" }), () => "L" + G.libraryID],
    ])) it11(what + ": the group's tab comes forward on it, the others keep their place", async () => {
        if (what === "a library") { await go(second); await show(second, "C" + coll.id); await go(first); await go(reader.tabID); }
        await click(bm());
        await until(() => T.selectedID === second && row(second) === there(), "the group's tab on it: " + T.selectedID + " " + row(second));
        untouched([first, third]);
    });

    // Right before too: it goes through Zotero's own selectItem.
    it11("an item: the same", async () => {
        await click({ id: "wv-blt-i", type: "item", libraryID: G.libraryID, itemKey: item.key, label: "i" });
        await until(() => T.selectedID === second && view(second).itemsView.getSelectedItems(true).join() === String(item.id), "selected in the group's tab: " + T.selectedID);
        untouched([first, third]);
    });

    it11("two tabs show the group: the one used last of the two", async () => {
        await go(third); await show(third, "L" + G.libraryID);
        await go(first); await go(reader.tabID);
        // Zotero keeps whole seconds: the second tab made the later one.
        const at = (id) => T._tabs.find((t) => t.id === id);
        at(second).timeSelected = at(third).timeSelected + 5;
        await click(bmColl());
        await until(() => T.selectedID === second && row(second) === "C" + coll.id, "the one used last: " + T.selectedID + " " + row(second));
        assert.deepEqual([row(first), row(third)], ["L" + U, "L" + G.libraryID]);
    });

    it11("two quick clicks on bookmarks of two libraries: the last one is on screen", async () => {
        await Promise.all([click(bmColl()), click({ id: "wv-blt-u", type: "library", libraryID: U, label: "u" })]);
        await until(() => T.selectedID === first && row(first) === "L" + U, "My Library's tab: " + T.selectedID);
        untouched([third]);
    });

    it11("in a library tab's own list of bookmarks, a click acts in that tab", async () => {
        await go(first);
        const box = win.document.createElementNS("http://www.w3.org/1999/xhtml", "div");
        win.document.documentElement.appendChild(box);
        try {
            wv._bmRenderItemRow(win.document, win, box, bmColl(), 0);
            /** @type {HTMLElement} */ (box.querySelector(".wv-bm-row")).click();
            await until(() => row(first) === "C" + coll.id, "this tab on it: " + row(first));
            assert.deepEqual([T.selectedID, row(second)], [first, "L" + G.libraryID]);
        }
        finally { box.remove(); }
    });

    // A control: right before too, and on Zotero 10, which has one library tab.
    it("no tab shows that library: the library tab used last goes there", async () => {
        if (second) { await go(second); await show(second, "L" + U); await go(first); await go(reader.tabID); }
        await click(bmColl());
        await until(() => T.selectedID === first && row(first) === "C" + coll.id, "there: " + T.selectedID + " " + row(first));
        if (second) untouched([second, third]);
    });
});
