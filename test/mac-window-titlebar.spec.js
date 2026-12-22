/* global describe, it, before, after, beforeEach, afterEach, assert, Zotero, Services, wvT */

// Issue #96 (macOS 27, Zotero 10.0.11, Weavero 1.3.9): "Open Note in New Window" showed the
// macOS traffic lights over Weavero's tab, Windows' minimise / maximise / close buttons at the
// right, a second centred title, and a hamburger whose submenus did not open. The main window
// (_applyCompactTitleBar) already left the title bar to macOS; reader and note windows did not.
// Now they do (index.ts _wvDrawsTitleBars): on macOS the window keeps its title bar, with nothing
// of Weavero's drawn in its place, and the tab strip is a row under it. Which window opens, and
// everything the tabs do, is the same on every system.
//
// Off macOS the test pretends to be there (Zotero.isMac true, put back after), on real windows
// (Zotero 9/10); on a real Mac (CI's macOS rows) only "off macOS it is drawn" is skipped. Zotero 11
// has no reader or note windows: a PDF or a note opened in a window is a main window there, so the
// second suite holds the same rule on main windows, on every Zotero, and on Zotero 11 on the very
// windows a PDF and a note open in.

// On macOS the page of a main, a reader and a note window first loads Firefox's macWindowMenu.js (zoteroPane.xhtml,
// reader.xhtml, note.xhtml: `if (Zotero.isMac)`), which Firefox packs for macOS alone (toolkit/content/jar.mn,
// XP_MACOSX). Elsewhere that load throws and the page's later scripts never run: the window stays empty, and a note's
// never says it is ready, with or without Weavero. An empty script stands in for it.
async function standInMacMenu(name) {
    if (Zotero.isMac) return async () => {};
    const file = PathUtils.join(PathUtils.tempDir, name);
    await IOUtils.writeUTF8(file, "");
    const chrome = Components.classes["@mozilla.org/addons/addon-manager-startup;1"].getService(Components.interfaces.amIAddonManagerStartup)
        .registerChrome(Services.io.newURI(PathUtils.toFileURI(file)), [["override", "chrome://global/content/macWindowMenu.js", PathUtils.toFileURI(file)]]);
    return async () => { chrome.destruct(); await IOUtils.remove(file, { ignoreAbsent: true }); };
}

describe("Weavero — macOS keeps its own title bar on reader and note windows (#96)", function () {
    this.timeout(90000);
    let wv, parent, pdf, note, saved, mine, macMenuGone;
    const PREFS = ["weavero.enableTabsAndWindows", "weavero.compactTitleBar", "weavero.compactTitleBarReader", "weavero.compactTitleBarNote", "weavero.noteOpenInDeckWindow"];
    const windowsOf = (type) => { const out = []; const en = Services.wm.getEnumerator(type); while (en.hasMoreElements()) out.push(en.getNext()); return out.filter((w) => !w.closed); };
    const newOnes = (type) => windowsOf(type).filter((w) => !mine.has(w));
    const realIsMac = Zotero.isMac;
    const fakeMac = (on) => { /** @type {any} */ (Zotero).isMac = on ? true : realIsMac; };
    const strip = (w) => w.document.querySelector(".wv-window-tabstrip");
    const readerOf = (w) => (Zotero.Reader._readers || []).find((r) => { try { return r._window === w; } catch (e) { return false; } }) || null;
    const restorePref = (p, v) => { if (v === undefined) { try { Zotero.Prefs.clear(p); } catch (e) {} } else Zotero.Prefs.set(p, v); };
    /** What is drawn at the top of a window. */
    const top = (w) => {
        const d = w.document, de = d.documentElement, mb = d.querySelector("menubar"), s = strip(w);
        return {
            tabs: s ? s.querySelectorAll(".wv-window-tab").length : 0,
            ownTitleBar: de.getAttribute("customtitlebar") !== "true",
            buttons: d.querySelectorAll(".wv-window-control").length,
            hamburger: !!d.querySelector(".wv-hamburger-btn"),
            menuBarHidden: !!mb && mb.getAttribute("wv-compact-hidden") === "true",
        };
    };
    const MAC = (tabs) => ({ tabs, ownTitleBar: true, buttons: 0, hamburger: false, menuBarHidden: false });
    const DRAWN = (tabs) => ({ tabs, ownTitleBar: false, buttons: 3, hamburger: true, menuBarHidden: true });
    /** The one new window of `type`, with `n` tabs in its strip, a second later. */
    const opened = async (type, n, what) => {
        const w = await wvT.waitFor(() => newOnes(type).find((x) => x.document.readyState === "complete" && top(x).tabs === n) || null, 20000, 100);
        assert.isOk(w, what + ": opened, with its strip: " + JSON.stringify(newOnes(type).map(top)));
        await wvT.sleep(1000);   // fixed-wait: Weavero's later passes over the window, which must draw no more
        return w;
    };
    const openPDF = async () => { await Zotero.Reader.open(pdf.id, null, { openInWindow: true }); return opened("zotero:reader", 1, "a PDF's window"); };
    const openNote = async (type) => { await Zotero.getMainWindow().ZoteroPane.openNote(note.id, { openInWindow: true }); return opened(type, 1, "a note's window"); };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        wvT.method("_wvOpenItemsInNewReaderWindow");
        macMenuGone = await standInMacMenu("wv-96-macWindowMenu-windows.js");
        saved = {};
        for (const p of PREFS) saved[p] = Zotero.Prefs.get(p);
        // The note's parent has a PDF: what a note's reader window is opened on (_wvPickNoteDeckAnchor).
        parent = await wvT.createItem("journalArticle", { title: "WV-TEST 96 parent" });
        pdf = await wvT.createTestPDFItem("wv-96-mac", { parentItemID: parent.id });
        note = new Zotero.Item("note");
        note.libraryID = Zotero.Libraries.userLibraryID;
        note.parentID = parent.id;
        note.setNote("<p>WV-TEST 96 note</p>");
        await note.saveTx();
        mine = new Set([...windowsOf("zotero:reader"), ...windowsOf("zotero:note")]);
    });

    beforeEach(() => { for (const p of PREFS) Zotero.Prefs.set(p, true); });

    afterEach(async function () {
        fakeMac(false);
        for (const w of [...newOnes("zotero:reader"), ...newOnes("zotero:note")]) { try { w.close(); } catch (e) {} }
        await wvT.waitFor(() => !newOnes("zotero:reader").length && !newOnes("zotero:note").length, 10000, 100);
        // Notes.open focuses the note's window editor when it still knows one, a closed window's too.
        await wvT.waitFor(() => !(/** @type {any} */ (Zotero).Notes._editorInstances || []).some((e) => e.viewMode === "window" && e.itemID === note.id), 10000, 100);
        try { wvT.purgeDeadReaders(); } catch (e) {}
    });

    after(async function () {
        if (saved) for (const p of PREFS) restorePref(p, saved[p]);
        if (macMenuGone) await macMenuGone();
        await wvT.erase(note, pdf, parent);
    });

    it("off macOS, the options on: Weavero draws the title bar of a PDF's window, a note's, and Zotero's own note window (the baseline)", async function () {
        if (realIsMac) this.skip();             // platform: PENDING_ALLOWLIST (000-helpers.spec.js)
        assert.deepEqual(top(await openPDF()), DRAWN(1), "a PDF's window");
        assert.deepEqual(top(await openNote("zotero:reader")), DRAWN(1), "a note's window");
        Zotero.Prefs.set("weavero.noteOpenInDeckWindow", false);
        for (const w of newOnes("zotero:reader")) w.close();
        assert.deepEqual(top(await openNote("zotero:note")), DRAWN(1), "Zotero's note window");
    });

    it("on macOS, a PDF's window: its own title bar, the strip a row under it, no button of the title bar's", async () => {
        fakeMac(true);
        const w = await openPDF();
        assert.deepEqual(top(w), MAC(1));
        assert.isOk(strip(w).querySelector(".wv-window-tablist-btn") && strip(w).querySelector(".wv-window-newtab-btn"), "the strip's own two buttons are there");
        assert.isAbove(strip(w).getBoundingClientRect().height, 20, "the row is laid out");
    });

    it("on macOS, Open Note in New Window: the same window as elsewhere, one tab in the row", async () => {
        fakeMac(true);
        const w = await openNote("zotero:reader");
        assert.deepEqual(top(w), MAC(1));
        assert.deepEqual(w._wvWT.tabs.map((t) => t.itemID), [note.id], "the note alone");
    });

    it("on macOS, Zotero's own note window (Open Notes in Tab Windows off): the same", async () => {
        fakeMac(true);
        Zotero.Prefs.set("weavero.noteOpenInDeckWindow", false);
        const w = await openNote("zotero:note");
        assert.deepEqual(top(w), MAC(1));
        assert.isNull(w.document.getElementById("wv-note-menubar-styles"), "the menu bar is left as Zotero has it");
    });

    it("on macOS, a PDF and a note in one window: two tabs, a click goes from one to the other", async () => {
        fakeMac(true);
        await wv._wvOpenItemsInNewReaderWindow([{ itemID: pdf.id, isNote: false }, { itemID: note.id, isNote: true }]);
        const w = await opened("zotero:reader", 2, "the window of two");
        assert.deepEqual(top(w), MAC(2));
        const active = () => { const st = w._wvWT; const t = st.tabs.find((x) => x.id === st.activeId); return t && t.itemID; };
        for (const it of [note, pdf]) {
            const i = w._wvWT.tabs.findIndex((t) => t.itemID === it.id);
            wv._wvWTSwitch(w, w._wvWT.tabs[i].id);
            assert.isOk(await wvT.waitFor(() => (active() === it.id ? true : null), 8000, 50), "switched to " + (it === note ? "the note" : "the PDF"));
        }
        assert.deepEqual(top(w), MAC(2), "after the switches");
    });

    it("on macOS, the option turned off: the strip goes, the window's title bar as it was, and the Move to Tab button is there", async () => {
        fakeMac(true);
        const w = await openPDF();
        Zotero.Prefs.set("weavero.compactTitleBarReader", false);
        const r = readerOf(w);
        wv._ensureReaderWindowTabStrip(r);
        assert.deepEqual(top(w), MAC(0));
        wv._wvSyncReaderMoveButton(r);
        assert.isOk(r._iframeWindow.document.querySelector(".wv-reader-to-tab"), "the button");
    });
});

describe("Weavero — macOS keeps its own title bar on main windows, and on what opens in one (#96)", function () {
    this.timeout(120000);
    let wv, pdf, note, macMenuGone;
    const wins = [], saved = {};
    const PREFS = ["weavero.compactTitleBar", "weavero.compactTitleBarMain"];
    const realIsMac = Zotero.isMac;
    const fakeMac = (on) => { /** @type {any} */ (Zotero).isMac = on ? true : realIsMac; };
    // What Weavero's title bar changes in a window (pane.ts _applyCompactTitleBar, tabs.ts _wvEarlyHideTitleBar;
    // reader.ts's strip and buttons).
    const drawn = (w) => {
        const d = w.document, mb = d.getElementById("toolbar-menubar");
        return {
            applied: !!w._wvCompactTitleBar,
            buttonsMoved: !!d.querySelector("#zotero-title-bar .titlebar-buttonbox"),
            spacer: !!d.querySelector(".wv-titlebar-spacer[type='post-tabs']"),
            menuHidden: !!mb && mb.getAttribute("wv-compact-hidden") === "true",
            early: !!d.getElementById("wv-early-compact-css"),
            strip: !!d.querySelector(".wv-window-tabstrip"),
            controls: !!d.querySelector(".wv-window-controls"),
        };
    };
    const NONE = { applied: false, buttonsMoved: false, spacer: false, menuHidden: false, early: false, strip: false, controls: false };
    async function opened(what, open) {
        const before = new Set(Zotero.getMainWindows());
        const w = (await open()) || await wvT.waitFor(() => Zotero.getMainWindows().find((x) => !before.has(x)) || null, 20000, 100);
        assert.isOk(w, what + ": a main window opened");
        wins.push(w);
        assert.strictEqual(w.document.documentElement.getAttribute("windowtype"), "navigator:browser", what + ": a main window");
        const parts = () => ({ ready: w.document.readyState, pane: !!w.ZoteroPane, tabs: !!w.Zotero_Tabs, buttons: !!w.document.querySelector(".titlebar-buttonbox") });
        assert.isOk(await wvT.waitFor(() => { const p = parts(); return p.ready === "complete" && p.pane && p.tabs && p.buttons ? true : null; }, 20000, 100), what + ": loaded, " + JSON.stringify(parts()));
        return w;
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        wvT.method("_applyCompactTitleBar");
        wvT.method("_wvEarlyHideTitleBar");
        for (const p of PREFS) { saved[p] = Zotero.Prefs.get(p); Zotero.Prefs.set(p, true); }
        assert.isOk(wv._getCompactTitleBarMain(), "fixture: the option on");
        macMenuGone = await standInMacMenu("wv-96-macWindowMenu.js");
        pdf = await wvT.createTestPDFItem("wv-96-mac-main");
        note = new Zotero.Item("note");
        note.libraryID = Zotero.Libraries.userLibraryID;
        note.setNote("<p>WV-TEST 96 main note</p>");
        await note.saveTx();
    });

    after(async function () {
        fakeMac(false);
        for (const w of wins) { try { if (!w.closed) w.close(); } catch (e) {} }
        await wvT.waitFor(() => wins.every((w) => w.closed), 8000, 100);
        for (const p of PREFS) { if (saved[p] === undefined) { try { Zotero.Prefs.clear(p); } catch (e) {} } else Zotero.Prefs.set(p, saved[p]); }
        if (macMenuGone) await macMenuGone();
        try { wvT.purgeDeadReaders(); } catch (e) {}
        await wvT.erase(note, pdf);
    });

    it("a new window, and on a Zotero with its own windows a PDF's and a note's: on macOS nothing of Weavero's title bar; off macOS the same calls draw it", async function () {
        const list = [["a new main window", () => wvT.openMainWindow()]];
        // Zotero 9/10 open a note in a note window (the first suite) and a PDF in a reader window.
        if (wvT.nativeWindows()) {
            list.push(["a PDF opened in a window", async () => { await Zotero.Reader.open(pdf.id, null, { openInWindow: true }); return null; }]);
            list.push(["a note opened in a window", async () => { await Zotero.Notes.open(note.id, null, { openInWindow: true }); return null; }]);
        }
        for (const [what, open] of list) {
            fakeMac(true);
            try {
                const w = await opened(what, open);
                await wvT.sleep(1000);   // fixed-wait: Weavero's own wiring of the window, which must leave no trace
                wv._wvEarlyHideTitleBar(w);
                wv._applyCompactTitleBar(w);
                assert.deepEqual(drawn(w), NONE, what + ", on macOS");
                fakeMac(false);
                if (realIsMac) continue;
                wv._applyCompactTitleBar(w);
                const d = drawn(w);
                assert.isTrue(d.applied && d.buttonsMoved && d.spacer && d.menuHidden, what + ", off macOS: " + JSON.stringify(d));
            }
            finally { fakeMac(false); }
        }
    });
});
