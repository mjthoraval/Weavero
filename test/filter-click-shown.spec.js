/* global describe, it, before, after, assert, Zotero, wvT */

// With a filter on, a click selects the paper its row shows, also while a search is looked up and just after it: the row's
// number stood for another paper then, and Delete took that one (1.3.16, 2026-12-31; src/lib/filter-shown.ts).
describe("Weavero — with a filter on, a click selects the paper its row shows", function () {
    this.timeout(180000);
    const N = 24, WORD = "wvquartz";
    let wv, win, zp, iv, rp, coll, unpinSort = null;
    const papers = [];
    // Even: books, which the filter shows. The search finds two of every four: 0 and 1, 4 and 5, 8 and 9...
    const title = (i) => "Wv click " + String(i).padStart(2, "0") + (i % 4 < 2 ? " " + WORD : "");
    const picked = () => zp.getSelectedItems().map((x) => papers.findIndex((p) => p.id === x.id)).sort((x, y) => x - y).join(" + ") || "nothing";
    const rowAt = (n) => iv.domEl.querySelector('.row[id$="-row-' + n + '"]');
    /** The number of the paper that row `n` shows on the screen, -1 for none. */
    const shows = (n) => { const m = /Wv click (\d+)/.exec((rowAt(n) || { textContent: "" }).textContent); return m ? Number(m[1]) : -1; };
    const off = () => !rp._wvOrigGetRow;   // the filter's numbers
    const rest = async () => {
        await wvT.waitFor(() => (!wv._filterApplying && !(wv._suppressTreeObserverUntil > Date.now())) || null, 8000, 50);
        await wvT.sleep(1200);   // fixed-wait: the search's and the list's own re-applies are over
    };
    const press = (n, what = ["mousedown", "mouseup", "click"], how = {}) => {
        const row = rowAt(n);
        assert.isOk(row, "fixture: row " + n + " is on the screen");
        const b = row.getBoundingClientRect();
        for (const w of what) row.dispatchEvent(new win.MouseEvent(w, Object.assign({ bubbles: true, cancelable: true, button: 0, detail: 1, clientX: b.left + 60, clientY: b.top + b.height / 2, view: win }, how)));
        return picked();
    };
    /** No search, the filter on, the first paper selected. */
    const start = async (search = "") => {
        await iv.setFilter("search", search);
        const g = wv._emptyFilterGroup(); g.itemType = ["book"];
        wv._filterState = { groups: [g], activeGroupIndex: 0 };
        wv._renderFilterBar();
        wv._applyItemsListFilter({ deliberate: true, cascade: true });
        await rest();
        iv.selection.select(0);
        await rest();
        assert.equal(picked(), "0", "fixture: the first one selected");
        assert.deepEqual([0, 1, 2].map(shows), search ? [0, 4, 8] : [0, 2, 4], "fixture: the rows shown");
    };
    /** A search whose answer takes a while; `during` as soon as the filter's numbers are off. */
    const search = async (during) => {
        const list = iv.collectionTreeRows[0], own = Object.getOwnPropertyDescriptor(list, "getItems"), get = list.getItems;
        list.getItems = async function (...args) { await wvT.sleep(400); return get.apply(this, args); };   // fixed-wait: a list slow to come
        try {
            const asked = iv.setFilter("search", WORD);
            await wvT.waitFor(() => off() || null, 3000, 5);
            if (during) await during();
            await asked;
            await wvT.waitFor(() => (shows(1) === 4 && off()) || null, 1500, 5);
        }
        finally { if (own) Object.defineProperty(list, "getItems", own); else delete list.getItems; }
    };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_applyItemsListFilter", "_emptyFilterGroup", "_renderFilterBar", "_clearAllFilters"]) wvT.method(m);
        win = Zotero.getMainWindow(); zp = win.ZoteroPane;
        coll = new Zotero.Collection(); coll.name = "Wv click"; coll.libraryID = Zotero.Libraries.userLibraryID;
        await coll.saveTx();
        await Zotero.DB.executeTransaction(async () => {
            for (let i = 0; i < N; i++) {
                const p = new Zotero.Item(i % 2 ? "journalArticle" : "book"); p.libraryID = coll.libraryID;
                p.setField("title", title(i)); p.addToCollection(coll.id);
                await p.save({ skipSelect: true }); papers.push(p);
            }
        });
        await zp.collectionsView.selectCollection(coll.id);
        iv = zp.itemsView; rp = iv.rowProvider;
        assert.isOk(rp, "fixture: a row provider (Zotero 10 and later)");
        assert.isOk(await wvT.waitFor(() => rp._rows.length === N || null, 30000, 100), "fixture: the papers are in the list");
        unpinSort = await wvT.pinTitleSort(iv);
        if (wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear();
    });
    after(async function () {
        try { wv._clearAllFilters(); await iv.setFilter("search", ""); await rest(); if (unpinSort) await unpinSort(); }
        catch (e) { Zotero.logError(/** @type {Error} */ (e)); }
        await zp.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
        await wvT.erase(...papers);
        if (coll) await coll.eraseTx();
    });

    // [when, the row clicked, the paper it shows]
    for (const [when, n, paper] of /** @type {[string, number, number][]} */ ([["while a search is looked up", 2, 4], ["just after a search", 2, 8]])) {
        for (const del of [false, true]) {
            it("a row clicked " + when + (del ? ", then Delete: that paper goes to the Trash, no other" : ": its paper is selected, and stays so"), async function () {
                await start();
                const click = async () => {
                    assert.isTrue(off(), "fixture: the filter's numbers are off");
                    assert.equal(shows(n), paper, "fixture: what the row shows");
                    assert.equal(press(n), String(paper), "selected at once");
                    if (del) await Zotero.Items.trashTx(zp.getSelectedItems().map((x) => x.id));   // what Move to Trash acts on
                };
                try {
                    if (when.startsWith("while")) await search(click); else { await search(null); await click(); }
                    if (del) assert.deepEqual(papers.map((p, i) => (p.deleted ? i : -1)).filter((i) => i >= 0), [paper], "in the Trash");
                    else { await rest(); assert.equal(picked(), String(paper), "and later"); }
                }
                finally { for (const p of papers) if (p.deleted) { p.deleted = false; await p.saveTx({ skipSelect: true }); } }
            });
        }
    }

    it("a double click whose list changes between the two presses: the paper of the first one", async function () {
        await start();
        await search(() => { assert.equal(press(2), "4", "the first press"); });
        // With the numbers off, row 2 of the whole list happens to be the same paper.
        await wvT.waitFor(() => !off() || null, 5000, 5);
        assert.equal(shows(2), 8, "fixture: another paper under the pointer");
        assert.equal(press(2, ["mousedown", "mouseup", "click", "dblclick"], { detail: 2 }), "4", "the second press");
        await rest();
        assert.equal(picked(), "4", "and later");
    });

    // The row clicked is rightly not the only one selected.
    for (const text of ["", WORD]) {
        it("Ctrl, Shift, the right button and a press on one of several do as in Zotero" + (text ? ", over a search" : ""), async function () {
            await start(text);
            const at = text ? (i) => String(i * 4) : (i) => String(i * 2), all = (...l) => l.map(at).join(" + "), ctrl = Zotero.isMac ? { metaKey: true } : { ctrlKey: true };
            assert.equal(press(1), at(1), "a click");
            assert.equal(press(3, undefined, ctrl), all(1, 3), "Ctrl adds one");
            assert.equal(press(1, undefined, ctrl), at(3), "Ctrl takes one out");
            assert.equal(press(2), at(2), "a click again");
            assert.equal(press(5, undefined, { shiftKey: true }), all(2, 3, 4, 5), "Shift, a range");
            assert.equal(press(3, ["mousedown", "mouseup"], { button: 2 }), all(2, 3, 4, 5), "the right button on one of them");
            assert.equal(press(4, ["mousedown"]), all(2, 3, 4, 5), "the button down on one of them, as a drag begins");
            assert.equal(press(4), at(4), "a click on one of them");
        });
    }
});
