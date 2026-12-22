/* global describe, it, before, after, assert, Zotero, Services, wvT */

//
// A collections-tree reload that nothing awaits, overlapping the erase of a group or a feed
// (T6 gfrace, 2026-12-20; found by the funpins worker's probe f1403p4 on tournesol, 11.0-beta.11 and
// 10.0.10). Weavero reloads a tree without awaiting it from several places: a session apply
// (search-folders.ts _wvSfRestore -> _wvSfRefreshWin -> _wvSfReload), _wvSfRefreshAll, the funnel's and
// the fold's reloads; all end in group-fold.ts _wvGfReloadKeep -> cv.refresh(). Zotero's refresh
// (collectionTree.jsx) reads Zotero.Groups.getAll() -- and, for the Feeds row, Zotero.Feeds.getAll() --
// as it builds the new rows, then awaits each library's _expandRow (Zotero.Searches.getAll). An erase
// that lands in those awaits (a sync leaving a group, a feed deleted) takes the library out of
// Zotero.Libraries and its row out of the tree's old rows; the refresh then ends and assigns ITS
// rows, the dead library's included. Drawing them reads the erased library (the Proxy of library.js:
// "Library (N) has been disabled"), the refresh's catch calls ZoteroPane.displayErrorMessage() ->
// Zotero.crash(), and every later main window stops at "Please restart Zotero".
//
// The overlap is made certain, never a lucky 30 ms: the refresh is held inside the dead library's own
// step (a group: its Zotero.Searches.getAll, where the probe's erase landed; a feed: its row's
// _expandRow, after the Feeds list was read), the library is erased, and the refresh is let go only
// once the erase is in Zotero's caches and the tree's old rows. Zotero.crash is counted, never raised
// (it stays set for the session), and put back in `finally`. Only throwaway groups and feeds this
// spec makes, in the test profile.

describe("Weavero — a tree reload overlapping a group or feed erase", function () {
    this.timeout(90000);
    const FEEDS_TAB = "weavero.leftTabFeeds";
    const B = Services.prefs.getBranch("extensions.zotero.");
    let wv, win, cv, feedsTabHad;
    const made = [];

    const rowIDs = () => {
        const out = [];
        try { for (let i = 0; i < cv.rowCount; i++) { const r = cv.getRow(i); out.push(r ? r.id : "?"); } } catch (e) { out.push("err " + e); }
        return out;
    };
    const rawHas = (id) => { try { return (cv._rows || []).some((r) => r && r.id === id); } catch (e) { return false; } };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvGfReloadKeep", "_wvGfReloadsRunning"]) wvT.method(m);
        win = Zotero.getMainWindow();
        cv = win.ZoteroPane.collectionsView;
        feedsTabHad = B.prefHasUserValue(FEEDS_TAB) ? { v: Zotero.Prefs.get(FEEDS_TAB) } : null;
        // The Feeds tab off (on by default in the tabs layout): the feeds are rows of the one tree, as in
        // Zotero.
        Zotero.Prefs.set(FEEDS_TAB, false);
        assert.ok(await wvT.waitFor(() => Zotero.Prefs.get(FEEDS_TAB) === false || null, 4000, 50), "fixture: the Feeds tab off");
        if (!Zotero.Users.getCurrentUserID()) await Zotero.Users.setCurrentUserID(1);
        if (!Zotero.Users.getName(Zotero.Users.getCurrentUserID())) await Zotero.Users.setName(Zotero.Users.getCurrentUserID(), "Name");
    });

    after(async function () {
        this.timeout(60000);
        for (const o of made) { try { if (Zotero.Libraries.exists(o.libraryID)) await o.eraseTx(); } catch (e) {} }
        try { if (feedsTabHad) Zotero.Prefs.set(FEEDS_TAB, feedsTabHad.v); else if (B.prefHasUserValue(FEEDS_TAB)) B.clearUserPref(FEEDS_TAB); } catch (e) {}
        try { await cv.selectLibrary(Zotero.Libraries.userLibraryID); } catch (e) {}
    });

    const mkGroup = async (name) => {
        const g = /** @type {any} */ (new Zotero.Group());
        // A made-up id below 1,000,000: never one of the maintainer's real groups.
        g.id = Zotero.Utilities.rand(100000, 1000000); g.name = name; g.description = "";
        g.editable = true; g.filesEditable = true; g.version = Zotero.Utilities.rand(1000, 10000); g.archived = false;
        await g.saveTx();
        made.push(g);
        return g;
    };
    const mkFeed = async (name) => {
        const f = /** @type {any} */ (new Zotero.Feed());
        f.name = name; f.description = "";
        f.url = "https://wv-tree-erase-race.invalid/" + Zotero.Utilities.randomString() + ".xml";
        f.refreshInterval = 24 * 60; f.cleanupReadAfter = 60; f.cleanupUnreadAfter = 90;
        // Its first refresh not due: the feed scheduler stays out (feed-erase-refresh.spec.js).
        f._set("_feedLastCheck", Zotero.Date.dateToSQL(new Date(), true));
        await f.saveTx({ skipSelect: true });
        made.push(f);
        return f;
    };

    /** One race on library `lib` (a group or a feed): `hold(release)` arms the hold and returns its
     *  undo plus a probe "is the refresh held"; a reload of Weavero's that nothing awaits starts, the
     *  library is erased while it is held, the reload is let go; then the checks. */
    async function race(label, lib, arm) {
        const Z = /** @type {any} */ (Zotero);
        assert.isFalse(!!Z.crashed, "fixture: Zotero has not crashed before " + label);
        const id = "L" + lib.libraryID;
        assert.ok(await wvT.waitFor(() => rowIDs().includes(id) || null, 10000, 50), label + ": fixture: the library's row in the tree (" + rowIDs().join(" ") + ")");
        await cv.selectLibrary(Zotero.Libraries.userLibraryID);
        const crashWas = Z.crash, logWas = Z.logError;
        let crashes = 0;
        const logged = [];
        Z.crash = function () { crashes++; };
        Z.logError = function (err) { try { logged.push(String(err && err.message || err)); } catch (e) {} return logWas.apply(this, arguments); };
        /** @type {() => void} */
        let release = () => {};
        const gate = new Promise((r) => { release = () => r(undefined); });
        const h = arm(gate);
        let reload = null, erase = null;
        const fails = [];
        try {
            // What a session apply, _wvSfRefreshAll or the funnel start, not awaited by anyone.
            reload = wv._wvGfReloadKeep(cv).then(() => null, (e) => e);
            assert.ok(await wvT.waitFor(() => h.held() || null, 10000, 10), label + ": fixture: the reload held inside the library's step");
            erase = lib.eraseTx().then(() => null, (e) => e);
            // The erase in Zotero's caches and in the tree's old rows (its notify ran) before the
            // refresh goes on: the overlap is certain.
            const inCaches = await wvT.waitFor(() => (!Zotero.Libraries.exists(lib.libraryID) && !rawHas(id)) || null, 15000, 20);
            assert.ok(inCaches, label + ": fixture: the erase reached Zotero's caches and the old rows (exists "
                + Zotero.Libraries.exists(lib.libraryID) + ", rows " + rowIDs().join(" ") + ")");
            release();
            const reloadErr = await reload;
            reload = null;
            const eraseErr = await erase;
            erase = null;
            if (eraseErr) fails.push("the erase failed: " + eraseErr);
            // The reloads the erase's notify may have started, settled.
            await wvT.waitFor(() => !wv._wvGfReloadsRunning(cv) || null, 10000, 50);
            await wvT.sleep(200); // fixed-wait: a draw queued by the last reload lands in the next task
            if (crashes) fails.push("Zotero.crash() called " + crashes + " time(s); errors logged: " + logged.slice(-3).join(" | "));
            if (rawHas(id)) fails.push("the dead library's rows are back in the tree: " + rowIDs().join(" "));
            if (reloadErr) fails.push("the reload threw: " + reloadErr);
            const dead = logged.filter((m) => /has been disabled/.test(m));
            if (dead.length) fails.push("the erased library was read: " + dead[0]);
            // The tree still works: its selection on a live row, a row of another library selectable.
            const fr = cv.getRow(cv.selection.focused);
            if (!fr || !fr.id) fails.push("the selection on no row (focused " + cv.selection.focused + " of " + cv.rowCount + ")");
            if (!(await cv.selectLibrary(Zotero.Libraries.userLibraryID))) fails.push("My Library no longer selectable: " + rowIDs().join(" "));
            assert.deepEqual(fails, [], label + ": nothing of the erased library is drawn, Zotero does not crash");
        }
        finally {
            release();
            try { h.undo(); } catch (e) {}
            if (reload) { try { await reload; } catch (e) {} }
            if (erase) { try { await erase; } catch (e) {} }
            Z.crash = crashWas;
            Z.logError = logWas;
        }
    }

    it("a group erased while a reload of Weavero's is inside its step: its rows are not put back, Zotero does not crash", async function () {
        const g = await mkGroup("wv-tree-erase-race group");
        const libID = g.libraryID;
        await race("group", g, (gate) => {
            // Zotero's _expandRow awaits the library's saved searches: where the probe's erase landed.
            const S = /** @type {any} */ (Zotero.Searches);
            const own = Object.prototype.hasOwnProperty.call(S, "getAll");
            const orig = S.getAll;
            let held = false;
            S.getAll = async function (libraryID) {
                if (!held && libraryID === libID) { held = true; await gate; }
                return orig.apply(this, arguments);
            };
            return { held: () => held, undo: () => { if (own) S.getAll = orig; else delete S.getAll; } };
        });
    });

    it("a feed erased while a reload of Weavero's is inside its row's step: its row is not put back, Zotero does not crash", async function () {
        const f = await mkFeed("wv-tree-erase-race feed");
        const id = "L" + f.libraryID;
        await race("feed", f, (gate) => {
            // The Feeds row's _expandRow has read Zotero.Feeds.getAll() and awaits each feed row's own
            // _expandRow: the feed's row held there. On the instance, over the class's layers.
            const own = Object.prototype.hasOwnProperty.call(cv, "_expandRow");
            const was = own ? cv._expandRow : null;
            let held = false;
            cv._expandRow = async function (rows, row) {
                if (!held && rows && rows[row] && rows[row].id === id) { held = true; await gate; }
                return Object.getPrototypeOf(this)._expandRow.apply(this, arguments);
            };
            return { held: () => held, undo: () => { if (own) cv._expandRow = was; else delete cv._expandRow; } };
        });
    });
});
