/* global describe, it, before, after, assert, Zotero, wvT */
// No doubled or dangling separators in the menus Weavero adds entries to (GUI exploration of
// 2026-12-13, Zotero 11.0-beta.10 + Weavero 1.3.3; still there on 1.4.0-guifix.1, mjt station):
// - B-02 (marjane): the item menu of a parent item showed two separators in a row before
//   "Add Related…";
// - B-09 (marjane): the Trash's menu ended on a separator under "Empty Trash" (none without Weavero);
// - A5 (mjt): File, opened while the Researchers tab is selected, showed two separators in a row
//   between "Citing My Work" and "Quit".
// The check reads the menu as shown: its children laid out (display not none, a box), and fails
// listing them, so the message is the map a fix needs.
describe("Weavero — menus show no doubled or dangling separators", function () {
    this.timeout(60000);
    let wv, win, doc, item = null, att = null;

    /** The menu's children the user sees, as "sep" or their label / id, in order. */
    function shown(menu) {
        const lib = Zotero.Weavero.lib;
        const out = [];
        for (const el of menu.children) {
            if (lib.wvBoolAttrOn(el, "hidden") || lib.wvBoolAttrOn(el, "collapsed")) continue;
            const cs = win.getComputedStyle(el);
            if (cs && cs.display === "none") continue;
            const r = el.getBoundingClientRect();
            if (menu.state === "open" && !(r.height > 0)) continue;
            out.push(el.localName === "menuseparator" ? "sep" + (el.id ? "#" + el.id : "")
                : (el.getAttribute("label") || el.id || el.localName));
        }
        return out;
    }
    /** Every child, shown (+) or not (-), with its id and classes: the map behind a failure. */
    function all(menu) {
        const keep = [];
        const lib = Zotero.Weavero.lib;
        for (const el of menu.children) {
            const cs = win.getComputedStyle(el);
            const off = lib.wvBoolAttrOn(el, "hidden") || lib.wvBoolAttrOn(el, "collapsed") || (cs && cs.display === "none")
                || (menu.state === "open" && !(el.getBoundingClientRect().height > 0));
            keep.push((off ? "-" : "+") + (el.localName === "menuseparator" ? "sep" : (el.getAttribute("label") || el.localName))
                + (el.id ? "#" + el.id : "") + (el.className ? "." + String(el.className).trim().replace(/\s+/g, ".") : ""));
        }
        return keep;
    }
    /** What is wrong with a shown list: a separator first, last, or right after another. */
    function faults(list) {
        const f = [];
        list.forEach((x, i) => {
            if (!x.startsWith("sep")) return;
            if (i === 0) f.push("starts with " + x);
            if (i === list.length - 1) f.push("ends with " + x);
            if (i > 0 && list[i - 1].startsWith("sep")) f.push(list[i - 1] + " then " + x + " at " + i);
        });
        return f;
    }
    async function openAt(menu) {
        menu.openPopupAtScreen(win.screenX + 200, win.screenY + 200, true);
        await wvT.waitFor(() => menu.state === "open", 4000, 30);
        // fixed-wait: Weavero's and MenuManager's popupshowing passes, then Zotero's async hides, have no end event
        await wvT.sleep(400);
    }
    async function close(menu) {
        try { menu.hidePopup(); } catch (e) {}
        await wvT.waitFor(() => menu.state === "closed", 4000, 30);
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        win = wvT.win();
        doc = win.document;
        const Z = win.Zotero_Tabs;
        Z.select(Z._tabs.find(t => String(t.type).startsWith("library")).id);
        item = await wvT.createItem("journalArticle", { title: "WV-TEST menu separators" });
        att = await wvT.createTestPDFItem("wv-menu-separators", { parentItemID: item.id });
    });

    after(async function () {
        try { if (att) await att.eraseTx(); } catch (e) {}
        try { if (item) await item.eraseTx(); } catch (e) {}
    });

    it("the item menu of a parent item with a PDF (B-02)", async function () {
        const ZP = win.ZoteroPane;
        await ZP.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
        await ZP.selectItem(item.id);
        assert.isOk(await wvT.waitFor(() => (ZP.getSelectedItems(true) || []).includes(item.id), 4000, 30), "fixture: the item selected");
        const menu = doc.getElementById("zotero-itemmenu");
        await ZP.buildItemContextMenu();
        await openAt(menu);
        let list, full;
        try { list = shown(menu); full = all(menu); }
        finally { await close(menu); }
        assert.deepEqual(faults(list), [], "#zotero-itemmenu shows: " + JSON.stringify(list) + "; all: " + JSON.stringify(full));
    });

    it("the Trash's menu (B-09)", async function () {
        const ZP = win.ZoteroPane;
        const cv = ZP.collectionsView;
        assert.isOk(await cv.selectByID("T" + Zotero.Libraries.userLibraryID), "fixture: the Trash row is selected");
        const menu = doc.getElementById("zotero-collectionmenu");
        try {
            await ZP.buildCollectionContextMenu();
            await openAt(menu);
            let list, full;
            try { list = shown(menu); full = all(menu); }
            finally { await close(menu); }
            assert.deepEqual(faults(list), [], "#zotero-collectionmenu on the Trash shows: " + JSON.stringify(list) + "; all: " + JSON.stringify(full));
        }
        finally {
            try { await cv.selectLibrary(Zotero.Libraries.userLibraryID); } catch (e) {}
        }
    });

    it("File while the Researchers tab is selected (A5)", async function () {
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleOn"]) wvT.method(m);
        if (!wv._wvPeopleOn()) wvT.absent("enablePeople on by default");
        const Z = win.Zotero_Tabs;
        const libTab = Z._tabs.find(t => String(t.type).startsWith("library"));
        const t = wv._wvPeopleTabOpen(win);
        assert.ok(t, "fixture: the People tab is open");
        assert.isOk(await wvT.waitFor(() => Z.selectedID === t.id, 4000, 30), "fixture: the People tab selected");
        const menu = doc.getElementById("menu_FilePopup");
        try {
            await openAt(menu);
            let list, full;
            try { list = shown(menu); full = all(menu); }
            finally { await close(menu); }
            assert.deepEqual(faults(list), [], "File in the People tab shows: " + JSON.stringify(list) + "; all: " + JSON.stringify(full));
        }
        finally {
            try { if (typeof wv._wvPeopleTabClose === "function") wv._wvPeopleTabClose(win); } catch (e) {}
            try { Z.select(libTab.id); } catch (e) {}
        }
    });
});
