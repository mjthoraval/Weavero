/* global describe, it, before, beforeEach, after, assert, Zotero, wvT */

// The count columns in the Trash, where deleted collections and saved searches are rows beside the items
// (G-20261228-43). Collections, searches and items are numbered apart, so a collection and an item can have the same
// number, and the counts were kept by that number alone: whichever was asked first gave its count to the other.
describe("Weavero — a deleted collection's or search's row and the count of the item of the same number (G-20261228-43)", function () {
    this.timeout(60000);
    const Z = /** @type {any} */ (Zotero);
    let wv, P, Q, S, counts;

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvBlEnsure", "_wvBlCount", "_wvLkCount", "_wvExtCount"]) wvT.method(m);
        Q = await wvT.createItem("book", { title: "WVCCR related" });
        P = await wvT.createItem("journalArticle", { title: "WVCCR paper" });
        P.addTag("wvccr"); P.addRelatedItem(Q); await P.saveTx();
        const note = async (html, parentID) => {
            const n = /** @type {any} */ (new Zotero.Item("note"));
            n.libraryID = P.libraryID;
            if (parentID) n.parentID = parentID;
            n.setNote(html);
            await n.saveTx();
            return n;
        };
        S = await note('<p>WVCCR to <a href="zotero://select/library/items/' + P.key + '">the paper</a></p>');
        await note('<p>WVCCR to <a href="zotero://select/library/items/' + Q.key + '">the book</a> and <a href="https://example.com/wvccr">a page</a></p>', P.id);
        const col = (suffix) => {
            const c = Z.ItemTreeManager.getCustomColumns().find((x) => String(x.dataKey).endsWith(suffix));
            assert.isOk(c, "fixture: the column " + suffix);
            return (row) => Number(c.dataProvider(row));
        };
        const tags = col("weaveroTags"), related = col("weaveroRelated");
        counts = (row) => ({ tags: tags(row), related: related(row), backlinks: wv._wvBlCount(row), links: wv._wvLkCount(row), external: wv._wvExtCount(row) });
        await wv._wvBlEnsure();
        await wvT.waitFor(() => (wv._wvBlCount(P) && wv._wvLkCount(P) && wv._wvExtCount(P) ? true : null), 10000, 50);
    });
    beforeEach(function () {
        wv._wvCountMemo.tags.clear(); wv._wvCountMemo.rel.clear();
        for (const k of ["_wvBlCountCache", "_wvLkCountCache", "_wvExtCountCache"]) if (wv[k]) wv[k].clear();
    });
    after(async function () { await wvT.erase(S, P, Q); });

    const ONE = { tags: 1, related: 1, backlinks: 1, links: 1, external: 1 }, NONE = { tags: 0, related: 0, backlinks: 0, links: 0, external: 0 };
    for (const kind of ["Collection", "Search"]) {
        /** A row of that kind with the item's own number; never saved. */
        const row = () => { const r = new Z[kind](); r._id = P.id; assert.strictEqual(r.id, P.id, "fixture: the same number"); return r; };

        it(kind + " asked first: the item keeps its own counts", function () {
            assert.deepEqual(counts(row()), NONE, "the row that is no item");
            assert.deepEqual(counts(P), ONE, "the item");
        });

        it(kind + " asked after the item: it shows none", function () {
            assert.deepEqual(counts(P), ONE, "the item");
            assert.deepEqual(counts(row()), NONE, "the row that is no item");
        });
    }

    it("a feed's item is an item: counted as before", function () {
        const f = new Z.FeedItem();
        assert.isTrue(f instanceof Z.Item, "Zotero's own class");
        assert.isTrue(P instanceof Z.Item);
    });
});
