/* global describe, it, before, after, assert, Zotero, wvT */

// Review of 26 Dec 2026, J18: in a plain-text comment, the mark that follows a link at once was kept in the item's key,
// and the link was listed as broken. Zotero's keys have eight characters.
describe("Weavero — a link in a comment ends with the item's key", function () {
    this.timeout(60000);
    let wv, P, att, ann;

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvBlEnsure", "_wvBlDirect"]) wvT.method(m);
        P = await wvT.createItem("journalArticle", { title: "WVBLE a paper" });
        att = await wvT.createTestPDFItem("wvble");
        ann = /** @type {any} */ (new Zotero.Item("annotation"));
        Object.assign(ann, { libraryID: att.libraryID, parentID: att.id, annotationType: "highlight", annotationText: "WVBLE words", annotationColor: "#ffd400", annotationSortIndex: "00000|000001|00000" });
        ann.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[10, 30, 60, 40]] });
        await ann.saveTx();
        await wv._wvBlEnsure();
    });
    after(async function () { await wvT.erase(ann, att, P); });

    const sources = () => wv._wvBlDirect(P).map((s) => s.srcID);

    for (const [name, before, after] of [["a comma", "", ", and more"], ["a bracket", "(", ")"], ["an exclamation mark", "", "!"], ["a closing quote", "\u201c", "\u201d"], ["an ellipsis", "", "\u2026"]]) {
        it("followed by " + name, async function () {
            ann.annotationComment = "none"; await ann.saveTx();
            await wvT.waitFor(() => !sources().length, 5000, 20);
            assert.deepEqual(sources(), [], "no link yet");
            ann.annotationComment = "see " + before + "zotero://select/library/items/" + P.key + after; await ann.saveTx();
            await wvT.waitFor(() => sources().length, 5000, 20);
            assert.deepEqual(sources(), [ann.id], "the paper has the backlink");
        });
    }
});
