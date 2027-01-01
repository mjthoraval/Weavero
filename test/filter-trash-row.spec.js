/* global describe, it, before, after, assert, Zotero, wvT, Services */

// With a filter on that hides a paper above, a paper put in the trash leaves the list, and the hidden one stays in it (read as a fault on Zotero 9,
// 2027-01-01: the row taken out by its number among the rows shown). In a collection, and for a set of Duplicate Items. Each case without the filter too.
describe("Weavero — with a filter on, a paper moved to the trash leaves the list, and no hidden one leaves in its place", function () {
    this.timeout(180000);
    const quietly = { skipSelect: true }, WORD = "wvtrashrow";
    /** @type {[string, any][]} */
    const papers = [];
    /** @type {Map<number, string>} */
    const names = new Map();
    let wv, win, ZP, coll;
    const say = (/** @type {string} */ x) => { if (typeof globalThis.debug === "function") globalThis.debug("[wv-test] trash-row " + x); };
    // Zotero 9 has no row provider: the list itself, which counts its rows by `rowCount` until a filter is on.
    const iv = () => ZP.itemsView, rp = () => iv().rowProvider || iv(), user = () => Zotero.Libraries.userLibraryID, count = () => (rp().getRowCount ? rp().getRowCount() : rp().rowCount);
    const place = (x) => { for (let i = 0, n = count(); i < n; i++) { const r = rp().getRow(i); if (r && r.ref && r.ref.id === x.id) return i; } return -1; };
    const clear = () => wv._wvWithFilterWin(win, () => wv._clearAllFilters()), forgetNew = () => { if (wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear(); };
    const type = async (text) => { wvT.lib().wvViewEl(win.document, "zotero-tb-search").value = text; await ZP.search(true); await wvT.sleep(2500); };   // fixed-wait: the search's last pass is over
    const the = (label) => /** @type {[string, any]} */ (papers.find(([l]) => l === label))[1];
    const named = (refs) => refs.map((x) => names.get(x.id) || "another item").join(" ");
    const look = () => ({
        shown: named(Array.from({ length: count() }, (_, i) => rp().getRow(i)).filter((r) => r && !r.level).map((r) => r.ref)),
        "whole list": named(rp()._rows.filter((r) => !r.level).map((r) => r.ref)), selected: ZP.getSelectedItems().map((x) => names.get(x.id) || "another item").sort().join(" ") || "nothing",
    });

    before(async function () {
        wv = wvT.plugin(); win = wvT.win(); ZP = win.ZoteroPane;
        for (const m of ["_emptyFilterGroup", "_applyItemsListFilter", "_clearAllFilters", "_wvWithFilterWin"]) wvT.method(m);
        coll = new Zotero.Collection(); coll.name = "Wv trash row"; coll.libraryID = user(); await coll.saveTx(quietly);
    });
    after(async function () { if (coll) await coll.eraseTx(); await wvT.sleep(500); });   // fixed-wait: the last redraws

    /** [title, in Duplicate Items?, the papers in the order of the list (an H is a book, which the filter hides), what is trashed, P open?, then: a search made and ended, or the filter off]
     *  @type {[string, boolean, string[], string[], boolean, boolean][]} */
    const CASES = [
        ["a collection, a hidden paper above", false, ["H", "P", "Q", "S"], ["P"], false, false],
        ["a collection, a hidden paper above, then a search", false, ["H", "P", "Q", "S"], ["P"], false, true],
        ["a collection, two hidden papers above", false, ["H", "H2", "P", "Q", "S"], ["P"], false, false],
        ["a collection, a hidden paper above, P open", false, ["H", "P", "Q", "S"], ["P"], true, false],
        ["a collection, two hidden papers above, P open", false, ["H", "H2", "P", "Q", "S"], ["P"], true, false],
        ["Duplicate Items, a hidden set above", true, ["H1", "H2", "P1", "P2", "Q1", "Q2", "S1", "S2"], ["P1", "P2"], false, true],
        ["Duplicate Items, a hidden set below only", true, ["P1", "P2", "Q1", "Q2", "S1", "S2", "H1", "H2"], ["P1", "P2"], false, true],
    ];
    for (const [title, double, list, trashed, opened, searched] of CASES) {
        it(title + ": Move to Trash", async function () {
            const once = async (filtered) => {
                papers.length = 0; names.clear();
                await Zotero.DB.executeTransaction(async () => {
                    for (const label of list) {
                        // The two papers of a set: the same title, year and author.
                        const at = double ? Math.floor(list.indexOf(label) / 2) : list.indexOf(label), p = new Zotero.Item(label[0] === "H" ? "book" : "journalArticle");
                        p.libraryID = user(); p.setField("title", "AaBbCcDdEeFf".slice(2 * at, 2 * at + 2) + " invented paper " + WORD); p.setField("date", "2001"); p.setCreators([{ firstName: "Wv", lastName: "Invented", creatorType: "author" }]);
                        p.addToCollection(coll.id); await p.save(quietly); papers.push([label, p]); names.set(p.id, label);
                        const a = /** @type {any} */ (new Zotero.Item("attachment"));
                        a.libraryID = user(); a.parentID = p.id; a.attachmentLinkMode = Zotero.Attachments.LINK_MODE_LINKED_URL; a.setField("title", "a link"); a.setField("url", "https://example.org/trash-row"); await a.save(quietly);
                    }
                });
                if (double) await ZP.setVirtual(user(), "duplicates", true, true); else await ZP.collectionsView.selectCollection(coll.id);
                if (double) assert.isOk(await wvT.waitFor(() => (iv().collectionTreeRows || [iv().collectionTreeRow]).some((r) => r && r.isDuplicates()) || null, 15000, 50), "fixture: Duplicate Items is chosen");
                await iv().waitForLoad(); await wvT.pinTitleSort(iv());
                assert.isOk(await wvT.waitFor(() => papers.every(([, p]) => place(p) >= 0) || null, 15000, 100), "fixture: the papers are listed");
                await iv().collapseAllRows(); forgetNew();
                if (filtered) wv._wvWithFilterWin(win, () => {
                    wv._filterState = { groups: [Object.assign(wv._emptyFilterGroup(), { itemType: ["journalArticle"] })], activeGroupIndex: 0 }; wv._renderFilterBar(); wv._applyItemsListFilter({ cascade: true, deliberate: true });
                });
                await wvT.sleep(4000);   // fixed-wait: every pass of the filter is over
                const shown = list.filter((l) => !filtered || l[0] !== "H"), sorted = (/** @type {string} */ x) => x.split(" ").sort().join(" ");
                assert.equal(sorted(look().shown), sorted(shown.join(" ")), "fixture: the papers listed" + (filtered ? ", with the filter" : ""));
                if (opened) { if (!iv().isContainerOpen(place(the("P")))) await iv().toggleOpenState(place(the("P"))); await wvT.sleep(1500); assert.isTrue(iv().isContainerOpen(place(the("P"))), "fixture: P is open"); }   // fixed-wait: the list is drawn, its passes are over
                iv().selection.select(place(the(trashed[0]))); for (const l of trashed.slice(1)) if (!iv().selection.isSelected(place(the(l)))) iv().selection.toggleSelect(place(the(l)));
                await wvT.sleep(1500);   // fixed-wait: the pane shows it
                const said = /** @type {Record<string, any>} */ ({ before: look() });
                assert.equal(said.before.selected, trashed.join(" "), "fixture: selected");
                // In a collection Zotero asks "move to the trash?" with Shift too: answered here, a question on the screen would wait for ever.
                let threw = "";
                const real = Services.prompt, confirm = () => true;
                Services.prompt = /** @type {any} */ ({ confirm });
                try { assert.strictEqual(/** @type {any} */ (win).Services.prompt.confirm, confirm, "fixture: Zotero's question is answered here"); await ZP.deleteSelectedItems(true); } catch (e) { const x = /** @type {Error} */ (e); threw = String((x && x.message) || x).slice(0, 160); }
                finally { Services.prompt = real; }
                await wvT.sleep(1000); said["1 s after"] = look();   // fixed-wait: one of the moments looked at
                await wvT.sleep(4000); said["5 s after"] = look();   // fixed-wait: the same
                if (searched) { await type(WORD); said["over a search"] = look(); await type(""); said["the search ended"] = look(); }
                clear(); await wvT.sleep(3000); said["the filter off"] = look();   // fixed-wait: every pass is over
                await ZP.collectionsView.selectLibrary(user()); await iv().waitForLoad();
                if (double) await ZP.setVirtual(user(), "duplicates", true, true); else await ZP.collectionsView.selectCollection(coll.id);
                await iv().waitForLoad(); await wvT.sleep(3000); said["the filter off, the place chosen again"] = look();   // fixed-wait: every pass is over
                said["in the trash"] = papers.filter(([, p]) => p.deleted).map(([l]) => l).join(" ") || "nothing"; said.threw = threw;
                return said;
            };
            const got = /** @type {Record<string, any>} */ ({});
            for (const filtered of [false, true]) {
                try { got[filtered ? "with" : "without"] = await once(filtered); }
                finally {
                    clear(); await type(""); await ZP.collectionsView.selectLibrary(user()); await iv().waitForLoad(); await iv().collapseAllRows();
                    wv._wvNdPaneWire(win);   // the merge pane, out of view now, gives its Not Duplicates button back: else the next file that wires the window again sees it go
                    await Zotero.DB.executeTransaction(async () => { for (const [, p] of papers) if (Zotero.Items.exists(p.id)) await p.erase(); });
                    await wvT.sleep(1500);   // fixed-wait: the list follows
                }
            }
            const text = "; " + JSON.stringify(got), problems = [], MOMENTS = ["1 s after", "5 s after"].concat(searched ? ["over a search", "the search ended"] : [], "the filter off", "the filter off, the place chosen again");
            say(title + text);
            for (const way of ["without", "with"]) {
                if (got[way]["in the trash"] !== trashed.join(" ")) problems.push(way + " the filter: in the trash " + got[way]["in the trash"]);
                for (const at of MOMENTS) {
                    const now = got[way][at], has = (/** @type {string} */ where, /** @type {string} */ l) => now[where].split(" ").includes(l);
                    for (const l of trashed) for (const where of ["shown", "whole list", "selected"]) if (has(where, l)) problems.push(way + " the filter, " + at + ": " + l + " still " + (where === "whole list" ? "in the whole list" : where));
                    for (const l of list) if (!trashed.includes(l) && !has("whole list", l)) problems.push(way + " the filter, " + at + ": " + l + " gone from the list");
                }
            }
            assert.deepEqual(problems, [], "the list after Move to Trash" + text);
        });
    }
});
