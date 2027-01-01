/* global describe, it, before, after, assert, Zotero, wvT */

// Ctrl+A over a search with a filter on that hides papers above (the second reader's reading, 2027-01-01): Zotero opens the closed papers whose files were
// found (collectionViewItemTree.jsx, `_expandMatchParents`), by their numbers among the rows shown, and put the files under a hidden paper. They come under
// their own, they are selected, and nothing hidden is. The papers have 0 to 4 files.
describe("Weavero — Ctrl+A over a search with papers hidden above: the files of a closed paper come under it, and nothing hidden is selected", function () {
    this.timeout(180000);
    const Z = /** @type {any} */ (Zotero), WORD = "wvctrla", MODE = "search.quicksearch-mode", TARGET = "weavero.enableSelectionTarget", quietly = { skipSelect: true };
    const LINKS = [2, 3, 0, 0, 4, 4, 1, 1, 3, 2, 0, 1, 1, 4, 2, 0], P = 8;
    /** Even: a book with an abstract and a note. 1, 5, 9, 13: a report. 3, 7, 11, 15: a journal article. */
    const TYPES = ["book", "report", "book", "journalArticle"];
    const ALL = LINKS.map((_, i) => i), EVENS = ALL.filter((i) => !(i % 2)), BOOK = { itemType: ["book"] }, ABSTRACT = { hasAbstract: true };
    /** @type {any[]} */
    const papers = [];
    /** @type {any[]} */
    const made = [];
    /** @type {Map<string, string>} */
    const names = new Map();
    let wv, win, ZP, box, A, E, modeBack;
    const say = (/** @type {string} */ x) => { if (typeof globalThis.debug === "function") globalThis.debug("[wv-test] ctrl-a " + x); };
    const iv = () => ZP.itemsView, rp = () => iv().rowProvider, user = () => Zotero.Libraries.userLibraryID;
    const clear = () => wv._wvWithFilterWin(win, () => wv._clearAllFilters()), forgetNew = () => { if (wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear(); };
    const resting = async () => {
        await wvT.waitFor(() => (win._wvFilterApplying || wv._filterApplying ? null : true), 5000, 50);
        await wvT.sleep(900);   // fixed-wait: the search's and the list's own re-applies (80 and 300 ms) are over
    };
    const filter = (patch) => wv._wvWithFilterWin(win, () => {
        wv._filterState = { groups: [Object.assign(wv._emptyFilterGroup(), patch)], activeGroupIndex: 0 }; wv._renderFilterBar();
        wv._applyItemsListFilter({ cascade: true, deliberate: true });
    });
    const type = async (text) => { box.value = text; await ZP.search(true); await resting(); };
    const name = (x) => names.get(x.key) || "an item of another test";
    const picked = () => ZP.getSelectedItems().map(name).sort().join(" + ") || "nothing";
    const number = (label) => parseInt(label, 10);
    const place = (x) => { for (let i = 0, n = rp().getRowCount(); i < n; i++) { const r = rp().getRow(i); if (r && r.ref && r.ref.id === x.id) return i; } return -1; };
    const listed = () => ALL.filter((i) => place(papers[i]) >= 0);
    const isOpen = (n) => rp().isContainerOpen(place(papers[n]));
    const toggle = async (n) => { rp().toggleOpenState(place(papers[n])); await wvT.sleep(300); };   // fixed-wait: the list is drawn
    const keep = (x, label) => { made.push(x); names.set(x.key, label); };
    const build = async (byFile) => {
        papers.length = made.length = 0; names.clear();
        await Zotero.DB.executeTransaction(async () => {
            for (const i of ALL) {
                const p = new Zotero.Item(/** @type {any} */ (TYPES[i % 4])), hit = !(i % 2); p.libraryID = user();
                p.setField("title", "Wv ctrl a " + String(i).padStart(2, "0") + (byFile.includes(i) ? "" : " " + WORD));
                p.addToCollection(A.id); if (hit) { p.setField("abstractNote", "invented"); p.addToCollection(E.id); }
                await p.save(quietly); papers.push(p); keep(p, String(i));
                if (hit) { const n = new Zotero.Item("note"); n.libraryID = user(); n.parentID = p.id; n.setNote("<p>invented</p>"); await n.save(quietly); keep(n, i + " note"); }
                for (let k = 0; k < LINKS[i]; k++) {
                    const a = /** @type {any} */ (new Zotero.Item("attachment"));
                    a.libraryID = user(); a.parentID = p.id; a.attachmentLinkMode = Zotero.Attachments.LINK_MODE_LINKED_URL; a.setField("title", "link " + k + (k % 2 ? "" : " " + WORD)); a.setField("url", "https://example.org/ctrl-a");
                    await a.save(quietly); keep(a, i + " file " + k);
                }
            }
        });
    };
    const wipe = async () => {
        clear(); await type(""); await ZP.collectionsView.selectLibrary(user()); await iv().waitForLoad();
        await iv().collapseAllRows();   // a paper erased while it is open takes the next one's row with it, Zotero's own fault
        await Zotero.DB.executeTransaction(async () => { for (const x of made) if (Zotero.Items.exists(x.id) && !x.parentItemID) await x.erase(); });
        await wvT.sleep(1200);   // fixed-wait: the list follows
    };
    /** A collection, a search or none, every paper closed, the filter or none. */
    const show = async (coll, patch, typed) => {
        clear(); await type(""); await ZP.collectionsView.selectCollection(coll.id); await iv().waitForLoad(); await wvT.pinTitleSort(iv());
        await type(typed ? WORD : ""); await iv().collapseAllRows(); await resting(); forgetNew();
        if (patch) filter(patch);
        await resting();
        assert.deepEqual(listed(), patch || coll === E ? EVENS : ALL, "fixture: the papers listed");
    };

    before(async function () {
        wv = wvT.plugin(); win = wvT.win(); ZP = win.ZoteroPane; box = wvT.lib().wvViewEl(win.document, "zotero-tb-search");
        for (const m of ["_emptyFilterGroup", "_applyItemsListFilter", "_clearAllFilters", "_wvWithFilterWin"]) wvT.method(m);
        modeBack = wvT.nativeWindows() ? Z.Prefs.getForWindow(win, MODE) : Z.Prefs.get(MODE);
        if (wvT.nativeWindows()) Z.Prefs.setForWindow(win, MODE, "fields"); else Z.Prefs.set(MODE, "fields");
        A = new Zotero.Collection({ name: "Wv ctrl a", libraryID: user() }); await A.saveTx(quietly);
        E = new Zotero.Collection({ name: "Wv ctrl a evens", libraryID: user() }); await E.saveTx(quietly);
    });
    after(async function () {
        if (wvT.nativeWindows()) Z.Prefs.setForWindow(win, MODE, modeBack); else Z.Prefs.set(MODE, modeBack);
        for (const c of [A, E]) if (c) await c.eraseTx();
        await wvT.sleep(500);   // fixed-wait: the last redraws
    });

    /** The rows of the list, and of Zotero's whole list: each file and note whose paper is not the one above it. */
    const rows = () => {
        const astray = (all) => { const bad = []; let top = null; for (const r of all) { if (!r.level) top = r.ref; else if (!top || r.ref.topLevelItem.id !== top.id) bad.push(name(r.ref) + " under " + (top ? name(top) : "nothing")); } return bad; };
        const whole = rp()._rows, shown = Array.from({ length: rp().getRowCount() }, (_, i) => rp().getRow(i)), ids = whole.map((r) => r.ref.id);
        return { shown: astray(shown), whole: astray(whole), twice: whole.filter((r, i) => ids.indexOf(r.ref.id) !== i).map((r) => name(r.ref)) };
    };
    const RIGHT = { shown: [], whole: [], twice: [] };
    for (const [what, patch] of /** @type {[string, any][]} */ ([["the item type", BOOK], ["an abstract", ABSTRACT]])) for (const target of [true, false]) {
        it("Ctrl+A over a search, a paper closed whose file was found, a filter on " + what + (target ? "" : ", the Selection target setting off") + ": its files come under it, nothing hidden is selected", async function () {
            await wvT.withPref(TARGET, target, async () => {
                const got = /** @type {Record<string, any>} */ ({});
                // The second time, for comparison: no filter, a collection that holds the same papers and no other.
                for (const filtered of [true, false]) {
                    try {
                        await build([P]); await show(filtered ? A : E, filtered ? patch : null, true);
                        if (isOpen(P)) await toggle(P);
                        await resting();
                        assert.isFalse(isOpen(P), "fixture: paper " + P + " is closed");
                        iv().selection.select(place(papers[2])); await resting();
                        (iv().domEl.querySelector(".virtualized-table") || iv().domEl).dispatchEvent(new win.KeyboardEvent("keydown", Object.assign({ key: "a", code: "KeyA", bubbles: true, cancelable: true }, Zotero.isMac ? { metaKey: true } : { ctrlKey: true })));
                        const look = () => ({ rows: rows(), open: isOpen(P), listed: listed(), selected: picked() });
                        const one = got[filtered ? "with" : "without"] = /** @type {any} */ ({});
                        await wvT.sleep(50); one.now = look();   // fixed-wait: the key is handled
                        await wvT.sleep(4200); one.later = look();   // fixed-wait: every pass after it is over
                        one.whereFilesStand = rp()._rows.map((r) => name(r.ref)).join(", ");
                    }
                    finally { await wipe(); }
                }
                const said = "; " + JSON.stringify(got);
                say(this.test.title + said);
                assert.deepEqual([got.without.now.rows, got.without.later.rows], [RIGHT, RIGHT], "fixture: the rows without the filter" + said);
                assert.deepEqual([got.with.now.rows, got.with.later.rows], [RIGHT, RIGHT], "FILES UNDER ANOTHER PAPER, at once, later" + said);
                for (const at of ["now", "later"]) {
                    assert.deepEqual(got.with[at].listed, EVENS, "the papers listed, " + at + said);
                    assert.deepEqual(got.with[at].selected.split(" + ").filter((x) => number(x) % 2), [], "HIDDEN ONES SELECTED, " + at + said);
                    assert.deepEqual(got.with[at].selected.split(" + ").filter((x) => /^\d+$/.test(x) && Number(x) !== P), EVENS.filter((n) => n !== P).map(String).sort(), "the papers selected, " + at + said);
                }
                // The files found of the paper that was closed are selected as those of the papers open, and as Zotero does alone.
                assert.equal(got.with.later.selected, got.without.later.selected, "all that is selected, with the filter and without" + said);
            });
        });
    }
});
