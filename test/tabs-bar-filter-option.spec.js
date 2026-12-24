/* global describe, it, before, after, assert, Zotero */

// "Also Filter the Tab Bar" (issue #78 Q9, option 4, MJT 2026-12-11 20:37 /
// 20:40 / 20:42): a checkbox in the List all Tabs gear, pref
// `weavero.tabsMenuFilterTabBar`, unticked by default. Ticked, every funnel
// choice -- file type, library, tags -- also hides the tabs it leaves out from
// the window's tab bar; unticked, the funnel filters the list only, as
// Zotero's, and no bar sheet is left. Library tabs stay. Under a file-type
// choice the bar keeps its old rule: a tab without a kind -- the Researchers
// tab, an item not loaded -- is hidden (MJT 2026-12-12 03:13, "Hide them (old
// rule)"); under the library or the tags alone an unloaded item stays, and a
// tab without an item carries no tag (Q17). Driven on a scratch window (its
// own document and Zotero_Tabs), never the runner's bar.

describe("Weavero — tabs funnel: Also Filter the Tab Bar", function () {
    this.timeout(30000);
    const PREF = "weavero.tabsMenuFilterTabBar";
    let wv, lib, win, doc, a, b, saved;
    const X = "http://www.w3.org/1999/xhtml";
    const TA = "wvtbfalpha";

    before(async function () {
        wv = wvT.plugin();
        lib = wvT.lib();
        if (!wv || !lib) wvT.absent("plugin");
        for (const m of ["_applyTabBarFilter", "_wvTabsFilterTabBarOn", "_toggleTabsMenuSettingsPopup", "_wvTmPanelDrop"]) wvT.method(m);
        win = wvT.win();
        doc = win.document;
        a = await wvT.createItem("book", { title: "WV-TEST tab bar alpha" });
        a.addTag(TA);
        await a.saveTx();
        b = await wvT.createItem("journalArticle", { title: "WV-TEST tab bar beta" });
        saved = { ft: wv._tabsMenuFileTypeFilter, lf: wv._tabsMenuLibraryFilter, tf: wv._tabsMenuTagFilter, on: wv._tabsMenuFilterTabBar, pref: Zotero.Prefs.get(PREF) };
    });

    after(async function () {
        wv._tabsMenuFileTypeFilter = saved.ft;
        wv._tabsMenuLibraryFilter = saved.lf;
        if (saved.tf === undefined) delete wv._tabsMenuTagFilter;
        else wv._tabsMenuTagFilter = saved.tf;
        if (saved.on === undefined) delete wv._tabsMenuFilterTabBar;
        else wv._tabsMenuFilterTabBar = saved.on;
        if (saved.pref === undefined) { try { Zotero.Prefs.clear(PREF); } catch (_) {} }
        else Zotero.Prefs.set(PREF, saved.pref);
        await wvT.erase(a, b);
    });

    const fresh = () => {
        wv._tabsMenuFileTypeFilter = { include: new Set(), exclude: new Set() };
        wv._tabsMenuLibraryFilter = new Map();
        wv._tabsMenuTagFilter = { include: new Set(), exclude: new Set() };
    };

    /** A scratch window: its own document, a library tab, a tab per item, a
     *  tab without an item (the Researchers tab) and one whose item does not
     *  exist. `fn(fakeWin, panel)`; returns the hidden tab ids. */
    function withBar(fn) {
        const sdoc = doc.implementation.createHTMLDocument("");
        const fakeWin = {
            document: sdoc,
            CSS: win.CSS,
            Zotero_Tabs: { _tabs: [
                { id: "zotero-pane", type: "library", data: {} },
                { id: "wvtbf-a", type: "reader", data: { itemID: a.id } },
                { id: "wvtbf-b", type: "reader", data: { itemID: b.id } },
                { id: "wvtbf-people", type: "wv-people", data: {} },
                { id: "wvtbf-gone", type: "reader-unloaded", data: { itemID: 987654321 } },
            ] },
        };
        const panel = /** @type {any} */ (doc.createElementNS(X, "div"));
        try { return fn(fakeWin, panel); }
        finally {
            wv._wvTmPanelDrop(panel);
            try { lib.wvUnlisten(panel, "lazy:tabsMenu:tmIndex"); } catch (_) {}
        }
    }
    const hidden = (fakeWin) => {
        const s = fakeWin.document.getElementById("wv-tab-bar-filter-style");
        if (!s) return null;
        return [...s.textContent.matchAll(/data-id="([^"]+)"/g)].map((m) => m[1]);
    };

    it("unticked by default: the pref is read once, false when unset", () => {
        delete wv._tabsMenuFilterTabBar;
        try { Zotero.Prefs.clear(PREF); } catch (_) {}
        assert.isFalse(wv._wvTabsFilterTabBarOn(), "unset: unticked (MJT 20:42)");
        delete wv._tabsMenuFilterTabBar;
        Zotero.Prefs.set(PREF, true);
        assert.isTrue(wv._wvTabsFilterTabBarOn(), "the pref's value");
        assert.isTrue(wv._tabsMenuFilterTabBar, "cached on the plugin as the gear's other toggles");
    });

    it("unticked: no funnel choice touches the bar, and a sheet left by a ticked pass goes", () => {
        fresh();
        wv._tabsMenuFileTypeFilter.exclude.add(a.getItemTypeIconName(true));
        withBar((fakeWin, panel) => {
            wv._tabsMenuFilterTabBar = true;
            wv._applyTabBarFilter(fakeWin, panel);
            assert.deepEqual(hidden(fakeWin), ["wvtbf-a", "wvtbf-people", "wvtbf-gone"], "ticked: the file type hides its tab and, old rule, the tabs without a kind");
            wv._tabsMenuFilterTabBar = false;
            wv._applyTabBarFilter(fakeWin, panel);
            assert.isNull(hidden(fakeWin), "unticked: the sheet is removed (the file type no longer hides bar tabs)");
        });
    });

    it("ticked: the file type hides its tabs and the tabs without a kind (old rule); the library hides its item tabs only; library tabs stay", () => {
        fresh();
        wv._tabsMenuFilterTabBar = true;
        withBar((fakeWin, panel) => {
            wv._applyTabBarFilter(fakeWin, panel);
            assert.isNull(hidden(fakeWin), "no choice: no sheet");
            wv._tabsMenuFileTypeFilter.include.add(b.getItemTypeIconName(true));
            wv._applyTabBarFilter(fakeWin, panel);
            assert.deepEqual(hidden(fakeWin), ["wvtbf-a", "wvtbf-people", "wvtbf-gone"], "include one kind: the other kind's tab goes, and the Researchers tab and the unloaded item with it (MJT 03:13, old rule)");
            fresh();
            wv._tabsMenuLibraryFilter.set(a.libraryID, "exclude");
            wv._applyTabBarFilter(fakeWin, panel);
            assert.deepEqual(hidden(fakeWin), ["wvtbf-a", "wvtbf-b"], "library excluded: its item tabs go; the library tab, the itemless tab and the unloaded one stay");
        });
    });

    it("ticked: a tag choice hides the tabs whose items lack it, and the tabs without an item (Q17)", () => {
        fresh();
        wv._tabsMenuFilterTabBar = true;
        withBar((fakeWin, panel) => {
            wv._tabsMenuTagFilter.include.add(TA);
            wv._applyTabBarFilter(fakeWin, panel);
            assert.deepEqual(hidden(fakeWin), ["wvtbf-b", "wvtbf-people"], "include: the untagged item's tab and the itemless tab go; the unloaded item is kept");
            fresh();
            wv._tabsMenuTagFilter.exclude.add(TA);
            wv._applyTabBarFilter(fakeWin, panel);
            assert.deepEqual(hidden(fakeWin), ["wvtbf-a"], "exclude: only the tagged item's tab goes");
        });
    });

    it("the gear: the main panel's popup shows the box last, bound to the field and the pref, and refreshes the list", () => {
        const host = /** @type {any} */ (doc.createElementNS(X, "div")), anchor = /** @type {any} */ (doc.createElementNS(X, "button"));
        host.appendChild(anchor);
        doc.documentElement.appendChild(host);
        const calls = [];
        host.refreshList = () => calls.push("refreshList");
        wv._tabsMenuFilterTabBar = false;
        try {
            wv._toggleTabsMenuSettingsPopup(win, host, anchor);
            const pop = host.querySelector("#wv-tabs-menu-settings-popup");
            assert.isOk(pop, "the popup");
            const rows = [...pop.querySelectorAll(".wv-tabs-menu-settings-row")];
            const last = rows[rows.length - 1];
            assert.strictEqual(last.querySelector(".wv-tabs-menu-settings-label").textContent, "Also Filter the Tab Bar", "the last row (N3)");
            const cb = last.querySelector(".wv-tabs-menu-settings-cb");
            assert.isFalse(cb.checked, "unticked");
            cb.checked = true;
            cb.dispatchEvent(new win.Event("change", { bubbles: true }));
            assert.isTrue(wv._tabsMenuFilterTabBar, "the field follows the box");
            assert.isTrue(Zotero.Prefs.get(PREF), "and the pref");
            assert.deepEqual(calls, ["refreshList"], "the list re-runs, and with it the bar pass");
        }
        finally {
            lib.wvDismissOff(wv, "_wvSettingsOutsideClose");
            host.remove();
        }
    });
});
