/* global describe, it, before, after, assert, Zotero, Services */

// The bookmarks layout "Button and Section" (bm-layout-button.ts, bm-section.ts; plan
// work/bookmarks-button-section-plan-2026-12-07.md, approved by MJT 2026-12-07, DEC-21):
// - row 1: [toggle] ... [Bookmarks ▾] at its end, the strip only with two views or more (Q5);
// - the button opens today's dropdown with entries of its own on top: Bookmark "{name}" and the
//   section's locks;
// - the section: hidden on a new profile; shown under the tree (Q2), moved to the top from its
//   head's menu, folded, hidden again; per window, the last choice for a new window;
// - since 1.3.0-citetab.14 the section is a LOCK, as the item pane's locked sections (MJT on
//   citetab.11, "The bookmarks section should be done in a similar way as the locked section in the
//   item pane, with similar icons, both top and bottom"; window "Full lock model (Recommended)",
//   DEC-21 amended 2026-12-07 21:3x): the padlock before the twisty in its head (a click hides it),
//   the divider band, the one padlock at the Bookmarks ▾ button's top or bottom end, and Lock at
//   Top / Lock at Bottom / Unlock in every menu (row 1's, the ▾ dropdown, the head's) where "Bookmarks
//   Section" and "Show / Hide Bookmarks Section" were; no entry of the dropdown draws an empty image
//   box (the empty square MJT saw before "Show Bookmarks Section");
// - the one-time migration of the older layouts' settings.
//
// The runner's bookmarks.json holds this spec's entries while it runs (put back after); the
// collection it makes is erased at the end.

describe("Weavero — bookmarks layout \"Button and Section\"", function () {
    this.timeout(90000);
    let wv, win, doc, lib, cv, L, A;
    let savedTree = null, stateFound = null;
    const P = "WVBMB ";
    const LAYOUT = "weavero.bookmarksLayout";
    const FEEDS = "weavero.leftTabFeeds";
    const LAST = "weavero.bmSection.last";
    const LASTH = "weavero.bmSection.lastH";
    const had = {};
    const userVal = (k) => Services.prefs.getBranch("extensions.zotero.").prefHasUserValue(k) ? Zotero.Prefs.get(k) : undefined;
    const putBack = (k) => { try { if (had[k] === undefined) Zotero.Prefs.clear(k); else Zotero.Prefs.set(k, had[k]); } catch (e) {} };

    const colPane = () => lib.wvViewEl(doc, "zotero-collections-pane");
    const row1 = () => { const c = colPane(); return c ? c.querySelector(":scope > .wv-lt-bar") : null; };
    const bmBtn = () => { const r = row1(); return r ? r.querySelector(":scope > .wv-bm-tb-button") : null; };
    const host = () => { const c = colPane(); return c ? c.querySelector(".wv-bmpane") : null; };
    const head = () => { const h = host(); return h ? h.querySelector(":scope > .wv-ltk-head") : null; };
    const shown = (el) => !!el && win.getComputedStyle(el).display !== "none" && el.getBoundingClientRect().height > 0;
    const settle = async (pred, what, ms = 8000) => {
        const ok = await wvT.waitFor(() => { try { return pred() || null; } catch (e) { return null; } }, ms, 50);
        assert.ok(ok, what);
    };
    const click = (el) => el.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
    const command = (mi) => {
        const ev = doc.createEvent("XULCommandEvent");
        ev.initCommandEvent("command", true, true, win, 0, false, false, false, false, 0, null, 0);
        mi.dispatchEvent(ev);
    };
    const badgeOf = () => { const b = bmBtn(); return b ? b.querySelector(":scope > .wv-ltk-badge") : null; };
    /** The padlock on the ▾ button: inside its box, 12 px, at its top or bottom end. */
    const badgeAt = (where) => {
        const b = bmBtn(), g = badgeOf();
        assert.ok(g, "the padlock on the button");
        assert.equal(b.getAttribute("data-wv-ltk"), where, "the button marked " + where);
        const br = b.getBoundingClientRect(), gr = g.getBoundingClientRect();
        assert.approximately(gr.width, 12, 0.5, "12 px");
        assert.isAtLeast(gr.left, br.left - 0.5, "inside the box (start)");
        assert.isAtMost(gr.right, br.right + 0.5, "inside the box (end)");
        assert.isAtLeast(gr.top, br.top - 0.5, "inside the box (top)");
        assert.isAtMost(gr.bottom, br.bottom + 0.5, "inside the box (bottom)");
        const mid = br.top + br.height / 2;
        if (where === "top") assert.isBelow(gr.bottom, mid + 0.5, "at its top end");
        else assert.isAbove(gr.top, mid - 0.5, "at its bottom end");
        return g;
    };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        lib = wvT.lib();
        for (const m of ["_wvBmSecState", "_wvBmSecSet", "_wvBmSecToggle", "_wvBmSecMove", "_wvBmSecMigrate", "_wvBmSecLock", "_wvBmLayout",
            "_openBookmarksPopup", "_bmHidePopup", "_wvBmpCapture", "_wvBmpRestore", "_bmInit", "_bmPersistSilent", "_wvLtkHeadMenu"]) wvT.method(m);
        for (const k of [LAYOUT, FEEDS, LAST, LASTH]) had[k] = userVal(k);
        win = Zotero.getMainWindow();
        doc = win.document;
        cv = win.ZoteroPane.collectionsView;
        L = Zotero.Libraries.userLibraryID;
        Zotero.Prefs.clear(LAYOUT);
        Zotero.Prefs.set(FEEDS, false);
        Zotero.Prefs.clear(LAST);
        Zotero.Prefs.clear(LASTH);
        assert.equal(wv._wvBmLayout().id, "button", "the default layout is \"Button and Section\"");
        A = new Zotero.Collection({ libraryID: L, name: P + "Alpha" });
        await A.saveTx();
        await wv._bmInit();
        savedTree = JSON.parse(JSON.stringify(wv._bmDoc.bookmarks));
        wv._bmDoc.bookmarks.splice(0, wv._bmDoc.bookmarks.length);
        await wv._bmPersistSilent();
        stateFound = wv._wvBmpCapture(win) || null;
        wv._wvBmpRestore(win, null);
        await cv.selectLibrary(L);
    });

    after(async function () {
        try { wv._bmHidePopup(win); } catch (e) {}
        try { wv._wvBmpRestore(win, stateFound); } catch (e) {}
        for (const k of [LAYOUT, FEEDS, LAST, LASTH]) putBack(k);
        try { if (savedTree) { wv._bmDoc.bookmarks.splice(0, wv._bmDoc.bookmarks.length, ...savedTree); await wv._bmPersistSilent(); } } catch (e) {}
        try { wv._wvUndoClear(wv._wvBmUndoScope("lib")); } catch (e) {}
        try { if (A) await A.eraseTx(); } catch (e) {}
        try { await cv.selectLibrary(L); } catch (e) {}
    });

    // One view: no strip. Since layout D (MJT 2026-12-07, DEC-21) row 1 then carries the section jumps after the
    // divider (left-jumps.ts; their own guard: left-pane-toolbar.spec.js): the divider is shown again. It was
    // hidden with one view from Q5 (2026-12-06) to 1.3.0-citetab.7.
    it("row 1: the Bookmarks button at its end with Zotero's ▾; one view: no strip, the divider before the jumps (layout D)", async () => {
        await settle(() => bmBtn(), "row 1 holds the Bookmarks button");
        const r = row1(), b = bmBtn();
        assert.strictEqual(r.lastElementChild, b, "the button ends row 1");
        assert.isTrue(b.classList.contains("wv-bm-tb-row1"));
        const mark = b.querySelector(":scope > .toolbarbutton-menu-dropmarker");
        assert.ok(mark && shown(mark), "Zotero's ▾ shown");
        assert.approximately(b.getBoundingClientRect().width, 40, 0.5, "Zotero's menu-button width");
        assert.approximately(b.getBoundingClientRect().right, r.getBoundingClientRect().right - 8, 1, "on row 1's content end");
        const strip = r.querySelector(":scope > .wv-lt-strip"), div = r.querySelector(":scope > .wv-lt-div");
        assert.isFalse(shown(strip), "no strip with one view");
        const jumps = r.querySelector(":scope > .wv-lt-jumps");
        assert.isTrue(shown(div), "the divider (layout D)");
        assert.isTrue(shown(jumps), "the section jumps (layout D)");
        assert.isAbove(jumps.getBoundingClientRect().left, div.getBoundingClientRect().left, "the jumps after the divider");
        const zbar = lib.wvViewEl(doc, "zotero-collections-toolbar");
        assert.isNull(zbar.querySelector(":scope > .wv-bm-tb-button"), "none left in Zotero's toolbar");
        assert.isNull(host(), "the section hidden on a new profile");
    });

    // Seen in the light and dark shots of 2026-12-22: a second, black shape over the ▾. Zotero draws its ▾ as a
    // background (_toolbarbutton.scss, svgicon); the button's bookmark is an inherited list-style-image.
    it("row 1: the ▾ draws Zotero's chevron alone, not the button's bookmark over it", async () => {
        await settle(() => bmBtn(), "row 1 holds the Bookmarks button");
        const mark = bmBtn().querySelector(":scope > .toolbarbutton-menu-dropmarker");
        const icon = bmBtn().querySelector(":scope > .toolbarbutton-icon");
        // Zotero 11: a background; Zotero 10: the ▾'s own list-style-image (each version's zotero.css, read 2026-12-22).
        if (Zotero.platformMajorVersion >= 153) {
            assert.include(win.getComputedStyle(mark).backgroundImage, "chevron-6", "Zotero's chevron");
            assert.equal(win.getComputedStyle(mark).listStyleImage, "none", "no second picture on the ▾");
        }
        else assert.include(win.getComputedStyle(mark).listStyleImage, "chevron-8", "Zotero 10's chevron");
        assert.include(win.getComputedStyle(icon).listStyleImage, "data:image/svg+xml", "the bookmark on the icon");
    });

    // Seen in the pictures of 2026-12-26: on Zotero 11 a black shape beside the bookmark. Version 1.2.5 had no ▾ there.
    it("the layout of 1.2.5: the button in Zotero's toolbar, without a ▾", async () => {
        await wvT.withPref("weavero.bookmarksLayout", "v125", async () => {
            const b = () => lib.wvViewEl(doc, "zotero-collections-toolbar").querySelector(":scope > .wv-bm-tb-button");
            await settle(() => b() && shown(b()), "Zotero's toolbar holds the button");
            assert.isFalse(shown(b().querySelector(":scope > .toolbarbutton-menu-dropmarker")), "no ▾");
            assert.isTrue(shown(b().querySelector(":scope > .toolbarbutton-icon")), "its bookmark");
        });
        await settle(() => bmBtn() && shown(bmBtn().querySelector(":scope > .toolbarbutton-menu-dropmarker")), "row 1 again: its ▾ too");
    });

    it("the Feeds view on: [Collections][Feeds] between the divider and the button", async () => {
        Zotero.Prefs.set(FEEDS, true);
        try {
            await settle(() => { const s = row1() && row1().querySelector(":scope > .wv-lt-strip"); return s && shown(s) && s.querySelectorAll(".wv-lt-tab").length === 2; }, "the strip with two views");
            assert.strictEqual(row1().lastElementChild, bmBtn(), "the button still ends row 1");
        }
        finally { Zotero.Prefs.set(FEEDS, false); }
        await settle(() => !shown(row1().querySelector(":scope > .wv-lt-strip")), "one view again");
    });

    /** The button's right-click: row 1's menu (left-tabs.ts _wvLtMenuOpen), open. */
    const rowMenu = async (target) => {
        target.dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, screenX: 10, screenY: 10 }));
        let m = null;
        await settle(() => (m = doc.getElementById("wv-lt-menu")) && m.state === "open" && m, "row 1's menu open");
        return m;
    };
    const miShown = (m, id) => { const mi = m.querySelector("#" + id); assert.ok(mi, id); return !mi.hasAttribute("hidden"); };

    // MJT 2026-12-10 17:36, "You are duplicating the menu options": the dropdown carries the bookmarks
    // only; the section's locks and the Bookmarks Toolbar check are in the button's right-click menu alone
    // (design skill 1.4, 3.10).
    it("the dropdown: Bookmark \"{name}\" first, no lock and no Bookmarks Toolbar entry; the button open while it is; its right-click menu has Lock at Top / Lock at Bottom and Bookmarks Toolbar, checked", async () => {
        await cv.selectByID("C" + A.id);
        await settle(() => { const r = cv.getRow(cv.selection.focused); return r && r.id === "C" + A.id; }, "Alpha selected");
        wv._openBookmarksPopup(bmBtn());
        try {
            const inner = doc.getElementById("wv-bookmarks-inner");
            assert.ok(inner, "the dropdown");
            assert.equal(bmBtn().getAttribute("open"), "true", "the button reads open");
            const add = doc.getElementById("wv-bm-popup-bookmark-current");
            assert.ok(add, "Bookmark \"{name}\"");
            assert.strictEqual(inner.firstElementChild, add, "first");
            assert.include(add.textContent, P + "Alpha", "names what the view shows");
            for (const id of ["wv-bm-popup-lock-top", "wv-bm-popup-lock-bottom", "wv-bm-popup-unlock", "wv-bm-popup-bm-toolbar", "wv-bm-popup-section-toggle"]) {
                assert.isNull(doc.getElementById(id), id + ": not in the dropdown (the right-click menu's)");
            }
            assert.isTrue(add.nextElementSibling && add.nextElementSibling.classList.contains("wv-bm-sep"), "then the separator, then the tools");
            click(add);
            await settle(() => wv._bmFlatten().some(b => b.type === "collection" && b.collectionKey === A.key), "Alpha bookmarked");
            assert.isNull(doc.getElementById("wv-bookmarks-popup"), "the pick closed the dropdown");
            assert.isFalse(bmBtn().hasAttribute("open"), "the button no longer open");
            wv._openBookmarksPopup(bmBtn());
            const add2 = doc.getElementById("wv-bm-popup-bookmark-current");
            assert.isTrue(add2.classList.contains("wv-bm-disabled"), "disabled once bookmarked");
            assert.equal(add2.getAttribute("title"), lib.wvStr("weavero-bm-popup-bookmarked-tip", { name: P + "Alpha" }));
        }
        finally { wv._bmHidePopup(win); }
        const m = await rowMenu(bmBtn());
        try {
            assert.isTrue(miShown(m, "wv-lt-mi-bmsec-lock-top"), "Lock at Top");
            assert.isTrue(miShown(m, "wv-lt-mi-bmsec-lock"), "Lock at Bottom");
            assert.isFalse(miShown(m, "wv-lt-mi-bmsec-unlock"), "no Unlock: the section is not shown");
            const tb = m.querySelector("#wv-lt-mi-bm-toolbar");
            assert.ok(tb, "Bookmarks Toolbar");
            assert.isTrue(lib.wvBoolAttrOn(tb, "checked"), "checked: row 1 shows");
        }
        finally { m.hidePopup(); }
    });

    it("the right-click menu's Bookmarks Toolbar, checked: a click hides row 1", async () => {
        const TBS = "weavero.bmToolbar.shown";
        const tbHad = userVal(TBS);
        try {
            const m = await rowMenu(bmBtn());
            try {
                const tb = m.querySelector("#wv-lt-mi-bm-toolbar");
                assert.isTrue(lib.wvBoolAttrOn(tb, "checked"));
                tb.doCommand();
            }
            finally { try { if (m.state === "open") m.hidePopup(); } catch (e) {} }
            await settle(() => Zotero.Prefs.get(TBS) === false, "the setting off");
            await settle(() => { const c = colPane(); return c && !c.querySelector(":scope > .wv-lt-bar"); }, "row 1 gone");
        }
        finally {
            try { if (tbHad === undefined) Zotero.Prefs.clear(TBS); else Zotero.Prefs.set(TBS, tbHad); } catch (e) {}
        }
        await settle(() => bmBtn(), "the button back on row 1");
    });

    // The empty square MJT saw before "Show Bookmarks Section" was an <img> with no picture (citetab.11-13,
    // bookmarks.ts _bmRenderPopupTop). Every entry of the dropdown is checked, the toolbar shown and hidden.
    it("no entry of the dropdown draws an empty image box (the toolbar shown, and hidden)", async () => {
        const TBS = "weavero.bmToolbar.shown";
        const tbHad = userVal(TBS);
        const btn = () => { const c = colPane(); return c ? c.querySelector(".wv-bm-tb-button") : null; };
        const check = (what) => {
            const inner = doc.getElementById("wv-bookmarks-inner");
            assert.ok(inner, what + ": the dropdown");
            const empty = Array.from(inner.querySelectorAll("img")).filter(im => !im.getAttribute("src"));
            assert.deepEqual(empty.map(im => { const r = im.closest("[id]"); return r ? r.id : im.className; }), [], what + ": an img with no picture");
        };
        wv._openBookmarksPopup(bmBtn());
        try { check("toolbar shown"); }
        finally { wv._bmHidePopup(win); }
        try {
            Zotero.Prefs.set(TBS, false);
            await settle(() => btn() && !btn().classList.contains("wv-bm-tb-row1"), "the toolbar hidden: the button in Zotero's toolbar");
            wv._openBookmarksPopup(btn());
            try {
                await settle(() => { const i = doc.getElementById("wv-bookmarks-inner"); return i && i.querySelector(".wv-bm-scroll"); }, "the dropdown drawn");
                check("toolbar hidden");
            }
            finally { wv._bmHidePopup(win); }
        }
        finally {
            try { if (tbHad === undefined) Zotero.Prefs.clear(TBS); else Zotero.Prefs.set(TBS, tbHad); } catch (e) {}
        }
        await settle(() => bmBtn(), "the button back on row 1");
    });

    it("Lock at Bottom: the section under the tree, its head's padlock before the twisty, the divider; the padlock at the button's bottom end", async () => {
        const m0 = await rowMenu(bmBtn());
        m0.querySelector("#wv-lt-mi-bmsec-lock").doCommand();
        await settle(() => host() && head(), "the section");
        try { if (m0.state === "open") m0.hidePopup(); } catch (e) {}
        const tb = lib.wvViewEl(doc, "zotero-collections-tree-container");
        assert.strictEqual(host().parentNode, tb, "in the tree's container (under the tree)");
        assert.strictEqual(tb.lastElementChild, host(), "last in it");
        const lock = head().querySelector(".wv-ltk-padlock"), tw = head().querySelector(".wv-ltk-twisty");
        assert.ok(lock && tw, "the padlock and the twisty");
        assert.strictEqual(lock.nextElementSibling, tw, "the padlock right before the twisty (the item pane's locked sections)");
        await settle(() => lock.getAttribute("tooltiptext") === lib.wvStr("weavero-panelock-button-unlock", undefined, "tooltiptext"), "the padlock's tooltip: Unlock");
        const band = host().querySelector(":scope > .wv-ltk-band");
        assert.ok(band && shown(band), "the divider band");
        assert.strictEqual(host().firstElementChild, band, "on the part's top edge (a bottom part)");
        assert.equal(colPane().getAttribute("data-wv-ltk"), "bottom");
        await settle(() => badgeOf(), "the padlock on the button");
        const g = badgeAt("bottom");
        assert.equal(win.getComputedStyle(g).backgroundImage, win.getComputedStyle(lock).listStyleImage, "the one padlock (the head's)");
        assert.deepEqual(wv._wvBmpCapture(win).by.button, { shown: true }, "the window's own state");
        assert.equal(Zotero.Prefs.get(LAST), "bottom", "the last choice");
        await settle(() => host().querySelector(".wv-bmp-row"), "its rows");
        // The right-click menu now: Lock at Top and Unlock, with the padlock; the dropdown still has none.
        const m = await rowMenu(bmBtn());
        try {
            assert.isTrue(miShown(m, "wv-lt-mi-bmsec-lock-top"), "Lock at Top");
            assert.isFalse(miShown(m, "wv-lt-mi-bmsec-lock"), "no Lock at Bottom (already there)");
            assert.isTrue(miShown(m, "wv-lt-mi-bmsec-unlock"), "Unlock");
            assert.isTrue(m.querySelector("#wv-lt-mi-bmsec-unlock").classList.contains("wv-ltk-mi-padlock"), "Unlock: the padlock");
        }
        finally { m.hidePopup(); }
        wv._openBookmarksPopup(bmBtn());
        try { assert.isNull(doc.getElementById("wv-bm-popup-unlock"), "no Unlock in the dropdown"); }
        finally { wv._bmHidePopup(win); }
    });

    it("the head's menu: Lock at Top / Lock at Bottom / Unlock with the padlock, no Move / Hide entries; the head's padlock hides it", async () => {
        const menuOf = () => doc.getElementById("wv-ltk-menu");
        const open = () => wv._wvLtkHeadMenu(win, colPane(), { preventDefault() {}, stopPropagation() {}, screenX: 10, screenY: 10 });
        const vis = (m, id) => { const mi = m.querySelector("#" + id); assert.ok(mi, id); return !mi.hasAttribute("hidden"); };
        open();
        let m = menuOf();
        assert.ok(m, "the menu");
        assert.isTrue(vis(m, "wv-ltk-mi-lock-top"), "Lock at Top offered");
        assert.isFalse(vis(m, "wv-ltk-mi-lock"), "Lock at Bottom not (already there)");
        assert.isTrue(vis(m, "wv-ltk-mi-unlock"), "Unlock offered");
        for (const id of ["wv-ltk-mi-lock-top", "wv-ltk-mi-lock", "wv-ltk-mi-unlock"]) {
            assert.isTrue(m.querySelector("#" + id).classList.contains("wv-ltk-mi-padlock"), id + ": the padlock");
        }
        assert.isNull(m.querySelector("#wv-ltk-mi-move-top, #wv-ltk-mi-move-bottom, #wv-ltk-mi-hide-section"), "no Move / Hide entries");
        command(m.querySelector("#wv-ltk-mi-lock-top"));
        try { m.hidePopup(); } catch (e) {}
        await settle(() => colPane().getAttribute("data-wv-ltk") === "top" && host() && host().parentNode === colPane(), "Lock at Top: at the top");
        assert.strictEqual(row1().nextElementSibling, host(), "right under row 1");
        assert.strictEqual(host().lastElementChild, host().querySelector(":scope > .wv-ltk-band"), "the divider on its bottom edge (a top part)");
        assert.equal(Zotero.Prefs.get(LAST), "top");
        await settle(() => bmBtn().getAttribute("data-wv-ltk") === "top", "the button marked top");
        badgeAt("top");
        open();
        m = menuOf();
        assert.isFalse(vis(m, "wv-ltk-mi-lock-top"), "Lock at Top not (already there)");
        assert.isTrue(vis(m, "wv-ltk-mi-lock"), "Lock at Bottom offered");
        try { m.hidePopup(); } catch (e) {}
        // The head's padlock: a click unlocks, i.e. hides the section (the item pane's padlock unlocks).
        head().querySelector(".wv-ltk-padlock").doCommand();
        await settle(() => !host() && !colPane().hasAttribute("data-wv-ltk"), "the padlock hid it");
        assert.isNull(badgeOf(), "no padlock left on the button");
        assert.isFalse(bmBtn().hasAttribute("data-wv-ltk"), "the button's mark gone");
        assert.equal(Zotero.Prefs.get(LAST), "", "hidden is the last choice");
        assert.deepEqual(wv._wvBmpCapture(win).by.button, { shown: false, top: true }, "kept hidden, its place remembered");
    });

    it("the twisty folds it, kept in the window's state; a height is the window's", async () => {
        wv._wvBmSecSet(win, { shown: true, top: false });
        await settle(() => head(), "shown");
        click(head().querySelector(".wv-ltk-twisty"));
        await settle(() => host().classList.contains("wv-ltk-folded"), "folded");
        assert.isTrue(wv._wvBmSecState(win).folded);
        click(head().querySelector(".wv-ltk-twisty"));
        await settle(() => !host().classList.contains("wv-ltk-folded"), "open again");
        wv._wvBmSecSet(win, { h: 120 });
        await settle(() => Math.abs(host().getBoundingClientRect().height - 120) < 2 || host().getBoundingClientRect().height < 120, "the height taken (or what the column leaves)");
        assert.equal(Zotero.Prefs.get(LASTH), 120, "the last height");
        wv._wvBmSecToggle(win, false);
        await settle(() => !host(), "hidden again");
    });

    // Review 2026-12-27: the other window's section took the dragged height too, at its next fit.
    it("a height dragged in one window leaves the shown section of another as it was; a hidden one is given none", async function () {
        this.timeout(120000);
        const captured = wv._wvBmpCapture(win) || null, h0 = userVal(LASTH), last0 = userVal(LAST);
        let B = null;
        try {
            wv._wvBmpRestore(win, null);
            Zotero.Prefs.clear(LASTH);
            Zotero.Prefs.set(LAST, "bottom");
            B = await wvT.openMainWindow();
            wv._wvBmpRestore(B, null);
            assert.deepEqual([win, B].map((w) => wv._wvBmSecState(w).h), [0, 0], "both at the default height");
            wv._wvBmSecSet(win, { h: 420 });
            assert.deepEqual([win, B].map((w) => wv._wvBmSecState(w).h), [420, 180], "the other keeps its 180 px");
            assert.isTrue(wv._wvBmSecState(B).shown);
            assert.equal(Zotero.Prefs.get(LASTH), 420, "the last height, for a new window");
            wv._wvBmSecSet(win, { h: 300 });
            assert.equal(wv._wvBmSecState(B).h, 180, "and at a second drag");
            wv._wvBmpRestore(B, null);
            wv._wvBmSecSet(win, { h: 260 });
            assert.equal(wv._wvBmSecState(B).h, 300, "one that followed the last height keeps that one");
            wv._wvBmpRestore(B, null);
            Zotero.Prefs.set(LAST, "");
            assert.isFalse(wv._wvBmSecState(B).shown);
            wv._wvBmSecSet(win, { h: 240 });
            assert.notOk(((wv._wvBmpCapture(B) || {}).by || {}).button, "a hidden section is given nothing of its own");
        }
        finally {
            if (B && !B.closed) B.close();
            await wvT.waitFor(() => !B || B.closed, 10000);
            for (const [k, v] of /** @type {Array<[string, any]>} */ ([[LASTH, h0], [LAST, last0]])) { if (v === undefined) Zotero.Prefs.clear(k); else Zotero.Prefs.set(k, v); }
            wv._wvBmpRestore(win, captured);
        }
    });

    it("row 1's menu: Lock at Top / Lock at Bottom / Unlock for the section, where \"Bookmarks Section\" was", async () => {
        const openMenu = () => {
            wv._wvLtMenuOpen(win, row1(), { preventDefault() {}, stopPropagation() {}, screenX: 10, screenY: 10 });
            return doc.getElementById("wv-lt-menu");
        };
        let pop = openMenu();
        const mi = (k) => pop.querySelector("#wv-lt-mi-bmsec-" + k);
        try {
            await settle(() => mi("lock-top"), "the entries");
            assert.isNull(pop.querySelector("#wv-lt-mi-show-bmsection"), "no \"Bookmarks Section\" check entry any more");
            for (const k of ["lock-top", "lock", "unlock"]) {
                assert.ok(mi(k), k);
                assert.isTrue(mi(k).classList.contains("wv-ltk-mi-padlock"), k + ": the padlock");
            }
            assert.isFalse(mi("lock-top").hasAttribute("hidden"), "Lock at Top offered");
            assert.isFalse(mi("lock").hasAttribute("hidden"), "Lock at Bottom offered");
            assert.isTrue(mi("unlock").hasAttribute("hidden"), "no Unlock while hidden");
            command(mi("lock"));
        }
        finally { try { pop.hidePopup(); } catch (e) {} }
        await settle(() => host() && colPane().getAttribute("data-wv-ltk") === "bottom", "Lock at Bottom from row 1's menu");
        pop = openMenu();
        try {
            await settle(() => mi("unlock"), "the entries again");
            assert.isFalse(mi("unlock").hasAttribute("hidden"), "Unlock offered");
            assert.isTrue(mi("lock").hasAttribute("hidden"), "no Lock at Bottom (already there)");
            command(mi("unlock"));
        }
        finally { try { pop.hidePopup(); } catch (e) {} }
        await settle(() => !host() && !colPane().hasAttribute("data-wv-ltk"), "Unlock from row 1's menu: hidden");
    });

    // The plan's keyboard line (§5): Alt+Down opens the dropdown as a menu button's menu; Escape closes it and gives
    // the focus back to the button (bookmarks.ts _bmMakeToolbarButton keydown, _openBookmarksPopup onKey).
    it("the keyboard: Alt+Down opens the dropdown; Escape closes it and the button takes the focus back", async () => {
        const popup = () => doc.getElementById("wv-bookmarks-popup");
        wv._bmHidePopup(win);
        await settle(() => !popup(), "no dropdown to start with");
        const b = bmBtn();
        b.focus();
        b.dispatchEvent(new win.KeyboardEvent("keydown", { key: "ArrowDown", altKey: true, bubbles: true, cancelable: true }));
        try {
            await settle(() => popup() && doc.getElementById("wv-bookmarks-inner"), "Alt+Down opened the dropdown");
            assert.equal(bmBtn().getAttribute("open"), "true", "the button reads open");
            doc.documentElement.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
            await settle(() => !popup(), "Escape closed it");
            assert.isFalse(bmBtn().hasAttribute("open"), "the button no longer open");
            assert.strictEqual(doc.activeElement, bmBtn(), "the focus back on the button");
        }
        finally { wv._bmHidePopup(win); }
    });

    // A drop of Zotero objects on the button bookmarks them at the top level (bookmarks.ts drop -> _bmDropAdd).
    it("a collection dropped on the button is bookmarked at the top level", async () => {
        const B = new Zotero.Collection({ libraryID: L, name: P + "Beta" });
        await B.saveTx();
        try {
            assert.isFalse(wv._bmFlatten().some(x => x.type === "collection" && x.collectionKey === B.key), "not bookmarked yet");
            const dt = new win.DataTransfer();
            dt.setData("zotero/collection", String(B.id));
            const over = new win.DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: dt });
            bmBtn().dispatchEvent(over);
            assert.isTrue(over.defaultPrevented, "the button takes the drag");
            bmBtn().dispatchEvent(new win.DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt }));
            await settle(() => wv._bmDoc.bookmarks.some(x => x.type === "collection" && x.collectionKey === B.key), "Beta bookmarked at the top level");
            assert.equal(bmBtn().style.outline, "", "the drop outline gone");
        }
        finally {
            try {
                const i = wv._bmDoc.bookmarks.findIndex(x => x.type === "collection" && x.collectionKey === B.key);
                if (i >= 0) { wv._bmDoc.bookmarks.splice(i, 1); await wv._bmPersistSilent(); }
            } catch (e) {}
            try { await B.eraseTx(); } catch (e) {}
        }
    });

    // The maintainer on dev.338 (2026-12-25 23:02), the section locked at the top: "The lock should be on the icon, not the down arrow."
    it("the padlock sits on the ribbon icon's corner and never touches the ▾: at the top, at the bottom, right to left", async () => {
        try {
            for (const at of ["top", "bottom"]) for (const dir of ["ltr", "rtl"]) {
                wv._wvBmSecLock(win, at);
                await settle(() => badgeOf() && bmBtn().getAttribute("data-wv-ltk") === at, "locked at the " + at);
                row1().style.direction = dir;
                const g = badgeAt(at).getBoundingClientRect(), what = at + ", " + dir;
                const i = bmBtn().querySelector(":scope > .toolbarbutton-icon").getBoundingClientRect();
                const v = bmBtn().querySelector(":scope > .toolbarbutton-menu-dropmarker").getBoundingClientRect();
                const rtl = dir === "rtl";
                assert.isTrue(rtl ? g.left >= v.right : g.right <= v.left, what + ": clear of the ▾ (padlock " + g.left + "-" + g.right + ", ▾ " + v.left + "-" + v.right + ")");
                // The strip's place: 3 px past the icon's end corner, so the ribbon's body stays seen.
                assert.approximately(rtl ? i.left - g.left : g.right - i.right, 3, 0.6, what + ": on the icon's end corner");
                assert.approximately(at === "top" ? i.top - g.top : g.bottom - i.bottom, 3, 0.6, what + ": on its " + at + " corner");
            }
        }
        finally { row1().style.removeProperty("direction"); wv._wvBmSecLock(win, ""); }
    });

    // The same picture: "Why bookmarks is repeated twice?"
    it("the locked section says Bookmarks once, in its head; the head takes the drops the list's label row took", async () => {
        const id = () => "wvbmb-" + Zotero.Utilities.randomString(6);
        const one = { id: id(), type: "url", url: "https://example.org/one", label: P + "one", created: new Date().toISOString() };
        const two = Object.assign({}, one, { id: id(), label: P + "two" });
        wv._bmDoc.bookmarks.push(one, two);
        await wv._bmPersistSilent();
        try {
            for (const at of ["top", "bottom"]) {
                wv._wvBmSecLock(win, at);
                await settle(() => shown(head()) && host().querySelector(".wv-bmp-row"), "the section at the " + at);
                assert.equal(head().querySelector(".wv-ltk-name").textContent, lib.wvStr("weavero-bm-title"), "the head's name");
                const label = host().querySelector(".wv-bmp-list .wv-bm-reader-grouphead");
                assert.isFalse(shown(label), at + ": no second label");
                const list = host().querySelector(".wv-bmp-list").getBoundingClientRect(), row = host().querySelector(".wv-bmp-row").getBoundingClientRect();
                assert.isAtMost(row.top - list.top, 6, at + ": the first row right under the head");
            }
            const drop = (data) => {
                const dt = new win.DataTransfer();
                for (const [k, v] of Object.entries(data)) dt.setData(k, v);
                const o = head().dispatchEvent(new win.DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: dt }));
                head().dispatchEvent(new win.DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt }));
                return !o;
            };
            const order = () => wv._bmDoc.bookmarks.filter((b) => b.id === one.id || b.id === two.id).map((b) => b.id).join();
            assert.isTrue(drop({ "weavero/bookmark": one.id, "text/plain": one.id }), "a bookmark over the head: taken");
            await settle(() => order() === two.id + "," + one.id, "dropped on the head: at the list's end");
            assert.isTrue(drop({ "zotero/collection": String(A.id) }), "a collection over the head: taken");
            await settle(() => wv._bmFlatten().some((b) => b.type === "collection" && b.collectionKey === A.key), "bookmarked");
            assert.isFalse(host().querySelector(".wv-bmp-list").classList.contains("wv-bmp-drop-on"), "no drop mark left");
            assert.isFalse(drop({ "text/html": "x" }), "anything else is refused");
        }
        finally {
            wv._wvBmSecLock(win, "");
            wv._bmDoc.bookmarks.splice(0, wv._bmDoc.bookmarks.length);
            await wv._bmPersistSilent();
        }
    });

    it("the head's ribbon: its upper half in the icon ink, its lower half amber, in both themes", async () => {
        const DARK = "ui.systemUsesDarkTheme";
        const hadDark = Services.prefs.prefHasUserValue(DARK) ? Services.prefs.getIntPref(DARK) : null;
        try {
            wv._wvBmSecLock(win, "top");
            await settle(() => shown(head()), "the section shown");
            const icon = head().querySelector(":scope > .wv-ltk-icon");
            for (const dark of [0, 1]) {
                Services.prefs.setIntPref(DARK, dark);
                await settle(() => win.matchMedia("(prefers-color-scheme: dark)").matches === !!dark, "fixture: the theme " + dark);
                const half = async () => {
                    const r = icon.getBoundingClientRect();
                    const bmp = await wvT.picture(win, new win.DOMRect(r.left, r.top, r.width, r.height), 1);
                    const c = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
                    c.width = bmp.width; c.height = bmp.height;
                    const g = c.getContext("2d"); g.drawImage(bmp, 0, 0);
                    const d = g.getImageData(0, 0, c.width, c.height).data, n = { top: 0, bottom: 0 };
                    for (let i = 0; i < d.length; i += 4) if (d[i] - d[i + 2] > 60) n[Math.floor(i / 4 / c.width) < c.height / 2 ? "top" : "bottom"]++;
                    return n;
                };
                let n = await half();
                for (const b = wvT.budget(4000); n.bottom <= 3 && !b.over(); n = await half()) await wvT.sleep(200); // fixed-wait: between two pictures
                assert.isAbove(n.bottom, 3, (dark ? "dark" : "light") + ": amber in the lower half (" + JSON.stringify(n) + ")");
                assert.equal(n.top, 0, (dark ? "dark" : "light") + ": none in the upper half");
            }
        }
        finally {
            if (hadDark === null) Services.prefs.clearUserPref(DARK); else Services.prefs.setIntPref(DARK, hadDark);
            wv._wvBmSecLock(win, "");
        }
    });

    it("the migration: a lock at the top becomes the last choice, an older layout value goes", () => {
        const MIG = "weavero.bmSection.migrated", LOCK = "weavero.leftTabLock", LH = "weavero.leftTabLock.heights";
        const h0 = { mig: userVal(MIG), lock: userVal(LOCK), lh: userVal(LH), layout: userVal(LAYOUT), last: userVal(LAST), lasth: userVal(LASTH) };
        try {
            // Staged with the guard still set: each of these prefs re-wires the layout (bookmarks-pane.ts
            // _wvBmpWatch), and a wire runs the migration -- unguarded, it would run on the first pref,
            // before the heights are there.
            Zotero.Prefs.set(MIG, true);
            Zotero.Prefs.set(LOCK, '["top:bookmarks"]');
            Zotero.Prefs.set(LH, '{"bookmarks":150}');
            Zotero.Prefs.set(LAYOUT, "tabs");
            Zotero.Prefs.clear(LAST);
            Zotero.Prefs.clear(LASTH);
            Zotero.Prefs.clear(MIG);
            wv._wvBmSecMigrate();
            assert.equal(Zotero.Prefs.get(LAST), "top");
            assert.equal(Zotero.Prefs.get(LASTH), 150);
            assert.isUndefined(userVal(LAYOUT), "the \"tabs\" value cleared: the default reads");
            assert.isTrue(Zotero.Prefs.get(MIG), "done once");
            Zotero.Prefs.set(LAYOUT, "tabs");
            wv._wvBmSecMigrate();
            assert.equal(Zotero.Prefs.get(LAYOUT), "tabs", "not again");
        }
        finally {
            const back = (k, v) => { try { if (v === undefined) Zotero.Prefs.clear(k); else Zotero.Prefs.set(k, v); } catch (e) {} };
            back(MIG, h0.mig); back(LOCK, h0.lock); back(LH, h0.lh); back(LAYOUT, h0.layout); back(LAST, h0.last); back(LASTH, h0.lasth);
        }
    });
});
