/* global describe, it, before, afterEach, assert, Zotero, Components, wvT */

// A click on the bookmark of an annotation the reader's filter hides shows that annotation alone for a moment. Review of 27
// Dec 2026: hidden by Zotero's own colour, tag or author filter it stayed hidden, and all the others went; in an EPUB or a
// snapshot the moment came six seconds late, as a PDF page was waited for.

describe("Weavero — the bookmark of an annotation hidden by the reader's filter", function () {
    this.timeout(90000);
    let wv, att, reader;
    const stubs = [];

    before(() => {
        wv = wvT.plugin();
        for (const m of ["_wvReaderFlashHiddenAnnotation", "_wvApplyReaderFilter", "_wvReaderSyncHidden"]) wvT.method(m);
    });
    afterEach(async () => {
        while (stubs.length) delete wv[stubs.pop()];
        if (reader) wvT.closeReaderTab(reader);
        if (att) await wvT.erase(att);
        reader = att = null;
    });

    async function highlight(color, y) {
        const a = /** @type {any} */ (new Zotero.Item("annotation"));
        a.libraryID = att.libraryID;
        a.parentID = att.id;
        a.annotationType = "highlight";
        a.annotationText = "WV-TEST " + color;
        a.annotationColor = color;
        a.annotationPageLabel = "1";
        a.annotationSortIndex = "00000|" + String(1000 - y).padStart(6, "0") + "|00000";
        a.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[72, y, 160, y + 12]] });
        await a.saveTx();
        return a.key;
    }

    it("hidden by the reader's colour filter: shown alone, then the filter's own again", async function () {
        att = await wvT.createTestPDFItem("wv-flash-hidden");
        const yellow = await highlight("#ffd400", 700), red = await highlight("#ff6666", 600);
        reader = await wvT.openReaderTab(att.id);
        assert.isOk(await wvT.waitFor(() => { try { return wv._wvPdfPageViewReady(reader, 0); } catch (e) { return false; } }, 30000, 100), "fixture: the page");
        const name = { [yellow]: "yellow", [red]: "red" };
        const inSight = () => Array.from(Components.utils.waiveXrays(reader._internalReader)._state.annotations).filter((a) => !a._hidden).map((a) => name[a.id]).sort().join(" ");
        assert.isOk(await wvT.waitFor(() => inSight() === "red yellow", 10000, 20), "fixture: both, " + inSight());
        await wv._wvApplyReaderFilter(reader, { colors: ["#ffd400"], tags: [], authors: [] });
        assert.isOk(await wvT.waitFor(() => inSight() === "yellow", 5000, 20), "fixture: the filter, " + inSight());
        wv._wvReaderFlashHiddenAnnotation(reader, red);
        assert.isOk(await wvT.waitFor(() => inSight() === "red", 9000, 10), "the red one alone, not: " + inSight());
        assert.isOk(await wvT.waitFor(() => inSight() === "yellow", 5000, 20), "the filter again, not: " + inSight());
    });

    for (const type of ["epub", "snapshot"]) {
        it("in an " + type + " reader: at once", async function () {
            const stub = (k, f) => { wv[k] = f; stubs.push(k); };
            let left = null, again = 0;
            stub("_wvReaderFilterActive", () => true);
            stub("_wvReaderAnnotations", () => [{ key: "WVTESTAA", annotationPosition: "{}" }, { key: "WVTESTBB", annotationPosition: "{}" }]);
            stub("_wvReaderEffectiveState", () => ({}));
            stub("_wvReaderNativeIncludes", () => ({ colors: [], tags: [], authors: [] }));
            stub("_wvReaderPluginMatch", (_s, a) => a.key !== "WVTESTAA");
            stub("_wvReaderSyncHidden", async (_r, keys) => { left = keys; });
            stub("_wvReaderRepaintViewIcons", () => {});
            stub("_wvApplyReaderFilter", async () => { again++; });
            wv._wvReaderFlashHiddenAnnotation({ _type: type, _internalReader: { _primaryView: { _iframeWindow: {} } } }, "WVTESTAA");
            assert.deepEqual(left, ["WVTESTBB"], "all but the one asked for");
            assert.isOk(await wvT.waitFor(() => again === 1, 5000, 20), "then the filter again");
        });
    }
});
