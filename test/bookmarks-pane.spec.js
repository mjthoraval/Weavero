/* global describe, it, before, after, beforeEach, afterEach, assert, Zotero, Services, InspectorUtils */
// Runs under the bookmarks layout "tabs" (bm-layouts.ts, 2026-12-05): the shared list as the tabs show it.
// The contract every layout keeps: bookmarks-layouts.spec.js.

// The Bookmarks tab of the collections column (bookmarks-pane.ts; MJT 2026-11-27, "All ok. You can go.",
// work/collections-organization-2026-11-27.md, recommendation 2; the left-pane tabs, MJT 2026-11-29, plan
// work/bookmarks-tabs-plan-2026-11-29.md): the bookmarks in the tree's place, at the column's full height, while
// the column's Bookmarks tab is active (left-tabs.ts; the tab strip itself: left-tabs.spec.js); folders open in
// place; a click goes where the dropdown's click goes; items dropped on a collection's bookmark go into that
// collection; per window, saved with the window's session record. The dropdown stays. Until the tabs: a pane of
// its own above the tree, a splitter, a fold twisty and a "Bookmarks only" switch (tests rewritten with them).
// The tools (1.3.0-lefttabs.5): on the collections toolbar's row 2 -- "+", New Folder, Sort at its start
// (`.wv-lt-bmtools`), the magnifier then the funnel at its end (`.wv-lt-bmsearch`) -- and the open search
// row, the field only, at the pane's top under the toolbar.
//
// The runner's own bookmarks.json holds this spec's entries while it runs (the store is put back after);
// the collections and the item it makes are erased at the end. Nothing else in the library changes.
//
// NO REAL MODAL, EVER (ltbT11, 2026-12-05: a click on the wrong tool opened Services.prompt's name prompt
// and the run hung until its 60-min cap, on Zotero 11 and 10): every test runs with the name prompt and the
// two "+" dialogs stubbed (`beforeEach`), each call recorded in `prompted`, the name prompt answering
// `promptAnswer` (null unless a test sets it). Services.prompt itself cannot be stubbed
// (native-saved-windows.spec.js): the one direct call this file could reach, Delete Folder's confirm, is
// on a context-menu entry no test runs.

describe("Weavero — the Bookmarks pane in the collections column", function () {
    this.timeout(90000);
    let wv, win, doc, cv, L, lib;
    let A, B, H, item;
    let savedTree = null, paneFound = null;
    const P = "WVBMP ";
    // The hang guard: the methods that would open a prompt or a dialog (bookmarks.ts: New Folder's and
    // Rename's name prompt, the "+" menu's Pick Item and Add Link), what each stubbed call got, the name
    // prompt's answer.
    const PROMPTS = ["_bmPromptName", "_bmAddBookmarksDialog", "_bmAddLinkDialog"];
    /** @type {any[]} */
    let prompted = [];
    /** @type {string | null} */
    let promptAnswer = null;
    /** @type {any[]} */
    let promptsHad = [];
    const libName = () => String(/** @type {any} */ (Zotero.Libraries.get(L)).name);
    // The bookmarks layout this spec runs under (bm-layouts.ts, the setting `bookmarksLayout`, a trial since
    // 2026-12-05; the default since 2026-12-06, set anyway): set in `before`, put back in `after` (a user value kept, else cleared).
    const LAYOUT = "weavero.bookmarksLayout";
    let layoutHad;
    const layoutSet = (id) => {
        layoutHad = Services.prefs.getBranch("extensions.zotero.").prefHasUserValue(LAYOUT) ? Zotero.Prefs.get(LAYOUT) : undefined;
        Zotero.Prefs.set(LAYOUT, id);
    };
    const layoutBack = () => {
        try { if (layoutHad === undefined) Zotero.Prefs.clear(LAYOUT); else Zotero.Prefs.set(LAYOUT, layoutHad); } catch (e) {}
    };

    const colPane = () => lib.wvViewEl(doc, "zotero-collections-pane");
    const treeBox = () => lib.wvViewEl(doc, "zotero-collections-tree-container");
    const pane = () => { const c = colPane(); return c ? c.querySelector(":scope > .wv-bmpane") : null; };
    // Builds before the tabs had one; none may be left.
    const splitter = () => { const c = colPane(); return c ? c.querySelector(":scope > .wv-bmpane-splitter") : null; };
    const strip = () => { const c = colPane(); return c ? c.querySelector(".wv-lt-strip") : null; };
    const tabBtn = (t) => { const s = strip(); return s ? s.querySelector(".wv-lt-tab-" + t) : null; };
    // The Bookmarks tab on (the window's state), as a click on its tab button does.
    const bookmarksTab = () => wv._wvBmpRestore(win, { tab: "bookmarks" });
    const rows = () => { const p = pane(); return p ? Array.from(p.querySelectorAll(".wv-bmp-row")) : []; };
    const rowOf = (id) => rows().find(r => r.getAttribute("data-wv-bm-id") === id) || null;
    const shown = (el) => !!el && win.getComputedStyle(el).display !== "none" && el.getBoundingClientRect().height > 0;
    const settle = async (pred, what, ms = 8000) => {
        const ok = await wvT.waitFor(() => { try { return pred() || null; } catch (e) { return null; } }, ms, 50);
        assert.ok(ok, what + " (rows: " + JSON.stringify(rows().map(r => r.getAttribute("data-wv-bm-id"))) + ")");
    };
    const click = (el) => el.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
    const focusedID = () => { const r = cv.getRow(cv.selection.focused); return r ? r.id : null; };
    const fixture = () => [
        { id: "wvbmp-f", type: "folder", name: P + "Folder", expanded: true, created: new Date().toISOString(), children: [
            { id: "wvbmp-b", type: "collection", libraryID: L, collectionKey: B.key, label: P + "Beta", created: new Date().toISOString() },
        ] },
        { id: "wvbmp-a", type: "collection", libraryID: L, collectionKey: A.key, label: P + "Alpha", created: new Date().toISOString() },
        { id: "wvbmp-u", type: "treerow", rowID: "U" + L, libraryID: L, label: P + "Unfiled", originalLabel: P + "Unfiled", created: new Date().toISOString() },
        { id: "wvbmp-m", type: "collection", libraryID: L, collectionKey: "WVBMPXX1", label: P + "Gone", created: new Date().toISOString() },
        { id: "wvbmp-h", type: "collection", libraryID: L, collectionKey: H.key, label: P + "Eta", created: new Date().toISOString() },
    ];

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        lib = wvT.lib();
        for (const m of ["_wvBmpOn", "_wvBmpWire", "_wvBmpRender", "_wvBmpCapture", "_wvBmpRestore", "_wvBmpDragOver", "_wvBmpDrop",
            "_wvBmpTeardown", "_bmActivateBookmark", "_bmIconInfo", "_bmInit", "_bmPersistSilent",
            ...PROMPTS]) wvT.method(m);
        win = Zotero.getMainWindow();
        doc = win.document;
        cv = win.ZoteroPane.collectionsView;
        L = Zotero.Libraries.userLibraryID;
        layoutSet("tabs");
        assert.isTrue(wv._wvBmpOn(), "fixture: the tabs layout shows a list");
        A = new Zotero.Collection({ libraryID: L, name: P + "Alpha" }); await A.saveTx();
        B = new Zotero.Collection({ libraryID: L, name: P + "Beta" }); await B.saveTx();
        H = new Zotero.Collection({ libraryID: L, name: P + "Eta" }); await H.saveTx();
        item = await wvT.createItem("book", { title: P + "Dropped" });
        await wv._bmInit();
        savedTree = JSON.parse(JSON.stringify(wv._bmDoc.bookmarks));
        wv._bmDoc.bookmarks.splice(0, wv._bmDoc.bookmarks.length, ...fixture());
        await wv._bmPersistSilent();
        // The suite keeps the Collections tab (000-helpers.spec.js root hook): put back after. The
        // tests below show the Bookmarks tab, whose list is drawn only there.
        paneFound = wv._wvBmpCapture(win) || null;
        bookmarksTab();
        wv._wvBmpRender(win);
        await cv.selectLibrary(L);
    });

    after(async function () {
        try { wv._wvBmpRestore(win, paneFound); } catch (e) {}
        layoutBack();
        try { if (savedTree) { wv._bmDoc.bookmarks.splice(0, wv._bmDoc.bookmarks.length, ...savedTree); await wv._bmPersistSilent(); } } catch (e) {}
        try { wv._wvUndoClear(wv._wvBmUndoScope("lib")); } catch (e) {}
        for (const o of [item, H, B, A]) { try { if (o) await o.eraseTx(); } catch (e) {} }
        try { await cv.selectLibrary(L); } catch (e) {}
    });

    // The hang guard (see the head of the file): the plugin's own prompt and dialogs, stubbed on the instance
    // for every test and given back after it (an own property restored, else deleted: the prototype's again).
    beforeEach(function () {
        prompted = [];
        promptAnswer = null;
        promptsHad = [];
        for (const m of PROMPTS) {
            promptsHad.push([m, Object.prototype.hasOwnProperty.call(wv, m), wv[m]]);
            wv[m] = m === "_bmPromptName"
                ? (_w, title, initial) => { prompted.push({ m, title, initial }); return promptAnswer; }
                : async () => { prompted.push({ m }); };
        }
    });
    afterEach(function () {
        for (const [m, own, fn] of promptsHad) {
            try { if (own) wv[m] = fn; else delete wv[m]; } catch (e) {}
        }
        promptsHad = [];
    });

    // Until the tabs: "the pane sits above the collections tree, a splitter between them, with its header:
    // title, fold twisty, Bookmarks only".
    it("the Bookmarks tab: the pane in the tree's place at the column's full height; no header, twisty, switch or splitter", async () => {
        await settle(() => pane() && rows().length >= 4 && shown(pane()), "the pane and its rows");
        const p = pane(), tb = treeBox(), cp = colPane();
        assert.ok(p && tb, "pane, tree container");
        assert.strictEqual(p.nextElementSibling, tb, "the pane right before the tree in the DOM");
        assert.equal(cp.getAttribute("data-wv-bmp-mode"), "only", "the column's mode");
        assert.isFalse(shown(tb), "the tree hidden");
        assert.isNull(splitter(), "no splitter");
        assert.isNull(p.querySelector(".wv-bmp-head, .wv-bmp-fold, .wv-bmp-only, .wv-bmp-title"), "no header, fold twisty or Bookmarks only switch");
        assert.isTrue(tabBtn("bookmarks") && tabBtn("bookmarks").hasAttribute("selected"), "its tab pressed");
        // Full height: the box the tree has in the Collections tab, from under the collections toolbar
        // down to the Tag Selector's splitter (or the column's end). Measured on the tree itself:
        // Zotero's splitter reaches 7 px up over the box before it (its drag area, _splitter.scss),
        // so its top is not that box's end (1.3.0-lefttabs runs on 10.0.8 and 11.0-beta.8).
        const toolbar = lib.wvViewEl(doc, "zotero-toolbar-collection-tree");
        const after = p.nextElementSibling && shown(p.nextElementSibling) ? p.nextElementSibling : null;
        assert.isNull(after, "nothing shown between the pane and what follows the tree");
        tabBtn("collections").doCommand();
        await settle(() => cp.getAttribute("data-wv-bmp-mode") === "coll" && shown(tb), "fixture: the Collections tab, its tree");
        await frame();
        const treeRect = tb.getBoundingClientRect();
        tabBtn("bookmarks").doCommand();
        await settle(() => cp.getAttribute("data-wv-bmp-mode") === "only" && shown(pane()), "fixture: the Bookmarks tab again");
        await frame();
        const pr = pane().getBoundingClientRect();
        const at = "pane " + pr.top + "-" + pr.bottom + ", tree " + treeRect.top + "-" + treeRect.bottom + ", toolbar end " + toolbar.getBoundingClientRect().bottom;
        assert.isAtMost(Math.abs(pr.top - toolbar.getBoundingClientRect().bottom), 1, "right under the toolbar: " + at);
        assert.isAtMost(Math.abs(pr.top - treeRect.top), 1, "where the tree starts: " + at);
        assert.isAtMost(Math.abs(pr.bottom - treeRect.bottom), 1, "down to where the tree ends: " + at);
    });

    it("its rows: the store's tree at the top level, in its order, each with the dropdown's icon; a missing target marked", () => {
        const top = rows().filter(r => r.getAttribute("data-wv-level") === "0").map(r => r.getAttribute("data-wv-bm-id"));
        assert.deepEqual(top, ["wvbmp-f", "wvbmp-a", "wvbmp-u", "wvbmp-m", "wvbmp-h"]);
        for (const bm of wv._bmDoc.bookmarks.filter(b => b.type !== "folder")) {
            const img = rowOf(bm.id).querySelector("img.wv-bmp-icon");
            assert.equal(img.getAttribute("src"), wv._bmIconInfo(bm, win).image, bm.id + ": the dropdown's icon");
        }
        assert.isTrue(rowOf("wvbmp-m").classList.contains("wv-bmp-missing"), "the orphan marked");
        assert.isFalse(rowOf("wvbmp-a").classList.contains("wv-bmp-missing"));
        assert.isTrue(rowOf("wvbmp-f").classList.contains("wv-bmp-folder"), "a folder row");
    });

    it("a folder opens in place, its bookmarks indented under it, and closes again", async () => {
        assert.isNull(rowOf("wvbmp-b"), "closed in a fresh window, whatever the store says");
        click(rowOf("wvbmp-f"));
        await settle(() => rowOf("wvbmp-b"), "open: its bookmark shown");
        const all = rows().map(r => r.getAttribute("data-wv-bm-id"));
        assert.equal(all.indexOf("wvbmp-b"), all.indexOf("wvbmp-f") + 1, "right under its folder");
        assert.equal(rowOf("wvbmp-b").getAttribute("data-wv-level"), "1");
        const ind = (id) => parseFloat(win.getComputedStyle(rowOf(id)).paddingInlineStart);
        assert.isAbove(ind("wvbmp-b"), ind("wvbmp-a"), "indented");
        assert.isTrue(rowOf("wvbmp-f").querySelector(".wv-bmp-twisty").classList.contains("open"), "its twisty open");
        click(rowOf("wvbmp-f").querySelector(".wv-bmp-twisty"));
        await settle(() => !rowOf("wvbmp-b"), "closed by its twisty");
    });

    it("a click on a collection's bookmark selects the collection, as in the dropdown; an orphan's click changes nothing", async () => {
        await cv.selectLibrary(L);
        click(rowOf("wvbmp-a"));
        await settle(() => focusedID() === "C" + A.id, "Alpha selected in the tree");
        click(rowOf("wvbmp-u"));
        await settle(() => focusedID() === "U" + L, "a tree row's bookmark: Unfiled Items selected");
        click(rowOf("wvbmp-m"));
        await wvT.sleep(400);
        assert.equal(focusedID(), "U" + L, "the orphan: nothing selected");
    });

    // Until the tabs: "fold and unfold" and "Bookmarks only hides the collections tree" (the switch and the
    // twisty went with the header; the tab strip replaces both).
    it("the Collections tab gives the tree back and hides the pane; the Bookmarks tab hides the tree again", async () => {
        assert.isTrue(shown(pane()) && !shown(treeBox()), "fixture: the Bookmarks tab");
        tabBtn("collections").doCommand();
        await settle(() => shown(treeBox()) && !shown(pane()), "the Collections tab: the tree, no pane");
        assert.equal(colPane().getAttribute("data-wv-bmp-mode"), "coll");
        assert.isTrue(tabBtn("collections").hasAttribute("selected") && !tabBtn("bookmarks").hasAttribute("selected"), "the Collections tab pressed");
        tabBtn("bookmarks").doCommand();
        await settle(() => !shown(treeBox()) && shown(pane()), "the Bookmarks tab again");
        assert.equal(colPane().getAttribute("data-wv-bmp-mode"), "only");
    });

    it("items dropped on a collection's bookmark go into that collection; other bookmarks refuse them", async () => {
        const fake = (types, data, rowEl) => {
            const r = rowEl.getBoundingClientRect();
            return {
                dataTransfer: { types, getData: (t) => (data[t] || ""), dropEffect: "", effectAllowed: "all", mozItemCount: 1 },
                clientY: r.top + r.height / 2, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false,
                currentTarget: rowEl, target: rowEl, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {},
            };
        };
        const ids = { "zotero/item": String(item.id) };
        // A drag from the items list: Zotero notes the collection row it comes from
        // (itemTree onDragStart), which its drop checks read.
        await cv.selectLibrary(L);
        const DD = /** @type {any} */ (Zotero).DragDrop;
        DD.currentDragSource = cv.getRow(cv.selection.focused);
        const over = fake(["zotero/item"], ids, rowOf("wvbmp-a"));
        assert.isTrue(wv._wvBmpDragOver(rowOf("wvbmp-a"), over), "over a collection's bookmark: taken");
        assert.isTrue(!!over.defaultPrevented);
        assert.notEqual(over.dataTransfer.dropEffect, "none");
        const off = fake(["zotero/item"], ids, rowOf("wvbmp-u"));
        wv._wvBmpDragOver(rowOf("wvbmp-u"), off);
        assert.isNotTrue(off.dataTransfer.dropEffect === "copy" || off.dataTransfer.dropEffect === "move", "over Unfiled's bookmark: no drop");
        try {
            const ok = await wv._wvBmpDrop(rowOf("wvbmp-a"), fake(["zotero/item"], ids, rowOf("wvbmp-a")));
            assert.isTrue(ok, "dropped");
        }
        finally { DD.currentDragSource = null; }
        await settle(() => A.hasItem(item.id), "the item in Alpha");
        assert.isFalse(B.hasItem(item.id), "and nowhere else");
    });

    it("a bookmark dragged within the pane moves as in the dropdown: before a row, into a folder", async () => {
        const fake = (rowEl, where) => {
            const r = rowEl.getBoundingClientRect();
            const y = where === "before" ? r.top + 1 : where === "after" ? r.bottom - 1 : r.top + r.height / 2;
            const data = { "weavero/bookmark": "wvbmp-u", "text/plain": "wvbmp-u" };
            return {
                dataTransfer: { types: ["weavero/bookmark", "text/plain"], getData: (t) => (data[t] || ""), dropEffect: "", effectAllowed: "move" },
                clientY: y, currentTarget: rowEl, target: rowEl, preventDefault() {}, stopPropagation() {},
            };
        };
        assert.isTrue(await wv._wvBmpDrop(rowOf("wvbmp-a"), fake(rowOf("wvbmp-a"), "before")), "dropped before Alpha");
        await settle(() => rows().filter(r => r.getAttribute("data-wv-level") === "0").map(r => r.getAttribute("data-wv-bm-id")).join() === "wvbmp-f,wvbmp-u,wvbmp-a,wvbmp-m,wvbmp-h", "Unfiled before Alpha");
        assert.deepEqual(wv._bmDoc.bookmarks.map(b => b.id), ["wvbmp-f", "wvbmp-u", "wvbmp-a", "wvbmp-m", "wvbmp-h"], "the store's order");
        assert.isTrue(await wv._wvBmpDrop(rowOf("wvbmp-f"), fake(rowOf("wvbmp-f"), "into")), "dropped into the folder");
        await settle(() => rowOf("wvbmp-u") && rowOf("wvbmp-u").getAttribute("data-wv-level") === "1", "inside the folder, the folder opened");
        assert.deepEqual(wv._bmDoc.bookmarks[0].children.map(b => b.id), ["wvbmp-b", "wvbmp-u"]);
    });

    it("a right-click offers the dropdown's menus: a bookmark's, a folder's", async () => {
        const menuAfter = async (el) => {
            el.dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, screenX: 10, screenY: 10 }));
            const m = await wvT.waitFor(() => doc.getElementById("wv-bm-row-menu"), 4000, 50);
            assert.ok(m, "a menu");
            const ids = Array.from(m.querySelectorAll(":scope > menuitem, :scope > menu")).map(x => x.getAttribute("data-l10n-id") || x.getAttribute("label"));
            try { m.hidePopup(); } catch (e) {}
            try { m.remove(); } catch (e) {}
            return ids;
        };
        const row = await menuAfter(rowOf("wvbmp-a"));
        for (const id of ["weavero-menu-bm-edit", "weavero-menu-bm-delete", "weavero-menu-bm-new-folder"]) assert.include(row, id, "a bookmark's menu: " + id);
        const folder = await menuAfter(rowOf("wvbmp-f"));
        for (const id of ["weavero-menu-bm-rename-folder", "weavero-menu-bm-new-subfolder", "weavero-menu-bm-delete-folder"]) assert.include(folder, id, "a folder's menu: " + id);
    });

    it("the window's state goes into its session record and its saved state, and comes back on restore", async () => {
        // The folder (closed again above) and the Collections tab: the defaults, nothing to save.
        if (rowOf("wvbmp-b")) click(rowOf("wvbmp-f"));
        await settle(() => !rowOf("wvbmp-b"), "fixture: folder closed");
        wv._wvBmpRestore(win, null);
        await settle(() => shown(treeBox()), "fixture: the Collections tab");
        assert.isUndefined(wv._wvBmpCapture(win), "defaults: nothing captured");
        tabBtn("bookmarks").doCommand();
        if (!rowOf("wvbmp-b")) click(rowOf("wvbmp-f"));
        await settle(() => rowOf("wvbmp-b") && !shown(treeBox()), "fixture: the Bookmarks tab, the folder open");
        const cap = wv._wvBmpCapture(win);
        assert.deepEqual(cap, { open: ["wvbmp-f"], by: { tabs: { tab: "bookmarks" } } }, JSON.stringify(cap));
        assert.deepEqual(wv._wvTabSessionCaptureMainState(win).bmPane, cap, "in the session record");
        assert.deepEqual(wv._wvWinStateCapture(win).bmPane, cap, "in the window's saved state");
        await wv._wvTabSessionApplyMainState(win, {});
        await settle(() => shown(treeBox()) && !rowOf("wvbmp-b"), "a session without one: the defaults (the Collections tab, folders closed)");
        assert.isUndefined(wv._wvBmpCapture(win));
        await wv._wvTabSessionApplyMainState(win, { bmPane: cap });
        await settle(() => !shown(treeBox()) && rowOf("wvbmp-b"), "the session's state back");
        // A state saved before the layouts (devline's flat pane state): its "Bookmarks only" is the tabs' Bookmarks
        // tab; its fold and height went with the layout they were for ("As in v1.3.0-beta.2", archived 2026-12-06).
        wv._wvBmpRestore(win, { only: true, folded: true, h: 140 });
        await settle(() => !shown(treeBox()) && shown(pane()), "an older only: the Bookmarks tab");
        assert.deepEqual(wv._wvBmpCapture(win), { by: { tabs: { tab: "bookmarks" } } }, "saved again in the new shape");
        wv._wvBmpRestore(win, { folded: true, h: 140 });
        await settle(() => shown(treeBox()) && !shown(pane()), "an older fold or height alone: the Collections tab");
        assert.isUndefined(wv._wvBmpCapture(win), "nothing kept of the archived layout's fold and height");
        bookmarksTab();
    });

    // TRIAL (feeds tab, 1.3.0-lefttabs.4; written unrun): the Feeds tab is saved and read back like the
    // Bookmarks tab while its option is on; with the option off a saved "feeds" falls back to Collections.
    // Since the merge into bmlayouts (1.3.0-bml.2, written unrun) the state is saved in the layouts' shape
    // (`by.tabs.tab`, the column's one active-view key); lefttabs' flat `tab` is still read.
    it("the Feeds tab in the window's state: saved and read back while on, the Collections tab while off", async () => {
        const key = "weavero.leftTabFeeds";
        await wvT.withPref(key, true, async () => {
            await settle(() => wv._wvLtViews().includes("feeds"), "fixture: the Feeds view on");
            wv._wvBmpRestore(win, { tab: "feeds" });
            await settle(() => colPane().getAttribute("data-wv-bmp-mode") === "feeds", "the Feeds tab restored (lefttabs' flat form)");
            assert.deepEqual(wv._wvBmpCapture(win), { by: { tabs: { tab: "feeds" } } }, "saved as feeds, in the layouts' shape");
            wv._wvBmpRestore(win, null);
            await settle(() => colPane().getAttribute("data-wv-bmp-mode") === "coll", "fixture: the Collections tab");
            wv._wvBmpRestore(win, { by: { tabs: { tab: "feeds" } } });
            await settle(() => colPane().getAttribute("data-wv-bmp-mode") === "feeds", "the Feeds tab restored (the layouts' form)");
            assert.equal(wv._wvLtTabOf(win), "feeds");
        });
        // Off: set false explicitly (the Feeds tab is on by default since 2026-12-06).
        await wvT.withPref(key, false, async () => {
            await settle(() => !wv._wvLtViews().includes("feeds"), "fixture: the Feeds view off again");
            wv._wvBmpRestore(win, { tab: "feeds" });
            await settle(() => colPane().getAttribute("data-wv-bmp-mode") === "coll", "a saved feeds tab with the option off: Collections");
            assert.equal(wv._wvLtTabOf(win), "collections");
        });
        bookmarksTab();
    });

    // Until the layouts: "the setting off" (collectionsBookmarksPane, archived on 2026-12-06 with the layout
    // "As in v1.3.0-beta.2").
    // The Feeds tab off, set explicitly: on (its default since 2026-12-06) it gives v125 the
    // [Collections][Feeds] strip (feeds-tab.spec.js, "every layout").
    it("a layout without a list (v125): no pane, no tabs, nothing left in the column; the tabs again: back", async () => {
        await wvT.withPref("weavero.leftTabFeeds", false, () => wvT.withPref(LAYOUT, "v125", async () => {
            await settle(() => !pane() && !strip(), "gone");
            assert.isFalse(colPane().hasAttribute("data-wv-bmp-mode"), "no mode on the column");
            assert.isFalse(colPane().hasAttribute("data-wv-bm-layout"), "no layout on the column");
            assert.lengthOf(doc.querySelectorAll("[id^='wv-bml-']"), 0, "no layout's sheet");
            assert.isNull(doc.getElementById("wv-bmpane-style"), "no sheet");
            assert.isNull(doc.getElementById("wv-lt-style"), "nor the tabs' sheet");
            assert.isNull(doc.getElementById("wv-bookmarks-style"), "nor the dropdown's it borrowed (the dropdown closed)");
            assert.lengthOf(doc.querySelectorAll(".wv-lt-strip, .wv-lt-bmtools"), 0, "no strip, no tools box");
            assert.isTrue(shown(treeBox()), "the tree shown");
        }));
        await settle(() => pane() && strip() && rows().length, "back");
    });

    it("teardown leaves no element, sheet, mode or listener; wiring again rebuilds it", async () => {
        bookmarksTab();
        await settle(() => !shown(treeBox()), "fixture: the Bookmarks tab");
        wv._wvBmpTeardown();
        assert.isNull(pane(), "no pane");
        assert.isNull(splitter(), "no splitter");
        assert.isNull(strip(), "no tab strip");
        assert.lengthOf(doc.querySelectorAll(".wv-bmpane, .wv-bmpane-splitter, [id^='wv-bmpane'], .wv-lt-strip, .wv-lt-bmtools, [id^='wv-lt-'], [data-wv-bm-layout], [id^='wv-bml-']"), 0, "nothing of it in the document");
        assert.isFalse(colPane().hasAttribute("data-wv-bmp-mode"), "no mode");
        assert.isTrue(shown(treeBox()), "the tree shown");
        wv._wvBmpWire(win);
        await settle(() => pane() && strip() && rows().length, "rebuilt");
        assert.isFalse(shown(treeBox()), "with the window's state (the Bookmarks tab)");
    });

    // The tools are drawn with the dropdown's sheet (bookmarks.ts BM_POPUP_CSS, #wv-bookmarks-style). Every
    // rebuild of the dropdown's toolbar button took the sheet away (_teardownBookmarksToolbarButton), and the
    // tools showed dark and unstyled -- Zotero's native button skin -- until the pane's next render (MJT after
    // each lefttabs install, 2026-12-05). The tools sit in the collections toolbar
    // since 1.3.0-lefttabs.3 on two rows: "+", New Folder, Sort at row 2's start (`.wv-lt-bmtools`), the magnifier
    // and the funnel at its end (`.wv-lt-bmsearch`; row 1's end in lefttabs.3 and .4).
    it("the tools keep their sheet when the toolbar button is rebuilt", async () => {
        for (const m of ["_setupBookmarksToolbarButton", "_teardownBookmarksToolbarButton"]) wvT.method(m);
        bookmarksTab();
        const bmBar = () => colPane().querySelector(".wv-lt-bmtools"), bmSearch = () => colPane().querySelector(".wv-lt-bmsearch");
        await settle(() => !shown(treeBox()) && bmBar() && bmBar().querySelector(".wv-bm-iconbtn") && bmSearch() && bmSearch().querySelector(".wv-bm-searchbtn"), "fixture: the Bookmarks tab, its tools");
        const check = (what) => {
            assert.ok(doc.getElementById("wv-bookmarks-style"), what + ": the sheet is there");
            // The first tool of row 2 (the +), and the magnifier: Sort is not one to test, the tabs' sheet
            // already gives it `padding-inline: 0`.
            for (const [el, name] of [[bmBar().querySelector(".wv-bm-iconbtn"), "row 2's first tool"], [bmSearch().querySelector(".wv-bm-searchbtn"), "the magnifier"]]) {
                assert.ok(el, what + ": " + name);
                const cs = win.getComputedStyle(el);
                assert.equal(cs.paddingLeft, "0px", what + ": " + name + " styled by the sheet (padding)");
                assert.equal(cs.backgroundImage, "none", what + ": " + name + " without the native button skin");
            }
        };
        const btn = doc.getElementById("wv-bookmarks-toolbar-button");
        try {
            // As an install's destroy and the next instance's wiring do, with no await between.
            if (btn) btn.remove();
            wv._wvBmpWire(win);
            wv._setupBookmarksToolbarButton(win);
            check("the button rebuilt");
            const ah = "weavero.autoHideEmptyLibraryBookmarks";
            await wvT.withPref(ah, !Zotero.Prefs.get(ah), async () => { check("auto-hide flipped"); });
            check("auto-hide back");
            wv._teardownBookmarksToolbarButton(win);
            check("the button's own teardown, the pane on");
        }
        finally { try { wv._setupBookmarksToolbarButton(win); } catch (e) {} }
        // The sheet still goes with its last user: "the setting off" above asserts it.
    });

    // Before the store's first read (`_bmDoc` null) the list said "No bookmarks yet" and kept that drawing's
    // signature, so a render without force drew it again (MJT after each lefttabs install, 2026-12-05).
    it("no 'No bookmarks yet' before the store has loaded", async () => {
        bookmarksTab();
        await settle(() => !shown(treeBox()) && rows().length >= 4, "fixture: the Bookmarks tab, its rows");
        const docWas = wv._bmDoc, promWas = wv._bmInitPromise;
        let release = null;
        const pending = new Promise((res) => { release = res; });
        try {
            wv._bmInitPromise = pending;
            wv._bmDoc = null;
            wv._wvBmpRender(win, true);
            const list = pane().querySelector(":scope > .wv-bmp-list");
            assert.isNull(list.querySelector(".wv-bmp-empty"), "no empty hint while loading");
            assert.lengthOf(rows(), 0, "no row while loading");
            assert.equal(wv._bmListView({}).kind, "loading", "the view says loading");
            wv._bmDoc = docWas;
            release(docWas);
            wv._wvBmpRender(win);
            assert.isAtLeast(rows().length, 4, "the next render, without force, draws the rows: no signature was kept");
            assert.isNull(list.querySelector(".wv-bmp-empty"), "and no empty hint");
        }
        finally {
            wv._bmDoc = docWas;
            wv._bmInitPromise = promWas;
            if (release) release(docWas);
        }
    });

    // ---- The dropdown's tools in the pane (MJT 2026-11-27: "The same bookmarks button features
    // should be brought also to the in-pane bookmarks"): ONE implementation, bookmarks.ts
    // _bmRenderTools / _bmListView, called with the pane as its surface.

    // The tools in three boxes since 1.3.0-lefttabs.3 (TRIAL, bookmarks layouts): "+", New Folder and Sort at the
    // start of the collections toolbar's row 2 (left-tabs.ts `.wv-lt-bmtools`), the magnifier then the funnel at
    // its end (`.wv-lt-bmsearch`; row 1's end in lefttabs.3 and .4), the search row -- the field only -- at the top
    // of the pane, under the toolbar (`.wv-bmp-tools`). `tools()` looks in all three, as one box did.
    const bar = () => { const c = colPane(); return c ? c.querySelector(".wv-lt-bmtools") : null; };
    const sbox = () => { const c = colPane(); return c ? c.querySelector(".wv-lt-bmsearch") : null; };
    const row2 = () => { const p = pane(); return p ? p.querySelector(":scope > .wv-bmp-tools") : null; };
    const tools = () => {
        const boxes = () => [bar(), sbox(), row2()].filter(Boolean);
        return {
            querySelector: (s) => { for (const b of boxes()) { const x = b.querySelector(s); if (x) return x; } return null; },
            querySelectorAll: (s) => boxes().flatMap(b => Array.from(b.querySelectorAll(s))),
            contains: (n) => boxes().some(b => b.contains(n)),
        };
    };
    // EVERY TOOL BY NAME, never by its index (ltbT11, 2026-12-05: `toolBtns()[0]`, New Folder until lefttabs.2,
    // was "+" since lefttabs.3; the index shifted under each test, and the one that then clicked New Folder for
    // Sort opened a real name prompt). The tooltip names a tool wherever it is drawn; Sort by its class (its
    // tooltip names the sort that is on), the funnel by its class (its tooltip says what is filtered).
    const tipBtn = (box, id) => box ? Array.from(box.querySelectorAll(".wv-bm-iconbtn")).find(b => b.getAttribute("title") === lib.wvStr(id)) || null : null;
    const plusBtn = (box = tools()) => tipBtn(box, "weavero-bm-add-bookmarks-tip");
    const newFolderBtn = (box = tools()) => tipBtn(box, "weavero-bm-new-folder-tip");
    const sortBtn = (box = tools()) => box ? box.querySelector(".wv-bm-iconbtn.wv-bm-lib-sortbtn") : null;
    const magnifier = (box = tools()) => tipBtn(box, "weavero-bm-search-tip");
    const funnelBtn = (box = tools()) => box ? box.querySelector(".wv-bm-iconbtn.wv-bm-funnelbtn") : null;
    // The tools SHOWN in a box's tool rows, in their DOM order (the pane: row 2's start, then its end).
    const rowTools = (box = tools()) => Array.from(box.querySelectorAll(".wv-bm-actions > .wv-bm-iconbtn")).filter(b => shown(b));
    const toolName = (b) => !b ? "none" : b.classList.contains("wv-bm-lib-sortbtn") ? "sort" : b.classList.contains("wv-bm-funnelbtn") ? "funnel" : b.getAttribute("title");
    /** The tools `got` are the nodes `want`, in that order (identity, not likeness). */
    const sameTools = (got, want, what) => assert.isTrue(got.length === want.length && got.every((x, i) => !!x && x === want[i]),
        what + " (drawn: " + got.map(toolName).join(", ") + ")");
    const R = (el) => el.getBoundingClientRect();
    /** The collections toolbar's content end: where row 2 ends. */
    const tbEnd = () => { const t = bar().parentNode; return R(t).right - parseFloat(win.getComputedStyle(t).paddingRight); };
    const topIDs = () => rows().filter(r => r.getAttribute("data-wv-level") === "0").map(r => r.getAttribute("data-wv-bm-id"));
    // The dropdown's button is hidden while the column's tabs are there (left-tabs.ts), kept in the DOM: shown
    // while a test opens the dropdown, so that its panel has an anchor on screen (an inline !important outranks
    // the tabs' sheet).
    const bmBtnShown = (on) => {
        const b = doc.getElementById("wv-bookmarks-toolbar-button");
        if (!b) return;
        if (on) b.style.setProperty("display", "flex", "important");
        else b.style.removeProperty("display");
    };
    const hideDropdown = () => { try { wv._bmHidePopup(win); } finally { bmBtnShown(false); } };
    const closeMenu = (m) => { try { m.hidePopup(); } catch (e) {} try { m.remove(); } catch (e) {} };

    // Until 1.3.0-dev.118: five tools, "(add, new folder, sort, search, filter)", the search fourth. The
    // funnel left the row for the end of the search field (MJT 2026-12-01), so the row shows four, the
    // magnifier last; what is DRAWN in the row (the funnel put away included) is still the dropdown's.
    // Until the tabs: four tools under the pane's title, "+" (add) first. lefttabs.1-2: on the collections
    // toolbar's one row, New Folder in New Collection's place, no "+". Since lefttabs.3 (TRIAL, bookmarks layouts:
    // MJT 2026-12-05, the tab's tools "a new line below the tabs switching line"): "+", New Folder and Sort on row 2,
    // the magnifier then the funnel (always shown, lefttabs.2) at row 1's end. Since lefttabs.5 (MJT 2026-12-05: "Put
    // the tabs switch to the top right, and the search and filter on the next line, as they belong to the tab"):
    // row 1 the view switch alone at its end; row 2 [+][New Folder][Sort] ... [magnifier][funnel].
    it("tools: the dropdown's, same icons and tooltips -- +, New Folder, Sort at the start of the toolbar's row 2; the magnifier then the funnel, always shown, at its end; the view switch alone on row 1", async function () {
        // macOS only: skipped in 1.3.0, entry M5 of the maintainer's macOS list for 1.3.1 (row 2's tool geometry on
        // macOS: Weavero's 28-px tool buttons beside Zotero's 25-px ones). Every other system runs it.
        if (Zotero.isMac) this.skip();   // platform: macOS, M5 (allowlisted, test/000-helpers.spec.js)
        bookmarksTab();
        const named =() => [plusBtn(), newFolderBtn(), sortBtn(), magnifier(), funnelBtn()];
        await settle(() => bar() && sbox() && named().every(b => shown(b)), "the five tools shown in the toolbar, each found by its name");
        const [plus, folder, sort, mag, fun] = named();
        const sig = (btns) => btns.map(b => b.getAttribute("title") + "|" + (b.querySelector("img") ? b.querySelector("img").getAttribute("src") : ""));
        const mine = sig(Array.from(tools().querySelectorAll(".wv-bm-actions > .wv-bm-iconbtn")));
        const btn = doc.getElementById("wv-bookmarks-toolbar-button");
        assert.ok(btn, "fixture: the toolbar button (hidden while the tabs are there, kept)");
        bmBtnShown(true);
        wv._openBookmarksPopup(btn);
        try {
            const theirs = sig(Array.from(doc.querySelectorAll("#wv-bookmarks-inner .wv-bm-actions > .wv-bm-iconbtn")));
            assert.equal(theirs[0].split("|")[0], lib.wvStr("weavero-bm-add-bookmarks-tip"), "fixture: the dropdown's + first");
            assert.deepEqual(mine.slice(0, 3), theirs.slice(0, 3), "+, New Folder, Sort: the dropdown's, in its order");
            assert.deepEqual(mine.slice().sort(), theirs.slice().sort(), "the same five tools as the dropdown");
        }
        finally { hideDropdown(); }
        // Their order and boxes, by name: row 2's start box holds "+", New Folder, Sort and nothing else; its end
        // box the magnifier then the funnel.
        sameTools(rowTools(bar()), [plus, folder, sort], "+ first, New Folder second, Sort third, at row 2's start");
        sameTools(rowTools(sbox()), [mag, fun], "the magnifier, then the funnel, at row 2's end");
        assert.strictEqual(mag.nextElementSibling, fun, "the funnel right after the magnifier");
        assert.isTrue(fun.classList.contains("wv-bm-funnel-always") && !fun.classList.contains("wv-bm-funnel-off"), "the funnel always shown (lefttabs.2)");
        assert.isFalse(fun.classList.contains("wv-bm-lib-filter-active"), "nothing filtered: not lit");
        const tb = lib.wvViewEl(doc, "zotero-collections-toolbar");
        assert.strictEqual(bar().parentNode, tb, "row 2's tools box in the collections toolbar");
        assert.strictEqual(sbox().parentNode, tb, "row 2's search box in the collections toolbar");
        assert.isTrue(shown(bar()) && shown(sbox()), "shown in the Bookmarks tab");
        // Row 1 is the view switch's: both boxes on the line under it, the tools then the search, the funnel at
        // the toolbar's end.
        const r = (el) => el.getBoundingClientRect();
        const at = "switch " + r(strip()).top + "-" + r(strip()).bottom + " tools " + r(bar()).left + "-" + r(bar()).right + "/" + r(bar()).top
            + " search " + r(sbox()).left + "-" + r(sbox()).right + "/" + r(sbox()).top + " funnel end " + r(fun).right + " toolbar end " + tbEnd();
        assert.ok(strip() && shown(strip()), "fixture: the view switch on row 1");
        assert.isAtLeast(r(bar()).top, r(strip()).bottom - 0.5, "row 2 under row 1: the tools under the switch: " + at);
        assert.isAtLeast(r(sbox()).top, r(strip()).bottom - 0.5, "row 2 under row 1: the search under the switch: " + at);
        assert.isAtMost(Math.abs(r(sbox()).top - r(bar()).top), 1, "the tools and the search on one line: " + at);
        assert.isAtLeast(r(mag).left, r(sort).right - 0.5, "the search after the tools: " + at);
        assert.isAtLeast(r(fun).left, r(mag).right - 0.5, "the funnel right of the magnifier: " + at);
        assert.isAtMost(Math.abs(r(fun).right - tbEnd()), 1, "the funnel ends row 2: " + at);
        assert.isNull(row2().querySelector(".wv-bm-actions"), "no tool in the pane");
    });

    it("the + on row 2 opens the dropdown's + menu; the list's context menu keeps Add Bookmark, with New Folder", async () => {
        const plus = plusBtn(bar());
        assert.ok(plus, "the + on row 2");
        doc.getElementById("wv-bm-row-menu")?.remove();
        click(plus);
        const pm = await wvT.waitFor(() => doc.getElementById("wv-bm-row-menu"), 4000, 50);
        assert.ok(pm, "the + menu");
        const plusIds = Array.from(pm.querySelectorAll(":scope > menuitem")).map(x => x.getAttribute("data-l10n-id") || x.getAttribute("label"));
        closeMenu(pm);
        assert.deepEqual(plusIds, ["weavero-menu-bm-pick-item", "weavero-menu-bm-add-link"], "the dropdown's + menu");
        doc.getElementById("wv-bm-row-menu")?.remove();
        const list = pane().querySelector(":scope > .wv-bmp-list");
        list.dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, screenX: 10, screenY: 10 }));
        const m = await wvT.waitFor(() => doc.getElementById("wv-bm-row-menu"), 4000, 50);
        assert.ok(m, "a menu");
        const ids = Array.from(m.querySelectorAll(":scope > menuitem, :scope > menu")).map(x => x.getAttribute("data-l10n-id") || x.getAttribute("label"));
        const sub = Array.from(m.querySelectorAll(":scope > menu menuitem")).map(x => x.getAttribute("data-l10n-id") || x.getAttribute("label"));
        closeMenu(m);
        assert.deepEqual(ids, ["weavero-menu-bm-add-bookmark", "weavero-menu-bm-new-folder"], "Add Bookmark, New Folder");
        assert.deepEqual(sub, ["weavero-menu-bm-pick-item", "weavero-menu-bm-add-link"], "Add Bookmark: the dropdown's + menu");
        assert.lengthOf(prompted, 0, "no prompt and no dialog: the + and the context menu only show their menus");
    });

    it("tool new folder: asks a name, adds the folder to the store and the pane", async () => {
        // The name the (stubbed) prompt answers: the hang guard's, given back after the test.
        promptAnswer = P + "New";
        let made = null;
        try {
            const folder = newFolderBtn();
            assert.ok(folder && bar().contains(folder) && shown(folder), "fixture: New Folder, by its name, on row 2");
            click(folder);
            assert.deepEqual(prompted.map(c => c.m + "|" + c.title + "|" + c.initial),
                ["_bmPromptName|" + lib.wvStr("weavero-bm-prompt-new-folder") + "|" + lib.wvStr("weavero-bm-folder-default-name")],
                "asked a name once, New Folder's question with its default name");
            await settle(() => (made = wv._bmDoc.bookmarks.find(b => b.type === "folder" && b.name === P + "New")) && rowOf(made.id), "the folder in the store and the pane");
        }
        finally {
            if (made) { await wv._bmRemove(made.id); try { wv._wvUndoClear(wv._wvBmUndoScope("lib")); } catch (e) {} }
        }
        await settle(() => !made || !rowOf(made.id), "removed again");
    });

    it("tool sort: the dropdown's menu and its shared order; a sort flattens the folders, the triangle reverses it", async () => {
        const PREF = "weavero.readerBmSort.library";
        const had = Zotero.Prefs.get(PREF);
        try {
            doc.getElementById("wv-bm-row-menu")?.remove();
            assert.ok(sortBtn() && bar().contains(sortBtn()), "fixture: Sort, by its class, on row 2");
            click(sortBtn());
            const m = await wvT.waitFor(() => doc.getElementById("wv-bm-row-menu"), 4000, 50);
            assert.ok(m, "a sort menu");
            assert.lengthOf(prompted, 0, "Sort asks nothing");
            const ids = Array.from(m.querySelectorAll("menuitem")).map(x => x.getAttribute("data-l10n-id"));
            closeMenu(m);
            assert.includeMembers(ids, ["weavero-menu-bm-sort-manual", "weavero-menu-bm-sort-name", "weavero-menu-bm-sort-date"]);
            // What its "Name" entry runs, with this pane as the surface.
            wv._bmApplyLibrarySort(win, "alpha", "asc", wv._wvBmpSurface(win, pane(), bar()));
            const labels = () => rows().map(r => r.querySelector(".wv-bm-label").firstChild.textContent);
            await settle(() => rows().length && !rows().some(r => r.classList.contains("wv-bmp-folder")), "flat: no folder row");
            const asc = labels();
            assert.deepEqual(asc, asc.slice().sort((a, b) => a.localeCompare(b)), "by name");
            assert.equal(wv._wvReaderBmSortMode("library"), "alpha", "the dropdown's order too");
            const sortB = sortBtn();
            assert.isTrue(sortB.classList.contains("wv-active"), "the button marked");
            click(sortB.querySelector(".wv-bm-sortdir"));
            await settle(() => labels().join() === asc.slice().reverse().join(), "the triangle: reversed");
        }
        finally {
            wv._bmApplyLibrarySort(win, "manual", undefined, wv._wvBmpSurface(win, pane(), bar()));
            if (had === undefined) Zotero.Prefs.clear(PREF); else Zotero.Prefs.set(PREF, had);
        }
        await settle(() => rows().some(r => r.classList.contains("wv-bmp-folder")), "manual again: the folder back");
    });

    it("tool search: the dropdown's search row; typing filters the list (the field keeps its caret), Escape clears, the button closes it", async () => {
        assert.ok(magnifier() && sbox().contains(magnifier()), "fixture: the magnifier, by its name, at row 2's end");
        click(magnifier());
        const input = await wvT.waitFor(() => tools().querySelector(".wv-bm-search-input"), 4000, 50);
        assert.ok(input, "the search row");
        assert.isTrue(row2().contains(input), "the field in the pane, under the toolbar");
        assert.lengthOf(prompted, 0, "the magnifier asks nothing");
        input.value = "alpha";
        input.dispatchEvent(new win.Event("input", { bubbles: true }));
        await settle(() => topIDs().join() === "wvbmp-a", "only Alpha");
        assert.strictEqual(tools().querySelector(".wv-bm-search-input"), input, "the field kept (not redrawn)");
        input.value = "wvbmp-nothing-matches";
        input.dispatchEvent(new win.Event("input", { bubbles: true }));
        await settle(() => pane().querySelector(".wv-bmp-none"), "the no-match line");
        assert.include(pane().querySelector(".wv-bmp-none").textContent, "wvbmp-nothing-matches");
        input.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
        await settle(() => topIDs().length >= 4, "Escape: the whole list back");
        click(magnifier());
        await settle(() => !tools().querySelector(".wv-bm-search-input"), "closed");
        assert.equal(wv._bmLibFilterText || "", "", "the dropdown's search untouched");
    });

    // Until 1.3.0-dev.118 the funnel was clicked with the search row closed. From then until lefttabs.2 it was put
    // away with nothing filtered and reached from the open search row. Since lefttabs.2 (`funnelAfter`, MJT
    // 2026-12-05: "The Weavero design puts the funnel on the right side of the search icon") it is always shown,
    // right of the magnifier, and the open search row holds the field only: clicked where it is, row closed,
    // and checked to stay there when the row opens.
    it("tool filter: right of the magnifier at row 2's end, always shown; the dropdown's chip popup beside the pane; chips filter the list; the funnel closes it and clears them; the dropdown's chips untouched", async () => {
        const funnel = () => funnelBtn();
        assert.ok(funnel() && sbox().contains(funnel()), "fixture: the funnel, by its class, at row 2's end");
        assert.isTrue(shown(funnel()), "nothing filtered, the search row closed: the funnel shown all the same");
        assert.strictEqual(magnifier().nextElementSibling, funnel(), "right after the magnifier");
        assert.isFalse(funnel().classList.contains("wv-bm-lib-filter-active"), "nothing filtered: not lit");
        click(funnel());
        const pop = await wvT.waitFor(() => doc.getElementById("wv-bookmarks-chip-popup"), 4000, 50);
        assert.ok(pop, "the chip popup");
        assert.equal(pop.getAttribute("data-wv-surface"), "pane", "the pane's");
        // Beside the pane, level with the funnel, as the collections funnel's panel (MJT 2026-12-16 22:04,
        // "so that it does not overlap with the pane itself"; coll-funnel.spec.js): the test after this one.
        await wvT.waitFor(() => pop.state === "open", 4000, 50);
        {
            const part = (pop.shadowRoot && pop.shadowRoot.querySelector("[part~='content']")) || pop;
            const pr = part.getBoundingClientRect(), fr = funnel().getBoundingClientRect();
            const at = "popup " + [pr.left, pr.top, pr.right, pr.bottom].map(v => v.toFixed(1)) + " funnel " + [fr.left, fr.top, fr.right, fr.bottom].map(v => v.toFixed(1));
            try { Zotero.debug("[wv-test] bm-pane chip popup placement: " + at); } catch (e) {}
            try { if (typeof globalThis.debug === "function") globalThis.debug("[wv-test] bm-pane chip popup placement: " + at); } catch (e) {}
            assert.isAtLeast(pr.left, doc.getElementById("zotero-collections-pane").getBoundingClientRect().right, "none of it over the pane: " + at);
            assert.isAtMost(Math.abs(pr.top - fr.top), 1.5, "its top on the funnel's top: " + at);
        }
        assert.isTrue(funnel().classList.contains("wv-active"), "the funnel marked");
        // A chip no bookmark carries: nothing left.
        wv._bmChipBagOf(wv._wvBmpFs(win)).tags.add("wvbmp-no-such-tag");
        wv._wvBmpRender(win);
        await settle(() => pane().querySelector(".wv-bmp-none"), "filtered out");
        assert.equal(pane().querySelector(".wv-bmp-none").textContent, lib.wvStr("weavero-bm-filter-no-match"));
        assert.isTrue(funnel().classList.contains("wv-bm-lib-filter-active"), "the funnel's dot");
        assert.isFalse(wv._bmLibChipsActive(), "the dropdown's chips untouched");
        click(funnel());
        await settle(() => !doc.getElementById("wv-bookmarks-chip-popup") && !pane().querySelector(".wv-bmp-none"), "closed, chips cleared, the list back");
        assert.isFalse(wv._bmChipsOnOf(wv._wvBmpFs(win)));
        assert.isTrue(shown(funnel()) && !funnel().classList.contains("wv-bm-lib-filter-active"), "cleared: the funnel still shown, not lit");
        // The search row opened: the funnel stays where it is (the row holds the field only); closed again.
        click(magnifier());
        await settle(() => row2().querySelector(".wv-bm-search-input"), "the search row open");
        assert.isNull(row2().querySelector(".wv-bm-funnelbtn"), "no funnel in the search row");
        assert.isTrue(sbox().contains(funnel()) && shown(funnel()), "the funnel still at row 2's end");
        assert.lengthOf(tools().querySelectorAll(".wv-bm-funnelbtn"), 1, "one funnel");
        click(magnifier());
        await settle(() => !tools().querySelector(".wv-bm-search-input"), "the search row closed again");
        assert.lengthOf(prompted, 0, "the funnel and the magnifier ask nothing");
    });

    // ---- One magnifier, the funnel beside it (MJT 2026-12-01: "One magnifier, funnel in the field"; plan
    // work/searchfunnel-ground-truth-2026-12-02.json; then MJT 2026-12-05, lefttabs.2: "The Weavero design puts the
    // funnel on the right side of the search icon. Follow this also for the bookmarks"). THE DROPDOWN keeps
    // 12-01's rule: its row of tools ends with the magnifier, which never moves; the funnel ends the search row the
    // magnifier opens; a lit funnel is never hidden -- row closed, it sits right before the magnifier. THE
    // BOOKMARKS TAB (`funnelAfter`, bm-layout-tabs.ts): the magnifier then the funnel at row 2's end, the funnel
    // always shown, lit in place; the open search row, under the toolbar, holds the field only. Until bml.2 this
    // block asserted 12-01's rule for the tab too (a funnel put away with nothing filtered, moved into the open
    // row). Sizes: Zotero's 20-px magnifier, Zotero's 16-px funnel with the amber stem and an 8-px arrow in a
    // 28-px box (2 + 16 + 8 + 2), as the collections funnel. The tools are found by name (`tipBtn` and its kin,
    // above): the same wherever a tool is drawn.

    const frame = () => new Promise(res => win.requestAnimationFrame(() => win.setTimeout(res, 60)));
    const press = (el) => el.dispatchEvent(new win.MouseEvent("mousedown", { bubbles: true, cancelable: true, button: 0 }));
    /** The pane's tools as a fresh window has them: no chip, no text, the search row closed. */
    const toolsReset = () => {
        const fs = wv._wvBmpFs(win);
        fs.chips = null; fs.text = ""; fs.searchOpen = false;
        try { wv._bmCloseLibChipPopup(win, "pane"); } catch (e) {}
        wv._wvBmpRender(win, false, true);
    };
    const dropdownInner = () => doc.getElementById("wv-bookmarks-inner");
    const openDropdown = async () => {
        const tb = doc.getElementById("wv-bookmarks-toolbar-button");
        assert.ok(tb, "fixture: the toolbar button");
        bmBtnShown(true);
        if (!doc.getElementById("wv-bookmarks-popup")) wv._openBookmarksPopup(tb);
        await settle(() => { const p = doc.getElementById("wv-bookmarks-popup"); return p && p.state === "open" && dropdownInner() && magnifier(dropdownInner()); }, "the dropdown open, its tools drawn");
    };

    // MJT 2026-12-16 22:04, "I actually like the reader format, on the right ... so that it does not overlap
    // with the pane itself". FAILS on 1.4.0-dev.23: on the funnel's end edge, over the pane's last px, and
    // never under the funnel. The dropdown's own popup stays beside the dropdown.
    it("the chip popup opens beside the pane: none of it over the pane, 6 px past its edge, its top on the funnel's; mirrored right to left; under the funnel without room; the dropdown's beside the dropdown", async function () {
        const R = (r) => [r.left, r.top, r.right, r.bottom].map(v => +v.toFixed(1));
        const real = (el) => R(win.Element.prototype.getBoundingClientRect.call(el));
        const root = doc.documentElement, paneEl = doc.getElementById("zotero-collections-pane");
        assert.ok(paneEl && paneEl.contains(funnelBtn()), "fixture: the funnel is in the collections pane's column");
        /** Open with a click on `fun`, or from the keyboard; measured on the visible part; closed again. */
        const placed = async (fun, kind, label, beside) => {
            click(fun);
            const pop = await wvT.waitFor(() => { const p = doc.getElementById("wv-bookmarks-chip-popup"); return p && p.state === "open" ? p : null; }, 4000, 50);
            assert.ok(pop, label + ": the chip popup open");
            assert.equal(pop.getAttribute("data-wv-surface"), kind, label + ": its surface");
            const part = (pop.shadowRoot && pop.shadowRoot.querySelector("[part~='content']")) || pop;
            const g = { label, part: real(part), fun: real(fun), side: real(beside), inner: win.innerWidth,
                winX: win.mozInnerScreenX - win.screen.left, dir: win.getComputedStyle(fun).direction };
            const line = "[wv-test] bm chip popup placement: " + JSON.stringify(g);
            try { Zotero.debug(line); } catch (e) {}
            try { if (typeof globalThis.debug === "function") globalThis.debug(line); } catch (e) {}
            wv._bmCloseLibChipPopup(win);
            return g;
        };
        const besidePane = (g) => {
            const j = JSON.stringify(g);
            const over = Math.max(0, Math.min(g.part[2], g.side[2]) - Math.max(g.part[0], g.side[0]));
            assert.strictEqual(over, 0, "nothing of it over the pane: " + j);
            assert.approximately(g.dir === "rtl" ? g.side[0] - g.part[2] : g.part[0] - g.side[2], 6, 1, "6 px between the pane and the popup: " + j);
            assert.approximately(g.part[1], g.fun[1], 1.5, "its top on the funnel's top: " + j);
        };
        toolsReset();
        try {
            besidePane(await placed(funnelBtn(), "pane", "pane", paneEl));

            // No room: the pane reports an end edge 100 px from the window's end (as coll-funnel.spec.js's case).
            const pr = paneEl.getBoundingClientRect();
            paneEl.getBoundingClientRect = () => new win.DOMRect(pr.left, pr.top, win.innerWidth - 100 - pr.left, pr.height);
            let g;
            try { g = await placed(funnelBtn(), "pane", "pane, no room", paneEl); } finally { delete paneEl.getBoundingClientRect; }
            assert.approximately(g.part[1], g.fun[3], 1.5, "no room: its top on the funnel's bottom: " + JSON.stringify(g));
            // End-aligned, or slid back onto the screen by Gecko when the funnel is too near its start.
            if (g.fun[2] + g.winX >= g.part[2] - g.part[0]) assert.approximately(g.part[2], g.fun[2], 1.5, "no room: its end edge on the funnel's: " + JSON.stringify(g));
            else assert.isAtMost(Math.abs(g.part[0] + g.winX), 8, "no room: slid to the screen's start: " + JSON.stringify(g));

            root.style.direction = "rtl";
            await frame();
            g = await placed(funnelBtn(), "pane", "pane, right to left", paneEl);
            assert.strictEqual(g.dir, "rtl", "fixture: laid out right to left: " + JSON.stringify(g));
            besidePane(g);
            root.style.removeProperty("direction");
            await frame();

            // The dropdown: beside its whole panel, level with its funnel (unchanged).
            await openDropdown();
            click(magnifier(dropdownInner()));
            await settle(() => dropdownInner().querySelector(".wv-bm-search-input") && funnelBtn(dropdownInner()), "the dropdown's search row, its funnel");
            await frame();
            g = await placed(funnelBtn(dropdownInner()), "popup", "dropdown", dropdownInner());
            assert.isAtLeast(g.part[0], g.side[2] - 1, "the dropdown's: none of it over the list: " + JSON.stringify(g));
            assert.approximately(g.part[1], g.fun[1], 8, "the dropdown's: level with its funnel: " + JSON.stringify(g));
        }
        finally {
            root.style.removeProperty("direction");
            try { delete paneEl.getBoundingClientRect; } catch (e) {}
            try { wv._bmCloseLibChipPopup(win); } catch (e) {}
            hideDropdown();
            toolsReset();
        }
    });

    it("tool icons at native size: Zotero's 20-px magnifier at 20 px, the funnel at 16 px with an 8-px arrow in a 28-px box, the dot on the icon's corner", async function () {
        // macOS only: skipped in 1.3.0, entry M6 of the maintainer's macOS list for 1.3.1 (the funnel's box 28x25 on
        // macOS: Weavero's 28-px tool buttons beside Zotero's 25-px ones). Every other system runs it.
        if (Zotero.isMac) this.skip();   // platform: macOS, M6 (allowlisted, test/000-helpers.spec.js)
        // FAILS on 1.3.0-dev.118: the magnifier is Zotero's 16-px drawing shown at 20 px, the funnel a
        // viewBox-only drawing (natural width 300) shown at 20 px in a 38-px box, the dot at 3 / 18.
        const MAG = "chrome://zotero/skin/20/universal/magnifier.svg", ARROW = "chrome://zotero/skin/8/universal/chevron-6.svg";
        const parts = (box) => {
            const mag = magnifier(box), fun = funnelBtn(box);
            return { mag, fun, mi: mag && mag.querySelector("img"), fi: fun && fun.querySelector("img:not(.wv-bm-funnel-chev)"), fa: fun && fun.querySelector("img.wv-bm-funnel-chev") };
        };
        // A chrome path is a claim (src-ts-ui.md): the files are fetched, not only named.
        for (const url of [MAG, ARROW]) assert.include(await (await win.fetch(url)).text(), "<svg", url + " exists");
        const look = async (boxOf, where) => {
            // The box may be drawn again while its pictures load (the dropdown, once its targets are loaded):
            // wait on the live nodes, then query and measure in one go.
            assert.ok(await wvT.waitFor(() => {
                const p = parts(boxOf());
                return (p.mi && p.fi && p.fa && [p.mi, p.fi, p.fa].every(i => i.complete && i.naturalWidth > 0)) || null;
            }, 5000, 30), where + ": the magnifier's and the funnel's pictures loaded");
            const { mag, fun, mi, fi, fa } = parts(boxOf());
            assert.isTrue(shown(mag) && shown(fun), where + ": the magnifier and the funnel shown");
            const sz = (img) => img.naturalWidth + " drawn " + Math.round(R(img).width * 2) / 2 + "x" + Math.round(R(img).height * 2) / 2;
            assert.equal(mi.getAttribute("src"), MAG, where + ": Zotero's 20-px magnifier, the collections toolbar's");
            assert.equal(sz(mi), "20 drawn 20x20", where + ": the magnifier at its native size");
            assert.equal(sz(fi), "16 drawn 16x16", where + ": the funnel at its native size");
            assert.equal(fa.getAttribute("src"), ARROW, where + ": Zotero's 8-px arrow, the collections funnel's");
            assert.equal(sz(fa), "8 drawn 8x8", where + ": the arrow at its native size");
            const b = R(fun), i = R(fi), a = R(fa);
            const at = where + ": box " + [b.left, b.top, b.width, b.height].join(",") + " icon " + [i.left, i.top, i.width].join(",") + " arrow " + [a.left, a.top, a.width].join(",");
            assert.equal(Math.round(b.width) + "x" + Math.round(b.height), "28x28", "the funnel's box, 2 + 16 + 8 + 2: " + at);
            assert.isAtMost(Math.abs(i.left - b.left - 2), 0.5, "the icon 2 px in: " + at);
            assert.isAtMost(Math.abs(a.left - i.right), 0.5, "the arrow right beside the icon: " + at);
            assert.isAtMost(Math.abs(b.right - a.right - 2), 0.5, "2 px after the arrow: " + at);
            assert.isAtMost(Math.abs((a.top + a.bottom) / 2 - (i.top + i.bottom) / 2), 1, "the arrow centred on the icon: " + at);
            // The lit dot on the icon's top corner, where the collections funnel has it (coll-funnel.spec.js).
            const litWas = fun.classList.contains("wv-bm-lib-filter-active");
            fun.classList.add("wv-bm-lib-filter-active");
            try {
                const d = win.getComputedStyle(fun, "::after");
                assert.equal(d.width + " " + d.height, "6px 6px", "a 6-px dot: " + at);
                assert.isAtMost(Math.abs(parseFloat(d.left) + 6 - (i.right - b.left + 2)), 1, "the dot on the icon's corner (left " + d.left + "): " + at);
                assert.isAtMost(Math.abs(parseFloat(d.top) - (i.top - b.top - 1)), 1, "the dot on the icon's top (top " + d.top + "): " + at);
            }
            finally { fun.classList.toggle("wv-bm-lib-filter-active", litWas); }
        };
        toolsReset();
        try {
            // The Bookmarks tab shows its funnel in every state (lefttabs.2): the search row closed, then open.
            await look(tools, "pane, the search row closed");
            click(magnifier());
            await settle(() => tools().querySelector(".wv-bm-search-input"), "the pane's search row");
            await look(tools, "pane");
        }
        finally { toolsReset(); }
        await openDropdown();
        try {
            click(magnifier(dropdownInner()));
            await settle(() => dropdownInner().querySelector(".wv-bm-search-input"), "the dropdown's search row");
            await look(dropdownInner, "dropdown");
        }
        finally { hideDropdown(); }
    });

    it("a press on a tool while the chip popup is open keeps the tool's node; the marks follow the chips without a redraw", async () => {
        // FAILS on 1.3.0-dev.118: a chip toggled, and a press outside the chip popup, each drew the tools
        // again -- the node under the pointer was replaced between its mousedown and its click.
        toolsReset();
        try {
            click(magnifier());
            await settle(() => tools().querySelector(".wv-bm-search-input"), "the search row (the funnel at row 2's end beside it)");
            const fun = funnelBtn(), mag = magnifier(), sortB = sortBtn();
            assert.ok(fun && mag && sortB && bar().contains(sortB), "fixture: the funnel, the magnifier, Sort (by its class, on row 2)");
            click(fun);
            const pop = await wvT.waitFor(() => { const p = doc.getElementById("wv-bookmarks-chip-popup"); return p && p.state === "open" ? p : null; }, 5000, 50);
            assert.ok(pop, "the chip popup open");
            assert.isTrue(fun.classList.contains("wv-active"), "the funnel pressed while its popup is open");
            assert.isFalse(fun.classList.contains("wv-bm-lib-filter-active"), "no chip: no dot");
            // A chip on (one no bookmark carries): the dot comes on the SAME node.
            wv._bmChipBagOf(wv._wvBmpFs(win)).tags.add("wvbmp-no-such-tag");
            wv._wvBmpRender(win);
            await settle(() => pane().querySelector(".wv-bmp-none"), "filtered out");
            assert.strictEqual(funnelBtn(), fun, "a chip: the funnel's node kept");
            assert.isTrue(fun.classList.contains("wv-bm-lib-filter-active"), "its dot on, set in place");
            assert.strictEqual(magnifier(), mag, "a chip: the magnifier's node kept");
            assert.strictEqual(sortBtn(), sortB, "a chip: Sort's node kept");
            // A press on a tool, outside the chip popup: the popup goes, the pressed node stays for its click.
            press(sortB);
            await settle(() => !doc.getElementById("wv-bookmarks-chip-popup"), "the press closed the chip popup");
            await frame();
            assert.isTrue(sortB.isConnected, "the pressed tool is still in the document: its click lands");
            assert.strictEqual(sortBtn(), sortB, "the pressed tool's node kept");
            assert.strictEqual(funnelBtn(), fun, "the funnel's node kept");
            assert.isTrue(fun.classList.contains("wv-bm-lib-filter-active"), "the chip is still on: the dot stays");
            // Until the review of 2026-12-02: "and the funnel stays marked" -- the pressed fill stayed on with
            // the chip. It is the open popup's mark; the dot alone says a chip is on.
            assert.isFalse(fun.classList.contains("wv-active"), "the popup closed: the pressed fill goes, the dot alone stays");
            // The chips cleared: the marks go, in place.
            wv._wvBmpFs(win).chips = null;
            wv._wvBmpRender(win);
            await settle(() => !pane().querySelector(".wv-bmp-none"), "the list back");
            assert.strictEqual(funnelBtn(), fun, "cleared: the funnel's node kept");
            assert.isFalse(fun.classList.contains("wv-bm-lib-filter-active") || fun.classList.contains("wv-active"), "cleared: no dot, not marked");
        }
        finally { toolsReset(); }
    });

    it("tools: one magnifier and one funnel; the Bookmarks tab: the magnifier then the funnel at row 2's end in every state, the open search row the field only, under the toolbar; the dropdown: the magnifier ends its row, the funnel ends its open search row", async function () {
        // macOS only: skipped in 1.3.0, entry M7 of the maintainer's macOS list for 1.3.1 (row 2's tool geometry on
        // macOS: Weavero's 28-px tool buttons beside Zotero's 25-px ones). Every other system runs it.
        if (Zotero.isMac) this.skip();   // platform: macOS, M7 (allowlisted, test/000-helpers.spec.js)
        // FAILS on 1.3.0-dev.118: the funnel is a fifth tool of row 1, after the magnifier.
        const tipIs = (b, id) => !!b && b.getAttribute("title") === lib.wvStr(id);
        // THE DROPDOWN (no `funnelAfter`): its + (add) first, the funnel put away while nothing is filtered.
        const closedLook = (box, where) => {
            const row1 = rowTools(box);
            const plus = box === dropdownInner() ? 1 : 0;
            assert.equal(row1.length, 3 + plus, where + ", closed, nothing filtered: " + (plus ? "four tools shown (add, new folder, sort, search)" : "three tools shown (new folder, sort, search)"));
            if (plus) assert.isTrue(tipIs(row1[0], "weavero-bm-add-bookmarks-tip"), where + ": add first");
            assert.isTrue(tipIs(row1[plus], "weavero-bm-new-folder-tip") && row1[plus + 1].classList.contains("wv-bm-lib-sortbtn"), where + ": new folder, sort");
            assert.isTrue(tipIs(row1[plus + 2], "weavero-bm-search-tip"), where + ": the magnifier last");
            assert.equal(Array.from(box.querySelectorAll(".wv-bm-iconbtn")).filter(b => tipIs(b, "weavero-bm-search-tip")).length, 1, where + ": ONE magnifier");
            assert.isFalse(shown(funnelBtn(box)), where + ", closed, nothing filtered: no funnel shown");
            assert.isFalse(row1[plus + 2].classList.contains("wv-active"), where + ", closed: the magnifier not pressed");
            assert.isNull(box.querySelector(".wv-bm-search"), where + ", closed: no search row");
        };
        const openLook = (box, where) => {
            const row = box.querySelector(".wv-bm-search"), input = box.querySelector(".wv-bm-search-input"), fun = funnelBtn(box), mag = magnifier(box);
            assert.ok(row && input && fun && mag, where + ", open: the row, the field, the funnel, the magnifier");
            assert.equal(box.querySelectorAll(".wv-bm-iconbtn.wv-bm-funnelbtn").length, 1, where + ": ONE funnel");
            assert.isTrue(tipIs(fun, "weavero-bm-filter-tip"), where + ": the funnel's tooltip, nothing filtered");
            assert.isTrue(row.contains(fun) && shown(fun), where + ", open: the funnel shown in the search row");
            assert.strictEqual(row.lastElementChild, fun, where + ", open: the funnel ends the row");
            const row1 = rowTools(box);
            assert.strictEqual(row1[row1.length - 1], mag, where + ", open: the magnifier still ends row 1");
            assert.equal(row1.length, box === dropdownInner() ? 4 : 3, where + ", open: row 1 keeps its tools");
            assert.isTrue(mag.classList.contains("wv-active"), where + ", open: the magnifier pressed");
            const f = R(input), b = R(fun), r = R(row), cs = win.getComputedStyle(row);
            const end = r.right - parseFloat(cs.paddingRight), start = r.left + parseFloat(cs.paddingLeft);
            const at = where + ": field " + f.left + "-" + f.right + "/" + f.top + " funnel " + b.left + "-" + b.right + "/" + b.top + " row " + start + "-" + end;
            assert.isAtLeast(b.left, f.right - 0.5, "the funnel after the field: " + at);
            assert.isAtMost(b.left - f.right, 4.5, "4 px between them, as Zotero's Tag Selector: " + at);
            assert.isAtMost(Math.abs((b.top + b.bottom) / 2 - (f.top + f.bottom) / 2), 2, "on the field's line: " + at);
            assert.isAtMost(Math.abs(b.right - end), 1, "the funnel ends the line: " + at);
            assert.isAtMost(Math.abs(f.left - start), 1, "the field starts it: " + at);
            assert.equal(Math.round(b.width), 28, "the funnel's 28-px box: " + at);
        };
        // THE BOOKMARKS TAB (`funnelAfter`): row 2 [+][New Folder][Sort] ... [magnifier][funnel], the funnel
        // shown in every state; the search row the field only.
        const paneRow2 = (where) => {
            const plus = plusBtn(), folder = newFolderBtn(), sort = sortBtn(), mag = magnifier(), fun = funnelBtn();
            assert.ok(plus && folder && sort && mag && fun, where + ": the five tools, each by its name");
            sameTools(rowTools(bar()), [plus, folder, sort], where + ": +, New Folder, Sort shown at row 2's start");
            sameTools(rowTools(sbox()), [mag, fun], where + ": the magnifier then the funnel shown at row 2's end");
            assert.equal(tools().querySelectorAll(".wv-bm-iconbtn").filter(b => tipIs(b, "weavero-bm-search-tip")).length, 1, where + ": ONE magnifier");
            assert.lengthOf(colPane().querySelectorAll(".wv-bm-funnelbtn"), 1, where + ": ONE funnel in the column");
            assert.isFalse(fun.classList.contains("wv-bm-funnel-off"), where + ": the funnel never put away");
            return { mag, fun };
        };
        const paneClosedLook = (where) => {
            const { mag, fun } = paneRow2(where + ", closed");
            assert.isTrue(tipIs(fun, "weavero-bm-filter-tip"), where + ", closed: the funnel's tooltip, nothing filtered");
            assert.isFalse(fun.classList.contains("wv-bm-lib-filter-active"), where + ", closed, nothing filtered: not lit");
            assert.isFalse(mag.classList.contains("wv-active"), where + ", closed: the magnifier not pressed");
            assert.isNull(tools().querySelector(".wv-bm-search"), where + ", closed: no search row");
        };
        const paneOpenLook = (where) => {
            const { mag, fun } = paneRow2(where + ", open");
            const row = row2().querySelector(".wv-bm-search"), input = row && row.querySelector(".wv-bm-search-input");
            assert.ok(row && input, where + ", open: the search row and its field, in the pane");
            assert.isNull(row.querySelector(".wv-bm-funnelbtn"), where + ", open: no funnel in the search row (the field only)");
            assert.isTrue(sbox().contains(fun) && shown(fun), where + ", open: the funnel still at row 2's end");
            assert.isTrue(tipIs(fun, "weavero-bm-filter-tip"), where + ", open: the funnel's tooltip, nothing filtered");
            assert.isTrue(mag.classList.contains("wv-active"), where + ", open: the magnifier pressed");
            const f = R(input), r = R(row), cs = win.getComputedStyle(row);
            const end = r.right - parseFloat(cs.paddingRight), start = r.left + parseFloat(cs.paddingLeft);
            const at = where + ": field " + f.left + "-" + f.right + "/" + f.top + " row " + start + "-" + end + " row 2 bottom " + R(mag).bottom;
            assert.isAtMost(Math.abs(f.left - start), 1, "the field starts the row: " + at);
            assert.isAtMost(Math.abs(f.right - end), 1, "the field ends it: " + at);
            assert.isAtLeast(f.top, R(mag).bottom - 0.5, "the field under row 2: " + at);
        };
        const cp = colPane(), widthWas = cp.style.width, minW = parseFloat(win.getComputedStyle(cp).minWidth);
        toolsReset();
        try {
            for (const w of [300, minW]) {
                cp.style.width = w + "px";
                await frame();
                const where = "pane at " + w + " px";
                paneClosedLook(where);
                const mag = magnifier(), fun = funnelBtn();
                const magLeft = Math.round(R(mag).left);
                const ends = () => where + ": magnifier " + R(magnifier()).left + "-" + R(magnifier()).right + " funnel " + R(funnelBtn()).left + "-" + R(funnelBtn()).right + " toolbar end " + tbEnd();
                assert.isAtMost(Math.abs(R(fun).left - R(mag).right), 1, "the funnel right against the magnifier: " + ends());
                // Where Zotero's search ends in the Collections tab: the toolbar's end.
                assert.isAtMost(Math.abs(R(fun).right - tbEnd()), 1, "the funnel ends row 2, at the collections toolbar's end: " + ends());
                assert.isAtMost(R(fun).right, R(pane()).right + 0.5, where + ": inside the pane");
                click(mag);
                await settle(() => row2().querySelector(".wv-bm-search-input"), where + ": the search row opened");
                await frame();
                paneOpenLook(where);
                assert.strictEqual(doc.activeElement, row2().querySelector(".wv-bm-search-input"), where + ": the opening click puts the caret in the field");
                assert.equal(Math.round(R(magnifier()).left), magLeft, where + ", open: the magnifier has not moved");
                assert.isAtMost(Math.abs(R(funnelBtn()).right - tbEnd()), 1, where + ", open: the funnel still ends row 2: " + ends());
                assert.isAtMost(R(funnelBtn()).right, R(pane()).right + 0.5, where + ", open: the funnel inside the pane");
                // A text typed, then the magnifier: the row closes and the text goes with it.
                const input = row2().querySelector(".wv-bm-search-input");
                input.value = "alpha";
                input.dispatchEvent(new win.Event("input", { bubbles: true }));
                await settle(() => topIDs().join() === "wvbmp-a", where + ": only Alpha");
                click(magnifier());
                await settle(() => !tools().querySelector(".wv-bm-search-input") && topIDs().length >= 4, where + ": closed by the magnifier, the text cleared, the list back");
                await frame();
                paneClosedLook(where + ", closed again");
                assert.equal(Math.round(R(magnifier()).left), magLeft, where + ", closed again: the magnifier has not moved");
            }
        }
        finally { cp.style.width = widthWas; toolsReset(); }
        // The dropdown: the same drawing (bookmarks.ts _bmRenderTools), its own places (no `funnelAfter`).
        const sig = (box) => Array.from(box.querySelectorAll(".wv-bm-iconbtn")).map(b => b.getAttribute("title") + "|" + (b.querySelector("img") ? b.querySelector("img").getAttribute("src") : ""));
        const mine = sig(tools());
        await openDropdown();
        try {
            closedLook(dropdownInner(), "dropdown");
            // Until bml.2: `sig(dropdown).slice(1)` equal to the pane's, when the pane had no + and its funnel
            // came where the dropdown's does. Now the same five tools, + first in both, in each its own order.
            assert.deepEqual(sig(dropdownInner()).slice().sort(), mine.slice().sort(), "the dropdown's tools: the pane's five");
            assert.deepEqual(sig(dropdownInner()).slice(0, 3), mine.slice(0, 3), "+, New Folder, Sort first in both");
            click(magnifier(dropdownInner()));
            await settle(() => dropdownInner().querySelector(".wv-bm-search-input"), "the dropdown's search row opened");
            await frame();
            openLook(dropdownInner(), "dropdown");
        }
        finally { hideDropdown(); }
    });

    // Until bml.2: "the funnel stays, lit, right before the magnifier ...; chips cleared, it goes" (the rule of
    // 2026-12-01, the funnel put away while nothing is filtered: the dropdown's still). The Bookmarks tab shows the
    // funnel right of the magnifier in every state since lefttabs.2: lit in place, never moved.
    it("a chip on with the search row closed: the funnel, right of the magnifier at row 2's end, lit in place, and the magnifier has not moved; open, it stays there, lit; chips cleared, it stays, unlit", async function () {
        // macOS only: skipped in 1.3.0, entry M8 of the maintainer's macOS list for 1.3.1 (row 2's tool geometry on
        // macOS: Weavero's 28-px tool buttons beside Zotero's 25-px ones). Every other system runs it.
        if (Zotero.isMac) this.skip();   // platform: macOS, M8 (allowlisted, test/000-helpers.spec.js)
        // FAILS on 1.3.0-dev.118: the funnel is always shown, AFTER the magnifier.
        const PREF = "weavero.readerBmSort.library";
        const had = Zotero.Prefs.get(PREF);
        const cp = colPane(), widthWas = cp.style.width, minW = parseFloat(win.getComputedStyle(cp).minWidth);
        const sf = () => wv._wvBmpSurface(win, pane(), bar());
        const lit = () => !!funnelBtn() && funnelBtn().classList.contains("wv-bm-lib-filter-active");
        toolsReset();
        try {
            for (const sorted of [false, true]) {
                wv._bmApplyLibrarySort(win, sorted ? "alpha" : "manual", sorted ? "asc" : undefined, sf());
                await settle(() => sortBtn() && sortBtn().classList.contains("wv-active") === sorted, "fixture: sort " + (sorted ? "by name" : "manual"));
                for (const w of [300, minW]) {
                    const where = "pane at " + w + " px" + (sorted ? ", sorted by name" : "");
                    cp.style.width = w + "px";
                    await frame();
                    assert.isTrue(shown(funnelBtn()) && !lit(), where + ", nothing filtered: the funnel shown, not lit");
                    const magLeft = Math.round(R(magnifier()).left), mag = magnifier(), fun0 = funnelBtn();
                    // A chip on (one no bookmark carries), the row closed.
                    wv._bmChipBagOf(wv._wvBmpFs(win)).tags.add("wvbmp-no-such-tag");
                    wv._wvBmpRender(win);
                    await settle(() => shown(funnelBtn()) && lit(), where + ": a chip on: the funnel lit");
                    await frame();
                    const fun = funnelBtn(), row1 = rowTools();
                    assert.strictEqual(magnifier(), mag, where + ": the magnifier's node kept");
                    assert.strictEqual(fun, fun0, where + ": the funnel's node kept, lit in place");
                    assert.isTrue(fun.classList.contains("wv-bm-lib-filter-active"), where + ": lit (its dot)");
                    assert.notEqual(win.getComputedStyle(fun, "::after").content, "none", where + ": the dot drawn");
                    sameTools(row1, [plusBtn(), newFolderBtn(), sortBtn(), mag, fun], where + ": five tools shown (+, new folder, sort, search, funnel)");
                    assert.strictEqual(mag.nextElementSibling, fun, where + ": the funnel right after the magnifier");
                    const b = R(fun), m = R(mag);
                    const at = where + ": " + row1.map(t => Math.round(R(t).left * 2) / 2 + "-" + Math.round(R(t).right * 2) / 2 + "/" + Math.round(R(t).top)).join(" ") + " | pane " + R(pane()).left + "-" + R(pane()).right;
                    assert.isAtLeast(b.left, m.right - 0.5, "the funnel after the magnifier: " + at);
                    assert.isAtMost(b.left - m.right, 4.5, "right after it: " + at);
                    assert.equal(Math.round(m.left), magLeft, "the magnifier has not moved: " + at);
                    // Its 28-px box where the row has room; in a full row the funnel gives way down to 20 px, as the
                    // collections funnel does (coll-funnel.spec.js, "20 px at the narrowest pane"; left-tabs.ts LT_CSS,
                    // PROVISIONAL open point 2). The room is the drawn row's, not the width asked: the runner's window
                    // draws "300 px" at 273 there, and Sort's label (sorted by name) takes 77 px of it.
                    const roomy = tbEnd() - b.right;
                    assert.isAtLeast(Math.round(b.width), 20, "the funnel's box: 20 px at least: " + at);
                    assert.isAtMost(Math.round(b.width), 28, "and 28 px at most: " + at);
                    if (Math.round(b.width) < 28) assert.isAtMost(roomy, 1, "under 28 px only in a full row (" + roomy + " px left): " + at);
                    assert.isAtMost(b.right, R(pane()).right + 0.5, "the funnel inside the pane: " + at);
                    assert.isAtMost(m.right, R(pane()).right + 0.5, "the magnifier inside the pane: " + at);
                    assert.isAtLeast(R(row1[0]).left, R(pane()).left - 0.5, "the first tool inside the pane: " + at);
                    for (let k = 1; k < row1.length; k++) {
                        assert.isAtMost(Math.abs(R(row1[k]).top - R(row1[0]).top), 1, "one line, nothing wrapped: " + at);
                        assert.isAtMost(R(row1[k - 1]).right, R(row1[k]).left + 0.5, "no tool over the next: " + at);
                    }
                    // The search row opened: the funnel stays at row 2's end, still lit (the row holds the field
                    // only); closed: still right after the magnifier.
                    click(mag);
                    await settle(() => row2().querySelector(".wv-bm-search-input"), where + ": the search row opened");
                    assert.isTrue(sbox().contains(funnelBtn()) && shown(funnelBtn()), where + ", open: the funnel still at row 2's end");
                    assert.isNull(row2().querySelector(".wv-bm-funnelbtn"), where + ", open: not in the search row");
                    assert.isTrue(lit(), where + ", open: still lit");
                    click(magnifier());
                    await settle(() => !tools().querySelector(".wv-bm-search-input") && shown(funnelBtn()), where + ": closed, the funnel on row 2");
                    assert.isTrue(wv._bmChipsOnOf(wv._wvBmpFs(win)), where + ": closing the search keeps the chips");
                    assert.isTrue(lit(), where + ", closed: still lit");
                    assert.strictEqual(magnifier().nextElementSibling, funnelBtn(), where + ", closed: right after the magnifier");
                    await frame();
                    assert.equal(Math.round(R(magnifier()).left), magLeft, where + ", closed: the magnifier has not moved");
                    // The chips cleared: the funnel stays, unlit, in place; the magnifier stays.
                    const mag2 = magnifier(), fun2 = funnelBtn();
                    wv._wvBmpFs(win).chips = null;
                    wv._wvBmpRender(win);
                    await settle(() => !lit(), where + ": chips cleared: the funnel unlit");
                    await frame();
                    assert.strictEqual(funnelBtn(), fun2, where + ": the funnel's node kept");
                    assert.isTrue(shown(funnelBtn()), where + ", cleared: the funnel still shown");
                    assert.strictEqual(magnifier(), mag2, where + ": the magnifier's node kept");
                    assert.equal(Math.round(R(magnifier()).left), magLeft, where + ", cleared: the magnifier has not moved");
                }
            }
        }
        finally {
            cp.style.width = widthWas;
            toolsReset();
            wv._bmApplyLibrarySort(win, "manual", undefined, sf());
            if (had === undefined) Zotero.Prefs.clear(PREF); else Zotero.Prefs.set(PREF, had);
        }
    });

    it("Escape in the search field clears its text, then closes the row", async () => {
        // FAILS on 1.3.0-dev.118: Escape on an empty field did nothing (the reader's Bookmarks tab and the
        // item pane's list filter both close on it).
        toolsReset();
        try {
            click(magnifier());
            const input = await wvT.waitFor(() => tools().querySelector(".wv-bm-search-input"), 4000, 50);
            assert.ok(input, "the search row");
            input.value = "alpha";
            input.dispatchEvent(new win.Event("input", { bubbles: true }));
            await settle(() => topIDs().join() === "wvbmp-a", "only Alpha");
            const esc = () => tools().querySelector(".wv-bm-search-input").dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
            esc();
            await settle(() => topIDs().length >= 4, "Escape: the text cleared, the whole list back");
            assert.strictEqual(tools().querySelector(".wv-bm-search-input"), input, "the row still open, its field kept");
            assert.equal(input.value, "", "the field emptied");
            esc();
            await settle(() => !tools().querySelector(".wv-bm-search-input"), "Escape on the empty field: the row closed");
            assert.isFalse(wv._wvBmpFs(win).searchOpen, "closed in the window's state");
            assert.isFalse(magnifier().classList.contains("wv-active"), "the magnifier no longer pressed");
            assert.strictEqual(doc.activeElement, magnifier(), "the focus on the magnifier");
        }
        finally { toolsReset(); }
    });

    it("a redraw of the tools never takes the focus; the caret comes back only where the search field had it", async () => {
        // FAILS on 1.3.0-dev.118 at the first case: every draw of the tools put the focus in the search
        // field (a 0-ms timer), from wherever it was -- a sort or a theme change while the row was open
        // pulled it out of the collection tree. The field is focused by the click that opens it only; a
        // redraw puts the caret back when the field had the focus (bookmarks.ts _bmSearchCaret).
        toolsReset();
        const HTML = "http://www.w3.org/1999/xhtml";
        let probe = null;
        try {
            click(magnifier());
            const input = await wvT.waitFor(() => tools().querySelector(".wv-bm-search-input"), 4000, 50);
            assert.ok(input, "the search row");
            // A text in the field: since the column's tabs an EMPTY field closes when the focus leaves it,
            // as Zotero's collections search (bookmarks.ts, blurClose, PROVISIONAL open point 3), and
            // case (1) needs the row open with the focus elsewhere.
            input.value = "alpha";
            input.dispatchEvent(new win.Event("input", { bubbles: true }));
            await settle(() => topIDs().join() === "wvbmp-a", "fixture: only Alpha");
            // (1) The focus elsewhere -- the collection tree, or a button of the spec's own where the tree
            // takes none (hidden, the runner's window): a forced redraw leaves it there.
            let other = doc.getElementById("collection-tree");
            try { if (other) other.focus(); } catch (e) {}
            if (!other || doc.activeElement !== other) {
                probe = doc.createElementNS(HTML, "button");
                probe.id = "wv-test-bmp-focus-probe";
                pane().appendChild(probe);
                probe.focus();
                other = probe;
            }
            assert.strictEqual(doc.activeElement, other, "fixture: the focus outside the tools");
            wv._wvBmpRender(win, false, true);
            await frame();
            const input2 = tools().querySelector(".wv-bm-search-input");
            assert.ok(input2 && input2 !== input, "fixture: the tools drawn again (a new field); search open: " + wv._wvBmpFs(win).searchOpen);
            assert.strictEqual(doc.activeElement, other, "a redraw with the focus elsewhere leaves it there");
            // (2) The field focused, a text in it, a selection: the NEW field has the focus and the selection.
            assert.equal(input2.value, "alpha", "fixture: the text kept by the redraw");
            input2.focus();
            input2.setSelectionRange(1, 2);
            assert.strictEqual(doc.activeElement, input2, "fixture: the caret in the field");
            wv._wvBmpRender(win, false, true);
            await frame();
            const input3 = tools().querySelector(".wv-bm-search-input");
            assert.ok(input3 && input3 !== input2, "fixture: drawn again");
            assert.equal(input3.value, "alpha", "the text kept");
            assert.strictEqual(doc.activeElement, input3, "the new field has the focus");
            assert.equal(input3.selectionStart + "-" + input3.selectionEnd, "1-2", "and the selection it had");
        }
        finally {
            try { if (probe) probe.remove(); } catch (e) {}
            toolsReset();
        }
        // The dropdown's redraw takes the caret the same way (bookmarks.ts _bmRenderPopupList).
        await openDropdown();
        try {
            click(magnifier(dropdownInner()));
            await settle(() => dropdownInner().querySelector(".wv-bm-search-input"), "the dropdown's search row");
            const d1 = dropdownInner().querySelector(".wv-bm-search-input");
            d1.value = "alpha";
            d1.dispatchEvent(new win.Event("input", { bubbles: true }));
            d1.focus();
            d1.setSelectionRange(1, 2);
            // An open panel's field may take no focus in a window that is not in front (the runner's):
            // checked where it does, said where it does not.
            if (doc.activeElement === d1) {
                wv._bmRenderPopupList(win);
                await frame();
                const d2 = dropdownInner().querySelector(".wv-bm-search-input");
                assert.ok(d2 && d2 !== d1, "fixture: the dropdown's tools drawn again");
                assert.strictEqual(doc.activeElement, d2, "dropdown: the new field has the focus");
                assert.equal(d2.selectionStart + "-" + d2.selectionEnd, "1-2", "dropdown: and the selection it had");
            }
            else Zotero.debug("[wv-test] bookmarks-pane: the dropdown's field took no focus here; its caret restore was not checked");
        }
        finally {
            try { wv._bmLibFilterText = ""; wv._bmLibSearchOpen = false; } catch (e) {}
            hideDropdown();
        }
    });

    it("lit and closed, the funnel shows its dot alone: the pressed fill is for its open popup, as the collections funnel", async () => {
        // FAILS on 1.3.0-searchfunnel before its fix: `wv-active` (Zotero's pressed fill) stayed on the
        // funnel while a chip was on, popup closed -- beside the collections funnel, lit with its dot only.
        // Zotero keeps that fill for pressed and open (scss/components/_toolbarbutton.scss).
        toolsReset();
        try {
            wv._bmChipBagOf(wv._wvBmpFs(win)).tags.add("wvbmp-no-such-tag");
            wv._wvBmpRender(win);
            await settle(() => shown(funnelBtn()) && funnelBtn().classList.contains("wv-bm-lib-filter-active"), "a chip on, the search row closed: the funnel shown, lit");
            // A tool at rest beside it, by its name: the + (the first tool of row 2).
            const fun = funnelBtn(), idle = plusBtn();
            assert.ok(idle && shown(idle), "fixture: the +, at rest");
            const bg = (el) => win.getComputedStyle(el).backgroundColor;
            assert.isTrue(fun.classList.contains("wv-bm-lib-filter-active"), "lit: its dot");
            assert.isFalse(fun.classList.contains("wv-active"), "its popup closed: not marked pressed");
            assert.equal(bg(fun), bg(idle), "no fill behind it: as a tool at rest");
            click(fun);
            assert.ok(await wvT.waitFor(() => { const p = doc.getElementById("wv-bookmarks-chip-popup"); return p && p.state === "open" ? p : null; }, 5000, 50), "its popup open");
            assert.isTrue(fun.classList.contains("wv-active"), "its popup open: marked pressed");
            assert.notEqual(bg(fun), bg(idle), "Zotero's pressed fill while the popup is open");
            // The popup dismissed, the chip kept (what a press outside does, bookmarks-pane.ts onOutside).
            wv._bmCloseLibChipPopup(win, "pane");
            wv._wvBmpRender(win);
            assert.strictEqual(funnelBtn(), fun, "the funnel's node kept");
            assert.isTrue(fun.classList.contains("wv-bm-lib-filter-active"), "the chip is still on: the dot stays");
            assert.isFalse(fun.classList.contains("wv-active"), "closed again: the fill goes");
        }
        finally { toolsReset(); }
    });

    it("hovered and pressed, the funnel takes Zotero's pressed fill, not the tools' hover fill", async () => {
        // FAILS on 1.3.0-searchfunnel before its fix: the helper's pressed rule had no specificity
        // (`:where(sel):active`) and lost to the tools' own `.wv-bm-iconbtn:hover`, so the pressed funnel
        // kept the hover fill, while the collections funnel darkens (Zotero's toolbarbutton :active).
        toolsReset();
        try {
            click(magnifier());
            await settle(() => tools().querySelector(".wv-bm-search-input") && shown(funnelBtn()), "the search row open, the funnel at row 2's end");
            const fun = funnelBtn();
            const bg = () => win.getComputedStyle(fun).backgroundColor;
            // The pressed fill, as the open popup's mark draws it.
            fun.classList.add("wv-active");
            const pressed = bg();
            fun.classList.remove("wv-active");
            InspectorUtils.addPseudoClassLock(fun, ":hover");
            try {
                const hover = bg();
                assert.notEqual(hover, pressed, "fixture: the hover fill and the pressed fill differ (" + hover + " / " + pressed + ")");
                InspectorUtils.addPseudoClassLock(fun, ":active");
                assert.equal(bg(), pressed, "under the pointer and pressed: the pressed fill (hover " + hover + ")");
            }
            finally {
                for (const lock of [":active", ":hover"]) { try { InspectorUtils.removePseudoClassLock(fun, lock); } catch (e) {} }
            }
        }
        finally { toolsReset(); }
    });

    it("a lit funnel's tooltip names what is filtered, as the collections funnel's; nothing filtered, the action", async () => {
        // FAILS on 1.3.0-searchfunnel before its fix: the tooltip was "Filter bookmarks" whatever was on,
        // and lit beside a closed search row the funnel is the only sign that the list is filtered.
        const part = (mode, names) => lib.wvStr("weavero-cf-part", { mode, names }, null);
        const tip = (...parts) => lib.wvStr("weavero-bm-filter-tip-on", { parts: parts.join(" · ") }, null);
        const title = () => funnelBtn().getAttribute("title");
        toolsReset();
        try {
            assert.equal(title(), lib.wvStr("weavero-bm-filter-tip"), "nothing filtered: the action");
            const bag = wv._bmChipBagOf(wv._wvBmpFs(win));
            bag.tags.add("wvbmp-no-such-tag");
            wv._wvBmpRender(win);
            await settle(() => shown(funnelBtn()), "a chip on: the funnel shown");
            assert.include(title(), "wvbmp-no-such-tag", "the tag that is on is named");
            assert.equal(title(), tip(part("only", "wvbmp-no-such-tag")), "show only: worded as the collections funnel's parts");
            // A kind shown only and a colour hidden beside it: each row its part, in the popup's order of rows
            // (Kind, Place, colours, types, tags, authors).
            bag.bmTypes.add("collection");
            bag.colorsExcl.add("#ffd400");
            wv._wvBmpRender(win);
            assert.equal(title(), tip(part("only", lib.wvStr("weavero-bm-filter-kind-name", { kind: "collection" }, null)),
                part("hide", lib.wvStr("weavero-filter-color-yellow")), part("only", "wvbmp-no-such-tag")), "three rows on");
            // The same words with the search row open: the tools are drawn again (the funnel stays at row 2's end,
            // the row holds the field only; until bml.2 the funnel was drawn at the row's end).
            click(magnifier());
            await settle(() => row2().querySelector(".wv-bm-search") && sbox().contains(funnelBtn()), "the search row open, the funnel at row 2's end");
            assert.isNull(row2().querySelector(".wv-bm-search .wv-bm-funnelbtn"), "open: no funnel in the search row");
            assert.include(title(), "wvbmp-no-such-tag", "open: still names what is filtered");
            wv._wvBmpFs(win).chips = null;
            wv._wvBmpRender(win);
            assert.equal(title(), lib.wvStr("weavero-bm-filter-tip"), "cleared: the action again");
        }
        finally { toolsReset(); }
    });

    // ---- What the centre shows (MJT 2026-11-27, "Highlight + top line").

    const current = () => rows().filter(r => r.classList.contains("wv-bmp-current")).map(r => r.getAttribute("data-wv-bm-id"));
    const nowLine = () => pane().querySelector(":scope > .wv-bmp-now");

    it("the rows of what the items list shows take the \"you are here\" bar and follow the selection; a closed folder holding one takes a weaker bar and says what it holds", async () => {
        bookmarksTab();
        await cv.selectCollection(A.id);
        await settle(() => current().join() === "wvbmp-a", "Alpha's row: " + JSON.stringify(current()));
        const a = rowOf("wvbmp-a");
        const cs = win.getComputedStyle(a), other = win.getComputedStyle(rowOf("wvbmp-m"));
        assert.notEqual(cs.boxShadow, other.boxShadow, "drawn: its bar");
        assert.include(cs.boxShadow, "inset", "an inset bar at its inline start");
        // Never the "Current" block's look (MJT 2026-12-05, "more clearly separated"): no grey of its own.
        assert.equal(cs.backgroundColor, other.backgroundColor, "the background of any row");
        assert.equal(win.getComputedStyle(nowLine()).backgroundColor, "rgba(0, 0, 0, 0)", "the Current line has no row look either");
        await cv.selectLibrary(L);
        await settle(() => !current().length, "My Library (no bookmark): none");
        await cv.selectCollection(B.id);
        const holds = () => rowOf("wvbmp-f").classList.contains("wv-bmp-holds");
        await settle(holds, "Beta is in the closed folder: its row marked");
        // The maintainer, 2026-12-25 23:02, "Why this blue dot?": an accent dot means "a filter is on", nothing else (design 2.6).
        assert.isNull(rowOf("wvbmp-f").querySelector("span.wv-bmp-holds"), "no dot");
        const fs = win.getComputedStyle(rowOf("wvbmp-f"));
        assert.include(fs.boxShadow, "inset", "the current row's bar");
        assert.notEqual(fs.boxShadow, cs.boxShadow, "weaker than the current row's own");
        assert.equal(fs.backgroundColor, other.backgroundColor, "no background: neither hovered nor selected");
        const tip = lib.wvStr("weavero-bmpane-folder-holds", { name: wv._bmLocate("wvbmp-b").entry.label });
        assert.include(tip, wv._bmLocate("wvbmp-b").entry.label, "the message names it");
        assert.equal(rowOf("wvbmp-f").getAttribute("title"), tip, "the row's tooltip");
        assert.isFalse(rowOf("wvbmp-f").querySelector(".wv-bm-label").hasAttribute("title"), "the name's own tooltip does not hide it");
        click(rowOf("wvbmp-f"));
        await settle(() => current().join() === "wvbmp-b" && !holds(), "open: the mark moves to Beta's own row");
        assert.isFalse(rowOf("wvbmp-f").hasAttribute("title"), "and the folder's tooltip is its name again");
        // The same target bookmarked twice: both rows.
        wv._bmDoc.bookmarks.push({ id: "wvbmp-b2", type: "collection", libraryID: L, collectionKey: B.key, label: P + "Beta again", created: new Date().toISOString() });
        await wv._bmPersistSilent();
        await settle(() => current().sort().join() === "wvbmp-b,wvbmp-b2", "both");
        wv._bmDoc.bookmarks.splice(wv._bmDoc.bookmarks.findIndex(b => b.id === "wvbmp-b2"), 1);
        await wv._bmPersistSilent();
        click(rowOf("wvbmp-f"));
        await cv.selectLibrary(L);
    });

    it("\"Current\" (the Bookmarks tab): its label, the target's icon, name, library and path, a + that bookmarks it, a rule under it, then the \"Bookmarks\" section; a click gives the tree back; hidden with the tree", async () => {
        wv._wvBmpRestore(win, null);
        const N = new Zotero.Collection({ libraryID: L, name: P + "Nu", parentID: A.id });
        await N.saveTx();
        const nowHead = () => pane().querySelector(":scope > .wv-bmp-now-head");
        try {
            await cv.selectCollection(N.id);
            assert.isFalse(shown(nowLine()), "hidden with the tree shown");
            assert.isFalse(shown(nowHead()), "its label too");
            wv._wvBmpSetTab(win, "bookmarks");
            await settle(() => shown(nowLine()), "shown in the Bookmarks tab");
            // Its own block (MJT 2026-12-05, "more clearly separated from the bookmarks"): the label
            // right above the line, the reader tab's section label; a rule under the line; the list's
            // section then labelled "Bookmarks".
            assert.isTrue(shown(nowHead()), "its label shown with it");
            assert.strictEqual(nowHead().nextElementSibling, nowLine(), "the label right above the line");
            assert.isTrue(nowHead().classList.contains("wv-bm-reader-grouphead"), "the reader tab's section label");
            assert.equal(nowHead().querySelector(".wv-bm-gh-title").textContent, lib.wvStr("weavero-bmpane-current"), "\"Current\"");
            const ls = win.getComputedStyle(nowLine());
            assert.equal(ls.borderBottomWidth, "1px", "a 1-px rule under it");
            assert.notEqual(ls.borderBottomStyle, "none", "drawn");
            assert.equal(ls.backgroundColor, "rgba(0, 0, 0, 0)", "no row look");
            const secTitle = pane().querySelector(":scope > .wv-bmp-list > .wv-bmp-section > .wv-bm-reader-grouphead .wv-bm-gh-title");
            assert.equal(secTitle.textContent, lib.wvStr("weavero-bm-title"), "the list's section: \"Bookmarks\"");
            const name = nowLine().querySelector(".wv-bmp-now-name");
            assert.equal(name.firstChild.textContent, P + "Nu", "its name");
            assert.equal(name.querySelector(".wv-bm-sublabel").textContent, lib.wvStr("weavero-bm-sublabel-in", { title: libName() + " › " + P + "Alpha" }), "where it is, muted: its library, then its parents");
            assert.equal(nowLine().getAttribute("title"), lib.wvStr("weavero-bmpane-now-tip", { name: P + "Alpha › " + P + "Nu" }), "the tooltip: its path");
            assert.equal(nowLine().querySelector("img").getAttribute("src"), wv._bmIconInfo({ type: "collection", libraryID: L, collectionKey: N.key }, win).image, "a collection bookmark's icon");
            const add = nowLine().querySelector(".wv-bmp-now-add");
            assert.isFalse(add.hidden, "not bookmarked: its +");
            click(add);
            await settle(() => wv._bmFlatten().some(b => b.type === "collection" && b.collectionKey === N.key), "bookmarked");
            await settle(() => nowLine().querySelector(".wv-bmp-now-add").hidden, "the + gone");
            const nb = wv._bmFlatten().find(b => b.type === "collection" && b.collectionKey === N.key);
            await settle(() => current().includes(nb.id), "its new row marked");
            click(nowLine());
            await settle(() => shown(treeBox()) && !shown(nowLine()) && !shown(nowHead()), "the tree back, the line and its label gone");
            assert.equal(focusedID(), "C" + N.id, "still selected in the tree");
            await wv._bmRemove(nb.id);
            try { wv._wvUndoClear(wv._wvBmUndoScope("lib")); } catch (e) {}
            // A library: its name, no "in".
            wv._wvBmpSetTab(win, "bookmarks");
            await cv.selectLibrary(L);
            await settle(() => shown(nowLine()) && nowLine().querySelector(".wv-bmp-now-name").firstChild.textContent === libName(), "My Library");
            assert.isNull(nowLine().querySelector(".wv-bm-sublabel"), "no \"in\" for a library");
        }
        finally {
            wv._wvBmpRestore(win, null);
            try { await cv.selectLibrary(L); } catch (e) {}
            try { await N.eraseTx(); } catch (e) {}
        }
    });

    it("two windows keep their own: the tab, the rows marked, the line", async function () {
        this.timeout(120000);
        const sleep = (ms) => new Promise(r => win.setTimeout(r, ms));
        let w2 = null;
        // An awaited Zotero call, bounded: a call that never settles fails here, named, with both trees'
        // state, instead of at Mocha's timeout with nothing (1.3.0-lefttabs ltbT7 on Zotero 10.0.8: the
        // 120-s timeout, no machine lag).
        const step = async (name, p, ms = 30000) => {
            let done = false, out;
            const run = Promise.resolve(p).then(v => { done = true; out = v; }, e => { done = true; throw e; });
            await Promise.race([run, wvT.sleep(ms)]);   // a bound, not a wait: `run` ends it first when it settles
            if (!done) {
                run.catch(() => {});
                const st = (t, d) => { try { return t ? "rows " + t.rowCount + ", focused " + t.selection.focused + ", suppressed " + t.selection.selectEventsSuppressed + ", mode " + (lib.wvViewEl(d, "zotero-collections-pane") || { getAttribute: () => "?" }).getAttribute("data-wv-bmp-mode") : "no tree"; } catch (e) { return "err " + e; } };
                assert.fail(name + ": never settled in " + (ms / 1000) + " s (first window: " + st(cv, doc) + "; second: " + (w2 ? st(w2.ZoteroPane && w2.ZoteroPane.collectionsView, w2.document) : "none") + ")");
            }
            await run;
            return out;
        };
        // Zotero's own window where it has them (Zotero 11), Weavero's spawn on 10.
        w2 = await step("the second window opened", wvT.openMainWindow(30000), 45000);
        assert.ok(w2, "a second window");
        await wvT.front(win);
        try {
            const pane2 = () => { const c = lib.wvViewEl(w2.document, "zotero-collections-pane"); return c ? c.querySelector(":scope > .wv-bmpane") : null; };
            const ok = await wvT.waitFor(() => w2.document.readyState === "complete" && w2.ZoteroPane && w2.ZoteroPane.itemsView && w2.ZoteroPane.collectionsView && pane2() && pane2().querySelector(".wv-bmp-row"), 30000, 150);
            assert.ok(ok, "its pane");
            const cv2 = w2.ZoteroPane.collectionsView;
            await step("the first window selects Alpha", cv.selectCollection(A.id));
            await step("the second window selects My Library", cv2.selectLibrary(L));
            wv._wvBmpSetTab(w2, "bookmarks");
            const colPane2 = lib.wvViewEl(w2.document, "zotero-collections-pane");
            await settle(() => colPane2.getAttribute("data-wv-bmp-mode") === "only", "the second window: the Bookmarks tab");
            assert.equal(colPane().getAttribute("data-wv-bmp-mode"), "coll", "the first: its own (the Collections tab)");
            await settle(() => current().join() === "wvbmp-a", "the first window marks Alpha");
            const cur2 = Array.from(pane2().querySelectorAll(".wv-bmp-row.wv-bmp-current")).map(r => r.getAttribute("data-wv-bm-id"));
            assert.deepEqual(cur2, [], "the second shows My Library: nothing marked there");
            const line2 = pane2().querySelector(":scope > .wv-bmp-now");
            assert.equal(line2.getAttribute("data-wv-shown"), "true", "its line names what it shows");
            assert.equal(line2.querySelector(".wv-bmp-now-name").firstChild.textContent, libName());
            assert.isFalse(shown(nowLine()), "none in the first (its tree is shown)");
            assert.isUndefined(wv._wvBmpCapture(win), "the first window's state untouched");
            assert.deepEqual(wv._wvBmpCapture(w2), { by: { tabs: { tab: "bookmarks" } } });
        }
        finally {
            try { w2.close(); } catch (e) {}
            for (let i = 0; i < 60 && Zotero.getMainWindows().includes(w2); i++) await sleep(100);
            try { win.focus(); } catch (e) {}
            await sleep(500);
            try { await step("the first window back on My Library", cv.selectLibrary(L)); }
            catch (e) { if (/never settled/.test(String(e))) throw e; }
        }
    });

    // Zotero 11 (zotero#6035): each library view of a window keeps its own tab (TRIAL, 1.3.0-lefttabs.5; MJT
    // 2026-12-05, "Per library tab"). The window's own view (its library tab "zotero-pane") keeps the window's saved
    // state; another library tab's id is random at every start (tabs.js restoreState), so its choice is kept for the
    // session only (`win._wvBmpViews`) and starts on Collections after a restart. Written UNRUN with lefttabs.5.
    it("two library views of one window keep their own tab; the window's saved state is its first view's (Zotero 11)", async function () {
        if (!wvT.nativeWindows()) this.skip();   // version: library tabs are Zotero 11's (zotero#6035)
        this.timeout(60000);
        const T = win.Zotero_Tabs, ZP = win.ZoteroPane;
        const firstID = ZP.libraryView.tabID;
        assert.equal(firstID, "zotero-pane", "fixture: the window's own view is the legacy library tab");
        const was = wv._wvBmpCapture(win) || null;
        const paneOf = (v) => v.getElement("zotero-collections-pane");
        const modeOf = (v) => paneOf(v).getAttribute("data-wv-bmp-mode");
        const btnOf = (v, t) => paneOf(v).querySelector(".wv-lt-strip > .wv-lt-tab-" + t);
        const enter = (b) => b.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
        let secondID = null;
        try {
            wv._wvBmpRestore(win, null);
            const vA = ZP.getLibraryView(firstID);
            await settle(() => modeOf(vA) === "coll", "fixture: the first view on Collections");
            await ZP.newLibraryTab();
            const second = await wvT.waitFor(() => T._tabs.find(t => t.id !== firstID && t.type.startsWith("library")) || null, 10000);
            assert.ok(second, "fixture: a second library tab");
            secondID = second.id;
            assert.notEqual(secondID, "zotero-pane");
            T.select(secondID);
            const vB = await wvT.waitFor(() => { const v = ZP.getLibraryView(secondID); return v && v.loaded && v.collectionsView && btnOf(v, "bookmarks") ? v : null; }, 15000);
            assert.ok(vB, "fixture: its view, with its strip");
            enter(btnOf(vB, "bookmarks"));
            await settle(() => modeOf(vB) === "only", "the second view: the Bookmarks tab");
            assert.equal(modeOf(vA), "coll", "the first view: still Collections");
            assert.isUndefined(wv._wvBmpCapture(win), "the window's saved state untouched by the second view");
            assert.deepEqual(JSON.parse(win._wvBmpViews || "{}"), { [secondID]: "bookmarks" }, "the second view's choice, for the session");
            assert.equal(wv._wvLtTabOf(win), "bookmarks", "the active view (the second) on Bookmarks");
            T.select(firstID);
            await settle(() => ZP.libraryView === vA, "fixture: the first tab selected");
            assert.equal(wv._wvLtTabOf(win), "collections", "the active view (the first) on Collections");
            enter(btnOf(vA, "bookmarks"));
            await settle(() => modeOf(vA) === "only", "the first view: the Bookmarks tab");
            assert.deepEqual(wv._wvBmpCapture(win), { by: { tabs: { tab: "bookmarks" } } }, "the first view's choice is the window's saved state");
            // A strip acts on its own view, the one on screen or not.
            enter(btnOf(vB, "collections"));
            await settle(() => modeOf(vB) === "coll", "the second view's strip: its Collections tab");
            assert.equal(modeOf(vA), "only", "the first view: still Bookmarks");
            assert.isUndefined(win._wvBmpViews, "the second view back at the default: no entry left");
        }
        finally {
            if (secondID) {
                try { T.close(secondID); } catch (e) {}
                await wvT.waitFor(() => !T._tabs.some(t => t.id === secondID) || null, 8000);
            }
            try { T.select(firstID); } catch (e) {}
            try { delete win._wvBmpViews; } catch (e) {}
            wv._wvBmpRestore(win, was);
        }
    });
});
