/* global describe, it, before, after, assert, Zotero, wvT, Services */

// With a filter on, a paper is deleted and the row just below it in Zotero's whole list is one the filter hides. Zotero selects the next row by itself
// (collectionViewItemTree.jsx, `notify`; the second reader's reading, 2027-01-01): a hidden paper must not be selected, not for a moment, for a second Delete
// takes what is selected then. What went is read in the database by the items' keys.
describe("Weavero — with a filter on, a paper deleted with a hidden one just below it: the hidden one is never selected, and a second Delete does not take it", function () {
    this.timeout(180000);
    const quietly = { skipSelect: true };
    /** @type {Record<string, any>} */
    const by = {};
    /** @type {Map<string, string>} */
    const names = new Map();
    let wv, win, ZP, coll;
    const say = (/** @type {string} */ x) => { if (typeof globalThis.debug === "function") globalThis.debug("[wv-test] delete-twice " + x); };
    // Zotero 9 has no row provider: the list itself, which counts its rows by `rowCount` until a filter is on.
    const iv = () => ZP.itemsView, rp = () => iv().rowProvider || iv(), user = () => Zotero.Libraries.userLibraryID, count = () => (rp().getRowCount ? rp().getRowCount() : rp().rowCount);
    const place = (x) => { for (let i = 0, n = count(); i < n; i++) { const r = rp().getRow(i); if (r && r.ref && r.ref.id === x.id) return i; } return -1; };
    const name = (x) => names.get(x.key) || "an item of another test", picked = () => ZP.getSelectedItems().map(name).sort().join(" + ") || "nothing";
    const clear = () => wv._wvWithFilterWin(win, () => wv._clearAllFilters()), forgetNew = () => { if (wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear(); };
    const keep = (x, label) => { by[label] = x; names.set(x.key, label); };
    /** The papers in the order of the list, with 0 to 3 files. An H is a book, which the filter hides. */
    const build = async (/** @type {string[]} */ list, trash) => {
        for (const k of Object.keys(by)) delete by[k];
        names.clear();
        await Zotero.DB.executeTransaction(async () => {
            for (const [i, label] of list.entries()) {
                const p = new Zotero.Item(label[0] === "H" ? "book" : "journalArticle"); p.libraryID = user(); p.setField("title", "Wv twice " + i + " invented " + label);
                p.addToCollection(coll.id); await p.save(quietly); keep(p, label);
                for (let k = 0; k < (i * 3 + 1) % 4; k++) {
                    const a = /** @type {any} */ (new Zotero.Item("attachment"));
                    a.libraryID = user(); a.parentID = p.id; a.attachmentLinkMode = Zotero.Attachments.LINK_MODE_LINKED_URL; a.setField("title", "link " + k); a.setField("url", "https://example.org/twice");
                    await a.save(quietly); keep(a, label + " file " + k);
                }
            }
        });
        if (trash) await Zotero.DB.executeTransaction(async () => { for (const label of list) { by[label].deleted = true; await by[label].save(quietly); } });
    };
    const wipe = async () => {
        clear(); await ZP.collectionsView.selectLibrary(user()); await iv().waitForLoad(); await iv().collapseAllRows();
        await Zotero.DB.executeTransaction(async () => { for (const x of Object.values(by)) if (Zotero.Items.exists(x.id) && !x.parentItemID) await x.erase(); });
        await wvT.sleep(1500);   // fixed-wait: the list follows
    };
    /** Where each item is, by its key, read in the database. */
    const where = async () => {
        const rows = await Zotero.DB.queryAsync("SELECT key, itemID IN (SELECT itemID FROM deletedItems) AS trashed FROM items WHERE libraryID=?", [user()]);
        const at = new Map(rows.map((r) => [r.key, r.trashed ? "in the trash" : "kept"]));
        return new Map([...names].map(([key, label]) => [label, at.get(key) || "erased"]));
    };

    before(async function () {
        wv = wvT.plugin(); win = wvT.win(); ZP = win.ZoteroPane;
        for (const m of ["_emptyFilterGroup", "_applyItemsListFilter", "_clearAllFilters", "_wvWithFilterWin"]) wvT.method(m);
        coll = new Zotero.Collection(); coll.name = "Wv twice"; coll.libraryID = user(); await coll.saveTx(quietly);
    });
    after(async function () { if (coll) await coll.eraseTx(); await wvT.sleep(500); });   // fixed-wait: the last redraws

    const JUST_BELOW = ["G", "P", "H", "Q", "R", "S"], ABOVE_TOO = ["H0", "G", "P", "H", "H2", "Q", "R", "S"];
    /** [the papers, the place, are the filter's passes late?, when the second Delete comes, in ms after the first is done: 0, none] @type {[string[], string, boolean, number][]} */
    const CASES = [];
    for (const at of ["My Library", "the Trash"]) for (const slow of [false, true]) {
        for (const list of [JUST_BELOW, ABOVE_TOO]) CASES.push([list, at, slow, 0]);
        for (const ms of [50, 150, 300]) CASES.push([JUST_BELOW, at, slow, ms]);
    }
    for (const [list, at, slow, second] of CASES) {
        it((at === "the Trash" ? "erased for good from the Trash" : "Move to Trash") + (list === ABOVE_TOO ? ", two hidden just below and one above" : ", one hidden just below") + (slow ? ", the filter's passes 2 s late, as in a big library" : "") + (second ? ": a second Delete " + second + " ms later" : ": who is selected for 5 s"), async function () {
            const once = async (filtered) => {
                const trash = at === "the Trash", papers = filtered ? list : list.filter((l) => l[0] !== "H");   // for comparison: no filter, and no such papers
                await build(papers, trash);
                if (trash) await ZP.collectionsView.selectByID("T" + user()); else await ZP.collectionsView.selectLibrary(user());
                await iv().waitForLoad(); await wvT.pinTitleSort(iv());
                assert.isOk(await wvT.waitFor(() => papers.every((l) => place(by[l]) >= 0) || null, 15000, 100), "fixture: the papers are listed");
                await iv().collapseAllRows(); forgetNew();
                if (filtered) wv._wvWithFilterWin(win, () => {
                    wv._filterState = { groups: [Object.assign(wv._emptyFilterGroup(), { itemType: ["journalArticle"] })], activeGroupIndex: 0 }; wv._renderFilterBar(); wv._applyItemsListFilter({ cascade: true, deliberate: true });
                });
                await wvT.sleep(4000);   // fixed-wait: every pass of the filter is over
                assert.deepEqual(papers.filter((l) => place(by[l]) >= 0), papers.filter((l) => l[0] !== "H"), "fixture: the papers listed");
                assert.equal(rp()._rows.findIndex((r) => r.ref.id === by[papers[papers.indexOf("P") + 1]].id), rp()._rows.findIndex((r) => r.ref.id === by.P.id) + 1, "fixture: the next one is just below in the whole list");
                iv().selection.select(place(by.P)); await wvT.sleep(1500);   // fixed-wait: the pane shows it
                assert.equal(picked(), "P", "fixture: selected");

                const was = await where(), real = Services.prompt, seen = [], own = Object.getOwnPropertyDescriptor(wv, "_applyItemsListFilter"), apply = wv._applyItemsListFilter;
                const t0 = Date.now();
                let on = true, threw = "";
                const note = () => { let now; try { now = picked(); } catch (e) { now = "an error: " + e; } if (!seen.length || seen[seen.length - 1][1] !== now) seen.push([Date.now() - t0, now]); };
                const press = async () => { note(); try { await ZP.deleteSelectedItems(false); } catch (e) { const x = /** @type {Error} */ (e); threw = String((x && x.message) || x).slice(0, 160); } note(); return Date.now() - t0; };
                const said = /** @type {Record<string, any>} */ ({});
                const confirm = () => true;
                Services.prompt = /** @type {any} */ ({ confirm });
                if (slow) wv._applyItemsListFilter = (...a) => { win.setTimeout(() => apply.apply(wv, a), 2000); };
                const watch = (async () => { while (on) { note(); await wvT.sleep(30); } })();
                try {
                    assert.strictEqual(/** @type {any} */ (win).Services.prompt.confirm, confirm, "fixture: Zotero's question is answered here");
                    said["the first done at"] = await press();
                    if (second) { await wvT.sleep(second); said["selected at the second"] = picked(); said["the second asked at"] = Date.now() - t0; said["the second done at"] = await press(); }
                    await wvT.sleep(slow ? 7000 : 5000);   // fixed-wait: who is selected is looked at all along
                }
                finally {
                    on = false; await watch; Services.prompt = real;
                    if (slow) { if (own) Object.defineProperty(wv, "_applyItemsListFilter", own); else delete wv._applyItemsListFilter; }
                }
                const now = await where();
                said.went = [...now].filter(([label, there]) => was.get(label) !== there).map(([label, there]) => label + ": " + there).sort();
                said.selected = seen.map(([ms, x]) => ms + " ms " + x); said.threw = threw;
                said.hidden = seen.filter(([, x]) => /(^|\+ )H/.test(String(x))).length;
                return said;
            };
            const got = /** @type {Record<string, any>} */ ({});
            for (const filtered of [false, true]) { try { got[filtered ? "with" : "without"] = await once(filtered); } finally { await wipe(); } }
            const text = "; " + JSON.stringify(got);
            say(this.test.title + text);
            assert.isTrue(got.without.went.some((x) => x.startsWith("P: ")), "fixture: without the filter, P went" + text);
            assert.deepEqual(got.with.went.filter((x) => x[0] === "H"), [], "A HIDDEN PAPER WENT" + text);
            assert.isTrue(got.with.went.some((x) => x.startsWith("P: ")), "P did not go" + text);
            assert.equal(got.with.hidden, 0, "A HIDDEN PAPER SELECTED for a moment" + text);
            if (second) assert.deepEqual(got.with.went.filter((x) => !/^[PQ]/.test(x)), [], "the second Delete takes the next paper shown, or none" + text);
        });
    }
});
