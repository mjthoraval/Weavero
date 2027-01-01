/* global describe, it, before, after, assert, Zotero, wvT */

// Two changes close together, a filter and a search on: one paper is edited, and another one erased before Zotero has its rows for the edit. Zotero's
// wait for those rows ended before the filter's own work on them: it took rows out by number while the filter's numbers were on (2027-01-01).
describe("Weavero — one paper edited and another erased at once, under a filter and a search", function () {
    this.timeout(300000);
    const Z = /** @type {any} */ (Zotero), WORD = "wvtwo", MODE = "search.quicksearch-mode", N = 24;
    const LINKS = /** @type {Record<number, number>} */ ({ 0: 1, 2: 1, 4: 1, 6: 1, 8: 1, 10: 1, 12: 3, 14: 2, 16: 1, 18: 2, 20: 1, 22: 4 });   // uneven: a wrong number must not fall on a paper of the same shape
    let wv, win, ZP, box, modeBack, coll, papers = [];
    const iv = () => ZP.itemsView, rp = () => iv().rowProvider, alive = () => papers.filter((p) => Zotero.Items.exists(p.id));
    const no = (x) => { const top = x.topLevelItem; return papers.findIndex((p) => p.id === top.id) + (top.id === x.id ? "" : "/" + x.itemType + "#" + x.id); };
    const place = (id) => { for (let i = 0, n = rp().getRowCount(); i < n; i++) if (rp().getRow(i).ref.id === id) return i; return -1; };
    const type = async (text) => { box.value = text; await ZP.search(true); await wvT.sleep(2500); };   // fixed-wait: the search's own last pass is over
    const filter = async (patch) => {
        wv._wvWithFilterWin(win, () => { if (!patch) { wv._clearAllFilters(); return; } wv._filterState = { groups: [Object.assign(wv._emptyFilterGroup(), patch)], activeGroupIndex: 0 }; wv._renderFilterBar(); wv._applyItemsListFilter({ cascade: true, deliberate: true }); });
        await wvT.sleep(2500);   // fixed-wait: its passes are over
    };
    before(async function () {
        wv = wvT.plugin(); win = wvT.win(); ZP = win.ZoteroPane;
        modeBack = wvT.nativeWindows() ? Z.Prefs.getForWindow(win, MODE) : Z.Prefs.get(MODE);
        if (wvT.nativeWindows()) Z.Prefs.setForWindow(win, MODE, "fields"); else Z.Prefs.set(MODE, "fields");
        box = wvT.lib().wvViewEl(win.document, "zotero-tb-search");
    });
    after(async function () {
        try { await filter(null); await type(""); } catch (e) { Zotero.logError(/** @type {Error} */ (e)); }
        if (wvT.nativeWindows()) Z.Prefs.setForWindow(win, MODE, modeBack); else Z.Prefs.set(MODE, modeBack);
    });
    /** @type {[number[], string, number, number, string][]} */
    const CASES = [];
    for (const picks of [[12], [12, 18]]) for (const [how, edited, erased] of /** @type {[string, number, number][]} */ ([["10, two above it", 16, 10], ["6, far above it", 16, 6], ["20, below it", 2, 20]])) CASES.push([picks, how, edited, erased, "two changes"]);
    CASES.push([[12], "10, two above it", 16, 10, "one batch, as a sync"]);
    for (const [picks, how, edited, erased, way] of CASES)
        it("selected " + picks.join(" and ") + ", another paper erased " + how + ", " + way, async function () {
            papers = [];
            coll = new Zotero.Collection({ name: "Wv two", libraryID: Zotero.Libraries.userLibraryID }); await coll.saveTx();
            try {
                for (let i = 0; i < N; i++) {
                    const p = await wvT.createItem(i % 2 ? "book" : "journalArticle", { title: "Wv two " + String(i).padStart(2, "0") + " " + WORD });
                    p.addToCollection(coll.id); await p.saveTx(); papers.push(p);
                    for (let k = 0; k < (LINKS[i] || 0); k++) await Z.Attachments.linkFromURL({ url: "https://example.org/two-" + i + k, parentItemID: p.id, title: "link " + k + " " + WORD });   // found by the search: Zotero opens the paper
                }
                await ZP.collectionsView.selectCollection(coll.id); await iv().waitForLoad();
                await type(WORD); await filter({ itemType: ["journalArticle"] });
                if (wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear();
                iv().selection.select(place(papers[picks[0]].id)); for (const n of picks.slice(1)) iv().selection.toggleSelect(place(papers[n].id));
                await wvT.sleep(2500);   // fixed-wait: the search's last pass is over
                const right = picks.map(String).sort().join(" + "), look = () => ZP.getSelectedItems().map(no).sort().join(" + ") || "nothing";
                assert.equal(look(), right, "fixture: selected");
                assert.isAbove(rp()._rows.length, N, "fixture: papers are open");
                const r = rp(), t0 = Date.now(), seen = [], looks = [], note = (/** @type {string} */ x) => { if (seen.length < 60) seen.push((Date.now() - t0) + " " + x); };
                const see = (/** @type {string} */ at) => { if (r._wvFilterSelfCall) return; const now = look(); if (now !== looks[looks.length - 1]) { looks.push(now); note("SELECTED " + now + " (" + at + ")"); } };
                let gone = null, told = () => {}, making = false, met = false;
                const isTold = new Promise((go) => { told = () => go(null); }), undo = [];
                const swap = (/** @type {any} */ host, /** @type {string} */ name, /** @type {(f: any) => any} */ make) => { const own = Object.getOwnPropertyDescriptor(host, name), f = host[name]; host[name] = make(f); undo.push(() => { if (own) Object.defineProperty(host, name, own); else delete host[name]; }); };
                // The search's answer for the first change waits for the second change to be told, 1.5 s at most.
                let first = true;
                const row = iv().collectionTreeRows[0];
                swap(row, "getItems", (f) => async (...a) => {
                    const x = await f.apply(row, a);
                    if (!first) return x;
                    first = false; making = true;
                    if (way === "two changes") { gone = papers[erased].eraseTx(); note("the erase is asked, Zotero makes its rows for the edit"); }
                    await Promise.race([isTold, new Promise((go) => win.setTimeout(go, 1500))]);   // fixed-wait: the limit, should the second change never come
                    await new Promise((go) => win.setTimeout(go, 40));
                    win.setTimeout(() => { making = false; }, 0);
                    return x;
                });
                swap(r, "notify", (f) => async (action, type_, ids, ...rest) => {
                    const mine = action === "delete" && ids.map(Number).includes(papers[erased].id);
                    if (!mine) return f.call(r, action, type_, ids, ...rest);
                    met = making; note("the erase comes to the list; rows being made for the edit: " + making); told();
                    try { return await f.call(r, action, type_, ids, ...rest); } finally { note("the erase is done"); see("erase done"); }
                });
                swap(wv, "_applyItemsListFilterInner", (f) => (...a) => {
                    const x = f.apply(wv, a);
                    win.Promise.resolve().then(() => see("after a pass"));
                    return x;
                });
                let worst = [];
                try {
                    const done = way === "two changes" ? (async () => { papers[edited].addTag("wv two " + Date.now()); const s = papers[edited].saveTx(); await s; await gone; })()
                        : Zotero.DB.executeTransaction(async () => { papers[edited].addTag("wv two " + Date.now()); await papers[edited].save({ skipSelect: true }); await papers[erased].erase(); });
                    let over = false; done.then(() => { over = true; }, () => { over = true; });
                    for (let end = Infinity; Date.now() < end;) {
                        if (over && end === Infinity) end = Date.now() + 5000;   // fixed-wait: every pass after both is over
                        see("looking"); await wvT.sleep(5);   // fixed-wait: what is selected is looked at all along
                    }
                    await done;
                }
                finally { for (const f of undo.splice(0).reverse()) f(); }
                const listed = () => {
                    const tops = Array.from({ length: rp().getRowCount() }, (_, i) => rp().getRow(i)).filter((x) => !x.level).map((x) => no(x.ref)), bad = [];
                    let top = null; for (const x of rp()._rows) { if (!x.level) top = x.ref; else if (!top || x.ref.topLevelItem.id !== top.id) bad.push(no(x.ref)); }
                    return { tops, bad };
                };
                const want = alive().filter((p) => p.itemTypeID === Zotero.ItemTypes.getID("journalArticle")).map((p) => no(p)), { tops, bad } = listed();
                worst = bad;
                const lost = alive().filter((p) => !rp()._rows.some((x) => x.ref && x.ref.id === p.id)).map((p) => no(p));
                const gap = want.filter((n) => !tops.includes(n)), extra = tops.filter((n) => !want.includes(n)), others = looks.filter((x) => x !== "nothing" && x.split(" + ").some((n) => !picks.map(String).includes(n)));
                const said = { "told while the rows were made": met, selected: looks.join(" -> "), "gone from Zotero's rows": lost, "not listed": gap, "listed by mistake": extra, "under another paper": worst, at: seen };
                assert.deepEqual(others, [], "ANOTHER ROW SELECTED; " + JSON.stringify(said));
                if (way === "two changes") assert.isTrue(met, "fixture: the erase was told while the rows were being made; " + JSON.stringify(said));
                assert.deepEqual({ "gone from Zotero's rows": lost, "not listed": gap, "listed by mistake": extra, "under another paper": worst }, { "gone from Zotero's rows": [], "not listed": [], "listed by mistake": [], "under another paper": [] }, "the list; " + JSON.stringify(said));
                assert.equal(looks[looks.length - 1], right, "the paper selected; " + JSON.stringify(said));
            }
            finally {
                await filter(null); await type("");
                await wvT.erase(...alive()); await coll.eraseTx();
                await wvT.sleep(3500);   // fixed-wait: every pass after the erased ones is over
            }
        });
});
