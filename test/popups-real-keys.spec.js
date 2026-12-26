/* global describe, it, before, after, afterEach, assert, Zotero, Components, wvT, PathUtils, IOUtils */

// Four popups with REAL keys (keyrev141b, 2026-12-23): Search In, Watch for Citations, the outline button's list and the
// reference card. Each is entered with the arrows, chosen from with Enter, closed by Escape, and the focus is where it was.
// The first, second and fourth are the platform's own menus, which keep the focus on their button; the outline's list is
// drawn by Weavero in the reader's page, as the Bookmarks tab's menus are (keyrev141c). Nothing is opened: Zotero.launchURL records. Titles are invented.

describe("Weavero — menus and lists from the keyboard, with real keys", function () {
    this.timeout(90000);
    const H = "http://www.w3.org/1999/xhtml";
    let wv, win, doc, art, orig = null, launchURL, launched = [], btn;
    const settingsPath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "feeds", "settings.json");
    const ZH = "液滴撞击壁面的试验";
    const zhEntry = { text: "[12] 甲乙, 丙丁. " + ZH + "[J]. 试验学报, 2019, 41(2): 10-20.", rects: [[1, 10, 10, 50, 20]], label: "[12]" };
    const enEntry = { text: "[13] Doe J, Roe K. Drops on a wall. J. Tests 12, 34 (2019).", rects: [[1, 10, 30, 50, 40]], label: "[13]" };
    const ctx = () => ({ wvLib: false, itemID: 0, _window: win, tabID: null, type: "pdf" });
    const key = (k, mods) => wvT.realKey(win, k, mods);
    const shown = async (id) => {
        const m = await wvT.waitFor(() => { const p = doc.getElementById(id); return p && p.state === "open" ? p : null; }, 5000, 30);
        assert.ok(m, "open: " + id);
        return m;
    };
    const gone = (id) => wvT.waitFor(() => { const p = doc.getElementById(id); return !p || p.state === "closed"; }, 5000, 30);
    const lit = (el) => el.hasAttribute("_moz-menuactive");
    /** Down until `el` is the highlighted entry. */
    async function downTo(el, what) {
        for (let i = 0; i < 80; i++) {
            if (lit(el)) return;
            key("ArrowDown");
            await wvT.sleep(15); // fixed-wait: the menu's own highlight
        }
        assert.fail("the arrows reach " + what);
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvRefsWebMenu", "_wvFdSettingsGet", "_wvFdSettingsSet"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        launchURL = Zotero.launchURL;
        Zotero.launchURL = (u) => { launched.push(String(u)); };
        try { orig = await IOUtils.readUTF8(settingsPath()); } catch (e) { orig = null; }
        art = new Zotero.Item("journalArticle");
        art.setField("title", "Wvprk a paper to watch");
        art.setField("DOI", "10.1234/WVPRK.1");
        await art.saveTx();
        // A row's dot stands for the button: a menu opened on it, by the same call.
        btn = doc.createElementNS(H, "button");
        btn.textContent = "WV-TEST";
        btn.setAttribute("style", "position: fixed; top: 120px; left: 60px; z-index: 9;");
        doc.documentElement.appendChild(btn);
        win.focus();
    });
    afterEach(async function () {
        for (const id of ["wv-refs-menu", "zotero-itemmenu"]) { const m = doc.getElementById(id); if (m && m.state !== "closed") { try { m.hidePopup(); } catch (e) {} await gone(id); } }
        launched = [];
    });
    after(function () { wvT.pointerAway(win); });   // left where the last press was
    after(async function () {
        Zotero.launchURL = launchURL;
        try { btn.remove(); } catch (e) {}
        try { await IOUtils.remove(PathUtils.join(Zotero.DataDirectory.dir, "weavero", "feeds", "move.json"), { ignoreAbsent: true }); } catch (e) {}
        try { if (art) await art.eraseTx(); } catch (e) {}
        try { if (orig == null) await IOUtils.remove(settingsPath(), { ignoreAbsent: true }); else await IOUtils.writeUTF8(settingsPath(), orig); } catch (e) {}
        wv._wvFdSettings = null;
    });

    it("the reference card: Down goes through it, Escape closes it and the focus is still on its button, Enter chooses", async function () {
        win.focus(); btn.focus();
        wv._wvRefsWebMenu(ctx(), enEntry, btn);
        let pop = await shown("wv-refs-menu");
        await downTo(pop.querySelector("[data-wv-refs-act='web']"), "Open in Browser");
        assert.strictEqual(doc.activeElement, btn, "the menu leaves the focus on its button");
        key("Escape");
        assert.ok(await gone("wv-refs-menu"), "Escape closes it");
        assert.strictEqual(doc.activeElement, btn, "the focus on the button");
        assert.deepEqual(launched, [], "nothing opened");
        let asked = 0;
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvRefsWebOpen"), was = wv._wvRefsWebOpen;
        wv._wvRefsWebOpen = async () => { asked++; };
        try {
            wv._wvRefsWebMenu(ctx(), enEntry, btn);
            pop = await shown("wv-refs-menu");
            await downTo(pop.querySelector("[data-wv-refs-act='web']"), "Open in Browser");
            key("Enter");
            assert.ok(await wvT.waitFor(() => asked === 1, 3000, 20), "Enter: Open in Browser");
            assert.ok(await gone("wv-refs-menu"), "and the menu closes");
            assert.strictEqual(doc.activeElement, btn);
        }
        finally { if (own) wv._wvRefsWebOpen = was; else delete wv._wvRefsWebOpen; }
    });

    it("Search In: Right opens its sites, Escape closes them and then the menu, Enter opens the site", async function () {
        win.focus(); btn.focus();
        const open = async () => {
            wv._wvRefsWebMenu(ctx(), zhEntry, btn);
            const pop = await shown("wv-refs-menu"), menu = pop.querySelector(":scope > menu[data-wv-search-in='menu']");
            assert.ok(menu, "the entry");
            await downTo(menu, "Search In");
            key("ArrowRight");
            const sub = menu.querySelector(":scope > menupopup");
            assert.ok(await wvT.waitFor(() => sub.state === "open", 5000, 20), "Right opens the sites (" + sub.state + ")");
            assert.ok(await wvT.waitFor(() => lit(sub.firstElementChild), 3000, 20), "the first site highlighted");
            return { pop, sub };
        };
        const { pop, sub } = await open();
        key("Escape");
        assert.ok(await wvT.waitFor(() => sub.state === "closed", 5000, 20), "Escape closes the sites");
        assert.equal(pop.state, "open", "and not the menu");
        key("Escape");
        assert.ok(await gone("wv-refs-menu"), "Escape again closes the menu");
        assert.strictEqual(doc.activeElement, btn, "the focus on the button");
        const again = await open();
        await downTo(again.sub.querySelector("[data-wv-search-in='wanfang']"), "Wanfang");
        key("Enter");
        assert.ok(await wvT.waitFor(() => launched.length, 3000, 20), "Enter opens the site");
        assert.deepEqual(launched, ["https://s.wanfangdata.com.cn/paper?q=" + encodeURIComponent(ZH)]);
        assert.ok(await gone("wv-refs-menu"));
        assert.strictEqual(doc.activeElement, btn);
    });

    it("Watch for Citations: reached in the item's menu, Enter ticks it, Escape closes the menu, the focus still in the items list", async function () {
        if (Zotero.isMac) this.skip();   // platform: macOS's own menu takes no key of a test's and its entries have no box
        const zp = win.ZoteroPane;
        const feeds = Zotero.Prefs.get("weavero.enableFeeds");
        Zotero.Prefs.set("weavero.enableFeeds", true);
        try {
            await wv._wvFdSettingsSet({ watched: [] });
            await zp.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
            await zp.selectItem(art.id);
            assert.ok(await wvT.waitFor(() => zp.getSelectedItems().length === 1 && zp.getSelectedItems()[0].id === art.id, 8000, 50), "fixture: selected");
            win.focus();
            zp.itemsView.focus();
            const at = doc.activeElement, tree = doc.getElementById("zotero-items-tree") || doc.getElementById("item-tree-main-default");
            assert.ok(at && tree && (tree === at || tree.contains(at) || at.contains(tree)), "fixture: the focus in the items list: " + (at && at.id));
            const open = async () => {
                // Zotero's own way to open it: its entries are put in it first.
                const b = at.getBoundingClientRect();
                await zp.onItemsContextMenuOpen({ target: at }, Math.round(win.mozInnerScreenX + b.left + 60), Math.round(win.mozInnerScreenY + b.top + 60));
                await shown("zotero-itemmenu");
                const mi = await wvT.waitFor(() => { const e = doc.getElementById("wv-fd-mi-watch"); return e && !e.hidden && e.getBoundingClientRect().height ? e : null; }, 5000, 30);
                assert.ok(mi, "the entry is in the menu");
                await downTo(mi, "Watch for Citations");
                return mi;
            };
            await open();
            key("Escape");
            assert.ok(await gone("zotero-itemmenu"), "Escape closes it");
            assert.strictEqual(doc.activeElement, at, "the focus in the list");
            const watched = async () => { wv._wvFdSettings = null; return (await wv._wvFdSettingsGet()).watched || []; };
            assert.lengthOf(await watched(), 0, "nothing watched by Escape");
            await open();
            key("Enter");
            assert.ok(await gone("zotero-itemmenu"), "Enter closes it");
            let n = 0;
            for (let i = 0; i < 60 && n !== 1; i++) { await wvT.sleep(50); n = (await watched()).length; }
            assert.equal(n, 1, "watched");
            assert.strictEqual(doc.activeElement, at, "the focus in the list");
            assert.isTrue(wvT.lib().wvBoolAttrOn(await open(), "checked"), "ticked the next time");
        }
        finally { Zotero.Prefs.set("weavero.enableFeeds", feeds); }
    });

    /** The reader's page is ready, and has had the focus Zotero's reader gives it once at that moment (reader.js, _createView):
     *  later, in the middle of a case, it took it from the button (2026-12-25). A blank page is "complete" too. */
    const pageReady = async (reader) => {
        const v = await wvT.waitFor(() => { try { return Components.utils.waiveXrays(reader._internalReader)._primaryView || null; } catch (e) { return null; } }, 30000, 50);
        assert.ok(v, "fixture: the reader's page");
        let ready = false;
        void (async () => { await v.initializedPromise; ready = true; })();
        assert.ok(await wvT.waitFor(() => ready, 30000, 20), "fixture: the page ready");
    };

    describe("the outline button's list, in the reader", function () {
        let att, reader, idoc, iwin, view, picked, stubs = {};
        const list = () => idoc.getElementById("wv-bm-reader-ctxmenu");
        const chip = () => view.querySelector(".wv-outline-src-chip");
        const rkey = (k, mods) => wvT.realKey(iwin, k, mods);
        const stub = (name, fn) => { stubs[name] = Object.prototype.hasOwnProperty.call(wv, name) ? wv[name] : undefined; wv[name] = fn; };
        const say = () => { const a = idoc.activeElement; return a ? a.localName + "#" + a.id + "." + a.className + " " + String(a.textContent || "").slice(0, 30) : "none"; };

        before(async function () {
            for (const m of ["_wvOutlineRenderHeader", "_wvOutlineAvailableSources", "_wvOutlineSwitchSource", "_wvCloseReaderBmContextMenu"]) wvT.method(m);
            att = await wvT.createTestPDFItem("wv-prk-outline");
            reader = await wvT.openReaderTab(att.id);
            iwin = reader._iframeWindow; idoc = iwin.document;
            await pageReady(reader);
            stub("_wvOutlineAvailableSources", () => ["extracted", "embedded", "weavero"]);
            stub("_wvOutlineSwitchSource", (_r, _d, src) => { picked.push(src); });
            try { reader._internalReader.toggleSidebar(true); } catch (e) {}
            const nat = () => idoc.getElementById("viewOutline"), side = () => idoc.getElementById("sidebarContainer");
            assert.ok(await wvT.waitFor(() => nat() && idoc.querySelector(".wv-outline-reader-view"), 20000, 50), "fixture: the sidebar's Outline button and Weavero's view");
            nat().click();
            assert.ok(await wvT.waitFor(() => { const v = idoc.querySelector(".wv-outline-reader-view"); return v && v.getBoundingClientRect().width > 50; }, 8000, 50),
                "fixture: the outline in sight; the sidebar: " + side().className + " " + Math.round(side().getBoundingClientRect().width) + "; the view: " + Math.round(idoc.querySelector(".wv-outline-reader-view").getBoundingClientRect().width));
            view = idoc.querySelector(".wv-outline-reader-view");
            await wvT.sleep(1500); // fixed-wait: the outline's own reads, which draw the header again
        });
        after(async function () {
            for (const n of Object.keys(stubs)) { if (stubs[n] === undefined) delete wv[n]; else wv[n] = stubs[n]; }
            try { wv._wvCloseReaderBmContextMenu(idoc); } catch (e) {}
            try { win.Zotero_Tabs.close(reader.tabID); } catch (e) {}
            try { await wvT.erase(att); } catch (e) {}
        });
        const header = () => { picked = []; wv._wvCloseReaderBmContextMenu(idoc); wv._wvOutlineRenderHeader(reader, idoc, view, "extracted"); win.focus(); iwin.focus(); chip().focus(); assert.strictEqual(idoc.activeElement, chip(), "fixture: " + say()); };

        it("Enter opens it with the focus on its first line; the arrows go through it; Enter chooses", async function () {
            header();
            rkey("Enter");
            assert.ok(await wvT.waitFor(() => list(), 3000, 20), "Enter opens it");
            const rows = Array.from(list().querySelectorAll(".wv-ctx-item"));
            assert.lengthOf(rows, 3);
            assert.strictEqual(idoc.activeElement, rows[0], "the focus on the first line: " + say());
            rkey("ArrowDown");
            assert.strictEqual(idoc.activeElement, rows[1], "Down: " + say());
            rkey("ArrowDown"); rkey("ArrowDown");
            assert.strictEqual(idoc.activeElement, rows[0], "Down from the last: the first, as a menu: " + say());
            rkey("ArrowUp");
            assert.strictEqual(idoc.activeElement, rows[2], "Up: " + say());
            rkey("Home");
            assert.strictEqual(idoc.activeElement, rows[0], "Home: " + say());
            rkey("End"); rkey("ArrowUp");
            rkey("Enter");
            assert.deepEqual(picked, ["embedded"], "Enter chooses the line, once");
            assert.isNull(list(), "and closes the list");
            assert.strictEqual(idoc.activeElement, chip(), "the focus on the button: " + say());
            const old = chip();
            wv._wvOutlineRenderHeader(reader, idoc, view, "embedded");
            assert.notStrictEqual(chip(), old, "fixture: the header drawn again, as the choice does");
            assert.strictEqual(idoc.activeElement, chip(), "the focus on the new button: " + say());
        });

        it("a line with a list of its own: Right enters it, Left leaves it, Escape closes all", async function () {
            header();
            wv._wvOutlineShowTabMenu(reader, idoc, chip());
            const row = list().querySelector(".wv-ctx-haschild"), sub = row && row.querySelector(":scope > .wv-ctx-submenu");
            assert.ok(sub, "fixture: a line with a list");
            for (let i = 0; i < 20 && idoc.activeElement !== row; i++) rkey("ArrowDown");
            assert.strictEqual(idoc.activeElement, row, "Down reaches it: " + say());
            rkey("ArrowRight");
            assert.isTrue(sub.contains(idoc.activeElement), "Right: in its list: " + say());
            assert.isAbove(sub.getBoundingClientRect().height, 5, "the list in sight");
            rkey("ArrowLeft");
            assert.strictEqual(idoc.activeElement, row, "Left: back: " + say());
            rkey("Escape");
            assert.isNull(list());
        });

        it("Escape closes it; the keyboard goes on, in the page as after Zotero's own menus there", async function () {
            header();
            rkey("Enter");
            assert.ok(await wvT.waitFor(() => list(), 3000, 20));
            rkey("Escape");
            assert.isNull(list(), "closed");
            await wvT.sleep(300); // fixed-wait: Zotero's own hand-over of the focus (keyboard-manager.js, a timeout)
            const a = idoc.activeElement;
            assert.ok(a && a !== idoc.body && a.isConnected, "the focus is not lost: " + say());
            assert.deepEqual(picked, []);
        });

        it("a list opened with the mouse: the focus stays, Down enters it", async function () {
            header();
            chip().blur();
            wvT.realClick(iwin, chip());
            assert.ok(await wvT.waitFor(() => list(), 3000, 20), "a click opens it");
            const rows = Array.from(list().querySelectorAll(".wv-ctx-item"));
            assert.isFalse(list().contains(idoc.activeElement), "no line marked: " + say());
            // Where a press in the sidebar leaves the focus: Weavero sends the first arrow from there to the list as well.
            const sc = idoc.getElementById("sidebarContainer");
            if (!sc.hasAttribute("tabindex")) sc.setAttribute("tabindex", "-1"); // as that press does
            sc.focus();
            assert.strictEqual(idoc.activeElement, sc, "fixture: " + say());
            rkey("ArrowDown");
            assert.strictEqual(idoc.activeElement, rows[0], "Down: " + say());
        });
    });

    // The Bookmarks tab's three menus (keyrev141c, 2026-12-23): they knew Escape and nothing else, as the outline's had.
    describe("the Bookmarks tab's menus, in the reader", function () {
        const PREF = "weavero.readerBmSort.local";
        let att, reader, idoc, iwin, asked, prefWas;
        const stubs = {};
        const list = () => idoc.getElementById("wv-bm-reader-ctxmenu");
        const rows = () => Array.from(list().querySelectorAll(".wv-ctx-item"));
        const group = () => idoc.querySelector(".wv-bm-reader-view .wv-bm-grp-local");
        const sortBtn = () => group().querySelector(".wv-bm-reader-sortbtn");
        const addBtn = () => group().querySelector(".wv-bm-reader-newfolder");
        const rkey = (k, mods) => wvT.realKey(iwin, k, mods);
        const say = () => { const a = idoc.activeElement; return a ? a.localName + "#" + a.id + "." + a.className + " " + String(a.textContent || "").slice(0, 30) : "none"; };
        const at = (el) => { wv._wvCloseReaderBmContextMenu(idoc); asked = []; win.focus(); iwin.focus(); el.focus(); assert.strictEqual(idoc.activeElement, el, "fixture: " + say()); };
        const opened = async (what) => assert.ok(await wvT.waitFor(() => list(), 3000, 20), what);

        before(async function () {
            for (const m of ["_wvShowReaderBmAddMenu", "_wvShowReaderBmSortMenu", "_wvReaderShowBmContextMenu", "_wvReaderAddViaDialog", "_wvReaderBmSortMode"]) wvT.method(m);
            prefWas = Zotero.Prefs.get(PREF);
            Zotero.Prefs.set(PREF, "manual");
            att = await wvT.createTestPDFItem("wv-prk-bookmarks");
            reader = await wvT.openReaderTab(att.id);
            iwin = reader._iframeWindow; idoc = iwin.document;
            await pageReady(reader);
            stubs.dialog = Object.prototype.hasOwnProperty.call(wv, "_wvReaderAddViaDialog") ? wv._wvReaderAddViaDialog : undefined;
            wv._wvReaderAddViaDialog = (_r, _d, section) => { asked.push("dialog " + section); };
            try { reader._internalReader.toggleSidebar(true); } catch (e) {}
            const tab = await wvT.waitFor(() => idoc.querySelector("#sidebarContainer .sidebar-toolbar .wv-bm-reader-tab"), 20000, 50);
            assert.ok(tab, "fixture: the Bookmarks tab");
            tab.click();
            assert.ok(await wvT.waitFor(() => group() && sortBtn() && sortBtn().getBoundingClientRect().width > 0, 8000, 50), "fixture: the Bookmarks in sight, with a section's buttons");
            await wvT.sleep(1000); // fixed-wait: the pane's own reads, which draw the list again
        });
        after(async function () {
            if (stubs.dialog === undefined) delete wv._wvReaderAddViaDialog; else wv._wvReaderAddViaDialog = stubs.dialog;
            try { wv._wvCloseReaderBmContextMenu(idoc); } catch (e) {}
            try { const all = wv._bmDoc && wv._bmDoc.readerBmSort; if (all) { delete all[att.libraryID + ":" + att.key]; await wv._bmPersist(); } } catch (e) {}
            try { win.Zotero_Tabs.close(reader.tabID); } catch (e) {}
            try { await wvT.erase(att); } catch (e) {}
            if (prefWas === undefined) Zotero.Prefs.clear(PREF); else Zotero.Prefs.set(PREF, prefWas);
        });

        it("the sort button's: Enter opens it on its first line, the arrows pass over the lines that cannot be chosen, Enter sorts and the focus stays on the button", async function () {
            at(sortBtn());
            const old = sortBtn();
            rkey("Enter");
            await opened("Enter opens it");
            const all = rows();
            assert.lengthOf(all, 6, "manual, location, name, date, and the two directions");
            assert.strictEqual(idoc.activeElement, all[0], "the focus on the first line: " + say());
            rkey("ArrowDown"); rkey("ArrowDown");
            assert.strictEqual(idoc.activeElement, all[2], "Down: " + say());
            rkey("End");
            assert.strictEqual(idoc.activeElement, all[3], "End: the last that can be chosen, the directions being off in the manual order: " + say());
            rkey("ArrowDown");
            assert.strictEqual(idoc.activeElement, all[0], "Down from it: the first: " + say());
            rkey("ArrowUp"); rkey("ArrowUp");
            rkey("Enter");
            assert.isNull(list(), "closed by the choice");
            assert.strictEqual(wv._wvReaderBmSortMode("local", reader), "alpha", "sorted by name");
            assert.notStrictEqual(sortBtn(), old, "fixture: the button drawn again");
            assert.strictEqual(idoc.activeElement, sortBtn(), "the focus on the new button: " + say());
            await wvT.sleep(600); // fixed-wait: the store's own redraw after its save
            assert.strictEqual(idoc.activeElement, sortBtn(), "and still there: " + say());
        });

        it("the +: opened with the mouse no line is marked, Down enters it, Enter chooses once", async function () {
            at(addBtn());
            addBtn().blur();
            wvT.realClick(iwin, addBtn());
            await opened("a click opens it");
            const all = rows();
            assert.isAbove(all.length, 2);
            assert.isFalse(list().contains(idoc.activeElement), "no line marked: " + say());
            rkey("ArrowDown");
            assert.strictEqual(idoc.activeElement, all[0], "Down: " + say());
            rkey("ArrowUp");
            assert.strictEqual(idoc.activeElement, all[all.length - 1], "Up from the first: the last: " + say());
            rkey("Enter");
            assert.isNull(list(), "closed by the choice");
            assert.deepEqual(asked, ["dialog local"], "the last line's action, once");
        });

        it("the right-click menu: Down, Right into Add Bookmark's own list, Left back, Escape closes; nothing chosen", async function () {
            at(sortBtn());
            const g = group(), b = g.getBoundingClientRect();
            await wv._wvReaderShowBmContextMenu(reader, idoc, { target: g, clientX: b.left + 10, clientY: b.top + 10 });
            await opened("fixture: the menu");
            const row = list().querySelector(".wv-ctx-haschild"), sub = row && row.querySelector(":scope > .wv-ctx-submenu");
            assert.ok(sub, "fixture: a line with a list");
            assert.isFalse(list().contains(idoc.activeElement), "no line marked: " + say());
            rkey("ArrowDown");
            assert.strictEqual(idoc.activeElement, row, "Down: " + say());
            rkey("ArrowRight");
            assert.isTrue(sub.contains(idoc.activeElement), "Right: in its list: " + say());
            rkey("ArrowLeft");
            assert.strictEqual(idoc.activeElement, row, "Left: back: " + say());
            rkey("Escape");
            assert.isNull(list(), "Escape closes it");
            assert.deepEqual(asked, []);
        });

        it("a menu open over a selected bookmark: its keys are not the list's, Escape included", async function () {
            const made = [];
            const active = () => { const r = group().querySelector(".wv-bm-reader-row.wv-bm-reader-active"); return r ? r.getAttribute("data-wv-bm-id") : null; };
            try {
                for (const n of ["1", "2", "3"]) {
                    const b = await wv._bmReaderAdd(att.libraryID, att.key, { type: "page", viewType: "pdf", location: { pageIndex: 0 }, position: { pageIndex: 0 }, pageLabel: n, label: "WV-TEST " + n }, { allowDuplicate: true });
                    made.push(b.id);
                }
                wv._wvReaderRenderBmList(reader, idoc);
                const row = await wvT.waitFor(() => group().querySelector(".wv-bm-reader-row"), 3000, 20);
                assert.isOk(row, "fixture: a bookmark's row");
                at(row);
                rkey("Home");
                const first = active();
                assert.isOk(first, "fixture: the first bookmark selected");
                wv._wvShowReaderBmSortMenu(reader, idoc, sortBtn(), "local");
                rkey("ArrowDown");
                assert.strictEqual(idoc.activeElement, rows()[0], "Down goes into the menu: " + say());
                assert.strictEqual(active(), first, "the selected bookmark has not moved");
                wv._wvCloseReaderBmContextMenu(idoc);
                at(group().querySelector(".wv-bm-reader-row.wv-bm-reader-active"));
                wv._wvShowReaderBmSortMenu(reader, idoc, sortBtn(), "local");
                rkey("Escape");
                assert.isNull(list(), "Escape closes it");
            }
            finally {
                wv._wvCloseReaderBmContextMenu(idoc);
                for (const id of made) await wv._bmReaderRemove(att.libraryID, att.key, id);
                wv._wvReaderRenderBmList(reader, idoc);
            }
        });
    });

    // The Annotations tab's sort menu (keyrev141d, 2026-12-23): Escape and nothing else, as the others had.
    describe("the Annotations tab's sort menu, in the reader", function () {
        let att, reader, idoc, iwin;
        const list = () => idoc.getElementById("wv-bm-reader-ctxmenu");
        const rows = () => Array.from(list().querySelectorAll(".wv-ctx-item"));
        const drop = () => idoc.querySelector(".wv-ann-sortbar .wv-ann-sortdrop");
        const field = () => wv._wvAnnSort(reader).field;
        const rkey = (k, mods) => wvT.realKey(iwin, k, mods);
        const say = () => { const a = idoc.activeElement; return a ? a.localName + "#" + a.id + "." + a.className + " " + String(a.textContent || "").slice(0, 30) : "none"; };
        const opened = async (what) => assert.ok(await wvT.waitFor(() => list(), 3000, 20), what);
        /** Sorted by date added, so that the bar with the button is there; the focus on the button. */
        async function start() {
            wv._wvCloseReaderBmContextMenu(idoc);
            wv._wvAnnSetSort("dateAdded", "desc", reader);
            assert.ok(await wvT.waitFor(() => field() === "dateAdded" && drop() && drop().getBoundingClientRect().width > 0, 8000, 50), "fixture: the sort button in sight");
            win.focus(); iwin.focus(); drop().focus();
            assert.strictEqual(idoc.activeElement, drop(), "fixture: " + say());
        }

        before(async function () {
            btn.hidden = true;   // It lies over the reader's sidebar, on the sort button with wide letters (DejaVu Sans, 2026-12-24).
            for (const m of ["_wvShowAnnSortMenu", "_wvAnnSetSort", "_wvAnnSort", "_wvAnnOrderReady"]) wvT.method(m);
            await wv._wvAnnOrderReady();
            att = await wvT.createTestPDFItem("wv-prk-annsort");
            reader = await wvT.openReaderTab(att.id);
            iwin = reader._iframeWindow; idoc = iwin.document;
            await pageReady(reader);
            try { reader._internalReader.toggleSidebar(true); } catch (e) {}
            const tab = await wvT.waitFor(() => idoc.getElementById("viewAnnotations"), 20000, 50);
            assert.ok(tab, "fixture: the Annotations tab");
            tab.click();
            assert.ok(await wvT.waitFor(() => tab.classList.contains("active"), 8000, 50), "fixture: the Annotations tab shown");
        });
        after(async function () {
            try { wv._wvCloseReaderBmContextMenu(idoc); } catch (e) {}
            try { wv._wvAnnSetSort("position", undefined, reader); } catch (e) {}
            try { win.Zotero_Tabs.close(reader.tabID); } catch (e) {}
            try { await wvT.erase(att); } catch (e) {}
        });

        it("Enter opens it on its first line, the arrows go through it, Enter sorts, and the focus is on the button drawn anew", async function () {
            await start();
            const old = drop();
            rkey("Enter");
            await opened("Enter opens it");
            const all = rows();
            assert.isAtLeast(all.length, 3, "position and the two dates");
            assert.strictEqual(idoc.activeElement, all[0], "the focus on the first line: " + say());
            rkey("ArrowUp");
            assert.strictEqual(idoc.activeElement, all[all.length - 1], "Up from it: the last: " + say());
            rkey("Home"); rkey("ArrowDown"); rkey("ArrowDown");
            assert.strictEqual(idoc.activeElement, all[2], "Home, then Down twice: " + say());
            rkey("Enter");
            assert.isNull(list(), "closed by the choice");
            assert.ok(await wvT.waitFor(() => field() === "dateModified" && drop() && drop() !== old, 5000, 20), "sorted by date modified, the button drawn anew");
            assert.strictEqual(idoc.activeElement, drop(), "the focus on it: " + say());
        });

        it("Position takes the bar away: the focus goes to the Annotations tab's button", async function () {
            await start();
            rkey("Enter");
            await opened("Enter opens it");
            rkey("Home"); rkey("Enter");
            assert.ok(await wvT.waitFor(() => field() === "position" && !drop(), 5000, 20), "the bar gone");
            assert.strictEqual(idoc.activeElement, idoc.getElementById("viewAnnotations"), "the focus: " + say());
        });

        it("opened with the mouse, the first Down is its first line; Escape closes it, and so does a press on its button, but not a right press on the tabs' strip", async function () {
            await start();
            wvT.realClick(iwin, drop());
            await opened("a click opens it");
            rkey("ArrowDown");
            assert.strictEqual(idoc.activeElement, rows()[0], "Down: " + say());
            rkey("Escape");
            assert.isNull(list(), "Escape closes it");
            assert.strictEqual(field(), "dateAdded", "nothing chosen");
            const press = (el, button) => el.dispatchEvent(new iwin.PointerEvent("pointerdown", Components.utils.cloneInto({ button, bubbles: true, composed: true }, iwin)));
            wv._wvShowAnnSortMenu(reader, idoc, drop());
            press(idoc.querySelector(".sidebar-toolbar"), 2);
            assert.isOk(list(), "a right press on the strip leaves it to the right-click that follows");
            press(drop(), 0);
            assert.isNull(list(), "a press on its button closes it, as before");
        });
    });
});
