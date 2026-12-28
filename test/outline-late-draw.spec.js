/* global describe, it, before, after, afterEach, assert, Zotero, PathUtils, IOUtils, wvT */

// The outline's redraw reads the document's own outline, which can take seconds (Zotero 10 makes it from the text). A redraw
// asked for meanwhile was drawn first, and the older one then drew over it what it had decided on at its start: "No outline",
// over an outline just made (2026-12-27).
describe("Weavero — the outline shows the last redraw asked for, not the last one to end", function () {
    this.timeout(60000);
    let wv, reader, att, idoc, file;
    const rows = () => Array.from(idoc.querySelectorAll(".wv-outline-row")).map((r) => r._wvOl && r._wvOl.entry && r._wvOl.entry.title);
    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvReaderFetchOutline", "_wvReaderRenderOutline", "_wvOutlineEnsureCurated", "_wvOutlineRevert"]) wvT.method(m);
        file = PathUtils.join(PathUtils.tempDir, "wv-late-draw-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(file, wvT.minimalPDFBytes());
        att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(file) });
        reader = await wvT.openReaderTab(att.id);
        idoc = reader._iframeWindow.document;
        try { reader._internalReader.toggleSidebar(true); } catch (e) { /* ignored: open already */ }
        assert.isOk(await wvT.waitFor(() => idoc.getElementById("viewOutline") && idoc.querySelector(".wv-outline-reader-view"), 20000, 50), "fixture: the outline's view");
        idoc.getElementById("viewOutline").click();
        assert.isOk(await wvT.waitFor(() => reader._wvOutlineCache && idoc.querySelector(".wv-outline-empty"), 20000, 50), "fixture: a PDF without an outline");
        await wvT.sleep(1000);   // fixed-wait: its first redraws are over
    });
    afterEach(function () { delete wv._wvReaderFetchOutline; });
    after(async function () {
        try { await wv._wvOutlineRevert(att.libraryID, att.key); } catch (e) { /* ignored: none made */ }
        wvT.closeReaderTab(reader);
        await wvT.erase(att);
        await IOUtils.remove(file, { ignoreAbsent: true });
    });

    it("an outline made while the document's own is still read stays in sight", async function () {
        const own = wv._wvReaderFetchOutline;
        let asked = 0;
        wv._wvReaderFetchOutline = async function () { asked++; await wvT.sleep(1500); return own.apply(this, arguments); };   // fixed-wait: a slow document
        reader._wvOutlineCache = null;
        const older = wv._wvReaderRenderOutline(reader, idoc);
        assert.isOk(await wvT.waitFor(() => asked, 5000, 20), "fixture: the older redraw reads");
        await wv._wvOutlineEnsureCurated(att.libraryID, att.key, "embedded", [{ title: "Wv kept", position: { pageIndex: 0, rects: [[10, 10, 90, 20]] }, items: [] }]);
        await wv._wvReaderRenderOutline(reader, idoc);
        assert.deepEqual(rows(), ["Wv kept"], "the newer redraw");
        await older;
        assert.deepEqual(rows(), ["Wv kept"], "once the older one has ended");
    });
});
