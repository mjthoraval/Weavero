/* global describe, it, before, after, assert, Zotero, wvT */

// MJT 2026-10-26 (screenshot): "Why 4 Backlinks in the section, but 0 in the
// column?" Zotero caches every row's column values (itemTree `_rowCache`,
// cleared only when the row's own item changes). A row drawn before the
// backlinks index was built cached the column's 0, and the build's repaint
// (`tree.invalidate()`) reused it; the same after any index change -- a link
// added or removed in a note left the target's count as it was. Written
// before the fix.

describe("Weavero — the Backlinks column never keeps a stale cached count", function () {
    this.timeout(60000);
    let wv, win, ZP, iv, P, S, S2, key;
    const lib = () => Zotero.Libraries.userLibraryID;
    const link = (it) => "<p>See zotero://select/library/items/" + it.key + "</p>";
    const cached = () => iv._getRowData(iv.getRowIndexByID(P.id))[key];

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvBlEnsure", "_wvBlChanged"]) wvT.method(m);
        win = Zotero.getMainWindow(); ZP = win.ZoteroPane;
        P = await wvT.createItem("journalArticle", { title: "WVBLC target" });
        S = new Zotero.Item("note");
        S.setNote(link(P));
        await S.saveTx();
        await ZP.collectionsView.selectLibrary(lib());
        iv = ZP.itemsView;
        await iv.waitForLoad();
        const col = /** @type {any} */ (Zotero.ItemTreeManager).getCustomColumns().find((c) => /weaveroBacklinks$/.test(String(c.dataKey)));
        if (!col) this.skip();   // the Backlinks column is off
        key = col.dataKey;
        await wv._wvBlEnsure();
    });

    after(async function () {
        await wvT.erase(S, S2, P);
    });

    it("a row drawn before the index is built shows the count once it is", async function () {
        // A fresh, unbuilt index, as after a startup or a reload.
        wv._wvBlIndex = null;
        wv._wvBlCountCache = null;
        iv.invalidateRowCache([P.id]);
        assert.strictEqual(cached(), 0, "drawn before the build: 0, and Zotero caches it");
        await wv._wvBlEnsure();
        assert.isTrue(await wvT.waitFor(() => cached() === 1, 3000), "the row's cached value is the real count after the build: " + cached());
    });

    it("the build's end draws only the rows whose number changed", async function () {
        const other = iv.getRow(iv.getRowIndexByID(S.id)).id;
        await wvT.waitFor(() => (wv._wvBlChangedT ? null : true), 3000);
        wv._wvBlIndex = null;
        wv._wvBlCountCache = wv._wvLkCountCache = wv._wvExtCountCache = null;   // kept by the index's count of changes, which begins again
        iv.invalidateRowCache(true);
        assert.strictEqual(cached(), 0);
        const kept = iv._getRowData(iv.getRowIndexByID(other));
        const lk = Object.keys(kept).filter((k) => /weavero(Links|ExtLinks)$/.test(k));
        const drawn = [], own = Object.prototype.hasOwnProperty.call(iv.tree, "invalidateRow"), orig = iv.tree.invalidateRow;
        // Anybody may redraw the list meanwhile (Zotero, another part of Weavero): only the index's own redraw counts here.
        const ours = [], others = [];
        const whole = iv.tree.invalidate, ownAll = Object.prototype.hasOwnProperty.call(iv.tree, "invalidate");
        iv.tree.invalidateRow = function (i) { drawn.push(i); return orig.call(this, i); };
        iv.tree.invalidate = function (...a) { const by = String(new Error().stack); (/_wvBl/.test(by) ? ours : others).push(by); return whole.call(this, ...a); };
        try {
            await wv._wvBlEnsure();
            assert.isTrue(await wvT.waitFor(() => cached() === 1, 3000), "the target's row has its count");
            for (const by of ours.concat(others)) globalThis.debug("[wv-test] backlinks: the whole list redrawn by " + by.split("\n").slice(1, 7).join(" < "));
            assert.deepEqual(ours, [], "the list as a whole is not drawn again by the index");
            assert.include(drawn, iv.getRowIndexByID(P.id), "drawn again");
            // The note itself: its Item Links went from 0 to 1 when that column is on, else it kept its row.
            const links = lk.find((k) => /weaveroLinks$/.test(k));
            if (links) assert.deepEqual([kept[links], iv._getRowData(iv.getRowIndexByID(other))[links]], [0, 1], "the note's Item Links, before and after");
            else assert.strictEqual(iv._rowCache[other], kept, "no number of the note changed: its row is kept");
            // Control: a redraw of the whole list by the index, as after a link changed, is seen here.
            wv._wvBlChanged();
            assert.isTrue(await wvT.waitFor(() => (ours.length ? true : null), 3000), "control: the index's own redraw is recognised");
        }
        finally {
            if (own) iv.tree.invalidateRow = orig; else delete iv.tree.invalidateRow;
            if (ownAll) iv.tree.invalidate = whole; else delete iv.tree.invalidate;
        }
    });

    it("a link added in a note updates the target's row", async function () {
        assert.strictEqual(cached(), 1, "one link");
        S2 = new Zotero.Item("note");
        S2.setNote(link(P));
        await S2.saveTx();
        assert.isTrue(await wvT.waitFor(() => cached() === 2, 3000), "the second link counted: " + cached());
    });
});

// Review of 26 Dec 2026, J17: the count was kept until a link changed, and a file put in the bin or given to another
// paper changes none.
describe("Weavero — a paper's Backlinks count follows its files and notes", function () {
    this.timeout(60000);
    let wv, P, P2, A, X, C, S, plain;
    const lib = () => Zotero.Libraries.userLibraryID;
    const fresh = (it) => wv._wvBlTargetsUnder(it).reduce((n, t) => n + wv._wvBlDirect(t).length, 0);
    const counts = () => [wv._wvBlCount(P), wv._wvBlCount(P2)];
    /** Both papers' kept counts are `want`, and so is a count made now. */
    const become = async (want, what) => {
        await wvT.waitFor(() => (String(counts()) === String(want) ? true : null), 5000);
        assert.deepEqual([fresh(P), fresh(P2)], want, what + ": counted now");
        assert.deepEqual(counts(), want, what + ": the count kept");
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvBlEnsure", "_wvBlCount", "_wvBlDirect", "_wvBlTargetsUnder"]) wvT.method(m);
        P = await wvT.createItem("journalArticle", { title: "WVBLM first" });
        P2 = await wvT.createItem("journalArticle", { title: "WVBLM second" });
        A = await wvT.createTestPDFItem("wvblm-a", { parentItemID: P.id });
        plain = await wvT.createTestPDFItem("wvblm-plain", { parentItemID: P.id });
        X = /** @type {any} */ (new Zotero.Item("annotation"));
        X.libraryID = lib(); X.parentID = A.id; X.annotationType = "highlight"; X.annotationText = "WVBLM text"; X.annotationColor = "#ffd400";
        X.annotationSortIndex = "00000|000001|00000"; X.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[10, 30, 60, 40]] });
        await X.saveTx();
        C = new Zotero.Item("note"); C.libraryID = lib(); C.parentID = P.id; C.setNote("<p>WVBLM child</p>"); await C.saveTx();
        S = new Zotero.Item("note"); S.libraryID = lib();
        S.setNote("<p>zotero://open-pdf/library/items/" + A.key + "?annotation=" + X.key + " and zotero://select/library/items/" + C.key + "</p>");
        await S.saveTx();
        await wv._wvBlEnsure();
    });
    after(async function () { await wvT.erase(S, P, P2); });
    // Each case starts from the same places, whatever the one before left.
    beforeEach(async function () {
        for (const [it, parent] of /** @type {any[]} */ ([[A, P], [X, null], [C, P], [plain, P]])) {
            if (!it.deleted && (!parent || it.parentID === parent.id)) continue;
            it.deleted = false;
            if (parent) it.parentID = parent.id;
            await it.saveTx();
        }
    });

    it("a file with a linked highlight in the bin, put back, given to another paper", async function () {
        await become([2, 0], "at first");
        A.deleted = true; await A.saveTx();
        await become([1, 0], "the file in the bin");
        A.deleted = false; await A.saveTx();
        await become([2, 0], "put back");
        await Zotero.Items.trashTx([A.id]);
        await become([1, 0], "in the bin from the list");
        A.deleted = false; await A.saveTx();
        await become([2, 0], "put back again");
        A.parentID = P2.id; await A.saveTx();
        await become([1, 1], "given to the second paper");
        A.parentID = P.id; await A.saveTx();
        await become([2, 0], "given back");
    });

    it("the highlight alone in the bin, and a linked note given to another paper", async function () {
        await become([2, 0], "at first");
        X.deleted = true; await X.saveTx();
        await become([1, 0], "the highlight in the bin");
        X.deleted = false; await X.saveTx();
        await become([2, 0], "put back");
        C.parentID = P2.id; await C.saveTx();
        await become([1, 1], "the note given to the second paper");
        C.parentID = P.id; await C.saveTx();
        await become([2, 0], "given back");
    });

    it("what no link knows, and a save that moves nothing, leave the counts as they are", async function () {
        await become([2, 0], "at first");
        A.setField("title", "WVBLM title 1"); await A.saveTx();
        const seq = wv._wvBl().seq;
        A.setField("title", "WVBLM title 2"); await A.saveTx();
        plain.deleted = true; await plain.saveTx();
        plain.deleted = false; await plain.saveTx();
        P2.setField("title", "WVBLM second, again"); await P2.saveTx();
        assert.strictEqual(wv._wvBl().seq, seq);
    });
});
