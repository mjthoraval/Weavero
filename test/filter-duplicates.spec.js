/* global describe, it, before, after, assert, Zotero, wvT */

// Duplicate Items: a click selects the whole set, and an arrow key leaves it for the next one. Zotero finds the others of the set by their numbers in the whole
// list; with a filter on, those numbers name other papers among the rows shown, and Merge Items or Move to Trash took them too (2027-01-01).
// Nothing is merged or trashed here.
describe("Weavero — Duplicate Items with a filter on: a click and an arrow key select the papers of a set, and no other", function () {
    this.timeout(180000);
    let wv, win, ZP, sortBack = null;
    const made = [], names = new Map();
    const iv = () => ZP.itemsView, rp = () => iv().rowProvider || iv(), count = () => (rp().getRowCount ? rp().getRowCount() : rp().rowCount);   // Zotero 9: the list itself, which counts its rows by `rowCount` until a filter is on
    const picked = () => ZP.getSelectedItems().map((x) => names.get(x.id) || "another one").sort();
    const place = (p) => { for (let i = 0, n = count(); i < n; i++) if (rp().getRow(i).ref.id === p.id) return i; return -1; };
    const list = () => win.document.getElementById("zotero-items-tree");
    const filter = (patch) => wv._wvWithFilterWin(win, () => {
        if (!patch) { wv._clearAllFilters(); return; }
        wv._filterState = { groups: [Object.assign(wv._emptyFilterGroup(), patch)], activeGroupIndex: 0 }; wv._renderFilterBar(); wv._applyItemsListFilter({ cascade: true, deliberate: true });
    });
    /** A click on the row number `n`, with the keys `held`; `first`: done just before it. */
    const press = async (n, held = {}, first = () => {}) => {
        iv().ensureRowIsVisible(n); await wvT.sleep(80);
        const row = Array.from(list().querySelectorAll('.row[id*="-row-"]')).find((e) => e.id.endsWith("-row-" + n));
        assert.isOk(row, "fixture: the row is drawn");
        const b = row.getBoundingClientRect(); first();
        for (const what of ["mousedown", "mouseup", "click"]) {
            const at = win.document.getElementById(row.id) || row;
            at.dispatchEvent(new win.MouseEvent(what, { bubbles: true, cancelable: true, button: 0, detail: 1, clientX: b.left + 60, clientY: b.top + b.height / 2, view: win, ...held }));
        }
        await wvT.sleep(600);   // fixed-wait: Zotero has added the others of the set; and the next press is no double click
    };
    const key = async (name) => {
        list().querySelector(".virtualized-table").dispatchEvent(new win.KeyboardEvent("keydown", { key: name, code: name, bubbles: true, cancelable: true, view: win }));
        await wvT.sleep(600);   // fixed-wait: what the key selects is selected
    };
    /** Is "Merge Items" on the screen? */
    const offered = () => ZP.itemPane.mode === "duplicates";   // a pane not shown is laid out all the same: its button has a place
    /** Zotero's own way in the whole list: a click takes the set, an arrow leaves it. */
    const own = async (why) => {
        const got = []; for (const n of [2, 5, 7]) { await press(place(made[n])); got.push(picked().join("+")); }
        assert.deepEqual(got, ["Bb1+Bb2", "Cc1+Cc2+Cc3", "Dd1+Dd2"], why + ": clicks");
        const third = made.slice(4, 7).map(place);
        for (const [name, from, to] of /** @type {[string, number, string][]} */ ([["ArrowDown", Math.min(...third), "Dd"], ["ArrowUp", Math.max(...third), "Bb"]])) {
            await press(from); await key(name);
            assert.deepEqual([...new Set(picked().map((x) => x.slice(0, 2)))], [to], why + ": " + name + "; " + (picked().join("+") || "nothing"));
        }
    };
    /** Every number selected is a row's. */
    const whole = () => assert.deepEqual(Array.from(iv().selection.selected).filter((n) => !Number.isInteger(n) || n < 0 || n >= count()), [], "numbers of no row, selected");
    before(async function () {
        wv = wvT.plugin(); win = wvT.win(); ZP = win.ZoteroPane;
        for (const m of ["_emptyFilterGroup", "_applyItemsListFilter", "_clearAllFilters", "_wvWithFilterWin"]) wvT.method(m);
        // Five sets, in the order of the list. All are of one type: Zotero merges no others. Those of the first have no
        // abstract, nor has one of the third and one of the last: the filter hides them.
        for (const [k, types] of /** @type {[string, string[]][]} */ ([["Aa", ["bare", "bare"]], ["Bb", ["full", "full"]], ["Cc", ["full", "full", "bare"]], ["Dd", ["full", "full"]], ["Ee", ["full", "bare"]]])) for (const [n, type] of types.entries()) {
            const p = await wvT.createItem("journalArticle", { title: k + " invented paper saved twice wvdup", date: "2001", abstractNote: type === "bare" ? "" : "invented" }); made.push(p); names.set(p.id, k + (n + 1));
        }
        await ZP.setVirtual(Zotero.Libraries.userLibraryID, "duplicates", true, true);
        assert.isOk(await wvT.waitFor(() => (iv().collectionTreeRows || [iv().collectionTreeRow]).some((r) => r && r.isDuplicates()) || null, 15000, 50), "fixture: Duplicate Items is chosen");
        await iv().waitForLoad();
        sortBack = await wvT.pinTitleSort(iv());
        assert.isOk(await wvT.waitFor(() => made.every((p) => place(p) >= 0) || null, 15000, 100), "fixture: the five sets are listed");
    });
    after(async function () {
        try { filter(null); if (sortBack) await sortBack(); await ZP.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID); } catch (e) { Zotero.logError(/** @type {Error} */ (e)); }
        wv._wvNdPaneWire(win);   // the merge pane, out of view now, gives its Not Duplicates button back: else the next file that wires the window again sees it go
        await wvT.erase(...made);
        await wvT.sleep(3500);   // fixed-wait: every pass after the erased ones is over
    });
    for (const filtered of [false, true]) {
        const set = async () => {
            filter(filtered ? { hasAbstract: true } : null); await wvT.sleep(1500);   // fixed-wait: its passes are over
            assert.deepEqual([made[0], made[6]].map((p) => place(p) >= 0), [!filtered, !filtered], "fixture: those without an abstract");
        };
        const rows = () => made.slice(4, 7).map(place).filter((n) => n >= 0), third = filtered ? "Cc1+Cc2" : "Cc1+Cc2+Cc3";
        it((filtered ? "a filter that hides a set above" : "no filter") + ": each set clicked is selected, whole and alone", async function () {
            await set();
            const got = [];
            for (const n of [2, 5, 7]) { await press(place(made[n])); got.push(picked().join("+")); }
            assert.deepEqual(got, ["Bb1+Bb2", third, "Dd1+Dd2"]);
            whole();
            await wvT.sleep(3500);   // fixed-wait: a later pass keeps them
            assert.deepEqual(picked(), ["Dd1", "Dd2"], "and later");
        });
        // Zotero 9 selects the whole set the key comes to, Zotero 10 and 11 one paper of it.
        for (const [name, from, to] of /** @type {[string, (...n: number[]) => number, string][]} */ ([["ArrowDown", Math.min, "Dd"], ["ArrowUp", Math.max, "Bb"]])) it((filtered ? "a filter" : "no filter") + ": " + name + " on a set goes to the set next to it", async function () {
            await set();
            await iv().selectItems(made.slice(4, 7).filter((p) => place(p) >= 0).map((p) => p.id)); iv().selection.focused = from(...rows());   // not by a click: the key alone is asked
            await wvT.sleep(600);   // fixed-wait: the pane follows
            assert.equal(picked().join("+"), third, "fixture: the set is selected");
            await key(name);
            assert.deepEqual([...new Set(picked().map((x) => x.slice(0, 2)))], [to], picked().join("+") || "nothing");
            whole();
        });
        it((filtered ? "a filter" : "no filter") + ": a click with Ctrl adds the row clicked alone, one with Shift the rows up to it", async function () {
            await set();
            const first = Math.min(place(made[2]), place(made[3])), next = Math.min(...rows()), name = names.get(rp().getRow(next).ref.id);
            assert.equal(next, first + 2, "fixture: the third set comes right after the second");
            for (const held of [Zotero.isMac ? { metaKey: true } : { ctrlKey: true }, { shiftKey: true }]) {
                await press(place(made[7])); await press(first);
                assert.deepEqual(picked(), ["Bb1", "Bb2"], "fixture: the set clicked");
                await press(next, held);
                assert.deepEqual(picked(), ["Bb1", "Bb2", name], Object.keys(held)[0]);
                whole();
            }
        });
    }
    it("a paper whose double is hidden by the filter: it alone is selected, and no merge is offered", async function () {
        filter({ hasAbstract: true }); await wvT.sleep(1500);   // fixed-wait: its passes are over
        await press(place(made[2]));
        assert.isOk(await wvT.waitFor(() => offered() || null, 5000, 50), "fixture: a whole set clicked, the merge is offered");
        await press(place(made[9])); await wvT.sleep(1000);   // fixed-wait: the pane follows
        assert.deepEqual([picked(), offered()], [["Ee1"], false]);
        whole();
    });
    it("the filter off again: Zotero's own way", async function () {
        filter({ hasAbstract: true }); await wvT.sleep(1500);   // fixed-wait: its passes are over
        await press(place(made[5])); await key("ArrowDown");
        filter(null); await wvT.sleep(1500);   // fixed-wait: its passes are over
        await own("the filter off");
    });
    it("Weavero's hand off the list, as when it is switched off: Zotero's own way", async function () {
        filter(null); await wvT.sleep(3500);   // fixed-wait: every pass is over
        const own_ = Object.getOwnPropertyDescriptor(wv, "_wvPatchSelectionChangeForCapture");
        try {
            wv._wvPatchSelectionChangeForCapture = () => {};   // no pass puts it on again meanwhile
            wv._wvUnpatchSelectionChangeForCapture(iv()); iv().forceUpdate();
            assert.isNotOk((iv()._wvWraps || {}).handleKeyDown, "the keys are given back");
            await own("switched off");
            assert.isNotOk(iv()._wvSelChangeWired, "fixture: still off");
        }
        finally {
            if (own_) Object.defineProperty(wv, "_wvPatchSelectionChangeForCapture", own_); else delete wv._wvPatchSelectionChangeForCapture;
            wv._wvPatchSelectionChangeForCapture(iv());
        }
    });
});
