/* global describe, it, before, after, assert, Zotero, Services, wvT */

//
// A feed erased while its refresh runs (bmlT3 and bmlT7, Zotero 10, 2026-12-05: "Feed N has been
// disabled", then Zotero.crash from ZoteroPane.itemSelected, right after a spec erased a throwaway
// feed whose first refresh was still under way).
//
// Zotero's own refresh does not survive an erase: Feed.prototype._updateFeed (xpcom/data/feed.js)
// awaits the FeedReader, then writes `this._set(...)` on the feed, which the erase has disabled
// (the Proxy at feed.js:66-73 throws for every property but libraryID / id / treeViewID / name).
// That rejection is Zotero's. What this spec holds Weavero to: whatever the column shows (the Feeds
// tab off, its Collections tab, its Feeds tab with the feed or the Feeds row selected), after such an
// erase no tree keeps a row of the dead feed, the selection rests on a live row, and an item
// selection pass -- what the next click or the next spec's selection runs -- reads nothing of the
// dead feed (it called Zotero.crash() there, and every later window stopped at "Please restart
// Zotero").
//
// The refresh is held open by a stand-in FeedReader (an .invalid address answers in its own time),
// and the crash is counted, never raised: Zotero.crash() stays set for the session.

describe("Weavero — a feed erased while its refresh runs", function () {
    this.timeout(60000);
    const PREF = "weavero.leftTabFeeds";
    const LAYOUT = "weavero.bookmarksLayout";
    let wv, win, stateWas = null, layoutHad, prefHad;

    const cv = () => win.ZoteroPane.collectionsView;
    const rowIDs = () => {
        const t = cv(), out = [];
        for (let i = 0; i < t.rowCount; i++) out.push(t.getRow(i).id);
        return out;
    };
    const prefRead = (name) => Services.prefs.getBranch("extensions.zotero.").prefHasUserValue(name) ? Zotero.Prefs.get(name) : undefined;
    const prefPut = (name, v) => { try { if (v === undefined) Zotero.Prefs.clear(name); else Zotero.Prefs.set(name, v); } catch (e) {} };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvFtOn", "_wvFtSync", "_wvBmpSetTab", "_wvBmpCapture", "_wvBmpRestore"]) wvT.method(m);
        win = Zotero.getMainWindow();
        stateWas = wv._wvBmpCapture(win) || null;
        layoutHad = prefRead(LAYOUT);
        prefHad = prefRead(PREF);
        Zotero.Prefs.set(LAYOUT, "tabs");
    });

    after(async function () {
        if (!wv || !win) return;
        prefPut(PREF, prefHad);
        try { await wvT.waitFor(() => wv._wvFtOn() === !!Zotero.Prefs.get(PREF) || null, 4000, 50); } catch (e) {}
        try { wv._wvBmpRestore(win, stateWas); } catch (e) {}
        prefPut(LAYOUT, layoutHad);
        try { await win.ZoteroPane.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID); } catch (e) {}
    });

    /** One race: a feed saved (its first refresh not due: the scheduler stays out), `setup` puts the
     *  column where the case needs it, the refresh is started and held, the feed erased, the refresh
     *  let go; then the checks. */
    async function race(label, setup) {
        const Z = /** @type {any} */ (Zotero);
        assert.isFalse(!!Z.crashed, "fixture: Zotero has not crashed before " + label);
        const crashWas = Z.crash, readerWas = Z.FeedReader;
        /** @type {() => void} */
        let release = () => {};
        let crashes = 0, started = false, feed = null;
        const gate = new Promise((r) => { release = () => r(undefined); });
        Z.crash = function () { crashes++; };
        // The stand-in: Zotero's _updateFeed builds one and awaits its process(); it answers when let go.
        class Stand {
            constructor(url) { this.url = url; }
            async process() { started = true; await gate; throw new Error("wv-test: no answer"); }
            terminate() {}
        }
        Z.FeedReader = Stand;
        let refresh = null;
        try {
            feed = /** @type {any} */ (new Zotero.Feed());
            feed.name = "wv-feed-race " + label; feed.description = "";
            feed.url = "https://wv-feed-race.invalid/" + Zotero.Utilities.randomString() + ".xml";
            feed.refreshInterval = 24 * 60; feed.cleanupReadAfter = 60; feed.cleanupUnreadAfter = 90;
            feed._set("_feedLastCheck", Zotero.Date.dateToSQL(new Date(), true));
            await feed.saveTx({ skipSelect: true });
            const libID = feed.libraryID;
            await setup(feed);
            refresh = feed.updateFeed().then(() => null, (e) => e);
            assert.ok(await wvT.waitFor(() => started || null, 5000, 20), label + ": fixture: the refresh under way");
            await feed.eraseTx();
            release();
            const refreshErr = await refresh;
            refresh = null;
            // Let the notifier's layers (the tree reloads, the Feeds tab's sync) finish.
            try { await wv._wvFtSync(win); } catch (e) {}
            await wvT.waitFor(() => !rowIDs().includes("L" + libID) || null, 5000, 50);
            const rows = rowIDs();
            assert.notInclude(rows, "L" + libID, label + ": the dead feed's row left the tree: " + rows.join(" "));
            const t = cv();
            const focused = t.getRow(t.selection.focused);
            assert.ok(focused && focused.id, label + ": the selection on a live row (focused " + t.selection.focused + " of " + t.rowCount + ")");
            const selRows = [...t.selection.selected].map((i) => t.getRow(i));
            assert.isFalse(selRows.some((r) => !r || (r.ref && r.ref.libraryID === libID && r.isFeed && r.isFeed())),
                label + ": no selected row of the dead feed: " + selRows.map((r) => r && r.id).join(" "));
            // What the next click runs: Zotero's item selection pass, over the rows selected now.
            let passErr = null;
            try { await win.ZoteroPane.itemSelected(); } catch (e) { passErr = e; }
            assert.equal(crashes, 0, label + ": Zotero.crash() called " + crashes + " time(s) (item pass: "
                + (passErr ? String(passErr) : "ok") + "; selected " + selRows.map((r) => r && r.id).join(" ")
                + "; the refresh: " + (refreshErr ? String(refreshErr) : "resolved") + ")");
            assert.isNull(passErr, label + ": the item selection pass");
        }
        finally {
            release();
            if (refresh) { try { await refresh; } catch (e) {} }
            Z.FeedReader = readerWas;
            Z.crash = crashWas;
            try { if (feed && !feed.deleted && Zotero.Libraries.exists(feed.libraryID)) await feed.eraseTx(); } catch (e) {}
        }
    }

    const toTab = async (t) => {
        wv._wvBmpSetTab(win, t);
        await wv._wvFtSync(win);
    };

    it("the Feeds tab off, the feed selected in the tree: nothing of the dead feed is left", async () => {
        prefPut(PREF, false); // off: set false (on by default since 2026-12-06)
        await wvT.waitFor(() => !wv._wvFtOn() || null, 4000, 50);
        await race("off", async (feed) => {
            const id = "L" + feed.libraryID;
            await wvT.waitFor(() => rowIDs().includes(id) || null, 5000, 50);
            assert.isTrue(!!(await cv().selectByID(id)), "fixture: the feed selected (rows " + rowIDs().join(" ") + ")");
        });
    });

    it("the Feeds tab on, its Collections tab (the feed's row left out): nothing of the dead feed is left", async () => {
        Zotero.Prefs.set(PREF, true);
        await wvT.waitFor(() => wv._wvFtOn() || null, 4000, 50);
        await race("collections", async () => {
            await toTab("collections");
            await cv().selectLibrary(Zotero.Libraries.userLibraryID);
        });
    });

    it("the Feeds tab on, its Feeds tab with the feed selected: nothing of the dead feed is left", async () => {
        Zotero.Prefs.set(PREF, true);
        await wvT.waitFor(() => wv._wvFtOn() || null, 4000, 50);
        await race("feeds-feed", async (feed) => {
            await toTab("feeds");
            const id = "L" + feed.libraryID;
            await wvT.waitFor(() => rowIDs().includes(id) || null, 5000, 50);
            assert.isTrue(!!(await cv().selectByID(id)), "fixture: the feed selected (rows " + rowIDs().join(" ") + ")");
        });
        await toTab("collections");
    });

    it("the Feeds tab on, its Feeds tab with the Feeds row selected: nothing of the dead feed is left", async () => {
        Zotero.Prefs.set(PREF, true);
        await wvT.waitFor(() => wv._wvFtOn() || null, 4000, 50);
        await race("feeds-row", async () => {
            await toTab("feeds");
            await wvT.waitFor(() => rowIDs().includes("F1") || null, 5000, 50);
            assert.isTrue(!!(await cv().selectByID("F1")), "fixture: the Feeds row selected (rows " + rowIDs().join(" ") + ")");
        });
        await toTab("collections");
    });
});
