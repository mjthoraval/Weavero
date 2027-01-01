/* global describe, it, before, after, assert, Zotero */

// List All Tabs, the keys: Zotero walks the rows of its own pass by their number, and Enter in the search field opens the
// selected one. The tabs without an item (Researchers) are rows of Weavero's, drawn after that pass: the arrow keys went
// past them, and Enter did nothing when a search found no other tab (review of 2026-12-31).

describe("Weavero — List All Tabs: the keys reach the tabs without an item", function () {
    this.timeout(wvT.budget(30000));
    let ZT, panel, pdf, ids = [];
    const list = () => panel._tabsList || panel.querySelector("#zotero-tabs-menu-list");
    const rows = () => Array.from(list().querySelectorAll(".row[data-tab-id]"));
    const selected = () => Array.from(list().querySelectorAll(".row.selected")).map((r) => r.dataset.tabId);
    const press = (key) => panel._handleKeydown({ key, preventDefault() {}, stopPropagation() {}, target: panel._filterInput });
    const search = (text) => { panel._filterText = text; panel.refreshList({ ignorePreviousSelection: true }); };

    before(async function () {
        const win = /** @type {any} */ (Zotero.getMainWindow());
        ZT = win.Zotero_Tabs;
        panel = win.document.getElementById("zotero-tabs-menu-panel");
        if (!panel || typeof panel.refreshList !== "function" || typeof panel._handleKeydown !== "function") wvT.absent("the tabs menu panel");
        pdf = await wvT.createTestPDFItem("wv-keys");
        const add = (type, title, data) => ZT.add({ type, title, data, select: false }).id;
        ids = [add("wv-keystest", "WV Quokka", {}), add("reader-unloaded", "WV Wombat", { itemID: pdf.id }), add("wv-keystest", "WV Numbat", {})];
        // Zotero builds the list only while the panel shows: say it does.
        Object.defineProperty(panel, "visible", { value: true, configurable: true });
    });
    after(async () => {
        if (panel) { delete panel.visible; panel._filterText = ""; }
        for (const id of ids) { try { ZT.close(id); } catch (e) {} }
        await wvT.erase(pdf);
    });

    it("the arrow keys go through every row, in the list's order, and round", () => {
        search("");
        const all = rows().map((r) => r.dataset.tabId);
        assert.includeMembers(all, ids, "fixture: the three tabs have a row");
        assert.deepEqual(selected(), [ZT.selectedID], "the tab on screen is the selected row, alone");
        const seen = [];
        for (let i = 0; i < all.length; i++) { press("ArrowDown"); assert.lengthOf(selected(), 1); seen.push(selected()[0]); }
        const from = all.indexOf(ZT.selectedID);
        assert.deepEqual(seen, all.map((_, i) => all[(from + 1 + i) % all.length]));
        press("End");
        assert.deepEqual(selected(), [all[all.length - 1]], "End: the last row");
    });

    it("such a tab on screen, the list drawn again while it is open: the keys stay on the row they were on", () => {
        const real = ZT._selectedID;
        ZT._selectedID = ids[0];   // no real select: a tab of this type has nothing to show
        try {
            search("");
            assert.deepEqual(selected(), [ids[0]], "fixture: opened on the tab on screen");
            press("ArrowDown");
            assert.deepEqual(selected(), [ids[1]], "fixture: one row down, a document");
            panel.refreshList();
            assert.deepEqual(selected(), [ids[1]], "still there");
            press("ArrowDown");
            panel.refreshList();
            assert.deepEqual(selected(), [ids[2]], "and on a row of Weavero's");
        }
        finally { ZT._selectedID = real; }
    });

    it("a search that finds such a tab alone: Enter opens it", () => {
        search("quokka");
        assert.deepEqual(rows().filter((r) => !r.hidden).map((r) => r.dataset.tabId), [ids[0]], "fixture: that row alone");
        assert.deepEqual(selected(), [ids[0]]);
        let clicked = "";
        rows()[0].addEventListener("click", (e) => { e.stopImmediatePropagation(); clicked = rows()[0].dataset.tabId; }, true);
        press("Enter");
        assert.strictEqual(clicked, ids[0]);
    });
});
