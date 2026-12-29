/* global describe, it, before, after, assert, Zotero, wvT */

// During a quick search, with no filter on, the chevron of an open paper counted every child the search had not found, in
// the list or not: with Show Non-Matching Attachments on, or the paper opened by hand, it said "1 hidden" over a whole
// list (rolling review of 2026-12-27, 12271931-1 M1). With a filter on only what is not on screen counts.
describe("Weavero — during a quick search the chevron counts only the children that are not in the list", function () {
    this.timeout(90000);
    let wv, win, zp, coll, paper, hit, miss, modeBack;
    const WORD = "wvchevronhit", SHOW = "weavero.showContextAttachmentRows";
    const iv = () => zp.itemsView, rp = () => iv().rowProvider;
    const at = (it) => { const p = rp(); for (let i = 0; i < p.getRowCount(); i++) { const r = p.getRow(i); if (r && r.ref && r.ref.id === it.id) return i; } return -1; };
    const listed = () => [hit, miss].map((a) => at(a) >= 0);
    const tally = () => { const m = wv._wvApplyViewStOf(rp()).hiddenCounts; return (m && m.get(paper.id)) || 0; };
    const resting = async () => {
        await wvT.waitFor(() => ((win._wvFilterApplying || wv._filterApplying) ? null : true), 5000, 50);
        await wvT.sleep(900);   // fixed-wait: the search's own re-applies (80 and 300 ms windows) are over, the list says its last word
    };
    const search = async (text) => {
        wvT.lib().wvViewEl(win.document, "zotero-tb-search").value = text;
        await iv().setFilter("search", text);
        await resting();
    };
    const twisty = async () => { await rp().toggleOpenState(at(paper)); await resting(); };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        win = wvT.win(); zp = win.ZoteroPane;
        modeBack = Zotero.Prefs.get("search.quicksearch-mode");
        Zotero.Prefs.set("search.quicksearch-mode", "fields");
        coll = /** @type {any} */ (new Zotero.Collection()); coll.libraryID = Zotero.Libraries.userLibraryID; coll.name = "WV chevron count"; await coll.saveTx();
        paper = await wvT.createItem("journalArticle", { title: "wv paper of two files" });
        paper.addToCollection(coll.id); await paper.saveTx();
        const link = (title) => Zotero.Attachments.linkFromURL({ url: "https://example.org/" + title, parentItemID: paper.id, title });
        hit = await link(WORD); miss = await link("wv-other");
        await zp.collectionsView.selectCollection(coll.id);
        assert.isOk(await wvT.waitFor(() => at(paper) >= 0, 10000), "fixture: the paper is listed");
    });
    after(async function () {
        try { await search(""); } catch (e) {}
        Zotero.Prefs.set("search.quicksearch-mode", modeBack);
        try { await coll.eraseTx(); } catch (e) {}
        await wvT.erase(hit, miss, paper);
    });

    it("the file the search did not find is left out: one hidden", async () => {
        await wvT.withPref(SHOW, false, async () => {
            await search(WORD);
            if (at(hit) < 0) await twisty();
            assert.deepEqual(listed(), [true, false], "fixture: the file found, alone");
            assert.equal(tally(), 1);
            await search("");
        });
    });

    it("Show Non-Matching Attachments on: both files in the list, nothing hidden", async () => {
        await wvT.withPref(SHOW, true, async () => {
            await search(WORD);
            if (at(hit) < 0) await twisty();
            assert.deepEqual(listed(), [true, true], "fixture: both files");
            assert.equal(tally(), 0);
            await search("");
        });
    });

    it("the paper closed and opened by hand: both files in the list, nothing hidden", async () => {
        await wvT.withPref(SHOW, false, async () => {
            await search(WORD);
            if (at(hit) >= 0) await twisty();
            await twisty();
            assert.deepEqual(listed(), [true, true], "fixture: both files");
            assert.equal(tally(), 0);
            await search("");
        });
    });
});
