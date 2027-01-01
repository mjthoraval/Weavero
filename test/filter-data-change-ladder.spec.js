/* global describe, it, before, after, assert, Zotero, wvT */

// Speed plan 2026-11-29, items A1 and A2 (work/perf-plan-2026-11-29.md).
//
// A1. Until 1.3.0-dev.113 the item notifier in index.ts ran a legacy 100-ms
// timer after every item add/modify/delete/trash while a chip was on: a COLD
// `_applyItemsListFilter({cascade: false})` aimed at the focused window
// (`Zotero.getMainWindow()`), for any library, on top of the filter's own
// per-window data-change ladder -- and it paused the row-provider patches on
// every add. The ladder alone covers each case the timer handled; these cases
// prove it, and the first one fails on dev.113 (the timer re-applies a window
// that does not show the library the change happened in).
//
// A2. A feed item's add or modify (Zotero notifies those as 'item' events)
// nulled the plugin-wide verdict cache, so the next chip apply in My Library
// ran cold although no library verdict could have moved. Fails on dev.113.
//
// Written for branch perfa (2026-11-29), which was left behind; taken with filter-fresh.ts's carried view (2026-12-27),
// whose frames test/filter-add-flash.spec.js looks at.
describe("Weavero — the filter's data-change ladder alone follows add, modify, trash and delete (speed plan A1, A2)", function () {
    this.timeout(120000);
    let wv, win, keepA, keepB, feed = null;
    const made = [];
    const sleep = (ms) => wvT.sleep(ms);   // fixed-wait: a pass that must not come has no event
    const iv = () => win.ZoteroPane.itemsView;
    const rpOf = () => iv().rowProvider || iv();
    const inWin = (fn) => wv._wvWithFilterWin(win, fn);
    /** The ids the window SHOWS, through the filter's row translation. */
    const shown = () => {
        const rp = rpOf(), out = [];
        const n = typeof rp.getRowCount === "function" ? rp.getRowCount() : iv().rowCount;
        for (let i = 0; i < n; i++) { const r = rp.getRow(i); if (r && r.ref) out.push(r.ref.id); }
        return out;
    };
    const selected = () => win.ZoteroPane.getSelectedItems().map((it) => it.id);
    async function applies(fn) {
        const seen = [];
        const own = Object.prototype.hasOwnProperty.call(wv, "_applyItemsListFilter");
        const orig = wv._applyItemsListFilter;
        wv._applyItemsListFilter = function (o) {
            try { seen.push({ cascade: !!(o && o.cascade), at: Date.now() }); } catch (e) {}
            return orig.apply(this, arguments);
        };
        try { await fn(); }
        finally { if (own) wv._applyItemsListFilter = orig; else delete wv._applyItemsListFilter; }
        return seen;
    }
    /** Every ladder of this window has run out (light applies: ~3 s). */
    const laddersIdle = () => sleep(3400);   // fixed-wait: its confirming passes leave no trace
    async function book(title, abstractNote) {
        const it = await wvT.createItem("book", abstractNote ? { title, abstractNote } : { title });
        made.push(it);
        return it;
    }
    function chipAbstract() {
        inWin(() => {
            const g = wv._emptyFilterGroup();
            g.hasAbstract = true;
            wv._filterState = { groups: [g], activeGroupIndex: 0 };
            wv._renderFilterBar();
            wv._applyItemsListFilter({ deliberate: true });
        });
    }
    const forgetRecent = (...its) => {
        const r = wv._wvRecentlyAddedItemIDs;
        if (r && typeof r.delete === "function") for (const it of its) r.delete(it.id);
    };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvScheduleReapplyAfterDataChange", "_applyItemsListFilter", "_emptyFilterGroup", "_wvWithFilterWin"]) wvT.method(m);
        win = Zotero.getMainWindow();
        await win.ZoteroPane.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
        await iv().waitForLoad();
        keepA = await book("WV-TEST A1 kept A", "an abstract");
        keepB = await book("WV-TEST A1 kept B", "an abstract");
        // An item created less than 10 s ago is kept whatever the filter
        // (RECENT_WINDOW_MS): not what most cases here are about.
        // One the filter hides: with none, "still filters" could not be told.
        forgetRecent(keepA, keepB, await book("WV-TEST A1 hidden"));
        chipAbstract();
        await laddersIdle();
    });

    after(async function () {
        try { inWin(() => wv._clearAllFilters()); } catch (e) {}
        try { if (feed) await feed.eraseTx(); } catch (e) {}
        for (const it of made.slice().reverse()) { try { await it.eraseTx(); } catch (e) {} }
        await sleep(500);   // fixed-wait: the erased items' last redraws
    });

    it("a change in a library the window does not show re-applies nothing and leaves the patches on", async function () {
        await laddersIdle();
        const rp = rpOf();
        const view0 = rp._wvFilterView;
        assert.ok(view0 && view0.keep, "the chip's view is published");
        const seen = await applies(async () => {
            // 'add' first: dev.113 paused the patches on ANY add while a chip
            // was on (the assertion on `_wvOrigGetRow` below), whatever the
            // library (adversarial review of perfa, item 2).
            for (const ev of ["add", "modify", "trash", "delete"]) {
                await /** @type {any} */ (Zotero.Notifier).trigger(ev, "item", [987654321], { 987654321: { libraryID: 987654 } }, true);
            }
            await sleep(1500);   // fixed-wait: a pass that must not come has no event
        });
        try { wv._wvRecentlyAddedItemIDs.delete(987654321); } catch (e) {}
        assert.strictEqual(seen.length, 0, "no apply at all (dev.113: the 100-ms timer re-applied the focused window): " + JSON.stringify(seen));
        assert.ok(rp._wvOrigGetRow, "the row-provider patches are still installed (dev.113: the add paused them)");
        assert.strictEqual(rp._wvFilterView, view0, "the published view was not touched");
        assert.strictEqual(view0.keepRowsLen, rp._rows.length, "and not marked stale: the add was in another library");
    });

    it("a new item made under a chip is shown and selected once the ladder ran", async function () {
        await laddersIdle();
        const before = shown();
        assert.include(before, keepA.id);
        // Zotero's own New Item path: save, then selectItems (zoteroPane.js newItem).
        const r = await win.ZoteroPane.newItem(Zotero.ItemTypes.getID("book"));
        const it = typeof r === "number" ? Zotero.Items.get(r) : r;
        assert.ok(it && it.id, "newItem made an item");
        made.push(it);
        const itemID = it.id;
        await laddersIdle();
        assert.include(shown(), itemID, "the new item (no abstract) is shown: the recently-added keep");
        assert.include(selected(), itemID, "and selected");
        const rp = rpOf();
        assert.ok(rp._wvOrigGetRow && rp._wvFilterView, "the patches are back on with a published view");
        assert.strictEqual(rp._wvFilterView.keepRowsLen, rp._rows.length, "the view describes the live rows");
        assert.isBelow(shown().length, rp._rows.length, "the chip still filters");
    });

    it("an item edited out of the chip leaves the list", async function () {
        await laddersIdle();
        const it = await book("WV-TEST A1 edited", "soon gone");
        forgetRecent(it);
        await inWin(() => wv._applyItemsListFilter({ deliberate: true }));
        await laddersIdle();
        assert.include(shown(), it.id, "kept while it has an abstract");
        it.setField("abstractNote", "");
        await it.saveTx();
        await laddersIdle();
        assert.notInclude(shown(), it.id, "gone once the abstract is cleared");
        assert.include(shown(), keepA.id, "the others stay");
    });

    it("a trashed item and an erased item leave the list", async function () {
        await laddersIdle();
        const t = await book("WV-TEST A1 trashed", "an abstract");
        const d = await book("WV-TEST A1 erased", "an abstract");
        forgetRecent(t, d);
        await inWin(() => wv._applyItemsListFilter({ deliberate: true }));
        await laddersIdle();
        assert.includeMembers(shown(), [t.id, d.id], "both kept at first");
        await Zotero.Items.trashTx([t.id]);
        await d.eraseTx();
        await laddersIdle();
        assert.notInclude(shown(), t.id, "the trashed item is gone");
        assert.notInclude(shown(), d.id, "the erased item is gone");
        assert.includeMembers(shown(), [keepA.id, keepB.id], "the others stay");
        const rp = rpOf();
        assert.strictEqual(rp._wvFilterView.keepRowsLen, rp._rows.length, "the view describes the live rows");
    });

    // One commit that adds a row and removes another leaves the row COUNT
    // where it was, and `stale()` compares counts only: the keep[] published
    // before the commit would translate the shifted rows and show the wrong
    // items until the ladder's first pass (350 ms or more). A sync and an
    // import replacing an item do this. The add marks the view stale
    // (adversarial review of perfa, item 1).
    it("one commit that adds an item and trashes another never shows the shifted rows through the old keep", async function () {
        await laddersIdle();
        // A kept item between two hidden ones, made in this order: under a
        // title sort and a date-added sort, either direction, the row at the
        // kept one's index after the commit is a hidden item.
        const ha = await book("WV-TEST A1x a hidden");
        const k = await book("WV-TEST A1x b kept, then trashed", "an abstract");
        const hc = await book("WV-TEST A1x c hidden");
        forgetRecent(ha, k, hc);
        await inWin(() => wv._applyItemsListFilter({ deliberate: true }));
        await laddersIdle();
        const rp = rpOf();
        const before = shown();
        assert.include(before, k.id, "kept: it has an abstract");
        assert.notIncludeMembers(before, [ha.id, hc.id], "hidden: no abstract");
        const raw = rp._rows.map((r) => r && r.ref && r.ref.id);
        const p = raw.indexOf(k.id);
        assert.sameMembers([raw[p - 1], raw[p + 1]], [ha.id, hc.id],
            "precondition: the kept row sits between the two hidden ones (sort " + iv().getSortField() + ")");
        let n = null;
        await Zotero.DB.executeTransaction(async () => {
            n = new Zotero.Item("book");
            n.setField("title", "WV-TEST A1x d new");
            n.setField("abstractNote", "an abstract");
            await n.save();                      // 'add' (sent first: notifier.js eventOrder)
            await Zotero.Items.trash([k.id]);    // 'trash', same commit
        });
        made.push(n);
        // Right after the commit, before the ladder's first pass.
        assert.strictEqual(rp._rows.length, raw.length, "the row count is back where it was");
        const v = rp._wvFilterView;
        const stale = !v || rp._rows.length !== v.keepRowsLen;
        if (!stale) {
            const allowed = new Set(before.filter((id) => id !== k.id).concat([n.id]));
            const wrong = shown().filter((id) => !allowed.has(id));
            assert.deepEqual(wrong, [], "a view still in force shows only kept items (the old keep[] over the shifted rows showed a hidden one)");
        }
        await laddersIdle();
        const after = shown();
        assert.include(after, n.id, "the new item is shown");
        assert.notInclude(after, k.id, "the trashed item is gone");
        assert.notIncludeMembers(after, [ha.id, hc.id], "the hidden ones stay hidden");
        assert.strictEqual(rp._wvFilterView.keepRowsLen, rp._rows.length, "the view describes the live rows");
    });

    it("a feed item's add and modify keep the verdict cache (A2)", async function () {
        await laddersIdle();
        feed = /** @type {any} */ (new Zotero.Feed());
        feed.name = "WV-TEST A2 feed";
        feed.description = "";
        feed.url = "https://wv-a2-test.invalid/" + Zotero.Utilities.randomString() + ".xml";
        feed.refreshInterval = 24 * 60;
        feed.cleanupReadAfter = 60;
        feed.cleanupUnreadAfter = 90;
        await feed.saveTx();
        // Zotero shows the feed it has just made; the case is about no window showing one.
        await win.ZoteroPane.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
        await iv().waitForLoad();
        await laddersIdle();
        await inWin(() => { wv._wvLastApplySig = null; wv._applyItemsListFilter({ deliberate: true }); });
        const vc = wv._wvVerdictCache;
        assert.ok(vc, "the chip apply filled the verdict cache");
        const fi = /** @type {any} */ (new Zotero.FeedItem("journalArticle"));
        fi.libraryID = feed.libraryID;
        fi.guid = "wv-a2-" + Zotero.Utilities.randomString();
        fi.setField("title", "WV-TEST A2 feed item");
        await fi.saveTx();                       // 'add', 'item'
        assert.strictEqual(wv._wvVerdictCache, vc, "a feed item's add kept the cache (dev.113: nulled)");
        fi.setField("title", "WV-TEST A2 feed item, edited");
        await fi.saveTx();                       // 'modify', 'item'
        assert.strictEqual(wv._wvVerdictCache, vc, "a feed item's modify kept the cache");
        // A library item's own answers go. Until 1.4 all of them went; now the other papers' stay when the filter reads
        // each paper alone, as Has Abstract does (lib/own-paper.ts; guard filter-own-paper.spec.js).
        assert.isTrue(vc.map.has(keepB.id) && vc.map.has(keepA.id), "fixture: both papers have an answer");
        keepB.setField("abstractNote", "an abstract, edited");
        await keepB.saveTx();
        const after = wv._wvVerdictCache;
        assert.isFalse(!!after && ["map", "match", "desc"].some((k) => after[k].has(keepB.id)), "a library item's modify clears its own answers");
        assert.isTrue(!!after && after.map.has(keepA.id), "and only those");
        // A filter that asks other papers: every answer goes, as before.
        await laddersIdle();
        inWin(() => {
            wv._filterState = { groups: [Object.assign(wv._emptyFilterGroup(), { hasRelated: false })], activeGroupIndex: 0 };
            wv._applyItemsListFilter({ deliberate: true });
        });
        await laddersIdle();
        assert.isTrue(!!wv._wvVerdictCache && wv._wvVerdictCache.map.has(keepA.id), "fixture: answers under Has Related");
        keepB.setField("abstractNote", "an abstract, edited again");
        await keepB.saveTx();
        assert.isNotOk(wv._wvVerdictCache, "a filter that looks at other papers keeps no answer");
        chipAbstract();
        await laddersIdle();
    });
});
