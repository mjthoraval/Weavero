/* global describe, it, before, after, beforeEach, assert, Zotero, wvT */

// The sidebar closed and opened again on the Outline tab: Weavero's outline is there, not Zotero's (G-20261228-24).
// Zotero makes a new sidebar at each opening; Weavero took the Outline tab over once per document, so only the first
// sidebar had it. Within one sidebar it still takes over once: whoever went to another tab is not pulled back.
describe("Weavero — the outline after the sidebar was closed and opened again (G-20261228-24)", function () {
    this.timeout(120000);
    const OUTLINE_ON = "wv-outline-tab-on", BM_ON = "wv-bm-tab-on";
    let wv, pdf = null, reader = null, ir = null, idoc = null;

    const side = () => idoc.getElementById("sidebarContainer");
    const has = (c) => { const s = side(); return !!s && s.classList.contains(c); };
    // Zotero's outline of a PDF that has none is 8 px high, its padding; hidden, it has no box.
    const shown = (sel) => { const e = side() && side().querySelector(sel); return !!e && e.getBoundingClientRect().height > 0; };
    const OURS = ".wv-outline-reader-view", NATIVE = "#sidebarContent > .viewWrapper > .outline-view";
    const state = () => ({ outline: has(OUTLINE_ON), bookmarks: has(BM_ON), ours: shown(OURS), native: shown(NATIVE) });
    /** Weavero's own pass over the reader, as every change of its sidebar starts it. */
    const passes = async () => { for (let i = 0; i < 3; i++) { wv._wvProcessReaderPanels(idoc); await wvT.sleep(100); } };   // fixed-wait: what a pass starts.
    async function reopen() {
        const old = side();
        ir.toggleSidebar(false);
        assert.isOk(await wvT.waitFor(() => (!side() ? true : null), 5000, 50), "fixture: the sidebar is closed");
        ir.toggleSidebar(true);
        assert.isOk(await wvT.waitFor(() => (side() && side() !== old ? true : null), 5000, 50), "fixture: a new sidebar");
    }

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvProcessReaderPanels", "_wvReaderActivateOutlineTakeover", "_wvReaderSetBmActive"]) wvT.method(m);
        pdf = await wvT.createTestPDFItem("wv-side-reopen");
        reader = await wvT.openReaderTab(pdf.id);
        ir = await wvT.waitFor(() => (reader._internalReader && reader._iframeWindow ? reader._internalReader : null), 20000, 100);
        assert.isOk(ir, "fixture: the reader");
        idoc = reader._iframeWindow.document;
    });
    beforeEach(async function () {
        ir.toggleSidebar(true);
        assert.isOk(await wvT.waitFor(() => (side() && side().querySelector(OURS) ? true : null), 10000, 50), "fixture: the sidebar with Weavero's outline in it");
        wv._wvReaderSetBmActive(reader, idoc, false);
        ir.setSidebarView("outline");
        // Drawn a moment later: until then Zotero's outline, under Weavero's, is still put away for the case before's view.
        assert.isOk(await wvT.waitFor(() => (side().querySelector("#sidebarContent > .viewWrapper:not(.hidden) > .outline-view") ? true : null), 5000, 50), "fixture: Zotero is on its outline");
        wv._wvReaderActivateOutlineTakeover(reader, idoc, true);
        assert.isOk(await wvT.waitFor(() => (shown(OURS) && !shown(NATIVE) ? true : null), 5000, 50), "fixture: Weavero's outline is shown: " + JSON.stringify(state()));
    });
    after(async function () {
        try { wv._wvReaderSetBmActive(reader, idoc, false); } catch (e) {}
        try { if (reader) await wvT.closeReaderTab(reader); } catch (e) {}
        await wvT.erase(pdf);
    });

    it("closed and opened again on the outline, twice: Weavero's each time", async function () {
        for (const n of ["first", "second"]) {
            await reopen();
            await wvT.waitFor(() => (shown(OURS) ? true : null), 5000, 50);
            assert.deepEqual(state(), { outline: true, bookmarks: false, ours: true, native: false }, n + " time");
        }
    });

    it("on Zotero's own outline in the same sidebar: not pulled back", async function () {
        wv._wvReaderActivateOutlineTakeover(reader, idoc, false);
        await passes();
        assert.isFalse(has(OUTLINE_ON));
        assert.isTrue(shown(NATIVE), JSON.stringify(state()));
    });

    it("on the bookmarks: they are there again, not the outline", async function () {
        wv._wvReaderSetBmActive(reader, idoc, true);
        assert.isTrue(has(BM_ON), "fixture: the Bookmarks tab");
        await reopen();
        await wvT.waitFor(() => (has(BM_ON) ? true : null), 5000, 50);
        await passes();
        assert.deepEqual([has(BM_ON), has(OUTLINE_ON), shown(OURS)], [true, false, false]);
    });

    it("on the annotations: the outline stays away", async function () {
        wv._wvReaderActivateOutlineTakeover(reader, idoc, false);
        ir.setSidebarView("annotations");
        await reopen();
        assert.isOk(await wvT.waitFor(() => (side().querySelector(OURS) ? true : null), 5000, 50), "fixture: Weavero was there");
        await passes();
        assert.deepEqual([has(BM_ON), has(OUTLINE_ON), shown(OURS)], [false, false, false]);
    });

    it("a plugin just started takes the shown outline over again", async function () {
        wv._wvReaderActivateOutlineTakeover(reader, idoc, false);
        assert.isTrue(shown(NATIVE), "fixture: Zotero's outline is shown");
        delete wv._wvOutlineAutoTakeSeen;   // what a new plugin object has not got
        await passes();
        assert.deepEqual(state(), { outline: true, bookmarks: false, ours: true, native: false });
    });
});
