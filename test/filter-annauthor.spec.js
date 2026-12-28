/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils */

// The items filter's Author list names who made the annotations: the members of a group library, and the author written in
// an imported annotation. Its query read `createdByUserID` in `items`; Zotero keeps it in `groupItems`, so the query failed
// and no annotation author was listed, in any library (annauth140). The group is a local one of the runner's throwaway
// profile (a random id, never a real group's); made-up names.
describe("Weavero — the filter's Author list has the annotations' authors", function () {
    this.timeout(90000);
    let wv, win, doc, group, mine, theirs, uid;
    const users = [], A = {};
    const inWin = (fn) => wv._wvWithFilterWin(win, fn);
    const popup = () => doc.getElementById("wv-filter-popup");
    const list = () => { const p = popup(); return p && p.querySelector(".wv-filter-panel-inner .wv-filter-tag-list"); };
    const option = (name) => Array.from(list() ? list().querySelectorAll("button.wv-filter-opt") : []).find((b) => b.textContent.includes(name)) || null;

    async function withPdf(libraryID, title) {
        const it = /** @type {any} */ (new Zotero.Item("journalArticle"));
        it.libraryID = libraryID; it.setField("title", title);
        await it.saveTx();
        const path = PathUtils.join(PathUtils.tempDir, "wv-aa-" + it.id + ".pdf");
        await IOUtils.writeUTF8(path, wvT.minimalPDFBytes());
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: it.id });
        await IOUtils.remove(path, { ignoreAbsent: true });
        return { it, att };
    }
    async function annot(att, n, o) {
        const a = /** @type {any} */ (new Zotero.Item("annotation"));
        a.libraryID = att.libraryID; a.parentID = att.id;
        a.annotationType = "highlight"; a.annotationText = "WV-TEST aa " + n; a.annotationColor = "#ffd400"; a.annotationPageLabel = "1";
        a.annotationSortIndex = "00000|00000" + n + "|00000";
        a.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[10, 10 * n, 60, 10 * n + 8]] });
        if (o.name) a.annotationAuthorName = o.name;
        await a.saveTx();
        if (o.trashed) { a.deleted = true; await a.saveTx(); }   // before its author: Zotero refuses to edit another member's
        if (o.uid) await a.updateCreatedByUser(o.uid, null);
        return a;
    }
    async function openPopup() {
        try { const p = popup(); if (p && p.state === "open") p.hidePopup(); } catch (e) {}
        await wvT.waitFor(() => (!popup() || popup().state !== "open" ? true : null), 5000, 20);
        wv._wvPanelValues = null;
        inWin(() => wv._openFilterPanel());
        const input = await wvT.waitFor(() => { const p = popup(); return p && p.state === "open" ? p.querySelector(".wv-filter-panel-inner .wv-filter-search-input") : null; }, 10000, 30);
        assert.isOk(input, "the filter's search line");
        input.dispatchEvent(new win.FocusEvent("focus"));
    }

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_openFilterPanel", "_wvWithFilterWin", "_collectAnnotationAuthors", "_getAnnotationAuthor", "_emptyFilterGroup"]) wvT.method(m);
        win = /** @type {any} */ (Zotero.getMainWindow()); doc = win.document;
        uid = Zotero.Users.getCurrentUserID();
        if (!uid) { await Zotero.Users.setCurrentUserID(1); uid = 1; }
        if (!Zotero.Users.getName(uid)) await Zotero.Users.setName(uid, "WV Test User");
        for (const [i, name] of ["Wvada Marginalia", "Wvben Underliner", "Wvcem Eraser"].entries()) {
            const id = 880000 + Zotero.Utilities.rand(1, 9000) * 10 + i;
            await Zotero.Users.setName(id, name);
            users.push({ id, name });
        }
        const g = /** @type {any} */ (new Zotero.Group());
        g.id = Zotero.Utilities.rand(100000, 900000);
        g.name = "WV-TEST authors group"; g.description = ""; g.editable = true; g.filesEditable = true;
        g.version = Zotero.Utilities.rand(1000, 10000);
        await g.saveTx();
        group = g;
        theirs = await withPdf(group.libraryID, "WV-TEST aa shared paper");
        A.ada = await annot(theirs.att, 1, { uid: users[0].id });
        A.ben = await annot(theirs.att, 2, { uid: users[1].id });
        A.gone = await annot(theirs.att, 3, { uid: users[2].id, trashed: true });
        mine = await withPdf(Zotero.Libraries.userLibraryID, "WV-TEST aa own paper");
        A.out = await annot(mine.att, 1, { name: "Wvdia Importer" });
    });

    after(async function () {
        try { const p = popup(); if (p) p.hidePopup(); } catch (e) {}
        try { inWin(() => wv._clearAllFilters()); } catch (e) {}
        wv._unifiedSearchMode = "tag";
        wv._wvPanelValues = null;
        try { await win.ZoteroPane.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID); } catch (e) {}
        try { await mine.it.eraseTx(); } catch (e) {}
        try { await group.eraseTx(); } catch (e) {}
    });

    it("a group library's two annotators are listed, as the rows name them; the one whose annotation is in the trash is not", async function () {
        const names = await wv._collectAnnotationAuthors(group.libraryID);
        assert.includeMembers(names, [users[0].name, users[1].name]);
        assert.notInclude(names, users[2].name);
        assert.notInclude(names, "Wvdia Importer", "another library's");
        assert.deepEqual([A.ada, A.ben].map((a) => wv._getAnnotationAuthor(a)), [users[0].name, users[1].name], "the names the filter compares");
    });

    it("in My Library, the author an imported annotation carries is listed", async function () {
        const names = await wv._collectAnnotationAuthors(Zotero.Libraries.userLibraryID);
        assert.include(names, "Wvdia Importer");
        assert.notInclude(names, users[0].name, "another library's");
    });

    it("the funnel's Author search offers both in the group, and a click keeps the paper they annotated", async function () {
        await win.ZoteroPane.collectionsView.selectLibrary(group.libraryID);
        assert.isOk(await wvT.waitFor(() => ((win.ZoteroPane.getSelectedLibraryIDs ? win.ZoteroPane.getSelectedLibraryIDs()[0] : win.ZoteroPane.getSelectedLibraryID()) === group.libraryID ? true : null), 10000, 30), "the group's library");
        wv._unifiedSearchMode = "author";
        inWin(() => { wv._filterState = { groups: [wv._emptyFilterGroup()], activeGroupIndex: 0 }; });
        await openPopup();
        assert.isOk(await wvT.waitFor(() => option(users[1].name), 8000, 30), "the second annotator");
        assert.isOk(option(users[0].name), "the first");
        assert.isNull(option(users[2].name), "not the trashed one's");
        const b = option(users[0].name);
        for (const m of ["mousedown", "mouseup", "click"]) b.dispatchEvent(new win.MouseEvent(m, { bubbles: true, cancelable: true, button: 0, view: win }));
        assert.isOk(await wvT.waitFor(() => { const g = wv._activeGroup(); return g && (g.annotationAuthor || []).includes(users[0].name) ? true : null; }, 5000, 30), "the filter is on");
        const g = wv._activeGroup();
        assert.isTrue(wv._rowPassesFilters(A.ada, g), "Ada's annotation");
        assert.isFalse(!!wv._rowPassesFilters(A.ben, g), "not Ben's");
    });
});
