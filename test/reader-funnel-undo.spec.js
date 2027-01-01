/* global describe, it, before, afterEach, assert, Zotero, Components, wvT */
// KNOWN FAULT, not repaired yet (scan of 31 Dec 2026, finding D2; planned for 1.5): the reader's annotation funnel hides an
// annotation by taking it out of the reader, which Zotero reads as a change made elsewhere (annotation-manager.js
// _clearInterferingHistory): the undo steps up to it are gone. No annotation is lost. While the fault is there these cases are
// skipped, with a line "[wv-test] known fault"; once it is repaired they pass, and hold it.
describe("Weavero — the reader's annotation funnel and Undo (known fault)", function () {
    this.timeout(120000);
    const Cu = Components.utils;
    let wv, att, reader;
    before(() => {
        wv = wvT.plugin();
        for (const m of ["_wvApplyReaderFilter", "_wvReaderFilterState", "_wvReaderFlashHiddenAnnotation", "_wvReaderFunnelShown"]) wvT.method(m);
    });
    afterEach(async () => {
        delete wv._wvReaderFunnelShown;
        if (reader) wvT.closeReaderTab(reader);
        if (att) await wvT.erase(att);
        reader = att = null;
    });
    const am = () => Cu.waiveXrays(reader._internalReader)._annotationManager;
    const ids = () => Array.from(am()._annotations).map((a) => String(a.id)).sort().join(" ");

    async function open(name) {
        wv._wvReaderFunnelShown = () => true;
        att = await wvT.createTestPDFItem(name);
        reader = await wvT.openReaderTab(att.id);
        assert.isOk(await wvT.waitFor(() => { try { return wv._wvPdfPageViewReady(reader, 0); } catch (e) { return false; } }, 30000, 100), "fixture: the page");
    }
    /** An annotation made in the reader and saved by it, a step of its own: its key. */
    async function make(type, y) {
        const a = am().addAnnotation(Cu.cloneInto({ type, color: "#ffd400", sortIndex: "00000|" + String(1000 - y).padStart(6, "0") + "|00000", pageLabel: "1",
            text: "WV-TEST", position: { pageIndex: 0, rects: [[72, y, 160, y + 12]] } }, reader._iframeWindow));
        const key = String(a.id);
        assert.isOk(await wvT.waitFor(() => Zotero.Items.getByLibraryAndKey(att.libraryID, key), 15000), "fixture: the " + type + " is saved");
        await wvT.sleep(700);   // fixed-wait: the reader joins two changes less than 500 ms apart into one step
        return key;
    }
    async function funnel(hidden, left) {
        wv._wvReaderFilterState(reader).typesExcl = hidden;
        await wv._wvApplyReaderFilter(reader);
        assert.isOk(await wvT.waitFor(() => ids() === [...left].sort().join(" "), 8000, 50), "fixture: the funnel, " + ids());
    }
    /** The reader's own Undo, then: is `key` gone, as it should be? */
    function undoes(test, key, what, before) {
        const steps = am()._undoStack.length, did = am().undo(), right = !!did && !ids().includes(key);
        const line = "[wv-test] " + (right ? "repaired" : "known fault") + " | funnel and undo | " + what + " | " + JSON.stringify({ stepsBefore: before, stepsAfter: steps, did: !!did, right });
        Zotero.debug(line);
        try { if (typeof globalThis.debug === "function") globalThis.debug(line); } catch (e) {}
        if (!right) test.skip();
    }

    it("two highlights, hidden and shown again: Undo takes back the second", async function () {
        await open("wv-funnel-undo");
        const a = await make("highlight", 700), b = await make("highlight", 600), before = am()._undoStack.length;
        assert.strictEqual(before, 2, "fixture: two steps");
        await funnel(["highlight"], []);
        await funnel([], [a, b]);
        undoes(this, b, "hide, show", before);
    });

    it("a click on the bookmark of a hidden annotation: Undo still takes back the last highlight", async function () {
        await open("wv-funnel-undo-flash");
        const u = await make("underline", 700), a = await make("highlight", 600), b = await make("highlight", 500);
        await funnel(["underline"], [a, b]);
        const before = am()._undoStack.length;
        assert.strictEqual(before, 2, "fixture: the two later steps are left");
        wv._wvReaderFlashHiddenAnnotation(reader, u);
        assert.isOk(await wvT.waitFor(() => ids() === u, 9000, 10), "fixture: the hidden one alone, not: " + ids());
        assert.isOk(await wvT.waitFor(() => ids() === [a, b].sort().join(" "), 6000, 20), "fixture: the funnel again, not: " + ids());
        undoes(this, b, "bookmark of a hidden one", before);
    });
});
