/* global describe, it, before, after, assert, Zotero, Services, wvT */
// The left-pane tabs' LOCK, phase 1: Bookmarks (plan work/left-tabs-lock-plan-2026-12-06.md, step 3; MJT
// approved 2026-12-06: "the same menu as the item pane: right-click a tab button and pick Lock at Top, Lock at
// Bottom or Unlock ... Each part has its own drag divider and remembers its height. Same padlock badge at the
// button's top or bottom end"):
// - the strip's menu on [Bookmarks]: Lock at Top / Lock at Bottom / Unlock (pane-lock.ts's messages), each hidden
//   where it does nothing; Collections and Feeds offer none yet (phase 2);
// - locked, the list is a PART of the tree's container (the dock's place A: the tags splitter keeps its two
//   neighbours), above or under the tree; the switching part shows the next unlocked view;
// - the part's header: its name, the padlock (a click unlocks), the list's magnifier and funnel at its end;
// - a divider drag sizes it, the height remembered (`weavero.leftTabLock.heights`); a short column folds it to
//   its header;
// - the padlock badge on the strip button, at its top or bottom end; a click on a locked button flashes the
//   part and switches nothing;
// - nothing locked by default; one setting for every window (`weavero.leftTabLock`).
// The pure logic: test/unit/left-tab-lock.unit.ts. Phase 2 (Collections and Feeds locked): left-tabs-twin.spec.js.
//
// Written UNRUN (6 Dec, ★ Weavero 3: no Zotero runner on this PC): run it on linux-a with
// `WV_TEST_ENTRIES=test/left-tabs-lock.spec.js` (Z11, then Z10) before relying on it.

describe("Weavero — the left-pane tabs' lock (Bookmarks)", function () {
    this.timeout(120000);
    let wv, win, doc, lib, stateWas = null;
    const LAYOUT = "weavero.bookmarksLayout";
    const FEEDS = "weavero.leftTabFeeds";
    const ORDER = "weavero.leftTabs.order";
    const LOCK = "weavero.leftTabLock";
    const HEIGHTS = "weavero.leftTabLock.heights";
    const kept = [];
    const branch = () => Services.prefs.getBranch("extensions.zotero.");
    const prefSet = (key, value) => {
        kept.push([key, branch().prefHasUserValue(key) ? Zotero.Prefs.get(key) : undefined]);
        if (value === undefined) { try { Zotero.Prefs.clear(key); } catch (e) {} }
        else Zotero.Prefs.set(key, value);
    };
    const prefsBack = () => {
        for (const [key, had] of kept.splice(0).reverse()) {
            try { if (had === undefined) Zotero.Prefs.clear(key); else Zotero.Prefs.set(key, had); } catch (e) {}
        }
    };
    const bar = () => lib.wvViewEl(doc, "zotero-collections-toolbar");
    const colPane = () => lib.wvViewEl(doc, "zotero-collections-pane");
    const treeBox = () => colPane().querySelector(":scope > [id^='zotero-collections-tree-container']");
    // Zotero's own tree (its id, suffixed past a window's first library view), never "the first child
    // that is not the part": the collections funnel keeps its hidden "nothing matches" note
    // (#wv-cf-empty, coll-funnel.ts) first in this container once a filter has emptied the tree,
    // and after coll-funnel.spec.js that note was taken for the tree -- "not drawn", 0 px high
    // (probed 2026-12-08, run ltkp: 3 failures after bookmarks-layouts + coll-funnel, green alone).
    const tree = () => treeBox().querySelector(":scope > [id^='zotero-collections-tree']");
    const host = () => colPane().querySelector(".wv-bmpane");
    const strip = () => bar().closest("[id^='zotero-collections-pane']").querySelector(":scope > .wv-lt-bar > .wv-lt-strip");
    const tab = (t) => strip().querySelector(":scope > .wv-lt-tab-" + t);
    const mode = () => colPane().getAttribute("data-wv-bmp-mode");
    const R = (el) => el.getBoundingClientRect();
    const drawn = (el) => !!el && win.getComputedStyle(el).display !== "none" && R(el).height > 0;
    const settle = async (pred, what, ms = 6000) => {
        const ok = await wvT.waitFor(() => { try { return pred() || null; } catch (e) { return null; } }, ms, 50);
        assert.ok(ok, what);
    };
    const menu = () => doc.getElementById("wv-lt-menu");
    const mi = (k) => menu() && menu().querySelector(":scope > #wv-lt-mi-" + k);
    const shown = (el) => !!el && !el.hasAttribute("hidden");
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
    const unlocked = async () => {
        try { Zotero.Prefs.clear(LOCK); } catch (e) {}
        await settle(() => !colPane().hasAttribute("data-wv-ltk"), "fixture: nothing locked");
    };
    /** Zotero's toolbar (row 2): the column's child, `zotero-toolbar-collection-tree` (suffixed past a window's
     *  first library view). */
    const zToolbar = () => colPane().querySelector(":scope > [id^='zotero-toolbar-collection-tree']");
    // Where a locked part goes (the header redesign, work/left-pane-header-design-2026-12-06.md s.2.1, MJT's Q1
    // 08:31): at the top, a child of the column between row 1's bar and Zotero's toolbar, so that row 2 stays right
    // above the list it acts on; at the bottom, the tree's container's last child. Until the redesign both went in
    // the tree's container (this fixture's check, written before it, 6afb1a36).
    const lockedAt = async (pos) => {
        Zotero.Prefs.set(LOCK, pos === "top" ? "[\"top:bookmarks\"]" : "[\"bookmarks\"]");
        const name = (el) => !el ? "none" : el.localName + (el.id ? "#" + el.id : "") + (el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).join(".") : "");
        const ok = await wvT.waitFor(() => {
            try {
                return (colPane().getAttribute("data-wv-ltk") === pos && host()
                    && (pos === "top" ? host().parentNode === colPane() && host().nextElementSibling === zToolbar() : host().parentNode === treeBox())) || null;
            } catch (e) { return null; }
        }, 6000, 50);
        const h = host();
        assert.ok(ok, "Bookmarks locked at the " + pos + (pos === "top" ? ": the part between row 1 and Zotero's toolbar" : ": the list in the tree's container")
            + " (column data-wv-ltk " + colPane().getAttribute("data-wv-ltk") + "; parts " + colPane().querySelectorAll(".wv-bmpane").length
            + "; the part's parent " + name(h && h.parentNode) + ", before " + name(h && h.previousElementSibling) + ", after it " + name(h && h.nextElementSibling)
            + "; the column's children " + Array.from(colPane().children).map(name).join(" > ") + ")");
    };
    const collectionsTab = async () => {
        wv._wvBmpRestore(win, null);
        await settle(() => mode() === "coll", "fixture: the Collections tab");
    };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        lib = wvT.lib();
        for (const m of ["_wvLtkLocks", "_wvLtkSet", "_wvLtkFitNow", "_wvLtEnsure", "_wvLtViews", "_wvBmpRestore",
            "_wvBmpCapture", "_wvBmpOn", "_wvBmpSetTab"]) wvT.method(m);
        win = Zotero.getMainWindow();
        doc = win.document;
        prefSet(ORDER, undefined);
        prefSet(LOCK, undefined);
        prefSet(HEIGHTS, undefined);
        prefSet(LAYOUT, "tabs");
        prefSet(FEEDS, false);
        assert.isTrue(wv._wvBmpOn(), "fixture: the tabs layout shows a list");
        stateWas = wv._wvBmpCapture(win) || null;
        await collectionsTab();
        await settle(() => strip() && tab("bookmarks"), "fixture: the strip with its Bookmarks tab");
    });

    after(async function () {
        if (!wv || !doc) return;
        try { await closeMenu(); } catch (e) {}
        try { wv._wvBmpRestore(win, stateWas); } catch (e) {}
        prefsBack();
    });

    it("nothing locked by default: no part, no badge, the list out of the tree's container", async () => {
        await unlocked();
        assert.isFalse(branch().prefHasUserValue(LOCK), "no lock pref written");
        assert.deepEqual(wv._wvLtkLocks(), {}, "no lock");
        assert.isNull(colPane().querySelector(".wv-ltk-part, .wv-ltk-head"), "no part");
        assert.isNull(strip().querySelector(".wv-ltk-badge"), "no badge");
        assert.notEqual(host().parentNode, treeBox(), "the list where the tabs layout keeps it");
    });

    it("the strip's menu: Lock at Top / Lock at Bottom on [Bookmarks] (no Unlock while unlocked); Collections offers none", async () => {
        await unlocked();
        await openMenu("bookmarks");
        assert.isTrue(shown(mi("lock-top")), "Lock at Top shown");
        assert.isTrue(shown(mi("lock")), "Lock at Bottom shown");
        assert.isFalse(shown(mi("unlock")), "no Unlock: nothing to unlock");
        assert.isTrue(shown(mi("left")) || shown(mi("right")), "the order entries still there");
        mi("lock").doCommand();
        await settle(() => Zotero.Prefs.get(LOCK) === "[\"bookmarks\"]", "Lock at Bottom writes the pref (it reads " + Zotero.Prefs.get(LOCK) + ")");
        await settle(() => colPane().getAttribute("data-wv-ltk") === "bottom", "the column locked at the bottom");
        await openMenu("bookmarks");
        assert.isFalse(shown(mi("lock")), "locked at the bottom: no Lock at Bottom");
        assert.isTrue(shown(mi("lock-top")), "Lock at Top moves it");
        assert.isTrue(shown(mi("unlock")), "Unlock shown");
        await closeMenu();
        await openMenu("collections");
        for (const k of ["lock-top", "lock", "unlock"]) assert.isFalse(shown(mi(k)), "Collections: no " + k + " (phase 2)");
        await closeMenu();
        await unlocked();
    });

    it("locked at the bottom: the part under the tree, in its container; Collections shown above it; the badge at the button's bottom end", async () => {
        await collectionsTab();
        await lockedAt("bottom");
        const h = host();
        assert.isTrue(h.classList.contains("wv-ltk-part"), "the list is a part");
        assert.equal(h, treeBox().lastElementChild, "last in the tree's container (the dock's place A)");
        assert.equal(mode(), "coll", "the switching part shows Collections");
        await settle(() => drawn(tree()) && drawn(h), "the tree and the part both drawn");
        assert.isAtLeast(R(h).top, R(tree()).bottom - 1, "the part under the tree");
        assert.isAtMost(R(h).bottom, R(treeBox()).bottom + 0.5, "the part inside the container (the Tag Selector's band kept free)");
        const head = h.querySelector(":scope > .wv-ltk-head");
        assert.ok(head && drawn(head), "the part's header");
        assert.ok(head.querySelector(".wv-ltk-padlock"), "its padlock");
        await settle(() => head.querySelector(".wv-ltk-search .wv-bm-funnelbtn"), "the list's funnel at the header's end");
        assert.isNull(bar().querySelector(":scope > .wv-lt-bmsearch .wv-bm-funnelbtn"), "not on the toolbar's row 2 any more");
        const badge = tab("bookmarks").querySelector(".wv-ltk-badge");
        assert.ok(badge, "the badge on the Bookmarks button");
        assert.equal(tab("bookmarks").getAttribute("data-wv-ltk"), "bottom", "at its bottom end");
        assert.isAbove(R(badge).top, R(tab("bookmarks")).top + R(tab("bookmarks")).height / 2 - 1, "drawn in the button's lower half");
        await unlocked();
        assert.notEqual(host().parentNode, treeBox(), "unlocked: the list back where the tabs layout keeps it");
        assert.isNull(colPane().querySelector(".wv-ltk-head"), "no header left");
        assert.isNull(strip().querySelector(".wv-ltk-badge"), "no badge left");
    });

    it("locked at the top: the part between row 1's bar and Zotero's toolbar (row 2 right above the list it acts on), above the tree; the badge at the button's top end", async () => {
        await collectionsTab();
        await lockedAt("top");
        const h = host();
        const lbar = colPane().querySelector(":scope > .wv-lt-bar");
        assert.ok(lbar, "fixture: row 1's bar");
        assert.equal(h.previousElementSibling, lbar, "right after row 1's bar");
        assert.equal(h.nextElementSibling, zToolbar(), "right before Zotero's toolbar (row 2)");
        assert.isTrue(h.classList.contains("wv-ltk-top"), "marked top");
        await settle(() => drawn(tree()) && drawn(h), "the tree and the part both drawn");
        assert.isAtMost(R(lbar).bottom, R(h).top + 1, "the part under row 1");
        assert.isAtMost(R(h).bottom, R(zToolbar()).top + 1, "the part above row 2");
        assert.isAtMost(R(h).bottom, R(tree()).top + 1, "the part above the tree");
        assert.equal(tab("bookmarks").getAttribute("data-wv-ltk"), "top", "the badge at the top end");
        const badge = tab("bookmarks").querySelector(".wv-ltk-badge");
        assert.isBelow(R(badge).bottom, R(tab("bookmarks")).top + R(tab("bookmarks")).height / 2 + 1, "drawn in the button's upper half");
        await unlocked();
    });

    it("the active view is never a locked one: on Bookmarks, a lock shows Collections; a click on the locked button flashes the part and switches nothing", async () => {
        await unlocked();
        wv._wvBmpSetTab(win, "bookmarks");
        await settle(() => mode() === "only", "fixture: the Bookmarks tab");
        await lockedAt("bottom");
        await settle(() => mode() === "coll", "the switching part falls to Collections (it reads " + mode() + ")");
        assert.isFalse(tab("bookmarks").hasAttribute("selected"), "the locked button is not the selected one");
        tab("bookmarks").doCommand();
        await settle(() => host().classList.contains("wv-ltk-flash"), "a click flashes the part");
        assert.equal(mode(), "coll", "and switches nothing");
        await unlocked();
        await collectionsTab();
    });

    it("the height: the remembered one, a divider drag changes it and is remembered; too much is fitted; a short column folds the part to its header", async function () {
        await collectionsTab();
        Zotero.Prefs.set(HEIGHTS, "{\"bookmarks\":120}");
        await lockedAt("bottom");
        const h = () => host();
        await settle(() => Math.abs(R(h()).height - 120) <= 1.5, "the remembered 120 px (it reads " + Math.round(R(h()).height) + ")");
        // A drag of the divider (the part's top edge): 40 px up, taller.
        const band = h().querySelector(":scope > .wv-ltk-band");
        assert.ok(band, "the divider");
        const br = R(band);
        const x = br.left + br.width / 2, y = br.top + br.height / 2;
        band.dispatchEvent(new win.MouseEvent("mousedown", { bubbles: true, cancelable: true, button: 0, buttons: 1, clientX: x, clientY: y }));
        win.dispatchEvent(new win.MouseEvent("mousemove", { bubbles: true, cancelable: true, button: 0, buttons: 1, clientX: x, clientY: y - 40 }));
        win.dispatchEvent(new win.MouseEvent("mouseup", { bubbles: true, cancelable: true, button: 0, buttons: 0, clientX: x, clientY: y - 40 }));
        await settle(() => {
            const v = JSON.parse(String(Zotero.Prefs.get(HEIGHTS) || "{}")).bookmarks;
            return v >= 155 && v <= 165;
        }, "the drag's height remembered (it reads " + Zotero.Prefs.get(HEIGHTS) + ")");
        await settle(() => Math.abs(R(h()).height - 160) <= 5, "and drawn (it reads " + Math.round(R(h()).height) + ")");
        // More than the container: fitted, the tree keeps its room.
        Zotero.Prefs.set(HEIGHTS, "{\"bookmarks\":5000}");
        await settle(() => R(h()).height < R(treeBox()).height - 20, "a height taller than the column is fitted (part " + Math.round(R(h()).height) + ", column " + Math.round(R(treeBox()).height) + ")");
        assert.isAbove(R(tree()).height, 20, "the tree keeps its room");
        // A short column: folded to its header.
        const tb = treeBox();
        const was = tb.style.getPropertyValue("max-height");
        try {
            tb.style.setProperty("max-height", "70px");
            wv._wvLtkFitNow(win);
            await settle(() => h().classList.contains("wv-ltk-folded"), "a short column folds the part");
            const list = h().querySelector(":scope > .wv-bmp-list");
            assert.isFalse(drawn(list), "the list hidden, its header kept");
            assert.ok(drawn(h().querySelector(":scope > .wv-ltk-head")), "the header drawn");
        }
        finally {
            if (was) tb.style.setProperty("max-height", was);
            else tb.style.removeProperty("max-height");
        }
        wv._wvLtkFitNow(win);
        await settle(() => !h().classList.contains("wv-ltk-folded"), "room again: open again");
        await unlocked();
    });

    it("the header's padlock unlocks; the header's right-click menu holds the list's tools and the locks", async () => {
        await collectionsTab();
        await lockedAt("top");
        const head = host().querySelector(":scope > .wv-ltk-head");
        const r = R(head);
        head.dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2,
            clientX: r.left + 30, clientY: r.top + 4, screenX: win.mozInnerScreenX + r.left + 30, screenY: win.mozInnerScreenY + r.top + 4 }));
        const hm = () => doc.getElementById("wv-ltk-menu");
        await settle(() => hm() && hm().state === "open", "the header's menu opens");
        for (const id of ["wv-ltk-mi-newfolder", "wv-ltk-mi-sort-manual", "wv-ltk-mi-lock", "wv-ltk-mi-unlock"]) {
            assert.ok(hm().querySelector("#" + id), "the header's menu has " + id);
        }
        assert.isFalse(shown(hm().querySelector("#wv-ltk-mi-lock-top")), "locked at the top: no Lock at Top");
        hm().hidePopup();
        // Built per open and removed at its popuphidden (left-tabs-lock.ts): closed = gone, or closed.
        await settle(() => !hm() || hm().state === "closed", "the header's menu closes");
        head.querySelector(".wv-ltk-padlock").doCommand();
        await settle(() => !branch().prefHasUserValue(LOCK) || Zotero.Prefs.get(LOCK) === "", "the padlock unlocks (the pref reads " + Zotero.Prefs.get(LOCK) + ")");
        await settle(() => !colPane().hasAttribute("data-wv-ltk"), "the column unlocked");
    });

    it("the order: a part follows the strip; Bookmarks first in the strip and locked shows Collections", async () => {
        await collectionsTab();
        Zotero.Prefs.set(ORDER, "bookmarks,collections");
        await settle(() => strip().querySelector(":scope > .wv-lt-tab").getAttribute("data-wv-lt-tab") === "bookmarks", "fixture: Bookmarks first");
        await lockedAt("top");
        assert.equal(mode(), "coll", "the first unlocked view is Collections");
        Zotero.Prefs.clear(ORDER);
        await unlocked();
    });
});
