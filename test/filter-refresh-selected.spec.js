/* global describe, it, before, after, assert, Zotero, IOUtils, PathUtils, wvT, Services */

// A filter on, one paper selected, and Zotero puts the selection back by itself: it refreshes that paper (a note of it erased, its file indexed or renamed), other
// papers changed (a sync), or a paper is opened or closed. Zotero 9 puts it back by the numbers of the whole list, which name another paper among the rows shown;
// that one stayed selected, for Move to Trash to take (2027-01-01).
describe("Weavero — a filter on: the paper selected stays selected when Zotero refreshes it, changes others, or opens and closes papers", function () {
    this.timeout(120000);
    const LIB = Zotero.Libraries.userLibraryID, TITLES = ["Aa", "Bb", "Cc", "Dd", "Ee", "Ff", "Gg", "Hh"], ABSTRACT = { hasAbstract: true }, FILES = { attachmentFileType: ["attachmentFile"] };
    /** @type {Record<string, any>} */
    const by = {};
    /** @type {Map<number, string>} */
    const name = new Map();
    /** @type {any[]} */
    const more = [];
    let wv, win, ZP, coll, sortBack = null, path = "", on = "";
    const iv = () => ZP.itemsView, rp = () => iv().rowProvider || iv(), count = () => (rp().getRowCount ? rp().getRowCount() : rp().rowCount);
    const place = (x) => { for (let i = 0, n = count(); i < n; i++) if (rp().getRow(i).ref.id === x.id) return i; return -1; };
    const filter = (patch) => wv._wvWithFilterWin(win, () => {
        if (!patch) { wv._clearAllFilters(); return; }
        wv._filterState = { groups: [Object.assign(wv._emptyFilterGroup(), patch)], activeGroupIndex: 0 }; wv._renderFilterBar(); wv._applyItemsListFilter({ cascade: true, deliberate: true });
    });
    const now = () => ZP.getSelectedItems().map((x) => name.get(x.id) || "another one").sort().join(" + ") || "nothing";
    const paper = async (title, abstractNote) => {
        const p = new Zotero.Item("journalArticle"); p.libraryID = LIB; p.setField("title", title + " invented paper wvrefresh"); if (abstractNote) p.setField("abstractNote", abstractNote);
        p.addToCollection(coll.id); await p.saveTx({ skipSelect: true }); name.set(p.id, title); return p;
    };
    /** The filter wanted, its passes over; and Zotero's row numbers made again for the WHOLE list, as they are before any change is made under a filter. */
    const ready = async (patch) => {
        if (on !== JSON.stringify(patch)) { filter(patch); on = JSON.stringify(patch); await wvT.sleep(4000); }   // fixed-wait: its passes are over
        const r = rp(), v = r._wvFilterView, make = ["_refreshRowMap", "refreshRowMap"].find((m) => typeof r[m] === "function");
        if (make) { r._wvFilterView = null; try { r[make](); } finally { r._wvFilterView = v; } }
    };
    before(async function () {
        wv = wvT.plugin(); win = wvT.win(); ZP = win.ZoteroPane;
        for (const m of ["_emptyFilterGroup", "_applyItemsListFilter", "_clearAllFilters", "_wvWithFilterWin"]) wvT.method(m);
        coll = new Zotero.Collection(); coll.name = "WV refresh selected"; coll.libraryID = LIB; await coll.saveTx();
        for (const t of TITLES) by[t] = await paper(t, t < "C" ? "" : "invented");   // the filter hides the first two
        const note = new Zotero.Item("note"); note.libraryID = LIB; note.parentID = by.Cc.id; note.setNote("<p>invented</p>"); await note.saveTx({ skipSelect: true }); by.note = note; name.set(note.id, "note of Cc");
        path = PathUtils.join(PathUtils.tempDir, "wvrefresh-one.bin"); await IOUtils.writeUTF8(path, "invented words of no paper");
        by.file = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: by.Cc.id, contentType: "application/octet-stream" }); name.set(by.file.id, "file of Cc");
        await ZP.collectionsView.selectCollection(coll.id); await iv().waitForLoad();
        sortBack = await wvT.pinTitleSort(iv());
        assert.isOk(await wvT.waitFor(() => place(by.Hh) >= 0 || null, 15000, 100), "fixture: the papers are listed");
        if (wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear();   // else a paper just made is listed for 10 s whatever the filter
        await ready(ABSTRACT);
        assert.deepEqual(["Aa", "Bb", "Cc", "Dd"].map((t) => place(by[t]) >= 0), [false, false, true, true], "fixture: the two first are hidden");
    });
    after(async function () {
        try { filter(null); await iv().collapseAllRows(); if (sortBack) await sortBack(); await ZP.collectionsView.selectLibrary(LIB); } catch (e) { Zotero.logError(/** @type {Error} */ (e)); }
        await wvT.erase(...TITLES.map((t) => by[t]).filter((x) => x && Zotero.Items.get(x.id)), ...more);
        if (coll) await coll.eraseTx();
        if (path) await IOUtils.remove(path, { ignoreAbsent: true });
        await wvT.sleep(3500);   // fixed-wait: every pass after the erased ones is over
    });
    const change = (...titles) => Zotero.DB.executeTransaction(async () => { for (const t of titles) { by[t].setField("extra", "changed " + Date.now()); await by[t].save({ skipDateModifiedUpdate: true }); } });
    const rename = (t, title) => { by[t].setField("title", title + " invented paper wvrefresh"); return by[t].saveTx({ skipSelect: true }); };
    const relate = async (a, b) => { by[a].addRelatedItem(by[b]); by[b].addRelatedItem(by[a]); await Zotero.DB.executeTransaction(async () => { await by[a].save({ skipDateModifiedUpdate: true }); await by[b].save({ skipDateModifiedUpdate: true }); }); };
    const arrow = (t) => rp().toggleOpenState(place(by[t]));
    /** As when another window is in front: Zotero then puts the selection back instead of selecting the paper again. */
    const behind = async (what) => { const own = Object.getOwnPropertyDescriptor(Zotero, "getActiveZoteroPane"); Zotero.getActiveZoteroPane = () => null; try { await what(); } finally { if (own) Object.defineProperty(Zotero, "getActiveZoteroPane", own); else delete Zotero.getActiveZoteroPane; } };
    /** [what, what is selected, what is done, the filter] */
    for (const [what, subject, act, patch] of /** @type {[string, string, () => any, any?][]} */ ([
        ["Zotero refreshes it", "Cc", () => Zotero.Notifier.trigger("refresh", "item", [by.Cc.id])],
        ["a paper further down, refreshed", "Ee", () => Zotero.Notifier.trigger("refresh", "item", [by.Ee.id])],
        ["a paper above it is opened by its arrow", "Ee", () => arrow("Cc")],
        ["that paper is closed by its arrow", "Ee", () => arrow("Cc")],
        ["it is opened by its own arrow", "Cc", () => arrow("Cc")],
        ["it is closed by its own arrow", "Cc", () => arrow("Cc")],
        ["every paper is opened, the key +", "Dd", () => rp().expandAllRows()],
        ["every paper is closed, the key -", "Dd", () => rp().collapseAllRows()],
        ["every paper is opened, the first one shown selected", "Cc", () => rp().expandAllRows()],
        ["every paper is closed, the first one shown selected", "Cc", () => rp().collapseAllRows()],
        ["a note of it is erased, as a sync does", "Cc", () => by.note.eraseTx()],
        ["a related paper is added to it", "Dd", () => relate("Dd", "Ff")],
        ["it is changed", "Cc", () => change("Cc")],
        ["it is changed, another window in front", "Cc", () => behind(() => change("Cc"))],
        ["two other papers are changed, as a sync does", "Cc", () => change("Ee", "Ff")],
        ["a hidden paper is changed", "Cc", () => change("Aa")],
        ["a hidden paper is added above it, as a sync does", "Cc", async () => { more.push(await paper("Ab", "")); }],
        ["a hidden paper above it is erased, as a sync does", "Dd", () => by.Bb.eraseTx()],
        ["a hidden paper above it gets a title that sorts last", "Dd", () => rename("Aa", "Zz")],
        ["and its first title again", "Dd", () => rename("Aa", "Aa")],
        ["its file, selected, is indexed", "file of Cc", () => Zotero.Fulltext.indexItems([by.file.id], { complete: true }), FILES],
        ["its file, selected, is refreshed", "file of Cc", () => Zotero.Notifier.trigger("refresh", "item", [by.file.id]), FILES],
        ["its file, selected, is renamed", "file of Cc", () => by.file.renameAttachmentFile("wvrefresh-two.bin"), FILES],
    ])) it(what, async function () {
        /** @type {Record<string, any>} */
        const said = {};
        const it_ = subject === "file of Cc" ? by.file : by[subject];
        await ready(patch || ABSTRACT);
        await iv().selectItems([it_.id]); await wvT.sleep(1500);   // fixed-wait: the pane shows it, and every pass is over
        said.before = { selected: now(), "its row": place(it_), "in the whole list": (rp()._rowMap || {})[it_.id], "filter on": !!rp()._wvFilterView };
        assert.deepEqual([said.before.selected, said.before["filter on"]], [subject, true], "fixture: it alone is selected, the filter on; " + JSON.stringify(said));
        const t0 = Date.now(), looks = /** @type {string[]} */ ([]); let last = subject, done = false;
        const look = () => { const s = now(); if (s !== last) { looks.push((Date.now() - t0) + " ms: " + s); last = s; } };
        const acted = Promise.resolve(act()).then(() => { look(); done = true; said["over after"] = (Date.now() - t0) + " ms"; });
        while (!done || Date.now() - t0 < 3500) { look(); if (Date.now() - t0 > 30000) break; await wvT.sleep(20); }
        await acted;
        said.looks = looks; said.after = { selected: now(), "its row": place(it_), "filter on": !!rp()._wvFilterView };
        /** @type {any} */ (globalThis).debug("[wv-test] REFRESH " + what + ": " + JSON.stringify(said));
        assert.deepEqual(looks.filter((x) => !x.endsWith(": " + subject) && !x.endsWith(": nothing")), [], "another one is selected; " + JSON.stringify(said));
        assert.equal(said.after.selected, subject, "it is still selected; " + JSON.stringify(said));
    });

    /** [what, what is selected, Zotero's question is accepted, Shift, those that leave the list] */
    for (const [what, subject, yes, shift, gone] of /** @type {[string, string, boolean, boolean, string[]][]} */ ([
        ["Move to Trash, the question refused: nothing goes, and the filter stays", "Dd", false, true, []],
        ["Remove from Collection takes the paper selected, and the filter stays", "Ff", true, false, ["Ff"]],
        ["Move to Trash takes the paper selected, and the filter stays", "Dd", true, true, ["Dd"]],
    ])) it(what, async function () {
        await ready(ABSTRACT);
        await iv().selectItems([by[subject].id]); await wvT.sleep(1500);   // fixed-wait: the pane shows it, and every pass is over
        assert.equal(now(), subject, "fixture: selected");
        const listed = () => TITLES.filter((t) => t !== "Bb" && place(by[t]) >= 0), before_ = listed(), real = Services.prompt, asked = [];
        assert.deepEqual(before_.includes("Aa"), false, "fixture: the first one is hidden");
        Services.prompt = /** @type {any} */ ({ confirm: () => { asked.push(now()); return yes; } });
        try { await ZP.deleteSelectedItems(shift); } finally { Services.prompt = real; }
        await wvT.sleep(4000);   // fixed-wait: what follows the command, and every pass
        const there = TITLES.filter((t) => t !== "Bb" && !by[t].deleted && by[t].getCollections().includes(coll.id)), said = JSON.stringify({ asked, before: before_, listed: listed(), there, selected: now(), "filter on": !!rp()._wvFilterView });
        /** @type {any} */ (globalThis).debug("[wv-test] REFRESH " + what + ": " + said);
        assert.deepEqual(asked, [subject], "fixture: Zotero asked, this paper selected; " + said);
        assert.deepEqual([["Aa", ...before_].filter((t) => !there.includes(t)), before_.filter((t) => !listed().includes(t))], [gone, gone], "what went, and what left the list; " + said);
        assert.deepEqual([listed().includes("Aa"), !!rp()._wvFilterView], [false, true], "the filter is on, the hidden one is hidden; " + said);
        assert.notInclude(now(), "Aa", "the hidden one is not selected; " + said);
    });
});
