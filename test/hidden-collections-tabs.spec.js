/* global describe, it, before, after, assert, Zotero, wvT */

// Hidden collections in a window with several library tabs (Zotero 11, zotero#6035): the hidden
// set is the WINDOW's, every library tab has its own collections tree. Until paneviews
// (2026-12-05) a Hide refreshed only the tab on screen (the others kept showing what was just
// hidden), the dots read the window's first tree with the tab on screen's rows (wrong rows
// there, none in the tab), the dot observer and the Group Libraries line's menu sat on the
// first tree only, a bookmark's reveal showed the row in every tab, and a disable rebuilt only
// the tab on screen. pane.ts _wvHidRefreshWin / _wvHidRefreshTree / _wvHidDecorate(Tree) /
// _wvHidRevealed(object, win, cv) / _wvHidTeardown.
//
// Everything in a main window of its own, closed at the end.

describe("Weavero — hidden collections in every library tab (Zotero 11)", () => {
    let wv, lib, H, K;
    /** @type {{ w: any, id: string | null }[]} */
    let shown = [];
    const LIB = () => Zotero.Libraries.userLibraryID;

    before(async function () {
        this.timeout(20000);
        wv = wvT.plugin();
        lib = wvT.lib();
        if (!wv || !lib) wvT.absent("!wv");
        if (typeof wv._wvHidApply !== "function") wvT.absent("wv._wvHidApply");
        if (!wvT.nativeWindows() || !lib.wvLibraryViewHooks()) this.skip(); // version: library tabs and onLibraryViewLoad are 11.0-beta.7's
        // The run's main windows are left on what they showed (after()). Without skipSelect the
        // ACTIVE main window selected the new collection (collectionTree.js: only the active
        // window selects a new row), and erasing it made Zotero re-select by row INDEX -- the
        // main window ended on "Duplicate Items", 0 rows, and the windows native-library-tabs
        // opens next showed it too: 3 reds there after any spec that made the main window active
        // (backlinks, bm-layout-tree; bisect d6bi*, 2026-12-11).
        shown = Zotero.getMainWindows().map((/** @type {any} */ w) => {
            try { const r = w.ZoteroPane.collectionsView.selectedTreeRow; return { w, id: r ? r.id : null }; }
            catch (e) { return { w, id: null }; }
        });
        const mk = async (name) => { const c = new Zotero.Collection(); c.name = name; await c.saveTx({ skipSelect: true }); return c; };
        H = await mk("wv-hidtab-H");
        K = await mk("wv-hidtab-K");
    });

    after(async function () {
        this.timeout(20000);
        for (const o of [H, K]) { try { if (o) await o.eraseTx(); } catch (e) {} }
        // Each main window back on the row it showed before (My Library when that row is gone).
        for (const { w, id } of shown) {
            if (!w || w.closed) continue;
            try {
                const cv = w.ZoteroPane.collectionsView;
                if (id && cv.getRowIndexByID(id) !== false) await cv.selectByID(id);
                else await cv.selectLibrary(LIB());
            } catch (e) {}
        }
    });

    async function closeWin(w) {
        if (!w || w.closed) return;
        try { w.close(); } catch (e) {}
        await wvT.waitFor(() => w.closed, 8000);
    }

    const has = (cv, obj) => cv.getRowIndexByID("C" + obj.id) !== false;
    const loadedView = (ZP, id) => { const v = ZP.getLibraryView(id); return v && v.loaded && v.collectionsView && v.itemsView ? v : null; };
    // The My Library row of `cv` as rendered in its own tree ("<tree id>-row-N").
    const libRowEl = (doc, cv) => doc.getElementById(cv.id + "-row-" + cv.getRowIndexByID("L" + LIB()));

    async function twoTabs(w) {
        const T = w.Zotero_Tabs, ZP = w.ZoteroPane;
        const v1 = await wvT.waitFor(() => loadedView(ZP, "zotero-pane"), 15000);
        assert.ok(v1, "fixture: the first library tab, loaded");
        // Its per-view wiring too, before a second tab takes the screen: a view is wired only
        // while it is the one on screen (window-wiring.ts _wvLibraryViewLoaded), so a tab opened
        // at once left the first tree without the hidden collections' layer until it came back
        // on screen (where _wvHidApply's first wrap rebuilds it) -- and a Hide in the second tab
        // could not reach it. Probed 2026-12-08 (run hiddiag2: in 5 windows of 6 the first tree
        // was missing from _wvCfTreesOf and kept the hidden row); red alone on 1.3.0-citetab.15.
        assert.isOk(await wvT.waitFor(() => v1._wvViewWireTag === wv._wvWireTag(), 10000), "fixture: the first tab's view wired");
        const had = new Set(T._tabs.map(t => t.id));
        await ZP.newLibraryTab();
        const tab2 = await wvT.waitFor(() => T._tabs.find(t => !had.has(t.id) && String(t.type).startsWith("library")) || null, 10000);
        assert.ok(tab2, "fixture: a second library tab");
        T.select(tab2.id);
        const v2 = await wvT.waitFor(() => loadedView(ZP, tab2.id), 15000);
        assert.ok(v2, "fixture: its view loaded");
        // Its per-view wiring (onLibraryViewLoad): the hidden collections' layer on its tree.
        assert.isOk(await wvT.waitFor(() => v2._wvViewWireTag === wv._wvWireTag(), 10000), "fixture: the second tab's view wired");
        await v2.collectionsView.selectLibrary(LIB());
        return { T, ZP, v1, v2, tab2 };
    }

    it("a Hide in the second tab hides in both tabs; each tab's tree carries its own dot, observer and menu listener; Show brings both back", async function () {
        this.timeout(90000);
        const w = await wvT.openMainWindow();
        assert.ok(w, "fixture: a main window of its own");
        try {
            const doc = w.document;
            w._wvHid = { groups: [], hidden: {} };
            const { T, v1, v2, tab2 } = await twoTabs(w);
            const cv1 = v1.collectionsView, cv2 = v2.collectionsView;
            assert.notStrictEqual(cv1, cv2, "fixture: two trees");
            assert.isTrue(has(cv1, H) && has(cv2, H) && has(cv2, K), "fixture: H and K shown in both");
            assert.strictEqual(w.ZoteroPane.collectionsView, cv2, "fixture: the second tab is the one on screen");

            await wv._wvHidHide([H], w);
            assert.isFalse(has(cv2, H), "hidden in the tab on screen");
            assert.isFalse(has(cv1, H), "hidden in the tab behind it too: the set is the window's");
            assert.isTrue(has(cv1, K) && has(cv2, K), "K untouched in both");

            // The dot on the second tab's own My Library row, as the selected row (the row's text colour).
            const row2 = await wvT.waitFor(() => { const r = libRowEl(doc, cv2); return r && r.querySelector(".wv-hid-dot") ? r : null; }, 5000);
            assert.ok(row2, "the second tab's My Library row has its dot (tree " + cv2.id + ")");
            assert.isTrue(row2.classList.contains("selected"), "fixture: My Library selected there");
            assert.equal(w.getComputedStyle(row2.querySelector(".wv-hid-dot")).backgroundColor, w.getComputedStyle(row2).color,
                "selected: the dot takes the row's text colour in the second tab's tree too");
            const tree2 = doc.getElementById(cv2.id);
            assert.isOk(tree2 && tree2._wvHidMO, "the second tab's tree has its own dot observer");
            assert.strictEqual(typeof tree2._wvHidCtx, "function", "and its own Group Libraries menu listener");
            assert.isUndefined(w._wvHidMO, "no window-wide observer any more");

            // The first tab, shown: its own dot on its own row.
            T.select("zotero-pane");
            await cv1.selectLibrary(LIB());
            const row1 = await wvT.waitFor(() => { const r = libRowEl(doc, cv1); return r && r.querySelector(".wv-hid-dot") ? r : null; }, 5000);
            assert.ok(row1, "the first tab's My Library row has its dot (tree " + cv1.id + ")");
            const tree1 = doc.getElementById(cv1.id);
            assert.isOk(tree1 && tree1._wvHidMO && tree1._wvHidMO !== tree2._wvHidMO, "the first tab's tree has an observer of its own");

            // Show from the second tab: back in both, no dot left.
            T.select(tab2.id);
            await wvT.waitFor(() => w.ZoteroPane.collectionsView === cv2, 5000);
            await wv._wvHidShow(w, LIB(), ["C" + H.key]);
            assert.isTrue(has(cv1, H) && has(cv2, H), "shown again in both tabs");
            assert.isOk(await wvT.waitFor(() => { const r = libRowEl(doc, cv2); return r && !r.querySelector(".wv-hid-dot"); }, 5000), "no dot left in the second tab");
        }
        finally { await closeWin(w); }
    });

    it("a bookmark's reveal in the second tab shows the row there only, and ends with its selection", async function () {
        this.timeout(90000);
        const w = await wvT.openMainWindow();
        assert.ok(w, "fixture: a main window of its own");
        try {
            w._wvHid = { groups: [], hidden: {} };
            const { v1, v2 } = await twoTabs(w);
            const cv1 = v1.collectionsView, cv2 = v2.collectionsView;
            await wv._wvHidHide([H], w);
            assert.isFalse(has(cv1, H) || has(cv2, H), "fixture: hidden in both");
            assert.isTrue(await wv._wvHidReveal(w, H), "the reveal selects it");
            assert.isTrue(has(cv2, H), "shown in the tab on screen");
            // The first tab's tree rebuilt meanwhile (anything may rebuild it): the reveal is not its.
            await cv1.refresh();
            assert.isFalse(has(cv1, H), "still hidden in the first tab's tree, even rebuilt");
            assert.isFalse(wv._wvHidRevealed(H, w, cv1), "the first tab's tree is not told it is shown");
            assert.isTrue(wv._wvHidRevealed(H, w, cv2), "the second tab's is");
            // Another row selected: hidden again.
            await cv2.selectByID("C" + K.id);
            assert.isOk(await wvT.waitFor(() => !has(cv2, H), 5000), "hidden again once another row is selected");
        }
        finally { await closeWin(w); }
    });

    // Review of 37d7ae8c (2026-12-05): a reveal ended by another one in the other tab kept
    // its row shown in its own tree -- its select listener gone, nothing rebuilt that tree.
    it("a second reveal from the other tab takes the first one's row out of its tree", async function () {
        this.timeout(90000);
        const w = await wvT.openMainWindow();
        assert.ok(w, "fixture: a main window of its own");
        try {
            w._wvHid = { groups: [], hidden: {} };
            const { T, v1, v2 } = await twoTabs(w);
            const cv1 = v1.collectionsView, cv2 = v2.collectionsView;
            await wv._wvHidHide([H, K], w);
            assert.isFalse(has(cv1, H) || has(cv2, H) || has(cv1, K) || has(cv2, K), "fixture: H and K hidden in both");
            assert.isTrue(await wv._wvHidReveal(w, H), "H revealed in the second tab");
            assert.isTrue(has(cv2, H), "fixture: H shown in the second tab");
            T.select("zotero-pane");
            assert.isOk(await wvT.waitFor(() => w.ZoteroPane.collectionsView === cv1, 5000), "fixture: the first tab on screen");
            assert.isTrue(await wv._wvHidReveal(w, K), "K revealed in the first tab");
            assert.isTrue(has(cv1, K), "K shown in the first tab");
            assert.isFalse(has(cv1, H), "H never shown in the first tab");
            assert.isOk(await wvT.waitFor(() => !has(cv2, H), 5000), "H out of the second tab's tree once the reveal moved");
            assert.isFalse(has(cv2, K), "K not shown in the second tab");
        }
        finally { await closeWin(w); }
    });

    it("the window's first library tab unloaded and shown again (ids \"-zotero-pane\", no plain-id tree left): both tabs keep their dots, menu listener and reading aids", async function () {
        this.timeout(90000);
        const w = await wvT.openMainWindow();
        assert.ok(w, "fixture: a main window of its own");
        try {
            const doc = w.document;
            w._wvHid = { groups: [], hidden: {} };
            const { T, ZP, v1, v2, tab2 } = await twoTabs(w);
            // Wait for it: the new window's first tab can still be "library-loading" here, its view already
            // loaded (library-view-suffix.spec.js, the same fixture; run ab8, 2026-12-08).
            const cuWhy = () => { const t = T._tabs.find(x => x.id === "zotero-pane"), v = ZP.getLibraryView("zotero-pane"); return "selected " + T.selectedID + " (tab2 " + tab2.id + "), type " + (t && t.type) + ", loadable " + !!(t && T._loadableTypes.includes(t.type)) + ", its view loaded " + !!(v && v.loaded) + ", loaded views " + ZP.libraryViews.filter(x => x.loaded).length + " of " + ZP.libraryViews.length; };
            assert.isOk(await wvT.waitFor(() => !!T.canUnload("zotero-pane"), 10000), "fixture: the first tab can be unloaded: " + cuWhy());
            T.unload("zotero-pane");
            // Zotero's close removes the old container on a timer (library-view-suffix.spec.js).
            assert.isOk(await wvT.waitFor(() => Array.from(T.deck.children).filter(c => c.id === "zotero-pane").length === 1, 8000), "fixture: the old container removed");
            await wv._wvHidHide([H], w);
            assert.isFalse(has(v2.collectionsView, H), "fixture: hidden in the second tab");
            T.select("zotero-pane");
            const v1b = await wvT.waitFor(() => { const v = loadedView(ZP, "zotero-pane"); return v && v !== v1 ? v : null; }, 20000);
            assert.ok(v1b, "fixture: the first tab's view loaded again");
            const cv = v1b.collectionsView;
            assert.strictEqual(cv.id, "collection-tree-zotero-pane", "fixture: its tree's id is suffixed");
            assert.isOk(await wvT.waitFor(() => v1b._wvViewWireTag === wv._wvWireTag(), 10000), "fixture: the reloaded view wired");
            await cv.selectLibrary(LIB());
            assert.isOk(await wvT.waitFor(() => !has(cv, H), 5000), "the reloaded tree leaves H out");
            const row = await wvT.waitFor(() => { const r = libRowEl(doc, cv); return r && r.querySelector(".wv-hid-dot") ? r : null; }, 5000);
            assert.ok(row, "its My Library row (collection-tree-zotero-pane-row-N) has the dot");
            // The reloaded tree selects its remembered row when it mounts, not awaited
            // (collectionTree.jsx): select My Library again until the row shows it.
            const selRow = await wvT.waitFor(() => {
                const r = libRowEl(doc, cv);
                if (r && r.classList.contains("selected") && r.querySelector(".wv-hid-dot")) return r;
                if (!cv.selection.isSelected(cv.getRowIndexByID("L" + LIB()))) void cv.selectLibrary(LIB());
                return null;
            }, 5000);
            assert.ok(selRow, "fixture: My Library selected in the reloaded tree (row class: " + (libRowEl(doc, cv) || {}).className + ")");
            assert.equal(w.getComputedStyle(selRow.querySelector(".wv-hid-dot")).backgroundColor, w.getComputedStyle(selRow).color,
                "selected: the dot's colour rule reaches the suffixed tree");
            // No tree has the plain id now: the surviving "-tab-" view was promoted with its suffix, the
            // reloaded one is "-zotero-pane" (libraryView.js init). Everything keyed on
            // "#collection-tree" was silently off in both tabs (review of paneviews, 2026-12-05).
            assert.isNull(doc.getElementById("collection-tree"), "fixture: no element has the plain tree id");
            const cv2 = v2.collectionsView;
            const t1 = doc.getElementById(cv.id), t2 = doc.getElementById(cv2.id);
            for (const [t, name] of [[t1, "the reloaded first tab's"], [t2, "the second tab's"]]) {
                assert.isOk(t && t._wvHidMO, name + " tree has its dot observer");
                assert.strictEqual(typeof (t && t._wvHidCtx), "function", name + " tree has its Group Libraries menu listener");
            }
            // The second tab, shown: its own dot.
            T.select(tab2.id);
            await cv2.selectLibrary(LIB());
            assert.isOk(await wvT.waitFor(() => { const r = libRowEl(doc, cv2); return r && r.querySelector(".wv-hid-dot"); }, 5000),
                "the second tab's My Library row has its dot too (tree " + cv2.id + ")");
            // The collections tree's reading aids reach both trees (indent guides: a class on the tree).
            await wvT.withPref("weavero.collectionsIndentGuides", true, async () => {
                wv._wvApplyCollectionsTreeAids(w);
                assert.isTrue(t1.classList.contains("wv-indent-guides") && t2.classList.contains("wv-indent-guides"), "indent guides on both trees");
                const sheet = doc.getElementById("wv-coll-aids-sheet");
                assert.include(sheet && sheet.textContent, "#collection-tree-zotero-pane", "the aids' rules name the suffixed trees");
            });
            wv._wvApplyCollectionsTreeAids(w);
            await wv._wvHidShow(w, LIB(), ["C" + H.key]);
            assert.isTrue(has(cv, H) && has(cv2, H), "shown again in both");
        }
        finally { await closeWin(w); }
    });

    it("a disable rebuilds every tab's tree without the layers, and leaves no observer on any", async function () {
        this.timeout(90000);
        const w = await wvT.openMainWindow();
        assert.ok(w, "fixture: a main window of its own");
        const others = Zotero.getMainWindows().filter(x => x !== w);
        try {
            const doc = w.document;
            w._wvHid = { groups: [], hidden: {} };
            const { v1, v2 } = await twoTabs(w);
            const cv1 = v1.collectionsView, cv2 = v2.collectionsView;
            await wv._wvHidHide([H], w);
            assert.isFalse(has(cv1, H) || has(cv2, H), "fixture: hidden in both");
            await wv._wvHidTeardown();
            assert.isTrue(has(cv2, H), "the tab on screen shows it again");
            assert.isTrue(has(cv1, H), "the tab behind it too");
            for (const cv of [cv1, cv2]) {
                const t = doc.getElementById(cv.id);
                assert.isOk(t && !t._wvHidMO && !t._wvHidCtx, "no observer or menu listener left on " + cv.id);
            }
        }
        finally {
            // The feature back on in the run's other windows (the teardown went through every one).
            for (const o of others) { try { if (!o.closed) wv._wvHidApply(o); } catch (e) {} }
            await closeWin(w);
        }
    });
});
