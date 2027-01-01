/* global describe, it, before, after, assert, Zotero, wvT */

// With a filter on that hides papers above the one selected (the second reader's reading, 2027-01-01): a paper further down is opened by its arrow, then the
// filter is widened. Zotero 11 selected another paper, for Move to Trash to take; over a search the arrow alone was enough. The papers have 0 to 4 files.
describe("Weavero — papers hidden above the one selected, another paper opened by its arrow: the one selected stays selected, also when the filter changes", function () {
    this.timeout(180000);
    const Z = /** @type {any} */ (Zotero), WORD = "wvbelow", MODE = "search.quicksearch-mode", quietly = { skipSelect: true };
    const LINKS = [2, 3, 0, 0, 4, 4, 1, 1, 3, 2, 0, 1, 1, 4, 2, 0], P = 8, BELOW = 12;
    /** Even: a book with an abstract and a note. 1, 5, 9, 13: a report. 3, 7, 11, 15: a journal article. */
    const TYPES = ["book", "report", "book", "journalArticle"];
    const ALL = LINKS.map((_, i) => i), EVENS = ALL.filter((i) => !(i % 2)), BOOK = { itemType: ["book"] }, WIDER = { itemType: ["book", "report"] };
    /** @type {any[]} */
    const papers = [];
    /** @type {any[]} */
    const made = [];
    /** @type {Map<string, string>} */
    const names = new Map();
    let wv, win, ZP, box, A, modeBack;
    const say = (/** @type {string} */ x) => { if (typeof globalThis.debug === "function") globalThis.debug("[wv-test] opened-below " + x); };
    // Zotero 9 has no row provider: the list itself, which counts its rows by `rowCount` until a filter is on.
    const iv = () => ZP.itemsView, rp = () => iv().rowProvider || iv(), count = () => (rp().getRowCount ? rp().getRowCount() : rp().rowCount), user = () => Zotero.Libraries.userLibraryID;
    const list = () => win.document.getElementById("zotero-items-tree");
    const clear = () => wv._wvWithFilterWin(win, () => wv._clearAllFilters()), forgetNew = () => { if (wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear(); };
    const resting = async () => {
        await wvT.waitFor(() => (win._wvFilterApplying || wv._filterApplying ? null : true), 5000, 50);
        await wvT.sleep(900);   // fixed-wait: the search's and the list's own re-applies (80 and 300 ms) are over
    };
    const filter = (patch) => wv._wvWithFilterWin(win, () => {
        wv._filterState = { groups: [Object.assign(wv._emptyFilterGroup(), patch)], activeGroupIndex: 0 }; wv._renderFilterBar();
        wv._applyItemsListFilter({ cascade: true, deliberate: true });
    });
    const type = async (text) => { box.value = text; await ZP.search(true); await resting(); };
    const name = (x) => names.get(x.key) || "an item of another test";
    const picked = () => ZP.getSelectedItems().map(name).sort().join(" + ") || "nothing";
    const place = (x) => { for (let i = 0, n = count(); i < n; i++) { const r = rp().getRow(i); if (r && r.ref && r.ref.id === x.id) return i; } return -1; };
    const listed = () => ALL.filter((i) => place(papers[i]) >= 0);
    const isOpen = (n) => iv().isContainerOpen(place(papers[n]));
    const toggle = async (n) => { await iv().toggleOpenState(place(papers[n])); await wvT.sleep(300); };   // fixed-wait: the list is drawn
    /** The arrow of a paper, clicked on the screen. */
    const arrow = async (n) => {
        iv().ensureRowIsVisible(place(papers[n])); await wvT.sleep(150);   // fixed-wait: the row is drawn
        const row = Array.from(list().querySelectorAll(".row")).find((r) => r.id.endsWith("-row-" + place(papers[n]))), twisty = row && row.querySelector(".twisty");
        assert.isOk(twisty, "fixture: the arrow of paper " + n + " is drawn");
        for (const what of ["mousedown", "mouseup", "click"]) if (twisty.isConnected) twisty.dispatchEvent(new win.MouseEvent(what, { bubbles: true, cancelable: true, button: 0, detail: 1, view: win }));
        await wvT.waitFor(() => isOpen(n) || null, 2000, 10); await wvT.sleep(50);   // fixed-wait: the click is handled
        assert.isTrue(isOpen(n), "fixture: the arrow opened paper " + n);
    };
    const keep = (x, label) => { made.push(x); names.set(x.key, label); };
    const build = async () => {
        papers.length = made.length = 0; names.clear();
        await Zotero.DB.executeTransaction(async () => {
            for (const i of ALL) {
                const p = new Zotero.Item(/** @type {any} */ (TYPES[i % 4])), hit = !(i % 2); p.libraryID = user();
                p.setField("title", "Wv below " + String(i).padStart(2, "0") + " " + WORD);
                p.addToCollection(A.id); 
                await p.save(quietly); papers.push(p); keep(p, String(i));
                if (hit) { const n = new Zotero.Item("note"); n.libraryID = user(); n.parentID = p.id; n.setNote("<p>invented</p>"); await n.save(quietly); keep(n, i + " note"); }
                for (let k = 0; k < LINKS[i]; k++) {
                    const a = /** @type {any} */ (new Zotero.Item("attachment"));
                    a.libraryID = user(); a.parentID = p.id; a.attachmentLinkMode = Zotero.Attachments.LINK_MODE_LINKED_URL; a.setField("title", "link " + k + (k % 2 ? "" : " " + WORD)); a.setField("url", "https://example.org/below");
                    await a.save(quietly); keep(a, i + " file " + k);
                }
            }
        });
    };
    const wipe = async () => {
        clear(); await type(""); await ZP.collectionsView.selectLibrary(user()); await iv().waitForLoad();
        await iv().collapseAllRows();   // a paper erased while it is open takes the next one's row with it, Zotero's own fault
        await Zotero.DB.executeTransaction(async () => { for (const x of made) if (Zotero.Items.exists(x.id) && !x.parentItemID) await x.erase(); });
        await wvT.sleep(1200);   // fixed-wait: the list follows
    };
    /** A collection, a search or none, every paper closed, the filter or none. */
    const show = async (patch, typed) => {
        clear(); await type(""); await ZP.collectionsView.selectCollection(A.id); await iv().waitForLoad(); await wvT.pinTitleSort(iv());
        await type(typed ? WORD : ""); await iv().collapseAllRows(); await resting(); forgetNew();
        if (patch) filter(patch);
        await resting();
        assert.deepEqual(listed(), patch ? EVENS : ALL, "fixture: the papers listed");
    };

    before(async function () {
        wv = wvT.plugin(); win = wvT.win(); ZP = win.ZoteroPane; box = wvT.lib().wvViewEl(win.document, "zotero-tb-search");
        for (const m of ["_emptyFilterGroup", "_applyItemsListFilter", "_clearAllFilters", "_wvWithFilterWin"]) wvT.method(m);
        modeBack = wvT.nativeWindows() ? Z.Prefs.getForWindow(win, MODE) : Z.Prefs.get(MODE);
        if (wvT.nativeWindows()) Z.Prefs.setForWindow(win, MODE, "fields"); else Z.Prefs.set(MODE, "fields");
        A = new Zotero.Collection({ name: "Wv below", libraryID: user() }); await A.saveTx(quietly);
    });
    after(async function () {
        if (wvT.nativeWindows()) Z.Prefs.setForWindow(win, MODE, modeBack); else Z.Prefs.set(MODE, modeBack);
        if (A) await A.eraseTx();
        await wvT.sleep(500);   // fixed-wait: the last redraws
    });

    for (const chosen of [[P], [4, P]]) for (const wider of ["widened to one more type", "taken off"]) for (const typed of [false, true]) for (const when of ["at once", "a while later"]) {
        it("selected " + chosen.join(" and ") + (typed ? ", over a search" : "") + "; a paper further down opened by its arrow, the filter " + wider + " " + when + ": still selected", async function () {
            try {
                await build(); await show(BOOK, typed);
                if (isOpen(BELOW)) await toggle(BELOW);
                iv().selection.select(place(papers[chosen[0]])); for (const n of chosen.slice(1)) iv().selection.toggleSelect(place(papers[n]));
                await resting();
                const right = chosen.map(String).sort().join(" + "), steps = [];
                assert.equal(picked(), right, "fixture: selected");
                await arrow(BELOW); steps.push("opened: " + picked());
                if (when !== "at once") { await wvT.sleep(4200); steps.push("later: " + picked()); }   // fixed-wait: every pass after the click is over
                if (wider === "taken off") clear(); else filter(WIDER);
                steps.push("the filter changed: " + picked());
                const seen = [];
                for (let k = 0; k < 90; k++) { const now = picked(); if (now !== seen[seen.length - 1]) seen.push(now); await wvT.sleep(50); }   // fixed-wait: 4.5 s, every pass after the change is over
                steps.push("then: " + seen.join(" -> "));
                say(this.test.title + " | " + steps.join("; "));
                assert.deepEqual(listed(), wider === "taken off" ? ALL : ALL.filter((i) => i % 4 !== 3), "the papers listed at the end; " + steps.join("; "));
                assert.equal(picked(), right, "selected at the end; " + steps.join("; "));
                assert.deepEqual(steps, ["opened: " + right].concat(when === "at once" ? [] : ["later: " + right], ["the filter changed: " + right, "then: " + right]), "selected at each moment");
            }
            finally { await wipe(); }
        });
    }

    /** A click on the paper itself, as a user's. */
    const press = async (n) => {
        iv().ensureRowIsVisible(place(papers[n])); await wvT.sleep(150);   // fixed-wait: the row is drawn
        const find = () => Array.from(list().querySelectorAll(".row")).find((r) => r.id.endsWith("-row-" + place(papers[n]))), b = find().getBoundingClientRect();
        for (const what of ["mousedown", "mouseup", "click"]) find().dispatchEvent(new win.MouseEvent(what, { bubbles: true, cancelable: true, button: 0, detail: 1, clientX: b.left + 60, clientY: b.top + b.height / 2, view: win }));
        await wvT.sleep(50);   // fixed-wait: the click is handled
    };
    for (const typed of [false, true]) {
        it("selected 8" + (typed ? ", over a search" : "") + "; a paper ABOVE it opened by its arrow, the filter widened a while later: still selected", async function () {
            try {
                await build(); await show(BOOK, typed);
                if (isOpen(0)) await toggle(0);
                iv().selection.select(place(papers[P])); await resting(); assert.equal(picked(), "8", "fixture: selected");
                await arrow(0); const steps = ["opened: " + picked()];
                await wvT.sleep(4200); steps.push("later: " + picked());   // fixed-wait: every pass after the click is over
                filter(WIDER); await wvT.sleep(4500); steps.push("the filter widened: " + picked());   // fixed-wait: every pass after the change is over
                say(this.test.title + " | " + steps.join("; "));
                assert.deepEqual(steps, ["opened: 8", "later: 8", "the filter widened: 8"]);
            }
            finally { await wipe(); }
        });
        it("selected 8" + (typed ? ", over a search" : "") + ", NO filter; a paper ABOVE it opened by its arrow: still selected", async function () {
            try {
                await build(); await show(null, typed);
                if (isOpen(0)) await toggle(0);
                iv().selection.select(place(papers[P])); await resting(); assert.equal(picked(), "8", "fixture: selected");
                await arrow(0); const steps = ["opened: " + picked()];
                await wvT.sleep(4200); steps.push("later: " + picked());   // fixed-wait: as with the filter
                say(this.test.title + " | " + steps.join("; "));
                assert.deepEqual(steps, ["opened: 8", "later: 8"]);
            }
            finally { await wipe(); }
        });
        it("selected 8" + (typed ? ", over a search" : "") + "; a paper further down opened, the filter widened, then 8 clicked again: it stays selected, also when the filter changes once more", async function () {
            try {
                await build(); await show(BOOK, typed);
                if (isOpen(BELOW)) await toggle(BELOW);
                iv().selection.select(place(papers[P])); await resting(); assert.equal(picked(), "8", "fixture: selected");
                await arrow(BELOW); await wvT.sleep(4200);   // fixed-wait: every pass after the click is over
                filter(WIDER); await wvT.sleep(4500); const before = picked();   // fixed-wait: every pass after the change is over
                await press(P); const steps = ["clicked: " + picked()];
                await wvT.sleep(4500); steps.push("later: " + picked());   // fixed-wait: a late pass keeps it
                filter(BOOK); await wvT.sleep(4500); steps.push("the filter changed once more: " + picked());   // fixed-wait: every pass after the change is over
                say(this.test.title + " | before the click: " + before + "; " + steps.join("; "));
                assert.deepEqual(steps, ["clicked: 8", "later: 8", "the filter changed once more: 8"], "before the click: " + before);
            }
            finally { await wipe(); }
        });
    }
});
