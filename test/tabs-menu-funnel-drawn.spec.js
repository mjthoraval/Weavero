/* global wvT */
// Issue #78 plan H1 (the funnel part): a native tab of the current window that
// fails a funnel choice -- file type, library, tag -- is left out of Zotero's
// pass, as a tab the typed text does not match is. Zotero then draws only the
// tabs that pass, with its own indexes, so its arrow keys (which skip only rows
// with the `hidden` attribute, tabsMenuPanel.js) never land on a row the funnel
// hid; the funnel used to hide them by class. Zotero_Tabs._tabs is put back.

describe("Weavero -- List all Tabs: the funnel leaves Zotero's drawn list", function () {
    this.timeout(60000);
    let wv, win, doc, ZT, panel, parent, child, other, saved;
    const tabIds = [];
    const TAG = "wvfunneldrawn";

    const list = () => panel._tabsList || panel.querySelector("#zotero-tabs-menu-list");
    const drawnIds = () => Array.from(list().querySelectorAll(".row[index]")).map((r) => r.dataset.tabId);

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvTabsFunnelPassesTab", "_wvTabsFilterAnyActive"]) wvT.method(m);
        win = wvT.win();
        doc = win.document;
        ZT = win.Zotero_Tabs;
        panel = doc.getElementById("zotero-tabs-menu-panel");
        if (!panel) wvT.absent("#zotero-tabs-menu-panel");
        saved = { ft: wv._tabsMenuFileTypeFilter, lf: wv._tabsMenuLibraryFilter, tf: wv._tabsMenuTagFilter };
        parent = await wvT.createItem("journalArticle", { title: "WV-TEST funnel drawn parent" });
        parent.addTag(TAG);
        await parent.saveTx();
        child = new Zotero.Item("note");
        child.libraryID = parent.libraryID;
        child.parentID = parent.id;
        child.setNote("<p>WV-TEST funnel drawn child</p>");
        await child.saveTx();
        other = new Zotero.Item("note");
        other.libraryID = parent.libraryID;
        other.setNote("<p>WV-TEST funnel drawn other</p>");
        await other.saveTx();
        tabIds.push(ZT.add({ type: "note-unloaded", title: "Funnel child", data: { itemID: child.id }, select: false }).id);
        tabIds.push(ZT.add({ type: "note-unloaded", title: "Funnel other", data: { itemID: other.id }, select: false }).id);
        panel.openPopup(doc.getElementById("tab-bar-container"), "after_start", 0, 0, false, false);
        assert.isOk(await wvT.waitFor(() => panel.state === "open", 5000), "the panel opened");
    });

    after(async function () {
        wv._tabsMenuFileTypeFilter = saved.ft;
        wv._tabsMenuLibraryFilter = saved.lf;
        if (saved.tf === undefined) delete wv._tabsMenuTagFilter;
        else wv._tabsMenuTagFilter = saved.tf;
        try { if (panel.state === "open") panel.hidePopup(); } catch (e) {}
        try { ZT.close(tabIds); } catch (e) {}
        await wvT.erase(child, other, parent);
    });

    const fresh = () => {
        wv._tabsMenuFileTypeFilter = { include: new Set(), exclude: new Set() };
        wv._tabsMenuLibraryFilter = new Map();
        wv._tabsMenuTagFilter = { include: new Set(), exclude: new Set() };
    };

    it("no choice: Zotero draws every tab", function () {
        fresh();
        panel.refreshList();
        const ids = drawnIds();
        assert.includeMembers(ids, tabIds, "both test tabs drawn");
    });

    it("a tag chosen: only the tabs whose items carry it get Zotero's rows and indexes; Zotero_Tabs._tabs put back", function () {
        fresh();
        wv._tabsMenuTagFilter.include.add(TAG);
        const before = ZT._tabs;
        const n = before.length;
        panel.refreshList();
        assert.strictEqual(ZT._tabs, before, "the same array, put back");
        assert.lengthOf(ZT._tabs, n, "every tab still there");
        const ids = drawnIds();
        assert.include(ids, tabIds[0], "the child of the tagged parent stays");
        assert.notInclude(ids, tabIds[1], "the other note is not drawn by Zotero at all");
        const idx = Array.from(list().querySelectorAll(".row[index]")).map((r) => Number(r.getAttribute("index")));
        assert.deepEqual(idx, idx.map((_, i) => i), "contiguous indexes: the arrows walk the shown rows only");
    });

    it("a file type excluded: its tabs leave Zotero's pass, the Library tab stays", function () {
        fresh();
        wv._tabsMenuFileTypeFilter.exclude.add(child.getItemTypeIconName(true));
        panel.refreshList();
        const ids = drawnIds();
        assert.notInclude(ids, tabIds[0]);
        assert.notInclude(ids, tabIds[1]);
        assert.isOk(list().querySelector(".row[index]"), "a row is still drawn (the Library tab passes every choice)");
        assert.isNull(list().querySelector("#zotero-tabs-menu-row-empty"), "so never Zotero's empty row");
    });

    it("the library excluded: its tabs leave Zotero's pass", function () {
        fresh();
        wv._tabsMenuLibraryFilter.set(parent.libraryID, "exclude");
        panel.refreshList();
        const ids = drawnIds();
        assert.notInclude(ids, tabIds[0]);
        assert.notInclude(ids, tabIds[1]);
        fresh();
        panel.refreshList();
        assert.includeMembers(drawnIds(), tabIds, "cleared: drawn again");
    });

    // Review 2026-12-12 (blocker): the funnel's choices outlive the panel, and
    // its popup's refresh only regrouped the rows already drawn -- a choice made
    // or cleared there never ran Zotero's pass again.
    const anchor = () => doc.getElementById("wv-tabs-menu-filetype-btn") || panel.querySelector("button") || panel;
    function withFunnel(fn) {
        wv._toggleTabsMenuFileTypePopup(win, panel, anchor());
        const pop = panel.querySelector("#wv-tabs-menu-filetype-popup");
        assert.isOk(pop, "the funnel popup");
        try { return fn(pop); }
        finally {
            try { wvT.lib().wvDismissOff(wv, "_wvFileTypeOutsideClose"); } catch (e) {}
            try { pop.remove(); } catch (e) {}
        }
    }

    it("reopened with a tag on, then the funnel's Clear: every tab is drawn again by Zotero, with its indexes", function () {
        fresh();
        wv._tabsMenuTagFilter.include.add(TAG);
        panel.refreshList();   // the panel opening with the choice still on
        assert.notInclude(drawnIds(), tabIds[1], "fixture: the other note left out");
        withFunnel((pop) => {
            const clear = pop.querySelector(".wv-filter-clear-btn");
            assert.isOk(clear, "the funnel's Clear (shown while a choice is on)");
            clear.click();
            assert.isFalse(wv._wvTabsFilterAnyActive(), "no choice left");
            assert.includeMembers(drawnIds(), tabIds, "both tabs back in Zotero's list after Clear: " + JSON.stringify(drawnIds()));
            const idx = Array.from(list().querySelectorAll(".row[index]")).map((r) => Number(r.getAttribute("index")));
            assert.deepEqual(idx, idx.map((_, i) => i), "contiguous indexes");
        });
    });

    it("a tag chip clicked with the panel open: the other tab leaves Zotero's list, so the arrow keys cannot reach it", function () {
        fresh();
        panel.refreshList();
        assert.includeMembers(drawnIds(), tabIds, "fixture: both drawn");
        withFunnel((pop) => {
            const chip = [...pop.querySelectorAll(".wv-tabs-tag-chip")].find((b) => b.dataset.tag === TAG);
            assert.isOk(chip, "the chip of the parent's tag");
            chip.click();
            assert.isTrue(wv._tabsMenuTagFilter.include.has(TAG), "included");
            assert.notInclude(drawnIds(), tabIds[1], "the other note is no longer one of Zotero's rows");
            assert.isNull(list().querySelector('.row[data-tab-id="' + tabIds[1] + '"]:not([hidden])'), "no row of it left for the keys (hidden by class only)");
            assert.include(drawnIds(), tabIds[0], "the tagged one stays");
        });
    });
});
