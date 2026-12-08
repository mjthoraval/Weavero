/* global describe, it, before, after, assert, Zotero, Services, wvT */

// The LAST feed erased while the collections column shows its Feeds tab (feeds-tab.ts, `leftTabFeeds`, on by
// default). The tree's own notify for that delete goes through the group fold's guard (group-fold.ts notify, "feed"
// "delete" -> _wvGfReloadKeep), whose refresh asks the Feeds tab's rule for every row -- and that rule was still
// "feeds" (libraries out) for 200 ms after the last feed went (_wvFtBadgeAll's timer moves it to "none"). With no
// feed and every library out the tree had NO row: getRow(focused) undefined, libraryView.js itemSelected's catch,
// Zotero.crash(), "An error has occurred. Please restart Zotero." (merge tier lnkmerge 2026-12-07, 2 of 4 runs of
// advsearch-feed-conditions -> anchor-mark-close, Z11; the user's path: unsubscribe from your only feed while on the
// Feeds tab). Never a tree with no row (feeds-tab.ts header).
//
// Two cases, Zotero's own tree first (the Feeds tab off), then the Feeds tab on: Zotero.crashed is sticky.
// Fixtures: throwaway feeds with an .invalid address, made and erased here; the pref and the tab put back.

describe("Weavero — the last feed erased on the Feeds tab leaves a tree with rows", function () {
    this.timeout(90000);
    const PREF = "weavero.leftTabFeeds";
    const LAYOUT = "weavero.bookmarksLayout";
    let wv, win, layoutHad, prefHad, stateWas = null;
    const errs = [];
    const listener = { observe: (m) => { try { const s = String(m.message || m); if (/collectionTree|libraryView|getRow|Please restart Zotero/.test(s)) errs.push(s.slice(0, 300)); } catch (e) {} } };
    const cv = () => win.ZoteroPane.collectionsView;
    const rowIDs = () => { const t = cv(), out = []; for (let i = 0; i < t.rowCount; i++) { const r = t.getRow(i); out.push(r ? r.id : "UNDEFINED"); } return out; };
    const feedObj = (name) => {
        const f = /** @type {any} */ (new Zotero.Feed());
        f.name = "wv-ft-last " + name; f.description = "";
        f.url = "https://wv-ft-last-test.invalid/" + Zotero.Utilities.randomString() + ".xml";
        f.refreshInterval = 24 * 60; f.cleanupReadAfter = 60; f.cleanupUnreadAfter = 90;
        // Checked now: no refresh starts that could write on the erased feed (feeds-tab.spec.js, bmlT7).
        f._set("_feedLastCheck", Zotero.Date.dateToSQL(new Date(), true));
        return f;
    };

    /** One feed, the only one, selected; erased; the tree read at once and once settled. */
    async function eraseOnlyFeed(label) {
        assert.isFalse(Zotero.Feeds.haveFeeds(), "fixture (" + label + "): no feed before");
        const f = feedObj(label);
        await f.saveTx({ skipSelect: true });
        return f;
    }
    async function afterErase(f) {
        await f.eraseTx();
        const at0 = { rows: rowIDs(), focused: cv().selection.focused };
        // Zotero's notify, the Feeds tab's 200-ms sync and the reload all land within this.
        await wvT.waitFor(() => !Zotero.Feeds.haveFeeds() && !wv._wvGfReloadsRunning(cv()) || null, 5000, 50);
        await wvT.sleep(600);   // fixed-wait: past the Feeds tab's 200-ms rule timer (feeds-tab.ts _wvFtBadgeAll)
        const t = cv();
        const fr = t.getRow(t.selection.focused);
        return { at0, rows: rowIDs(), focused: t.selection.focused, focusedRow: fr ? fr.id : null, crashed: !!Zotero.crashed };
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvFtOn", "_wvFtWant", "_wvFtSync", "_wvBmpSetTab", "_wvLtTabOf", "_wvBmpCapture", "_wvBmpRestore", "_wvGfReloadsRunning"]) wvT.method(m);
        win = Zotero.getMainWindow();
        stateWas = wv._wvBmpCapture(win) || null;
        layoutHad = Services.prefs.getBranch("extensions.zotero.").prefHasUserValue(LAYOUT) ? Zotero.Prefs.get(LAYOUT) : undefined;
        prefHad = Services.prefs.getBranch("extensions.zotero.").prefHasUserValue(PREF) ? Zotero.Prefs.get(PREF) : undefined;
        Zotero.Prefs.set(LAYOUT, "tabs");
        Services.console.registerListener(listener);
    });
    after(async function () {
        try { Services.console.unregisterListener(listener); } catch (e) {}
        try { if (prefHad === undefined) Zotero.Prefs.clear(PREF); else Zotero.Prefs.set(PREF, prefHad); } catch (e) {}
        try { if (layoutHad === undefined) Zotero.Prefs.clear(LAYOUT); else Zotero.Prefs.set(LAYOUT, layoutHad); } catch (e) {}
        try { wv._wvBmpRestore(win, stateWas); } catch (e) {}
        try { await cv().selectLibrary(Zotero.Libraries.userLibraryID); } catch (e) {}
    });

    it("the Feeds tab off (Zotero's own tree): the only feed selected, erased -- rows left, no crash", async function () {
        Zotero.Prefs.set(PREF, false);
        await wvT.waitFor(() => !wv._wvFtOn() || null, 4000, 50);
        const f = await eraseOnlyFeed("off");
        await wvT.waitFor(() => cv()._rowMap["L" + f.libraryID] !== undefined || null, 5000, 50);
        await cv().selectByID("L" + f.libraryID);
        assert.strictEqual(cv().selectedTreeRow && cv().selectedTreeRow.id, "L" + f.libraryID, "fixture: the feed selected");
        errs.length = 0;
        const r = await afterErase(f);
        assert.isFalse(r.crashed, "Zotero did not crash: " + JSON.stringify(r) + " " + errs.join(" | "));
        assert.isAbove(r.at0.rows.length, 0, "rows left right after the erase: " + JSON.stringify(r));
        assert.isAbove(r.rows.length, 0, "rows left: " + JSON.stringify(r));
        assert.isOk(r.focusedRow, "the focused row exists: " + JSON.stringify(r));
    });

    it("the Feeds tab on, on that tab: the only feed selected, erased -- the tree never without a row, no crash", async function () {
        if (Zotero.crashed) assert.fail("fixture: Zotero had already crashed before this case");
        Zotero.Prefs.set(PREF, true);
        await wvT.waitFor(() => wv._wvFtOn() || null, 4000, 50);
        const f = await eraseOnlyFeed("on");
        wv._wvBmpSetTab(win, "feeds");
        await wv._wvFtSync(win);
        await wvT.waitFor(() => (wv._wvLtTabOf(win) === "feeds" && cv()._rowMap["L" + f.libraryID] !== undefined) || null, 8000, 50);
        assert.strictEqual(wv._wvLtTabOf(win), "feeds", "fixture: the Feeds tab");
        assert.strictEqual(wv._wvFtWant(win), "feeds", "fixture: the tree under the Feeds rule");
        assert.notInclude(rowIDs(), "L" + Zotero.Libraries.userLibraryID, "fixture: My Library out on the Feeds tab");
        await cv().selectByID("L" + f.libraryID);
        assert.strictEqual(cv().selectedTreeRow && cv().selectedTreeRow.id, "L" + f.libraryID, "fixture: the feed selected");
        errs.length = 0;
        const r = await afterErase(f);
        assert.isFalse(r.crashed, "Zotero did not crash: " + JSON.stringify(r) + " " + errs.join(" | "));
        assert.isAbove(r.at0.rows.length, 0, "the tree has rows right after the erase: " + JSON.stringify(r));
        assert.isAbove(r.rows.length, 0, "the tree has rows: " + JSON.stringify(r));
        assert.isOk(r.focusedRow, "the focused row exists: " + JSON.stringify(r));
        assert.deepEqual(errs, [], "no error from the collections tree or the library view");
    });
});
