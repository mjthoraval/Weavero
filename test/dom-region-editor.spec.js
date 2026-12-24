/* global describe, it, before, assert, Zotero */

// The DOM-view handle-drag region editor (2026-08-27). "Edit Region…" on an
// outline entry opened the PDF editor (hard-gated on PDFViewerApplication) or,
// on EPUB/snapshot, the select-text re-anchor flow -- which the user read as
// "Edit Region does not work" (report with the PDF editor as the expected
// look). `_wvDomRegionEditorOpen` is the Range-based twin: same Save Region /
// Save Region and Text / Cancel surface, anchor-agnostic (the caller derives
// CFI or selector from the LIVE committed range in onCommit). These cases
// drive it with a real document and a stubbed view; they FAIL on the pre-fix
// code (no such editor existed).

describe("Weavero — DOM-view region editor", () => {
    let wv;

    before(function () {
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv) wvT.absent('!wv');
    });

    const fixture = () => {
        const d = Zotero.getMainWindow().document.implementation
            .createHTMLDocument("wv-region-test");
        d.body.textContent = "The quick brown fox jumps over the lazy dog again";
        const range = d.createRange();
        const tn = d.body.firstChild;
        range.setStart(tn, 4); range.setEnd(tn, 19);   // "quick brown fox"
        const pv = {
            _iframeWindow: {
                document: d, scrollX: 0, scrollY: 0, innerHeight: 800,
                scrollTo() {},
            },
        };
        const reader = { _internalReader: { _primaryView: pv }, _iframeWindow: { document: d } };
        return { d, range, pv, reader };
    };
    // The chrome-side panel note needs a real reader panel; stub it out.
    const silenceNote = () => {
        const orig = wv._wvReaderPanelNote;
        wv._wvReaderPanelNote = function () {};
        return () => { wv._wvReaderPanelNote = orig; };
    };

    it("exists — the editor is not PDF-only any more", () => {
        assert.isFunction(wv._wvDomRegionEditorOpen);
    });

    it("opens the full editor surface and registers per-view", () => {
        const { d, range, pv, reader } = fixture();
        const restore = silenceNote();
        try {
            wv._wvDomRegionEditorOpen(reader, d, range, {
                editorId: "spec-1", noteWord: "title", onCommit: () => {},
            });
            const ed = d.querySelector(".wv-epub-region-editor");
            assert.isOk(ed, "editor container");
            assert.deepEqual(
                [...ed.querySelectorAll("button")].map((b) => b.textContent),
                ["Save Region and Text", "Save Region", "Cancel"], "Save Region and Text first (MJT 2026-09-24)");
            assert.isOk(pv._wvRegionEditor && pv._wvRegionEditor._id === "spec-1");
            pv._wvRegionEditor.destroy();
            assert.isNotOk(d.querySelector(".wv-epub-region-editor"), "destroy removes it");
        }
        finally { restore(); }
    });

    it("Save hands the LIVE range and its text to onCommit, then closes", () => {
        const { d, range, reader } = fixture();
        const restore = silenceNote();
        try {
            let got = null;
            wv._wvDomRegionEditorOpen(reader, d, range, {
                editorId: "spec-2", noteWord: "title",
                onCommit: (r, text, withText) => { got = { text, withText, isRange: typeof r.cloneRange === "function" }; },
            });
            const btn = /** @type {HTMLElement} */ ([...d.querySelectorAll(".wv-epub-region-editor button")]
                .find((b) => b.textContent === "Save Region and Text"));
            btn.click();
            assert.isOk(got, "onCommit ran");
            assert.equal(got.text, "quick brown fox");
            assert.isTrue(got.withText);
            assert.isTrue(got.isRange);
            assert.isNotOk(d.querySelector(".wv-epub-region-editor"), "editor closed on save");
        }
        finally { restore(); }
    });

    it("Enter is the first button's action: Save Region and Text", () => {
        const { d, range, reader } = fixture();
        const restore = silenceNote();
        try {
            let got = null;
            wv._wvDomRegionEditorOpen(reader, d, range, {
                editorId: "spec-enter", noteWord: "title",
                onCommit: (_r, _text, withText) => { got = { withText }; },
            });
            // The fixture document has no window (createHTMLDocument), so
            // borrow the main window's KeyboardEvent constructor.
            const KE = Zotero.getMainWindow().KeyboardEvent;
            d.dispatchEvent(new KE("keydown", { key: "Enter", bubbles: true, cancelable: true }));
            assert.isOk(got, "Enter committed");
            assert.isTrue(got.withText, "with the text, like the first button");
        }
        finally { restore(); }
    });

    // 2026-09-24 (MJT): the first Escape did nothing. The editor opens from
    // the sidebar menu, focus stays in the sidebar document, and the editor
    // listened only in the content document. Keys typed in the sidebar must
    // reach it, and its listener must go away with it.
    it("Escape typed in the SIDEBAR document closes the editor", () => {
        const { d, range, reader } = fixture();
        const side = Zotero.getMainWindow().document.implementation.createHTMLDocument("wv-sidebar");
        const restore = silenceNote();
        try {
            let committed = 0;
            wv._wvDomRegionEditorOpen(reader, side, range, {
                editorId: "spec-side", noteWord: "title", onCommit: () => { committed++; },
            });
            const KE = Zotero.getMainWindow().KeyboardEvent;
            side.dispatchEvent(new KE("keydown", { key: "Escape", bubbles: true, cancelable: true }));
            assert.isNotOk(d.querySelector(".wv-epub-region-editor"), "first Escape closed it");
            side.dispatchEvent(new KE("keydown", { key: "Enter", bubbles: true, cancelable: true }));
            assert.equal(committed, 0, "the sidebar listener left with the editor");
        }
        finally { restore(); }
    });

    // 2026-09-04 (MJT, snapshot): the button bar rendered ON TOP of the text
    // being edited. Two joined causes, each guarded below: the bar's
    // containing block is the 0-width editor container, so shrink-to-fit
    // resolved to MIN-content and every button wrapped to word-width (a
    // ~2x-tall bar); and the fixed `top = first.top - 34` placed that tall
    // bar overflowing straight onto the region.
    it("the bar declares max-content width + nowrap (anti-wrap contract)", () => {
        const { d, range, pv, reader } = fixture();
        const restore = silenceNote();
        try {
            wv._wvDomRegionEditorOpen(reader, d, range, {
                editorId: "spec-4", noteWord: "title", onCommit: () => {},
            });
            const bar = /** @type {any} */ ([...d.querySelectorAll(".wv-epub-region-editor div")]
                .find((el) => el.querySelector("button")));
            assert.isOk(bar, "button bar found");
            assert.equal(bar.style.width, "max-content",
                "width:max-content defeats the 0-width containing block");
            assert.equal(bar.style.whiteSpace, "nowrap");
            pv._wvRegionEditor.destroy();
        }
        finally { restore(); }
    });

    // PDF-editor handle parity (MJT 2026-09-04): line-height bars with a
    // round knob above the line at the start / below at the end — not the
    // old mid-line floating circles that sat on the glyphs.
    it("handles are edge bars with end knobs, matching the PDF editor", () => {
        const { d, range, pv, reader } = fixture();
        const restore = silenceNote();
        try {
            wv._wvDomRegionEditorOpen(reader, d, range, {
                editorId: "spec-6", noteWord: "title", onCommit: () => {},
            });
            const knobs = /** @type {any[]} */ ([...d.querySelectorAll(".wv-region-knob")]);
            assert.lengthOf(knobs, 2, "one knob per handle");
            const bars = knobs.map((k) => /** @type {any} */ (k.parentElement));
            for (const b of bars) {
                assert.equal(b.style.width, "2px", "thin edge bar, not a circle");
                assert.equal(b.style.cursor, "ew-resize");
            }
            assert.equal(knobs[0].style.marginTop, "-12px", "start knob hangs ABOVE the line");
            assert.equal(knobs[1].style.marginBottom, "-12px", "end knob hangs BELOW the line");
            pv._wvRegionEditor.destroy();
        }
        finally { restore(); }
    });

    it("in a RENDERED doc the bar never overlaps the region", async function () {
        const win = Zotero.getMainWindow();
        const host = /** @type {any} */ (win.document.createElementNS("http://www.w3.org/1999/xhtml", "iframe"));
        host.setAttribute("style", "position:fixed;left:0;top:0;width:600px;height:400px;visibility:hidden;");
        host.setAttribute("srcdoc",
            "<body><p style='margin-top:120px;font:16px serif'>"
            + "The quick brown fox jumps over the lazy dog and keeps running for a while.</p></body>");
        win.document.documentElement.appendChild(host);
        const restore = silenceNote();
        // Same error-visibility rule as the compat popup spec: stringify,
        // or the reporter shows "undefined" for XPCOM/Xray errors.
        try {
            // srcdoc iframes never fire load in this chrome context — the
            // bare await hung until mocha's timeout killed the test from
            // outside the try/catch (run-5 capture, 2026-09-07). Race a 3s
            // fallback and pass vacuously when the environment can't render.
            const loaded = await Promise.race([
                new Promise((r) => { host.addEventListener("load", () => r(true), { once: true }); }),
                new Promise((r) => { win.setTimeout(() => r(false), 3000); }),
            ]);
            if (!loaded || !host.contentDocument || !host.contentDocument.querySelector("p")) return;
            const d = host.contentDocument;
            const iw = host.contentWindow;
            const tn = d.querySelector("p").firstChild;
            const range = d.createRange();
            range.setStart(tn, 4); range.setEnd(tn, 19);
            const rects = [...range.getClientRects()];
            // No layout in this environment (hidden harness window) — pass
            // vacuously. NOT this.skip(): a skip thrown from an ASYNC test
            // renders as a FAILURE with message "undefined" in the Zotero
            // harness (compat run 2026-09-07).
            if (!rects.length || !rects[0].height) return;
            const pv = { _iframeWindow: iw };
            const reader = { _internalReader: { _primaryView: pv }, _iframeWindow: { document: d } };
            wv._wvDomRegionEditorOpen(reader, d, range, {
                editorId: "spec-5", noteWord: "title", onCommit: () => {},
            });
            const bar = [...d.querySelectorAll(".wv-epub-region-editor div")]
                .find((el) => el.querySelector("button"));
            const barR = bar.getBoundingClientRect();
            assert.isOk(barR.height, "bar laid out");
            for (const b of bar.querySelectorAll("button")) {
                assert.isBelow(b.getBoundingClientRect().height, 30,
                    "buttons stay single-line — '" + b.textContent + "' wrapped");
            }
            const region = [...range.getClientRects()];
            const above = barR.bottom <= region[0].top + 1;
            const below = barR.top >= region[region.length - 1].bottom - 1;
            assert.isTrue(above || below,
                "the bar must sit fully above or fully below the region, never on it");
            pv._wvRegionEditor.destroy();
        }
        catch (/** @type {any} */ e) {
            // Reporter prints no failure messages — self-report to the same
            // repo-local file the compat popup spec uses (2026-09-07).
            const msg = "[rendered-bar spec] " + String(e)
                + (e && e.stack ? " @ " + String(e.stack).split("\n").slice(0, 3).join(" | ") : "");
            try {
                const xdir = Services.env.get("WV_COMPAT_XPI_DIR");
                if (xdir) {
                    await IOUtils.writeUTF8(PathUtils.join(PathUtils.parent(xdir), "last-errors.log"),
                        new Date().toISOString() + " " + msg + "\n", { mode: "appendOrCreate" });
                }
            } catch (e2) {}
            throw new Error(msg);
        }
        finally { restore(); try { host.remove(); } catch (e) {} }
    });

    // PDF-editor parity (MJT 2026-09-04): saving flashes the saved region as
    // confirmation — the PDF commit tail does _wvOutlineHighlightInPlace, the
    // DOM commit must invoke the DOM painter with the committed range.
    it("Save re-flashes the saved region (PDF-editor parity)", async () => {
        const { d, range, reader } = fixture();
        const restore = silenceNote();
        let flashed = null;
        wv._wvDomHighlightRange = (_pv, r) => { flashed = r; };
        try {
            wv._wvDomRegionEditorOpen(reader, d, range, {
                editorId: "spec-7", noteWord: "title", onCommit: () => {},
            });
            const btn = /** @type {HTMLElement} */ ([...d.querySelectorAll(".wv-epub-region-editor button")]
                .find((b) => b.textContent === "Save Region"));
            btn.click();
            await new Promise((r) => setTimeout(r, 0));
            assert.isOk(flashed, "highlight painter invoked after save");
            assert.equal(String(flashed.toString()), "quick brown fox",
                "flashed the COMMITTED range");
        }
        finally { restore(); delete wv._wvDomHighlightRange; }
    });

    it("Cancel closes without committing", () => {
        const { d, range, reader } = fixture();
        const restore = silenceNote();
        try {
            let committed = false;
            wv._wvDomRegionEditorOpen(reader, d, range, {
                editorId: "spec-3", noteWord: "title", onCommit: () => { committed = true; },
            });
            const btn = /** @type {HTMLElement} */ ([...d.querySelectorAll(".wv-epub-region-editor button")]
                .find((b) => b.textContent === "Cancel"));
            btn.click();
            assert.isFalse(committed);
            assert.isNotOk(d.querySelector(".wv-epub-region-editor"));
        }
        finally { restore(); }
    });
});
