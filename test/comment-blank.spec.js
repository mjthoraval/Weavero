/* global describe, it, before, after, assert, Zotero, wvT */

// Has Comment counted a comment left as an empty paragraph (addsure149, 2026-12-26). Zotero keeps such a text as it is given:
// read back from its database here, then asked of the filter's own row check.
describe("Weavero — Has Comment: a comment of tags alone is none", function () {
    this.timeout(60000);
    let wv, att;
    const made = [];
    const ann = async (comment) => {
        const a = /** @type {any} */ (new Zotero.Item("annotation"));
        a.libraryID = att.libraryID;
        a.parentID = att.id;
        a.annotationType = "highlight";
        a.annotationText = "WV-TEST";
        a.annotationColor = "#ffd400";
        a.annotationComment = comment;
        a.annotationSortIndex = "00000|000001|00000";
        a.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[10, 10, 60, 20]] });
        await a.saveTx();
        return a;
    };
    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_emptyFilterGroup", "_rowPassesFilters"]) wvT.method(m);
        att = await wvT.createTestPDFItem("wv-comment-blank");
        made.push(att);
    });
    after(async function () { await wvT.erase(...made); });

    it("Zotero keeps the empty paragraph; the filter reads it as no comment, and a written one as a comment", async function () {
        const has = (a, v) => wv._rowPassesFilters(a, Object.assign(wv._emptyFilterGroup(), { annotationHasComment: v }));
        for (const [text, want] of /** @type {Array<[string, boolean]>} */ ([["<p></p>", false], ["<div><br></div>", false], ["<p>read this</p>", true]])) {
            const a = await ann(text);
            assert.equal(await /** @type {any} */ (Zotero.DB).valueQueryAsync("SELECT comment FROM itemAnnotations WHERE itemID=?", a.id), text, "kept as it is");
            assert.deepEqual([has(a, true), has(a, false)], [want, !want], text);
        }
    });
});
