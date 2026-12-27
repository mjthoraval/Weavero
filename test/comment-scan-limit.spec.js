/* global describe, it, before, assert, Zotero, wvT */

// A very long annotation comment: its first WV_LINK_SCAN_MAX (20000) characters are looked through for links and
// formatting marks, in the reader's sidebar beside Annotation Markdown too; the rest is shown as text, none of it lost.
describe("Weavero — a very long comment is scanned up to one limit", function () {
    const MAX = 20000;
    let wv, doc;

    before(function () {
        wv = wvT.plugin();
        for (const m of ["_wvAmLinkifyPreview", "_buildCommentFragment"]) wvT.method(m);
        doc = Zotero.getMainWindow().document;
    });

    it("Annotation Markdown's links without an address: found again within the limit, left as they are past it", function () {
        const near = "zotero://select/library/items/WVNEAR22", far = "zotero://select/library/items/WVFAR222";
        const box = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        for (const label of ["near", "far"]) {
            const a = doc.createElementNS("http://www.w3.org/1999/xhtml", "a");
            a.textContent = label;
            box.append(a, " ");
        }
        wv._wvAmLinkifyPreview(box, "[near](" + near + ") " + "word ".repeat(MAX / 5) + "[far](" + far + ")");
        const links = Array.from(box.querySelectorAll(".wv-link"), (a) => a.textContent);
        assert.deepEqual(links, ["near"]);
        assert.equal(box.textContent, "near far ", "the whole text is there");
    });

    it("formatting marks: seen within the limit, not past it; the whole comment is shown", function () {
        const pad = "word ".repeat(MAX / 5);
        assert.isTrue(wv.MD_REGEX.test("a **bold** word " + pad), "within");
        assert.isFalse(wv.MD_REGEX.test(pad + "a **bold** word"), "past");
        const f = wv._buildCommentFragment(pad + "a **bold** word", { doc, useMd: true, isTreeMode: false, stripMarkers: false, lineBreaks: false });
        assert.equal(f.textContent, pad + "a **bold** word");
    });
});
