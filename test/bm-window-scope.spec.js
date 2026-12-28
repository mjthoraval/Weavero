/* global describe, it, before, after, afterEach, assert, Zotero, Services, Components */

// The bookmarks' library surfaces act on THEIR OWN window (bookmarks-layouts plan, section C, "Shared defects to
// fix FIRST", 2026-12-05; design skill 3.4: "a control acts on its own window, never on Zotero.getMainWindow() or
// the focused one"). Every bookmarks layout inherits these paths:
// (a) the dropdown opens in the window of the button pressed, not in the newest main window;
// (b) every library view's collections toolbar has its Bookmarks button (Zotero 11: one per library tab), not
//     only the window's first;
// (c) each main window keeps its own collections-menu entry and library-row drag source (a second window's
//     wiring no longer takes the first window's away);
// (d) a drag over the bookmarks list reads the list's own window, never the newest main window.
//
// Window B is opened by the spec and closed at the end; the first window keeps the focus (tests.md). Nothing in
// the library changes; the runner's bookmarks.json is not written.
//
// The layout: (a) to (c) drive the Bookmarks button, so they run under "As in v1.2.5" (v125), where the button is
// drawn; the default since 2026-12-06, the tabs, keeps it in the DOM but hidden (bm-layout-tabs.ts). (d) needs a list
// in the column: the tabs, on their Bookmarks view in both windows.

describe("Weavero — the bookmarks' library surfaces act on their own window", function () {
    this.timeout(90000);
    let wv, A, B, layoutHad;
    const BTN = "wv-bookmarks-toolbar-button";
    const POPUP = "wv-bookmarks-popup";
    const LAYOUT = "weavero.bookmarksLayout";

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_openBookmarksPopup", "_bmHidePopup", "_setupBookmarksToolbarButton", "_getEnableLibraryBookmarks"]) wvT.method(m);
        A = Zotero.getMainWindow();
        assert.isTrue(!!wv._getEnableLibraryBookmarks(), "fixture: the library bookmarks on (default)");
        layoutHad = Services.prefs.getBranch("extensions.zotero.").prefHasUserValue(LAYOUT) ? Zotero.Prefs.get(LAYOUT) : undefined;
        Zotero.Prefs.set(LAYOUT, "v125");
        B = await wvT.openMainWindow();
        assert.ok(B, "fixture: a second main window");
        try { A.focus(); } catch (e) {}
        // B's wiring (the table's "bookmarks-toolbar-button" entry) has put its button.
        const ok = await wvT.waitFor(() => !!B.document.getElementById(BTN), 15000);
        assert.ok(ok, "fixture: window B has its Bookmarks button");
    });

    after(async function () {
        try { wv._bmHidePopup(A); } catch (e) {}
        try { if (B && !B.closed) wv._bmHidePopup(B); } catch (e) {}
        try { if (B && !B.closed) B.close(); } catch (e) {}
        await wvT.waitFor(() => !B || B.closed, 10000);
        try { if (layoutHad === undefined) Zotero.Prefs.clear(LAYOUT); else Zotero.Prefs.set(LAYOUT, layoutHad); } catch (e) {}
        try { A.focus(); } catch (e) {}
    });

    // (a) bookmarks.ts _openBookmarksPopup took Zotero.getMainWindow(): with B the newest window, A's button
    // opened the dropdown in B.
    it("(a) the dropdown opens in the window of the button pressed, whichever window is the newest", async () => {
        // The premise, B the newest main window, is pinned: the runner's window order follows its focus, and the
        // `before`'s A.focus() made A the most recent one (bmlT4: the premise check failed, and chai threw
        // NS_ERROR_NOT_AVAILABLE while printing a window, so the failure had no message on both legs: bmlT2 J,
        // bmlT3 T3). With getMainWindow() answering B, code that reads it instead of the button's window opens in B.
        // Never compare windows with chai's equal family: its message inspects the window and throws.
        const gmw = Zotero.getMainWindow;
        Zotero.getMainWindow = () => B;
        try {
            const btnA = A.document.getElementById(BTN);
            assert.ok(btnA, "window A's button");
            wv._openBookmarksPopup(btnA);
            try {
                assert.ok(A.document.getElementById(POPUP), "the dropdown in A");
                assert.isNull(B.document.getElementById(POPUP), "nothing in B");
            }
            finally { wv._bmHidePopup(A); }
            assert.isNull(A.document.getElementById(POPUP), "closed again");
            const btnB = B.document.getElementById(BTN);
            assert.ok(btnB, "window B's button");
            Zotero.getMainWindow = () => A;
            wv._openBookmarksPopup(btnB);
            try {
                assert.ok(B.document.getElementById(POPUP), "B's button: the dropdown in B");
                assert.isNull(A.document.getElementById(POPUP), "nothing in A");
            }
            finally { wv._bmHidePopup(B); }
        }
        finally { Zotero.getMainWindow = gmw; }
    });

    // r3-bookmarks 7 (2026-12-23): one record for the whole plugin held the open dropdown's listeners, so the second
    // window's dropdown took the first one's place in it.
    describe("(a2) each window's dropdown has its own Escape and outside press", () => {
        /** Escape in window `w`: was it taken? */
        const escape = (w) => !w.document.documentElement.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
        const isOpen = (w) => !!w.document.getElementById(POPUP);
        const open = (w) => { wv._openBookmarksPopup(w.document.getElementById(BTN)); assert.isTrue(isOpen(w), "open"); };

        afterEach(() => { for (const w of [A, B]) if (isOpen(w)) wv._bmHidePopup(w); });

        it("closing window A's dropdown leaves window B's closing on Escape, and A's Escape free", () => {
            assert.deepEqual([escape(A), escape(B)], [false, false], "fixture: nobody takes Escape");
            open(A); open(B);
            wv._bmHidePopup(A);
            assert.isTrue(isOpen(B), "B's stays open");
            assert.isFalse(escape(A), "A's dropdown is closed: Escape is not taken there");
            assert.isTrue(escape(B), "B's takes Escape");
            assert.isFalse(isOpen(B), "and closes");
            assert.isFalse(escape(B));
        });

        it("Weavero turned off with the dropdown open takes its key listener away", () => {
            open(A);
            // What destroy() runs, then its strip of Weavero's nodes.
            for (const off of Array.from(wv._wvDismissOffs || [])) off();
            A.document.getElementById(POPUP).remove();
            assert.isFalse(escape(A), "Escape is free");
        });

        // Found by zz-reload-listeners.spec.js (2026-12-23): taken off on popuphidden only, which does not come for a
        // panel that is taken out of the document.
        it("a window resize fits the open dropdown; nothing listens for it once the dropdown is gone, however it went", async () => {
            const els = Components.classes["@mozilla.org/eventlistenerservice;1"].getService(Components.interfaces.nsIEventListenerService);
            const scope = Components.utils.getGlobalForObject(wv._wvWireTag);
            const resizes = () => els.getListenerInfoFor(A).filter((l) => {
                try { return l.type === "resize" && Components.utils.getGlobalForObject(l.listenerObject) === scope; } catch (e) { return false; }
            }).length;
            const n = resizes();
            open(A);
            assert.strictEqual(resizes(), n + 1, "fixture: listens while open");
            const inner = A.document.getElementById(POPUP).firstElementChild;
            assert.ok(await wvT.waitFor(() => !!inner.style.maxHeight, 5000), "fitted at its opening");
            inner.style.maxHeight = "";
            A.dispatchEvent(new A.Event("resize"));
            assert.match(inner.style.maxHeight, /^\d/, "fitted again");
            wv._bmHidePopup(A);
            assert.strictEqual(resizes(), n, "closed");
            open(A);
            wv._bmHidePopup(A);
            assert.strictEqual(resizes(), n, "closed at once");
            open(A);
            for (const off of Array.from(wv._wvDismissOffs || [])) off();
            A.document.getElementById(POPUP).remove();
            assert.strictEqual(resizes(), n, "Weavero turned off with the dropdown open");
        });
    });

    // (b) bookmarks.ts _setupBookmarksToolbarButton looked up doc.getElementById("zotero-collections-toolbar"):
    // the window's first library view only, though the wiring entry runs per view.
    it("(b) every library view's collections toolbar has its own Bookmarks button (Zotero 11's library tabs; Zotero 10's one pane)", async function () {
        const doc = A.document;
        const bars = () => Array.from(doc.querySelectorAll("[id^='zotero-collections-toolbar']"));
        const btnIn = (bar) => bar.querySelector(":scope > .wv-bm-tb-button");
        if (!wvT.nativeWindows() || typeof A.ZoteroPane.newLibraryTab !== "function") {
            assert.lengthOf(doc.querySelectorAll(".wv-bm-tb-button"), 1, "Zotero 10: the one collections toolbar's");
            assert.ok(btnIn(bars()[0]), "in that toolbar");
            return;
        }
        const T = A.Zotero_Tabs;
        const had = new Set(T._tabs.map(t => t.id));
        await A.ZoteroPane.newLibraryTab();
        const t2 = await wvT.waitFor(() => T._tabs.find(t => !had.has(t.id) && String(t.type).startsWith("library")) || null, 10000);
        assert.ok(t2, "fixture: a second library tab");
        try {
            T.select(t2.id);
            const view = await wvT.waitFor(() => { const v = A.ZoteroPane.getLibraryView(t2.id); return v && v.loaded && v.collectionsView ? v : null; }, 15000);
            assert.ok(view, "fixture: its view");
            const bar2 = view.getElement("zotero-collections-toolbar");
            const b2 = await wvT.waitFor(() => btnIn(bar2), 10000, 100);
            assert.ok(b2, "the second library tab's toolbar has its button");
            assert.notEqual(b2.id, "wv-bookmarks-toolbar-button", "its id carries the view's suffix (ids stay unique)");
            const ids = Array.from(doc.querySelectorAll(".wv-bm-tb-button")).map(b => b.id);
            assert.equal(new Set(ids).size, ids.length, "no two buttons share an id: " + ids.join(", "));
            for (const bar of bars()) assert.isAtMost(bar.querySelectorAll(":scope > .wv-bm-tb-button").length, 1, bar.id + ": one button");
            // Its button opens the dropdown in its window (a).
            wv._openBookmarksPopup(b2);
            try { assert.ok(doc.getElementById(POPUP), "the second view's button opens the dropdown"); }
            finally { wv._bmHidePopup(A); }
        }
        finally {
            try { T.close(t2.id); } catch (e) {}
            await wvT.waitFor(() => !A.ZoteroPane.getLibraryView(t2.id) && !doc.getElementById(t2.id), 8000);
        }
    });

    // (c) bookmarks.ts kept the collections-menu entry's listeners and the library-row drag source in ONE
    // plugin-wide slot each (_collectionBookmarkMenuHandlers, _libraryDragSource): wiring window B took
    // window A's away.
    it("(c) each window keeps its collections-menu entry and its library-row drag source after another window is wired", async () => {
        const L = Zotero.Libraries.userLibraryID;
        for (const w of [A, B]) {
            // Wire B again, as a new window or a setting change does, then check A too.
            wv._teardownBookmarksToolbarButton(B);
            wv._setupBookmarksToolbarButton(B);
            await wvT.waitFor(() => !!B.document.querySelector(".wv-bm-tb-button"), 8000);
            await w.ZoteroPane.collectionsView.selectLibrary(L);
            const menu = w.document.getElementById("zotero-collectionmenu");
            assert.ok(menu, "fixture: the collections menu");
            menu.dispatchEvent(new w.Event("popupshowing"));
            try {
                // The entry is made for the row selected at that moment: a red says which one that was.
                const cv = w.ZoteroPane.collectionsView, tr = cv && cv.selectedTreeRow;
                assert.ok(w.document.getElementById("wv-collectionmenu-bookmark"),
                    (w === A ? "window A" : "window B") + ": the menu's Bookmark entry is there after B was wired; row selected: "
                    + (tr ? tr.type + " " + tr.id : "none") + ", rows " + (cv ? cv.rowCount : "no tree") + ", index " + (cv && cv.selection ? cv.selection.focused : "?"));
            }
            finally { menu.dispatchEvent(new w.Event("popuphidden")); }
            assert.isNull(w.document.getElementById("wv-collectionmenu-bookmark"), "the entry goes with the menu");
            // My Library's own row, by its index: the first `.row` in the DOM is whichever row the windowed list
            // appended first, not row 0, once the tree has scrolled (full gate mtrial2 Z10, after
            // bm-layout-tree.spec.js: '' for window A, green alone).
            const t = w.ZoteroPane.collectionsView;
            const li = t.getRowIndexByID("L" + L);
            assert.isNumber(li, "fixture: My Library's row in the tree");
            t.ensureRowIsVisible(li);
            const row = await wvT.waitFor(() => { try { return t.tree._jsWindow.getElementByIndex(li) || null; } catch (e) { return null; } }, 4000, 50);
            assert.ok(row, "fixture: My Library's row drawn");
            const dt = new w.DataTransfer();
            row.dispatchEvent(new w.DragEvent("dragstart", { bubbles: true, cancelable: true, dataTransfer: dt }));
            assert.equal(dt.getData("weavero/library"), String(L),
                (w === A ? "window A" : "window B") + ": a library row's drag carries the library (its window's drag source)");
        }
    });

    // (d) bookmarks-pane.ts _wvBmpDragOver / _wvBmpDrop fell back to Zotero.getMainWindow() when the list's
    // window could not be read: a drag would have read (and moved) the newest window's dragged bookmark.
    it("(d) a drag over the bookmarks list reads the list's own window; with no list it is refused, never sent to the newest window", async function () {
        for (const m of ["_wvBmpDragOver", "_wvBmpDrop", "_wvBmpOn", "_wvBmpSetTab", "_bmInit", "_bmPersistSilent"]) wvT.method(m);
        // The tabs, on their Bookmarks view in both windows: the list in the column.
        Zotero.Prefs.set(LAYOUT, "tabs");
        for (const w of [A, B]) wv._wvBmpSetTab(w, "bookmarks");
        if (!wv._wvBmpOn()) wvT.absent("a bookmarks list in the shown layout (the tabs)");
        await wv._bmInit();
        const saved = JSON.parse(JSON.stringify(wv._bmDoc.bookmarks));
        const now = new Date().toISOString();
        wv._bmDoc.bookmarks.splice(0, wv._bmDoc.bookmarks.length,
            { id: "wvws-f1", type: "folder", name: "WVWS One", created: now, children: [] },
            { id: "wvws-f2", type: "folder", name: "WVWS Two", created: now, children: [] });
        await wv._bmPersistSilent();
        try {
            const listOf = (w) => w.document.querySelector(".wv-bmpane .wv-bmp-list");
            const rowIn = (w, id) => { const l = listOf(w); return l ? l.querySelector(".wv-bmp-row[data-wv-bm-id='" + id + "']") : null; };
            for (const w of [A, B]) wv._wvBmpRender(w, true);
            const ok = await wvT.waitFor(() => rowIn(A, "wvws-f2") && rowIn(B, "wvws-f2"), 8000);
            assert.ok(ok, "fixture: both windows list the two folders");
            const ev = (types) => ({
                dataTransfer: { types, dropEffect: "", getData: () => "" },
                clientX: 0, clientY: 0, shiftKey: false, metaKey: false,
                preventDefault() { this.prevented = true; }, stopPropagation() {},
            });
            // A's drag of folder 1 (its dragstart records it for A), B the newest window.
            const r1 = rowIn(A, "wvws-f1");
            r1.dispatchEvent(new A.DragEvent("dragstart", { bubbles: true, cancelable: true, dataTransfer: new A.DataTransfer() }));
            const e1 = ev(["weavero/bookmark"]);
            const took = wv._wvBmpDragOver(rowIn(A, "wvws-f2"), e1, listOf(A));
            if (wv._wvReaderBmSortMode("library") === "manual") {
                assert.isTrue(took, "A's list takes A's own drag (A's dragged bookmark read from A)");
                assert.isTrue(!!e1.prevented, "accepted");
            }
            assert.isNull(listOf(B).querySelector(".wv-bmp-drop-before, .wv-bmp-drop-after, .wv-bmp-drop-on"), "nothing marked in B");
            r1.dispatchEvent(new A.DragEvent("dragend", { bubbles: true }));
            // No list, no row: no window to act in -- refused.
            const e2 = ev(["weavero/bookmark"]);
            assert.isFalse(wv._wvBmpDragOver(null, e2, null), "dragover with no list: refused");
            assert.isFalse(await wv._wvBmpDrop(null, ev(["weavero/bookmark"]), null), "drop with no list: refused");
            assert.deepEqual(wv._bmDoc.bookmarks.map(b => b.id), ["wvws-f1", "wvws-f2"], "nothing moved");
        }
        finally {
            wv._bmDoc.bookmarks.splice(0, wv._bmDoc.bookmarks.length, ...saved);
            await wv._bmPersistSilent();
            for (const w of [A, B]) { try { if (w && !w.closed) wv._wvBmpSetTab(w, "collections"); } catch (e) {} }
            Zotero.Prefs.set(LAYOUT, "v125");
        }
    });
});
