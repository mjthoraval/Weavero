/* global describe, it, before, after, assert, Zotero, Services, wvT */

// Hide / Show the Bookmarks Toolbar (MJT 2026-12-07, before 14:31: "It should also be possible to hide the bookmarks
// toolbar. Then go back to the older design without row 1"; window answer "Menu + Settings (Recommended)"; plan
// work/left-pane-toolbar-D-plan-2026-12-07.md §12, citetab.10):
// - "Hide Bookmarks Toolbar" on row 1's right-click menu; "Show Bookmarks Toolbar" in the ▾ dropdown; the same
//   checkbox in Weavero's Settings; ONE setting for every window (weavero.bmToolbar.shown);
// - hidden = the 1.2.5 look: the layout shown is "As in v1.2.5" (v125: no row 1, the Bookmarks ▾ button back in
//   Zotero's collections toolbar); the pins stay in the store, in the ▾ dropdown's Bookmarks Toolbar folder;
// - only the layout "Button and Section" (layout D) has the toolbar: a layout chosen in Settings is left alone, and
//   "Show Bookmarks Toolbar" appears only where hiding the toolbar is what took row 1 away.
// FAILS before citetab.10 (no such entry, no such pref).

describe("Weavero — the left pane's row 1 (layout D): Hide / Show Bookmarks Toolbar", function () {
    this.timeout(120000);
    const LAYOUT = "weavero.bookmarksLayout";
    const FT_PREF = "weavero.leftTabFeeds";
    const SHOWN = "weavero.bmToolbar.shown";
    const B = Services.prefs.getBranch("extensions.zotero.");
    let wv, win, doc, lib, layoutHad, ftHad, shownHad;

    const prefRead = (name) => B.prefHasUserValue(name) ? Zotero.Prefs.get(name) : undefined;
    const prefPut = (name, v) => { try { if (v === undefined) Zotero.Prefs.clear(name); else Zotero.Prefs.set(name, v); } catch (e) {} };
    const colPane = () => lib.wvViewEl(doc, "zotero-collections-pane");
    const lbar = () => colPane().querySelector(":scope > .wv-lt-bar");
    const ztb = () => lib.wvViewEl(doc, "zotero-collections-toolbar");
    const R = (el) => el.getBoundingClientRect();
    const shown = (el) => !!el && win.getComputedStyle(el).display !== "none" && R(el).width > 0;
    const row1Shown = () => { const b = lbar(); return !!b && shown(b); };
    const tbButton = () => { const t = ztb(); return t ? t.querySelector(":scope > :is(.wv-bm-tb-button, [id^='wv-bookmarks-toolbar-button'])") : null; };
    const layoutShown = () => colPane().getAttribute("data-wv-bm-layout");
    // v125 puts no layout on the column (bookmarks-layouts.spec.js "v125: no layout on the column").
    const isV125 = () => !colPane().hasAttribute("data-wv-bm-layout") && wv._wvBmLayout().id === "v125";
    const settle = async (pred, what, ms = 8000) => {
        const ok = await wvT.waitFor(() => { try { return pred() || null; } catch (e) { return null; } }, ms, 50);
        assert.ok(ok, what);
    };
    const command = (mi) => {
        const ev = doc.createEvent("XULCommandEvent");
        ev.initCommandEvent("command", true, true, win, 0, false, false, false, false, 0, null, 0);
        mi.dispatchEvent(ev);
    };
    const pinIDs = () => { const f = wv._wvTbPinFolder(false); return f ? f.children.map(c => c.id).join() : ""; };
    const openRow1Menu = async () => {
        await wv._wvLtMenuOpen(win, lbar(), { screenX: 0, screenY: 0, preventDefault() {}, stopPropagation() {} });
        let menu = null;
        await settle(() => (menu = doc.getElementById("wv-lt-menu")) && menu.state === "open" && menu, "row 1's menu open");
        return menu;
    };
    const closeMenus = () => { try { const m = doc.getElementById("wv-lt-menu"); if (m && m.state !== "closed") m.hidePopup(); } catch (e) {} };

    before(async function () {
        this.timeout(60000);
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvTbPinFolder", "_wvTbPinSeed", "_wvLtMenuOpen", "_openBookmarksPopup", "_bmHidePopup", "_wvBmLayout", "_wvPref"]) wvT.method(m);
        win = Zotero.getMainWindow();
        doc = win.document;
        lib = wvT.lib();
        layoutHad = prefRead(LAYOUT); ftHad = prefRead(FT_PREF); shownHad = prefRead(SHOWN);
        prefPut(SHOWN, undefined);
        Zotero.Prefs.set(LAYOUT, "button");
        Zotero.Prefs.set(FT_PREF, false);
        await settle(() => layoutShown() === "button" && row1Shown(), "fixture: layout D, row 1 shown");
        await wv._wvTbPinSeed();
    });

    after(async function () {
        this.timeout(30000);
        if (!wv || !win) return;
        closeMenus();
        try { wv._bmHidePopup(win); } catch (e) {}
        prefPut(SHOWN, shownHad); prefPut(LAYOUT, layoutHad); prefPut(FT_PREF, ftHad);
    });

    it("shown by default: the setting is on, in its row of the prefs table, gated as the layout's Settings block", () => {
        assert.isTrue(wv._wvPref("bmToolbar.shown"), "on while unset");
        const row = wv._wvPrefsTable()["bmToolbar.shown"];
        assert.ok(row, "a row of the prefs table");
        assert.isTrue(row.def, "default on");
    });

    // citetab.13 (MJT 2026-12-07 ~17:4x-17:5x on citetab.11, toolbar hidden, the empty part of the row: "I would
    // expect a context menu here for the Bookmarks Toolbar option, and other options if relevant."; window answer
    // "Row 1's menu (Recommended)"): row 1's "Hide Bookmarks Toolbar" became a check entry, "Bookmarks Toolbar",
    // checked on row 1, unchecked on the row left when it is hidden (Firefox's View > Toolbars style).
    it("row 1's menu: the Bookmarks Toolbar check entry, checked; unchecking takes row 1 away in favour of the v1.2.5 look; the pins stay", async () => {
        const pinsBefore = pinIDs();
        assert.isOk(pinsBefore, "fixture: the toolbar folder holds the defaults");
        const menu = await openRow1Menu();
        let mi;
        try {
            mi = menu.querySelector("#wv-lt-mi-bm-toolbar");
            assert.ok(mi, "Bookmarks Toolbar on row 1's menu");
            assert.equal(mi.getAttribute("label"), lib.wvStr("weavero-lt-menu-bookmarks-toolbar"), "its words");
            assert.equal(mi.getAttribute("type"), "checkbox", "a check entry");
            assert.isTrue(lib.wvBoolAttrOn(mi, "checked"), "checked while row 1 is shown");
            assert.isNull(menu.querySelector("#wv-lt-mi-bm-toolbar-hide"), "no separate Hide entry any more");
            command(mi);
        }
        finally { closeMenus(); }
        await settle(() => Zotero.Prefs.get(SHOWN) === false, "the one setting written");
        await settle(() => isV125(), "the layout shown is v1.2.5's (" + layoutShown() + ")");
        assert.equal(wv._wvBmLayout().id, "v125", "the layout reader agrees");
        assert.equal(Zotero.Prefs.get(LAYOUT), "button", "the layout chosen in Settings is left alone");
        await settle(() => !row1Shown(), "no row 1");
        await settle(() => shown(tbButton()), "the Bookmarks ▾ button back in Zotero's collections toolbar");
        assert.equal(pinIDs(), pinsBefore, "the pins kept in the store, in order");
    });

    it("toolbar hidden: a right-click on the row's empty part opens row 1's menu, Bookmarks Toolbar unchecked; Zotero's own buttons keep theirs; choosing it brings row 1 back", async () => {
        await settle(() => isV125() && shown(tbButton()), "fixture: the toolbar hidden");
        const bar = ztb();
        const ctx = (el) => el.dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, screenX: 10, screenY: 10 }));
        // On one of Zotero's buttons: not ours (Zotero has no menu on that toolbar, libraryView.js; its buttons
        // keep their own behaviour).
        const zbtn = bar.querySelector(":scope > :is(#zotero-tb-collection-add, .zotero-tb-collection-add)");
        assert.ok(zbtn, "fixture: Zotero's New Collection");
        ctx(zbtn);
        await wvT.sleep(300); // fixed-wait: proving a menu does NOT open -- nothing to wait for
        const m0 = doc.getElementById("wv-lt-menu");
        assert.isFalse(!!m0 && m0.state === "open", "no row menu on Zotero's New Collection");
        ctx(bar);
        let menu = null;
        await settle(() => (menu = doc.getElementById("wv-lt-menu")) && menu.state === "open" && menu, "the row menu opens on the empty part");
        let mi;
        try {
            assert.ok(menu.querySelector("#wv-lt-mi-jump-all"), "Show All Sections");
            const rs = menu.querySelector("#wv-lt-mi-bm-restore-defaults");
            assert.ok(rs, "Restore Default Bookmarks");
            assert.isTrue(lib.wvBoolAttrOn(rs, "disabled"), "greyed out: nothing to restore");
            mi = menu.querySelector("#wv-lt-mi-bm-toolbar");
            assert.ok(mi, "Bookmarks Toolbar");
            assert.equal(mi.getAttribute("type"), "checkbox", "a check entry");
            assert.isFalse(lib.wvBoolAttrOn(mi, "checked"), "unchecked while the toolbar is hidden");
            for (const id of ["#wv-lt-mi-left", "#wv-lt-mi-right", "#wv-lt-mi-reset"]) {
                const t = menu.querySelector(id);
                if (t) assert.isTrue(lib.wvBoolAttrOn(t, "hidden"), id + ": no tab entry (no tab clicked)");
            }
            command(mi);
        }
        finally { closeMenus(); }
        await settle(() => Zotero.Prefs.get(SHOWN) === true, "the setting back on");
        await settle(() => layoutShown() === "button" && row1Shown(), "row 1 back (" + layoutShown() + ")");
    });

    // citetab.13 (MJT 2026-12-07 ~17:4x on citetab.11: "When hiding the bookmarks toolbar, it is fine to move the
    // bookmarks button to the left, but the funnel and search icons should be consistent with the new design in row
    // 1"): the magnifier and the funnel ▾ stay as in layout D's row 2 -- the funnel shown, right of the magnifier, at
    // the row's end, the same boxes and icons; the open field in the same one row.
    const sfGeom = (w) => {
        const d = w.document;
        const bar = lib.wvViewEl(d, "zotero-collections-toolbar");
        const mag = bar.querySelector("[id^='zotero-tb-collections-search']");
        const fun = bar.querySelector(":scope > .wv-cf-tb-button");
        const field = bar.querySelector("[id^='zotero-collections-search']");
        const vis = (el) => !!el && w.getComputedStyle(el).display !== "none" && el.getBoundingClientRect().width > 0;
        const Rw = (el) => el.getBoundingClientRect();
        const cs = w.getComputedStyle(bar);
        const end = Rw(bar).right - parseFloat(cs.paddingRight || "0");
        const icon = (el) => { const i = el && el.querySelector(".toolbarbutton-icon"); return i ? w.getComputedStyle(i).listStyleImage : null; };
        const open = !!field && field.classList.contains("visible");
        return {
            open, barH: Math.round(Rw(bar).height),
            funShown: vis(fun), magShown: open ? null : vis(mag),
            funAfter: !vis(fun) ? null : open ? Rw(fun).left >= Rw(field).right - 0.5 : Rw(fun).left >= Rw(mag).right - 0.5,
            funAtEnd: vis(fun) ? Math.abs(end - Rw(fun).right) <= 0.5 : null,
            sameLine: !vis(fun) ? null : Math.abs((Rw(fun).top + Rw(fun).bottom) / 2 - (Rw(open ? field : mag).top + Rw(open ? field : mag).bottom) / 2) <= 6,
            funBox: vis(fun) ? [Math.round(Rw(fun).width), Math.round(Rw(fun).height)] : null,
            magBox: !open && vis(mag) ? [Math.round(Rw(mag).width), Math.round(Rw(mag).height)] : null,
            funIcon: icon(fun), magIcon: open ? null : icon(mag),
        };
    };
    const sfSearch = async (w, open) => {
        const d = w.document;
        const field = lib.wvViewEl(d, "zotero-collections-search");
        if (open && !field.classList.contains("visible")) lib.wvViewEl(d, "zotero-tb-collections-search").click();
        // Closed through Zotero's own path: its magnifier click left the magnifier at an inline `display: none` that
        // only hideCollectionSearch() takes back (libraryView.js). A blur does it too, but the runner's window is never
        // focused, and the class removed by hand left the magnifier hidden (ct13g4/g5, 2026-12-07).
        if (!open && field.classList.contains("visible")) {
            const lv = w.ZoteroPane && w.ZoteroPane.libraryView;
            if (lv && typeof lv.hideCollectionSearch === "function") lv.hideCollectionSearch();
            else if (w.ZoteroPane && typeof w.ZoteroPane.hideCollectionSearch === "function") w.ZoteroPane.hideCollectionSearch();
            else {
                try { field.blur(); } catch (e) {}
                field.classList.remove("visible");
                lib.wvViewEl(d, "zotero-tb-collections-search").style.display = "";
            }
        }
        await settle(() => field.classList.contains("visible") === open, "search " + (open ? "open" : "closed"));
        if (!open) {
            const mag = lib.wvViewEl(d, "zotero-tb-collections-search");
            await settle(() => !mag.style.display, "the magnifier given back by Zotero");
            // A magnifier click within 350 ms of a close belongs to the gesture that closed the field and is swallowed
            // (pane.ts _wvWireCollectionsSearchToggle); the next open waits past it (ct13g6, 2026-12-07).
            await wvT.sleep(400); // fixed-wait: past pane.ts's 350-ms close-gesture window (above)
        }
        await wvT.sleep(150); // fixed-wait: the row lays out after the field toggles (no event to wait on)
    };
    // At a 300-px pane: at the runner's 200 px the hidden row (the pane toggle, New Collection, Bookmarks ▾, Researchers,
    // the magnifier) leaves the funnel its 20-px floor, the narrowest pane's (coll-funnel.ts CF_CSS; design skill 3.2),
    // where D's row 2 gives it its 28 px.
    const sfCompare = async (w, label) => {
        const cp = () => lib.wvViewEl(w.document, "zotero-collections-pane");
        const widthWas = cp().style.width;
        cp().style.width = "300px";
        // A new main window opens small: the items pane's floor then holds the column under 300 px.
        const before = Math.round(w.outerWidth);
        // The size the window had, put back after: the run's first main window is every later
        // spec's too, and left at 1416 x 700 (from 1016 x 608) it moved refs.spec.js's zoomed
        // marks off their entries ("B2: the marks follow a zoom", red after this spec only;
        // probed 2026-12-08, runs ct9union / mtrial2 / ordrefs).
        const sizeWas = { w: w.outerWidth, h: w.outerHeight };
        let resized = false, itemPaneFolded = false, minHeld = false;
        const zp = w.ZoteroPane;
        const minWas = cp().style.minWidth;
        try {
            if (cp().getBoundingClientRect().width < 299) {
                const avail = (w.screen && w.screen.availWidth) || 1600;
                resized = true;
                w.resizeTo(Math.min(Math.max(w.outerWidth + 400, 1400), avail), Math.max(w.outerHeight, 700));
                await wvT.waitFor(() => cp().getBoundingClientRect().width >= 299 || null, 5000, 50);
            }
            // A screen narrower than that caps the window (CI's xvfb, 1280 px: window 1000 -> 1280, collections pane
            // 242 px, every job on 2026-12-08): the item pane's room goes to the collections pane, through Zotero's
            // own View > Item Pane toggle (zoteroPane.js toggleItemPane: the pane's 320-px floor leaves the layout
            // constraints), given back below. The comparison is of the collections pane's own rows.
            if (cp().getBoundingClientRect().width < 299 && zp && zp.itemPane && !zp.itemPane.collapsed
                && typeof zp.toggleItemPane === "function") {
                zp.toggleItemPane();
                itemPaneFolded = true;
                await wvT.waitFor(() => cp().getBoundingClientRect().width >= 299 || null, 5000, 50);
            }
            // A 1024-px screen (the Windows and macOS runners, 2026-12-08: window 1016 -> 1024, item pane folded to its
            // 37-px side navigation, items pane 732) still leaves the collections pane 239 px: the row shrinks it with
            // the items pane. Its own min-width holds it at 300 for the comparison, given back below.
            if (cp().getBoundingClientRect().width < 299) {
                cp().style.minWidth = "300px";
                minHeld = true;
                await wvT.waitFor(() => cp().getBoundingClientRect().width >= 299 || null, 5000, 50);
            }
            const ip = lib.wvViewEl(w.document, "zotero-items-pane");
            const dp = w.document.getElementById("zotero-item-pane");
            assert.isAtLeast(cp().getBoundingClientRect().width, 299, label + ": fixture: a 300-px collections pane (window " + before
                + " -> " + Math.round(w.outerWidth) + " px, screen " + ((w.screen && w.screen.availWidth) || "?")
                + ", items pane " + (ip ? Math.round(ip.getBoundingClientRect().width) : "?")
                + ", item pane " + (dp ? Math.round(dp.getBoundingClientRect().width) : "?") + (itemPaneFolded ? " folded" : "") + (minHeld ? ", min-width held" : "") + ")");
            await sfCompareAt(w, label, cp);
        }
        finally {
            try { cp().style.width = widthWas; } catch (e) {}
            if (minHeld) { try { cp().style.minWidth = minWas; } catch (e) {} }
            if (itemPaneFolded && !w.closed) {
                try { if (zp.itemPane.collapsed) zp.toggleItemPane(); } catch (e) {}
                await wvT.waitFor(() => !zp.itemPane.collapsed || null, 5000, 50);
            }
            if (resized && !w.closed) {
                w.resizeTo(sizeWas.w, sizeWas.h);
                await wvT.waitFor(() => (w.outerWidth === sizeWas.w && w.outerHeight === sizeWas.h) || null, 5000, 50);
            }
        }
        if (resized && !w.closed) {
            assert.deepEqual({ w: w.outerWidth, h: w.outerHeight }, sizeWas, label + ": fixture: the window back to its size");
        }
        if (itemPaneFolded && !w.closed) {
            assert.isNotOk(zp.itemPane.collapsed, label + ": fixture: the item pane open again");
        }
    };
    const sfCompareAt = async (w, label, cp) => {
        Zotero.Prefs.set(SHOWN, true);
        await settle(() => !!cp().querySelector(":scope > .wv-lt-bar"), label + ": fixture: row 1 shown");
        await sfSearch(w, false);
        const shownClosed = sfGeom(w);
        assert.isTrue(shownClosed.funShown, label + ": fixture: D's row 2 shows the funnel (" + JSON.stringify(shownClosed) + ")");
        await sfSearch(w, true);
        const shownOpen = sfGeom(w);
        await sfSearch(w, false);
        Zotero.Prefs.set(SHOWN, false);
        await settle(() => !cp().querySelector(":scope > .wv-lt-bar"), label + ": fixture: row 1 hidden");
        // The layout switch re-lays the row out with no event to wait on: the geometry is read once it settles (3 s at
        // most), then compared -- a row that never matches still fails below.
        await wvT.waitFor(() => JSON.stringify(sfGeom(w)) === JSON.stringify(shownClosed) || null, 3000, 50);
        const hiddenClosed = sfGeom(w);
        assert.deepEqual(hiddenClosed, shownClosed, label + ": search closed, the magnifier and the funnel as in D's row 2");
        await sfSearch(w, true);
        await wvT.waitFor(() => JSON.stringify(sfGeom(w)) === JSON.stringify(shownOpen) || null, 3000, 50);
        const hiddenOpen = sfGeom(w);
        await sfSearch(w, false);
        assert.deepEqual(hiddenOpen, shownOpen, label + ": search open, the field, the funnel and the row as in D's row 2");
        Zotero.Prefs.set(SHOWN, true);
        await settle(() => !!cp().querySelector(":scope > .wv-lt-bar"), label + ": row 1 back");
    };

    it("toolbar hidden: the magnifier and the funnel ▾ as in D's row 2 (shown, order, place, boxes, icons), search closed and open", async () => {
        await sfCompare(win, "first window");
    });

    it("a second main window: the same search and funnel when hidden, and the same row menu on its empty part", async function () {
        this.timeout(180000);
        const w2 = await wvT.openMainWindow();
        assert.ok(w2, "fixture: a second main window");
        try {
            w2.focus();
            await settle(() => !!lib.wvViewEl(w2.document, "zotero-collections-toolbar"), "fixture: its collections toolbar");
            await sfCompare(w2, "second window");
            Zotero.Prefs.set(SHOWN, false);
            await settle(() => !lib.wvViewEl(w2.document, "zotero-collections-pane").querySelector(":scope > .wv-lt-bar"), "hidden in the second window too");
            const bar2 = lib.wvViewEl(w2.document, "zotero-collections-toolbar");
            bar2.dispatchEvent(new w2.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, screenX: 10, screenY: 10 }));
            let m2 = null;
            await settle(() => (m2 = w2.document.getElementById("wv-lt-menu")) && m2.state === "open" && m2, "the row menu in the second window");
            const mi2 = m2.querySelector("#wv-lt-mi-bm-toolbar");
            assert.ok(mi2 && !lib.wvBoolAttrOn(mi2, "checked"), "Bookmarks Toolbar unchecked there");
            m2.hidePopup();
        }
        finally {
            Zotero.Prefs.set(SHOWN, true);
            try { w2.close(); } catch (e) {}
            await wvT.waitFor(() => w2.closed, 10000);
            win.focus();
        }
        await settle(() => layoutShown() === "button" && row1Shown(), "fixture: row 1 back in the first window");
    });

    // MJT 2026-12-10 17:36, "You are duplicating the menu options": the ▾ dropdown carries the bookmarks only;
    // "Bookmarks Toolbar" is in one menu, row 1's, which the Bookmarks button's right-click opens here too, as on
    // row 1 (bm-layouts.ts bmTbHiddenContext; test/bm-button.spec.js: checked with row 1 shown).
    it("the ▾ dropdown has no Bookmarks Toolbar entry, the Bookmarks Toolbar folder in its list; the button's right-click opens row 1's menu, Bookmarks Toolbar unchecked; its command brings row 1 back with its pins", async () => {
        Zotero.Prefs.set(SHOWN, false);
        await settle(() => isV125() && shown(tbButton()), "fixture: the toolbar hidden");
        wv._openBookmarksPopup(tbButton());
        try {
            const inner = doc.getElementById("wv-bookmarks-inner");
            assert.ok(inner, "the dropdown");
            await settle(() => inner.querySelector(".wv-bm-scroll"), "the dropdown drawn");
            assert.isNull(inner.querySelector("#wv-bm-popup-bm-toolbar"), "no Bookmarks Toolbar entry in the dropdown");
            assert.include(inner.textContent, lib.wvStr("weavero-bm-toolbar-folder"), "the Bookmarks Toolbar folder in the list");
        }
        finally { try { wv._bmHidePopup(win); } catch (e) {} }
        tbButton().dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, screenX: 10, screenY: 10 }));
        let m = null;
        await settle(() => (m = doc.getElementById("wv-lt-menu")) && m.state === "open" && m, "row 1's menu from the button's right-click");
        try {
            const mi = m.querySelector("#wv-lt-mi-bm-toolbar");
            assert.ok(mi && !lib.wvBoolAttrOn(mi, "checked"), "Bookmarks Toolbar, unchecked");
            mi.doCommand();
        }
        finally { try { if (m.state === "open") m.hidePopup(); } catch (e) {} }
        await settle(() => Zotero.Prefs.get(SHOWN) === true, "the setting back on");
        await settle(() => layoutShown() === "button" && row1Shown(), "row 1 back (" + layoutShown() + ")");
        await settle(() => lbar().querySelectorAll(".wv-lt-pins > .wv-lt-pin").length >= 1, "its pins drawn again");
    });

    it("only layout D has the toolbar: with \"As in v1.2.5\" chosen in Settings, no Bookmarks Toolbar entry, the setting untouched", async () => {
        Zotero.Prefs.set(LAYOUT, "v125");
        try {
            await settle(() => isV125() && shown(tbButton()), "fixture: v1.2.5 chosen");
            wv._openBookmarksPopup(tbButton());
            try {
                const inner = doc.getElementById("wv-bookmarks-inner");
                await settle(() => inner && inner.querySelector(".wv-bm-scroll"), "the dropdown drawn");
                assert.isNull(inner.querySelector("#wv-bm-popup-bm-toolbar"), "no Bookmarks Toolbar entry: hiding it is not what took row 1 away");
            }
            finally { try { wv._bmHidePopup(win); } catch (e) {} }
            assert.isTrue(wv._wvPref("bmToolbar.shown"), "the setting untouched");
        }
        finally { Zotero.Prefs.set(LAYOUT, "button"); }
        await settle(() => layoutShown() === "button" && row1Shown(), "fixture: layout D back");
    });

    it("Settings: the same setting as a checkbox, in its own block, gated as the layout's block", async () => {
        const rootURI = await wvT.rootURI();
        const html = await (await fetch(rootURI + "prefs.html")).text();
        const m = html.match(/<vbox class="wv-block"([^>]*)>\s*<checkbox data-l10n-id="weavero-pref-bm-toolbar-shown"[^>]*preference="extensions\.zotero\.weavero\.bmToolbar\.shown"/);
        assert.ok(m, "a checkbox bound to weavero.bmToolbar.shown, first in its own block");
        // The layout's own block (its menulist), read from the same page: the G5 Settings
        // (2026-12-09) moved both under Library > Bookmarks, gated by the layouts' switch.
        const lay = html.match(/<vbox class="wv-block"([^>]*)>\s*<html:p class="wv-desc" data-l10n-id="weavero-pref-bm-layout"\/>/);
        assert.ok(lay, "the layout's block");
        const attr = (s, a) => { const r = new RegExp(a + '="([^"]*)"').exec(s); return r ? r[1].split(/\s+/).sort().join(" ") : ""; };
        assert.equal(attr(m[1], "data-gated-by"), attr(lay[1], "data-gated-by"), "gated as the layout's block");
        assert.include(attr(m[1], "data-gated-by"), "bookmarksLayouts", "under the layouts' own switch");
        assert.equal(attr(m[1], "data-wv-in"), attr(lay[1], "data-wv-in"), "in the layout's part of Settings");
    });

    it("one setting for every window: turned off from Settings, row 1 goes; on again, it comes back", async () => {
        Zotero.Prefs.set(SHOWN, false);
        await settle(() => isV125() && !row1Shown(), "off: no row 1");
        Zotero.Prefs.set(SHOWN, true);
        await settle(() => layoutShown() === "button" && row1Shown(), "on: row 1 back");
        // Each open main window follows: the pref is read by the layout reader, never per window.
        for (const w of Zotero.getMainWindows()) {
            const cp = lib.wvViewEl(w.document, "zotero-collections-pane");
            if (cp) assert.equal(cp.getAttribute("data-wv-bm-layout"), "button", "every window back to layout D");
        }
    });
});
