/* global describe, it, before, after, assert, Zotero, wvT */

// With a filter on, a key goes by the rows on the screen, also while a search is looked up and just after it: Zotero read the whole
// list then, selected a paper the filter hides, lit, and Delete took it (2026-12-31); with the right paper selected, its row was
// not lit, or hidden rows were drawn beside it (2027-01-01; src/lib/filter-view.ts, `lend`).
describe("Weavero — with a filter on, a key pressed around a search goes by the rows on the screen", function () {
    this.timeout(180000);
    const N = 24, WORD = "wvquartz";
    let wv, win, zp, iv, rp, coll, unpinSort = null;
    const papers = [];
    // Even: books, which the filter shows. The search finds all but 2, 3 and 14: what a key reaches from paper 8 is still in the list at the end.
    const title = (i) => "Wv click " + String(i).padStart(2, "0") + (i === 2 || i === 3 || i === 14 ? "" : " " + WORD);
    const picked = () => zp.getSelectedItems().map((x) => papers.findIndex((p) => p.id === x.id)).sort((x, y) => x - y).join(" + ") || "nothing";
    const rowAt = (n) => iv.domEl.querySelector('.row[id$="-row-' + n + '"]');
    /** The number of the paper that row `n` shows on the screen, -1 for none. */
    const shows = (n) => { const m = /Wv click (\d+)/.exec((rowAt(n) || { textContent: "" }).textContent); return m ? Number(m[1]) : -1; };
    const off = () => !rp._wvOrigGetRow;   // the filter's numbers
    const rest = async () => {
        await wvT.waitFor(() => (!wv._filterApplying && !(wv._suppressTreeObserverUntil > Date.now())) || null, 8000, 50);
        await wvT.sleep(1200);   // fixed-wait: the search's and the list's own re-applies are over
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
        assert.deepEqual([0, 1, 2].map(shows), search ? [0, 4, 6] : [0, 2, 4], "fixture: the rows shown");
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

    const say = (/** @type {string} */ x) => { if (typeof globalThis.debug === "function") globalThis.debug("[wv-test] key-shown " + x); };
    /** Odd papers: the filter hides them. */
    const named = (/** @type {number[]} */ l) => l.slice(0, 6).map((i) => i + (i % 2 ? " HIDDEN" : "")).join(" + ") + (l.length > 6 ? " ... " + l.length + " in all, " + l.filter((i) => i % 2).length + " HIDDEN" : "") || "nothing";
    const chosen = () => named(zp.getSelectedItems().map((x) => papers.findIndex((p) => p.id === x.id)).sort((x, y) => x - y));
    const lit = () => named(Array.from(iv.domEl.querySelectorAll(".row.selected")).map((r) => Number((/Wv click (\d+)/.exec(r.textContent) || [0, -1])[1])).sort((x, y) => x - y));
    const trash = async () => {
        const ids = zp.getSelectedItems().map((x) => x.id);
        if (ids.length) await Zotero.Items.trashTx(ids);   // what Move to Trash acts on
        return named(papers.map((p, k) => (p.deleted ? k : -1)).filter((k) => k >= 0));
    };
    const ctrl = Zotero.isMac ? { metaKey: true } : { ctrlKey: true };
    /** Every paper on the screen that the filter hides. */
    const drawn = () => Array.from(iv.domEl.querySelectorAll(".row")).map((r) => Number((/Wv click (\d+)/.exec(r.textContent) || [0, 0])[1])).filter((i) => i % 2);
    const evens = Array.from({ length: N / 2 }, (_x, i) => 2 * i);
    /** The rows lit, of many: those on the screen only. */
    const onScreen = (/** @type {number[]} */ l) => (l.length < 3 ? l : l.filter((i) => iv.domEl.querySelector(".row") && Array.from(iv.domEl.querySelectorAll(".row")).some((r) => r.textContent.includes("Wv click " + String(i).padStart(2, "0")))));
    const DURING = "while a search is looked up", AFTER = "just after a search", REST = "with no search";
    /** [name, the keys, what is selected then from paper 8, when]; the search does not find 2 and 14. */
    const WAYS = /** @type {[string, [string, any?][], number[] | null, string[]][]} */ ([
        ["Up", [["ArrowUp"]], [6], [DURING, AFTER]], ["Down", [["ArrowDown"]], [10], [DURING, AFTER, REST]], ["Home", [["Home"]], [0], [DURING]], ["End", [["End"]], [22], [DURING]],
        ["Page Up", [["PageUp"]], [0], [DURING]], ["Page Down", [["PageDown"]], null, [DURING, REST]],   // null: the last row on the screen
        ["a letter", [["w"]], [10], [DURING, AFTER]], ["Up twice", [["ArrowUp"], ["ArrowUp"]], [4], [DURING]], ["Down twice", [["ArrowDown"], ["ArrowDown"]], [12], [DURING]],
        ["Shift and Down", [["ArrowDown", { shiftKey: true }]], [8, 10], [DURING]], ["Ctrl and Down, then Down", [["ArrowDown", ctrl], ["ArrowDown"]], [12], [DURING]], ["Ctrl and A", [["a", ctrl]], evens, [DURING]],
    ]);
    for (const [name, keys, to, moments] of WAYS) for (const moment of moments) {
        it(name + " " + moment, async function () {
            if (Zotero.isMac && name.startsWith("Page")) this.skip();   // there they scroll only (Zotero's virtualized-table.jsx)
            await start();
            assert.equal(shows(4), 8, "fixture: paper 8 is the fifth one shown");
            iv.selection.select(4);
            await rest();
            assert.equal(picked(), "8", "fixture: selected");
            const want = to || [2 * Math.min(N / 2 - 1, iv.tree._jsWindow.getLastVisibleRow())];
            const act = async () => {
                assert.equal(off(), moment !== REST, "fixture: the filter's numbers are off while a search is asked, and only then");
                const table = iv.domEl.querySelector(".virtualized-table") || iv.domEl;
                for (const [key, how] of keys) {
                    table.dispatchEvent(new win.KeyboardEvent("keydown", Object.assign({ key, code: key.length === 1 ? "Key" + key.toUpperCase() : key, bubbles: true, cancelable: true }, how)));
                    // Zotero steps in the next frame of the screen, and two keys before it are one step: a frame can be late.
                    await new Promise((r) => { win.requestAnimationFrame(() => win.setTimeout(r, 0)); });
                    await wvT.sleep(70);   // fixed-wait: what follows the step
                }
                const now = [chosen(), lit(), drawn().join(" + ") || "none"];
                say(name + " " + moment + ": selected " + now[0] + ", lit " + now[1] + ", drawn and hidden by the filter " + now[2] + ", numbers " + (off() ? "off" : "on"));
                assert.deepEqual(now, [named(want), named(onScreen(want)), "none"], "at once: selected, lit, hidden rows drawn");
            };
            try {
                if (moment === DURING) await search(act); else { if (moment === AFTER) await search(null); await act(); }
                await rest();
                const end = moment === REST ? want : want.filter((i) => i !== 2 && i !== 14), last = [chosen(), lit(), drawn().join(" + ") || "none"];
                say(name + " " + moment + ": at the end selected " + last[0] + ", lit " + last[1] + ", drawn and hidden by the filter " + last[2]);
                assert.deepEqual(last, [named(end), named(onScreen(end)), "none"], "at the end: selected, lit, hidden rows drawn");
                assert.equal(await trash(), named(end), "what Move to Trash takes");
            }
            finally { for (const q of papers) if (q.deleted) { q.deleted = false; await q.saveTx({ skipSelect: true }); } }
        });
    }
});
