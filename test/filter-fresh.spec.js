/* global describe, it, before, beforeEach, after, assert, Zotero, wvT */

// What was just added is shown for 10 s whatever the filter says, and then leaves by itself (src/modules/filter-fresh.ts).
// Until 2026-12-27 nothing applied the filter again when that time was over: papers added just before a filter stayed in
// the list, the same filter chosen again changed nothing, and only another filter took them away.
describe("Weavero — what was just added leaves the filtered list when its 10 seconds are over", function () {
    this.timeout(240000);
    const GREEN = "#5fb236", YELLOW = "#ffd400";
    let wv, win, ZP, coll, n = 0;
    const made = [];
    const iv = () => ZP.itemsView;
    // Read as the list is painted: the row provider's own count and rows are the filtered ones.
    const listed = () => { const rp = iv().rowProvider, o = []; for (let i = 0; i < rp.getRowCount(); i++) o.push(rp.getRow(i).ref.id); return o; };
    const shown = (it) => listed().includes(it.id);
    const selected = () => ZP.getSelectedItems().map((x) => x.id);
    const select = (it) => iv().selection.select(listed().indexOf(it.id));
    const filter = (color, more) => wv._wvWithFilterWin(win, () => {
        wv._filterState = { groups: [Object.assign(wv._emptyFilterGroup(), color ? { annotationColor: [color] } : {}, more || {})], activeGroupIndex: 0 };
        wv._renderFilterBar(); wv._applyItemsListFilter({ cascade: true });
    });
    const paper = async (title, type) => {
        const it = new Zotero.Item(type || "journalArticle");
        it.libraryID = coll.libraryID; it.setField("title", title); it.addToCollection(coll.id);
        await it.saveTx({ skipSelect: true }); made.push(it);
        return it;
    };
    const highlight = async (pdf, color) => {
        const a = new Zotero.Item("annotation");
        a.libraryID = pdf.libraryID; a.parentID = pdf.id; a.annotationType = "highlight"; a.annotationText = "h" + (++n); a.annotationColor = color;
        a.annotationSortIndex = "00000|" + String(n).padStart(6, "0") + "|00100"; a.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[200, 400, 400, 410]] });
        await a.saveTx();
        return a;
    };
    const gone = (it, ms) => wvT.waitFor(() => !shown(it) || null, ms, 100);
    let match, matchPdf, other, otherPdf;

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        win = wvT.win(); ZP = win.ZoteroPane;
        coll = new Zotero.Collection(); coll.name = "WV just added"; coll.libraryID = Zotero.Libraries.userLibraryID;
        await coll.saveTx();
        match = await paper("wv fresh match", "book"); matchPdf = await wvT.createTestPDFItem("wv-fresh-1", { parentItemID: match.id });
        other = await paper("wv fresh other"); otherPdf = await wvT.createTestPDFItem("wv-fresh-2", { parentItemID: other.id });
        await highlight(matchPdf, GREEN);
        await ZP.collectionsView.selectCollection(coll.id);
        await iv().waitForLoad();
        assert.isOk(await wvT.waitFor(() => (shown(match) && shown(other)) || null, 15000, 100), "fixture: both papers in the list");
    });
    beforeEach(async function () {
        filter(null);
        iv().selection.clearSelection();
        if (wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear();
        await wvT.sleep(800);   // fixed-wait: the re-applies of the case before are over
    });
    after(async function () {
        try { wv._clearAllFilters(); } catch (e) { /* ignored: nothing set */ }
        await ZP.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
        for (const it of made) await wvT.erase(it);
        if (coll) await coll.eraseTx();
    });

    it("added just before the filter: there at first, gone after its time", async function () {
        const a = await paper("wv fresh a"), t0 = Date.now();
        filter(GREEN);
        await wvT.sleep(1500);   // fixed-wait: the filter's own re-applies are over
        assert.isTrue(shown(a), "shown while it is new");
        assert.isOk(await gone(a, 13000), "gone by itself");
        assert.isAtLeast(Date.now() - t0, 9000, "not before its time");
        assert.isTrue(shown(match), "the paper that matches is still there");
    });

    it("added with the filter on: there at first, gone after its time", async function () {
        filter(GREEN);
        await wvT.sleep(1500);   // fixed-wait: the filter's own re-applies are over
        const b = await paper("wv fresh b");
        assert.isOk(await wvT.waitFor(() => shown(b) || null, 5000, 100), "shown while it is new");
        assert.isOk(await gone(b, 14000), "gone by itself");
    });

    it("selected: it stays, still selected, and leaves once another paper is selected", async function () {
        const c = await paper("wv fresh c");
        filter(GREEN);
        await wvT.sleep(1500);   // fixed-wait: the filter's own re-applies are over
        select(c);
        await wvT.sleep(11500);   // fixed-wait: its time is over, and the look that follows it
        assert.isTrue(shown(c), "it stays while selected");
        assert.deepEqual(selected(), [c.id], "and is still the one selected");
        select(match);
        assert.isOk(await gone(c, 4000), "gone once another is selected");
        assert.deepEqual(selected(), [match.id], "the other one is still selected");
    });

    // Zotero selects what it adds, and a paper the filter hides takes the filter off when it is selected (a link's
    // courtesy, filter-select-item.spec.js): until 1.4 most ways of adding switched the filter off.
    const ADD = {
        "saved by code": async () => { const it = new Zotero.Item("journalArticle"); it.libraryID = coll.libraryID; it.setField("title", "wv zz code"); it.addToCollection(coll.id); await it.saveTx(); },
        "New Item": async () => { await ZP.newItem(Zotero.ItemTypes.getID("journalArticle"), {}, null, true); },
        "the connector": async () => {
            const E = /** @type {any} */ (Zotero.Server.Endpoints["/connector/saveItems"]), id = "wv" + Date.now();
            const res = await new E().init({ headers: { "x-zotero-connector-api-version": "3" }, data: { sessionID: id, uri: "http://example.com/wv", items: [
                { id, itemType: "journalArticle", title: "wv zz connector", creators: [], tags: [], notes: [], seeAlso: [], attachments: [] }] } });
            assert.strictEqual(res[0], 201, "fixture: saved");
        },
        "an import": async () => {
            const U = Zotero.Utilities.Internal, get = U.getClipboard;
            U.getClipboard = () => "TY  - JOUR\nTI  - wv zz import\nER  - \n";
            try { await win.Zotero_File_Interface.importFromClipboard(); } finally { U.getClipboard = get; }
        },
        // As Add by Identifier saves what it found, without the network.
        "Zotero's item saver": async () => {
            const S = /** @type {any} */ (Zotero.Translate).ItemSaver;
            await new S({ libraryID: coll.libraryID, collections: [coll.id], attachmentMode: S.ATTACHMENT_MODE_IGNORE })
                .saveItems([{ itemType: "journalArticle", title: "wv zz saver", creators: [], tags: [], notes: [], attachments: [], seeAlso: [] }]);
        },
    };
    const hidden = () => made.filter((x) => x !== match && x.id !== made[made.length - 1].id && shown(x)).map((x) => x.id);
    for (const open of [true, false]) for (const way of Object.keys(ADD)) it(way + (open ? ", a match's rows open" : ", no row open") + ": the filter stays on", async function () {
        filter(open ? GREEN : null, open ? {} : { itemType: ["book"] });
        await wvT.sleep(1500);   // fixed-wait: the filter's own re-applies are over
        assert.strictEqual(listed().length, open ? 3 : 1, "fixture: the match alone" + (open ? ", its PDF and highlight open" : ""));
        const old = new Set(coll.getChildItems(true));
        await ADD[way]();
        for (const it of coll.getChildItems()) if (!old.has(it.id)) made.push(it);
        assert.strictEqual(coll.getChildItems(true).length, old.size + 1, "fixture: one paper more");
        await wvT.sleep(1500);   // fixed-wait: the add's own re-applies are over
        const p = made[made.length - 1];
        assert.isTrue(wv._isFilterActive(wv._filterState), "the filter is still on");
        assert.isTrue(shown(p), "the new paper is shown");
        assert.isTrue(shown(match), "the match too");
        assert.deepEqual(hidden(), [], "and no other one");
        if (way !== "an import") assert.deepEqual(selected(), [p.id], "Zotero selected it, and it is the one selected");
    });

    it("a link to a hidden paper still takes the filter off, one added a moment ago too", async function () {
        const p = await paper("wv zz of today");
        filter(GREEN);
        await wvT.sleep(1500);   // fixed-wait: the filter's own re-applies are over
        wv._wvRecentlyAddedItemIDs.set(p.id, Date.now() - 10500);   // its 10 s are over
        assert.isOk(await gone(p, 14000), "fixture: hidden");
        await ZP.selectItem(p.id);
        assert.isOk(await wvT.waitFor(() => (!wv._isFilterActive(wv._filterState) && shown(p)) || null, 5000, 100), "the filter is off and the paper in the list");
        assert.deepEqual(selected(), [p.id], "and selected");
    });

    it("while a field of the item pane is edited nothing leaves", async function () {
        const d = await paper("wv fresh d");
        filter(null, { itemType: ["book"] });
        await wvT.sleep(1500);   // fixed-wait: the filter's own re-applies are over
        select(match);
        const field = await wvT.waitFor(() => Array.from(win.document.querySelectorAll("item-pane input, item-pane textarea, #zotero-item-pane input, #zotero-item-pane textarea"))
            .find((f) => f.value === "wv fresh match" && f.getBoundingClientRect().height > 0) || null, 10000, 100);
        assert.isOk(field, "fixture: the title's field");
        // Not `:focus-within`: it matches nothing while the test window is not the active one (a run without a screen).
        const edited = () => field.isConnected && win.document.activeElement === field;
        field.focus();
        assert.isTrue(edited(), "fixture: the field has the focus");
        const t0 = Date.now(); let lost = "";
        while (Date.now() - t0 < 11500) {   // its time is over, and the looks that follow it
            await wvT.sleep(250);   // fixed-wait: one look at the field
            if (!lost && !edited()) lost = (Date.now() - t0) + " ms, in the page " + field.isConnected + ", selected " + selected() + ", focus on " + (win.document.activeElement && win.document.activeElement.outerHTML.slice(0, 120));
        }
        assert.strictEqual(lost, "", "the field is still the one edited");
        assert.isTrue(shown(d), "still there while the title is edited");
        field.blur();
        assert.isOk(await gone(d, 4000), "gone once the field is left");
    });

    it("a new highlight that does not match, in an open PDF row: gone after its time, with its paper", async function () {
        const open = (it) => { const i = listed().indexOf(it.id); if (!iv().isContainerOpen(i)) return iv().toggleOpenState(i); };
        // Zotero itself closes an open PDF row when a highlight is added to it: the highlight first, then the rows.
        const y = await highlight(otherPdf, YELLOW);
        await open(other);
        assert.isOk(await wvT.waitFor(() => shown(otherPdf) || null, 5000, 100), "fixture: the paper's row open");
        await open(otherPdf);
        assert.isOk(await wvT.waitFor(() => shown(y) || null, 5000, 100), "fixture: the new highlight's row is there");
        filter(GREEN);
        await wvT.sleep(1500);   // fixed-wait: the filter's own re-applies are over
        assert.isTrue(shown(y) && shown(other), "both shown while the highlight is new");
        assert.isOk(await wvT.waitFor(() => (!shown(y) && !shown(other)) || null, 14000, 100), "the highlight and its paper are gone by themselves");
        assert.isTrue(shown(match), "the paper that matches is still there");
    });
});
