/* global describe, it, before, after, afterEach, assert, Zotero */

// "Export PDF with Outline…" (issue #71, first part; MJT 2026-12-09 Q4-Q9): a NEW
// PDF with the outline the pane shows, where the user chooses. In a real Zotero:
// the file is written and Zotero's own pdf.js reads the outline back; the PDF in
// Zotero is never written; a PDF an outline cannot be added to safely is refused
// with its reason; the places Zotero looks after are refused; the annotations only
// when asked for. Every PDF is built here, with invented words. The system's
// dialogs are never opened: _wvOpdfAsk, _wvOpdfPick and _wvOpdfAlert are replaced.
// (The bytes of the writer: test/unit/pdf-append.unit.ts.)

describe("Weavero — Export PDF with Outline…", function () {
    this.timeout(90000);
    let wv, dir, n = 0;
    const saved = {}, items = [], readers = [];
    const stub = (map) => { for (const k of Object.keys(map)) { if (!(k in saved)) saved[k] = Object.prototype.hasOwnProperty.call(wv, k) ? wv[k] : undefined; wv[k] = map[k]; } };
    const bytes = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0));
    const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

    /** Two pages (or `count`), 600 x 800. */
    function pdf(o = {}) {
        const kids = Array.from({ length: (o.count || 2) - 2 }, (_, i) => i + 5 + (o.more || []).length);
        const objs = ["<</Type/Catalog/Pages 2 0 R" + (o.cat || "") + ">>",
            "<</Type/Pages/Kids[3 0 R 4 0 R" + kids.map((k) => " " + k + " 0 R").join("") + "]/Count " + (2 + kids.length) + "/MediaBox[0 0 600 800]" + (o.pages || "") + ">>",
            "<</Type/Page/Parent 2 0 R>>", "<</Type/Page/Parent 2 0 R>>", ...(o.more || []), ...kids.map(() => "<</Type/Page/Parent 2 0 R>>")];
        let s = "%PDF-1.4\n";
        const at = objs.map((b, i) => { const x = s.length; s += (i + 1) + " 0 obj\n" + b + "\nendobj\n"; return x; });
        const x = s.length;
        s += "xref\n0 " + (objs.length + 1 + (o.unused ? 1 : 0)) + "\n0000000000 65535 f \n" + at.map((a) => String(a).padStart(10, "0") + " 00000 n \n").join("")
            + (o.unused ? "0000000000 00000 n \n" : "");
        return s + "trailer\n<</Size " + (objs.length + 1 + (o.unused ? 1 : 0)) + "/Root 1 0 R" + (o.trailer || "") + ">>\nstartxref\n" + (x + (o.shift || 0)) + "\n%%EOF\n";
    }
    const at = (pageIndex, y) => ({ pageIndex, rects: [[72, y, 200, y + 14]] });
    const TREE = [{ title: "1 First part", position: at(0, 700), items: [{ title: "1.1 Écoulement", position: at(1, 500), items: [] }] },
        { title: "2 Second part", position: at(1, 300), items: [] }];

    async function make(o) {
        const path = PathUtils.join(dir, "source " + (++n) + ".pdf");
        await IOUtils.write(path, bytes(pdf(o)));
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path) });
        items.push(att);
        const file = String(await att.getFilePathAsync());
        return { att, file, was: await IOUtils.read(file), reader: { itemID: att.id, _type: "pdf", _wvOutlineCache: { source: "extracted", tree: TREE } } };
    }
    /** Runs the menu entry's command, the dialogs answered; `picks` = the places chosen, one after the other. */
    async function run(x, picks, ask = { annotations: false }) {
        const seen = /** @type {any} */ ({ asked: [], notes: [], alerts: [], picked: 0 });
        stub({
            _wvOpdfAsk: (_w, q) => { seen.asked.push(q); return ask; },
            _wvOpdfPick: async () => { const p = picks[seen.picked++]; return p ? (typeof p === "string" ? { path: p, replace: false } : p) : null; },
            _wvOpdfAlert: (_w, t) => { seen.alerts.push(t); },
            _wvReaderPanelNote: (_d, t, a) => { seen.notes.push(t); seen.action = a; },
        });
        seen.ok = await wv._wvOpdfExport(x.reader, null, "extracted");
        assert.isTrue(same(await IOUtils.read(x.file), x.was), "the PDF in Zotero is as it was");
        return seen;
    }
    const newPath = () => PathUtils.join(dir, "new " + (++n) + ".pdf");
    /** The outline and the annotations Zotero's own pdf.js reads in the file. */
    async function readBack(path) {
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path) });
        items.push(att);
        const r = await wvT.openReaderTab(att.id);
        assert.isOk(r, "the new file opens in the reader");
        readers.push(r);
        const doc = await wvT.waitFor(() => {
            try { return Components.utils.waiveXrays(r._internalReader)._primaryView._iframeWindow.PDFViewerApplication.pdfDocument || null; } catch (e) { return null; }
        }, 30000);
        assert.isOk(doc, "pdf.js opened the new file");
        const walk = (list) => Array.from(list || []).map((e) => [e.title, e.dest && Array.from(e.dest).slice(2, 4), walk(e.items)]);
        // What a content promise gives is wrapped again: waived each time.
        const waive = (o) => Components.utils.waiveXrays(o);
        const notes = waive(await waive(await doc.getPage(1)).getAnnotations());
        return { outline: walk(waive(await doc.getOutline())), highlights: Array.from(notes).filter((a) => a.subtype === "Highlight").length, pages: doc.numPages };
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvOpdfExport", "_wvOpdfAsk", "_wvOpdfPick", "_wvOpdfAlert", "_wvOpdfEntries"]) wvT.method(m);
        dir = PathUtils.join(PathUtils.tempDir, "wv-opdf-" + Zotero.Utilities.randomString(8));
        await IOUtils.makeDirectory(dir);
    });
    afterEach(function () {
        for (const k of Object.keys(saved)) { if (saved[k] === undefined) delete wv[k]; else wv[k] = saved[k]; delete saved[k]; }
        for (const r of readers.splice(0)) wvT.closeReaderTab(r);
    });
    after(async function () {
        await wvT.erase(...items);
        if (dir) await IOUtils.remove(dir, { recursive: true, ignoreAbsent: true });
    });

    it("writes a new PDF whose outline Zotero reads back, and leaves no other file", async () => {
        const x = await make({}), out = newPath();
        const s = await run(x, [out]);
        assert.isTrue(s.ok, s.alerts.join());
        assert.deepEqual([s.asked[0].entries, s.asked[0].noPlace, s.asked[0].pastEnd, s.asked[0].hadOutline, s.asked[0].annotations], [3, 0, 0, false, 0]);
        assert.deepEqual(s.notes, ["Exporting the PDF…", "Exported: " + PathUtils.filename(out)]);
        assert.equal(s.action.tip, Zotero.isMac ? "Show in Finder" : "Show File", "Zotero's own words");
        const shown = [];
        stub({ _wvOpdfShow: (p) => { shown.push(p); } });
        s.action.run();
        assert.deepEqual(shown, [out], "the note shows the new file");
        const got = await readBack(out);
        assert.deepEqual(got.outline, [["1 First part", [72, 714], [["1.1 Écoulement", [72, 514], []]]], ["2 Second part", [72, 314], []]]);
        assert.equal(got.pages, 2);
        assert.deepEqual((await IOUtils.getChildren(dir)).filter((p) => p.endsWith(".tmp")), []);
    });

    it("replaces the PDF's own outline in the new file only, and says so first", async () => {
        const x = await make({ cat: "/Outlines 5 0 R", more: ["<</Type/Outlines/First 6 0 R/Last 6 0 R/Count 1>>", "<</Title(Old)/Parent 5 0 R/Dest[3 0 R/Fit]>>"] }), out = newPath();
        const s = await run(x, [out]);
        assert.isTrue(s.asked[0].hadOutline);
        assert.deepEqual((await readBack(out)).outline.map((e) => e[0]), ["1 First part", "2 Second part"]);
    });

    it("a turned page: the entry leads to the corner shown at the top left", async () => {
        const x = await make({ pages: "/Rotate 90" }), out = newPath();
        assert.isTrue((await run(x, [out])).ok);
        assert.deepEqual((await readBack(out)).outline[0][1], [72, 700]);
    });

    it("a PDF as macOS makes them (an unused number listed in use at offset 0)", async () => {
        const x = await make({ unused: true }), out = newPath();
        const s = await run(x, [out]);
        assert.isTrue(s.ok, s.alerts.join());
        assert.lengthOf((await readBack(out)).outline, 2);
    });

    it("refuses an encrypted, a signed and a damaged PDF before asking anything, with the reason", async () => {
        const cases = /** @type {[string, any][]} */ ([["It is encrypted", { trailer: "/Encrypt 5 0 R", more: ["<</Filter/Standard/V 1/R 2/O(x)/U(x)/P -4>>"] }],
            ["It is digitally signed", { more: ["<</Type/Sig/ByteRange[0 1 2 3]/Contents<00>>>"] }],
            ["Its structure is damaged", { shift: 7 }]]);
        for (const [why, o] of cases) {
            const x = await make(o), out = newPath();
            const s = await run(x, [out]);
            assert.isFalse(s.ok, why);
            assert.deepEqual([s.asked.length, s.picked, s.alerts.length], [0, 0, 1], why);
            assert.include(s.alerts[0], why);
            assert.include(s.alerts[0], "the original PDF is unchanged");
            assert.isFalse(await IOUtils.exists(out), why);
        }
    });

    it("Zotero's annotations: only when the box is ticked", async () => {
        const x = await make({});
        const a = await /** @type {any} */ (Zotero).Annotations.saveFromJSON(x.att, { key: /** @type {any} */ (Zotero).DataObjectUtilities.generateKey(), type: "highlight", color: "#ffd400", text: "invented",
            comment: "", pageLabel: "1", sortIndex: "00000|000000|00000", position: { pageIndex: 0, rects: [[72, 600, 200, 614]] } });
        assert.isOk(a);
        const plain = newPath(), withNotes = newPath();
        const s = await run(x, [plain]);
        assert.equal(s.asked[0].annotations, 1);
        assert.equal((await readBack(plain)).highlights, 0);
        assert.isTrue((await run(x, [withNotes], { annotations: true })).ok);
        const got = await readBack(withNotes);
        assert.equal(got.highlights, 1);
        assert.lengthOf(got.outline, 2);
    });

    it("never writes over the original, a linked file or in Zotero's folder, even when the system said replace", async () => {
        const x = await make({});
        const linkedPath = PathUtils.join(dir, "linked.pdf");
        await IOUtils.write(linkedPath, bytes(pdf()));
        items.push(await Zotero.Attachments.linkFromFile({ file: Zotero.File.pathToFile(linkedPath) }));
        const was = await IOUtils.read(linkedPath), inside = PathUtils.join(Zotero.DataDirectory.dir, "wv-opdf-new.pdf");
        const s = await run(x, [{ path: x.file, replace: true }, { path: linkedPath, replace: true }, inside, null]);
        assert.isFalse(s.ok);
        assert.equal(s.picked, 4, "asked again after each");
        assert.lengthOf(s.alerts, 3);
        assert.include(s.alerts[0], "This is the original PDF");
        assert.include(s.alerts[1], "This file is linked in Zotero");
        assert.include(s.alerts[2], "Zotero’s data directory");
        assert.isTrue(same(await IOUtils.read(linkedPath), was));
        assert.isFalse(await IOUtils.exists(inside));
    });

    /** A linked attachment whose path is a link to `target`, which has another name. */
    async function linkTo(target) {
        const link = PathUtils.join(dir, "link " + (++n) + ".pdf");
        await Zotero.Utilities.Internal.exec("/bin/ln", ["-s", target, link]);
        const att = await Zotero.Attachments.linkFromFile({ file: Zotero.File.pathToFile(link) });
        items.push(att);
        assert.equal(await att.getFilePathAsync(), link, "fixture: the attachment keeps the link's path");
        return att;
    }

    it("never replaces a linked file chosen by another path (a link with another name)", async function () {
        if (Zotero.isWin) return;   // a link needs a right there; the drives' case is in the unit test
        const x = await make({}), target = newPath();
        await IOUtils.write(target, bytes(pdf()));
        await linkTo(target);
        const was = await IOUtils.read(target);
        const s = await run(x, [{ path: target, replace: true }, null]);
        assert.isTrue(same(await IOUtils.read(target), was), "the linked file is as it was");
        assert.isFalse(s.ok);
        assert.lengthOf(s.alerts, 1);
        assert.include(s.alerts[0], "This file is linked in Zotero");
    });

    it("Linux: a file that cannot be told from the original (same size and time) is not replaced", async function () {
        if (Zotero.isWin || Zotero.isMac) return;   // these give a creation time
        const x = await make({}), twin = newPath();
        await IOUtils.write(twin, x.was);
        await IOUtils.setModificationTime(twin, (await IOUtils.stat(x.file)).lastModified);
        const s = await run(x, [{ path: twin, replace: true }, null]);
        assert.isFalse(s.ok);
        assert.include(s.alerts[0], "Weavero could not check whether this file is linked in Zotero");
        assert.isTrue(same(await IOUtils.read(twin), x.was));
    });

    it("a linked file that gives no answer: nothing is replaced, and why is said; a new file needs no answer", async () => {
        const x = await make({}), linkedPath = newPath(), out = newPath();
        await IOUtils.write(linkedPath, bytes(pdf()));
        items.push(await Zotero.Attachments.linkFromFile({ file: Zotero.File.pathToFile(linkedPath) }));
        await IOUtils.write(out, bytes("mine"));
        const look = wv._wvOpdfLook, looked = [];
        stub({ _wvOpdfLook: async function (p) { looked.push(p); return p === linkedPath ? "unknown" : look.call(this, p); } });
        const s = await run(x, [{ path: out, replace: true }, null]);
        assert.isFalse(s.ok);
        assert.include(s.alerts[0], "Weavero could not check whether this file is linked in Zotero");
        assert.equal(await IOUtils.readUTF8(out), "mine");
        looked.length = 0;
        assert.isTrue((await run(x, [newPath()])).ok);
        assert.deepEqual(looked, [], "no linked file looked at for a new file");
        // Gone, and not this place: it stops nothing.
        await IOUtils.remove(linkedPath);
        stub({ _wvOpdfLook: look });
        assert.isTrue((await run(x, [{ path: out, replace: true }])).ok);
    });

    it("entries past the last page: counted in the question, and they lead to the last page", async () => {
        const x = await make({}), out = newPath();
        x.reader._wvOutlineCache.tree = [...TREE, { title: "Appendix A", position: at(6, 700), items: [] }, { title: "Appendix B", position: at(2, 300), items: [] }];
        const s = await run(x, [out]);
        assert.isTrue(s.ok, s.alerts.join());
        assert.deepEqual([s.asked[0].entries, s.asked[0].noPlace, s.asked[0].pastEnd], [5, 0, 2]);
        assert.deepEqual((await readBack(out)).outline.slice(2), [["Appendix A", [0, 800], []], ["Appendix B", [0, 800], []]]);
    });

    it("a name as long as the system allows", async () => {
        const x = await make({}), out = PathUtils.join(dir, "n".repeat(251) + ".pdf");
        if (Zotero.isWin && out.length > 259) return;   // the whole path has a limit there
        const s = await run(x, [out]);
        assert.isTrue(s.ok, s.alerts.join());
        assert.isTrue(await IOUtils.exists(out));
        await IOUtils.remove(out);
    });

    it("replaces a file only after the system's own question", async () => {
        const x = await make({}), out = newPath();
        await IOUtils.write(out, bytes("mine"));
        const no = await run(x, [out, null]);
        assert.isFalse(no.ok);
        assert.include(no.alerts[0], "is already there");
        assert.equal(await IOUtils.readUTF8(out), "mine");
        // ".pdf" added by us: the system asked about another name.
        const bare = out.slice(0, -4);
        const other = await run(x, [{ path: bare, replace: true }, null]);
        assert.isFalse(other.ok);
        assert.equal(await IOUtils.readUTF8(out), "mine");
        assert.isTrue((await run(x, [{ path: out, replace: true }])).ok);
        assert.lengthOf((await readBack(out)).outline, 2);
    });

    it("a PDF of 1,000 pages with 400 entries: every page and entry is there", async () => {
        const N = 1000, x = await make({ count: N }), out = newPath();
        x.reader._wvOutlineCache.tree = Array.from({ length: 200 }, (_, i) => ({ title: "Part " + i, position: at(i * 5, 700), items: [{ title: "Section " + i, position: at(i * 5 + 4, 300), items: [] }] }));
        const s = await run(x, [out]);
        assert.isTrue(s.ok, s.alerts.join());
        const got = await readBack(out);
        assert.equal(got.pages, N);
        assert.deepEqual([got.outline.length, got.outline[199]], [200, ["Part 199", [72, 714], [["Section 199", [72, 314], []]]]]);
    });

    it("a folder that cannot be written to: said, and nothing left there", async function () {
        if (Zotero.isWin) return;   // a folder's read-only mark stops no write there
        const x = await make({}), shut = PathUtils.join(dir, "shut");
        await IOUtils.makeDirectory(shut);
        await IOUtils.setPermissions(shut, 0o555);
        try {
            const s = await run(x, [PathUtils.join(shut, "a.pdf")]);
            assert.isNotOk(s.ok);
            assert.equal(s.alerts.length, 1);
            assert.include(s.alerts[0], "Weavero is not allowed to write in this folder.");
            assert.include(s.alerts[0], "No PDF was exported, and the original PDF is unchanged.");
            assert.deepEqual(await IOUtils.getChildren(shut), []);
        }
        finally { await IOUtils.setPermissions(shut, 0o755); }
    });

    it("a crash during the export: the folder it left goes at the next start, and nothing else does", async () => {
        const root = PathUtils.join(PathUtils.localProfileDir, "weavero-pdf"), worker = Zotero.PDFWorker.export;
        assert.isFalse(await IOUtils.exists(root), "the exports before this one left nothing");
        const x = await make({}), out = newPath(), long = Services.startup.getStartupInfo().process.getTime() - 60000;
        let path = "", stop = /** @type {any} */ (null), job = null;
        const old = async (p) => { await IOUtils.setModificationTime(p, long); return p; };
        try {
            // Zotero's annotated copy is there, and the export goes no further.
            /** @type {any} */ (Zotero.PDFWorker).export = async (_id, p) => { await IOUtils.write(p, bytes("a copy")); path = p; return new Promise((_yes, no) => { stop = no; }); };
            stub({ _wvOpdfAsk: () => ({ annotations: true }), _wvOpdfPick: async () => ({ path: out, replace: false }), _wvOpdfAlert: () => {}, _wvReaderPanelNote: () => {} });
            job = wv._wvOpdfExport(x.reader, null, "extracted");
            assert.isOk(await wvT.waitFor(() => stop, 10000), "the copy written");
            const left = String(PathUtils.parent(path));
            assert.equal(PathUtils.parent(left), root, "in Weavero's own folder of the profile");
            assert.match(PathUtils.filename(left), /^export-[0-9A-Za-z]{8}$/);
            wvT.method("_wvOpdfSweep");
            assert.deepEqual(await wv._wvOpdfSweep(), [], "an export under way keeps its folder (Weavero alone reloaded)");
            assert.isTrue(await IOUtils.exists(path));
            // As after a crash: untouched since before this Zotero started. Beside it, what is not Weavero's.
            const others = [];
            for (const n of ["export-1234567", "export-123456789", "export-1234_678", "notes"]) {
                const p = PathUtils.join(root, n);
                await IOUtils.makeDirectory(p);
                others.push(await old(p));
            }
            const file = PathUtils.join(root, "export-ABCDEFGH");
            await IOUtils.write(file, bytes("a file, not a folder"));
            others.push(await old(file));
            await old(left);
            assert.deepEqual(await wv._wvOpdfSweep(), [PathUtils.filename(left)]);
            assert.isFalse(await IOUtils.exists(left), "gone, with the copy");
            assert.sameMembers(await IOUtils.getChildren(root), others, "nothing else");
            for (const p of others) await IOUtils.remove(p, { recursive: true });
            await IOUtils.makeDirectory(left);
            await old(left);
            await wv._wvOpdfSweep();
            assert.isFalse(await IOUtils.exists(root), "nor an empty folder");
            assert.include(wvT.src("init"), "_wvOpdfSweep", "asked at Weavero's start");
        }
        finally {
            Zotero.PDFWorker.export = worker;
            if (stop) stop(new Error("the test's end"));
            if (job !== null) await job;
            await IOUtils.remove(root, { recursive: true, ignoreAbsent: true });
        }
    });

    it("the outline read again at that moment is waited for; none to read is said", async () => {
        const x = await make({}), out = newPath(), kept = x.reader._wvOutlineCache, said = [];
        x.reader._wvOutlineCache = null;
        stub({ _wvOutlineForCopy: async (r) => (r._wvOutlineCache = kept), _wvOutlineNoteNotDone: (_r, why) => { said.push(why); } });
        assert.isTrue((await run(x, [out])).ok, "exported once it is there");
        x.reader._wvOutlineCache = null;
        stub({ _wvOutlineForCopy: async () => null });
        const s = await run(x, [newPath()]);
        assert.deepEqual([s.ok, s.asked.length, said], [false, 0, ["loading"]]);
    });

    it("cancelled at the question or at the place: nothing is written", async () => {
        const x = await make({});
        const before = (await IOUtils.getChildren(dir)).length;
        for (const s of [await run(x, [], null), await run(x, [null])]) assert.deepEqual([s.ok, s.alerts.length, s.notes.length], [false, 0, 0]);
        assert.equal((await IOUtils.getChildren(dir)).length, before);
    });

    it("the chip's menu offers it for a PDF's extracted and edited outlines, not for the file's own", () => {
        const d = Zotero.getMainWindow().document.implementation.createHTMLDocument("wv-opdf");
        const rows = (reader, source) => {
            const b = d.createElement("button");
            d.body.appendChild(b);
            wv._wvOutlineShowChipMenu(reader, d, b, source);
            const got = [...d.querySelectorAll(".wv-ctx-item")].map((i) => i.textContent.trim());
            wv._wvCloseReaderBmContextMenu(d);
            return got;
        };
        stub({ _wvReaderAtt: () => ({ libraryID: 1, itemKey: "SPEC" }), _wvOutlineHasCurated: () => true, _wvReaderReachableDocs: () => ({ docs: [], wins: [] }),
            _wvOutlineDoc: () => ({ importedFrom: "extracted", entries: [{ title: "x", indentLevel: 0 }] }) });
        const cache = { source: "extracted", tree: TREE };
        assert.deepEqual(rows({ _type: "pdf", _wvOutlineCache: cache }, "extracted"), ["Export PDF with Outline…"]);
        assert.deepEqual(rows({ _type: "pdf", _wvOutlineCache: cache }, "weavero"), ["Export PDF with Outline…", "Delete Edited Outline…"]);
        assert.deepEqual(rows({ _type: "pdf", _wvOutlineCache: { source: "embedded", tree: TREE } }, "embedded"), []);
        assert.deepEqual(rows({ _type: "epub", _wvOutlineCache: cache }, "weavero"), ["Delete Edited Outline…"]);
        assert.deepEqual(rows({ _type: "snapshot", _wvOutlineCache: cache }, "extracted"), []);
    });

    it("the list a click opens ends with it too, after a separator, and never with the delete", () => {
        const d = Zotero.getMainWindow().document.implementation.createHTMLDocument("wv-opdf-list");
        const list = (reader, current) => {
            const b = d.createElement("button");
            d.body.appendChild(b);
            wv._wvOutlineShowSourceMenu(reader, d, b, ["weavero", "extracted", "embedded"], current);
            const got = [...d.getElementById("wv-bm-reader-ctxmenu").children].map((i) => i.classList.contains("wv-ctx-sep") ? "-" : i.textContent.trim());
            wv._wvCloseReaderBmContextMenu(d);
            return got;
        };
        stub({ _wvReaderAtt: () => ({ libraryID: 1, itemKey: "SPEC" }), _wvOutlineHasCurated: () => true, _wvReaderReachableDocs: () => ({ docs: [], wins: [] }),
            _wvOutlineDoc: () => ({ importedFrom: "extracted", entries: [{ title: "x", indentLevel: 0 }] }) });
        const reader = (source) => ({ _type: "pdf", _wvOutlineCache: { source, tree: TREE } });
        for (const c of ["weavero", "extracted"]) assert.deepEqual(list(reader("extracted"), c), ["Edited", "Extracted", "Embedded", "-", "Export PDF with Outline…"], c);
        assert.deepEqual(list(reader("embedded"), "embedded"), ["Edited", "Extracted", "Embedded"], "the file's own: no entry, no separator");
    });

    it("one source: a click on its button opens the list when it can be exported, nothing when it cannot", () => {
        const d = Zotero.getMainWindow().document.implementation.createHTMLDocument("wv-opdf-one");
        const click = (source) => {
            const view = d.createElement("div"), head = d.createElement("div");
            head.className = "wv-outline-head";
            view.appendChild(head);
            d.body.appendChild(view);
            wv._wvOutlineRenderHeader({ _type: "pdf", _wvOutlineCache: { source, tree: TREE, order: [source] } }, d, view, source);
            /** @type {any} */ (view.querySelector(".wv-outline-src-chip")).click();
            const m = d.getElementById("wv-bm-reader-ctxmenu");
            const got = m && [...m.children].map((i) => i.classList.contains("wv-ctx-sep") ? "-" : i.textContent.trim() + (i.querySelector(".wv-ctx-check-right") ? " ✓" : ""));
            wv._wvCloseReaderBmContextMenu(d);
            view.remove();
            return got;
        };
        stub({ _wvReaderAtt: () => null, _wvReaderReachableDocs: () => ({ docs: [], wins: [] }) });
        assert.deepEqual(click("extracted"), ["Extracted ✓", "-", "Export PDF with Outline…"]);
        assert.isNull(click("embedded"));
    });

    it("the note is a button: a click, Enter and Space run it once each, Tab stops on it, the outline's keys leave it alone", () => {
        const win = /** @type {any} */ (Zotero.getMainWindow());
        const d = win.document.implementation.createHTMLDocument("wv-opdf-note");
        const host = d.createElement("div");
        host.id = "sidebarContent";
        d.body.appendChild(host);
        let ran = 0;
        wv._wvReaderPanelNote(d, "Exported: a.pdf", { tip: "Show File", run: () => { ran++; } });
        const note = /** @type {any} */ (host.querySelector(".wv-readingmode-note"));
        assert.deepEqual([note.localName, note.textContent, note.title, note.hasAttribute("data-tabstop"), note.getAttribute("tabindex")], ["button", "Exported: a.pdf", "Show File", true, "-1"]);
        note.click();
        for (const key of ["Enter", " ", "ArrowDown"]) {
            const e = new win.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
            note.dispatchEvent(e);
            assert.equal(e.defaultPrevented, key !== "ArrowDown", key);
        }
        assert.equal(ran, 3);
        let prevented = false;
        wv._wvOutlineHandleKey({}, d, { key: "Enter", target: note, preventDefault() { prevented = true; }, stopPropagation() { prevented = true; } });
        assert.isFalse(prevented);
        wv._wvReaderPanelNote(d, "plain");
        assert.equal(host.querySelector(".wv-readingmode-note").localName, "div", "other notes stay as they were");
    });

    it("the entry's icon follows the theme (context-fill, unread in an inlined SVG, was black)", async () => {
        const svg = await wv._wvChromeIconSvg("chrome://zotero/skin/16/universal/export.svg");
        assert.include(svg, "<svg");
        assert.notInclude(svg, "context-fill");
        assert.include(svg, "currentColor");
    });
});
