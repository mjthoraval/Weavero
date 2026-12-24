/* global describe, it, before, after, assert, Zotero, wvT, IOUtils, PathUtils */

// "Not Duplicates" in Duplicate Items (src/modules/nondup.ts, src/lib/nondup.ts; MJT
// 2026-12-04, plan work/nondup-plan-2026-12-04.md in the maintainer's private layer).
//
// The marks live in `<data dir>/weavero/nondup.json`: nothing is written to an item. A
// layer on Zotero.Duplicates#_findDuplicates replaces `_sets` after Zotero's pass, so the
// list (getSearchObject) and the click that selects a set (getSetItemsByItemID) both
// follow. Everything here runs in My Library of the temp profile, never a group.

describe("Weavero — Not Duplicates in Duplicate Items", function () {
    this.timeout(240000);
    /** @type {any} */ let wv = null;
    /** @type {any} */ let lib = null;
    /** @type {any} */ let win = null;
    /** @type {any[]} */ const made = [];
    const nonce = "WV-NONDUP " + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    const libID = () => Zotero.Libraries.userLibraryID;
    /** Zotero's duplicates classes (not in zotero-types). */
    const Z = /** @type {any} */ (Zotero);
    let n = 0;

    /** A journal article with this title (and DOI, when given). */
    async function article(title, doi) {
        const it = /** @type {any} */ (new Zotero.Item("journalArticle"));
        it.libraryID = libID();
        it.setField("title", title);
        it.setField("pages", String(++n));
        if (doi) it.setField("DOI", doi);
        await it.saveTx();
        made.push(it);
        return it;
    }
    /** Zotero's duplicate sets as Weavero leaves them, through Zotero's own API. */
    async function dupNow() {
        const d = /** @type {any} */ (new Z.Duplicates(libID()));
        await d.getSearchObject();
        return d;
    }
    const setOf = (d, it) => d.getSetItemsByItemID(it.id).slice().sort((a, b) => a - b);
    const shown = (d, it) => d._sets.findAll(true).includes(it.id);
    const idsOf = (...its) => its.map((i) => i.id).sort((a, b) => a - b);
    /** Remove every mark this spec made (the store is the temp profile's). */
    async function clearMarks() {
        const s = await wv._wvNdStoreForTest();
        delete s.libraries.u;
        await wv._wvNdSave();
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvNdInit", "_wvNdTeardown", "_wvNdMarkItems", "_wvNdUnmarkItems", "_wvNdApply", "_wvNdSetMode",
            "_wvNdExportDoc", "_wvNdImportDoc", "_wvNdStoreForTest", "_wvNdPaneWire", "_wvNdItemsMenu", "_wvNdFunnelSection"]) wvT.method(m);
        lib = wvT.lib();
        if (!lib || typeof lib.wvWrapLayers !== "function") wvT.absent("Zotero.Weavero.lib.wvWrapLayers");
        win = Zotero.getMainWindow();
        await clearMarks();
    });

    after(async function () {
        try { await wv._wvNdSetMode(win, "dup"); } catch (e) {}
        try { await clearMarks(); } catch (e) {}
        // The Undo notice of the last mark stays 8 s: take it down, or the next spec's
        // window snapshot (window-wiring.spec.js) sees it come and go.
        for (const w of Zotero.getMainWindows()) {
            try { const t = w.document.getElementById("wv-nd-toast"); if (t) t.remove(); } catch (e) {}
        }
        try { await /** @type {any} */ (win.ZoteroPane).collectionsView.selectLibrary(libID()); } catch (e) {}
        await wvT.erase(...made.filter((it) => Zotero.Items.get(it.id)));
    });

    it("lays its layers on Zotero's duplicate pass and on the forest's union", function () {
        assert.isTrue(lib.wvWrapLayers(Z.Duplicates.prototype, "_findDuplicates").some((l) => l.layer === "nondup"), "_findDuplicates");
        assert.isTrue(lib.wvWrapLayers(Z.DisjointSetForest.prototype, "union").some((l) => l.layer === "nondup"), "union");
    });

    it("a marked set leaves Duplicate Items; nothing is written to the items", async function () {
        const A = await article(nonce + " one"), B = await article(nonce + " one");
        let d = await dupNow();
        assert.deepEqual(setOf(d, A), idsOf(A, B), "Zotero's set before the mark");
        const modA = A.dateModified, modB = B.dateModified;
        assert.strictEqual(await wv._wvNdMarkItems(win, [A, B]), 2, "two items marked");
        d = await dupNow();
        assert.isFalse(shown(d, A) || shown(d, B), "neither is in the list any more");
        assert.strictEqual(/** @type {any} */ (Zotero.Items.get(A.id)).dateModified, modA, "A's Date Modified untouched");
        assert.strictEqual(/** @type {any} */ (Zotero.Items.get(B.id)).dateModified, modB, "B's Date Modified untouched");
        const s = await wv._wvNdStoreForTest();
        assert.strictEqual(s.libraries.u.pairs.length, 1, "one pair stored");
        const file = PathUtils.join(Zotero.DataDirectory.dir, "weavero", "nondup.json");
        // A loop of our own: wvT.waitFor does not await an async predicate (its promise is
        // truthy, so the 5 s wait was one read, never awaited -- T5 waitfor-audit, 2026-12-20).
        const holds = async () => {
            try { return JSON.parse(await IOUtils.readUTF8(file)).libraries.u.pairs.length === 1; } catch (e) { return false; }
        };
        const b = wvT.budget(5000);
        let ok = await holds();
        while (!ok && !b.over()) { await wvT.sleep(50); ok = await holds(); }
        assert.isOk(ok, "nondup.json holds the pair");
        await clearMarks();
    });

    it("a second Mark of pairs already marked keeps the first notice and its Undo (review 2026-12-04)", async function () {
        const A = await article(nonce + " twice"), B = await article(nonce + " twice");
        assert.strictEqual(await wv._wvNdMarkItems(win, [A, B]), 2, "two items marked");
        const first = win.document.getElementById("wv-nd-toast");
        assert.isOk(first, "the notice with Undo");
        // A double-click, or the button then the menu entry, before the list refreshed.
        assert.strictEqual(await wv._wvNdMarkItems(win, [A, B]), 0, "nothing new to mark");
        assert.strictEqual(win.document.getElementById("wv-nd-toast"), first, "the first notice stays, not one whose Undo removes nothing");
        assert.strictEqual((await wv._wvNdStoreForTest()).libraries.u.pairs.length, 1, "one pair stored");
        await clearMarks();
    });

    it("A, B, C with one title, A-B marked: {A, C}; then A-C marked: {B, C}", async function () {
        const A = await article(nonce + " abc"), B = await article(nonce + " abc"), C = await article(nonce + " abc");
        await wv._wvNdMarkItems(win, [A, B]);
        let d = await dupNow();
        assert.deepEqual(setOf(d, C), idsOf(A, C), "C is shown with A");
        assert.isFalse(shown(d, B), "B is in no set");
        await wv._wvNdMarkItems(win, [A, C]);
        d = await dupNow();
        assert.deepEqual(setOf(d, B), idsOf(B, C), "B and C now");
        assert.isFalse(shown(d, A), "A is in no set");
        await clearMarks();
    });

    it("a run overtaken by a later one never writes its result over the later run's forest (review 2026-12-04)", async function () {
        const A = await article(nonce + " overlap"), B = await article(nonce + " overlap"), C = await article(nonce + " overlap");
        await wv._wvNdMarkItems(win, [A, B]);
        const d = /** @type {any} */ (new Z.Duplicates(libID()));
        const p = d._findDuplicates();
        // A second run starts now: Zotero's pass puts its own forest in `_sets` at once. Stand
        // in with a forest that joins A, B, C, as a finished pass of that run would.
        const later = new Z.DisjointSetForest();
        later.union(d._getObjectFromID(A.id), d._getObjectFromID(B.id));
        later.union(d._getObjectFromID(A.id), d._getObjectFromID(C.id));
        d._sets = later;
        await p;
        assert.strictEqual(d._sets, later, "the first run's apply left the later run's forest alone");
        // A run nobody overtakes still applies the mark.
        const d2 = await dupNow();
        assert.deepEqual(setOf(d2, C), idsOf(A, C), "one run: {A, C}");
        await clearMarks();
    });

    it("overlapping runs over an async layer below Weavero's (Zoplicate's) end with the later run's whole forest (review 2026-12-04, round 2)", async function () {
        // Zoplicate started first: its async _findDuplicates patch is the "native" Weavero's
        // layer wraps, and it awaits before Zotero's pass, so `_sets` has not changed when
        // Weavero's layer reads it after the call. Run 2's pass stands in for Zotero's: a new
        // forest in `_sets` at its start, filled through a local, the rest after an await.
        const A = await article(nonce + " zopl"), B = await article(nonce + " zopl"), C = await article(nonce + " zopl");
        await wv._wvNdMarkItems(win, [A, B]);
        const P = Z.Duplicates.prototype;
        const d = /** @type {any} */ (new Z.Duplicates(libID()));
        wv._wvNdTeardown();
        const nativeFind = P._findDuplicates;
        let calls = 0, run1PassDone = false;
        /** @type {any} */ let open1 = null, open2 = null;
        const gate1 = new Promise((res) => { open1 = res; }), gate2 = new Promise((res) => { open2 = res; });
        P._findDuplicates = async function () {
            if (this !== d) return nativeFind.apply(this, arguments);
            const k = ++calls;
            await null;   // as Zoplicate's `await db.getNonDuplicates(...)`
            if (k === 1) {
                await nativeFind.apply(this, arguments);
                run1PassDone = true;
                await gate1;
                return;
            }
            const sets = new Z.DisjointSetForest();
            this._sets = sets;
            sets.union(this._getObjectFromID(A.id), this._getObjectFromID(B.id));
            await gate2;
            sets.union(this._getObjectFromID(A.id), this._getObjectFromID(C.id));
        };
        try {
            wv._wvNdInit();
            assert.isTrue(lib.wvWrapLayers(P, "_findDuplicates").some((l) => l.layer === "nondup"), "Weavero's layer over the async patch");
            const p1 = d._findDuplicates();
            assert.isOk(await wvT.waitFor(() => run1PassDone, 20000), "run 1's pass finished");
            const s1 = d._sets;
            const p2 = d._findDuplicates();
            assert.isOk(await wvT.waitFor(() => calls === 2 && d._sets !== s1, 5000), "run 2's pass under way (its forest in _sets, A-B joined)");
            // Run 1 ends while run 2's pass is half done.
            open1();
            await p1;
            open2();
            await p2;
            assert.deepEqual(setOf(d, C), idsOf(A, C), "{A, C}: run 2's later match is there, A-B kept apart");
            assert.isFalse(shown(d, B), "B is in no set");
        }
        finally {
            if (open1) open1();
            if (open2) open2();
            wv._wvNdTeardown();
            P._findDuplicates = nativeFind;
            wv._wvNdInit();
            for (const w of Zotero.getMainWindows()) { try { wv._wvNdPaneWire(w); } catch (e) {} }
            await clearMarks();
        }
    });

    it("a later run that rejects before the earlier one ends never stops the earlier run's apply (review 2026-12-04, round 2's check)", async function () {
        // Zoplicate's patch below Weavero's layer: run 2 fails at its first await (its DB read),
        // before Zotero's pass, so `_sets` stays run 1's complete forest and run 1 must apply.
        const A = await article(nonce + " rej"), B = await article(nonce + " rej"), C = await article(nonce + " rej");
        await wv._wvNdMarkItems(win, [A, B]);
        const P = Z.Duplicates.prototype;
        const d = /** @type {any} */ (new Z.Duplicates(libID()));
        wv._wvNdTeardown();
        const nativeFind = P._findDuplicates;
        let calls = 0, run1PassDone = false;
        /** @type {any} */ let open1 = null;
        const gate1 = new Promise((res) => { open1 = res; });
        P._findDuplicates = async function () {
            if (this !== d) return nativeFind.apply(this, arguments);
            const k = ++calls;
            await null;   // as Zoplicate's `await db.getNonDuplicates(...)`
            if (k === 1) {
                await nativeFind.apply(this, arguments);
                run1PassDone = true;
                await gate1;
                return;
            }
            throw new Error("wv-test: the plugin below failed its DB read");
        };
        try {
            wv._wvNdInit();
            const p1 = d._findDuplicates();
            assert.isOk(await wvT.waitFor(() => run1PassDone, 20000), "run 1's pass finished");
            let rejected = false;
            try { await d._findDuplicates(); }
            catch (e) { rejected = true; }
            assert.isTrue(rejected, "run 2 rejected, as the layer below did");
            open1();
            await p1;
            assert.deepEqual(setOf(d, C), idsOf(A, C), "run 1 applied the mark: {A, C}");
            assert.isFalse(shown(d, B), "B is in no set");
        }
        finally {
            if (open1) open1();
            wv._wvNdTeardown();
            P._findDuplicates = nativeFind;
            wv._wvNdInit();
            for (const w of Zotero.getMainWindows()) { try { wv._wvNdPaneWire(w); } catch (e) {} }
            await clearMarks();
        }
    });

    it("three items with one DOI, A-B and A-C marked: B and C stay one set (Zotero's star pass)", async function () {
        const doi = "10.9999/" + nonce.replace(/\W/g, "").toLowerCase();
        const A = await article(nonce + " doi a", doi), B = await article(nonce + " doi b", doi.toUpperCase()), C = await article(nonce + " doi c", " " + doi);
        await wv._wvNdMarkItems(win, [A, B]);
        await wv._wvNdMarkItems(win, [A, C]);
        const d = await dupNow();
        assert.deepEqual(setOf(d, B), idsOf(B, C), "B-C kept");
        await clearMarks();
    });

    it("trash then restore: the mark comes back with the item", async function () {
        const A = await article(nonce + " trash"), B = await article(nonce + " trash"), C = await article(nonce + " trash");
        await wv._wvNdMarkItems(win, [A, B]);
        A.deleted = true;
        await A.saveTx();
        let d = await dupNow();
        assert.deepEqual(setOf(d, B), idsOf(B, C), "A in the trash: Zotero's B-C");
        A.deleted = false;
        await A.saveTx();
        d = await dupNow();
        assert.isTrue(setOf(d, B).every((id) => id !== A.id), "restored: A never with B");
        await clearMarks();
    });

    it("a mark on an item merged away follows the master (dc:replaces); a merge of the two marked makes the mark void", async function () {
        const A = await article(nonce + " merge"), C = await article(nonce + " merge"), D = await article(nonce + " merge");
        await wv._wvNdMarkItems(win, [C, D]);
        await Zotero.Items.merge(A, [C]);
        let d = await dupNow();
        assert.isFalse(shown(d, A) && setOf(d, A).includes(D.id), "C-D acts as A-D: A and D not one set");
        // Now merge D into A: the mark resolves to one item, void, and nothing breaks.
        await Zotero.Items.merge(A, [D]);
        d = await dupNow();
        assert.isFalse(shown(d, A), "A alone: no set");
        await clearMarks();
    });

    it("the three modes and Remove Mark (the window's Duplicate Items view)", async function () {
        const A = await article(nonce + " modes"), B = await article(nonce + " modes");
        await wv._wvNdMarkItems(win, [A, B]);
        const ZP = /** @type {any} */ (win.ZoteroPane);
        // CHANGED ON PURPOSE (run nondup3, 2026-12-04): Duplicate Items is a hidden virtual row
        // in a fresh profile, so selectByID("D1") selected nothing and every later check ran in
        // My Library. Show and select it as merge-newest.spec.js does, and assert it.
        // Zotero 10+ views keep `collectionTreeRows` (plural); Zotero 9 the singular.
        const rowOf = () => {
            const v = /** @type {any} */ (ZP.itemsView);
            return v && ((Array.isArray(v.collectionTreeRows) && v.collectionTreeRows[0]) || v.collectionTreeRow);
        };
        await ZP.setVirtual(libID(), "duplicates", true, true);
        assert.isOk(await wvT.waitFor(() => { const r = rowOf(); return !!(r && r.isDuplicates()); }, 10000), "Duplicate Items is selected");
        const iv = ZP.itemsView;
        const has = (it) => iv.getRowIndexByID(it.id) !== false;
        await wv._wvNdSetMode(win, "dup");
        // CHANGED ON PURPOSE (run nondup2, 2026-12-04): wvT.waitFor answers null, not false,
        // when its predicate never holds; the assertion read that as a failure.
        assert.isNotOk(await wvT.waitFor(() => has(A), 1500), "Duplicates: A hidden");
        await wv._wvNdSetMode(win, "not");
        assert.isOk(await wvT.waitFor(() => has(A) && has(B), 5000), "Not Duplicates: A and B shown");
        assert.deepEqual(rowOf().ref.getSetItemsByItemID(A.id).slice().sort((x, y) => x - y), idsOf(A, B), "a click selects the marked group");
        await wv._wvNdSetMode(win, "both");
        assert.isOk(await wvT.waitFor(() => has(A) && has(B), 5000), "Both: A and B shown");
        // The funnel's section shows only in Duplicate Items.
        assert.isOk(wv._wvNdFunnelSection(win.document, win), "the funnel section in Duplicate Items");
        await wv._wvNdSetMode(win, "not");
        assert.strictEqual(await wv._wvNdUnmarkItems(win, [A, B]), 1, "Remove Mark removed the pair");
        await wv._wvNdSetMode(win, "dup");
        assert.isOk(await wvT.waitFor(() => has(A) && has(B), 5000), "Duplicates again: the set is back");
        await ZP.collectionsView.selectLibrary(libID());
        assert.isNull(wv._wvNdFunnelSection(win.document, win), "no funnel section outside Duplicate Items");
        await clearMarks();
    });

    /** A Zotero 11 window with library tabs, as nondup.ts reads one: `libraryViews` in
     *  creation order, `itemsView` the ACTIVE view's (zoteroPane.js). `rows`: per view, the
     *  Duplicates object it shows, or null for a view elsewhere (My Library). */
    function fakeTabsWin(rows, active, panes) {
        const views = rows.map((dup, i) => ({
            itemsView: { collectionTreeRows: [{ isDuplicates: () => !!dup, ref: dup || null }] },
            contains: (n) => !!(panes && panes[i] === n),
        }));
        return { views, win: { ZoteroPane: { libraryViews: views, libraryView: views[active], itemsView: views[active].itemsView } } };
    }

    it("library tabs: the funnel, the mode and the items menu act in the ACTIVE tab (review 2026-12-04)", async function () {
        const A = await article(nonce + " tabs"), B = await article(nonce + " tabs");
        const D1 = new Z.Duplicates(libID()), D2 = new Z.Duplicates(libID());
        const menuHas = (fake) => {
            const menu = win.document.createXULElement("menupopup");
            wv._wvNdItemsMenu(win.document, menu, [A, B], fake);
            return !!menu.querySelector("#wv-itemmenu-nondup");
        };
        // Tab 1 in Duplicate Items, tab 2 (active) in My Library.
        let f = fakeTabsWin([D1, null], 1).win;
        assert.isNull(wv._wvNdFunnelSection(win.document, f), "no mode section in a tab not in Duplicate Items");
        assert.isFalse(menuHas(f), "no Not Duplicates entry outside Duplicate Items");
        await wv._wvNdSetMode(f, "not");
        assert.strictEqual(wv._wvNdModeOf(D1), "dup", "the background tab's mode untouched");
        assert.isFalse(wv._wvNdModeActive(f), "no funnel dot in the active tab");
        // Both tabs in Duplicate Items of My Library, tab 2 active: its mode, not tab 1's.
        f = fakeTabsWin([D1, D2], 1).win;
        try {
            await wv._wvNdSetMode(f, "not");
            assert.strictEqual(wv._wvNdModeOf(D2), "not", "the active tab's mode set");
            assert.strictEqual(wv._wvNdModeOf(D1), "dup", "tab 1's mode untouched");
            assert.isTrue(menuHas(f), "the entry in the active tab in Duplicate Items");
        }
        finally {
            await wv._wvNdSetMode(f, "dup");
        }
    });

    it("library tabs: the merge pane's button follows its OWN tab's mode (review 2026-12-04)", async function () {
        const A = await article(nonce + " pane tabs"), B = await article(nonce + " pane tabs");
        const D1 = new Z.Duplicates(libID()), D2 = new Z.Duplicates(libID());
        // A stand-in merge pane: Zotero's Merge button in its box, in tab 2's library view.
        const box = win.document.createXULElement("vbox");
        const merge = win.document.createXULElement("button");
        merge.id = "zotero-duplicates-merge-button";
        box.appendChild(merge);
        const doc = { defaultView: null, createXULElement: (t) => win.document.createXULElement(t) };
        const pane = { ownerDocument: doc, _items: [A, B], querySelector: (s) => box.querySelector(s) };
        const tab1 = fakeTabsWin([D1, D2], 0, [null, pane]).win, tab2 = fakeTabsWin([D1, D2], 1, [null, pane]).win;
        const label = () => { const b = box.querySelector("#wv-nd-button"); return b && b.getAttribute("label"); };
        try {
            // Tab 1 (active) in Not Duplicates; the pane is tab 2's, in Duplicates.
            doc.defaultView = tab1;
            await wv._wvNdSetMode(tab1, "not");
            wv._wvNdPaneDecorate(pane);
            assert.strictEqual(label(), "Not Duplicates", "tab 2's pane reads tab 2's mode, not tab 1's (en-US runner)");
            // Tab 2 in Not Duplicates too: its pane offers Remove Mark.
            doc.defaultView = tab2;
            await wv._wvNdSetMode(tab2, "not");
            wv._wvNdPaneDecorate(pane);
            assert.strictEqual(label(), "Remove Mark", "tab 2's own mode");
        }
        finally {
            await wv._wvNdSetMode(tab1, "dup");
            await wv._wvNdSetMode(tab2, "dup");
        }
    });

    /** The window's merge pane, after `ids` are selected in the view shown and Zotero's Merge
     *  Items is run on them (zoteroPane.js mergeSelectedItems: the item pane in its duplicates
     *  mode, setItems on the selection). */
    async function mergePaneFor(ZP, ids) {
        const lv = ZP.libraryView;
        if (lv && typeof lv.waitForLibraryTabState === "function") await lv.waitForLibraryTabState();
        const iv = ZP.itemsView;
        if (iv && typeof iv.selectItems === "function") await iv.selectItems(ids);
        else if (lv && typeof lv.selectItems === "function") await lv.selectItems(ids);
        else await ZP.selectItems(ids);
        await wvT.waitFor(() => ZP.getSelectedItems(true).length >= ids.length, 8000);
        ZP.mergeSelectedItems();
        const ip = /** @type {any} */ ((lv && lv.itemPane) || ZP.itemPane);
        return /** @type {any} */ (ip && (ip._duplicatesPane || ip.querySelector("duplicates-merge-pane")));
    }

    // CHANGED ON PURPOSE (merge review 2026-12-04, trial1202): this test ran Merge Items in My
    // Library, where the button must NOT show (the next test); it now runs in Duplicate Items,
    // the button's place, with the same checks.
    it("the merge pane carries the Not Duplicates button after Zotero's Merge button", async function () {
        const A = await article(nonce + " pane"), B = await article(nonce + " pane");
        const ZP = /** @type {any} */ (win.ZoteroPane);
        const rowOf = () => {
            const v = /** @type {any} */ (ZP.itemsView);
            return v && ((Array.isArray(v.collectionTreeRows) && v.collectionTreeRows[0]) || v.collectionTreeRow);
        };
        await ZP.setVirtual(libID(), "duplicates", true, true);
        assert.isOk(await wvT.waitFor(() => { const r = rowOf(); return !!(r && r.isDuplicates()); }, 10000), "Duplicate Items is selected");
        assert.isOk(await wvT.waitFor(() => ZP.itemsView.getRowIndexByID(A.id) !== false && ZP.itemsView.getRowIndexByID(B.id) !== false, 8000), "fixture: A and B listed as duplicates");
        try {
            const pane = await mergePaneFor(ZP, [A.id, B.id]);
            assert.isOk(pane, "the merge pane");
            const btn = await wvT.waitFor(() => pane.querySelector("#wv-nd-button"), 3000, 30);
            assert.isOk(btn, "the button");
            assert.strictEqual(btn.previousElementSibling && btn.previousElementSibling.id, "zotero-duplicates-merge-button", "right after Zotero's Merge button");
            assert.strictEqual(btn.getAttribute("label"), "Not Duplicates", "its label (en-US runner)");
        }
        finally {
            await ZP.collectionsView.selectLibrary(libID());
        }
    });

    // Merge review 2026-12-04 (trial1202): Zotero's Merge Items on a selection outside Duplicate
    // Items shows the same merge pane, and "Not Duplicates" showed there too and marked the pair;
    // a pane decorated in Duplicate Items kept its button when reused. Outside Duplicate Items the
    // pane is Zotero's alone.
    it("Merge Items outside Duplicate Items: the merge pane has no Not Duplicates button nor marks line", async function () {
        const A = await article(nonce + " merge outside A"), B = await article(nonce + " merge outside B");
        const ZP = /** @type {any} */ (win.ZoteroPane);
        await ZP.collectionsView.selectLibrary(libID());
        const pane = await mergePaneFor(ZP, [A.id, B.id]);
        assert.isOk(pane, "the merge pane");
        assert.isOk(pane.querySelector("#zotero-duplicates-merge-button"), "fixture: Zotero's Merge button");
        await wvT.sleep(150); // fixed-wait: an absence -- a decoration that should NOT come
        assert.isNull(pane.querySelector("#wv-nd-button"), "no Not Duplicates button");
        assert.isNull(pane.querySelector("#wv-nd-info"), "no marks line");
        await ZP.collectionsView.selectLibrary(libID());
    });

    // Issue #87 (2026-12-15): a Book and a Journal Article with one title are one set (Zotero's
    // title pass does not compare types, duplicates.js), and selecting it shows Zotero's "Merged
    // items must all be of the same item type." -- setItems returns false and the item pane shows
    // its MESSAGE pane (duplicatesMergePane.js setItems -> itemPane.js setItemPaneMessage), so the
    // button inside the merge pane is never seen. The button goes below that message and acts on
    // the items setItems was given; the merge stays Zotero's (impossible). Both modes.
    /** A book with this title. */
    async function book(title) {
        const it = /** @type {any} */ (new Zotero.Item("book"));
        it.libraryID = libID();
        it.setField("title", title);
        await it.saveTx();
        made.push(it);
        return it;
    }
    /** The item pane of the window's active library view (a Zotero 11 tab's, or the one pane). */
    const itemPaneOf = (ZP) => /** @type {any} */ ((ZP.libraryView && ZP.libraryView.itemPane) || ZP.itemPane);
    async function selectIn(ZP, ids) {
        const lv = ZP.libraryView;
        if (lv && typeof lv.waitForLibraryTabState === "function") await lv.waitForLibraryTabState();
        await ZP.itemsView.selectItems(ids);
        await wvT.waitFor(() => ZP.getSelectedItems(true).length >= ids.length, 8000);
    }

    it("two items of different types (#87): Not Duplicates below Zotero's type message; Remove Mark in Not Duplicates", async function () {
        const title = nonce + " types";
        const A = await article(title), B = await book(title);
        const ZP = /** @type {any} */ (win.ZoteroPane);
        const rowOf = () => {
            const v = /** @type {any} */ (ZP.itemsView);
            return v && ((Array.isArray(v.collectionTreeRows) && v.collectionTreeRows[0]) || v.collectionTreeRow);
        };
        const has = (it) => ZP.itemsView.getRowIndexByID(it.id) !== false;
        const typeMsg = Zotero.getString("pane.item.duplicates.onlySameItemType");
        await ZP.setVirtual(libID(), "duplicates", true, true);
        assert.isOk(await wvT.waitFor(() => { const r = rowOf(); return !!(r && r.isDuplicates()); }, 10000), "Duplicate Items is selected");
        assert.isOk(await wvT.waitFor(() => has(A) && has(B), 8000), "fixture: the article and the book listed as duplicates");
        try {
            await selectIn(ZP, [A.id, B.id]);
            const ip = itemPaneOf(ZP);
            const box = ip && ip.querySelector("#zotero-item-pane-message-box");
            assert.isOk(await wvT.waitFor(() => !!box && ip.mode === "message" && (box.textContent || "").includes(typeMsg), 5000),
                "fixture: Zotero's type message, the merge pane not shown (mode " + (ip && ip.mode) + ")");
            const btn = await wvT.waitFor(() => box.querySelector("#wv-nd-msg-button"), 3000, 30);
            assert.isOk(btn, "the Not Duplicates button in Zotero's message box (#87)");
            assert.strictEqual(btn.getAttribute("label"), "Not Duplicates", "its label (en-US runner)");
            const prev = btn.previousElementSibling;
            assert.isOk(prev && (prev.textContent || "").includes(typeMsg), "below Zotero's message");
            assert.isAbove(btn.getBoundingClientRect().height, 0, "laid out (the message pane is the one shown)");
            // The items menu offered it already (the reporter's own reading): still there.
            const menu = win.document.createXULElement("menupopup");
            wv._wvNdItemsMenu(win.document, menu, [A, B], win);
            assert.isOk(menu.querySelector("#wv-itemmenu-nondup"), "the items menu entry for the same selection");
            // The button marks THESE two items, not the merge pane's earlier `_items`. The store in
            // memory is one object, changed in place: a SYNCHRONOUS predicate (wvT.waitFor ends at
            // once on a promise).
            const s = await wv._wvNdStoreForTest();
            btn.doCommand();
            assert.isOk(await wvT.waitFor(() => !!(s.libraries.u && s.libraries.u.pairs.length === 1), 5000), "the pair is marked");
            assert.sameMembers([s.libraries.u.pairs[0].a, s.libraries.u.pairs[0].b], [A.key, B.key], "the pair is the article and the book");
            assert.isOk(await wvT.waitFor(() => !has(A) && !has(B), 5000), "the set left Duplicate Items");
            // Not Duplicates mode: the same message, now Remove Mark and the marks line.
            await wv._wvNdSetMode(win, "not");
            assert.isOk(await wvT.waitFor(() => has(A) && has(B), 5000), "Not Duplicates: both shown");
            await selectIn(ZP, [A.id, B.id]);
            const ip2 = itemPaneOf(ZP);
            const box2 = ip2.querySelector("#zotero-item-pane-message-box");
            const rm = await wvT.waitFor(() => {
                const b = box2.querySelector("#wv-nd-msg-button");
                return b && b.getAttribute("label") === "Remove Mark" ? b : null;
            }, 5000, 30);
            assert.isOk(rm, "Remove Mark below the type message");
            const info = box2.querySelector("#wv-nd-msg-info");
            assert.isOk(info && /1/.test(info.textContent || ""), "the marks line: 1 pair (" + (info && info.textContent) + ")");
            rm.doCommand();
            assert.isOk(await wvT.waitFor(() => !s.libraries.u || !s.libraries.u.pairs.length, 5000), "Remove Mark removed the pair");
        }
        finally {
            try { await wv._wvNdSetMode(win, "dup"); } catch (e) {}
            await ZP.collectionsView.selectLibrary(libID());
            await clearMarks();
        }
    });

    it("Merge Items outside Duplicate Items on two types (#87): Zotero's message alone, no button", async function () {
        const A = await article(nonce + " types outside"), B = await book(nonce + " types outside");
        const ZP = /** @type {any} */ (win.ZoteroPane);
        await ZP.collectionsView.selectLibrary(libID());
        const pane = await mergePaneFor(ZP, [A.id, B.id]);
        assert.isOk(pane, "the merge pane");
        const ip = itemPaneOf(ZP);
        const box = ip.querySelector("#zotero-item-pane-message-box");
        const typeMsg = Zotero.getString("pane.item.duplicates.onlySameItemType");
        assert.isOk(await wvT.waitFor(() => (box.textContent || "").includes(typeMsg), 5000), "fixture: Zotero's type message");
        await wvT.sleep(150); // fixed-wait: an absence -- a decoration that should NOT come
        assert.isNull(box.querySelector("#wv-nd-msg-button"), "no Not Duplicates button");
        assert.isNull(box.querySelector("#wv-nd-msg-info"), "no marks line");
        await ZP.collectionsView.selectLibrary(libID());
    });

    it("export is Zoplicate's format; an import merges and keeps pairs for absent items", async function () {
        const A = await article(nonce + " io"), B = await article(nonce + " io");
        await wv._wvNdMarkItems(win, [A, B]);
        const doc = await wv._wvNdExportDoc();
        assert.strictEqual(doc.format, "zoplicate-nonduplicates");
        const u = doc.libraries.find((l) => l.libraryType === "user");
        assert.isOk(u && u.pairs.some((p) => [p.key1, p.key2].sort().join() === [A.key, B.key].sort().join()), "the pair, by keys");
        const r = await wv._wvNdImportDoc({ format: "zoplicate-nonduplicates", version: 1, exportedAt: "", libraries: [
            { libraryType: "user", groupID: null, libraryName: "", pairs: [{ key1: A.key, key2: B.key }, { key1: "ZZZZ0001", key2: "ZZZZ0002" }] },
        ] });
        assert.strictEqual(r.already, 1, "the pair already there");
        assert.strictEqual(r.added, 1, "the absent pair kept");
        assert.strictEqual(r.waiting, 1, "and counted as waiting");
        let threw = false;
        try { await wv._wvNdImportDoc({ format: "other" }); } catch (e) { threw = true; }
        assert.isTrue(threw, "a file of another format is refused");
        await clearMarks();
    });

    // Review r3 (2026-12-23), finding 3: a mark or an import that is not on disk said
    // "Marked" / "Imported". FAILS before the fix: the notice says Marked.
    /** Run `fn` while nondup.json cannot be written (a folder with a file in it holds its name). */
    async function withWriteRefused(fn) {
        const path = lib.wvStorePath("nondup.json"), aside = path + ".wvtest-aside";
        await wv._wvNdSave();
        const had = await IOUtils.exists(path);
        if (had) await IOUtils.move(path, aside);
        await IOUtils.makeDirectory(path);
        await IOUtils.writeUTF8(PathUtils.join(path, "x"), "x");
        try { await fn(); }
        finally {
            await IOUtils.remove(path, { recursive: true, ignoreAbsent: true });
            if (had) await IOUtils.move(aside, path);
        }
    }
    const notice = () => { const t = win.document.getElementById("wv-nd-toast"); return t ? String(t.textContent) : ""; };

    it("a mark, its removal and an import that cannot be written say so, never \"Marked\" or \"Imported\"; the next change that is written says Marked again", async function () {
        const A = await article(nonce + " unsaved"), B = await article(nonce + " unsaved"), C = await article(nonce + " unsaved");
        await withWriteRefused(async () => {
            assert.strictEqual(await wv._wvNdMarkItems(win, [A, B]), 2, "marked for this session");
            assert.include(notice(), "could not save", "the notice says the mark is not saved: " + notice());
            assert.notInclude(notice(), "Marked 2", "and does not say it is done");
            win.document.getElementById("wv-nd-toast").remove();
            assert.strictEqual(await wv._wvNdUnmarkItems(win, [A, B]), 1);
            assert.include(notice(), "could not save", "Remove Mark says it too: " + notice());
            const r = await wv._wvNdImportDoc({ format: "zoplicate-nonduplicates", version: 1, exportedAt: "", libraries: [
                { libraryType: "user", groupID: null, libraryName: "", pairs: [{ key1: "ZZZZ0003", key2: "ZZZZ0004" }] },
            ] });
            assert.include(String(r.unsaved || ""), "could not save", "the import answers what Settings shows");
        });
        assert.strictEqual(await wv._wvNdMarkItems(win, [A, C]), 2);
        assert.include(notice(), "Marked 2", "written: the usual notice: " + notice());
        const onDisk = JSON.parse(await IOUtils.readUTF8(lib.wvStorePath("nondup.json")));
        assert.isTrue(onDisk.libraries.u.pairs.some((p) => p.a === "ZZZZ0003"), "and that write holds the earlier change too");
        await clearMarks();
    });

    it("marks that could not be read at start: a mark says it is not saved, the file is untouched", async function () {
        const A = await article(nonce + " unread"), B = await article(nonce + " unread");
        const path = lib.wvStorePath("nondup.json");
        await wv._wvNdSave();
        const before = await IOUtils.readUTF8(path);
        const foreign = JSON.stringify({ format: "another-program" });
        await IOUtils.writeUTF8(path, foreign);
        try {
            await wv._wvNdStoreForTest(true);
            await wv._wvNdMarkItems(win, [A, B]);
            assert.include(notice(), "could not read", "the notice: " + notice());
            assert.strictEqual(await IOUtils.readUTF8(path), foreign, "the file is untouched");
        }
        finally {
            await IOUtils.writeUTF8(path, before);
            await wv._wvNdStoreForTest(true);
            await clearMarks();
        }
    });

    // Finding 8: Remove Mark looked every stored pair up on its own, each absent item twice
    // in the database. FAILS before the fix: 870 lookups for 30 absent items.
    it("Remove Mark looks each item of the stored pairs up once", async function () {
        const A = await article(nonce + " once"), B = await article(nonce + " once");
        const store = await wv._wvNdStoreForTest();
        const keys = Array.from({ length: 30 }, (_, i) => "YYYY" + String(1000 + i));
        const pairs = [];
        for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) pairs.push({ a: keys[i], b: keys[j] });
        store.libraries.u = { pairs: pairs.slice() };
        await wv._wvNdMarkItems(win, [A, B]);
        const orig = Z.Relations.getByPredicateAndObject;
        let calls = 0;
        try {
            Z.Relations.getByPredicateAndObject = function (...args) { calls++; return orig.apply(this, args); };
            // The list's own refresh afterwards looks up once more: counted apart, by its own pass.
            const refresh = wv._wvNdRefreshAll;
            let n1 = 0;
            wv._wvNdRefreshAll = async () => { n1 = calls; };
            try { assert.strictEqual(await wv._wvNdUnmarkItems(win, [A, B]), 1, "the one pair of A and B"); }
            finally { delete wv._wvNdRefreshAll; if (wv._wvNdRefreshAll !== refresh) wv._wvNdRefreshAll = refresh; }
            assert.isAtMost(n1, 30, "lookups for 30 absent items");
        }
        finally { Z.Relations.getByPredicateAndObject = orig; }
        assert.strictEqual((await wv._wvNdStoreForTest()).libraries.u.pairs.length, pairs.length, "the other pairs stay");
        await clearMarks();
    });

    it("a union another plugin refuses under Weavero's layer adds nothing to the forest (review 2026-12-04)", function () {
        // Zoplicate started first: its union patch is the "native" Weavero's layer wraps, and
        // it returns without calling Zotero's union for a pair it marked. Weavero's check after
        // the call must not put the two items in the forest (getSearchObject lists them all).
        const P = Z.DisjointSetForest.prototype;
        wv._wvNdTeardown();
        const nativeUnion = P.union;
        const REFUSED = 990000000;
        P.union = function (x, y) {
            if ((x && x.id >= REFUSED) || (y && y.id >= REFUSED)) return;
            return nativeUnion.apply(this, arguments);
        };
        try {
            wv._wvNdInit();
            assert.isTrue(lib.wvWrapLayers(P, "union").some((l) => l.layer === "nondup"), "Weavero's layer over the refusing patch");
            const F = new Z.DisjointSetForest();
            F.union({ id: REFUSED + 1 }, { id: REFUSED + 2 });
            assert.deepEqual(F.findAll(true), [], "the refused items are not in the forest");
            F.union({ id: 11 }, { id: 12 });
            assert.sameMembers(F.findAll(true), [11, 12], "a union that happens still joins");
        }
        finally {
            wv._wvNdTeardown();
            P.union = nativeUnion;
            wv._wvNdInit();
            for (const w of Zotero.getMainWindows()) { try { wv._wvNdPaneWire(w); } catch (e) {} }
        }
        const G = new Z.DisjointSetForest();
        G.union({ id: REFUSED + 1 }, { id: REFUSED + 2 });
        assert.sameMembers(G.findAll(true), [REFUSED + 1, REFUSED + 2], "Zotero's own union is back under the layer");
    });

    it("teardown gives the layers back; init puts them on again", function () {
        wv._wvNdTeardown();
        try {
            assert.isFalse(lib.wvWrapLayers(Z.Duplicates.prototype, "_findDuplicates").some((l) => l.layer === "nondup"), "_findDuplicates given back");
            assert.isFalse(lib.wvWrapLayers(Z.DisjointSetForest.prototype, "union").some((l) => l.layer === "nondup"), "union given back");
            assert.isNull(win.document.getElementById("wv-nd-button"), "no button left");
        }
        finally {
            wv._wvNdInit();
            for (const w of Zotero.getMainWindows()) { try { wv._wvNdPaneWire(w); } catch (e) {} }
        }
        assert.isTrue(lib.wvWrapLayers(Z.Duplicates.prototype, "_findDuplicates").some((l) => l.layer === "nondup"), "back on");
    });
});
