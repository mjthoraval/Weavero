/* global describe, it, before, after, afterEach, assert, Zotero, wvT */

// A row the column's current tab hides, selected by anything -- Zotero, another plugin, a spec -- switches the
// column to the tab that shows it (MJT 2026-12-06, "Selecting a hidden row switches tab"; feedsel). The Feeds
// tab (feeds-tab.ts) leaves the libraries out, the Collections tab the Feeds row and the feeds; until feedsel only
// Weavero's own jumps switched (group-fold.ts's selectItems / selectCollection / selectSearch layers, bookmarks.ts),
// and a plain `collectionsView.selectByID("L1")` on the Feeds tab never reached My Library: the cascade of
// "fixture: the row L1 selected: expected 'L2' to equal 'L1'" (advsearch-feed-conditions.spec.js and the specs
// after it in the merge tier of devline 347a5769, 2026-12-06; first bad commit ecabf64c, the Feeds tab on by
// default).
//
// FAILS on devline 347a5769 (no selectByID layer): tests 1-3. FAILS on feedsel d0f4b17d (the switch returned
// before the items view loaded): test 5.
//
// Fixtures: throwaway feeds (an .invalid address, checked now so no refresh starts) and one collection, in the
// runner's temp profile, erased in `after`; the pref, the window's tab and its state put back.

describe("Weavero — a hidden row selected by anyone switches the column's tab (feedsel)", function () {
    this.timeout(120000);
    const PREF = "weavero.leftTabFeeds";
    let wv, win, stateWas = null, feed = null, coll = null;
    const cv = () => win.ZoteroPane.collectionsView;
    const sel = () => { const r = cv().selectedTreeRow; return r ? r.id : null; };
    const tab = () => wv._wvLtTabOf(win);
    const MYLIB = () => "L" + Zotero.Libraries.userLibraryID;
    const settle = async (pred, what, ms = 8000) => {
        const ok = await wvT.waitFor(() => { try { return pred() || null; } catch (e) { return null; } }, ms, 50);
        assert.ok(ok, what);
    };
    const toTab = async (t) => {
        wv._wvBmpSetTab(win, t);
        await wv._wvFtSync(win);
        await settle(() => tab() === t, "fixture: the " + t + " tab (now " + tab() + ")");
    };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvFtOn", "_wvFtSync", "_wvFtWant", "_wvLtTabOf", "_wvBmpSetTab", "_wvBmpCapture", "_wvBmpRestore"]) wvT.method(m);
        win = Zotero.getMainWindow();
        stateWas = wv._wvBmpCapture(win) || null;
        Zotero.Prefs.set(PREF, true);
        await settle(() => wv._wvFtOn(), "fixture: the Feeds tab on");
        const f = /** @type {any} */ (new Zotero.Feed());
        f.name = "wv-feedsel " + Zotero.Utilities.randomString(6); f.description = "";
        f.url = "https://wv-feedsel-test.invalid/" + Zotero.Utilities.randomString() + ".xml";
        f.refreshInterval = 24 * 60; f.cleanupReadAfter = 60; f.cleanupUnreadAfter = 90;
        // Checked now: Zotero's scheduler starts no refresh of it (feeds-tab.spec.js feedObj).
        f._set("_feedLastCheck", Zotero.Date.dateToSQL(new Date(), true));
        await f.saveTx({ skipSelect: true });
        feed = f;
        const c = new Zotero.Collection({ libraryID: Zotero.Libraries.userLibraryID, name: "wv-feedsel " + Zotero.Utilities.randomString(6) });
        await c.saveTx({ skipSelect: true });
        coll = c;
        await settle(() => wv._wvFtWant(win) !== "none", "fixture: a feed for the Feeds tab");
    });

    afterEach(async function () {
        // Every test starts on the Collections tab with My Library selected.
        try { await toTab("collections"); await cv().selectByID(MYLIB()); } catch (e) {}
    });

    after(async function () {
        if (!wv || !win) return;
        try { await toTab("collections"); } catch (e) {}
        try { if (coll) await coll.eraseTx(); } catch (e) {}
        try { if (feed && !feed.deleted && Zotero.Libraries.exists(feed.libraryID)) await feed.eraseTx(); } catch (e) {}
        try { Zotero.Prefs.clear(PREF); } catch (e) {}
        try { wv._wvBmpRestore(win, stateWas); } catch (e) {}
    });

    it("on the Feeds tab a plain selectByID of My Library switches to the Collections tab and selects it", async () => {
        await toTab("feeds");
        const ok = await cv().selectByID(MYLIB());
        assert.strictEqual(tab(), "collections", "the Collections tab, at the end of the call");
        assert.isTrue(!!ok, "selectByID answered true");
        assert.strictEqual(sel(), MYLIB(), "My Library selected");
    });

    it("on the Feeds tab a plain selectByID of a collection switches to the Collections tab and selects it", async () => {
        await toTab("feeds");
        const id = "C" + coll.id;
        const ok = await cv().selectByID(id);
        assert.strictEqual(tab(), "collections", "the Collections tab");
        assert.isTrue(!!ok, "selectByID answered true");
        assert.strictEqual(sel(), id, "the collection selected");
    });

    it("on the Collections tab a plain selectByID of a feed switches to the Feeds tab and selects it", async () => {
        await toTab("collections");
        const id = "L" + feed.libraryID;
        const ok = await cv().selectByID(id);
        assert.strictEqual(tab(), "feeds", "the Feeds tab");
        assert.isTrue(!!ok, "selectByID answered true");
        assert.strictEqual(sel(), id, "the feed selected");
    });

    it("a row the tab shows: no switch", async () => {
        await toTab("collections");
        await cv().selectByID("C" + coll.id);
        assert.strictEqual(tab(), "collections", "still the Collections tab");
        await toTab("feeds");
        await cv().selectByID("F1");
        assert.strictEqual(tab(), "feeds", "still the Feeds tab");
    });

    // Zotero's selectByID resolves once the row's items view has LOADED: selectWait awaits the select listeners
    // (libraryTree.js _onSelectionChange), and LibraryView.onCollectionSelected awaits
    // itemsView.changeCollectionTreeRows -> waitForLoad (libraryView.js). A select that switches the tab must
    // keep that contract: a caller that reads the items view right after the await (a jump from a link, a
    // bookmark, a spec) must not see the previous row's items. Red at d0f4b17d: the switch's rebuild selected
    // the row with select events suppressed and released them without waiting, so the caller's selectWait
    // found the row "already selected" and returned before the items view had changed (feeds.spec.js's
    // feeds-3 and "Why relevant" reds, probe 2026-12-06).
    it("a select that switches the tab returns with the row's items view loaded, as Zotero's own does", async () => {
        const item = new Zotero.Item("book");
        item.setField("title", "wv-feedsel items-view " + Zotero.Utilities.randomString(6));
        await item.saveTx({ skipSelect: true });
        try {
            const iv = () => win.ZoteroPane.itemsView;
            // The items view's row(s): Zotero 11 (main) and 10.0.10 alike expose collectionTreeRows, an array
            // (collectionViewItemTree.jsx:1133 at the 10.0.10 tag, :1150 on main); none has a singular
            // collectionTreeRow. Read whichever the running Zotero has, and fail if it has neither, so this test
            // never passes or fails on a property that is not there (master's check, 2026-12-06).
            const viewRow = () => {
                const v = iv();
                if (!v) return null;
                if ("collectionTreeRows" in v) { const rs = v.collectionTreeRows; return rs && rs[0] ? rs[0].id : null; }
                const r = v.collectionTreeRow;
                return r ? r.id : null;
            };
            assert.ok(iv() && ("collectionTreeRows" in iv() || "collectionTreeRow" in iv()), "fixture: the items view exposes its row (collectionTreeRows or collectionTreeRow)");
            await toTab("feeds");
            const feedRow = "L" + feed.libraryID;
            await cv().selectByID(feedRow);
            await settle(() => viewRow() === feedRow, "fixture: the feed's items view (now " + viewRow() + ")");
            await cv().selectByID(MYLIB());
            // Read at once, no wait: what a caller sees right after the await.
            assert.strictEqual(tab(), "collections", "the Collections tab");
            assert.strictEqual(viewRow(), MYLIB(), "the items view is My Library's at the end of the call");
            assert.notStrictEqual(iv().getRowIndexByID(item.id), false, "My Library's item is in the items view at the end of the call");
            // And back: a feed row from the Collections tab.
            await cv().selectByID(feedRow);
            assert.strictEqual(tab(), "feeds", "the Feeds tab");
            assert.strictEqual(viewRow(), feedRow, "the items view is the feed's at the end of the call");
            assert.strictEqual(iv().getRowIndexByID(item.id), false, "My Library's item is no longer in the items view");
        }
        finally { await item.eraseTx(); }
    });

    // The wait above is for the select event of the switch's release, bounded as a safety net only: no
    // select may ever sit out the bound, and a select with no switch waits for nothing (master's check,
    // 2026-12-06). The "same row" case: a release fires the selection change whatever the row
    // (virtualized-table.jsx `set selectEventsSuppressed`, main and 10.0.10), and across a switch the
    // row selected before is not in the new tab's tree anyway -- both checked here.
    it("a select that switches the tab waits for the switch's own select event, never for the bound; one with no switch does not wait", async () => {
        if (typeof wv._wvFtSelWaitStats !== "function") wvT.absent("plugin._wvFtSelWaitStats");
        const st = () => wv._wvFtSelWaitStats();
        const feedRow = "L" + feed.libraryID;
        await toTab("feeds");
        await cv().selectByID(feedRow);
        await settle(() => cv().selectedTreeRow && cv().selectedTreeRow.id === feedRow, "fixture: the feed selected");
        const s0 = st();
        await cv().selectByID(MYLIB());
        const s1 = st();
        assert.strictEqual(tab(), "collections", "the Collections tab");
        assert.strictEqual(s1.waits, s0.waits + 1, "the switch waited for its select event once");
        assert.strictEqual(s1.bound, s0.bound, "the select event ended the wait, not the bound");
        assert.strictEqual(cv().getRowIndexByID(feedRow), false, "the row selected before the switch is not in the new tab's tree");
        // No switch: the row already selected, twice.
        await cv().selectByID(MYLIB());
        await cv().selectByID(MYLIB());
        const s2 = st();
        assert.strictEqual(s2.waits, s1.waits, "a select with no switch did not wait");
        // And back to the Feeds tab: one more wait, ended by the event.
        await cv().selectByID(feedRow);
        const s3 = st();
        assert.strictEqual(tab(), "feeds", "the Feeds tab");
        assert.strictEqual(s3.waits, s2.waits + 1, "the switch back waited for its select event once");
        assert.strictEqual(s3.bound, s0.bound, "no wait ended by the bound");
    });

    it("Weavero's own switch to the Feeds tab from a selected collection stays on the Feeds tab", async () => {
        // The switch's rebuild tries the row that was selected first (feeds-tab.ts _wvFtReload): a collection,
        // hidden by the Feeds rule. That try must never switch back.
        await toTab("collections");
        await cv().selectByID("C" + coll.id);
        assert.strictEqual(sel(), "C" + coll.id, "fixture: the collection selected");
        await toTab("feeds");
        await wvT.sleep(500);   // fixed-wait: give a wrong switch back the time to happen
        assert.strictEqual(tab(), "feeds", "still the Feeds tab");
        assert.notStrictEqual(sel(), "C" + coll.id, "the collection is not selected on the Feeds tab");
    });
});
