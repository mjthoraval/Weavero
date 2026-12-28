/* global describe, it, before, beforeEach, after, assert, Zotero, Services */

// Collapse / expand button for the collections pane (v0.20.2). The library's
// left pane had no toggle where the item pane (sidenav) and both reader panes
// have one. The button is a `.zotero-tb-button` first in the items toolbar,
// wired with Zotero's own View -> Layout logic (splitter state + pane
// `collapsed` + updateLayoutConstraints), behind Extras -> Collections pane
// (on by default). A real click is a trusted `command`; here `doCommand()`
// stands in -- it reaches a toolbarbutton's JS listener (measured 2026-09-22,
// unlike a menuitem's).

describe("Weavero — collections-pane toggle button", () => {
    let wv, win, doc, pane, splitter;
    const ID = "wv-tb-toggle-collections-pane";
    const btn = () => doc.getElementById(ID);
    const state = () => (pane.hasAttribute("collapsed") ? "collapsed" : "open") + "/" + (splitter.getAttribute("state") || "open");
    // The ONE-ROW toolbar (the first test's run of buttons, the search box test's row) is the "As in v1.2.5" layout's
    // (v125), so those two tests run under it, with the Feeds tab off (its strip would bring the two rows back). Since
    // 2026-12-06 the default is the Tabs layout (MJT: "Tabs is the one I like most. Make it the new default.",
    // b587fb27), whose toolbar has TWO rows by MJT's decision of 2026-12-05 ("Put the tabs switch to the top right,
    // and the search and filter on the next line, as they belong to the tab"; 1.3.0-lefttabs.5): row 1 the toggle
    // and the switch at its end, row 2 New Collection with the magnifier then the funnel at its end. Those rows are
    // guarded by test/left-tabs-rows.spec.js; here the old row keeps every check it had.
    const underV125 = (fn) => wvT.withPref("weavero.bookmarksLayout", "v125", () =>
        wvT.withPref("weavero.leftTabFeeds", false, async () => {
            // The view switch sits on row 1's own bar (.wv-lt-bar, a child of the collections pane) since the
            // header redesign (left-tabs.ts, tablock 2026-12-06); the toolbar check stays for an older placement.
            const bar = doc.getElementById("zotero-collections-toolbar");
            await waitFor(() => !pane.querySelector(":scope > .wv-lt-bar") && !bar.querySelector(":scope > .wv-lt-strip"), 5000,
                "the v125 layout's one row (no row-1 bar, no view switch)");
            return fn();
        }));
    // Healthy time: wvT.waitFor adds the runner's lag (test/000-helpers.spec.js). This wait on Date.now()
    // ran out on a loaded machine (dev.118 Zotero 11: "a blur inside the window closes it").
    const waitFor = async (fn, ms, what) => {
        const v = await wvT.waitFor(fn, ms, 50);
        if (!v) throw new Error("timeout: " + what);
        return v;
    };
    let savedPref, savedState;

    // The Feeds tab off, set explicitly (leftTabFeeds, on by default since 2026-12-06):
    // on, the [Collections][Feeds] strip sits in the collections toolbar. This spec holds the column without it; feeds-tab.spec.js holds it on.
    let feedsHad;
    before(async function () {
        feedsHad = Services.prefs.getBranch("extensions.zotero.").prefHasUserValue("weavero.leftTabFeeds") ? Zotero.Prefs.get("weavero.leftTabFeeds") : undefined;
        Zotero.Prefs.set("weavero.leftTabFeeds", false);
        assert.ok(await wvT.waitFor(() => !Zotero.getMainWindow().document.querySelector(".wv-lt-tab-feeds") || null, 8000, 50), "fixture: the Feeds tab off, no [Feeds] button");
    });

    before(function () {
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv || typeof wv._wvApplyCollectionsPaneToggle !== "function") wvT.absent('!wv || typeof wv._wvApplyCollectionsPaneToggle !== "function"');
        win = Zotero.getMainWindow();
        doc = win.document;
        pane = doc.getElementById("zotero-collections-pane");
        splitter = doc.getElementById("zotero-collections-splitter");
        assert.ok(pane && splitter, "collections pane and its splitter");
        savedPref = Zotero.Prefs.get("weavero.collectionsPaneToggle");
        savedState = state();
        Zotero.Prefs.set("weavero.collectionsPaneToggle", true);
        wv._wvApplyCollectionsPaneToggle(win);
    });

    // Focus-driven tests (the search box closes on blur, Ctrl+F follows the
    // focused pane) need Zotero's MAIN window to be the active one, and the
    // scaffold's runner page takes the activation ~800 ms into a run
    // (measured 2026-10-01, headless). An inactive window gets no
    // focus/blur events at all, so re-activate the main window before each
    // test and wait until it is. A desktop session that refuses activation
    // (GNOME/Wayland) is why local Linux runs go headless
    // (zotero-plugin.config.ts).
    beforeEach(async () => {
        for (let i = 0; i < 30 && Services.focus.activeWindow !== win; i++) {
            win.focus();
            await new Promise(r => win.setTimeout(r, 100));
        }
    });

    after(() => {
        // Leave the pane as found (the toggles below are attribute-level).
        if (state() !== savedState) wv._wvCollectionsPaneToggle(win);
        Zotero.Prefs.set("weavero.collectionsPaneToggle", savedPref === undefined ? true : !!savedPref);
        wv._wvApplyCollectionsPaneToggle(win);
    });

    after(function () {
        try { if (feedsHad === undefined) Zotero.Prefs.clear("weavero.leftTabFeeds"); else Zotero.Prefs.set("weavero.leftTabFeeds", feedsHad); } catch (e) {}
    });

    it("sits at the top-left: first in the collections toolbar while the pane is open", () => {
        // The one-row toolbar: the v125 layout (see underV125 above; the Tabs layout's rows: left-tabs-rows.spec.js).
        return underV125(() => {
        const b = btn();
        assert.ok(b, "button present");
        if (pane.hasAttribute("collapsed")) wv._wvCollectionsPaneToggle(win);
        const bar = doc.getElementById("zotero-collections-toolbar");
        assert.strictEqual(bar.firstElementChild, b, "first in the collections toolbar, before New Collection");
        assert.strictEqual(b.localName, "toolbarbutton");
        assert.include(b.className, "zotero-tb-button");
        assert.include(win.getComputedStyle(b).listStyleImage, "20/universal/sidebar.svg");
        assert.strictEqual(b.getAttribute("tooltiptext"), "Toggle Collections Pane");
        const cs = win.getComputedStyle(b);
        assert.strictEqual(cs.fill, cs.color, "the glyph takes the button's colour (context-fill), as Zotero's do");
        const ref = win.getComputedStyle(doc.getElementById("zotero-tb-collection-add"));
        assert.strictEqual(cs.padding, ref.padding, "same padding as New Collection");
        assert.strictEqual(cs.borderRadius, ref.borderRadius, "same radius");
        if (!doc.hidden) {
            // The run of buttons at the toolbar's start -- the toggle, the column's tabs
            // (left-tabs.ts: Collections, Bookmarks, then Researchers, side by side as the
            // reader sidebar's view buttons), New Collection -- keeps the 8-px rhythm between
            // the groups. Measured in a pane with room (the narrowest pane narrows the gaps:
            // the search box test below). Before the tabs: toggle, New Collection,
            // Bookmarks, 8 px each. (The Tabs layout's row 1: the next test.)
            const widthWas = pane.style.width;
            pane.style.width = "320px";
            try {
                const run = [];
                // What is not drawn is not in the run (the Bookmarks tab's tools box, the dropdown's
                // button: left-tabs.ts); New Collection by its id on Zotero 10, which gives it no class.
                for (let el = b; el; el = el.nextElementSibling) {
                    if (win.getComputedStyle(el).display === "none") continue;
                    if (el.localName === "toolbarbutton") run.push({ el, group: el === b ? "toggle" : "zotero" });
                    else if (el.classList.contains("wv-lt-strip")) {
                        for (const t of el.querySelectorAll(":scope > toolbarbutton")) run.push({ el: t, group: "strip" });
                    }
                    else break;
                    if (el.id === "zotero-tb-collection-add" || el.classList.contains("zotero-tb-collection-add")) break;
                }
                assert.isTrue(run.some(x => x.el.id === "zotero-tb-collection-add" || x.el.classList.contains("zotero-tb-collection-add")),
                    "the run reaches New Collection: " + run.map(x => x.el.id).join(" > "));
                assert.isAtLeast(run.length, 2, "at least the toggle and New Collection");
                const want = run.slice(1).map((x, i) => (x.group === "strip" && run[i].group === "strip" ? 0 : 8));
                const gaps = run.slice(1).map((x, i) => Math.round(x.el.getBoundingClientRect().left - run[i].el.getBoundingClientRect().right));
                assert.deepEqual(gaps, want, "8 px between the groups, the tabs side by side: " + run.map(x => x.el.id).join(" > ") + " = " + gaps.join(","));
            }
            finally { pane.style.width = widthWas; }
        }
        });
    });

    it("in the Tabs layout: the toggle starts row 1, Weavero's own bar above Zotero's toolbar", () => {
        // With the column's tabs (left-tabs.ts, since 2026-12-06's header redesign) the toggle
        // starts ROW 1, Weavero's own bar (.wv-lt-bar) above Zotero's toolbar: toggle, (Home),
        // a 1-px divider with 4 px each side, the tabs side by side; New Collection then starts
        // Zotero's own toolbar, row 2 (test/left-tabs-rows.spec.js measures row 1 in full).
        // Its own test since the merge of devline 347a5769: the test above runs under v125, where
        // there is no row 1, so this branch of it could no longer run.
        return wvT.withPref("weavero.bookmarksLayout", "tabs", async () => {
            if (pane.hasAttribute("collapsed")) wv._wvCollectionsPaneToggle(win);
            const b = await waitFor(() => {
                const x = btn();
                return x && x.parentNode && x.parentNode.classList.contains("wv-lt-bar") ? x : null;
            }, 5000, "the toggle in row 1's bar (.wv-lt-bar) in the Tabs layout");
            // The structure is checked whatever the window; the geometry only where it is drawn (as above).
            const lb = b.parentNode;
            assert.strictEqual(lb.firstElementChild, b, "the toggle starts row 1");
            const ztb = lb.nextElementSibling;
            assert.ok(ztb && String(ztb.id).startsWith("zotero-toolbar-collection-tree"), "Zotero's toolbar right below the bar");
            const add = ztb.querySelector("#zotero-tb-collection-add, .zotero-tb-collection-add");
            assert.ok(add, "New Collection in Zotero's toolbar, row 2");
            if (!doc.hidden) {
                const widthWas = pane.style.width;
                pane.style.width = "320px";
                try {
                    const tabs = [...lb.querySelectorAll(":scope > .wv-lt-strip > toolbarbutton")].filter(t => win.getComputedStyle(t).display !== "none");
                    assert.isAtLeast(tabs.length, 2, "the tabs in row 1");
                    // The button right before the tabs' divider (the toggle, or Home when shown), never row
                    // 1's last button: the Researchers button (and the Bookmarks ▾ of the Button and
                    // Section layout, DEC-21) end row 1 after the tabs -- taken for the lead, they gave
                    // -153 (probed 2026-12-08: toggle 8-36, strip from 45, Researchers 237-265).
                    const stripEl = lb.querySelector(":scope > .wv-lt-strip");
                    const lead = [...lb.children].filter(c => c.localName === "toolbarbutton" && win.getComputedStyle(c).display !== "none"
                        && (c.compareDocumentPosition(stripEl) & 4)).pop();
                    assert.strictEqual(Math.round(tabs[0].getBoundingClientRect().left - lead.getBoundingClientRect().right), 9, "the divider's 9 px before the tabs");
                    const tg = tabs.slice(1).map((t, i) => Math.round(t.getBoundingClientRect().left - tabs[i].getBoundingClientRect().right));
                    assert.deepEqual(tg, tabs.slice(1).map(() => 0), "the tabs side by side: " + tg.join(","));
                    // Drawn = a box (a child of a hidden box, the Bookmarks tab's tools, keeps its own display).
                    const first = [...ztb.querySelectorAll("toolbarbutton")].find(t => t.getBoundingClientRect().width > 0);
                    assert.strictEqual(first, add, "New Collection is row 2's first drawn button");
                }
                finally { pane.style.width = widthWas; }
            }
        });
    });

    // The open pane's home depends on the layout (pane.ts _wvApplyCollectionsPaneToggle,
    // `ltBar || collBar`): Zotero's collections toolbar in the v125 layout; in the Tabs layout
    // (tablock's header redesign, 2026-12-06) Weavero's row-1 bar, a child of the pane. Collapsed,
    // the items toolbar in both. The two re-homing tests below run once per layout, every assert kept.
    const openHomeV125 = () => doc.getElementById("zotero-collections-toolbar");
    const openHomeTabs = () => pane.querySelector(":scope > .wv-lt-bar");
    const underTabs = (fn) => wvT.withPref("weavero.bookmarksLayout", "tabs", async () => {
        await waitFor(() => openHomeTabs(), 5000, "the Tabs layout's row-1 bar (.wv-lt-bar)");
        return fn();
    });

    const togglesAndRehomes = async (openHome, where) => {
        if (pane.hasAttribute("collapsed")) wv._wvCollectionsPaneToggle(win);
        assert.strictEqual(state(), "open/open");
        const leftOpen = Math.round(btn().getBoundingClientRect().left);
        btn().doCommand();
        assert.strictEqual(state(), "collapsed/collapsed", "one press flips splitter and pane together");
        await new Promise(r => win.setTimeout(r, 120));
        assert.strictEqual(btn().parentNode, doc.getElementById("zotero-items-toolbar"), "collapsed: first in the items toolbar");
        assert.strictEqual(btn().parentNode.firstElementChild, btn());
        if (!doc.hidden) {
            // Parked, the button is centred in the pane stub (option A; MJT 2026-12-15 21:39, "a: centred, update
            // test", q:20261215-2139-3537bc02-4): its centre 18 px from the library view's start, as the item pane's
            // side navigation centres its buttons, so it moves 4 px from its open place (8 px, the toolbar padding);
            // New Item starts 8 px after the 37-px stub's divider (src/modules/pane-stub.ts).
            const viewLeft = doc.getElementById("zotero-trees").getBoundingClientRect().left;
            const b = btn().getBoundingClientRect();
            const centre = Math.round(b.left + b.width / 2 - viewLeft);
            assert.isAtMost(Math.abs(centre - 18), 1, "centred in the stub (open at " + leftOpen + ", parked at " + Math.round(b.left) + ", centre " + centre + " px into the view)");
            const fromDivider = Math.round(btn().nextElementSibling.getBoundingClientRect().left - viewLeft) - 37;
            assert.strictEqual(fromDivider, 8, "New Item 8 px after the stub's divider, the toolbar rhythm");
        }
        btn().doCommand();
        assert.strictEqual(state(), "open/open", "a second press brings it back");
        await new Promise(r => win.setTimeout(r, 120));
        assert.strictEqual(btn().parentNode, openHome(), "open: back in " + where);
        assert.strictEqual(btn().parentNode.firstElementChild, btn());
    };

    it("toggles the pane the way View → Layout does, and re-homes without moving", () =>
        underV125(() => togglesAndRehomes(openHomeV125, "the collections toolbar")));

    it("in the Tabs layout: toggles the pane the way View → Layout does, and re-homes without moving to row 1's bar", () =>
        underTabs(() => togglesAndRehomes(openHomeTabs, "row 1's bar (.wv-lt-bar)")));

    it("collapsed, keeps its inset from the library view's own start wherever the view sits (a split's right side)", async function () {
        // 2026-11-17 (MJT, trial.10): a library tab shown as a split view's right
        // side (beside a locked tab) collapsed its collections pane; the button's
        // offset was measured from the WINDOW's left (target 8 px), so it got
        // margin-inline-start -962 px and took New Item, Add Attachment and New Note
        // off screen with it once the tab was drawn on the left again.
        if (doc.hidden) this.skip();
        const trees = doc.getElementById("zotero-trees");
        assert.ok(trees, "#zotero-trees");
        if (pane.hasAttribute("collapsed")) wv._wvCollectionsPaneToggle(win);
        // Centred in the pane stub (MJT 2026-12-15 21:39): (36 - 28) / 2 = 4 px into the view, the side navigation's.
        const inset = 4;
        const was = trees.style.marginInlineStart;
        try {
            // The library view moved away from the window's start, as a split's right
            // side is: the button must follow it.
            trees.style.marginInlineStart = "300px";
            btn().doCommand();
            await waitFor(() => btn().parentNode === doc.getElementById("zotero-items-toolbar"), 3000, "collapsed: in the items toolbar");
            await new Promise(r => win.requestAnimationFrame(() => win.setTimeout(r, 120)));
            const off = Math.round(btn().getBoundingClientRect().left - trees.getBoundingClientRect().left);
            assert.isAtMost(Math.abs(off - inset), 1, "the button sits " + inset + " px into the view, not at the window's x = " + inset + " (offset " + off + ", margin " + btn().style.marginInlineStart + ")");
        } finally {
            trees.style.marginInlineStart = was;
            if (pane.hasAttribute("collapsed")) wv._wvCollectionsPaneToggle(win);
        }
    });

    const rehomesByOtherMeans = async (openHome) => {
        if (pane.hasAttribute("collapsed")) wv._wvCollectionsPaneToggle(win);
        splitter.setAttribute("state", "collapsed"); pane.setAttribute("collapsed", "true");
        await waitFor(() => btn().parentNode === doc.getElementById("zotero-items-toolbar"), 3000, "observer re-homed the button");
        splitter.setAttribute("state", "open"); pane.removeAttribute("collapsed");
        await waitFor(() => btn().parentNode === openHome(), 3000, "and back");
    };

    it("re-homes when the pane is toggled by other means (View → Layout, the splitter)", () =>
        underV125(() => rehomesByOtherMeans(openHomeV125)));

    it("in the Tabs layout: re-homes to row 1's bar when the pane is toggled by other means (View → Layout, the splitter)", () =>
        underTabs(() => rehomesByOtherMeans(openHomeTabs)));

    it("in the Tabs layout, collapsed: row 1's bar is not drawn, the toggle and New Item take their own clicks", () =>
        // MJT 2026-12-06 (1.3.0-citetab.1, a screenshot): with the pane collapsed, row 1's bar stayed
        // drawn at the top-left of the items toolbar, its tabs over the parked toggle and New Item, and
        // took their clicks. The bar carries Zotero's `zotero-toolbar`, and overlay.css gives that class
        // `display: inherit !important`, which beat the collapsed rule's plain `display: none`.
        underTabs(async () => {
            const lb = openHomeTabs();
            if (pane.hasAttribute("collapsed")) wv._wvCollectionsPaneToggle(win);
            assert.notStrictEqual(win.getComputedStyle(lb).display, "none", "open: row 1's bar is drawn");
            try {
                btn().doCommand();
                assert.strictEqual(state(), "collapsed/collapsed");
                await waitFor(() => btn().parentNode === doc.getElementById("zotero-items-toolbar"), 3000, "collapsed: the toggle in the items toolbar");
                assert.strictEqual(win.getComputedStyle(lb).display, "none", "collapsed: row 1's bar is not rendered");
                const r = lb.getBoundingClientRect();
                assert.strictEqual(r.width + r.height, 0, "collapsed: row 1's bar has no box (" + r.width + " x " + r.height + ")");
                if (!doc.hidden) {
                    await new Promise(res => win.requestAnimationFrame(() => win.setTimeout(res, 50)));
                    const add = doc.querySelector("#zotero-items-toolbar > :is(#zotero-tb-add, .zotero-tb-add)");
                    assert.ok(add, "New Item in the items toolbar");
                    for (const [el, name] of [[btn(), "the toggle"], [add, "New Item"]]) {
                        const b = el.getBoundingClientRect();
                        const x = b.left + b.width / 2, y = b.top + b.height / 2;
                        const hits = doc.elementsFromPoint(x, y);
                        const onBar = hits.filter(h => lb.contains(h));
                        assert.deepEqual(onBar.map(h => h.id || h.className), [], "nothing of row 1's bar at " + name + "'s centre");
                        assert.ok(hits.length && (hits[0] === el || el.contains(hits[0])),
                            name + " is the topmost at its centre (" + Math.round(x) + "," + Math.round(y) + "): " + hits.slice(0, 3).map(h => h.localName + "#" + h.id + "." + h.className).join(" | "));
                    }
                    // Nothing else of Weavero's in the collapsed pane is drawn over them either: Zotero's
                    // toolbar there keeps `visibility: visible !important` (overlay.css), so whatever it
                    // holds overflows the 0-px pane onto the items toolbar unless hidden (Zotero hides its
                    // own New Collection, _toolbar.scss; row 2's funnel was still drawn on New Item's edge).
                    const over = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
                    const targets = [btn().getBoundingClientRect(), add.getBoundingClientRect()];
                    const drawn = [...pane.querySelectorAll("*")].filter(e => {
                        const r = e.getBoundingClientRect();
                        return r.width > 0 && r.height > 0 && win.getComputedStyle(e).visibility === "visible" && targets.some(t => over(r, t));
                    });
                    // Weavero's = itself or an ancestor inside the pane carries a wv- id or class (the
                    // window's root carries wv- classes too, hence the bound).
                    const ours = drawn.filter(e => { const w = e.closest("[id^='wv-'], [class*='wv-']"); return !!w && pane.contains(w); });
                    assert.deepEqual(ours.map(e => e.localName + "#" + e.id + "." + e.className), [],
                        "nothing of Weavero's in the collapsed pane drawn over the toggle or New Item (all drawn there: "
                        + drawn.map(e => e.localName + "#" + e.id + "." + e.className).join(" | ") + ")");
                }
            }
            finally {
                if (pane.hasAttribute("collapsed")) wv._wvCollectionsPaneToggle(win);
            }
            await waitFor(() => btn().parentNode === lb, 3000, "open again: the toggle back in row 1's bar");
            assert.notStrictEqual(win.getComputedStyle(lb).display, "none", "open again: row 1's bar is drawn");
        }));

    // Red before the fix (G-20261221-1): Zotero's own key maps name each button of the toolbar, the toggle was never
    // reached and a keyboard user could reopen the pane only through View.
    it("collapsed, the keyboard reaches it: the previous arrow from New Item, back with the next, Enter reopens the pane", async () => {
        const add = doc.getElementById("zotero-tb-add");
        const Z = /** @type {any} */ (Zotero);
        const key = (el, k, o) => { const e = new win.KeyboardEvent("keydown", Object.assign({ key: k, bubbles: true, cancelable: true }, o || {})); el.dispatchEvent(e); return e; };
        // Where New Item can be used: a spec before this one may have left the Trash selected, where Zotero disables it.
        await win.ZoteroPane.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
        await waitFor(() => !add.disabled, 5000, "fixture: New Item enabled in My Library");
        if (!pane.hasAttribute("collapsed")) wv._wvCollectionsPaneToggle(win);
        await waitFor(() => btn() && btn().parentNode === add.parentNode, 5000, "fixture: parked beside New Item");
        try {
            add.focus();
            assert.strictEqual(doc.activeElement, add, "fixture: New Item has the focus");
            assert.isTrue(key(add, Z.arrowPreviousKey).defaultPrevented);
            assert.strictEqual(doc.activeElement, btn(), "the previous arrow: on the toggle");
            key(btn(), Z.arrowNextKey);
            assert.strictEqual(doc.activeElement, add, "the next arrow: back on New Item");
            key(add, Z.arrowPreviousKey);
            key(btn(), "Tab", { shiftKey: true });
            assert.strictEqual(doc.activeElement && doc.activeElement.id, "zotero-tb-sync", "Shift+Tab: where New Item's goes");
            btn().focus();
            key(btn(), "Enter");
            assert.isFalse(pane.hasAttribute("collapsed"), "Enter reopens the pane");
            assert.strictEqual(doc.activeElement, btn(), "and the toggle keeps the focus");
        }
        finally { if (pane.hasAttribute("collapsed")) wv._wvCollectionsPaneToggle(win); }
    });

    // Found by the full suite on dev.257 (2026-12-23): Zotero disables New Item in the Trash, a read-only group and the
    // feeds, and its keys pass over a disabled button (zoteroPane.js moveFocus sends the key on from it): the toggle
    // beside it was passed over too, and the pane could be reopened only with the mouse or through View.
    it("collapsed in the Trash, where New Item is disabled, Shift+Tab from the search reaches it", async () => {
        const add = doc.getElementById("zotero-tb-add"), cv = win.ZoteroPane.collectionsView, L = Zotero.Libraries.userLibraryID;
        const key = (el, k, o) => el.dispatchEvent(new win.KeyboardEvent("keydown", Object.assign({ key: k, bubbles: true, cancelable: true }, o || {})));
        const drop = doc.getElementById("zotero-tb-search-dropmarker");
        assert.ok(drop, "fixture: the search's menu button, Zotero's stop after New Item");
        try {
            await cv.selectTrash(L);
            await waitFor(() => add.disabled, 5000, "fixture: New Item disabled in the Trash");
            if (!pane.hasAttribute("collapsed")) wv._wvCollectionsPaneToggle(win);
            await waitFor(() => btn() && btn().parentNode === add.parentNode, 5000, "fixture: parked beside New Item");
            key(drop, "Tab", { shiftKey: true });
            assert.strictEqual(doc.activeElement, btn(), "Shift+Tab from the search: on the toggle");
            key(btn(), /** @type {any} */ (Zotero).arrowNextKey);
            assert.strictEqual(doc.activeElement, btn(), "the next arrow: no button there can be used, it stays");
            key(btn(), "Tab", { shiftKey: true });
            assert.strictEqual(doc.activeElement && doc.activeElement.id, "zotero-tb-sync", "Shift+Tab again: where New Item's goes");
            key(drop, "Tab", { shiftKey: true });
            key(btn(), "Enter");
            assert.isFalse(pane.hasAttribute("collapsed"), "Enter reopens the pane");
        }
        finally {
            if (pane.hasAttribute("collapsed")) wv._wvCollectionsPaneToggle(win);
            await cv.selectLibrary(L);
        }
    });

    it("side-pane splitters stop at the minimum width while the setting is on; off gives Zotero's snap back", async () => {
        const cs = doc.getElementById("zotero-collections-splitter"), is = doc.getElementById("zotero-items-splitter");
        const xs = doc.getElementById("zotero-context-splitter");
        const saved = Zotero.Prefs.get("weavero.paneDragNoCollapse");
        try {
            Zotero.Prefs.set("weavero.paneDragNoCollapse", true);
            await waitFor(() => !cs.hasAttribute("collapse") && !is.hasAttribute("collapse") && !xs.hasAttribute("collapse"), 3000, "snap removed on every side");
            assert.equal(cs.getAttribute("data-wv-collapse"), "before");
            assert.equal(is.getAttribute("data-wv-collapse"), "after");
            assert.equal(xs.getAttribute("data-wv-collapse"), "after", "reader tabs' context pane too");
            Zotero.Prefs.set("weavero.paneDragNoCollapse", false);
            await waitFor(() => cs.getAttribute("collapse") === "before" && is.getAttribute("collapse") === "after" && xs.getAttribute("collapse") === "after", 3000, "Zotero's snap back");
            assert.isFalse(cs.hasAttribute("data-wv-collapse"));
            // Independent of the collections-pane button.
            Zotero.Prefs.set("weavero.paneDragNoCollapse", true);
            Zotero.Prefs.set("weavero.collectionsPaneToggle", false);
            await waitFor(() => !btn(), 3000, "button off");
            assert.isFalse(cs.hasAttribute("collapse"), "still no snap without the button");
            Zotero.Prefs.set("weavero.collectionsPaneToggle", true);
            await waitFor(() => !!btn(), 3000, "button back");
        }
        finally { Zotero.Prefs.set("weavero.paneDragNoCollapse", saved === undefined ? true : !!saved); }
    });

    // Zotero 11 gives each library tab after the first its own splitters, their ids suffixed: until 1.4.0-dev.351 the
    // setting reached the first tab's alone, and a drag in a further tab still snapped its pane shut.
    it("the splitters of a library tab after the window's first stop there too (Zotero 11)", async function () {
        this.timeout(60000);
        if (!wvT.nativeWindows() || typeof win.ZoteroPane.newLibraryTab !== "function") return;   // Zotero 10: one of each, guarded above
        const T = win.Zotero_Tabs, first = T.selectedID, had = new Set(T._tabs.map(t => t.id)), PREF = "weavero.paneDragNoCollapse";
        const saved = Zotero.Prefs.get(PREF);
        let tab = null;
        try {
            Zotero.Prefs.set(PREF, true);
            await win.ZoteroPane.newLibraryTab();
            tab = await wvT.waitFor(() => T._tabs.find(t => !had.has(t.id) && String(t.type).startsWith("library")) || null, 10000);
            T.select(tab.id);
            const view = await wvT.waitFor(() => { const v = win.ZoteroPane.getLibraryView(tab.id); return v && v.loaded && v.collectionsView ? v : null; }, 15000);
            assert.ok(view, "fixture: a second library tab, its view loaded");
            const cs = view.getElement("zotero-collections-splitter"), is = view.getElement("zotero-items-splitter");
            assert.ok(cs && is && cs !== doc.getElementById("zotero-collections-splitter") && is !== doc.getElementById("zotero-items-splitter"), "fixture: splitters of its own");
            const snap = () => [cs, is].map(x => x.getAttribute("collapse") || "stops").join(" ");
            const snaps = async (want, msg) => { await wvT.waitFor(() => snap() === want, 5000).catch(() => {}); assert.equal(snap(), want, msg); };
            await snaps("stops stops", "on, a tab opened since");
            Zotero.Prefs.set(PREF, false);
            await snaps("before after", "off: Zotero's snap back");
            T.select(first);
            Zotero.Prefs.set(PREF, true);
            await snaps("stops stops", "on again, from the first tab");
            wv._wvTeardownPaneDragNoCollapse();
            assert.equal(snap(), "before after", "Weavero gone: Zotero's snap back");
        }
        finally {
            Zotero.Prefs.set(PREF, saved === undefined ? true : !!saved);
            wv._wvApplyPaneDragNoCollapse(win);
            try { T.select(first); if (tab) T.close(tab.id); } catch (e) {}
        }
    });

    // Issue #63 (2026-11-04, GNOME, Zotero 11.0-beta.3): "After enabling
    // Weavero, a gap appears between Collections Pane and top bar of middle
    // pane." Zotero's _splitter.scss makes the open collections splitter
    // take no room (`splitter-invisible-size`: negative margins, a 1-px
    // border as the pane edge) only through `[collapse="before"]`, the
    // attribute "stops at the minimum width" takes away: the splitter then
    // took its 5 px and showed the window background -- the pane's own
    // colour on Windows, Linux's darker one (#main-window background-color:
    // initial). With the setting on, the open splitter keeps Zotero's
    // geometry. FAILED on 1.0.0-beta.2-dev.7 (a 5-px gap, margins 0).
    it("the open collections splitter takes no room with the setting on, as with Zotero's snap (issue #63)", async () => {
        if (pane.hasAttribute("collapsed")) wv._wvCollectionsPaneToggle(win);
        const ls = doc.getElementById("zotero-layout-switcher");
        const geo = () => {
            const c = win.getComputedStyle(splitter);
            return {
                gap: Math.round(ls.getBoundingClientRect().left - pane.getBoundingClientRect().right),
                margins: c.marginLeft + " " + c.marginRight,
                borders: c.borderLeftWidth + " " + c.borderLeftStyle + " " + c.borderRightWidth + " " + c.borderRightStyle,
                edge: c.borderLeftColor,
            };
        };
        const saved = Zotero.Prefs.get("weavero.paneDragNoCollapse");
        try {
            Zotero.Prefs.set("weavero.paneDragNoCollapse", false);
            await waitFor(() => splitter.getAttribute("collapse") === "before", 3000, "Zotero's snap");
            const zotero = geo();
            assert.strictEqual(zotero.gap, 0, "Zotero: the items pane meets the collections pane");
            Zotero.Prefs.set("weavero.paneDragNoCollapse", true);
            await waitFor(() => splitter.getAttribute("data-wv-collapse") === "before" && !splitter.hasAttribute("collapse"), 3000, "the snap taken away");
            assert.deepEqual(geo(), zotero, "the same splitter geometry with the setting on");
        }
        finally { Zotero.Prefs.set("weavero.paneDragNoCollapse", saved === undefined ? true : !!saved); }
    });

    it("collapsed splitters with no way to drag back open take no pointer (no dead resize cursor; MJT 2026-10-05)", async () => {
        const pe = (el) => win.getComputedStyle(el).pointerEvents;
        const is = doc.getElementById("zotero-items-splitter");
        const itemPaneEl = doc.getElementById("zotero-item-pane");
        const ipCollapsed = itemPaneEl.getAttribute("collapsed");
        const saved = Zotero.Prefs.get("weavero.paneDragNoCollapse");
        const isState = is.getAttribute("state");
        try {
            Zotero.Prefs.set("weavero.paneDragNoCollapse", true);
            await waitFor(() => is.hasAttribute("data-wv-collapse"), 3000, "snap removed");
            // Left: collapsed by the button -> the 1 px edge line takes no pointer.
            if (pane.hasAttribute("collapsed")) wv._wvCollectionsPaneToggle(win);
            assert.notEqual(pe(splitter), "none", "open: the splitter drags as usual");
            wv._wvCollectionsPaneToggle(win);
            assert.equal(pe(splitter), "none", "collapsed with the button: no resize cursor, no drag");
            wv._wvCollectionsPaneToggle(win);
            // Right: the item pane's collapsed splitter (Zotero's sidenav reopens it).
            // Collapsed as Zotero does it (collapsiblePane.mjs setPaneCollapsed: the
            // pane's `collapsed` AND the splitter's state), not the state alone: the
            // rule needs both since a splitter left collapsed beside an OPEN pane
            // must stay draggable (Zutilo's sticky toggle, 2026-11-15).
            itemPaneEl.setAttribute("collapsed", "true");
            is.setAttribute("state", "collapsed");
            assert.equal(pe(is), "none", "collapsed item-pane splitter takes no pointer");
            Zotero.Prefs.set("weavero.paneDragNoCollapse", false);
            await waitFor(() => !is.hasAttribute("data-wv-collapse"), 3000, "snap back");
            assert.notEqual(pe(is), "none", "Zotero's snap back: the strip drags the pane open again");
            // Left too: with Zotero's snap back, the collapsed strip drags open again.
            wv._wvCollectionsPaneToggle(win);
            assert.notEqual(pe(splitter), "none", "setting off: the collapsed collections strip drags open again");
            wv._wvCollectionsPaneToggle(win);
        }
        finally {
            if (isState) is.setAttribute("state", isState); else is.removeAttribute("state");
            if (ipCollapsed === null) itemPaneEl.removeAttribute("collapsed"); else itemPaneEl.setAttribute("collapsed", ipCollapsed);
            Zotero.Prefs.set("weavero.paneDragNoCollapse", saved === undefined ? true : !!saved);
        }
    });

    it("a splitter left at state=collapsed beside an OPEN pane stays draggable (Zutilo's sticky toggle, 2026-11-15)", async () => {
        // Zutilo's "sticky" show/hide opens the pane again and leaves its
        // splitter at state="collapsed" (a 10 px draggable divider). Weavero's
        // thin, pointer-less treatment of a collapsed splitter keyed on that
        // state alone, so the open pane could no longer be resized.
        const cs = win.getComputedStyle(splitter);
        const is = doc.getElementById("zotero-items-splitter");
        const itemPane = doc.getElementById("zotero-item-pane");
        const saved = Zotero.Prefs.get("weavero.paneDragNoCollapse");
        const sState = splitter.getAttribute("state"), iState = is.getAttribute("state");
        try {
            Zotero.Prefs.set("weavero.paneDragNoCollapse", true);
            await waitFor(() => splitter.hasAttribute("data-wv-collapse") && is.hasAttribute("data-wv-collapse"), 3000, "snap removed");
            if (pane.hasAttribute("collapsed")) wv._wvCollectionsPaneToggle(win);
            assert.isTrue(splitter.hasAttribute("wv-thin"), "the toggle button is on");
            assert.isFalse(pane.hasAttribute("collapsed") || itemPane.hasAttribute("collapsed"), "both panes open");
            splitter.setAttribute("state", "collapsed");
            is.setAttribute("state", "collapsed");
            assert.notEqual(cs.pointerEvents, "none", "collections splitter beside an open pane takes the pointer");
            assert.notEqual(cs.getPropertyValue("--draggable-size").trim(), "1px", "and keeps Zotero's drag band");
            assert.notEqual(win.getComputedStyle(is).pointerEvents, "none", "item-pane splitter beside an open pane takes the pointer");
        }
        finally {
            if (sState) splitter.setAttribute("state", sState); else splitter.removeAttribute("state");
            if (iState) is.setAttribute("state", iState); else is.removeAttribute("state");
            Zotero.Prefs.set("weavero.paneDragNoCollapse", saved === undefined ? true : !!saved);
        }
    });

    it("follows its setting without a reload: off removes the button, on brings it back; the Extras master too", async () => {
        // With the button, the collapsed splitter's drag band shrinks to 1 px
        // (Zotero's own treatment of the context pane's splitter); without it,
        // Zotero's band is the way back and keeps its width.
        const splitter = doc.getElementById("zotero-collections-splitter");
        assert.isTrue(splitter.hasAttribute("wv-thin"), "button on: splitter marked thin");
        Zotero.Prefs.set("weavero.collectionsPaneToggle", false);
        await waitFor(() => !btn(), 3000, "button removed on pref change");
        assert.isFalse(splitter.hasAttribute("wv-thin"), "button off: Zotero's band back");
        Zotero.Prefs.set("weavero.collectionsPaneToggle", true);
        await waitFor(() => !!btn(), 3000, "button back on pref change");
        assert.isTrue(splitter.hasAttribute("wv-thin"), "and thin again");
        // Since the G5 Settings (MJT 2026-12-09): the old Extras section switch is no longer read.
        try {
            Zotero.Prefs.set("weavero.enableVisualExtras", false);
            await wvT.sleep(300); // fixed-wait: the pref observer's pass, had it reacted
            assert.isOk(btn(), "the old Extras switch leaves the button");
        }
        finally { Zotero.Prefs.clear("weavero.enableVisualExtras"); }
        await waitFor(() => !!btn(), 3000, "button still there");
    });

    // The collections search box opens on a line of its own at the pane's
    // full width (Zotero caps it at 180 px and squeezes it into what the
    // button row leaves -- a few characters once the toggle and Bookmarks
    // sit there). Zotero's own click listener opens it; hideCollectionSearch
    // closes it when empty.
    // At the pane's NARROWEST width (Zotero's min-width, 200 px -- a fresh
    // profile's width too): the row holds every button there, closed and open.
    // 1.3.0-beta.1 (2026-11-28): the collections funnel's 40-px menu button
    // (coll-funnel.ts) pushed the magnifier 20 px past the toolbar's end there
    // (closed) and onto a line of its own (open).
    it("the collections search box opens on its own full-width line and the toolbar grows for it", async function () {
        const field = doc.getElementById("zotero-collections-search"), sbtn = doc.getElementById("zotero-tb-collections-search");
        const tb = doc.getElementById("zotero-toolbar-collection-tree"), bar = doc.getElementById("zotero-collections-toolbar");
        if (!field || !sbtn || pane.hasAttribute("collapsed")) this.skip();
        // The one-row toolbar: the v125 layout (see underV125 above; the Tabs layout's rows: left-tabs-rows.spec.js).
        return underV125(async () => {
        const r = el => el.getBoundingClientRect();
        // The row's buttons, for the messages: id@left-right/top.
        const row = () => [...bar.querySelectorAll(":scope > toolbarbutton, :scope > div > toolbarbutton")]
            .map(b => b.id + "@" + Math.round(r(b).left) + "-" + Math.round(r(b).right) + "/" + Math.round(r(b).top)).join(" ")
            + " | bar " + Math.round(r(bar).left) + "-" + Math.round(r(bar).right);
        const widthWas = pane.style.width, minW = win.getComputedStyle(pane).minWidth;
        pane.style.width = minW;
        try {
            await new Promise(res => win.requestAnimationFrame(() => win.setTimeout(res, 60)));
            assert.isAtMost(Math.abs(r(pane).width - parseFloat(minW)), 1, "the pane at its narrowest width (" + minW + ")");
            // Closed: one row, Zotero's magnifier at its end, inside the toolbar.
            assert.isAtMost(Math.round(r(sbtn).right), Math.round(r(bar).right), "closed: the magnifier inside the toolbar: " + row());
            assert.isAtMost(Math.abs(Math.round(r(sbtn).right) - Math.round(r(bar).right)), 1, "closed: at the row's right end: " + row());
            assert.strictEqual(Math.round(r(sbtn).top), Math.round(r(btn()).top), "closed: on the button row: " + row());
            const rowTopBefore = Math.round(r(btn()).top), tbBefore = Math.round(r(tb).height);
            const magnifierBefore = Math.round(r(sbtn).left);
            sbtn.click();
            await waitFor(() => field.classList.contains("visible"), 3000, "search box opened");
            // Focused and enabled at once -- not after Zotero's 250-ms animation
            // wait, which the full-width line has no use for.
            await new Promise(res => win.setTimeout(res, 30));
            assert.isFalse(field.hasAttribute("disabled"), "enabled at once");
            assert.ok(doc.activeElement === field || (doc.activeElement && doc.activeElement.closest && doc.activeElement.closest("#zotero-collections-search")), "focused at once");
            await new Promise(res => win.setTimeout(res, 400));
            try {
                assert.isAtLeast(Math.round(r(field).top), Math.round(r(btn()).bottom), "below the button row");
                // The line is the box's, with the collections funnel at its end when that trial is on
                // (coll-funnel.ts, 1.3.0-searchfunnel: "one magnifier, the funnel in the field"): the box,
                // the 4-px gap and the funnel's 28 px fill it. Until 1.3.0-dev.118 the box alone had to
                // (at this width 152 of 184 px is under the 90 % it was held to).
                const fun = bar.querySelector(":scope > .wv-cf-tb-button");
                const funShown = !!fun && win.getComputedStyle(fun).display !== "none" && r(fun).width > 0;
                const line = funShown ? r(fun).right - r(field).left : r(field).width;
                assert.isAtLeast(line, r(bar).width * 0.9, "the pane's full width, not a slot (box " + r(field).width + (funShown ? ", funnel " + r(fun).left + "-" + r(fun).right : "") + ", toolbar " + r(bar).width + ")");
                if (funShown) {
                    assert.isAtLeast(r(fun).left, r(field).right - 0.5, "the funnel after the box, on its line: " + row());
                    assert.isAtMost(r(fun).left - r(field).right, 4.5, "4 px after it");
                    assert.isAtMost(r(fun).right, r(bar).right + 0.5, "the funnel inside the toolbar");
                    assert.isAtLeast(r(field).width, r(bar).width * 0.9 - 32.5, "the box gives up the funnel's 28 + 4 px, no more");
                }
                assert.isAtLeast(Math.round(r(tb).height), tbBefore + 28, "the toolbar grew for the second line");
                assert.strictEqual(Math.round(r(btn()).top), rowTopBefore, "row 1 stays where it was");
                // The magnifier keeps its place at the end of row 1 (Zotero hides
                // it inline) and shows Zotero's pressed look.
                assert.isAbove(r(sbtn).width, 0, "the magnifier is still shown");
                assert.strictEqual(Math.round(r(sbtn).top), rowTopBefore, "on row 1: " + row());
                assert.isAtMost(Math.abs(Math.round(r(sbtn).right) - Math.round(r(bar).right)), 1, "at the row's right end: " + row());
                assert.strictEqual(Math.round(r(sbtn).left), magnifierBefore, "the magnifier has not moved");
                assert.strictEqual(sbtn.getAttribute("open"), "true", "pressed look while the box is open");
                // A second click there collapses the box (Zotero's own would only focus it).
                field.value = "abc";
                sbtn.click();
                await waitFor(() => !field.classList.contains("visible"), 3000, "second click collapsed the box");
                await new Promise(res => win.setTimeout(res, 300));
                assert.strictEqual(field.value, "", "and cleared the filter");
                assert.isNull(sbtn.getAttribute("open"), "pressed look gone");
                // A REAL click on an empty box: mousedown blurs it, Zotero's blur
                // handler closes it, then the click arrives on a closed box -- it
                // must not reopen it. (Past the 350-ms window first: the collapse
                // above started one.)
                await new Promise(res => win.setTimeout(res, 500));
                sbtn.click();
                await waitFor(() => field.classList.contains("visible"), 3000, "reopened for the real-click case");
                await new Promise(res => win.setTimeout(res, 300));
                field.blur();
                await waitFor(() => !field.classList.contains("visible"), 3000, "blur closed the empty box");
                await new Promise(res => win.setTimeout(res, 60));
                sbtn.click();
                await new Promise(res => win.setTimeout(res, 400));
                assert.isFalse(field.classList.contains("visible"), "the same gesture's click did not reopen it");
            }
            finally {
                if (field.classList.contains("visible")) { field.value = ""; field.blur(); win.ZoteroPane.hideCollectionSearch(); }
                await waitFor(() => !field.classList.contains("visible"), 3000, "search box closed");
                await new Promise(res => win.setTimeout(res, 300));
            }
            assert.strictEqual(Math.round(r(tb).height), tbBefore, "closed: the toolbar is one row again");
            assert.strictEqual(Math.round(r(sbtn).left), magnifierBefore, "closed: the magnifier is where it started");
        }
        finally { pane.style.width = widthWas; }
        });
    });

    // Ctrl+F / ⌘F with the focus in the collections pane opens the
    // collections search, not the items quick search. Trusted key events
    // cannot be made here; the wired handler is called with a stand-in
    // event, the focus placed for real.
    it("Ctrl+F in the collections pane opens the collections search; elsewhere it stays Zotero's", async function () {
        const field = doc.getElementById("zotero-collections-search"), tree = doc.getElementById("collection-tree") || doc.querySelector("#zotero-collections-pane .virtualized-table");
        if (!field || !tree || pane.hasAttribute("collapsed")) this.skip();
        // Past the same-gesture window a previous close may have started, as the
        // test after this one does: the handler opens the box through the
        // magnifier's click, and a click within 350 ms of a close is swallowed
        // (pane.ts _wvWireCollectionsSearchToggle). The previous test's `finally`
        // ends 300 ms after the close it makes when an assertion failed there --
        // this test then timed out on its own first step, a second red line for
        // one defect (1.3.0-beta.1 gates, 2026-11-28).
        if (field.classList.contains("visible")) { field.value = ""; field.blur(); win.ZoteroPane.hideCollectionSearch(); }
        await new Promise(res => win.setTimeout(res, 500));
        const ev = () => ({ key: "f", ctrlKey: !Zotero.isMac, metaKey: !!Zotero.isMac, shiftKey: false, altKey: false, prevented: 0, preventDefault() { this.prevented++; }, stopPropagation() {} });
        // Find the wired handler through a probe: it is the capture keydown
        // that reacts to accel+F while the collections tree has focus.
        tree.focus();
        assert.ok(doc.getElementById("zotero-collections-pane").contains(doc.activeElement), "focus in the collections pane");
        let e = ev();
        const handlers = doc._wvCollSearchKeyHandler ? [doc._wvCollSearchKeyHandler] : [];
        assert.strictEqual(handlers.length, 1, "keydown handler exposed for the guard");
        handlers[0](e);
        await waitFor(() => field.classList.contains("visible"), 3000, "collections search opened");
        assert.strictEqual(e.prevented, 1, "Zotero's find pre-empted");
        await new Promise(res => win.setTimeout(res, 350));
        field.value = ""; field.blur(); win.ZoteroPane.hideCollectionSearch();
        await waitFor(() => !field.classList.contains("visible"), 3000, "closed again");
        // Focus in the items pane: untouched.
        const search = doc.getElementById("zotero-tb-search"); if (search && search.focus) search.focus();
        e = ev(); handlers[0](e);
        await new Promise(res => win.setTimeout(res, 200));
        assert.strictEqual(e.prevented, 0, "elsewhere the key is Zotero's");
        assert.isFalse(field.classList.contains("visible"));
    });

    // An empty box closes on blur (Zotero); a blur because the window lost
    // focus keeps it. The window cannot be deactivated here: hasFocus() is
    // shadowed on the document for one real blur.
    it("the search box survives the window losing focus, and still closes on a blur inside it", async function () {
        const field = doc.getElementById("zotero-collections-search"), sbtn = doc.getElementById("zotero-tb-collections-search");
        const tree = doc.getElementById("collection-tree") || doc.querySelector("#zotero-collections-pane .virtualized-table");
        if (!field || !sbtn || !tree || pane.hasAttribute("collapsed")) this.skip();
        if (field.classList.contains("visible")) { field.value = ""; field.blur(); win.ZoteroPane.hideCollectionSearch(); }
        await wvT.sleep(500);   // past the same-gesture window a previous close may have started
        sbtn.click();
        await waitFor(() => field.classList.contains("visible"), 3000, "opened");
        await wvT.sleep(400);
        Object.defineProperty(doc, "hasFocus", { value: () => false, configurable: true });
        try { field.blur(); await wvT.sleep(200); }
        finally { delete doc.hasFocus; }
        assert.isTrue(field.classList.contains("visible"), "window lost focus: the box stays");
        field.focus(); await wvT.sleep(100);
        tree.focus();
        await waitFor(() => !field.classList.contains("visible"), 3000, "a blur inside the window closes it");
    });

    // Weavero swaps Zotero's blur listener on the box for its own (the test above). Unwired -- a disable, a
    // reload, an update -- the box has ZOTERO's listener again: the one the view that HOLDS the box registered
    // (zotero#6035: that library view's handleCollectionSearchBlur, libraryView.js). ZoteroPane's
    // hideCollectionSearch only forwards to the active view, and as a listener (`this` = the box) it does
    // nothing: after a reload or a disable an empty box no longer closed on blur.
    // FAILS on 1.3.0-dev.118 with Zotero 11 (the unwire added ZoteroPane's forwarder).
    it("unwiring gives the collections search Zotero's own blur listener back", async function () {
        const field = doc.getElementById("zotero-collections-search"), sbtn = doc.getElementById("zotero-tb-collections-search");
        assert.ok(field && sbtn, "fixture: the collections search box and its magnifier");
        if (typeof wv._wvUnwireCollectionsSearchToggle !== "function" || typeof wv._wvWireCollectionsSearchToggle !== "function") wvT.absent("the collections search wiring");
        const blurs = () => Services.els.getListenerInfoFor(field).filter(l => l.type === "blur").map(l => l.listenerObject);
        const view = field.closest("library-view");
        const own = (view && view.handleCollectionSearchBlur) || null;   // Zotero 10 has no library view
        const closed = async () => {
            if (field.classList.contains("visible")) { field.value = ""; field.blur(); win.ZoteroPane.hideCollectionSearch(); }
            await waitFor(() => !field.classList.contains("visible"), 3000, "closed");
            await wvT.sleep(500);   // fixed-wait: past the same-gesture window a close starts (pane.ts)
        };
        const opened = async () => {
            sbtn.click();
            await waitFor(() => field.classList.contains("visible"), 3000, "opened");
            await wvT.sleep(400);   // fixed-wait: Zotero enables and focuses the box 250 ms after it opens
        };
        // A blur inside the window while the WINDOW reads as unfocused: Weavero's stand-in keeps the box,
        // Zotero's own listener closes it (it never looks at the window). The real blur where the runner's
        // window is the active one, and the event itself where it is not.
        const blurUnfocused = async () => {
            Object.defineProperty(doc, "hasFocus", { value: () => false, configurable: true });
            try {
                field.blur();
                field.dispatchEvent(new win.FocusEvent("blur"));
                await wvT.sleep(200);   // fixed-wait: Zotero's close lands within 50 ms of the blur
            }
            finally { delete doc.hasFocus; }
            return field.classList.contains("visible");
        };
        const wiredWas = blurs();
        if (own) assert.notInclude(wiredWas, own, "wired: Zotero's listener is swapped for Weavero's");
        try {
            await closed();
            wv._wvUnwireCollectionsSearchToggle();
            const un = blurs();
            if (own) assert.include(un, own, "unwired: the view's own listener is on the box again (" + un.map(f => String(f).slice(0, 60)).join(" | ") + ")");
            assert.equal(un.filter(f => !wiredWas.includes(f)).length, 1, "unwired: one listener put back");
            assert.equal(wiredWas.filter(f => !un.includes(f)).length, 1, "unwired: Weavero's stand-in taken off");
            await opened();
            assert.isFalse(await blurUnfocused(), "unwired: an empty box closes on blur, as in a Zotero without Weavero");
        }
        finally {
            for (const w of Zotero.getMainWindows()) { try { wv._wvWireCollectionsSearchToggle(w); } catch (e) {} }
        }
        const again = blurs();
        if (own) assert.notInclude(again, own, "wired again: Zotero's listener swapped out once more");
        assert.equal(again.length, wiredWas.length, "wired again: one stand-in, nothing left behind");
        await closed();
        await opened();
        try { assert.isTrue(await blurUnfocused(), "wired again: the stand-in keeps the box while the window has no focus"); }
        finally { await closed(); }
    });

    // Every library tab (zotero#6035; MJT works in several): Zotero 11 gives each library tab after a window's first
    // its own collections toolbar, search box and magnifier, their ids suffixed ("-" + its tab id, libraryView.js
    // init). Until 2026-12-05 the toggle and Ctrl+F were wired on the plain ids alone (pane.ts
    // _wvWireCollectionsSearchToggle): in a further tab a second click on the magnifier only focused the box (Zotero's
    // own handler), the magnifier had no pressed look, and Ctrl+F there opened nothing. FAILS before then. Zotero 10
    // has one collections pane: the tests above. Written UNRUN (the fix agent may not start Zotero): run it with
    // `WV_TEST_ENTRIES=test/collections-pane-toggle.spec.js npm test -- --exit-on-finish`.
    it("a library tab after the window's first: its magnifier toggles its box, Ctrl+F there opens its box (Zotero 11)", async function () {
        this.timeout(60000);
        if (!wvT.nativeWindows() || typeof win.ZoteroPane.newLibraryTab !== "function") return;   // Zotero 10: one collections pane, guarded above
        if (typeof wv._wvViewMarksOf !== "function") wvT.absent("plugin._wvViewMarksOf");
        const T = win.Zotero_Tabs, first = T.selectedID, had = new Set(T._tabs.map(t => t.id));
        let tab = null, view = null;
        const ev = () => ({ key: "f", ctrlKey: !Zotero.isMac, metaKey: !!Zotero.isMac, shiftKey: false, altKey: false, prevented: 0, preventDefault() { this.prevented++; }, stopPropagation() {} });
        try {
            await win.ZoteroPane.newLibraryTab();
            tab = await wvT.waitFor(() => T._tabs.find(t => !had.has(t.id) && String(t.type).startsWith("library")) || null, 10000);
            assert.ok(tab, "a second library tab");
            T.select(tab.id);
            view = await wvT.waitFor(() => { const v = win.ZoteroPane.getLibraryView(tab.id); return v && v.loaded && v.collectionsView ? v : null; }, 15000);
            assert.ok(view, "its view");
            if (typeof view.waitForLibraryTabState === "function") await view.waitForLibraryTabState();
            await wvT.sleep(0);
            const bar2 = view.getElement("zotero-collections-toolbar"), field2 = view.getElement("zotero-collections-search");
            const sbtn2 = view.getElement("zotero-tb-collections-search"), pane2 = view.getElement("zotero-collections-pane");
            assert.ok(bar2 && field2 && sbtn2 && pane2, "fixture: its toolbar, search box, magnifier and pane");
            assert.match(bar2.id + " " + sbtn2.id, /-tab-.* .*-tab-/, "fixture: Zotero suffixed its ids");
            assert.isFalse(pane2.hasAttribute("collapsed"), "fixture: its collections pane open");
            const marks = await wvT.waitFor(() => { const m = wv._wvViewMarksOf(bar2); return m && m._wvCollSearchKeyHandler ? m : null; }, 10000);
            assert.ok(marks, "its own toggle and Ctrl+F are wired");
            assert.notStrictEqual(marks._wvCollSearchKeyHandler, doc._wvCollSearchKeyHandler, "its own Ctrl+F listener, not the first tab's");
            // Zotero's own tab load moves the focus to the new tab's items tree AFTER `loaded` is raised (tabs.js, the
            // `library` load: `await libraryView.load()`, then `libraryView.itemsView.focus()` for the selected tab), and
            // VirtualizedTable.focus() defers it to a later task (setTimeout). Wait for it before the magnifier: landing
            // just after the first click, it took the focus from the empty box, the blur closed it (Zotero's rule, kept
            // by Weavero's stand-in) and the second click opened it again -- "a second click on its magnifier closed its
            // box", headless, 2 runs of 4 after bookmark-hidden-collection + collection-drop-lib (a slower tab load;
            // 2026-12-08, bisect of shard 4's prefix). No Weavero state was left behind. A user cannot click that fast.
            // On Linux only: the race was seen on Linux headless only. On Windows Zotero's post-load focus does not land
            // in the items tree (the window is the active one, and still nothing within 10 s: ptww1-3, 2026-12-08), and
            // the spec was green there without this wait (pt-old1, pt-old2: 20 of 20 each). Where that focus goes on
            // Windows is on the health list.
            // The wait never FAILS: Zotero focuses the new view only when its load ends after the select (tabs.js,
            // refocus.library: "A view that's still loading is focused by the load hook when it finishes"). Run alone,
            // the load ended first and no focus ever came (document.activeElement stayed the window's root, 10 s;
            // relprobe 2026-12-08, red on every tree from dev.131 to 1.3.0, green with the wait removed) -- and with no
            // focus to come there is no race to wait for.
            if (Zotero.isLinux) await wvT.waitFor(() => { const ae = doc.activeElement; return !!(ae && view.contains(ae) && ae.closest('[id^="item-tree-"]')); }, 10000);
            // The magnifier: Zotero opens the box; the pressed look; a second click there closes it and clears it.
            // That late focus can also land after the click, on Windows too (red twice on GitHub's Windows, 2026-12-25,
            // passed at the third try): the box closed, empty, and the second click opened it. Then it is opened again;
            // closed for any other reason, the case fails here and says so.
            for (let n = 1; ; n++) {
                sbtn2.click();
                await waitFor(() => field2.classList.contains("visible"), 3000, "its search box opened");
                await waitFor(() => sbtn2.getAttribute("open") === "true", 3000, "its magnifier pressed while the box is open");
                await wvT.sleep(400);   // fixed-wait: Zotero enables and focuses the box 250 ms after it opens (libraryView.js)
                if (field2.classList.contains("visible")) break;
                const ae = doc.activeElement;
                assert.isTrue(n < 3 && !!(ae && view.contains(ae) && ae.closest('[id^="item-tree-"]')), "its box stays open, unless Zotero's late focus went to the tab's items list (try " + n + ", focus in " + ((ae && (ae.id || ae.localName)) || "nothing") + ")");
                this.test.title += " [Zotero's late focus closed the box, opened again]";
                await wvT.sleep(500);   // fixed-wait: past the same-gesture window that close started (pane.ts, 350 ms)
            }
            field2.value = "abc";
            sbtn2.click();
            await waitFor(() => !field2.classList.contains("visible"), 3000, "a second click on its magnifier closed its box");
            assert.strictEqual(field2.value, "", "and cleared the filter");
            assert.isNull(sbtn2.getAttribute("open"), "pressed look gone");
            await wvT.sleep(500);   // fixed-wait: past the same-gesture window the close started (pane.ts, 350 ms)
            // Ctrl+F with the focus in ITS collections pane opens ITS box; the first tab's listener leaves it alone.
            view.getElement(view.collectionsView.id).focus();
            assert.isTrue(pane2.contains(doc.activeElement), "fixture: the focus in its collections pane");
            const e1 = ev();
            if (doc._wvCollSearchKeyHandler) doc._wvCollSearchKeyHandler(e1);
            assert.strictEqual(e1.prevented, 0, "the first tab's Ctrl+F does not act for another tab's pane");
            const e2 = ev();
            marks._wvCollSearchKeyHandler(e2);
            assert.strictEqual(e2.prevented, 1, "its own Ctrl+F is Weavero's");
            await waitFor(() => field2.classList.contains("visible") && sbtn2.getAttribute("open") === "true", 3000, "its box opens, its magnifier pressed");
            assert.isFalse(doc.getElementById("zotero-collections-search").classList.contains("visible"), "the first tab's box stays closed");
            // A view registered but NOT LOADED is left alone: Zotero puts its blur listener on the box during the
            // load (initCollectionTreeSearch, before `loaded`), so a swap made earlier took nothing off and the box
            // ended up with both listeners (review of aa2e2524, 2026-12-05). Its load wires it (the table's perView
            // run). FAILS before then: the wiring ran for the unloaded view.
            field2.value = "";
            view.hideCollectionSearch();
            await waitFor(() => !field2.classList.contains("visible"), 3000, "its box closed again");
            const blurs = () => [...Services.els.getListenerInfoFor(field2)].filter(l => l.type === "blur").map(l => l.listenerObject);
            const zBlur = view.handleCollectionSearchBlur;
            assert.isFunction(zBlur, "fixture: Zotero's own blur listener (libraryView.js)");
            marks._wvCollSearchUnwire();
            assert.isNotOk(wv._wvViewMarksOf(bar2) && wv._wvViewMarksOf(bar2)._wvCollSearchWired, "fixture: its search toggle unwired");
            assert.include(blurs(), zBlur, "fixture: Zotero's blur listener back on its box");
            const nBlurs = blurs().length;
            view.loaded = false;
            try { wv._wvWireCollectionsSearchToggle(win); }
            finally { view.loaded = true; }
            assert.isNotOk(wv._wvViewMarksOf(bar2) && wv._wvViewMarksOf(bar2)._wvCollSearchWired, "not wired while its view is not loaded");
            assert.include(blurs(), zBlur, "its box keeps Zotero's blur listener");
            assert.lengthOf(blurs(), nBlurs, "and gets no other");
            wv._wvWireCollectionsSearchToggle(win);
            const m2 = wv._wvViewMarksOf(bar2);
            assert.isTrue(!!(m2 && m2._wvCollSearchWired), "wired once loaded");
            assert.notInclude(blurs(), zBlur, "Zotero's blur listener taken off");
            assert.lengthOf(blurs(), nBlurs, "swapped for Weavero's stand-in: never both");
        }
        finally {
            try { if (view) { const f = view.getElement("zotero-collections-search"); if (f && f.classList.contains("visible")) { f.value = ""; view.hideCollectionSearch(); } } } catch (e) {}
            try { T.select(first); } catch (e) {}
            if (tab) {
                try { T.close(tab.id); } catch (e) {}
                // Zotero unregisters the closed tab's view at once and drops its deck child on a timeout (tabs.js close).
                await wvT.waitFor(() => !win.ZoteroPane.getLibraryView(tab.id) && !doc.getElementById(tab.id), 8000);
            }
        }
    });

    // Red before the fix (2026-12-22, zzz-disable-leftovers): the listener was the toggle's, so a toggle that went
    // another way left it on Zotero's New Item, after a disable too.
    it("one key listener of Weavero's on New Item, whatever became of the toggle before; none once it is off", () => {
        const els = Components.classes["@mozilla.org/eventlistenerservice;1"].getService(Components.interfaces.nsIEventListenerService);
        const add = doc.getElementById("zotero-tb-add");
        const n = () => els.getListenerInfoFor(add).filter((l) => l.type === "keydown" && String(l.listenerObject).includes("parked()")).length;
        wv._wvApplyCollectionsPaneToggle(win);
        assert.strictEqual(n(), 1);
        btn().remove();
        wv._wvApplyCollectionsPaneToggle(win);
        assert.strictEqual(n(), 1, "a new toggle: the old one's listener went");
        try {
            btn().remove();
            wv._wvCollPaneToggleOff(win);
            assert.strictEqual(n(), 0, "off");
        }
        finally { wv._wvApplyCollectionsPaneToggle(win); }
    });

    it("re-applying never duplicates the button", () => {
        wv._wvApplyCollectionsPaneToggle(win);
        wv._wvApplyCollectionsPaneToggle(win);
        assert.strictEqual(doc.querySelectorAll("#" + ID).length, 1);
    });
});
