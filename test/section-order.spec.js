/* global describe, it, before, after, assert, Zotero, wvT */

// The item pane's sections are put in the user's order with the fewest moves, and end where Zotero's own way puts them (src/lib/section-order.ts;
// MJT 2026-12-30 18:48, on switching tabs: "It is still way too slow").
describe("Weavero — the item pane's sections take their order with the fewest moves", function () {
    this.timeout(60000);
    let wv, win, d, item, was;
    const ids = () => d.getPanes().map((p) => p.dataset.pane), kids = () => Array.from(d._paneParent.children).map((e) => e.dataset.pane || e.localName + "#" + e.id);
    /** What `go` puts in the list of sections, how many times. */
    const moved = (go) => { const mo = new win.MutationObserver(() => {}); mo.observe(d._paneParent, { childList: true }); go(); const n = mo.takeRecords().reduce((k, r) => k + r.addedNodes.length, 0); mo.disconnect(); return n; };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        win = Zotero.getMainWindow();
        item = new Zotero.Item("journalArticle");
        item.libraryID = Zotero.Libraries.userLibraryID;
        item.setField("title", "WV-TEST section order"); item.setField("abstractNote", "Words of an abstract.");
        await item.saveTx();
        await win.ZoteroPane.selectItem(item.id);
        d = await wvT.waitFor(() => { const x = win.ZoteroPane.itemPane._itemDetails; return x && x.item && x.item.id === item.id && x.querySelector("#itembox-field-value-title") ? x : null; }, 15000, 50);
        assert.isOk(d, "fixture: the item's pane");
        await wvT.sleep(500);   // fixed-wait: its sections are drawn.
        was = ids();
        assert.isAtLeast(was.length, 5, "fixture: sections");
    });
    after(async function () {
        if (d && was) d.initPaneOrder(was);
        if (item) await wvT.erase(item);
    });

    it("in order already: nothing moves; one out of place: it alone, and Info keeps its fields", function () {
        assert.strictEqual(moved(() => d.initPaneOrder(was)), 0);
        const field = d.querySelector("#itembox-field-value-title"), one = was[was.length - 1], want = [was[0], one, ...was.slice(1, -1)];
        assert.strictEqual(moved(() => d.initPaneOrder(want)), 1);
        assert.deepEqual(ids(), want);
        assert.isTrue(field.isConnected);
        assert.strictEqual(d.querySelector("#itembox-field-value-title"), field, "the same field");
        assert.strictEqual(moved(() => d.initPaneOrder(was)), 1);
        assert.deepEqual(ids(), was);
    });

    it("the same place for each as Zotero's own way gives, sections the order does not name too; Zotero's moves all (tripwire: once it does not, retire lib/section-order.ts)", function () {
        const orders = [was.slice().reverse(), [was[2], was[0], was[4]], [...was.slice(3), ...was.slice(0, 3)], [was[1], "wv-no-such-section", was[0]], [was[3], was[1], was[3]]];
        const run = (o) => { d.initPaneOrder(was); d.initPaneOrder(was); const n = moved(() => d.initPaneOrder(o)); const k = kids(); d.initPaneOrder(was); return { n, k }; };
        const mine = orders.map(run);
        assert.isTrue(wv._wvUnwireMainEntry(win, "section-order"), "the entry declares its undo");
        let zotero;
        try { zotero = orders.map(run); } finally { assert.isTrue(wv._wvWireMainEntry(win, "section-order"), "wired again"); }
        assert.deepEqual(mine.map((x) => x.k), zotero.map((x) => x.k));
        assert.strictEqual(zotero[2].n, was.length, "Zotero's own way moves every section");
        assert.isBelow(mine[2].n, was.length);
        assert.deepEqual(ids(), was);
        this.test.title += " (" + mine.map((x, i) => x.n + " for " + zotero[i].n).join(", ") + ")";
    });
});
