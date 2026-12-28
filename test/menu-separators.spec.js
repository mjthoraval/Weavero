/* global describe, it, before, after, assert, Zotero, wvT */
// No doubled or dangling separators in the menus Weavero adds entries to (GUI exploration of
// 2026-12-13, Zotero 11.0-beta.10 + Weavero 1.3.3; still there on 1.4.0-guifix.1, linux-a station):
// - B-02 (linux-b): the item menu of a parent item showed two separators in a row before
//   "Add Related…";
// - B-09 (linux-b): the Trash's menu ended on a separator under "Empty Trash" (none without Weavero);
// - A5 (linux-a): File, opened while the Researchers tab is selected, showed two separators in a row
//   between "Citing My Work" and "Quit".
// The check reads the menu as shown: its children laid out (display not none, a box), and fails
// listing them, so the message is the map a fix needs.
describe("Weavero — menus show no doubled or dangling separators", function () {
    this.timeout(60000);
    let wv, win, doc, item = null, att = null;

    /** Open with boxes to measure: macOS shows these menus as its own, open and without any (every entry of the
     *  item menu read as not shown, and the check passed on an empty list): there the attributes and styles say. */
    const laidOut = (menu) => menu.state === "open" && menu.getBoundingClientRect().height > 0;
    /** The menu's children the user sees, as "sep" or their label / id, in order. */
    function shown(menu) {
        const lib = Zotero.Weavero.lib;
        const out = [];
        for (const el of menu.children) {
            if (lib.wvBoolAttrOn(el, "hidden") || lib.wvBoolAttrOn(el, "collapsed")) continue;
            const cs = win.getComputedStyle(el);
            if (cs && cs.display === "none") continue;
            if (laidOut(menu) && !(el.getBoundingClientRect().height > 0)) continue;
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
                || (laidOut(menu) && !(el.getBoundingClientRect().height > 0));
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
    /** The menu bar's menus are macOS's own and do not open from a script (menus-l10n.spec.js): there Zotero's
     *  builder, MenuManager and Weavero are told as at an opening, and the entries read. */
    const macBar = (menu) => Zotero.isMac && !!menu.closest("menubar");
    const tell = (menu, type) => menu.dispatchEvent(new win.Event(type, { bubbles: true, cancelable: true }));
    async function openAt(menu) {
        if (macBar(menu)) tell(menu, "popupshowing");
        else {
            menu.openPopupAtScreen(win.screenX + 200, win.screenY + 200, true);
            assert.isOk(await wvT.waitFor(() => menu.state === "open", 4000, 30), "open: " + menu.id);
        }
        // fixed-wait: Weavero's and MenuManager's popupshowing passes, then Zotero's async hides, have no end event
        await wvT.sleep(400);
    }
    async function close(menu) {
        if (macBar(menu)) { tell(menu, "popuphidden"); return; }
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
        assert.isAbove(list.length, 2, "fixture: the menu's entries read: " + JSON.stringify(full));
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
            assert.isAbove(list.length, 0, "fixture: the menu's entries read: " + JSON.stringify(full));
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
        // Zotero hides the library's entries at the notice of the selection, a moment after it (standalone.js switchMenuType).
        // Told at once, as on macOS, the menu was read half switched; a real opening takes longer than that.
        const typed = [...menu.querySelectorAll(":scope > .menu-type-library")];
        assert.isAbove(typed.length, 2, "fixture: File's entries for the library");
        assert.isOk(await wvT.waitFor(() => typed.every((e) => e.hidden), 4000, 30), "fixture: Zotero has switched the menu to the tab");
        try {
            await openAt(menu);
            let list, full;
            try { list = shown(menu); full = all(menu); }
            finally { await close(menu); }
            assert.isAbove(list.length, 2, "fixture: File's entries read: " + JSON.stringify(full));
            assert.isOk(menu.querySelector(':scope > [data-wv-menubar="people"]'), "fixture: File was built, Weavero's entries in it");
            assert.deepEqual(faults(list), [], "File in the People tab shows: " + JSON.stringify(list) + "; all: " + JSON.stringify(full));
        }
        finally {
            try { if (typeof wv._wvPeopleTabClose === "function") wv._wvPeopleTabClose(win); } catch (e) {}
            try { Z.select(libTab.id); } catch (e) {}
        }
    });
});
