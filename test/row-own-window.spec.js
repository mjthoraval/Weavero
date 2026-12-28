/* global describe, it, before, after, assert, Zotero, wvT */

// A row of the items list stands for the item of its OWN list. Until 2026-12-26 a row was looked up in the list of the
// main window in front, by its number: with two windows on different lists, a repaint of the one behind (an edit, a sync)
// judged its rows by the front window's items at the same places. An annotation lost its Related icon, or got another
// item's; the filter greyed the wrong rows. The same between two library tabs of one window (Zotero 11).

describe("Weavero — a row of the items list is looked up in its own list", function () {
    this.timeout(120000);
    /** @type {any} */ let wv;
    /** @type {any} */ let A;
    /** @type {any} */ let B;
    /** @type {any[]} */ const made = [];
    /** @type {any[]} */ const colls = [];
    // One paper with two annotations each; which of the two is related to something differs.
    /** @type {{ paper: any, notes: any[], coll: any }} */ let one;
    /** @type {{ paper: any, notes: any[], coll: any }} */ let two;

    const focused = (/** @type {any} */ w, /** @type {() => any} */ fn) => wv._wvWithMainWindow(w, fn);
    const viewOf = (/** @type {any} */ w) => w.ZoteroPane.itemsView;
    const rowEl = (/** @type {any} */ iv, /** @type {any} */ item) => {
        const i = iv.getRowIndexByID(item.id);
        return i === false || i === undefined ? null : iv.domEl.ownerDocument.getElementById(iv.id + "-row-" + i);
    };
    const icons = (/** @type {any} */ iv, /** @type {{ notes: any[] }} */ s) => s.notes.map((n) => { const r = rowEl(iv, n); return r ? !!r.querySelector(".wv-tree-rel-icon") : null; });
    /** Every drawn row of the list, with the item it is taken for and the item it shows. */
    const lookups = (/** @type {any} */ iv) => [...iv.domEl.querySelectorAll(".row")].filter((r) => /-row-\d+$/.test(r.id)).map((r) => {
        const got = wv._getItemFromTreeRow(r), own = iv.getRow(Number(r.id.split("-row-").pop())).ref;
        return [got && got.id, own.id];
    });
    const assertOwn = (/** @type {any} */ iv, /** @type {string} */ what) => {
        const l = lookups(iv);
        assert.isAtLeast(l.length, 4, what + ": its rows are drawn");
        assert.deepEqual(l.map((x) => x[0]), l.map((x) => x[1]), what);
    };

    const mkPaper = async (/** @type {string} */ name, /** @type {number} */ related, /** @type {any} */ to) => {
        const paper = await wvT.createItem("journalArticle", { title: "WV-TEST-OWNROW " + name });
        const coll = new Zotero.Collection({ name: "WV-TEST-OWNROW " + name });
        await coll.saveTx({ skipSelect: true });
        colls.push(coll);
        await Zotero.DB.executeTransaction(async () => { await coll.addItem(paper.id); });
        const att = await wvT.createTestPDFItem("wv-ownrow-" + name, { parentItemID: paper.id });
        const notes = [];
        for (let i = 0; i < 2; i++) {
            const n = /** @type {any} */ (new Zotero.Item("annotation"));
            n.libraryID = att.libraryID;
            n.parentID = att.id;
            n.annotationType = "highlight";
            n.annotationText = "text " + name + i;
            n.annotationComment = "comment " + name + i;
            n.annotationColor = "#ffd400";
            n.annotationSortIndex = "00000|00040" + i + "|00000";
            n.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[100, 390 - 20 * i, 400, 402 - 20 * i]] });
            await n.saveTx({ skipSelect: true });
            if (i === related) { n.addRelatedItem(to); await n.saveTx({ skipSelect: true }); }
            notes.push(n);
        }
        made.push(...notes, att, paper);
        return { paper, notes, coll };
    };
    /** Shows `s`'s collection in window `w`, opened down to its annotations. */
    const show = async (/** @type {any} */ w, /** @type {any} */ s) => {
        // A library tab just opened may not have its libraries in the left pane yet: Zotero's own selectCollection() then fails.
        assert.isOk(await wvT.waitFor(() => { const cv = w.ZoteroPane.collectionsView; return cv && cv._rowMap && cv._rowMap["L" + s.coll.libraryID] !== undefined ? true : null; }, 15000, 50), "the left pane has the library");
        // Zotero 11 calls a new tab loaded first and gives it its selection after: one made in between would be lost.
        const lv = wvT.nativeWindows() ? w.ZoteroPane.getLibraryView(w.Zotero_Tabs.selectedID) : null;
        if (lv && lv.waitForLibraryTabState) await lv.waitForLibraryTabState();
        await w.ZoteroPane.collectionsView.selectCollection(s.coll.id);
        assert.isOk(await wvT.waitFor(() => (viewOf(w).getRowIndexByID(s.paper.id) === 0 ? true : null), 15000, 50), "the collection is shown");
        await w.ZoteroPane.selectItem(s.notes[0].id);
        assert.isOk(await wvT.waitFor(() => (s.notes.every((/** @type {any} */ n) => rowEl(viewOf(w), n) && rowEl(viewOf(w), n).querySelector(".wv-text-wrap")) ? true : null), 15000, 50), "its annotations are drawn");
    };

    before(async () => {
        wv = wvT.plugin();
        for (const m of ["_wvWithMainWindow", "_getItemFromTreeRow", "_markCellLinks", "_applySelectionTargetVisuals"]) wvT.method(m);
        A = Zotero.getMainWindows()[0];
        if (A.Zotero_Tabs.selectedID !== "zotero-pane") A.Zotero_Tabs.select(A.Zotero_Tabs._tabs[0].id);
        const to = await wvT.createItem("book", { title: "WV-TEST-OWNROW related" });
        made.push(to);
        one = await mkPaper("one", 0, to);
        two = await mkPaper("two", 1, to);
        B = await wvT.openMainWindow();
        assert.isOk(B, "a second main window");
        await show(A, one);
        await show(B, two);
        assert.deepEqual([rowEl(viewOf(A), one.notes[0]).id.split("-row-").pop(), rowEl(viewOf(B), two.notes[0]).id.split("-row-").pop()], ["2", "2"], "the two lists hold their annotations at the same places");
    });

    after(async () => {
        await wvT.closeMainWindowsBut([A]);
        await A.ZoteroPane.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
        await wvT.erase(...made);
        for (const c of colls) await c.eraseTx();
    });

    it("each row is taken for the item it shows, whichever window is in front", async () => {
        for (const front of [A, B]) await focused(front, () => { assertOwn(viewOf(A), "the first window's rows"); assertOwn(viewOf(B), "the second window's rows"); });
    });

    it("the window behind, painted again: its annotations keep their own Related icons", async () => {
        await focused(B, () => wv._markCellLinks(B.document));
        assert.deepEqual(icons(viewOf(B), two), [false, true], "in front");
        await focused(A, () => wv._markCellLinks(B.document));
        assert.deepEqual(icons(viewOf(B), two), [false, true], "behind");
        await focused(B, () => wv._markCellLinks(A.document));
        assert.deepEqual(icons(viewOf(A), one), [true, false], "the first one, behind");
    });

    it("a comment edited while its window is behind: the row is drawn again with its own icon", async () => {
        await focused(A, async () => {
            two.notes[1].annotationComment = "comment two1 edited";
            await two.notes[1].saveTx({ skipSelect: true });
            const redrawn = () => { const r = rowEl(viewOf(B), two.notes[1]), w = r && r.querySelector(".wv-text-wrap"); return w && w.textContent === "comment two1 edited" ? true : null; };
            assert.isOk(await wvT.waitFor(redrawn, 10000, 50), "the row shows the new comment");
            await wvT.waitFor(() => (icons(viewOf(B), two)[1] ? true : null), 3000, 50);
        });
        assert.deepEqual(icons(viewOf(B), two), [false, true]);
    });

    it("the filter of the window behind greys its own rows", async () => {
        const classes = () => [...viewOf(B).domEl.querySelectorAll(".row")].map((r) => [r.classList.contains("wv-primary"), r.classList.contains("wv-not-target")]);
        const was = B._wvFilterState;
        try {
            // Has Related: in this list the second annotation answers, in the front window's the first.
            const g = wv._emptyFilterGroup();
            g.hasRelated = true;
            B._wvFilterState = { groups: [g], activeGroupIndex: 0 };
            await focused(B, () => wv._applySelectionTargetVisuals(B));
            const own = classes();
            assert.isTrue(own.some((c) => c[0]) && own.some((c) => c[1]), "in front: some rows answer, some do not: " + JSON.stringify(own));
            await focused(A, () => wv._applySelectionTargetVisuals(B));
            assert.deepEqual(classes(), own, "behind: the same rows");
        } finally {
            B._wvFilterState = was;
            await focused(B, () => wv._applySelectionTargetVisuals(B));
        }
    });

    it("two library tabs of one window: the rows of the one behind are looked up in its own list (Zotero 11)", async function () {
        if (!wvT.nativeWindows()) this.skip();
        const T = B.Zotero_Tabs, first = T.selectedID, back = viewOf(B);
        await B.ZoteroPane.newLibraryTab();
        const tab = await wvT.waitFor(() => T._tabs.find((/** @type {any} */ t) => t.id !== first && t.type.startsWith("library")) || null, 10000);
        T.select(tab.id);
        assert.isOk(await wvT.waitFor(() => { const v = B.ZoteroPane.getLibraryView(tab.id); return v && v.loaded && viewOf(B) && viewOf(B) !== back ? v : null; }, 15000), "a second library tab");
        try {
            await show(B, one);
            wv._markCellLinks(B.document);
            assert.deepEqual(icons(viewOf(B), one), [true, false], "the tab on screen");
            assert.deepEqual(icons(back, two), [false, true], "the tab behind");
            assertOwn(back, "the tab behind");
        } finally {
            T.select(first);
            T.close(tab.id);
        }
    });

    it("two library tabs of one window: the Links icons follow the columns of their own tab (Zotero 11)", async function () {
        if (!wvT.nativeWindows()) this.skip();
        const T = B.Zotero_Tabs, first = T.selectedID, back = viewOf(B);
        const at = (/** @type {any} */ iv) => iv.tree._columns._columns.findIndex((/** @type {any} */ c) => /weaveroLinks$/.test(String(c.dataKey)));
        const setShown = (/** @type {any} */ iv, /** @type {boolean} */ on) => { const C = iv.tree._columns; if (!C._columns[at(iv)].hidden !== on) C.toggleHidden(at(iv)); };
        const linkIcon = (/** @type {any} */ iv, /** @type {any} */ s) => { const r = rowEl(iv, s.notes[0]); return r ? !!r.querySelector(".wv-tree-lk-icon") : null; };
        assert.isAtLeast(at(back), 0, "the Links column is there");
        for (const s of [one, two]) { s.notes[0].annotationComment = "see zotero://select/library/items/" + s.paper.key; await s.notes[0].saveTx({ skipSelect: true }); }
        await wv._wvBlEnsure();
        assert.isOk(await wvT.waitFor(() => (wv._wvLkOwnCount(one.notes[0]) === 1 && wv._wvLkOwnCount(two.notes[0]) === 1 ? true : null), 10000), "each comment carries one link");
        const wasShown = !back.tree._columns._columns[at(back)].hidden;
        await B.ZoteroPane.newLibraryTab();
        const tab = await wvT.waitFor(() => T._tabs.find((/** @type {any} */ t) => t.id !== first && t.type.startsWith("library")) || null, 10000);
        T.select(tab.id);
        assert.isOk(await wvT.waitFor(() => { const v = B.ZoteroPane.getLibraryView(tab.id); return v && v.loaded && viewOf(B) && viewOf(B) !== back ? v : null; }, 15000), "a second library tab");
        try {
            await show(B, one);
            for (const [here, there] of [[true, false], [false, true]]) {
                setShown(viewOf(B), here);
                setShown(back, there);
                const both = () => [linkIcon(viewOf(B), one), linkIcon(back, two)];
                await wvT.waitFor(() => { wv._markCellLinks(B.document); return JSON.stringify(both()) === JSON.stringify([here, there]) ? true : null; }, 5000, 100);
                assert.deepEqual(both(), [here, there], "column shown in the tab on screen: " + here + ", in the one behind: " + there);
            }
        } finally {
            setShown(back, wasShown);
            T.select(first);
            T.close(tab.id);
        }
    });
});
