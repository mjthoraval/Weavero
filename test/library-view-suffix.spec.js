/* global describe, it, before, assert, Zotero, wvT */

// A library view's ids carry "-" + its tab id whenever the window already has a primary
// view (libraryView.js init). The window's first library tab has the id "zotero-pane"
// (tabs.js add / restoreState), so it carries "-zotero-pane" when it loads after another
// view: a restored window whose selected library tab is not the first, or the first tab
// unloaded (Zotero_Tabs.unload re-adds it under the same id) and shown again. Weavero's
// per-view rules matched "-tab-" alone and missed that tab (review of paneviews,
// 2026-12-05): lib/style.ts wvViewIdsCss / wvViewIdSel.
//
// And the wiring pass of a window stamps the view on screen as wired: a view still
// loading stays unstamped, so its onLibraryViewLoad runs the table for it
// (window-wiring.ts stampView, same review).
//
// Both tests work in a main window of their own, closed at the end: the run's window
// keeps its base ids for the specs after this one.

describe("Weavero — a library view's suffixed ids (Zotero 11)", () => {
    let wv, lib;

    before(function () {
        wv = wvT.plugin();
        lib = wvT.lib();
        if (!wv || !lib) wvT.absent("!wv");
        if (!wvT.nativeWindows() || !lib.wvLibraryViewHooks()) this.skip(); // version: library tabs and onLibraryViewLoad are 11.0-beta.7's
    });

    async function closeWin(w) {
        if (!w || w.closed) return;
        try { w.close(); } catch (e) {}
        await wvT.waitFor(() => w.closed, 8000);
    }

    it("the window's first library tab shown again after another view: its ids end in -zotero-pane, Weavero's rules and wiring reach it", async function () {
        this.timeout(90000);
        const w = await wvT.openMainWindow();
        assert.ok(w, "fixture: a main window of its own");
        try {
            const T = w.Zotero_Tabs, ZP = w.ZoteroPane, doc = w.document;
            const first = await wvT.waitFor(() => { const v = ZP.getLibraryView("zotero-pane"); return v && v.loaded && v.collectionsView ? v : null; }, 15000);
            assert.ok(first, "fixture: the first library tab, loaded");
            assert.strictEqual(first.getElement("zotero-collections-pane").id, "zotero-collections-pane", "fixture: it keeps the base ids");
            const had = new Set(T._tabs.map(t => t.id));
            await ZP.newLibraryTab();
            const tab2 = await wvT.waitFor(() => T._tabs.find(t => !had.has(t.id) && String(t.type).startsWith("library")) || null, 10000);
            assert.ok(tab2, "fixture: a second library tab");
            T.select(tab2.id);
            const v2 = await wvT.waitFor(() => { const v = ZP.getLibraryView(tab2.id); return v && v.loaded && v.collectionsView ? v : null; }, 15000);
            assert.ok(v2, "fixture: its view loaded");
            const tabOf = (id) => T._tabs.find(x => x.id === id);
            // What happened, step by step, for a failure's message (bmlT14: after the select the tab was the selected
            // one, "library-unloaded", no view -- the select had come before close's container removal, below).
            const trace = [];
            const note = (what) => { const t = tabOf("zotero-pane"); trace.push(what + ": selected " + T.selectedID + ", zotero-pane " + (t && t.type)); };
            note("before the unload (" + tab2.id + " selected: " + (T.selectedID === tab2.id) + ")");
            // Wait for it: Zotero marks the new window's first tab "library-loading" and puts its type back
            // only in markAsLoaded, after the load hook's promise (tabs.js select), which can come after the
            // view reports `loaded` -- the fixture asserted at once and was red 1 run in 3 or 4 on dev.126
            // and dev.128 alike ("type library-loading, loadable false, its view loaded true", true within
            // 5 s; run ab8, 2026-12-08).
            const cuWhy = () => { const t = tabOf("zotero-pane"), v = ZP.getLibraryView("zotero-pane"); return "selected " + T.selectedID + ", type " + (t && t.type) + ", loadable " + !!(t && T._loadableTypes.includes(t.type)) + ", its view loaded " + !!(v && v.loaded) + ", loaded views " + ZP.libraryViews.filter(x => x.loaded).length + " of " + ZP.libraryViews.length; };
            assert.isOk(await wvT.waitFor(() => !!T.canUnload("zotero-pane"), 10000), "fixture: the first tab can be unloaded (two loaded views, not selected, loaded): " + cuWhy() + " | " + trace.join("; "));
            T.unload("zotero-pane");
            note("right after the unload");
            // Zotero's close removes the old <tab-content> on a timer, by id (tabs.js close: setTimeout ->
            // getElementById(tab.id).remove()), and unload's add appends the new one under the same id: until
            // that timer runs, getTabContent("zotero-pane") is the OLD container, the load hook puts the new
            // view there, the timer removes it -- no view, the tab stuck loading (bmlT14). Select only once
            // the old container is gone, as a user's click always does.
            const containers = () => Array.from(T.deck.children).filter(c => c.id === "zotero-pane").length;
            assert.isOk(await wvT.waitFor(() => containers() === 1, 8000), "fixture: the old container removed (" + containers() + " left)");
            note("the old container removed");
            assert.strictEqual(T.selectedID, tab2.id, "the unload leaves the selected tab alone: " + trace.join("; "));
            assert.strictEqual(ZP.primaryLibraryView, v2, "fixture: the second tab's view is the primary one now");
            try { T.select("zotero-pane"); }
            catch (e) { trace.push("select threw: " + e); }
            note("right after the select");
            const seen = () => {
                const v = ZP.getLibraryView("zotero-pane"), t = tabOf("zotero-pane");
                return "tab " + (t && t.type) + ", selected " + T.selectedID + ", view " + (v ? (v === first ? "the old one" : "new") : "none")
                    + ", loaded " + (v && v.loaded) + ", collectionsView " + !!(v && v.collectionsView) + ", itemsView " + !!(v && v.itemsView)
                    + ", views " + ZP.libraryViews.length + "; " + trace.join("; ");
            };
            const v1 = await wvT.waitFor(() => {
                const v = ZP.getLibraryView("zotero-pane");
                return v && v !== first && v.loaded && v.collectionsView && v.itemsView ? v : null;
            }, 20000);
            assert.ok(v1, "fixture: the first tab's view loaded again (" + seen() + ")");
            if (typeof v1.waitForLibraryTabState === "function") await v1.waitForLibraryTabState();
            const pane = v1.getElement("zotero-collections-pane");
            assert.strictEqual(pane.id, "zotero-collections-pane-zotero-pane", "fixture: Zotero suffixed the first tab's ids with -zotero-pane");
            const cv = v1.collectionsView;
            assert.strictEqual(cv.id, "collection-tree-zotero-pane", "fixture: and its tree's");
            // The canonical spellings find its elements.
            assert.isTrue(pane.matches(lib.wvViewIdSel("zotero-collections-pane")), "wvViewIdSel finds its pane");
            assert.isTrue(pane.matches(lib.wvViewIdsCss("#zotero-collections-pane")), "a rewritten rule names its pane");
            // A per-view rule DRAWS there: the right-clicked row's dashed outline names #collection-tree.
            await cv.selectLibrary(Zotero.Libraries.userLibraryID);
            const row = await wvT.waitFor(() => doc.getElementById(cv.id + "-row-0"), 8000);
            assert.ok(row, "fixture: its tree's first row rendered");
            row.classList.add("wv-ctx-row");
            try {
                assert.strictEqual(w.getComputedStyle(row).outlineStyle, "dashed", "the outline drawn in the first tab's suffixed view (computed)");
            }
            finally { row.classList.remove("wv-ctx-row"); }
            // Its own wiring: the collections pane's gestures sit on its pane.
            const g = await wvT.waitFor(() => { const m = wv._wvViewMarksOf(pane); return (m && m._wvCollTreeGestures) || null; }, 10000);
            assert.ok(g, "the reloaded view's pane has its gestures");
            assert.strictEqual(v1._wvViewWireTag, wv._wvWireTag(), "and the view is stamped as wired by this instance");
        }
        finally { await closeWin(w); }
    });

    it("a window's wiring pass leaves a view still loading unstamped; its load runs the per-view table", async function () {
        this.timeout(60000);
        const w = await wvT.openMainWindow();
        assert.ok(w, "fixture: a main window of its own");
        const view = w.ZoteroPane.libraryView;
        try {
            assert.ok(await wvT.waitFor(() => view && view.loaded && view.collectionsView && view.itemsView, 15000), "fixture: its view loaded");
            // As if a reload landed while the view's load was still held: Zotero's own flag
            // (libraryView.js load sets it after its trees).
            delete view._wvViewWireTag;
            view.loaded = false;
            try {
                wv._wvWireMainWindow(w, "init");
                assert.isUndefined(view._wvViewWireTag, "a view still loading is not stamped as wired");
            }
            finally { view.loaded = true; }
            // Its load (onLibraryViewLoad) now runs the per-view table and stamps it.
            wv._wvLibraryViewLoaded(w, view);
            assert.isOk(await wvT.waitFor(() => view._wvViewWireTag === wv._wvWireTag(), 8000), "the load wired and stamped it");
            // A loaded view: the window's pass stamps it, as before.
            delete view._wvViewWireTag;
            wv._wvWireMainWindow(w, "init");
            assert.strictEqual(view._wvViewWireTag, wv._wvWireTag(), "a loaded view is stamped by the window's pass");
        }
        finally {
            try { if (view) view.loaded = true; } catch (e) {}
            await closeWin(w);
        }
    });
});
