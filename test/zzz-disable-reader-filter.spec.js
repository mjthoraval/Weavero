/* global describe, it, before, after, assert, Zotero, ChromeUtils, Components, wvT */

// Weavero switched off with the reader's annotation filter on: what the filter had taken out comes back into the open
// reader, what was put in the bin meanwhile does not (review, 2026-12-27).
// RUNS LATE (zzz-): it disables and re-enables the plugin.
describe("Weavero — switched off, the reader's filter gives back what it hid, not what is in the bin", function () {
    this.timeout(180000);
    let wv, addon, pdf, reader, shown, hidden, binned;
    const Z = /** @type {any} */ (Zotero);
    const keys = () => {
        const am = reader && reader._internalReader && reader._internalReader._annotationManager;
        return am ? (Components.utils.waiveXrays(am)._annotations || []).filter((a) => !a._hidden).map((a) => String(a.id)).sort() : null;
    };
    const reach = (want) => wvT.waitFor(() => (JSON.stringify(keys()) === JSON.stringify(want.map((a) => a.key).sort()) ? true : null), 10000, 50);
    async function ann(type) {
        const a = /** @type {any} */ (new Zotero.Item("annotation"));
        a.libraryID = pdf.libraryID; a.parentID = pdf.id; a.annotationType = type;
        if (type === "highlight") a.annotationText = "wv invented";
        a.annotationComment = ""; a.annotationColor = "#ffd400"; a.annotationPageLabel = "1"; a.annotationSortIndex = "00000|000000|00000";
        a.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[10, 10, 60, 20]] });
        await a.saveTx();
        return a;
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
        addon = await AddonManager.getAddonByID("weavero@mjthoraval");
        if (!addon) wvT.absent("the Weavero add-on in AddonManager");
        pdf = await wvT.createTestPDFItem("wv-disable-reader-filter");
        shown = await ann("highlight"); hidden = await ann("note"); binned = await ann("note");
        reader = await wvT.openReaderTab(pdf.id);
        assert.isOk(await reach([shown, hidden, binned]), "fixture: the three in the reader");
    });
    after(async function () {
        if (addon && !addon.isActive) {
            Z._weaveroReady = false;
            await addon.enable();
            await wvT.waitFor(() => Z._weaveroReady === true || null, 60000, 100);
        }
        try { if (reader) wvT.closeReaderTab(reader); } catch (e) { /* ignored: closed already */ }
        await wvT.sleep(800);   // fixed-wait: the tab's own close
        if (pdf) await wvT.erase(pdf);
    });

    it("the hidden note is back in the reader, the one in the bin is not", async function () {
        wv._wvReaderFilterState(reader).types = ["highlight"];
        await wv._wvApplyReaderFilter(reader);
        assert.isOk(await reach([shown]), "fixture: the two notes are hidden");
        binned.deleted = true; await binned.saveTx();
        await wvT.sleep(1500);   // fixed-wait: Zotero's answer to the bin, then the filter's re-apply 400 ms later
        assert.deepEqual(keys(), [shown.key], "fixture: still only the highlight");
        await addon.disable();
        assert.isOk(await wvT.waitFor(() => !Z.Weavero || null, 10000), "fixture: switched off");
        await wvT.waitFor(() => (keys().includes(hidden.key) ? true : null), 10000, 50);
        await wvT.sleep(500);   // fixed-wait: one that comes back later would be there
        assert.deepEqual(keys(), [shown.key, hidden.key].sort(), "the hidden note back, the one in the bin not");
    });
});
