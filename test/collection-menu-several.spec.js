/* global describe, it, before, beforeEach, after, afterEach, assert, Zotero, wvT */

// Several rows selected in the collections pane, a right-click on one of them: Zotero's own entries act on all of them
// (Delete Collections…) or go (Rename; Delete, for rows of two kinds). Weavero's Bookmark and Copy Link took the FIRST
// selected one, not even the one under the pointer: with that one bookmarked, a click on another row's menu took its
// bookmark away. Move to Folder: search-folders.spec.js.
describe("Weavero — the collections menu with several rows selected: Weavero's entries are for all of them", function () {
    this.timeout(60000);
    const U = Zotero.Libraries.userLibraryID, Internal = Zotero.Utilities.Internal;
    let wv, win, doc, zp, cv, menu, A, B, C, search, copy;
    const made = [];
    const list = () => ((zp.itemsView && zp.itemsView.collectionTreeRows) || []).map((r) => r.id).join();
    const until = async (fn, what, ms) => { const v = await wvT.waitFor(() => { try { return fn() || null; } catch (e) { return null; } }, ms || 10000, 30); assert.isOk(v, what); return v; };
    /** Rows selected together, by their ids. */
    const select = async (...ids) => {
        // From one other row: Zotero does nothing for a row that is among the selected ones already (collectionTree.jsx selectWait).
        await cv.selectByID("L" + U);
        await until(() => list() === "L" + U, "fixture: on the library, not " + list());
        await cv.selectByID(ids[0]);
        await until(() => list() === ids[0], "fixture: on " + ids[0] + ", not " + list());
        for (const id of ids.slice(1)) cv.selection.toggleSelect(cv.getRowIndexByID(id));
        const all = [...ids].sort().join();
        await until(() => zp.getCollectionTreeRows().map((r) => r.id).sort().join() === all && list().split(",").sort().join() === all, "fixture: selected: " + ids + ", not " + list());
        await zp.itemsView.waitForLoad();
    };
    /** Zotero's menu as a right-click on the row opens it. */
    const open = async (id) => {
        const i = cv.getRowIndexByID(id), at = win.document.documentElement.screenX || win.screenX;
        await zp.onCollectionsContextMenuOpen({ screenX: at + 60, screenY: win.screenY + 200, target: null }, undefined, undefined, i);
        await until(() => menu.state === "open", "the menu open for " + id);
    };
    const close = async () => { if (menu.state !== "closed") menu.hidePopup(); await until(() => menu.state === "closed", "the menu closed"); };
    const pick = async (mi) => { menu.activateItem(mi); await until(() => menu.state === "closed", "the menu closed"); };
    const mark = () => doc.getElementById("wv-collectionmenu-bookmark");
    const words = (mi) => (mi ? [mi.getAttribute("data-l10n-id"), JSON.parse(mi.getAttribute("data-l10n-args") || "{}")] : null);
    const marks = () => [A, B, C].map((c) => wv._bmFlatten().filter((b) => b.type === "collection" && b.libraryID === U && b.collectionKey === c.key).length);

    /** The library's last bookmark step undone (bookmark-undo.spec.js). */
    const undone = async (want, what) => { await wv._wvUndo(wv._wvBmUndoScope("lib")); await until(() => marks().join() === want, what + ": " + marks()); };

    before(async () => {
        wv = wvT.plugin(); win = Zotero.getMainWindow(); doc = win.document; zp = win.ZoteroPane; cv = zp.collectionsView;
        menu = doc.getElementById("zotero-collectionmenu");
        for (const name of ["A", "B", "C"]) {
            const c = new Zotero.Collection();
            c.name = "wv-menu-several " + name;
            await c.saveTx({ skipSelect: true });
            made.push(c);
        }
        [A, B, C] = made;
        search = new Zotero.Search({ name: "wv-menu-several search", libraryID: U });
        search.addCondition("title", "contains", "wv-no-such-title");
        await search.saveTx({ skipSelect: true });
        made.push(search);
        await wv._bmInit();
        await until(() => made.every((o) => cv.getRowIndexByID((o === search ? "S" : "C") + o.id) !== false), "fixture: the rows");
        copy = Internal.copyTextToClipboard;
    });
    const unmark = async () => { for (const b of wv._bmFlatten().filter((x) => x.type === "collection" && [A, B, C].some((c) => c && c.key === x.collectionKey))) await wv._bmRemove(b.id); };
    beforeEach(unmark);
    afterEach(async () => { Internal.copyTextToClipboard = copy; await close(); });
    after(async () => {
        await unmark();
        try { await cv.selectByID("L" + U); } catch (e) {}
        for (const o of made.reverse()) await o.eraseTx();
    });

    it("Bookmark: the first one bookmarked, the menu on the third: the others are bookmarked, none is lost; then all are taken away", async () => {
        await wv._bmBookmarkCollection(A);
        assert.deepEqual(marks(), [1, 0, 0], "fixture");
        await select("C" + A.id, "C" + B.id, "C" + C.id);
        await open("C" + C.id);
        assert.deepEqual(words(mark()), ["weavero-menu-bm-collections", { what: "collection", bookmarked: "no" }], "it adds");
        await until(() => mark().getAttribute("label") === "Bookmark Collections", "its words: " + mark().getAttribute("label"));
        await pick(mark());
        await until(() => marks().join() === "1,1,1", "each once: " + marks());
        await undone("1,0,0", "one click, one undo step: the two others go together");
        await open("C" + C.id);
        await pick(mark());
        await until(() => marks().join() === "1,1,1", "again: " + marks());
        await open("C" + C.id);
        assert.deepEqual(words(mark()), ["weavero-menu-bm-collections", { what: "collection", bookmarked: "yes" }], "all have one: it takes away");
        await pick(mark());
        await until(() => marks().join() === "0,0,0", "all gone: " + marks());
        await undone("1,1,1", "and come back together");
    });

    it("Copy Link: one line for each", async () => {
        const copied = [];
        Internal.copyTextToClipboard = (s) => { copied.push(s); };
        await select("C" + A.id, "C" + B.id, "C" + C.id);
        await open("C" + C.id);
        const mi = doc.getElementById("wv-collectionmenu-copy-link");
        assert.strictEqual(words(mi)[0], "weavero-menu-collection-copy-links");
        await pick(mi);
        await until(() => copied.length, "copied");
        assert.deepEqual(copied, [[A, B, C].map((c) => "zotero://select/library/collections/" + c.key).join("\n")]);
    });

    // With a paper in the collection: with none in the list, Zotero's own menu fails on rows of two kinds and does not open
    // (zoteroPane.js buildCollectionContextMenu asks a saved search for its subcollections; 10.0.12, 11.0.1).
    it("rows of two kinds: neither entry, as Zotero's Delete", async () => {
        const paper = new Zotero.Item("journalArticle");
        paper.libraryID = U;
        paper.setField("title", "WV-TEST menu of two kinds");
        paper.setCollections([A.key]);
        await paper.saveTx({ skipSelect: true });
        try {
            await select("C" + A.id, "S" + search.id);
            await until(() => zp.itemsView.rowCount > 0, "fixture: the paper is in the list");
            await open("S" + search.id);
            assert.isTrue(menu.querySelector("#deleteCollection").hidden, "fixture: Zotero's own rule");
            for (const id of ["wv-collectionmenu-bookmark", "wv-collectionmenu-copy-link", "wv-collectionmenu-copy-search-link"]) assert.isNull(doc.getElementById(id), id);
        }
        finally { await close(); await paper.eraseTx(); }
    });

    // A control: right before the repair too.
    it("one row: the words and the action are for it alone", async () => {
        await select("C" + B.id);
        await open("C" + B.id);
        assert.deepEqual(words(mark()), ["weavero-menu-bm-collection", { what: "collection", bookmarked: "no" }]);
        await pick(mark());
        await until(() => marks().join() === "0,1,0", "that one: " + marks());
    });
});
