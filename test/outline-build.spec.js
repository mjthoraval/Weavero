/* global describe, it, before, assert, Zotero */

// Weavero's extracted outline (outline2 P2, first cut, 1.3.0-outline2.4): what
// needs the plugin. The builder's own tests (lib/outline-build.ts through
// `_wvOutlineBuild`: IH8CQQBV's bylines, Part I restored, positions...) run in
// the Node unit tier since 2026-12-20, test/unit/outline-build.unit.ts and the
// other test/unit/outline-build-*.unit.ts (outline6 P2, outlinefix140 A4).
// Here: the plugin's forward to the lib, the default source and the chip's
// order (MJT 2026-11-24, "Ok for the proposed order"), and the renamed labels.

describe("Weavero — Weavero's extracted outline (outline2.4)", function () {
    let wv;
    const PAGES = Array.from({ length: 8 }, () => ({ viewRect: [0, 0, 612, 792] }));

    before(function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        wvT.method("_wvOutlineBuild");
    });

    it("the plugin's _wvOutlineBuild is the lib's wvOutlineBuild (the unit tier tests the lib)", function () {
        const lib = Zotero.Weavero && Zotero.Weavero.lib;
        if (!lib || typeof lib.wvOutlineFromSdt !== "function") wvT.absent("Zotero.Weavero.lib.wvOutlineFromSdt");
        const B = [
            { i: 0, type: "heading", text: "1 Introduction", pageRects: [[0, 72, 600, 200, 612]] },
            { i: 1, type: "heading", text: "Fart III--Cryogens", pageRects: [[1, 72, 600, 200, 612]] },
            { i: 2, type: "heading", text: "References", pageRects: [[2, 72, 600, 200, 612]] },
        ];
        const cat = [{ title: "1 Introduction", ref: [0], children: [{ title: "Fart III--Cryogens", ref: [1] }] }, { title: "References", ref: [2] }];
        const notes = [];
        const t = wv._wvOutlineBuild(cat, B, PAGES, null, notes);
        assert.deepEqual(t.map((n) => n.title), ["1 Introduction", "Part III--Cryogens", "References"], JSON.stringify(t));
        assert.deepEqual(t[1].position, { pageIndex: 1, rects: [[72, 600, 200, 612]] });
        assert.isArray(notes, "the notes array is handed on");
    });

    it("the default source and the chip's order: Edited > Extracted > Embedded > Zotero; the hidden pref swaps the middle two", async function () {
        wvT.method("_wvOutlineOriginalOrder");
        wvT.method("_wvOutlineAvailableSources");
        assert.deepEqual(wv._wvOutlineOriginalOrder(), ["extracted", "embedded", "zotero"]);
        const stub = { _wvOutlineCache: { source: "extracted", tree: [{ title: "x", items: [] }], order: ["extracted", "embedded", "zotero"] } };
        assert.deepEqual(wv._wvOutlineAvailableSources(stub, "extracted"), ["extracted", "embedded", "zotero"]);
        await wvT.withPref("weavero.outlineDefaultSource", "embedded", async () => {
            assert.deepEqual(wv._wvOutlineOriginalOrder(), ["embedded", "extracted", "zotero"]);
        });
        assert.deepEqual(wv._wvOutlineOriginalOrder(), ["extracted", "embedded", "zotero"], "back to the default");
        // Reading Mode on: its own outline comes right after Extracted.
        const rmStub = { _wvOutlineCache: stub._wvOutlineCache };
        wv._wvReadingModeActive = () => true;
        wv._wvOutlineRmEntries = () => [{ title: "rm", indentLevel: 0 }];
        try {
            assert.deepEqual(wv._wvOutlineAvailableSources(rmStub, "extracted"), ["extracted", "readingMode", "embedded", "zotero"]);
            const noEx = { _wvOutlineCache: { source: "embedded", tree: [{ title: "x", items: [] }], order: ["embedded", "zotero"] } };
            assert.deepEqual(wv._wvOutlineAvailableSources(noEx, "readingMode"), ["readingMode", "embedded", "zotero"], "no Extracted: Reading Mode's first");
        }
        finally { delete wv._wvReadingModeActive; delete wv._wvOutlineRmEntries; }
    });

    it("labels: Extracted (Weavero's), Embedded, Zotero, Edited (the hand-edited outline, renamed from Weavero)", function () {
        wvT.method("_wvOutlineSourceLabel");
        assert.equal(wv._wvOutlineSourceLabel("extracted"), "Extracted");
        assert.equal(wv._wvOutlineSourceLabel("embedded"), "Embedded");
        assert.equal(wv._wvOutlineSourceLabel("zotero"), "Zotero");
        assert.equal(wv._wvOutlineSourceLabel("weavero"), "Edited");
        assert.include(wv._wvOutlineSourceTip("extracted"), "Weavero");
        assert.include(wv._wvOutlineSourceTip("zotero"), "Zotero");
    });
});
