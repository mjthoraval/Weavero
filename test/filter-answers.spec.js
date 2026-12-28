/* global describe, it, before, beforeEach, after, assert, Zotero, wvT */

// What the items list shows for one filter at a time, over invented items in My Library (review of dev.349, 2026-12-26).
describe("Weavero — what one filter shows in the items list", function () {
    this.timeout(60000);
    let wv, A, prevRec, C, Sub;
    const F = {}, L = () => Zotero.Libraries.userLibraryID;
    const rp = () => A.ZoteroPane.itemsView.rowProvider || A.ZoteroPane.itemsView;
    const which = () => {
        const p = rp(), n = p.getRowCount ? p.getRowCount() : p.rowCount, s = [];
        for (let i = 0; i < n; i++) { const r = p.getRow(i); if (r && r.ref) s.push(r.ref.id); }
        return Object.keys(F).filter((k) => s.includes(F[k].id)).join(" ");
    };
    const shows = async (want, what) => {
        await wvT.waitFor(() => which() === want || null, 8000, 50);
        await wvT.sleep(500);   // fixed-wait: a late re-apply (300 ms windows) would change it now
        assert.strictEqual(which(), want, what);
    };
    const set = (group, state) => wv._wvWithFilterWin(A, () => {
        wv._filterState = Object.assign({ groups: [Object.assign(wv._emptyFilterGroup(), group)], activeGroupIndex: 0 }, state || {});
        wv._renderFilterBar();
        wv._applyItemsListFilter({ cascade: true });
    });

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        A = wvT.win();
        prevRec = Zotero.Prefs.get("recursiveCollections");
        Zotero.Prefs.set("recursiveCollections", false);
        const coll = async (name, parentID) => { const c = /** @type {any} */ (new Zotero.Collection()); c.libraryID = L(); c.name = name; if (parentID) c.parentID = parentID; await c.saveTx(); return c; };
        const note = async (parentID) => { const n = /** @type {any} */ (new Zotero.Item("note")); n.libraryID = L(); if (parentID) n.parentID = parentID; n.setNote("<p>wv answers</p>"); await n.saveTx(); return n; };
        C = await coll("wv answers"); Sub = await coll("wv answers sub", C.id);
        F.bare = await wvT.createItem("book", { title: "wv answers bare" });
        F.noted = await wvT.createItem("book", { title: "wv answers noted" });
        await note(F.noted.id);
        F.filed = await wvT.createItem("book", { title: "wv answers filed" });
        F.pdf = await wvT.createTestPDFItem("wv-answers-in");
        F.note = await note();
        F.pdfOut = await wvT.createTestPDFItem("wv-answers-out");
        for (const it of [F.bare, F.pdf, F.note]) { it.addToCollection(C.id); await it.saveTx(); }
        F.filed.addToCollection(Sub.id); await F.filed.saveTx();
        await A.ZoteroPane.collectionsView.selectLibrary(L());
        await wvT.waitFor(() => (rp().collectionTreeRows || []).every((r) => r.id === "L" + L()) || null, 10000, 50);
    });
    beforeEach(async function () {
        if (wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear();
        set({});
        await shows("bare noted filed pdf note pdfOut", "no filter");
    });
    after(async function () {
        Zotero.Prefs.set("recursiveCollections", !!prevRec);
        try { wv._wvWithFilterWin(A, () => wv._clearAllFilters()); } catch (e) { /* ignored: nothing set */ }
        await wvT.erase(...Object.values(F));
        if (C) await C.eraseTx();
    });

    it("Item Notes excluded: the papers without a file stay, with a note or not", async function () {
        set({ itemNote: false });
        await shows("bare noted filed pdf note pdfOut", "only the item notes go");
        set({ itemNote: true });
        await shows("noted", "included: the paper that has one");
    });

    it("Collection: a PDF and a note of its own are found", async function () {
        set({}, { collections: [C.id] });
        await shows("bare pdf note", "in the collection");
    });

    it("Collection excluded: a PDF and a note of its own are dropped", async function () {
        set({}, { collectionsExclude: [C.id] });
        await shows("noted filed pdfOut", "the collection excluded");
    });

    it("Has Attachment File follows the paper's only PDF to the trash and back", async function () {
        const pdf = await wvT.createTestPDFItem("wv-answers-child", { parentItemID: F.filed.id });
        try {
            if (wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear();
            set({ hasAttachment: true });
            await shows("filed", "the paper with a PDF");
            await Zotero.Items.trashTx([pdf.id]);
            await shows("", "its PDF in the trash");
            pdf.deleted = false; await pdf.saveTx();
            await shows("filed", "its PDF back");
        }
        finally { await wvT.erase(pdf); }
    });

    it("Collection follows Show Items from Subcollections", async function () {
        const t0 = Date.now();
        set({}, { collections: [C.id] });
        // The whole answer is waited for: "bare" is in the unfiltered list too.
        // A filter set within about 300 ms of an earlier re-apply is held back: 0.34 s measured at most (2026-12-27).
        await wvT.waitFor(() => which() === "bare pdf note" || null, 8000, 20);
        const late = Date.now() - t0;
        await shows("bare pdf note", "without the sub-collection's paper, setting off");
        assert.isBelow(late, 1000, "ms until the filtered list came");
        Zotero.Prefs.set("recursiveCollections", true);
        try {
            await shows("bare filed pdf note", "setting on");
        }
        finally { Zotero.Prefs.set("recursiveCollections", false); }
        await shows("bare pdf note", "setting off again");
    });
});
