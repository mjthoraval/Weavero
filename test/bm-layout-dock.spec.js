/* global describe, it, before, after, assert, Zotero, Services */

// The bookmarks layout "Under the Collection Tree" (bm-layout-dock.ts; plan work/bookmarks-layouts-plan-2026-12-05.md,
// section B.4, a ROUGH PROTOTYPE of step 1): the bookmarks in a block of their own UNDER the collections tree, inside
// the tree's container (spike D0, place A: Zotero's tags splitter keeps its own neighbours), a splitter above it, a
// grip that folds it, and a bar at its bottom with an always-open field and the funnel, as Zotero's Tag Selector.
// No Bookmarks button, nothing added to the collections toolbar. The shared list (rows, clicks, menus, drag and
// drop, tools): bookmarks-pane.spec.js; the contract every layout keeps: bookmarks-layouts.spec.js.
//
// The runner's own bookmarks.json holds this spec's entries while it runs (the store is put back after); the
// collections it makes are erased at the end. Nothing else in the library changes.

describe("Weavero — bookmarks layout dock: the bookmarks under the collections tree", function () {
    this.timeout(90000);
    let wv, win, doc, cv, L, lib;
    let A, B;
    let savedTree = null, stateFound = null, layoutHad;
    const P = "WVBMD ";
    const LAYOUT = "weavero.bookmarksLayout";

    const colPane = () => lib.wvViewEl(doc, "zotero-collections-pane");
    const treeBox = () => lib.wvViewEl(doc, "zotero-collections-tree-container");
    const tagsSplitter = () => lib.wvViewEl(doc, "zotero-tags-splitter");
    const host = () => { const c = colPane(); return c ? c.querySelector(".wv-bmpane") : null; };
    const splitter = () => { const c = colPane(); return c ? c.querySelector(".wv-bml-dock-splitter") : null; };
    const grip = () => { const h = host(); return h ? h.querySelector(":scope > .wv-bml-dock-grip") : null; };
    const bar = () => { const h = host(); return h ? h.querySelector(":scope > .wv-bml-dock-bar") : null; };
    const list = () => { const h = host(); return h ? h.querySelector(":scope > .wv-bmp-list") : null; };
    const field = () => { const b = bar(); return b ? b.querySelector(".wv-bm-search-input") : null; };
    const funnel = () => { const b = bar(); return b ? b.querySelector(".wv-bm-funnelbtn") : null; };
    const rows = () => { const h = host(); return h ? Array.from(h.querySelectorAll(".wv-bmp-row")) : []; };
    const rowOf = (id) => rows().find(r => r.getAttribute("data-wv-bm-id") === id) || null;
    const shown = (el) => !!el && win.getComputedStyle(el).display !== "none" && el.getBoundingClientRect().height > 0;
    const settle = async (pred, what, ms = 8000) => {
        const ok = await wvT.waitFor(() => { try { return pred() || null; } catch (e) { return null; } }, ms, 50);
        assert.ok(ok, what + " (rows: " + JSON.stringify(rows().map(r => r.getAttribute("data-wv-bm-id"))) + ")");
    };
    const click = (el) => el.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
    const key = (el, k) => el.dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
    const focusedID = () => { const r = cv.getRow(cv.selection.focused); return r ? r.id : null; };
    const fixture = () => [
        { id: "wvbmd-f", type: "folder", name: P + "Folder", created: new Date().toISOString(), children: [
            { id: "wvbmd-b", type: "collection", libraryID: L, collectionKey: B.key, label: P + "Beta", created: new Date().toISOString() },
        ] },
        { id: "wvbmd-a", type: "collection", libraryID: L, collectionKey: A.key, label: P + "Alpha", created: new Date().toISOString() },
    ];

    // The Feeds tab off, set explicitly (leftTabFeeds, on by default since 2026-12-06):
    // on, the dock layout gets the [Collections][Feeds] strip in the collections toolbar. This spec holds the column without it; feeds-tab.spec.js holds it on.
    let feedsHad;
    before(async function () {
        feedsHad = Services.prefs.getBranch("extensions.zotero.").prefHasUserValue("weavero.leftTabFeeds") ? Zotero.Prefs.get("weavero.leftTabFeeds") : undefined;
        Zotero.Prefs.set("weavero.leftTabFeeds", false);
        assert.ok(await wvT.waitFor(() => !Zotero.getMainWindow().document.querySelector(".wv-lt-tab-feeds") || null, 8000, 50), "fixture: the Feeds tab off, no [Feeds] button");
    });

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        lib = wvT.lib();
        for (const m of ["_wvBmpOn", "_wvBmpWire", "_wvBmpRender", "_wvBmpCapture", "_wvBmpRestore", "_wvBmpTeardown", "_wvBmpFs",
            "_wvBmLayout", "_wvBmLayoutFocusSearch", "_wvBmLayoutWireAll", "_bmInit", "_bmPersistSilent"]) wvT.method(m);
        win = Zotero.getMainWindow();
        doc = win.document;
        cv = win.ZoteroPane.collectionsView;
        L = Zotero.Libraries.userLibraryID;
        layoutHad = Services.prefs.getBranch("extensions.zotero.").prefHasUserValue(LAYOUT) ? Zotero.Prefs.get(LAYOUT) : undefined;
        Zotero.Prefs.set(LAYOUT, "dock");
        assert.equal(wv._wvBmLayout().id, "dock", "fixture: the dock layout (built, not a stub)");
        // The Feeds tab off again under it: leftTabFeeds' default follows the layout (prefs-table.ts
        // layoutDef; false in "Button and Section" since layout D, 2026-12-07), and the first `before`'s
        // false, equal to that default, left no user value -- so the dock's default (true) put the
        // [Collections][Feeds] strip back (ct8j, 2026-12-07).
        Zotero.Prefs.set("weavero.leftTabFeeds", false);
        assert.ok(await wvT.waitFor(() => (Zotero.Prefs.get("weavero.leftTabFeeds") === false && !doc.querySelector(".wv-lt-tab-feeds:not([hidden])")) || null, 8000, 50), "fixture: the Feeds tab off under the dock layout");
        assert.isTrue(wv._wvBmpOn(), "fixture: the library bookmarks on");
        A = new Zotero.Collection({ libraryID: L, name: P + "Alpha" }); await A.saveTx();
        B = new Zotero.Collection({ libraryID: L, name: P + "Beta" }); await B.saveTx();
        await wv._bmInit();
        savedTree = JSON.parse(JSON.stringify(wv._bmDoc.bookmarks));
        wv._bmDoc.bookmarks.splice(0, wv._bmDoc.bookmarks.length, ...fixture());
        await wv._bmPersistSilent();
        stateFound = wv._wvBmpCapture(win) || null;
        wv._wvBmpRestore(win, null);
        wv._wvBmpRender(win, true);
        await cv.selectLibrary(L);
    });

    after(async function () {
        try { wv._wvBmpRestore(win, stateFound); } catch (e) {}
        try { if (layoutHad === undefined) Zotero.Prefs.clear(LAYOUT); else Zotero.Prefs.set(LAYOUT, layoutHad); } catch (e) {}
        try { if (savedTree) { wv._bmDoc.bookmarks.splice(0, wv._bmDoc.bookmarks.length, ...savedTree); await wv._bmPersistSilent(); } } catch (e) {}
        try { wv._wvUndoClear(wv._wvBmUndoScope("lib")); } catch (e) {}
        for (const o of [B, A]) { try { if (o) await o.eraseTx(); } catch (e) {} }
        try { await cv.selectLibrary(L); } catch (e) {}
    });

    after(function () {
        try { if (feedsHad === undefined) Zotero.Prefs.clear("weavero.leftTabFeeds"); else Zotero.Prefs.set("weavero.leftTabFeeds", feedsHad); } catch (e) {}
    });

    it("the block sits under the tree, inside its container, a splitter above it; Zotero's tags splitter keeps its neighbours", async () => {
        await settle(() => host() && rows().length >= 2, "the block and its rows");
        const h = host(), sp = splitter(), tb = treeBox();
        assert.ok(h && sp && tb, "block, splitter, tree container");
        assert.strictEqual(h.parentNode, tb, "inside the tree's container");
        assert.strictEqual(tb.lastElementChild, h, "last in it");
        assert.strictEqual(h.previousElementSibling, sp, "the splitter right above the block");
        assert.equal(sp.localName, "splitter", "a XUL splitter");
        assert.equal(sp.children.length, 0, "nothing inside the splitter (src-ts-ui.md)");
        const tree = tb.firstElementChild;
        assert.isTrue(/zotero-collections-tree/.test(tree.id || "") && tree !== h, "the tree first in its container");
        assert.isAbove(h.getBoundingClientRect().top, tree.getBoundingClientRect().top, "under the tree on screen");
        // Zotero's tags splitter reaches up into the container by its grab band (_splitter.scss
        // `margin-top: calc(1px - var(--draggable-size))`: 7 px comfortable, 4 compact, 0 with the Tag Selector
        // closed). The block ends where that band starts: its bar's field and funnel out of it (bmlT2 triage F:
        // the block ran to the container's end, 400 vs the band's top at 393), and nothing past the container.
        const ts = tagsSplitter();
        assert.ok(ts, "Zotero's tags splitter");
        assert.strictEqual(ts.previousElementSibling, tb, "the tags splitter's neighbour above is still the tree's container");
        const hr = h.getBoundingClientRect(), tsTop = ts.getBoundingClientRect().top, tbr = tb.getBoundingClientRect();
        assert.isAtMost(hr.bottom, tsTop + 1, "the block above the tags splitter (its grab band included)");
        assert.isAtMost(hr.bottom, tbr.bottom + 0.5, "the block inside its container");
        assert.approximately(hr.bottom, tsTop, 1, "and it reaches the band: no gap of its own under it");
        await settle(() => field() && funnel(), "the field and the funnel drawn");
        for (const [el, what] of [[field(), "the field"], [funnel(), "the funnel"]]) {
            assert.isAtMost(el.getBoundingClientRect().bottom, tsTop + 0.5, what + " out of the tags splitter's band");
        }
        assert.equal(colPane().getAttribute("data-wv-bm-layout"), "dock", "the column names its layout");
        assert.equal(colPane().getAttribute("data-wv-bmp-mode"), "open", "the column's mode");
        assert.ok(doc.getElementById("wv-bml-dock-style"), "the layout's own sheet");
        // Its default height, or what the container leaves it past the tree's 48-px floor, the splitter (1 px)
        // and the band, when that is less (the runner's window is short).
        const band = Math.max(0, tbr.bottom - tsTop);
        const room = tbr.height - 48 - 1 - band;
        assert.approximately(hr.height, Math.min(180, room), 2, "its default height, or the room left (container " + tbr.height + ", band " + band + ")");
        assert.isTrue(shown(tree), "the tree shown");
        assert.isAtLeast(tree.getBoundingClientRect().height, 47, "the tree at its floor at least");
    });

    it("a short window: the block gives way, down past its floor, the tree keeps its own; nothing passes the band", async () => {
        // Containers between the floors' sum (48 + 1 + 72 + the band) and Zotero's own floor (5.2em, about 62 px:
        // _collection-tree.scss), made by a max-height on Zotero's container (taken off after): the tags splitter
        // follows the container's end. Before the fix the block kept 72 px and passed the container at 100 and 80.
        await settle(() => host() && rows().length >= 2 && field(), "fixture: the block and its rows");
        const tb = treeBox(), tree = tb.firstElementChild;
        try {
            for (const H of [130, 100, 80]) {
                tb.style.maxHeight = H + "px";
                await settle(() => Math.abs(tb.getBoundingClientRect().height - H) < 1, "fixture: the container at " + H + " (" + tb.getBoundingClientRect().height + ")");
                const ts = tagsSplitter(), h = host();
                const tbr = tb.getBoundingClientRect(), hr = h.getBoundingClientRect(), tsTop = ts.getBoundingClientRect().top;
                const band = Math.max(0, tbr.bottom - tsTop);
                const at = " (container " + H + ", block " + hr.height + ", tree " + tree.getBoundingClientRect().height + ", band " + band + ")";
                assert.isAtLeast(tree.getBoundingClientRect().height, 47, "the tree keeps its 48-px floor" + at);
                assert.isAtMost(hr.bottom, tsTop + 1, "the block above the tags splitter's band" + at);
                assert.isAtMost(hr.bottom, tbr.bottom + 0.5, "the block inside its container" + at);
                assert.approximately(hr.height, H - 48 - 1 - band, 2, "the block takes what the tree leaves" + at);
                const l = list();
                assert.equal(win.getComputedStyle(l).overflowY, "auto", "its list scrolls" + at);
                const need = rows().reduce((s, r) => s + r.getBoundingClientRect().height, 0);
                assert.isAtLeast(l.scrollHeight, need - 1, "every row still reachable by a scroll" + at);
            }
        }
        finally { tb.style.removeProperty("max-height"); }
        await settle(() => Math.abs(host().getBoundingClientRect().height - Math.min(180, treeBox().getBoundingClientRect().height - 49 - Math.max(0, treeBox().getBoundingClientRect().bottom - tagsSplitter().getBoundingClientRect().top))) < 2, "the block back at its height");
    });

    it("nothing in the collections toolbar: no Bookmarks button, no tabs, no tools", () => {
        const tb = lib.wvViewEl(doc, "zotero-collections-toolbar");
        assert.isNull(tb.querySelector(".wv-bm-tb-button"), "no Bookmarks button (dropdownButton false)");
        assert.isNull(tb.querySelector(".wv-lt-strip, .wv-lt-bmtools, .wv-bm-actions, .wv-bm-search"), "no tabs, no bookmarks tools");
    });

    it("the bar at the block's bottom: the field always there with Zotero's magnifier at its start, the funnel at its end", async () => {
        await settle(() => field() && funnel(), "the field and the funnel drawn");
        const h = host(), b = bar();
        assert.strictEqual(h.lastElementChild, b, "the bar last in the block");
        assert.isTrue(shown(field()), "the field shown without a click");
        assert.isFalse(shown(b.querySelector(".wv-bm-actions")), "no row of buttons (New Folder, Sort, magnifier) in the dock");
        assert.isFalse(shown(b.querySelector(".wv-bm-searchbtn")), "no magnifier button");
        const fr = field().getBoundingClientRect(), nr = funnel().getBoundingClientRect();
        assert.isAtLeast(nr.left, fr.right - 1, "the funnel right of the field");
        assert.isAtMost(Math.abs((nr.top + nr.bottom) / 2 - (fr.top + fr.bottom) / 2), 2, "on the field's line");
        assert.isTrue(shown(funnel()), "the funnel always shown");
        assert.include(win.getComputedStyle(field()).backgroundImage, "16/universal/magnifier.svg", "Zotero's 16-px magnifier in the field");
        // Escape in an empty field: the field stays (the shared field would close its row); with a text: the text goes.
        key(field(), "Escape");
        await wvT.sleep(50);
        assert.isTrue(shown(field()), "still there after Escape");
        field().value = "zzz-nothing";
        field().dispatchEvent(new win.Event("input", { bubbles: true }));
        await settle(() => !rowOf("wvbmd-a"), "the typed text filters the list");
        key(field(), "Escape");
        await settle(() => rowOf("wvbmd-a") && field() && field().value === "", "Escape takes the text away");
        assert.isTrue(shown(field()), "and the field stays");
    });

    it("its rows: the store's tree; a click on a collection's bookmark selects the collection", async () => {
        const top = rows().filter(r => r.getAttribute("data-wv-level") === "0").map(r => r.getAttribute("data-wv-bm-id"));
        assert.deepEqual(top, ["wvbmd-f", "wvbmd-a"]);
        await cv.selectLibrary(L);
        click(rowOf("wvbmd-a"));
        await settle(() => focusedID() === "C" + A.id, "Alpha selected in the tree");
        click(rowOf("wvbmd-f"));
        await settle(() => rowOf("wvbmd-b"), "the folder opens in place");
        click(rowOf("wvbmd-f"));
        await settle(() => !rowOf("wvbmd-b"), "and closes");
    });

    it("the grip folds and unfolds the block: folded, no list, no bar, no splitter, the tree taller; the state is the window's", async () => {
        const tree = () => treeBox().firstElementChild;
        const t0 = tree().getBoundingClientRect().height;
        assert.ok(grip(), "a grip");
        assert.equal(grip().getAttribute("title"), lib.wvStr("weavero-bmpane-fold-tip", { folded: "no" }), "its tooltip");
        click(grip());
        await settle(() => !shown(list()), "folded: no list");
        assert.equal(colPane().getAttribute("data-wv-bmp-mode"), "folded");
        assert.isFalse(shown(bar()), "no bar");
        assert.isFalse(shown(splitter()), "no splitter");
        assert.isTrue(shown(grip()), "the grip stays");
        // Folded, the grip is the block's bottom: out of Zotero's tags splitter's band, or a click there drags the
        // Tag Selector (bmlT2 triage F).
        assert.isAtMost(grip().getBoundingClientRect().bottom, tagsSplitter().getBoundingClientRect().top + 1, "the folded grip above the tags splitter's band");
        assert.isAbove(tree().getBoundingClientRect().height, t0, "the tree taller");
        assert.deepEqual(wv._wvBmpCapture(win), { by: { dock: { folded: true } } }, "the dock's slice of the window's state");
        assert.equal(grip().getAttribute("title"), lib.wvStr("weavero-bmpane-fold-tip", { folded: "yes" }));
        click(grip());
        await settle(() => shown(list()) && shown(splitter()) && shown(bar()), "unfolded");
        assert.isUndefined(wv._wvBmpCapture(win), "defaults again");
    });

    it("its height: kept per window at the end of a splitter drag, restored from the window's state", async () => {
        const h = host();
        // A drag writes the block's height, then the release lands on the splitter (it captures the mouse).
        h.style.height = "150px";
        splitter().dispatchEvent(new win.MouseEvent("mouseup", { bubbles: true, cancelable: true, button: 0 }));
        await settle(() => { const c = wv._wvBmpCapture(win); return c && c.by && c.by.dock && c.by.dock.h === 150; }, "the height kept: " + JSON.stringify(wv._wvBmpCapture(win)));
        wv._wvBmpRestore(win, { by: { dock: { h: 220 } } });
        await settle(() => Math.abs(host().getBoundingClientRect().height - 220) < 2, "restored: " + host().getBoundingClientRect().height);
        assert.deepEqual(wv._wvTabSessionCaptureMainState(win).bmPane, { by: { dock: { h: 220 } } }, "in the session record");
        wv._wvBmpRestore(win, null);
        await settle(() => Math.abs(host().getBoundingClientRect().height - 180) < 2, "the default again");
    });

    it("Ctrl+F (the layout's focusSearch): the dock's field only when the focus is already in the block", async () => {
        const cp = colPane();
        try { win.document.activeElement && win.document.activeElement.blur && win.document.activeElement.blur(); } catch (e) {}
        assert.isFalse(wv._wvBmLayoutFocusSearch(win, cp), "focus outside the block: Zotero's collections search");
        rowOf("wvbmd-a").setAttribute("tabindex", "-1");
        rowOf("wvbmd-a").focus();
        if (host().contains(doc.activeElement)) {
            assert.isTrue(wv._wvBmLayoutFocusSearch(win, cp), "focus in the block: taken");
            assert.strictEqual(doc.activeElement, field(), "the dock's field focused");
        }
        try { field().blur(); } catch (e) {}
    });

    it("a switch to another layout takes everything of the dock away, and leaves that layout's search row closed", async () => {
        await settle(() => field(), "fixture: the dock's field");
        assert.isTrue(wv._wvBmpFs(win).searchOpen, "the dock keeps the window's search row open");
        try {
            Zotero.Prefs.set(LAYOUT, "tabs");
            await settle(() => colPane().getAttribute("data-wv-bm-layout") === "tabs", "on tabs");
            assert.lengthOf(colPane().querySelectorAll(".wv-bml-dock-splitter, .wv-bml-dock-grip, .wv-bml-dock-bar, .wv-bml-dock-host"), 0, "nothing of the dock");
            assert.isNull(doc.getElementById("wv-bml-dock-style"), "its sheet gone");
            assert.isFalse(wv._wvBmpFs(win).searchOpen, "the search row closed for the next layout");
            const tree = treeBox().firstElementChild;
            assert.equal(tree.style.height, "", "no inline height left on Zotero's tree");
            const ts = tagsSplitter();
            if (ts) assert.strictEqual(ts.previousElementSibling, treeBox(), "the tags splitter's neighbour unchanged");
        }
        finally { Zotero.Prefs.set(LAYOUT, "dock"); }
        await settle(() => host() && splitter() && field(), "back on the dock");
    });

    it("teardown leaves no element, sheet, mode or attribute; wiring again rebuilds it", async () => {
        click(grip());
        await settle(() => !shown(list()), "fixture: folded");
        wv._wvBmpTeardown();
        assert.lengthOf(doc.querySelectorAll(".wv-bmpane, .wv-bml-dock-splitter, .wv-bml-dock-grip, .wv-bml-dock-bar, [id^='wv-bml-'], [data-wv-bm-layout], [data-wv-bmp-mode]"), 0, "nothing of it in the document");
        assert.isTrue(shown(treeBox()), "the tree shown");
        wv._wvBmLayoutWireAll();
        await settle(() => host() && rows().length, "rebuilt");
        assert.isFalse(shown(list()), "with the window's state (folded)");
        wv._wvBmpRestore(win, null);
        await settle(() => shown(list()), "defaults");
    });
});
