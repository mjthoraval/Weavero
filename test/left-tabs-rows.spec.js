/* global describe, it, before, after, assert, Zotero, Services, wvT */

// The left pane's header, two rows by role (MJT 2026-12-06, work/left-pane-header-design-2026-12-06.md: Q1 "Two rows
// by role", Q2 "After the toggle"; left-tabs.ts LT_CSS's head). Row 1 is Weavero's own bar (`.wv-lt-bar`, the
// column's child right before Zotero's toolbar): [toggle][Home?] | [the tabs], 41 px (Zotero's toolbar height, the
// items pane's toolbar beside it: MJT 2026-12-07), the same in every tab. Row 2 is
// Zotero's own toolbar back to its one 41-px row: the current tab's tools at its start, its search (the magnifier,
// the funnel right of it) at its end. Every row-1 icon centred to 0.5 px (the design's P2: -3 / -5 px on
// 1.3.0-tablock.1); no ring pill on a tab.
//
// The guard of the row-2 fix (1.3.0-lefttabs.5) is kept: every row-2 tool of every tab has a box, below row 1,
// inside the pane, at 300 px and at the narrowest pane, the Bookmarks tab with a sort on too.
//
// Written UNRUN with the header redesign (1.3.0-tablock.2; the build agent may not start Zotero): run it with
// `WV_TEST_ENTRIES=test/left-tabs-rows.spec.js npm test -- --exit-on-finish` before relying on it. The runner's
// bookmarks store, the sort, the Feeds-tab setting and the window's tab are put back as found; no feed is made.

describe("Weavero — the left pane's header: row 1 the bar (toggle, Home, tabs), row 2 Zotero's toolbar with the tab's tools", function () {
    this.timeout(120000);
    const FEEDS_PREF = "weavero.leftTabFeeds";
    const LAYOUT = "weavero.bookmarksLayout";
    let wv, win, doc, lib, stateWas = null, feedsWas, sortField, sortDir, layoutHad;
    // The library view measured: null for the window's active one; a further library tab's view in the
    // last test (Zotero 11), whose ids carry its tab's suffix.
    let vw = null;
    const viewEl = (id) => vw ? vw.getElement(id) : lib.wvViewEl(doc, id);
    const colPane = () => viewEl("zotero-collections-pane");
    const bar = () => viewEl("zotero-collections-toolbar");
    const strip = () => { const lb = colPane().querySelector(":scope > .wv-lt-bar"); return lb ? lb.querySelector(":scope > .wv-lt-strip") : null; };
    const toggle = () => colPane().querySelector(":scope > .wv-lt-bar > #wv-tb-toggle-collections-pane");
    const bmtools = () => bar().querySelector(":scope > .wv-lt-bmtools");
    const bmsearch = () => bar().querySelector(":scope > .wv-lt-bmsearch");
    const newColl = () => bar().querySelector(":scope > :is(#zotero-tb-collection-add, .zotero-tb-collection-add)");
    const zMag = () => bar().querySelector(":is(#zotero-tb-collections-search, .zotero-tb-collections-search)");
    const cfFunnel = () => bar().querySelector(":scope > .wv-cf-tb-button");
    const newFeed = () => bar().querySelector(":scope > .wv-ft-newfeed");
    const mode = () => colPane().getAttribute("data-wv-bmp-mode");
    const R = (el) => el.getBoundingClientRect();
    /** An element's place in its collections toolbar's frame (left / top from the toolbar's own). */
    const inBar = (el) => { const r = R(el), b = R(bar()); return { left: r.left - b.left, top: r.top - b.top }; };
    const frame = () => new Promise(res => win.requestAnimationFrame(res)).then(() => wvT.sleep(60));
    const settle = async (pred, what, ms = 8000) => {
        const ok = await wvT.waitFor(() => { try { return pred() || null; } catch (e) { return null; } }, ms, 50);
        assert.ok(ok, what);
    };
    const toTab = async (t) => {
        // The measured view's own tab (bookmarks-pane.ts _wvBmpSetTab: none given, the active view).
        wv._wvBmpSetTab(win, t, vw ? colPane() : undefined);
        if (typeof wv._wvFtSync === "function") await wv._wvFtSync(win);
        const m = t === "feeds" ? "feeds" : t === "bookmarks" ? "only" : "coll";
        await settle(() => mode() === m, "fixture: the " + t + " tab (mode " + mode() + ")");
        await frame();
    };
    const dump = (els) => els.map(e => (e.id || e.getAttribute("title") || e.className) + "@" + Math.round(R(e).left) + "-" + Math.round(R(e).right)
        + "/" + Math.round(R(e).top) + "-" + Math.round(R(e).bottom)).join(" ");

    /** Row 2's tools of the tab shown, in order, and its search: [magnifier, funnel?]. */
    const rowTwo = (t) => {
        if (t === "bookmarks") {
            return {
                tools: Array.from(bmtools().querySelectorAll(".wv-bm-actions > .wv-bm-iconbtn")),
                search: Array.from(bmsearch().querySelectorAll(".wv-bm-iconbtn")),
            };
        }
        if (t === "feeds") return { tools: [newFeed()], search: [zMag()] };
        return { tools: [newColl()], search: [zMag(), cfFunnel()] };
    };

    /** Row 1's bar of the measured view. */
    const lbar = () => colPane().querySelector(":scope > .wv-lt-bar");
    /** Zotero's toolbar (row 2's box: the collections toolbar's parent). */
    const ztb = () => bar().parentElement;
    /** |dx|, |dy| of a button's icon from the button's centre. */
    const off = (b) => {
        const i = b.querySelector(":scope > .toolbarbutton-icon"), r = R(b), q = R(i);
        return [Math.abs((q.left + q.right) / 2 - (r.left + r.right) / 2), Math.abs((q.top + q.bottom) / 2 - (r.top + r.bottom) / 2)];
    };

    /** The two rows by role, measured: see the head of the file. Returns row 1's tab positions. */
    const check = (t, where) => {
        const pane = R(colPane()), lb = lbar(), cs = win.getComputedStyle(lb);
        assert.ok(lb, "row 1's own bar: " + where);
        assert.equal(lb.nextElementSibling, ztb(), "the bar right before Zotero's toolbar (nothing of Zotero's moved): " + where);
        const inStart = R(lb).left + parseFloat(cs.paddingLeft);
        const tabs = Array.from(strip().querySelectorAll(":scope > toolbarbutton.wv-lt-tab"));
        const row1 = [toggle(), ...tabs].filter(Boolean);
        const { tools, search } = rowTwo(t);
        const at = where + " [" + t + "]: row 1 " + dump(row1) + " | row 2 " + dump(tools.concat(search).filter(Boolean))
            + " | bar " + Math.round(R(lb).height) + ", toolbar " + Math.round(R(ztb()).height) + " | pane " + Math.round(pane.left) + "-" + Math.round(pane.right);
        // Row 1: Zotero's toolbar height, 6 + 28 + 6 + the 1-px divider line = 41 px (MJT 2026-12-07, see the
        // row-1 height test below); the toggle at its start, the tabs right after the divider.
        assert.isAtMost(Math.abs(R(lb).height - 41), 0.5, "row 1 is 41 px, Zotero's toolbar height: " + at);
        assert.equal(strip().parentElement, lb, "the tabs on row 1's bar: " + at);
        if (toggle()) {
            assert.equal(toggle().parentElement, lb, "the pane toggle leads row 1: " + at);
            assert.isAtMost(Math.abs(R(toggle()).left - inStart), 0.5, "the toggle starts row 1: " + at);
            const home = lb.querySelector(":scope > .wv-lt-home");
            const lead = home && win.getComputedStyle(home).display !== "none" ? R(home).right : R(toggle()).right;
            assert.isAtMost(Math.abs(R(tabs[0]).left - (lead + 9)), 1, "the tabs right after the divider (4 + 1 + 4): " + at);
        }
        for (const b of row1) {
            assert.isAtMost(Math.abs(R(b).top - R(row1[0]).top), 0.5, "row 1 on one line: " + at);
            assert.isAtMost(Math.abs(R(b).height - 28), 0.5, "28-px buttons: " + at);
            const [dx, dy] = off(b);
            assert.isAtMost(dx, 0.5, (b.id || b.className) + "'s icon centred across (P2: -3 / -5 px): " + at);
            assert.isAtMost(dy, 0.5, (b.id || b.className) + "'s icon centred down: " + at);
        }
        for (const b of tabs) assert.notEqual(win.getComputedStyle(b).borderTopLeftRadius, "24px", "no ring pill on a tab: " + at);
        // Row 2: Zotero's own toolbar in its one 41-px row, under row 1; every tool drawn, inside the pane.
        assert.isAtMost(Math.abs(R(ztb()).height - 41), 0.5, "Zotero's toolbar back to its 41 px: " + at);
        const row1Bottom = R(lb).bottom;
        if (t === "bookmarks") {
            assert.equal(win.getComputedStyle(bmtools()).display, "flex", "the tools' box shown: " + at);
            assert.isAbove(R(bmtools()).width, 0, "the tools' box has room (lefttabs.4: 0 px): " + at);
            assert.lengthOf(tools, 3, "+, New Folder and Sort: " + at);
        }
        assert.isAtLeast(tools.length, 1, "the tab's own tools: " + at);
        for (const el of tools.concat(search)) {
            assert.ok(el, "a row-2 element: " + at);
            assert.notEqual(win.getComputedStyle(el).display, "none", "drawn: " + at);
            const r = R(el);
            assert.isAbove(r.width, 0, "a non-zero width: " + at);
            assert.isAbove(r.height, 0, "a non-zero height: " + at);
            assert.isAtLeast(r.top, row1Bottom - 0.5, "below row 1: " + at);
            assert.isAtLeast(r.left, pane.left - 0.5, "inside the pane's start: " + at);
            assert.isAtMost(r.right, pane.right + 0.5, "inside the pane's end: " + at);
        }
        const tcs = win.getComputedStyle(bar());
        const inEnd = R(bar()).right - parseFloat(tcs.paddingRight);
        const first = R(tools[0]);
        for (const el of tools.concat(search)) assert.isAtMost(Math.abs((R(el).top + R(el).bottom) / 2 - (first.top + first.bottom) / 2), 2, "one line: " + at);
        const lastTool = R(tools[tools.length - 1]), mag = R(search[0]);
        assert.isAtLeast(mag.left, lastTool.right - 0.5, "the search after the tools: " + at);
        assert.isAtMost(Math.abs(R(search[search.length - 1]).right - inEnd), 1, "the search ends row 2: " + at);
        if (search.length > 1) assert.isAtLeast(R(search[1]).left, mag.right - 0.5, "the funnel right of the magnifier: " + at);
        return tabs.map(b => Math.round(R(b).left * 2) / 2).join(",");
    };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        lib = wvT.lib();
        for (const m of ["_wvBmpSetTab", "_wvBmpOn", "_wvBmpRestore", "_wvBmpCapture", "_wvBmpRender", "_wvBmpFs",
            "_bmApplyLibrarySort", "_wvReaderBmSortMode", "_wvReaderBmSortDir", "_wvLtViews", "_bmInit"]) wvT.method(m);
        win = Zotero.getMainWindow();
        doc = win.document;
        // The two rows are the tabs layout's (bm-layouts.ts; merge of lefttabs into bmlayouts, 1.3.0-bml.2): this
        // spec runs under it, put back in `after` (a user value kept, else cleared).
        layoutHad = Services.prefs.getBranch("extensions.zotero.").prefHasUserValue(LAYOUT) ? Zotero.Prefs.get(LAYOUT) : undefined;
        Zotero.Prefs.set(LAYOUT, "tabs");
        assert.isTrue(wv._wvBmpOn(), "fixture: the Bookmarks tab on in a pre-release build (devOnly)");
        stateWas = wv._wvBmpCapture(win) || null;
        // The user value only (on by default since 2026-12-06: a read of the default would be written back as a user value).
        feedsWas = Services.prefs.getBranch("extensions.zotero.").prefHasUserValue(FEEDS_PREF) ? Zotero.Prefs.get(FEEDS_PREF) : undefined;
        sortField = wv._wvReaderBmSortMode("library");
        sortDir = wv._wvReaderBmSortDir("library");
        await wv._bmInit();
    });

    after(async function () {
        if (!wv || !doc) return;
        try { wv._bmApplyLibrarySort(win, sortField, sortDir); } catch (e) {}
        // A user value kept, else cleared: the default never written back as a user value (tests.md, withPref).
        try { if (feedsWas === undefined) Zotero.Prefs.clear(FEEDS_PREF); else Zotero.Prefs.set(FEEDS_PREF, feedsWas); } catch (e) {}
        try { wv._wvBmpRestore(win, stateWas); } catch (e) {}
        try { if (layoutHad === undefined) Zotero.Prefs.clear(LAYOUT); else Zotero.Prefs.set(LAYOUT, layoutHad); } catch (e) {}
    });

    it("every tab: the switch at row 1's end, its own tools and its search on row 2, each drawn, below row 1, inside the pane -- at 300 px and at the narrowest pane", async function () {
        // macOS only: skipped in 1.3.0, entry M2 of the maintainer's macOS list for 1.3.1 (row 2's tool geometry on
        // macOS: Weavero's 28-px tool buttons beside Zotero's 25-px ones). Every other system runs it.
        if (Zotero.isMac) this.skip();   // platform: macOS, M2 (allowlisted, test/000-helpers.spec.js)
        Zotero.Prefs.set(FEEDS_PREF, true);
        await settle(() => wv._wvLtViews().includes("feeds") && strip() && strip().querySelector(".wv-lt-tab-feeds"), "fixture: the Feeds tab on");
        const cp = colPane(), widthWas = cp.style.width, minW = parseFloat(win.getComputedStyle(cp).minWidth);
        const fs = wv._wvBmpFs(win);
        try {
            fs.chips = null; fs.text = ""; fs.searchOpen = false;
            for (const w of [300, minW]) {
                cp.style.width = w + "px";
                await frame();
                const where = "pane at " + w + " px (" + Math.round(R(cp).width) + " drawn)";
                const heights = [];
                for (const t of ["collections", "bookmarks", "feeds"]) {
                    await toTab(t);
                    if (t === "bookmarks") await settle(() => bmtools().querySelector(".wv-bm-lib-sortbtn"), where + ": the bookmarks' tools drawn");
                    heights.push(check(t, where));
                }
                // Row 1 never moves with the tab: the same places in every tab (only the [selected] fill moves).
                // The Bookmarks tab with a sort on: Sort grows with its label, and yields first.
                wv._bmApplyLibrarySort(win, "date", "desc");
                await toTab("bookmarks");
                await settle(() => bmtools().querySelector(".wv-bm-lib-sortbtn.wv-active"), where + ": a sort on");
                await frame();
                heights.push(check("bookmarks", where + ", a sort on"));
                wv._bmApplyLibrarySort(win, "manual");
                for (const h of heights) assert.equal(h, heights[0], where + ": row 1's tabs in the same places in every tab: " + heights.join(" | "));
            }
        }
        finally {
            cp.style.width = widthWas;
            try { wv._bmApplyLibrarySort(win, sortField, sortDir); } catch (e) {}
            wv._wvBmpRestore(win, null);
        }
    });

    // Row 1 holds the toggle, Home when shown, the divider and the tabs, and nothing else -- except the Researchers
    // button at its empty END (MJT 2026-12-06, "Empty end of row 1", a trial place; since 2026-12-07 ~17:5x its one
    // place wherever row 1 is, "Row 1 end, trial ends (Recommended)"; work/decisions.md DEC-21). Home only from the bar's
    // menu (off by default).
    it("row 1: the toggle, Home when shown, the divider, the tabs, and the Researchers button at its end -- 2 and 3 tabs, Home off and on, 300 px and the narrowest pane", async function () {
        // macOS only: skipped in 1.3.0, entry M3 of the maintainer's macOS list for 1.3.1 (row 2's tool geometry on
        // macOS, checked here too: Weavero's 28-px tool buttons beside Zotero's 25-px ones). Every other system runs it.
        if (Zotero.isMac) this.skip();   // platform: macOS, M3 (allowlisted, test/000-helpers.spec.js)
        const cp = colPane(), widthWas = cp.style.width, minW = parseFloat(win.getComputedStyle(cp).minWidth);
        const fs = wv._wvBmpFs(win);
        const tabs = () => Array.from(strip().querySelectorAll(":scope > toolbarbutton.wv-lt-tab"));
        try {
            fs.chips = null; fs.text = ""; fs.searchOpen = false;
            for (const n of [2, 3]) {
                // 2 tabs: the Feeds tab set off (on by default since 2026-12-06).
                Zotero.Prefs.set(FEEDS_PREF, n === 3);
                await settle(() => strip() && tabs().length === n, "fixture: a strip of " + n + " tabs (" + (strip() ? tabs().length : "none") + ")");
                for (const home of [false, true]) {
                    await wvT.withPref("weavero.leftBar.home", home, () => wvT.withPref("weavero.enablePeople", true, () => wvT.withPref("weavero.suggestedToolbarButton", false, () => wvT.withPref("weavero.peopleToolbarButton", true,
                        async () => {
                            const h = () => lbar().querySelector(":scope > .wv-lt-home");
                            await settle(() => h() && (win.getComputedStyle(h()).display !== "none") === home, "fixture: Home " + (home ? "shown" : "hidden"));
                            const kids = () => Array.from(lbar().children).filter(c => win.getComputedStyle(c).display !== "none")
                                .map(c => c.id === "wv-tb-toggle-collections-pane" ? "toggle" : c.classList.contains("wv-lt-home") ? "home"
                                    : c.classList.contains("wv-lt-div") ? "div" : c.classList.contains("wv-lt-strip") ? "strip"
                                        : c.id === "wv-pp-tb-button" ? "researchers" : (c.id || c.className));
                            await settle(() => lbar().querySelector(":scope > #wv-pp-tb-button"), "fixture: the Researchers button on row 1");
                            assert.deepEqual(kids(), home ? ["toggle", "home", "div", "strip", "researchers"] : ["toggle", "div", "strip", "researchers"],
                                "row 1's children, the Researchers button last");
                            // Its own pref off: it leaves row 1, nothing else moves.
                            await wvT.withPref("weavero.peopleToolbarButton", false, async () => {
                                await settle(() => !lbar().querySelector(":scope > #wv-pp-tb-button"), "the button's pref off: no Researchers button on row 1");
                                assert.deepEqual(kids(), home ? ["toggle", "home", "div", "strip"] : ["toggle", "div", "strip"], "row 1's children (the button's pref off)");
                            });
                            await settle(() => lbar().querySelector(":scope > #wv-pp-tb-button"), "its pref on again: the button back on row 1");
                            for (const w of [300, minW]) {
                                cp.style.width = w + "px";
                                await frame();
                                const where = "pane at " + w + " px (" + Math.round(R(cp).width) + " drawn), Home " + home + ", " + n + " tabs";
                                const places = [];
                                for (const t of n === 3 ? ["collections", "bookmarks", "feeds"] : ["collections", "bookmarks"]) {
                                    await toTab(t);
                                    if (t === "bookmarks") await settle(() => bmtools().querySelector(".wv-bm-lib-sortbtn"), where + ": the bookmarks' tools drawn");
                                    places.push(check(t, where));
                                }
                                for (const p of places) assert.equal(p, places[0], where + ": row 1 the same in every tab: " + places.join(" | "));
                            }
                        }))));
                }
            }
        }
        finally {
            cp.style.width = widthWas;
            try { if (feedsWas === undefined) Zotero.Prefs.clear(FEEDS_PREF); else Zotero.Prefs.set(FEEDS_PREF, feedsWas); } catch (e) {}
            wv._wvBmpRestore(win, null);
        }
    });

    // MJT on 1.3.0-citetab.6 (2026-12-07): "The height of the 2 toolbars is different, making it feel strange".
    // Row 1 pinned 37 px of its own while Zotero's toolbars take `$height-toolbar` (41 px, scss/components/
    // _toolbar.scss `.toolbar`): measured in his Zotero, row 1's bottom at 74, the items pane's toolbar's at 78.
    // Row 1 now carries Zotero's `toolbar` class: its bottom is the items toolbar's, in every layout that draws
    // it (the tabs layout and "Button and Section"), each button's icon still centred (design s.3.11).
    // FAILS on 1.3.0-citetab.6 (a 4-px step: 74 vs 78).
    it("row 1 and the items pane's toolbar end on one line (Zotero's 41-px toolbar), its icons centred -- the tabs layout and Button and Section", async () => {
        const itemsTb = () => lib.wvViewEl(doc, "zotero-toolbar-item-tree");
        const layoutNow = Zotero.Prefs.get(LAYOUT);
        try {
            for (const id of ["tabs", "button"]) {
                Zotero.Prefs.set(LAYOUT, id);
                await settle(() => colPane().getAttribute("data-wv-bm-layout") === id && lbar(), "fixture: the " + id + " layout with its row 1");
                await toTab("collections");
                await frame();
                const lb = lbar(), it = itemsTb();
                assert.ok(it, "the items pane's toolbar (" + id + ")");
                const btns = Array.from(lb.querySelectorAll(":scope > toolbarbutton, :scope > .wv-lt-strip > toolbarbutton"))
                    .filter(b => win.getComputedStyle(b).display !== "none" && R(b).width > 0);
                const at = id + ": row 1 " + Math.round(R(lb).top * 2) / 2 + "+" + Math.round(R(lb).height * 2) / 2
                    + " (bottom " + Math.round(R(lb).bottom * 2) / 2 + "), items toolbar " + Math.round(R(it).top * 2) / 2 + "+"
                    + Math.round(R(it).height * 2) / 2 + " (bottom " + Math.round(R(it).bottom * 2) / 2 + ") | " + dump(btns);
                assert.isAtMost(Math.abs(R(lb).top - R(it).top), 0.5, "row 1 starts on the items toolbar's line: " + at);
                assert.isAtMost(Math.abs(R(lb).bottom - R(it).bottom), 0.5, "row 1 ends on the items toolbar's line: " + at);
                assert.isAtLeast(btns.length, 1, "row 1's buttons: " + at);
                const rc = (R(lb).top + R(lb).bottom - 1) / 2;   // the content box's centre: the 1-px divider line below it
                for (const b of btns) {
                    assert.isAtMost(Math.abs((R(b).top + R(b).bottom) / 2 - rc), 0.5, (b.id || b.className) + " centred in row 1: " + at);
                    const [, dy] = off(b);
                    assert.isAtMost(dy, 0.5, (b.id || b.className) + "'s icon centred down (|dy| " + dy + "): " + at);
                }
            }
        }
        finally {
            Zotero.Prefs.set(LAYOUT, layoutNow);
            await wvT.waitFor(() => colPane().getAttribute("data-wv-bm-layout") === layoutNow || null, 5000, 50);
        }
    });

    // MJT on 1.3.0-tablock.2 (2026-12-06, "UI problem here"): opened, the field took the row's start, before New
    // Collection, and the funnel wrapped to a line of its own (constants.ts's older own-line rules). The row stays
    // one line: [New Collection] ... [field][magnifier][funnel], nothing of it moving, the field giving way first.
    // FAILS on 1.3.0-tablock.2 (the funnel a line lower, the field before New Collection).
    it("the Collections tab's open search: [New Collection] ... [field][magnifier][funnel] on row 2's one line, the toolbar 41 px -- at 300 px and at the narrowest pane", async () => {
        await toTab("collections");
        const field = () => bar().querySelector(":is(#zotero-collections-search, .zotero-collections-search)");
        const funnel = () => bar().querySelector(":scope > .wv-cf-tb-button");
        const addBtn = () => bar().querySelector(":is(#zotero-tb-collection-add, .zotero-tb-collection-add)");
        const mag = zMag();
        const cp = colPane(), widthWas = cp.style.width, minW = parseFloat(win.getComputedStyle(cp).minWidth);
        try {
            for (const w of [300, minW]) {
                cp.style.width = w + "px";
                await frame();
                // Closed vs open in its toolbar's frame (inBar, see the next test): a shift of the whole toolbar
                // is not the magnifier's nor the funnel's (the devline flake fix, merged into tablock.4).
                const before = inBar(mag), fBefore = inBar(funnel()), barBefore = R(bar());
                mag.click();
                await settle(() => field() && field().classList.contains("visible"), "the collections search open at " + w);
                await frame();
                const f = R(field()), m = R(mag), fn = R(funnel()), add = R(addBtn()), tb = R(ztb());
                const mi = inBar(mag), fi = inBar(funnel());
                const at = "pane " + w + ": new " + Math.round(add.left) + "+" + Math.round(add.width) + ", field " + Math.round(f.left) + "/" + Math.round(f.top) + "+" + Math.round(f.width)
                    + ", magnifier " + Math.round(m.left) + "/" + Math.round(m.top) + " (in the toolbar " + Math.round(mi.left) + "/" + Math.round(mi.top) + ", closed " + Math.round(before.left) + "/" + Math.round(before.top) + ")"
                    + ", funnel " + Math.round(fn.left) + "/" + Math.round(fn.top) + ", toolbar " + Math.round(tb.top) + "+" + Math.round(tb.height)
                    + ", collections toolbar at " + Math.round(R(bar()).top) + " (" + Math.round(barBefore.top) + " closed)";
                assert.isAtMost(Math.abs(mi.top - before.top), 1, "the magnifier on its line: " + at);
                assert.isAtMost(Math.abs(mi.left - before.left), 1, "the magnifier in its place (design s.3.1: it never moves): " + at);
                assert.isAtMost(Math.abs(fi.top - fBefore.top), 1, "the funnel on its line, never wrapped: " + at);
                assert.isAtMost(Math.abs(fi.left - fBefore.left), 1, "the funnel in its place: " + at);
                assert.isAtMost(Math.abs(fn.top - m.top), 1, "the funnel on the magnifier's line: " + at);
                assert.isAtLeast(fn.left, m.right - 0.5, "the funnel right of the magnifier: " + at);
                assert.isAtMost(Math.abs(tb.height - 41), 0.5, "Zotero's toolbar stays one 41-px row: " + at);
                assert.isAtLeast(f.top, tb.top - 0.5, "the field in row 2: " + at);
                assert.isAtMost(f.bottom, tb.bottom + 0.5, "the field in row 2: " + at);
                assert.isAbove(f.width, 0, "the field drawn: " + at);
                assert.isAtMost(f.right, m.left + 0.5, "the field before the magnifier: " + at);
                assert.isAtLeast(f.left, add.right - 0.5, "New Collection first, in Zotero's place: " + at);
                assert.isAtMost(fn.right, R(cp).right + 0.5, "the funnel inside the pane: " + at);
                mag.click();
                await wvT.waitFor(() => !(field() && field().classList.contains("visible")) || null, 3000, 50);
                await wvT.sleep(450);   // fixed-wait: the magnifier swallows a click for 350 ms after a close
            }
        }
        finally {
            try { if (field() && field().classList.contains("visible")) mag.click(); } catch (e) {}
            await wvT.waitFor(() => !(field() && field().classList.contains("visible")) || null, 3000, 50);
            cp.style.width = widthWas;
        }
    });

    // Every library tab (zotero#6035; MJT uses several, and the Tabs layout must work in each): Zotero 11 suffixes
    // the ids of every library view after the window's first ("-" + its tab id, libraryView.js init). Weavero's
    // sheets reach them through lib/style.ts wvViewIdsCss, which rewrites the ids it lists -- and the collections
    // search's magnifier was not one of them: with the search open, constants.ts's rule that keeps it drawn against
    // Zotero's inline hide (libraryView.js initCollectionTreeSearch) named `#zotero-tb-collections-search` alone, so
    // in a second library tab row 2 lost its magnifier while the box was open. FAILS before 2026-12-05 there (the
    // open search's part). Zotero 10 has one collections pane: the same checks on it. Written UNRUN (the fix agent
    // may not start Zotero): run it with `WV_TEST_ENTRIES=test/left-tabs-rows.spec.js npm test -- --exit-on-finish`.
    it("a library tab after the window's first: the two rows measured in its own view (its own bar, the tools on row 2), and its open search stays in row 2's one line (Zotero 11; Zotero 10: its one pane)", async function () {
        // macOS only: skipped in 1.3.0, entry M4 of the maintainer's macOS list for 1.3.1 (row 2's tool geometry on
        // macOS: Weavero's 28-px tool buttons beside Zotero's 25-px ones). Every other system runs it.
        if (Zotero.isMac) this.skip();   // platform: macOS, M4 (allowlisted, test/000-helpers.spec.js)
        const T = win.Zotero_Tabs;
        const multi = wvT.nativeWindows() && typeof win.ZoteroPane.newLibraryTab === "function";
        const fs = wv._wvBmpFs(win);
        const field = () => bar().querySelector(":is(#zotero-collections-search, .zotero-collections-search)");
        const open = () => !!(field() && field().classList.contains("visible"));
        let t2 = null, first = null, cp = null, widthWas = "";
        try {
            fs.chips = null; fs.text = ""; fs.searchOpen = false;
            if (multi) {
                first = T.selectedID;
                const had = new Set(T._tabs.map(t => t.id));
                await win.ZoteroPane.newLibraryTab();
                t2 = await wvT.waitFor(() => T._tabs.find(t => !had.has(t.id) && String(t.type).startsWith("library")) || null, 10000);
                assert.ok(t2, "a second library tab");
                T.select(t2.id);
                const view = await wvT.waitFor(() => { const v = win.ZoteroPane.getLibraryView(t2.id); return v && v.loaded && v.collectionsView ? v : null; }, 15000);
                assert.ok(view, "its view");
                vw = view;
                assert.match(bar().id + " " + colPane().id, /-tab-.* .*-tab-/, "fixture: Zotero suffixed its ids");
            }
            await settle(() => strip(), "a strip in the view's own bar", 10000);
            cp = colPane();
            widthWas = cp.style.width;
            cp.style.width = "300px";
            await frame();
            const where = (multi ? "a second library tab" : "Zotero 10's one pane") + ", pane at 300 px (" + Math.round(R(cp).width) + " drawn)";
            for (const t of ["collections", "bookmarks"]) {
                await toTab(t);
                if (t === "bookmarks") await settle(() => bmtools().querySelector(".wv-bm-lib-sortbtn"), where + ": the bookmarks' tools drawn");
                check(t, where);
            }
            // Its Collections search opened (Zotero's own listener there): the magnifier stays drawn, in its place
            // on row 2, and the field opens IN row 2, before it: Zotero's toolbar stays one 41-px row (the header
            // redesign, tablock 2026-12-06: row 1 is Weavero's own bar above it).
            await toTab("collections");
            const mag = zMag();
            // The magnifier's place in its TOOLBAR's frame, closed and open (devline 7a517cb2). Measured in the
            // window's frame until 2026-12-06, the test failed on Zotero 10 now and then after feeds-tab.spec.js
            // (devline's two-row toolbar of then; green in 6 other runs): the magnifier and the field were each one
            // line lower than the toolbar's own geometry allowed, so the whole toolbar had moved down, something above
            // the pane having grown (inferred from those figures, not observed). Its own toolbar's frame is what "on
            // its line" means; the toolbar's top is in the message, closed and open.
            const before = inBar(mag), barBefore = R(bar());
            // The test above closed the window's first view's search with a click on its magnifier, and a click there
            // within 350 ms of a close is taken for that gesture's own (pane.ts _wvWireCollectionsSearchToggle):
            // bmlT14 on Zotero 10's one pane, "its collections search open: expected null".
            await wvT.sleep(450);   // fixed-wait: the magnifier swallows a click for 350 ms after a close
            mag.click();
            await settle(() => open(), where + ": its collections search open");
            await wvT.sleep(300);   // fixed-wait: Zotero enables and focuses the box 250 ms after it opens (libraryView.js)
            await frame();
            const f = R(field()), mr = R(mag), m = inBar(mag), b = R(bar());
            const at = where + ", open: magnifier " + Math.round(m.left) + "/" + Math.round(m.top) + "+" + Math.round(mr.width)
                + " in the toolbar (" + Math.round(before.left) + "/" + Math.round(before.top) + " closed), in the window "
                + Math.round(mr.left) + "/" + Math.round(mr.top) + ", field " + Math.round(f.left) + "/" + Math.round(f.top)
                + ", toolbar " + Math.round(b.height) + " px at " + Math.round(b.top) + " (" + Math.round(barBefore.height) + " px at "
                + Math.round(barBefore.top) + " closed)";
            assert.notEqual(win.getComputedStyle(mag).display, "none", "the magnifier still drawn (Zotero hides it inline): " + at);
            assert.isAbove(mr.width, 0, "the magnifier has its box: " + at);
            assert.isAtMost(Math.abs(m.top - before.top), 1, "the magnifier on its line: " + at);
            assert.isAtMost(Math.abs(m.left - before.left), 1, "the magnifier in its place (design s.3.1: it never moves): " + at);
            assert.isAtMost(Math.abs(R(ztb()).height - 41), 0.5, "Zotero's toolbar stays one 41-px row: " + at);
            assert.isAtLeast(f.top, R(ztb()).top - 0.5, "the field in row 2: " + at);
            assert.isAtMost(f.bottom, R(ztb()).bottom + 0.5, "the field in row 2: " + at);
            assert.isAbove(f.width, 0, "the field drawn: " + at);
        }
        finally {
            // Closed as each view closes it: the first view's magnifier (pane.ts's capture click), a further
            // view's own hideCollectionSearch (Zotero's; a click there only focuses the box).
            try {
                if (open()) {
                    field().value = "";
                    if (vw) vw.hideCollectionSearch();
                    else zMag().click();
                }
            } catch (e) {}
            await wvT.waitFor(() => !open() || null, 3000, 50);
            if (cp) cp.style.width = widthWas;
            try { wv._wvBmpSetTab(win, "collections", vw ? colPane() : undefined); } catch (e) {}
            vw = null;
            if (t2) {
                try { T.select(first); } catch (e) {}
                try { T.close(t2.id); } catch (e) {}
                // Zotero unregisters the closed tab's view at once and drops its deck child on a timeout
                // (tabs.js close): wait for both, so no view of this test is left for a later spec.
                await wvT.waitFor(() => !win.ZoteroPane.getLibraryView(t2.id) && !doc.getElementById(t2.id), 8000);
            }
            wv._wvBmpRestore(win, null);
        }
        if (t2) {
            assert.isNotOk(T._tabs.some(t => t.id === t2.id), "the second library tab closed");
            assert.isNotOk(win.ZoteroPane.getLibraryView(t2.id), "its view unregistered");
        }
    });
});
