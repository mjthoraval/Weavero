/* global describe, it, before, after, beforeEach, afterEach, assert, Zotero, wvT */

// With a filter on, a row goes (a paper trashed, erased or taken out of the collection, a paper folded) and the filter is
// applied again a moment later. A paper picked in between was replaced by the one selected before: the selection was noted only while the kept rows were up to
// date, and the old note was trusted for the number of rows alone (rolling review of 2026-12-27, 12271924-2 M1). Zotero
// reports its own restore of the selection in the same moment: that one must stay too. (A row that COMES is no such case:
// Zotero builds the list anew and the kept rows are dropped with it; seen on 10.0.11 and 11.0.)
// Since 2026-12-28 the kept rows are put right as soon as Zotero has told its lists of the change (filter-fresh.ts, `carryView`):
// out of date at the pick only after a fold, which Zotero announces to nobody. What is selected must be the same both ways.
describe("Weavero — a paper picked between a row's going and the filter's next pass stays selected", function () {
    this.timeout(90000);
    let wv, win, zp, coll, A, B, C, was, base = 0;
    const made = [], HOLD = ["_applyItemsListFilter", "_applyItemsListFilterInner"];
    const iv = () => zp.itemsView, rp = () => iv().rowProvider;
    const quiet = () => wvT.waitFor(() => !wv._filterApplying && !(wv._suppressTreeObserverUntil > Date.now()), 8000, 50);
    const rowOf = (x) => { const p = rp(); for (let i = 0; i < p.getRowCount(); i++) { const r = p.getRow(i); if (r && r.ref && r.ref.id === x.id) return i; } return -1; };
    const selected = () => iv().getSelectedItems().map((i) => i.getDisplayTitle()).sort();
    const pick = (...items) => items.forEach((x, n) => { const i = rowOf(x); assert.isAtLeast(i, 0, "fixture: shown"); if (n) iv().selection.toggleSelect(i); else iv().selection.select(i); });
    const book = async (title, abstractNote) => {
        const it = new Zotero.Item("book"); it.setField("title", title); if (abstractNote) it.setField("abstractNote", abstractNote);
        it.addToCollection(coll.id); await it.saveTx({ skipSelect: true }); made.push(it);
        return it;
    };
    /** `change` takes `gone` rows off the list with the filter's passes held; `then`, then the pass. `told`: Zotero announces it. */
    const rowGoes = async (change, gone, then, told = true) => {
        const n = rp()._rows.length;
        assert.equal(rp()._wvKeepRowsLen, n, "fixture: the kept rows are up to date");
        for (const m of HOLD) wv[m] = () => {};
        try {
            await change();
            assert.isOk(await wvT.waitFor(() => rp()._rows.length === n - gone, 8000), "fixture: the row went");
            if (told) assert.isOk(await wvT.waitFor(() => rp()._wvKeepRowsLen === n - gone, 8000), "the kept rows are put right without a pass");
            else assert.equal(rp()._wvKeepRowsLen, n, "fixture: the kept rows are out of date");
            then();
        }
        finally { for (const m of HOLD) delete wv[m]; }
        wv._applyItemsListFilter({});
        assert.isOk(await wvT.waitFor(() => rp()._wvKeepRowsLen === n - gone && !wv._filterApplying, 8000), "fixture: filtered again");
        await quiet();
    };
    /** A paper the filter leaves out, trashed. */
    const trashed = async (then) => {
        const h = await book("wvps hidden " + made.length);
        wv._wvRecentlyAddedItemIDs = new Map();   // a paper added in the last 10 s is shown whatever the filter says (filter-fresh.ts); a Map, never null: every row would then stay
        assert.isOk(await wvT.waitFor(() => rp()._rows.some((r) => r.ref.id === h.id) && rp()._wvKeepRowsLen === rp()._rows.length && !wv._filterApplying, 8000), "fixture: the paper is in, the filter applied");
        await rowGoes(async () => { h.deleted = true; await h.saveTx(); }, 1, then);
    };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        win = wvT.win(); zp = win.ZoteroPane;
        was = zp.collectionsView.selectedTreeRow && zp.collectionsView.selectedTreeRow.id;
        coll = /** @type {any} */ (new Zotero.Collection()); coll.libraryID = Zotero.Libraries.userLibraryID; coll.name = "wv pick stale"; await coll.saveTx({ skipSelect: true });
        A = await book("wvps A", "x"); B = await book("wvps B", "x"); C = await book("wvps C", "x"); await book("wvps hidden");
        made.push(await Zotero.Attachments.linkFromURL({ url: "https://example.org/wvps", parentItemID: C.id, title: "wvps link" }));
        base = made.length;
        wv._wvRecentlyAddedItemIDs = new Map();
        await zp.collectionsView.selectCollection(coll.id);
        assert.isOk(await wvT.waitFor(() => rowOf(A) >= 0, 10000), "fixture: the collection shown");
        await quiet();
    });
    after(async function () {
        if (zp) { if (was) await zp.collectionsView.selectByID(was); else await zp.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID); }
        await wvT.erase(...made.reverse());
        if (coll) await coll.eraseTx();
    });
    beforeEach(async () => {
        wv._filterState = { groups: [Object.assign(wv._emptyFilterGroup(), { hasAbstract: true })], activeGroupIndex: 0 };
        wv._renderFilterBar(); wv._applyItemsListFilter({ cascade: true, deliberate: true });
        await quiet();
        // A filter set within 300 ms of another pass is applied by its retry, a little later.
        const rows = () => { const p = rp(), out = []; for (let i = 0; i < p.getRowCount(); i++) out.push(p.getRow(i).ref.getDisplayTitle()); return out.join(", "); };
        await wvT.waitFor(() => rows() === "wvps A, wvps B, wvps C", 8000);
        assert.equal(rows(), "wvps A, wvps B, wvps C", "fixture: filtered");
        await quiet();
    });
    afterEach(async () => {
        for (const x of made.splice(base)) if (await Zotero.Items.getAsync(x.id)) await x.eraseTx();   // the case's own papers
        wv._filterState = { groups: [wv._emptyFilterGroup()], activeGroupIndex: 0 };
        wv._renderFilterBar(); wv._applyItemsListFilter({ deliberate: true });
        await quiet();
    });

    it("a paper trashed, another one clicked: the one clicked stays selected", async () => {
        pick(A);
        await trashed(() => pick(B));
        assert.deepEqual(selected(), ["wvps B"]);
    });

    it("a paper folded, another one clicked: the one clicked stays selected", async () => {
        await rp().toggleOpenState(rowOf(C));
        await quiet();
        assert.isOk(await wvT.waitFor(() => rp()._wvKeepRowsLen === rp()._rows.length && rp().isContainerOpen(rowOf(C)), 8000), "fixture: C is open");
        pick(A);
        await rowGoes(() => rp().toggleOpenState(rowOf(C)), 1, () => pick(B), false);
        assert.deepEqual(selected(), ["wvps B"]);
    });

    it("a paper trashed, nothing clicked: the papers selected before stay selected, one or two", async () => {
        pick(B);
        await trashed(() => {});
        assert.deepEqual(selected(), ["wvps B"]);
        pick(A, C);
        await trashed(() => {});
        assert.deepEqual(selected(), ["wvps A", "wvps C"]);
    });

    // The SELECTED paper goes. Zotero then selects the one just below in the unfiltered list, alone, and the item pane shows it:
    // kept when the filter shows that paper, dropped when the filter hides it, before the pass already.
    const ways = {
        "moved to the Trash": async (x) => { x.deleted = true; await x.saveTx(); },
        "taken out of the collection": async (x) => { x.removeFromCollection(coll.id); await x.saveTx(); },
        erased: async (x) => { await x.eraseTx(); made.splice(made.indexOf(x), 1); },
        "moved to the Trash, two selected": async (x) => { x.deleted = true; await x.saveTx(); },
    };
    const paneShows = () => { const ip = zp.itemPane, d = ip.querySelector("item-details"); return ip.getAttribute("view-type") === "item" && d && d.item ? d.item.getDisplayTitle() : ""; };
    for (const [way, go] of Object.entries(ways)) for (const shown of [true, false]) {
        it("the selected paper " + way + ", the filter " + (shown ? "shows" : "hides") + " the one below: " + (shown ? "that one is selected" : "nothing is selected"), async () => {
            const n = made.length, x = await book("wvps D" + n + " a", "x"), below = await book("wvps D" + n + " b", shown ? "x" : "");
            wv._wvRecentlyAddedItemIDs = new Map();
            wv._applyItemsListFilter({});
            assert.isOk(await wvT.waitFor(() => rowOf(x) >= 0 && (rowOf(below) >= 0) === shown && rp()._wvKeepRowsLen === rp()._rows.length && !wv._filterApplying, 8000), "fixture: both are in, the filter applied");
            await quiet();
            if (way.endsWith("two selected")) pick(x, A); else pick(x);
            await rowGoes(() => go(x), 1, () => assert.deepEqual(selected(), shown ? [below.getDisplayTitle()] : [], "before the pass"));
            assert.deepEqual(selected(), shown ? [below.getDisplayTitle()] : []);
            assert.isOk(await wvT.waitFor(() => paneShows() === (shown ? below.getDisplayTitle() : ""), 5000), "the item pane agrees: " + paneShows());
        });
    }
});
