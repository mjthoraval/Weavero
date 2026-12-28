/* global describe, it, before, after, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// The Publications get all, popwin140 cut 2 (MJT 2026-12-22 08:03, "Wildcard: Publications gets all", on the page's
// "Show All in the Items List": "the publications pane is doing the job ... the search seem too general to be useful
// for names like Zhang"). 1. The list holds, after OpenAlex's works, your items found by the author's name that none
// of them holds -- the set the overview counts with the others (scope140) --, each marked "Not in OpenAlex", and
// the chips over the overview count them. 2. Several rows at once (issue #86): the item pane says how many, the right-click menu's
// Show in Library selects them in the items list (Zotero's ZoteroPane.selectItems), Space toggles one. 3. No Show All
// in the Items List any more.

describe("Weavero — Researchers: the Publications list your items by name, several rows at once", function () {
    this.timeout(120000);
    let wv, win, rec;
    const made = [];
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    const W = (i) => "W8814100" + i;
    const probe = () => wv._wvPeopleWtProbe(win);
    const pids = () => { const p = probe(); return p ? p.ids.slice().sort() : null; };
    const host = () => q("[data-wv-pp-works='openalex'] .wv-pp-wtable");
    const rowOf = (id) => { const h = host(); return h ? h.querySelector(".row[data-wv-pp-work='" + id + "']") : null; };
    // The list draws the rows in view only: scrolled down until `id`'s is (a low window holds three of the six).
    const drawn = async (id) => {
        // The page drawn again has no table for a moment (Zotero's comes with React's next turn).
        const b = await wvT.waitFor(() => host() && host().querySelector(".virtualized-table-body"), 8000, 20);
        if (!b) return null;
        for (let top = 0; top <= b.scrollHeight; top += 40) {
            b.scrollTop = top;
            const r = await wvT.waitFor(() => rowOf(id), 200, 20);
            if (r) return r;
        }
        return null;
    };
    const vt = () => { const h = host(); return h ? h.querySelector(".virtualized-table") : null; };
    const ip = () => q("[data-wv-pp-sec='works'] .wv-pp-ip");
    const ov = (sel) => q("[data-wv-pp-track='main'] [data-wv-pp-libitems] " + sel);
    const bar = (y) => ov(".wv-pp-wkslot[data-wv-pp-year='" + y + "'] .wv-pp-whit");
    const chip = (name) => ov(".wv-pp-cochip[data-wv-pp-coauthor='" + name + "']");
    const click = async (el) => {
        const ew = el.ownerDocument.defaultView;
        el.dispatchEvent(new ew.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, view: ew }));
        await wvT.sleep(60);   // fixed-wait: React draws the table's rows.
    };
    const key = async (k) => { await wvT.waitFor(() => vt(), 8000, 20); vt().focus(); vt().dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true })); await wvT.sleep(40); };   // fixed-wait: React.
    const clear = () => { const v = wv._wvPeopleViewOf(win); if (v && v.wk) { v.wk.inc = {}; v.wk.exc = {}; v.wk.q = ""; } if (v) v.wsel = null; wv._wvPeopleTabRender(win); };
    // The by-name rows: "item-<id>" (people.ts _wvPeopleWorksByName), one per paper.
    const extraIds = () => [made[2], made[4]].map((it) => "item-" + it.id);
    const pageReady = async () => {
        assert.isOk(await wvT.waitFor(() => (q("[data-wv-pp-record='" + rec.id + "']") && ov(".wv-pp-cochip") && bar(2021) && pids() && pids().length === 6 && host() ? true : null), 15000, 50), "the page drawn: " + JSON.stringify(pids()));
    };

    before(async function () {
        made.length = 0;   // a rerun alone runs this again: the first pass's are erased
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvPeopleTabRender", "_wvPeopleRootOf", "_wvPeopleCacheWrite", "_wvPeopleWtProbe",
            "_wvPeopleWtSelect", "_wvPeopleWtContext", "_wvPeopleWtShowInLib", "_wvPeopleItemsByName", "_wvPeopleWorksByName", "_wvPeopleLibIndexBuild",
            "_wvPeopleViewOf"]) wvT.method(m);
        win = Zotero.getMainWindow();
        const L = Zotero.Libraries.userLibraryID;
        const item = async (title, year, journal, doi, co) => {
            const it = new Zotero.Item("journalArticle");
            it.libraryID = L;
            it.setField("title", title);
            it.setField("date", String(year));
            it.setField("publicationTitle", journal);
            if (doi) it.setField("DOI", doi);
            it.setCreators([{ creatorType: "author", lastName: "Pallis", firstName: "Uma" }, ...co.map(([l, f]) => ({ creatorType: "author", lastName: l, firstName: f }))]);
            await it.saveTx();
            made.push(it);
            return it;
        };
        // 0, 1: OpenAlex's works W1, W2 (their DOIs); 2, 3: one paper OpenAlex lacks, two copies (no DOI, the same title
        // and year: one row); 4: another, with its own DOI and a co-author of its own.
        await item("WV-TEST pa ripples", 2020, "Journal of Fluid Mechanics", "10.5555/wv-pa-1", [["Bee", "Ze"]]);
        await item("WV-TEST pa crowns", 2022, "Physical Review Fluids", "10.5555/wv-pa-2", [["Bee", "Ze"]]);
        await item("WV-TEST pa lab notes", 2021, "WV-TEST Notes", "", []);
        await item("WV-TEST pa lab notes", 2021, "WV-TEST Notes", "", []);
        await item("WV-TEST pa thesis chapter", 2023, "WV-TEST Theses", "10.5555/wv-pa-x", [["Rho", "Kai"]]);
        if (wv._wvRefsIx) {
            await wvT.waitFor(() => (wv._wvRefsFlushT || (wv._wvRefsPending && wv._wvRefsPending.size) ? true : null), 3000, 20);
            await wv._wvRefsFlush();
        }
        rec = await wv._wvPeopleCreate("Pallis", "Uma");
        rec.check = false;
        await wv._wvPeopleSave([rec]);
        const work = (i, title, year, v, authors) => ({ id: W(i), doi: "10.5555/wv-pa-" + i, title, year, venue: v, authors, nAuthors: authors.length, type: "journalArticle", volume: "", issue: "", pages: "", cited: i });
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-22T07:00:00.000Z", raw: {}, worksCount: 4, works: [
            work(1, "WV-TEST pa ripples", 2020, "Journal of Fluid Mechanics", ["Uma Pallis", "Ze Bee"]),
            work(2, "WV-TEST pa crowns", 2022, "Physical Review Fluids", ["Uma Pallis", "Ze Bee"]),
            work(3, "WV-TEST pa sprays", 2019, "Physical Review Fluids", ["Uma Pallis"]),
            work(4, "WV-TEST pa foams", 2018, "Soft Matter", ["Uma Pallis"]),
        ] });
        await wv._wvPeopleLibIndexBuild();
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        await pageReady();
    });

    after(async function () {
        try { clear(); } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        await wvT.erase(...made);
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    /** Zotero.Items.get throws for `ids`, as for a group library's items not loaded yet, until `go()` (`fail()`: its load
     *  fails). */
    const unloaded = (ids) => {
        const mine = new Set(ids), get = Zotero.Items.get, failed = wv._wvPpWorksLoadFailed;
        const st = { loads: 0, go: null, fail: null, loaded: false, undo: () => { Zotero.Items.get = get; wv._wvPpWorksLoading = null; delete wv._wvPpLibItemsLoaded; delete wv._wvPpLibItemsLoad; wv._wvPpWorksLoadFailed = failed; } };
        const load = new Promise((res, rej) => { st.go = () => { st.loaded = true; res(undefined); }; st.fail = () => rej(new Error("invented failure")); });
        load.catch(() => {});
        /** @type {any} */ (Zotero.Items).get = (id) => {
            if (!st.loaded && mine.has(Number(id))) throw new Error("Item " + id + " not yet loaded");
            return get.call(Zotero.Items, id);
        };
        wv._wvPpWorksLoadFailed = null;
        wv._wvPpLibItemsLoaded = () => st.loaded;
        wv._wvPpLibItemsLoad = () => { st.loads++; return load; };
        return st;
    };

    it("after OpenAlex's works, your items by the author's name that none of them holds, each marked; the head counts them", async function () {
        clear();
        await pageReady();
        assert.deepEqual(pids(), [W(1), W(2), W(3), W(4), ...extraIds()].sort(), "OpenAlex's four works and two papers by name");
        assert.deepEqual(probe().noOa.slice().sort(), extraIds().sort(), "those two marked as not in OpenAlex");
        // The two copies of the lab notes: one row.
        const p = probe();
        const notes = p.items[p.ids.indexOf("item-" + made[2].id)];
        assert.deepEqual(notes.slice().sort(), [made[2].id, made[3].id].sort(), "the lab notes' two copies in one row");
        // The list holds the by-name set, as the card counts it (the same function: lib/people-list.ts wvPpLibStatOf).
        const byName = await wv._wvPeopleItemsByName(rec.last, rec.first, rec);
        const held = new Set(p.items.flat());
        assert.deepEqual(byName.filter((id) => !held.has(id)), [], "every item found by name has its row");
        assert.strictEqual(ov("[data-wv-pp-scn]").getAttribute("data-wv-pp-scn"), "6", "the overview counts the list's rows");
        assert.strictEqual(byName.length, 5);
        // Counted in "In Your Libraries" at the overview's head (people-scope.ts): their two and the two rows of these.
        assert.strictEqual(q(".wv-pp-scope [data-wv-pp-part='lib'] .wv-scope-count-n").textContent, "4");
        assert.strictEqual(q("[data-wv-pp-sec='works']").getAttribute("data-wv-pp-nooa"), "2");
        // Each row's tag, in the title cell, muted; OpenAlex's rows have none.
        for (const id of extraIds()) {
            const row = await drawn(id);
            assert.isOk(row, "the row of " + id);
            const tag = row.querySelector(".cell.title [data-wv-pp-nooa='true']");
            assert.isOk(tag, "the tag on " + id);
            assert.strictEqual(tag.textContent, "Not in OpenAlex");
            assert.notEqual(win.getComputedStyle(tag).color, win.getComputedStyle(row.querySelector(".wv-pp-wtitle")).color, "muted beside the title");
        }
        const oa = await drawn(W(1));
        assert.isOk(oa, "the row of an OpenAlex work");
        assert.isNull(oa.querySelector("[data-wv-pp-nooa]"), "none on OpenAlex's rows");
        host().querySelector(".virtualized-table-body").scrollTop = 0;
    });

    it("the overview's filters apply to them: a year, a co-author only they have", async function () {
        clear();
        await pageReady();
        await click(bar(2021));
        assert.isOk(await wvT.waitFor(() => (JSON.stringify(pids()) === JSON.stringify(["item-" + made[2].id]) ? true : null), 5000, 50), "2021: the lab notes alone: " + JSON.stringify(pids()));
        await click(bar(2021));
        assert.isOk(await wvT.waitFor(() => (pids() && pids().length === 6 ? true : null), 5000, 50), "the year cleared");
        assert.isOk(chip("Rho, Kai"), "the thesis' co-author among the chips");
        await click(chip("Rho, Kai"));
        assert.isOk(await wvT.waitFor(() => (JSON.stringify(pids()) === JSON.stringify(["item-" + made[4].id]) ? true : null), 5000, 50), "Rho's: the thesis alone: " + JSON.stringify(pids()));
        clear();
    });

    it("several rows: the pane says how many; Show in Library selects one copy of each in the items list; Space toggles; kept over a redraw", async function () {
        clear();
        await pageReady();
        const order = probe().ids;
        const a = order.indexOf(W(1)), b = order.indexOf("item-" + made[2].id);
        wv._wvPeopleWtSelect(win, [a, b]);
        assert.isOk(await wvT.waitFor(() => (ip() && ip().getAttribute("data-wv-pp-ip") === "multi" ? true : null), 3000, 30), "the pane: several selected");
        assert.strictEqual(ip().querySelector("[data-wv-pp-ip-count]").getAttribute("data-wv-pp-ip-count"), "2");
        assert.include(ip().textContent, "2 publications selected");
        assert.deepEqual(probe().picked.slice().sort(), [W(1), "item-" + made[2].id].sort());
        assert.deepEqual(wv._wvPeopleViewOf(win).wsel.ids.slice().sort(), [W(1), "item-" + made[2].id].sort(), "the view remembers both");
        // A redraw keeps both.
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => (host() && host().isConnected && probe().picked.length === 2 && ip() && ip().getAttribute("data-wv-pp-ip") === "multi" ? true : null), 8000, 50), "both still selected after a redraw: " + JSON.stringify(probe()));
        // The selection's menu: Show in Library (Zotero's words), ZoteroPane.selectItems on one copy of each row.
        const zp = win.ZoteroPane;
        const had = Object.prototype.hasOwnProperty.call(zp, "selectItems");
        const old = zp.selectItems;
        const seen = [];
        zp.selectItems = (ids) => { seen.push(ids.slice()); return Promise.resolve(true); };
        let menu = null;
        try {
            wv._wvPeopleWtContext(win, 30, 30);
            menu = await wvT.waitFor(() => win.document.getElementById("wv-pp-wmulti-menu"), 3000, 30);
            assert.isOk(menu, "the selection's menu");
            const mi = menu.querySelector("[data-wv-pp-wmenu='show-lib']");
            assert.isOk(mi, "Show in Library");
            assert.isOk(await wvT.waitFor(() => (mi.getAttribute("label") === "Show in Library" ? true : null), 3000, 30), "Zotero's words: " + mi.getAttribute("label"));
            assert.notEqual(mi.getAttribute("disabled"), "true");
            mi.doCommand();
            assert.isOk(await wvT.waitFor(() => (seen.length ? true : null), 3000, 20), "selectItems of the main window called");
            assert.lengthOf(seen[0], 2, "one copy per row");
            assert.include(seen[0], made[0].id, "the ripples");
            assert.isOk(seen[0].includes(made[2].id) || seen[0].includes(made[3].id), "a copy of the lab notes");
        }
        finally {
            if (had) zp.selectItems = old; else delete zp.selectItems;
            try { if (menu) { menu.hidePopup(); menu.remove(); } } catch (e) {}
        }
        // Space toggles the focused row out of the selection, then in again.
        wv._wvPeopleWtSelect(win, [a, b]);
        const before = probe().picked.length;
        await key(" ");
        assert.strictEqual(probe().picked.length, before - 1, "Space: the focused row out");
        await key(" ");
        assert.strictEqual(probe().picked.length, before, "again: back in");
        clear();
    });

    // pubfocus145 (red once each on GitHub's Windows and macOS, 26 Dec): the row the keys are on was remembered only while
    // it was selected, so a page drawn again between two keys gave the second one to a row still selected.
    describe("the row the keys are on, not selected, stays theirs when the list is drawn again", function () {
        const PREF = "weavero.people.workColumns";
        const press = async (k, ctrl) => {
            assert.isOk(await wvT.waitFor(() => vt(), 8000, 20), "the table");
            vt().focus();
            vt().dispatchEvent(new win.KeyboardEvent("keydown", { key: k, ctrlKey: !!ctrl && !Zotero.isMac, metaKey: !!ctrl && Zotero.isMac, bubbles: true, cancelable: true }));
            await wvT.sleep(40);   // fixed-wait: React.
        };
        /** `how` has the list drawn again: once its rows are back in it, and the selection put on them. */
        const redraw = async (how) => {
            const own = Object.prototype.hasOwnProperty.call(wv, "_wvPeopleWtRestore"), was = wv._wvPeopleWtRestore;
            let n = 0;
            wv._wvPeopleWtRestore = function (...a) { const r = was.apply(this, a); n++; return r; };
            try {
                await how();
                assert.isOk(await wvT.waitFor(() => (n && host() && host().isConnected && vt() ? true : null), 8000, 20), "drawn again");
                await wvT.sleep(60);   // fixed-wait: React draws the table's rows.
            }
            finally { if (own) wv._wvPeopleWtRestore = was; else delete wv._wvPeopleWtRestore; }
        };
        const page = () => redraw(() => wv._wvPeopleTabRender(win));
        const picked = () => probe().picked;
        let order;
        beforeEach(async function () {
            clear();
            await pageReady();
            order = probe().ids;
        });
        afterEach(function () { try { Zotero.Prefs.clear(PREF); } catch (e) {} clear(); });

        it("Space takes a row out: Space again puts that same row back", async function () {
            wv._wvPeopleWtSelect(win, [0, 2]);
            await press(" ");
            assert.deepEqual(picked(), [order[0]], "out");
            await page();
            assert.deepEqual(picked(), [order[0]], "the selection stays as it was");
            await press(" ");
            assert.deepEqual(picked(), [order[0], order[2]], "back in");
        });

        it("Space takes a row out: the arrow starts from it", async function () {
            wv._wvPeopleWtSelect(win, [0, 2]);
            await press(" ");
            await page();
            await press("ArrowDown");
            assert.deepEqual(picked(), [order[3]], "the row under the one taken out");
        });

        it("Ctrl+Down (Cmd on a Mac) moved the keys alone: Space adds the row they are on", async function () {
            wv._wvPeopleWtSelect(win, [0]);
            await press("ArrowDown", true);
            await press("ArrowDown", true);
            assert.deepEqual(picked(), [order[0]], "the selection has not moved");
            await page();
            await press(" ");
            assert.deepEqual(picked(), [order[0], order[2]]);
        });

        it("the only row selected taken out, the list sorted another way: Space puts the same publication back", async function () {
            wv._wvPeopleWtSelect(win, [1]);
            await press(" ");
            assert.deepEqual(picked(), [], "none selected");
            await redraw(() => wv._wvPeopleWtSortSet(win, "title", 1));
            assert.notStrictEqual(probe().ids[1], order[1], "fixture: the row moved");
            await press(" ");
            assert.deepEqual(picked(), [order[1]]);
        });

        it("the row hidden by the search, then shown again: Space puts it back", async function () {
            wv._wvPeopleWtSelect(win, [0, 2]);
            await press(" ");
            const wk = wv._wvPeopleViewOf(win).wk;
            wk.q = "thesis";
            await page();
            assert.deepEqual(probe().ids, [order[0]], "fixture: the row is hidden");
            wk.q = "";
            await page();
            assert.deepEqual(probe().ids, order, "fixture: all of them again");
            await press(" ");
            assert.deepEqual(picked(), [order[0], order[2]]);
        });

        it("on a note under its publication, then closed over it: the keys go to the publication", async function () {
            const note = new Zotero.Item("note");
            note.libraryID = made[0].libraryID;
            note.parentID = made[0].id;
            note.setNote("<p>WV-TEST pa note</p>");
            await note.saveTx();
            try {
                await page();
                const at = order.indexOf(W(1)), line = () => probe().lines.indexOf(note.id);
                await wv._wvPeopleWtToggle(win, at, true);
                assert.isOk(await wvT.waitFor(() => (line() > 0 ? true : null), 8000, 30), "fixture: the note's line: " + JSON.stringify(probe().lines));
                wv._wvPeopleWtSelect(win, [0, line()]);
                await press(" ");
                assert.deepEqual(picked(), [order[0]], "the note out");
                await redraw(() => wv._wvPeopleWtToggle(win, at, false));
                assert.strictEqual(line(), -1, "fixture: closed");
                await press(" ");
                assert.deepEqual(picked(), [order[0], W(1)], "the publication that holds it");
            }
            finally { await wvT.erase(note); }
        });
    });

    it("a selection of works none of your libraries holds: Show in Library is off", async function () {
        clear();
        await pageReady();
        const order = probe().ids;
        // W3 and W4: OpenAlex's alone (no copy in a library).
        wv._wvPeopleWtSelect(win, [order.indexOf(W(3)), order.indexOf(W(4))]);
        assert.isOk(await wvT.waitFor(() => (probe().picked.length === 2 ? true : null), 3000, 30), "two rows selected");
        let menu = null;
        try {
            wv._wvPeopleWtContext(win, 30, 30);
            menu = await wvT.waitFor(() => win.document.getElementById("wv-pp-wmulti-menu"), 3000, 30);
            assert.isOk(menu, "the selection's menu");
            assert.strictEqual(menu.querySelector("[data-wv-pp-wmenu='show-lib']").getAttribute("disabled"), "true", "off: nothing to show");
        }
        finally { try { if (menu) { menu.hidePopup(); menu.remove(); } } catch (e) {} }
        clear();
    });

    it("no Show All in the Items List: neither the button nor its method", async function () {
        clear();
        await pageReady();
        assert.isNull(root().querySelector("[data-wv-pp-act='show-all'], .wv-pp-wkall"), "no button on the page");
        assert.isUndefined(wv._wvPeoplePaneShowAll, "no method");
    });

    // safe140 (2026-12-22): Zotero.Items.get throws for an item of a group library Zotero has not loaded yet; one
    // such copy left the Publications blank.
    it("a copy in a library not loaded yet: loaded first, then listed; one that cannot be loaded is left out, the others stay", async function () {
        const get = Zotero.Items.get, mine = new Set(made.map((it) => it.id));
        const failed = wv._wvPpWorksLoadFailed;
        let loaded = false, loads = 0, never = null;
        /** @type {any} */ (Zotero.Items).get = (id) => {
            if (typeof id === "number" && mine.has(id) && (!loaded || id === never)) throw new Error("Item " + id + " not yet loaded");
            return get.call(Zotero.Items, id);
        };
        try {
            wv._wvPpWorksLoadFailed = null;
            wv._wvPpLibItemsLoaded = () => loaded;
            wv._wvPpLibItemsLoad = async () => { loads++; loaded = true; };
            const rows = await wv._wvPeopleWorksByName(rec, []);
            assert.strictEqual(rows.length, 4, "the four papers by name");
            assert.strictEqual(loads, 1, "one load of the library");
            never = made[4].id;
            const rest = await wv._wvPeopleWorksByName(rec, []);
            assert.strictEqual(rest.length, 3, "one paper missing, not all of them");
        }
        finally {
            Zotero.Items.get = get;
            delete wv._wvPpLibItemsLoaded;
            delete wv._wvPpLibItemsLoad;
            wv._wvPpWorksLoadFailed = failed;
        }
    });

    // peoplefix357 (P7): the counts said one paper, the list two rows.
    it("a copy without a DOI and one with it are one row, as the counts count them", async function () {
        const its = [];
        try {
            for (const doi of ["", "10.5555/wv-test-pa-rain"]) {
                const it = new Zotero.Item("journalArticle");
                it.libraryID = Zotero.Libraries.userLibraryID;
                it.setField("title", "WV-TEST pa rain on slate");
                it.setField("date", "2015");
                if (doi) it.setField("DOI", doi);
                it.setCreators([{ creatorType: "author", lastName: "Pallis", firstName: "Uma" }]);
                await it.saveTx();
                its.push(it);
            }
            await wv._wvPeopleLibIndexBuild();
            const rows = (await wv._wvPeopleWorksByName(rec, [])).filter((r) => r.w.title === "WV-TEST pa rain on slate");
            assert.deepEqual(rows.map((r) => [r.ids.slice().sort((a, b) => a - b), r.w.doi]), [[its.map((x) => x.id), "10.5555/wv-test-pa-rain"]]);
        }
        finally {
            for (const it of its) await wvT.erase(it);
            await wv._wvPeopleLibIndexBuild();
            clear();
        }
    });

    // safe140: OpenAlex's works are read newest first, 600 at most; an older paper of yours was called "Not in OpenAlex".
    it("OpenAlex's list read in part: a paper of yours older than what was read is not said to be missing from it", async function () {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = Zotero.Libraries.userLibraryID;
        it.setField("title", "WV-TEST pa first paper");
        it.setField("date", "2001");
        it.setCreators([{ creatorType: "author", lastName: "Pallis", firstName: "Uma" }]);
        await it.saveTx();
        const cache = await wv._wvPeopleCacheRead(rec.id);
        const count = cache.worksCount;
        try {
            await wv._wvPeopleLibIndexBuild();
            const id = "item-" + it.id;
            // The page is drawn again after each write: its table is away for a moment.
            const tagOf = async (i) => { assert.isOk(await wvT.waitFor(() => { const h = host(); return h && h.querySelector(".virtualized-table-body") ? true : null; }, 8000, 30), "its table"); const row = await drawn(i); const t = row && row.querySelector(".cell.title [data-wv-pp-nooa='true']"); return t ? t.textContent : null; };
            const show = async (n) => {
                await wv._wvPeopleCacheWrite(rec.id, Object.assign({}, cache, { worksCount: n }));
                clear();
                assert.isOk(await wvT.waitFor(() => (pids() && pids().includes(id) ? true : null), 8000, 50), "listed: " + JSON.stringify(pids()));
            };
            await show(700);
            const says = async (words) => { let t = await tagOf(id); for (const b = wvT.budget(5000); t !== words && !b.over(); t = await tagOf(id)) await wvT.sleep(100); return t; };   // fixed-wait: between two looks.
            assert.strictEqual(await says("Not compared with OpenAlex"), "Not compared with OpenAlex", "older than the oldest read (2018)");
            assert.strictEqual(await tagOf("item-" + made[4].id), "Not in OpenAlex", "2023: newer than the oldest read, so truly not there");
            // Europe PMC's own rows are in the list too, and one older than yours is not one of OpenAlex's works read.
            const byName = await wv._wvPeopleWorksByName(rec, [{ w: { id: "W1", year: 2018 } }, { w: { id: "epmc-MED-1", year: 1990 }, noOa: true }], { read: 4, total: 700, from: 2018, max: false });
            assert.deepEqual(byName.filter((r) => r.unread).map((r) => r.w.id), [id], "with an older work of Europe PMC beside: still only the paper older than OpenAlex's");
            await show(4);
            assert.strictEqual(await says("Not in OpenAlex"), "Not in OpenAlex", "every work read: it is not there");
        }
        finally {
            await wv._wvPeopleCacheWrite(rec.id, Object.assign({}, cache, { worksCount: count }));
            await wvT.erase(it);
            await wv._wvPeopleLibIndexBuild();
            clear();
        }
    });

    // The list with its by-name rows and two rows selected, light and dark (design review): only when WV_TEST_OUT
    // names a folder (.claude/rules/tests.md), as <WV_TEST_OUT>/pubsall-shots/<what>-<light|dark>-z<major>.png.
    const major = () => String(Services.appinfo.version).split(".")[0];
    const shotDir = () => {
        try { return Services.env.exists("WV_TEST_OUT") ? PathUtils.join(Services.env.get("WV_TEST_OUT"), "pubsall-shots") : ""; }
        catch (e) { return ""; }
    };
    async function shot(el, name) {
        await wvT.sleep(300); // fixed-wait: the theme's repaint
        const r = el.getBoundingClientRect();
        const rect = new win.DOMRect(Math.max(0, r.left), Math.max(0, r.top), Math.max(1, r.width), Math.max(1, r.height));
        const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(rect, 1, "white");
        const cv = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
        cv.width = bmp.width;
        cv.height = bmp.height;
        cv.getContext("2d").drawImage(bmp, 0, 0);
        const bin = atob(cv.toDataURL("image/png").split(",")[1]);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        await IOUtils.makeDirectory(shotDir(), { ignoreExisting: true });
        await IOUtils.write(PathUtils.join(shotDir(), name + "-z" + major() + ".png"), bytes);
    }

    it("pictures of the list with its by-name rows, two rows selected, light and dark (only with WV_TEST_OUT)", async function () {
        if (!shotDir()) return;
        const DARK = "ui.systemUsesDarkTheme";
        try {
            clear();
            await pageReady();
            const order = probe().ids;
            wv._wvPeopleWtSelect(win, [order.indexOf(W(1)), order.indexOf("item-" + made[4].id)]);
            for (const dark of [0, 1]) {
                const tone = dark ? "dark" : "light";
                Services.prefs.setIntPref(DARK, dark);
                assert.ok(await wvT.waitFor(() => win.matchMedia("(prefers-color-scheme: dark)").matches === !!dark, 3000, 50), tone);
                await shot(q("[data-wv-pp-sec='works']"), "publications-" + tone);
            }
        }
        finally { try { Services.prefs.clearUserPref(DARK); } catch (e) {} clear(); }
    });

    // j5 finding 1 (2026-12-23): they were "without a file", for as long as nothing drew the page again.
    it("papers of a library Zotero has not loaded: shown at once with no word of a file, filled once it is loaded; a failed load says so", async function () {
        const f = PathUtils.join(PathUtils.tempDir, "wv-pa-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(f, wvT.minimalPDFBytes());
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(f), parentItemID: made[0].id });
        att.attachmentContentType = "application/pdf";
        await att.saveTx();
        await IOUtils.remove(f);
        await wv._wvPeopleLibIndexBuild();
        const mark = async (id) => { const r = await drawn(id), m = r && r.querySelector(".wv-pp-wmark, [data-wv-refs-kind]"); return m ? [m.getAttribute("data-wv-refs-kind"), m.getAttribute("title")] : null; };
        const NOTLOADED = "In your libraries; Zotero has not loaded that library yet";
        const inLib = () => { const n = q(".wv-pp-scope [data-wv-pp-part='lib'] .wv-scope-count-n"); return n && n.textContent; };
        const four = [W(1), W(2), W(3), W(4)].join();
        let st = unloaded([...made.map((it) => it.id), att.id]);
        try {
            // Loaded a moment after the page is drawn, and nothing else draws it again.
            clear();
            wvT.sleep(150).then(st.go);   // fixed-wait: an invented load.
            assert.isOk(await wvT.waitFor(() => (st.loaded && pids() && pids().length === 6 && rowOf(W(1)) ? true : null), 8000, 40), "the list");
            await wvT.sleep(400);   // fixed-wait: whatever would still draw.
            assert.strictEqual((await mark(W(1)))[0], "pdf", "a quick load: its file is seen");
        }
        finally { st.undo(); }
        st = unloaded([...made.map((it) => it.id), att.id]);
        try {
            clear();
            assert.isOk(await wvT.waitFor(() => (pids() && pids().join() === four && inLib() === "2" ? true : null), 8000, 40), "OpenAlex's works while the library loads: " + JSON.stringify([pids(), inLib()]));
            assert.deepEqual(await mark(W(1)), [null, NOTLOADED]);
            assert.deepEqual(await mark(W(2)), [null, NOTLOADED]);
            // The part chosen meanwhile is still the choice afterwards.
            await click(q(".wv-pp-scope [data-wv-pp-part='lib']"));
            assert.isOk(await wvT.waitFor(() => (pids() && pids().join() === [W(1), W(2)].join() ? true : null), 5000, 30), "in your libraries: " + JSON.stringify(pids()));
            st.go();
            assert.isOk(await wvT.waitFor(() => (pids() && pids().length === 4 ? true : null), 8000, 40), "filled by itself, the papers by name too: " + JSON.stringify(pids()));
            assert.strictEqual((await mark(W(1)))[0], "pdf");
            assert.strictEqual((await mark(W(2)))[0], "nopdf");
            assert.strictEqual(q(".wv-pp-scope [data-wv-pp-part='lib']").getAttribute("aria-pressed"), "true");
            await click(q(".wv-pp-scope [data-wv-pp-part='lib']"));
            assert.isOk(await wvT.waitFor(() => (pids() && pids().length === 6 ? true : null), 5000, 30), "a second click clears it");
            assert.strictEqual(st.loads, 1, "one load");
        }
        finally { st.undo(); }
        st = unloaded([...made.map((it) => it.id), att.id]);
        try {
            clear();
            st.fail();
            assert.isOk(await wvT.waitFor(() => (pids() && pids().join() === four ? true : null), 8000, 40), "listed without it");
            await wvT.sleep(800);   // fixed-wait: that nothing is asked again.
            assert.deepEqual(await mark(W(1)), [null, NOTLOADED]);
            // The libraries' index, read again after the change above, may let it be tried once more (people.ts _wvPeopleLibIndexBuild).
            assert.isAtMost(st.loads, 2, "a load that failed is not tried again and again");
        }
        finally { st.undo(); await att.eraseTx(); clear(); await pageReady(); }
    });

    // j6 point 2 (2026-12-23): the choice held the marks of the researcher it was made on.
    describe("In Your Libraries chosen or hidden, then another researcher", function () {
        let loaded, none, copy;
        const lib = () => q(".wv-pp-scope [data-wv-pp-part='lib']");
        const on = (alt) => { const c = lib(); return !!c && (alt ? c.dataset.excluded === "true" : c.getAttribute("aria-pressed") === "true"); };
        const pick = (alt) => { lib().dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, altKey: alt, view: win })); };
        const go = async (r) => {
            wv._wvPeopleTabOpen(win, { personID: r.id });
            assert.isOk(await wvT.waitFor(() => (q("[data-wv-pp-record='" + r.id + "']") && lib() ? true : null), 8000, 30), "the page of " + r.last);
        };
        const listed = async (want, why) => assert.isOk(await wvT.waitFor(() => (pids() && pids().join() === want.slice().sort().join() ? true : null), 8000, 40), why + ": " + JSON.stringify(pids()));
        const MINE = [W(1), W(2)], REST = [W(3), W(4)];

        before(async function () {
            wvT.method("_wvPeopleLibIndexBuild");
            copy = new Zotero.Item("journalArticle");
            copy.libraryID = Zotero.Libraries.userLibraryID;
            copy.setField("title", "WV-TEST pa quills");
            copy.setField("date", "2020");
            copy.setField("DOI", "10.5555/wv-pa-q");
            copy.setCreators([{ creatorType: "author", lastName: "Quillan", firstName: "Ana" }]);
            await copy.saveTx();
            // One paper in the libraries, without a PDF; none at all.
            loaded = await wv._wvPeopleCreate("Quillan", "Ana");
            none = await wv._wvPeopleCreate("Raspen", "Ola");
            loaded.check = none.check = false;
            await wv._wvPeopleSave([loaded, none]);
            const work = (id, doi, title, by) => ({ id, doi, title, year: 2020, venue: "Soft Matter", authors: [by], nAuthors: 1, type: "journalArticle", volume: "", issue: "", pages: "", cited: 1 });
            const cache = (works) => ({ v: 1, date: "2026-12-22T07:00:00.000Z", raw: {}, worksCount: works.length, works });
            await wv._wvPeopleCacheWrite(loaded.id, cache([work("W88141101", "10.5555/wv-pa-q", "WV-TEST pa quills", "Ana Quillan"), work("W88141102", "10.5555/wv-pa-q2", "WV-TEST pa inks", "Ana Quillan")]));
            await wv._wvPeopleCacheWrite(none.id, cache([work("W88141103", "10.5555/wv-pa-r", "WV-TEST pa rasps", "Ola Raspen")]));
            await wv._wvPeopleLibIndexBuild();
        });

        after(async function () {
            clear();
            for (const r of [loaded, none]) if (r) await wv._wvPeopleRemove(r.id);
            await wvT.erase(copy);
            await go(rec);
            await pageReady();
        });

        for (const alt of [false, true]) for (const fails of [false, true]) {
            const what = (alt ? "hidden" : "chosen") + (fails ? ", the load fails" : "");
            it("made while all was loaded, " + what + ": the papers of a library not loaded are in it", async function () {
                clear();
                await go(loaded);
                pick(alt);
                await listed([alt ? "W88141102" : "W88141101"], "where it was made");
                const st = unloaded(made.map((x) => x.id));
                try {
                    await go(rec);
                    await listed(alt ? REST : MINE, "before the load");
                    assert.isTrue(on(alt), "its button says so");
                    if (fails) st.fail(); else st.go();
                    if (fails) await wvT.sleep(500);   // fixed-wait: that nothing changes.
                    await listed(alt ? REST : fails ? MINE : [...MINE, ...extraIds()], "after it");
                    assert.isTrue(on(alt), "still");
                    pick(alt);
                    await listed(fails ? [...MINE, ...REST] : [...MINE, ...REST, ...extraIds()], "the same again clears it");
                }
                finally { st.undo(); clear(); }
            });
        }

        for (const alt of [false, true]) {
            it("made while the library loads, " + (alt ? "hidden" : "chosen") + ": kept on a researcher with no paper in a library, and back", async function () {
                clear();
                const st = unloaded(made.map((x) => x.id));
                try {
                    await go(rec);
                    await listed([...MINE, ...REST], "while it loads");
                    pick(alt);
                    await listed(alt ? REST : MINE, "chosen");
                    await go(none);
                    await wvT.sleep(400);   // fixed-wait: whatever would still draw.
                    assert.isTrue(on(alt), "the choice stays: " + JSON.stringify([wv._wvPeopleViewOf(win).wk.inc, wv._wvPeopleViewOf(win).wk.exc]));
                    assert.deepEqual(pids() || [], alt ? ["W88141103"] : []);
                    st.go();
                    await go(rec);
                    await listed(alt ? REST : [...MINE, ...extraIds()], "back, loaded");
                    assert.isTrue(on(alt), "still");
                }
                finally { st.undo(); clear(); }
            });
        }

        it("only with a PDF, chosen or hidden: a paper not loaded is not known to have one, so neither shown nor hidden by it", async function () {
            clear();
            await go(rec);
            await pageReady();
            const st = unloaded(made.map((x) => x.id));
            try {
                wv._wvPeopleTabRender(win);
                wv._wvPeopleWfPick(win, "kind", ["pdf"], null);
                await listed([], "with a PDF: none is known");
                wv._wvPeopleWfClear(win, "kind");
                wv._wvPeopleWfPick(win, "kind", ["pdf"], /** @type {any} */ ({ altKey: true }));
                await listed([...MINE, ...REST], "none hidden");
            }
            finally { st.undo(); clear(); }
        });
    });
});
