/* global describe, it, before, after, afterEach, assert, Zotero, Services, wvT */

// zotero#6035 (native multiple windows and library tabs): a Zotero with
// `Zotero.Prefs.setForWindow` brings its own windows, and Weavero's stand down
// (MJT 2026-11-06, the measured breaks in the upstream-collision checklist):
// a tear-off closed the reader, a saved windows.json opened documents twice,
// Weavero's spawn left a tabless window on "Loading".
//
// The first half stubs the switch on, so it guards every Zotero the suite runs
// on. The second needs a real build of that work and is pending elsewhere.

describe("Weavero — native windows (zotero#6035)", () => {
    let wv, lib, win;
    const Z = /** @type {any} */ (Zotero);
    const realNative = wvT.nativeWindows();

    before(function () {
        wv = wvT.plugin();
        lib = wvT.lib();
        win = Zotero.getMainWindow();
        if (!wv || !lib) wvT.absent("!wv");
    });

    /** Run `fn` with the switch on, real or stubbed. */
    async function withNative(fn) {
        if (realNative) return fn();
        Z.Prefs.setForWindow = () => {};
        try { return await fn(); }
        finally { delete Z.Prefs.setForWindow; }
    }

    /** Run `fn` with plugin method `name` replaced; own-property safe. */
    async function withStub(host, name, stub, fn) {
        const own = Object.prototype.hasOwnProperty.call(host, name);
        const orig = host[name];
        host[name] = stub;
        try { return await fn(); }
        finally { if (own) host[name] = orig; else delete host[name]; }
    }

    it("the switch reads either of its two signs, nothing else", async () => {
        if (!realNative) {
            assert.isFalse(lib.wvNativeWindows(), "off on a Zotero without them");
            Z.Session.addClosedWindow = () => {};
            try { assert.isTrue(lib.wvNativeWindows(), "the session's sign alone"); }
            finally { delete Z.Session.addClosedWindow; }
        }
        await withNative(() => assert.isTrue(lib.wvNativeWindows(), "the prefs' sign"));
    });

    // The switch once read one name, which the merge removed: on the real commits
    // it stayed off, with no error, and every break was back. Whatever Zotero
    // renames next, a window with a library view and the switch off fails here.
    it("TRIPWIRE: the switch agrees with the library-view element", () => {
        const hasViews = !!(win.ZoteroPane.libraryView || win.document.querySelector("library-view"));
        assert.strictEqual(lib.wvNativeWindows(), hasViews, "Zotero's windows and the switch disagree: read lib/windows.ts");
    });

    it("a load whose window closed never leaves Zotero.getMainWindow() on that window", async () => {
        const real = Zotero.getMainWindow();
        let end;
        const gone = { closed: true };
        const load = wv._wvWithMainWindow(gone, () => new Promise((resolve) => { end = resolve; }));
        try { assert.notStrictEqual(Zotero.getMainWindow(), gone, "the closed window is not answered"); }
        finally {
            end();
            await load;
        }
        assert.strictEqual(Zotero.getMainWindow(), real, "and it is put back");
    });

    it("Multiple main windows is off, whatever the setting says", async () => {
        const before = wv._wvMultiMainOn();
        await withNative(() => assert.isFalse(wv._wvMultiMainOn()));
        assert.strictEqual(wv._wvMultiMainOn(), before, "back as it was");
    });

    it("the spawn opens nothing: no window, no flag, nothing queued", async () => {
        const q = (wv._wvDevSpawnQueue || []).length;
        const flag = !!wv._wvPendingDevWindow;
        let opened = 0;
        try {
            await withNative(() => withStub(Z, "openMainWindow", () => { opened++; }, () => {
                assert.isNull(wv._wvSpawnMainWindowStart({ tabs: [{ type: "library" }] }));
            }));
            assert.strictEqual(opened, 0, "Zotero's open not called");
            assert.strictEqual(!!wv._wvPendingDevWindow, flag, "the flag as it was");
            assert.strictEqual((wv._wvDevSpawnQueue || []).length, q, "the queue as it was");
        }
        finally {
            wv._wvPendingDevWindow = flag;
            if (wv._wvDevSpawnQueue) wv._wvDevSpawnQueue.length = q;
        }
    });

    it("windows.json stays as it is on disk: no save writes it", async () => {
        let writes = 0;
        const frozen = wv._wvWindowStoreFrozen, quitting = wv._wvQuitting;
        // The flush marks Zotero.Weavero as quitting too: left on, no window closed later in the run is
        // recorded (recently-closed-reopen.spec.js, red after this file on Zotero 11, 2026-12-23).
        const nsQuitting = Z.Weavero._quitting;
        try {
            await withNative(() => withStub(wv, "_wvWindowStoreWrite", () => { writes++; }, async () => {
                wv._wvWindowStoreFrozen = false;
                wv._wvQuitting = false;
                wv._wvWindowStoreSaveSync();
                wv._wvWindowStoreQuitFlush();
            }));
            assert.strictEqual(writes, 0);
        }
        finally {
            wv._wvWindowStoreFrozen = frozen;
            wv._wvQuitting = quitting;
            Z.Weavero._quitting = nsQuitting;
        }
    });

    it("every step of the startup restore stands down first thing", () => {
        for (const m of ["_wvWTLoadRestoreMap", "_wvRestoreAnchorTabs", "_wvBgRestoreStart", "_wvFocusShepherdStart",
            "_wvPreemptReaderWindowReopen", "_wvWindowStoreRestoreOrphanReaderWindows", "_wvWindowStoreRestoreUnclaimedReaderWindows",
            "_wvReconcileAnchorSessionTabs", "_wvEnablePullBackReaderTabs"]) {
            const head = wvT.src(m).slice(0, 400);
            assert.match(head, /wvNativeWindows\d*\(\)/, m);
        }
        assert.match(wvT.src("_wvWindowStoreRestoreDevWindows"), /_wvMultiMainOn\(\)/, "the extra windows, through the one switch");
    });

    it("the wiring table: Zotero's twins stay out, the rest is wired", async () => {
        const off = wv._wvMainWires().filter(e => e.nativeOff).map(e => e.id).sort();
        // advsearch-new-window is wired there too since 1.0.1-dev.2 (the port,
        // test/native-advsearch-window.spec.js): Shift+click is Zotero's, the
        // rest of its routes Weavero's.
        assert.deepEqual(off, ["collection-select-guard", "context-pane-guard", "itemdetails-tabselect", "items-cross-window-drop",
            "managed-window", "new-tab-shortcut", "new-window-shortcut", "tag-selector-class", "window-closing", "window-pane-prefs"]);
        const wires = wv._wvMainWires();
        const saved = wires.map(e => e.wire);
        const ran = new Set();
        try {
            for (const e of wires) e.wire = () => { ran.add(e.id); };
            await withNative(() => wv._wvWireMainWindow(win, "init"));
        }
        finally { wires.forEach((e, i) => { e.wire = saved[i]; }); }
        for (const id of off) assert.isFalse(ran.has(id), id + " wired");
        for (const id of ["loaduri-hook", "items-list-filter", "tree-click-delegate"]) assert.isTrue(ran.has(id), id + " not wired");
    });

    it("Zotero's reader-move hook stays Zotero's, and the old swap refuses", async () => {
        const hooks = { reader: async () => {} };
        const fake = { Zotero_Tabs: { tabHooks: { moveToNewWindow: hooks } } };
        const orig = hooks.reader;
        await withNative(async () => {
            wv._wvWrapMoveToNewWindowHook(fake);
            assert.strictEqual(hooks.reader, orig, "not wrapped");
            assert.isFalse(await wv._wvSwapTearOffToWindow(win, {}, 1), "nothing touched: the caller falls back");
        });
    });

    it("a tab moved to another window goes through Zotero's move", async () => {
        let moved = null;
        const src = { Zotero_Tabs: { _tabs: [], moveToWindow: async (id, w) => { moved = [id, w]; return "new-id"; } } };
        const tgt = { Zotero_Tabs: { _tabs: [] } };
        await withNative(() => wv._wvMoveTabToTarget(src, "tab-a", { win: tgt, isReader: false, groupId: null }));
        assert.deepEqual(moved, ["tab-a", tgt]);
    });

    it("the move takes the place of the drop, in the group too", async function () {
        let at = null, filed = null;
        const src = { Zotero_Tabs: { _tabs: [], moveToWindow: async (_id, _w, index) => { at = index; return "new-id"; } } };
        const tgt = { Zotero_Tabs: { _tabs: [] } };
        await withStub(wv, "_wvTabGroupAddTab", (_w, id, g, index) => { filed = [id, g, index]; }, () =>
            withNative(() => wv._wvMoveTabToTarget(src, "tab-a", { win: tgt, isReader: false, groupId: "g1", index: 2 })));
        assert.strictEqual(at, 2);
        assert.deepEqual(filed, ["new-id", "g1", 2]);
    });

    it("no new-window buttons in the move rows", async () => {
        const doc = win.document;
        await withNative(() => {
            const row = wv._wvNewWindowIconRow(doc, false, [
                { main: false, grp: false, tip: "New Reader Window", fn: () => {} },
                { main: true, grp: false, tip: "New Main Window", fn: () => {} },
            ]);
            assert.strictEqual(row.children.length, 0);
        });
    });

    it("a reader move and a move of no group open nothing", async () => {
        await withNative(async () => {
            await withStub(Z, "openMainWindow", () => { throw new Error("opened a window"); }, async () => {
                await wv._wvMoveTabsToNewReaderWindow(win, ["no-such-tab"]);
                await wv._wvTabGroupMoveToNewWindow(win, "no-such-group");
                await wv._wvMoveGroupToWindowAt("no-such-group", win, false, null);
            });
        });
    });

    // File: Zotero has New Tab and New Window there, so Weavero's window entries
    // stay hidden. File -> Researchers (pane.ts peopleEntry, branch people2) is
    // no window entry: it shows after Zotero's own New Window whenever People is
    // on -- this test, written before it, asserted EVERY File entry hidden and
    // failed on both Zotero 11 and 10 from the People merge on (people4,
    // 2026-11-24). Edit: Advanced Search in New Window stays (the port, MJT
    // 2026-11-07), shown where Zotero has the route, and the shortcut sits on
    // whichever line Settings gives it.
    it("File: Weavero's window entries stay hidden, Researchers follows its switch; Edit: Advanced Search in New Window shows, the shortcut follows the setting", async () => {
        if (!wv._wvMenubarMenus) wvT.absent("_wvMenubarMenus");
        const doc = win.document;
        const anchor = doc.getElementById("menu_advancedSearch");
        const popup = doc.createXULElement("menupopup");
        doc.documentElement.appendChild(popup);
        const show = (menu) => {
            const el = doc.createXULElement(menu.menuType === "separator" ? "menuseparator" : "menuitem");
            popup.appendChild(el);
            let vis = null;
            menu.onShowing(null, { menuElem: el, setVisible: (v) => { vis = v; } });
            return vis;
        };
        const key = anchor ? anchor.getAttribute("key") : null;
        const remap = Zotero.Prefs.get("weavero.advSearchShortcutNewWindow");
        try {
            await withNative(async () => {
                const isPeople = (m) => m.l10nID === "weavero-menu-file-people";
                // File -> Suggested Papers (pane.ts suggestedEntry): a tab too, with its own switch.
                const isSuggested = (m) => m.l10nID === "weavero-menu-file-suggested";
                // File -> Library Overview (pane.ts libOverEntry): the same.
                const isLibOver = (m) => m.l10nID === "weavero-lo-file";
                // The line above these pages (file-pages.ts wvFilePagesTop), the separator listed after them: shown with them.
                const all = wv._wvMenubarMenus.file, isPagesLine = (m) => m.menuType === "separator" && all.indexOf(m) > all.findIndex(isPeople);
                assert.lengthOf(all.filter(isPagesLine), 1, "the line above the pages");
                assert.isTrue(show(all.find(isPagesLine)), "the line above the pages shows with them");
                // New Tab, New Reader Window, New Main Window and their separator.
                const windowEntries = wv._wvMenubarMenus.file.filter((m) => !isPeople(m) && !isSuggested(m) && !isLibOver(m) && !isPagesLine(m));
                assert.isAtLeast(windowEntries.length, 4, "the window entries");
                for (const m of windowEntries) assert.isFalse(show(m), "File entry shown: " + (m.l10nID || m.menuType));
                const suggested = wv._wvMenubarMenus.file.find(isSuggested);
                assert.ok(suggested, "File -> Suggested Papers");
                for (const on of [true, false]) await wvT.withPref("weavero.suggestedTab", on, async () => { assert.strictEqual(show(suggested), on, "Suggested Papers follows its switch"); });
                const libOver = wv._wvMenubarMenus.file.find(isLibOver);
                assert.ok(libOver, "File -> Library Overview");
                for (const on of [true, false]) await wvT.withPref("weavero.libraryOverview", on, async () => { assert.strictEqual(show(libOver), on, "Library Overview follows its switch"); });
                const people = wv._wvMenubarMenus.file.find(isPeople);
                assert.ok(people, "File -> Researchers");
                // Only the pages: no entry for the papers citing the user's own, on their record's page (MJT 2026-12-31).
                assert.deepEqual(all.slice(all.indexOf(people)).map((m) => m.l10nID || m.menuType),
                    ["weavero-menu-file-people", "weavero-menu-file-suggested", "weavero-lo-file", "separator"]);
                for (const on of [true, false]) {
                    await wvT.withPref("weavero.enablePeople", on, async () => {
                        assert.strictEqual(!!wv._wvPeopleOn(), on, "People " + (on ? "on" : "off"));
                        assert.strictEqual(show(people), on, "Researchers " + (on ? "shown with People on" : "hidden with People off"));
                    });
                }
                if (!anchor) return;
                const zp = win.ZoteroPane;
                const run = async () => {
                    Zotero.Prefs.set("weavero.advSearchShortcutNewWindow", false);
                    assert.isTrue(show(wv._wvMenubarMenus.edit[0]), "Edit entry hidden");
                    assert.strictEqual(anchor.getAttribute("key"), "key_advancedSearch", "the setting off: the key on Zotero's line");
                    Zotero.Prefs.set("weavero.advSearchShortcutNewWindow", true);
                    assert.isTrue(show(wv._wvMenubarMenus.edit[0]));
                    assert.isNull(anchor.getAttribute("key"), "the setting on: the shortcut is the entry's");
                };
                if (typeof zp.openAdvancedSearchInNewWindow === "function") await run();
                else await withStub(zp, "openAdvancedSearchInNewWindow", () => null, run);
            });
        }
        finally {
            if (remap !== undefined) Zotero.Prefs.set("weavero.advSearchShortcutNewWindow", remap);
            if (anchor) { if (key == null) anchor.removeAttribute("key"); else anchor.setAttribute("key", key); }
            popup.remove();
            for (const el of doc.querySelectorAll("[data-wv-menubar='advsearchwin']")) { if (!el.closest("#main-menubar, menubar")) el.remove(); }
        }
    });

    it("the collection menu's Hide reads the rows Zotero built it for, not the selection", () => {
        assert.match(wvT.src("_wvHidBuildMenu"), /_wvHidMenuRows/);
    });

    it("a tab drag leaves the tear-off and the move between windows to Zotero", () => {
        const s = wvT.src("_wireTabBarDrag");
        assert.match(s, /!wvNativeWindows\d*\(\)[^;]*\(offWindow\d* \|\| outsideStrip\d*\)|\(offWindow\d* \|\| outsideStrip\d*\)[^;{]*!wvNativeWindows\d*\(\)/, "the tear-off gated");
        assert.match(s, /setData\("application\/x-weavero-tab-move"/, "still there for older Zotero");
    });

    describe("on a real native build", () => {
        let att, spare;

        before(async function () {
            if (!realNative) this.skip();
            this.timeout(60000);
            att = await wvT.createTestPDFItem("wv-native-windows");
            spare = Zotero.getMainWindows().length;
        });

        /** Close every window a test opened, the first stays. */
        async function closeExtras() {
            for (const w of Zotero.getMainWindows().slice(spare)) { try { w.close(); } catch (e) {} }
            await wvT.waitFor(() => Zotero.getMainWindows().length <= spare, 8000);
        }
        afterEach(async function () {
            if (!realNative) return;
            this.timeout(20000);
            for (const r of (Zotero.Reader._readers || []).slice()) wvT.closeReaderTab(r);
            await closeExtras();
        });
        after(async function () {
            if (att) await wvT.erase(att);
        });

        it("Ctrl+N's command: a window with its own library tab, wired by Weavero", async function () {
            this.timeout(30000);
            const opened = await Promise.resolve(win.ZoteroPane.newWindow());
            const w = opened || await wvT.waitFor(() => Zotero.getMainWindows().find(x => x !== win), 15000);
            assert.isOk(w, "a window");
            assert.isOk(await wvT.waitFor(() => w.ZoteroPane && w.ZoteroPane.libraryView && w.Zotero_Tabs._tabs.length === 1, 15000), "one library tab");
            assert.isNotOk(w._wvManagedWindow, "not one of Weavero's");
        });

        it("a torn-off reader lands in a window of its own, the same reader, once", async function () {
            this.timeout(45000);
            const r = await wvT.openReaderTab(att.id);
            assert.isOk(r, "the reader");
            const src = r._window;
            const tabID = r.tabID;
            src.Zotero_Tabs._onTabTearOff(tabID, 120, 120);
            const w = await wvT.waitFor(() => (r._window !== src ? r._window : null), 15000);
            assert.isOk(w, "the reader moved to another window");
            assert.notOk(src.Zotero_Tabs._tabs.some(t => t.id === tabID), "gone from the first");
            assert.strictEqual(Zotero.Reader._readers.filter(x => x.itemID === att.id).length, 1, "one reader");
            await wvT.sleep(1500);
            assert.isFalse(w.closed, "the window stays");
            assert.strictEqual(r._window, w, "and keeps it");
            // No library view, and Weavero's wiring all the same: the compact title bar
            // whole, its window buttons clear of the tab bar's (MJT 2026-11-07, they
            // overlapped), and the styles a window gets at load.
            const d = w.document;
            // macOS has no compact title bar (_applyCompactTitleBar returns
            // there: the system draws the window buttons and the menu bar).
            assert.strictEqual(!!w._wvCompactTitleBar, !!wv._getCompactTitleBarMain() && !Zotero.isMac, "the full setup, not the early hide alone");
            assert.isOk(await wvT.waitFor(() => d.querySelector("#wv-styles, style[id^='wv-'], link[href*='weavero']"), 5000), "Weavero's styles");
            const box = d.querySelector(".titlebar-buttonbox").getBoundingClientRect();
            for (const id of ["zotero-tb-tabs-menu", "zotero-tb-sync"]) {
                const b = d.getElementById(id).getBoundingClientRect();
                const apart = b.right <= box.left || b.left >= box.right || b.bottom <= box.top || b.top >= box.bottom;
                assert.isTrue(apart, id + " clear of the window buttons");
            }
        });

        it("a tab dropped into another window's list lands at its place, and the first window keeps the front", async function () {
            this.timeout(45000);
            // How long each window is waited for is written down, and when one comes forward after a move begins. At most 121 ms in
            // five runs (2026-12-27, Zotero 11, openbox, a load of 20 to 30); 2 s, so that a slow return is still caught.
            let began = Date.now();
            const came = (e) => globalThis.debug("[wv-test] front: the " + (e.currentTarget === win ? "first" : "other") + " window came forward " + (Date.now() - began) + " ms after the last move began");
            const inFront = async (x, what) => {
                const t0 = Date.now(), ok = await wvT.waitFor(() => Services.focus.activeWindow === x, 2000, 10);
                globalThis.debug("[wv-test] front: waited " + (Date.now() - t0) + " ms, " + what + (ok ? "" : ": NOT"));
                assert.isOk(ok, what);
            };
            // The reader first: Zotero opens it in the window used last.
            const r = await wvT.openReaderTab(att.id);
            assert.isTrue(r._window === win, "fixture: the reader is in the first window");
            const w = await Promise.resolve(win.ZoteroPane.newWindow()) || await wvT.waitFor(() => Zotero.getMainWindows().find(x => x !== win), 15000);
            assert.isTrue(!!(await wvT.waitFor(() => w.ZoteroPane && w.ZoteroPane.libraryView && w.Zotero_Tabs._tabs.length === 1, 15000)), "one library tab there");
            // A tab in each window for the place not to be the end.
            const note = new Zotero.Item("note");
            note.libraryID = Zotero.Libraries.userLibraryID;
            note.setNote("<p>WV-TEST drop place</p>");
            await note.saveTx();
            const last = [win, w].map(x => x.Zotero_Tabs.add({ type: "note-unloaded", title: "WV-TEST drop place", data: { itemID: note.id }, select: false }).id);
            for (const x of [win, w]) x.addEventListener("activate", came);
            try {
                const drop = async (noFocus) => {
                    const src = r._window, tgt = src === win ? w : win;
                    src.focus();
                    await inFront(src, "fixture: its window is in front");
                    // Zotero pins the first library tab, which keeps the start.
                    const index = tgt.Zotero_Tabs._getFirstUnpinnedIndex();
                    assert.isBelow(index, tgt.Zotero_Tabs._tabs.length, "fixture: a tab after that place");
                    began = Date.now();
                    await wv._wvMoveTabToTarget(src, r.tabID, { win: tgt, isReader: false, index, noFocus });
                    assert.isOk(await wvT.waitFor(() => r._window === tgt, 15000), "moved");
                    assert.strictEqual(tgt.Zotero_Tabs._tabs.findIndex(t => t.id === r.tabID), index, "at the place of the drop, not at the end");
                    await wvT.sleep(1000); // fixed-wait: the other window comes to the front late, under a window manager
                    return { src, tgt };
                };
                const a = await drop(true);
                await inFront(a.src, "the first window is still in front");
                const b = await drop(false);
                await inFront(b.tgt, "a move that asks for nothing brings the other window, as Zotero does");
                // A whole group, moved in the background too.
                const from = r._window, to = from === win ? w : win, g = wv._tabGroupCreate("WV-TEST front", "blue");
                wv._wvTabGroupSetStamp(from.Zotero_Tabs._tabs.find(t => t.id === r.tabID), g.id);
                from.focus();
                await inFront(from, "fixture: the group's window is in front");
                began = Date.now();
                await wv._wvTabGroupMoveNative(from, to, g.id, null, { noFocus: true });
                assert.isOk(await wvT.waitFor(() => r._window === to, 15000), "the group moved");
                await wvT.sleep(1000); // fixed-wait: as above
                await inFront(from, "a group: its first window is still in front");
            }
            finally {
                win.Zotero_Tabs.close([last[0]]);
                await closeExtras();
                for (const g of wv._tabGroupsGet().filter(x => x.name === "WV-TEST front")) wv._tabGroupDelete(g.id);
                await wvT.erase(note);
                // The window in front closed, a window manager may leave none there.
                win.focus();
                await inFront(win, "after the case: the first window").catch(() => {});   // ignored: written down, not asked for
                win.removeEventListener("activate", came);
            }
        });

        it("a second library tab is a library tab, and the library is still reached with the first one closed", async function () {
            this.timeout(45000);
            const w = await wvT.openMainWindow();
            const T = w.Zotero_Tabs;
            w.ZoteroPane.newLibraryTab();
            const second = await wvT.waitFor(() => T._tabs.find(t => t.id !== "zotero-pane" && t.type.startsWith("library")), 10000);
            assert.isOk(second, "a second library tab");
            assert.isTrue(lib.wvIsLibraryTabID(second.id));
            assert.isFalse(lib.wvIsLibraryTabID("no-such-tab"));
            T.close("zotero-pane");
            await wvT.waitFor(() => !T._tabs.some(t => t.id === "zotero-pane"), 5000);
            await Zotero.Reader.open(att.id, null, /** @type {any} */ ({ window: w }));
            const r = await wvT.waitFor(() => Zotero.Reader._readers.find(x => x.itemID === att.id), 10000);
            assert.strictEqual(r._window, w, "a reader to come back from, in that window");
            await wvT.waitFor(() => T.selectedID === r.tabID, 8000);
            lib.wvSelectLibraryTab(w);
            assert.isOk(await wvT.waitFor(() => T.isLibraryTab(T.selectedID), 8000), "on a library tab");
            assert.strictEqual(T.selectedID, second.id, "the one it has");
        });

        it("Show in Library from a window whose first library tab is closed", async function () {
            this.timeout(45000);
            const w = await wvT.openMainWindow();
            const T = w.Zotero_Tabs;
            w.ZoteroPane.newLibraryTab();
            const second = await wvT.waitFor(() => T._tabs.find(t => t.id !== "zotero-pane" && t.type.startsWith("library")), 10000);
            T.close("zotero-pane");
            await Zotero.Reader.open(att.id, null, /** @type {any} */ ({ window: w }));
            const r = await wvT.waitFor(() => Zotero.Reader._readers.find(x => x.itemID === att.id), 10000);
            await wvT.waitFor(() => T.selectedID === r.tabID, 8000);
            await wvT.waitFor(() => Zotero.getMainWindow() === w || (w.focus(), null), 5000, 100);
            const shown = /** @type {any} */ (Zotero.getMainWindow());
            wv._navigateToItem(att);
            assert.isOk(await wvT.waitFor(() => shown.Zotero_Tabs.isLibraryTab(shown.Zotero_Tabs.selectedID), 8000), "on the library");
            if (shown === w) assert.strictEqual(T.selectedID, second.id);
        });

        it("a library tab not shown yet: the jump waits for its view", async function () {
            this.timeout(45000);
            const w = await wvT.openMainWindow();
            const T = w.Zotero_Tabs;
            await Zotero.Reader.open(att.id, null, /** @type {any} */ ({ window: w }));
            await wvT.waitFor(() => Zotero.Reader._readers.find(x => x.itemID === att.id && x._window === w), 10000);
            w.ZoteroPane.newLibraryTab();
            const fresh = await wvT.waitFor(() => T._tabs.find(t => t.id !== "zotero-pane" && t.type.startsWith("library")), 10000);
            T.select(T._tabs.find(t => t.type.startsWith("reader")).id);
            await lib.wvOpenLibraryView(w);
            assert.isTrue(T.isLibraryTab(T.selectedID), "on a library tab");
            assert.isOk(w.ZoteroPane.collectionsView, "its view is there, " + (fresh && fresh.id));
        });

        it("a window with no library tab: the jump to the library opens one, and does not throw", async function () {
            this.timeout(45000);
            const r = await wvT.openReaderTab(att.id);
            const src = r._window;
            src.Zotero_Tabs._onTabTearOff(r.tabID, 120, 120);
            const w = await wvT.waitFor(() => (r._window !== src ? r._window : null), 15000);
            assert.isOk(w, "a window with the reader alone");
            lib.wvSelectLibraryTab(w);
            assert.isOk(await wvT.waitFor(() => w.Zotero_Tabs.isLibraryTab(w.Zotero_Tabs.selectedID), 8000), "a library tab there");
        });

        // Zotero's "main window unload" hook also comes when a window's LAST library tab
        // closes and the window stays open (zoteroPane.js unregisterLibraryView). Until
        // 1.0.5-dev.6 Weavero tore that open window down: its tab-bar observer went, and
        // pins, group chips and split marks stopped there (alignment review 2026-11-11,
        // seen live on 11.0-beta.4).
        // 11.0-beta.7 (zotero#6101): the unload hook comes at the window's real close
        // only, inside ZoteroPane.destroy(); no hook at the last library tab's close, so
        // no watch either -- a watch armed from inside destroy() would wait for an
        // `unload` already being dispatched (index.ts onMainWindowUnload).
        it("closing a window's last library tab keeps Weavero's wiring; its real close tears it down", async function () {
            this.timeout(45000);
            const viewHooks = lib.wvLibraryViewHooks();
            const w = await wvT.openMainWindow();
            const T = w.Zotero_Tabs;
            await Zotero.Reader.open(att.id, null, /** @type {any} */ ({ window: w }));
            await wvT.waitFor(() => Zotero.Reader._readers.find(x => x.itemID === att.id && x._window === w), 10000);
            assert.isOk(await wvT.waitFor(() => !!w._wvTabBarDecoMo, 8000), "fixture: the tab-bar observer");
            for (const t of T._tabs.filter(x => x.type.startsWith("library"))) T.close(t.id);
            await wvT.waitFor(() => !T._tabs.some(t => t.type.startsWith("library")), 5000);
            await wvT.sleep(1500);   // fixed-wait: betas 4-6 call the hook after an await
            assert.isFalse(w.closed, "the window stays, with its document");
            assert.isOk(w._wvTabBarDecoMo, "still wired");
            const watched = lib.wvListenKeys(w).some(k => k.key === "lazy:wvMainWindowCloseTeardown");
            if (viewHooks) assert.isFalse(watched, "11.0-beta.7+: no unload hook came, so no watch");
            else assert.isTrue(watched, "betas 4-6: its real close is watched");
            w.close();
            await wvT.waitFor(() => w.closed, 8000);
            await wvT.sleep(300);
            let left = null;
            try { left = w._wvTabBarDecoMo || null; } catch (e) {}
            assert.isNotOk(left, "torn down at the real close");
        });

        // 11.0-beta.7 (zotero#6101): onMainWindowLoad comes before any library view, so
        // the table's `views` entries were dropped there and only the 10-s poll after a
        // tab switch made up for them (2026-12-03). The views are wired from
        // onLibraryViewLoad now: with that poll stubbed out, a new window's first view
        // and a further library tab's view are both wired.
        it("a window's library views are wired when they load (onLibraryViewLoad), without the tab-switch poll", async function () {
            this.timeout(60000);
            if (!lib.wvLibraryViewHooks()) this.skip(); // version: onLibraryViewLoad is 11.0-beta.7's (zotero#6101)
            const tag = wv._wvWireTag();
            let w = null;
            try {
                await withStub(wv, "_wvLibraryViewSync", () => {}, async () => {
                    w = await wvT.openMainWindow();
                    assert.ok(w, "a new main window");
                    const first = w.ZoteroPane.libraryView;
                    assert.ok(await wvT.waitFor(() => first && first._wvViewWireTag === tag, 10000), "its first view, wired by the hook");
                    const before = new Set(w.ZoteroPane.libraryViews);
                    w.ZoteroPane.newLibraryTab();
                    const view = await wvT.waitFor(() => w.ZoteroPane.libraryViews.find(v => !before.has(v) && v.loaded) || null, 15000);
                    assert.ok(view, "a further library view, loaded");
                    assert.ok(await wvT.waitFor(() => view._wvViewWireTag === tag, 10000), "wired by the hook too");
                });
            }
            finally {
                if (w) { w.close(); await wvT.waitFor(() => w.closed, 8000); }
            }
        });

        // The table's entries that put something IN a library view, or read its elements:
        // at 11.0-beta.7's onMainWindowLoad a new window has no view yet, and an entry
        // marked neither `views` nor `perView` was never run again -- no filter bar, no
        // filter button, no tree observer in any window opened there, and the six others
        // below (2026-12-03). The test above reads the view's stamp only.
        const viewWiring = (w) => {
            const d = w.document, zp = w.ZoteroPane, v = zp.libraryView;
            const toolbarBtn = d.getElementById("wv-bookmarks-toolbar-button");
            return {
                "the filter bar, in the view": !!d.getElementById("wv-filter-bar") && v.contains(d.getElementById("wv-filter-bar")),
                "the filter button, in the view": !!d.getElementById("wv-filter-tb-button") && v.contains(d.getElementById("wv-filter-tb-button")),
                "the filter's tree observer": !!w._wvFilterTreeObserver,
                "the filter's view": w._wvFilterViewTab === v.tabID,
                "the item count's breakdown": (v.getElement("zotero-item-pane") || {})._wvCountWired === 1,
                "the collections tree's gestures": !!d._wvCollTreeWired,
                "the collections search toggle": !!d._wvCollSearchWired,
                "the drop on a library row": !!(zp.collectionsView && zp.collectionsView._wvOrigCanDropCheck),
                "the bookmarks button": !wv._getEnableLibraryBookmarks() || !!(toolbarBtn && v.contains(toolbarBtn)),
            };
        };
        const missingWiring = (w) => Object.entries(viewWiring(w)).filter(([, on]) => !on).map(([k]) => k);
        /** What the main window has is what is asked of another one (a setting off, an
         *  upstream fix in: not asked). */
        const asked = () => Object.keys(viewWiring(win)).filter((k) => !missingWiring(win).includes(k));

        it("a new window's library view gets what Weavero puts in a view: the filter, the gestures, the count", async function () {
            this.timeout(60000);
            for (const k of ["the filter bar, in the view", "the filter's tree observer", "the item count's breakdown", "the collections tree's gestures"]) {
                assert.include(asked(), k, "fixture: the main window has it");
            }
            const w = await wvT.openMainWindow();
            try {
                const want = asked();
                const ok = await wvT.waitFor(() => !missingWiring(w).some((k) => want.includes(k)), 10000);
                assert.ok(ok, "missing: " + missingWiring(w).filter((k) => want.includes(k)).join("; "));
            }
            finally {
                w.close();
                await wvT.waitFor(() => w.closed, 8000);
            }
        });

        it("the same in a window opened on a reader alone, once a library tab opens there", async function () {
            this.timeout(60000);
            const r = await wvT.openReaderTab(att.id);
            const src = r._window;
            src.Zotero_Tabs._onTabTearOff(r.tabID, 160, 160);
            const w = await wvT.waitFor(() => (r._window !== src ? r._window : null), 15000);
            assert.isOk(w, "a window with the reader alone");
            assert.isNotOk(w.ZoteroPane.libraryView, "no library view yet");
            await wvT.sleep(1500);   // fixed-wait: past the window's own wiring and its first retries
            w.ZoteroPane.newLibraryTab();
            assert.isOk(await wvT.waitFor(() => w.ZoteroPane.libraryView && w.ZoteroPane.libraryView.loaded, 15000), "a library view there");
            const want = asked();
            const ok = await wvT.waitFor(() => !missingWiring(w).some((k) => want.includes(k)), 10000);
            assert.ok(ok, "missing: " + missingWiring(w).filter((k) => want.includes(k)).join("; "));
        });

        // A window's only library tab closed, then a new one: no view was left, so Zotero
        // gives the new one the plain ids again (libraryView.js init). The marks on the
        // document said "wired", and the listeners were the closed tab's: no gestures, no
        // search toggle, and Ctrl+F clicked a button that was no longer there (2026-12-03).
        it("a library tab opened after the last one closed has the collection gestures and the search toggle", async function () {
            this.timeout(60000);
            const w = await wvT.openMainWindow();
            try {
                const d = w.document, T = w.Zotero_Tabs, ZP = w.ZoteroPane;
                const on = (target, fn) => [...Services.els.getListenerInfoFor(target)].some((l) => l.listenerObject === fn);
                const first = ZP.libraryView;
                assert.ok(await wvT.waitFor(() => d._wvCollTreeGestures && d._wvCollSearchKeyHandler, 10000), "fixture: the first tab is wired");
                const pane1 = first.getElement("zotero-collections-pane");
                const press1 = d._wvCollTreeGestures.onRightDown, key1 = d._wvCollSearchKeyHandler;
                assert.isTrue(on(pane1, press1), "fixture: the first tab's press listener");
                await Zotero.Reader.open(att.id, null, /** @type {any} */ ({ window: w }));
                assert.ok(await wvT.waitFor(() => Zotero.Reader._readers.find((x) => x.itemID === att.id && x._window === w), 10000), "fixture: a document keeps the window");
                for (const t of T._tabs.filter((x) => x.type.startsWith("library"))) T.close(t.id);
                assert.ok(await wvT.waitFor(() => !ZP.libraryViews.length && !pane1.isConnected, 8000), "no library view left");
                if (lib.wvLibraryViewHooks()) {
                    assert.isFalse(on(pane1, press1), "11.0-beta.7+: the press listener went with the view");
                    assert.isFalse(on(w, key1), "and the window's Ctrl+F listener");
                    assert.isNotOk(d._wvCollTreeWired || d._wvCollSearchWired, "and the marks");
                }
                ZP.newLibraryTab();
                const view = await wvT.waitFor(() => (ZP.libraryView && ZP.libraryView.loaded ? ZP.libraryView : null), 15000);
                assert.ok(view && view !== first, "a new library view");
                const pane = view.getElement("zotero-collections-pane");
                assert.strictEqual(pane.id, "zotero-collections-pane", "fixture: the plain ids again");
                const wired = await wvT.waitFor(() => d._wvCollTreeGestures && d._wvCollTreeGestures.onRightDown !== press1
                    && on(pane, d._wvCollTreeGestures.onRightDown), 10000);
                assert.ok(wired, "the gestures are on the new tab's pane");
                assert.ok(await wvT.waitFor(() => d._wvCollSearchKeyHandler && d._wvCollSearchKeyHandler !== key1, 5000), "a new Ctrl+F listener");
                assert.isFalse(on(pane1, press1) || on(w, key1), "the closed tab's listeners are off");
                assert.ok(on(w, d._wvCollSearchKeyHandler), "the new one is on");
                // Zotero 11 finishes the new tab after `loaded`: libraryView.js load() sets it,
                // then restores the tab's state (the collection selected again, the items
                // refreshed) -- a Ctrl+F in that window lost its box (red 3 runs of 4 in the
                // 13-file sequence m119x4, 2026-12-05). Wait for the tab as Zotero made it,
                // its restore, and one turn after, as merge-newest.spec.js / nondup.spec.js do.
                assert.ok(await wvT.waitFor(() => { const t = T._tabs.find((x) => x.id === T.selectedID); return !!t && t.type === "library"; }, 10000),
                    "fixture: the new tab is a library tab: " + JSON.stringify(T._tabs.map((x) => x.type)));
                if (typeof view.waitForLibraryTabState === "function") await view.waitForLibraryTabState();
                await wvT.sleep(0);
                // Ctrl+F itself, as collections-pane-toggle.spec.js does it.
                const field = view.getElement("zotero-collections-search"), sbtn = view.getElement("zotero-tb-collections-search");
                view.getElement(view.collectionsView.id).focus();
                assert.isTrue(pane.contains(d.activeElement), "fixture: the focus in the collections pane");
                const e = { key: "f", ctrlKey: !Zotero.isMac, metaKey: !!Zotero.isMac, shiftKey: false, altKey: false, prevented: 0, preventDefault() { this.prevented++; }, stopPropagation() {} };
                // An empty box closes when something else of its window takes the focus: a red here says what did, and from where.
                const t0 = Date.now(), trail = [], hear = (ev) => trail.push([Date.now() - t0, ev.type, (ev.target && (ev.target.id || ev.target.localName)) || "?", field.classList.contains("visible"), d.hasFocus(), String(new Error().stack).split("\n").slice(1, 6).map((x) => x.replace(/^.*\//, "")).join(" < ")].join(" "));
                for (const k of ["focusin", "focusout"]) w.addEventListener(k, hear, true);
                try {
                    d._wvCollSearchKeyHandler(e);
                    assert.strictEqual(e.prevented, 1, "Weavero's");
                    assert.ok(await wvT.waitFor(() => field.classList.contains("visible") && sbtn.getAttribute("open") === "true", 3000), "the box opens, the magnifier pressed: " + trail.join(" | "));
                }
                finally { for (const k of ["focusin", "focusout"]) w.removeEventListener(k, hear, true); }
                await wvT.sleep(400);   // fixed-wait: Zotero enables and focuses the box 250 ms after it opens
                sbtn.click();
                assert.ok(await wvT.waitFor(() => !field.classList.contains("visible"), 3000), "a second click closes it");
                // The rest of the view's wiring is there too.
                const want = asked();
                const ok = await wvT.waitFor(() => !missingWiring(w).some((k) => want.includes(k)), 10000);
                assert.ok(ok, "missing: " + missingWiring(w).filter((k) => want.includes(k)).join("; "));
            }
            finally {
                w.close();
                await wvT.waitFor(() => w.closed, 8000);
            }
        });

        // WV-TEMP-134330 on 11.0-beta.7: wired at onMainWindowLoad, before any view, it took
        // ZoteroPane's forwarder for the host -- Zotero's view never calls that one, and the
        // teardown, which looked at the view, left it there after a disable (2026-12-03).
        it("the Tag Selector fix is on each library view, never on ZoteroPane, and comes off every one", async function () {
            this.timeout(60000);
            const on = (o) => lib.wvWrapLayers(o, "setTagScope").some((l) => l.layer === "tagScopeRows");
            if (!on(win.ZoteroPane.libraryView)) this.skip(); // version: Zotero's own setTagScope fix is in
            const w = await wvT.openMainWindow();
            try {
                const ZP = w.ZoteroPane, first = ZP.libraryView;
                assert.ok(await wvT.waitFor(() => on(first), 10000), "the new window's view");
                ZP.newLibraryTab();
                const second = await wvT.waitFor(() => ZP.libraryViews.find((v) => v !== first && v.loaded) || null, 15000);
                assert.ok(second, "a further library view");
                assert.ok(await wvT.waitFor(() => on(second), 10000), "that one too");
                assert.isFalse(on(ZP), "never the forwarder");
                try {
                    wv._wvTeardownTagScopeRowsFix();
                    assert.deepEqual([first, second, ZP].map(on), [false, false, false], "torn down: the view in the back too");
                }
                finally { for (const x of [win, w]) wv._wvWireTagScopeRowsFix(x); }
            }
            finally {
                w.close();
                await wvT.waitFor(() => w.closed, 8000);
            }
        });

        // A window with no library view got the whole `load` pass twice on 11.0-beta.7:
        // from onMainWindowLoad, which comes for every window there, and again from
        // _wvWinStateOpened, written when the hook came only with a library view.
        it("a window opened on a reader alone is wired once", async function () {
            this.timeout(45000);
            const r = await wvT.openReaderTab(att.id);
            const src = r._window;
            const seen = [];
            const orig = wv._wvWireMainWindow;
            await withStub(wv, "_wvWireMainWindow", (x, path) => { if (path === "load") seen.push(x); return orig.call(wv, x, path); }, async () => {
                src.Zotero_Tabs._onTabTearOff(r.tabID, 180, 180);
                const w = await wvT.waitFor(() => (r._window !== src ? r._window : null), 15000);
                assert.isOk(w, "a window with the reader alone");
                await w.ZoteroPane.loadedPromise;
                await wvT.sleep(1500);   // fixed-wait: a second pass comes after loadedPromise
                assert.isNotOk(w.ZoteroPane.libraryView, "fixture: no library view");
                assert.strictEqual(seen.filter((x) => x === w).length, 1, "the load pass ran once");
                const watched = lib.wvListenKeys(w).some((k) => k.key === "lazy:wvMainWindowCloseTeardown");
                assert.strictEqual(watched, !lib.wvLibraryViewHooks(), "its close is the hook's on 11.0-beta.7+, the watch's before");
            });
        });

        it("a tab group in a window with no library tab shows its chip", async function () {
            this.timeout(45000);
            const r = await wvT.openReaderTab(att.id);
            const src = r._window;
            src.Zotero_Tabs._onTabTearOff(r.tabID, 140, 140);
            const w = await wvT.waitFor(() => (r._window !== src ? r._window : null), 15000);
            assert.isOk(w, "a window with the reader alone");
            assert.strictEqual(lib.wvFirstDocTab(w.Zotero_Tabs._tabs), 0, "its first tab is the document");
            // Every tab takes part, the library tab too (MJT 2026-11-10: a library
            // tab moves, groups and pins like any tab, library-tab-native.spec.js).
            assert.strictEqual(lib.wvFirstDocTab(src.Zotero_Tabs._tabs), 0, "the library tab is a tab like the others");
            const g = wv._tabGroupCreate("wv-native-window-group", wv._wvTabGroupNextColor());
            try {
                wv._wvTabGroupAddTab(w, r.tabID, g.id);
                assert.isOk(await wvT.waitFor(() => w.document.querySelector(".wv-tab-group-chip"), 8000), "the chip");
            }
            finally {
                wv._tabGroupsSet(wv._tabGroupsGet().filter(x => x.id !== g.id));
            }
        });

        it("what Zotero moved into the library view stays wired there", () => {
            const v = win.ZoteroPane.libraryView;
            assert.isOk(v && v._wvWraps && v._wvWraps.setTagScope, "WV-TEMP-134330, the Tag Selector's scope");
            assert.isTrue(Object.prototype.hasOwnProperty.call(v, "toggleAdvancedSearchState"), "the collapse to the quick search");
            assert.isOk(win.ZoteroPane.collectionsView._wvOrigCanDropCheck, "WV-TEMP-134361, the drop on a library row");
            assert.isTrue(wv._wvPinDeferNeeded(win.document.querySelector("#zotero-item-pane item-details")), "WV-TEMP-REG37, the pin set aside");
        });

        it("a window holding only a note is reached by the note sweeps", async function () {
            this.timeout(30000);
            const note = new Zotero.Item("note");
            note.libraryID = Zotero.Libraries.userLibraryID;
            note.setNote("<p>WV-TEST note-only window</p>");
            await note.saveTx();
            try {
                await Zotero.Notes.open(note.id, null, { openInWindow: true });
                const w = await wvT.waitFor(() => Zotero.getMainWindows().find(x => !x.ZoteroPane.libraryView && x.document.querySelector("note-editor")), 15000);
                assert.isOk(w, "a window with a note and no library view");
                // includes(), not assert.include: chai inspects the value it is given,
                // and printing a window or an element fails with no message.
                const ne = w.document.querySelector("note-editor");
                assert.isTrue(wv._wvNnAllEditors().includes(ne), "the note sweeps see its editor");
            }
            finally {
                await closeExtras();
                await wvT.erase(note);
            }
        });

        it("no deck window: a note opens in Zotero's own", () => {
            assert.isFalse(!!wv._getNoteOpenInDeckWindow());
        });

        it("Weavero's own window path is closed: nothing tabless opens", async function () {
            this.timeout(20000);
            const before = Zotero.getMainWindows().length;
            wv._wvOpenEmptyMainWindow();
            await wvT.sleep(1500);
            assert.strictEqual(Zotero.getMainWindows().length, before);
        });
    });
});
