/* global describe, it, before, afterEach, after, assert, Zotero, wvT */

// The Saved Search filter and the ∩ mode judge the list with what a saved
// search FINDS NOW, in every window (review of 2026-12-23, rev-filters 1-4;
// all four were in 1.3.10 too):
//  1. the results were two plugin-wide sets, so a pick, a Clear all or a
//     library switch in one window changed or emptied another window's list at
//     its next apply;
//  2. a search that finds attachments, notes or annotations gives their ids
//     only; the rows were judged by their regular item's id, so the list was
//     empty (and an exclusion excluded nothing);
//  3. the results were never read again after an edit;
//  4. in the ∩ mode the new result did arrive, but the re-apply took the row
//     verdicts from the cache of before it.

describe("Weavero — a saved search as a filter", function () {
    this.timeout(120000);
    let wv, A, B, both, tagged, plain, holder, note, pdf, ann, coll;
    const searches = [];
    const LIB = () => Zotero.Libraries.userLibraryID;
    const rpOf = (w) => { const iv = w.ZoteroPane.itemsView; return iv.rowProvider || iv; };
    /** The fixtures the window SHOWS, by name, through the filter's row translation. */
    const names = () => new Map([[both.id, "both"], [tagged.id, "tagged"], [plain.id, "plain"], [holder.id, "holder"]]);
    const shown = (w) => {
        const rp = rpOf(w), n = names(), out = [];
        for (let i = 0; i < rp.getRowCount(); i++) { const r = rp.getRow(i); if (r && r.ref && n.has(r.ref.id)) out.push(n.get(r.ref.id)); }
        return out.sort().join(" ");
    };
    const settles = async (w, want, what) => {
        await wvT.waitFor(() => shown(w) === want, 8000, 50);
        assert.equal(shown(w), want, what);
    };
    async function bound(w, fn) {
        const prev = wv._wvFilterWinOverride;
        wv._wvFilterWinOverride = w;
        try { return await fn(); }
        finally { wv._wvFilterWinOverride = prev || null; }
    }
    const quietIn = (w) => wv._wvWithFilterWin(w, () => !wv._filterApplying && !(wv._suppressTreeObserverUntil > Date.now()));
    const quiet = () => wvT.waitFor(() => Zotero.getMainWindows().every((w) => w.closed || quietIn(w)), 5000, 50);
    async function applyIn(w, over) {
        await quiet();
        const row = w.ZoteroPane.collectionsView.selectedTreeRow;
        assert.equal(row && row.id, "L" + LIB(), "fixture: the window shows the library");
        if (wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear();
        // As a click in the panel does: the state, the search, the apply.
        await bound(w, async () => {
            wv._filterState = Object.assign({ groups: [wv._emptyFilterGroup()], activeGroupIndex: 0 }, over);
            await wv._refreshSavedSearchResults();
            wv._applyItemsListFilter({ cascade: true });
        });
    }
    async function mkSearch(name, ...conds) {
        const s = /** @type {any} */ (new Zotero.Search());
        s.name = "wvss " + name; s.libraryID = LIB();
        for (const c of conds) s.addCondition(...c);
        await s.saveTx({ skipSelect: true }); // else Zotero shows the new search's own list, not the library's
        searches.push(s);
        return s;
    }
    const setTag = async (item, on) => {
        if (on) item.addTag("wvss-read"); else item.removeTag("wvss-read");
        await item.saveTx({ skipSelect: true });
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_refreshSavedSearchResults", "_applyItemsListFilter", "_emptyFilterGroup", "_wvCollSetGroupsFor", "_clearAllFilters"]) wvT.method(m);
        A = Zotero.getMainWindows()[0];
        both = await wvT.createItem("book", { title: "wvss both" });
        tagged = await wvT.createItem("book", { title: "wvss tagged" });
        plain = await wvT.createItem("book", { title: "wvss plain" });
        holder = await wvT.createItem("book", { title: "wvss holder" });
        await setTag(both, true); await setTag(tagged, true);
        note = new Zotero.Item("note");
        note.libraryID = LIB(); note.parentID = holder.id; note.setNote("<p>wvssneedle</p>");
        await note.saveTx({ skipSelect: true });
        pdf = await wvT.createTestPDFItem("wvss-pdf", { parentItemID: holder.id });
        pdf.setField("title", "wvss-pdf");
        await pdf.saveTx({ skipSelect: true });
        ann = /** @type {any} */ (new Zotero.Item("annotation"));
        ann.libraryID = pdf.libraryID; ann.parentID = pdf.id;
        ann.annotationType = "highlight"; ann.annotationText = "wvssmarked"; ann.annotationColor = "#ffd400";
        ann.annotationPageLabel = "1"; ann.annotationSortIndex = "00000|000001|00000";
        ann.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[10, 10, 60, 20]] });
        await ann.saveTx({ skipSelect: true });
        coll = new Zotero.Collection({ name: "wvss collection" });
        await coll.saveTx({ skipSelect: true });
        await Zotero.DB.executeTransaction(async () => { await coll.addItems([both.id, plain.id]); });
        await A.ZoteroPane.collectionsView.selectLibrary(LIB());
        await wvT.waitFor(() => [both, tagged, plain, holder].every((i) => rpOf(A)._rowMap && rpOf(A)._rowMap[i.id] !== undefined), 15000);
    });

    afterEach(async function () {
        for (const w of [B, A]) if (w && !w.closed) await applyIn(w, {});
        for (const i of [both, tagged]) if (!i.hasTag("wvss-read")) await setTag(i, true);
        if (plain.hasTag("wvss-read")) await setTag(plain, false);
        await wvT.sleep(400); // fixed-wait: the filter's data-change ladder starts 350 ms after the last edit
    });

    after(async function () {
        try { if (B && !B.closed) { B._wvSavedParkClose = true; B.close(); } } catch (e) {}
        await wvT.waitFor(() => Zotero.getMainWindows().length === 1, 8000);
        for (const s of searches) { try { await s.eraseTx(); } catch (e) {} }
        try { await coll.eraseTx(); } catch (e) {}
        await wvT.erase(ann, pdf, note, holder, plain, tagged, both);
    });

    it("finds an item by its note, file or annotation, and excludes it by them", async function () {
        const kinds = {
            note: [await mkSearch("note", ["note", "contains", "wvssneedle"]), note],
            file: [await mkSearch("file", ["title", "contains", "wvss-pdf"], ["itemType", "is", "attachment"]), pdf],
            annotation: [await mkSearch("annotation", ["annotationText", "contains", "wvssmarked"]), ann],
        };
        const wrong = [];
        for (const [kind, [s, child]] of Object.entries(kinds)) {
            assert.deepEqual(await s.search(), [child.id], kind + ": Zotero's search gives the child item alone");
            await applyIn(A, { savedSearches: [s.id] });
            await wvT.waitFor(() => shown(A) === "holder", 3000, 50);
            if (shown(A) !== "holder") wrong.push(kind + " picked: " + shown(A));
            await applyIn(A, { savedSearchesExclude: [s.id] });
            await wvT.waitFor(() => shown(A) === "both plain tagged", 3000, 50);
            if (shown(A) !== "both plain tagged") wrong.push(kind + " excluded: " + shown(A));
        }
        assert.deepEqual(wrong, []);
    });

    it("follows an edit: an item that stops matching goes, one that starts matching comes", async function () {
        const s = await mkSearch("tag", ["tag", "is", "wvss-read"]);
        await applyIn(A, { savedSearches: [s.id] });
        await settles(A, "both tagged", "the search's items");
        await setTag(tagged, false);
        await setTag(plain, true);
        await settles(A, "both plain", "after the edit");
    });

    it("follows an edit of the search's own conditions", async function () {
        const s = await mkSearch("conditions", ["tag", "is", "wvss-read"]);
        await applyIn(A, { savedSearches: [s.id] });
        await settles(A, "both tagged", "the search's items");
        s.updateCondition(Object.keys(s.getConditions())[0], "title", "is", "wvss plain");
        await s.saveTx();
        await settles(A, "plain", "after the edit");
    });

    it("∩ mode: the list is corrected when the search's first result arrives", async function () {
        const s = await mkSearch("slow", ["tag", "is", "wvss-read"]);
        const saveFor = wv._wvCollSetGroupsFor, search = s.search;
        /** @type {(v?: any) => void} */ let open = () => {};
        const gate = new Promise((r) => { open = r; });
        wv._wvCollSetGroupsFor = (w) => (w === A ? new Map([[LIB(), [coll.id, "S" + s.id]]]) : new Map());
        s.search = async function () { await gate; return search.call(s); };
        try {
            await applyIn(A, { collSetMode: "all" });
            assert.equal(shown(A), "both holder plain tagged", "nothing is hidden while the search runs");
            open();
            await settles(A, "both", "in the collection and in the search");
        }
        finally { open(); delete s.search; wv._wvCollSetGroupsFor = saveFor; }
    });

    it("∩ mode: follows an edit", async function () {
        const s = await mkSearch("inter", ["tag", "is", "wvss-read"]);
        const saveFor = wv._wvCollSetGroupsFor;
        wv._wvCollSetGroupsFor = (w) => (w === A ? new Map([[LIB(), [coll.id, "S" + s.id]]]) : new Map());
        try {
            await applyIn(A, { collSetMode: "all" });
            await settles(A, "both", "in the collection and in the search");
            await setTag(both, false);
            await setTag(plain, true);
            await settles(A, "plain", "after the edit");
        }
        finally { wv._wvCollSetGroupsFor = saveFor; }
    });

    it("another window's pick, Clear all or library switch leaves this window's list alone", async function () {
        B = await wvT.openMainWindow();
        await wvT.waitFor(() => !!(B.ZoteroPane.itemsView && B.ZoteroPane.collectionsView && B._wvFilterTreeObserver), 20000);
        await B.ZoteroPane.collectionsView.selectLibrary(LIB());
        await wvT.waitFor(() => !!rpOf(B)._rowMap && rpOf(B)._rowMap[holder.id] !== undefined, 15000);
        const s = await mkSearch("window A", ["tag", "is", "wvss-read"]);
        const t = await mkSearch("window B", ["title", "is", "wvss plain"]);
        const wrong = [];
        // Any change of a listed item re-applies the filter in each window.
        const touch = async (what) => {
            tagged.setField("abstractNote", what);
            await tagged.saveTx({ skipSelect: true });
            await wvT.sleep(1200); // fixed-wait: a wrong list only shows once the re-apply (350 ms after the edit) has run
            if (shown(A) !== "both tagged") wrong.push(what + ": " + (shown(A) || "(empty)"));
        };
        await applyIn(A, { savedSearches: [s.id] });
        await settles(A, "both tagged", "window A's search");
        await applyIn(B, { savedSearches: [t.id] });
        await settles(B, "plain", "window B's search");
        await touch("a pick in B");
        await quiet();
        await bound(B, () => wv._clearAllFilters());
        await touch("Clear all in B");
        await quiet();
        B._wvLastLibraryID = -1; // the next apply in B takes it for a switch of library
        await bound(B, () => wv._applyItemsListFilter({ cascade: true }));
        await touch("a library switch in B");
        assert.deepEqual(wrong, []);
    });

    it("a switch of library drops the excluded collections and searches, as it drops the picked ones", async function () {
        const s = await mkSearch("switch", ["tag", "is", "wvss-read"]);
        const lists = () => bound(A, () => { const f = wv._filterState; return [f.collections, f.savedSearches, f.collectionsExclude, f.savedSearchesExclude].map((l) => (l || []).length).join(" "); });
        await applyIn(A, { collections: [coll.id], savedSearches: [s.id], collectionsExclude: [coll.id], savedSearchesExclude: [s.id] });
        assert.equal(await lists(), "1 1 1 1", "fixture: the four lists are set");
        await quiet();
        A._wvLastLibraryID = -1; // the next apply takes it for a switch of library
        await bound(A, () => wv._applyItemsListFilter({ cascade: true }));
        assert.equal(await lists(), "0 0 0 0", "ids of the library left name nothing in the one shown");
    });
});
