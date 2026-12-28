/* global describe, it, before, after, assert, Zotero, wvT */

// "Collapse returns to the quick search" (weavero.collapseAdvancedToQuickSearch) in every library tab. Zotero 11 gives each
// library tab a view of its own; Weavero wrapped the first one and noted "done" on the window, so the next tabs had Zotero's
// plain Collapse (2026-12-26). The disable gave back the view on screen alone.
describe("Weavero — Collapse returns to the quick search in every library tab", function () {
    this.timeout(90000);
    let wv, lib, win, ZT, ZP, first, second, view1, view2, mode;
    const MODE = "search.quicksearch-mode", Prefs = /** @type {any} */ (Zotero).Prefs;
    const own = (v) => Object.prototype.hasOwnProperty.call(v, "toggleAdvancedSearchState");
    const show = async (id) => {
        ZT.select(id);
        const v = await wvT.waitFor(() => { const x = ZP.libraryView; return ZT.selectedID === id && x && x.loaded && x.itemsView && x._wvViewWireTag ? x : null; }, 20000);
        // A new tab is `loaded` before Zotero has restored its state, which closes an Advanced Search opened meanwhile
        // (libraryView.js _restoreAdvancedSearchState, about 0.15 s later; 2026-12-27: red in full suites, never by hand).
        if (v) await v.waitForLibraryTabState();
        return v;
    };
    /** The Collapse button of the library tab on screen, pressed over a search the quick search can say. */
    const collapse = async (text, name) => {
        await ZP.openAdvancedSearchFromQuickSearch(text, "titleCreatorYear");
        const deck = lib.wvViewEl(win.document, "zotero-advanced-search-pane-deck");
        assert.isOk(await wvT.waitFor(() => deck.state === "open", 8000), "the Advanced Search is open in the " + name + " tab (" + deck.state + ")");
        lib.wvViewEl(win.document, "zotero-tb-search").closest("library-view").querySelector(".advanced-collapse-button").doCommand();
        await wvT.waitFor(() => deck.state !== "open", 8000);
        await wvT.waitFor(() => lib.wvViewEl(win.document, "zotero-tb-search").value === text, 3000);
        return { state: deck.state, text: lib.wvViewEl(win.document, "zotero-tb-search").value };
    };

    before(async function () {
        wv = wvT.plugin(); lib = wvT.lib();
        if (!wv || !lib) wvT.absent("plugin");
        if (!wvT.nativeWindows()) this.skip();   // an older Zotero has one library view a window
        win = Zotero.getMainWindow(); ZT = win.Zotero_Tabs; ZP = win.ZoteroPane;
        mode = Prefs.getForWindow(win, MODE);
        first = ZT.selectedID;
        view1 = await show(first);
        assert.isOk(view1, "the first library tab");
        const had = ZT._tabs.map((t) => t.id);
        ZT.addLibraryTab({ select: true });
        second = (await wvT.waitFor(() => ZT._tabs.find((t) => !had.includes(t.id)), 8000)).id;
        view2 = await show(second);
        assert.isOk(view2, "a second library tab");
        assert.notStrictEqual(view2, view1);
    });
    after(async () => {
        // The collapse gives the window its search's mode. Left there, a researcher's Publications search looks in no note:
        // people-srcfilter red when it ran after this one (2026-12-27, Zotero 11 alone).
        if (mode) Prefs.setForWindow(win, MODE, mode);
        if (!second) return;
        try { await show(first); wv._wvInstallCollapseToQuickSearch(win); } catch (e) {}
        try { ZT.close(second); } catch (e) {}
    });

    it("in the second library tab as in the first", async () => {
        const got = {};
        for (const [name, id] of [["second", second], ["first", first]]) {
            assert.isOk(await show(id), name + " tab on screen");
            got[name] = await collapse("wvcollapse" + name, name);
            try { await ZP.setAdvancedSearchState("closed"); await ZP.clearQuicksearch(); } catch (e) {}
        }
        assert.deepEqual(got, { second: { state: "closed", text: "wvcollapsesecond" }, first: { state: "closed", text: "wvcollapsefirst" } });
    });

    it("the disable gives every tab Zotero's own back, one behind another too", async () => {
        await show(second);
        assert.deepEqual([own(view1), own(view2)], [true, true], "both wrapped");
        const proto = Object.getPrototypeOf(view2).toggleAdvancedSearchState;
        wv._wvUninstallCollapseToQuickSearch(win);
        assert.deepEqual([own(view1), own(view2)], [false, false], "both given back");
        assert.strictEqual(view1.toggleAdvancedSearchState, proto);
        wv._wvInstallCollapseToQuickSearch(win);
        assert.isTrue(own(view2), "and wrapped again by the next setup");
        assert.strictEqual(typeof view2.toggleAdvancedSearchState, "function");
    });
});
