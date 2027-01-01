/* global describe, it, before, afterEach, after, assert, Zotero, wvT */
// Bookmarks, This Document, +, Pin a Spot: the name typed for the new bookmark was replaced by "Page N" at the list's next
// drawing, which writes a bookmark's own name over one the user has not given (found in a review, 2026-12-30).
describe("Weavero — the name typed for a new pin stays", function () {
    this.timeout(60000);
    let wv, att, reader, idoc;
    const NAME = "wvpin my spot";
    const list = () => wv._bmReaderList(att.libraryID, att.key);
    /** A spot pinned: the placing and the name's window answered, the rest as it runs. `dom`: an EPUB's or a web page's spot. */
    const pin = async (answer, dom) => {
        const arm = wv._wvOutlineArmPinPlacement, ask = wv._bmPromptName;
        let proposed = null;
        wv._bmPromptName = (_w, _t, initial) => { proposed = initial; return answer === null ? initial : answer; };
        wv._wvOutlineArmPinPlacement = (_r, _d, onPdf, onDom) => { if (dom) onDom(null, { position: { type: "CssSelector", value: "p" } }); else onPdf(0, 100, 700, 1); };
        try { wv._wvBmAddWithPin(reader, idoc); }
        finally { wv._wvOutlineArmPinPlacement = arm; wv._bmPromptName = ask; }
        assert.isOk(await wvT.waitFor(() => list().length === 1, 5000, 40), "fixture: the bookmark is stored");
        // What each drawing of the list does first.
        wv._bmReaderSyncLabels(att.libraryID, att.key);
        return { b: list()[0], proposed };
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvBmAddWithPin", "_wvOutlineArmPinPlacement", "_bmPromptName", "_bmReaderSyncLabels", "_bmReaderList", "_bmReaderResetLabel"]) wvT.method(m);
        att = await wvT.createTestPDFItem("wv-pin-name");
        await wv._bmInit();
        reader = await wvT.openReaderTab(att.id);
        idoc = reader._iframeWindow.document;
    });
    afterEach(async function () { for (const b of list()) await wv._bmReaderRemove(att.libraryID, att.key, b.id); });
    after(async function () {
        try { if (reader) wvT.closeReaderTab(reader); } catch (e) {}
        await wvT.erase(att);
    });

    for (const [where, dom] of [["in a PDF", false], ["in an EPUB or a web page", true]]) {
        it("typed, " + where + ": it stays, and Reset to Default Name knows the default", async function () {
            const { b, proposed } = await pin(NAME, dom);
            assert.deepEqual({ label: b.label, renamed: b.renamed, own: b.originalLabel }, { label: NAME, renamed: true, own: proposed });
            await wv._bmReaderResetLabel(att.libraryID, att.key, b.id);
            assert.strictEqual(list()[0].label, proposed);
        });
        it("the proposed one, " + where + ": the bookmark goes on following its default", async function () {
            const { b, proposed } = await pin(null, dom);
            assert.deepEqual({ label: b.label, renamed: b.renamed }, { label: proposed, renamed: false });
        });
    }
});
