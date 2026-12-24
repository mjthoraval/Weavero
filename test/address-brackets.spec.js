/* global describe, it, before, after, assert, Zotero, wvT */

// An address keeps the round brackets it opens and closes itself (review of
// notes and links, 2026-12-23): "https://doi.org/10.1016/S0022-1120(99)00123-4"
// was found up to its first ")", and the link opened another page -- in a
// note's text, in an annotation's comment, bare or as [label](address), and in
// the External Links column even for a whole link of a note. The pattern's own
// cases: test/unit/links.unit.ts; a note's plain-text choices:
// note-plain-address-guard.spec.js.

describe("Weavero — an address keeps its own brackets", function () {
    this.timeout(60000);
    const DOI = "https://doi.org/10.1016/S0022-1120(99)00123-4";
    const WIKI = "https://en.wikipedia.org/wiki/Drop_(liquid)";
    let wv, win, doc, S;

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_buildCommentFragment", "_renderInlineMarkdown", "_wvBlEnsure", "_wvExtEntries"]) wvT.method(m);
        win = Zotero.getMainWindow();
        doc = win.document;
        S = /** @type {any} */ (new Zotero.Item("note"));
        S.libraryID = Zotero.Libraries.userLibraryID;
        S.setNote('<h1>WVBR note</h1><p>A <a href="' + DOI + '">paper</a>, (see ' + WIKI + ") and (https://example.org/plain).</p>");
        await S.saveTx({ skipSelect: true });
        await wv._wvBlEnsure();
    });

    after(async function () { await wvT.erase(S); });

    it("the External Links column's list: whole addresses, a link's and a bare one's", async function () {
        const urls = () => wv._wvExtEntries(S, "own").map((e) => e.link.url);
        await wvT.waitFor(() => (urls().length === 3 ? true : null), 10000, 100);
        assert.deepEqual(urls(), [DOI, WIKI, "https://example.org/plain"]);
    });

    it("a comment on the page and in the lists: bare and as [label](address)", function () {
        const text = "See " + DOI + ", [drop](" + WIKI + ") (or " + WIKI + ").";
        const box = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        box.appendChild(wv._buildCommentFragment(text, { doc, useMd: true, isTreeMode: true }));
        const spans = [...box.querySelectorAll(".wv-url-span")];
        assert.deepEqual(spans.map((s) => s.textContent), [DOI, "drop", WIKI]);
        assert.strictEqual(box.textContent, "See " + DOI + ", drop (or " + WIKI + ").", "every character of the comment");
    });

    it("a comment in the popup: the same links", function () {
        const box = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        const seen = new Set();
        box.appendChild(wv._renderInlineMarkdown("See " + DOI + ", [drop](" + WIKI + ") (or " + WIKI + ").", doc, { hidePopup() {} }, seen));
        assert.deepEqual([...seen], [DOI, WIKI]);
        assert.strictEqual(box.textContent, "See " + DOI + ", drop (or " + WIKI + ").");
    });
});
