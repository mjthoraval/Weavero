/* global describe, it, before, after, assert, Zotero, wvT */

// A collection's items taken from memory are the ones Zotero's search gives (src/lib/row-items.ts, through the wrap of
// the row's getItems, filter.ts _patchOneCtrGetItems). The answer goes into Zotero's own cache of that search, so a wrong
// one would be a wrong list: every kind of item and child is here, in the trash and out of it.
// MJT 2026-12-29 09:39 (a bookmark's click made faster).

describe("Weavero — a collection's items from memory are those of Zotero's search", function () {
    this.timeout(120000);
    const LIB = () => Zotero.Libraries.userLibraryID, REC = "recursiveCollections";
    let wv, win, recHad;
    const colls = {}, made = [];

    const save = async (type, set) => {
        const it = /** @type {any} */ (new Zotero.Item(type));
        it.libraryID = LIB();
        set(it);
        await it.saveTx({ skipSelect: true });
        made.push(it);
        return it;
    };
    const paper = (title, ...cs) => save("journalArticle", (it) => { it.setField("title", title); it.setCollections(cs.map((c) => c.id)); });
    const note = (text, parent, ...cs) => save("note", (it) => { it.setNote("<p>" + text + "</p>"); if (parent) it.parentID = parent.id; else it.setCollections(cs.map((c) => c.id)); });
    const link = (parent, ...cs) => save("attachment", (it) => {
        it.attachmentLinkMode = Zotero.Attachments.LINK_MODE_LINKED_URL;
        it.setField("title", "Link"); it.setField("url", "https://wv-row-items.invalid/");
        if (parent) it.parentID = parent.id; else it.setCollections(cs.map((c) => c.id));
    });
    const mark = (att) => save("annotation", (it) => {
        it.parentID = att.id; it.annotationType = "highlight"; it.annotationText = "wet"; it.annotationColor = "#ffd400"; it.annotationPageLabel = "1";
        it.annotationSortIndex = "00000|000001|00000"; it.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[10, 10, 60, 20]] });
    });
    const pdf = async (opts) => { const a = await wvT.createTestPDFItem("wv-row-items", opts); made.push(a); return a; };
    const trash = async (it) => { it.deleted = true; await it.saveTx(); };
    const picture = async (n) => {
        const c = new win.OffscreenCanvas(2, 2); c.getContext("2d").fillRect(0, 0, 2, 2);
        const a = await Zotero.Attachments.importEmbeddedImage({ blob: await c.convertToBlob({ type: "image/png" }), parentItemID: n.id });
        made.push(a);
        return a;
    };
    /** What the row gives with Weavero's wrap, whether it searched (Zotero keeps the search it made on the row; the main
     *  list has its own searches meanwhile, one at each change of the setting below), and what the search says. */
    const both = async (c, change) => {
        const CTR = /** @type {any} */ (Zotero).CollectionTreeRow;
        const row = new CTR(null, "collection", c), bare = new CTR(null, "collection", c);
        if (change) { change(row); change(bare); }
        wv._patchOneCtrGetItems(row, win);
        const mine = (await row.getItems()).map((x) => x.id), searched = !!row._cachedSearch;
        const zotero = (await bare.getItems()).map((x) => x.id);
        assert.isTrue(!!bare._cachedSearch, "fixture: Zotero's row searches");
        return { searched, mine, zotero, cached: row._cachedResults, zoteroCached: bare._cachedResults };
    };
    const same = async (what, change) => {
        for (const k of Object.keys(colls)) {
            if (!Zotero.Collections.exists(colls[k].id) || colls[k].deleted) continue;
            const r = await both(colls[k], change);
            assert.isFalse(r.searched, what + ", " + k + ": no search");
            assert.deepEqual(r.mine, r.zotero, what + ", " + k + ": the same items, in the same order");
            assert.deepEqual(r.cached, r.zoteroCached, what + ", " + k + ": the same ids for what follows (the Tag Selector)");
        }
    };

    before(async function () {
        made.length = 0;   // a rerun alone runs this again: the first pass's are erased
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        wvT.method("_patchOneCtrGetItems");
        win = Zotero.getMainWindow();
        recHad = Zotero.Prefs.get(REC);
        for (const [k, parent] of [["mixed", null], ["empty", null], ["under", "mixed"], ["deep", "under"], ["gone", "mixed"], ["inGone", "gone"]]) {
            const c = /** @type {any} */ (new Zotero.Collection());
            c.name = "wv-row-items " + k; c.libraryID = LIB(); if (parent) c.parentID = colls[parent].id;
            await c.saveTx({ skipSelect: true });
            colls[k] = c;
        }
        const M = colls.mixed;
        const full = await paper("Drops on wet sand", M, colls.deep);
        const file = await pdf({ parentItemID: full.id });
        await mark(file); await trash(await mark(file));
        await link(full); await trash(await link(full));
        const lost = await pdf({ parentItemID: full.id });
        await mark(lost); await trash(lost);
        const n = await note("pebble", full); await picture(n);
        await trash(await note("pebble gone", full));
        const out = await paper("In the trash", M);
        await note("under a paper in the trash", out); await mark(await pdf({ parentItemID: out.id }));
        await trash(out);
        await picture(await note("by itself", null, M)); await trash(await note("by itself, gone", null, M));
        await link(null, M);
        await mark(await pdf({ collections: [M.id] }));
        await paper("Under", colls.under); await paper("Deep", colls.deep); await paper("In a collection of the trash", colls.gone, colls.inGone);
        colls.gone.deleted = true;
        await colls.gone.saveTx();
    });
    after(async function () {
        Zotero.Prefs.set(REC, recHad);
        await wvT.erase(...made.reverse());
        for (const k of ["inGone", "gone", "deep", "under", "empty", "mixed"]) { try { if (colls[k]) await colls[k].eraseTx(); } catch (e) {} }
    });

    it("every kind of item and child, in the trash and out of it", async () => {
        Zotero.Prefs.set(REC, false);
        await same("alone");
        assert.isAtLeast((await both(colls.mixed)).mine.length, 10, "fixture: the collection holds something");
        assert.equal((await both(colls.empty)).mine.length, 0, "fixture: and the empty one nothing");
    });
    it("with the items of its subcollections", async () => {
        Zotero.Prefs.set(REC, true);
        try {
            await same("recursive");
            assert.isAbove((await both(colls.under)).mine.length, 1, "fixture: more than its own");
        } finally { Zotero.Prefs.set(REC, false); }
    });
    it("after a change: an item taken out, one put in the trash and back", async () => {
        const it = made.find((x) => x.isRegularItem() && x.getDisplayTitle() === "Under");
        await trash(it); await same("in the trash");
        it.deleted = false; await it.saveTx(); await same("back");
        it.addToCollection(colls.mixed.id); await it.saveTx(); await same("in one more");
        it.removeFromCollection(colls.mixed.id); await it.saveTx(); await same("taken out");
    });
    it("a quick search or a tag on the row: Zotero's search answers", async () => {
        for (const change of [(r) => r.setSearch("pebble", "everything"), (r) => r.setTags(["no such tag"])]) {
            const r = await both(colls.mixed, change);
            assert.isTrue(r.searched, "searched");
            assert.deepEqual(r.mine, r.zotero, "the search's answer");
        }
    });

});
