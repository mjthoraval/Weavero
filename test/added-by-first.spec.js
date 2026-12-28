/* global describe, it, before, after, afterEach, assert, Zotero, IOUtils, PathUtils, wvT */

// The badge with the name of who added an annotation is on the row as soon as the row is drawn. Weavero puts it there by a
// wrap of the row's class, and each main window has a class of its own, found at its first annotation row. Until 2026-12-26
// only the filter's watch looked for that row: never with the filter off, not while a collection was being changed, and not
// when the list had as many rows as the last one looked through. A group opened first showed its annotations without names.
// Each case opens a window, so that the class is a new one. The group is a local one of the runner's throwaway profile.

describe("Weavero — who added an annotation: the badge is there from the first row drawn", function () {
    this.timeout(120000);
    /** @type {any} */ let A;
    /** @type {any} */ let group;
    /** @type {any} */ let P;
    /** @type {any} */ let plain;
    /** @type {any[]} */ const notes = [];
    /** @type {any[]} */ const books = [];
    const WHO = "Wvada Marginalia", FILTER = "weavero.enableItemsTreeFilter";
    /** @type {any} */ let was;

    const rowsOf = (/** @type {any} */ w) => notes.map((n) => {
        const iv = w.ZoteroPane.itemsView, i = iv.getRowIndexByID(n.id);
        return i === false || i === undefined ? null : w.document.getElementById(iv.id + "-row-" + i);
    });
    const names = (/** @type {any} */ w) => rowsOf(w).map((r) => (r ? [...r.querySelectorAll(".wv-annotation-added-by")].map((b) => b.textContent).join("|") : null));
    /** The group opened in window `w`, down to its annotations: their names. */
    const openGroup = async (/** @type {any} */ w) => {
        await w.ZoteroPane.collectionsView.selectLibrary(group.libraryID);
        await w.ZoteroPane.selectItem(notes[0].id);
        assert.isOk(await wvT.waitFor(() => (rowsOf(w).every((r) => r && r.querySelector(".cell")) ? true : null), 15000, 50), "the annotations are drawn");
        await wvT.waitFor(() => (names(w).every((x) => x === WHO) ? true : null), 3000, 50);
        return names(w);
    };

    before(async () => {
        if (!wvT.plugin()) wvT.absent("plugin");
        A = Zotero.getMainWindows()[0];
        was = Zotero.Prefs.get(FILTER);
        if (!Zotero.Users.getCurrentUserID()) await Zotero.Users.setCurrentUserID(1);
        group = /** @type {any} */ (new Zotero.Group());
        group.id = Zotero.Utilities.rand(100000, 900000);
        group.name = "WV-TEST first badge " + Zotero.Utilities.randomString(4);
        group.description = "";
        group.editable = true;
        group.filesEditable = true;
        group.version = Zotero.Utilities.rand(1000, 10000);
        await group.saveTx();
        P = /** @type {any} */ (new Zotero.Item("journalArticle"));
        P.libraryID = group.libraryID;
        P.setField("title", "WV-TEST-FIRSTBADGE paper");
        await P.saveTx({ skipSelect: true });
        const path = PathUtils.join(PathUtils.tempDir, "wv-firstbadge-" + P.id + ".pdf");
        await IOUtils.writeUTF8(path, wvT.minimalPDFBytes());
        const att = /** @type {any} */ (await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: P.id }));
        await IOUtils.remove(path, { ignoreAbsent: true });
        const by = 880000 + Zotero.Utilities.rand(1, 40000);
        await Zotero.Users.setName(by, WHO);
        for (let i = 0; i < 2; i++) {
            const a = /** @type {any} */ (new Zotero.Item("annotation"));
            a.libraryID = group.libraryID;
            a.parentID = att.id;
            a.annotationType = "highlight";
            a.annotationText = "WV-TEST-FIRSTBADGE text " + i;
            a.annotationComment = i ? "" : "a comment";
            a.annotationColor = "#ffd400";
            a.annotationSortIndex = "00000|00040" + i + "|00000";
            a.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[100, 390 - 20 * i, 400, 402 - 20 * i]] });
            await a.saveTx({ skipSelect: true });
            await a.updateCreatedByUser(by, null);
            notes.push(a);
        }
        // As many books as the group's list has rows once open: the paper, its file, two annotations.
        plain = new Zotero.Collection({ name: "WV-TEST-FIRSTBADGE books" });
        await plain.saveTx({ skipSelect: true });
        for (let i = 0; i < 4; i++) books.push(await wvT.createItem("book", { title: "WV-TEST-FIRSTBADGE book " + i }));
        await Zotero.DB.executeTransaction(async () => { for (const b of books) await plain.addItem(b.id); });
        await A.ZoteroPane.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
        Zotero.Prefs.set("lastViewedFolder", "L" + Zotero.Libraries.userLibraryID);
    });

    afterEach(async () => {
        await wvT.closeMainWindowsBut([A]);
        if (Zotero.Prefs.get(FILTER) !== was) Zotero.Prefs.set(FILTER, was);
    });

    after(async () => {
        await A.ZoteroPane.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
        await wvT.erase(...books);
        await plain.eraseTx();
        await group.eraseTx();
    });

    it("a group opened first in a new window, nothing filtered", async () => {
        const w = await wvT.openMainWindow();
        assert.isOk(w, "a new window");
        assert.deepEqual(await openGroup(w), [WHO, WHO]);
    });

    it("the same after a list with as many rows and no annotation", async () => {
        const w = await wvT.openMainWindow();
        await w.ZoteroPane.collectionsView.selectCollection(plain.id);
        assert.isOk(await wvT.waitFor(() => (w.ZoteroPane.itemsView.rowCount === books.length && w.ZoteroPane.itemsView.getRowIndexByID(books[0].id) !== false ? true : null), 15000, 50), "the books are listed");
        await wvT.sleep(600);   // fixed-wait: the watch of the list looks through it once it is still.
        assert.deepEqual(await openGroup(w), [WHO, WHO]);
        assert.strictEqual(w.ZoteroPane.itemsView.rowCount, books.length, "fixture: as many rows");
    });

    it("the same with the items list's filter switched off", async () => {
        Zotero.Prefs.set(FILTER, false);
        const w = await wvT.openMainWindow();
        assert.deepEqual(await openGroup(w), [WHO, WHO]);
    });
});
