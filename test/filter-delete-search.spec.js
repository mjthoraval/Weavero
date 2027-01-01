/* global describe, it, before, after, assert, Zotero, wvT, Services */

// A search is looked up, or its rows have just come, with a filter on, and a paper is deleted, or a set of Duplicate Items merged. The filter's row numbers are
// then off until it has judged the new rows, and Zotero selects the next paper of the whole list by itself (collectionViewItemTree.jsx, `notify`): one the filter
// hides was selected too, and a second Delete, or "Merge Items", takes what is selected then (the second reader's reading, 2027-01-01). The papers are made here.
describe("Weavero — a paper deleted, or a set merged, while a search is looked up under a filter: no hidden paper is selected, and a second Delete takes none", function () {
    this.timeout(180000);
    const LIB = Zotero.Libraries.userLibraryID, WORD = "wvsought", Z = /** @type {any} */ (Zotero), MODE = "search.quicksearch-mode";
    /** @type {any} */
    let wv, win, ZP, modeBack, coll, newestBack;
    const NEWEST = "weavero.mergeNewestFirst";
    const iv = () => ZP.itemsView, rp = () => iv().rowProvider || iv(), count = () => (rp().getRowCount ? rp().getRowCount() : rp().rowCount);
    const place = (/** @type {any} */ p) => { for (let i = 0, n = count(); i < n; i++) { const r = rp().getRow(i); if (r && r.ref && r.ref.id === p.id) return i; } return -1; };
    const filter = (/** @type {any} */ patch) => wv._wvWithFilterWin(win, () => {
        if (!patch) { wv._clearAllFilters(); return; }
        wv._filterState = { groups: [Object.assign(wv._emptyFilterGroup(), patch)], activeGroupIndex: 0 }; wv._renderFilterBar(); wv._applyItemsListFilter({ cascade: true, deliberate: true });
    });
    const numbersOff = () => { const v = rp()._wvFilterView, rows = rp()._rows; return !v || v.rows !== rows || v.keepRowsLen !== rows.length; };
    const pane = () => win.document.querySelector("duplicates-merge-pane");
    const button = () => (ZP.itemPane.mode !== "duplicates" ? undefined : Array.from(win.document.querySelectorAll('[id*="duplicates-merge-button"]')).find((e) => e.getBoundingClientRect().height > 0));

    before(async function () {
        wv = wvT.plugin(); win = wvT.win(); ZP = win.ZoteroPane;
        for (const m of ["_emptyFilterGroup", "_applyItemsListFilter", "_clearAllFilters", "_wvWithFilterWin"]) wvT.method(m);
        modeBack = wvT.nativeWindows() ? Z.Prefs.getForWindow(win, MODE) : Z.Prefs.get(MODE);
        if (wvT.nativeWindows()) Z.Prefs.setForWindow(win, MODE, "fields"); else Z.Prefs.set(MODE, "fields");
        newestBack = Z.Prefs.get(NEWEST); Z.Prefs.set(NEWEST, true);   // the merge cases say which paper is kept by its date
        coll = new Zotero.Collection(); coll.name = "Wv sought"; coll.libraryID = LIB; await coll.saveTx({ skipSelect: true });
    });
    after(async function () {
        if (wvT.nativeWindows()) Z.Prefs.setForWindow(win, MODE, modeBack); else Z.Prefs.set(MODE, modeBack);
        if (newestBack === undefined) Z.Prefs.clear(NEWEST); else Z.Prefs.set(NEWEST, newestBack);
        if (coll) await coll.eraseTx();
        await wvT.sleep(500);   // fixed-wait: the last redraws
    });

    /** The papers of a case, by their ids. @type {Map<number, string>} */
    const names = new Map();
    const LOOKED = "a search is looked up", MADE = "the rows of a search have just come", OVER = "a search is just over", CLEARED = "a search is just cleared";
    const GONE = ["trash", "remove", "delete"], TOLD = ["modify", "removeDuplicatesMaster"].concat(GONE);
    /** Is what `act` began still going on? */
    let busy = false;
    /** A search is begun, and `act` is done at that moment of it. What is slow is held until Zotero has told of the change, not for a set time: a save takes 0.1 s or 3 s.
     *  Of a search looked up it is
     *  the answer: asked after the deletion, it would not have the paper that went, and Zotero would choose no other. `look` all along, and 5 s after the end. */
    const during = async (/** @type {string} */ when, /** @type {() => unknown} */ act, /** @type {() => string} */ look, /** @type {{ ms: number, does: () => unknown } | null} */ then) => {
        const host = when === LOOKED ? (iv().collectionTreeRows ? iv().collectionTreeRows[0] : iv().collectionTreeRow) : iv(), m = when === LOOKED ? "getItems" : "waitForLoad";
        const own = Object.getOwnPropertyDescriptor(host, m), native = host[m], t0 = Date.now(), ms = () => Date.now() - t0;
        const said = /** @type {Record<string, any>} */ ({ looks: [] });
        let begun = 0, first = 0, trashed = 0, last = "", on = true, asked = false;
        // Priority 1: before the list hears of it. A paper put in the trash is told as changed first, and the list waits for the search before it takes that in:
        // held until the trash was told, both waited for each other (2027-01-01). A merge tells of the paper it keeps first, and waits for the list before it saves.
        const ear = Zotero.Notifier.registerObserver({ notify: (/** @type {string} */ event) => {
            if (!TOLD.includes(event)) return;
            if (!first) first = ms(); if (GONE.includes(event) && !trashed) trashed = ms();
            said["told of, ms"] = (said["told of, ms"] || []).concat(event + " " + ms());
        } }, ["item", "collection-item"], "wvsought", 1);
        // What Zotero chooses, as it gives it to the list: were the filter's numbers off then? An observer after the list hears of it once the filter has judged.
        const list = iv(), update = Object.getOwnPropertyDescriptor(list, "handleRowModelUpdate"), native2 = list.handleRowModelUpdate;
        if (typeof native2 === "function") list.handleRowModelUpdate = function (/** @type {any[]} */ ...args) {
            const o = args[1];
            if (o && o.selection) said["Zotero chose"] = (said["Zotero chose"] || []).concat(ms() + " ms: " + [].concat(o.selection).map((id) => names.get(Number(id)) || id).join(" + ") + ", numbers " + (numbersOff() ? "off" : "on"));
            return native2.apply(this, args);
        };
        const note = () => { let x; try { x = look(); } catch (e) { x = "cannot be read: " + e; } x += numbersOff() ? " (numbers off)" : ""; if (x !== last) { said.looks.push(ms() + " ms: " + x); last = x; } };
        const slow = when === LOOKED || when === MADE;
        if (slow) host[m] = async function (/** @type {any[]} */ ...args) {
            const wait = !asked, answer = when === LOOKED ? await native.apply(this, args) : undefined;
            if (wait) {
                if (!begun) begun = ms() || 1;
                while (ms() - begun < 20000 && !(when === LOOKED ? first && ms() - first >= 300 : trashed && ms() - trashed >= 1500)) await wvT.sleep(20);
            }
            return when === LOOKED ? answer : native.apply(this, args);
        };
        const watch = (async () => { while (on) { note(); await wvT.sleep(20); } })();
        try {
            const search = iv().setFilter("search", when === CLEARED ? "" : WORD);
            if (!slow) await search;
            else assert.isOk(await wvT.waitFor(() => begun || null, 10000, 5), "fixture: the search has come to what is slow");
            said["asked at, ms"] = ms(); said["numbers as it is asked"] = numbersOff() ? "off" : "on";
            busy = true; const done = Promise.resolve(act()), off = () => { busy = false; }; done.then(off, off); asked = true; note();
            assert.isOk(await wvT.waitFor(() => trashed || null, 30000, 10), "fixture: the change is done; " + JSON.stringify(said));
            if (then) { await wvT.sleep(then.ms); note(); said["then, ms"] = ms(); await then.does(); note(); }
            await done; await search; said["all done at, ms"] = ms();
            await wvT.sleep(5000);   // fixed-wait: every pass after the search and the change is over, and who is selected is looked at all along
        }
        finally {
            on = false; await watch;
            if (own) Object.defineProperty(host, m, own); else delete host[m];
            if (update) Object.defineProperty(list, "handleRowModelUpdate", update); else delete list.handleRowModelUpdate;
            Zotero.Notifier.unregisterObserver(ear);
        }
        return said;
    };
    const say = (/** @type {string} */ what, /** @type {unknown} */ said) => { const f = /** @type {any} */ (globalThis).debug; if (typeof f === "function") f("[wv-test] DELETE SEARCH " + what + ": " + JSON.stringify(said)); };
    const over = async (/** @type {any[]} */ made, /** @type {(() => Promise<void>) | null} */ sortBack) => {
        filter(null);
        try { await iv().setFilter("search", ""); if (sortBack) await sortBack(); await ZP.collectionsView.selectLibrary(LIB); } catch (e) { Zotero.logError(/** @type {Error} */ (e)); }
        wv._wvNdPaneWire(win);   // the merge pane, out of view now, gives its Not Duplicates button back
        await wvT.erase(...made.filter((p) => Zotero.Items.exists(p.id)));
        await wvT.sleep(3500);   // fixed-wait: every pass after the erased ones is over
    };
    const forgetNew = () => { if (wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear(); };   // else a paper just made is listed for 10 s whatever the filter

    // [the next set, the sets, what may be selected at the end, if not nothing]: a set is selected whole or not at all, and "Merge Items" never offered for the part shown.
    const SETS = /** @type {[string, [string, boolean[]][], string][]} */ ([
        ["the next set shown whole", [["Bb", [true, true]], ["Cc", [true, true]], ["Dd", [true, true]]], "Cc1 + Cc2"],
        ["one paper of the next set hidden", [["Bb", [true, true]], ["Cc", [true, true, false]], ["Dd", [true, true]]], "nothing"],
        ["the next set hidden whole", [["Bb", [true, true]], ["Cc", [false, false]], ["Dd", [true, true]]], "nothing"],
    ]);
    // Without a filter the looks are only written down: Zotero with the switch `mergeNewestFirst` of ours. Zotero alone keeps the oldest paper; that switch turns its order
    // round (src/modules/merge-order.ts), and the newest is kept. Zotero takes the row of the one kept out first, and chooses by the row that comes there: the first one
    // kept, that is the other paper of the same set; the second one kept, the next set.
    for (const [filtered, when, cases] of /** @type {[boolean, string, typeof SETS][]} */ ([[true, LOOKED, SETS], [true, OVER, SETS], [false, LOOKED, SETS.slice(0, 1)], [false, OVER, SETS.slice(0, 1)]])) for (const [what, sets, end] of cases) for (const kept of ["Bb1", "Bb2"]) {
        it((filtered ? "" : "NO FILTER, for comparison: ") + "two papers merged in Duplicate Items while " + when + ", " + what + ", the " + (kept === "Bb1" ? "first" : "second") + " paper kept", async function () {
            const made = [], by = new Map(); /** @type {any} */ let sortBack = null; /** @type {any} */ let said = null;
            const of = (/** @type {any} */ x) => (by.get(x.id) || "another one") + (x.getField("abstractNote") ? "" : " (HIDDEN)");
            const now = () => { const b = button(), p = pane(); return (ZP.getSelectedItems().map(of).sort().join(" + ") || "nothing") + " | the button merges: " + (b && p && p._items ? p._items.map(of).sort().join(" + ") : "none"); };
            try {
                for (const [k, shown] of sets) for (const [n, yes] of shown.entries()) { const p = await wvT.createItem("journalArticle", { title: k + " invented paper saved twice " + WORD, date: "2001", abstractNote: yes ? "invented" : "" }); made.push(p); by.set(p.id, k + (n + 1)); names.set(p.id, k + (n + 1)); if (k === "Bb") { /** @type {any} */ (p).dateAdded = (by.get(p.id) === kept ? "2002" : "2001") + "-01-01 00:00:00"; await p.saveTx({ skipSelect: true }); } }
                await ZP.setVirtual(LIB, "duplicates", true, true); await wvT.sleep(500); await iv().waitForLoad();   // fixed-wait: the list of the place chosen begins to load
                sortBack = await wvT.pinTitleSort(iv());
                assert.isOk(await wvT.waitFor(() => made.every((p) => place(p) >= 0) || null, 15000, 100), "fixture: the sets are listed");
                forgetNew(); if (filtered) filter({ hasAbstract: true }); await wvT.sleep(3000);   // fixed-wait: its passes are over
                assert.deepEqual(made.map((p) => place(p) >= 0), made.map((p) => !!p.getField("abstractNote")), "fixture: those without an abstract are hidden");
                await iv().selectItems(made.slice(0, 2).map((p) => p.id)); await wvT.sleep(1000);   // fixed-wait: the pane shows the set
                assert.equal(now(), "Bb1 + Bb2 | the button merges: Bb1 + Bb2", "fixture: the set to merge");
                said = await during(when, () => { const b = /** @type {any} */ (button()); assert.isOk(b, "fixture: the merge is offered"); b.click(); }, now, null);
            }
            finally { if (said) { said.went = made.filter((p) => p.deleted).map((p) => by.get(p.id)); said["at the end"] = now(); } say(this.test.title, said); await over(made, sortBack); }
            const text = "; " + JSON.stringify(said);
            assert.deepEqual(said.went, [kept === "Bb1" ? "Bb2" : "Bb1"], "the other paper of the set merged went, and no other" + text);
            if (!filtered) return;
            const two = said.looks.filter((/** @type {string} */ x) => new Set((x.split("the button merges: ")[1] || "").replace(/ \([^)]*\)/g, "").split(" + ").map((/** @type {string} */ y) => y.slice(0, 2))).size > 1);
            assert.deepEqual(two, [], "THE BUTTON WOULD MERGE PAPERS OF TWO SETS" + text);
            assert.deepEqual(said.looks.filter((/** @type {string} */ x) => /HIDDEN|another one/.test(x)), [], "a hidden paper is selected, or would be merged" + text);
            assert.include(["nothing | the button merges: none"].concat(end === "nothing" ? [] : [end + " | the button merges: " + end, end + " | the button merges: none"]), said["at the end"], "selected at the end" + text);
        });
    }

    const HIDDEN_BELOW = ["G", "P", "H", "Q", "R", "S"], SHOWN_BELOW = ["G", "P", "Q", "H", "R", "S"];
    const AGAIN = ", a second Delete just after", CLICK = ", another paper clicked just after";
    /** As the row was clicked: does Zotero take no click then? From the start of a deletion (`deleteSelection`) to its end it takes none, with no filter too
     *  (`selectEventsSuppressed`; virtualized-table.jsx, `_onSelection`): such a click was never made, and what is right is what is right without it.
     *  `stuck`: it takes none though the deletion is over; nothing excuses that. */
    let deaf = false, stuck = false;
    /** A paper's row, pressed as by the mouse. */
    const press = (/** @type {string} */ title) => {
        const row = Array.from(win.document.getElementById("zotero-items-tree").querySelectorAll('.row[id*="-row-"]')).find((e) => e.textContent.includes(title));
        assert.isOk(row, "fixture: the row to click is drawn");
        const at = row.getBoundingClientRect();
        const none = !!iv().selection.selectEventsSuppressed;
        deaf = none && busy; stuck = none && !busy;
        for (const kind of ["mousedown", "mouseup", "click"]) row.dispatchEvent(new win.MouseEvent(kind, { bubbles: true, cancelable: true, button: 0, detail: 1, clientX: at.left + 60, clientY: at.top + at.height / 2, view: win }));
    };
    // [the papers, what comes after the deletion, what may be selected at the end]. Where the filter's numbers were off as Zotero chose, nothing is; a click since then stays.
    const AFTER = /** @type {[string[], string, string[]][]} */ ([[HIDDEN_BELOW, "", ["nothing"]], [HIDDEN_BELOW, AGAIN, ["nothing"]], [SHOWN_BELOW, "", ["Q", "nothing"]], [HIDDEN_BELOW, CLICK, ["R"]], [SHOWN_BELOW, CLICK, ["R"]]]);
    // A paper put in the trash, or taken out of a collection, is first told as changed: with a search on Zotero asks the search again, the paper is not in it any more,
    // and no next one is chosen. A search just cleared: none is on, and Zotero chooses when the trash is told. One deleted for good is told as gone at once, and so is the one a merge keeps: there Zotero chooses.
    const TRASH = "Move to Trash", REMOVE = "Remove from Collection", ERASE = "deleted for good from the Trash", ELSEWHERE = "deleted for good from elsewhere";
    // From elsewhere, as by a sync or another plugin: no deletion of the list's own, so Zotero takes the click, and it falls between the deletion and Zotero's choice.
    // With no filter the looks are only written down.
    const CLICKED = AFTER.filter((c) => c[1] === CLICK).slice(0, 1);
    for (const [how, when, cases, filtered] of /** @type {[string, string, typeof AFTER, boolean][]} */ ([[ELSEWHERE, LOOKED, AFTER, true], [ERASE, LOOKED, AFTER, true], [ERASE, OVER, AFTER, true], [ERASE, MADE, AFTER.slice(0, 1), true], [TRASH, CLEARED, AFTER, true], [REMOVE, CLEARED, AFTER.slice(0, 2), true],
        [TRASH, LOOKED, AFTER.slice(0, 2), true], [TRASH, OVER, AFTER.slice(0, 2), true], [REMOVE, LOOKED, AFTER.slice(0, 2), true], [ERASE, LOOKED, CLICKED, false], [ERASE, OVER, CLICKED, false]])) for (const [list, after, ends] of cases) {
        it((filtered ? "" : "NO FILTER, for comparison: ") + how + " while " + when + ", the paper just below " + (list === SHOWN_BELOW ? "shown" : "hidden") + after, async function () {
            const made = [], by = new Map(), real = Services.prompt; /** @type {any} */ let sortBack = null; /** @type {any} */ let said = null; let second = "";
            const picked = () => ZP.getSelectedItems().map((/** @type {any} */ x) => by.get(x.id) || "another one").sort().join(" + ") || "nothing";
            try {
                for (const [i, label] of list.entries()) { const p = await wvT.createItem(label === "H" ? "book" : "journalArticle", { title: "Wv " + i + " invented " + label + " " + WORD }); made.push(p); by.set(p.id, label); names.set(p.id, label); if (how === TRASH || how === ELSEWHERE) continue; if (how === REMOVE) p.addToCollection(coll.id); else p.deleted = true; await p.saveTx({ skipSelect: true }); }
                const paper = (/** @type {string} */ l) => made[list.indexOf(l)];
                if (how === REMOVE) await ZP.collectionsView.selectCollection(coll.id); else if (how === ERASE) await ZP.collectionsView.selectByID("T" + LIB); else await ZP.collectionsView.selectLibrary(LIB);
                await iv().waitForLoad(); sortBack = await wvT.pinTitleSort(iv());
                assert.isOk(await wvT.waitFor(() => made.every((p) => place(p) >= 0) || null, 15000, 100), "fixture: the papers are listed");
                if (when === CLEARED) await iv().setFilter("search", WORD);
                await iv().collapseAllRows(); forgetNew(); deaf = stuck = false; if (filtered) filter({ itemType: ["journalArticle"] });
                await wvT.sleep(4000);   // fixed-wait: its passes are over
                assert.deepEqual(list.filter((l) => place(paper(l)) >= 0), list.filter((l) => !filtered || l !== "H"), "fixture: the papers shown");
                iv().selection.select(place(paper("P"))); await wvT.sleep(1000);   // fixed-wait: the pane shows it
                assert.equal(picked(), "P", "fixture: selected");
                Services.prompt = /** @type {any} */ ({ confirm: () => true });
                // The list waits for a search looked up: the click comes before its choice. Else after it.
                // The second Delete comes as soon as anything else than P is selected, or nothing.
                const remove = () => ZP.deleteSelectedItems(false), again = async () => { await wvT.waitFor(() => picked() !== "P" || null, 3000, 5); second = picked(); await remove(); };
                const then = after === AGAIN ? { ms: 0, does: again } : after === CLICK ? { ms: when === LOOKED ? 100 : 250, does: () => press("invented R") } : null;
                said = await during(when, how === ELSEWHERE ? () => paper("P").eraseTx() : remove, picked, then);
            }
            finally { Services.prompt = real; if (said) { said.went = made.filter((p) => (how === ERASE || how === ELSEWHERE ? !Zotero.Items.exists(p.id) || (how === ELSEWHERE && p.deleted) : how === REMOVE ? !p.getCollections().includes(coll.id) : p.deleted)).map((p) => by.get(p.id)).sort(); said["at the end"] = picked(); if (after === CLICK) said["Zotero took no click then"] = deaf || (stuck && "STUCK"); if (after === AGAIN) said["selected as the second Delete came"] = second; } say(this.test.title, said); await over(made, sortBack); }
            const text = "; " + JSON.stringify(said);
            assert.include(said.went, "P", "P went" + text);
            if (!filtered) return;
            assert.isFalse(stuck, "the deletion is over, and Zotero still takes no click" + text);
            if (how === ELSEWHERE) assert.isFalse(deaf, "fixture: Zotero takes the click" + text);
            if (after === AGAIN) assert.notEqual(second, "P", "fixture: the second Delete came once P was not selected any more" + text);
            assert.notInclude(said.went, "H", "A HIDDEN PAPER WENT" + text);
            assert.deepEqual(said.looks.filter((/** @type {string} */ x) => /ms: (.*\+ )?(H|another one)/.test(x)), [], "a hidden paper is selected" + text);
            assert.deepEqual(said.went.filter((/** @type {string} */ x) => x !== "P"), [], "nothing else went" + text);
            assert.include(deaf ? (list === SHOWN_BELOW ? ["Q", "nothing"] : ["nothing"]) : ends, said["at the end"], "selected at the end" + text);
        });
    }
});
