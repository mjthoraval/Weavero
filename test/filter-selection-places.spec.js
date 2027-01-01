/* global describe, it, before, after, assert, Zotero, wvT, ChromeUtils */

// The papers selected stay selected under a filter, where filter-selection-table.spec.js does not look: three papers, two groups of
// filters, two filters in one, a saved search as the filter, several collections shown at once, the Trash; and a paper that is
// taken out of the collection shown, the selected one too.
describe("Weavero — with a filter on, the papers selected stay selected: several groups, a saved search, several collections, the Trash", function () {
    this.timeout(240000);
    const OFF = false;   // true, on a trial branch only: the same steps in Zotero without Weavero, no filter
    const Z = /** @type {any} */ (Zotero), WORD = "wvspot", MODE = "search.quicksearch-mode", N = 16, quietly = { skipSelect: true };
    /** Even: a book with a note, what every filter asks for. Odd: hidden. The first `N` in the library, the others in the Trash.
     *  @type {any[]} */
    const papers = [];
    /** @type {any[]} */
    const made = [];
    let wv = null, win, ZP, box, A, B, search, modeBack, sortBack, turn = 0;
    const iv = () => ZP.itemsView, rp = () => iv().rowProvider, user = () => Zotero.Libraries.userLibraryID;
    const clear = () => { if (wv) wv._wvWithFilterWin(win, () => wv._clearAllFilters()); }, forgetNew = () => { if (wv && wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear(); };
    const resting = async () => {
        if (wv) await wvT.waitFor(() => (win._wvFilterApplying || wv._filterApplying ? null : true), 5000, 50);
        await wvT.sleep(900);   // fixed-wait: the search's and the list's own re-applies (80 and 300 ms) are over
    };
    const type = async (text) => { box.value = text; await ZP.search(true); await resting(); };
    const change = async (x, f) => { f(x); await x.saveTx(quietly); };
    const inOne = (f) => Zotero.DB.executeTransaction(f);
    const name = (x) => { const i = papers.findIndex((p) => p.id === x.id); return i < 0 ? "another item (" + x.itemType + ")" : String(i); };
    const picked = () => ZP.getSelectedItems().map(name).sort().join(" + ") || "nothing";
    const place = (x) => { for (let i = 0, n = rp().getRowCount(); i < n; i++) { const r = rp().getRow(i); if (r && r.ref && r.ref.id === x.id) return i; } return -1; };
    const listed = () => papers.map((p, i) => (place(p) >= 0 ? i : -1)).filter((i) => i >= 0);
    const pick = async (list) => { iv().selection.select(place(papers[list[0]])); for (const n of list.slice(1)) iv().selection.toggleSelect(place(papers[n])); await wvT.sleep(150); };   // fixed-wait: the selection is told
    const paper = async (i, hit) => {
        const p = new Zotero.Item(hit ? "book" : "journalArticle"); p.libraryID = user(); p.setField("title", "Wv spot " + String(i).padStart(2, "0") + " " + WORD);
        p.addToCollection(A.id); if (i % 4 < 2) p.addToCollection(B.id);
        await p.save(quietly); made.push(p);
        if (hit) { const n = new Zotero.Item("note"); n.libraryID = user(); n.parentID = p.id; n.setNote("<p>invented</p>"); await n.save(quietly); }
        return p;
    };

    before(async function () {
        papers.length = made.length = 0;
        win = wvT.win(); ZP = win.ZoteroPane;
        box = OFF ? ((iv().domEl.closest("library-view") || { getElement: () => null }).getElement("zotero-tb-search") || win.document.getElementById("zotero-tb-search")) : wvT.lib().wvViewEl(win.document, "zotero-tb-search");
        if (!OFF) for (const m of ["_emptyFilterGroup", "_applyItemsListFilter", "_clearAllFilters", "_wvWithFilterWin", "_refreshSavedSearchResults"]) wvT.method(m);
        modeBack = wvT.nativeWindows() ? Z.Prefs.getForWindow(win, MODE) : Z.Prefs.get(MODE);
        if (wvT.nativeWindows()) Z.Prefs.setForWindow(win, MODE, "fields"); else Z.Prefs.set(MODE, "fields");
        A = new Zotero.Collection({ name: "Wv spot a", libraryID: user() }); await A.saveTx(quietly);
        B = new Zotero.Collection({ name: "Wv spot b", libraryID: user() }); await B.saveTx(quietly);
        search = /** @type {any} */ (new Zotero.Search()); search.name = "Wv spot search"; search.libraryID = user(); search.addCondition("itemType", "is", "book"); await search.saveTx(quietly);
        await inOne(async () => { for (let i = 0; i < N + 8; i++) papers.push(await paper(i, !(i % 2))); });
        await inOne(async () => { for (const p of papers.slice(N)) { p.deleted = true; await p.save(quietly); } });
        if (OFF) {
            const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
            await (await AddonManager.getAllAddons()).find((a) => /weavero/i.test(a.id)).disable();
            await wvT.sleep(3000);   // fixed-wait: what a disable leaves for later is over
        }
        else wv = wvT.plugin();
        await ZP.collectionsView.selectCollection(A.id); await iv().waitForLoad();
        sortBack = await wvT.pinTitleSort(iv());
    });
    after(async function () {
        try { clear(); await type(""); await ZP.collectionsView.selectCollection(A.id); await iv().waitForLoad(); if (sortBack) await sortBack(); await iv().collapseAllRows(); }
        catch (e) { Zotero.logError(/** @type {Error} */ (e)); }
        if (wvT.nativeWindows()) Z.Prefs.setForWindow(win, MODE, modeBack); else Z.Prefs.set(MODE, modeBack);
        await ZP.collectionsView.selectLibrary(user());
        await inOne(async () => { for (const p of made) if (Zotero.Items.exists(p.id)) await p.erase(); });
        for (const x of [A, B, search]) if (x) await x.eraseTx();
        await wvT.sleep(500);   // fixed-wait: the erased items' last redraws
    });

    const go = async (where) => {
        const cv = ZP.collectionsView;
        await cv.selectLibrary(user()); await iv().waitForLoad();   // from two collections shown, one of them chosen again keeps both
        if (where === "the Trash") await cv.selectByID("T" + user());
        else if (where === "My Library") await cv.selectLibrary(user());
        else await cv.selectCollection(A.id);
        if (where === "two collections") { cv.selection.toggleSelect(cv.getRowIndexByID("C" + B.id)); assert.isOk(await wvT.waitFor(() => rp().collectionTreeRows.length === 2, 8000), "fixture: two collections are shown"); }
        await iv().waitForLoad();
    };
    const BOOK = { itemType: ["book"] }, NOTE = { itemNote: true };
    /** [what, the filter's groups, a saved search, the place, a search typed, the papers selected]
     *  @type {[string, any[], boolean, string, boolean, number[]][]} */
    const CASES = [
        ["the item type, three papers selected", [BOOK], false, "a collection", true, [4, 8, 12]],
        ["notes, three papers selected", [NOTE], false, "a collection", false, [4, 8, 12]],
        ["notes or the item type, two groups", [NOTE, BOOK], false, "a collection", true, [8]],
        ["notes and the item type in one", [Object.assign({}, NOTE, BOOK)], false, "a collection", false, [4, 8]],
        ["a saved search", [{}], true, "My Library", true, [8]],
        ["a saved search", [{}], true, "My Library", false, [4, 8]],
        ["the item type", [BOOK], false, "two collections", false, [8]],
        ["notes", [NOTE], false, "two collections", true, [4, 8]],
        ["the item type", [BOOK], false, "the Trash", false, [N + 4]],
        ["notes", [NOTE], false, "the Trash", true, [N + 2, N + 4]],
    ];
    for (const [what, groups, saved, where, typed, list] of CASES) {
        it("a filter on " + what + (typed ? ", over a search" : "") + ", " + where, async function () {
            clear(); await go(where); await type(typed ? WORD : ""); await iv().collapseAllRows(); await resting(); forgetNew();
            if (wv) {
                await wv._wvWithFilterWin(win, () => {
                    wv._filterState = Object.assign({ groups: groups.map((g) => Object.assign(wv._emptyFilterGroup(), g)), activeGroupIndex: 0 }, saved ? { savedSearches: [search.id] } : {}); wv._renderFilterBar();
                    return saved ? wv._refreshSavedSearchResults() : null;
                });
                wv._wvWithFilterWin(win, () => wv._applyItemsListFilter({ cascade: true, deliberate: true }));
            }
            await resting();
            const trash = where === "the Trash", base = trash ? N : 0, all = papers.map((_, i) => i).filter((i) => (i >= N) === trash);
            const there = new Set(all.filter((i) => OFF || !(i % 2))), problems = [];
            /** Put in the Trash while the Trash is shown: Zotero itself lists it at once or at its next refresh only, so not asked. */
            const late = new Set();
            assert.deepEqual(listed(), [...there], "fixture: the papers listed");
            await pick(list);
            const right = list.map(String).sort().join(" + ");
            assert.equal(picked(), right, "fixture: selected");
            const step = async (does, act, ok = (now) => now === right, ms = 950) => {
                const seen = new Set();
                let on = true;
                const look = (async () => { while (on) { seen.add(picked()); await wvT.sleep(40); } })();
                await act(); forgetNew();
                await wvT.sleep(ms);   // fixed-wait: the filter's first two passes come 350 and 800 ms after a change, the last one 3 s
                on = false; await look;
                const now = picked(), wrong = [...seen].filter((x) => !ok(x)), l = listed().filter((n) => !late.has(n)), want = [...there].filter((n) => !late.has(n)).sort((a, b) => a - b);
                if (!ok(now)) problems.push(does + ": selected at the end: " + now); else if (wrong.length) problems.push(does + ": selected for a moment: " + wrong.join(", then "));
                if (l.join() !== want.join()) problems.push(does + ": listed " + l.join(", ") + ", not " + want.join(", "));
                if (now !== right && list.every((n) => place(papers[n]) >= 0)) await pick(list);
            };
            const P = (n) => papers[base + n], flip = (n) => change(P(n), (p) => { const t = p.getField("title"); p.setField("title", (t.startsWith("Zz") ? "Aa" : "Zz") + t.slice(2)); });
            const out = (n, yes) => change(P(n), (p) => { for (const c of [A, B]) if (yes) p.removeFromCollection(c.id); else if (c === A || (base + n) % 4 < 2) p.addToCollection(c.id); });
            const shows = (n, yes) => { if (!OFF && n % 2) return; if (yes && trash) late.add(base + n); if (yes) there.add(base + n); else there.delete(base + n); };
            let one;
            await step("a tag on another paper", () => change(P(0), (p) => p.addTag("wv spot turn " + (++turn))));
            await step("another paper moves in the list", () => flip(6));
            await step("a paper the filter hides moves in the list", () => flip(3));
            await step("another paper leaves the place shown", () => { shows(6, false); return trash ? change(P(6), (p) => { p.deleted = false; }) : where === "My Library" ? change(P(6), (p) => { p.deleted = true; }) : out(6, true); });
            await step("it comes back", () => { shows(6, true); return trash ? change(P(6), (p) => { p.deleted = true; }) : where === "My Library" ? change(P(6), (p) => { p.deleted = false; }) : out(6, false); });
            await step("a sync: papers changed, one added", () => inOne(async () => { for (const n of [0, 1, 3, 6]) { P(n).addTag("wv spot turn " + (++turn)); await P(n).save(quietly); } one = await paper(90, true); if (trash) { one.deleted = true; await one.save(quietly); } }));
            await iv().collapseAllRows();   // a paper erased while it is open takes the next one's row with it, Zotero's own fault
            await step("the next sync takes it away", () => one.eraseTx(), undefined, 4200);
            // The selected paper itself leaves the place shown: another one listed may be selected (Zotero takes the next), a hidden one never.
            const listedOnly = (x) => x === "nothing" || x.split(" + ").every((n) => there.has(Number(n)) || list.includes(Number(n)));
            const own = list[0] - base;
            await step("a selected paper leaves the place shown", () => { shows(own, false); return trash ? change(P(own), (p) => { p.deleted = false; }) : where === "My Library" ? change(P(own), (p) => { p.deleted = true; }) : out(own, true); }, listedOnly, 1500);
            await step("it comes back too", () => { shows(own, true); return trash ? change(P(own), (p) => { p.deleted = true; }) : where === "My Library" ? change(P(own), (p) => { p.deleted = false; }) : out(own, false); }, listedOnly, 4200);
            assert.deepEqual(problems, []);
        });
    }
});
