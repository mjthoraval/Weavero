/* global describe, it, before, after, afterEach, assert, Zotero, wvT */

// The boxes "show non-matching attachments / annotations", clicked with a search on, make the list again, hidden
// meanwhile. Each call kept the visibility it FOUND and put it back: a second click during the first one's refresh
// found "hidden", and the list stayed invisible for good, no further click bringing it back (review, 2026-12-26).
describe("Weavero — the items list is back after the display boxes", function () {
    this.timeout(60000);
    let wv, win, zp, item, own;
    const iv = () => zp.itemsView;
    const tree = () => win.document.getElementById(iv().id) || win.document.getElementById("item-tree-main");
    const seen = () => win.getComputedStyle(tree()).visibility;

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        win = wvT.win(); zp = win.ZoteroPane;
        item = await wvT.createItem("journalArticle", { title: "wvtoggle one" });
        await zp.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
        await iv().waitForLoad();
        await iv().setFilter("search", "wvtoggle");
        assert.isOk(await wvT.waitFor(() => iv().rowProvider.searchMode || null, 10000, 50), "fixture: a search is on");
        assert.equal(seen(), "visible", "fixture: the list is shown");
    });
    afterEach(() => {
        if (own) { delete iv().rowProvider.refresh; if (iv().rowProvider.refresh !== own) iv().rowProvider.refresh = own; own = null; }
        tree().style.visibility = "";
    });
    after(async function () {
        await iv().setFilter("search", "");
        await wvT.erase(item);
    });

    it("two clicks, the second during the first one's refresh (Zotero's own)", async function () {
        const a = wv._refreshForDisplayToggle();
        const hiddenMeanwhile = seen();
        const b = wv._refreshForDisplayToggle();
        await Promise.all([a, b]);
        assert.equal(hiddenMeanwhile, "hidden", "the list is hidden during the refresh");
        assert.equal(seen(), "visible", "the list is shown once both are over");
    });

    /** The refresh answers when the test says so. */
    const held = () => {
        const calls = [], p = iv().rowProvider;
        own = p.refresh;
        p.refresh = () => new Promise((resolve, reject) => { calls.push({ resolve, reject }); });
        return calls;
    };

    it("the list stays hidden until the last refresh ends, whichever ends first", async function () {
        for (const order of [[0, 1], [1, 0]]) {
            const calls = held();
            const runs = [wv._refreshForDisplayToggle(), wv._refreshForDisplayToggle()];
            assert.isOk(await wvT.waitFor(() => calls.length === 2 || null, 3000, 10), "fixture: two refreshes under way");
            calls[order[0]].resolve();
            await runs[order[0]];
            assert.equal(seen(), "hidden", "one refresh is still under way (order " + order + ")");
            calls[order[1]].resolve();
            await runs[order[1]];
            assert.equal(seen(), "visible", "both are over (order " + order + ")");
            iv().rowProvider.refresh = own;
        }
    });

    it("a refresh that fails gives the list back too, alone and beside another", async function () {
        let calls = held();
        const one = wv._refreshForDisplayToggle();
        calls[0].reject(new Error("wv-test: a refresh that fails"));
        await one;
        assert.equal(seen(), "visible", "one refresh, failed");
        const two = [wv._refreshForDisplayToggle(), wv._refreshForDisplayToggle()];
        calls[1].reject(new Error("wv-test: a refresh that fails"));
        await two[0];
        assert.equal(seen(), "hidden", "the other one is still under way");
        calls[2].resolve();
        await two[1];
        assert.equal(seen(), "visible", "both are over");
    });
});
