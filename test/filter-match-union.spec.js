/* global describe, it, before, after, afterEach, assert, Zotero, wvT */

// The matches of a search belong to EVERY selected collection (review of the filter, 2026-12-26). Zotero asks each
// selected collection row for its items and joins them; Weavero's wrap of `getItems` replaced its own set at each row
// and wrote the last one over Zotero's: the matches of the other collections turned grey and could not be selected,
// and with a Weavero filter on they were gone. In Recently Read, whose set is the parents' plus the attachments read,
// the attachments were taken out again.
describe("Weavero — a search over several collections keeps every match", function () {
    this.timeout(120000);
    let wv, win, zp, cv, cA, cB, a1, a2, b1, b2, par, hit, miss, other, rrPar, rrAtt, modeBack;
    const WORD = "wvunionhit";
    const iv = () => zp.itemsView;
    const rp = () => iv().rowProvider || iv();
    const box = () => { const v = zp.libraryView; return v && typeof v.getElement === "function" ? v.getElement("zotero-tb-search") : win.document.getElementById("zotero-tb-search"); };
    /** The rows shown, through the filter's row numbers. */
    const rows = () => {
        const p = rp(), n = p.getRowCount ? p.getRowCount() : p.rowCount, out = [];
        for (let i = 0; i < n; i++) { const r = p.getRow(i); if (r && r.ref && r.ref.itemTypeID) out.push({ i, id: r.ref.id, open: !!r.isOpen }); }
        return out;
    };
    const at = (it) => { const r = rows().find((x) => x.id === it.id); return r ? r.i : -1; };
    const el = (i) => { const t = win.document.getElementById(iv().id) || win.document.getElementById("item-tree-main"); return t && t.querySelector("[id$='-row-" + i + "']"); };
    const matches = () => rp().searchItemIDs || rp()._searchItemIDs;
    const rowIndexOf = (id) => { for (let i = 0; i < cv.rowCount; i++) if (cv.getRow(i).id === id) return i; return -1; };
    const resting = async () => {
        await wvT.waitFor(() => ((win._wvFilterApplying || wv._filterApplying) ? null : true), 5000, 50);
        await wvT.sleep(900);   // fixed-wait: the search's own re-applies (80 and 300 ms windows) are over, the list says its last word
    };
    /** Zotero's word on one match: in its set, selectable, selected by a select, painted white. */
    const verdict = async (it) => {
        const i = at(it), v = { shown: i >= 0, match: !!(matches() && matches().has(it.id)), selectable: false, selected: false, grey: null };
        if (i < 0) return v;
        const p = rp();
        v.selectable = !!(p.isSelectable ? p.isSelectable(i) : iv().isSelectable(i));
        iv().selection.select(i);
        v.selected = zp.getSelectedItems().some((x) => x.id === it.id);
        const e = el(i);
        v.grey = e ? e.classList.contains("context-row") : null;
        return v;
    };
    const GOOD = { shown: true, match: true, selectable: true, selected: true, grey: false };
    const verdicts = async (map) => { const out = {}; for (const k of Object.keys(map)) out[k] = await verdict(map[k]); return out; };
    const all = (map) => Object.fromEntries(Object.keys(map).map((k) => [k, GOOD]));
    async function selectBoth() {
        cv.selection.select(rowIndexOf("C" + cA.id));
        await wvT.waitFor(() => (rp().collectionTreeRows || []).map((r) => r.id).join() === "C" + cA.id || null, 10000, 50);
        cv.selection.toggleSelect(rowIndexOf("C" + cB.id));
        assert.isOk(await wvT.waitFor(() => (rp().collectionTreeRows || []).length === 2 || null, 10000, 50), "fixture: both collections feed the list");
        await resting();
    }
    async function search(text) {
        box().value = text;
        await iv().setFilter("search", text);
        await resting();
    }
    const mkColl = async (name) => { const c = /** @type {any} */ (new Zotero.Collection()); c.name = name; c.libraryID = Zotero.Libraries.userLibraryID; await c.saveTx(); return c; };
    const mk = async (type, title, coll) => { const it = await wvT.createItem(type, { title }); if (coll) { it.addToCollection(coll.id); await it.saveTx(); } return it; };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        win = wvT.win(); zp = win.ZoteroPane; cv = zp.collectionsView;
        modeBack = Zotero.Prefs.get("search.quicksearch-mode");
        Zotero.Prefs.set("search.quicksearch-mode", "fields");
        cA = await mkColl("WV union A"); cB = await mkColl("WV union B");
        a1 = await mk("journalArticle", WORD + " a one", cA);
        a2 = await mk("journalArticle", WORD + " a two", cA);
        b1 = await mk("journalArticle", WORD + " b one", cB);
        b2 = await mk("journalArticle", WORD + " b two", cB);
        other = await mk("journalArticle", "wv neither", cB);
        const url = "https://example.org/wvunion/";
        // One parent in each collection, itself no match, with one matching child and one that is not.
        par = [await mk("journalArticle", "wv parent a", cA), await mk("journalArticle", "wv parent b", cB)];
        hit = []; miss = [];
        for (const p of par) {
            hit.push(await Zotero.Attachments.linkFromURL({ url: url + "hit", parentItemID: p.id, title: WORD + " child" }));
            miss.push(await Zotero.Attachments.linkFromURL({ url: url + "miss", parentItemID: p.id, title: "plain child" }));
        }
        rrPar = await mk("journalArticle", "wv read parent");
        rrAtt = await wvT.createTestPDFItem("wv-union-read", { parentItemID: rrPar.id });
        if (rrAtt.parentItemID !== rrPar.id) { rrAtt.parentItemID = rrPar.id; await rrAtt.saveTx(); }
        rrAtt.attachmentLastRead = Math.round(Date.now() / 1000);
        await rrAtt.saveTx({ skipDateModifiedUpdate: true });
        await cv.selectLibrary(Zotero.Libraries.userLibraryID);
        await wvT.waitFor(() => (rowIndexOf("C" + cA.id) >= 0 && rowIndexOf("C" + cB.id) >= 0) || null, 10000, 50);
        if (wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear();
    });
    afterEach(async function () {
        wv._clearAllFilters();
        await search("");
        if (wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear();
    });
    after(async function () {
        Zotero.Prefs.set("search.quicksearch-mode", modeBack);
        await cv.selectLibrary(Zotero.Libraries.userLibraryID);
        await wvT.erase(a1, a2, b1, b2, other, ...(par || []), rrPar);
        for (const c of [cA, cB]) { try { if (c) await c.eraseTx(); } catch (e) { /* ignored: gone already */ } }
    });

    it("the matches of both collections are matches: white, selectable", async function () {
        await selectBoth();
        await search(WORD);
        const map = { a1, a2, b1, b2 };
        assert.deepEqual(await verdicts(map), all(map));
        assert.equal(at(other), -1, "an item that does not match is not in the list");
    });

    /** What Select All takes (Ctrl+A calls this), by name: a tag, a move, an export or a delete then acts on it. */
    const selectAll = () => {
        iv().selection.selectAll();
        const ids = zp.getSelectedItems().map((x) => x.id), map = { a1, a2, b1, b2, other, missA: miss[0], missB: miss[1] };
        return Object.keys(map).filter((k) => ids.includes(map[k].id));
    };

    it("Select All takes the matches of both collections, after a search and after a tag", async function () {
        await selectBoth();
        await search(WORD);
        assert.deepEqual(selectAll(), ["a1", "a2", "b1", "b2"], "a search");
        await search("");
        for (const it of [a1, b1]) { it.addTag("wvuniontag"); await it.saveTx(); }
        try {
            await iv().setFilter("tags", new Set(["wvuniontag"]));
            await resting();
            assert.deepEqual(selectAll(), ["a1", "b1"], "a tag");
        }
        finally { await iv().setFilter("tags", new Set()); await resting(); }
    });

    it("the count of the hidden children is right in both collections", async function () {
        await selectBoth();
        await search(WORD);
        const counts = wv._wvApplyViewStOf(rp()).hiddenCounts;
        assert.deepEqual(par.map((p) => (counts && counts.get(p.id)) || 0), [1, 1], "one child of each parent is no match");
    });

    it("a child shown by a reveal is no match, and takes no other match away", async function () {
        await selectBoth();
        await search(WORD);
        const vs = wv._wvApplyViewStOf(rp());
        vs.userRevealedAllIDs = new Set([par[0].id]);
        vs.chevRefreshInFlight = true;   // as the chevron's click does: its refresh keeps the reveal
        await rp().refresh({ restoreSelection: true });
        await resting();
        assert.isAtLeast(at(miss[0]), 0, "the child revealed is in the list");
        assert.isFalse(matches().has(miss[0].id), "and is no match of the search");
        assert.deepEqual([a1, a2, b1, b2, ...hit].map((it) => matches().has(it.id)), [true, true, true, true, true, true], "the matches of both collections stay");
        assert.equal(vs.hiddenCounts && vs.hiddenCounts.get(par[0].id), 1, "the chevron keeps its count");
    });

    it("with a Weavero filter on too, no collection's match is gone", async function () {
        await selectBoth();
        await search(WORD);
        wv._activeGroup().itemType = ["journalArticle"];
        wv._renderFilterBar();
        wv._applyItemsListFilter({ cascade: true });
        await resting();
        const map = { a1, a2, b1, b2 };
        assert.deepEqual(await verdicts(map), all(map));
    });

    it("in Recently Read, the attachment read is a match: white, selectable", async function () {
        let i = -1;
        for (let k = 0; k < cv.rowCount; k++) { const r = cv.getRow(k); if (r.isRecentlyRead && r.isRecentlyRead() && r.ref.libraryID === Zotero.Libraries.userLibraryID) { i = k; break; } }
        assert.isAtLeast(i, 0, "fixture: the library has its Recently Read row");
        cv.selection.select(i);
        assert.isOk(await wvT.waitFor(() => (at(rrPar) >= 0 && (rp().collectionTreeRows || []).some((r) => r.isRecentlyRead())) || null, 10000, 50), "fixture: the item is in Recently Read");
        await resting();
        if (at(rrAtt) < 0) { await rp().toggleOpenState(at(rrPar)); await resting(); }
        assert.deepEqual(await verdicts({ rrAtt }), all({ rrAtt }), "the item expanded");
        // Any change of the library makes the list again.
        await rp().refresh({ restoreSelection: true });
        await resting();
        if (at(rrAtt) < 0) { await rp().toggleOpenState(at(rrPar)); await resting(); }
        assert.deepEqual(await verdicts({ rrAtt }), all({ rrAtt }), "after a refresh");
    });
});
