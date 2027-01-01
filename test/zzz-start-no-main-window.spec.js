/* global describe, it, before, after, assert, Zotero, Services, Components, ChromeUtils, wvT */

// On a Mac the last main window can be closed with Zotero still running. Weavero updated or enabled then stopped
// in injectStyles (`Zotero.getMainWindow().document`, index.ts): no reader events, no notifiers, no columns, no
// Settings pane until a restart, a main window opened later included (rolling review 2026-12-27, I2). And turned
// off then, it left its style in the note windows still open.
//
// The real thing, on every system: the runner's own window keeps Zotero running, so the last main window is really
// closed here and Zotero.openMainWindow() (what a Mac's dock does) brings one back. Named zzz-: the window
// the other specs know is gone after it.
describe("Weavero — started and stopped with no main window open", function () {
    this.timeout(240000);
    const Z = /** @type {any} */ (Zotero), Cu = Components.utils, ID = "weavero@mjthoraval";
    const els = Components.classes["@mozilla.org/eventlistenerservice;1"].getService(Components.interfaces.nsIEventListenerService);
    let addon, note = null, noteWin = null, undoSpies = null, undoDebug = null;
    /** What each step found. */
    const got = /** @type {any} */ ({});

    const noMain = () => !Zotero.getMainWindow() && !Zotero.getMainWindows().length;
    const globalOf = (o) => { try { return Cu.getGlobalForObject(o); } catch (e) { return null; } };

    // Every observer registered from here on, until it is unregistered: `mine(g)` names those of Weavero's global `g`.
    function spy() {
        const live = new Map(), undo = [];
        for (const [host, what] of [[Z.Prefs, "pref"], [Z.Notifier, "Notifier"]]) {
            const reg = host.registerObserver, unreg = host.unregisterObserver;
            host.registerObserver = function (a, b, c) {
                const id = reg.apply(this, arguments);
                live.set(id, what === "pref" ? { name: "pref " + a, fn: () => b } : { name: "Notifier " + (c || id), fn: () => a && a.notify });
                return id;
            };
            host.unregisterObserver = function (id) { live.delete(id); return unreg.apply(this, arguments); };
            undo.push(() => { host.registerObserver = reg; host.unregisterObserver = unreg; });
        }
        undoSpies = () => { for (const f of undo) f(); undoSpies = null; };
        return (g) => [...live.values()].filter((o) => { const f = o.fn(); return !!f && globalOf(f) === g; }).map((o) => o.name);
    }

    /** Weavero's own lines about something that failed, while it starts. */
    function listen() {
        const lines = [], orig = Z.debug;
        Z.debug = function (m) {
            if (typeof m === "string" && /^\[Weavero\]/.test(m) && /\b(err|error)\b/i.test(m)) lines.push(m);
            return orig.apply(this, arguments);
        };
        undoDebug = () => { Z.debug = orig; undoDebug = null; };
        return lines;
    }

    /** What a start gives Zotero, whatever the windows. */
    function inventory() {
        const wv = wvT.plugin(), ofUs = (list) => (list || []).filter((o) => o && o.pluginID === ID);
        const cache = (m) => Object.values((m && m._optionsCache) || {});
        const sections = Z.ItemPaneManager && Z.ItemPaneManager._sectionManager, menus = Z.MenuManager && Z.MenuManager._menuManager;
        return {
            readerEvents: ofUs(Z.Reader._registeredListeners).map((l) => l.type).sort(),
            settingsPanes: ofUs(Z.PreferencePanes.pluginPanes).length,
            columns: ofUs(Z.ItemTreeManager.getCustomColumns()).map((c) => c.dataKey).sort(),
            sections: ofUs(cache(sections)).map((s) => s.paneID).sort(),
            menus: ofUs(cache(menus)).map((m) => m.menuID).sort(),
            notifiers: wv ? wv._notifierIDs.length : 0,
            polling: !!(wv && wv._pollInterval),
            prefObserver: !!(wv && wv._prefObserver),
        };
    }

    async function start() {
        Z._weaveroReady = false;
        const errors = listen();
        try {
            await addon.enable();
            assert.isOk(await wvT.waitFor(() => (Z._weaveroReady === true && wvT.plugin()) || null, 60000), "Weavero is on");
        }
        finally { undoDebug(); }
        return { inventory: inventory(), errors, stopped: Z._weaveroInitError };
    }
    async function stop() {
        await addon.disable();
        assert.isOk(await wvT.waitFor(() => !Z.Weavero || null, 15000), "Weavero is off");
        await wvT.sleep(2500);   // fixed-wait: the disable's deferred part comes 1.5 s after it (tabs.ts _wvDisableCloseExtraWindows)
        await wvT.waitFor(() => !Z._wvStoreChains || null, 15000);
    }

    /** Weavero's listeners on the window and on its document: how many times each is there. */
    function listeners(w) {
        const g = globalOf(wvT.plugin()), out = {};
        for (const [t, name] of [[w, "window"], [w.document, "document"]]) {
            for (const li of els.getListenerInfoFor(t)) {
                const fn = li.listenerObject;
                if (!fn || globalOf(fn) !== g) continue;
                const k = name + " " + li.type + (li.capturing ? " (capture) " : " ") + String(fn).replace(/\s+/g, " ").slice(0, 160);
                out[k] = (out[k] || 0) + 1;
            }
        }
        return out;
    }
    /** How main window `w` is wired. */
    function wiring(w) {
        const wv = wvT.plugin(), d = w.document;
        const menu = (list, id) => (list || []).filter((h) => h.menu === d.getElementById(id)).length;
        const ids = [...d.querySelectorAll("[id^='wv-'], [id^='weavero']")].map((e) => e.id);
        return {
            styles: d.querySelectorAll("#weavero-styles").length,
            tree: !!(w._wvTreeDelegate && w._wvTreeDelegate.click),
            pane: !!(w._wvPaneObs && w._wvPaneObs.mo),
            itemMenu: menu(wv._itemMenuHandlersList, "zotero-itemmenu"),
            collectionMenu: menu(wv._collectionMenuHandlersList, "zotero-collectionmenu"),
            filterButton: d.querySelectorAll("#wv-filter-tb-button").length,
            theme: wv._uiThemeWatches.some((t) => t.win === w && !!t.mq && !!t.obs),
            twice: [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))],
        };
    }
    /** Weavero hears a change of theme in main window `w` (Zotero's Light / Dark puts an attribute there). */
    async function follows(w) {
        const wv = wvT.plugin(), own = Object.prototype.hasOwnProperty.call(wv, "_applyUIThemeClass"), orig = wv._applyUIThemeClass, root = w.document.documentElement;
        let heard = 0;
        wv._applyUIThemeClass = function () { heard++; return orig.apply(this, arguments); };
        try {
            root.setAttribute("data-theme", "wv-test");
            return !!(await wvT.waitFor(() => heard || null, 2000));
        }
        finally {
            root.removeAttribute("data-theme");
            if (own) wv._applyUIThemeClass = orig; else delete wv._applyUIThemeClass;
        }
    }
    const noteDoc = () => {
        const ne = noteWin && noteWin.document && noteWin.document.querySelector("note-editor");
        const f = ne && (ne.querySelector("iframe#editor-view") || ne.querySelector("iframe"));
        return (f && f.contentDocument) || null;
    };

    before(async function () {
        if (!wvT.plugin()) wvT.absent("plugin");
        const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
        addon = await AddonManager.getAddonByID(ID);
        if (!addon) wvT.absent("the Weavero add-on in AddonManager");

        // 1. An ordinary start, with a main window: what the two others are compared with.
        const main = Zotero.getMainWindow();
        await wvT.closeMainWindowsBut([main]);
        await stop();
        const left = spy();
        got.withWindow = await start();
        await wvT.waitFor(() => (wiring(main).theme && wiring(main).filterButton) || null, 20000);
        got.firstWindow = wiring(main);
        got.firstListeners = listeners(main);
        // Zotero 10: a note in a window of its own outlives the main window (on Zotero 11 that is a main window).
        if (!wvT.nativeWindows()) {
            note = new Zotero.Item("note");
            note.setNote("<p>WV-TEST no main window https://www.zotero.org</p>");
            await note.saveTx();
            await wvT.withPref("weavero.noteOpenInDeckWindow", false, () => Zotero.Notes.open(note.id, null, /** @type {any} */ ({ openInWindow: true })));
            noteWin = await wvT.waitFor(() => Services.wm.getMostRecentWindow("zotero:note"), 15000);
            assert.isOk(noteWin, "fixture: the note's own window");
            assert.isOk(await wvT.waitFor(() => { const d = noteDoc(); return d && d.getElementById("weavero-note-editor-styles"); }, 20000), "fixture: Weavero's style in the note's editor");
        }

        // 2. The last main window closed, then Weavero turned off.
        const g = globalOf(wvT.plugin());
        main.close();
        assert.isOk(await wvT.waitFor(() => noMain() || null, 15000), "fixture: no main window, Zotero still running");
        await stop();
        got.off = {
            inventory: inventory(),
            observers: left(g),
            onZotero: Object.getOwnPropertyNames(Z).filter((n) => /^_wv/.test(n) && Z[n] !== null && (typeof Z[n] === "object" || typeof Z[n] === "function")),
            wrapped: [[Z.Reader, "Reader"], [Z.Notes, "Notes"], [Z.Utilities.Internal, "Utilities.Internal"], [Z.Item.prototype, "Item.prototype"], [Z.Session, "Session"], [Z.Prefs, "Prefs"], [Z.Notifier, "Notifier"]]
                .flatMap(([o, l]) => Object.getOwnPropertyNames(o || {}).filter((n) => { const d = Object.getOwnPropertyDescriptor(o, n); return d && typeof d.value === "function" && globalOf(d.value) === g; }).map((n) => l + "." + n)),
            noteStyle: noteWin ? !!noteDoc().getElementById("weavero-note-editor-styles") : false,
            noteListeners: noteWin ? [noteWin, noteWin.document, noteDoc()].flatMap((t) => els.getListenerInfoFor(t).filter((li) => li.listenerObject && globalOf(li.listenerObject) === g).map((li) => li.type)) : [],
        };
        undoSpies();

        // 3. Turned on with no main window.
        assert.isTrue(noMain(), "fixture: still no main window");
        got.noWindow = await start();
        got.stillNone = noMain();

        // 4. Then a main window.
        Z.openMainWindow();
        const w = await wvT.waitFor(() => { const x = Zotero.getMainWindow(); return wvT.paneViewsReady(x) ? x : null; }, 40000);
        assert.isOk(w, "fixture: a main window again");
        await wvT.waitFor(() => (wiring(w).theme && wiring(w).filterButton && wiring(w).tree) || null, 20000);
        await wvT.sleep(3000);   // fixed-wait: a second wiring, were there one, would come after the first
        got.laterWindow = wiring(w);
        got.laterListeners = listeners(w);
        got.laterFollows = await follows(w);

        // 5. A second one beside it, then the first closed. What fails here is said by its own case.
        try {
            const second = await wvT.openMainWindow();
            assert.isOk(second, "fixture: a second main window");
            await wvT.sleep(1000);   // fixed-wait: the watch of its own is there by then
            got.beside = [wiring(w).theme, wiring(second).theme, await follows(w)];
            await wvT.closeMainWindowsBut([second]);
            assert.isTrue(w.closed, "fixture: the first one closed");
            await wvT.closedMainWindowsGone();
            await wvT.waitFor(() => wvT.plugin()._uiThemeWatches.length === 1 || null, 5000);
            got.alone = [wiring(second).theme, wvT.plugin()._uiThemeWatches.length, await follows(second)];
        }
        catch (e) { got.secondFailed = String(e); }
    });
    after(async function () {
        if (undoDebug) undoDebug();
        if (undoSpies) undoSpies();
        if (addon && !addon.isActive) await addon.enable();
        if (noMain()) Z.openMainWindow();
        await wvT.waitFor(() => (Z._weaveroReady === true && wvT.paneViewsReady(Zotero.getMainWindow())) || null, 60000);
        if (noteWin && !noteWin.closed) noteWin.close();
        if (note) await wvT.erase(note);
    });

    it("the ordinary start the others are compared with is whole", function () {
        assert.isNotOk(got.withWindow.stopped, "stopped: " + got.withWindow.stopped);
        const v = got.withWindow.inventory;
        assert.isNotEmpty(v.readerEvents, "reader events");
        assert.isNotEmpty(v.columns, "columns");
        assert.strictEqual(v.settingsPanes, 1, "the Settings pane");
        assert.isAbove(v.notifiers, 0, "notifiers");
        assert.deepEqual(got.firstWindow, { styles: 1, tree: true, pane: true, itemMenu: 1, collectionMenu: 1, filterButton: 1, theme: true, twice: [] });
    });

    it("turned on with no main window, Weavero starts to the end, with all it gives Zotero", function () {
        assert.isTrue(got.stillNone, "no main window during the whole start");
        assert.isNotOk(got.noWindow.stopped, "the start stopped: " + got.noWindow.stopped);
        assert.deepEqual(got.noWindow.inventory, got.withWindow.inventory);
    });

    it("and no step of that start fails that does not fail with a window", function () {
        assert.deepEqual(got.noWindow.errors.filter((l) => !got.withWindow.errors.includes(l)), []);
    });

    it("a main window opened after it has its style and its wiring, once each", function () {
        assert.deepEqual(got.laterWindow, got.firstWindow);
        const more = Object.keys(got.laterListeners).filter((k) => got.laterListeners[k] > Math.max(1, got.firstListeners[k] || 0));
        assert.deepEqual(more.map((k) => got.laterListeners[k] + " x " + k), [], "a listener there more often than in a window open at the start");
        assert.isAbove(Object.keys(got.laterListeners).length, 0, "Weavero listens in it");
    });

    it("the theme is followed in that window; a second one follows it by itself, and alone once the first is closed", function () {
        assert.isTrue(got.laterFollows, "the window opened after the start");
        assert.isNotOk(got.secondFailed, got.secondFailed);
        assert.deepEqual(got.beside, [true, true, true], "beside it: both watched, each for itself, and heard");
        assert.deepEqual(got.alone, [true, 1, true], "alone: the second watched, nothing kept of the closed one, and heard");
    });

    it("turned off with no main window, Weavero leaves nothing", function () {
        const o = got.off;
        assert.deepEqual(o.inventory, { readerEvents: [], settingsPanes: 0, columns: [], sections: [], menus: [], notifiers: 0, polling: false, prefObserver: false });
        assert.deepEqual(o.observers, [], "observers");
        assert.deepEqual(o.onZotero, [], "objects on Zotero");
        assert.deepEqual(o.wrapped, [], "functions of Weavero's in Zotero");
        assert.isFalse(o.noteStyle, "Weavero's style in a note window still open");
        assert.deepEqual(o.noteListeners, [], "listeners in that note window");
    });
});
