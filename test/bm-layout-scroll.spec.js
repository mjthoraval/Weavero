/* global describe, it, before, after, afterEach, assert, Zotero, Services, wvT */

// The collection tree and the bookmarks list come back where they were scrolled after a view switch (bookmarks-pane.ts
// `_wvBmpScrollSync`, lib/scroll-keep.ts).
//
// MJT 2026-12-05 (trial1205.1 = bmlayouts 4b0ea1d0, Tabs layout, My Library tab): after Bookmarks -> Collections "the
// collections pane is not coming back" -- blank but for the sticky "Group Libraries" row. Measured read-only in his
// Zotero: 102 rows, 37 rendered from a group's row on, the table body at scrollTop 0 / scrollHeight 2224 while its
// windowed list (`tree._jsWindow`) kept scrollOffset 1350. `display: none` (the Bookmarks view's "only" mode, the
// Feeds view's "No feeds yet") takes a box's scroll away with no scroll event; Zotero's windowed list renders from its
// own offset (windowed-list.js), so the rows were drawn at 1350 in a body showing 0..h. The fix puts the body back on
// the list's offset with Zotero's own WindowedList.scrollTo when the tree is shown again, and Weavero's bookmarks list
// on its kept scrollTop.
//
// Each case: scroll past row 40, switch the view away (the tree or the list hidden), switch back, then (1) the body's
// scrollTop equals the windowed list's offset (+-1 px), (2) the position is the one scrolled to, (3) a row is in view
// at that offset. Every layout that hides the tree (tabs: their Bookmarks view), the Feeds view (a feed: rows
// rebuilt; no feed: the tree hidden by "No feeds yet"; and Bookmarks -> Feeds, the rows rebuilt while hidden), and the
// bookmarks list (tabs; the dock's fold). The other layouts never hide the tree (dock: under it; tree: its rows in it;
// v125: no list). Archived on 2026-12-06: the rail (the tabs' cases), the drawer (its list laid over the tree) and
// "As in v1.3.0-beta.2" (its "Bookmarks only" and its fold: the dock's fold took the list case).
//
// Fixtures: THROWAWAY data in the runner's temp profile only -- 90 collections in the user library and a feed with an
// .invalid address (as feeds-tab.spec.js), erased in `after`; the bookmarks store, the layout, the Feeds setting
// and the window's state put back as found. No group library is touched.
//
// Written UNRUN (the fixing agent may not start Zotero): run it with
// `WV_TEST_ENTRIES=test/bm-layout-scroll.spec.js npm test -- --exit-on-finish` before relying on it.

describe("Weavero — the collection tree and the bookmarks list come back where they were scrolled after a view switch", function () {
    this.timeout(240000);
    const P = "wv-bmscroll ";
    const N_COLL = 90;
    const N_BM = 60;
    const LAYOUT = "weavero.bookmarksLayout";
    const FEEDS_PREF = "weavero.leftTabFeeds";
    let wv, win, doc, lib, stateWas = null, layoutHad, feedsHad, savedTree = null;
    const colls = [];
    let feed = null;

    const branch = () => Services.prefs.getBranch("extensions.zotero.");
    const prefHad = (k) => branch().prefHasUserValue(k) ? Zotero.Prefs.get(k) : undefined;
    const prefBack = (k, v) => { try { if (v === undefined) Zotero.Prefs.clear(k); else Zotero.Prefs.set(k, v); } catch (e) {} };
    const colPane = () => lib.wvViewEl(doc, "zotero-collections-pane");
    const mode = () => colPane().getAttribute("data-wv-bmp-mode");
    const cv = () => win.ZoteroPane.collectionsView;
    const jw = () => cv().tree._jsWindow;
    const body = () => jw().targetElement;
    const rowH = () => jw().itemHeight || 28;
    const list = () => colPane().querySelector(".wv-bmpane .wv-bmp-list");
    const R = (el) => el.getBoundingClientRect();
    const frame = () => new Promise(res => win.requestAnimationFrame(() => res(undefined))).then(() => wvT.sleep(60));
    const settle = async (pred, what, ms = 8000) => {
        const ok = await wvT.waitFor(() => { try { return pred() || null; } catch (e) { return null; } }, ms, 50);
        assert.ok(ok, what);
    };
    const layoutTo = async (id) => {
        Zotero.Prefs.set(LAYOUT, id);
        await settle(() => colPane().getAttribute("data-wv-bm-layout") === id, "fixture: the " + id + " layout mounted");
        await frame();
    };
    const toView = async (t) => {
        wv._wvBmpSetTab(win, t);
        if (typeof wv._wvFtSync === "function") await wv._wvFtSync(win);
        const m = t === "feeds" ? "feeds" : t === "bookmarks" ? "only" : "coll";
        await settle(() => mode() === m, "fixture: the " + t + " view (mode " + mode() + ")");
        await frame();
        await frame();
    };
    const treeShown = () => body().clientHeight > 0;

    /** The tree scrolled past row 40, as a user's scroll does it (the body's scrollTop, then Zotero's scroll handler
     *  moves the windowed list). Returns the offset. */
    const scrollTree = async (where) => {
        await settle(treeShown, where + ": fixture: the tree shown before the scroll");
        const rh = rowH();
        const room = body().scrollHeight - body().clientHeight;
        const want = Math.min(45 * rh, room);
        assert.isAtLeast(want, 40 * rh, where + ": fixture: the tree scrolls past row 40 (" + cv().rowCount + " rows, room " + room + ")");
        body().scrollTop = want;
        await settle(() => body().scrollTop >= 40 * rh - 1 && Math.abs(jw().scrollOffset - body().scrollTop) <= 1,
            where + ": fixture: the scroll reached the windowed list (" + body().scrollTop + " / " + jw().scrollOffset + ")");
        await frame();
        return jw().scrollOffset;
    };

    /** (1) the body on the list's offset, (2) the position kept (when `kept` is given), (3) a row in view there. */
    const checkTree = (where, kept) => {
        const b = body(), off = jw().scrollOffset;
        const at = where + ": body scrollTop " + b.scrollTop + " / scrollHeight " + b.scrollHeight + ", windowed list offset " + off
            + (kept === undefined ? "" : ", scrolled to " + kept) + ", " + cv().rowCount + " rows";
        assert.isAbove(b.clientHeight, 0, "the tree is shown: " + at);
        assert.isAtMost(Math.abs(b.scrollTop - off), 1, "the body's scrollTop is the windowed list's offset (MJT: 0 vs 1350): " + at);
        if (kept !== undefined) assert.isAtMost(Math.abs(off - kept), 1, "back where it was scrolled: " + at);
        // A row at that offset is in view: the windowed list's first visible row, drawn inside the body's box.
        const first = jw().getFirstVisibleRow();
        const el = jw().getElementByIndex(first);
        assert.ok(el, "the first visible row (" + first + ") is rendered: " + at);
        const br = R(b), er = R(el);
        assert.isTrue(er.bottom > br.top && er.top < br.bottom, "that row is inside the body's box (row " + Math.round(er.top) + "-"
            + Math.round(er.bottom) + ", body " + Math.round(br.top) + "-" + Math.round(br.bottom) + "): " + at);
        if (!doc.hidden) {
            // A list that fills the body: its middle is a row (MJT's blank tree). A short one (the Feeds view's two
            // rows, bmlT3) leaves the body's lower part blank by right: the middle of the first visible row instead.
            // The rows' own height, not scrollHeight: a body never scrolls less than its own height, so scrollHeight
            // read "fills" for the two Feeds rows too (bmlT4: scrollHeight 289 for 2 rows).
            const fills = cv().rowCount * er.height - off >= b.clientHeight - 1;
            const y = fills ? br.top + br.height / 2 : (Math.max(er.top, br.top) + Math.min(er.bottom, br.bottom)) / 2;
            const hit = doc.elementFromPoint(br.left + br.width / 2, y);
            assert.ok(hit && hit.closest && hit.closest(".row"), (fills ? "the body's middle" : "the first visible row's middle (a short list)")
                + " is a row, not blank (" + (hit ? hit.localName + "." + hit.className : "nothing") + "): " + at);
        }
    };

    /** The bookmarks list scrolled to about half its room; returns the kept value. */
    const scrollList = async (where) => {
        await settle(() => list() && list().clientHeight > 0 && list().querySelectorAll(".wv-bmp-row").length >= N_BM,
            where + ": fixture: the bookmarks list shown with its rows");
        const l = list();
        const room = l.scrollHeight - l.clientHeight;
        assert.isAbove(room, 100, where + ": fixture: the list scrolls (room " + room + ")");
        const want = Math.round(room / 2);
        l.scrollTop = want;
        await settle(() => Math.abs(lib.wvScrollKept(l) - l.scrollTop) <= 1 && l.scrollTop > 50,
            where + ": fixture: the list's scroll kept (" + l.scrollTop + " / " + lib.wvScrollKept(l) + ")");
        return l.scrollTop;
    };
    const checkList = (where, kept) => {
        const l = list();
        const at = where + ": list scrollTop " + (l && l.scrollTop) + ", kept " + kept;
        assert.ok(l && l.clientHeight > 0, "the list is shown: " + at);
        assert.isAtMost(Math.abs(l.scrollTop - kept), 1, "the bookmarks list back where it was scrolled: " + at);
    };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        lib = wvT.lib();
        for (const k of ["wvVtScrollSync", "wvScrollKeepWire", "wvScrollKeepRestore", "wvScrollKept", "wvViewEl"]) {
            if (typeof lib[k] !== "function") wvT.absent("lib." + k);
        }
        for (const m of ["_wvBmpSetTab", "_wvBmpScrollSync", "_wvBmpScrollSyncNow", "_wvBmpCapture",
            "_wvBmpRestore", "_wvBmpRender", "_wvBmpSetLayoutState", "_wvBmpOn", "_bmInit", "_bmPersistSilent"]) wvT.method(m);
        win = Zotero.getMainWindow();
        doc = win.document;
        layoutHad = prefHad(LAYOUT);
        feedsHad = prefHad(FEEDS_PREF);
        stateWas = wv._wvBmpCapture(win) || null;
        // Throwaway collections, top level in the user library, enough for the tree to scroll past row 40.
        const L = Zotero.Libraries.userLibraryID;
        await Zotero.DB.executeTransaction(async () => {
            for (let i = 0; i < N_COLL; i++) {
                const c = new Zotero.Collection({ libraryID: L, name: P + String(i).padStart(3, "0") });
                await c.save({ skipSelect: true });
                colls.push(c);
            }
        });
        await cv().selectLibrary(L);
        const li = cv().getRowIndexByID("L" + L);
        if (typeof li === "number" && !cv().isContainerOpen(li)) await cv().toggleOpenState(li);
        await settle(() => cv().rowCount > N_COLL, "fixture: the collections in the tree (" + cv().rowCount + " rows)");
        // Throwaway bookmarks: enough folders for the list to scroll.
        await wv._bmInit();
        savedTree = JSON.parse(JSON.stringify(wv._bmDoc.bookmarks));
        const now = new Date().toISOString();
        const bms = [];
        for (let i = 0; i < N_BM; i++) bms.push({ id: "wvbms-" + i, type: "folder", name: P + "folder " + i, created: now, children: [] });
        wv._bmDoc.bookmarks.splice(0, wv._bmDoc.bookmarks.length, ...bms);
        await wv._bmPersistSilent();
        wv._wvBmpRender(win, true);
    });

    afterEach(async function () {
        // Every test starts on the Collections view, with no fold left.
        try { wv._wvBmpRestore(win, null); } catch (e) {}
        try { await frame(); } catch (e) {}
    });

    after(async function () {
        if (!wv || !doc) return;
        try { if (feed && !feed.deleted && Zotero.Libraries.exists(feed.libraryID)) await feed.eraseTx(); } catch (e) {}
        prefBack(FEEDS_PREF, feedsHad);
        prefBack(LAYOUT, layoutHad);
        try { wv._wvBmpRestore(win, stateWas); } catch (e) {}
        try { if (savedTree) { wv._bmDoc.bookmarks.splice(0, wv._bmDoc.bookmarks.length, ...savedTree); await wv._bmPersistSilent(); } } catch (e) {}
        try { wv._wvUndoClear(wv._wvBmUndoScope("lib")); } catch (e) {}
        try {
            await Zotero.DB.executeTransaction(async () => {
                for (const c of colls) { if (!c.deleted) await c.erase(); }
            });
        } catch (e) {}
        try { await cv().selectLibrary(Zotero.Libraries.userLibraryID); } catch (e) {}
    });

    it("the lib helper: a table body away from its windowed list's offset is put back on it with Zotero's scrollTo; a hidden one waits", async () => {
        await layoutTo("tabs");
        await toView("collections");
        const kept = await scrollTree("lib");
        // The bug's state by hand: the body at 0, the windowed list still at its offset (what display:none leaves).
        const b = body();
        b.style.setProperty("display", "none");
        try {
            assert.isFalse(lib.wvVtScrollSync(cv().tree), "a hidden body: nothing done");
        }
        finally { b.style.removeProperty("display"); }
        await frame();
        assert.isAtMost(Math.abs(jw().scrollOffset - kept), 1, "the windowed list kept its offset (" + jw().scrollOffset + " / " + kept + ")");
        lib.wvVtScrollSync(cv().tree);
        await frame();
        checkTree("lib, after the sync", kept);
    });

    for (const id of ["tabs"]) {
        it(id + ": scrolled past row 40, Collections -> Bookmarks -> Collections, the tree comes back where it was, rows in view", async () => {
            await layoutTo(id);
            const hide = async () => {
                wv._wvBmpSetTab(win, "bookmarks");
                await settle(() => mode() === "only", id + ": fixture: the Bookmarks view (mode " + mode() + ")");
                await frame();
            };
            const show = async () => {
                wv._wvBmpSetTab(win, "collections");
                await settle(() => mode() !== "only", id + ": fixture: back on the collections (mode " + mode() + ")");
                await frame();
                await frame();
            };
            await toView("collections");
            const kept = await scrollTree(id);
            await hide();
            assert.equal(body().clientHeight, 0, id + ": fixture: the Bookmarks view hides the tree (display: none)");
            await show();
            checkTree(id + ", Bookmarks -> Collections", kept);
            // Twice: a second round trip lands on the same place (no drift, nothing left from the first).
            await hide();
            await show();
            checkTree(id + ", a second round trip", kept);
        });
    }

    it("Feeds (leftTabFeeds on, no feed): Collections -> Feeds (\"No feeds yet\" hides the tree) -> Collections, the tree comes back where it was", async () => {
        await layoutTo("tabs");
        Zotero.Prefs.set(FEEDS_PREF, true);
        await settle(() => wv._wvLtViews().includes("feeds"), "fixture: the Feeds view on");
        assert.isFalse(Zotero.Feeds.haveFeeds(), "fixture: no feed in the runner's profile (a spec before this one left one)");
        await toView("collections");
        const kept = await scrollTree("feeds, empty");
        await toView("feeds");
        await settle(() => colPane().getAttribute("data-wv-ft-empty") === "true", "fixture: \"No feeds yet\"");
        assert.equal(body().clientHeight, 0, "fixture: the empty Feeds view hides the tree");
        await toView("collections");
        await settle(() => colPane().getAttribute("data-wv-ft-empty") !== "true", "fixture: the empty state gone");
        await frame();
        checkTree("Feeds (empty) -> Collections", kept);
    });

    it("Feeds (a throwaway feed): Collections -> Feeds -> Collections, and Bookmarks -> Feeds -> Collections (rows rebuilt while hidden): the body on its offset, rows in view", async () => {
        await layoutTo("tabs");
        Zotero.Prefs.set(FEEDS_PREF, true);
        await settle(() => wv._wvLtViews().includes("feeds"), "fixture: the Feeds view on");
        const f = /** @type {any} */ (new Zotero.Feed());
        f.name = P + "feed"; f.description = "";
        f.url = "https://wv-bmscroll-test.invalid/" + Zotero.Utilities.randomString() + ".xml";
        f.refreshInterval = 24 * 60; f.cleanupReadAfter = 60; f.cleanupUnreadAfter = 90;
        // Never refreshed: a feed never checked (lastCheck NULL) is due at once (feeds.js scheduleNextFeedCheck /
        // updateFeeds), and a check of this .invalid address still running when `after` erased the feed crashed
        // Zotero 10 ("Feed 7 has been disabled", Zotero.crash from itemSelected; bmlT3). Marked checked now, as
        // feed.js _updateFeed does, it is next due in 24 h. Saved with skipSelect: never selected.
        f._set("_feedLastCheck", Zotero.Date.dateToSQL(new Date(), true));
        await f.saveTx({ skipSelect: true });
        feed = f;
        assert.ok(f.lastCheck, "fixture: the throwaway feed is marked checked (no refresh of its .invalid address)");
        await toView("collections");
        await scrollTree("feeds");
        await toView("feeds");
        await settle(() => cv().rowCount < N_COLL, "fixture: the Feeds rule rebuilt the tree (" + cv().rowCount + " rows)");
        checkTree("on Feeds");
        await toView("collections");
        await settle(() => cv().rowCount > N_COLL, "fixture: the Collections rule rebuilt the tree (" + cv().rowCount + " rows)");
        await frame();
        checkTree("Feeds -> Collections");
        // The rows change while the tree is hidden: scrolled, Bookmarks (hidden), Feeds (rebuilt), Collections.
        await scrollTree("feeds, via Bookmarks");
        await toView("bookmarks");
        assert.equal(body().clientHeight, 0, "fixture: the Bookmarks view hides the tree");
        await toView("feeds");
        await settle(() => cv().rowCount < N_COLL, "fixture: the Feeds rows (" + cv().rowCount + ")");
        await frame();
        checkTree("Bookmarks -> Feeds");
        await toView("collections");
        await settle(() => cv().rowCount > N_COLL, "fixture: the Collections rows (" + cv().rowCount + ")");
        await frame();
        checkTree("Bookmarks -> Feeds -> Collections");
        prefBack(FEEDS_PREF, feedsHad);
    });

    // The dock folds its list away (display: none) and unfolds it (bm-layout-dock.ts, modes "folded" / "open").
    for (const id of ["tabs", "dock"]) {
        it(id + ": the bookmarks list scrolled, switched away and back, keeps its scroll", async () => {
            await layoutTo(id);
            const show = async () => {
                if (id === "dock") wv._wvBmpSetLayoutState(win, "dock", {});
                else wv._wvBmpSetTab(win, "bookmarks");
                await settle(() => mode() === (id === "dock" ? "open" : "only"), id + ": fixture: the list shown (mode " + mode() + ")");
                await frame();
                await frame();
            };
            const hide = async () => {
                if (id === "dock") wv._wvBmpSetLayoutState(win, "dock", { folded: true });
                else wv._wvBmpSetTab(win, "collections");
                await settle(() => mode() === (id === "dock" ? "folded" : "coll"), id + ": fixture: the list hidden (mode " + mode() + ")");
                await frame();
            };
            await show();
            const kept = await scrollList(id);
            await hide();
            assert.ok(!list() || list().clientHeight === 0, id + ": fixture: the list hidden (display: none)");
            await show();
            checkList(id + ", away and back", kept);
        });
    }
});
