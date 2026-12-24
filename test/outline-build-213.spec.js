/* global describe, it, before, assert, Zotero */

// outline2.13 (MJT 2026-11-24 on YX7EPSV9, Barenblatt: "the Extracted outline
// is worse than the Embedded one. Is it possible to prevent this from
// happening?"): what needs the plugin. Rule 19 (good bookmarks as Extracted's
// skeleton), rule 20 (joined heading lines) and the identical-to-Embedded case
// run in the Node unit tier since 2026-12-20, test/unit/outline-build-213.unit.ts
// (outline6 P2, outlinefix140 A4). Here: the chip's Embedded line.

describe("Weavero — outline2.13: good bookmarks are Extracted's skeleton", function () {
    let wv;

    before(function () {
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv) wvT.absent("plugin");
    });

    it("the chip: Embedded's line says when it is identical to Extracted, or why it is shown first", function () {
        if (!wv) wvT.absent("plugin");
        const same = wv._wvOutlineSourceTip("embedded", true, false, { embeddedSame: true });
        assert.equal(same, "✓ Embedded: the outline saved inside the document file — Weavero’s extraction is identical for this PDF");
        const first = wv._wvOutlineSourceTip("embedded", false, false, { embeddedFirst: true });
        assert.equal(first, "Embedded: the outline saved inside the document file — shown first: Weavero’s extraction disagrees with it");
        assert.equal(wv._wvOutlineSourceTip("embedded", false, false), "Embedded: the outline saved inside the document file");
    });
});
