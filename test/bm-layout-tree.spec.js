/* global describe, it, before, after, assert, Zotero, Services */

// The bookmarks layout "In the Collection Tree" (bm-layout-tree.ts; plan work/bookmarks-layouts-plan-2026-12-05.md,
// B.3 and D step 1, ROUGH PROTOTYPE): a "Bookmarks" heading row at the top of Zotero's collection tree, the
// bookmarks as tree rows under it (Zotero's row look, twisties, indent), a separator after them; no Bookmarks button.
// The first tests are spike T0 live: rows of Weavero's spliced into the tree's `_rows`, a click on one reaching
// Weavero with Zotero's selection untouched, Zotero's notifier paths still working with them in the tree.
// The contract every layout keeps: bookmarks-layouts.spec.js.
//
// Written 2026-12-05 without a run (no Zotero may run on the machine it was written on): the master runs it.
// The runner's own bookmarks.json holds this spec's entries while it runs (the store is put back after); the
// collections it makes are erased at the end. Nothing else in the library changes.

describe("Weavero — bookmarks layout tree: the bookmarks as rows of the collection tree", function () {
    this.timeout(120000);
    let wv, win, doc, cv, L, lib;
    let A, B, W2 = null;
    let savedTree = null, stateWas = null, layoutHad;
    const P = "WVBMT ";
    const LAYOUT = "weavero.bookmarksLayout";
    const HEAD = "WVBMT:head", SEP = "WVBMT:sep";

    const colPane = (w = win) => lib.wvViewEl(w.document, "zotero-collections-pane");
    const barOf = (w = win) => lib.wvViewEl(w.document, "zotero-collections-toolbar");
    const treeOf = (w = win) => w.ZoteroPane.collectionsView;
    const ids = (t = cv) => Array.from({ length: t.rowCount }, (_, i) => { const r = t.getRow(i); return r ? String(r.id) : null; });
    const idx = (id, t = cv) => ids(t).indexOf(id);
    /** The drawn row of tree `t` at row id `id` (read after a synchronous rebuild, as tests.md says). A row
     *  scrolled out of the windowed list's range is not drawn at all: it is scrolled into view (Zotero's own
     *  scrollToRow, as a user's scroll) and read on the next poll. In the full gate's order (mtrial2, Z10 + Z11)
     *  the notifier test's new collection is selected and scrolled to, its erase and the reload then leave My
     *  Library's row in view but the block's first rows above the drawn range: "the heading drawn" null with the
     *  heading at index 0 (green alone, where the tree body is tall enough to show every row). */
    const rowEl = (id, t = cv) => {
        const i = idx(id, t);
        if (i < 0) return null;
        try { const el = t.tree._jsWindow.getElementByIndex(i); if (el) return el; } catch (e) {}
        const el = t.domEl.querySelector("#" + t.id + "-row-" + i);
        if (el) return el;
        try { t.tree.scrollToRow(i); } catch (e) {}
        return null;
    };
    /** The tree's scroll state, for the "drawn" checks' messages (plain values only). */
    const scrollState = (t = cv) => {
        try {
            const jw = t.tree._jsWindow, b = jw.targetElement;
            return "body scrollTop " + b.scrollTop + " / clientHeight " + b.clientHeight + " / scrollHeight " + b.scrollHeight
                + ", windowed list offset " + jw.scrollOffset + ", first visible row " + jw.getFirstVisibleRow()
                + ", drawn rows " + JSON.stringify(Array.from(jw._renderedRows.keys()).sort((x, y) => x - y))
                + ", window " + win.outerWidth + "x" + win.outerHeight;
        }
        catch (e) { return "[scroll state read failed: " + e + "]"; }
    };
    const focusedID = (t = cv) => { const r = t.getRow(t.selection.focused); return r ? r.id : null; };
    /** The tree's selection state as text, for the selection checks' messages -- plain values only (chai's
     *  inspection of a window or a tree throws NS_ERROR_NOT_AVAILABLE). */
    const selState = (t = cv) => {
        let s = "";
        try {
            const sel = t.selection;
            s = "focused " + sel.focused + " (" + focusedID(t) + "), selected " + JSON.stringify(Array.from(sel.selected || []))
                + ", pivot " + sel.pivot + ", selectEventsSuppressed " + String(sel.selectEventsSuppressed)
                + ", rowCount " + t.rowCount + ", ids " + JSON.stringify(ids(t).slice(0, 14));
        }
        catch (e) { s += " [state read failed: " + e + "]"; }
        return s;
    };
    const settle = async (pred, what, ms = 8000) => {
        const ok = await wvT.waitFor(() => { try { return pred() || null; } catch (e) { return null; } }, ms, 50);
        assert.ok(ok, what + " (rows: " + JSON.stringify(ids().slice(0, 12)) + "; " + scrollState() + ")");
        // What the wait found (a row element): pressed as it is, never read again -- a second rowEl() can find the
        // row out of the drawn range again (b4c2m, Z10, 2026-12-08: "el is null").
        return ok;
    };
    const frame = (w = win) => new Promise(res => w.requestAnimationFrame(() => res(undefined))).then(() => wvT.sleep(60));
    const mouse = (el, type, init = {}) => el.dispatchEvent(new el.ownerDocument.defaultView.MouseEvent(type,
        Object.assign({ bubbles: true, cancelable: true, button: 0, detail: 1 }, init)));
    /** A press and a release on the row's text, as a click on it. */
    const press = (el, init = {}) => {
        const t = el.querySelector(".cell-text") || el;
        mouse(t, "mousedown", init);
        mouse(t, "mouseup", init);
        mouse(t, "click", init);
    };
    const fixture = () => [
        { id: "wvbmt-f", type: "folder", name: P + "Folder", created: new Date().toISOString(), children: [
            { id: "wvbmt-b", type: "collection", libraryID: L, collectionKey: B.key, label: P + "Beta", created: new Date().toISOString() },
        ] },
        { id: "wvbmt-a", type: "collection", libraryID: L, collectionKey: A.key, label: P + "Alpha", created: new Date().toISOString() },
        { id: "wvbmt-m", type: "collection", libraryID: L, collectionKey: "WVBMTXX1", label: P + "Gone", created: new Date().toISOString() },
    ];

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        lib = wvT.lib();
        for (const m of ["_wvBmLayout", "_wvBmpOn", "_wvBmpRender", "_wvBmpCapture", "_wvBmpRestore", "_wvBmpState",
            "_wvBmpLayoutState", "_wvBmpSetLayoutState", "_wvBmpTeardown", "_wvBmLayoutWireAll", "_bmInit", "_bmPersistSilent",
            "_bmActivateBookmark"]) wvT.method(m);
        win = Zotero.getMainWindow();
        doc = win.document;
        cv = treeOf();
        L = Zotero.Libraries.userLibraryID;
        layoutHad = Services.prefs.getBranch("extensions.zotero.").prefHasUserValue(LAYOUT) ? Zotero.Prefs.get(LAYOUT) : undefined;
        stateWas = wv._wvBmpCapture(win) || null;
        A = new Zotero.Collection({ libraryID: L, name: P + "Alpha" }); await A.saveTx();
        B = new Zotero.Collection({ libraryID: L, name: P + "Beta" }); await B.saveTx();
        await wv._bmInit();
        savedTree = JSON.parse(JSON.stringify(wv._bmDoc.bookmarks));
        wv._bmDoc.bookmarks.splice(0, wv._bmDoc.bookmarks.length, ...fixture());
        await wv._bmPersistSilent();
        await cv.selectLibrary(L);
        Zotero.Prefs.set(LAYOUT, "tree");
        await frame();
        assert.equal(wv._wvBmLayout().id, "tree", "fixture: the tree layout shown (built, not a stub)");
        wv._wvBmpRestore(win, null);
        wv._wvBmpRender(win, true);
    });

    after(async function () {
        try { if (W2 && !W2.closed) W2.close(); } catch (e) {}
        try { if (layoutHad === undefined) Zotero.Prefs.clear(LAYOUT); else Zotero.Prefs.set(LAYOUT, layoutHad); } catch (e) {}
        try { wv._wvBmpRestore(win, stateWas); } catch (e) {}
        try { if (savedTree) { wv._bmDoc.bookmarks.splice(0, wv._bmDoc.bookmarks.length, ...savedTree); await wv._bmPersistSilent(); } } catch (e) {}
        try { wv._wvUndoClear(wv._wvBmUndoScope("lib")); } catch (e) {}
        for (const o of [B, A]) { try { if (o) await o.eraseTx(); } catch (e) {} }
        try { await cv.selectLibrary(L); } catch (e) {}
        try { win.focus(); } catch (e) {}
    });

    // ---- spike T0 ----

    it("T0: the block is spliced in at the top of the tree -- heading, bookmarks, separator -- and My Library's row keeps the selection", async () => {
        await settle(() => ids()[0] === HEAD, "the heading first");
        const all = ids();
        assert.include(all, "WVBMT:wvbmt-f", "the folder row");
        assert.include(all, "WVBMT:wvbmt-a", "the bookmark row");
        assert.include(all, "WVBMT:wvbmt-m", "the missing bookmark's row");
        assert.notInclude(all, "WVBMT:wvbmt-b", "the closed folder's bookmark not shown");
        const sep = idx(SEP);
        assert.isAbove(sep, 0, "the separator");
        assert.equal(all[sep + 1], "L" + L, "My Library right after the separator");
        for (let i = 0; i <= sep; i++) assert.isFalse(cv.isSelectable(i), "row " + all[i] + " not selectable");
        assert.equal(focusedID(), "L" + L, "Zotero's selection still on My Library (shifted with the rows)");
        assert.equal(cv.getRow(0).level, 0, "the heading at level 0");
        assert.equal(cv.getRow(idx("WVBMT:wvbmt-a")).level, 1, "a bookmark at level 1");
        assert.strictEqual(cv._rowMap[HEAD], 0, "the row map knows the heading");
        assert.strictEqual(cv._rowMap["L" + L], sep + 1, "the row map knows My Library where it is");
    });

    it("T0: a press and release on a bookmark row reaches Weavero with Zotero's selection untouched by the press", async () => {
        // The click selects the bookmark's collection, and Zotero scrolls the tree to show it (selectByID's
        // ensureRowIsVisible); the selectLibrary at the end does not scroll back. Left scrolled, the tree no longer
        // drew the heading for the next tests' "drawn" checks: scrolled 88 px with the Feeds tab's switch row
        // above the tree (a 255-px tree), 55 px without it (288 px), past the drawn rows only in the first case
        // (Zotero 10, feedsel probe 2026-12-06). The test puts back the scroll it found, through Zotero's own
        // WindowedList.scrollTo (lib/scroll-keep.ts), even when an assertion fails.
        const jw = cv.tree && cv.tree._jsWindow;
        const scrollWas = jw && typeof jw.scrollOffset === "number" ? jw.scrollOffset : null;
        try {
            await settle(() => rowEl("WVBMT:wvbmt-a"), "the bookmark row drawn");
            const was = focusedID();
            const el = rowEl("WVBMT:wvbmt-a");
            const t = el.querySelector(".cell-text") || el;
            mouse(t, "mousedown");
            await frame();
            assert.equal(focusedID(), was, "Zotero's selection unchanged by the press on a header row");
            mouse(t, "mouseup");
            mouse(t, "click");
            await settle(() => focusedID() === "C" + A.id, "the bookmark's collection selected");
            await cv.selectLibrary(L);
        }
        finally {
            try {
                const jw2 = cv.tree && cv.tree._jsWindow;
                if (scrollWas !== null && jw2 && typeof jw2.scrollTo === "function") { jw2.scrollTo(scrollWas); await frame(); }
            } catch (e) {}
        }
    });

    it("T0: Zotero's notifier paths with the block in the tree: a collection added, renamed and erased", async () => {
        await settle(() => ids()[0] === HEAD, "the heading first");
        const C = new Zotero.Collection({ libraryID: L, name: P + "Gamma" });
        await C.saveTx();
        try {
            await settle(() => idx("C" + C.id) > idx(SEP), "the new collection drawn under My Library");
            assert.equal(ids()[0], HEAD, "the block still on top after an add");
            C.name = P + "Gamma 2";
            await C.saveTx();
            await settle(() => idx("C" + C.id) > idx(SEP), "the renamed collection where it belongs");
            assert.equal(ids()[0], HEAD, "the block still on top after a rename");
        }
        finally { await C.eraseTx(); }
        await settle(() => idx("C" + C.id) < 0, "the erased collection gone");
        assert.equal(ids()[0], HEAD, "the block still on top after an erase");
        // A full rebuild of the rows (Zotero's reload): the block comes back by itself.
        try {
            await cv.reload();
            await settle(() => ids()[0] === HEAD && idx("WVBMT:wvbmt-a") > 0, "the block after a reload");
            assert.equal(ids().filter(id => id === HEAD).length, 1, "one heading, never two");
        }
        finally {
            // Zotero's reload leaves the selection's events suppressed (collectionTree.jsx refresh, src-ts-windows.md);
            // and the erase above moved the selection to the row after it (_selectAfterRowRemoval: My Publications
            // here). Both put back, so the next tests start on My Library with a live selection (bmlT5 D1).
            cv.selection.selectEventsSuppressed = false;
            await cv.selectLibrary(L);
        }
    });

    // ---- what works ----

    it("the rows look like Zotero's: the heading's twisty and ribbon, the folder's twisty and icon, a bookmark's icon and name", async () => {
        await settle(() => rowEl(HEAD) && rowEl("WVBMT:wvbmt-f") && rowEl("WVBMT:wvbmt-a"), "the rows drawn");
        const h = rowEl(HEAD), f = rowEl("WVBMT:wvbmt-f"), a = rowEl("WVBMT:wvbmt-a"), m = rowEl("WVBMT:wvbmt-m");
        assert.equal(h.getAttribute("data-wv-bmt"), "head");
        assert.ok(h.querySelector(".twisty.open"), "the heading's twisty, open");
        assert.ok(h.querySelector(".cell-icon.wv-bml-tree-ribbon"), "the heading's ribbon in the icon slot");
        assert.isAbove(h.querySelector(".cell-text").textContent.trim().length, 0, "the heading's text (weavero-bm-title)");
        assert.equal(f.getAttribute("data-wv-bm-id"), "wvbmt-f");
        assert.ok(f.querySelector(".twisty"), "the folder's twisty");
        assert.notOk(f.querySelector(".twisty.open"), "closed");
        assert.ok(f.querySelector("img.cell-icon"), "the folder's icon");
        assert.equal(a.querySelector(".cell-text").textContent, P + "Alpha", "the bookmark's name");
        assert.ok(a.querySelector("img.cell-icon"), "the bookmark's icon");
        assert.notOk(a.querySelector(".twisty"), "no twisty on a bookmark");
        assert.isTrue(m.classList.contains("wv-bml-tree-missing"), "a missing target marked");
    });

    it("the heading and a folder open and close, per window (by.tree.closed, the shared open folders); Zotero's selection stays on its row", async () => {
        // The selection is SET first (tests.md), on the row right after the block -- the splice's boundary, where
        // bmtShiftSel starts -- then on a collection further down. bmlT2 / bmlT5 "D1" was this test's premise: it
        // never selected My Library and inherited My Publications from the notifier test's erase (Zotero's
        // _selectAfterRowRemoval), which the folder's row then correctly moved by one.
        try {
            for (const target of ["L" + L, "C" + A.id]) {
                await cv.selectByID(target);
                await settle(() => focusedID() === target, "fixture: " + target + " selected -- " + selState());
                const kept = (step, before) => assert.equal(focusedID(), target,
                    "the selection on " + target + " " + step + " -- before: " + before + " | after: " + selState());
                // A folder: press its row.
                await settle(() => rowEl("WVBMT:wvbmt-f"), "the folder row drawn");
                let before = selState();
                press(rowEl("WVBMT:wvbmt-f"));
                await settle(() => idx("WVBMT:wvbmt-b") > idx("WVBMT:wvbmt-f"), "the folder's bookmark under it");
                assert.include(wv._wvBmpState(win).open, "wvbmt-f", "the window's open folders");
                assert.equal(cv.getRow(idx("WVBMT:wvbmt-b")).level, 2, "one level in");
                kept("through the folder's opening (one row more in the block)", before);
                // The twisty: Zotero's toggleOpenState (the per-tree layer).
                before = selState();
                cv.toggleOpenState(idx("WVBMT:wvbmt-f"));
                await settle(() => idx("WVBMT:wvbmt-b") < 0, "closed by its twisty");
                assert.notInclude(wv._wvBmpState(win).open, "wvbmt-f");
                kept("through the twisty's close (one row less)", before);
                // The heading.
                await settle(() => rowEl(HEAD), "the heading drawn");
                before = selState();
                press(rowEl(HEAD));
                await settle(() => ids()[1] === SEP, "the heading folded: only the separator under it");
                assert.isTrue(wv._wvBmpLayoutState(win, "tree").closed === true, "by.tree.closed");
                kept("through the heading's fold (the bookmarks' rows gone)", before);
                before = selState();
                press(rowEl(HEAD));
                await settle(() => idx("WVBMT:wvbmt-a") > 0, "the heading open again");
                assert.deepEqual(wv._wvBmpLayoutState(win, "tree"), {}, "open: no slice");
                kept("through the heading's unfold (the rows back)", before);
            }
        }
        finally {
            // The block as the next tests expect it, whatever failed above: the folder closed, the heading open,
            // My Library selected.
            try { wv._wvBmpSetFolderOpen(win, "wvbmt-f", false); } catch (e) {}
            try { wv._wvBmpSetLayoutState(win, "tree", {}); } catch (e) {}
            await wvT.waitFor(() => idx("WVBMT:wvbmt-a") > 0 && idx("WVBMT:wvbmt-b") < 0, 4000, 50);
            try { await cv.selectLibrary(L); } catch (e) {}
        }
    });

    it("a bookmark opens in the window it is clicked in; the middle button opens it in the background", async function () {
        W2 = await wvT.openMainWindow();
        try {
            assert.ok(W2, "fixture: a second main window");
            try { win.focus(); } catch (e) {}
            await settle(() => W2.ZoteroPane && treeOf(W2) && colPane(W2), "fixture: the second window's tree");
            await settle(() => ids(treeOf(W2))[0] === HEAD, "the block in the second window too");
            await cv.selectLibrary(L);
            await treeOf(W2).selectLibrary(L);
            // Zotero 10 (no windows of its own): the second window is Weavero's clean window, whose enforcer
            // (tabs.ts _wvInitDevMainWindow, enforceLib) selects My Library again every 250 ms, up to 10 passes,
            // until a pass reads My Library as the window's selected row (ZoteroPane.getCollectionTreeRows()[0]).
            // `_wvDevInitDone`, what openMainWindow waits for, is raised right after its first pass, so a press
            // landing before the stopping pass was undone: the second window back on My Library (bmlT7 Z10,
            // ef04954f, "the second window on the collection"; green on both legs in bmlT5 at 97aee8f9 -- timing).
            // Wait for that row on My Library, then one pass.
            if (!wvT.nativeWindows()) {
                const shownRow = () => { try { const r = W2.ZoteroPane.getCollectionTreeRows(); return r && r[0] ? r[0].id : null; } catch (e) { return null; } };
                const onLib = await wvT.waitFor(() => shownRow() === "L" + L || null, 8000, 50);
                assert.ok(onLib, "fixture: the second window's selected row on My Library (it is " + shownRow() + ")");
                await wvT.sleep(400);   // fixed-wait: one 250-ms pass of the clean window's enforcer, the one that stops it
            }
            press(await settle(() => rowEl("WVBMT:wvbmt-a", treeOf(W2)), "the row drawn in the second window"));
            // The message carries the SECOND window's selection, read at the failure (settle's own rows are the first
            // window's).
            const onA = await wvT.waitFor(() => { try { return focusedID(treeOf(W2)) === "C" + A.id || null; } catch (e) { return null; } }, 8000, 50);
            assert.ok(onA, "the second window on the collection -- second window: " + selState(treeOf(W2)));
            assert.equal(focusedID(), "L" + L, "the first window unchanged -- " + selState());
            // Folding is the window's own.
            // The press above selected the collection in the second window, which scrolls its tree to it: the heading
            // may sit above the drawn range now, so it is waited for (rowEl scrolls it back) like every other row.
            press(await settle(() => rowEl(HEAD, treeOf(W2)), "the heading drawn in the second window"));
            await settle(() => ids(treeOf(W2))[1] === SEP, "folded in the second window");
            assert.isTrue(ids()[1] !== SEP, "still open in the first -- " + selState());
            // The middle button: the gesture reaches _bmActivateBookmark with button 1 (open-where.ts decides).
            const orig = wv._bmActivateBookmark;
            let got = null;
            wv._bmActivateBookmark = function (bm, e, w) { got = { id: bm && bm.id, button: e && e.button, w }; };
            try {
                const el = await settle(() => rowEl("WVBMT:wvbmt-a"), "the row drawn in the first window");
                mouse(el.querySelector(".cell-text"), "auxclick", { button: 1 });
                assert.ok(got, "the middle button opened the bookmark");
                assert.equal(got.id, "wvbmt-a");
                assert.equal(got.button, 1, "as a middle click (a tab in the background)");
                // A boolean, never the window itself: chai's message inspection of a window throws.
                assert.isTrue(got.w === win, "in the window it was clicked in");
            }
            finally { wv._bmActivateBookmark = orig; }
        }
        finally {
            // The second window closed and the first window's heading open, whatever failed above, so the menus
            // test after this one starts clean (bmlT2: a red check here left W2 open and the heading folded).
            try {
                if (W2 && !W2.closed) {
                    const w2 = W2;
                    w2.close();
                    await wvT.waitFor(() => w2.closed, 10000);
                }
            }
            catch (e) {}
            W2 = null;
            try { win.focus(); } catch (e) {}
            try { wv._wvBmpSetLayoutState(win, "tree", {}); } catch (e) {}
            await wvT.waitFor(() => idx("WVBMT:wvbmt-a") > 0, 4000, 50);
        }
    });

    it("right-click menus: the heading's (Add Bookmark, New Folder, the sort), a folder's and a bookmark's", async () => {
        const menuOf = () => doc.getElementById("wv-bm-row-menu");
        const ctx = (el) => mouse(el.querySelector(".cell-text") || el, "contextmenu", { button: 2, screenX: 100, screenY: 100 });
        const hide = async () => { const m = menuOf(); if (m) { m.hidePopup(); await wvT.waitFor(() => !menuOf(), 4000, 50); } };
        // Weavero's collections-tree gestures (pane.ts _wvWireCollectionTreeGestures) take every right-click on a
        // header row in capture on the pane, above the tree: they must let the block's rows through (bmlT2 / bmlT5
        // D3: no menu at all). The check counts only with them wired.
        assert.ok(doc._wvCollTreeGestures && typeof doc._wvCollTreeGestures.onContext === "function",
            "fixture: the collections-tree gestures wired on the pane");
        await settle(() => rowEl(HEAD), "the heading drawn");
        ctx(rowEl(HEAD));
        await settle(() => menuOf() && menuOf().state === "open", "the heading's menu open");
        assert.ok(menuOf().querySelector("menu"), "Add Bookmark submenu");
        assert.lengthOf(menuOf().querySelectorAll("menuitem[type='radio']"), 5, "the sort: manual, name, date, ascending, descending");
        await hide();
        ctx(rowEl("WVBMT:wvbmt-f"));
        await settle(() => menuOf() && menuOf().state === "open", "the folder's menu open");
        await hide();
        ctx(rowEl("WVBMT:wvbmt-a"));
        await settle(() => menuOf() && menuOf().state === "open", "the bookmark's menu open");
        await hide();
        assert.notOk(doc.getElementById("zotero-collectionmenu").state === "open", "Zotero's collection menu never opened");
    });

    it("no Bookmarks button in the collections toolbar, and no drop onto the block's rows", async () => {
        assert.notOk(barOf().querySelector(".wv-bm-tb-button"), "no Bookmarks button");
        let prevented = false;
        const ev = { preventDefault() { prevented = true; }, dataTransfer: { dropEffect: "move" }, currentTarget: rowEl(HEAD) };
        cv.onDragOver(ev, 0);
        assert.isFalse(prevented, "a drop over the heading refused (STUB: drop on the heading)");
        assert.equal(ev.dataTransfer.dropEffect, "none");
    });

    it("Zotero's collection search hides the block; clearing it brings it back", async () => {
        await cv.setFilter("zzzz-no-such-collection");
        try {
            await settle(() => idx(HEAD) < 0, "no block while filtering (STUB: the search filtering the bookmarks)");
        }
        finally { await cv.setFilter(""); }
        await settle(() => ids()[0] === HEAD, "the block back");
    });

    it("a switch to another layout, and the teardown, leave nothing of the block in the tree", async () => {
        const nothingLeft = (what) => {
            assert.equal(ids().filter(id => id.startsWith("WVBMT:")).length, 0, what + ": no row of the block");
            assert.lengthOf(colPane().querySelectorAll("[data-wv-bmt], [class*='wv-bml-tree-']"), 0, what + ": no mark on a row element");
            for (const m of ["isContainerEmpty", "toggleOpenState", "renderItem"]) {
                assert.notInclude(lib.wvWrapLayers(cv, m).map(l => l.layer), "bmltree", what + ": no layer on " + m);
            }
            const proto = win.require("zotero/collectionTree").prototype;
            for (const m of ["_refreshRowMap", "onDragOver", "onDrop"]) {
                assert.notInclude(lib.wvWrapLayers(proto, m).map(l => l.layer), "bmltree", what + ": no class layer on " + m);
            }
            assert.equal(focusedID(), "L" + L, what + ": the selection kept");
        };
        await settle(() => ids()[0] === HEAD, "the block");
        // To another layout with a list (classic until it was archived, 2026-12-06).
        Zotero.Prefs.set(LAYOUT, "tabs");
        await frame();
        await frame();
        nothingLeft("tree -> tabs");
        Zotero.Prefs.set(LAYOUT, "tree");
        await frame();
        wv._wvBmpRender(win, true);
        await settle(() => ids()[0] === HEAD, "the block back");
        wv._wvBmpTeardown();
        await frame();
        nothingLeft("teardown");
        wv._wvBmLayoutWireAll();
        await settle(() => ids()[0] === HEAD, "the block back after wiring again");
    });

    // Review of 1.3.0-bml.1, should-fix 2 (written UNRUN with 1.3.0-bml.2): a column the view list no longer
    // reaches (a closed library tab's, on Zotero 11) still saying "tree" kept the class layers on Zotero's
    // CollectionTree through the teardown -- a disable leftover (zzz-disable-leftovers.spec.js), a dead object under
    // zotero#6080. Here a stand-in for that column: an element outside every library view, carrying the attribute.
    it("the teardown takes the class layers off even while a column outside the view list says \"tree\"", async () => {
        const proto = win.require("zotero/collectionTree").prototype;
        const layers = () => ["_refreshRowMap", "onDragOver", "onDrop"].filter(m => lib.wvWrapLayers(proto, m).some(l => l.layer === "bmltree"));
        await settle(() => ids()[0] === HEAD, "fixture: the block");
        assert.isAbove(layers().length, 0, "fixture: the class layers on");
        const stray = doc.createXULElement("vbox");
        stray.id = "wv-test-stray-collections-pane";
        stray.setAttribute("data-wv-bm-layout", "tree");
        doc.documentElement.appendChild(stray);
        try {
            assert.notInclude(lib.wvViewEls(doc, "zotero-collections-pane"), stray, "fixture: outside the view list");
            wv._wvBmpTeardown();
            await frame();
            assert.deepEqual(layers(), [], "no class layer left on Zotero's CollectionTree");
            assert.isFalse(stray.hasAttribute("data-wv-bm-layout"), "the stray column's attribute gone");
            assert.lengthOf(doc.querySelectorAll("[data-wv-bm-layout]"), 0, "no column says a layout");
        }
        finally { stray.remove(); }
        wv._wvBmLayoutWireAll();
        await settle(() => ids()[0] === HEAD, "the block back after wiring again");
    });
});
