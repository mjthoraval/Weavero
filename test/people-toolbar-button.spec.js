/* global describe, it, before, after, assert, Zotero, Services, InspectorUtils, wvT */

// The Researchers button in the collections pane's toolbar (people-toolbar.ts;
// MJT 2026-11-27: "I find that accessing the Researchers tab feature is
// difficult. I propose adding an icon here" -- the collections pane's toolbar --
// then "Ok" to the proposal). Until then File -> Researchers was the only way in.
//   - a column with row 1 (left-tabs.ts `.wv-lt-bar`: layout D, the tabs layout): at row 1's END, right before
//     layout D's Bookmarks ▾, by default (MJT 2026-12-07 ~17:5x on citetab.11: "I want to put the researchers icon
//     here. With option to hide it also."; "Row 1 end, trial ends (Recommended)"), in every window and every
//     library tab, never in the switch (MJT 2026-12-05: "the Researchers button does not belong here"); without
//     row 1 (the v125 layout, chosen or the Bookmarks Toolbar hidden; the library bookmarks off) the v1.2.5 place,
//     right after Weavero's Bookmarks button, after New Collection when Bookmarks is off. The 4-place trial
//     `peopleButtonPlace` (5-6 Dec) is gone, its value cleared at startup;
//   - row 1's menu (and the hidden row's, the same builder) has a "Researchers Button" check entry right after
//     "Bookmarks Toolbar": unchecked, the button's pref off in every window; checked, back; only with Researchers on;
//   - the Researchers tab's own person in Zotero's accent blue (the tab's
//     and the Info section mark's colour); the tab's name as its tooltip and its
//     accessible name; in every library tab's own collections toolbar (Zotero 11);
//   - a click opens this window's Researchers tab, or selects it; Ctrl/Cmd+click
//     opens it beside the library in a split view, a middle click without leaving
//     the library (Weavero's opening modifiers, lib/keys.ts); Shift+click is the
//     plain open -- the tab is one per window and has no window of its own;
//   - a right-click offers Hide Researchers Button: the pref goes off and the
//     button leaves every main window; the pref on again (Settings) brings it
//     back, live;
//   - Researchers off: no button, whatever the button's own pref says;
//   - the wiring entry's own undo (ADR-0001) leaves no button and no menu; a button
//     of another instance is rebuilt.
// FAILS on 1.3.0-paneorg.4 (no button); the row-1 cases and the check entry FAIL on 1.3.0-citetab.12 (layout D: no
// button by default, the trial's "none"; no entry).
// The prefs it runs under are set in `before` (the v125 layout, the Feeds tab off, Researchers and the split view
// on) or per test with wvT.withPref, and put back as found.

describe("Weavero — the Researchers button in the collections toolbar", function () {
    this.timeout(180000);
    const ID = "wv-pp-tb-button";
    const MENU = "wv-pp-tb-menu";
    const PREF = "weavero.peopleToolbarButton";
    const LAYOUT = "weavero.bookmarksLayout";
    const FEEDS = "weavero.leftTabFeeds";
    const TB_SHOWN = "weavero.bmToolbar.shown";
    let wv, win, doc, ZT, lib;
    // A pref set for the whole spec, put back in `after` (a user value kept, else cleared).
    const kept = [];
    const prefSet = (key, value) => {
        kept.push([key, Services.prefs.getBranch("extensions.zotero.").prefHasUserValue(key) ? Zotero.Prefs.get(key) : undefined]);
        if (value === undefined) { try { Zotero.Prefs.clear(key); } catch (e) {} }
        else Zotero.Prefs.set(key, value);
    };
    const prefsBack = () => {
        for (const [key, had] of kept.splice(0).reverse()) {
            try { if (had === undefined) Zotero.Prefs.clear(key); else Zotero.Prefs.set(key, had); } catch (e) {}
        }
    };
    const sleep = (ms) => new Promise(r => win.setTimeout(r, ms));
    // The collections toolbar of the library view on screen (each library tab has its
    // own on a Zotero with its own windows, ids suffixed past the first).
    const bar = (w) => {
        w = w || win;
        const v = w.ZoteroPane && w.ZoteroPane.libraryView;
        return (v && typeof v.getElement === "function") ? v.getElement("zotero-collections-toolbar") : w.document.getElementById("zotero-collections-toolbar");
    };
    const strip = (w) => { const b = bar(w); return b ? b.closest("[id^='zotero-collections-pane']").querySelector(":scope > .wv-lt-bar > .wv-lt-strip") : null; };
    // The items toolbar of the library view on screen (each library tab has its own on Zotero 11).
    const itemsBar = (w) => {
        w = w || win;
        const v = w.ZoteroPane && w.ZoteroPane.libraryView;
        return (v && typeof v.getElement === "function") ? v.getElement("zotero-items-toolbar") : w.document.getElementById("zotero-items-toolbar");
    };
    const btnIn = (w) => { const b = bar(w); return b ? b.querySelector(":scope > #" + ID + ", :scope > .wv-lt-strip > #" + ID) : null; };
    const allBtns = (w) => Array.from((w || win).document.querySelectorAll("#" + ID));
    const newColl = (w) => bar(w).querySelector(":scope > #zotero-tb-collection-add, :scope > .zotero-tb-collection-add");
    // The view's OWN Bookmarks button: its id is suffixed past the window's first library view (bookmarks.ts
    // _bmMakeToolbarButton), so by class or id prefix -- the plain id found none in a second library tab, and the
    // check then took "after New Collection" there for the right place (bmlT2 triage E, 2026-12-05).
    const bmBtn = (w) => bar(w).querySelector(":scope > :is(.wv-bm-tb-button, [id^='wv-bookmarks-toolbar-button'])");
    /** Where the button is without a view switch (people-toolbar.ts, "legacy"): right after Weavero's Bookmarks
     *  button, else after New Collection; never in a switch. */
    const placeOf = (w) => {
        const b = btnIn(w), s = strip(w);
        if (!b) return "no button";
        if (b.parentNode !== bar(w)) return "misplaced: in " + b.parentNode.className;
        if (s) return "misplaced: a view switch is there";
        const bm = bmBtn(w);
        if (bm) return b.previousElementSibling === bm ? "after bookmarks" : "misplaced (Bookmarks button there)";
        return b.previousElementSibling === newColl(w) ? "after new collection" : "misplaced";
    };
    const placed = (w) => ["after bookmarks", "after new collection"].includes(placeOf(w));
    /** Row 1 of the left pane (left-tabs.ts `.wv-lt-bar`, the column's own child) of a collections toolbar's view. */
    const row1Of = (tb) => { const c = tb && tb.closest("[id^='zotero-collections-pane']"); return c ? c.querySelector(":scope > .wv-lt-bar") : null; };
    /** "ok" when `w` holds exactly one button per library view, each at the END of its view's row 1 -- right before row
     *  1's Bookmarks ▾ when it is there (layout D), else last (the tabs layout) -- set apart, never in a switch; else
     *  what is wrong (people-toolbar.ts; MJT 2026-12-07 ~17:5x, "Row 1 end, trial ends (Recommended)"). */
    const atRow1 = (w) => {
        w = w || win;
        const rows = lib.wvViewEls(w.document, "zotero-collections-toolbar").map(row1Of);
        const btns = allBtns(w);
        if (!rows.length || rows.some(r => !r)) return "a view without row 1";
        if (btns.length !== rows.length) return btns.length + " buttons for " + rows.length + " rows 1";
        for (const r of rows) {
            const b = r.querySelector(":scope > #" + ID);
            if (!b) return "none on row 1 of " + (r.id || r.className);
            const s = r.querySelector(":scope > .wv-lt-strip");
            if (s && s.contains(b)) return "in the switch";
            const bm = r.querySelector(":scope > .wv-bm-tb-button");
            if (bm ? b.nextElementSibling !== bm : r.lastElementChild !== b) return bm ? "not right before row 1's Bookmarks ▾" : "not row 1's last child";
            if (!b.classList.contains("wv-pp-tb-apart")) return "not set apart";
        }
        return "ok";
    };
    const R = (el) => el.getBoundingClientRect();
    const drawn = (el) => { const r = R(el); const cs = win.getComputedStyle(el); return cs.visibility === "visible" && cs.display !== "none" && r.width > 0 && r.height > 0; };
    // The runner's collections pane is Zotero's narrowest (200 px), where the button YIELDS first by design: hidden
    // once row 1's content box is under 189 px, or while a pin does not fit (left-jumps.ts, left-pins.ts; plan §2,
    // design skill 3.2). The drawn checks widen the view on screen to 400 px; `after` puts every width back.
    const widths = [];
    const widen = (row1) => {
        const cp = row1.parentElement;
        if (!cp || cp.getBoundingClientRect().width >= 399) return;
        widths.push([cp, cp.style.width]);
        cp.style.width = "400px";
    };
    /** Row 1's end on screen, on the library view on screen. */
    const checkRow1 = async (label) => {
        const row1 = row1Of(bar());
        assert.ok(row1, label + ": fixture: row 1");
        if (!doc.hidden) {
            widen(row1);
            await wvT.waitFor(() => { const b = row1.querySelector(":scope > #" + ID); return (b && drawn(b)) || null; }, 3000, 50);
        }
        const b = row1.querySelector(":scope > #" + ID);
        assert.ok(b, label + ": the button on row 1");
        assert.isNull(bar().querySelector(":scope > #" + ID), label + ": none on row 2 (Zotero's toolbar)");
        assert.strictEqual(b.getAttribute("tooltiptext"), "Researchers", label + ": the tab's name as the tooltip");
        if (!doc.hidden) {
            const bm = row1.querySelector(":scope > .wv-bm-tb-button");
            const end = bm ? R(bm).left : R(row1).right - parseFloat(win.getComputedStyle(row1).paddingRight);
            const where = "researchers " + R(b).left + "-" + R(b).right + "/" + R(b).top + (bm ? " bookmarks ▾ " + R(bm).left + "-" + R(bm).right : "") + " end " + end;
            assert.isTrue(drawn(b), label + ": drawn: " + where);
            assert.isAtMost(Math.abs(R(b).right - end), 1, label + ": at row 1's end" + (bm ? ", right before Bookmarks ▾" : "") + ": " + where);
            if (bm) assert.isAtMost(Math.abs((R(b).top + R(b).bottom) / 2 - (R(bm).top + R(bm).bottom) / 2), 1, label + ": on Bookmarks ▾'s line: " + where);
        }
    };
    /** The button's own pref and the wiring entry's undo, with the button on row 1. */
    const rowEach = async (label) => {
        await wvT.withPref(PREF, false, async () => {
            assert.ok(await wvT.waitFor(() => !allBtns().length || null, 5000, 50), label + ": the button's pref off: no button");
            wv._wvPpTbWire(win);
            assert.strictEqual(allBtns().length, 0, label + ": the wiring adds none while the pref is off");
        });
        assert.ok(await wvT.waitFor(() => atRow1() === "ok" || null, 5000, 50), label + ": the pref on again: back at row 1's end: " + atRow1());
        assert.isTrue(wv._wvUnwireMainEntry(win, "people-toolbar-button"), label + ": the entry declares its undo");
        assert.strictEqual(allBtns().length, 0, label + ": no button left anywhere");
        assert.isNull(doc.getElementById(MENU), label + ": no menu");
        assert.isNull(doc.getElementById("wv-pp-tb-style"), label + ": no sheet");
        assert.isTrue(wv._wvWireMainEntry(win, "people-toolbar-button"), label + ": wired again, as the table does");
        assert.strictEqual(atRow1(), "ok", label + ": back at row 1's end");
    };
    /** Row 1's menu (left-tabs.ts), opened as its right-click does: on row 1 by its own opener; on the hidden row (no
     *  row 1) by a right-click on the empty part of Zotero's toolbar (bm-layouts.ts). */
    const rowMenu = async () => {
        const row1 = row1Of(bar());
        if (row1) await wv._wvLtMenuOpen(win, row1, { screenX: 0, screenY: 0, preventDefault() {}, stopPropagation() {} });
        else bar().dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, screenX: 10, screenY: 10 }));
        return wvT.waitFor(() => { const m = doc.getElementById("wv-lt-menu"); return m && m.state === "open" ? m : null; }, 4000, 50);
    };
    const closeRowMenu = async () => {
        const m = doc.getElementById("wv-lt-menu");
        if (m && m.state !== "closed") { try { m.hidePopup(); } catch (e) {} await wvT.waitFor(() => m.state === "closed" || null, 2000, 50); }
    };
    const command = (mi) => {
        const ev = doc.createEvent("XULCommandEvent");
        ev.initCommandEvent("command", true, true, win, 0, false, false, false, false, 0, null, 0);
        mi.dispatchEvent(ev);
    };
    const ppTab = () => ZT._tabs.find(t => String(t.type).startsWith("wvpeople")) || null;
    const libTab = () => ZT._tabs.find(t => String(t.type).startsWith("library"));
    const separateAll = () => { for (const s of (win._wvTSplits || []).slice()) { try { wv._wvTabSplitSeparate(win, s.id); } catch (e) {} } };
    const accent = () => {
        const blue = win.getComputedStyle(doc.documentElement).getPropertyValue("--accent-blue").trim();
        assert.ok(blue, "fixture: Zotero's accent blue");
        const probe = doc.createElementNS("http://www.w3.org/1999/xhtml", "span");
        probe.style.color = blue; doc.documentElement.appendChild(probe);
        const want = win.getComputedStyle(probe).color; probe.remove();
        return want;
    };
    const rightClick = (el) => {
        const ev = new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, composed: true, button: 2, screenX: 200, screenY: 200 });
        el.dispatchEvent(ev);
        return ev;
    };
    const openMenu = () => wvT.waitFor(() => { const m = doc.getElementById(MENU); return m && m.state === "open" ? m : null; }, 4000, 50);
    const closeMenu = async () => {
        const m = doc.getElementById(MENU);
        if (m && m.state !== "closed") { try { m.hidePopup(); } catch (e) {} await wvT.waitFor(() => m.state === "closed" || null, 2000, 50); }
    };
    const fresh = async () => {
        separateAll();
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { ZT.select(libTab().id); } catch (e) {}
        await sleep(300);
    };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvPpTbWire", "_wvPpTbApplyAll", "_wvPpTbCommand", "_wvPpTbRemove", "_wvPeopleTabOpen", "_wvPeopleTabClose",
            "_wvTabSplitOf", "_wvTabSplitSeparate", "_wvMainWires", "_wvUnwireMainEntry", "_wvWireMainEntry",
            "_wvBmLayoutHasStrip", "_wvLtMenuOpen"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document; ZT = win.Zotero_Tabs;
        lib = wvT.lib();
        // Without row 1: the v125 layout (set explicitly), the Feeds tab off; Researchers, the split view and the
        // button's own pref on; the Bookmarks Toolbar at its default (shown).
        prefSet(LAYOUT, "v125");
        prefSet(FEEDS, false); // off: set false (on by default since 2026-12-06)
        prefSet(TB_SHOWN, undefined);
        prefSet("weavero.enablePeople", true);
        prefSet("weavero.enableSplitView", true);
        prefSet(PREF, undefined);
        await fresh();
        assert.ok(await wvT.waitFor(() => btnIn(), 8000, 50), "the button, Researchers on");
    });

    after(async function () {
        if (!wv || !doc) return;   // the before hook failed first: nothing to put back
        await closeMenu();
        await fresh();
        prefsBack();
        for (const [cp, w] of widths.splice(0).reverse()) { try { cp.style.width = w; } catch (e) {} }
    });

    it("a wiring-table entry of its own, run per library view once the pane's views exist, with its own undo", function () {
        const e = wv._wvMainWires().find(x => x.id === "people-toolbar-button");
        assert.ok(e, "the entry");
        assert.strictEqual(e.on, "both");
        assert.isTrue(!!e.views && !!e.perView, "views + perView: " + JSON.stringify({ views: e.views, perView: e.perView }));
        assert.isFunction(e.unwire, "its undo (ADR-0001): the button and its menu go");
        const ids = wv._wvMainWires().map(x => x.id);
        assert.isAbove(ids.indexOf("people-toolbar-button"), ids.indexOf("bookmarks-toolbar-button"), "after the Bookmarks button's entry");
    });

    // Until the column's tabs (left-tabs.ts): "sits right after Bookmarks, after New Collection". Until
    // 1.3.0-lefttabs.2 the tabs took it into their strip; since then never (MJT 2026-12-05); with row 1 it goes to
    // row 1's end (the test after this one), without one as before.
    it("without a view switch (the v125 layout): right after Bookmarks, which follows New Collection; the Researchers tab's person in Zotero's accent blue; the tab's name as its tooltip", async function () {
        const b = btnIn();
        assert.ok(b, "the button");
        assert.strictEqual(b.localName, "toolbarbutton");
        assert.include(b.className, "zotero-tb-button");
        const bm = bmBtn();
        assert.ok(bm, "fixture: Weavero's Bookmarks button (library bookmarks on, the default)");
        assert.isNull(strip(), "fixture: no view switch in the v125 layout, the Feeds tab off");
        assert.isFalse(wv._wvBmLayoutHasStrip(), "fixture: the registry says no switch");
        assert.strictEqual(placeOf(), "after bookmarks", "its place without a switch");
        assert.strictEqual(bm.nextElementSibling, b, "right after Bookmarks");
        assert.strictEqual(bm.previousElementSibling, newColl(), "which follows New Collection");
        assert.isFalse(b.classList.contains("wv-pp-tb-apart"), "not set apart (that is \"pane-end\"'s)");
        assert.strictEqual(allBtns().length, 1, "one button in the window (one library view)");
        assert.strictEqual(b.getAttribute("tooltiptext"), "Researchers", "the tab's name as the tooltip");
        assert.strictEqual(b.getAttribute("aria-label"), "Researchers", "and the accessible name");
        const cs = win.getComputedStyle(b);
        assert.match(cs.listStyleImage, /^url\("data:image\/svg\+xml,/, "a drawn icon");
        const icon = await wvT.waitFor(() => b.querySelector(".toolbarbutton-icon"), 3000, 50);
        const ics = win.getComputedStyle(icon || b);
        assert.strictEqual(ics.fill, accent(), "Zotero's accent blue, as the tab's icon and the Info section's mark");
        // Without it the picture's context-fill never sees that fill (backlinks.spec.js's
        // annotation icons drew black).
        assert.include(ics.getPropertyValue("-moz-context-properties"), "fill", "the fill reaches the picture");
        // The Researchers tab's own person, filled, drawn to 20 px for the toolbar (the
        // size of Zotero's toolbar icons) and to 16 px for the tab (MJT 2026-11-27,
        // "Larger and filled"; people.ts wvPpSolid). Until then both drew the same
        // outline, and this compared the two pictures for equality.
        const t = wv._wvPeopleTabOpen(win, { select: false });
        assert.ok(t, "the tab");
        const tabIcon = await wvT.waitFor(() => doc.querySelector('#tab-bar-container .tab[data-id="' + t.id + '"] .tab-icon'), 3000, 50);
        if (tabIcon) {
            const pic = (u) => decodeURIComponent(String(u).replace(/^url\("data:image\/svg\+xml,/, "").replace(/"\)$/, ""));
            const bp = pic(cs.listStyleImage), tp = pic(win.getComputedStyle(tabIcon).backgroundImage);
            assert.include(bp, 'width="20" height="20"', "the button's person at the toolbar's 20 px: " + bp);
            assert.include(tp, 'width="16" height="16"', "the tab's at 16 px: " + tp);
            for (const p of [bp, tp]) assert.match(p, /<g fill="context-fill"><circle [^>]+\/><path [^>]+\/><\/g>/, "the filled person: " + p);
        }
        await fresh();
        if (!doc.hidden) {
            // The toolbar's 8-px rhythm after Bookmarks.
            const gap = Math.round(b.getBoundingClientRect().left - bm.getBoundingClientRect().right);
            assert.strictEqual(gap, 8, "the toolbar's 8-px rhythm");
        }
    });

    // MJT 2026-12-07 ~17:5x on citetab.11 (layout D, arrow at row 1's empty end before Bookmarks ▾): "I want to put the
    // researchers icon here. With option to hide it also."; window "Row 1 end, trial ends (Recommended)".
    it("layout D, by default: at row 1's end, right before Bookmarks ▾; the Bookmarks Toolbar hidden, the v1.2.5 place after Bookmarks ▾; shown again, row 1's end; the tabs layout, row 1's end too, never in the switch; the button's pref and the entry's undo in each", async function () {
        this.timeout(120000);
        assert.isFalse(Services.prefs.getBranch("extensions.zotero.").prefHasUserValue(PREF), "fixture: the button's pref at its default");
        await wvT.withPref(LAYOUT, "button", async () => {
            assert.ok(await wvT.waitFor(() => atRow1() === "ok" || null, 8000, 50), "layout D: at row 1's end: " + atRow1());
            assert.ok(row1Of(bar()).querySelector(":scope > .wv-bm-tb-button"), "fixture: layout D's Bookmarks ▾ on row 1");
            await checkRow1("layout D");
            await wvT.withPref(TB_SHOWN, false, async () => {
                assert.ok(await wvT.waitFor(() => (!row1Of(bar()) && placeOf() === "after bookmarks") || null, 8000, 50),
                    "the toolbar hidden: the v1.2.5 place, right after Bookmarks ▾: " + placeOf());
                assert.isFalse(btnIn().classList.contains("wv-pp-tb-apart"), "hidden: not set apart");
                assert.strictEqual(allBtns().length, 1, "hidden: one button in the window");
            });
            assert.ok(await wvT.waitFor(() => atRow1() === "ok" || null, 8000, 50), "shown again: row 1's end: " + atRow1());
            await rowEach("layout D");
        });
        await wvT.withPref(LAYOUT, "tabs", async () => {
            assert.ok(await wvT.waitFor(() => (strip() && atRow1() === "ok") || null, 8000, 50), "the tabs layout: row 1's end, after the switch: " + atRow1());
            assert.isNull(strip().querySelector("#" + ID), "never in the switch");
            await checkRow1("the tabs layout");
            await rowEach("the tabs layout");
        });
        assert.ok(await wvT.waitFor(() => (!strip() && placeOf() === "after bookmarks") || null, 8000, 50), "the v125 layout again: after Bookmarks: " + placeOf());
    });

    it("row 1's menu: a \"Researchers Button\" check entry right after \"Bookmarks Toolbar\", checked; unchecked, the button goes; on the hidden row's menu too; checked, back; Researchers off, no entry", async function () {
        this.timeout(120000);
        await wvT.withPref(LAYOUT, "button", async () => {
            assert.ok(await wvT.waitFor(() => atRow1() === "ok" || null, 8000, 50), "fixture: layout D, the button at row 1's end: " + atRow1());
            let m = await rowMenu();
            assert.ok(m, "row 1's menu open");
            let mi = m.querySelector("#wv-lt-mi-researchers-button");
            assert.ok(mi, "the entry");
            assert.strictEqual(mi.getAttribute("type"), "checkbox", "a check entry");
            assert.strictEqual(mi.getAttribute("checked"), "true", "checked: the button is shown");
            assert.strictEqual(mi.getAttribute("label"), "Researchers Button");
            const tbi = m.querySelector("#wv-lt-mi-bm-toolbar");
            assert.ok(tbi, "fixture: the Bookmarks Toolbar entry");
            assert.strictEqual(tbi.nextElementSibling, mi, "right after \"Bookmarks Toolbar\"");
            command(mi);
            assert.ok(await wvT.waitFor(() => Zotero.Prefs.get(PREF) === false || null, 5000, 50), "unchecked: the button's pref off");
            assert.ok(await wvT.waitFor(() => !allBtns().length || null, 5000, 50), "no button");
            await closeRowMenu();
            // The hidden row's menu, the same builder: unchecked there; checked, the button back at the v1.2.5 place.
            await wvT.withPref(TB_SHOWN, false, async () => {
                assert.ok(await wvT.waitFor(() => !row1Of(bar()) || null, 8000, 50), "fixture: the toolbar hidden");
                m = await rowMenu();
                assert.ok(m, "the hidden row's menu open");
                mi = m.querySelector("#wv-lt-mi-researchers-button");
                assert.ok(mi, "the entry there too");
                assert.notStrictEqual(mi.getAttribute("checked"), "true", "unchecked there");
                command(mi);
                assert.ok(await wvT.waitFor(() => Zotero.Prefs.get(PREF) !== false || null, 5000, 50), "checked: the pref on");
                assert.ok(await wvT.waitFor(() => placeOf() === "after bookmarks" || null, 5000, 50), "the button back, at the v1.2.5 place: " + placeOf());
                await closeRowMenu();
            });
            assert.ok(await wvT.waitFor(() => atRow1() === "ok" || null, 8000, 50), "row 1 back: the button at its end: " + atRow1());
            await wvT.withPref("weavero.enablePeople", false, async () => {
                assert.ok(await wvT.waitFor(() => !allBtns().length || null, 5000, 50), "fixture: Researchers off");
                m = await rowMenu();
                assert.ok(m, "row 1's menu open");
                assert.isNull(m.querySelector("#wv-lt-mi-researchers-button"), "Researchers off: no entry");
                assert.ok(m.querySelector("#wv-lt-mi-bm-toolbar"), "the Bookmarks Toolbar entry stays");
                await closeRowMenu();
            });
        });
        try { Zotero.Prefs.clear(PREF); } catch (e) {}
    });

    // Zotero hides New Collection in a collapsed collections pane, as it "may show on
    // top of 'New Item'" (_toolbar.scss); the buttons after it must not show there either.
    it("the collections pane collapsed: the button is not drawn; open again, it is", async function () {
        if (typeof wv._wvCollectionsPaneToggle !== "function") wvT.absent("plugin._wvCollectionsPaneToggle");
        const pane = () => { const v = win.ZoteroPane.libraryView; return (v && typeof v.getElement === "function") ? v.getElement("zotero-collections-pane") : doc.getElementById("zotero-collections-pane"); };
        const drawn = (el) => { const r = el.getBoundingClientRect(); const cs = win.getComputedStyle(el); return cs.visibility === "visible" && cs.display !== "none" && r.width > 0 && r.height > 0; };
        const wasCollapsed = pane().hasAttribute("collapsed");
        try {
            if (!wasCollapsed) wv._wvCollectionsPaneToggle(win);
            assert.ok(await wvT.waitFor(() => pane().hasAttribute("collapsed"), 3000, 50), "collapsed");
            await sleep(150);
            assert.isFalse(drawn(btnIn()), "not drawn: " + JSON.stringify(btnIn().getBoundingClientRect()) + " " + win.getComputedStyle(btnIn()).visibility);
        }
        finally {
            if (pane().hasAttribute("collapsed") !== wasCollapsed) wv._wvCollectionsPaneToggle(win);
        }
        if (!wasCollapsed && !doc.hidden) {
            await sleep(150);
            assert.isTrue(drawn(btnIn()), "drawn again");
        }
    });

    it("a click opens this window's Researchers tab; again, it selects the same tab", async function () {
        await fresh();
        assert.isNull(ppTab(), "no tab to start with");
        btnIn().doCommand();
        const t = await wvT.waitFor(() => (ppTab() && ZT.selectedID === ppTab().id ? ppTab() : null), 5000, 50);
        assert.ok(t, "opened and selected");
        ZT.select(libTab().id); await sleep(300);
        btnIn().doCommand();
        assert.ok(await wvT.waitFor(() => ZT.selectedID === t.id, 5000, 50), "selected again");
        assert.strictEqual(ZT._tabs.filter(x => String(x.type).startsWith("wvpeople")).length, 1, "the same tab, one per window");
        await fresh();
    });

    it("Ctrl/Cmd+click opens it beside the library in a split view; a middle click leaves the library on screen; Shift+click is the plain open", async function () {
        await fresh();
        const mac = !!Zotero.isMac;
        const L = libTab();
        await wv._wvPpTbCommand(win, btnIn(), { button: 0, ctrlKey: !mac, metaKey: mac, shiftKey: false, altKey: false });
        const P = await wvT.waitFor(() => ppTab(), 5000, 50);
        assert.ok(P, "opened");
        const s = await wvT.waitFor(() => wv._wvTabSplitOf(win, P.id), 5000, 50);
        assert.ok(s, "in a split");
        assert.include([s.left, s.right], L.id, "beside the library");
        assert.strictEqual(ZT.selectedID, P.id, "Researchers selected");
        await fresh();
        assert.isNull(ppTab(), "closed again");
        // A middle click: Zotero's toolbar buttons get no command for it -- an auxclick.
        btnIn().dispatchEvent(new win.MouseEvent("auxclick", { bubbles: true, cancelable: true, button: 1 }));
        const P2 = await wvT.waitFor(() => ppTab(), 5000, 50);
        assert.ok(P2, "a middle click opens it");
        assert.strictEqual(ZT.selectedID, L.id, "in the background: the library stays");
        const nWins = Zotero.getMainWindows().length;
        await wv._wvPpTbCommand(win, btnIn(), { button: 0, ctrlKey: false, metaKey: false, shiftKey: true, altKey: false });
        assert.ok(await wvT.waitFor(() => ZT.selectedID === P2.id, 5000, 50), "Shift+click: selected in this window");
        assert.isNotOk(wv._wvTabSplitOf(win, P2.id), "no split");
        assert.strictEqual(Zotero.getMainWindows().length, nWins, "no new window");
        await fresh();
    });

    // Bookmarks off takes the Bookmarks button with it, and the tabs layout's switch and row 1 too (bookmarks-pane.ts
    // _wvBmpOn, bm-layouts.ts _wvBmLayoutHasStrip): the button goes back after New Collection; Bookmarks back, after
    // the Bookmarks button again (the v125 layout), or at row 1's end.
    it("Bookmarks off: right after New Collection; Bookmarks back, it goes back to its place", async function () {
        await wvT.withPref("weavero.enableLibraryBookmarks", false, async () => {
            assert.ok(await wvT.waitFor(() => !bmBtn() && !strip(), 5000, 50), "no Bookmarks button, no tab strip");
            assert.strictEqual(btnIn().previousElementSibling, newColl(), "after New Collection");
            // Built where Bookmarks is absent.
            wv._wvPpTbRemove(win);
            assert.isNull(btnIn(), "gone");
            wv._wvPpTbWire(win);
            assert.ok(btnIn(), "built again");
            assert.strictEqual(btnIn().previousElementSibling, newColl(), "after New Collection");
        });
        assert.ok(await wvT.waitFor(() => bmBtn() && !strip(), 5000, 50), "Bookmarks back, no switch (the v125 layout)");
        assert.strictEqual(bmBtn().previousElementSibling, newColl(), "New Collection, Bookmarks");
        assert.ok(await wvT.waitFor(() => placed() || null, 5000, 50), "Researchers at its place: " + placeOf());
        assert.strictEqual(bmBtn().nextElementSibling, btnIn(), "then Researchers");
        // The tabs layout: Bookmarks off takes the switch and row 1 away, the button goes after New Collection.
        // The Feeds tab set off again under the tabs layout: false set in v125 (before()) is no user value where
        // the layout's default is false too, and the tabs' default (on) would keep a [Collections][Feeds] switch.
        await wvT.withPref(LAYOUT, "tabs", () => wvT.withPref(FEEDS, false, async () => {
            assert.ok(await wvT.waitFor(() => atRow1() === "ok" || null, 8000, 50), "fixture: the switch, the button at row 1's end: " + atRow1());
            await wvT.withPref("weavero.enableLibraryBookmarks", false, async () => {
                assert.ok(await wvT.waitFor(() => (!strip() && placeOf() === "after new collection") || null, 5000, 50),
                    "the tabs layout without Bookmarks: no switch, the button after New Collection: " + placeOf());
                assert.isFalse(btnIn().classList.contains("wv-pp-tb-apart"), "not set apart without the switch");
                assert.strictEqual(allBtns().length, 1, "one button in the window");
            });
            assert.ok(await wvT.waitFor(() => atRow1() === "ok" || null, 8000, 50), "Bookmarks back: the switch, the button at row 1's end again: " + atRow1());
        }));
        assert.ok(await wvT.waitFor(() => (!strip() && placeOf() === "after bookmarks") || null, 8000, 50), "the v125 layout again: after Bookmarks: " + placeOf());
    });

    it("right-click -> Hide Researchers Button: the pref off, no button in any main window; the pref on, back in each, live", async function () {
        // Zotero's own new window on Zotero 11, Weavero's on Zotero 9/10 (000-helpers.spec.js).
        const w2 = await wvT.openMainWindow();
        assert.ok(w2, "a second main window");
        try { win.focus(); } catch (e) {}
        try {
            assert.ok(await wvT.waitFor(() => (w2.ZoteroPane && w2.ZoteroPane.itemsView && w2.ZoteroPane.collectionsView && btnIn(w2)) || null, 30000, 150), "the second window has its button");
            const ev = rightClick(btnIn());
            const menu = await openMenu();
            assert.ok(menu, "the right-click opens the button's menu");
            assert.isTrue(ev.defaultPrevented, "and claims the event");
            const items = Array.from(menu.querySelectorAll("menuitem")).filter(x => !x.hidden);
            assert.strictEqual(items.length, 1, "one entry");
            assert.strictEqual(items[0].getAttribute("label"), "Hide Researchers Button");
            items[0].doCommand();
            assert.ok(await wvT.waitFor(() => Zotero.Prefs.get(PREF) === false || null, 5000, 50), "the pref goes off");
            assert.ok(await wvT.waitFor(() => (!allBtns(win).length && !allBtns(w2).length) || null, 5000, 50), "no button in either window");
            await closeMenu();
            wv._wvPpTbWire(w2);
            assert.strictEqual(allBtns(w2).length, 0, "the wiring adds none while the pref is off");
            Zotero.Prefs.set(PREF, true);
            assert.ok(await wvT.waitFor(() => (btnIn(win) && btnIn(w2)) || null, 5000, 50), "back in both windows, without a reload");
            for (const w of [win, w2]) assert.isTrue(placed(w), "at its place: " + placeOf(w));
            // Layout D: each window's own button at its own row 1's end.
            await wvT.withPref(LAYOUT, "button", async () => {
                assert.ok(await wvT.waitFor(() => (atRow1(win) === "ok" && atRow1(w2) === "ok") || null, 15000, 100),
                    "layout D: each window's button at its row 1's end: " + atRow1(win) + " / " + atRow1(w2));
            });
        }
        finally {
            await closeMenu();
            try { w2.close(); } catch (e) {}
            await wvT.waitFor(() => !Zotero.getMainWindows().includes(w2) || null, 10000, 100);
            try { win.focus(); } catch (e) {}
            await wvT.settleSecondaryWindows();
        }
    });

    it("Researchers off: no button, whatever the button's own pref says; on again, it is back", async function () {
        await wvT.withPref("weavero.enablePeople", false, async () => {
            assert.ok(await wvT.waitFor(() => !allBtns().length || null, 5000, 50), "gone with Researchers");
            assert.isNull(doc.getElementById("wv-pp-tb-style"), "and its sheet");
            Zotero.Prefs.set(PREF, true);
            wv._wvPpTbWire(win);
            wv._wvPpTbApplyAll();
            assert.strictEqual(allBtns().length, 0, "the button's pref alone brings nothing");
        });
        assert.ok(await wvT.waitFor(() => btnIn(), 5000, 50), "back with Researchers");
        try { Zotero.Prefs.clear(PREF); } catch (e) {}
    });

    it("every library tab's collections toolbar has its own (Zotero 11's library tabs; Zotero 10's one pane)", async function () {
        const T = win.Zotero_Tabs;
        if (!wvT.nativeWindows() || typeof win.ZoteroPane.newLibraryTab !== "function") {
            assert.strictEqual(allBtns().length, 1, "Zotero 10: the one collections pane's");
            return;
        }
        const first = T.selectedID;
        const had = new Set(T._tabs.map(t => t.id));
        await win.ZoteroPane.newLibraryTab();
        const tab = await wvT.waitFor(() => T._tabs.find(t => !had.has(t.id) && String(t.type).startsWith("library")) || null, 10000);
        assert.ok(tab, "a second library tab");
        try {
            T.select(tab.id);
            const view = await wvT.waitFor(() => { const v = win.ZoteroPane.getLibraryView(tab.id); return v && v.loaded && v.collectionsView ? v : null; }, 15000);
            assert.ok(view, "its view");
            const b2 = await wvT.waitFor(() => { const tb = view.getElement("zotero-collections-toolbar"); return tb ? tb.querySelector(":scope > #" + ID + ", :scope > .wv-lt-strip > #" + ID) : null; }, 10000, 100);
            assert.ok(b2, "a button in its own toolbar");
            assert.strictEqual(btnIn(), b2, "fixture: the tab's view is the one on screen");
            assert.isTrue(placed(), "after Bookmarks, or New Collection: " + placeOf());
            assert.strictEqual(placeOf(), "after bookmarks", "after its own Bookmarks button (the v125 layout)");
            assert.strictEqual(allBtns().length, 2, "one per library tab");
            // Layout D and the tabs layout: one at each view's row 1's end.
            for (const layout of ["button", "tabs"]) {
                await wvT.withPref(LAYOUT, layout, async () => {
                    assert.lengthOf(lib.wvViewEls(doc, "zotero-collections-toolbar"), 2, "fixture: two library views");
                    assert.ok(await wvT.waitFor(() => atRow1() === "ok" || null, 8000, 50), layout + ": one at each view's row 1's end: " + atRow1());
                    if (layout === "button") await checkRow1("layout D, the second library tab");
                });
            }
            assert.ok(await wvT.waitFor(() => (btnIn() && placed()) || null, 8000, 50), "the v125 layout again: after Bookmarks: " + placeOf());
            assert.strictEqual(btnIn().parentNode, view.getElement("zotero-collections-toolbar"), "fixture: the second view's own button");
            btnIn().doCommand();
            assert.ok(await wvT.waitFor(() => ppTab() && T.selectedID === ppTab().id, 5000, 50), "its click opens the window's Researchers tab");
        }
        finally {
            try { T.select(first); } catch (e) {}
            try { T.close(tab.id); } catch (e) {}
            // Zotero unregisters the closed tab's view at once and drops its deck child on a timeout
            // (tabs.js close): wait for both, so no view of this test is left for a later spec.
            await wvT.waitFor(() => !win.ZoteroPane.getLibraryView(tab.id) && !doc.getElementById(tab.id), 8000);
            await fresh();
        }
        assert.isNotOk(T._tabs.some(t => t.id === tab.id), "the second library tab closed");
        assert.isNotOk(win.ZoteroPane.getLibraryView(tab.id), "its view unregistered");
        assert.isNotOk(doc.getElementById(tab.id), "its view out of the document");
    });

    it("the entry's undo leaves no button and no menu; wired again, it is back; a button of another instance is built again", async function () {
        rightClick(btnIn());
        assert.ok(await openMenu(), "the menu exists");
        await closeMenu();
        assert.isTrue(wv._wvUnwireMainEntry(win, "people-toolbar-button"), "the entry declares its undo");
        assert.strictEqual(allBtns().length, 0, "no button");
        assert.isNull(doc.getElementById(MENU), "no menu");
        assert.isNull(doc.getElementById("wv-pp-tb-style"), "no sheet");
        assert.isTrue(wv._wvWireMainEntry(win, "people-toolbar-button"), "wired again, as the table does");
        const b = btnIn();
        assert.ok(b, "the wiring brings it back");
        assert.isTrue(placed(), "in its place: " + placeOf());
        b.setAttribute("data-wv-tag", "another-instance");
        wv._wvPpTbWire(win);
        assert.notStrictEqual(btnIn(), b, "replaced");
        assert.strictEqual(allBtns().length, 1, "one button");
        // The same instance again: nothing moves.
        const same = btnIn();
        wv._wvPpTbWire(win);
        assert.strictEqual(btnIn(), same, "idempotent");
    });
});
