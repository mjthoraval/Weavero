/* global describe, it, before, beforeEach, after, assert, Zotero, wvT */

// Zotero 11 leaves a right-clicked collection unselected and hands its row to the menu (a14e76b35). Weavero's own silent
// selection, made for Zotero 10 (collection-open-in-window.spec.js), stood in front of that until 1.4.0-dev.349: the
// right-clicked row became the tab's selected one, so "Open in New Tab" left the tab you were in on the collection it had
// opened (MJT, 2026-11-10 and 2026-12-26). It stands down there now; these are the twins of the Zotero 10 cases, with
// trusted presses. MJT's rules of 2026-09-23 hold on both: a command from the menu leaves you where you were.
describe("Weavero — Zotero 11: the collections menu acts on the right-clicked row, which stays unselected", () => {
    let wv, win, doc, zp, cv, T, menu, keeps = false, A, B, savedFold;
    const made = [], LIB = "L" + Zotero.Libraries.userLibraryID;
    const rowID = (v) => { const r = v.collectionsView.getRow(v.collectionsView.selection.focused); return r ? r.id : null; };
    const selected = (v) => [...v.collectionsView.selection.selected].map((i) => v.collectionsView.getRow(i).id).join();
    const list = (v) => ((v.itemsView && v.itemsView.collectionTreeRows) || []).map((r) => r.id).join();
    const rowEl = (v, id) => { const i = v.collectionsView.getRowIndexByID(id); return i === false || i < 0 ? null : doc.getElementById(v.collectionsView.id + "-row-" + i); };
    const until = async (fn, what, ms) => { const v = await wvT.waitFor(() => { try { return fn() || null; } catch (e) { return null; } }, ms || 8000, 30); assert.isOk(v, what); return v; };
    const make = async (name, parentID) => {
        const c = new Zotero.Collection();
        c.name = "wv-menu-row " + name;
        if (parentID) c.parentID = parentID;
        await c.saveTx({ skipSelect: true });
        made.push(c);
        return c;
    };
    const go = async (id, v = zp) => {
        await v.collectionsView.selectByID(id);
        await until(() => rowID(v) === id && list(v) === id, "on " + id);
    };
    /** A trusted right press, release and contextmenu on the row, until the menu is open. */
    const rightClick = async (id, v = zp) => {
        await v.collectionsView.ensureRowIsVisible(v.collectionsView.getRowIndexByID(id));
        const el = await until(() => rowEl(v, id), "the row of " + id + " drawn"), b = el.getBoundingClientRect();
        for (const type of ["mousedown", "mouseup", "contextmenu"]) win.synthesizeMouseEvent(type, b.left + 40, b.top + b.height / 2, { button: 2, clickCount: 1 });
        await until(() => menu.state === "open", "the menu open for " + id);
    };
    const pick = async (id) => {
        const mi = menu.querySelector("#" + id);
        assert.isOk(mi && !mi.hidden && !mi.disabled, "the entry " + id);
        menu.activateItem(mi);
        await until(() => menu.state === "closed", "the menu closed");
    };
    const stays = async (id, what, v = zp) => {
        await wvT.sleep(400);   // fixed-wait: a selection the command would move lands within this
        assert.strictEqual(selected(v), id, what + ": the selected row");
        assert.strictEqual(list(v), id, what + ": the items list");
        assert.isTrue(rowEl(v, id).classList.contains("selected"), what + ": the row still looks selected");
        assert.deepEqual((v === zp ? zp.getLibraryView(T._tabs[0].id) : v).captureCollectionsState(), { collections: [id], focusedCollection: id }, what + ": what Zotero saves for the tab");
    };
    const outlined = (id, v = zp) => until(() => rowEl(v, id) && rowEl(v, id).classList.contains("wv-ctx-row"), "the outline on " + id, 4000);
    /** As in the window in front: the only one whose tree selects a new row, on Zotero's side and on Weavero's. */
    const inFront = async (body) => {
        const active = Zotero.getActiveZoteroPane;
        Zotero.getActiveZoteroPane = () => win.ZoteroPane;
        doc.hasFocus = () => true;
        try { await body(); }
        finally { Zotero.getActiveZoteroPane = active; delete doc.hasFocus; }
    };

    before(async function () {
        this.timeout(30000);
        wv = wvT.plugin(); win = Zotero.getMainWindow(); doc = win.document; zp = win.ZoteroPane; cv = zp.collectionsView; T = win.Zotero_Tabs;
        menu = doc.getElementById("zotero-collectionmenu");
        keeps = !!(cv.tree && cv.tree.props && cv.tree.props.skipContextMenuSelection);
        savedFold = Zotero.Prefs.get("weavero.referencesSetLists");
        A = await make("A"); B = await make("B");
    });
    beforeEach(async function () {
        this.timeout(20000);
        if (!keeps) return;
        if (menu.state !== "closed") menu.hidePopup();
        if (T.selectedID !== T._tabs[0].id) T.select(T._tabs[0].id);
        doc._wvCollTreeGestures.settle();
        await go("C" + A.id);
    });
    after(async function () {
        this.timeout(30000);
        wvT.pointerAway(win);
        if (savedFold === undefined) Zotero.Prefs.clear("weavero.referencesSetLists"); else Zotero.Prefs.set("weavero.referencesSetLists", savedFold);
        try { await cv.selectByID(LIB); } catch (e) {}
        for (const c of made.reverse()) { try { await c.eraseTx(); } catch (e) {} }
    });
    /** A case of Zotero 11's own way; Zotero 10 selects the row, and has its cases in collection-open-in-window.spec.js. */
    const it11 = (/** @type {string} */ title, /** @type {() => Promise<void>} */ body) => it(title, async function () { this.timeout(60000); if (!keeps) { assert.isFalse(wvT.nativeWindows(), "Zotero 11 has it"); return; } await body(); });

    it11("the menu open, then dismissed: nothing selected, Zotero's outline on the row and not ours", async () => {
        await rightClick("C" + B.id);
        await stays("C" + A.id, "the menu open");
        assert.isTrue(rowEl(zp, "C" + B.id).classList.contains("target"), "Zotero's outline");
        assert.isFalse(rowEl(zp, "C" + B.id).classList.contains("wv-ctx-row"), "not Weavero's");
        menu.hidePopup();
        await until(() => menu.state === "closed", "closed");
        await stays("C" + A.id, "dismissed");
        assert.isFalse(rowEl(zp, "C" + B.id).classList.contains("target"), "its outline gone");
    });

    it11("Open in New Tab: the new tab shows the right-clicked collection, the tab you were in stays; the same from a second tab", async () => {
        const first = T._tabs[0].id, opened = [];
        const openFrom = async (v, from, target) => {
            const had = new Set(T._tabs.map((t) => t.id));
            await rightClick(target, v);
            await pick("openInNewTab");
            const tab = await until(() => T._tabs.find((t) => !had.has(t.id)), "a new tab");
            opened.push(tab.id);
            const nv = await until(() => { const x = zp.getLibraryView(tab.id); return x && x.loaded && x.collectionsView && list(x) === target ? x : null; }, "the new tab's list on " + target, 15000);
            await nv.waitForLibraryTabState();
            assert.strictEqual(selected(nv), target, "and its selected row");
            T.select(from);
            await until(() => T.selectedID === from, "back in the tab");
            return nv;
        };
        try {
            const second = await openFrom(zp.getLibraryView(first), first, "C" + B.id);
            await stays("C" + A.id, "the first tab", zp.getLibraryView(first));
            T.select(opened[0]);
            await until(() => T.selectedID === opened[0] && rowEl(second, "C" + A.id), "in the second tab");
            await openFrom(second, opened[0], "C" + A.id);
            await stays("C" + B.id, "the second tab", second);
        }
        finally {
            T.select(first);
            for (const id of opened) T.close(id);
            await wvT.waitFor(() => opened.every((id) => !doc.getElementById(id)), 8000);
        }
    });

    it11("Open in New Window: asked for the right-clicked collection, the window you were in stays", async () => {
        const open = Zotero.openMainWindow, asked = [];
        /** @type {any} */ (Zotero).openMainWindow = (args) => { asked.push(args); return null; };
        try {
            await rightClick("C" + B.id);
            await pick("openInNewWindow");
            await until(() => asked.length, "a window asked for");
            assert.deepEqual(asked[0].libraryTabState.collections, ["C" + B.id]);
            await stays("C" + A.id, "the first window");
        }
        finally { Zotero.openMainWindow = open; }
    });

    // Zotero's menu has Duplicate for a saved search only.
    it11("Duplicate and New Subcollection: you stay where you were, the new row in view and outlined", async () => {
        const uid = Zotero.Libraries.userLibraryID, openDialog = win.openDialog;
        const search = new Zotero.Search({ name: "wv-menu-row search", libraryID: uid });
        search.addCondition("title", "contains", "wv-no-such-title");
        await search.saveTx({ skipSelect: true });
        made.push(search);
        await inFront(async () => {
            for (const [entry, from, kind, letter] of [["duplicate", "S" + search.id, Zotero.Searches, "S"], ["newSubcollection", "C" + B.id, Zotero.Collections, "C"]]) {
                const all = () => /** @type {any} */ (kind).getByLibrary(uid, true);
                const had = new Set(all().map((c) => c.id));
                win.openDialog = (_url, _name, _feat, io) => { io.dataOut = { name: "wv-menu-row sub", libraryID: io.libraryID, parentCollectionID: io.parentCollectionID }; };
                try {
                    await rightClick(from);
                    await pick(entry);
                    const c = await until(() => all().find((x) => !had.has(x.id)), entry + ": a new row");
                    made.push(c);
                    if (entry === "newSubcollection") assert.strictEqual(c.parentID, B.id, "in the right-clicked collection");
                    await outlined(letter + c.id);
                    await stays("C" + A.id, entry);
                    doc._wvCollTreeGestures.settle();
                    assert.isFalse(rowEl(zp, letter + c.id).classList.contains("wv-ctx-row"), "the outline ends at the next click or key");
                }
                finally { delete win.openDialog; if (win.openDialog !== openDialog) win.openDialog = openDialog; }
            }
            // The next collection is Zotero's to select again: the hold was one command's.
            const c = new Zotero.Collection();
            c.name = "wv-menu-row later";
            await c.saveTx();
            made.push(c);
            await until(() => rowID(zp) === "C" + c.id, "a collection made without the menu is selected, as Zotero does");
        });
    });

    it11("Delete: you stay on your collection when the deleted one is above it, and when it is below", async () => {
        const above = await make("0 above"), below = await make("C below");
        assert.isBelow(cv.getRowIndexByID("C" + above.id), cv.getRowIndexByID("C" + A.id), "fixture: above");
        assert.isAbove(cv.getRowIndexByID("C" + below.id), cv.getRowIndexByID("C" + A.id), "fixture: below");
        const ask = zp.deleteSelectedCollection;   // its question is a real modal
        zp.deleteSelectedCollection = (items, rows) => cv.deleteSelection(items, rows);
        try {
            for (const c of [above, below]) {
                await rightClick("C" + c.id);
                await pick("deleteCollection");
                await until(() => c.deleted && cv.getRowIndexByID("C" + c.id) === false, "deleted: " + c.name);
                await stays("C" + A.id, c.name);
            }
        }
        finally { if (ask) zp.deleteSelectedCollection = ask; }
    });

    // Zotero leaves its entries on for such a search rather than run it: one that hangs can still be deleted.
    it11("a right-click on an unselected saved search never runs it", async () => {
        const search = new Zotero.Search({ name: "wv-menu-row search", libraryID: Zotero.Libraries.userLibraryID });
        search.addCondition("title", "contains", "wv-no-such-title");
        await search.saveTx({ skipSelect: true });
        const proto = /** @type {any} */ (Zotero.Search.prototype), run = proto.search, ran = [];
        proto.search = function (...args) { ran.push(this.id || this.name); return run.apply(this, args); };
        try {
            const row = cv.getRow(cv.getRowIndexByID("S" + search.id)), items = row.getItems;
            row.getItems = function (...args) { ran.push("row"); return items.apply(this, args); };
            await rightClick("S" + search.id);
            await wvT.sleep(600);   // fixed-wait: a run started a moment after the menu opens lands within this
            assert.isFalse(menu.querySelector("#exportCollection").disabled, "Zotero's own word on Export");
            menu.hidePopup();
            await until(() => menu.state === "closed", "closed");
            await stays("C" + A.id, "after the menu");
            assert.deepEqual(ran, [], "not run");
        }
        finally { proto.search = run; await search.eraseTx(); }
    });

    it11("Weavero's own entries act on the right-clicked row: bookmark, link, papers in common", async () => {
        Zotero.Prefs.set("weavero.referencesSetLists", true);
        const entry = (fn, what) => until(fn, what, 5000);
        const run = async (find, what) => {
            await rightClick("C" + B.id);
            const mi = await entry(find, what);
            menu.activateItem(mi);
            await until(() => menu.state === "closed", "closed");
        };
        await run(() => doc.getElementById("wv-collectionmenu-bookmark"), "the bookmark entry");
        await until(() => wv._bmHasCollection(B.libraryID, B.key), "the right-clicked collection bookmarked");
        assert.isFalse(!!wv._bmHasCollection(A.libraryID, A.key), "not the selected one");
        wv._bmRemove(wv._bmFlatten().find((b) => b.type === "collection" && b.collectionKey === B.key).id);
        await stays("C" + A.id, "after Bookmark");
        const copied = [], copy = Zotero.Utilities.Internal.copyTextToClipboard;
        Zotero.Utilities.Internal.copyTextToClipboard = (s) => { copied.push(s); };
        try { await run(() => menu.querySelector("[data-l10n-id='weavero-menu-collection-copy-link']"), "the copy link entry"); }
        finally { Zotero.Utilities.Internal.copyTextToClipboard = copy; }
        assert.lengthOf(copied, 1);
        assert.include(copied[0], "/collections/" + B.key, "the right-clicked collection's link");
        await stays("C" + A.id, "after the link");
        // The lists are the item pane's: the collection is selected for them, as Zotero does for Create Bibliography.
        await run(() => doc.getElementById("wv-sl-menu-collection"), "the papers in common entry");
        await until(() => rowID(zp) === "C" + B.id && list(zp) === "C" + B.id, "the right-clicked collection shown for its lists");
    });
});
