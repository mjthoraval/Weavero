/* global describe, it, before, after, beforeEach, afterEach, assert, Zotero, IOUtils */

// The annotation order file (ann-order.json: each document's sort, manual order, filter and dates)
// changed before it was read (safe141, 2026-12-23). After an update the startup holds every store
// while it copies them, up to 20 s, and a reader tab is there meanwhile: an edit made then went into
// an empty document, which was written over every other document's entry. The gate here is the
// startup's own (lib/store.ts wvStoreSetGate), held by the spec.

describe("Weavero — an annotation order changed before its file is read keeps every document's", function () {
    this.timeout(20000);
    let wv, lib, path, savedDoc, origAtt, open, held, savedRO;
    const OTHER = { mode: "manual", dir: "asc", keys: ["K1", "K2"], list: { types: ["note"] }, dates: { added: true } };
    const MINE = { mode: "manual", dir: "asc", keys: ["A", "B"] };
    const rd = { itemID: -1 };

    before(async function () {
        wv = wvT.plugin();
        lib = wvT.lib();
        for (const m of ["_wvAnnOrderEnsureLoaded", "_wvAnnOrderWrite", "_wvAnnSetSort", "_wvAnnSetDateShown", "_wvAnnPanePersist", "_wvAnnPaneState", "_wvAnnPaneBackToDefault", "_wvAnnOrderRekey", "_wvAnnManualMove"]) wvT.method(m);
        path = wv._wvAnnOrderPath();
        wv._wvAnnOrderEnsureLoaded();
        assert.ok(await wvT.waitFor(() => !!wv._wvAnnOrderDoc, 8000, 20), "fixture: the file read once");
        await lib.wvStoreChain(path);
        savedDoc = JSON.parse(JSON.stringify(wv._wvAnnOrderDoc));
        savedRO = wv._wvAnnOrderReadOnly;
        origAtt = Object.prototype.hasOwnProperty.call(wv, "_wvReaderAtt") ? wv._wvReaderAtt : null;
        wv._wvReaderAtt = () => ({ libraryID: 1, itemKey: "WVEARLY1", att: null });
    });

    after(async function () {
        if (origAtt) wv._wvReaderAtt = origAtt;
        else delete wv._wvReaderAtt;
        wv._wvAnnOrderReadOnly = savedRO;
        wv._wvAnnOrderDoc = savedDoc;
        await lib.wvStoreWrite(path, savedDoc, { pretty: null });
    });

    // The start after an update: two documents in the file, nothing read yet, the stores held.
    beforeEach(async function () {
        await lib.wvStoreWrite(path, { version: 1, orders: { "1:WVEARLY1": MINE, "1:WVEARLY2": OTHER } }, { pretty: null });
        held = new Promise((r) => { open = r; });
        lib.wvStoreSetGate(held);
        wv._wvAnnOrderDoc = null;
        wv._wvAnnOrderLoading = false;
        wv._wvAnnPaneForget(rd);
        wv._wvAnnOrderEnsureLoaded();
    });

    afterEach(async function () {
        open();
        lib.wvStoreSetGate(null);
        await wvT.waitFor(() => !!wv._wvAnnOrderDoc, 8000, 20);
        await lib.wvStoreChain(path);
    });

    /** The stores released; the file once `ok` says it holds the edit. */
    const settled = async (ok) => {
        open();
        const b = wvT.budget(8000);
        let doc = null;
        for (;;) {
            await lib.wvStoreChain(path);
            try { doc = JSON.parse(await IOUtils.readUTF8(path)); } catch (e) {}
            if ((doc && ok(doc.orders["1:WVEARLY1"] || {})) || b.over()) break;
            await wvT.sleep(50);
        }
        assert.ok(ok(doc.orders["1:WVEARLY1"] || {}), "the edit is in the file: " + JSON.stringify(doc.orders["1:WVEARLY1"]));
        assert.deepEqual(doc.orders["1:WVEARLY2"], OTHER, "the other document's entry");
        return doc.orders["1:WVEARLY1"];
    };

    it("a sort", async function () {
        wv._wvAnnSetSort("dateAdded", "desc", rd);
        const mine = await settled((e) => e.mode === "dateAdded");
        assert.equal(mine.dir, "desc");
        assert.deepEqual(mine.keys, ["A", "B"], "its own manual order, kept for when it is chosen again");
    });

    it("a manual move", async function () {
        const p = wv._wvAnnOrderWrite(1, "WVEARLY1", { mode: "manual", dir: "asc", keys: ["B", "A"] });
        const mine = await settled((e) => e.keys && e.keys[0] === "B");
        assert.deepEqual(mine.keys, ["B", "A"]);
        await p;
    });

    it("a card dragged while the list still shows the page's order: the document's own manual order is not replaced by it", async function () {
        const cards = ["C", "B", "A"].map((k) => ({ getAttribute: () => k }));
        const idoc = { querySelectorAll: () => cards, querySelector: () => null, getElementById: () => null };
        const p = wv._wvAnnManualMove(rd, idoc, "A", "C", true);
        await wvT.sleep(50);   // fixed-wait: what the move does at once.
        open();
        await p;
        await lib.wvStoreChain(path);
        const doc = JSON.parse(await IOUtils.readUTF8(path));
        assert.deepEqual(doc.orders["1:WVEARLY1"].keys, ["A", "B"], "its stored order");
        assert.deepEqual(doc.orders["1:WVEARLY2"].keys, OTHER.keys, "the other document's");
    });

    it("the filter: the choice made meanwhile is the document's, its order kept", async function () {
        const st = wv._wvAnnPaneState(rd);
        st.types = ["highlight"];
        const p = wv._wvAnnPanePersist(rd);
        const mine = await settled((e) => !!e.list);
        await p;
        assert.deepEqual(mine.list.types, ["highlight"]);
        assert.deepEqual(mine.keys, ["A", "B"]);
        assert.deepEqual(wv._wvAnnPaneState(rd).types, ["highlight"], "and what the pane shows");
    });

    it("back to the default filter", async function () {
        const p = wv._wvAnnPaneBackToDefault(rd);
        await wvT.sleep(50);
        const mine = await settled((e) => e.mode === "manual");
        await p;
        assert.deepEqual(mine.keys, ["A", "B"]);
    });

    it("the dates shown, however long the start takes", async function () {
        const on = !wv._wvAnnDatesDefault().modified;
        const p = wv._wvAnnSetDateShown(rd, "modified", on);
        await wvT.sleep(3500); // fixed-wait: past the 3 s it once waited at most
        const mine = await settled((e) => !!e.dates);
        await p;
        assert.deepEqual(mine.dates, { modified: on });
        assert.deepEqual(mine.keys, ["A", "B"]);
    });

    it("a converted annotation keeps its place", async function () {
        wv._wvAnnOrderRekey({ libraryID: 1, key: "WVEARLY1" }, "A", "C");
        const mine = await settled((e) => e.keys && e.keys[0] === "C");
        assert.deepEqual(mine.keys, ["C", "B"]);
    });
});
