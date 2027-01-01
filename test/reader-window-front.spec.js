/* global describe, it, before, after, afterEach, assert, Zotero, Services, wvT */

// Which reader window is in front, and with which tab (Zotero 10; on Zotero 11 such a window is a main window). A second
// reading of 1.4.0, 2026-12-31: 02-10A n. 7, 02-11A n. 2 and 4, 02-12A n. 7 and 8, 02-13A n. 6. Invented items only.
describe("Weavero — reader windows: the one in front, its tab, and what is asked over it", function () {
    this.timeout(120000);
    /** @type {any} */
    let wv, had;
    /** @type {Record<string, any>} */
    const pdf = {};
    const readerWins = () => [...Services.wm.getEnumerator("zotero:reader")].filter((w) => !w.closed);
    const tabOf = (w, item) => ((w._wvWT && w._wvWT.tabs) || []).find((t) => t.itemID === item.id);
    const front = () => Services.focus.activeWindow;

    async function openWin(first, ...more) {
        const known = new Set(readerWins());
        await Zotero.Reader.open(first.id, null, { openInWindow: true, allowDuplicate: true });
        const w = await wvT.waitFor(() => readerWins().find((x) => !known.has(x) && tabOf(x, first)), 30000);
        assert.isOk(w, "fixture: the window opened");
        for (const i of more) assert.isOk(await wv._wvWTMountTab(w, i.id, { allowDuplicate: true, select: false, await: true }), "fixture: a further tab");
        assert.isOk(await wvT.waitFor(() => w._wvWT.tabs.every((t) => t.reader && t.reader._internalReader), 30000), "fixture: loaded");
        return w;
    }

    before(async function () {
        if (wvT.nativeWindows()) this.skip();   // version: needs a Zotero with reader windows
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvWTMountTab", "_wvWTSwitch", "_wvWTHandleCrossWindowDrop", "_wvOpenInDupWindow"]) wvT.method(m);
        had = Zotero.Prefs.get("weavero.readerItemPane");
        for (const k of ["A", "B", "C"]) pdf[k] = await wvT.createTestPDFItem("wv-front-" + k);
    });
    afterEach(async function () {
        if (wvT.nativeWindows()) return;
        for (const w of readerWins()) w.close();
        await wvT.waitFor(() => !readerWins().length, 10000);
        if (had === undefined) Zotero.Prefs.clear("weavero.readerItemPane"); else Zotero.Prefs.set("weavero.readerItemPane", had);
        await wvT.collectReaderWindows();
    });
    after(async () => {
        await wvT.sleep(500);   // fixed-wait: the readers' own teardown
        await wvT.erase(...Object.values(pdf).filter(Boolean));
    });

    for (const pane of [true, false]) {
        for (const own of [false, true]) {
            it("the tab shown dragged to another window: that one stays in front (" + (own ? "the window's first document" : "a further tab") + ", item pane " + (pane ? "on" : "off") + ")", async () => {
                Zotero.Prefs.set("weavero.readerItemPane", pane);
                const from = await openWin(pdf.A, pdf.B), to = await openWin(pdf.C), moved = own ? pdf.A : pdf.B;
                assert.strictEqual(!!from.document.getElementById("wv-reader-pane"), pane, "fixture: the item pane");
                wv._wvWTSwitch(from, tabOf(from, moved).id);
                assert.isOk(await wvT.waitFor(() => { if (front() === from) return true; from.focus(); return null; }, 6000, 100), "fixture: the first window in front");
                /** @type {string[]} */
                const came = [];
                const on = [[from, "from"], [to, "to"]].map(([w, n]) => { const f = () => came.push(n); w.addEventListener("activate", f); return () => { if (!w.closed) w.removeEventListener("activate", f); }; });
                wv._wvMergeDragInfo = { itemID: moved.id, sourceTabId: tabOf(from, moved).id, title: "x", readerType: "pdf" };
                wv._wvMergeDragSourceWin = from;
                wv._wvWTHandleCrossWindowDrop(to);
                assert.isOk(await wvT.waitFor(() => tabOf(to, moved) && !tabOf(from, moved), 30000, 20), "fixture: moved");
                await wvT.sleep(1500);   // fixed-wait: a window that comes back does so once its document takes the focus
                on.forEach((f) => f());
                assert.strictEqual(front() === to ? "to" : front() === from ? "from" : "neither", "to", "in front at the end (came forward: " + came.join() + ")");
            });
        }
    }

    it("a tab that goes elsewhere from the window in front leaves the keys to the document beside it", async () => {
        const w = await openWin(pdf.A, pdf.B), a = tabOf(w, pdf.A), b = tabOf(w, pdf.B), had = a.reader;
        wv._wvWTSwitch(w, b.id);
        assert.isOk(await wvT.waitFor(() => { if (front() === w) return true; w.focus(); return null; }, 6000, 100), "fixture: the window in front");
        let asked = 0;
        a.reader = { __proto__: had, _internalReader: { focus() { asked++; } } };
        try { wv._wvWTCloseTab(w, b.id, { noHistory: true }); } finally { a.reader = had; }
        assert.strictEqual(w._wvWT.activeId, a.id, "fixture: A shown");
        assert.deepEqual([w.document.activeElement === a.browser, asked], [true, 1], "its page has the keyboard, and in it the document");
    });

    it("Shift+click on a link brings the other window with the document itself shown, not another tab", async () => {
        // The second window is B's own: asked for A, Zotero 10 gives the window A is open in.
        const one = await openWin(pdf.A), two = await openWin(pdf.B, pdf.A);
        const r = tabOf(one, pdf.A).reader;
        r._wvDupReader = tabOf(two, pdf.A).reader;
        assert.strictEqual(two._wvWT.activeId, tabOf(two, pdf.B).id, "fixture: B shown in the second window");
        await wv._wvOpenInDupWindow(r, { pageIndex: 0 });
        assert.lengthOf(readerWins(), 2, "fixture: no third window");
        assert.strictEqual(two._wvWT.activeId, tabOf(two, pdf.A).id, "A shown, where the place is");
    });

    it("Enter on a button of the tabs list is that button's; in the search box it opens the row", async () => {
        const w = await openWin(pdf.A, pdf.B), panel = wv._wvWTEnsureTabListPanel(w), list = panel.querySelector("#wv-wtl-list");
        const row = w.document.createElementNS("http://www.w3.org/1999/xhtml", "div");
        row.className = "row";
        row.setAttribute("data-wv-home", "true");
        let opened = 0;
        row.addEventListener("click", () => { opened++; });
        list.replaceChildren(row);
        assert.deepEqual(wv._wvWTKbdRows(list), [row], "fixture: one row for the keys");
        const enter = (sel) => { const e = new w.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }); panel.querySelector(sel).dispatchEvent(e); return [e.defaultPrevented, opened]; };
        assert.deepEqual(["#wv-wtl-settings-btn", "#wv-wtl-filetype-btn", "#wv-wtl-clear-btn", "#wv-wtl-filter"].map(enter), [[false, 0], [false, 0], [false, 0], [true, 1]]);
    });

    it("what the Bookmarks panel of a reader window asks comes over that window", async () => {
        const w = await openWin(pdf.A), r = tabOf(w, pdf.A).reader, idoc = r._iframeWindow.document;
        /** @type {string[]} */
        const over = [];
        const own = Object.getOwnPropertyDescriptor(wv, "_bmPromptName");
        wv._bmPromptName = (x) => { over.push(x === w ? "the reader window" : x === Zotero.getMainWindow() ? "the library window" : "another"); return null; };
        try {
            await wv._wvReaderShowBmContextMenu(r, idoc, { target: idoc.body, clientX: 20, clientY: 20, preventDefault() {}, stopPropagation() {} });
            const label = Zotero.Weavero.lib.wvStr("weavero-menu-bm-new-folder");
            const it = await wvT.waitFor(() => [...idoc.querySelectorAll("*")].filter((e) => !e.children.length && e.textContent.trim() === label).pop(), 5000);
            assert.isOk(it, "fixture: New Folder is in the menu (" + label + ")");
            it.click();
            assert.isOk(await wvT.waitFor(() => over.length, 5000), "fixture: the name is asked");
        }
        finally { if (own) Object.defineProperty(wv, "_bmPromptName", own); else delete wv._bmPromptName; wv._wvCloseReaderBmContextMenu(idoc); }
        assert.deepEqual(over, ["the reader window"]);
    });

    it("Show in Library acts in the library window of now, not in the one there was when the reader window opened", async () => {
        Zotero.Prefs.set("weavero.readerItemPane", true);
        const w = await openWin(pdf.A), asked = [], was = Zotero.getMainWindow;
        assert.isFunction(w.ZoteroPane && w.ZoteroPane.selectItem, "fixture: the reader window has what Zotero's notes view calls");
        Zotero.getMainWindow = /** @type {any} */ (() => ({ ZoteroPane: { selectItem: (id) => { asked.push(id); } } }));
        try { w.ZoteroPane.selectItem(pdf.A.id); } finally { Zotero.getMainWindow = was; }
        assert.deepEqual(asked, [pdf.A.id]);
        // The two that go there by another way: the title's own menu, and Open in the Locate menu for a document not open here.
        asked.length = 0;
        Zotero.getMainWindow = /** @type {any} */ (() => ({ ZoteroPane: { buildFieldTransformMenu: () => { asked.push("title"); }, viewItems: (items) => { asked.push(items[0].id); } } }));
        try { w.ZoteroPane.buildFieldTransformMenu({ target: null }); await w.ZoteroPane.viewItems([pdf.B], null, {}); } finally { Zotero.getMainWindow = was; }
        assert.deepEqual(asked, ["title", pdf.B.id]);
    });

    it("the items to bookmark, asked from the Bookmarks panel, are picked over its window", async () => {
        const w = await openWin(pdf.A), r = tabOf(w, pdf.A).reader, idoc = r._iframeWindow.document, main = Zotero.getMainWindow();
        /** @type {string[]} */
        const over = [];
        const was = [w, main].map((x) => x.openDialog);
        const pick = (name) => (_url, _n, _f, io) => { over.push(name); io.deferred.resolve(); return null; };
        w.openDialog = pick("the reader window");
        main.openDialog = pick("the library window");
        const label = Zotero.Weavero.lib.wvStr("weavero-menu-bm-pick-item"), asked = async (n) => assert.isOk(await wvT.waitFor(() => over.length === n, 5000), "fixture: the items are asked, " + n);
        try {
            // The library's own menu, as its builder is given it: its entries under Add Library Bookmark.
            const subs = [];
            wv._wvReaderBuildLibCtxItems(r, idoc, { target: idoc.body }, () => {}, () => {}, () => {}, (_l, _i, kids) => { subs.push(...kids); });
            subs.find((k) => k.label === label).fn();
            await asked(1);
            // The + of the library's part.
            wv._wvShowReaderBmAddMenu(r, idoc, idoc.body, "library");
            const it = await wvT.waitFor(() => [...idoc.querySelectorAll("*")].filter((e) => !e.children.length && e.textContent.trim() === label).pop(), 5000);
            assert.isOk(it, "fixture: its entry that picks an item");
            it.click();
            await asked(2);
        }
        finally { w.openDialog = was[0]; main.openDialog = was[1]; wv._wvCloseReaderBmContextMenu(idoc); }
        assert.deepEqual(over, ["the reader window", "the reader window"]);
    });

    it("the item pane switched off leaves a note its tags and related items", async () => {
        Zotero.Prefs.set("weavero.readerItemPane", true);
        const w = await openWin(pdf.A), r = tabOf(w, pdf.A).reader;
        assert.isOk(w.document.getElementById("wv-reader-pane-style"), "fixture: the pane's sheet, which hides them");
        Zotero.Prefs.set("weavero.readerItemPane", false);
        wv._ensureReaderWindowItemPane(r);
        assert.isNull(w.document.getElementById("wv-reader-pane"), "fixture: the pane is gone");
        assert.isNull(w.document.getElementById("wv-reader-pane-style"), "so is its sheet");
        Zotero.Prefs.set("weavero.readerItemPane", true);
        wv._ensureReaderWindowItemPane(r);
        assert.isOk(w.document.getElementById("wv-reader-pane-style"), "both back");
    });

    it("the item pane switched off while it is folded away takes its button out of the toolbar (02-11A n. 6)", async () => {
        Zotero.Prefs.set("weavero.readerItemPane", true);
        const w = await openWin(pdf.A), r = tabOf(w, pdf.A).reader;
        const button = () => r._iframeWindow.document.querySelector(".toolbar .context-pane-toggle");
        const details = w.document.getElementById("wv-reader-item-details");
        assert.isOk(details, "fixture: the pane");
        details._collapsed = true;
        assert.isOk(await wvT.waitFor(button, 5000, 50), "fixture: folded away, its button in the toolbar");
        Zotero.Prefs.set("weavero.readerItemPane", false);
        wv._ensureReaderWindowItemPane(r);
        assert.isNull(w.document.getElementById("wv-reader-pane"), "fixture: the pane is gone");
        await wvT.waitFor(() => !button(), 1500, 50);
        assert.isNull(button(), "no button that opens nothing");
        // On again: open, as at first, and folded away it has its button.
        Zotero.Prefs.set("weavero.readerItemPane", true);
        wv._ensureReaderWindowItemPane(r);
        const again = w.document.getElementById("wv-reader-item-details");
        assert.deepEqual([!!again, !!(again && again._collapsed), !!button()], [true, false, false], "back, open");
        again._collapsed = true;
        assert.isOk(await wvT.waitFor(button, 5000, 50), "its button again");
    });

    // What a disable or an update runs on each open reader (index.ts destroy); the pane itself goes with the window's strip.
    it("so does Weavero stopped while it is folded away", async () => {
        Zotero.Prefs.set("weavero.readerItemPane", true);
        const w = await openWin(pdf.A), r = tabOf(w, pdf.A).reader;
        const button = () => r._iframeWindow.document.querySelector(".toolbar .context-pane-toggle");
        w.document.getElementById("wv-reader-item-details")._collapsed = true;
        assert.isOk(await wvT.waitFor(button, 5000, 50), "fixture: folded away, its button in the toolbar");
        wv._wvReaderPageTeardown(r);
        await wvT.waitFor(() => !button(), 1500, 50);
        assert.isNull(button());
    });
});
