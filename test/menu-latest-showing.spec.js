/* global describe, it, before, after, afterEach, assert, Zotero, ChromeUtils, Cu, wvT */
// A menu command acts on what its menu was opened on, never on what it was opened on before (2026-12-23).
// Zotero keeps the items menu, the collections menu and the author rows' menu, and puts a new command
// listener on each plugin entry at every opening; the one of the opening before goes in an idle callback
// after `popuphidden` (menuManager.js _updateMenuEvents). Opened again before that, on a busy Zotero, the
// entry has both, each with its own items: Weavero 1.3.10 ran the command for BOTH, then (one run an event)
// for the OLD one alone. The idle callbacks are held here, so that is every time.
describe("Weavero — a menu command acts on what its menu was last opened on", function () {
    this.timeout(60000);
    let win, doc, ZP, wv, held, restoreIdle, ran, hideFor;
    const items = [], colls = [], keys = [];

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        win = Zotero.getMainWindow(); doc = win.document; ZP = win.ZoteroPane;
        items.length = colls.length = keys.length = 0;   // rerun alone at the end of the run: the first pass's are erased
        for (const n of ["A", "B"]) {
            const c = new Zotero.Collection({ name: "wv-latest-" + n, libraryID: Zotero.Libraries.userLibraryID });
            await c.saveTx();
            colls.push(c);
        }
        for (const n of ["1", "2", "3"]) items.push(await wvT.createItem("journalArticle", { title: "wv-latest-" + n }));
        ran = []; hideFor = null;
        const lib = wvT.lib() || {};
        const register = lib.wvMMRegister || ((MM, o) => MM.registerMenu(o));   // 1.3.10 publishes no wvMMRegister
        keys.push(register(Zotero.MenuManager, { menuID: "wv-test-latest", pluginID: "weavero@mjthoraval", target: "main/library/item",
            menus: [{ menuType: "menuitem", l10nID: "weavero-menu-collection-open-new-window",
                onShowing: (_ev, ctx) => { ctx.menuElem.setAttribute("data-wv-test-latest", "1"); ctx.setVisible(ctx.items[0].id !== hideFor); },
                onCommand: (_ev, ctx) => { ran.push(ctx.items.map((i) => i.getField("title"))); } }] }));
        keys.push(register(Zotero.MenuManager, { menuID: "wv-test-latest-coll", pluginID: "weavero@mjthoraval", target: "main/library/collection",
            menus: [{ menuType: "menuitem", l10nID: "weavero-menu-collection-open-new-window",
                onShowing: (_ev, ctx) => { ctx.menuElem.setAttribute("data-wv-test-latest", "1"); },
                onCommand: (_ev, ctx) => { ran.push(ctx.collectionTreeRows.map((r) => r.id)); } }] }));
        assert.isTrue(keys.every(Boolean), "fixture: registered");
    });
    after(async function () {
        for (const k of keys) { try { Zotero.MenuManager.unregisterMenu(k); } catch (e) {} }
        for (const el of doc.querySelectorAll("[data-wv-test-latest]")) el.remove();
        await wvT.erase(...items);
        for (const c of colls) { try { await c.eraseTx(); } catch (e) {} }
    });
    afterEach(async function () {
        letIdleGo();
        for (const id of ["zotero-itemmenu", "zotero-collectionmenu"]) await close(doc.getElementById(id));
        hideFor = null;
    });

    /** Every idle callback asked for from now on waits for letIdleGo (Timer.sys.mjs, which MenuManager uses). */
    function holdIdle() {
        const T = ChromeUtils.importESModule("resource://gre/modules/Timer.sys.mjs");
        const CU = Cu.getGlobalForObject(T.requestIdleCallback).ChromeUtils, orig = CU.idleDispatch;
        held = [];
        CU.idleDispatch = (cb, opts) => { held.push(() => orig.call(CU, cb, opts || {})); };
        restoreIdle = () => { CU.idleDispatch = orig; };
    }
    function letIdleGo() {
        if (!restoreIdle) return;
        restoreIdle(); restoreIdle = null;
        for (const f of held.splice(0)) f();
    }
    async function close(menu) {
        if (menu.state === "closed") return;
        menu.hidePopup();
        assert.ok(await wvT.waitFor(() => menu.state === "closed" || null, 5000, 20), "the menu closed");
    }
    async function openItemMenu(item) {
        const menu = doc.getElementById("zotero-itemmenu");
        await close(menu);
        await ZP.selectItem(item.id);
        assert.ok(await wvT.waitFor(() => { const s = ZP.getSelectedItems(); return (s.length === 1 && s[0].id === item.id) || null; }, 10000, 20), "fixture: the item selected");
        await ZP.buildItemContextMenu();
        menu.openPopupAtScreen(win.mozInnerScreenX + 60, win.mozInnerScreenY + 60, true);
        assert.ok(await wvT.waitFor(() => menu.state === "open" || null, 5000, 20), "the items menu open");
        const el = menu.querySelector("[data-wv-test-latest]");
        assert.ok(el, "fixture: the entry");
        return el;
    }
    async function openCollMenu(coll, sel) {
        const menu = doc.getElementById("zotero-collectionmenu");
        await close(menu);
        await ZP.collectionsView.selectByID("C" + coll.id);
        await ZP.buildCollectionContextMenu();
        menu.openPopupAtScreen(win.mozInnerScreenX + 60, win.mozInnerScreenY + 60, true);
        assert.ok(await wvT.waitFor(() => menu.state === "open" || null, 5000, 20), "the collections menu open");
        const el = menu.querySelector(sel);
        assert.ok(el && !el.hidden, "fixture: the entry " + sel);
        return el;
    }
    async function settled(list) {
        await wvT.waitFor(() => list.length || null, 3000, 20);
        await wvT.sleep(400);   // fixed-wait: a second run would come in that time
    }

    it("the collections menu opened on A, then on B: B alone", async function () {
        holdIdle();
        ran.length = 0;
        await openCollMenu(colls[0], "[data-wv-test-latest]");
        const el = await openCollMenu(colls[1], "[data-wv-test-latest]");
        assert.isAbove(held.length, 0, "fixture: the idle callback of the first opening is held");
        el.doCommand();
        await settled(ran);
        assert.deepEqual(ran, [["C" + colls[1].id]]);
    });

    it("Weavero's Open in New Window on collection B, opened on A just before: B alone", async function () {
        if (wvT.nativeWindows()) return;   // Zotero 11 has its own entry, Weavero's is hidden: the case above
        const own = Object.getOwnPropertyDescriptor(wv, "_wvOpenRowInNewMainWindow"), pref = Zotero.Prefs.get("weavero.newMainWindow"), asked = [];
        wv._wvOpenRowInNewMainWindow = (id) => { asked.push(id); };
        Zotero.Prefs.set("weavero.newMainWindow", true);
        try {
            holdIdle();
            await openCollMenu(colls[0], "[data-wv-collection-open]");
            const el = await openCollMenu(colls[1], "[data-wv-collection-open]");
            assert.isAbove(held.length, 0, "fixture: the idle callback of the first opening is held");
            el.doCommand();
            await settled(asked);
            assert.deepEqual(asked, ["C" + colls[1].id]);
        }
        finally {
            if (own) Object.defineProperty(wv, "_wvOpenRowInNewMainWindow", own); else delete wv._wvOpenRowInNewMainWindow;
            Zotero.Prefs.set("weavero.newMainWindow", pref);
        }
    });

    it("the items menu opened on three items in turn: the third alone", async function () {
        holdIdle();
        ran.length = 0;
        await openItemMenu(items[0]);
        await openItemMenu(items[1]);
        const el = await openItemMenu(items[2]);
        assert.isAbove(held.length, 1, "fixture: the idle callbacks are held");
        el.doCommand();
        await settled(ran);
        assert.deepEqual(ran, [["wv-latest-3"]]);
    });

    it("the entry hidden at the opening between: the last item alone", async function () {
        holdIdle();
        ran.length = 0;
        await openItemMenu(items[0]);
        hideFor = items[1].id;
        assert.isTrue((await openItemMenu(items[1])).hidden, "fixture: hidden for the second item");
        const el = await openItemMenu(items[2]);
        assert.isFalse(el.hidden, "fixture: shown for the third");
        el.doCommand();
        await settled(ran);
        assert.deepEqual(ran, [["wv-latest-3"]]);
    });

    it("chosen on the first item, the menu open on the second before Zotero sends the command: the first, which was chosen", async function () {
        holdIdle();
        ran.length = 0;
        const el = await openItemMenu(items[0]);
        // customElements.js sends the command again from a window timeout without a delay: held.
        const own = Object.getOwnPropertyDescriptor(win, "setTimeout"), orig = win.setTimeout, late = [];
        win.setTimeout = (f, d, ...a) => (d ? orig.call(win, f, d, ...a) : (late.push(() => f(...a)), 0));
        try {
            el.doCommand();
            await openItemMenu(items[1]);
        }
        finally { if (own) Object.defineProperty(win, "setTimeout", own); else delete win.setTimeout; }
        assert.lengthOf(ran, 0, "fixture: not sent yet");
        assert.isAbove(late.length, 0, "fixture: held");
        for (const f of late) f();
        await settled(ran);
        assert.deepEqual(ran, [["wv-latest-1"]]);
    });
});
