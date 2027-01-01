/* global describe, it, before, assert, Zotero */

// The outline pane's source chip says what each label means (outline2.5; MJT
// 2026-11-24, on 2.4's chip whose tooltip read only "Click to switch source":
// "The tooltip should explain what each label means"). Its tooltip: a first
// line naming it the outline's source (and that a click switches it), then
// one line per source THIS document has, the shown one marked, each with its
// meaning; the delete hint while the edited outline is shown. The chip's menu
// rows carry the same lines. Plain `title` text with line breaks: the reader's
// browser shows titles through the main window's page tooltip
// (xpcom/reader.js _createBrowser: tooltip="html-tooltip").

describe("Weavero — the outline source chip explains its labels (outline2.5)", function () {
    let wv;
    const saved = {};
    const EX = "Extracted: Weavero’s outline, built from Zotero’s structure data for this PDF";
    const EM = "Embedded: the outline saved inside the document file";
    const ZO = "Zotero: Zotero’s own extracted outline, unchanged";
    const ED = "Edited: your edited copy of this outline";
    const RM = "Reading Mode: the headings of Reading Mode’s text (Reading Mode only)";
    const NO = "None: no outline was found in this document";
    const HEAD_SWITCH = "The outline’s source (click to switch):";
    const HEAD = "The outline’s source:";
    const HEAD_MENU = "The outline’s source (click for its menu):";   // one source, with the export
    const EXPORT = "Right-click to export a PDF with this outline.";   // issue #71

    const stub = (map) => { for (const k of Object.keys(map)) { saved[k] = Object.prototype.hasOwnProperty.call(wv, k) ? wv[k] : undefined; wv[k] = map[k]; } };
    const unstub = () => { for (const k of Object.keys(saved)) { if (saved[k] === undefined) delete wv[k]; else wv[k] = saved[k]; delete saved[k]; } };
    const doc = () => Zotero.getMainWindow().document.implementation.createHTMLDocument("wv-src-tip");
    /** The header rendered for a stand-in reader whose last fetch found `order`, showing `current`. */
    function chipFor(order, current, tree) {
        const d = doc();
        const view = d.createElement("div");
        const head = d.createElement("div");
        head.className = "wv-outline-head";
        view.appendChild(head);
        d.body.appendChild(view);
        const reader = { _wvOutlineCache: { source: current, tree: tree || [{ title: "x", items: [] }], order } };
        wv._wvOutlineRenderHeader(reader, d, view, current);
        const chip = view.querySelector(".wv-outline-src-chip");
        assert.ok(chip, "the chip");
        return { d, view, chip, reader, lines: String(chip.getAttribute("title") || "").split("\n") };
    }

    before(function () {
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvOutlineRenderHeader", "_wvOutlineShowSourceMenu"]) wvT.method(m);
    });

    it("the chip's tooltip: what it is, then each source this PDF has with its meaning, the shown one marked", function () {
        stub({ _wvReaderAtt: () => null });
        try {
            const { lines } = chipFor(["extracted", "embedded", "zotero"], "extracted");
            assert.deepEqual(lines, [HEAD_SWITCH, "✓ " + EX, EM, ZO, EXPORT]);
        }
        finally { unstub(); }
    });

    it("only the sources the document has: one source that can be exported opens a list, one that cannot does not", function () {
        stub({ _wvReaderAtt: () => null });
        try {
            const { lines, chip } = chipFor(["zotero"], "zotero");
            assert.deepEqual(lines, [HEAD_MENU, "✓ " + ZO, EXPORT]);
            assert.isTrue(chip.classList.contains("wv-outline-src-switchable"), "a list");
            assert.ok(chip.querySelector(".wv-outline-src-caret"), "its arrow");
            const own = chipFor(["embedded"], "embedded");
            assert.deepEqual(own.lines, [HEAD, "✓ " + EM], "the file's own outline: nothing to export");
            assert.isFalse(own.chip.classList.contains("wv-outline-src-switchable"));
            assert.isNull(own.chip.querySelector(".wv-outline-src-caret"));
            const none = chipFor([], "none", []);
            assert.deepEqual(none.lines, [HEAD, "✓ " + NO]);
        }
        finally { unstub(); }
    });

    it("the edited outline first, marked, with the delete hint", function () {
        stub({
            _wvReaderAtt: () => ({ libraryID: 1, itemKey: "SPEC" }),
            _wvOutlineHasCurated: () => true,
            _wvOutlineDoc: () => ({ importedFrom: "extracted", entries: [] }),
        });
        try {
            const { lines } = chipFor(["extracted", "zotero"], "weavero");
            assert.deepEqual(lines, [HEAD_SWITCH, "✓ " + ED, EX, ZO, "Right-click to delete the edited outline."]);
            // With entries to export (issue #71), the line names both.
            wv._wvOutlineDoc = () => ({ importedFrom: "extracted", entries: [{ title: "x", indentLevel: 0 }] });
            assert.equal(chipFor(["extracted"], "weavero").lines.pop(), "Right-click to export a PDF with this outline or to delete the edited outline.");
        }
        finally { unstub(); }
    });

    it("Reading Mode's own outline, after Extracted, while Reading Mode is on", function () {
        stub({
            _wvReaderAtt: () => null,
            _wvReadingModeActive: () => true,
            _wvOutlineRmEntries: () => [{ title: "rm", indentLevel: 0 }],
        });
        try {
            const { lines } = chipFor(["extracted", "embedded"], "readingMode");
            assert.deepEqual(lines, [HEAD_SWITCH, EX, "✓ " + RM, EM]);
        }
        finally { unstub(); }
    });

    it("each row of the chip's menu carries its line", function () {
        stub({ _wvReaderAtt: () => null, _wvReaderReachableDocs: () => ({ docs: [], wins: [] }) });
        try {
            const d = doc();
            const a = d.createElement("button");
            d.body.appendChild(a);
            wv._wvOutlineShowSourceMenu({}, d, a, ["extracted", "embedded", "zotero"], "extracted");
            const rows = [...d.querySelectorAll(".wv-ctx-item")];
            assert.deepEqual(rows.map(r => r.getAttribute("title")), [EX, EM, ZO]);
            wv._wvCloseReaderBmContextMenu(d);
        }
        finally { unstub(); }
    });

    it("the pref of the removed outline evaluation, left on, changes nothing in the outline's header", async function () {
        const head = () => {
            stub({ _wvReaderAtt: () => ({ libraryID: 1, itemKey: "SPEC" }) });
            try { return [...chipFor(["extracted"], "extracted").view.querySelectorAll("button")].map(b => b.className + "|" + b.getAttribute("title")); }
            finally { unstub(); }
        };
        const without = head();
        assert.isAtLeast(without.length, 2, "Add and the chip: " + JSON.stringify(without));
        await wvT.withPref("weavero.devOutlineEval", true, async () => { assert.deepEqual(head(), without); });
    });
});
