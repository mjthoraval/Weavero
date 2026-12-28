/* global describe, it, before, after, assert, Zotero, Services, wvT */
// The left-pane tabs' ORDER (plan work/left-tabs-lock-plan-2026-12-06.md, step 2; MJT approved 2026-12-06):
// - a strip button dragged along the strip reorders the tabs (its own drag type, `weavero/left-tab`), as Zotero's
//   side navigation drags its buttons (itemPaneSidenav.js handleButtonDragStart / handleButtonDrop), with Zotero's
//   2-px accent drop indicator (_itemPaneSidenav.scss .drop-indicator);
// - the strip's right-click menu: Move Tab Left / Move Tab Right / Reset Tab Order (Zotero's wording: "Move Column
//   Left", "Reset Section Order", zotero.ftl), each hidden where it can do nothing, as Zotero's side navigation menu;
// - one order for every window, `weavero.leftTabs.order` ("" = the default), the strip rebuilt in every window when
//   it changes (by hand too); a tab that is off keeps its slot (src/lib/left-tab-order.ts, unit-tested);
// - the keyboard's arrows follow the strip's order;
// - a drop of Zotero objects on the Bookmarks tab still bookmarks (the coexist row of the plan's table).
// The pure order logic: test/unit/left-tab-order.unit.ts.
//
// Written UNRUN (6 Dec, ★ Weavero 3: no Zotero runner on this PC): run it on linux-a with
// `WV_TEST_ENTRIES=test/left-tabs-order.spec.js` (Z11, then Z10) before relying on it.

describe("Weavero — the left-pane tabs' order", function () {
    this.timeout(120000);
    let wv, win, doc, lib, stateWas = null;
    const LAYOUT = "weavero.bookmarksLayout";
    const FEEDS = "weavero.leftTabFeeds";
    const ORDER = "weavero.leftTabs.order";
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
    const hasOrder = () => Services.prefs.getBranch("extensions.zotero.").prefHasUserValue(ORDER);
    const bar = () => lib.wvViewEl(doc, "zotero-collections-toolbar");
    const colPane = () => lib.wvViewEl(doc, "zotero-collections-pane");
    const strip = () => bar().closest("[id^='zotero-collections-pane']").querySelector(":scope > .wv-lt-bar > .wv-lt-strip");
    const tabs = () => Array.from(strip().querySelectorAll(":scope > .wv-lt-tab")).map(b => b.getAttribute("data-wv-lt-tab"));
    const tab = (t) => strip().querySelector(":scope > .wv-lt-tab-" + t);
    const mode = () => colPane().getAttribute("data-wv-bmp-mode");
    const R = (el) => el.getBoundingClientRect();
    const settle = async (pred, what, ms = 6000) => {
        const ok = await wvT.waitFor(() => { try { return pred() || null; } catch (e) { return null; } }, ms, 50);
        assert.ok(ok, what);
    };
    const orderIs = async (want, what) => {
        await settle(() => tabs().join(",") === want.join(","), what + ": the strip reads " + want.join(",") + " (it reads " + (() => { try { return tabs().join(","); } catch (e) { return "no strip"; } })() + ")");
    };
    const collectionsTab = async () => {
        wv._wvBmpRestore(win, null);
        await settle(() => mode() === "coll", "fixture: the Collections tab");
    };
    const defaultOrder = async () => {
        try { Zotero.Prefs.clear(ORDER); } catch (e) {}
        await orderIs(["collections", "bookmarks", "feeds"], "fixture: the default order");
    };
    const menu = () => doc.getElementById("wv-lt-menu");
    const mi = (k) => menu() && menu().querySelector(":scope > #wv-lt-mi-" + k);
    // wvSetBoolAttr writes "true" or removes the attribute (lib/dom.ts): presence is the state on both Zoteros.
    const shown = (el) => !!el && !el.hasAttribute("hidden");
    /** The strip's menu opened on tab `t` (a right-click), its entries built. */
    const openMenu = async (t) => {
        const b = tab(t);
        const r = R(b);
        b.dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2,
            clientX: r.left + 4, clientY: r.top + 4, screenX: win.mozInnerScreenX + r.left + 4, screenY: win.mozInnerScreenY + r.top + 4 }));
        await settle(() => menu() && menu().state === "open", "the menu opens on a right-click of " + t);
    };
    const closeMenu = async () => {
        const m = menu();
        if (m && m.state !== "closed") { m.hidePopup(); await settle(() => m.state === "closed", "the menu closes"); }
    };
    /** A drag of tab `t` dropped on the strip at `x` (client px): dragstart on the button, dragover and drop on the
     *  button under `x`. Returns the dragover event. */
    const dragTo = (t, x) => {
        const dt = new win.DataTransfer();
        const src = tab(t);
        src.dispatchEvent(new win.DragEvent("dragstart", { bubbles: true, cancelable: true, dataTransfer: dt }));
        const under = Array.from(strip().querySelectorAll(":scope > .wv-lt-tab")).find(b => R(b).left <= x && x < R(b).right) || strip();
        const y = R(src).top + R(src).height / 2;
        const over = new win.DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: dt, clientX: x, clientY: y });
        under.dispatchEvent(over);
        const indicator = strip().querySelector(":scope > .wv-lt-dropmark");
        const ind = indicator && !indicator.hasAttribute("hidden") && win.getComputedStyle(indicator).display !== "none";
        under.dispatchEvent(new win.DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt, clientX: x, clientY: y }));
        src.dispatchEvent(new win.DragEvent("dragend", { bubbles: true, cancelable: true, dataTransfer: dt }));
        return { over, ind };
    };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        lib = wvT.lib();
        for (const m of ["_wvLtEnsure", "_wvLtViews", "_wvLtMoveTab", "_wvLtResetOrder", "_wvBmpRestore",
            "_wvBmpCapture", "_wvBmpOn", "_bmDropAdd"]) wvT.method(m);
        win = Zotero.getMainWindow();
        doc = win.document;
        prefSet(ORDER, undefined);
        prefSet(LAYOUT, "tabs");
        prefSet(FEEDS, true);
        assert.isTrue(wv._wvBmpOn(), "fixture: the tabs layout shows a list");
        assert.deepEqual(wv._wvLtViews(), ["collections", "bookmarks", "feeds"], "fixture: three tabs, the default order");
        stateWas = wv._wvBmpCapture(win) || null;
        await collectionsTab();
        await orderIs(["collections", "bookmarks", "feeds"], "fixture: the strip");
    });

    after(async function () {
        if (!wv || !doc) return;
        try { await closeMenu(); } catch (e) {}
        try { wv._wvBmpRestore(win, stateWas); } catch (e) {}
        prefsBack();
    });

    it("the order is one pref: a value set by hand reorders the strip (views and keyboard), a cleared one gives the default back", async () => {
        await defaultOrder();
        Zotero.Prefs.set(ORDER, "feeds,collections,bookmarks");
        await orderIs(["feeds", "collections", "bookmarks"], "the pref set by hand");
        assert.deepEqual(wv._wvLtViews(), ["feeds", "collections", "bookmarks"], "_wvLtViews in strip order");
        assert.equal(mode(), "coll", "a reorder switches no tab");
        assert.isTrue(tab("collections").hasAttribute("selected"), "the active tab stays pressed after the rebuild");
        // The keyboard follows the strip: the next arrow from the first tab goes to the second, in the new order.
        tab("feeds").focus();
        tab("feeds").dispatchEvent(new win.KeyboardEvent("keydown", { key: /** @type {any} */ (Zotero).arrowNextKey, bubbles: true, cancelable: true }));
        assert.equal(doc.activeElement, tab("collections"), "the next arrow from Feeds (first) reaches Collections");
        tab("collections").dispatchEvent(new win.KeyboardEvent("keydown", { key: "End", bubbles: true, cancelable: true }));
        assert.equal(doc.activeElement, tab("bookmarks"), "End reaches Bookmarks (last)");
        Zotero.Prefs.clear(ORDER);
        await orderIs(["collections", "bookmarks", "feeds"], "the pref cleared");
    });

    it("a tab that is off keeps its slot: Feeds first, off, on again -> first again", async () => {
        await defaultOrder();
        Zotero.Prefs.set(ORDER, "feeds,collections,bookmarks");
        await orderIs(["feeds", "collections", "bookmarks"], "Feeds first");
        Zotero.Prefs.set(FEEDS, false);
        await orderIs(["collections", "bookmarks"], "Feeds off");
        Zotero.Prefs.set(FEEDS, true);
        await orderIs(["feeds", "collections", "bookmarks"], "Feeds on again, in its slot");
        await defaultOrder();
    });

    it("the menu: Move Tab Left / Move Tab Right / Reset Tab Order, each hidden where it can do nothing; each acts and the pref follows", async () => {
        await defaultOrder();
        await openMenu("collections");
        assert.isFalse(shown(mi("left")), "first tab: no Move Tab Left");
        assert.isTrue(shown(mi("right")), "first tab: Move Tab Right");
        assert.isFalse(shown(mi("reset")), "the default order: no Reset Tab Order");
        assert.equal(mi("right").getAttribute("data-l10n-id"), "weavero-lt-menu-move-right", "the entry's message");
        mi("right").doCommand();
        await orderIs(["bookmarks", "collections", "feeds"], "Move Tab Right on Collections");
        assert.equal(Zotero.Prefs.get(ORDER), "bookmarks,collections,feeds", "the pref holds the order");
        await closeMenu();

        await openMenu("feeds");
        assert.isTrue(shown(mi("left")), "last tab: Move Tab Left");
        assert.isFalse(shown(mi("right")), "last tab: no Move Tab Right");
        assert.isTrue(shown(mi("reset")), "a changed order: Reset Tab Order");
        mi("left").doCommand();
        await orderIs(["bookmarks", "feeds", "collections"], "Move Tab Left on Feeds");
        await closeMenu();

        await openMenu("bookmarks");
        assert.isTrue(shown(mi("reset")), "Reset Tab Order");
        mi("reset").doCommand();
        await orderIs(["collections", "bookmarks", "feeds"], "Reset Tab Order");
        assert.isFalse(hasOrder(), "reset clears the pref (no user value)");
        await closeMenu();
    });

    it("a drag along the strip: the accent drop mark while over it, the tab dropped there; a drop on its own place changes nothing", async () => {
        await defaultOrder();
        const first = R(tab("collections"));
        const res = dragTo("feeds", first.left + 2);
        assert.isTrue(res.over.defaultPrevented, "a tab dragged over the strip: taken");
        assert.isTrue(res.ind, "the drop mark shown during the dragover");
        await orderIs(["feeds", "collections", "bookmarks"], "Feeds dropped before Collections");
        assert.equal(Zotero.Prefs.get(ORDER), "feeds,collections,bookmarks", "the pref follows the drop");
        assert.isNull(strip().querySelector(":scope > .wv-lt-dropmark:not([hidden])"), "no drop mark left after the drop");
        // Its own place: right half of itself -> before the next one = where it is.
        const own = R(tab("feeds"));
        dragTo("feeds", own.left + own.width * 0.75);
        await wvT.sleep(300);   // fixed-wait: nothing is expected to change; give a rebuild the time to show
        assert.deepEqual(tabs(), ["feeds", "collections", "bookmarks"], "a drop on its own place: no change");
        // At the end: the right half of the last tab.
        const last = R(tab("bookmarks"));
        dragTo("feeds", last.left + last.width * 0.75);
        await orderIs(["collections", "bookmarks", "feeds"], "Feeds dropped at the end");
        assert.isFalse(hasOrder(), "back to the default order: the pref cleared");
    });

    it("an item drop on the Bookmarks tab still bookmarks; a tab drag over it is a reorder, never a bookmark", async () => {
        await defaultOrder();
        const own = Object.prototype.hasOwnProperty.call(wv, "_bmDropAdd");
        const orig = wv._bmDropAdd;
        const calls = [];
        wv._bmDropAdd = (...a) => { calls.push(a); };
        try {
            const dt = new win.DataTransfer();
            dt.setData("zotero/collection", "12345");
            const over = new win.DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: dt });
            tab("bookmarks").dispatchEvent(over);
            assert.isTrue(over.defaultPrevented, "a collection over the Bookmarks tab: taken");
            assert.isTrue(tab("bookmarks").classList.contains("wv-lt-drop"), "the Bookmarks tab marked as a drop target");
            assert.isNull(strip().querySelector(":scope > .wv-lt-dropmark:not([hidden])"), "no reorder mark for an item");
            tab("bookmarks").dispatchEvent(new win.DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt }));
            assert.deepEqual(calls, [["", "12345", "", ""]], "bookmarked");
            assert.deepEqual(tabs(), ["collections", "bookmarks", "feeds"], "no reorder");
            const b = R(tab("bookmarks"));
            dragTo("collections", b.left + b.width * 0.75);
            await orderIs(["bookmarks", "collections", "feeds"], "Collections dragged after Bookmarks");
            assert.lengthOf(calls, 1, "a tab drag bookmarks nothing");
            assert.isFalse(tab("bookmarks").classList.contains("wv-lt-drop"), "no bookmark-drop mark left");
        }
        finally {
            if (own) wv._bmDropAdd = orig; else delete wv._bmDropAdd;
            await defaultOrder();
        }
    });
});
