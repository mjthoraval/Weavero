/* global describe, it, before, after, beforeEach, afterEach, assert, Zotero, PathUtils, IOUtils */

// The first edit of a document's own outline copies that outline, then edits
// the copy. Study of 2026-12-23 (findings 3 to 6), each red on 1.4.0-dev.172
// and in 1.3.10:
//   3. an edit of several entries reached the first one only;
//   4. an entry menu left open over a refresh edited whatever entry had taken
//      the old one's place;
//   5. an edit made while the outline was being read again stored an EMPTY
//      outline, which then hid the document's own;
//   6. an entry added on Zotero 11 before the Outline tab was opened stored an
//      outline holding that entry alone.
// Review of 2026-12-23 (j4, finding 1): the same for a PDF WITHOUT bookmarks on
// Zotero 11, whose reader publishes an empty outline first and the one read from
// the text once the structure data is there.
// Synthetic titles and files only.

describe("Weavero — the first outline edit copies the outline that is there", function () {
    this.timeout(90000);
    let wv, att, scope;
    const saved = {};
    const p = (i) => ({ pageIndex: i, rects: [[0, 700 - i, 10, 710 - i]] });
    const n = (title, i, items) => ({ title, url: null, position: p(i), href: null, items: items || [] });
    const TREE = () => [n("One", 0), n("Two", 1, [n("Two A", 2)]), n("Three", 3), n("Four", 4)];
    const stored = () => {
        const d = wv._wvOutlineDoc(att.libraryID, att.itemKey);
        return d ? d.entries.map((e) => e.title) : null;
    };
    /** The rows' own entries, as the panel makes them from a tree. */
    const rowsOf = (tree) => wv._wvOutlineFlattenTree(tree).map((entry, index) => ({ entry, index, curatedView: false }));
    /** The outline list in a detached document, these rows, `selected` selected. */
    const panel = (rows, selected) => {
        const d = Zotero.getMainWindow().document.implementation.createHTMLDocument("wv-outline-race");
        const view = d.createElement("div");
        view.className = "wv-outline-reader-view";
        const list = d.createElement("div");
        list.className = "wv-outline-list";
        view.appendChild(list); d.body.appendChild(view);
        for (const r of rows) {
            const row = /** @type {any} */ (d.createElement("div"));
            row.className = "wv-outline-row";
            row._wvOl = r;
            if ((selected || []).includes(r.index)) row.classList.add("wv-outline-selected");
            list.appendChild(row);
        }
        return d;
    };
    const STUBBED = ["_wvReaderAtt", "_wvReaderRenderOutline", "_wvReaderFetchOutline", "_wvOutlineForCopy"];

    before(function () {
        wv = wvT.plugin();
        for (const m of ["_wvOutlineResolveId", "_wvOutlineDeleteSelected", "_wvOutlineReorder", "_wvOutlineFlattenTree"]) wvT.method(m);
    });

    describe("on a stand-in reader", () => {
        beforeEach(() => {
            att = { libraryID: 1, itemKey: "WVRACE" + Math.random().toString(36).slice(2, 8).toUpperCase() };
            scope = wv._wvOutlineUndoScope(att);
            for (const k of STUBBED) saved[k] = Object.prototype.hasOwnProperty.call(wv, k) ? wv[k] : undefined;
            wv._wvReaderAtt = () => att;
            wv._wvReaderRenderOutline = async () => {};
        });
        afterEach(async () => {
            for (const k of STUBBED) { if (saved[k] === undefined) delete wv[k]; else wv[k] = saved[k]; }
            try { await wv._wvOutlineRevert(att.libraryID, att.itemKey); } catch (e) {}
            wv._wvUndoClear(scope);
        });
        const steps = () => (wv._wvUndoStacks().get(scope) || { undo: [] }).undo.length;
        const shown = (tree) => ({ _type: "pdf", _wvOutlineCache: { source: "embedded", tree } });
        /** A reader whose outline is being read again: no kept outline, a slow fetch. */
        const reading = (tree) => {
            wv._wvReaderFetchOutline = async () => {
                await wvT.sleep(30);
                return tree ? { source: "embedded", tree } : null;
            };
            return { _type: "pdf", _wvOutlineCache: null };
        };

        // ---- 3: several entries ----
        it("Delete on three entries of a never-edited outline deletes the three, in one undo step", async () => {
            const rows = rowsOf(TREE());
            await wv._wvOutlineDeleteSelected(shown(TREE()), panel(rows, [0, 2, 4]), [rows[0], rows[2], rows[4]]);
            assert.deepEqual(stored(), ["Two", "Three"]);
            assert.strictEqual(steps(), 1, "one step");
        });

        it("Fix Spacing on two entries of a never-edited outline renames both", async () => {
            const tree = () => [n("I N T R O D U C T I O N", 0), n("Methods", 1), n("R E S U L T S", 2)];
            const rows = rowsOf(tree());
            const want = [wv._wvCleanTitleSpacing(rows[0].entry.title), "Methods", wv._wvCleanTitleSpacing(rows[2].entry.title)];
            assert.notStrictEqual(want[0], rows[0].entry.title, "the first title is one Fix Spacing changes");
            await wv._wvOutlineCleanSpacing(shown(tree()), panel(rows, [0, 2]), rows[0].entry, 0, false);
            assert.deepEqual(stored(), want);
            assert.strictEqual(steps(), 1, "one step");
        });

        it("Spacing is Correct and Mark as Box reach every selected entry", async () => {
            const rows = rowsOf(TREE());
            await wv._wvOutlineSetKind(shown(TREE()), panel(rows, [1, 3]), rows[1].entry, 1, false, "box");
            const d = () => wv._wvOutlineDoc(att.libraryID, att.itemKey).entries;
            assert.deepEqual(d().filter((e) => e.kind === "box").map((e) => e.title), ["Two", "Three"]);
            await wv._wvOutlineRevert(att.libraryID, att.itemKey);
            await wv._wvOutlineDismissSpacing(shown(TREE()), panel(rows, [1, 3]), rows[1].entry, 1, false);
            assert.deepEqual(d().filter((e) => e.spacingOk).map((e) => e.title), ["Two", "Three"]);
        });

        // ---- 4: a menu open over a refresh ----
        it("a menu left open while another outline came in: Delete takes the entry it was opened on", async () => {
            const old = rowsOf(TREE());
            const now = [n("Abstract", 0), ...TREE()];   // every entry one place further
            await wv._wvOutlineDoDelete(shown(now), panel(rowsOf(now)), old[3].entry, 3, false);
            assert.deepEqual(stored(), ["Abstract", "One", "Two", "Two A", "Four"], "Three went, not Two A");
        });

        it("the entry is not in the outline that came in: nothing is edited or copied, and a note says so", async () => {
            const old = rowsOf(TREE());
            const doc = panel(rowsOf([n("Other", 0), n("Else", 1)]));
            const reader = Object.assign(shown([n("Other", 0), n("Else", 1)]), { _iframeWindow: { document: doc } });
            await wv._wvOutlineDoDelete(reader, doc, old[1].entry, 1, false);
            assert.isNull(stored(), "no copy");
            assert.isOk(doc.querySelector(".wv-readingmode-note"), "a note in the panel");
        });

        it("two entries alike in title and place: the one at the row's own index", async () => {
            const tree = () => [n("Notes", 1), n("Notes", 1), n("End", 2)];
            const rows = rowsOf(tree());
            const reader = shown(tree());
            const ref = await wv._wvOutlineResolveId(reader, rows[1].entry, 1, false);
            assert.strictEqual(ref.id, wv._wvOutlineDoc(att.libraryID, att.itemKey).entries[1].id);
        });

        // ---- 5: an edit during a re-read ----
        it("Delete while the outline is read again: waits for it, then deletes that entry", async () => {
            const rows = rowsOf(TREE());
            await wv._wvOutlineDoDelete(reading(TREE()), panel(rows), rows[1].entry, 1, false);
            assert.deepEqual(stored(), ["One", "Two A", "Three", "Four"]);
        });

        it("a drop while the outline is read again moves the entry in the full outline", async () => {
            const rows = rowsOf(TREE());
            await wv._wvOutlineReorder(reading(TREE()), panel(rows), [4], 0, -1);
            assert.deepEqual(stored(), ["Four", "One", "Two", "Two A", "Three"]);
        });

        it("a drop on rows another outline has replaced moves the entries that were dragged and aimed at", async () => {
            const rows = rowsOf(TREE());
            const now = [n("Abstract", 0), ...TREE()];
            await wv._wvOutlineReorder(shown(now), panel(rows), [4], 0, -1);
            assert.deepEqual(stored(), ["Abstract", "Four", "One", "Two", "Two A", "Three"]);
        });

        it("the outline cannot be read yet: no edit stores an empty outline", async () => {
            const rows = rowsOf(TREE());
            await wv._wvOutlineDoDelete(reading(null), panel(rows), rows[1].entry, 1, false);
            assert.isNull(stored(), "after Delete");
            await wv._wvOutlineReorder(reading(null), panel(rows), [4], 0, -1);
            assert.isNull(stored(), "after a drop");
            await wv._wvOutlineCreateEntry(reading(null), panel(rows), "Mine", p(1));
            assert.isNull(stored(), "after an add");
        });

        it("a title typed for an entry that could not be made is in the next prompt, once, in that document only", async () => {
            const P = Services.prompt, asked = [];
            Services.prompt = /** @type {any} */ ({ prompt: (_w, _t, _m, o) => { asked.push(o.value); if (!o.value) o.value = "My chapter"; return true; } });
            try {
                const rows = rowsOf(TREE()), reader = reading(null);
                await wv._wvOutlineAddWithAnchor(reader, panel(rows), "top");
                assert.isNull(stored(), "fixture: the outline cannot be read yet");
                await wv._wvOutlineAddWithAnchor(reading(null), panel(rows), "top");   // another document
                wv._wvReaderFetchOutline = async () => ({ source: "embedded", tree: TREE() });
                await wv._wvOutlineAddWithAnchor(reader, panel(rows), "top");
                assert.include(stored(), "My chapter");
                await wv._wvOutlineAddWithAnchor(reader, panel(rows), "top");
                assert.deepEqual(asked, ["", "", "My chapter", ""]);
            }
            finally { Services.prompt = P; }
        });

        it("no bookmarks, and Zotero still builds the extracted outline: the first entry joins it", async () => {
            const reader = /** @type {any} */ (Object.assign(reading([]), { _iframeWindow: { document: panel([]) }, _wvOutlineSdtPending: true }));
            const t0 = Date.now();
            wv._wvReaderFetchOutline = async () => {
                if (Date.now() - t0 < 400) return { source: "zotero", tree: [], fromState: true };
                reader._wvOutlineSdtPending = false;
                return { source: "zotero", tree: TREE() };
            };
            await wv._wvOutlineCreateEntry(reader, panel([]), "Mine", p(9));
            assert.deepEqual(stored(), ["One", "Two", "Two A", "Three", "Four", "Mine"]);
        });

        it("a document whose outline was read and is empty still takes a first entry", async () => {
            await wv._wvOutlineCreateEntry(reading([]), panel([]), "Mine", p(1));
            assert.deepEqual(stored(), ["Mine"]);
        });

        // ---- j4, 1: the empty outline Zotero 11 publishes before the text is read ----
        it("the panel has already kept that empty outline: the first entry waits all the same", async () => {
            const empty = () => ({ source: "zotero", tree: [], fromState: true, sdtStamp: "" });
            const reader = /** @type {any} */ (Object.assign(reading([]), { _iframeWindow: { document: panel([]) }, _wvOutlineSdtPending: true, _wvOutlineCache: empty() }));
            const t0 = Date.now();
            wv._wvReaderFetchOutline = async () => {
                if (Date.now() - t0 < 400) return empty();
                reader._wvOutlineSdtPending = false;
                return { source: "zotero", tree: TREE() };
            };
            await wv._wvOutlineCreateEntry(reader, panel([]), "Mine", p(9));
            assert.deepEqual(stored(), ["One", "Two", "Two A", "Three", "Four", "Mine"]);
        });

        // ---- the answer comes while the outline is being read (the final suite of 1.4.0-beta.1) ----
        it("the extracted outline comes during a read that still found none: the first entry joins it", async () => {
            const reader = /** @type {any} */ (Object.assign(reading([]), { _iframeWindow: { document: panel([]) }, _wvOutlineSdtPending: true, _wvOutlineSdtAsked: true }));
            let reads = 0;
            wv._wvReaderFetchOutline = async () => {
                if (reads++) return { source: "zotero", tree: TREE() };
                reader._wvOutlineSdtPending = false;   // Zotero's answer, after this read has looked
                return { source: "zotero", tree: [], fromState: true, sdtStamp: "" };
            };
            await wv._wvOutlineCreateEntry(reader, panel([]), "Mine", p(9));
            assert.deepEqual(stored(), ["One", "Two", "Two A", "Three", "Four", "Mine"]);
        });

        it("the first read asks for it and has the answer before it ends: the same", async () => {
            const reader = /** @type {any} */ (Object.assign(reading([]), { _iframeWindow: { document: panel([]) } }));
            let reads = 0;
            wv._wvReaderFetchOutline = async () => {
                if (reads++) return { source: "zotero", tree: TREE() };
                reader._wvOutlineSdtAsked = true;
                reader._wvOutlineSdtPending = false;
                return { source: "zotero", tree: [], fromState: true, sdtStamp: "" };
            };
            await wv._wvOutlineCreateEntry(reader, panel([]), "Mine", p(9));
            assert.deepEqual(stored(), ["One", "Two", "Two A", "Three", "Four", "Mine"]);
        });

        it("the panel kept the empty outline and the answer has come since: it is read again", async () => {
            const reader = /** @type {any} */ (Object.assign(reading([]), { _iframeWindow: { document: panel([]) }, _wvOutlineSdtPending: false, _wvOutlineSdtAsked: true,
                _wvOutlineCache: { source: "zotero", tree: [], fromState: true, sdtStamp: "" } }));
            wv._wvReaderFetchOutline = async () => ({ source: "zotero", tree: TREE() });
            await wv._wvOutlineCreateEntry(reader, panel([]), "Mine", p(9));
            assert.deepEqual(stored(), ["One", "Two", "Two A", "Three", "Four", "Mine"]);
        });

        it("the answer comes and the document has no outline: the wait ends with it, the first entry is stored", async () => {
            const reader = /** @type {any} */ (Object.assign(reading([]), { _iframeWindow: { document: panel([]) }, _wvOutlineSdtPending: true, _wvOutlineSdtAsked: true }));
            let reads = 0;
            wv._wvReaderFetchOutline = async () => {
                if (++reads === 2) reader._wvOutlineSdtPending = false;
                return { source: "zotero", tree: [], fromState: true, sdtStamp: "" };
            };
            await wv._wvOutlineCreateEntry(reader, panel([]), "Mine", p(1));
            assert.deepEqual(stored(), ["Mine"]);
            assert.strictEqual(reads, 3, "one read after the answer, no more");
        });

        it("the tab is closed during the wait: it ends, nothing is stored", async () => {
            const reader = /** @type {any} */ (Object.assign(reading([]), { _iframeWindow: { document: panel([]) }, _wvOutlineSdtPending: true, _wvOutlineSdtAsked: true }));
            let reads = 0;
            wv._wvReaderFetchOutline = async () => {
                if (++reads === 2) reader._iframeWindow = null;
                return { source: "zotero", tree: [], fromState: true, sdtStamp: "" };
            };
            const res = await wv._wvOutlineCreateEntry(reader, panel([]), "Mine", p(1));
            assert.isNull(res);
            assert.isNull(stored(), "no copy");
            assert.strictEqual(reads, 2, "not read again");
        });

        it("Zotero is still building it after the 8 s: nothing is stored, and a note says so", async () => {
            const reader = /** @type {any} */ (Object.assign(reading([]), { _iframeWindow: { document: panel([]) }, _wvOutlineSdtPending: true }));
            wv._wvReaderFetchOutline = async () => ({ source: "zotero", tree: [], fromState: true, sdtStamp: "" });
            const res = await wv._wvOutlineCreateEntry(reader, reader._iframeWindow.document, "Mine", p(1));
            assert.isNull(res);
            assert.isNull(stored(), "no copy");
            assert.isOk(reader._iframeWindow.document.querySelector(".wv-readingmode-note"), "a note in the panel");
        });

        // "Create Weavero Outline", the button under "No outline for this document".
        it("the button, Zotero still building it after the 8 s: nothing is stored, and a note says so", async () => {
            const reader = /** @type {any} */ (Object.assign(reading([]), { _iframeWindow: { document: panel([]) }, _wvOutlineSdtPending: true, _wvOutlineSdtAsked: true }));
            wv._wvReaderFetchOutline = async () => ({ source: "zotero", tree: [], fromState: true, sdtStamp: "" });
            await wv._wvOutlineCreateEmpty(reader, reader._iframeWindow.document);
            assert.isNull(stored(), "no empty outline");
            assert.isOk(reader._iframeWindow.document.querySelector(".wv-readingmode-note"), "a note in the panel");
        });

        it("the button, the answer comes and the document has no outline: an empty one is stored", async () => {
            const reader = /** @type {any} */ (Object.assign(reading([]), { _iframeWindow: { document: panel([]) }, _wvOutlineSdtPending: true, _wvOutlineSdtAsked: true }));
            let reads = 0;
            wv._wvReaderFetchOutline = async () => {
                if (++reads === 2) reader._wvOutlineSdtPending = false;
                return { source: "zotero", tree: [], fromState: true, sdtStamp: "" };
            };
            await wv._wvOutlineCreateEmpty(reader, reader._iframeWindow.document);
            assert.deepEqual(stored(), []);
            assert.isNotOk(reader._iframeWindow.document.querySelector(".wv-readingmode-note"), "no note");
        });

        it("the button, the answer comes just as the wait ends: the outline it brought is stored, not an empty one", async () => {
            const reader = /** @type {any} */ (Object.assign(reading([]), { _iframeWindow: { document: panel([]) }, _wvOutlineSdtPending: false, _wvOutlineSdtAsked: true }));
            wv._wvOutlineForCopy = async () => null;   // the 8 s are over
            wv._wvReaderFetchOutline = async () => ({ source: "zotero", tree: TREE() });
            await wv._wvOutlineCreateEmpty(reader, reader._iframeWindow.document);
            assert.deepEqual(stored(), ["One", "Two", "Two A", "Three", "Four"]);
        });
    });

    // ---- 6: a real PDF with bookmarks, its Outline tab never opened ----
    describe("on a PDF with bookmarks whose Outline tab was not opened", () => {
        let item, reader;
        const own = {};
        const pdf = () => {
            const objs = [
                "<< /Type /Catalog /Pages 2 0 R /Outlines 5 0 R >>",
                "<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>",
                "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 400] >>",
                "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 400] >>",
                "<< /Type /Outlines /First 6 0 R /Last 7 0 R /Count 2 >>",
                "<< /Title (First chapter) /Parent 5 0 R /Next 7 0 R /Dest [3 0 R /XYZ 20 380 0] >>",
                "<< /Title (Second chapter) /Parent 5 0 R /Prev 6 0 R /Dest [4 0 R /XYZ 20 200 0] >>",
            ];
            let s = "%PDF-1.4\n";
            const at = [];
            objs.forEach((o, i) => { at.push(s.length); s += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
            const x = s.length;
            s += "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n"
                + at.map((a) => String(a).padStart(10, "0") + " 00000 n \n").join("")
                + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + x + "\n%%EOF\n";
            return s;
        };

        before(async function () {
            const path = PathUtils.join(PathUtils.tempDir, "wv-outline-race-" + Date.now() + ".pdf");
            await IOUtils.writeUTF8(path, pdf());
            item = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path) });
            await IOUtils.remove(path, { ignoreAbsent: true });
            // No structure data yet: the state of a PDF just opened for the first time.
            for (const k of ["_wvOutlineSdtFor", "_wvOutlineSdtRequest"]) own[k] = Object.prototype.hasOwnProperty.call(wv, k) ? wv[k] : undefined;
            wv._wvOutlineSdtFor = async () => ({ stamp: "", data: null });
            wv._wvOutlineSdtRequest = () => {};
            reader = await wvT.openReaderTab(item.id);
            if (!reader) throw new Error("reader did not open");
        });
        after(async function () {
            for (const k of Object.keys(own)) { if (own[k] === undefined) delete wv[k]; else wv[k] = own[k]; }
            try { await wv._wvOutlineRevert(item.libraryID, item.key); } catch (e) {}
            try { wv._wvUndoClear(wv._wvOutlineUndoScope({ libraryID: item.libraryID, itemKey: item.key })); } catch (e) {}
            try { wvT.closeReaderTab(reader); } catch (e) {}
            try { await wvT.erase(item); } catch (e) {}
        });

        it("the added entry joins the document's own chapters", async () => {
            const res = await wv._wvOutlineCreateEntry(reader, reader._iframeWindow.document, "Mine",
                { pageIndex: 0, rects: [[20, 100, 80, 112]] });
            assert.isOk(res, "the entry was stored");
            const d = wv._wvOutlineDoc(item.libraryID, item.key);
            assert.deepEqual(d.entries.map((e) => e.title), ["First chapter", "Mine", "Second chapter"]);
            assert.strictEqual(d.entries[2].position.pageIndex, 1, "the chapters keep their places");
        });
    });

    // ---- j4, 1: a real PDF without bookmarks. On Zotero 11 the reader itself publishes the empty outline. ----
    describe("on a PDF without bookmarks whose structure data comes later", () => {
        let item, reader, ready = false, asked = null;
        const own = {};
        const TEXT = [{ title: "Read from the text", url: null, position: { pageIndex: 0, rects: [[20, 300, 80, 312]] }, href: null, items: [] }];
        before(async function () {
            item = await wvT.createTestPDFItem("wv-outline-late-structure");
            for (const k of ["_wvOutlineSdtFor", "_wvOutlineSdtRequest"]) own[k] = Object.prototype.hasOwnProperty.call(wv, k) ? wv[k] : undefined;
            wv._wvOutlineSdtFor = async () => (ready
                ? { stamp: "sdt:test", data: { extracted: JSON.parse(JSON.stringify(TEXT)), embedded: [], zotero: [] } }
                : { stamp: "", data: null });
            // As the real one: once per reader, `_wvOutlineSdtPending` until Zotero has answered.
            wv._wvOutlineSdtRequest = (r) => {
                if (r._wvOutlineSdtAsked) return;
                r._wvOutlineSdtAsked = r._wvOutlineSdtPending = true;
                asked = wvT.sleep(400).then(() => { ready = true; r._wvOutlineSdtPending = false; });   // fixed-wait: the structure data made late, the case under test
            };
            reader = await wvT.openReaderTab(item.id);
            if (!reader) throw new Error("reader did not open");
        });
        after(async function () {
            await asked;
            for (const k of Object.keys(own)) { if (own[k] === undefined) delete wv[k]; else wv[k] = own[k]; }
            try { await wv._wvOutlineRevert(item.libraryID, item.key); } catch (e) {}
            try { wv._wvUndoClear(wv._wvOutlineUndoScope({ libraryID: item.libraryID, itemKey: item.key })); } catch (e) {}
            try { wvT.closeReaderTab(reader); } catch (e) {}
            try { await wvT.erase(item); } catch (e) {}
        });

        it("the added entry joins the outline read from the text", async () => {
            const pdfDoc = await wvT.waitFor(() => {
                const w = reader._iframeWindow;
                const app = w && (w.PDFViewerApplication || (w.wrappedJSObject && w.wrappedJSObject.PDFViewerApplication));
                return (app && app.pdfDocument) || null;
            }, 15000);
            assert.isOk(pdfDoc, "fixture: the PDF is loaded");
            const res = await wv._wvOutlineCreateEntry(reader, reader._iframeWindow.document, "Mine",
                { pageIndex: 0, rects: [[20, 100, 80, 112]] });
            assert.isOk(res, "the entry was stored");
            assert.deepEqual(wv._wvOutlineDoc(item.libraryID, item.key).entries.map((e) => e.title),
                ["Read from the text", "Mine"]);
        });
    });
});
