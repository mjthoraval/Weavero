/* global describe, it, before, after, afterEach, assert, Zotero, Services, wvT */

// TRIAL (feeds tab, 1.3.0-lefttabs.4; feeds-tab.ts, work/feeds-tab-2026-12-05.md section 5): Zotero's feeds as a
// third tab of the collections column, [Collections][Bookmarks][Feeds], behind `leftTabFeeds` (ON by default on
// every build, release included, since 2026-12-06; off when the user unticks it). One tree, filtered per tab inside the hidden collections' `_includedInTree` layer (pane.ts "wv-hid"):
// the Feeds tab leaves the libraries out, the Collections tab the Feeds row and the feeds. Never a tree with no row
// (Zotero then shows "Please restart Zotero"): the Feeds tab with no feed keeps the tree whole, hidden by CSS, with
// an empty state in its place.
//
// Fixtures: THROWAWAY feeds only, made here in the runner's temp profile with an address that answers nothing
// (an .invalid host), erased in `after`. No group library is written. The window's tab and the pref are put back.
//
// Per library tab (TRIAL, 1.3.0-lefttabs.5; MJT 2026-12-05, "Per library tab"): on Zotero 11 each library view keeps its
// own tab, and each pane tree its own rule; the window's own view (Zotero 10's one pane, Zotero 11's tab
// "zotero-pane") the window's saved state. A browser-connector save on the Feeds tab switches the session's view to
// Collections and shows the target (MJT 2026-12-07; until 1.3.0-citetab.4 it never switched, the 5 Dec trial's L7).
// The [Feeds] button (MJT 2026-12-06, left-pane header Q3, "Tooltip only"): no count pill, no dot; the count and
// the failures are lines of its tooltip, and a failing feed turns its icon into Zotero's own feed-error icon.
//
// Written UNRUN with 1.3.0-lefttabs.4 and .5 (the build agent may not start Zotero): run it with
// `WV_TEST_ENTRIES=test/feeds-tab.spec.js npm test -- --exit-on-finish` before relying on it.

describe("Weavero — the collections column's Feeds tab (TRIAL)", function () {
    this.timeout(120000);
    const PREF = "weavero.leftTabFeeds";
    const LAYOUT = "weavero.bookmarksLayout";
    let wv, win, doc, lib, stateWas = null, layoutHad;
    const made = [];
    const colPane = () => lib.wvViewEl(doc, "zotero-collections-pane");
    const bar = () => lib.wvViewEl(doc, "zotero-collections-toolbar");
    const strip = () => bar().closest("[id^='zotero-collections-pane']").querySelector(":scope > .wv-lt-bar > .wv-lt-strip");
    const tabBtn = (t) => strip() && strip().querySelector(":scope > .wv-lt-tab-" + t);
    const newFeedBtn = () => bar().querySelector(":scope > .wv-ft-newfeed");
    const mode = () => colPane().getAttribute("data-wv-bmp-mode");
    const cv = () => win.ZoteroPane.collectionsView;
    const rowIDs = () => {
        const t = cv(), out = [];
        for (let i = 0; i < t.rowCount; i++) out.push(t.getRow(i).id);
        return out;
    };
    const settle = async (pred, what, ms = 8000) => {
        const ok = await wvT.waitFor(() => { try { return pred() || null; } catch (e) { return null; } }, ms, 50);
        assert.ok(ok, what);
    };
    const prefOn = () => Zotero.Prefs.set(PREF, true);
    const prefClear = () => { try { Zotero.Prefs.clear(PREF); } catch (e) {} };
    // Off is the user's choice now (on by default since 2026-12-06): set false, never "cleared".
    const prefOff = () => Zotero.Prefs.set(PREF, false);
    // A throwaway feed, unsaved, as the other feed specs make one (feeds.spec.js): an .invalid
    // address that answers nothing.
    const feedObj = (name) => {
        const f = /** @type {any} */ (new Zotero.Feed());
        f.name = "wv-feeds-tab " + name; f.description = "";
        f.url = "https://wv-feeds-tab-test.invalid/" + Zotero.Utilities.randomString() + ".xml";
        f.refreshInterval = 24 * 60; f.cleanupReadAfter = 60; f.cleanupUnreadAfter = 90;
        // Checked now: Zotero's scheduler starts no refresh of it (Feeds.updateFeeds takes a feed never
        // checked at once). A refresh still under way when `after` erases the feed writes on the
        // disabled feed (feed.js _updateFeed) -- bmlT7, Zotero 10: "Feed 9 has been disabled", then
        // Zotero.crash. Weavero's side of that race: feed-erase-refresh.spec.js.
        f._set("_feedLastCheck", Zotero.Date.dateToSQL(new Date(), true));
        return f;
    };
    const makeFeed = async (name) => {
        const feed = feedObj(name);
        await feed.saveTx({ skipSelect: true });
        made.push(feed);
        return feed;
    };
    const eraseFeed = async (feed) => {
        try { if (feed && !feed.deleted && Zotero.Libraries.exists(feed.libraryID)) await feed.eraseTx(); } catch (e) {}
        const i = made.indexOf(feed);
        if (i >= 0) made.splice(i, 1);
    };
    // Zotero's connector save session class (xpcom/server/saveSession.js; not in zotero-types).
    const saveSessionClass = () => {
        const srv = /** @type {any} */ (Zotero).Server;
        return srv && srv.Connector && srv.Connector.SaveSession;
    };
    const toTab = async (t) => {
        wv._wvBmpSetTab(win, t);
        await wv._wvFtSync(win);
        const m = t === "feeds" ? "feeds" : t === "bookmarks" ? "only" : "coll";
        await settle(() => mode() === m, "fixture: the " + t + " tab (mode " + mode() + ")");
    };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        lib = wvT.lib();
        for (const m of ["_wvFtOn", "_wvFtWant", "_wvFtExcludes", "_wvFtSync", "_wvFtEnsureTab", "_wvFtTabForRowID",
            "_wvFtIsFeedLib", "_wvFtDecorate", "_wvLtViews", "_wvLtOn", "_wvLtTabOf", "_wvBmpSetTab", "_wvBmpCapture",
            "_wvBmpRestore", "_wvGfFeedRowMissing", "_wvLtWinTab", "_wvBmLayoutHasStrip", "_wvPref", "_wvPrefDefault"]) wvT.method(m);
        win = Zotero.getMainWindow();
        doc = win.document;
        stateWas = wv._wvBmpCapture(win) || null;
        // The three tabs are the tabs layout's (bm-layouts.ts; merge of lefttabs into bmlayouts, 1.3.0-bml.2):
        // this spec runs under it; "every layout" below switches it.
        layoutHad = Services.prefs.getBranch("extensions.zotero.").prefHasUserValue(LAYOUT) ? Zotero.Prefs.get(LAYOUT) : undefined;
        Zotero.Prefs.set(LAYOUT, "tabs");
    });

    afterEach(async function () {
        // Every test starts on the Collections tab of the first window.
        try { if (wv._wvFtOn()) await toTab("collections"); } catch (e) {}
    });

    after(async function () {
        if (!wv || !doc) return;
        for (const f of made.slice()) await eraseFeed(f);
        prefClear();
        try { await wvT.waitFor(() => wv._wvFtOn() === !!wv._wvPref("leftTabFeeds") || null, 4000, 50); } catch (e) {}
        try { wv._wvBmpRestore(win, stateWas); } catch (e) {}
        try { if (layoutHad === undefined) Zotero.Prefs.clear(LAYOUT); else Zotero.Prefs.set(LAYOUT, layoutHad); } catch (e) {}
    });

    // On by default on every build, release included, since 2026-12-06 (prefs-table.ts `leftTabFeeds: { def: true }`,
    // no longer devOnly; MJT: "The option I have just ticked should be ticked as a default setting in the coming
    // release"). The off state stays the user's: the next test sets it false.
    it("on by default on every build, release included: the Feeds tab's rule on, the [Feeds] button in the strip", async () => {
        for (const v of ["1.3.0-dev.106", "1.3.0-lefttabs.4", "1.3.0-beta.1", "1.3.0"]) {
            assert.isTrue(wv._wvPrefDefault("leftTabFeeds", v), "the Feeds tab on by default on " + v);
        }
        prefClear();
        assert.isTrue(wv._wvPref("leftTabFeeds"), "leftTabFeeds on by default");
        await settle(() => wv._wvFtOn() && wv._wvLtViews().includes("feeds"), "the Feeds tab's rule on, Feeds among the column's views");
        await settle(() => !!tabBtn("feeds"), "the [Feeds] button in the strip");
    });

    it("off when the user turns it off: no Feeds tab, the tree as before", async () => {
        prefOff();
        assert.isFalse(wv._wvPref("leftTabFeeds"), "leftTabFeeds off when set false");
        await settle(() => !wv._wvFtOn(), "the Feeds tab's rule off");
        assert.notInclude(wv._wvLtViews(), "feeds");
        assert.equal(wv._wvFtWant(win), "off");
        await settle(() => !tabBtn("feeds"), "no [Feeds] button in the strip");
        assert.isNotOk(newFeedBtn() && win.getComputedStyle(newFeedBtn()).display !== "none", "no New Feed button shown");
    });

    it("on: a third tab, Zotero's own word for it; Enter and Space reach it", async () => {
        prefOn();
        await settle(() => !!tabBtn("feeds"), "the [Feeds] button");
        const s = strip();
        const views = Array.from(s.querySelectorAll(":scope > toolbarbutton.wv-lt-tab")).map(b => b.getAttribute("data-wv-lt-tab"));
        assert.deepEqual(views.filter(v => v !== "bookmarks"), ["collections", "feeds"], "Collections first, Feeds last: " + views);
        assert.equal(s.getAttribute("data-wv-n"), String(views.length), "the strip sized for its tabs");
        const name = Zotero.getString("pane.collections.feedLibraries");
        assert.include(tabBtn("feeds").getAttribute("tooltiptext"), name, "Zotero's own name for the feeds");
        assert.equal(tabBtn("feeds").getAttribute("aria-label"), name);
        assert.isTrue(tabBtn("feeds").id.startsWith("wv-lt-tab-feeds"), "a wv- id");
        tabBtn("feeds").dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
        await settle(() => wv._wvLtTabOf(win) === "feeds", "Enter on [Feeds] selects it");
    });

    // The [Feeds] button's icon (left-tabs.ts LT_ICON_FEEDS / LT_ICON_FEEDS_DARK, 2026-12-06): the Feeds row's own
    // orange drawing in the collection tree, Zotero's themed `collection-tree/16/{light|dark}/feed-library.svg` (MJT:
    // "Use the same color as in the collections pane itself"), switched by prefers-color-scheme, which
    // ui.systemUsesDarkTheme drives (as list-filter.spec.js and left-tabs.spec.js switch it). Each file must load:
    // a wrong path draws an empty 16-px box and no test would see it.
    it("the [Feeds] button's icon: the collection tree's own feed-library drawing, light and dark, each file loading", async () => {
        prefOn();
        await settle(() => !!tabBtn("feeds"), "fixture: the [Feeds] button");
        const DARK = "ui.systemUsesDarkTheme";
        const darkWas = Services.prefs.prefHasUserValue(DARK) ? Services.prefs.getIntPref(DARK) : null;
        const urlOf = (v) => { const m = /url\("?([^")]+)"?\)/.exec(String(v || "")); return m ? m[1] : ""; };
        const lsi = () => win.getComputedStyle(tabBtn("feeds")).listStyleImage;
        try {
            for (const dark of [0, 1]) {
                const theme = dark ? "dark" : "light";
                Services.prefs.setIntPref(DARK, dark);
                assert.ok(await wvT.waitFor(() => win.matchMedia("(prefers-color-scheme: dark)").matches === !!dark, 3000, 50), theme + " on");
                const want = "chrome://zotero/skin/collection-tree/16/" + theme + "/feed-library.svg";
                await settle(() => urlOf(lsi()) === want, theme + ": the button's list-style-image is " + want + " (got " + lsi() + ")");
                const img = new win.Image();
                img.src = want;
                await img.decode();
                assert.isAbove(img.naturalWidth, 0, theme + ": " + want + " loads and decodes");
                const ic = tabBtn("feeds").querySelector(":scope > .toolbarbutton-icon");
                assert.ok(ic, theme + ": the button's icon element");
                const r = ic.getBoundingClientRect();
                assert.equal(Math.round(r.width) + "x" + Math.round(r.height), "16x16", theme + ": drawn at Zotero's 16 px");
            }
        }
        finally {
            try { if (darkWas === null) Services.prefs.clearUserPref(DARK); else Services.prefs.setIntPref(DARK, darkWas); } catch (e) {}
        }
    });

    it("no feed: the Feeds tab keeps the tree whole (never empty), hides it and shows the empty state", async () => {
        prefOn();
        for (const f of made.slice()) await eraseFeed(f);
        assert.isFalse(Zotero.Feeds.haveFeeds(), "fixture: no feed in the runner's profile");
        await toTab("feeds");
        assert.equal(wv._wvFtWant(win), "none");
        assert.isAbove(cv().rowCount, 0, "the tree is never filtered down to no row");
        await settle(() => colPane().getAttribute("data-wv-ft-empty") === "true", "the column marked empty");
        const empty = colPane().querySelector(".wv-ft-empty");
        assert.ok(empty, "an empty state");
        assert.equal(empty.textContent, lib.wvStr("weavero-lt-feeds-empty"));
        const box = lib.wvViewEl(doc, "zotero-collections-tree-container");
        assert.equal(win.getComputedStyle(box).display, "none", "the tree's box hidden by CSS");
        assert.notEqual(win.getComputedStyle(newFeedBtn()).display, "none", "New Feed shown on the Feeds tab");
    });

    it("feeds: each tab shows its rows only, on every pane tree; Feeds opened", async () => {
        prefOn();
        const f1 = await makeFeed("one");
        const f2 = await makeFeed("two");
        await toTab("feeds");
        await settle(() => rowIDs().includes("L" + f1.libraryID), "the feed's row on the Feeds tab: " + rowIDs());
        let ids = rowIDs();
        assert.include(ids, "F1", "the Feeds row");
        assert.include(ids, "L" + f2.libraryID);
        assert.notInclude(ids, "L" + Zotero.Libraries.userLibraryID, "no My Library on the Feeds tab");
        assert.isTrue(cv().isContainerOpen(cv().getRowIndexByID("F1")), "the Feeds row open");
        assert.equal(colPane().getAttribute("data-wv-ft-empty"), "false", "not empty");
        await toTab("collections");
        await settle(() => !rowIDs().includes("F1"), "no Feeds row on the Collections tab: " + rowIDs());
        ids = rowIDs();
        assert.include(ids, "L" + Zotero.Libraries.userLibraryID, "My Library");
        assert.notInclude(ids, "L" + f1.libraryID, "no feed row");
        assert.isTrue(wv._wvFtExcludes(f1, cv(), win), "the rule leaves the feed out");
        assert.isFalse(wv._wvFtExcludes(Zotero.Libraries.userLibrary, cv(), win), "and keeps My Library");
    });

    it("each tab comes back to the row it showed last (per window)", async () => {
        prefOn();
        const f1 = made[0] || await makeFeed("one");
        await toTab("feeds");
        await cv().selectByID("L" + f1.libraryID);
        await toTab("collections");
        await cv().selectByID("L" + Zotero.Libraries.userLibraryID);
        // CollectionTree has no getSelectedObject (Zotero 10 and 11: libraryTree.js has the plural only), so the
        // wait read undefined and failed whatever was selected (bmlT3); its selectedTreeRow is the check.
        // The state in the message is read after the wait, not before it.
        const selIs = async (id, what) => {
            const ok = await wvT.waitFor(() => { try { return (cv().selectedTreeRow && cv().selectedTreeRow.id === id) || null; } catch (e) { return null; } }, 8000, 50);
            assert.ok(ok, what + ": selected " + (cv().selectedTreeRow ? cv().selectedTreeRow.id : "none") + ", rows " + rowIDs().join(" "));
        };
        await toTab("feeds");
        await selIs("L" + f1.libraryID, "the feed selected again on the Feeds tab");
        await toTab("collections");
        await selIs("L" + Zotero.Libraries.userLibraryID, "My Library selected again on the Collections tab");
    });

    it("a user jump switches the tab; the row ids map to their tabs", async () => {
        prefOn();
        const f1 = made[0] || await makeFeed("one");
        assert.equal(wv._wvFtTabForRowID("F1"), "feeds");
        assert.equal(wv._wvFtTabForRowID("L" + f1.libraryID), "feeds");
        assert.equal(wv._wvFtTabForRowID("L" + Zotero.Libraries.userLibraryID), "collections");
        assert.equal(wv._wvFtTabForRowID("C1"), "collections");
        assert.isTrue(wv._wvFtIsFeedLib(f1.libraryID));
        await toTab("collections");
        await wv._wvFtEnsureTab(cv(), "feeds");
        assert.equal(wv._wvLtTabOf(win), "feeds", "a jump to a feed: the Feeds tab");
        await wv._wvFtEnsureTab(cv(), "collections");
        assert.equal(wv._wvLtTabOf(win), "collections", "a jump to a library: the Collections tab");
    });

    it("on the Bookmarks tab a jump leaves the column there and gives the hidden tree the rule it needs", async () => {
        prefOn();
        if (!wv._wvLtViews().includes("bookmarks")) wvT.absent("the Bookmarks tab (the tabs layout with the library bookmarks on)");
        const f1 = made[0] || await makeFeed("one");
        await toTab("collections");
        await toTab("bookmarks");
        await wv._wvFtEnsureTab(cv(), "feeds");
        assert.equal(wv._wvLtTabOf(win), "bookmarks", "still on the Bookmarks tab");
        assert.equal(wv._wvFtWant(win), "feeds", "the tree under the Feeds rule");
        await settle(() => rowIDs().includes("L" + f1.libraryID), "the feed's row there for the jump: " + rowIDs());
    });

    it("the L10 guards: a feed deleted while its row is left out reloads the tree, no throw; the last one empties the tab", async () => {
        prefOn();
        const errs = [];
        const listener = { observe: (m) => { try { const s = String(m.message || m); if (/collectionTree|getLevel|_removeRow/.test(s)) errs.push(s); } catch (e) {} } };
        Services.console.registerListener(listener);
        try {
            const keep = made[0] || await makeFeed("one");
            const gone = await makeFeed("gone");
            await toTab("collections");
            assert.isTrue(wv._wvGfFeedRowMissing(cv(), [gone.libraryID], { [gone.libraryID]: { libraryID: gone.libraryID } }),
                "the guard sees the feed's row missing on the Collections tab");
            await eraseFeed(gone);
            await settle(() => rowIDs().includes("L" + Zotero.Libraries.userLibraryID), "the tree still whole: " + rowIDs());
            for (const f of made.slice()) await eraseFeed(f);
            assert.isFalse(Zotero.Feeds.haveFeeds(), "fixture: the last feed gone");
            await toTab("feeds");
            assert.isAbove(cv().rowCount, 0, "never a tree with no row");
            await settle(() => colPane().getAttribute("data-wv-ft-empty") === "true", "the empty state again");
            void keep;
        }
        finally {
            Services.console.unregisterListener(listener);
        }
        assert.deepEqual(errs, [], "no error from Zotero's notify");
    });

    it("a feed added alone switches the active window to its Feeds tab; with skipSelect it does not", async () => {
        prefOn();
        await toTab("collections");
        const quiet = await makeFeed("quiet");
        await wvT.sleep(300);   // fixed-wait: give a wrong switch the time to happen
        assert.equal(wv._wvLtTabOf(win), "collections", "skipSelect: no switch");
        await eraseFeed(quiet);
        doc.hasFocus = () => true;
        try {
            const feed = feedObj("loud");
            await feed.saveTx();
            made.push(feed);
            if (Zotero.getActiveZoteroPane() === win.ZoteroPane) {
                await settle(() => wv._wvLtTabOf(win) === "feeds", "the Feeds tab after a feed added alone");
                await settle(() => cv().selectedTreeRow && cv().selectedTreeRow.id === "L" + feed.libraryID, "the new feed selected");
            }
        }
        finally {
            delete doc.hasFocus;
        }
    });

    // lefttabs.4 drew the count and the dot as ::after / ::before of the XUL button, lefttabs.5 as real children;
    // since the header redesign (MJT 2026-12-06, Q3 "Tooltip only") neither: the count lives in the tooltip, and a
    // failing feed shows Zotero's feed-error icon on the tab (collectionTree.jsx's -error twin; left-tabs.ts
    // LT_CSS). The checks read the computed list-style-image, not the CSS text.
    it("the [Feeds] button: no badge, no dot; the count in its tooltip, Zotero's feed-error icon on a failure", async () => {
        prefOn();
        const f = made[0] || await makeFeed("badge");
        const failingNow = () => Zotero.Feeds.getAll().filter(x => !!x.lastCheckError).length;
        const check = (what) => {
            wv._wvFtDecorate(win);
            const b = tabBtn("feeds");
            const unread = Zotero.Feeds.totalUnreadCount();
            const failing = failingNow();
            const want = unread > 0 ? (unread > 999 ? "999+" : String(unread)) : null;
            assert.lengthOf(b.querySelectorAll(".wv-ft-badge, .wv-ft-errdot"), 0, what + ": no badge, no dot child");
            if (want) assert.equal(b.getAttribute("data-wv-ft-unread"), want, what + ": the state");
            else assert.isFalse(b.hasAttribute("data-wv-ft-unread"), what + ": no count at zero");
            assert.equal(b.hasAttribute("data-wv-ft-error"), failing > 0, what + ": the error state (" + failing + ")");
            const icon = win.getComputedStyle(b).listStyleImage || "";
            if (failing > 0) assert.include(icon, "feed-error.svg", what + ": Zotero's feed-error icon: " + icon);
            else assert.notInclude(icon, "feed-error", what + ": the plain Feeds icon: " + icon);
            assert.equal(b.getAttribute("aria-label"), Zotero.getString("pane.collections.feedLibraries"), what + ": the name unchanged");
            const tip = b.getAttribute("tooltiptext");
            assert.isTrue(tip.startsWith(Zotero.getString("pane.collections.feedLibraries")), what + ": the name first: " + tip);
            if (unread > 0) assert.include(tip, lib.wvStr("weavero-lt-feeds-unread", { count: unread }));
            if (failing) assert.include(tip, lib.wvStr("weavero-lt-feeds-error", { count: failing }));
        };
        check("as found");
        // A failed check and unread items on this throwaway feed, as instance properties over Zotero.Feed's
        // getters (lastCheckError and unreadCount have no setter, feed.js): nothing written; taken off after.
        try {
            Object.defineProperty(f, "lastCheckError", { value: "wv-feeds-tab test", configurable: true });
            Object.defineProperty(f, "unreadCount", { value: 3, configurable: true });
            assert.isAtLeast(failingNow(), 1, "fixture: the feed failed");
            assert.isAtLeast(Zotero.Feeds.totalUnreadCount(), 3, "fixture: unread items");
            check("a failed feed with 3 unread");
        }
        finally {
            delete f.lastCheckError;
            delete f.unreadCount;
        }
        check("put back");
        // Teardown: no badge or dot child anywhere (an older build's marks included); off: set false, on is the
        // default since 2026-12-06 (devline).
        prefOff();
        await wvT.waitFor(() => !wv._wvFtOn() || null, 4000, 50);
        assert.lengthOf(doc.querySelectorAll(".wv-ft-badge, .wv-ft-errdot"), 0, "no badge or dot left when off");
    });

    // A browser-Connector save on the Feeds tab switches that library view to Collections and shows the target, as
    // plain Zotero does (MJT 2026-12-07, "Switch to Collections (Recommended)"; it reverses the 5 Dec trial choice L7
    // of work/feeds-tab-2026-12-05.md, "do NOT auto-switch", which this test locked until 1.3.0-citetab.4).
    // saveSession.js update: an awaited `view.collectionsView.selectByID(targetID)`, then, for a single item,
    // `view.selectItems([item.id])`; the Feeds tab has no library row, so both missed without a word and MJT saved the
    // same paper three times (2026-12-06, ~23:01). feeds-tab.ts `_wvFtConnShowTarget` switches the session's view first.
    const sessionIn = (w, items, view) => {
        const S = saveSessionClass();
        assert.isFunction(S && S.prototype.update, "Zotero's connector save session");
        const session = new S("wv-feeds-tab-" + Zotero.Utilities.randomString(), "saveItems", { data: {} });
        // The window and view the save started in, as the constructor takes the active pane.
        session._pane = w.ZoteroPane; session._paneWindow = w;
        const v = view || w.ZoteroPane.libraryView;
        if (v) session._view = v;
        session._items = items || {};
        return session;
    };
    const focusedID = (t) => { const r = t.getRow(t.selection.focused); return r ? r.id : null; };
    const userLib = () => "L" + Zotero.Libraries.userLibraryID;

    it("a connector save on the Feeds tab switches that view to Collections and selects My Library", async () => {
        prefOn();
        const f1 = made[0] || await makeFeed("one");
        await toTab("feeds");
        await settle(() => rowIDs().includes("L" + f1.libraryID), "fixture: the Feeds tab's rows");
        assert.notInclude(rowIDs(), userLib(), "fixture: no My Library row on the Feeds tab");
        await sessionIn(win).update(userLib(), [], "");
        assert.equal(wv._wvLtTabOf(win), "collections", "the save's update put the view on Collections");
        assert.equal(mode(), "coll");
        assert.include(rowIDs(), userLib(), "My Library's row back");
        assert.equal(focusedID(cv()), userLib(), "Zotero's own selectByID found the target: My Library selected");
        assert.equal(wv._wvFtConnDepth || 0, 0, "the count is back at 0");
    });

    it("a connector save of one item on the Feeds tab: the item selected in the items list", async () => {
        prefOn();
        const f1 = made[0] || await makeFeed("one");
        const item = await wvT.createItem("book", { title: "wv-feeds-tab connector save one item" });
        try {
            await toTab("feeds");
            await settle(() => rowIDs().includes("L" + f1.libraryID), "fixture: the Feeds tab's rows");
            await sessionIn(win, { wvKey: item }).update(userLib(), [], "");
            assert.equal(wv._wvLtTabOf(win), "collections", "the Collections tab");
            await settle(() => {
                const sel = win.ZoteroPane.getSelectedItems(true);
                return sel.length === 1 && sel[0] === item.id;
            }, "the saved item selected: " + JSON.stringify(win.ZoteroPane.getSelectedItems(true)));
        }
        finally {
            await wvT.erase(item);
        }
    });

    // The control the old connector test carried (until 1.3.0-citetab.4): a user's selectItems of a library item
    // from the Feeds tab switches to Collections (group-fold.ts's selectItems layer, _wvFtBeforeSelectItems).
    it("a user's selectItems of a library item from the Feeds tab switches to Collections", async () => {
        prefOn();
        const f1 = made[0] || await makeFeed("one");
        const item = await wvT.createItem("book", { title: "wv-feeds-tab user selectItems" });
        try {
            await toTab("feeds");
            await settle(() => rowIDs().includes("L" + f1.libraryID), "fixture: the Feeds tab's rows");
            await win.ZoteroPane.selectItems([item.id]);
            await settle(() => wv._wvLtTabOf(win) === "collections", "a user's selectItems of a library item: the Collections tab");
        }
        finally {
            await wvT.erase(item);
        }
    });

    it("a connector save into a collection on the Feeds tab: the Collections tab, that collection selected", async () => {
        prefOn();
        const f1 = made[0] || await makeFeed("one");
        const coll = new Zotero.Collection({ name: "wv-feeds-tab connector target", libraryID: Zotero.Libraries.userLibraryID });
        await coll.saveTx({ skipSelect: true });
        try {
            await toTab("feeds");
            await settle(() => rowIDs().includes("L" + f1.libraryID), "fixture: the Feeds tab's rows");
            await sessionIn(win).update("C" + coll.id, [], "");
            assert.equal(wv._wvLtTabOf(win), "collections", "the Collections tab");
            assert.equal(focusedID(cv()), "C" + coll.id, "the target collection selected");
        }
        finally {
            try { await coll.eraseTx(); } catch (e) {}
        }
    });

    // End to end through Zotero's own endpoint (server_connector.js SaveItems.init): getSaveTarget falls back to My
    // Library while a feed is focused (a feed is not editable), then `await session.update(targetID)`, then saveItems.
    it("end to end: Zotero's saveItems endpoint with a feed selected saves to My Library and shows it", async () => {
        prefOn();
        const f1 = made[0] || await makeFeed("one");
        const Conn = /** @type {any} */ (Zotero).Server.Connector;
        assert.isFunction(Conn && Conn.SaveItems, "Zotero's saveItems endpoint");
        await toTab("feeds");
        await settle(() => rowIDs().includes("L" + f1.libraryID), "fixture: the Feeds tab's rows");
        assert.isTrue(await cv().selectByID("L" + f1.libraryID), "fixture: the feed selected");
        const sessionID = "wv-feeds-tab-e2e-" + Zotero.Utilities.randomString();
        const title = "wv-feeds-tab e2e " + Zotero.Utilities.randomString();
        let saved = [];
        try {
            const res = await new Conn.SaveItems().init({
                headers: {},
                data: { sessionID, uri: "https://wv-feeds-tab-test.invalid/paper", items: [{ id: "wvk1", itemType: "book", title }] },
            });
            assert.equal(Array.isArray(res) ? res[0] : res, 201, "the endpoint saved: " + JSON.stringify(res));
            const s = new Zotero.Search({ libraryID: Zotero.Libraries.userLibraryID });
            s.addCondition("title", "is", title);
            saved = await s.search();
            assert.lengthOf(saved, 1, "the item is in My Library");
            assert.equal(wv._wvLtTabOf(win), "collections", "the view switched to Collections");
            assert.equal(focusedID(cv()), userLib(), "My Library selected");
            assert.equal(wv._wvFtConnDepth || 0, 0, "the count is back at 0");
        }
        finally {
            try { const ss = Conn.SessionManager.get(sessionID); if (ss) ss.remove(); } catch (e) {}
            for (const id of saved) { try { const it = Zotero.Items.get(id); if (it) await it.eraseTx(); } catch (e) {} }
        }
    });

    // The switch getSaveTarget starts itself (feedsave142, 2026-12-25): with a feed selected its jump to My Library is
    // not awaited (server_connector.js), so the session's update found the view on Collections already while its rows
    // were still the Feeds tab's. The update went on, its select missed, and the save ended on the row the rebuild had
    // chosen, the last one of the Collections tab; the jump took the selection to My Library 62 to 2325 ms later, from
    // under the user's hand too. The rebuild, or the items list's load, is held here, so the order is the same each time.
    describe("a save while the tab switch is under way", function () {
        let P1, P2;
        const rowEl = (id) => {
            for (let i = 0; i < cv().rowCount; i++) if (cv().getRow(i).id === id) return doc.getElementById("collection-tree-row-" + i);
            return null;
        };
        // A press on a row, as Zotero's tree takes it (virtualized-table.jsx: selected at mousedown).
        const press = async (id) => {
            const el = await wvT.waitFor(() => rowEl(id), 5000, 20);
            assert.ok(el, "fixture: the row " + id + " drawn");
            for (const n of ["mousedown", "mouseup"]) el.dispatchEvent(new win.MouseEvent(n, { bubbles: true, cancelable: true, button: 0, detail: 1 }));
        };
        const gate = () => { let open; const p = new Promise((r) => { open = r; }); return { p, open }; };
        // `obj[name]` waits for the gate before doing its work; put back by the function returned.
        const hold = (obj, name, g) => {
            const own = Object.prototype.hasOwnProperty.call(obj, name), was = obj[name];
            obj[name] = async function () { g.calls = (g.calls || 0) + 1; await g.p; return was.apply(this, arguments); };
            return () => { if (own) obj[name] = was; else delete obj[name]; };
        };
        const save = () => {
            const Conn = /** @type {any} */ (Zotero).Server.Connector;
            const sessionID = "wv-feeds-tab-held-" + Zotero.Utilities.randomString();
            const title = "wv-feeds-tab held " + Zotero.Utilities.randomString();
            const done = new Conn.SaveItems().init({
                headers: {},
                data: { sessionID, uri: "https://wv-feeds-tab-test.invalid/paper", items: [{ id: "wvk1", itemType: "book", title }] },
            });
            const saved = async () => {
                const s = new Zotero.Search({ libraryID: Zotero.Libraries.userLibraryID });
                s.addCondition("title", "is", title);
                return s.search();
            };
            const clean = async () => {
                try { await done; } catch (e) {}
                try { const ss = Conn.SessionManager.get(sessionID); if (ss) ss.remove(); } catch (e) {}
                for (const id of await saved()) { try { const it = Zotero.Items.get(id); if (it) await it.eraseTx(); } catch (e) {} }
            };
            return { done, saved, clean };
        };
        const jumps = [];   // every selectByID the test's save makes, waited for before the next test
        const watchJumps = () => {
            const t = cv(), own = Object.prototype.hasOwnProperty.call(t, "selectByID"), was = t.selectByID;
            t.selectByID = function () { const r = was.apply(this, arguments); jumps.push(Promise.resolve(r).catch(() => {})); return r; };
            return () => { if (own) t.selectByID = was; else delete t.selectByID; };
        };
        const allJumps = async () => { for (let i = 0; i < jumps.length; i++) await jumps[i]; jumps.length = 0; };

        before(async function () {
            prefOn();
            if (!made[0]) await makeFeed("one");
            P1 = new Zotero.Collection({ name: "wv-feeds-tab P1", libraryID: Zotero.Libraries.userLibraryID });
            await P1.saveTx({ skipSelect: true });
            P2 = new Zotero.Collection({ name: "wv-feeds-tab P2", libraryID: Zotero.Libraries.userLibraryID });
            await P2.saveTx({ skipSelect: true });
        });
        after(async function () {
            for (const c of [P1, P2]) { try { if (c) await c.eraseTx(); } catch (e) {} }
        });
        // P1 is the Collections tab's last row, a feed is selected on the Feeds tab.
        beforeEach(async function () {
            await toTab("collections");
            await cv().selectByID("C" + P1.id);
            assert.equal(focusedID(cv()), "C" + P1.id, "fixture: P1 selected on the Collections tab");
            await toTab("feeds");
            assert.isTrue(!!(await cv().selectByID("L" + made[0].libraryID)), "fixture: the feed selected");
        });

        it("the rebuild held: the save waits for it and shows My Library", async () => {
            const g = gate(), back = hold(cv(), "refresh", g), unwatch = watchJumps(), s = save();
            try {
                await settle(() => g.calls > 0, "fixture: the rebuild under way and held");
                assert.equal(wv._wvLtTabOf(win), "collections", "fixture: the view on the Collections tab already");
                assert.notInclude(rowIDs(), userLib(), "fixture: its rows still the Feeds tab's");
                await wvT.sleep(300);   // fixed-wait: a save that does not wait goes past its update here
                g.open();
                const res = await s.done;
                assert.equal(Array.isArray(res) ? res[0] : res, 201, "the endpoint saved: " + JSON.stringify(res));
                assert.equal(focusedID(cv()), userLib(), "My Library selected when the save ends");
                assert.lengthOf(await s.saved(), 1, "the item is in My Library");
                await allJumps();
                assert.equal(focusedID(cv()), userLib(), "and still after getSaveTarget's own jump");
            }
            finally { g.open(); back(); await s.clean(); await allJumps(); unwatch(); }
        });

        it("a row the user presses once the new rows are there stays selected; the item is saved", async () => {
            const g = gate(), back = hold(win.ZoteroPane.itemsView, "waitForLoad", g), unwatch = watchJumps(), s = save();
            try {
                await settle(() => rowIDs().includes("C" + P2.id) && focusedID(cv()) === "C" + P1.id, "fixture: the new rows, P1 selected by the rebuild");
                await press("C" + P2.id);
                assert.equal(focusedID(cv()), "C" + P2.id, "fixture: the press selected P2");
                g.open();
                const res = await s.done;
                assert.equal(Array.isArray(res) ? res[0] : res, 201, "the endpoint saved: " + JSON.stringify(res));
                await allJumps();
                assert.equal(focusedID(cv()), "C" + P2.id, "the user's row still selected after the save and its jumps");
                assert.equal(wv._wvLtTabOf(win), "collections", "on the Collections tab");
                assert.lengthOf(await s.saved(), 1, "the item is in My Library");
            }
            finally { g.open(); back(); await s.clean(); await allJumps(); unwatch(); }
        });

        it("a press on a row on its way out (the Feeds tab's, the rebuild held) or on a twisty does not keep My Library away", async () => {
            const g = gate(), back = hold(cv(), "refresh", g), unwatch = watchJumps(), s = save();
            const g2 = gate(), back2 = hold(win.ZoteroPane.itemsView, "waitForLoad", g2);
            try {
                await settle(() => g.calls > 0, "fixture: the rebuild held");
                await press("L" + made[0].libraryID);
                g.open();
                await settle(() => rowIDs().includes(userLib()) && focusedID(cv()) === "C" + P1.id, "fixture: the new rows");
                const tw = await wvT.waitFor(() => { const r = rowEl(userLib()); return r && r.querySelector(".twisty"); }, 5000, 20);
                assert.ok(tw, "fixture: My Library's twisty");
                tw.dispatchEvent(new win.MouseEvent("mousedown", { bubbles: true, cancelable: true, button: 0 }));
                g2.open();
                await s.done;
                await allJumps();
                assert.equal(focusedID(cv()), userLib(), "My Library selected");
            }
            finally { g.open(); g2.open(); back(); back2(); await s.clean(); await allJumps(); unwatch(); }
        });
    });

    // The left-pane lock is Bookmarks-only (left-tabs-lock.ts, phase 1): with Bookmarks locked, the save still
    // switches the Feeds view to Collections and the locked part stays.
    it("Bookmarks locked: the save switches Feeds to Collections, the lock kept", async () => {
        prefOn();
        const f1 = made[0] || await makeFeed("one");
        const LOCK = "weavero.leftTabLock";
        const lockHad = Services.prefs.getBranch("extensions.zotero.").prefHasUserValue(LOCK) ? Zotero.Prefs.get(LOCK) : undefined;
        try {
            Zotero.Prefs.set(LOCK, '["bookmarks"]');
            await settle(() => !!(wv._wvLtkLocks && wv._wvLtkLocks().bookmarks), "fixture: Bookmarks locked");
            await toTab("feeds");
            await settle(() => rowIDs().includes("L" + f1.libraryID), "fixture: the Feeds tab's rows");
            const t0 = Date.now();
            await sessionIn(win).update(userLib(), [], "");
            assert.isBelow(Date.now() - t0, 8000, "the update did not hang");
            assert.equal(wv._wvLtTabOf(win), "collections", "the Collections tab");
            assert.equal(focusedID(cv()), userLib(), "My Library selected");
            assert.isTrue(!!wv._wvLtkLocks().bookmarks, "Bookmarks still locked");
        }
        finally {
            try { if (lockHad === undefined) Zotero.Prefs.clear(LOCK); else Zotero.Prefs.set(LOCK, lockHad); } catch (e) {}
        }
    });

    // On the Bookmarks tab the view stays there (as a jump does, _wvFtEnsureTab): only the hidden tree takes the
    // Collections rule, so Zotero's selectByID finds My Library in it.
    it("on the Bookmarks tab (the hidden tree last on Feeds): the view stays on Bookmarks, its tree selects My Library", async () => {
        prefOn();
        const f1 = made[0] || await makeFeed("one");
        await toTab("feeds");
        await settle(() => rowIDs().includes("L" + f1.libraryID), "fixture: the Feeds tab's rows");
        await toTab("bookmarks");
        assert.notInclude(rowIDs(), userLib(), "fixture: the hidden tree still on the Feeds rule");
        await sessionIn(win).update(userLib(), [], "");
        assert.equal(wv._wvLtTabOf(win), "bookmarks", "the view stays on Bookmarks");
        assert.equal(mode(), "only");
        assert.include(rowIDs(), userLib(), "the hidden tree on the Collections rule");
        assert.equal(focusedID(cv()), userLib(), "My Library selected in it");
    });

    // A rebuild that never settles must never hold up a save (feeds-tab.ts FT_CONN_WAIT_MS).
    it("a tab rebuild that never settles: the save's update still finishes, after the wait cap", async () => {
        prefOn();
        const f1 = made[0] || await makeFeed("one");
        await toTab("feeds");
        await settle(() => rowIDs().includes("L" + f1.libraryID), "fixture: the Feeds tab's rows");
        wv._wvFtSync = () => new Promise(() => {});
        const session = sessionIn(win);
        const t0 = Date.now();
        try {
            await session.update(userLib(), [], "");
            const took = Date.now() - t0;
            assert.isBelow(took, 9000, "the update finished despite the stuck rebuild: " + took + " ms");
            assert.equal(session._currentTargetID, userLib(), "Zotero's update ran");
            assert.equal(wv._wvFtConnDepth || 0, 0, "the count is back at 0");
            assert.equal(wv._wvLtTabOf(win), "collections", "the view's tab was switched before the rebuild");
        }
        finally {
            delete wv._wvFtSync;
            await wv._wvFtSync(win);
        }
    });

    it("the connector layer sits on Zotero's SaveSession.update, hands it every argument, counts while it runs", async () => {
        const S = saveSessionClass();
        const layers = lib.wvWrapLayers(S.prototype, "update");
        assert.isTrue(layers.some(l => l.layer === "feedstab:conn"), "the layer: " + JSON.stringify(layers.map(l => l.layer)));
        // A session with no view and nothing saved: Zotero's update only records the target.
        const session = Object.assign(Object.create(S.prototype), { _getView: () => null, _updateItems: async () => {}, _items: {} });
        let during = -1;
        session._updateItems = async () => { during = wv._wvFtConnDepth || 0; };
        const wasPref = Zotero.Prefs.get("lastViewedFolder");
        try {
            await S.prototype.update.call(session, "L" + Zotero.Libraries.userLibraryID, ["wv-tag"], "wv-note");
        }
        finally { Zotero.Prefs.set("lastViewedFolder", wasPref); }
        assert.equal(during, 1, "counted while Zotero's update runs");
        assert.equal(wv._wvFtConnDepth || 0, 0, "back at 0 after it");
        assert.equal(session._currentTargetID, "L" + Zotero.Libraries.userLibraryID, "the target reached Zotero's update");
        assert.deepEqual(session._currentTags, ["wv-tag"], "the tags too");
        assert.equal(session._currentNote, "wv-note", "and the note");
    });

    it("Q3: while on, the Feeds section cannot be hidden whole and the funnel has no Feeds chip; one feed still can", async () => {
        prefOn();
        const f = made[0] || await makeFeed("one");
        if (typeof wv._wvHidCanHideSection === "function") assert.isFalse(!!wv._wvHidCanHideSection("feeds"), "no Hide the Feeds section");
        if (typeof wv._wvHidListSections === "function") assert.notInclude((wv._wvHidListSections(win) || []).map(s => s && (s.key || s.id || s)), "feeds");
        if (typeof wv._wvCfFeedsTabOn === "function") assert.isTrue(wv._wvCfFeedsTabOn(), "the funnel knows the tab is on");
        if (typeof wv._wvHidIsHidden === "function") assert.isFalse(!!wv._wvHidIsHidden(f, win), "a feed shown unless hidden one by one");
    });

    // The layout specs tear the list down and wire it again on the SAME instance (bm-layout-classic.spec.js "teardown
    // leaves no element...; wiring again rebuilds it" until that layout was archived on 2026-12-06, and dock, tree,
    // bookmarks-layouts, bookmarks-pane).
    // `_wvFtTeardown` set `_wvFtDown` and nothing set it back: `_wvFtOn()` stayed false for the instance's life, the
    // strip was built without [Feeds], and ~15 tests here failed on "the [Feeds] button: null" after the first of those
    // specs (bmlT2 triage, Zotero 11 and 10). Written UNRUN.
    it("a teardown, then wiring again on the same instance: the Feeds tab back, on, and the window's Feeds view kept", async () => {
        prefOn();
        await settle(() => !!tabBtn("feeds"), "fixture: the [Feeds] button");
        await toTab("feeds");
        wv._wvBmpTeardown();
        assert.isFalse(wv._wvFtOn(), "torn down: the Feeds tab's rule off");
        await settle(() => !strip(), "torn down: no strip");
        wv._wvBmpWire(win);
        await settle(() => !!tabBtn("feeds"), "wired again: the [Feeds] button back (it stayed null)");
        assert.isTrue(wv._wvFtOn(), "wired again: _wvFtOn() true");
        assert.include(wv._wvLtViews(), "feeds", "wired again: Feeds among the column's views");
        assert.equal(wv._wvLtTabOf(win), "feeds", "wired again: the window still on its Feeds view");
        await settle(() => mode() === "feeds", "wired again: the column on the Feeds view (mode " + mode() + ")");
        await wv._wvFtSync(win);
        assert.equal(wv._wvFtWant(win), Zotero.Feeds.haveFeeds() ? "feeds" : "none", "wired again: the tree's rule is the Feeds view's");
    });

    // Zotero 11 (zotero#6035): each library view keeps its own tab (MJT 2026-12-05, "Per library tab"). A second
    // library tab of the first window, closed at the end.
    describe("Zotero 11: two library views", function () {
        let T = null, firstID = null, secondID = null;
        const viewOf = (id) => win.ZoteroPane.getLibraryView(id);
        const paneOf = (v) => v.getElement("zotero-collections-pane");
        const modeOf = (v) => paneOf(v).getAttribute("data-wv-bmp-mode");
        const rowsOf = (v) => { const t = v.collectionsView, out = []; for (let i = 0; i < t.rowCount; i++) out.push(t.getRow(i).id); return out; };
        const btnOf = (v, t) => v.getElement("zotero-collections-pane").querySelector(":scope > .wv-lt-bar > .wv-lt-strip > .wv-lt-tab-" + t);
        const enter = (b) => b.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));

        before(async function () {
            if (!wvT.nativeWindows()) this.skip();   // version: library tabs are Zotero 11's (zotero#6035)
            this.timeout(60000);
            prefOn();
            T = win.Zotero_Tabs;
            firstID = win.ZoteroPane.libraryView.tabID;
            T.select(firstID);
            await toTab("collections");
            await win.ZoteroPane.newLibraryTab();
            const second = await wvT.waitFor(() => T._tabs.find(t => t.id !== firstID && t.type.startsWith("library")) || null, 10000);
            assert.ok(second, "fixture: a second library tab");
            secondID = second.id;
            T.select(secondID);
            const v = await wvT.waitFor(() => { const x = viewOf(secondID); return x && x.loaded && x.collectionsView ? x : null; }, 15000);
            assert.ok(v, "fixture: its view loaded");
            await settle(() => !!btnOf(v, "feeds"), "fixture: its strip has the [Feeds] button");
        });

        after(async function () {
            if (!T || !secondID) return;
            this.timeout(20000);
            try { T.close(secondID); } catch (e) {}
            await wvT.waitFor(() => !T._tabs.some(t => t.id === secondID) || null, 8000);
            try { T.select(firstID); } catch (e) {}
        });

        it("each view keeps its own tab and its tree its own rule; the window's state is the first view's", async () => {
            const f1 = made[0] || await makeFeed("one");
            const vA = viewOf(firstID), vB = viewOf(secondID);
            assert.equal(firstID, "zotero-pane", "fixture: the window's own view is the legacy library tab");
            T.select(secondID);
            enter(btnOf(vB, "feeds"));
            await settle(() => modeOf(vB) === "feeds", "the second view on the Feeds tab: " + modeOf(vB));
            // The rebuild is async: wait for the syncs queued so far (the Enter's, and the one the second tree's
            // first wiring queued) before reading the rows. bmlT3 (Zotero 11) read the second tree's rows as
            // Zotero first built them, before any rule (L1 ... F1 L7): the feed's row was there already, so the
            // wait above passed at once.
            await wv._wvFtSync(win);
            // The tree's side of the rule, in the messages below (bmlT3 T6: kept until the Zotero 11 run is green).
            const ruleOf = (v) => {
                const t = v.collectionsView;
                let layer = "?", listed = "?", excl = "?";
                try { layer = String(lib.wvWrapLayers(t, "_includedInTree").map(l => l.layer)); } catch (e) {}
                try { listed = String(typeof wv._wvFtTrees === "function" && wv._wvFtTrees(win).includes(t)); } catch (e) {}
                try { excl = String(wv._wvFtExcludes({ libraryID: Zotero.Libraries.userLibraryID }, t, win)); } catch (e) {}
                return "want " + wv._wvFtWant(win, t) + ", layers [" + layer + "], in _wvFtTrees " + listed + ", excludes My Library " + excl
                    + ", view key " + wv._wvLtViewKey(paneOf(v)) + ", views " + win._wvBmpViews + ", rows " + rowsOf(v).join(" ");
            };
            await settle(() => rowsOf(vB).includes("L" + f1.libraryID), "the feed's row in the second view: " + rowsOf(vB));
            assert.equal(modeOf(vA), "coll", "the first view still on Collections");
            assert.equal(wv._wvLtTabOf(win, paneOf(vA)), "collections");
            assert.equal(wv._wvLtTabOf(win, paneOf(vB)), "feeds");
            assert.equal(wv._wvFtWant(win, vA.collectionsView), "coll", "the first tree: the Collections rule");
            assert.equal(wv._wvFtWant(win, vB.collectionsView), "feeds", "the second tree: the Feeds rule");
            assert.include(rowsOf(vA), "L" + Zotero.Libraries.userLibraryID, "My Library in the first view");
            assert.notInclude(rowsOf(vA), "L" + f1.libraryID, "no feed in the first view");
            assert.notInclude(rowsOf(vB), "L" + Zotero.Libraries.userLibraryID, "no My Library in the second view: " + ruleOf(vB));
            assert.equal(wv._wvLtWinTab(win), "collections", "the window's saved state: the first view's tab");
            assert.deepEqual(JSON.parse(win._wvBmpViews || "{}"), { [secondID]: "feeds" }, "the second view's choice, for the session");
            // Switching Zotero's library tabs shows each view's own.
            T.select(firstID);
            await settle(() => win.ZoteroPane.libraryView === vA, "fixture: the first tab selected");
            assert.equal(wv._wvLtTabOf(win), "collections", "the active view: the first, on Collections");
            T.select(secondID);
            await settle(() => win.ZoteroPane.libraryView === vB, "fixture: the second tab selected");
            assert.equal(wv._wvLtTabOf(win), "feeds", "the active view: the second, on Feeds");
        });

        it("a jump switches only the view it lands in; a strip acts on its own view", async () => {
            const f1 = made[0] || await makeFeed("one");
            const vA = viewOf(firstID), vB = viewOf(secondID);
            wv._wvBmpSetTab(win, "feeds", paneOf(vB));
            await wv._wvFtSync(win);
            await settle(() => modeOf(vB) === "feeds" && modeOf(vA) === "coll", "fixture: A on Collections, B on Feeds");
            await wv._wvFtEnsureTab(vA.collectionsView, "feeds");
            await settle(() => modeOf(vA) === "feeds", "a jump to a feed in the first view: its Feeds tab");
            assert.equal(modeOf(vB), "feeds", "the second untouched");
            assert.equal(wv._wvLtWinTab(win), "feeds", "the first view's choice is the window's saved one");
            await wv._wvFtEnsureTab(vB.collectionsView, "collections");
            await settle(() => modeOf(vB) === "coll", "a jump to a library in the second view: its Collections tab");
            assert.equal(modeOf(vA), "feeds", "the first untouched");
            assert.isUndefined(win._wvBmpViews, "the second view back at the default: no entry left");
            T.select(firstID);
            await settle(() => win.ZoteroPane.libraryView === vA, "fixture: the first tab selected");
            enter(btnOf(vA, "collections"));
            await settle(() => modeOf(vA) === "coll", "the first view's strip: its Collections tab");
            assert.equal(modeOf(vB), "coll", "the second as it was");
            void f1;
        });

        // A connector save started in the second library view (its session holds that view, saveSession.js
        // `_view`): only that view switches to Collections (MJT 2026-12-07; per library tab, 2026-12-05).
        it("a connector save switches only the library view its session holds", async () => {
            const f1 = made[0] || await makeFeed("one");
            const vA = viewOf(firstID), vB = viewOf(secondID);
            T.select(firstID);
            await settle(() => win.ZoteroPane.libraryView === vA, "fixture: the first tab selected");
            wv._wvBmpSetTab(win, "feeds", paneOf(vA));
            wv._wvBmpSetTab(win, "feeds", paneOf(vB));
            await wv._wvFtSync(win);
            await settle(() => modeOf(vA) === "feeds" && modeOf(vB) === "feeds", "fixture: both views on Feeds");
            await settle(() => rowsOf(vB).includes("L" + f1.libraryID), "fixture: the second view's Feeds rows");
            try {
                // The save started in the second view while the first one is in front.
                await sessionIn(win, {}, vB).update(userLib(), [], "");
                assert.equal(modeOf(vB), "coll", "the session's view switched to Collections");
                assert.equal(focusedID(vB.collectionsView), userLib(), "My Library selected there");
                assert.equal(modeOf(vA), "feeds", "the other view untouched");
            }
            finally {
                wv._wvBmpSetTab(win, "collections", paneOf(vA));
                wv._wvBmpSetTab(win, "collections", paneOf(vB));
                await wv._wvFtSync(win);
            }
        });

        it("a record without the views' entry (an older build, a restart) reads Collections for every other view", async () => {
            const vB = viewOf(secondID);
            wv._wvBmpSetTab(win, "feeds", paneOf(vB));
            await settle(() => modeOf(vB) === "feeds", "fixture: B on Feeds");
            const kept = win._wvBmpViews;
            try {
                delete win._wvBmpViews;
                assert.equal(wv._wvLtTabOf(win, paneOf(vB)), "collections", "no entry: Collections");
                win._wvBmpViews = "{not json";
                assert.equal(wv._wvLtTabOf(win, paneOf(vB)), "collections", "a bad entry: Collections");
                win._wvBmpViews = JSON.stringify({ [secondID]: "nonsense" });
                assert.equal(wv._wvLtTabOf(win, paneOf(vB)), "collections", "an unknown tab: Collections");
                assert.notProperty(wv._wvBmpCapture(win) || {}, "views", "the views never go into the saved state");
            }
            finally {
                win._wvBmpViews = kept;
                wv._wvBmpSetTab(win, "collections", paneOf(vB));
            }
        });
    });

    // Q2 of work/feeds-tab-2026-12-05.md (its recommendation, TRIAL; merge of lefttabs into bmlayouts, 1.3.0-bml.2,
    // written UNRUN): with the option on, every layout shows the Feeds view -- the [Collections][Feeds] strip in
    // the layouts without a Bookmarks view (v125, tree, dock) -- on the column's one active-view key (`by.tabs.tab`).
    // Archived on 2026-12-06: the rail (its own button), the drawer and "As in v1.3.0-beta.2" (each a strip).
    it("every layout: the Feeds view on the same key; a [Collections][Feeds] strip", async () => {
        prefOn();
        const f = made[0] || await makeFeed("one");
        // The window's state from nothing: the suite's root fixture folded classic's pane for every spec until that
        // layout was archived (000-helpers.spec.js), and "the one key" below read that slice too (bmlT2 G, bmlT3 T5).
        // The spec's `after` puts the state found back (stateWas).
        wv._wvBmpRestore(win, null);
        // The Collections tab without toTab's mode wait: the layout the suite is on here sets no column mode
        // (bmlT4: "mode null"); the loop below checks Collections pressed on every layout.
        wv._wvBmpSetTab(win, "collections");
        await wv._wvFtSync(win);
        assert.isUndefined(wv._wvBmpCapture(win), "fixture: nothing in the window's state");
        const shownEl = (el) => !!el && win.getComputedStyle(el).display !== "none";
        const zNewColl = () => bar().querySelector(":scope > :is(#zotero-tb-collection-add, .zotero-tb-collection-add)");
        for (const id of ["v125", "tree", "dock"]) {
            await wvT.withPref(LAYOUT, id, async () => {
                // v125 keeps the old look: the Feeds tab there only when ticked by hand (prefs-table.ts `layoutDef`,
                // MJT 2026-12-06). The prefOn() above, made under the tabs' default (on), left no value of the user's
                // (Gecko drops a user value equal to the default): tick it here, as a user of v125 would.
                if (id === "v125") {
                    prefOn();
                    assert.isTrue(Services.prefs.getBranch("extensions.zotero.").prefHasUserValue(PREF), "v125: the Feeds tab ticked by hand");
                }
                await settle(() => colPane().getAttribute("data-wv-bm-layout") === id || id === "v125", id + ": fixture: the layout mounted");
                await settle(() => strip() && strip().getAttribute("data-wv-views") === "collections,feeds",
                    id + ": the [Collections][Feeds] strip: " + (strip() && strip().getAttribute("data-wv-views")));
                assert.isNull(tabBtn("bookmarks"), id + ": no Bookmarks tab (its bookmarks live elsewhere)");
                assert.isTrue(wv._wvBmLayoutHasStrip(), id + ": the registry says a strip is there");
                assert.isTrue(tabBtn("collections").hasAttribute("selected"), id + ": Collections pressed");
                await toTab("feeds");
                assert.isTrue(tabBtn("feeds").hasAttribute("selected"), id + ": Feeds pressed");
                assert.deepEqual(wv._wvBmpCapture(win), { by: { tabs: { tab: "feeds" } } }, id + ": the one key");
                await settle(() => rowIDs().includes("L" + f.libraryID) && !rowIDs().includes("L" + Zotero.Libraries.userLibraryID),
                    id + ": the feeds alone in the tree: " + rowIDs());
                const host = colPane().querySelector(".wv-bmpane");
                assert.isFalse(shownEl(host), id + ": no bookmarks list shown on the Feeds view");
                const sp = colPane().querySelector(".wv-bml-dock-splitter");
                assert.isFalse(shownEl(sp), id + ": no splitter of the layout shown");
                assert.isFalse(rowIDs().some(r => String(r).startsWith("WVBMT:")), id + ": no bookmarks block in the tree (bm-layout-tree.ts BMT_ID)");
                await settle(() => shownEl(newFeedBtn()), id + ": the New Feed button");
                assert.isFalse(shownEl(zNewColl()), id + ": Zotero's New Collection hidden, kept");
                assert.ok(zNewColl(), id + ": ... in its place");
                // Not toTab: its "coll" mode belongs to a layout with a bookmarks pane; these layouts set no column
                // mode on Collections (bmlT5: "mode null" on v125), so the check is that the Feeds mode is gone.
                wv._wvBmpSetTab(win, "collections");
                await wv._wvFtSync(win);
                await settle(() => mode() !== "feeds", id + ": the Feeds mode gone (mode " + mode() + ")");
                assert.include(rowIDs(), "L" + Zotero.Libraries.userLibraryID, id + ": My Library back");
            });
        }
        // Back on the tabs layout the key read on: Collections.
        await settle(() => tabBtn("bookmarks") && tabBtn("collections").hasAttribute("selected"), "tabs again: Collections pressed");
    });

    it("off again: every tree whole, the [Feeds] button and the marks gone", async () => {
        prefOn();
        const f = made[0] || await makeFeed("one");
        await toTab("feeds");
        prefOff();
        await settle(() => !tabBtn("feeds"), "no [Feeds] button");
        await settle(() => rowIDs().includes("L" + Zotero.Libraries.userLibraryID) && rowIDs().includes("F1"),
            "My Library and the Feeds row both back: " + rowIDs());
        assert.notEqual(mode(), "feeds", "the column left the Feeds mode");
        assert.isNull(colPane().querySelector(".wv-ft-empty"), "no empty state left");
        assert.isFalse(colPane().hasAttribute("data-wv-ft-empty"));
        void f;
    });
});
