/* global describe, it, before, after, beforeEach, afterEach, assert, Zotero, wvT */

// The items-list filter pane turned off in the Settings while a filter was on: the list was whole again, until the next
// edit, search or collection, which filtered it by the kept filter, with no chip and no button to clear it (rolling
// review of 2026-12-27, 12271931-2 I1). With the pane off no filter acts on the list, the mode of several selected
// collections neither: its button in the list's header goes with the pane. The filter is kept and comes back with it.
describe("Weavero — the filter pane turned off: no filter acts on the list until it is on again", function () {
    this.timeout(120000);
    const PANE = "weavero.enableItemsTreeFilter", TAG = "wv pane off";
    const LIB = () => Zotero.Libraries.userLibraryID;
    let wv, w, T, A, B, both, tagged, plain, ownGroups;
    const inW = (fn) => wv._wvWithFilterWin(w, fn);
    const quiet = () => wvT.waitFor(() => inW(() => !wv._filterApplying && !(wv._suppressTreeObserverUntil > Date.now())), 8000, 50);
    const listed = () => {
        const rp = w.ZoteroPane.itemsView.rowProvider, out = [];
        for (let i = 0; i < rp.getRowCount(); i++) { const r = rp.getRow(i).ref; if (r && r.getDisplayTitle) out.push(r.getDisplayTitle()); }
        return out.sort().join(", ");
    };
    const ALL = "wvpo both, wvpo plain, wvpo tagged";
    const apply = () => inW(() => { wv._applyItemsListFilter({ cascade: true }); });
    const rows = async (want, why) => { await wvT.waitFor(() => listed() === want, 6000, 50); assert.equal(listed(), want, why); };
    const bar = () => w.document.getElementById("wv-filter-bar");
    const chips = () => !!bar() && bar().style.display !== "none";

    async function choose(c) {
        await w.ZoteroPane.collectionsView.selectCollection(c.id);
        assert.isOk(await wvT.waitFor(() => { const r = w.ZoteroPane.itemsView.collectionTreeRows?.[0]; return r && r.ref && r.ref.id === c.id; }, 10000), "fixture: collection shown");
        await quiet();
    }
    /** What filters the list again: an edit, another collection and back, a search typed and cleared. */
    async function changes(want, why) {
        plain.setField("extra", "wv " + Zotero.Utilities.randomString(6)); await plain.saveTx();
        await quiet(); apply(); await quiet();
        await rows(want, why + ": after an edit");
        await choose(B); await choose(A);
        await rows(want, why + ": after another collection and back");
        await w.ZoteroPane.itemsView.setFilter("search", "wvpo"); await quiet();
        await rows(want, why + ": in a search");
        await w.ZoteroPane.itemsView.setFilter("search", ""); await quiet();
        await rows(want, why + ": the search cleared");
    }
    const setState = (more) => inW(() => {
        const g = wv._emptyFilterGroup();
        wv._filterState = Object.assign({ groups: [g], activeGroupIndex: 0 }, more(g));
        wv._renderFilterBar();
    });
    const tagFilter = () => setState((g) => { g.annotationTag = [TAG]; return {}; });

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        const coll = async (n) => { const c = /** @type {any} */ (new Zotero.Collection()); c.libraryID = LIB(); c.name = "wv pane off " + n; await c.saveTx({ skipSelect: true }); return c; };
        A = await coll("A"); B = await coll("B");
        const book = async (title, cs, tag) => { const i = new Zotero.Item("book"); i.setField("title", title); for (const c of cs) i.addToCollection(c.id); if (tag) i.addTag(tag); await i.saveTx({ skipSelect: true }); return i; };
        both = await book("wvpo both", [A, B]); tagged = await book("wvpo tagged", [A], TAG); plain = await book("wvpo plain", [A]);
        wv._wvRecentlyAddedItemIDs = null;   // a paper added in the last 10 s is shown whatever the filter says (filter-fresh.ts)
        w = await wvT.openMainWindow(); T = w.Zotero_Tabs;
        assert.isOk(await wvT.waitFor(bar, 15000), "fixture: the filter's bar");
        ownGroups = Object.prototype.hasOwnProperty.call(wv, "_wvCollSetGroupsFor");
    });
    after(async function () {
        if (w) { try { w.close(); } catch (e) {} await wvT.waitFor(() => !Zotero.getMainWindows().includes(w), 8000); }
        for (const o of [both, tagged, plain, A, B]) if (o) await o.eraseTx();
    });
    beforeEach(async () => { await choose(A); });
    afterEach(async () => {
        if (!ownGroups) delete wv._wvCollSetGroupsFor;
        setState(() => ({})); apply(); await quiet();
    });

    it("a filter on: the list stays whole, and the filter and its chip are back with the pane", async () => {
        tagFilter(); apply(); await quiet();
        await rows("wvpo tagged", "fixture: filtered by its tag");
        await wvT.withPref(PANE, false, async () => {
            assert.isOk(await wvT.waitFor(() => !bar(), 5000), "the bar is gone");
            await rows(ALL, "the pane off");
            await changes(ALL, "the pane off");
        });
        assert.isOk(await wvT.waitFor(bar, 5000), "the bar is back");
        await rows("wvpo tagged", "the pane on again");
        assert.isTrue(chips(), "the chip says it");
        await changes("wvpo tagged", "the pane on again");
    });

    it("the items in all the selected collections only: the same", async () => {
        const real = wv._wvCollSetGroupsFor;
        // Two collections selected, for this window: the list itself shows the first.
        wv._wvCollSetGroupsFor = function (x) { return x === w && w.ZoteroPane.itemsView.collectionTreeRows?.[0]?.ref?.id === A.id ? new Map([[LIB(), [A.id, B.id]]]) : real.call(this, x); };
        setState(() => ({ collSetMode: "all" })); apply(); await quiet();
        await rows("wvpo both", "fixture: in both collections only");
        await wvT.withPref(PANE, false, async () => {
            await rows(ALL, "the pane off");
            plain.setField("extra", "wv " + Zotero.Utilities.randomString(6)); await plain.saveTx();
            await quiet(); apply(); await quiet();
            await rows(ALL, "the pane off, after an edit");
        });
        await rows("wvpo both", "the pane on again");
    });

    // Weavero hears of a tab up to 0.1 s after it is selected (_wvLibraryViewSync): with the pane off nothing else shows it.
    const show = async (id) => {
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvFilterViewShown"), real = wv._wvFilterViewShown;
        let heard = false;
        wv._wvFilterViewShown = function (x, v) { const r = real.apply(this, arguments); if (x === w && v.tabID === id) heard = true; return r; };
        try { T.select(id); assert.isOk(await wvT.waitFor(() => heard || w._wvFilterViewTab === id, 15000), "fixture: tab on screen"); }
        finally { if (own) wv._wvFilterViewShown = real; else delete wv._wvFilterViewShown; }
        await quiet();
    };
    /** Two library tabs on the collection, the first filtered by its tag. */
    async function twoTabs(fn) {
        const first = T.selectedID;
        await w.ZoteroPane.newLibraryTab();
        const t = await wvT.waitFor(() => T._tabs.find((x) => x.id !== first && x.type.startsWith("library")), 10000);
        assert.isOk(t, "fixture: a second library tab");
        try {
            await show(t.id); await choose(A);
            await show(first); await choose(A);
            tagFilter(); apply(); await quiet();
            await rows("wvpo tagged", "fixture: the first tab filtered");
            await fn(first, t.id);
        }
        finally { await show(first); T.close(t.id); }
    }

    it("Zotero 11: turned on again in another library tab, the filter is the first tab's still", async function () {
        if (!wvT.nativeWindows()) this.skip();
        await twoTabs(async (first, second) => {
            await wvT.withPref(PANE, false, async () => { await show(second); });
            await quiet(); apply(); await quiet();
            await rows(ALL, "the second tab has no filter");
            assert.isFalse(chips(), "and no chip");
            await show(first);
            assert.isOk(await wvT.waitFor(() => w._wvFilterViewTab === first, 5000), "the filter follows");
            await rows("wvpo tagged", "the first tab has its filter");
        });
    });

    it("Zotero 11: turned off with the filtered tab in the back, that tab is whole too, and filters again once the pane is on", async function () {
        if (!wvT.nativeWindows()) this.skip();
        await twoTabs(async (first, second) => {
            const back = w.ZoteroPane.getLibraryView(first).itemsView;
            await show(second);
            await wvT.withPref(PANE, false, async () => {
                assert.isOk(await wvT.waitFor(() => !bar(), 5000), "the bar is gone");
                assert.equal(back.rowProvider.getRowCount(), 3, "the tab in the back has its rows");
                await show(first);
                await rows(ALL, "the first tab, the pane off");
                await show(second);
            });
            await show(first);
            await rows("wvpo tagged", "the pane on again");
            await changes("wvpo tagged", "the pane on again");
        });
    });
});
