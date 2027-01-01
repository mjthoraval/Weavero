/* global describe, it, before, beforeEach, after, assert, Zotero, wvT */

// A paper erased for good (a sync does it) while its files are open in the list took the next one or two papers out of the
// list: Zotero lists the open rows twice (src/lib/rows-once.ts; Zotero 10 and 11, without Weavero too, 2026-12-31).
describe("Weavero — an erased paper takes no other paper out of the list", function () {
    this.timeout(120000);
    const Z = /** @type {any} */ (Zotero), made = [], WORD = "wvonce", MODE = "search.quicksearch-mode";
    let wv, win, ZP, coll, all, box, modeBack;
    const num = (x) => Number((/once (\d\d)/.exec(x.getField("title")) || [])[1]);
    const rows = () => ZP.itemsView.rowProvider._rows;
    /** The papers listed, and each row under them that belongs to another paper. */
    const list = () => {
        const papers = [], astray = [];
        let top = null;
        for (const r of rows()) { if (!r.level) { top = r.ref; papers.push(num(r.ref)); } else if (!top || r.ref.topLevelItem.id !== top.id) astray.push(num(r.ref.topLevelItem) + "/" + r.ref.itemType); }
        return { papers: papers.sort((a, b) => a - b), astray };
    };
    const right = () => ({ papers: all.map((x, i) => (Zotero.Items.exists(x.p.id) ? i : -1)).filter((i) => i >= 0), astray: [] });
    const make = async (i) => {
        const p = await wvT.createItem("book", { title: "Wv once " + String(i).padStart(2, "0") + " " + WORD });
        made.push(p); p.addToCollection(coll.id); await p.saveTx();
        const f = await wvT.createTestPDFItem("wv-once-" + i, { parentItemID: p.id });
        f.setField("title", WORD + " file"); await f.saveTx();
        await Z.Annotations.saveFromJSON(f, { key: Z.DataObjectUtilities.generateKey(), type: "highlight", color: "#ff6666", text: "invented", comment: "", pageLabel: "1",
            sortIndex: "00000|000100|00000", position: { pageIndex: 0, rects: [[72, 700, 160, 715]] }, tags: [] });
        const l = await Z.Attachments.linkFromURL({ url: "https://example.org/once-" + i, parentItemID: p.id, title: WORD + " link" });
        return { p, f, l };
    };
    /** Every paper open; `deep`: every file with its annotation too. */
    const open = async (deep) => {
        const rp = ZP.itemsView.rowProvider;
        await ZP.itemsView.expandAllRows();
        if (deep) for (let i = rows().length - 1; i >= 0; i--) if (rp.isContainer(i) && !rp.isContainerOpen(i)) await rp.toggleOpenState(i);
        await wvT.sleep(400);   // fixed-wait: the list is drawn
        assert.deepEqual(list(), right(), "fixture: all listed");
        assert.equal(rows().some((r) => r.level === 2), deep, "fixture: the annotations open");
    };

    /** Of each open paper, the files that should be under it and are not, and the reverse. */
    const files = () => {
        const bad = [];
        rows().forEach((r, i) => {
            if (r.level || !r.isOpen) return;
            const here = [], want = r.ref.getAttachments();
            for (let k = i + 1; k < rows().length && rows()[k].level; k++) if (rows()[k].level === 1) here.push(rows()[k].ref.id);
            for (const id of want) if (!here.includes(id)) bad.push(num(r.ref) + " lacks " + Z.Items.get(id).getField("title"));
            for (const id of here) if (!want.includes(id)) bad.push(num(r.ref) + " still has " + id);
        });
        return bad;
    };
    const FINE = () => ({ ...right(), files: [] }), state = () => ({ ...list(), files: files() });
    const search = async (text) => { box.value = text; await ZP.search(true); await wvT.sleep(1200); };   // fixed-wait: the search and what follows it
    const colours = async () => {
        if (wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear();
        wv._wvWithFilterWin(win, () => {
            wv._filterState = { groups: [Object.assign(wv._emptyFilterGroup(), { annotationColor: ["#ff6666"] })], activeGroupIndex: 0 }; wv._renderFilterBar();
            wv._applyItemsListFilter({ cascade: true, deliberate: true });
        });
        await wvT.sleep(1500);   // fixed-wait: the filter is applied and drawn
        assert.isTrue(rows().some((r) => r.level === 2), "fixture: the filter opened the files");
    };

    before(async function () {
        wv = wvT.plugin(); win = wvT.win(); ZP = win.ZoteroPane;
        if (!ZP.itemsView.rowProvider) this.skip();
        box = wvT.lib().wvViewEl(win.document, "zotero-tb-search");
        modeBack = wvT.nativeWindows() ? Z.Prefs.getForWindow(win, MODE) : Z.Prefs.get(MODE);
        if (wvT.nativeWindows()) Z.Prefs.setForWindow(win, MODE, "fields"); else Z.Prefs.set(MODE, "fields");
        coll = new Zotero.Collection({ name: "Wv once", libraryID: Zotero.Libraries.userLibraryID }); await coll.saveTx();
        all = []; for (let i = 0; i < 12; i++) all.push(await make(i));
        await ZP.collectionsView.selectCollection(coll.id);
        assert.isOk(await wvT.waitFor(() => (rows().filter((r) => !r.level).length === 12 ? true : null), 15000), "fixture: the papers are listed");
    });
    beforeEach(async function () {   // the list made anew
        wv._wvWithFilterWin(win, () => wv._clearAllFilters());
        if (box.value) await search("");
        await ZP.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID); await wvT.sleep(300);   // fixed-wait: the other list is loaded
        await ZP.collectionsView.selectCollection(coll.id); await wvT.sleep(800);   // fixed-wait: and this one
    });
    after(async function () { if (coll) { wv._wvWithFilterWin(win, () => wv._clearAllFilters()); if (box.value) await search(""); if (wvT.nativeWindows()) Z.Prefs.setForWindow(win, MODE, modeBack); else Z.Prefs.set(MODE, modeBack); await wvT.erase(...made.filter((p) => Zotero.Items.exists(p.id))); await coll.eraseTx(); } });

    for (const [what, deep, n, whole] of /** @type {[string, boolean, number, boolean][]} */ ([["a paper erased, its files open", false, 1, true], ["a file erased, its annotation open", true, 3, false], ["a paper erased, its files and their annotations open", true, 5, true]])) {
        it(what, async function () {
            await open(deep);
            await (whole ? all[n].p : all[n].f).eraseTx();
            await wvT.sleep(1200);   // fixed-wait: the list's updates after an erase are over
            assert.deepEqual(list(), right());
        });
    }

    it("a filter on colours, which opens the files itself", async function () {
        await colours();
        await all[7].p.eraseTx();
        await wvT.sleep(4200);   // fixed-wait: every pass after an edit is over
        assert.deepEqual(list(), right());
    });

    // The same lines of Zotero's: a file put in the Trash with its annotations open took the paper's other files out too.
    for (const [n, filtered, found] of /** @type {[number, boolean, boolean][]} */ ([[0, false, false], [2, true, false], [4, false, true], [6, true, true]])) {
        it("a file put in the Trash and taken back, its annotation open" + (filtered ? ", a filter on colours" : "") + (found ? ", a search" : ""), async function () {
            const wait = filtered || found ? 4200 : 1200, { p, f } = all[n], open1 = () => rows().some((r) => r.ref.id === p.id && r.isOpen);
            if (found) await search(WORD);
            if (filtered) await colours(); else await open(true);
            assert.isTrue(open1() && rows().some((r) => r.ref.id === f.id && r.isOpen), "fixture: the paper and its file are open");
            assert.deepEqual(state(), FINE(), "fixture: every file is listed");
            await Zotero.Items.trashTx([f.id]);
            await wvT.sleep(wait);   // fixed-wait: every pass after an edit is over
            assert.deepEqual(state(), FINE(), "in the Trash");
            if (!filtered) assert.isTrue(open1(), "the paper stays open");
            f.deleted = false; await f.saveTx();
            await wvT.sleep(wait);   // fixed-wait: the same
            assert.deepEqual(state(), FINE(), "taken back");
        });
    }

    it("several files put in the Trash at once, two of them of one paper", async function () {
        await open(true);
        const some = [all[8].f, all[9].f, all[10].f, all[10].l];
        await Zotero.Items.trashTx(some.map((x) => x.id));
        await wvT.sleep(1200);   // fixed-wait: the list's updates are over
        assert.deepEqual(state(), FINE(), "in the Trash");
        await Zotero.DB.executeTransaction(async () => { for (const x of some) { x.deleted = false; await x.save(); } });
        await wvT.sleep(1200);   // fixed-wait: the same
        assert.deepEqual(state(), FINE(), "taken back");
    });
});
