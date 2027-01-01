/* global describe, it, before, beforeEach, after, assert, Zotero, wvT */

// About a second after the last change of the list, a filter over a search is applied once more (filter.ts, `_wvArmFinalApply`). A row
// selected meanwhile that does not match by itself (a paper listed for its file, a file listed for its paper) was then no longer
// selected, and nobody had touched the filter or the library (Zotero 10.0.11, 2027-01-01).
describe("Weavero — a filter over a search: what is selected stays so when the filter is applied once more", function () {
    this.timeout(90000);
    const WORD = "wvlate", Z = /** @type {any} */ (Zotero), MODE = "search.quicksearch-mode", papers = [], links = [];
    let wv, win, ZP, box, coll, modeBack, own, late = 0;
    const iv = () => ZP.itemsView, rp = () => iv().rowProvider;
    const picked = () => ZP.getSelectedItems().map((x) => x.getDisplayTitle()).join(" + ") || "nothing";
    const place = (id) => { for (let i = 0, n = rp().getRowCount(); i < n; i++) if (rp().getRow(i).ref.id === id) return i; return -1; };
    const resting = () => wvT.sleep(3000);   // fixed-wait: the pass looked at here, and the one that confirms it, are over
    const type = async (text) => { box.value = text; await ZP.search(true); await resting(); };
    const filter = async (patch) => {
        wv._wvWithFilterWin(win, () => {
            wv._filterState = { groups: [Object.assign(wv._emptyFilterGroup(), patch)], activeGroupIndex: 0 }; wv._renderFilterBar();
            wv._applyItemsListFilter({ cascade: true, deliberate: true });
        });
        await resting();
    };
    const turn = async (p) => { rp().toggleOpenState(place(p.id)); await wvT.sleep(0); };

    before(async function () {
        papers.length = links.length = 0;
        wv = wvT.plugin(); win = wvT.win(); ZP = win.ZoteroPane;
        for (const m of ["_emptyFilterGroup", "_applyItemsListFilter", "_clearAllFilters", "_wvWithFilterWin"]) wvT.method(m);
        modeBack = wvT.nativeWindows() ? Z.Prefs.getForWindow(win, MODE) : Z.Prefs.get(MODE);
        if (wvT.nativeWindows()) Z.Prefs.setForWindow(win, MODE, "fields"); else Z.Prefs.set(MODE, "fields");
        coll = new Zotero.Collection({ name: "Wv late pass", libraryID: Zotero.Libraries.userLibraryID });
        await coll.saveTx();
        // The last one is found by its link alone: a paper found by its own title is no dimmed row.
        for (let i = 0; i < 7; i++) {
            const p = await wvT.createItem("journalArticle", { title: "Wv late " + i + (i < 6 ? " " + WORD : "") });
            p.setField("abstractNote", "invented"); p.addToCollection(coll.id); await p.saveTx(); papers.push(p);
            links.push(await Z.Attachments.linkFromURL({ url: "https://example.org/late-" + i, parentItemID: p.id, title: "the link of " + i + (i < 6 ? "" : " " + WORD) }));
        }
        await ZP.collectionsView.selectCollection(coll.id); await iv().waitForLoad();
        box = wvT.lib().wvViewEl(win.document, "zotero-tb-search");
        own = Object.getOwnPropertyDescriptor(wv, "_applyItemsListFilter");
        const apply = wv._applyItemsListFilter;
        wv._applyItemsListFilter = function (...a) {
            const r = apply.apply(this, a);
            if (wv._wvViaSetFilter && a[0] && a[0].cascade) late++;
            return r;
        };
    });
    beforeEach(async function () {
        wv._wvWithFilterWin(win, () => wv._clearAllFilters());
        await type(WORD); await iv().collapseAllRows();
        if (wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear();
    });
    after(async function () {
        if (own) Object.defineProperty(wv, "_applyItemsListFilter", own); else delete wv._applyItemsListFilter;
        try { wv._wvWithFilterWin(win, () => wv._clearAllFilters()); await type(""); } catch (e) { Zotero.logError(/** @type {Error} */ (e)); }
        if (wvT.nativeWindows()) Z.Prefs.setForWindow(win, MODE, modeBack); else Z.Prefs.set(MODE, modeBack);
        await wvT.erase(...papers);
        if (coll) await coll.eraseTx();
        await wvT.sleep(500);   // fixed-wait: the erased items' last redraws
    });

    for (const [what, patch, n, under] of /** @type {[string, any, number, boolean][]} */ ([
        ["a paper listed for its file, a filter on files", { attachmentFileType: ["attachmentWebLink"] }, 6, false],
        ["a file listed for its paper, a filter on the abstract", { hasAbstract: true }, 3, true],
        ["a paper that matches by itself, a filter on the item type", { itemType: ["journalArticle"] }, 3, false]])) {
        it(what, async function () {
            await filter(patch);
            if (place(links[n].id) < 0) await turn(papers[n]);
            await resting();
            const chosen = (under ? links : papers)[n], rows = rp()._rows.length;
            assert.isAtLeast(place(chosen.id), 0, "fixture: listed");
            // As a user does: the arrow of a paper, then a click on a row.
            await turn(papers[5]);
            assert.notEqual(rp()._rows.length, rows, "fixture: the arrow opened or closed the paper");
            iv().selection.select(place(chosen.id));
            const right = chosen.getDisplayTitle(), from = Date.now(), passes = late, seen = [];
            assert.equal(picked(), right, "fixture: selected");
            let at = 0;
            while (Date.now() < from + 15000 && !(at && Date.now() > at + 1500)) {
                const now = picked();
                if (now !== seen[seen.length - 1]) seen.push(now);
                if (!at && late > passes) at = Date.now();
                await wvT.sleep(30);
            }
            assert.isAbove(at, 0, "VOID: the filter was not applied once more");
            assert.deepEqual(seen, [right], "the filter was applied once more " + (at - from) + " ms after the click");
        });
    }

    const FILES = { attachmentFileType: ["attachmentWebLink"] };
    for (const search of [true, false]) it("a paper listed for its file is chosen, then another filter and the first one again: it is not selected by itself, " + (search ? "over a search" : "no search"), async function () {
        if (!search) await type("");
        // The other filter lists it too, or does not list it at all.
        for (const [what, other, listed] of /** @type {[string, any, boolean][]} */ ([["links and PDFs", { attachmentFileType: ["attachmentWebLink", "attachmentPDF"] }, true], ["books", { itemType: ["book"] }, false]])) {
            await filter(FILES);
            iv().selection.select(place(papers[6].id)); await resting();
            assert.equal(picked(), papers[6].getDisplayTitle(), "fixture: selected, before " + what);
            await filter(other);
            assert.deepEqual([place(papers[6].id) >= 0, picked()], [listed, "nothing"], "a filter on " + what);
            await filter(FILES);
            assert.deepEqual([place(papers[6].id) >= 0, picked()], [true, "nothing"], "the first filter again, after " + what);
        }
    });
});
