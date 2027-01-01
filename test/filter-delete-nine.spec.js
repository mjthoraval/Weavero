/* global describe, it, before, after, assert, Zotero, wvT, Services */

// With a filter on that hides papers above, Move to Trash, Remove from Collection and Delete in the Trash take what was selected. Zotero 9 closes the papers
// open first, by the numbers of the whole list, and puts the selection back by them when it refreshes the paper selected (the second reader's reading,
// 2027-01-01). Each case is done without the filter too, and what went is read in the database by the items' keys.
describe("Weavero — papers hidden above, an open paper or a question on the screen: what is deleted is what was selected", function () {
    this.timeout(180000);
    const quietly = { skipSelect: true }, LINKS = { attachmentFileType: ["attachmentWebLink"] }, ABSTRACT = { hasAbstract: true };
    /** @type {Record<string, any>} */
    const by = {};
    /** @type {Map<string, string>} */
    const names = new Map();
    let wv, win, ZP, coll;
    const say = (/** @type {string} */ x) => { if (typeof globalThis.debug === "function") globalThis.debug("[wv-test] delete-nine " + x); };
    // Zotero 9 has no row provider: the list itself, which counts its rows by `rowCount` until a filter is on.
    const iv = () => ZP.itemsView, rp = () => iv().rowProvider || iv(), user = () => Zotero.Libraries.userLibraryID, count = () => (rp().getRowCount ? rp().getRowCount() : rp().rowCount);
    const place = (x) => { for (let i = 0, n = count(); i < n; i++) { const r = rp().getRow(i); if (r && r.ref && r.ref.id === x.id) return i; } return -1; };
    const name = (x) => names.get(x.key) || "an item of another test", picked = () => ZP.getSelectedItems().map(name).sort().join(" + ") || "nothing";
    const clear = () => wv._wvWithFilterWin(win, () => wv._clearAllFilters()), forgetNew = () => { if (wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear(); };
    const keep = (x, label) => { by[label] = x; names.set(x.key, label); };
    /** [name, the name of its file or "", does the filter show it?], in the order of the list. */
    const build = async (/** @type {[string, string, boolean][]} */ list, trash) => {
        for (const k of Object.keys(by)) delete by[k];
        names.clear();
        await Zotero.DB.executeTransaction(async () => {
            for (const [i, [label, file, hit]] of list.entries()) {
                const p = new Zotero.Item("journalArticle"); p.libraryID = user(); p.setField("title", "Wv nine " + i + " invented " + label); if (hit) p.setField("abstractNote", "invented");
                p.addToCollection(coll.id); await p.save(quietly); keep(p, label);
                if (!file) continue;
                const a = /** @type {any} */ (new Zotero.Item("attachment"));
                a.libraryID = user(); a.parentID = p.id; a.attachmentLinkMode = Zotero.Attachments.LINK_MODE_LINKED_URL; a.setField("title", "a link"); a.setField("url", "https://example.org/nine");
                await a.save(quietly); keep(a, file);
            }
        });
        if (trash) await Zotero.DB.executeTransaction(async () => { for (const [label] of list) { by[label].deleted = true; await by[label].save(quietly); } });
    };
    const wipe = async () => {
        clear(); await ZP.collectionsView.selectLibrary(user()); await iv().waitForLoad(); await iv().collapseAllRows();
        await Zotero.DB.executeTransaction(async () => { for (const x of Object.values(by)) if (Zotero.Items.exists(x.id) && !x.parentItemID) await x.erase(); });
        await wvT.sleep(1500);   // fixed-wait: the list follows
    };
    /** Where each item is, by its key, read in the database. */
    const where = async () => {
        const rows = await Zotero.DB.queryAsync("SELECT key, itemID IN (SELECT itemID FROM deletedItems) AS trashed, itemID IN (SELECT itemID FROM collectionItems WHERE collectionID=?) AS inside FROM items WHERE libraryID=?", [coll.id, user()]);
        const at = new Map(rows.map((r) => [r.key, (r.trashed ? "in the trash" : "kept") + (r.inside ? ", in the collection" : "")]));
        return new Map([...names].map(([key, label]) => [label, at.get(key) || "erased"]));
    };

    before(async function () {
        wv = wvT.plugin(); win = wvT.win(); ZP = win.ZoteroPane;
        for (const m of ["_emptyFilterGroup", "_applyItemsListFilter", "_clearAllFilters", "_wvWithFilterWin"]) wvT.method(m);
        coll = new Zotero.Collection(); coll.name = "Wv nine"; coll.libraryID = user(); await coll.saveTx(quietly);
    });
    after(async function () { if (coll) await coll.eraseTx(); await wvT.sleep(500); });   // fixed-wait: the last redraws

    const A = /** @type {[string, string, boolean][]} */ ([["H1", "", false], ["H2", "", false], ["R", "R's file", true], ["P", "P's file", true], ["S", "S's file", true]]);
    const B = /** @type {[string, string, boolean][]} */ ([["H1", "", false], ["P", "P's file", true], ["S", "S's file", true], ["T", "", false]]);
    const C = /** @type {[string, string, boolean][]} */ ([["H1", "", false], ["P", "P's file", true], ["Q", "", true], ["S", "", true]]);
    const erased = () => by["P's file"].eraseTx(), refreshed = () => Zotero.Notifier.trigger("refresh", "item", [by.P.id]);
    /** [title, the papers, the filter, the place, the papers opened, what is selected, Shift, what comes while the question is there, the items that touches]
     *  @type {[string, [string, string, boolean][], any, string, string[], string[], boolean, null | (() => Promise<any>), string[]][]} */
    const CASES = [
        ["a file and another paper selected, both papers open, Move to Trash", A, LINKS, "My Library", ["R", "P"], ["R's file", "P"], true, null, []],
        ["an open paper selected, Move to Trash", B, LINKS, "My Library", ["P"], ["P"], true, null, []],
        ["an open paper selected, Remove from Collection", B, LINKS, "the collection", ["P"], ["P"], false, null, []],
        ["an open paper selected, erased for good from the Trash", B, LINKS, "the Trash", ["P"], ["P"], false, null, []],
        ["the paper selected is refreshed while Zotero asks, Move to Trash", C, ABSTRACT, "My Library", [], ["P"], false, refreshed, []],
        ["the file of the paper selected is erased while Zotero asks, Move to Trash", C, ABSTRACT, "My Library", [], ["P"], false, erased, ["P's file"]],
        ["the paper selected is refreshed while Zotero asks, erased for good from the Trash", C, ABSTRACT, "the Trash", [], ["P"], false, refreshed, []],
        ["the file of the paper selected is erased while Zotero asks, erased for good from the Trash", C, ABSTRACT, "the Trash", [], ["P"], false, erased, ["P's file"]],
    ];
    // On Zotero 9 a paper opened shows none of its files while a filter on the papers is on (seen 2027-01-01): nothing to select there.
    if (parseInt(Zotero.version, 10) >= 10) CASES.push(["a file and another paper selected, both papers open, a filter on the papers, Move to Trash", A, ABSTRACT, "My Library", ["P", "R"], ["R's file", "P"], true, null, []]);
    for (const [title, list, patch, at, opened, chosen, shift, during, own] of CASES) {
        it(title, async function () {
            /** One time: [what went, each with where it is now; what of it was not selected; what was selected when Zotero took it]. */
            const once = async (filtered) => {
                await build(list, at === "the Trash");
                if (at === "the Trash") await ZP.collectionsView.selectByID("T" + user()); else if (at === "the collection") await ZP.collectionsView.selectCollection(coll.id); else await ZP.collectionsView.selectLibrary(user());
                await iv().waitForLoad(); await wvT.pinTitleSort(iv());
                assert.isOk(await wvT.waitFor(() => list.every(([label]) => place(by[label]) >= 0) || null, 15000, 100), "fixture: the papers are listed");
                await iv().collapseAllRows(); forgetNew();
                if (filtered) wv._wvWithFilterWin(win, () => {
                    wv._filterState = { groups: [Object.assign(wv._emptyFilterGroup(), patch)], activeGroupIndex: 0 }; wv._renderFilterBar(); wv._applyItemsListFilter({ cascade: true, deliberate: true });
                });
                await wvT.sleep(4000);   // fixed-wait: every pass of the filter is over
                assert.deepEqual(list.filter(([label]) => place(by[label]) >= 0).map(([label]) => label), list.filter(([, , hit]) => !filtered || hit).map(([label]) => label), "fixture: the papers listed" + (filtered ? ", with the filter" : ""));
                const opening = [], seen = () => Array.from({ length: count() }, (_, i) => name(rp().getRow(i).ref)).join(", ");
                for (const label of opened) if (!iv().isContainerOpen(place(by[label]))) {
                    await iv().toggleOpenState(place(by[label])); opening.push(label + " opened: " + seen());
                    await wvT.sleep(1200); opening.push("1.2 s later: " + seen());   // fixed-wait: the list is drawn, its passes are over
                }
                // Gone with a pass: its paper closed and opened once more, and it is selected at once.
                for (const label of chosen) if (place(by[label]) < 0 && by[label].parentItemID) {
                    const top = by[names.get(by[label].parentItem.key)];
                    for (let k = 0; k < 2 && place(by[label]) < 0; k++) await iv().toggleOpenState(place(top));
                    opening.push(name(top) + " opened once more: " + seen());
                }
                // On Zotero 9, with a filter on the papers, a file shown goes when another paper is opened: the one to select is of the paper opened last.
                for (const label of chosen) assert.isAtLeast(place(by[label]), 0, "fixture: " + label + " is shown; " + opening.join("; "));
                iv().selection.select(place(by[chosen[0]])); for (const label of chosen.slice(1)) iv().selection.toggleSelect(place(by[label]));
                await wvT.sleep(1500);   // fixed-wait: the pane shows it
                const right = chosen.slice().sort().join(" + ");
                assert.equal(picked(), right, "fixture: selected");

                const rows = (rp()._rows || []).map((r) => "  ".repeat(r.level) + name(r.ref) + (r.isOpen ? " (open)" : "")), shown = Array.from({ length: count() }, (_, i) => (iv().selection.isSelected(i) ? "*" : "") + name(rp().getRow(i).ref));
                const was = await where(), real = Services.prompt, asked = [];
                let failed = null, threw = "";
                const confirm = () => {
                    let over = !during;
                    if (during) during().then(() => wvT.sleep(1500)).catch((e) => { failed = e; }).then(() => { over = true; });   // fixed-wait: what follows the change
                    Services.tm.spinEventLoopUntil("wv-test: a question stays on the screen", () => over);
                    asked.push(picked()); return true;
                };
                Services.prompt = /** @type {any} */ ({ confirm });
                try {
                    assert.strictEqual(/** @type {any} */ (win).Services.prompt.confirm, confirm, "fixture: Zotero's question is answered here");
                    await ZP.deleteSelectedItems(shift);
                }
                catch (e) { const x = /** @type {Error} */ (e); if (/^AssertionError/.test(String(x && x.name))) throw e; threw = String((x && x.message) || x).slice(0, 160); }   // said with what went: Zotero throws when it has nothing to put in the trash
                finally { Services.prompt = real; }
                if (failed) throw failed;
                if (!shift) assert.equal(asked.length, 1, "fixture: Zotero asked");
                await wvT.sleep(1000);   // fixed-wait: what follows the command
                const now = await where(), went = [...now].filter(([label, there]) => was.get(label) !== there).map(([label]) => label);
                // A paper's own file goes with it.
                const others = went.filter((label) => !own.includes(label) && !chosen.includes(label) && !chosen.some((c) => label === c + "'s file"));
                return { went: went.map((label) => label + ": " + now.get(label)).sort(), others, "selected at the answer": asked[0] || "no question", "selected at the end": picked(), threw, opening, "the whole list before": rows, "shown before, * selected": shown };
            };
            const got = /** @type {Record<string, Awaited<ReturnType<typeof once>>>} */ ({});
            for (const filtered of [false, true]) { try { got[filtered ? "with" : "without"] = await once(filtered); } finally { await wipe(); } }
            const said = "; " + JSON.stringify(got);
            say(title + said);
            assert.deepEqual([got.without.others, chosen.every((c) => got.without.went.some((x) => x.startsWith(c + ": ")))], [[], true], "fixture: without the filter, what was selected went" + said);
            assert.deepEqual(got.with.others, [], "ITEMS NOT SELECTED, with the filter" + said);
            assert.deepEqual([got.with.went, got.with.threw], [got.without.went, ""], "what went, with the filter and without" + said);
        });
    }
});
