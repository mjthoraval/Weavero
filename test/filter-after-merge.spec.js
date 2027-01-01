/* global describe, it, before, after, assert, Zotero, wvT */

// Duplicate Items with a filter on, a set merged: Zotero then selects the next set of the whole list by itself (collectionViewItemTree.jsx, `notify`), and the
// next "Merge Items" is ready at once. A paper of it that the filter hides was selected too, until the filter's next pass, and a second click merged it (2027-01-01).
// This merges papers it makes itself.
describe("Weavero — after a merge in Duplicate Items with a filter on, no hidden paper is selected", function () {
    this.timeout(180000);
    const LIB = Zotero.Libraries.userLibraryID, J = "journalArticle", B = "without an abstract";   // all of one type: Zotero merges no others; the filter hides those without an abstract
    let wv, win, ZP, sortBack = null;
    const iv = () => ZP.itemsView, rp = () => iv().rowProvider || iv(), count = () => (rp().getRowCount ? rp().getRowCount() : rp().rowCount);
    const place = (p) => { for (let i = 0, n = count(); i < n; i++) if (rp().getRow(i).ref.id === p.id) return i; return -1; };
    const filter = (patch) => wv._wvWithFilterWin(win, () => {
        if (!patch) { wv._clearAllFilters(); return; }
        wv._filterState = { groups: [Object.assign(wv._emptyFilterGroup(), patch)], activeGroupIndex: 0 }; wv._renderFilterBar(); wv._applyItemsListFilter({ cascade: true, deliberate: true });
    });
    const button = () => (ZP.itemPane.mode !== "duplicates" ? undefined : Array.from(win.document.querySelectorAll('[id*="duplicates-merge-button"]')).find((e) => e.getBoundingClientRect().height > 0));
    before(function () {
        wv = wvT.plugin(); win = wvT.win(); ZP = win.ZoteroPane;
        for (const m of ["_emptyFilterGroup", "_applyItemsListFilter", "_clearAllFilters", "_wvWithFilterWin"]) wvT.method(m);
    });
    const CASES = /** @type {[string, [string, string[]][], string?][]} */ ([
        ["the next set is shown whole", [["Bb", [J, J]], ["Cc", [J, J]], ["Dd", [J, J]]]],
        ["one paper of the next set is hidden", [["Bb", [J, J]], ["Cc", [J, J, B]], ["Dd", [J, J]]]],
        ["one paper of the next set is hidden, a row of the first one right-clicked before", [["Bb", [J, J]], ["Cc", [J, J, B]], ["Dd", [J, J]]], "right click"],
        ["one paper of the next set is hidden, a row of the first one dragged before and let go", [["Bb", [J, J]], ["Cc", [J, J, B]], ["Dd", [J, J]]], "drag"],
        ["one paper of two of the next set is hidden", [["Bb", [J, J]], ["Cc", [J, B]], ["Dd", [J, J]]]],
        ["one paper of two of the next set is hidden, a row of the first one right-clicked before", [["Bb", [J, J]], ["Cc", [J, B]], ["Dd", [J, J]]], "right click"],
        ["one paper of two of the next set is hidden, a row of the first one dragged before and let go", [["Bb", [J, J]], ["Cc", [J, B]], ["Dd", [J, J]]], "drag"],
        ["the next set is hidden whole", [["Bb", [J, J]], ["Cc", [B, B]], ["Dd", [J, J]]]],
        ["a set above is hidden, the next one is shown whole", [["Aa", [B, B]], ["Bb", [J, J]], ["Cc", [J, J]], ["Dd", [J, J]]]],
        ["a set above is hidden, one paper of the next one too", [["Aa", [B, B]], ["Bb", [J, J]], ["Cc", [J, J, B]], ["Dd", [J, J]]]],
    ]);
    // the last ones with Zotero's save held open: it waits for whoever listens to the merge's first announcement (notifier.js, `trigger`)
    const HELD = 2500, ALL = /** @type {[boolean, [string, [string, string[]][], string?], number][]} */ ([...CASES.map((c) => [true, c, 0]), [false, CASES[0], 0], ...[0, 1, 2, 4, 5, 7].map((i) => [true, CASES[i], HELD]), [false, CASES[0], HELD]]);
    for (const [filtered, [what, sets, right], held] of ALL) it((filtered ? "a filter, " : "no filter, ") + what + (held ? ", the save made slow" : ""), async function () {
        const made = [], name = new Map(), said = {}, told = [];
        const ear = Zotero.Notifier.registerObserver({ notify: (event, _type, ids) => { if (event === "trash") for (const id of ids) told.push(Number(id)); } }, ["item"], "wvnext", 1);   // before the list hears of it
        const brake = held ? Zotero.Notifier.registerObserver({ notify: (/** @type {string} */ event) => (event === "removeDuplicatesMaster" ? wvT.sleep(held) : undefined) }, ["item"], "wvslow", 10000) : "";   // after it
        const now = () => {
            const pane = win.document.querySelector("duplicates-merge-pane"), b = button(), of = (x) => (name.get(x.id) || "another one") + (x.deleted ? " (IN THE TRASH)" : "") + (filtered && !x.getField("abstractNote") ? " (HIDDEN)" : "");
            return { selected: ZP.getSelectedItems().map(of).sort().join(" + ") || "nothing", numbers: Array.from(iv().selection.selected), rows: count(), "being saved": Zotero.DB.inTransaction(), "the Trash told": told.map((id) => name.get(id)).join(" + "), "the list still being told": !!rp()._wvGone, "filter on": !!rp()._wvFilterView,
                button: b ? b.label || b.getAttribute("label") || b.textContent || "on screen" : "none", "it would merge": b && pane && pane._items ? pane._items.map(of).sort().join(" + ") : "" };
        };
        try {
            for (const [k, types] of sets) for (const [n, type] of types.entries()) { const p = await wvT.createItem(J, { title: k + " invented paper saved twice wvnext", date: "2001", abstractNote: type === J ? "invented" : "" }); made.push(p); name.set(p.id, k + (n + 1)); }
            await ZP.setVirtual(LIB, "duplicates", true, true); await wvT.sleep(500); await iv().waitForLoad();   // fixed-wait: the list of the place chosen begins to load
            sortBack = await wvT.pinTitleSort(iv());
            assert.isOk(await wvT.waitFor(() => made.every((p) => place(p) >= 0) || null, 15000, 100), "fixture: the sets are listed");
            if (wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear();   // else a paper just made is listed for 10 s whatever the filter
            if (filtered) filter({ hasAbstract: true }); await wvT.sleep(2000);   // fixed-wait: its passes are over
            assert.deepEqual(made.map((p) => place(p) >= 0), made.map((p) => !filtered || !!p.getField("abstractNote")), "fixture: those without an abstract are hidden");
            const two = made.filter((p) => name.get(p.id).startsWith("Bb"));
            await iv().selectItems(two.map((p) => p.id)); await wvT.sleep(1000);   // fixed-wait: the pane shows the set
            said.before = now();
            assert.equal(said.before.selected, "Bb1 + Bb2", "fixture: the set to merge; " + JSON.stringify(said));
            assert.isOk(button(), "fixture: the merge is offered; " + JSON.stringify(said));
            if (right) {   // neither changes the selection, and Zotero goes on taking the next change for a click's (itemTree.jsx, `_handleRowMouseUpDown`)
                const n = place(two[0]), row = Array.from(win.document.getElementById("zotero-items-tree").querySelectorAll('.row[id*="-row-"]')).find((e) => e.id.endsWith("-row-" + n)), at = row.getBoundingClientRect();
                for (const kind of right === "drag" ? ["mousedown", "dragend"] : ["mousedown", "mouseup"]) row.dispatchEvent(new win.MouseEvent(kind, { bubbles: true, cancelable: true, button: right === "drag" ? 0 : 2, detail: 1, clientX: at.left + 60, clientY: at.top + at.height / 2, view: win }));
                await wvT.sleep(600);   // fixed-wait: whatever it selects is selected
                assert.deepEqual([now().selected, iv().duplicateMouseSelection], ["Bb1 + Bb2", true], "fixture: the set is still selected, and Zotero waits for a click's change");
            }
            const stored = async () => (await Zotero.DB.columnQueryAsync("SELECT itemID FROM deletedItems WHERE itemID IN (" + two.map((x) => x.id).join(",") + ")")).map((id) => name.get(id)).join(" + ") || "neither";
            // The looks begin at the click. Zotero tells the list of the paper it keeps, marks the other one "deleted", saves, and tells the list of the Trash
            // at the end only: until then Zotero itself keeps that row selected, with no filter too.
            // The save took 0.9 s and 2.4 s in two runs of 2027-01-01 on a busy disk. So the two looks below count from its end.
            const t0 = Date.now(), looks = []; let last = "", early = null, saved = 0, gone = 0;
            button().click();
            while (saved ? Date.now() - saved < 5000 : Date.now() - t0 < 60000) {   // every pass after the merge is over at the end
                let x = null; try { x = now(); } catch (e) { x = { selected: "cannot be read: " + e, button: "", "it would merge": "" }; }
                const s = x.selected + " | the button: " + (x.button === "none" ? "none" : x["it would merge"]);
                const how = s + " | " + (x["being saved"] ? "being saved" : "not being saved") + (x["the Trash told"] ? ", told" : ", not told") + (x["the list still being told"] ? ", the list busy with it" : "");
                if (how !== last) { looks.push((Date.now() - t0) + " ms: " + how); last = how; }
                if (!gone && two.some((p) => p.deleted)) gone = said["deleted after, ms"] = Date.now() - t0 || 1;
                if (!saved && told.length && !Zotero.DB.inTransaction()) { saved = Date.now(); said["saved after, ms"] = saved - t0; }
                if (saved && !early && Date.now() - saved >= 600) early = Object.assign({}, x, { "in the Trash in the database": await stored() });
                await wvT.sleep(30);
            }
            said.looks = looks; said["0.6 s after"] = early; said["5 s after"] = Object.assign({}, now(), { "in the Trash in the database": await stored() });
            /** @type {any} */ (globalThis).debug("[wv-test] AFTER MERGE " + (filtered ? "a filter, " : "no filter, ") + what + (held ? ", the save made slow" : "") + ": " + JSON.stringify(said));
            assert.isOk(saved, "the merge is done, and saved within a minute; " + JSON.stringify(said));
            if (held) assert.isAtLeast(said["saved after, ms"], held - 500, "fixture: the save was slow; " + JSON.stringify(said));
            assert.equal(two.filter((x) => x.deleted).length, 1, "the two are merged; " + JSON.stringify(said));
            assert.deepEqual(told, two.filter((x) => x.deleted).map((x) => x.id), "one paper went to the Trash, and no other; " + JSON.stringify(said));
            assert.deepEqual(looks.filter((x) => x.includes("HIDDEN")), [], "a hidden paper is selected, or would be merged; " + JSON.stringify(said));
            assert.equal(!!wv._wvWithFilterWin(win, () => wv._isFilterActive(wv._filterState)), filtered, "the filter stays as it was; " + JSON.stringify(said));
            for (const at of ["0.6 s after", "5 s after"]) {
                const names = said[at].selected === "nothing" ? [] : said[at].selected.split(" + ");
                assert.deepEqual(names.filter((x) => x.includes("HIDDEN") || x === "another one"), [], at + ": a paper that is not shown is selected; " + JSON.stringify(said));
                assert.isAtMost(new Set(names.map((x) => x.slice(0, 2))).size, 1, at + ": papers of two sets; " + JSON.stringify(said));
                assert.notInclude(said[at].selected + said[at]["it would merge"], "IN THE TRASH", at + ": a paper in the Trash is selected, or would be merged; " + JSON.stringify(said));
                if (names.length < 2) assert.equal(said[at].button, "none", at + ": one paper or none selected, and a merge offered; " + JSON.stringify(said));
                if (said[at].button !== "none") assert.equal(said[at]["it would merge"], said[at].selected, at + ": the button merges what is selected; " + JSON.stringify(said));
            }
        }
        finally {
            Zotero.Notifier.unregisterObserver(ear); if (brake) Zotero.Notifier.unregisterObserver(brake);
            filter(null);
            try { if (sortBack) await sortBack(); await ZP.collectionsView.selectLibrary(LIB); } catch (e) { Zotero.logError(/** @type {Error} */ (e)); }
            wv._wvNdPaneWire(win);   // the merge pane, out of view now, gives its Not Duplicates button back: else the next file that wires the window again sees it go
            await wvT.erase(...made);
            await wvT.sleep(3500);   // fixed-wait: every pass after the erased ones is over
        }
    });
});
