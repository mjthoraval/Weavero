/* global describe, it, before, after, afterEach, assert, Zotero, wvT */

// Zotero 11 reads the search box as a query: a condition whose value is not typed yet ("crispr tag:") is left out of the text,
// a whole one is an advanced search, an open quote starts no search. A filter on files or annotations changed at that moment sent the
// box's raw text to the list again as plain words, and the papers found were gone until the next key (scan of 31 Dec 2026, A2).
describe("Weavero — a filter changed while a search condition is half typed", function () {
    this.timeout(120000);
    const WORD = "wvhalftyped", TAG = "wvhalftag";
    let wv, win, zp, papers = [], modeBack;
    const rp = () => zp.itemsView.rowProvider || zp.itemsView;
    const box = () => /** @type {any} */ (wvT.lib().wvViewEl(win.document, "zotero-tb-search"));
    const row = () => (rp().collectionTreeRows || [])[0] || zp.getCollectionTreeRow();
    /** The papers of the fixture that the list shows. */
    const shown = () => {
        const ids = new Set();
        for (let i = 0; i < rp().getRowCount(); i++) { const r = rp().getRow(i); if (r && r.ref) ids.add(r.ref.id); }
        return papers.filter((p) => ids.has(p.id)).map((p) => p.getField("title"));
    };
    const rest = async () => {
        await wvT.waitFor(() => !(win._wvFilterApplying || wv._filterApplying), 5000, 50);
        await wvT.sleep(900);   // fixed-wait: the search's own re-applies (80 and 300 ms windows) are over
    };
    /** Typed in the box, then Zotero's own search of it. */
    const type = async (text) => { box().value = text; await zp.search(); await rest(); };
    /** The filter changed as from its popup. */
    const filter = async (patch) => {
        wv._wvWithFilterWin(win, () => {
            Object.assign(wv._activeGroup(), patch);
            wv._applyItemsListFilter({ cascade: true, deliberate: true });
        });
        await rest();
    };
    const PDF = { attachmentFileType: ["attachmentPDF"] };
    const said = () => " (the row's own text: " + JSON.stringify(row() && row().searchText) + ")";

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        win = wvT.win(); zp = win.ZoteroPane;
        modeBack = Zotero.Prefs.get("search.quicksearch-mode");
        Zotero.Prefs.set("search.quicksearch-mode", "fields");
        for (const n of ["one", "two"]) {
            const p = await wvT.createItem("journalArticle", { title: WORD + " " + n });
            p.addTag(TAG);
            await p.saveTx();
            await wvT.createTestPDFItem("wv-half-" + n, { parentItemID: p.id });
            papers.push(p);
        }
        await zp.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
        await rest();
        if (wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear();
    });
    afterEach(async function () {
        wv._wvWithFilterWin(win, () => wv._clearAllFilters());
        await type("");
        if (wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear();
    });
    after(async function () {
        Zotero.Prefs.set("search.quicksearch-mode", modeBack);
        await wvT.erase(...papers);
    });
    const BOTH = [WORD + " one", WORD + " two"];
    const query = !!(/** @type {any} */ (Zotero).SearchQuery);

    it("plain words: the filter on, then changed, and both papers stay", async () => {
        await type(WORD);
        assert.deepEqual(shown(), BOTH, "fixture: found");
        await filter(PDF);
        assert.deepEqual(shown(), BOTH, "fixture: each has a PDF");
        await filter({ itemType: ["journalArticle"] });
        assert.deepEqual(shown(), BOTH);
    });

    it("a condition without its value yet: both papers stay", async () => {
        // Zotero 10 has no typed conditions: the word alone there.
        await type(query ? WORD + " tag:" : WORD);
        assert.deepEqual(shown(), BOTH, "fixture: Zotero leaves the unfinished condition out");
        await filter(PDF);
        assert.deepEqual(shown(), BOTH, "the filter put on" + said());
        await filter({ itemType: ["journalArticle"] });
        assert.deepEqual(shown(), BOTH, "the filter changed" + said());
    });

    it("a quote not closed yet: both papers stay", async () => {
        await type(WORD);
        await type(WORD + " \"no such wo");
        assert.deepEqual(shown(), BOTH, "fixture: Zotero waits for the quote to be closed");
        await filter(PDF);
        assert.deepEqual(shown(), BOTH, "the filter put on" + said());
    });

    it("a whole condition: both papers stay, and no plain search of its words is left behind", async () => {
        await type(query ? "tag:" + TAG : TAG);
        assert.deepEqual(shown(), BOTH, "fixture: found by the tag");
        const before = row().searchText;
        await filter(PDF);
        assert.deepEqual(shown(), BOTH, "the filter put on" + said());
        assert.equal(row().searchText, before, "the list's plain search is Zotero's");
    });
});
