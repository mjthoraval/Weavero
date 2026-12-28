/* global describe, it, before, after, afterEach, assert, Zotero, wvT */

// "Also Filter the Tab Bar" follows the funnel in EVERY list (review of 1.4.0, 2026-12-18). In the list sorted by
// library the bar was written at the end of the grouping, which returns early when the funnel leaves no tab, and in
// a window with one library and no Library tab: the bar then kept the previous choice, and a Clear under a typed
// search left tabs hidden with no choice on to explain it. (What the bar hides for each choice:
// tabs-bar-filter-option.spec.js.)

describe("Weavero — tabs funnel: the tab bar follows the funnel whatever the list draws", function () {
    this.timeout(60000);
    const TAG = "wvbarfollows";
    let wv, win, doc, ZT, panel, parent, child, other, saved;
    const tabIds = [];

    const field = () => panel._filterInput || panel.querySelector("#zotero-tabs-menu-filter");
    const type = async (text) => {
        const input = field();
        input.value = text;
        input.dispatchEvent(new win.Event("input", { bubbles: true }));
        assert.isOk(await wvT.waitFor(() => panel._filterText === text.toLowerCase(), 3000), "the panel took the text");
    };
    const fresh = () => {
        wv._tabsMenuFileTypeFilter = { include: new Set(), exclude: new Set() };
        wv._tabsMenuLibraryFilter = new Map();
        wv._tabsMenuTagFilter = { include: new Set(), exclude: new Set() };
    };
    /** The test tabs the bar of `w` hides; null: no sheet at all. */
    const hidden = (w = win) => {
        const s = w.document.getElementById("wv-tab-bar-filter-style");
        return s ? tabIds.filter((id) => s.textContent.includes("\"" + w.CSS.escape(id) + "\"")) : null;
    };
    const mark = (w = win) => w.document.getElementById("zotero-tb-tabs-menu").classList.contains("wv-tabs-menu-filter-active");

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_applyTabBarFilter", "_wvTabsMenuFunnelChanged"]) wvT.method(m);
        win = wvT.win();
        doc = win.document;
        ZT = win.Zotero_Tabs;
        panel = doc.getElementById("zotero-tabs-menu-panel");
        if (!panel) wvT.absent("#zotero-tabs-menu-panel");
        saved = { ft: wv._tabsMenuFileTypeFilter, lf: wv._tabsMenuLibraryFilter, tf: wv._tabsMenuTagFilter, on: wv._tabsMenuFilterTabBar, sort: wv._tabsMenuGroupByLibrary };
        parent = await wvT.createItem("journalArticle", { title: "WV-TEST bar follows parent" });
        parent.addTag(TAG);
        await parent.saveTx();
        child = new Zotero.Item("note");
        child.libraryID = parent.libraryID;
        child.parentID = parent.id;
        child.setNote("<p>WV-TEST bar follows child</p>");
        await child.saveTx();
        other = new Zotero.Item("note");
        other.libraryID = parent.libraryID;
        other.setNote("<p>WV-TEST bar follows other</p>");
        await other.saveTx();
        tabIds.push(ZT.add({ type: "note-unloaded", title: "Bar follows child", data: { itemID: child.id }, select: false }).id);
        tabIds.push(ZT.add({ type: "note-unloaded", title: "Bar follows other", data: { itemID: other.id }, select: false }).id);
        wv._tabsMenuFilterTabBar = true;
        wv._tabsMenuGroupByLibrary = true;
        fresh();
        panel.openPopup(doc.getElementById("tab-bar-container"), "after_start", 0, 0, false, false);
        assert.isOk(await wvT.waitFor(() => panel.state === "open", 5000), "the panel opened");
    });

    after(async function () {
        wv._tabsMenuFileTypeFilter = saved.ft;
        wv._tabsMenuLibraryFilter = saved.lf;
        if (saved.tf === undefined) delete wv._tabsMenuTagFilter;
        else wv._tabsMenuTagFilter = saved.tf;
        if (saved.on === undefined) delete wv._tabsMenuFilterTabBar;
        else wv._tabsMenuFilterTabBar = saved.on;
        wv._tabsMenuGroupByLibrary = saved.sort;
        try { if (panel.state === "open") { panel.refreshList(); panel.hidePopup(); } } catch (e) {}
        try { const s = doc.getElementById("wv-tab-bar-filter-style"); if (s) s.remove(); } catch (e) {}
        try { ZT.close(tabIds); } catch (e) {}
        await wvT.erase(child, other, parent);
    });

    afterEach(async function () {
        fresh();
        wv._tabsMenuFilterTabBar = true;
        try { await type(""); panel.refreshList(); } catch (e) {}
    });

    it("a file type no open tab has: the bar hides them all, as the list does", function () {
        wv._tabsMenuFileTypeFilter.include.add("attachmentEPUB");
        wv._wvTabsMenuFunnelChanged(panel);
        assert.deepEqual(hidden(), tabIds, "both tabs out of the bar");
        assert.isTrue(mark(), "the List all Tabs button carries its mark");
    });

    it("the funnel cleared under a typed search of one library's tabs: the bar shows every tab again", async function () {
        wv._tabsMenuFileTypeFilter.include.add("attachmentEPUB");
        wv._tabsMenuGroupByLibrary = false;   // written by the flat list, whichever build
        wv._wvTabsMenuFunnelChanged(panel);
        wv._tabsMenuGroupByLibrary = true;
        assert.deepEqual(hidden(), tabIds, "fixture: both tabs out of the bar");
        await type("bar follows");
        fresh();
        wv._wvTabsMenuFunnelChanged(panel);
        const drawn = Array.from(panel._tabsList.querySelectorAll(".row[index]")).map((r) => r.dataset.tabId).filter(Boolean);
        assert.sameMembers(drawn, tabIds, "fixture: the search draws the two tabs, without the Library tab");
        assert.isNull(hidden(), "no choice on: nothing hidden in the bar");
        assert.isFalse(mark(), "and no mark on the button");
    });

    it("a window with one library and no Library tab (Zotero 11): the bar follows the choice", function () {
        const all = ZT._tabs;
        wv._tabsMenuTagFilter.include.add(TAG);
        ZT._tabs = all.filter((t) => tabIds.includes(t.id));
        try { wv._wvTabsMenuFunnelChanged(panel); }
        finally { ZT._tabs = all; }
        assert.deepEqual(hidden(), [tabIds[1]], "the untagged tab out of the bar, the tagged one's kept");
    });

    it("the funnel switched off in Settings: its choices go with its button", async function () {
        await wvT.withPref("weavero.enableTabsFileTypeFilter", true, async () => {
            wv._tabsMenuFileTypeFilter.include.add("attachmentEPUB");
            wv._tabsMenuTagFilter.include.add(TAG);
            wv._wvTabsMenuFunnelChanged(panel);
            assert.deepEqual(hidden(), tabIds, "fixture: both tabs out of the bar");
            Zotero.Prefs.set("weavero.enableTabsFileTypeFilter", false);
            assert.isFalse(wv._wvTabsFilterAnyActive(), "no choice left on");
            panel.refreshList();
            assert.isNull(hidden(), "nothing hidden in the bar");
            const drawn = Array.from(panel._tabsList.querySelectorAll(".row:not(.wv-tabs-menu-row-hidden)")).map((r) => r.dataset.tabId);
            assert.includeMembers(drawn, tabIds, "nor in the list");
        });
    });

    it("the tabs menu switched off in Settings, the funnel with it: its choices go too", async function () {
        await wvT.withPref("weavero.tabsMenu", true, () => wvT.withPref("weavero.enableTabsFileTypeFilter", true, async () => {
            wv._tabsMenuFileTypeFilter.include.add("attachmentEPUB");
            wv._tabsMenuTagFilter.include.add(TAG);
            wv._wvTabsMenuFunnelChanged(panel);
            assert.deepEqual(hidden(), tabIds, "fixture: both tabs out of the bar");
            Zotero.Prefs.set("weavero.tabsMenu", false);
            assert.isFalse(wv._wvTabsFilterAnyActive(), "no choice left on");
            panel.refreshList();
            assert.isNull(hidden(), "nothing hidden in the bar");
            const drawn = Array.from(panel._tabsList.querySelectorAll(".row:not(.wv-tabs-menu-row-hidden)")).map((r) => r.dataset.tabId);
            assert.includeMembers(drawn, tabIds, "nor in the list");
        }));
    });

    // The choices are every window's, the bars each window's own.
    it("the funnel cleared in one window: another window's bar shows its tabs again", async function () {
        const w2 = await wvT.openMainWindow();
        assert.ok(w2, "a second main window");
        let id2 = null;
        try {
            id2 = w2.Zotero_Tabs.add({ type: "note-unloaded", title: "Bar follows second", data: { itemID: other.id }, select: false }).id;
            const bar2 = () => {
                const s = w2.document.getElementById("wv-tab-bar-filter-style");
                return !!s && s.textContent.includes("\"" + w2.CSS.escape(id2) + "\"");
            };
            wv._tabsMenuTagFilter.include.add(TAG);
            wv._wvTabsMenuFunnelChanged(panel);
            assert.isTrue(bar2(), "a choice made in the first window: the second's bar follows");
            assert.isTrue(mark(w2), "and its List all Tabs button's mark");
            wv._wvTabsFunnelApply(w2, panel);   // as drawn by its own list, whichever build
            fresh();
            wv._wvTabsMenuFunnelChanged(panel);
            assert.isFalse(bar2(), "cleared in the first window: nothing hidden in the second");
            assert.isFalse(mark(w2), "and no mark");
        }
        finally {
            try { if (id2) w2.Zotero_Tabs.close(id2); } catch (e) {}
            w2.close();
            await wvT.waitFor(() => w2.closed, 10000);
        }
    });

    // A tab opened while the bar is filtered stayed in it until the list was drawn again (small140, 2026-12-22): the
    // choices hold for it too, with the List all Tabs panel closed.
    it("a tab opened while the bar is filtered, the list closed: the filter applies to it, by file type and by tag", async function () {
        const more = [];
        const open = (title, item) => { const id = ZT.add({ type: "note-unloaded", title, data: { itemID: item.id }, select: false }).id; more.push(id); return id; };
        const out = (id) => { const s = doc.getElementById("wv-tab-bar-filter-style"); return !!s && s.textContent.includes("\"" + win.CSS.escape(id) + "\""); };
        const drawn = (id) => wvT.waitFor(() => doc.querySelector('#tab-bar-container .tab[data-id="' + win.CSS.escape(id) + '"]'), 5000, 20);
        const hide = async () => { panel.hidePopup(); assert.isOk(await wvT.waitFor(() => panel.state === "closed", 5000), "the panel closed"); };
        const show = async () => { if (panel.state === "open") return; panel.openPopup(doc.getElementById("tab-bar-container"), "after_start", 0, 0, false, false); assert.isOk(await wvT.waitFor(() => panel.state === "open", 5000), "the panel opened"); };
        try {
            wv._tabsMenuFileTypeFilter.include.add("attachmentEPUB");
            wv._wvTabsMenuFunnelChanged(panel);
            assert.deepEqual(hidden(), tabIds, "fixture: both tabs out of the bar");
            await hide();
            const a = open("Bar follows new", other);
            const el = await drawn(a);
            assert.ok(el, "fixture: the new tab is in the bar");
            assert.ok(await wvT.waitFor(() => out(a) || null, 3000, 20), "a note, only EPUBs asked for: out of the bar");
            assert.equal(win.getComputedStyle(el).display, "none", "and not drawn");
            assert.deepEqual(hidden(), tabIds, "the others as before");
            // By tag: the tagged paper's note stays, the other goes.
            await show();
            fresh();
            wv._tabsMenuTagFilter.include.add(TAG);
            wv._wvTabsMenuFunnelChanged(panel);
            await hide();
            const b = open("Bar follows tagged", child), c = open("Bar follows untagged", other);
            await drawn(c);
            assert.ok(await wvT.waitFor(() => out(c) || null, 3000, 20), "without the tag: out");
            assert.isFalse(out(b), "with its paper's tag: kept");
            assert.deepEqual(hidden(), [tabIds[1]], "the others as before");
            assert.isNotOk(panel._wvTmIndex, "no tag index left on the closed panel");
            // No choice on: a new tab is simply there.
            await show();
            fresh();
            wv._wvTabsMenuFunnelChanged(panel);
            await hide();
            const d = open("Bar follows none", other);
            await drawn(d);
            await wvT.sleep(100);   // fixed-wait: nothing may follow
            assert.isNull(hidden(), "nothing hidden");
        }
        finally {
            await show();
            try { ZT.close(more); } catch (e) {}
        }
    });
});
