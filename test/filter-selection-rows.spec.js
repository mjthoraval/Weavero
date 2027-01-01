/* global describe, it, before, after, assert, Zotero, wvT, ChromeUtils */

// A file, a note or a highlight selected under its paper, a filter on: a change elsewhere leaves THAT row selected. With an abstract
// asked for over a search the whole paper was selected in its place (2026-12-31, filter-selection-table.spec.js), and Move to Trash
// acts on what is selected. Then the same for papers in a list sorted by what the change itself changes (Date Modified, Creator).
describe("Weavero — with a filter on, a file, a note or a highlight stays the one selected, and Move to Trash takes nothing else", function () {
    this.timeout(240000);
    const OFF = false;   // true, on a trial branch only: the same steps in Zotero without Weavero, no filter
    const Z = /** @type {any} */ (Zotero), WORD = "wvrow", MODE = "search.quicksearch-mode", RED = "#ff6666", YELLOW = "#ffd400", TAG = "wv row tag", N = 16, HAS = 8, quietly = { skipSelect: true };
    /** @type {Record<string, any>[]} */
    const papers = [];
    /** @type {any[]} */
    const made = [];
    let wv = null, win, ZP, box, coll, evens, modeBack, sortBack, turn = 0;
    const iv = () => ZP.itemsView, rp = () => iv().rowProvider, user = () => Zotero.Libraries.userLibraryID;
    const clear = () => { if (wv) wv._wvWithFilterWin(win, () => wv._clearAllFilters()); }, forgetNew = () => { if (wv && wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear(); };
    const resting = async () => {
        if (wv) await wvT.waitFor(() => (win._wvFilterApplying || wv._filterApplying ? null : true), 5000, 50);
        await wvT.sleep(900);   // fixed-wait: the search's and the list's own re-applies (80 and 300 ms) are over
    };
    const type = async (text) => { box.value = text; await ZP.search(true); await resting(); };
    const change = async (x, f) => { f(x); await x.saveTx(quietly); };
    const inOne = (f) => Zotero.DB.executeTransaction(f);

    // ---- what is listed and selected, by name: "8", "8 note", "8 file", "8 PDF", "8 highlight"
    const name = (x) => {
        for (let i = 0; i < papers.length; i++) for (const k of Object.keys(papers[i])) if (papers[i][k] && papers[i][k].id === x.id) return i + (k === "paper" ? "" : " " + k);
        return "another item (" + x.itemType + ")";
    };
    const picked = () => ZP.getSelectedItems().map(name).sort().join(" + ") || "nothing";
    const place = (x) => { for (let i = 0, n = rp().getRowCount(); i < n; i++) { const r = rp().getRow(i); if (r && r.ref && r.ref.id === x.id) return i; } return -1; };
    const listed = () => papers.map((p, i) => (place(p.paper) >= 0 ? i : -1)).filter((i) => i >= 0);
    /** The row of paper 8 on screen, its paper and its PDF opened by their twisties; of one open already whose rows are hidden, the first click closes it. */
    const reveal = async (what) => {
        const p = papers[HAS];
        for (const parent of what === "highlight" ? [p.paper, p.PDF] : [p.paper])
            for (let i = 0; i < 2 && place(p[what]) < 0 && (parent === p.paper ? place(p.PDF) < 0 || what !== "highlight" : true) && place(parent) >= 0; i++) { rp().toggleOpenState(place(parent)); await wvT.sleep(400); }   // fixed-wait: the list is drawn
    };
    const choose = async (what) => { await reveal(what); assert.isAtLeast(place(papers[HAS][what]), 0, "fixture: the " + what + " is in the list"); iv().selection.select(place(papers[HAS][what])); await wvT.sleep(150); };   // fixed-wait: the selection is told

    before(async function () {
        papers.length = made.length = 0;
        win = wvT.win(); ZP = win.ZoteroPane;
        box = OFF ? ((iv().domEl.closest("library-view") || { getElement: () => null }).getElement("zotero-tb-search") || win.document.getElementById("zotero-tb-search")) : wvT.lib().wvViewEl(win.document, "zotero-tb-search");
        if (!OFF) for (const m of ["_emptyFilterGroup", "_applyItemsListFilter", "_clearAllFilters", "_wvWithFilterWin"]) wvT.method(m);
        modeBack = wvT.nativeWindows() ? Z.Prefs.getForWindow(win, MODE) : Z.Prefs.get(MODE);
        if (wvT.nativeWindows()) Z.Prefs.setForWindow(win, MODE, "fields"); else Z.Prefs.set(MODE, "fields");
        coll = new Zotero.Collection({ name: "Wv row", libraryID: user() }); await coll.saveTx(quietly);
        evens = new Zotero.Collection({ name: "Wv row evens", libraryID: user() }); await evens.saveTx(quietly);
        // Even: what each filter asks for. Odd: none of it.
        for (let i = 0; i < N; i++) {
            const hit = !(i % 2), p = new Zotero.Item(hit ? "book" : "journalArticle"), one = /** @type {Record<string, any>} */ ({ paper: p });
            p.libraryID = user(); p.setField("title", "Wv row " + String(i).padStart(2, "0") + " " + WORD); if (hit) p.setField("abstractNote", "invented");
            p.setCreators([{ firstName: "Wv", lastName: "Invented" + String.fromCharCode(65 + i), creatorType: "author" }]);
            p.addToCollection(coll.id); if (hit) p.addToCollection(evens.id);
            await p.saveTx(quietly); papers.push(one); made.push(p);
            one.PDF = await wvT.createTestPDFItem("wv-row-" + i, { parentItemID: p.id, saveOptions: quietly });
            const a = one.highlight = /** @type {any} */ (new Zotero.Item("annotation"));
            a.libraryID = user(); a.parentID = one.PDF.id; a.annotationType = "highlight"; a.annotationText = "invented"; a.annotationColor = hit ? RED : YELLOW;
            a.annotationPageLabel = "1"; a.annotationSortIndex = "00000|000100|00000"; a.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[72, 700, 160, 715]] });
            if (hit) a.addTag(TAG);
            await a.saveTx(quietly);
            if (!hit) continue;
            one.file = await Z.Attachments.linkFromURL({ url: "https://example.org/row", parentItemID: p.id, title: "a link", saveOptions: quietly });
            one.note = new Zotero.Item("note"); one.note.libraryID = user(); one.note.parentID = p.id; one.note.setNote("<p>invented</p>"); await one.note.saveTx(quietly);
        }
        if (OFF) {
            const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
            await (await AddonManager.getAllAddons()).find((a) => /weavero/i.test(a.id)).disable();
            await wvT.sleep(3000);   // fixed-wait: what a disable leaves for later is over
        }
        else wv = wvT.plugin();
        await ZP.collectionsView.selectCollection(coll.id); await iv().waitForLoad();
        sortBack = await wvT.pinTitleSort(iv());
    });
    after(async function () {
        try { clear(); await type(""); await ZP.collectionsView.selectCollection(coll.id); await iv().waitForLoad(); await sort("title", 1); if (sortBack) await sortBack();
            const prefs = Object.assign({}, iv()._getColumnPrefs()); if (prefs.dateModified) { prefs.dateModified = Object.assign({}, prefs.dateModified, { hidden: true }); iv()._storeColumnPrefs(prefs); }   // hidden in a new profile
        }
        catch (e) { Zotero.logError(/** @type {Error} */ (e)); }
        if (wvT.nativeWindows()) Z.Prefs.setForWindow(win, MODE, modeBack); else Z.Prefs.set(MODE, modeBack);
        try { await iv().collapseAllRows(); } catch (e) { Zotero.logError(/** @type {Error} */ (e)); }   // a paper erased while it is open takes the next one's row with it, Zotero's own fault
        await ZP.collectionsView.selectLibrary(user());
        await wvT.erase(...made.filter((x) => Zotero.Items.exists(x.id)));
        for (const c of [coll, evens]) if (c) await c.eraseTx();
        await wvT.sleep(500);   // fixed-wait: the erased items' last redraws
    });

    const sort = async (key, dir) => {
        if (iv().getSortField() === key && iv().getSortDirection() === dir) return;
        // A column with no stored setting loses its direction when Zotero makes its columns anew (itemTree.jsx, `_getColumns`): in a new profile the list
        // went back to A to Z. Shown and stored, as a user's is.
        const prefs = Object.assign({}, iv()._getColumnPrefs()); prefs[key] = Object.assign({}, prefs[key], { hidden: false }); iv()._storeColumnPrefs(prefs);
        await iv()._handleColumnSort(iv()._getColumns().findIndex((c) => c.dataKey === key), dir); await iv().waitForLoad();
        await wvT.sleep(300);   // fixed-wait: the columns are made anew after the sort
        assert.deepEqual([iv().getSortField(), iv().getSortDirection()], [key, dir], "fixture: the sort");
        await iv().sort();   // the sort above may have read the columns of before (`getSortDirection`): the direction said and not followed
    };
    /** The list as the user has it: a place, a search or none, a sort, every paper closed, then the filter. */
    const start = async (patch, rest, search, where, key = "title", dir = 1) => {
        clear();
        if (where === "coll") await ZP.collectionsView.selectCollection(coll.id); else await ZP.collectionsView.selectLibrary(user());
        await iv().waitForLoad();
        await type(search ? WORD : ""); await sort(key, dir); await iv().collapseAllRows(); await resting(); forgetNew();
        if (wv) wv._wvWithFilterWin(win, () => {
            wv._filterState = Object.assign({ groups: [Object.assign(wv._emptyFilterGroup(), patch)], activeGroupIndex: 0 }, rest); wv._renderFilterBar();
            wv._applyItemsListFilter({ cascade: true, deliberate: true });
        });
        await resting();
        assert.deepEqual(listed(), papers.map((_, i) => i).filter((i) => OFF || !(i % 2)), "fixture: the papers listed");
    };
    const added = async (title) => { const p = new Zotero.Item("book"); p.libraryID = user(); p.setField("title", title); p.setField("abstractNote", "invented"); p.addToCollection(coll.id); p.addToCollection(evens.id); await p.save(quietly); made.push(p); return p; };
    const flip = (n) => change(papers[n].paper, (p) => { const t = p.getField("title"); p.setField("title", (t.startsWith("Zz") ? "Aa" : "Zz") + t.slice(2)); });
    /** One change; what was selected at any time from it to `ms` after it, against `right`. */
    const watch = async (problems, what, right, act, ms = 950) => {
        const seen = new Set();
        let on = true;
        const look = (async () => { while (on) { seen.add(picked()); await wvT.sleep(40); } })();
        await act(); forgetNew();
        await wvT.sleep(ms);   // fixed-wait: the filter's first two passes come 350 and 800 ms after a change, the last one 3 s
        on = false; await look;
        const now = picked(), wrong = [...seen].filter((x) => x !== right);
        if (now !== right) problems.push(what + ": selected at the end: " + now); else if (wrong.length) problems.push(what + ": selected for a moment: " + wrong.join(", then "));
        return now === right;
    };

    /** [the filter, its group, the rest, the rows it lets the user select under a paper]
     *  @type {[string, any, () => any, string[]][]} */
    const ALL = [
        ["files", { attachmentFileType: ["attachmentWebLink"] }, () => ({}), ["file"]],
        ["notes", { itemNote: true }, () => ({}), ["note"]],
        ["a highlight's colour", { annotationColor: [RED] }, () => ({}), ["highlight", "PDF"]],
        ["a highlight's tag", { annotationTag: [TAG] }, () => ({}), ["highlight", "PDF"]],
        ["the item type", { itemType: ["book"] }, () => ({}), ["file", "note", "highlight"]],
        ["an abstract", { hasAbstract: true }, () => ({}), ["file", "note", "highlight"]],
        ["a collection", {}, () => ({ collections: [evens.id] }), ["file", "note", "highlight"]],
    ];
    /** @type {typeof ALL} */
    const NONE = [["none", {}, () => ({}), ["file", "note", "highlight", "PDF"]]];
    const FILTERS = OFF ? NONE : ALL;

    for (const [what, patch, rest, rows] of FILTERS) for (const search of [false, true]) {
        it("a filter on " + what + (search ? " over a search" : "") + ": " + rows.join(", ") + " selected in turn, and changes elsewhere", async function () {
            await start(patch, rest(), search, "coll");
            const problems = [];
            for (const row of rows) {
                await choose(row);
                const right = HAS + " " + row;
                assert.equal(picked(), right, "fixture: selected");
                let one, extra;
                /** @type {[string, () => Promise<any>][]} */
                const changes = [
                    ["a tag on another paper", () => change(papers[2].paper, (p) => p.addTag("wv row turn " + (++turn)))],
                    ["the title of a paper the filter hides", () => flip(3)],
                    ["a tag on its own paper", () => change(papers[HAS].paper, (p) => p.addTag("wv row turn " + (++turn)))],
                    ["the row itself is changed", () => change(papers[HAS][row], (x) => x.addTag("wv row turn " + (++turn)))],
                    ["a note is added beside it", async () => { extra = new Zotero.Item("note"); extra.libraryID = user(); extra.parentID = papers[HAS].paper.id; extra.setNote("<p>more</p>"); await extra.saveTx(quietly); }],
                    ["that note is erased", () => extra.eraseTx()],
                    ["another paper goes to the trash", () => change(papers[4].paper, (p) => { p.deleted = true; })],
                    ["it comes back", () => change(papers[4].paper, (p) => { p.deleted = false; })],
                    ["a sync: papers changed, one added", () => inOne(async () => { for (const n of [0, 3, 6, 10]) { papers[n].paper.addTag("wv row turn " + (++turn)); await papers[n].paper.save(quietly); } one = await added("Aa row synced " + WORD); })],
                    ["the next sync takes it away", () => one.eraseTx()],
                ];
                for (const [does, act] of changes) if (!(await watch(problems, "the " + row + ", " + does, right, act))) await choose(row);
            }
            assert.deepEqual(problems, []);
        });
    }

    // The row pressed is rightly not the only one selected: a click is compared with the row it was on (filter-view.ts, `selectedByHand`).
    if (!OFF) for (const search of [false, true]) {
        it("a filter on an abstract" + (search ? " over a search" : "") + ": Ctrl, Shift and a press on one of several selected do as in Zotero", async function () {
            await start({ hasAbstract: true }, {}, search, "coll");
            const press = (n, what, how = {}) => {
                const row = iv().domEl.querySelector('.row[id$="-row-' + place(papers[n].paper) + '"]');
                assert.isOk(row, "fixture: a row on the screen");
                const b = row.getBoundingClientRect();
                for (const w of what) row.dispatchEvent(new win.MouseEvent(w, Object.assign({ bubbles: true, cancelable: true, button: 0, clientX: b.left + 60, clientY: b.top + b.height / 2, view: win }, how)));
                return picked();
            };
            const CLICK = ["mousedown", "mouseup", "click"], ctrl = Zotero.isMac ? { metaKey: true } : { ctrlKey: true };
            assert.equal(press(2, CLICK), "2", "a click");
            assert.equal(press(6, CLICK, ctrl), "2 + 6", "Ctrl adds one");
            assert.equal(press(2, CLICK, ctrl), "6", "Ctrl takes one out");
            assert.equal(press(4, CLICK), "4", "a click again");
            assert.equal(press(10, CLICK, { shiftKey: true }), "10 + 4 + 6 + 8", "Shift, a range");
            assert.equal(press(6, ["mousedown", "mouseup"], { button: 2 }), "10 + 4 + 6 + 8", "the right button on one of them");
            assert.equal(press(8, ["mousedown"]), "10 + 4 + 6 + 8", "the button down on one of them, as a drag begins");
            assert.equal(press(8, CLICK), "8", "a click on one of them");
        });
    }

    // My Library: there Zotero asks nothing before it moves to the trash (zoteroPane.js, deleteSelectedItems with Shift).
    for (const [what, patch] of /** @type {[string, any][]} */ (OFF ? [["none", {}]] : [["an abstract", { hasAbstract: true }], ["the item type", { itemType: ["book"] }]])) for (const search of [true, false]) {
        it("a filter on " + what + (search ? " over a search" : "") + ": a file or a note selected, another paper changed, Move to Trash: it goes, its paper stays", async function () {
            await start(patch, {}, search, "library");
            const p = papers[HAS], took = [], all = papers.flatMap((x) => Object.values(x).filter(Boolean));
            for (const row of ["file", "note"]) {
                await choose(row);
                await change(papers[2].paper, (x) => x.addTag("wv row turn " + (++turn))); forgetNew();
                await wvT.sleep(950);   // fixed-wait: the filter's first two passes after a change
                await ZP.deleteSelectedItems(true);
                await wvT.sleep(400);   // fixed-wait: the list follows
                const gone = all.filter((x) => x.deleted);
                took.push(row + " selected, in the trash: " + (gone.map(name).join(" + ") || "nothing"));
                for (const x of gone) await change(x, (y) => { y.deleted = false; });
                await resting();
            }
            assert.isFalse(p.paper.deleted, "fixture: put back");
            assert.deepEqual(took, ["file selected, in the trash: " + HAS + " file", "note selected, in the trash: " + HAS + " note"]);
        });
    }

    // Sorted by what the change itself changes: the paper changed moves, across the selected one or with it.
    /** @type {[string, any, string, number, boolean][]} */
    const SORTS = OFF ? [["none", {}, "dateModified", -1, false], ["none", {}, "dateModified", 1, true], ["none", {}, "firstCreator", 1, true], ["none", {}, "firstCreator", -1, false]] : [
        ["files", { attachmentFileType: ["attachmentWebLink"] }, "dateModified", -1, false], ["files", { attachmentFileType: ["attachmentWebLink"] }, "firstCreator", 1, true],
        ["a highlight's colour", { annotationColor: [RED] }, "dateModified", 1, true], ["a highlight's colour", { annotationColor: [RED] }, "firstCreator", -1, false],
        ["the item type", { itemType: ["book"] }, "dateModified", -1, true], ["an abstract", { hasAbstract: true }, "dateModified", 1, false],
        ["notes", { itemNote: true }, "dateModified", -1, true], ["a collection", null, "firstCreator", 1, false],
    ];
    for (const [what, patch, key, dir, search] of SORTS) {
        it("a filter on " + what + (search ? " over a search" : "") + ", sorted by " + (key === "dateModified" ? "Date Modified" : "Creator") + (dir > 0 ? ", up" : ", down") + ": the paper changed moves, the ones selected stay selected", async function () {
            await start(patch || {}, patch ? {} : { collections: [evens.id] }, search, "coll", key, dir);
            const problems = [], creator = (n) => change(papers[n].paper, (p) => { const c = p.getCreators()[0].lastName; p.setCreators([{ firstName: "Wv", lastName: (c.startsWith("Zz") ? "Aa" : "Zz") + c, creatorType: "author" }]); });
            const touch = (n) => (key === "firstCreator" ? creator(n) : change(papers[n].paper, (p) => p.addTag("wv row turn " + (++turn))));
            const pick = async (list) => { iv().selection.select(place(papers[list[0]].paper)); for (const n of list.slice(1)) iv().selection.toggleSelect(place(papers[n].paper)); await wvT.sleep(150); };   // fixed-wait: the selection is told
            for (const list of [[8], [4, 10]]) {
                await pick(list);
                const right = list.map(String).sort().join(" + ");
                assert.equal(picked(), right, "fixture: selected");
                await wvT.sleep(1100);   // fixed-wait: Date Modified counts seconds
                for (const [does, act] of /** @type {[string, () => Promise<any>][]} */ ([
                    ["another paper changed", () => touch(12)], ["a hidden paper changed", () => touch(5)], ["a selected paper changed", () => touch(list[0])], ["another one again", () => touch(2)],
                    ["a sync changes six, a selected one too", () => inOne(async () => { for (const n of [0, 1, 6, 7, 10, 14]) { papers[n].paper.addTag("wv row turn " + (++turn)); await papers[n].paper.save(quietly); } })],
                ])) if (!(await watch(problems, right + " selected, " + does, right, act, 1100))) await pick(list);
                const l = listed(), should = papers.map((_, i) => i).filter((i) => OFF || !(i % 2));
                if (l.join() !== should.join()) problems.push("listed: " + l.join(", "));
                if (key === "dateModified") {
                    const dates = l.map((i) => ({ at: place(papers[i].paper), date: String(papers[i].paper.dateModified) })).sort((a, b) => a.at - b.at).map((x) => x.date);
                    if (dates.some((d, i) => i && (dir > 0 ? d < dates[i - 1] : d > dates[i - 1]))) problems.push("out of order: " + dates.join(", "));
                }
            }
            assert.deepEqual(problems, []);
        });
    }
});
