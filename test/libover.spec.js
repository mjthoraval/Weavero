/* global describe, it, before, beforeEach, after, assert, Zotero, PathUtils, IOUtils, wvT */

// The Library Overview tab (src/modules/libover.ts): where it opens from, one per window, its two menus, closed and opened again, across a
// restart beside the two other page tabs, its switch. What it counts: libover-read.spec.js; what it shows: libover-view.spec.js; from window
// to window: page-tabs.spec.js.
//
// The fixture, invented: a collection "Wv Overview Drops" with one inside it, a saved search. Nothing is written in a group.
describe("Weavero — the Library Overview tab", function () {
    this.timeout(120000);
    let wv, win, zp, Z, coll, inner, search, file, sgFile;
    const user = () => Zotero.Libraries.userLibraryID, view = (w = win) => wv._wvLoViewOf(w), tabs = (w = win) => w.Zotero_Tabs._tabs.filter((t) => String(t.type).startsWith("wvlibover"));
    const box = () => win.document.querySelector("#tabs-deck > [data-wv-libover]"), named = () => view().box.querySelector('[data-wv-lo="scope"]').textContent;
    const until = (f, what, ms = 15000) => wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, ms, 50).then((r) => { assert.isOk(r, what); return r; });
    const onColl = (c = coll, sub = true) => ({ lib: user(), coll: c.key, sub });
    const SEL = '[data-l10n-id="weavero-lo-menu-show"]';

    /** An entry of a menu as it is about to open: shown or not, pressed. */
    async function entry(popup, sel, fill) {
        if (fill) await fill();
        popup.dispatchEvent(new win.Event("popupshowing"));
        await wvT.sleep(300);   // fixed-wait: the entries of plugins are there.
        const x = popup.querySelector(sel);
        return { on: !!x && !x.hidden, go: () => x.dispatchEvent(new win.Event("command", { bubbles: true })), done: () => popup.dispatchEvent(new win.Event("popuphidden")) };
    }
    const collMenu = () => entry(win.document.getElementById("zotero-collectionmenu"), SEL, () => zp.buildCollectionContextMenu());
    const fileMenu = () => entry(win.document.getElementById("menu_FilePopup"), '[data-wv-menubar="libover"]');
    /** The menu a button of the page opens. */
    async function menu(which, id) {
        // The page's own box: that of a tab just closed stays in the deck for a moment.
        view().box.querySelector('[data-wv-lo="' + which + '"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
        const pop = await until(() => { const p = win.document.getElementById(id); return p && (p.state === "open" || p.state === "showing") && p; }, "the menu " + id);
        const all = () => Array.from(pop.querySelectorAll("[data-wv-lo-entry]"));
        return {
            pop, on: () => all().filter((x) => x.hasAttribute("checked")).map((x) => x.getAttribute("data-wv-lo-entry")), names: () => all().map((x) => x.getAttribute("data-wv-lo-entry")),
            // Zotero closes the menu first and gives the command a moment later.
            pick: async (x) => {
                const now = () => JSON.stringify(view().saved()), was = now();
                x.dispatchEvent(new win.Event("command", { bubbles: true }));
                if (pop.isConnected) pop.hidePopup();
                await until(() => !pop.isConnected, "the menu is gone once closed");
                await until(() => now() !== was, "the entry has done something");
            },
            of: (k) => pop.querySelector('[data-wv-lo-entry="' + k + '"]'),
        };
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvLoOpen", "_wvLoOpenFile", "_wvLoClose", "_wvLoViewOf", "_wvLoPersist", "_wvLoReopen", "_wvSgOpen", "_wvPeopleTabOpen"]) wvT.method(m);
        win = Zotero.getMainWindow();
        zp = win.ZoteroPane;
        Z = win.Zotero_Tabs;
        file = PathUtils.join(Zotero.DataDirectory.dir, "weavero", "libover-tabs.json");
        sgFile = PathUtils.join(Zotero.DataDirectory.dir, "weavero", "suggested-tabs.json");
        coll = new Zotero.Collection({ name: "Wv Overview Drops", libraryID: user() });
        await coll.saveTx({ skipSelect: true });
        inner = new Zotero.Collection({ name: "Wv Overview Rims", libraryID: user(), parentID: coll.id });
        await inner.saveTx({ skipSelect: true });
        search = new Zotero.Search({ name: "Wv Overview Search", libraryID: user() });
        search.addCondition("title", "contains", "wv-no-such-title");
        await search.saveTx({ skipSelect: true });
    });
    beforeEach(() => wv._wvLoClose(win));
    after(async function () {
        for (const w of Zotero.getMainWindows()) { try { wv._wvLoClose(w); wv._wvSgClose(w); wv._wvPeopleTabClose(w); } catch (e) { Zotero.debug("libover.spec: " + e); } }
        if (search) await search.eraseTx();
        for (const c of [inner, coll]) if (c) await c.eraseTx();
        for (const f of [file, sgFile]) await IOUtils.remove(f, { ignoreAbsent: true });
    });

    it("a collection's menu opens it, the library's goes on in the same tab; a saved search has no entry", async function () {
        await zp.collectionsView.selectCollection(coll.id);
        let e = await collMenu();
        assert.isTrue(e.on, "a collection");
        e.go(); e.done();
        await until(() => view(), "open");
        assert.strictEqual(Z.selectedType, "wvlibover");
        assert.deepEqual(view().scope, onColl(coll, !!Zotero.Prefs.get("recursiveCollections")), "with what is inside it, as the items list");
        assert.include(named(), "Wv Overview Drops");
        assert.strictEqual(tabs()[0].title, "Library Overview");
        assert.strictEqual(win.getComputedStyle(win.document.getElementById("zotero-context-pane")).display, "none", "Zotero's item pane, which knows no such tab, is away");
        await zp.collectionsView.selectLibrary(user());
        e = await collMenu();
        assert.isTrue(e.on, "a library");
        e.go(); e.done();
        await until(() => view().scope.lib === user() && !view().scope.coll, "on the library");
        assert.lengthOf(tabs(), 1, "one tab");
        assert.include(named(), Zotero.Libraries.userLibrary.name);
        await zp.collectionsView.selectSearch(search.id);
        e = await collMenu();
        assert.isFalse(e.on, "a saved search");
        e.done();
        await zp.collectionsView.selectLibrary(user());
    });

    it("the tab has its icon in the tab bar", async function () {
        wv._wvLoOpen(win, { scope: { lib: 0 } });
        const el = await until(() => win.document.querySelector('#tab-bar-container .tab-icon[data-item-type="wvlibover"]'), "the icon's place");
        const url = /^url\("(data:image\/svg.+)"\)$/.exec(win.getComputedStyle(el).backgroundImage), img = new win.Image();
        assert.isOk(url, "drawn: " + win.getComputedStyle(el).backgroundImage);
        await new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(new Error("no picture")); img.src = url[1]; });
        assert.deepEqual([img.naturalWidth, img.naturalHeight], [16, 16]);
    });

    it("File opens it on the library selected; one that shows it already, or a collection of it, stays as it is", async function () {
        await zp.collectionsView.selectCollection(coll.id);
        let e = await fileMenu();
        assert.isTrue(e.on, "in File");
        e.go(); e.done();
        await until(() => view(), "open");
        assert.deepEqual(view().scope, { lib: user() }, "the library, not the collection");
        view().rebase(onColl());
        Z.select("zotero-pane");
        e = await fileMenu();
        e.go(); e.done();
        await until(() => Z.selectedType === "wvlibover", "in front again");
        assert.deepEqual(view().scope, onColl(), "as it was");
    });

    it("what is counted: all the libraries, one, a collection of it, with or without those inside", async function () {
        wv._wvLoOpen(win, { scope: onColl() });
        let m = await menu("scope", "wv-lo-scope-menu");
        assert.deepEqual([m.names(), m.on()], [["sub", "all"], ["sub"]]);
        assert.strictEqual(m.pop.querySelector("menuitem[value][checked]").getAttribute("value"), "C" + coll.id, "the collection has the mark, among its library's");
        await m.pick(m.of("sub"));
        assert.deepEqual(view().scope, onColl(coll, false));
        m = await menu("scope", "wv-lo-scope-menu");
        assert.deepEqual(m.on(), []);
        await m.pick(m.pop.querySelector('menuitem[value="C' + inner.id + '"]'));
        assert.strictEqual(view().scope.coll, inner.key);
        assert.include(named(), "Wv Overview Rims");
        m = await menu("scope", "wv-lo-scope-menu");
        await m.pick(m.of("all"));
        assert.deepEqual(view().scope, { lib: 0 });
        assert.include(named(), "All Libraries");
        m = await menu("scope", "wv-lo-scope-menu");
        assert.deepEqual([m.names(), m.on()], [["all"], ["all"]], "no collection: nothing inside it to count");
        await m.pick(m.pop.querySelector('menuitem[value="L' + user() + '"]'));
        assert.deepEqual(view().scope, { lib: user() });
    });

    it("how it is shown: the page's menu; the next new tab looks the same", async function () {
        wv._wvLoOpen(win, { scope: { lib: user() } });
        view().relook({ layout: "right", small: false });
        let m = await menu("view", "wv-lo-page-menu");
        assert.deepEqual([m.names(), m.on()], [["back", "forward", "whole", "dense", "right", "above", "left", "small"], ["whole", "right"]]);
        assert.deepEqual([m.of("back").getAttribute("disabled"), m.of("back").getAttribute("acceltext"), m.of("forward").getAttribute("disabled")], ["true", Zotero.isMac ? "⌥←" : "Alt+Left", "true"], "no step yet");
        await m.pick(m.of("left"));
        m = await menu("view", "wv-lo-page-menu");
        await m.pick(m.of("small"));
        assert.deepEqual([view().look.layout, view().look.small], ["left", true]);
        for (const [k, want] of [["dense", { dense: true, small: false }], ["whole", { dense: false, small: true }]]) {
            m = await menu("view", "wv-lo-page-menu");
            await m.pick(m.of(k));
            assert.deepEqual({ dense: view().look.dense, small: view().look.small }, want, "Compact begins without the small charts, All in View with them");
        }
        wv._wvLoClose(win);
        wv._wvLoOpen(win, { scope: onColl() });
        assert.deepEqual([view().look.layout, view().look.small], ["left", true]);
        view().relook({ layout: "right", small: false });
    });

    it("a page with no kept look has the papers below; a place chosen is kept", async function () {
        const again = async () => { wv._wvLoDestroy(); wv._wvLoInit(); wv._wvLoOpen(win, { scope: onColl() }); await until(() => view(), "open"); return [view().look.layout, view().box.querySelector(".wv-lo-body").dataset.wvLoLay]; };
        wv._wvLoDestroy();
        await wvT.sleep(300);   // fixed-wait: what was still to be written is.
        await IOUtils.remove(file, { ignoreAbsent: true });
        const written = async (layout) => {
            const b = wvT.budget(20000), there = async () => (await IOUtils.exists(file)) && (await IOUtils.readUTF8(file)).includes('"layout":"' + layout + '"');
            while (!(await there()) && !b.over()) await wvT.sleep(100);   // fixed-wait: polled; the disk may be slow.
            assert.isTrue(await there(), "written: " + layout);
        };
        assert.deepEqual(await again(), ["above", "above"]);
        // Nothing is written before the file was read once.
        await written("above");
        view().relook({ layout: "right" });
        wv._wvLoDestroy();
        await written("right");
        wv._wvLoInit();
        await until(() => view() && view().look.layout === "right", "kept, the tab with it", 30000);
        wv._wvLoClose(win);
        wv._wvLoOpen(win, { scope: onColl() });
        assert.strictEqual(view().look.layout, "right", "in the next tab too");
    });

    it("Back and Forward are in the page's menu", async function () {
        wv._wvLoOpen(win, { scope: onColl() });
        view().rebase({ lib: user() });
        let m = await menu("view", "wv-lo-page-menu");
        assert.deepEqual([m.of("back").hasAttribute("disabled"), m.of("forward").hasAttribute("disabled")], [false, true]);
        await m.pick(m.of("back"));
        assert.deepEqual(view().scope, onColl());
        m = await menu("view", "wv-lo-page-menu");
        await m.pick(m.of("forward"));
        assert.deepEqual(view().scope, { lib: user() });
    });

    it("the libraries moved: the page is told", async function () {
        wv._wvLoOpen(win, { scope: onColl() });
        const was = coll.name;
        try {
            coll.name = "Wv Overview Drops, Renamed";
            await coll.saveTx({ skipSelect: true });
            await until(() => named().includes("Renamed"), "the new name", 45000);
        }
        finally { coll.name = was; await coll.saveTx({ skipSelect: true }); }
    });

    it("closed by the user, then Ctrl+Shift+T: as it was, one per window; its sheet goes with it", async function () {
        wv._wvLoOpen(win, { scope: onColl(inner, false) });
        Z.close(Z.selectedID);
        await until(() => !box() && !view() && !win.document.getElementById("wv-lo-style"), "closed, its sheet gone");
        assert.isFalse(win.document.documentElement.hasAttribute("wv-people-paneoff"), "Zotero's item pane is back");
        const reopen = Z._getHook("wvlibover", "undoClose");
        assert.isTrue(await reopen({ data: {}, title: "" }, 1), "by the hook Zotero asks");
        assert.deepEqual(view().scope, onColl(inner, false));
        assert.isFalse(await wv._wvLoReopen(win, 1), "the window has one");
    });

    it("stopped and started again beside the two other page tabs: each back at its place, this one on what it showed; Zotero's session holds none", async function () {
        const order = () => Z._tabs.map((t) => String(t.type).split("-")[0]).filter((t) => t.startsWith("wv"));
        try {
            wv._wvLoOpen(win, { scope: onColl(), index: 1 });
            view().relook({ layout: "above", size: { above: 0.5 } });
            wv._wvSgOpen(win, { base: { kind: "library", lib: user() }, index: 2, select: false });
            wv._wvPeopleTabOpen(win, { index: 3, select: false });
            assert.deepEqual(order(), ["wvlibover", "wvsuggested", "wvpeople"], "fixture");
            const at = Z._tabs.findIndex((t) => t.type === "wvlibover"), json = JSON.stringify(Z.getState());
            for (const t of order()) assert.notInclude(json, t, "kept out of Zotero's session");
            for (const f of [file, sgFile]) await IOUtils.remove(f, { ignoreAbsent: true });
            // As index.ts stops them, this one first; the Researchers tab stays, as its own specs stop it.
            wv._wvLoDestroy(); wv._wvSgDestroy();
            assert.deepEqual(order(), ["wvpeople"], "gone");
            await until(() => !box(), "its box with it: Zotero takes it away a moment later");
            const b = wvT.budget(20000);
            while (!((await IOUtils.exists(file)) && (await IOUtils.exists(sgFile))) && !b.over()) await wvT.sleep(100);   // fixed-wait: polled; the disk may be slow.
            wv._wvSgInit(); wv._wvLoInit();
            await until(() => view() && wv._wvSgViewOf(win), "back", 30000);
            assert.deepEqual(order(), ["wvlibover", "wvsuggested", "wvpeople"], "each at its place");
            assert.deepEqual([Z._tabs.findIndex((t) => t.type === "wvlibover"), Z.selectedType, view().scope], [at, "wvlibover", onColl()]);
            assert.deepEqual([view().look.layout, view().look.size, view().box.querySelector('[data-wv-lo-to="above"]').getAttribute("aria-pressed")], ["above", { above: 0.5 }, "true"], "the papers where they were, the line too");
        }
        finally { if (view()) view().relook({ layout: "right", size: {} }); wv._wvSgClose(win); wv._wvPeopleTabClose(win); }
    });

    it("recorded on a collection that is gone since: back on its library; of a library that is gone: not back", async function () {
        const st = (scope) => ({ scope, st: {}, look: {} });
        wv._wvLoOpen(win, { st: st({ lib: user(), coll: "WVGONE00", sub: true }) });
        assert.deepEqual(view().scope, { lib: user() });
        wv._wvLoClose(win);
        const bin = new Zotero.Collection({ name: "Wv Overview Bin", libraryID: user() });
        await bin.saveTx({ skipSelect: true });
        try {
            bin.deleted = true;
            await bin.saveTx({ skipSelect: true });
            wv._wvLoOpen(win, { st: st(onColl(bin)) });
            assert.deepEqual(view().scope, { lib: user() }, "in the trash");
        }
        finally { await bin.eraseTx(); }
        wv._wvLoClose(win);
        wv._wvLoOpen(win, { st: st({ lib: 987654 }), scope: onColl() });
        assert.deepEqual(view().scope, onColl(), "what else was asked for");
    });

    it("a side of a split view, and in the record a restart makes it again from", async function () {
        const t = wv._wvLoOpen(win, { scope: onColl() });
        assert.isTrue(wv._wvTabSplitOn(), "fixture: split view is on");
        const s = wv._wvTabSplitCreate(win, "zotero-pane", t.id, { select: "right" });
        assert.isOk(s, "a split");
        try {
            assert.deepEqual([s.left, s.right], ["zotero-pane", t.id]);
            await until(() => String(Zotero.Prefs.get("weavero.tabSplits") || "").includes('"libover"'), "told by its kind: it has no item");
        }
        finally { wv._wvTabSplitSeparate(win, s.id); }
    });

    it("two windows: each has its own, and closing one leaves the other", async function () {
        wv._wvLoOpen(win, { scope: onColl() });
        const w = await wvT.openMainWindow();
        assert.ok(w, "a second window");
        try {
            wv._wvLoOpen(w, { scope: { lib: 0 } });
            assert.deepEqual([view().scope, view(w).scope], [onColl(), { lib: 0 }]);
        }
        finally { w.close(); await wvT.waitFor(() => w.closed, 8000); await wvT.closedMainWindowsGone(); }
        await until(() => !view(w), "nothing kept of the closed window");
        assert.deepEqual(view().scope, onColl());
    });

    it("a window closed with its page in front: the page, what was read and the observers go with it; the page of another window stays", async function () {
        const R = wvT.lib().wvLoReader, N = /** @type {any} */ (Zotero.Notifier), on = [N.registerObserver, N.unregisterObserver], ids = new Set(), ready = (w) => view(w) && view(w).box.getAttribute("data-wv-lo-state") === "ready";
        /** The second window closed: what is there as Weavero is told, before Zotero tells of its tabs. */
        const close = async (w) => {
            let at = null;
            const down = wv._wvMainWindowTeardown;
            wv._wvMainWindowTeardown = function (x) {
                const page = x === w && view(w);
                const r = down.apply(this, arguments);
                if (x === w) at = { page: !!page, left: !!view(w), over: !!page && /** @type {any} */ (page).over };
                return r;
            };
            try { w.close(); await wvT.waitFor(() => w.closed && at, 10000, 20); await wvT.closedMainWindowsGone(); }
            finally { delete wv._wvMainWindowTeardown; }
            assert.deepEqual(at, { page: true, left: false, over: true }, "at the close itself");
        };
        N.registerObserver = function (_o, types) { const id = on[0].apply(this, arguments); if (arguments[2] === "weavero-libover" && types.includes("item")) ids.add(id); return id; };
        N.unregisterObserver = function (id) { ids.delete(id); return on[1].apply(this, arguments); };
        let w = null;
        try {
            w = await wvT.openMainWindow();
            assert.ok(w, "a second window");
            wv._wvLoOpen(w, { scope: onColl() });
            await until(() => ready(w), "its page is drawn", 30000);
            assert.strictEqual(w.Zotero_Tabs.selectedType, "wvlibover", "in front");
            assert.deepEqual([ids.size, !!R.now([user()])], [1, true], "fixture: read and watched");
            await close(w);
            assert.deepEqual([ids.size, R.now([user()])], [0, null], "the only page: nothing left of it");

            wv._wvLoOpen(win, { scope: onColl() });
            await until(() => ready(win), "the first window's page", 30000);
            w = await wvT.openMainWindow();
            assert.ok(w, "another window");
            wv._wvLoOpen(w, { scope: { lib: user() } });
            await until(() => ready(w), "its page is drawn", 30000);
            const page = view();
            await close(w);
            assert.deepEqual([view() === page, ready(win), page.scope, ids.size, !!R.now([user()])], [true, true, onColl(), 1, true], "the other page is as it was, and still watches");
            page.rebase({ lib: user() });
            await until(() => ready(win) && view().scope.coll === undefined, "it still counts");
            assert.lengthOf(tabs(), 1);
        }
        finally {
            [N.registerObserver, N.unregisterObserver] = on;
            if (w && !w.closed) { w.close(); await wvT.waitFor(() => w.closed, 8000); await wvT.closedMainWindowsGone(); }
        }
    });

    it("the switch: off, the tab goes with all it added and opens from nowhere; on again, its entries are back", async function () {
        await zp.collectionsView.selectCollection(coll.id);
        wv._wvLoOpen(win, { scope: onColl() });
        await wvT.withPref("weavero.libraryOverview", false, async () => {
            await until(() => !box() && !tabs().length && !view(), "gone");
            assert.isNull(win.document.getElementById("wv-lo-style"));
            for (const open of [collMenu, fileMenu]) { const e = await open(); assert.isFalse(e.on, "no entry"); e.done(); }
            assert.isNull(wv._wvLoOpen(win, { scope: onColl() }), "not opened");
        });
        await wvT.sleep(200);   // fixed-wait: the setting is applied.
        for (const open of [collMenu, fileMenu]) { const e = await open(); assert.isTrue(e.on, "back"); e.done(); }
        assert.lengthOf(tabs(), 0, "not the tab it closed");
    });
});
