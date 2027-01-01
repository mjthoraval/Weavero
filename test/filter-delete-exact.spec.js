/* global describe, it, before, after, assert, Zotero, wvT, Services */

// With a filter on, what is put in the trash, taken out of a collection or erased for good is what was selected, and nothing else. Zotero does it by row
// numbers, which a filter changes, and it reads them again after a wait: it first closes the papers open (collectionViewItemTree.jsx, `deleteSelection`),
// and its question "are you sure?" can stay on the screen while a sync changes the list. Each case is done twice, without the filter and with it, on
// papers made for it, and what went is read in the database by the items' keys. The papers have 0 to 4 files, so that a wrong number falls on another shape.
describe("Weavero — with a filter on, what is deleted is what was selected, and nothing else", function () {
    this.timeout(300000);
    const Z = /** @type {any} */ (Zotero), WORD = "wvexact", MODE = "search.quicksearch-mode", quietly = { skipSelect: true };
    /** Files of each paper. Even: a book with a note, what the filters ask for. Odd: hidden. */
    const LINKS = [2, 3, 0, 0, 4, 4, 1, 1, 3, 2, 0, 1, 1, 4, 2, 0];
    const EVENS = LINKS.map((_, i) => i).filter((i) => !(i % 2)), ALL = LINKS.map((_, i) => i);
    const BOOK = { itemType: ["book"] }, NOTE = { itemNote: true };
    /** The items of the case, and their names by key: "4", "4 file 2", "4 note". @type {any[]} */
    const papers = [];
    /** @type {any[]} */
    const made = [];
    /** @type {Map<string, string>} */
    const names = new Map();
    let wv, win, ZP, box, A, modeBack, turn = 0;
    const iv = () => ZP.itemsView, rp = () => iv().rowProvider, user = () => Zotero.Libraries.userLibraryID;
    const clear = () => wv._wvWithFilterWin(win, () => wv._clearAllFilters()), forgetNew = () => { if (wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear(); };
    const resting = async () => {
        await wvT.waitFor(() => (win._wvFilterApplying || wv._filterApplying ? null : true), 5000, 50);
        await wvT.sleep(900);   // fixed-wait: the search's and the list's own re-applies (80 and 300 ms) are over
    };
    const type = async (text) => { box.value = text; await ZP.search(true); await resting(); };
    const change = async (x, f) => { f(x); await x.saveTx(quietly); };
    const inOne = (f) => Zotero.DB.executeTransaction(f);
    const name = (x) => names.get(x.key) || "an item of another test";
    const picked = () => ZP.getSelectedItems().map(name).sort();
    const place = (x) => { for (let i = 0, n = rp().getRowCount(); i < n; i++) { const r = rp().getRow(i); if (r && r.ref && r.ref.id === x.id) return i; } return -1; };
    const listed = () => papers.map((p, i) => (place(p) >= 0 ? i : -1)).filter((i) => i >= 0);
    const number = (label) => (/^\d+/.test(label) ? Number(label.match(/^\d+/)[0]) : -1);

    const keep = (x, label) => { made.push(x); names.set(x.key, label); return x; };
    const file = async (p, label, title) => {
        const a = /** @type {any} */ (new Zotero.Item("attachment"));
        a.libraryID = user(); a.parentID = p.id; a.attachmentLinkMode = Zotero.Attachments.LINK_MODE_LINKED_URL; a.setField("title", title); a.setField("url", "https://example.org/exact");
        await a.save(quietly); return keep(a, label);
    };
    const paper = async (label, title, hit) => {
        const p = new Zotero.Item(hit ? "book" : "journalArticle"); p.libraryID = user(); p.setField("title", title);
        p.addToCollection(A.id); 
        await p.save(quietly); keep(p, label);
        if (hit) { const n = new Zotero.Item("note"); n.libraryID = user(); n.parentID = p.id; n.setNote("<p>invented</p>"); await n.save(quietly); keep(n, label + " note"); }
        return p;
    };
    /** The papers of one case. */
    const build = async (trash) => {
        papers.length = made.length = 0; names.clear();
        await inOne(async () => {
            for (const i of ALL) {
                const p = await paper(String(i), "Wv exact " + String(i).padStart(2, "0") + " " + WORD, !(i % 2)); papers.push(p);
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
        A = new Zotero.Collection({ name: "Wv exact", libraryID: user() }); await A.saveTx(quietly);
    });
    after(async function () {
        if (wvT.nativeWindows()) Z.Prefs.setForWindow(win, MODE, modeBack); else Z.Prefs.set(MODE, modeBack);
        if (A) await A.eraseTx();
        await wvT.sleep(500);   // fixed-wait: the last redraws
    });

    const open = async (list) => { for (const n of list) { const i = place(papers[n]); if (i >= 0 && rp().isContainer(i) && !rp().isContainerOpen(i)) { rp().toggleOpenState(i); await wvT.sleep(300); } } };   // fixed-wait: the list is drawn
    /** The list as the user has it: the place, a search or none, some papers open, hidden ones too, and the filter or none. */
    const show = async (at, patch, typed) => {
        clear(); await type("");
        await ZP.collectionsView.selectLibrary(user()); await iv().waitForLoad();
        if (at === "the Trash") await ZP.collectionsView.selectByID("T" + user()); else if (at === "a collection") await ZP.collectionsView.selectCollection(A.id);
        await iv().waitForLoad(); await wvT.pinTitleSort(iv());
        await type(typed ? WORD : ""); await iv().collapseAllRows(); await open([5, 9]);
        await resting(); forgetNew();
        if (patch) wv._wvWithFilterWin(win, () => {
            wv._filterState = { groups: [Object.assign(wv._emptyFilterGroup(), patch)], activeGroupIndex: 0 }; wv._renderFilterBar();
            wv._applyItemsListFilter({ cascade: true, deliberate: true });
        });
        await resting(); await open([0, 4, 8]); await resting();
        assert.deepEqual(listed(), patch ? EVENS : ALL, "fixture: the papers listed" + (patch ? ", with the filter" : ""));
    };
    const pick = async (list) => {
        iv().selection.select(place(papers[list[0]])); for (const n of list.slice(1)) iv().selection.toggleSelect(place(papers[n]));
        await wvT.sleep(300);   // fixed-wait: the selection is told
        assert.deepEqual(picked(), list.map(String).sort(), "fixture: selected");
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
        const got = /** @type {Record<string, { all: string[], others: string[] }>} */ ({});
        for (const filtered of [true, false]) {
            try { got[filtered ? "with" : "without"] = await run(filtered); }
            finally { await wipe(); }
        }
        const said = "; " + JSON.stringify(got);
        assert.deepEqual(got.with.others, [], "ITEMS NOT SELECTED, with the filter" + said);
        assert.deepEqual(got.without.others, [], "items not selected, without the filter" + said);
        assert.isAbove(got.without.all.length, 0, "fixture: something went" + said);
        assert.deepEqual(got.with.all, got.without.all, "what went, with the filter and without");
    };
    const SEVERAL = [4, 6, 8, 12];   // 4 and 8 are open, with files; and paper 0 above them

    for (const [at, does, force] of /** @type {[string, string, boolean][]} */ ([["My Library", "Move to Trash", true], ["a collection", "Remove from Collection", false], ["a collection", "Move to Trash", true]])) {
        for (const [what, patch, typed] of /** @type {[string, any, boolean][]} */ ([["the item type", BOOK, false], ["the item type", BOOK, true], ["notes", NOTE, false], ["notes", NOTE, true]])) {
            it("several papers selected, some open, " + does + " in " + at + ", a filter on " + what + (typed ? " over a search" : ""), () => compare(async (filtered) => {
                await build(false); await show(at, filtered ? patch : null, typed); await pick(SEVERAL);
                const was = await where(); await remove(force);
                return went(was, await where(), SEVERAL);
            }));
        }
    }

    for (const [how, list] of /** @type {[string, number[]][]} */ ([["one paper", [8]], ["several papers, some open", SEVERAL], ["Ctrl+A", EVENS]])) for (const [what, patch, typed] of /** @type {[string, any, boolean][]} */ ([["the item type", BOOK, false], ["notes", NOTE, true]])) {
        it("erased for good from the Trash: " + how + ", a filter on " + what + (typed ? " over a search" : ""), () => compare(async (filtered) => {
            await build(true); await show("the Trash", filtered ? patch : null, typed);
            if (filtered && how === "Ctrl+A") { await selectAll(); assert.deepEqual(picked().filter((x) => number(x) % 2), [], "Ctrl+A selects nothing that the filter hides"); assert.deepEqual(picked().filter((x) => /^\d+$/.test(x)), EVENS.map(String).sort(), "the papers Ctrl+A selects"); }
            else await pick(list);
            const was = await where(); await remove(false);
            return went(was, await where(), list);
        }));
    }

    /** [what comes while the question is there, the change, the items it touches itself] @type {[string, (trash: boolean) => Promise<any>, string[]][]} */
    const MEANWHILE = [
        ["a paper above is erased", () => papers[2].eraseTx(), ["2", "2 note"]],
        ["another paper moves from the top to the end", () => change(papers[0], (p) => p.setField("title", "Zz " + WORD)), []],
        ["a hidden paper moves", () => change(papers[3], (p) => p.setField("title", "Zz " + WORD)), []],
        ["a selected paper gets a file", () => inOne(() => file(papers[6], "6 new file", "link new " + WORD)), ["6 new file"]],
        ["a sync: a selected one changed, one added at the top, one erased, a hidden one moved", (trash) => inOne(async () => {
            papers[4].addTag("wv exact " + (++turn)); await papers[4].save(quietly);
            const p = await paper("new", "Aa " + WORD, true); if (trash) { p.deleted = true; await p.save(quietly); }
            await papers[2].erase(); papers[3].setField("title", "Zz " + WORD); await papers[3].save(quietly);
        }), ["new", "new note", "2", "2 note"]],
    ];
    for (const [n, [comes, act, own]] of MEANWHILE.entries()) for (const at of ["My Library", "the Trash"]) for (const late of [false, true]) {
        // The filter and the search in turn: each change meets both filters, over a search and without.
        const typed = (n + (late ? 1 : 0)) % 2 === 0, [what, patch] = (n + (at === "the Trash" ? 1 : 0)) % 2 ? ["notes", NOTE] : ["the item type", BOOK];
        it("Zotero asks \"are you sure?\" in " + at + ", " + comes + ", yes " + (late ? "a while" : "just") + " after: a filter on " + what + (typed ? " over a search" : ""), () => compare(async (filtered) => {
            const trash = at === "the Trash";
            await build(trash); await show(at, filtered ? patch : null, typed); await pick(SEVERAL);
            const was = await where();
            await remove(false, async () => { await act(trash); forgetNew(); await wvT.sleep(late ? 4200 : 50); });   // fixed-wait: every pass of the filter after a change is over, or none has come
            return went(was, await where(), SEVERAL, own);
        }));
    }
});
