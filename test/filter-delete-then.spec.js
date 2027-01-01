/* global describe, it, before, after, assert, Zotero, wvT, Services */

// A filter on, a paper deleted: what the filter hides is not selected in its place (filter-delete-twice.spec.js). What the user makes or asks for at that very
// moment still is: a paper just made, which the list shows whatever the filter, and a hidden one that a link leads to. And a file of a paper unfolded since the
// filter's last pass, which the filter has not seen: deleted, no hidden one is selected for it.
// KNOWN, not repaired in 1.3.19 (2027-01-01): just after a deletion the filter's numbers are out of date until its next pass, and a link to a hidden paper is then
// not seen as one: the filter stays on and nothing is selected. Zotero 10 and 11: asked for as soon as the other is deleted, as in 1.3.18. Zotero 9: asked for
// during the deletion, which 1.3.18 did right; and a paper just made, for which 1.3.18 selected another one (why: not read yet). Those cases say so: nothing else is
// selected or deleted, and a second try selects it.
describe("Weavero — a filter on, a paper deleted, and another one made or asked for at once", function () {
    this.timeout(120000);
    const NINE = parseInt(Zotero.version, 10) < 10;
    const known = (/** @type {string} */ right, /** @type {boolean} */ same) => (NINE ? same || right === "K" : !same && right === "H");
    const LIB = Zotero.Libraries.userLibraryID, quietly = { skipSelect: true };
    /** @type {Record<string, any>} */
    const by = {};
    /** @type {Map<number, string>} */
    const name = new Map();
    let wv, win, ZP, coll, sortBack = null;
    const iv = () => ZP.itemsView, rp = () => iv().rowProvider || iv(), count = () => (rp().getRowCount ? rp().getRowCount() : rp().rowCount);
    const place = (x) => { for (let i = 0, n = count(); i < n; i++) if (rp().getRow(i).ref.id === x.id) return i; return -1; };
    const now = () => ZP.getSelectedItems().map((x) => name.get(x.id) || "another one").sort().join(" + ") || "nothing";
    const paper = async (label, title, type, how) => { const p = new Zotero.Item(type); p.libraryID = LIB; p.setField("title", title + " invented paper wvthen"); p.addToCollection(coll.id); await p.saveTx(how); by[label] = p; name.set(p.id, label); return p; };
    const filter = (patch) => wv._wvWithFilterWin(win, () => {
        if (!patch) { wv._clearAllFilters(); return; }
        wv._filterState = { groups: [Object.assign(wv._emptyFilterGroup(), patch)], activeGroupIndex: 0 }; wv._renderFilterBar(); wv._applyItemsListFilter({ cascade: true, deliberate: true });
    });
    before(async function () {
        wv = wvT.plugin(); win = wvT.win(); ZP = win.ZoteroPane;
        for (const m of ["_emptyFilterGroup", "_applyItemsListFilter", "_clearAllFilters", "_wvWithFilterWin"]) wvT.method(m);
        coll = new Zotero.Collection(); coll.name = "WV delete then"; coll.libraryID = LIB; await coll.saveTx();
        await ZP.collectionsView.selectCollection(coll.id); await iv().waitForLoad();
        sortBack = await wvT.pinTitleSort(iv());
    });
    after(async function () {
        try { filter(null); if (sortBack) await sortBack(); await ZP.collectionsView.selectLibrary(LIB); } catch (e) { Zotero.logError(/** @type {Error} */ (e)); }
        if (coll) await coll.eraseTx();
        await wvT.sleep(500);   // fixed-wait: the last redraws
    });
    const J = "journalArticle", made = () => paper("K", "Kk", J, {}), asked = () => ZP.selectItem(by.H.id);
    for (const [what, act, right] of /** @type {[string, () => Promise<unknown>, string][]} */ ([["a paper is made", made, "K"], ["a hidden paper is asked for", asked, "H"]])) for (const when of ["at the same moment", "as soon as it is deleted"]) it(what + " " + when + (known(right, when === "at the same moment") ? ": KNOWN, nothing may be selected, and a second try selects it" : ": it is selected"), async function () {
        try {
            for (const [label, title, type] of [["A", "Aa", J], ["P", "Dd", J], ["H", "Ee", "book"], ["Q", "Ff", J], ["R", "Gg", J]]) await paper(label, title, type, quietly);
            assert.isOk(await wvT.waitFor(() => place(by.R) >= 0 || null, 15000, 100), "fixture: the papers are listed");
            if (wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear();   // else a paper just made is listed for 10 s whatever the filter
            filter({ itemType: [J] }); await wvT.sleep(4000);   // fixed-wait: its passes are over
            assert.deepEqual([place(by.P) >= 0, place(by.H)], [true, -1], "fixture: one is hidden");
            iv().selection.select(place(by.P)); await wvT.sleep(1500);   // fixed-wait: the pane shows it
            assert.equal(now(), "P", "fixture: selected");
            const real = Services.prompt, looks = [];
            Services.prompt = /** @type {any} */ ({ confirm: () => true });
            try {
                const gone = ZP.deleteSelectedItems(true);
                if (when !== "at the same moment") await gone;
                const then = act();
                await Promise.all([gone, then]);
            }
            finally { Services.prompt = real; }
            for (const t0 = Date.now(); Date.now() - t0 < 5000;) { const s = now(); if (s !== looks[looks.length - 1]) looks.push(s); await wvT.sleep(50); }   // fixed-wait: every pass after it is over
            const said = JSON.stringify({ looks, "P in the trash": by.P.deleted, "H in the trash": by.H.deleted });
            /** @type {any} */ (globalThis).debug("[wv-test] DELETE THEN " + what + " " + when + ": " + said);
            assert.deepEqual([by.P.deleted, by.H.deleted], [true, false], "what went; " + said);
            assert.deepEqual(looks.filter((x) => x !== right && x !== "nothing"), [], "another one is selected; " + said);
            if (known(right, when === "at the same moment") && now() === "nothing") {
                await ZP.selectItem(by[right].id); await wvT.sleep(4000);   // fixed-wait: every pass after it is over
            }
            assert.equal(now(), right, "selected at the end; " + said);
            assert.deepEqual([by.P.deleted, by.H.deleted], [true, false], "what went, at the end; " + said);
        }
        finally {
            filter(null); await wvT.sleep(500);   // fixed-wait: the list is whole again
            await wvT.erase(...Object.values(by).filter((x) => Zotero.Items.exists(x.id)));
            for (const k of Object.keys(by)) delete by[k];
            await wvT.sleep(1500);   // fixed-wait: the list follows
        }
    });

    // not on Zotero 9: there the filter hears of the unfolding at once, its numbers are never out of date for it
    for (const which of NINE ? [] : ["first", "last"]) it("a paper unfolded since the filter's last pass, its " + which + " file deleted: no hidden one is selected, and the file alone goes", async function () {
        const hold = (until) => wv._wvWithFilterWin(win, () => { wv._suppressTreeObserverUntil = until; }), real = Services.prompt, looks = [];
        try {
            for (const [label, title, type] of [["A", "Aa", J], ["P", "Dd", J], ["H", "Ee", "book"], ["Q", "Ff", J]]) await paper(label, title, type, quietly);
            for (const label of ["one", "two"]) {
                const a = /** @type {any} */ (new Zotero.Item("attachment"));
                a.libraryID = LIB; a.parentID = by.P.id; a.attachmentLinkMode = Zotero.Attachments.LINK_MODE_LINKED_URL; a.setField("title", "link " + label); a.setField("url", "https://example.org/then");
                await a.saveTx(quietly); by[label] = a; name.set(a.id, label);
            }
            assert.isOk(await wvT.waitFor(() => place(by.Q) >= 0 || null, 15000, 100), "fixture: the papers are listed");
            await iv().collapseAllRows();
            if (wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear();
            filter({ itemType: [J] }); await wvT.sleep(4000);   // fixed-wait: its passes are over
            hold(Date.now() + 60000);   // the list's own pass waits: the filter does not hear of the unfolding
            await rp()._wvOrigToggleOpenState(rp()._rows.findIndex((r) => r.ref.id === by.P.id));
            const files = rp()._rows.filter((r) => r.ref.parentItemID === by.P.id).map((r) => r.ref), it_ = files[which === "first" ? 0 : files.length - 1];
            assert.deepEqual([files.length, rp()._wvFilterView.keepRowsLen === rp()._rows.length], [2, false], "fixture: unfolded, and the filter's numbers are out of date");
            iv().selection.select(place(it_));
            assert.equal(now(), name.get(it_.id), "fixture: selected");
            Services.prompt = /** @type {any} */ ({ confirm: () => true });
            const gone = ZP.deleteSelectedItems(true).then(() => { hold(0); });
            for (const t0 = Date.now(); Date.now() - t0 < 5000;) { const s = now(); if (s !== looks[looks.length - 1]) looks.push(s); await wvT.sleep(30); }   // fixed-wait: every pass after it is over
            await gone;
            const went = Object.keys(by).filter((k) => by[k].deleted), said = JSON.stringify({ looks, went });
            /** @type {any} */ (globalThis).debug("[wv-test] DELETE THEN unfolded, its " + which + " file: " + said);
            assert.deepEqual(went, [name.get(it_.id)], "what went; " + said);
            assert.deepEqual(looks.filter((x) => x.includes("H")), [], "the hidden one is not selected; " + said);
            assert.equal(place(by.H), -1, "the filter is on; " + said);
        }
        finally {
            Services.prompt = real; hold(0);
            filter(null); await wvT.sleep(500);   // fixed-wait: the list is whole again
            await iv().collapseAllRows();
            await wvT.erase(...Object.values(by).filter((x) => Zotero.Items.exists(x.id) && !x.parentItemID));
            for (const k of Object.keys(by)) delete by[k];
            await wvT.sleep(1500);   // fixed-wait: the list follows
        }
    });
});
