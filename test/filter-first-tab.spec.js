/* global describe, it, before, after, assert, Zotero, wvT */

// Campaign of 2026-12-28 (1.4.0-beta.2, Zotero 11): a filter set after a start was gone when the library came back from
// the first PDF opened, 5 starts of 6. The filter had no library tab as its owner until the first tab change, which put
// an empty one in its place (repaired by 03bf436e0). native-library-tabs.spec.js imitates that start; here it is the
// real one, so this file proves it when it is run ALONE; in a whole run an earlier file has changed tabs.
describe("Weavero — a filter set before the first tab change is there on coming back from a PDF", function () {
    this.timeout(90000);
    let wv, win, doc, T, first, book, article, pdf, reader;
    const inWin = (fn) => wv._wvWithFilterWin(win, fn);
    const popup = () => doc.getElementById("wv-filter-popup");
    const shown = () => {
        const iv = win.ZoteroPane.itemsView, rp = iv.rowProvider || iv, ids = new Set();
        for (let i = 0; i < rp.getRowCount(); i++) { const r = rp.getRow(i); if (r && r.ref) ids.add(r.ref.id); }
        return [ids.has(book.id) ? "book" : "", ids.has(article.id) ? "article" : ""].join(" ").trim();
    };
    const settles = async (want, what) => { await wvT.waitFor(() => { try { return shown() === want || null; } catch (e) { return null; } }, 10000, 50); assert.equal(shown(), want, what + "; selected " + JSON.stringify(win.ZoteroPane.getSelectedItems(true)) + ", book " + book.id + ", article " + article.id + ", pdf " + pdf.id + ", types " + JSON.stringify(inWin(() => (wv._activeGroup() || {}).itemType || null))); };

    before(async function () {
        wv = wvT.plugin(); win = Zotero.getMainWindow(); doc = win.document; T = win.Zotero_Tabs; first = T.selectedID;
        // Not selected: Weavero keeps a paper just added in the list for 10 s, then while it is selected (filter-fresh.ts).
        const mk = async (type, title) => { const it = new Zotero.Item(type); it.libraryID = Zotero.Libraries.userLibraryID; it.setField("title", title); await it.saveTx({ skipSelect: true }); return it; };
        book = await mk("book", "wv first tab book");
        article = await mk("journalArticle", "wv first tab article");
        pdf = await wvT.createTestPDFItem("wv-first-tab", { parentItemID: article.id, saveOptions: { skipSelect: true } });
        await win.ZoteroPane.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
        await settles("book article", "fixture: both in the list");
        await wvT.sleep(11000);   // fixed-wait: they are old papers, as a user's: nothing of Weavero's is touched for it
    });
    after(async function () {
        if (reader) wvT.closeReaderTab(reader);
        if (T.selectedID !== first) T.select(first);
        const p = popup(); if (p && p.state !== "closed") p.hidePopup();
        inWin(() => wv._clearAllFilters());
        await wvT.erase(book, article);
    });

    it("the same rows, the chips and the filter", async function () {
        inWin(() => wv._openFilterPanel());
        const row = await wvT.waitFor(() => { const p = popup(), i = p && p.state === "open" && p.querySelector(".wv-itype-overlay button.wv-filter-opt [data-item-type='book']"); return i ? i.parentElement : null; }, 10000, 50);
        assert.isOk(row, "fixture: Book in the panel's list");
        row.click();
        await settles("book", "fixture: the filter is on");
        popup().hidePopup();
        reader = await wvT.openReaderTab(pdf.id);
        assert.isOk(reader, "fixture: the PDF is open");
        assert.isOk(await wvT.waitFor(() => T.selectedID !== first || null, 5000), "fixture: the library is behind it");
        T.select(first);
        assert.isOk(await wvT.waitFor(() => T.selectedID === first || null, 5000), "back in the library");
        await wvT.sleep(1000);   // fixed-wait: what empties it comes with the tab
        assert.deepEqual(inWin(() => wv._activeGroup().itemType), ["book"], "the filter");
        await settles("book", "its rows");
        assert.notStrictEqual(inWin(() => wv._filterBar).style.display, "none", "its chips");
    });
});
