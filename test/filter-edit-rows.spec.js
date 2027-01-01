/* global describe, it, before, beforeEach, after, assert, Zotero, wvT */

// An edit with a filter and a search on left papers that match out of the list, until the search was typed again. Zotero
// then puts its rows in place anew, as many as before, and closes and opens the papers by row number: the filter still
// translated the numbers by the rows of before, and other papers' rows went (Zotero 10 and 11, 2026-12-31).
describe("Weavero — an edit under a filter leaves every other paper in the list", function () {
    this.timeout(180000);
    const WORD = "wvedrow", JOURNAL = { itemType: ["journalArticle"] };
    let wv, win, ZP, iv, rp, box, coll, modeBack, papers;
    const Z = /** @type {any} */ (Zotero), MODE = "search.quicksearch-mode", made = [];
    const resting = async () => {
        await wvT.waitFor(() => ((win._wvFilterApplying || wv._filterApplying) ? null : true), 5000, 50);
        await wvT.sleep(900);   // fixed-wait: the search's and the list's own re-applies (80 and 300 ms) are over
    };
    const type = async (text) => { box.value = text; await ZP.search(true); await resting(); };
    const filter = async (patch) => {
        wv._wvWithFilterWin(win, () => {
            wv._filterState = { groups: [Object.assign(wv._emptyFilterGroup(), patch)], activeGroupIndex: 0 }; wv._renderFilterBar();
            wv._applyItemsListFilter({ cascade: true, deliberate: true });
        });
        await resting();
    };
    const name = (id) => { const x = /** @type {any} */ (Zotero.Items.get(id)), p = papers.indexOf(x.topLevelItem); return p + (x.isRegularItem() ? "" : "+"); };
    /** The papers that should be shown, those shown, and what is wrong with Zotero's own rows. */
    const state = (found) => {
        const right = papers.filter((p) => !p.deleted && (!found || p._wvFound));
        const rows = rp._rows.map((r) => r.ref.id), shown = [];
        for (let i = 0, n = rp.getRowCount(); i < n; i++) { const r = rp.getRow(i); if (!r.level) shown.push(r.ref.id); }
        const list = right.filter((p) => p.itemTypeID === Zotero.ItemTypes.getID("journalArticle"));
        let parent = null;
        const astray = [];
        for (const r of rp._rows) { if (!r.level) parent = r.ref; else if (!parent || r.ref.topLevelItem.id !== parent.id) astray.push(name(r.ref.id)); }
        return {
            "not in the list": list.filter((p) => !shown.includes(p.id)).map((p) => name(p.id)), "in it by mistake": shown.filter((id) => !list.some((p) => p.id === id)).map(name),
            "gone from Zotero's rows": right.filter((p) => !rows.includes(p.id)).map((p) => name(p.id)), "twice there": rows.filter((id, i) => rows.indexOf(id) !== i).map(name), "under another paper": astray,
        };
    };
    const FINE = { "not in the list": [], "in it by mistake": [], "gone from Zotero's rows": [], "twice there": [], "under another paper": [] };
    /** `look` again and again from the start of an edit to 4.2 s after its end: with the time set before it, a save of more than that
     *  left nothing looked at, and that read as nothing selected (2027-01-01). */
    const watched = async (/** @type {() => Promise<void>} */ edit, /** @type {() => void} */ look) => {
        let end = Infinity;
        const done = edit().finally(() => { end = Date.now() + 4200; });   // fixed-wait: the last pass after an edit comes 3 s after it
        while (Date.now() < end) { look(); await wvT.sleep(40); }
        await done;
    };
    /** `how` done to one paper after another; the state after each, and every row shown by mistake in between. */
    const edits = async (found, how, which) => {
        for (const n of which) {
            const seen = new Set();
            await how(papers[n]);
            const end = Date.now() + 3600;   // fixed-wait: the last pass after an edit comes 3 s after it
            while (Date.now() < end) { for (const x of state(found)["in it by mistake"]) seen.add(x); await wvT.sleep(60); }
            assert.deepEqual(state(found), FINE, "after the edit of " + n);
            assert.deepEqual([...seen], [], "shown for a moment after the edit of " + n);
        }
    };

    before(async function () {
        made.length = 0;
        wv = wvT.plugin(); win = wvT.win(); ZP = win.ZoteroPane;
        for (const m of ["_emptyFilterGroup", "_applyItemsListFilter", "_clearAllFilters", "_wvWithFilterWin"]) wvT.method(m);
        modeBack = wvT.nativeWindows() ? Z.Prefs.getForWindow(win, MODE) : Z.Prefs.get(MODE);
        if (wvT.nativeWindows()) Z.Prefs.setForWindow(win, MODE, "fields"); else Z.Prefs.set(MODE, "fields");
        coll = new Zotero.Collection({ name: "Wv edit rows", libraryID: Zotero.Libraries.userLibraryID });
        await coll.saveTx();
        // Every other one a book; of three, one is found by its title, one by a link of its own (Zotero opens it), one not at all.
        for (let i = 0; i < 30; i++) {
            const p = await wvT.createItem(i % 2 ? "book" : "journalArticle", { title: "Wv row " + String(i).padStart(2, "0") + (i % 3 === 0 ? " " + WORD : "") });
            p.addToCollection(coll.id); await p.saveTx(); made.push(p);
            for (const k of ["one", "two"]) await Z.Attachments.linkFromURL({ url: "https://example.org/row-" + i + k, parentItemID: p.id, title: "link " + k + (i % 3 === 1 && k === "one" ? " " + WORD : "") });
            p._wvFound = i % 3 < 2;
        }
        papers = made;
        await ZP.collectionsView.selectCollection(coll.id);
        iv = ZP.itemsView; rp = iv.rowProvider; box = wvT.lib().wvViewEl(win.document, "zotero-tb-search");
        assert.isOk(await wvT.waitFor(() => rp._rows.length >= 30, 15000), "fixture: the papers are listed");
        await resting();
    });
    beforeEach(async function () {
        wv._wvWithFilterWin(win, () => wv._clearAllFilters()); await type("");
        if (wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear();
    });
    after(async function () {
        try { wv._wvWithFilterWin(win, () => wv._clearAllFilters()); await type(""); } catch (e) { Zotero.logError(/** @type {Error} */ (e)); }
        if (wvT.nativeWindows()) Z.Prefs.setForWindow(win, MODE, modeBack); else Z.Prefs.set(MODE, modeBack);
        await wvT.erase(...made);
        if (coll) await coll.eraseTx();
        await wvT.sleep(500);   // fixed-wait: the erased items' last redraws
    });

    const both = async () => { await type(WORD); await filter(JOURNAL); assert.deepEqual(state(true), FINE, "fixture: the filter over the search"); };

    it("a tag added, with a search on", async function () {
        await both();
        await edits(true, async (p) => { p.addTag("wv edit row"); await p.saveTx(); }, [0, 4, 16, 7]);
    });

    it("a title changed so that the paper moves, with a search on", async function () {
        await both();
        await edits(true, async (p) => { p.setField("title", (p.getField("title").startsWith("Zz") ? "Aa" : "Zz") + p.getField("title").slice(2)); await p.saveTx(); }, [6, 10, 12, 6]);
    });

    it("a title changed with every paper open, no search", async function () {
        await filter(JOURNAL);
        await iv.expandAllRows(); await resting();
        assert.deepEqual(state(false), FINE, "fixture: the filter alone");
        await edits(false, async (p) => { p.setField("title", (p.getField("title").startsWith("Zz") ? "Aa" : "Zz") + p.getField("title").slice(2)); await p.saveTx(); }, [8, 14, 8]);
    });

    it("many papers changed at once, as by a sync, with a search on", async function () {
        await both();
        await edits(true, async () => { await Zotero.DB.executeTransaction(async () => { for (const p of papers.slice(0, 20)) { p.addTag("wv many " + p.getTags().length); await p.save(); } }); }, [0, 1]);
    });

    it("a paper put in the trash and taken back, with a search on and without", async function () {
        const trash = async (p) => { p.deleted = !p.deleted; await p.saveTx(); };
        await both();
        await edits(true, trash, [18, 18]);
        await type("");
        await iv.expandAllRows(); await resting();
        assert.deepEqual(state(false), FINE, "fixture: the filter alone");
        await edits(false, trash, [2, 2]);
    });

    const picked = () => ZP.getSelectedItems().map((x) => name(x.id)), moved = async (p) => { p.setField("title", (p.getField("title").startsWith("Zz") ? "Aa" : "Zz") + p.getField("title").slice(2)); await p.saveTx(); };
    const place = (p) => { for (let i = 0, n = rp.getRowCount(); i < n; i++) if (rp.getRow(i).ref.id === p.id) return i; return -1; };

    // What Move to Trash, a drag and the item pane act on is the selection, by item (zoteroPane.js, getSelectedItems).
    for (const search of [true, false]) {
        it("the paper selected before an edit is the one selected all along, " + (search ? "with a search on" : "no search"), async function () {
            // Closed: the whole list's numbers are then inside the filtered one, on other papers.
            if (search) await both(); else { await iv.collapseAllRows(); await filter(JOURNAL); }
            const tagged = async (p) => { p.addTag("wv edit " + p.getTags().length); await p.saveTx(); };
            // A tag moves no row: nothing put the selection right after it, and another paper stayed selected (8 of 40 edits).
            for (const [how, chosen, edited] of /** @type {[(p: any) => Promise<void>, number, number][]} */ ([[tagged, 6, 0], [tagged, 24, 12], [tagged, 16, 16], [moved, 12, 0], [moved, 0, 12], [moved, 16, 16], [moved, 24, 6]])) {
                iv.selection.select(place(papers[chosen])); await resting();
                assert.deepEqual(picked(), [String(chosen)], "fixture: selected");
                const seen = new Set();
                await watched(() => how(papers[edited]), () => { for (const x of picked()) seen.add(x); });
                assert.deepEqual([[...seen], picked()], [[String(chosen)], [String(chosen)]], (how === tagged ? "a tag: " : "a title: ") + "chosen " + chosen + ", edited " + edited);
            }
        });
    }

    /** A paper or a file erased while it is open in the list takes the next paper's row with it: Zotero notes the open rows twice
     *  (collectionViewItemTree.jsx, `notify`; 2026-12-31). What a case made goes with every paper closed. */
    const closed = async () => { wv._wvWithFilterWin(win, () => wv._clearAllFilters()); await type(""); await ZP.itemsView.collapseAllRows(); await wvT.sleep(300); };   // fixed-wait: the list is drawn
    // A filter on files or colours over a search asks for the list once more as soon as an edit has made it anew (filter.ts,
    // `_applyItemsListFilterInner`). With no search a paper listed for what it holds was deselected by the pass after an edit.
    const RED = "#ff6666", PDFS = [0, 6, 12, 18, 24];
    for (const [what, patch] of /** @type {[string, any][]} */ ([["files", { attachmentFileType: ["attachmentPDF"] }], ["a colour", { annotationColor: [RED] }], ["notes", { itemNote: true }]])) {
        for (const search of [true, false]) it("the papers selected before an edit stay selected, a filter on " + what + (search ? " over a search" : ", no search"), async function () {
            const held = [], tagged = async (p) => { p.addTag("wv edit " + p.getTags().length); await p.saveTx(); };
            try {
                for (const n of PDFS) {
                    const f = await wvT.createTestPDFItem("wv-rows-" + n, { parentItemID: papers[n].id }), note = new Zotero.Item("note");
                    await Z.Annotations.saveFromJSON(f, { key: Z.DataObjectUtilities.generateKey(), type: "highlight", color: RED, text: "invented", comment: "", pageLabel: "1", sortIndex: "00000|000100|00000", position: { pageIndex: 0, rects: [[72, 700, 160, 715]] }, tags: [] });
                    note.libraryID = f.libraryID; note.parentID = papers[n].id; note.setNote("<p>invented</p>"); await note.saveTx();
                    held.push(f, note);
                }
                await wvT.sleep(4200);   // fixed-wait: every pass after what was made is over
                wv._wvRecentlyAddedItemIDs.clear();
                if (search) await type(WORD);
                await filter(patch);
                for (const p of papers) assert.equal(place(p) >= 0, PDFS.includes(papers.indexOf(p)), "fixture: listed, " + papers.indexOf(p));
                const tries = /** @type {[(p: any) => Promise<void>, number[], number][]} */ ([[tagged, [12], 3], [moved, [24], 9], [moved, [12, 24], 3], [tagged, [6, 18], 15]]);
                if (what === "files") tries.push([tagged, [24], 0], [moved, [12], 0], [moved, [18], 18]);
                for (const [how, chosen, edited] of tries) {
                    iv.selection.select(place(papers[chosen[0]]));
                    for (const n of chosen.slice(1)) iv.selection.toggleSelect(place(papers[n]));
                    await resting();
                    const right = chosen.map(String).sort().join(), now = () => picked().sort().join();
                    assert.equal(now(), right, "fixture: selected");
                    const seen = new Set();
                    await watched(() => how(papers[edited]), () => { seen.add(now()); });
                    assert.deepEqual([[...seen], now()], [[right], right], (how === tagged ? "a tag: " : "a title: ") + "chosen " + chosen + ", edited " + edited);
                }
            }
            finally {
                await closed(); await wvT.erase(...held);
                await wvT.sleep(4200);   // fixed-wait: every pass after the erased ones is over
            }
        });
    }

    // After an edit come the edit's own passes, and one because the list was drawn again. On a slow computer that one came first, knew of
    // no edit, and a paper listed for its file alone was no longer selected (2027-01-01). Here it comes first every time.
    const redrawFirst = async (/** @type {(before: () => number) => Promise<void>} */ then) => {
        const own = Object.getOwnPropertyDescriptor(wv, "_applyItemsListFilter"), apply = wv._applyItemsListFilter;
        let n = 0;
        wv._applyItemsListFilter = function (...a) {
            if (wv._wvInLadderPass === 0) {
                n++;
                wv._wvInLadderPass = null;
                try { apply.call(wv); }
                finally { Object.assign(wv, { _wvInLadderPass: 0, _wvLastApplySig: null, _filterApplying: false, _suppressTreeObserverUntil: 0 }); }
            }
            return apply.apply(wv, a);
        };
        try { await then(() => n); }
        finally { if (own) Object.defineProperty(wv, "_applyItemsListFilter", own); else delete wv._applyItemsListFilter; }
    };
    const FILES = { attachmentFileType: ["attachmentPDF"] }, noteOn = async (p) => { const x = new Zotero.Item("note"); x.libraryID = p.libraryID; x.parentID = p.id; x.setNote("<p>invented</p>"); await x.saveTx({ skipSelect: true }); return x; };   // else Zotero selects it, over a search
    // Over a search a paper found by its own title is no dimmed row: here these are found by a link of theirs alone.
    const LINKS = { attachmentFileType: ["attachmentWebLink"] }, found = (p) => Z.Attachments.linkFromURL({ url: "https://example.org/found", parentItemID: p.id, title: "link three " + WORD });
    for (const search of [false, true]) {
        const over = search ? " over a search" : ", no search", given = search ? [8, 14, 20] : PDFS, [beside, chosen] = given.slice(1 - Number(search));
        it("the list drawn again before the edit's own passes: the paper selected stays so while it is listed, a filter on files" + over, async function () {
            const files = [], notes = [];
            try {
                for (const n of given) files.push(search ? await found(papers[n]) : await wvT.createTestPDFItem("wv-rows-" + n, { parentItemID: papers[n].id }));
                notes.push(await noteOn(papers[beside]));
                await wvT.sleep(4200);   // fixed-wait: every pass after what was made is over
                wv._wvRecentlyAddedItemIDs.clear();
                if (search) await type(WORD);
                await filter(search ? LINKS : FILES);
                iv.selection.select(place(papers[chosen])); await resting();
                const right = [String(chosen)];
                assert.deepEqual(picked(), right, "fixture: selected");
                await redrawFirst(async (before) => {
                    // The erased note comes first: over a search Zotero makes its rows anew for an edit, not for that.
                    for (const [what, how] of /** @type {[string, () => Promise<any>][]} */ ([["a note of another paper erased", () => notes[0].eraseTx()], ["a tag on another paper", async () => { papers[0].addTag("wv redraw " + Date.now()); await papers[0].saveTx(); }],
                        ["a note added to it", async () => { notes.push(await noteOn(papers[chosen])); }], ["that note erased", () => notes[1].eraseTx()]])) {
                        const seen = new Set(), n = before();
                        await watched(how, () => { seen.add(picked().join()); });
                        assert.isAbove(before(), n, "fixture: the redraw's pass came first, " + what);
                        assert.deepEqual([[...seen], picked()], [right, right], what);
                    }
                    await watched(() => files[given.indexOf(chosen)].eraseTx(), () => {});
                    assert.deepEqual([place(papers[chosen]), picked()], [-1, []], "its file erased: not listed, not selected, and nothing in its place");
                });
            }
            finally {
                await closed(); await wvT.erase(...files, ...notes);
                await wvT.sleep(4200);   // fixed-wait: every pass after the erased ones is over
            }
        });
    }
    it("after an edit, another filter, another search or the same filter set again still take the selection off a paper listed for its file alone", async function () {
        const held = [];
        try {
            for (const n of [8, 14, 20]) held.push(await found(papers[n]));
            await wvT.sleep(4200);   // fixed-wait: every pass after what was made is over
            wv._wvRecentlyAddedItemIDs.clear();
            for (const [what, then] of /** @type {[string, () => Promise<void>][]} */ ([
                ["another filter", () => filter({ attachmentFileType: ["attachmentWebLink", "attachmentPDF"] })], ["another search", () => type(WORD.slice(0, -1))],
                ["the same filter set again", async () => {
                    wv._wvWithFilterWin(win, () => wv._clearAllFilters()); await resting();
                    iv.selection.select(place(papers[14])); await resting();
                    assert.deepEqual(picked(), ["14"], "fixture: selected, no filter");
                    await filter(LINKS);
                }]])) {
                await type(WORD); await filter(LINKS);
                iv.selection.select(place(papers[14])); await resting();
                await watched(async () => { papers[0].addTag("wv rule " + Date.now()); await papers[0].saveTx(); }, () => {});
                assert.deepEqual(picked(), ["14"], "fixture: selected after an edit, before " + what);
                await then();
                assert.deepEqual([place(papers[14]) >= 0, picked()], [true, []], what);
                wv._wvWithFilterWin(win, () => wv._clearAllFilters()); await resting();
            }
        }
        finally {
            await closed(); await wvT.erase(...held);
            await wvT.sleep(4200);   // fixed-wait: every pass after the erased ones is over
        }
    });

    it("after an edit, another collection with the same filter, and back: nothing is selected that was not chosen there, no search", async function () {
        const files = [], other = new Zotero.Collection({ name: "Wv edit rows three", libraryID: Zotero.Libraries.userLibraryID });
        const tag = async (n) => { papers[n].addTag("wv there and back " + Date.now()); await papers[n].saveTx(); };
        const go = async (c, what) => {
            const seen = new Set();
            await ZP.collectionsView.selectCollection(c.id);
            iv = ZP.itemsView; rp = iv.rowProvider; await iv.waitForLoad();
            // On a slow computer the list of before may still be there. Paper 0 has a file, and is in the first collection only.
            const shown = () => (iv.collectionTreeRows || [iv.collectionTreeRow]).some((r) => r && r.ref && r.ref.id === c.id) && place(papers[12]) >= 0 && (place(papers[0]) >= 0) === (c === coll);
            assert.isOk(await wvT.waitFor(() => shown() || null, 20000, 50), "fixture: the list of " + what);
            await watched(async () => {}, () => { seen.add(picked().join()); });
            assert.deepEqual([[12, 18, 1].map((n) => place(papers[n]) >= 0), [...seen]], [[true, true, false], [""]], what + ": the two papers with a file are listed, the book is not, nothing is selected");
        };
        try {
            await other.saveTx({ skipSelect: true });   // Zotero chooses a new collection by itself: the papers below are to be chosen in the first one
            for (const n of [1, 12, 18]) { papers[n].addToCollection(other.id); await papers[n].saveTx(); }
            for (const n of PDFS) files.push(await wvT.createTestPDFItem("wv-rows-" + n, { parentItemID: papers[n].id }));
            await wvT.sleep(4200);   // fixed-wait: every pass after what was made is over
            wv._wvRecentlyAddedItemIDs.clear();
            await filter(FILES);
            for (const [chosen, edited, to, what] of /** @type {[number, number, any, string][]} */ ([[12, 0, other, "the other collection"], [18, 12, coll, "back"], [12, 18, other, "the other one again"]])) {
                iv.selection.select(place(papers[chosen])); await resting();
                await watched(() => tag(edited), () => {});
                assert.deepEqual(picked(), [String(chosen)], "fixture: selected after an edit, before " + what);
                assert.notEqual(ZP.getSelectedCollection().id, to.id, "fixture: chosen in the collection of before " + what);
                await go(to, what);
            }
        }
        finally {
            await ZP.collectionsView.selectCollection(coll.id);
            iv = ZP.itemsView; rp = iv.rowProvider; await iv.waitForLoad(); await resting();
            await closed(); await wvT.erase(...files);
            if (other.id) await other.eraseTx();
            await wvT.sleep(4200);   // fixed-wait: every pass after the erased ones is over
        }
    });

    // Zotero takes rows out and puts them in by their numbers in the whole list, and waits once meanwhile. A pass of the filter just then would
    // select by those numbers, which are read among the rows shown afterwards: another paper. Nothing known asks for one there; here `ask` does.
    /** Paper 18 moves; `ask` is called once, while Zotero works on its rows; `soon` in the next task. Gives back the passes done within that work and by then. */
    const atWork = async (/** @type {() => void} */ ask, /** @type {() => void} */ soon = () => {}) => {
        await iv.collapseAllRows(); await filter(JOURNAL);
        iv.selection.select(place(papers[12])); await resting();
        assert.deepEqual(picked(), ["12"], "fixture: selected");
        const own = Object.getOwnPropertyDescriptor(iv, "_refreshPromise"), ownIn = Object.getOwnPropertyDescriptor(wv, "_applyItemsListFilterInner"), inner = wv._applyItemsListFilterInner;
        let promise = iv._refreshPromise, asked = 0, done = 0, within = -1, then = -1;
        /** @type {unknown} */
        let wrong = null;
        wv._applyItemsListFilterInner = function (...a) { done++; return inner.apply(this, a); };
        Object.defineProperty(iv, "_refreshPromise", { configurable: true, enumerable: true, set(p) { promise = p; }, get() {
            if (asked || !rp._wvRowsHeld) return promise;
            return { then: (/** @type {() => void} */ go) => {
                asked++; done = 0;
                try { wv._wvWithFilterWin(win, () => { wv._suppressTreeObserverUntil = 0; wv._filterApplying = false; wv._wvLastApplySig = null; ask(); }); } catch (x) { wrong = x; }
                within = done;
                // The next task: the passes that follow an edit come 350 ms after it.
                win.setTimeout(() => { then = done; try { soon(); } catch (x) { wrong = wrong || x; } }, 0);
                go();
            } };
        } });
        try {
            const seen = new Set();
            await watched(() => moved(papers[18]), () => { seen.add(picked().join()); });
            if (wrong) throw wrong;
            assert.equal(asked, 1, "fixture: asked while Zotero worked on its rows");
            assert.deepEqual([[...seen], picked()], [["12"], ["12"]], "the paper selected; passes within: " + within);
            return [within, then];
        }
        finally {
            if (own) Object.defineProperty(iv, "_refreshPromise", Object.assign({}, own, "value" in own ? { value: promise } : {})); else delete iv._refreshPromise;
            if (ownIn) Object.defineProperty(wv, "_applyItemsListFilterInner", ownIn); else delete wv._applyItemsListFilterInner;
        }
    };
    it("a pass asked while Zotero works on its rows by number waits for the end of that, and is then done once: the paper selected stays the one", async function () {
        const passes = await atWork(() => {
            wv._applyItemsListFilter();
            wv._suppressTreeObserverUntil = 0; wv._filterApplying = false;
            wv._applyItemsListFilter({ cascade: true });
        });
        assert.deepEqual(passes, [0, 1], "passes done within that work, and right after it");
        assert.deepEqual(state(false), FINE, "the list");
    });
    it("the filter switched off while Zotero works on its rows by number: the whole list is back in the next task, the paper selected stays the one", async function () {
        let shown = null;
        await atWork(() => wv._clearAllFilters(), () => { shown = [!!rp._wvOrigGetRow, rp.getRowCount(), rp._rows.length]; });
        assert.deepEqual(shown, [false, rp._rows.length, rp._rows.length], "in the next task: still narrowed, the rows shown, Zotero's rows");
        const tops = Array.from({ length: rp.getRowCount() }, (_, n) => rp.getRow(n)).filter((r) => !r.level).map((r) => name(r.ref.id)).sort();
        assert.deepEqual(tops, papers.filter((p) => !p.deleted).map((p) => name(p.id)).sort(), "every paper is listed");
    });

    // The repair above puts the selection right each time Zotero makes its rows anew. What is drawn meanwhile is none of its business.
    it("another collection, another search, no search, a paper added: a filter on files draws its papers, none goes missing meanwhile", async function () {
        const files = [], other = new Zotero.Collection({ name: "Wv edit rows two", libraryID: Zotero.Libraries.userLibraryID });
        const num = (s) => { const m = /row (\d\d)/.exec(s || ""); return m ? Number(m[1]) : null; };
        const listed = () => { iv = ZP.itemsView; rp = iv.rowProvider; const out = []; for (let i = 0, n = rp.getRowCount(); i < n; i++) { const r = rp.getRow(i); if (r && r.ref && !r.level) out.push(num(r.ref.getField("title"))); } return out.sort((a, b) => a - b); };
        const seenRows = () => Array.from(ZP.itemsView.domEl.querySelectorAll('.row[id*="-row-"]')).filter((e) => e.getBoundingClientRect().height)
            .map((e) => num((e.querySelector(".cell.title .cell-text") || e.querySelector(".cell.title") || e).textContent)).filter((n) => n !== null);
        let more = null;
        await other.saveTx();
        try {
            for (const n of PDFS) files.push(await wvT.createTestPDFItem("wv-rows-" + n, { parentItemID: papers[n].id }));
            for (const n of [0, 1, 6, 7]) { papers[n].addToCollection(other.id); await papers[n].saveTx(); }
            const turns = /** @type {[string, () => Promise<any>, number[]][]} */ ([
                ["another collection", () => ZP.collectionsView.selectCollection(other.id), [0, 6]],
                // The words together: 12 alone is also in the clock's digits, which other cases put in tags.
                ["another search", async () => { box.value = '"row 12" ' + WORD; await ZP.search(true); }, [12]],
                ["no search", async () => { box.value = ""; await ZP.search(true); }, PDFS],
                ["a paper added", async () => {
                    more = await wvT.createItem("journalArticle", { title: "Wv row 77 " + WORD }); more.addToCollection(coll.id); await more.saveTx();
                    files.push(await wvT.createTestPDFItem("wv-rows-77", { parentItemID: more.id }));
                }, [...PDFS, 77]],
            ]);
            for (const [what, act, right] of turns) {
                wv._wvWithFilterWin(win, () => wv._clearAllFilters());
                await ZP.collectionsView.selectCollection(coll.id); await type(WORD);
                wv._wvRecentlyAddedItemIDs.clear();
                await filter({ attachmentFileType: ["attachmentPDF"] });
                assert.deepEqual(listed(), PDFS, "fixture: before " + what);
                iv.selection.select(place(papers[12])); await resting();
                const seen = [], stay = PDFS.filter((n) => right.includes(n));
                let on = true;
                const look = () => { if (!on) return; const s = seenRows().sort((a, b) => a - b).join(); if (s !== seen[seen.length - 1]) seen.push(s); win.requestAnimationFrame(look); };
                win.requestAnimationFrame(look);
                await act();
                await wvT.sleep(4200);   // fixed-wait: every pass after a change is over
                on = false;
                assert.deepEqual(listed(), right, what + ": the list at the end; drawn: " + seen.join(" | "));
                // Another collection is drawn once it is loaded: empty before that is Zotero's own.
                if (what !== "another collection") assert.deepEqual(seen.filter((s) => stay.some((n) => !s.split(",").includes(String(n)))), [], what + ": papers gone for a moment; drawn: " + seen.join(" | "));
            }
        }
        finally {
            await closed(); if (more) await more.eraseTx();
            await wvT.erase(...files.filter((f) => Zotero.Items.exists(f.id)));
            await ZP.collectionsView.selectCollection(coll.id);
            await other.eraseTx();
            iv = ZP.itemsView; rp = iv.rowProvider; await resting();
        }
    });

    it("the selected paper put in the trash: no paper the filter hides is selected after it", async function () {
        const list = () => new Set(Array.from({ length: rp.getRowCount() }, (_, i) => name(rp.getRow(i).ref.id)));
        for (const search of [true, false]) {
            if (search) await both(); else { await type(""); await filter(JOURNAL); }
            const p = papers[12], wrong = new Set(), end = Date.now() + 4200;   // fixed-wait: the last pass after an edit comes 3 s after it
            iv.selection.select(place(p)); await resting();
            assert.deepEqual(picked(), ["12"], "fixture: selected");
            const right = list();
            p.deleted = true; await p.saveTx();
            while (Date.now() < end) { for (const x of picked()) if (!right.has(x)) wrong.add(x); await wvT.sleep(40); }
            const last = picked();
            p.deleted = false; await p.saveTx(); await resting();
            assert.deepEqual([[...wrong], last.filter((x) => !right.has(x) || x === "12")], [[], []], search ? "with a search on" : "no search");
        }
    });

    // Zotero may put another array of the same rows in place with no change of an item to tell of it, and draw it.
    const anew = async () => { rp._rows = rp._rows.slice(); iv.tree.invalidate(); await wvT.sleep(150); };   // fixed-wait: the list is drawn
    /** The titles drawn, and those of the rows the list says stand there. */
    const drawn = () => {
        const l = Array.from(iv.domEl.querySelectorAll('.row[id*="-row-"]')).filter((e) => e.getBoundingClientRect().height)
            .map((e) => [Number((/-row-(\d+)$/.exec(e.id) || [])[1]), (e.querySelector(".cell.title .cell-text") || e.querySelector(".cell.title") || e).textContent.trim()]);
        return [l.map((x) => x[1]), l.map(([i]) => (i < rp.getRowCount() ? rp.getRow(i).ref.getDisplayTitle() : "no such row"))];
    };
    for (const [who, act] of /** @type {[string, () => Promise<void>][]} */ ([
        ["an apply", async () => { await anew(); wv._wvWithFilterWin(win, () => wv._applyItemsListFilter({ cascade: false })); await resting(); }],
        ["the repair after a turned away apply", async () => { await anew(); wv._wvWithFilterWin(win, () => wv._wvStaleKeepRepair(win)); await resting(); }],
        ["a later pass after an edit", async () => {
            papers[8].addTag("wv edit anew"); await papers[8].saveTx();
            await wvT.sleep(650);   // fixed-wait: the first pass (350 ms) is over, the next ones are not
            await anew();
            await wvT.sleep(3400);   // fixed-wait: the last pass comes 3 s after the edit
        }],
    ])) {
        it("the same rows in another array: " + who + " puts the filter's list back", async function () {
            await filter(JOURNAL); assert.deepEqual(state(false), FINE, "fixture: the filter alone");
            await act();
            assert.deepEqual(state(false), FINE);
            const [seen, said] = drawn();
            assert.isAbove(seen.length, 3, "fixture: rows are drawn");
            assert.deepEqual(seen, said, "drawn as listed");
        });
    }

    it("two changes told at the same time", async function () {
        await filter(JOURNAL);
        await iv.expandAllRows(); await resting();
        for (const pair of [[8, 14], [2, 20], [26, 4]]) {
            await Promise.all(pair.map((n) => Z.Notifier.trigger("modify", "item", [papers[n].id], {})));
            assert.deepEqual(state(false), FINE, "at once: " + pair);
            await resting();
            assert.deepEqual(state(false), FINE, "and later: " + pair);
        }
    });

    it("a collection erased from the trash takes nothing else out of the list", async function () {
        const gone = new Zotero.Collection({ name: "Wv edit rows gone", libraryID: Zotero.Libraries.userLibraryID }), some = [2, 3, 8, 14].map((n) => papers[n]);
        await gone.saveTx();
        try {
            /** @type {any} */ (gone).deleted = true; await gone.saveTx();
            for (const p of some) { p.deleted = true; await p.saveTx(); }
            await ZP.collectionsView.selectByID("T" + Zotero.Libraries.userLibraryID);
            iv = ZP.itemsView; rp = iv.rowProvider;
            const ids = () => rp._rows.map((r) => r.id);
            assert.isOk(await wvT.waitFor(() => (some.every((p) => ids().includes(p.id)) ? true : null), 15000), "fixture: the trash");
            await iv.expandAllRows(); await filter(JOURNAL);
            assert.isTrue(ids().includes("C" + gone.id), "fixture: the collection is listed");
            const rest = ids().filter((id) => id !== "C" + gone.id).sort();
            await gone.eraseTx();
            assert.isOk(await wvT.waitFor(() => (ids().includes("C" + gone.id) ? null : true), 8000), "it goes");
            assert.deepEqual(ids().sort(), rest);
        }
        finally {
            for (const p of some) if (p.deleted) { p.deleted = false; await p.saveTx(); }
            if (Zotero.Collections.get(gone.id)) await gone.eraseTx();
            await ZP.collectionsView.selectCollection(coll.id);
            iv = ZP.itemsView; rp = iv.rowProvider; await resting();
        }
    });

    it("a click some time after an edit selects the paper drawn there, and it stays selected", async function () {
        await both();
        for (const [edited, wait] of [[0, 0], [12, 150], [6, 300], [18, 450], [0, 800], [12, 1500]]) {
            await moved(papers[edited]);
            await wvT.sleep(wait);   // fixed-wait: the moment of the click is what is tried
            const said = (e) => (e.querySelector(".cell.title .cell-text") || e.querySelector(".cell.title") || e).textContent.trim();
            const rows = Array.from(iv.domEl.querySelectorAll('.row[id*="-row-"]')).filter((e) => e.getBoundingClientRect().height && /^.. row \d\d/.test(said(e))), row = rows[Math.floor(rows.length / 2)];
            assert.isOk(row, "fixture: a drawn paper");
            const text = said(row), box = row.getBoundingClientRect();
            for (const what of ["mousedown", "mouseup", "click"]) row.dispatchEvent(new win.MouseEvent(what, { bubbles: true, cancelable: true, button: 0, clientX: box.left + 60, clientY: box.top + box.height / 2, view: win }));
            const now = () => ZP.getSelectedItems().map((x) => x.getDisplayTitle());
            assert.deepEqual(now(), [text], wait + " ms after the edit: the paper drawn there");
            await wvT.sleep(4200);   // fixed-wait: every pass after the edit is over
            assert.deepEqual(now(), [text], wait + " ms after the edit, and later");
        }
    });

    /** The papers drawn, top to bottom: [the row, its number, the paper]. */
    const papersDrawn = () => Array.from(iv.domEl.querySelectorAll('.row[id*="-row-"]')).filter((e) => e.getBoundingClientRect().height)
        .map((e) => [e, Number(e.id.replace(/^.*-row-/, "")), papers.find((p) => p.getDisplayTitle() === (e.querySelector(".cell.title .cell-text") || e).textContent.trim())])
        .filter((x) => x[2]).sort((x, y) => x[1] - y[1]);
    const pressOn = (row) => { const at = row.getBoundingClientRect(); for (const what of ["mousedown", "mouseup", "click"]) row.dispatchEvent(new win.MouseEvent(what, { bubbles: true, cancelable: true, button: 0, clientX: at.left + 60, clientY: at.top + at.height / 2, view: win })); };
    /** Paper 12 selected among the papers with a PDF that a search finds; `then` does the rest. */
    const withFiles = async (then, patch = { attachmentFileType: ["attachmentPDF"] }) => {
        const files = [], first = papers[0];
        try {
            for (const n of PDFS) {
                const f = await wvT.createTestPDFItem("wv-rows-" + n, { parentItemID: papers[n].id }); files.push(f);
                await Z.Annotations.saveFromJSON(f, { key: Z.DataObjectUtilities.generateKey(), type: "highlight", color: RED, text: "invented", comment: "", pageLabel: "1", sortIndex: "00000|000100|00000", position: { pageIndex: 0, rects: [[72, 700, 160, 715]] } });
            }
            first.setField("title", "Aa row 00 " + WORD); await first.saveTx();
            await wvT.sleep(4200);   // fixed-wait: every pass after what was made is over
            wv._wvRecentlyAddedItemIDs.clear();
            await type(WORD); await filter(patch);
            iv.selection.select(place(papers[12])); await resting();
            papers[3].addTag("wv edit click " + Date.now()); await papers[3].saveTx();
            await wvT.sleep(4200);   // fixed-wait: the last pass after an edit comes 3 s after it
            assert.deepEqual(picked(), ["12"], "fixture: selected");
            iv.ensureRowIsVisible(0); await wvT.sleep(150);   // fixed-wait: the list is drawn
            await then();
        }
        finally {
            await closed(); await wvT.erase(...files);
            await wvT.sleep(4200);   // fixed-wait: every pass after the erased ones is over
        }
    };
    // The filter's numbers are off meanwhile: the number of a row further down named another paper than the one on the screen.
    for (const [what, which] of /** @type {[string, number[]][]} */ ([["the first row", [0]], ["a row further down", [-1]], ["one further down, then another", [-1, 1]]])) {
        it("a row clicked while the filter asks Zotero for the search once more is the one selected, at once and later: " + what, async function () {
            await withFiles(async () => {
                const load = iv.waitForLoad, own = Object.prototype.hasOwnProperty.call(iv, "waitForLoad");
                let asked = 0;
                try {
                    iv.waitForLoad = async function (...args) { asked++; await wvT.sleep(400); return load.apply(iv, args); };   // fixed-wait: a list slow to come
                    const done = iv.setFilter("search", WORD);
                    await wvT.sleep(100);   // fixed-wait: the click comes in between
                    let paper = /** @type {any} */ (null);
                    // One click: that paper. A second one: that paper, or nothing, never another. The first click makes Zotero draw some rows
                    // again; what such a row shows is not known then, and a click on it selects nothing (Zotero 11.0.1, 2026-12-31).
                    const right = (when) => { const now = picked().join(), want = name(paper.id); if (which.length > 1 && !now) return; assert.equal(now, want, when); };
                    for (const n of which) {
                        const rows = papersDrawn().filter((x) => x[2] !== papers[12] && x[2] !== paper), [row, number, shown] = rows.at(n);
                        if (!paper) assert.equal(rp._rows[number].ref.id === shown.id, n === 0, "fixture: Zotero's own row of that number");
                        paper = shown;
                        pressOn(row);
                        if (n === which[0]) assert.deepEqual(picked(), [name(paper.id)], "the first click"); else right("the second click");
                        assert.equal(asked, 1, "the search still under way");
                    }
                    await done; await resting();
                    right("and later");
                }
                finally { if (own) iv.waitForLoad = load; else delete iv.waitForLoad; }
            });
        });
    }
    // Zotero alone puts the row of before back over the paper clicked, once its rows are made.
    const edit = (n) => { papers[n].addTag("wv edit anew " + Date.now()); return papers[n].saveTx(); };
    for (const [what, ask, how, stays] of /** @type {[string, () => Promise<any>, (row: any, paper: any) => any, boolean][]} */ ([
        ["clicked while Zotero makes its rows anew", () => edit(3), (row) => pressOn(row), true],
        ["clicked while the paper selected before is itself edited", () => edit(12), (row) => pressOn(row), true],
        ["selected by item while Zotero makes its rows anew", () => edit(3), (_row, paper) => ZP.selectItem(paper.id), true],
        ["clicked during the first of two changes", () => edit(3), async (row) => { pressOn(row); await wvT.sleep(40); void edit(9); }, true],
        ["clicked during the second of two changes", async () => { void edit(3); await wvT.sleep(60); await edit(9); }, (row) => pressOn(row), true],
        ["clicked while Zotero makes its rows anew, and gone to the Trash from elsewhere", () => edit(3), async (row, paper) => { pressOn(row); await wvT.sleep(40); paper.deleted = true; void paper.saveTx(); }, false],
    ])) {
        it("a paper " + what + (stays ? " stays the one selected" : ": nothing is selected, not the paper of before"), async function () {
            await withFiles(async () => {
                const list = iv.collectionTreeRows[0], own = Object.getOwnPropertyDescriptor(list, "getItems"), get = list.getItems;
                let paper = null;
                try {
                    list.getItems = async function (...args) { await wvT.sleep(400); return get.apply(this, args); };   // fixed-wait: a list slow to come
                    const saved = ask();
                    await wvT.sleep(150);   // fixed-wait: the choice comes in between
                    const rows = papersDrawn().filter((x) => x[2] !== papers[12]), last = rows[rows.length - 1];
                    paper = last[2];
                    await how(last[0], paper);
                    assert.deepEqual(picked(), [name(paper.id)], "chosen");
                    await saved; await wvT.sleep(4600);   // fixed-wait: every pass after the edits is over
                    assert.deepEqual(picked(), stays ? [name(paper.id)] : [], "and later");
                }
                finally {
                    if (own) Object.defineProperty(list, "getItems", own); else delete list.getItems;
                    if (paper && paper.deleted) { paper.deleted = false; await paper.saveTx(); }
                }
            });
        });
    }
    it("a paper clicked while Zotero still waits for the item pane, after a selection by item, stays the one selected", async function () {
        await withFiles(async () => {
            const own = Object.getOwnPropertyDescriptor(iv, "waitForSelect"), wait = iv.waitForSelect;
            try {
                iv.waitForSelect = async function (...args) { await wait.apply(iv, args); await wvT.sleep(400); };   // fixed-wait: an item pane slow to come
                const rows = papersDrawn().filter((x) => x[2] !== papers[12]), asked = rows[0][2], clicked = rows[rows.length - 1][2];
                const done = ZP.selectItem(asked.id);
                await wvT.sleep(150);   // fixed-wait: the click comes in between
                assert.deepEqual(picked(), [name(asked.id)], "selected by item");
                pressOn(papersDrawn().find((x) => x[2] === clicked)[0]);
                assert.deepEqual(picked(), [name(clicked.id)], "clicked");
                await done; await resting();
                assert.deepEqual(picked(), [name(clicked.id)], "and later");
                // An empty list asks for nothing.
                await iv.selectItems([]); await resting();
                assert.deepEqual(picked(), [name(clicked.id)], "nothing asked");
            }
            finally { if (own) Object.defineProperty(iv, "waitForSelect", own); else delete iv.waitForSelect; }
        });
    });

    it("a selection by item under a filter leaves nobody waiting for a choice and no listener more, also when it fails", async function () {
        await withFiles(async () => {
            const own = Object.getOwnPropertyDescriptor(iv, "waitForSelect"), wait = iv.waitForSelect, dom = iv.domEl, on = [];
            let began = 0, waited = 0;
            const KINDS = ["mousedown", "mouseup", "contextmenu", "keydown"];
            dom.addEventListener = function (type, f, how) { if (how === true && KINDS.includes(type)) { began++; on.push([type, f]); } return Object.getPrototypeOf(this).addEventListener.call(this, type, f, how); };
            dom.removeEventListener = function (type, f, how) { const i = on.findIndex((x) => x[0] === type && x[1] === f); if (how === true && i >= 0) on.splice(i, 1); return Object.getPrototypeOf(this).removeEventListener.call(this, type, f, how); };
            try {
                const rows = papersDrawn();
                assert.isAtLeast(rows.length, 4, "fixture: papers drawn");
                assert.equal(Object.keys(dom._wvListen || {}).filter((k) => k.startsWith("filterHand:")).length, 4, "the list is listened to once");
                iv.waitForSelect = function (...args) { waited = Math.max(waited, rp._wvWaits || 0); return wait.apply(iv, args); };
                for (const x of rows.slice(0, 4)) { await ZP.selectItem(x[2].id); assert.deepEqual(picked(), [name(x[2].id)]); }
                assert.isAtLeast(waited, 1, "fixture: a choice was waited for");
                assert.deepEqual([rp._wvWaits || 0, began, on.length], [0, 0, 0], "left after four selections");
                iv.waitForSelect = async function (...args) { await wait.apply(iv, args); throw new Error("made up"); };
                let failed = "";
                try { await iv.selectItems([rows[0][2].id]); } catch (e) { failed = /** @type {Error} */ (e).message; }
                assert.equal(failed, "made up", "fixture: it failed");
                assert.deepEqual([rp._wvWaits || 0, began, on.length], [0, 0, 0], "left after one that failed");
                assert.deepEqual(picked(), [name(rows[0][2].id)], "and what was asked is selected");
            }
            finally {
                delete dom.addEventListener; delete dom.removeEventListener;
                if (own) Object.defineProperty(iv, "waitForSelect", own); else delete iv.waitForSelect;
            }
        });
    });
    it("a double click while a search is looked up opens the paper its row shows", async function () {
        await withFiles(async () => {
            const load = iv.waitForLoad, own = Object.prototype.hasOwnProperty.call(iv, "waitForLoad"), opened = [];
            const openOwn = Object.getOwnPropertyDescriptor(ZP, "onItemTreeActivate");
            try {
                ZP.onItemTreeActivate = (_e, items) => { opened.push(items.map((x) => x.id)); };   // nothing is really opened
                iv.waitForLoad = async function (...args) { await wvT.sleep(400); return load.apply(iv, args); };   // fixed-wait: a list slow to come
                // The filter's numbers are off from the search asked to Zotero's rows made: a click after a set time met them on or off by
                // the machine's speed, and was right without the repair when they were on (2027-01-01). Nothing waits up to the last event.
                const done = iv.setFilter("search", WORD);
                assert.isOk(await wvT.waitFor(() => !rp._wvOrigGetRow || null, 5000, 5), "fixture: the filter's numbers go off");
                assert.isNotOk(rp._wvOrigGetRow, "fixture: they are off as the click comes");
                const [row, number, paper] = papersDrawn().filter((x) => x[2] !== papers[12]).at(-1);
                assert.notEqual(rp._rows[number].ref.id, paper.id, "fixture: Zotero's own row of that number is another one");
                for (const [what, detail] of /** @type {[string, number][]} */ ([["mousedown", 1], ["mouseup", 1], ["click", 1], ["mousedown", 2], ["mouseup", 2], ["click", 2], ["dblclick", 2]])) {
                    const at = win.document.getElementById(row.id) || row, b = at.getBoundingClientRect();
                    at.dispatchEvent(new win.MouseEvent(what, { bubbles: true, cancelable: true, button: 0, detail, clientX: b.left + 60, clientY: b.top + b.height / 2, view: win }));
                }
                assert.isNotOk(rp._wvOrigGetRow, "fixture: and still off at its end");
                assert.deepEqual(opened, [[paper.id]], "opened");
                assert.deepEqual(picked(), [name(paper.id)], "and selected");
                await done; await resting();
            }
            finally {
                if (openOwn) Object.defineProperty(ZP, "onItemTreeActivate", openOwn); else delete ZP.onItemTreeActivate;
                if (own) iv.waitForLoad = load; else delete iv.waitForLoad;
            }
        });
    });
    for (const [how, key, step] of /** @type {[string, string, number][]} */ ([["down", "ArrowDown", 1], ["up", "ArrowUp", -1]])) {
        for (const looked of [true, false]) {
            it("the row reached by the arrow " + how + " while " + (looked ? "a search is looked up" : "Zotero makes its rows anew") + " stays the one selected, the next one on the screen", async function () {
                await withFiles(async () => {
                    const host = looked ? iv : iv.collectionTreeRows[0], m = looked ? "waitForLoad" : "getItems", own = Object.getOwnPropertyDescriptor(host, m), native = host[m];
                    const want = rp.getRow(place(papers[12]) + step).ref.id;
                    try {
                        host[m] = async function (...args) { await wvT.sleep(400); return native.apply(this, args); };   // fixed-wait: a list slow to come
                        const done = looked ? iv.setFilter("search", WORD) : edit(3);
                        await wvT.sleep(150);   // fixed-wait: the key comes in between
                        iv.domEl.querySelector(".virtualized-table").dispatchEvent(new win.KeyboardEvent("keydown", { key, code: key, bubbles: true, cancelable: true }));
                        await wvT.sleep(80);   // fixed-wait: Zotero steps in the next frame
                        assert.deepEqual(ZP.getSelectedItems().map((x) => x.id), [want], "reached");
                        await done; await wvT.sleep(4600);   // fixed-wait: every pass after it is over
                        assert.deepEqual(ZP.getSelectedItems().map((x) => x.id), [want], "and later");
                    }
                    finally { if (own) Object.defineProperty(host, m, own); else delete host[m]; }
                });
            });
        }
    }
    // No search: Zotero puts the new row in by itself, and waits before it sorts.
    it("a paper clicked while Zotero sorts in one added from elsewhere, a filter on and no search, is the one selected, or nothing is", async function () {
        const own = Object.getOwnPropertyDescriptor(iv, "_ensureSortContextReady"), ready = iv._ensureSortContextReady;
        let asked = 0, added = null;
        try {
            await filter(JOURNAL); iv.selection.select(place(papers[12])); iv.ensureRowIsVisible(0); await resting();
            assert.deepEqual(picked(), ["12"], "fixture: selected");
            iv._ensureSortContextReady = async function (...args) { asked++; await wvT.sleep(400); return ready.apply(this, args); };   // fixed-wait: a sort slow to come
            added = new Zotero.Item("journalArticle"); added.libraryID = papers[0].libraryID; added.setField("title", "Aa invented"); added.addToCollection(coll.id);
            const saved = added.saveTx({ skipSelect: true });
            assert.isOk(await wvT.waitFor(() => asked || null, 8000, 10), "fixture: Zotero waits to sort");
            await wvT.sleep(60);   // fixed-wait: the click comes in between
            const [row, , paper] = papersDrawn().filter((x) => x[2] !== papers[12]).at(-1), right = [[], [name(paper.id)]].map((x) => x.join());
            pressOn(row);
            assert.include(right, picked().join(), "at once");
            await saved; await wvT.sleep(4600);   // fixed-wait: every pass after what was added is over
            assert.include(right, picked().join(), "and later");
        }
        finally {
            if (own) Object.defineProperty(iv, "_ensureSortContextReady", own); else delete iv._ensureSortContextReady;
            if (added && added.id) { await wvT.erase(added); await wvT.sleep(4200); }   // fixed-wait: every pass after the erased one is over
        }
    });
    // The list of before stays on the screen until Zotero says that it loads.
    it("a paper clicked in the list of before, another collection just chosen, a filter on: that paper is selected, or nothing is", async function () {
        const other = new Zotero.Collection({ name: "Wv edit rows two", libraryID: Zotero.Libraries.userLibraryID });
        let asked = 0, own, native = null;
        try {
            await other.saveTx({ skipSelect: true });   // Zotero chooses a new collection by itself: the one of before has to stay
            await Zotero.DB.executeTransaction(async () => { await other.addItems([0, 2, 6, 12, 18, 24].map((n) => papers[n].id)); });
            await wvT.sleep(4200);   // fixed-wait: every pass after that change is over
            await filter(JOURNAL); iv.selection.select(place(papers[12])); iv.ensureRowIsVisible(0); await resting();
            assert.deepEqual(picked(), ["12"], "fixture: selected");
            assert.equal(ZP.getSelectedCollection().id, coll.id, "fixture: the collection of before is still the one chosen");
            own = Object.getOwnPropertyDescriptor(iv, "setId"); native = iv.setId;
            iv.setId = async function (...args) { asked++; await wvT.sleep(400); return native.apply(this, args); };   // fixed-wait: a list slow to come
            const chosen = ZP.collectionsView.selectCollection(other.id);
            assert.isOk(await wvT.waitFor(() => asked || null, 8000, 10), "fixture: the other collection is asked for");
            await wvT.sleep(60);   // fixed-wait: the click comes in between
            const drawn = papersDrawn().filter((x) => x[2] !== papers[12]);
            assert.isAbove(drawn.length, 0, "fixture: the list of before is still there");
            const [row, , paper] = drawn.at(-1), right = [[], [name(paper.id)]].map((x) => x.join());
            pressOn(row);
            assert.include(right, picked().join(), "at once");
            await chosen; await iv.waitForLoad(); await resting(); await wvT.sleep(1000);   // fixed-wait: every pass after it is over
            assert.include(right, picked().join(), "and later");
        }
        finally {
            if (native) { if (own) Object.defineProperty(iv, "setId", own); else delete iv.setId; }
            await ZP.collectionsView.selectCollection(coll.id);
            iv = ZP.itemsView; rp = iv.rowProvider; await resting();
            if (other.id) await other.eraseTx();
        }
    });
    // What is added has not the word searched, or not the colour: hidden, it cannot be selected, and the paper was what Delete took.
    for (const [what, patch] of /** @type {[string, any][]} */ ([["a note, a filter on a colour", { annotationColor: [RED] }], ["a file, a filter on files", { attachmentFileType: ["attachmentPDF"] }]])) {
        it("something added to the paper selected, under a filter and a search: it is selected, or nothing, never the paper: " + what, async function () {
            let added = null;
            try {
                await withFiles(async () => {
                    if (patch.annotationColor) { added = new Zotero.Item("note"); added.libraryID = papers[12].libraryID; added.parentID = papers[12].id; added.setNote("<p>invented</p>"); await added.saveTx(); }
                    else added = await wvT.createTestPDFItem("wv-rows-added", { parentItemID: papers[12].id });
                    await wvT.sleep(4600);   // fixed-wait: every pass after what was added is over
                    assert.include([[], [added.id]].map((x) => x.join()), ZP.getSelectedItems().map((x) => x.id).join());
                }, patch);
            }
            finally { if (added) await wvT.erase(added); }
        });
    }
});
