/* global describe, it, before, after, beforeEach, assert, Zotero, Services, wvT */

// A feed is selectable under a folded Feeds row (left-pane-toolbar-D plan, fact c; 2026-12-07).
//
// Zotero's CollectionTree.selectLibrary looks the row up with getRowIndexByID, which sees rows on
// screen only, and nothing of Zotero's opens the Feeds row ("F1") first: a feed ("L" + its
// libraryID) under a closed Feeds row is never selected -- startup restore, a library tab's
// restore, Add Feed's select, restoreSelection after a reload (collectionTree.jsx selectByID ->
// selectLibrary; Zotero 11's _expandToID answers an "L" id without expanding anything). Plain
// Zotero fails the same way after a hand fold of Feeds. Weavero opens "F1" first, in group-fold's
// "grpfold" layers on selectLibrary and _expandToID (src/modules/group-fold.ts _wvGfOpenFeedsFor).
// The first three tests FAIL before that fix (the feed row is out of the tree, the call answers
// false); the last one holds the explicit setter for Group Libraries, _wvGfSetFolded, that the left
// pane's Show Only / Show All Sections use (never a toggle).
//
// Fixtures: one local feed whose first refresh is not due (no network), one local group (Zotero's
// own test recipe, as group-libraries-fold.spec.js; a made-up id, never a real group), the Feeds
// tab off (on, the Collections tab's tree has no Feeds row). Everything put back in `after`.

describe("Weavero — a feed is selectable under a folded Feeds row", function () {
    this.timeout(60000);
    const GF_PREF = "weavero.groupLibrariesCollapsed";
    const FT_PREF = "weavero.leftTabFeeds";
    const OPEN_PREF = "sourceList.persist";
    const B = Services.prefs.getBranch("extensions.zotero.");
    const LIB = () => Zotero.Libraries.userLibraryID;
    let wv, win, cv, feed = null, group = null;
    let ftHad, gfHad, openHad, f1WasOpen = null;

    const prefRead = (name) => B.prefHasUserValue(name) ? Zotero.Prefs.get(name) : undefined;
    const prefPut = (name, v) => { try { if (v === undefined) Zotero.Prefs.clear(name); else Zotero.Prefs.set(name, v); } catch (e) {} };
    const idx = (id) => { const i = cv._rowMap ? cv._rowMap[id] : undefined; return typeof i === "number" ? i : -1; };
    const feedID = () => "L" + feed.libraryID;
    const f1Open = () => { const i = idx("F1"); return i >= 0 && !!cv.isContainerOpen(i); };
    const focusedID = () => { try { const r = cv.getRow(cv.selection.focused); return r ? r.id : null; } catch (e) { return null; } };
    const selectedIDs = () => Array.from(cv.selection.selected).map((i) => { const r = cv.getRow(i); return r ? r.id : null; });
    const rowIDs = () => { const out = []; for (let i = 0; i < cv.rowCount; i++) out.push(cv.getRow(i).id); return out; };

    /** The Feeds row closed through Zotero's own toggle (a toggle: tested first). */
    const closeFeeds = async () => {
        const i = idx("F1");
        assert.isAtLeast(i, 0, "fixture: a Feeds row (rows " + rowIDs().join(" ") + ")");
        if (cv.isContainerOpen(i)) await cv.toggleOpenState(i);
        assert.isTrue(await wvT.waitFor(() => !f1Open() && idx(feedID()) < 0, 5000) || false,
            "fixture: the Feeds row closed, the feed's row out of the tree (rows " + rowIDs().join(" ") + ")");
    };
    const toMyLibrary = async () => {
        // fixed-wait: a cap on Zotero's selectWait (it can wait for a select event that never comes), not a wait.
        if (focusedID() !== "L" + LIB()) await Promise.race([cv.selectLibrary(LIB()), wvT.sleep(4000)]);
        assert.isTrue(await wvT.waitFor(() => focusedID() === "L" + LIB(), 5000) || false, "fixture: My Library selected");
    };
    const assertFeedSelected = (how, r) => {
        assert.isTrue(!!r, how + " answers true (got " + r + ")");
        assert.isTrue(f1Open(), how + ": the Feeds row is open");
        assert.strictEqual(focusedID(), feedID(), how + ": the feed's row is focused (rows " + rowIDs().join(" ") + ")");
        assert.deepEqual(selectedIDs(), [feedID()], how + ": the feed's row alone is selected");
    };

    before(async function () {
        this.timeout(60000);
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvGfSetFolded", "_wvGfOpenFeedsFor", "_wvGfStateOf", "_wvGfHeaderIndex", "_wvGfBlockEnd"]) wvT.method(m);
        win = Zotero.getMainWindow();
        ftHad = prefRead(FT_PREF);
        gfHad = prefRead(GF_PREF);
        openHad = prefRead(OPEN_PREF);
        // The Feeds tab off (on by default since 2026-12-06): the Collections tab's tree then
        // keeps the Feeds row and the feeds.
        Zotero.Prefs.set(FT_PREF, false);
        assert.ok(await wvT.waitFor(() => !win.document.querySelector(".wv-lt-tab-feeds") || null, 8000, 50), "fixture: the Feeds tab off");
        cv = win.ZoteroPane.collectionsView;
        if (idx("F1") >= 0) f1WasOpen = f1Open();
        prefPut(GF_PREF, undefined);

        feed = /** @type {any} */ (new Zotero.Feed());
        feed.name = "wv-feed-select-folded"; feed.description = "";
        feed.url = "https://wv-feed-select-folded.invalid/" + Zotero.Utilities.randomString() + ".xml";
        feed.refreshInterval = 24 * 60; feed.cleanupReadAfter = 60; feed.cleanupUnreadAfter = 90;
        // Checked just now: the scheduler leaves it alone (feed-erase-refresh.spec.js).
        feed._set("_feedLastCheck", Zotero.Date.dateToSQL(new Date(), true));
        await feed.saveTx({ skipSelect: true });

        if (!Zotero.Users.getCurrentUserID()) await Zotero.Users.setCurrentUserID(1);
        if (!Zotero.Users.getName(Zotero.Users.getCurrentUserID())) await Zotero.Users.setName(Zotero.Users.getCurrentUserID(), "Name");
        group = /** @type {any} */ (new Zotero.Group());
        // A made-up id below 1,000,000: never one of the maintainer's real groups.
        group.id = Zotero.Utilities.rand(100000, 1000000); group.name = "wv-fsf-group"; group.description = "";
        group.editable = true; group.filesEditable = true; group.version = Zotero.Utilities.rand(1000, 10000); group.archived = false;
        await group.saveTx();

        cv = win.ZoteroPane.collectionsView;
        assert.isTrue(await wvT.waitFor(() => idx("F1") >= 0 && idx("HG") >= 0 && idx("L" + group.libraryID) >= 0, 10000) || false,
            "fixture: the Feeds row and the group in the pane (rows " + rowIDs().join(" ") + ")");
        assert.isOk(wv._wvGfStateOf(cv), "fixture: the pane's tree is taken over by group-fold");
    });

    beforeEach(async function () {
        this.timeout(30000);
        cv = win.ZoteroPane.collectionsView;
        await toMyLibrary();
    });

    after(async function () {
        this.timeout(60000);
        if (!wv || !win) return;
        try { cv = win.ZoteroPane.collectionsView; await toMyLibrary(); } catch (e) {}
        try { if (group && wv._wvGfStateOf(cv)) await wv._wvGfSetFolded(cv, false, false); } catch (e) {}
        for (const o of [feed, group]) {
            try { if (o && Zotero.Libraries.exists(o.libraryID)) await o.eraseTx(); } catch (e) {}
        }
        await wvT.waitFor(() => (feed ? idx("L" + feed.libraryID) < 0 : true) && (group ? idx("L" + group.libraryID) < 0 : true), 5000);
        // The Feeds row as found when other feeds keep it in the tree.
        try {
            const i = idx("F1");
            if (i >= 0 && f1WasOpen !== null && !!cv.isContainerOpen(i) !== f1WasOpen) await cv.toggleOpenState(i);
        } catch (e) {}
        // Zotero's open states (each toggle above wrote them) and the prefs as found.
        prefPut(OPEN_PREF, openHad);
        prefPut(GF_PREF, gfHad);
        prefPut(FT_PREF, ftHad);
        // fixed-wait: a cap on Zotero's selectWait, not a wait.
        try { await Promise.race([win.ZoteroPane.collectionsView.selectLibrary(LIB()), wvT.sleep(4000)]); } catch (e) {}
    });

    it("selectByID(\"L\" + feed) selects the feed under a closed Feeds row, and opens the row", async function () {
        await closeFeeds();
        const r = await cv.selectByID(feedID());
        assertFeedSelected("selectByID", r);
    });

    it("selectLibrary(feed) selects the feed under a closed Feeds row, and opens the row", async function () {
        await closeFeeds();
        const r = await cv.selectLibrary(feed.libraryID);
        assertFeedSelected("selectLibrary", r);
    });

    it("restoreSelection([\"L\" + feed]) restores the feed under a closed Feeds row (Zotero 11; 10 has no restoreSelection)", async function () {
        if (typeof cv.restoreSelection !== "function") {
            // Zotero 10.0.9 (mirror tag): neither restoreSelection nor _expandToID; its reloads
            // re-select by selectByID, held by the first test.
            assert.notStrictEqual(typeof cv._expandToID, "function", "Zotero 10: no _expandToID either, nothing to wrap");
            return;
        }
        await closeFeeds();
        const r = await cv.restoreSelection([feedID()], { focusedID: feedID() });
        assertFeedSelected("restoreSelection", r);
    });

    it("_wvGfSetFolded folds and unfolds Group Libraries explicitly, never as a toggle", async function () {
        const gRow = "L" + group.libraryID;
        const folded = () => { const h = wv._wvGfHeaderIndex(cv); return h >= 0 && wv._wvGfBlockEnd(cv, h) === h + 1; };
        assert.isFalse(folded(), "fixture: the line open (rows " + rowIDs().join(" ") + ")");
        assert.isTrue(await wv._wvGfSetFolded(cv, true, true), "fold: true");
        assert.isTrue(folded() && idx(gRow) < 0, "folded: the group's row out");
        assert.strictEqual(Zotero.Prefs.get(GF_PREF), true, "fold: remembered (persist)");
        assert.isTrue(await wv._wvGfSetFolded(cv, true, true), "fold again: true (already so)");
        assert.isTrue(folded() && idx(gRow) < 0, "folded again: still folded, not toggled open");
        assert.isTrue(wv._wvGfStateOf(cv).collapsed, "the tree's state: collapsed");
        assert.isTrue(await wv._wvGfSetFolded(cv, false, true), "unfold: true");
        assert.isTrue(await wvT.waitFor(() => !folded() && idx(gRow) >= 0, 5000) || false, "open: the group's row back");
        assert.strictEqual(Zotero.Prefs.get(GF_PREF), false, "unfold: remembered (persist)");
        assert.isTrue(await wv._wvGfSetFolded(cv, false, true), "unfold again: true (already so)");
        assert.isTrue(!folded() && idx(gRow) >= 0, "open again: still open, not toggled folded");
        assert.isFalse(wv._wvGfStateOf(cv).collapsed, "the tree's state: open");
    });
});
