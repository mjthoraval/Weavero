/* global describe, it, before, after, assert, Zotero, wvT, Services */

// Ctrl+A over a search, with a filter on and papers closed whose files the search found, then Move to Trash: what goes is what is shown and selected.
// Zotero opens those papers by number (collectionViewItemTree.jsx, `expandMatchParents`), and the whole list was read in place of the papers the filter
// shows (2027-01-01). Each case is done twice, without the filter on the same papers and with it; what went is read in the database by the items' keys.
describe("Weavero — Ctrl+A over a search with papers closed, then Move to Trash: only papers the filter shows go", function () {
    this.timeout(300000);
    const Z = /** @type {any} */ (Zotero), WORD = "wvctrldel", MODE = "search.quicksearch-mode", quietly = { skipSelect: true };
    /** Files of each paper. Even: a book with an abstract and a note, what the filters ask for. Odd: hidden. */
    const LINKS = [2, 3, 0, 0, 4, 4, 1, 1, 3, 2, 0, 1, 1, 4, 2, 0];
    const EVENS = LINKS.map((_, i) => i).filter((i) => !(i % 2)), ALL = LINKS.map((_, i) => i);
    const BOOK = { itemType: ["book"] }, ABSTRACT = { hasAbstract: true };
    /** The items of the case, and their names by key: "4", "4 file 2", "4 note". @type {any[]} */
    const papers = [];
    /** @type {any[]} */
    const made = [];
    /** @type {Map<string, string>} */
    const names = new Map();
    let wv, win, ZP, box, A, E, modeBack;
    const say = (/** @type {string} */ x) => { if (typeof globalThis.debug === "function") globalThis.debug("[wv-test] ctrl-a-delete " + x); };
    const iv = () => ZP.itemsView, rp = () => iv().rowProvider, user = () => Zotero.Libraries.userLibraryID;
    const clear = () => wv._wvWithFilterWin(win, () => wv._clearAllFilters()), forgetNew = () => { if (wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear(); };
    const resting = async () => {
        await wvT.waitFor(() => (win._wvFilterApplying || wv._filterApplying ? null : true), 5000, 50);
        await wvT.sleep(900);   // fixed-wait: the search's and the list's own re-applies (80 and 300 ms) are over
    };
    const type = async (text) => { box.value = text; await ZP.search(true); await resting(); };
    const inOne = (f) => Zotero.DB.executeTransaction(f);
    const name = (x) => names.get(x.key) || "an item of another test";
    const picked = () => ZP.getSelectedItems().map(name).sort();
    const place = (x) => { for (let i = 0, n = rp().getRowCount(); i < n; i++) { const r = rp().getRow(i); if (r && r.ref && r.ref.id === x.id) return i; } return -1; };
    const listed = () => papers.map((p, i) => (place(p) >= 0 ? i : -1)).filter((i) => i >= 0);
    const number = (label) => (/^\d+/.test(label) ? Number(label.match(/^\d+/)[0]) : -1);

    const keep = (x, label) => { made.push(x); names.set(x.key, label); return x; };
    const file = async (p, label, title) => {
        const a = /** @type {any} */ (new Zotero.Item("attachment"));
        a.libraryID = user(); a.parentID = p.id; a.attachmentLinkMode = Zotero.Attachments.LINK_MODE_LINKED_URL; a.setField("title", title); a.setField("url", "https://example.org/ctrl-del");
        await a.save(quietly); return keep(a, label);
    };
    const paper = async (label, title, hit) => {
        const p = new Zotero.Item(hit ? "book" : "journalArticle"); p.libraryID = user(); p.setField("title", title);
        p.addToCollection(A.id); if (hit) { p.setField("abstractNote", "invented"); p.addToCollection(E.id); }
        await p.save(quietly); keep(p, label);
        if (hit) { const n = new Zotero.Item("note"); n.libraryID = user(); n.parentID = p.id; n.setNote("<p>invented</p>"); await n.save(quietly); keep(n, label + " note"); }
        return p;
    };
    /** The papers of one case. `byFile`: those that the search finds by their files only. */
    const build = async (trash, byFile) => {
        papers.length = made.length = 0; names.clear();
        await inOne(async () => {
            for (const i of ALL) {
                const p = await paper(String(i), "Wv ctrl del " + String(i).padStart(2, "0") + (byFile.includes(i) ? "" : " " + WORD), !(i % 2)); papers.push(p);
                for (let k = 0; k < LINKS[i]; k++) await file(p, i + " file " + k, "link " + k + (k % 2 ? "" : " " + WORD));
            }
        });
        if (trash) await inOne(async () => { for (const p of papers) { p.deleted = true; await p.save(quietly); } });
    };
    const wipe = async () => {
        clear(); await type("");
        await ZP.collectionsView.selectLibrary(user()); await iv().waitForLoad();
        await iv().collapseAllRows();   // a paper erased while it is open takes the next one's row with it, Zotero's own fault
        await inOne(async () => { for (const x of made) if (Zotero.Items.exists(x.id) && !x.parentItemID) await x.erase(); });
        await wvT.sleep(1200);   // fixed-wait: the list follows
    };
    /** Where each item of the case is, by its key, read in the database. */
    const where = async () => {
        const rows = await Zotero.DB.queryAsync("SELECT key, itemID IN (SELECT itemID FROM deletedItems) AS trashed, itemID IN (SELECT itemID FROM collectionItems WHERE collectionID=?) AS inside FROM items WHERE libraryID=?", [A.id, user()]);
        const at = new Map(rows.map((r) => [r.key, (r.trashed ? "in the trash" : "kept") + (r.inside ? ", in the collection" : "")]));
        return new Map([...names].map(([key, label]) => [label, at.get(key) || "erased"]));
    };

    before(async function () {
        wv = wvT.plugin(); win = wvT.win(); ZP = win.ZoteroPane; box = wvT.lib().wvViewEl(win.document, "zotero-tb-search");
        for (const m of ["_emptyFilterGroup", "_applyItemsListFilter", "_clearAllFilters", "_wvWithFilterWin"]) wvT.method(m);
        modeBack = wvT.nativeWindows() ? Z.Prefs.getForWindow(win, MODE) : Z.Prefs.get(MODE);
        if (wvT.nativeWindows()) Z.Prefs.setForWindow(win, MODE, "fields"); else Z.Prefs.set(MODE, "fields");
        A = new Zotero.Collection({ name: "Wv ctrl del", libraryID: user() }); await A.saveTx(quietly);
        E = new Zotero.Collection({ name: "Wv ctrl del evens", libraryID: user() }); await E.saveTx(quietly);
    });
    after(async function () {
        if (wvT.nativeWindows()) Z.Prefs.setForWindow(win, MODE, modeBack); else Z.Prefs.set(MODE, modeBack);
        for (const c of [A, E]) if (c) await c.eraseTx();
        await wvT.sleep(500);   // fixed-wait: the last redraws
    });

    const open = async (list) => { for (const n of list) { const i = place(papers[n]); if (i >= 0 && rp().isContainer(i) && !rp().isContainerOpen(i)) { rp().toggleOpenState(i); await wvT.sleep(300); } } };   // fixed-wait: the list is drawn
    /** The list as the user has it: the place, a search or none, some papers open, hidden ones too, and the filter or none. */
    const show = async (at, patch, typed, only) => {
        clear(); await type("");
        await ZP.collectionsView.selectLibrary(user()); await iv().waitForLoad();
        if (at === "the Trash") await ZP.collectionsView.selectByID("T" + user()); else if (at === "a collection") await ZP.collectionsView.selectCollection((only ? E : A).id);
        await iv().waitForLoad(); await wvT.pinTitleSort(iv());
        await type(typed ? WORD : ""); await iv().collapseAllRows(); await open([5, 9]);
        await resting(); forgetNew();
        if (patch) wv._wvWithFilterWin(win, () => {
            wv._filterState = { groups: [Object.assign(wv._emptyFilterGroup(), patch)], activeGroupIndex: 0 }; wv._renderFilterBar();
            wv._applyItemsListFilter({ cascade: true, deliberate: true });
        });
        await resting(); await open([0, 4, 8]); await resting();
        assert.deepEqual(listed(), patch || only ? EVENS : ALL, "fixture: the papers listed" + (patch ? ", with the filter" : ""));
    };
    const selectAll = async () => {
        (iv().domEl.querySelector(".virtualized-table") || iv().domEl).dispatchEvent(new win.KeyboardEvent("keydown", Object.assign({ key: "a", code: "KeyA", bubbles: true, cancelable: true }, Zotero.isMac ? { metaKey: true } : { ctrlKey: true })));
        await resting();
    };
    /** Zotero's own command; its question, if it asks one, is answered yes once `during` is over. */
    const remove = async (force, during) => {
        const real = Services.prompt;
        let asked = 0, failed = null;
        const confirm = () => {
            asked++;
            if (during) {
                let over = false;
                during().catch((e) => { failed = e; }).then(() => { over = true; });
                Services.tm.spinEventLoopUntil("wv-test: a question stays on the screen", () => over);
            }
            return true;
        };
        Services.prompt = /** @type {any} */ ({ confirm });
        try {
            assert.strictEqual(/** @type {any} */ (win).Services.prompt.confirm, confirm, "fixture: Zotero's question is answered here");
            await ZP.deleteSelectedItems(force);
        }
        finally { Services.prompt = real; }
        if (failed) throw failed;
        if (during) assert.equal(asked, 1, "fixture: Zotero asked");
        await wvT.sleep(500);   // fixed-wait: what follows the command
    };
    /** What a command did: each item that is not where it was. `own`: what the change itself touches. */
    const went = (was, now, list, own = []) => {
        const all = [...now].filter(([label, at]) => was.get(label) !== at).map(([label, at]) => label + ": " + at).sort();
        return { all, others: all.filter((x) => !own.includes(x.split(":")[0]) && !list.includes(number(x))) };
    };
    /** The same steps without the filter and with it: what went is the same, and only what was selected. */
    const compare = async (run) => {
        const got = /** @type {Record<string, { all: string[], others: string[], rows?: string[], selected?: string[] }>} */ ({});
        for (const filtered of [true, false]) {
            try { got[filtered ? "with" : "without"] = await run(filtered); }
            finally { await wipe(); }
        }
        const said = "; " + JSON.stringify(got);
        say(JSON.stringify(got));
        assert.deepEqual(got.with.others, [], "ITEMS NOT SELECTED, with the filter" + said);
        assert.deepEqual(got.without.others, [], "items not selected, without the filter" + said);
        assert.isAbove(got.without.all.length, 0, "fixture: something went" + said);
        assert.deepEqual(got.with.all, got.without.all, "what went, with the filter and without");
        assert.deepEqual([got.without.rows || [], got.with.rows || []], [[], []], "the rows after Ctrl+A, without the filter and with it" + said);   // last: what went is said first
    };

    // Ctrl+A over a search opens the papers closed whose files the search found (`expandMatchParents`), by number too.
    const BY_FILE = [4, 5, 8, 9];
    for (const [what, patch] of /** @type {[string, any][]} */ ([["the item type", BOOK], ["an abstract", ABSTRACT]])) for (const closed of ["two papers", "every paper"]) {
        it("Ctrl+A over a search, " + closed + " found by their files closed before, then Move to Trash: a filter on " + what, () => compare(async (filtered) => {
            await build(false, BY_FILE); await show("a collection", filtered ? patch : null, true, !filtered);   // without the filter: a collection of the same papers
            if (closed === "every paper") await iv().collapseAllRows();
            else for (const n of [4, 8]) if (rp().isContainerOpen(place(papers[n]))) { rp().toggleOpenState(place(papers[n])); await wvT.sleep(300); }   // fixed-wait: the list is drawn
            await resting();
            for (const n of [4, 8]) assert.isFalse(rp().isContainerOpen(place(papers[n])), "fixture: paper " + n + " is closed");
            await selectAll();
            const astray = [], twice = [], seen = new Set();
            let top = null;
            for (const r of rp()._rows) {
                if (!r.level) top = r.ref; else if (!top || r.ref.topLevelItem.id !== top.id) astray.push(name(r.ref) + " under " + (top ? name(top) : "nothing"));
                if (seen.has(r.ref.id)) twice.push(name(r.ref)); seen.add(r.ref.id);
            }
            const rows = [["astray", astray], ["twice", twice], ["missing", (filtered ? ALL : EVENS).filter((n) => !seen.has(papers[n].id)).map(String)]].filter(([, l]) => l.length).map(([what, l]) => what + ": " + /** @type {string[]} */ (l).join(", "));
            const shown = listed(), chosen = picked();
            if (shown.join() !== EVENS.join()) rows.push("listed: " + shown.join(", "));
            if (chosen.some((x) => number(x) % 2)) rows.push("hidden ones selected: " + chosen.filter((x) => number(x) % 2).join(", "));
            if (filtered && !(rp()._wvOrigGetRow && rp()._wvFilterView)) rows.push("the filter's numbers are off");
            const was = await where(); await remove(true);
            const got = went(was, await where(), EVENS);
            // A paper found by its file alone is dimmed, and its file is the match: the papers found themselves are what both must take.
            return { all: got.all.filter((x) => /^\d+:/.test(x) && !BY_FILE.includes(number(x))), others: got.others, rows, selected: chosen };
        }));
    }
});
