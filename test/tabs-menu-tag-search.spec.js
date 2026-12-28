/* global wvT */
// Issue #78, A (DEC-49; plan work/issue-78-impl-plan.md commit 7, H1-H3, H10):
// the List all Tabs search keeps a tab of the current window when every typed
// word is in its text or in its item's tags, creators, year or titles. Zotero's
// pass is handed the kept tabs and an empty filter, so it draws them with its
// own indexes, "N of M" and empty row; Zotero's bold where the whole text is in
// the title, Weavero's on the words otherwise; what kept the row and is not in
// its text after it, muted (Q3). The item index lives one opening and is given
// back at the hide, which a bubbled hiding does not trigger.

describe("Weavero -- List all Tabs: the search matches tags and creators (current window)", function () {
    this.timeout(60000);
    let wv, lib, win, doc, ZT, panel, parent, child, other;
    const tabIds = [];
    const TAG = "wvtagquux";

    /** @param {string} text */
    const type = async (text) => {
        const input = panel._filterInput || panel.querySelector("#zotero-tabs-menu-filter");
        input.value = text;
        input.dispatchEvent(new win.Event("input", { bubbles: true }));
        assert.isOk(await wvT.waitFor(() => panel._filterText === text.toLowerCase(), 3000), "the panel took the text");
    };
    const list = () => panel._tabsList || panel.querySelector("#zotero-tabs-menu-list");
    /** @param {string} id */
    const rowOf = (id) => list().querySelector('.row[data-tab-id="' + id + '"]');

    before(async function () {
        tabIds.length = 0;   // a rerun alone runs this again: the first pass's are erased
        wv = wvT.plugin();
        lib = wvT.lib();
        if (!wv || !lib) wvT.absent("plugin");
        for (const m of ["_wvTmPanelSearch", "_wvTmDecorateRows", "_wvTmPanelDrop", "_wvTmFilterOn", "_wvTmShownRows"]) wvT.method(m);
        win = wvT.win();
        doc = win.document;
        ZT = win.Zotero_Tabs;
        panel = doc.getElementById("zotero-tabs-menu-panel");
        if (!panel) wvT.absent("#zotero-tabs-menu-panel");
        parent = await wvT.createItem("journalArticle", { title: "WV-TEST droplet impact on films" });
        parent.setCreators([{ firstName: "Marie", lastName: "Zarquon", creatorType: "author" }]);
        parent.setField("date", "2019");
        parent.addTag(TAG);
        await parent.saveTx();
        child = new Zotero.Item("note");
        child.libraryID = parent.libraryID;
        child.parentID = parent.id;
        child.setNote("<p>WV-TEST child note</p>");
        await child.saveTx();
        other = new Zotero.Item("note");
        other.libraryID = parent.libraryID;
        other.setNote("<p>WV-TEST other note</p>");
        await other.saveTx();
        tabIds.push(ZT.add({ type: "note-unloaded", title: "Plain title one", data: { itemID: child.id }, select: false }).id);
        // The note's own title, as Zotero names a note tab: the row shows its item's title.
        tabIds.push(ZT.add({ type: "note-unloaded", title: other.getDisplayTitle(), data: { itemID: other.id }, select: false }).id);
        panel.openPopup(doc.getElementById("tab-bar-container"), "after_start", 0, 0, false, false);
        assert.isOk(await wvT.waitFor(() => panel.state === "open", 5000), "the panel opened");
    });

    after(async function () {
        try { if (panel.state === "open") panel.hidePopup(); } catch (e) {}
        try { ZT.close(tabIds); } catch (e) {}
        await wvT.erase(child, other, parent);
    });

    it("a tag of the parent keeps the tab: Zotero draws it alone, index 0, the tag after the title", async function () {
        const before = ZT._tabs;
        const n = before.length;
        await type(TAG);
        assert.strictEqual(ZT._tabs, before, "Zotero_Tabs._tabs is put back (the same array)");
        assert.lengthOf(ZT._tabs, n, "every tab still there");
        assert.strictEqual(panel._filterText, TAG, "the typed text is put back");
        const native = Array.from(list().querySelectorAll(".row[index]"));
        assert.deepEqual(native.map((r) => r.dataset.tabId), [tabIds[0]], "only the tagged item's tab");
        assert.strictEqual(native[0].getAttribute("index"), "0", "Zotero's own index");
        const args = JSON.parse(native[0].dataset.l10nArgs || "{}");
        assert.strictEqual(args.total, 1, "Zotero's 'N of M' counts the kept tabs");
        const why = native[0].querySelector(".title > .wv-tabs-menu-why");
        assert.isOk(why, "a why span");
        const entry = why.querySelector(".wv-tabs-menu-why-entry[data-kind='tag']");
        assert.isOk(entry, "a tag label: " + why.textContent);
        assert.include(entry.textContent, TAG);
        assert.isOk(entry.querySelector(".wv-tabs-menu-why-icon"), "the tag icon");
        const tip = native[0].querySelector(".title").getAttribute("title");
        assert.include(tip, "Plain title one", "the tooltip keeps the title");
        assert.include(tip, TAG, "and names what kept the row");
    });

    it("a creator's surname and a title word: Weavero's bold on the word, the surname labelled", async function () {
        await type("zarquon plain");
        const row = rowOf(tabIds[0]);
        assert.isOk(row, "kept");
        assert.isNull(rowOf(tabIds[1]), "the other tab left out");
        const bold = Array.from(row.querySelectorAll(".title > label > b")).map((b) => b.textContent);
        assert.deepEqual(bold, ["Plain"], "the title word bolded in the raw title");
        const kinds = Array.from(row.querySelectorAll(".wv-tabs-menu-why-entry")).map((e) => e.dataset.kind + ":" + e.textContent);
        assert.deepEqual(kinds, ["creator:Zarquon"]);
    });

    it("the whole text in a title: Zotero's own rule and bold, no label", async function () {
        await type("other note");
        assert.isNull(rowOf(tabIds[0]), "the first tab does not match");
        const row = rowOf(tabIds[1]);
        assert.isOk(row, "kept by Zotero's rule");
        const bold = Array.from(row.querySelectorAll(".title > label > b")).map((b) => b.textContent);
        assert.deepEqual(bold, ["other note"], "Zotero's createLabel bold");
        assert.isNull(row.querySelector(".wv-tabs-menu-why"), "nothing to explain");
    });

    it("no match: Zotero's empty row", async function () {
        await type("zzqqxx-nomatch");
        assert.lengthOf(list().querySelectorAll(".row[index]"), 0);
        assert.isOk(list().querySelector("#zotero-tabs-menu-row-empty"), "Zotero's empty row");
    });

    it("the bulk move's interface (W2): filter on, the shown live rows", async function () {
        await type(TAG);
        assert.isTrue(wv._wvTmFilterOn(list()), "text typed: on");
        const shown = wv._wvTmShownRows(list());
        const mine = shown.find((r) => r.tabId === tabIds[0]);
        assert.isOk(mine, "the kept tab: " + JSON.stringify(shown.map((r) => r.tabId)));
        assert.strictEqual(mine.win, win, "its window");
        assert.isUndefined(shown.find((r) => r.tabId === tabIds[1]), "a left-out tab is not shown");
    });

    it("the index lives one opening: a bubbled hiding keeps it, the panel's hide gives it back", async function () {
        await type(TAG);
        assert.isOk(panel._wvTmIndex, "the index exists during the search");
        const keys = () => lib.wvListenKeys(panel).map((k) => k.key);
        assert.include(keys(), "lazy:tabsMenu:tmIndex", "its hide listener");
        // A submenu or group menu inside the panel bubbles its own hiding (menu-bubble-guard).
        const inner = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        list().appendChild(inner);
        inner.dispatchEvent(new win.Event("popuphiding", { bubbles: true }));
        inner.remove();
        assert.isOk(panel._wvTmIndex, "a bubbled hiding leaves it");
        panel.hidePopup();
        assert.isOk(await wvT.waitFor(() => panel.state === "closed", 5000), "closed");
        assert.isUndefined(panel._wvTmIndex, "dropped at the hide");
        assert.notInclude(keys(), "lazy:tabsMenu:tmIndex", "its listener taken off");
        panel.openPopup(doc.getElementById("tab-bar-container"), "after_start", 0, 0, false, false);
        assert.isOk(await wvT.waitFor(() => panel.state === "open", 5000), "reopened");
    });
});
